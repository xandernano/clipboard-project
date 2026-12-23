"""Gemini-only advisory service. No tools, CRM credentials, raw records or decision authority."""
import json,re
import httpx
from .reconciliation import uid,now,js,loads,digest

PROMPT_VERSION='evidence-v1'
KINDS={'evidence','conflict','alternative','risk','question','pattern'}
RECOMMENDATIONS={'approve','reject','investigate','consider_alternative'}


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
    fingerprint=digest([revision_id,run_id,data]);model=settings.gemini_model or 'not-configured'
    previous=conn.execute('SELECT * FROM ai_analyses WHERE evidence_fingerprint=? AND prompt_version=? AND model=?',(fingerprint,PROMPT_VERSION,model)).fetchone()
    if previous and previous['status']=='ready':return analysis_view(previous)
    aid=previous['id'] if previous else uid();ts=now();status='unavailable';result={'findings':[],'recommendation':None,'fallback_explanation':'Evidence review remains available without the advisory service.'}
    if settings.gemini_configured and re.fullmatch(r'gemini-[a-z0-9.-]+',model):
        instruction='Analyze only the supplied evidence signals. Explain conflict, risk, alternatives and questions. Never make an approval, change, or execute an action. Return JSON with findings [{kind,message,evidence_ids,uncertain}] and recommendation (approve,reject,investigate,consider_alternative,or null). All findings must reference provided IDs. No invented facts.'
        try:
            with httpx.Client(timeout=20,follow_redirects=False,transport=transport) as client:
                response=client.post('https://generativelanguage.googleapis.com/v1beta/models/'+model+':generateContent',
                  headers={'x-goog-api-key':settings.gemini_api_key},json={'contents':[{'parts':[{'text':instruction+'\n'+js(data)}]}],
                  'generationConfig':{'responseMimeType':'application/json','maxOutputTokens':1024}})
                response.raise_for_status()
                payload=json.loads(response.json()['candidates'][0]['content']['parts'][0]['text'])
            allowed=set(data['evidence_ids'])|{x['id'] for x in data.get('signals',[])}
            findings=payload['findings']; rec=payload.get('recommendation')
            if not isinstance(findings,list) or len(findings)>12 or (rec is not None and rec not in RECOMMENDATIONS):raise ValueError()
            for f in findings:
                if set(f)!={'kind','message','evidence_ids','uncertain'} or f['kind'] not in KINDS or not isinstance(f['message'],str) or len(f['message'])>1200 or not isinstance(f['uncertain'],bool) or not isinstance(f['evidence_ids'],list) or not f['evidence_ids'] or not set(f['evidence_ids']).issubset(allowed):raise ValueError()
            result={'findings':findings,'recommendation':rec,'fallback_explanation':None};status='ready'
        except httpx.HTTPError:status='unavailable'
        except (ValueError,TypeError,KeyError,IndexError):status='invalid'
    if previous:conn.execute('UPDATE ai_analyses SET status=?,result_json=?,created_at=? WHERE id=?',(status,js(result),ts,aid))
    else:conn.execute('INSERT INTO ai_analyses VALUES (?,?,?,?,?,?,?,?,?)',(aid,revision_id,run_id,fingerprint,PROMPT_VERSION,model,status,js(result),ts))
    return analysis_view(conn.execute('SELECT * FROM ai_analyses WHERE id=?',(aid,)).fetchone())


def analysis_view(row):
    r=loads(row['result_json']) if row['result_json'] else {}
    return {'id':row['id'],'revision_id':row['revision_id'],'run_id':row['run_id'],'status':row['status'],'advisory':True,
            'model':None if row['model']=='not-configured' else row['model'],'prompt_version':row['prompt_version'],
            'findings':r.get('findings',[]),'recommendation':r.get('recommendation'),'fallback_explanation':r.get('fallback_explanation'),'created_at':row['created_at']}
