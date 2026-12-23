"""Gemini-only advisory service. No tools, CRM credentials, raw records or decision authority."""
import json,re,threading
import httpx
from .reconciliation import uid,now,js,loads,digest

# A prompt version participates in the cache key. Change it when the advisory instructions or output contract change.
PROMPT_VERSION='evidence-v5'
_analyze_lock=threading.Lock()
KINDS={'evidence','conflict','alternative','risk','question','pattern'}
RECOMMENDATIONS={'approve','reject','investigate','consider_alternative'}
CLASSIFICATIONS={'correction','reparent','create','duplicate','absence','protected_transition','ambiguous'}
OUTPUT_SCHEMA={
    'type':'object','properties':{
        'findings':{'type':'array','maxItems':6,'items':{'type':'object','properties':{
            'kind':{'type':'string','enum':sorted(KINDS)},'message':{'type':'string'},
            'evidence_ids':{'type':'array','items':{'type':'string'},'minItems':1},
            'uncertain':{'type':'boolean'}},'required':['kind','message','evidence_ids','uncertain']}},
        'recommendation':{'type':['string','null'],'enum':sorted(RECOMMENDATIONS)+[None]}},
    'required':['findings','recommendation']}

# Read only the provider response text, reject an unfinished response, then parse the structured JSON.
def response_json(response):
    candidate=response.json()['candidates'][0]
    if candidate.get('finishReason') not in (None,'STOP'):
        raise ValueError('Incomplete provider response.')
    parts=candidate['content']['parts']
    return json.loads(''.join(p.get('text','') for p in parts if not p.get('thought')))

FIELD_LABELS={'name':'name','address':'address','city':'city','state':'state','postal_code':'ZIP code','care_offerings':'care offered','parent_id':'parent company','status':'status','note':'note','successor_id':'successor account','duplicate_id':'duplicate of'}
ACTION_LABELS={
    'correction':'Update the existing CRM account so its details match the website listing.',
    'reparent':'Move the existing CRM account under this operator.',
    'create':'Create a new CRM account for this website listing.',
    'duplicate':'Mark the extra CRM account as a duplicate of the account that should be kept.',
    'absence':'Mark a CRM account that is no longer on the website for review.',
    'protected_transition':'Keep the old CRM account and open a new account under this operator.',
    'ambiguous':'Choose which CRM account this website listing belongs to.',
}

def _plain_value(value, names):
    if value is None or value=='':return 'empty'
    if value=='$created_account_id':return 'the new account'
    if isinstance(value,(list,tuple)):return ', '.join(str(x) for x in value) or 'empty'
    if isinstance(value,str) and value in names:return names[value]
    return str(value)

def proposal_evidence(row, ev):
    accounts={a['id']:a for a in ev.get('accounts') or []}
    names={a['id']:a.get('name') or a['id'] for a in accounts.values()}
    for a in accounts.values():
        if a.get('parent_id') and a.get('parent_name'):
            names.setdefault(a['parent_id'], a['parent_name'])
    source=ev.get('source_record') or {}
    ops=loads(row['operation_json'])
    prior=loads(row['preconditions_json'])
    proposed=[]
    for op in ops:
        target=accounts.get(op.get('account_id')) or prior.get(op.get('account_id')) or {}
        changes=[]
        for field, after in op.get('fields', {}).items():
            before=target.get(field)
            changes.append({'field':FIELD_LABELS.get(field, field.replace('_',' ')), 'crm_now':_plain_value(before, names), 'proposed':_plain_value(after, names)})
        proposed.append({'action':'create a new account' if op.get('kind')=='create' else 'update '+ (target.get('name') or 'the CRM account'), 'changes':changes})
    candidates=[]
    for x in ev.get('candidates') or []:
        acct=accounts.get(x.get('account_id')) or {}
        signals=[]
        for s in x.get('signals') or []:
            signals.append({'field':FIELD_LABELS.get(s.get('field'), str(s.get('field','')).replace('_',' ')), 'website':_plain_value(s.get('source_value'), names), 'crm':_plain_value(s.get('account_value'), names), 'result':s.get('state')})
        candidates.append({'id':'candidate-'+str(x['rank']), 'account':acct.get('name') or x.get('account_id'), 'score':x.get('identity_score'), 'conflict_count':len(x.get('conflicts') or []),
                           'crm':{'name':acct.get('name'), 'address':acct.get('address'), 'city':acct.get('city'), 'state':acct.get('state'), 'postal_code':acct.get('postal_code'), 'parent':acct.get('parent_name') or names.get(acct.get('parent_id'), acct.get('parent_id')), 'status':acct.get('status')},
                           'comparisons':signals, 'conflicts':[str(c) for c in (x.get('conflicts') or [])]})
    billing=[]
    for a in accounts.values():
        if a['id'] in prior or any(op.get('account_id')==a['id'] for op in ops):
            billing.append({'account':a.get('name'), 'parent':a.get('parent_name') or names.get(a.get('parent_id'), a.get('parent_id')), 'status':a.get('status'), 'lifetime_revenue':a.get('lifetime_revenue'), 'outstanding_receivables':a.get('outstanding_ar')})
    website=None
    if source:
        website={'name':source.get('name'), 'address':source.get('address'), 'city':source.get('city'), 'state':source.get('state'), 'postal_code':source.get('postal_code'), 'care_offered':_plain_value(source.get('care_offerings'), names)}
    return {'classification':row['classification'],'eligibility':row['eligibility'],'confidence':loads(row['confidence_json']).get('identity'),
            'proposed_fix':ACTION_LABELS.get(row['classification'], row['classification']),
            'reason':row['rationale'],
            'website_listing':website,
            'proposed_changes':proposed,
            'billing':billing,
            'signals':candidates,
            'evidence_ids':['policy','source','crm'] if source else ['policy','crm']}

def safe_data(data):
    # This is a closed schema, not a filter over arbitrary source text.
    def count(v):return type(v) is int and 0<=v<=100000
    def score(v):return v is None or type(v) in (int,float) and 0<=v<=1
    if 'classification' in data:
        return (data['classification'] in CLASSIFICATIONS and data['eligibility'] in {'eligible','review_required','blocked'}
                and score(data['confidence']) and len(data['signals'])<=8 and
                all(re.fullmatch(r'candidate-[1-8]',s['id']) and score(s['score']) and count(s['conflict_count']) for s in data['signals']))
    learning=data.get('learning_metrics')
    learning_ok=learning is None or (isinstance(learning,dict) and set(learning)=={'labelled_cases','review_outcomes','baseline_precision','candidate_precision','baseline_recall','candidate_recall','historical_cases','baseline_agreement','candidate_agreement'} and all(count(learning[k]) for k in ('labelled_cases','review_outcomes','historical_cases','baseline_agreement','candidate_agreement')) and all(score(learning[k]) for k in ('baseline_precision','candidate_precision','baseline_recall','candidate_recall')))
    return (learning_ok and data['coverage'] in {'complete','partial','failed','unknown'} and
            all(v is None or count(v) for v in (data['location_count'],data['match_count'])) and
            isinstance(data['classification_counts'],dict) and
            all(k in CLASSIFICATIONS and count(v) for k,v in data['classification_counts'].items()))



def ping(settings, transport=None):
    """Verify real generation with a synthetic payload; no database or CRM access."""
    model=settings.gemini_model or ''
    if not settings.gemini_configured or not re.fullmatch(r'gemini-[a-z0-9.-]+',model):
        return {'gemini_reachable':False,'status':'not_configured'}
    try:
        with httpx.Client(timeout=20,follow_redirects=False,transport=transport) as client:
            response=client.post(
                'https://generativelanguage.googleapis.com/v1beta/models/'+model+':generateContent',
                headers={'x-goog-api-key':settings.gemini_api_key},
                json={'contents':[{'parts':[{'text':'Return only the JSON object {"ok": true}.'}]}],
                      'generationConfig':{'responseMimeType':'application/json','maxOutputTokens':1024}})
            response.raise_for_status()
            parts=response.json()['candidates'][0]['content']['parts']
            result=json.loads(''.join(p.get('text','') for p in parts if not p.get('thought')))
            if result!={'ok':True}:raise ValueError()
        return {'gemini_reachable':True,'status':'ready'}
    except httpx.HTTPStatusError as exc:
        return {'gemini_reachable':False,'status':'provider_error','http_status':exc.response.status_code}
    except httpx.HTTPError:
        return {'gemini_reachable':False,'status':'connection_error'}
    except (ValueError,TypeError,KeyError,IndexError,AttributeError):
        return {'gemini_reachable':False,'status':'invalid_response'}


# Exactly one subject is allowed. Advice is tied to that proposal revision or run, never to a mutable global context.
def analyze(conn,settings,revision_id=None,run_id=None,transport=None):
    with _analyze_lock:
        return _analyze(conn,settings,revision_id,run_id,transport)

def _analyze(conn,settings,revision_id=None,run_id=None,transport=None):
    if bool(revision_id)==bool(run_id):raise ValueError('Select exactly one revision or run.')
    if revision_id:
        r=conn.execute('SELECT * FROM proposal_revisions WHERE id=?',(revision_id,)).fetchone()
        if not r:raise ValueError('Revision not found.')
        ev=loads(r['evidence_json'])
        data=proposal_evidence(r, ev)
    else:
        r=conn.execute('SELECT * FROM runs WHERE id=?',(run_id,)).fetchone()
        if not r:raise ValueError('Run not found.')
        m=loads(r['metrics_json']);data={'coverage':r['coverage_state'],'location_count':m.get('locations'),'match_count':m.get('matched'),'classification_counts':m.get('classification_counts',{}),'evidence_ids':['run_metrics']}
        # Optional controlled-learning assistance: only an evaluated version's aggregate metrics.
        # No labels, reviewer notes, record IDs, or proposed rule weights are sent.
        evaluated=conn.execute("SELECT evaluation_json FROM rule_versions WHERE evaluation_json IS NOT NULL ORDER BY version DESC LIMIT 1").fetchone()
        if evaluated:
            e=loads(evaluated[0]);b=e.get('baseline',{});a=e.get('candidate',{});h=e.get('historical_review_agreement',{})
            data['learning_metrics']={'labelled_cases':e.get('labelled_cases'),'review_outcomes':e.get('review_outcomes'),
                'baseline_precision':b.get('precision'),'candidate_precision':a.get('precision'),'baseline_recall':b.get('recall'),'candidate_recall':a.get('recall'),
                'historical_cases':h.get('cases'),'baseline_agreement':h.get('baseline'),'candidate_agreement':h.get('candidate')}
            data['evidence_ids'].append('learning_metrics')
    # Reuse an existing valid result only when the evidence, prompt and model match. This also saves free-tier quota.
    fingerprint=digest([revision_id,run_id,data]);model=settings.gemini_model or 'not-configured'
    previous=conn.execute('SELECT * FROM ai_analyses WHERE evidence_fingerprint=? AND prompt_version=? AND model=?',(fingerprint,PROMPT_VERSION,model)).fetchone()
    if previous and previous['status']=='ready':return analysis_view(previous)
    aid=previous['id'] if previous else uid();ts=now();status='unavailable';result={'findings':[],'recommendation':None,'fallback_explanation':'Evidence review remains available without the advisory service.'}
    # Validate the abstract payload locally before contacting Gemini. Raw CRM fields never belong in this request.
    if not safe_data(data):
        status='blocked'
    elif settings.gemini_configured and re.fullmatch(r'gemini-[a-z0-9.-]+',model):
        instruction='You are helping a reviewer decide whether a proposed CRM fix is the right correction. Use only the supplied evidence. Name the website listing and the CRM accounts. State the proposed fix in plain words, including the exact fields that would change and the values before and after. Say whether the website listing and the chosen CRM account are the same facility, and which field differences support that. Mention another account only if it is a real alternative, and say why it is better or worse. Say what the reviewer should check before approving. Do not use semicolons. Do not mention internal labels such as candidate-1, confidence scores, conflict counts, or decimals. Do not say the reviewer should manually verify everything. Never approve, change, or carry out an action. Return at most four short findings, each message under 280 characters. Return JSON with findings [{kind,message,evidence_ids,uncertain}] and recommendation (approve,reject,investigate,consider_alternative,or null). All findings must reference provided evidence IDs. No invented facts.'
        if not revision_id:
            instruction='Summarize this reconciliation run for a reviewer in plain everyday language. Do not use semicolons. If learning_metrics appears, describe the comparison in plain words. Never approve, change, or carry out an action. Return at most four short findings. Return JSON with findings [{kind,message,evidence_ids,uncertain}] and recommendation (approve,reject,investigate,consider_alternative,or null).'
        try:
            with httpx.Client(timeout=20,follow_redirects=False,transport=transport) as client:
                response=client.post('https://generativelanguage.googleapis.com/v1beta/models/'+model+':generateContent',
                  headers={'x-goog-api-key':settings.gemini_api_key},json={'contents':[{'parts':[{'text':instruction+'\n'+js(data)}]}],
                  'generationConfig':{'responseMimeType':'application/json','responseJsonSchema':OUTPUT_SCHEMA,'maxOutputTokens':2048}})
                response.raise_for_status()
                payload=response_json(response)
            # Check that every finding refers to evidence actually sent and that its response fits the local contract.
            allowed=set(data['evidence_ids'])|{x['id'] for x in data.get('signals',[])}
            if not isinstance(payload,dict) or set(payload)!={'findings','recommendation'}:raise ValueError()
            findings=payload['findings']; rec=payload.get('recommendation')
            if not isinstance(findings,list) or len(findings)>12 or (rec is not None and rec not in RECOMMENDATIONS):raise ValueError()
            for f in findings:
                if set(f)!={'kind','message','evidence_ids','uncertain'} or f['kind'] not in KINDS or not isinstance(f['message'],str) or len(f['message'])>1200 or not isinstance(f['uncertain'],bool) or not isinstance(f['evidence_ids'],list) or not f['evidence_ids'] or not set(f['evidence_ids']).issubset(allowed):raise ValueError()
                f['message']=plain_message(f['message'])
            result={'findings':findings,'recommendation':rec,'fallback_explanation':None};status='ready'
        except httpx.HTTPStatusError as exc:
            status='unavailable';result['fallback_explanation']=f'Advisory service returned HTTP {exc.response.status_code}. Review can continue without it.'
        except httpx.HTTPError:status='unavailable'
        except (ValueError,TypeError,KeyError,IndexError,AttributeError):status='invalid'
    # Store the advisory result separately from decisions. A recommendation cannot perform a write or promote a rule.
    if previous:conn.execute('UPDATE ai_analyses SET status=?,result_json=?,created_at=? WHERE id=?',(status,js(result),ts,aid))
    else:conn.execute('INSERT INTO ai_analyses VALUES (?,?,?,?,?,?,?,?,?)',(aid,revision_id,run_id,fingerprint,PROMPT_VERSION,model,status,js(result),ts))
    return analysis_view(conn.execute('SELECT * FROM ai_analyses WHERE id=?',(aid,)).fetchone())


def plain_message(message):
    text=re.sub(r'\s*;\s*','. ',message)
    text=re.sub(r'\bcandidate-(\d+)\b',lambda m:'the closest account' if m.group(1)=='1' else 'another possible account',text,flags=re.I)
    text=re.sub(r'(^|[.!?]\s+)([a-z])',lambda m:m.group(1)+m.group(2).upper(),text)
    return re.sub(r'\s{2,}',' ',text).strip()


def analysis_view(row):
    r=loads(row['result_json']) if row['result_json'] else {}
    return {'id':row['id'],'revision_id':row['revision_id'],'run_id':row['run_id'],'status':row['status'],'advisory':True,
            'model':None if row['model']=='not-configured' else row['model'],'prompt_version':row['prompt_version'],
            'findings':r.get('findings',[]),'recommendation':r.get('recommendation'),'fallback_explanation':r.get('fallback_explanation'),'created_at':row['created_at']}
