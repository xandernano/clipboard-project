"""Gemini-only advisory service. No tools, CRM credentials, raw records or decision authority."""
import json,re
import httpx
from .reconciliation import uid,now,js,loads,digest

# A prompt version participates in the cache key. Change it when the advisory instructions or output contract change.
PROMPT_VERSION='evidence-v3'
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
    if bool(revision_id)==bool(run_id):raise ValueError('Select exactly one revision or run.')
    if revision_id:
        r=conn.execute('SELECT * FROM proposal_revisions WHERE id=?',(revision_id,)).fetchone()
        if not r:raise ValueError('Revision not found.')
        ev=loads(r['evidence_json'])
        # Only abstract labels and scores; no names, addresses, IDs, notes or amounts.
        data={'classification':r['classification'],'eligibility':r['eligibility'],'confidence':loads(r['confidence_json'])['identity'],
              'signals':[{k:v for k,v in {'id':'candidate-'+str(x['rank']),'score':x['identity_score'],'conflict_count':len(x['conflicts'])}.items()} for x in ev['candidates']],
              'evidence_ids':['policy','source','crm'] if ev['source_record'] else ['policy','crm']}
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
        instruction='Analyze only the supplied evidence signals. Explain conflict, risk, alternatives and questions. If learning_metrics appears, discuss regression comparison and limitations; reviewer outcomes are not ground truth and synthetic metrics are not real-world accuracy. Never make an approval, change, or execute an action. Return at most six concise findings (each message under 300 characters). Return JSON with findings [{kind,message,evidence_ids,uncertain}] and recommendation (approve,reject,investigate,consider_alternative,or null). All findings must reference provided IDs. No invented facts.'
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
            result={'findings':findings,'recommendation':rec,'fallback_explanation':None};status='ready'
        except httpx.HTTPStatusError as exc:
            status='unavailable';result['fallback_explanation']=f'Advisory service returned HTTP {exc.response.status_code}. Review can continue without it.'
        except httpx.HTTPError:status='unavailable'
        except (ValueError,TypeError,KeyError,IndexError,AttributeError):status='invalid'
    # Store the advisory result separately from decisions. A recommendation cannot perform a write or promote a rule.
    if previous:conn.execute('UPDATE ai_analyses SET status=?,result_json=?,created_at=? WHERE id=?',(status,js(result),ts,aid))
    else:conn.execute('INSERT INTO ai_analyses VALUES (?,?,?,?,?,?,?,?,?)',(aid,revision_id,run_id,fingerprint,PROMPT_VERSION,model,status,js(result),ts))
    return analysis_view(conn.execute('SELECT * FROM ai_analyses WHERE id=?',(aid,)).fetchone())


def analysis_view(row):
    r=loads(row['result_json']) if row['result_json'] else {}
    return {'id':row['id'],'revision_id':row['revision_id'],'run_id':row['run_id'],'status':row['status'],'advisory':True,
            'model':None if row['model']=='not-configured' else row['model'],'prompt_version':row['prompt_version'],
            'findings':r.get('findings',[]),'recommendation':r.get('recommendation'),'fallback_explanation':r.get('fallback_explanation'),'created_at':row['created_at']}
