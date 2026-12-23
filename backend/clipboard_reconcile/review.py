"""Explicit revision decisions and reviewer edits; this module makes no remote requests."""
from dataclasses import replace
from .queries import active_revisions, REVISION_SELECT, get_proposal
from .reconciliation import now,uid,js,loads,digest,audit
from .crm_reader import parse_account,AccountMapping
from .scraper import Location
from .policy import facility_plan


class ReviewError(ValueError): pass


def current(conn,revision_id):
    # Approval refers to the exact visible revision, not simply the facility ID. Old evidence cannot authorize a new change.
    row=conn.execute(REVISION_SELECT+' WHERE v.id=?',(revision_id,)).fetchone()
    if not row or revision_id not in active_revisions(conn,row['operator_id']):
        raise ReviewError('Proposal is no longer current; refresh the review queue.')
    # Even a previously complete proposal is blocked if the latest run could not establish reliable coverage.
    latest=conn.execute('SELECT status,coverage_state FROM runs WHERE operator_id=? ORDER BY created_at DESC LIMIT 1',(row['operator_id'],)).fetchone()
    if not latest or latest['status']!='completed' or latest['coverage_state']!='complete':
        raise ReviewError('Latest ingestion is not complete. Run reconciliation again.')
    if conn.execute('SELECT 1 FROM decisions WHERE revision_id=?',(revision_id,)).fetchone():
        raise ReviewError('This revision has already been decided.')
    return row


def decide(conn,revision_id,decision,rationale=None,*,write_available=False):
    # This transaction records the reviewer decision and feedback together. No CRM call occurs in this module.
    if decision not in ('approve','reject'): raise ReviewError('Invalid decision.')
    conn.execute('BEGIN IMMEDIATE')
    try:
        row=current(conn,revision_id)
        # Rejecting needs no writer. Approving requires both a writable environment and an eligible nonempty plan.
        if decision=='approve':
            if not write_available: raise ReviewError('CRM changes are disabled. No approval was recorded.')
            if row['eligibility']!='eligible' or not loads(row['operation_json']):
                raise ReviewError('This revision must be corrected before approval.')
        did=uid();ts=now()
        conn.execute('INSERT INTO decisions VALUES (?,?,?,?,?,?,?)',(did,revision_id,decision,'local-reviewer',None,rationale,ts))
        conn.execute('INSERT INTO feedback VALUES (?,?,?,?,?,?)',(uid(),revision_id,did,'review_outcome',js({'decision':decision,'rationale':rationale}),ts))
        audit(conn,'review_'+decision,row['operator_id'],row['run_id'],{'rationale':rationale},revision_id,did)
        conn.commit()
        return {'id':did,'revision_id':revision_id,'decision':decision,'decided_at':ts,'execution_state':'not_started'}
    except Exception:
        conn.rollback();raise


def revise(conn,pid,expected_revision_id,alternative_account_id,field_edits,rationale,evidence_ids):
    # A manual edit is a new evidence-backed revision; require a reason so future reviewers can understand it.
    if not rationale or not rationale.strip(): raise ReviewError('Explain your proposed correction.')
    conn.execute('BEGIN IMMEDIATE')
    try:
        row=current(conn,expected_revision_id)
        if row['proposal_id']!=pid:raise ReviewError('Revision does not belong to proposal.')
        ev=loads(row['evidence_json']); existing=loads(row['operation_json']); prior=loads(row['preconditions_json'])
        if row['classification'] in ('duplicate','absence') or not ev['source_record']:
            raise ReviewError('This classification cannot be changed through field editing.')
        if not set(evidence_ids).issubset({x['id'] for x in ev['evidence']}):raise ReviewError('Unknown evidence reference.')
        # Only facility-facing fields are editable. Billing fields, parent links and system IDs cannot be overridden here.
        allowed={'name','address','city','state','postal_code','care_offerings'}
        edits={}
        for item in field_edits:
            k,v=item['field'],item['value']
            if k not in allowed or k in edits:raise ReviewError('Invalid or repeated editable field.')
            if k=='care_offerings':
                if not isinstance(v,list) or not v or not all(isinstance(x,str) and x.strip() for x in v):raise ReviewError('Care offerings must be a list of values.')
            elif not isinstance(v,str) or not v.strip():raise ReviewError('Field must contain text.')
            if k=='postal_code' and not (len(v)==5 and v.isdigit()):raise ReviewError('Use a five-digit ZIP code.')
            if k=='state' and (len(v)!=2 or not v.isalpha()):raise ReviewError('Use a two-letter state.')
            edits[k]=v
        source={**ev['source_record'],**edits}
        loc=Location(next((x['reference'] for x in ev['evidence'] if x['source_kind']=='website'),'review'),**source)
        # An alternative must come from the observed evidence; do not accept an arbitrary CRM ID from the browser.
        selected=alternative_account_id or (next(iter(prior)) if prior and row['classification']!='ambiguous' else None)
        if row['classification']=='ambiguous' and not selected:raise ReviewError('Select an alternative CRM account.')
        account=None
        if selected:
            raw=next((a for a in ev['accounts'] if a['id']==selected),None)
            if not raw:raise ReviewError('Selected account is not part of the observed evidence.')
            account=parse_account(raw,AccountMapping())
            if account.successor_id or account.duplicate_id or (account.status or '').casefold()=='inactive':raise ReviewError('Historical or inactive account cannot be selected.')
        parent=next((x['fields'].get('parent_id') for x in existing if x['fields'].get('parent_id')),None)
        # When an earlier plan did not specify a parent, identify it from the original run snapshots.
        if not parent:
            op=conn.execute('SELECT name FROM operators WHERE id=?',(row['operator_id'],)).fetchone()[0]
            from .matching import norm
            matches=[loads(x[0]) for x in conn.execute('SELECT canonical_json FROM crm_snapshots WHERE run_id=?',(row['run_id'],))]
            candidates=[a['id'] for a in matches if norm(a['name']).removesuffix(' parent account')==norm(op) and any(x.get('parent_id')==a['id'] for x in matches)]
            if len(candidates)!=1:raise ReviewError('Parent identity unavailable.')
            parent=candidates[0]
        # Reapply the same policy after manual edits, particularly the CHOW gate. A reviewer cannot bypass it by editing fields.
        plan=facility_plan(loc,account,parent)
        if not plan:raise ReviewError('No change remains. Reject the original proposal instead.')
        from .reconciliation import stable_account
        expected={account.id:stable_account(account)} if account else {}
        # Persist a new immutable revision instead of altering the prior proposal or its evidence.
        fingerprint=digest([pid,plan.eligibility,plan.operations,expected,source])
        if conn.execute('SELECT 1 FROM proposal_revisions WHERE fingerprint=?',(fingerprint,)).fetchone():raise ReviewError('This exact revision already exists.')
        rid=uid();ts=now()
        ev['evidence'].append({'id':'review-'+rid,'source_kind':'reviewer','observed_at':ts,'label':'Reviewer correction','reference':None,'details':{'fields':edits,'alternative_account_id':alternative_account_id,'rationale':rationale,'evidence_ids':evidence_ids}})
        confidence=loads(row['confidence_json']);confidence['explanation']='Reviewer supplied an explicit correction; policy re-evaluated.'
        conn.execute('INSERT INTO proposal_revisions VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',(rid,pid,row['id'],row['run_id'],row['rule_version_id'],row['revision_number']+1,fingerprint,plan.classification,plan.eligibility,js(confidence),js(ev),js(plan.operations),js(expected),plan.reason,ts))
        # Replace the active revision wherever a run refers to it.
        for run in conn.execute("SELECT id,metrics_json FROM runs WHERE operator_id=? AND status='completed'",(row['operator_id'],)).fetchall():
            m=loads(run['metrics_json'])
            if expected_revision_id in m.get('active_revision_ids',[]):
                m['active_revision_ids']=[rid if x==expected_revision_id else x for x in m['active_revision_ids']]
                conn.execute('UPDATE runs SET metrics_json=? WHERE id=?',(js(m),run['id']))
        audit(conn,'proposal_revised',row['operator_id'],row['run_id'],{'rationale':rationale},rid)
        conn.commit()
        return get_proposal(conn,pid,rid)
    except Exception:
        conn.rollback();raise
