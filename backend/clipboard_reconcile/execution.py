"""Explicitly authorized execution with durable local checkpoints.

The remote adapter writes approved changes by default when the CRM is configured.
Set CRM_WRITES_ENABLED=false to refuse those writes.
All automated tests use a fake adapter. No automatic retry after uncertain writes.
"""
import os
import httpx
from .crm_reader import CrmReader, ASSESSMENT_MAPPING, CrmReadError
from .reconciliation import uid,now,js,loads,audit,stable_account
from .policy import protected
from .matching import street,norm


class ExecutionError(RuntimeError): pass


def crm_writes_enabled():
    """Approved changes write to the CRM unless an operator explicitly turns writes off."""
    value=os.getenv('CRM_WRITES_ENABLED')
    if value is None or not value.strip():
        return True
    return value.strip().lower() not in {'0','false','no','off'}


# This is the only adapter that sends account mutations. Keeping it separate makes the scheduled read pipeline safe by design.
class RemoteWriter:
    def __init__(self,settings,*,transport=None):
        if not crm_writes_enabled() or not settings.crm_configured:
            raise ExecutionError('CRM writing is disabled.')
        self.reader=CrmReader(settings,ASSESSMENT_MAPPING,transport=transport)
    def close(self): self.reader.client.close()
    def account(self,id): return self.reader.account(id)
    def all_accounts(self): return self.reader.all_accounts()
    def _payload(self,fields):
        # Translate approved internal fields into the CRM field names. Billing amounts and arbitrary keys are never writable here.
        allowed={'name','address','city','state','postal_code','care_offerings','parent_id','status','successor_id','duplicate_id','note'}
        if set(fields)-allowed: raise ExecutionError('Unapproved field is not writable.')
        return {ASSESSMENT_MAPPING.fields[k]: (v[0] if k=='care_offerings' and v else '' if k=='care_offerings' else v) for k,v in fields.items()}
    def _send(self,method,path,fields):
        """Accept a success acknowledgement, not an assumed full account response."""
        payload=self._payload(fields)
        try:
            resp=self.reader.client.request(method,path,json=payload)
        # A timeout might mean the server applied the request before the reply was lost. Do not retry an uncertain creation.
        except httpx.HTTPError:
            raise ExecutionError('We could not confirm whether the CRM was updated. Do not send this again until someone checks it.') from None
        if resp.status_code not in (200,201,204):
            raise ExecutionError('The CRM did not confirm the update. Check the CRM before trying again.')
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
            raise ExecutionError('The new account could not be confirmed. Someone needs to check it in the CRM.')
        return matches[0]

    def patch(self,id,fields):
        # A PATCH has a known account ID; validate it and read the same record back regardless of the acknowledgement body.
        from urllib.parse import quote
        if not id or id in ('.','..') or '/' in id or '\\' in id:
            raise ExecutionError('Invalid account ID.')
        response=self._send('PATCH','accounts/'+quote(id,safe=''),fields)
        returned_id=self._returned_id(response)
        if returned_id and returned_id!=id:
            raise ExecutionError('CRM returned an unexpected account ID.')
        return self.account(id)


# Check the actual returned values, not merely an HTTP success code.
def verify_fields(account,fields):
    for k,v in fields.items():
        actual=getattr(account,k,None)
        if k=='care_offerings':
            if list(actual or ())!=list(v):return False
        elif actual!=v:return False
    return True


def execute(conn,decision_id,writer):
    """A persisted approved decision, fresh billing state, and verified steps are required."""
    # First reserve the attempt and its locks in SQLite. A second click must not start another copy of the same execution.
    conn.execute('BEGIN IMMEDIATE')
    try:
        row=conn.execute('SELECT d.*,v.*,p.operator_id FROM decisions d JOIN proposal_revisions v ON v.id=d.revision_id JOIN proposals p ON p.id=v.proposal_id WHERE d.id=?',(decision_id,)).fetchone()
        if not row or row['decision']!='approve' or row['eligibility']!='eligible':raise ExecutionError('No eligible explicit approval.')
        if conn.execute('SELECT 1 FROM execution_attempts WHERE decision_id=?',(decision_id,)).fetchone():raise ExecutionError('This change was already sent. Someone needs to check the CRM before anything else happens.')
        ops=loads(row['operation_json']); expected=loads(row['preconditions_json']); attempt=uid()
        if not ops:raise ExecutionError('No approved operations.')
        # Lock the operator and involved accounts before going to the CRM. Uncertain attempts retain locks for investigation.
        keys=['operator:'+row['operator_id']]+['account:'+x for x in expected]
        for key in keys:conn.execute('INSERT INTO execution_locks VALUES (?,?,?)',(key,decision_id,now()))
        conn.execute('INSERT INTO execution_attempts VALUES (?,?,?,?,?,?,?)',(attempt,decision_id,1,'revalidating',now(),None,None))
        for i,op in enumerate(ops,1):
            conn.execute('INSERT INTO execution_steps VALUES (?,?,?,?,?,?,?,?,?,?,?)',(uid(),decision_id,attempt,i,op['kind'],'planned',op.get('account_id'),js(expected.get(op.get('account_id'))) if op.get('account_id') else None,js(op['fields']),None,now()))
        conn.commit()
    except Exception:conn.rollback();raise
    started=False;verified=0;created=None
    try:
        # Re-read the CRM immediately before any mutation. The proposal might have been correct yesterday but stale now.
        fresh={a.id:a for a in writer.all_accounts()}
        for id,before in expected.items():
            if id not in fresh or js(stable_account(fresh[id]))!=js(before):raise ExecutionError('The CRM account changed after this proposal was made, so it needs another review.')
        # Enforce the two-step CHOW shape again at write time and check current billing, not the old displayed values.
        if row['classification']=='protected_transition':
            if len(ops)!=2 or ops[0]['kind']!='create' or set(ops[1]['fields'])!={'successor_id'} or ops[1]['fields']['successor_id']!='$created_account_id' or protected(fresh[ops[1]['account_id']]) is not True:
                raise ExecutionError('Protected ownership operation does not satisfy the billing SOP.')
        for op in ops:
            if op['kind']=='patch':
                a=fresh[op['account_id']]
                # Check target references and protected billing independently of whatever plan was stored.
                if 'parent_id' in op['fields'] and (op['fields']['parent_id'] not in fresh or op['fields']['parent_id']==a.id):raise ExecutionError('Target parent is invalid.')
                if 'parent_id' in op['fields'] and op['fields']['parent_id']!=a.parent_id and protected(a) is not False:
                    raise ExecutionError('Billing protection prevents direct reparenting.')
                if 'duplicate_id' in op['fields'] and (protected(a) is not False or op['fields']['duplicate_id'] not in fresh or op['fields']['duplicate_id']==a.id):
                    raise ExecutionError('Duplicate disposition is unsafe.')
            else:
                f=op['fields']
                if f.get('parent_id') not in fresh:raise ExecutionError('Target parent is missing.')
                # A fresh address collision means someone may already have created the account. Exclude only the protected predecessor.
                if any(not (row['classification']=='protected_transition' and a.id==ops[1]['account_id']) and not a.successor_id and not a.duplicate_id and (a.status or '').lower()!='inactive'
                       and street(a.address)==street(f['address']) and norm(a.city)==norm(f['city']) and norm(a.state)==norm(f['state']) for a in fresh.values()):
                    raise ExecutionError('An existing current account already matches the proposed creation.')
        conn.execute("UPDATE execution_attempts SET status='executing' WHERE id=?",(attempt,))
        for i,op in enumerate(ops,1):
            # Substitute the verified new account ID into the second CHOW step only after the create has completed.
            f={k:created if v=='$created_account_id' else v for k,v in op['fields'].items()}
            if op['kind']=='patch':
                # Do one last freshness check close to PATCH; an earlier census is not a lock on the remote CRM.
                a=writer.account(op['account_id'])
                if js(stable_account(a))!=js(expected[a.id]):raise ExecutionError('Account changed immediately before the write.')
            # Save intent before the network call. If the process stops here, do not guess whether the change happened.
            conn.execute("UPDATE execution_steps SET status='intent_recorded',intended_json=?,updated_at=? WHERE decision_id=? AND ordinal=?",(js(f),now(),decision_id,i))
            started=True
            remote=writer.create(f) if op['kind']=='create' else writer.patch(op['account_id'],f)
            if op['kind']=='create':created=remote.id
            conn.execute("UPDATE execution_steps SET status='remote_recorded',remote_account_id=?,updated_at=? WHERE decision_id=? AND ordinal=?",(remote.id,now(),decision_id,i))
            # A separate GET proves which account changed and whether all approved fields landed.
            proof=writer.account(remote.id)
            if proof.id!=remote.id or (op['kind']=='patch' and proof.id!=op['account_id']) or not verify_fields(proof,f):raise ExecutionError('Returned record did not verify against approved values.')
            if op['kind']=='patch':
                # Readback must also confirm that fields not authorized by the reviewer were preserved.
                preserved={k:v for k,v in expected[op['account_id']].items() if k not in f}
                actual={k:v for k,v in stable_account(proof).items() if k not in f}
                if js(preserved)!=js(actual):raise ExecutionError('An unapproved field changed during write-back.')
                if proof.raw.get('phone')!=a.raw.get('phone') or proof.raw.get('created_by_candidate')!=a.raw.get('created_by_candidate'):
                    raise ExecutionError('An unapproved source attribute changed during write-back.')

            conn.execute("UPDATE execution_steps SET status='verified',after_json=?,updated_at=? WHERE decision_id=? AND ordinal=?",(js(stable_account(proof)),now(),decision_id,i));verified+=1
        status='applied';error=None
    except Exception:
        # A precondition failure before mutation is safe to block. Once a mutation was attempted, investigate its result before any retry.
        status='recovery_needed' if started else 'blocked'
        error={'code':'recovery_required' if started else 'precondition_failed','message':'The CRM update may be incomplete. Check the CRM before trying again.' if started else 'The account no longer matches what was reviewed, so nothing was sent to the CRM.'}
        if started: conn.execute("UPDATE execution_steps SET status='unknown',updated_at=? WHERE decision_id=? AND status='intent_recorded'",(now(),decision_id))
    conn.execute('UPDATE execution_attempts SET status=?,finished_at=?,error_json=? WHERE id=?',(status,now(),js(error) if error else None,attempt))
    if status!='recovery_needed':conn.execute('DELETE FROM execution_locks WHERE decision_id=?',(decision_id,))
    audit(conn,'execution_'+status,row['operator_id'],row['run_id'],{'verified_steps':verified},row['revision_id'],decision_id)
    return status
