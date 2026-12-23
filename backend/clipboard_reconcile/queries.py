"""Read models over real locally persisted observations."""
from .reconciliation import loads,now


def error(code,message): return {'code':code,'message':message,'details':{},'correlation_id':None}
# The frontend requests bounded pages; this response shape is shared by the list endpoints.
def page(items,p=1,size=100):
    return {'data':items[(p-1)*size:p*size],'pagination':{'page':p,'page_size':size,'total':len(items)}}
def run_view(r):
    d=dict(r);d['metrics']=loads(d.pop('metrics_json'));d['errors']=[error(x['code'],x['message']) for x in loads(d.pop('errors_json'))];return d
def operator_view(r): return {**{k:(bool(r[k]) if k=='enabled' else r[k]) for k in ('id','name','adapter_key','config_version','enabled','updated_at','created_at')},'source_url':loads(r['config_json']).get('source_url',''),'crm_state':'unknown'}
def facility_view(r): return {'id':r['id'],'operator_id':r['operator_id'],'fields':loads(r['canonical_json']),'updated_at':r['updated_at']}
# Convert the saved account to the response vocabulary. Keep observed timestamps and relationship labels for context.
def account_view(a,ts,relation='candidate'):
    return {'id':a['id'],'parent_id':a.get('parent_id'),'parent_name':a.get('parent_name'),
            'fields':{k:a.get(k) for k in ('name','address','city','state','postal_code','care_offerings')},
            'status':a.get('status'),'lifetime_revenue':a.get('lifetime_revenue'),'outstanding_ar':a.get('outstanding_ar'),'relation':'historical' if a.get('successor_id') else 'duplicate' if a.get('duplicate_id') else relation,'observed_at':ts}
def active_revisions(conn,operator=None):
    # Full run replaces active queue; targeted run replaces only its scope. Degraded runs freeze pending approval.
    result={}
    for r in conn.execute("SELECT * FROM runs WHERE status='completed' ORDER BY created_at,id"):
        if operator and r['operator_id']!=operator: continue
        ids=loads(r['metrics_json']).get('active_revision_ids',[])
        op=r['operator_id']
        if r['scope_kind']=='operator': result[op]=set(ids)
        else:
            existing=result.setdefault(op,set())
            fids={x['id'] for x in conn.execute('SELECT v.id FROM proposal_revisions v JOIN proposals p ON v.proposal_id=p.id WHERE p.facility_id=?',(r['scope_facility_id'],))}
            existing.difference_update(fids);existing.update(ids)
    return set().union(*result.values()) if result else set()
def _manual_edit(conn,row):
    from .review import manual_draft
    try:return manual_draft(conn,row)
    except Exception:return None
# Queue rows are summaries; detail includes evidence, operations and any recorded decision for the selected revision.
def proposal_view(conn,row,detail=False,manual=True):
    d=dict(row); ev=loads(row['evidence_json']); ops=loads(row['operation_json'])
    dec=conn.execute('SELECT * FROM decisions WHERE revision_id=?',(row['id'],)).fetchone()
    ex=conn.execute('SELECT status FROM execution_attempts WHERE decision_id=? ORDER BY attempt_number DESC LIMIT 1',(dec['id'],)).fetchone() if dec else None
    result={'id':row['proposal_id'],'revision_id':row['id'],'revision_number':row['revision_number'],'operator_id':row['operator_id'],'facility_id':row['facility_id'],
      'run_id':row['run_id'],'rule_version_id':row['rule_version_id'],'classification':row['classification'],'eligibility':row['eligibility'],
      'confidence':loads(row['confidence_json']),'summary':row['rationale'] or '',
      'decision_state':('approved' if dec['decision']=='approve' else 'rejected') if dec else 'pending',
      'execution_state':ex[0] if ex else 'not_started','created_at':row['created_at']}
    if not detail:return result
    expected=loads(row['preconditions_json'])
    operations=[]
    for i,op in enumerate(ops,1):
        before=expected.get(op.get('account_id'),{})
        operations.append({'ordinal':i,'kind':op['kind'],'account_id':op.get('account_id'),'depends_on_ordinal':1 if '$created_account_id' in op['fields'].values() else None,
          'changes':[{'field':k,'before':before.get(k),'after':v,'source':'policy' if k in ('status','parent_id','successor_id','duplicate_id','note') else 'source','evidence_ids':['policy']} for k,v in op['fields'].items()]})
    previous=[]
    for d in conn.execute("SELECT d.*, v.revision_number FROM decisions d JOIN proposal_revisions v ON v.id=d.revision_id WHERE v.proposal_id=? AND d.decision IN ('approve','reject') ORDER BY d.decided_at DESC",(row['proposal_id'],)).fetchall():
        ex=conn.execute('SELECT status FROM execution_attempts WHERE decision_id=? ORDER BY attempt_number DESC LIMIT 1',(d['id'],)).fetchone()
        previous.append({'decision_id':d['id'],'revision_id':d['revision_id'],'revision_number':d['revision_number'],'decided_at':d['decided_at'],'rationale':d['rationale'],'execution_state':ex[0] if ex else 'not_started','decision':d['decision']})
    from .advice import PROMPT_VERSION
    analysis=conn.execute('SELECT * FROM ai_analyses WHERE revision_id=? AND prompt_version=? ORDER BY created_at DESC LIMIT 1',(row['id'],PROMPT_VERSION)).fetchone()
    from .advice import analysis_view
    result.update(decision_id=dec['id'] if dec else None,source_record=ev['source_record'],account_records=[account_view(a,row['created_at'],'current' if a['id'] in expected else 'candidate') for a in ev['accounts']],
                  candidates=ev['candidates'],evidence=ev['evidence'],operations=operations,
                  editable_fields=['name','address','city','state','postal_code','care_offerings'] if row['classification'] in ('correction','reparent','create','protected_transition','ambiguous') else [],
                  manual_edit=_manual_edit(conn,row) if manual else None,
                  blocked_reasons=[row['rationale']] if row['eligibility']!='eligible' else [],ai_analysis_id=analysis['id'] if analysis else None,ai_analysis=analysis_view(analysis) if analysis else None,previous_approvals=previous)
    return result

REVISION_SELECT='SELECT v.*,p.operator_id,p.facility_id FROM proposal_revisions v JOIN proposals p ON v.proposal_id=p.id'
def list_proposals(conn,operator=None,detail=False):
    active=active_revisions(conn,operator)
    rows=conn.execute(REVISION_SELECT+' ORDER BY v.created_at DESC,v.revision_number DESC').fetchall()
    active_by_proposal={}
    for r in rows:
        if r['id'] in active:
            active_by_proposal[r['proposal_id']] = r['revision_number']
    return [proposal_view(conn,r,detail,manual=False) for r in rows if (not operator or r['operator_id']==operator) and (r['id'] in active or (conn.execute('SELECT 1 FROM decisions WHERE revision_id=?',(r['id'],)).fetchone() and active_by_proposal.get(r['proposal_id'], r['revision_number']) <= r['revision_number']))]
# Historical links may specify the exact revision. Without one, show the current revision of that proposal.
def get_proposal(conn,pid,revision=None):
    active=active_revisions(conn)
    rows=conn.execute(REVISION_SELECT+' WHERE proposal_id=? ORDER BY revision_number DESC',(pid,)).fetchall()
    row=next((r for r in rows if r['id']==revision),None) if revision else next((r for r in rows if r['id'] in active),None) or (rows[0] if rows else None)
    return proposal_view(conn,row,True) if row else None
# Read from local snapshots instead of silently fetching a new version of the source record.
def facility_detail(conn,fid,proposals=None):
    r=conn.execute('SELECT * FROM facilities WHERE id=?',(fid,)).fetchone()
    if not r:return None
    result=facility_view(r)
    links=conn.execute('SELECT l.*,s.canonical_json FROM account_links l JOIN crm_snapshots s ON s.id=l.crm_snapshot_id WHERE l.facility_id=? ORDER BY l.observed_at DESC',(fid,)).fetchall()
    seen=set();accounts=[]
    for l in links:
        if l['account_id'] not in seen:
            accounts.append(account_view(loads(l['canonical_json']),l['observed_at'],l['relation']));seen.add(l['account_id'])
    source=conn.execute('SELECT * FROM source_snapshots WHERE facility_id=? ORDER BY observed_at DESC LIMIT 1',(fid,)).fetchone()
    evidence=[{'id':source['id'],'source_kind':'website','observed_at':source['observed_at'],'label':'Operator website','reference':source['source_ref'],'details':loads(source['canonical_json'])}] if source else []
    listed=list_proposals(conn,r['operator_id']) if proposals is None else proposals
    result.update(accounts=accounts,evidence=evidence,proposal_ids=list(dict.fromkeys(p['id'] for p in listed if p['facility_id']==fid)))
    return result
# Build the timeline from observed records, proposals and execution history; these dates are observation dates.
def timeline(conn,fid):
    events=[]
    for r in conn.execute('SELECT * FROM source_snapshots WHERE facility_id=?',(fid,)):
        events.append(dict(id=r['id'],kind='source_snapshot',observed_at=r['observed_at'],effective_at=None,summary='Website location observed',reference_id=r['id']))
    for r in conn.execute('SELECT DISTINCT s.id,s.account_id,s.observed_at FROM account_links l JOIN crm_snapshots s ON s.id=l.crm_snapshot_id WHERE l.facility_id=?',(fid,)):
        events.append(dict(id=r['id'],kind='crm_snapshot',observed_at=r['observed_at'],effective_at=None,summary='CRM account observed: '+r['account_id'],reference_id=r['id']))
    for r in conn.execute('SELECT * FROM ownership_observations WHERE facility_id=?',(fid,)):
        events.append(dict(id=r['id'],kind='ownership_observation',observed_at=r['observed_at'],effective_at=r['effective_at'],summary='Ownership observation: '+str(loads(r['evidence_json'])),reference_id=r['id']))
    for r in conn.execute(REVISION_SELECT+' WHERE p.facility_id=?',(fid,)):
        events.append(dict(id=r['id'],kind='proposal_revision',observed_at=r['created_at'],effective_at=None,summary=r['rationale'],reference_id=r['id']))
        dec=conn.execute('SELECT * FROM decisions WHERE revision_id=?',(r['id'],)).fetchone()
        if dec:
            events.append(dict(id=dec['id'],kind='decision',observed_at=dec['decided_at'],effective_at=None,summary=dec['decision'],reference_id=dec['id']))
            for attempt in conn.execute('SELECT * FROM execution_attempts WHERE decision_id=?',(dec['id'],)):
                events.append(dict(id=attempt['id'],kind='execution',observed_at=attempt['finished_at'] or attempt['started_at'],effective_at=None,summary='Execution status: '+attempt['status'],reference_id=dec['id']))
    return sorted(events,key=lambda e:e['observed_at'],reverse=True)
def audit_view(r):
    d=dict(r);d['revision_id']=d.pop('proposal_revision_id');d['detail']=loads(d.pop('detail_json'));return d
