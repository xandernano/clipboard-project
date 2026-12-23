"""Versioned rule configuration; evaluate before explicit promotion."""
from dataclasses import asdict
from .matching import MatchRules,candidate
from .scraper import Location
from .crm_reader import parse_account,AccountMapping
from .reconciliation import now,uid,js,loads,audit

def view(r):
    return {'id':r['id'],'version':r['version'],'status':r['status'],'config':asdict(MatchRules(**loads(r['config_json']))),
            'evaluation':loads(r['evaluation_json']) if r['evaluation_json'] else None,'created_at':r['created_at'],'promoted_at':r['promoted_at']}
# Draft from the active version; validate the candidate without changing what the pipeline currently uses.
def draft(c,base,config,rationale):
    if not rationale.strip():raise ValueError('Rationale required.')
    r=c.execute("SELECT * FROM rule_versions WHERE id=? AND status='active'",(base,)).fetchone()
    if not r:raise ValueError('Active rule changed.')
    m=asdict(MatchRules(**config));rid=uid();v=c.execute('SELECT coalesce(max(version),0)+1 FROM rule_versions').fetchone()[0]
    c.execute('INSERT INTO rule_versions VALUES (?,?,?,?,?,?,?)',(rid,v,'draft',js(m),None,now(),None))
    audit(c,'rule_drafted',None,None,{'id':rid,'rationale':rationale})
    return view(c.execute('SELECT * FROM rule_versions WHERE id=?',(rid,)).fetchone())
def evaluate(c,rid):
    r=c.execute("SELECT * FROM rule_versions WHERE id=? AND status IN ('draft','evaluated')",(rid,)).fetchone()
    if not r:raise ValueError('Draft not found.')
    active=c.execute("SELECT * FROM rule_versions WHERE status='active'").fetchone()
    rules=MatchRules(**loads(r['config_json']));base=MatchRules(**loads(active['config_json']))
    # Use labelled invented examples as a small regression suite, including a rename, wrong parent and competing location.
    l=Location('https://example.test/a','Example Manor','12 Oak St','Example','OH','12345',('Assisted Living',))
    cases=[({'name':'Example Manor','address':'12 Oak Street','city':'Example','state':'OH','postal_code':'12345'},True),
           ({'name':'Old Name','address':'12 Oak St','city':'Example','state':'OH','postal_code':'12345'},True),
           ({'name':'Example Manor','address':'99 Oak St','city':'Different','state':'OH','postal_code':'12345'},False),
           ({'name':'Example Manor','address':'12 Oak St','city':'Example','state':'MI','postal_code':'12345'},False),
           ({'name':'Example Manor','address':'12 Oak St','city':'Example','state':'OH','postal_code':'12345','parent_id':'wrong-parent'},True),
           ({'name':'Old Name','address':None,'city':'Example','state':'OH','postal_code':'12345'},False),
           ({'name':'Other Manor','address':'99 Pine St','city':'Example','state':'OH','postal_code':'12345'},False)]
    # Measure precision and recall against those labels. These are regression checks, not calibrated production accuracy.
    def metrics(rule):
        tp=fp=fn=0
        for raw,truth in cases:
            account=parse_account({'id':'test',**raw},AccountMapping())
            match=candidate(l,account,rule);pred=match.strong and match.score>=rule.threshold
            tp+=pred and truth;fp+=pred and not truth;fn+=not pred and truth
        return {'precision':tp/(tp+fp) if tp+fp else 0,'recall':tp/(tp+fn) if tp+fn else 0,'false_positives':fp}
    before,after=metrics(base),metrics(rules)
    # Historical review results guide investigation, not ground truth. Only explicit decisions
    # on identity-bearing revisions are used; rejection can have non-identity reasons.
    history=[]
    for h in c.execute("SELECT f.label_json,v.evidence_json,v.classification FROM feedback f JOIN proposal_revisions v ON v.id=f.revision_id WHERE f.label_kind='review_outcome'"):
        evidence=loads(h['evidence_json']); label=loads(h['label_json'])
        if not evidence.get('source_record') or not evidence.get('accounts') or h['classification'] not in ('correction','reparent','protected_transition'):continue
        try:
            site=Location('historical',**evidence['source_record']); a=parse_account(evidence['accounts'][0],AccountMapping())
            history.append((site,a,label.get('decision')=='approve'))
        except (ValueError,TypeError):continue
    def agreement(rule):
        return sum((lambda ca: ca.strong and ca.score>=rule.threshold)(candidate(site,a,rule))==accepted for site,a,accepted in history)
    # Store the baseline identity and evaluation ID so later promotion cannot rely on an out-of-date comparison.
    evaluation={'id':uid(),'baseline_rule_id':active['id'],'labelled_cases':len(cases),'baseline':before,'candidate':after,
                'passed':after['precision']>=before['precision'] and after['recall']>=before['recall'],
                'historical_review_agreement':{'cases':len(history),'baseline':agreement(base),'candidate':agreement(rules)},
                'review_outcomes':c.execute("SELECT count(*) FROM feedback WHERE label_kind='review_outcome'").fetchone()[0],
                'limitation':'Synthetic regression cases only. Reviewer outcomes are not ground-truth labels.'}
    c.execute("UPDATE rule_versions SET status='evaluated',evaluation_json=? WHERE id=?",(js(evaluation),rid))
    return view(c.execute('SELECT * FROM rule_versions WHERE id=?',(rid,)).fetchone())
# Promotion is an explicit human action. Check the active version and passing evaluation again inside the transaction.
def promote(c,rid,active_id,evaluation_id,rationale):
    if not rationale.strip():raise ValueError('Rationale required.')
    c.execute('BEGIN IMMEDIATE')
    try:
        r=c.execute("SELECT * FROM rule_versions WHERE id=? AND status='evaluated'",(rid,)).fetchone()
        active=c.execute("SELECT * FROM rule_versions WHERE status='active'").fetchone()
        if not r or not active or active['id']!=active_id:raise ValueError('Active version or evaluated candidate changed.')
        e=loads(r['evaluation_json'])
        if not e['passed'] or e['id']!=evaluation_id or e['baseline_rule_id']!=active_id:raise ValueError('Evaluation did not pass or is stale.')
        c.execute("UPDATE rule_versions SET status='superseded' WHERE id=?",(active_id,))
        c.execute("UPDATE rule_versions SET status='active',promoted_at=? WHERE id=?",(now(),rid))
        audit(c,'rule_promoted',None,None,{'id':rid,'rationale':rationale});c.commit()
        return view(c.execute('SELECT * FROM rule_versions WHERE id=?',(rid,)).fetchone())
    except Exception:c.rollback();raise
