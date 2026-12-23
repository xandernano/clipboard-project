"""Explicitly authorized execution with durable local checkpoints.

The remote adapter is only instantiated when an operator enables writes locally.
All automated tests use a fake adapter. No automatic retry after uncertain writes.
"""
import os
import httpx
from .crm_reader import CrmReader, ASSESSMENT_MAPPING, CrmReadError
from .reconciliation import uid,now,js,loads,audit,stable_account
from .policy import protected
from .matching import street,norm


class ExecutionError(RuntimeError): pass


class RemoteWriter:
    def __init__(self,settings,*,transport=None):
        if os.getenv('CRM_WRITES_ENABLED')!='true' or not settings.crm_configured:
            raise ExecutionError('CRM writing is disabled.')
        self.reader=CrmReader(settings,ASSESSMENT_MAPPING,transport=transport)
    def close(self): self.reader.client.close()
    def account(self,id): return self.reader.account(id)
    def all_accounts(self): return self.reader.all_accounts()
    def _payload(self,fields):
        allowed={'name','address','city','state','postal_code','care_offerings','parent_id','status','successor_id','duplicate_id','note'}
        if set(fields)-allowed: raise ExecutionError('Unapproved field is not writable.')
        return {ASSESSMENT_MAPPING.fields[k]: (v[0] if k=='care_offerings' and v else '' if k=='care_offerings' else v) for k,v in fields.items()}
    def _send(self,method,path,fields):
        """Accept a success acknowledgement, not an assumed full account response."""
        payload=self._payload(fields)
        try:
            resp=self.reader.client.request(method,path,json=payload)
        except httpx.HTTPError:
            raise ExecutionError('CRM mutation outcome uncertain; do not retry automatically.') from None
        if resp.status_code not in (200,201,204):
            raise ExecutionError('CRM mutation did not return success; verify remotely before recovery.')
        try:
            return resp.json()
        except ValueError:
            return None

    @staticmethod
    def _returned_id(body):
        if not isinstance(body,dict):
            return None
        # Known ID field from the account read contract; accept a common data envelope.
        values=[body]
        if isinstance(body.get('data'),dict):
            values.append(body['data'])
        ids={v['account_id'] for v in values if isinstance(v.get('account_id'),str) and v['account_id'].strip()}
        if len(ids)>1:
            raise ExecutionError('CRM returned conflicting account identities.')
        return next(iter(ids),None)

    def create(self,fields):
        # Snapshot IDs before POST. Never use a pre-existing record as proof of creation.
        before={a.id for a in self.all_accounts()}
        response=self._send('POST','accounts',fields)
        returned_id=self._returned_id(response)
        if returned_id:
            if returned_id in before:
                raise ExecutionError('CRM returned a pre-existing account ID for creation.')
            return self.account(returned_id)
        # A documented success status without an ID can be reconciled read-only.
        # Require exactly one new account matching *all* approved values.
        matches=[a for a in self.all_accounts() if a.id not in before and verify_fields(a,fields)]
        if len(matches)!=1:
            raise ExecutionError('New account identity is not uniquely verified; investigate manually.')
        return matches[0]

    def patch(self,id,fields):
        from urllib.parse import quote
        if not id or id in ('.','..') or '/' in id or '\\' in id:
            raise ExecutionError('Invalid account ID.')
        response=self._send('PATCH','accounts/'+quote(id,safe=''),fields)
        returned_id=self._returned_id(response)
        if returned_id and returned_id!=id:
            raise ExecutionError('CRM returned an unexpected account ID.')
        return self.account(id)


def verify_fields(account,fields):
    for k,v in fields.items():
        actual=getattr(account,k,None)
        if k=='care_offerings':
            if list(actual or ())!=list(v):return False
        elif actual!=v:return False
    return True


def execute(conn,decision_id,writer):
    """A persisted approved decision, fresh billing state, and verified steps are required."""
    conn.execute('BEGIN IMMEDIATE')
    try:
        row=conn.execute('SELECT d.*,v.*,p.operator_id FROM decisions d JOIN proposal_revisions v ON v.id=d.revision_id JOIN proposals p ON p.id=v.proposal_id WHERE d.id=?',(decision_id,)).fetchone()
        if not row or row['decision']!='approve' or row['eligibility']!='eligible':raise ExecutionError('No eligible explicit approval.')
        if conn.execute('SELECT 1 FROM execution_attempts WHERE decision_id=?',(decision_id,)).fetchone():raise ExecutionError('Previous execution exists; manual recovery required.')
        ops=loads(row['operation_json']); expected=loads(row['preconditions_json']); attempt=uid()
        if not ops:raise ExecutionError('No approved operations.')
        keys=['operator:'+row['operator_id']]+['account:'+x for x in expected]
        for key in keys:conn.execute('INSERT INTO execution_locks VALUES (?,?,?)',(key,decision_id,now()))
        conn.execute('INSERT INTO execution_attempts VALUES (?,?,?,?,?,?,?)',(attempt,decision_id,1,'revalidating',now(),None,None))
        for i,op in enumerate(ops,1):
            conn.execute('INSERT INTO execution_steps VALUES (?,?,?,?,?,?,?,?,?,?,?)',(uid(),decision_id,attempt,i,op['kind'],'planned',op.get('account_id'),js(expected.get(op.get('account_id'))) if op.get('account_id') else None,js(op['fields']),None,now()))
        conn.commit()
    except Exception:conn.rollback();raise
    started=False;verified=0;created=None
    try:
        fresh={a.id:a for a in writer.all_accounts()}
        for id,before in expected.items():
            if id not in fresh or js(stable_account(fresh[id]))!=js(before):raise ExecutionError('Account changed since proposal; fresh review required.')
        if row['classification']=='protected_transition':
            if len(ops)!=2 or ops[0]['kind']!='create' or set(ops[1]['fields'])!={'successor_id'} or ops[1]['fields']['successor_id']!='$created_account_id' or protected(fresh[ops[1]['account_id']]) is not True:
                raise ExecutionError('Protected ownership operation does not satisfy the billing SOP.')
        for op in ops:
            if op['kind']=='patch':
                a=fresh[op['account_id']]
                if 'parent_id' in op['fields'] and (op['fields']['parent_id'] not in fresh or op['fields']['parent_id']==a.id):raise ExecutionError('Target parent is invalid.')
                if 'parent_id' in op['fields'] and op['fields']['parent_id']!=a.parent_id and protected(a) is not False:
                    raise ExecutionError('Billing protection prevents direct reparenting.')
                if 'duplicate_id' in op['fields'] and (protected(a) is not False or op['fields']['duplicate_id'] not in fresh or op['fields']['duplicate_id']==a.id):
                    raise ExecutionError('Duplicate disposition is unsafe.')
            else:
                f=op['fields']
                if f.get('parent_id') not in fresh:raise ExecutionError('Target parent is missing.')
                if any(not (row['classification']=='protected_transition' and a.id==ops[1]['account_id']) and not a.successor_id and not a.duplicate_id and (a.status or '').lower()!='inactive'
                       and street(a.address)==street(f['address']) and norm(a.city)==norm(f['city']) and norm(a.state)==norm(f['state']) for a in fresh.values()):
                    raise ExecutionError('An existing current account already matches the proposed creation.')
        conn.execute("UPDATE execution_attempts SET status='executing' WHERE id=?",(attempt,))
        for i,op in enumerate(ops,1):
            f={k:created if v=='$created_account_id' else v for k,v in op['fields'].items()}
            if op['kind']=='patch':
                a=writer.account(op['account_id'])
                if js(stable_account(a))!=js(expected[a.id]):raise ExecutionError('Account changed immediately before the write.')
            conn.execute("UPDATE execution_steps SET status='intent_recorded',intended_json=?,updated_at=? WHERE decision_id=? AND ordinal=?",(js(f),now(),decision_id,i))
            started=True
            remote=writer.create(f) if op['kind']=='create' else writer.patch(op['account_id'],f)
            if op['kind']=='create':created=remote.id
            conn.execute("UPDATE execution_steps SET status='remote_recorded',remote_account_id=?,updated_at=? WHERE decision_id=? AND ordinal=?",(remote.id,now(),decision_id,i))
            proof=writer.account(remote.id)
            if proof.id!=remote.id or (op['kind']=='patch' and proof.id!=op['account_id']) or not verify_fields(proof,f):raise ExecutionError('Returned record did not verify against approved values.')
            if op['kind']=='patch':
                preserved={k:v for k,v in expected[op['account_id']].items() if k not in f}
                actual={k:v for k,v in stable_account(proof).items() if k not in f}
                if js(preserved)!=js(actual):raise ExecutionError('An unapproved field changed during write-back.')
                if proof.raw.get('phone')!=a.raw.get('phone') or proof.raw.get('created_by_candidate')!=a.raw.get('created_by_candidate'):
                    raise ExecutionError('An unapproved source attribute changed during write-back.')

            conn.execute("UPDATE execution_steps SET status='verified',after_json=?,updated_at=? WHERE decision_id=? AND ordinal=?",(js(stable_account(proof)),now(),decision_id,i));verified+=1
        status='applied';error=None
    except Exception:
        status='recovery_needed' if started else 'blocked'
        error={'code':'recovery_required' if started else 'precondition_failed','message':'Remote change may be incomplete; investigate before any retry.' if started else 'Freshness or policy check failed; no mutation attempted.'}
        if started: conn.execute("UPDATE execution_steps SET status='unknown',updated_at=? WHERE decision_id=? AND status='intent_recorded'",(now(),decision_id))
    conn.execute('UPDATE execution_attempts SET status=?,finished_at=?,error_json=? WHERE id=?',(status,now(),js(error) if error else None,attempt))
    if status!='recovery_needed':conn.execute('DELETE FROM execution_locks WHERE decision_id=?',(decision_id,))
    audit(conn,'execution_'+status,row['operator_id'],row['run_id'],{'verified_steps':verified},row['revision_id'],decision_id)
    return status
