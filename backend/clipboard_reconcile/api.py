"""Local application API. Normal reads use persisted observations. Approved changes write to the CRM by default."""
from contextlib import asynccontextmanager
import os
from typing import Literal,Any
from fastapi import FastAPI,HTTPException,Query,Request,Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.exceptions import RequestValidationError
from starlette.exceptions import HTTPException as StarletteHTTPException
from fastapi.responses import JSONResponse
from pydantic import BaseModel,ConfigDict,Field
from .database import connect_database,initialize_database
from .settings import Settings
from .reconciliation import seed,run_reconciliation,loads,js,now,uid,audit
from .queries import (page,run_view,operator_view,facility_view,facility_detail,timeline,list_proposals,get_proposal,audit_view,error)
from .review import decide,revise,revise_manual,revert_approval,ReviewError
from .execution import execute,RemoteWriter,ExecutionError


# Reject unknown request fields at the API boundary instead of allowing silent misspellings or arbitrary mutations.
class Strict(BaseModel): model_config=ConfigDict(extra='forbid')
class RunRequest(Strict):
    operator_id:str
    scope_kind:Literal['operator','facility']
    facility_id:str|None=None
class DecisionRequest(Strict):
    revision_id:str
    decision:Literal['approve','reject']
    rationale:str|None=None
class BulkRequest(Strict):
    revision_ids:list[str]=Field(min_length=1,max_length=100)
    rationale:str|None=None
class Edit(Strict):
    field:str
    value:Any
class RevertRequest(Strict):
    expected_revision_id:str
    rationale:str|None=None
class ManualEdit(Strict):
    action:Literal['update','create','transition']
    account_id:str|None=None
    fields:dict[str,Any]
class RevisionRequest(Strict):
    expected_revision_id:str
    alternative_account_id:str|None=None
    field_edits:list[Edit]=Field(default_factory=list)
    rationale:str=''
    evidence_ids:list[str]=Field(default_factory=list)
    manual:ManualEdit|None=None
class OperatorUpdate(Strict):
    expected_version:int
    config:dict
    enabled:bool|None=None
class OperatorConfig(Strict):
    name:str=Field(min_length=1)
    adapter_key:Literal['community_directory']
    config:dict
    enabled:bool


# Create the service with explicit settings in tests; production starts from the local environment.
def create_app(settings:Settings|None=None)->FastAPI:
    config=settings or Settings.from_env()
    @asynccontextmanager
    # Initialize local persistence before accepting requests. Do not initiate any upstream write on application startup.
    async def lifespan(app):
        initialize_database(config)
        if os.getenv('OPERATOR_NAME') and os.getenv('OPERATOR_SOURCE_URL'):
            c=connect_database(config)
            try:seed(c,os.environ['OPERATOR_NAME'],os.environ['OPERATOR_SOURCE_URL'])
            finally:c.close()
        from .scheduler import start_scheduler, stop_scheduler
        start_scheduler(config)
        try:
            yield
        finally:
            stop_scheduler()
    app=FastAPI(title='Ownership Reconciliation',version='0.2.0',lifespan=lifespan)
    origins=['http://127.0.0.1:5173','http://localhost:5173']
    app.add_middleware(CORSMiddleware,allow_origins=origins,allow_methods=['GET','POST','PATCH'],allow_headers=['Content-Type'])
    @app.exception_handler(StarletteHTTPException)
    # Keep errors in a predictable JSON envelope so the frontend can report a blocked action clearly.
    async def http_error(request,exc):
        return JSONResponse(status_code=exc.status_code,content=error('http_'+str(exc.status_code),exc.detail if isinstance(exc.detail,str) else 'Request rejected.'))
    @app.exception_handler(RequestValidationError)
    async def validation_error(request,exc):
        return JSONResponse(status_code=422,content=error('validation_error','Invalid request fields or types.'))
    @app.middleware('http')
    async def local_mutations(request:Request,call_next):
        # No browser cross-origin mutation from arbitrary websites, no form POST bypass.
        if request.method in ('POST','PATCH','DELETE') and request.headers.get('origin') and request.headers['origin'] not in origins:
            from fastapi.responses import JSONResponse
            return JSONResponse(status_code=403,content=error('origin_not_allowed','Origin not allowed.'))
        if request.method in ('POST','PATCH'):
            if request.headers.get('content-type','').split(';')[0]!='application/json':
                from fastapi.responses import JSONResponse
                return JSONResponse(status_code=415,content=error('json_required','JSON required.'))
        return await call_next(request)
    def db():
        # FastAPI may enter, use and finalize a request dependency on different worker threads.
        # Each request owns its connection; no concurrent requests share it.
        c=connect_database(config,check_same_thread=False)
        try:yield c
        finally:c.close()
    def not_found(v):
        if v is None:raise HTTPException(404,'Record not found.')
        return v
    def paginated(items,p,s):return page(items,p,s)
    def conflict(e):raise HTTPException(409,str(e))
    @app.get('/api/v1/health')
    # Readiness reflects the local database and configuration, not proof that an upstream mutation will succeed.
    def health(c=Depends(db)):
        ready=c.execute('PRAGMA user_version').fetchone()[0]==1
        return {'status':'ok' if ready else 'degraded','database':'ready' if ready else 'unavailable','gemini_configured':config.gemini_configured}
    @app.get('/api/v1/operators')
    def operators(page_num:int=Query(1,alias='page',ge=1),page_size:int=Query(100,ge=1,le=100),c=Depends(db)):
        return paginated([operator_view(r) for r in c.execute('SELECT * FROM operators ORDER BY name')],page_num,page_size)
    @app.post('/api/v1/operators',status_code=201)
    # Operator configuration is local and versioned; its URL is not a CRM write target.
    def create_operator(body:OperatorConfig,c=Depends(db)):
        from urllib.parse import urlsplit
        url=body.config.get('source_url')
        if set(body.config)!={'source_url'}:raise HTTPException(422,'Unsupported adapter configuration.')
        if not isinstance(url,str) or urlsplit(url).scheme!='https' or not urlsplit(url).hostname or urlsplit(url).username or urlsplit(url).query or urlsplit(url).fragment:raise HTTPException(422,'Valid HTTPS website source is required.')
        try:oid=seed(c,body.name,url)
        except ValueError as e:conflict(e)
        c.execute('UPDATE operators SET enabled=? WHERE id=?',(int(body.enabled),oid))
        return operator_view(c.execute('SELECT * FROM operators WHERE id=?',(oid,)).fetchone())
    @app.patch('/api/v1/operators/{operator_id}')
    def update_operator(operator_id:str,body:OperatorUpdate,c=Depends(db)):
        from urllib.parse import urlsplit
        r=not_found(c.execute('SELECT * FROM operators WHERE id=?',(operator_id,)).fetchone())
        url=body.config.get('source_url')
        if not isinstance(url,str) or urlsplit(url).scheme!='https' or not urlsplit(url).hostname or urlsplit(url).username or urlsplit(url).password or urlsplit(url).query or urlsplit(url).fragment:
            raise HTTPException(422,'Valid HTTPS origin required.')
        if set(body.config)!={'source_url'}:raise HTTPException(422,'Unsupported adapter configuration.')
        updated=c.execute('UPDATE operators SET config_json=?,config_version=config_version+1,enabled=?,updated_at=? WHERE id=? AND config_version=?',(js(body.config),r['enabled'] if body.enabled is None else int(body.enabled),now(),operator_id,body.expected_version))
        if updated.rowcount!=1:raise HTTPException(409,'The operator settings changed. Reload the page and try again.')
        audit(c,'operator_updated',operator_id,None,{'config_version':body.expected_version+1})
        return operator_view(c.execute('SELECT * FROM operators WHERE id=?',(operator_id,)).fetchone())
    @app.get('/api/v1/runs')
    def runs(operator_id:str|None=None,status:str|None=None,page_num:int=Query(1,alias='page',ge=1),page_size:int=Query(100,ge=1,le=100),c=Depends(db)):
        return page([run_view(r) for r in c.execute('SELECT * FROM runs ORDER BY created_at DESC') if (not operator_id or r['operator_id']==operator_id) and (not status or r['status']==status)],page_num,page_size)
    @app.get('/api/v1/runs/{run_id}')
    def get_run(run_id:str,c=Depends(db)):return run_view(not_found(c.execute('SELECT * FROM runs WHERE id=?',(run_id,)).fetchone()))
    @app.post('/api/v1/runs',status_code=202)
    # Even an API-triggered run only ingests, matches and persists proposals.
    def start_run(body:RunRequest,c=Depends(db)):
        if (body.scope_kind=='facility')!=bool(body.facility_id):raise HTTPException(422,'Facility scope requires a facility ID.')
        try:rid=run_reconciliation(config,operator_id=body.operator_id,facility_id=body.facility_id)
        except Exception:raise HTTPException(409,'Run failed or could not start. Check run history and configuration.') from None
        return run_view(c.execute('SELECT * FROM runs WHERE id=?',(rid,)).fetchone())
    @app.get('/api/v1/facilities')
    def facilities(operator_id:str|None=None,q:str|None=None,include:str|None=None,page_num:int=Query(1,alias='page',ge=1),page_size:int=Query(100,ge=1,le=100),c=Depends(db)):
        rows=[facility_view(r) for r in c.execute('SELECT * FROM facilities ORDER BY updated_at DESC') if not operator_id or r['operator_id']==operator_id]
        rows=[r for r in rows if not q or q.casefold() in js(r['fields']).casefold()]
        if include=='detail':
            listed=list_proposals(c,operator_id)
            details=[]
            for r in rows:
                detail=facility_detail(c,r['id'],proposals=listed)
                details.append({**detail,'timeline':timeline(c,r['id'])})
            rows=details
        return page(rows,page_num,page_size)
    @app.get('/api/v1/facilities/{facility_id}')
    def get_facility(facility_id:str,c=Depends(db)):return not_found(facility_detail(c,facility_id))
    @app.get('/api/v1/facilities/{facility_id}/timeline')
    def get_timeline(facility_id:str,page_num:int=Query(1,alias='page',ge=1),page_size:int=Query(100,ge=1,le=100),c=Depends(db)):
        not_found(facility_detail(c,facility_id));return page(timeline(c,facility_id),page_num,page_size)
    @app.get('/api/v1/proposals')
    def proposals(operator_id:str|None=None,run_id:str|None=None,classification:str|None=None,decision_state:str|None=None,execution_state:str|None=None,q:str|None=None,sort:str|None=None,confidence_tier:str|None=None,include:str|None=None,page_num:int=Query(1,alias='page',ge=1),page_size:int=Query(100,ge=1,le=100),c=Depends(db)):
        rows=list_proposals(c,operator_id,detail=include=='detail')
        filters={'run_id':run_id,'classification':classification,'decision_state':decision_state,'execution_state':execution_state}
        rows=[r for r in rows if all(not v or r[k]==v for k,v in filters.items())]
        if q:rows=[r for r in rows if q.casefold() in js(get_proposal(c,r['id'],r['revision_id'])).casefold()]
        if confidence_tier:
            def tier(r):
                v=r['confidence']['identity'];return 'unknown' if v is None else 'high' if v>=.9 else 'medium' if v>=.7 else 'low'
            rows=[r for r in rows if tier(r)==confidence_tier]
        if sort!='newest':rows.sort(key=lambda r:-(r['confidence']['identity'] or 0))
        return page(rows,page_num,page_size)
    @app.get('/api/v1/proposals/{proposal_id}')
    def proposal(proposal_id:str,revision_id:str|None=None,c=Depends(db)):return not_found(get_proposal(c,proposal_id,revision_id))
    @app.post('/api/v1/proposals/{proposal_id}/revisions',status_code=201)
    # Manual changes create a new revision and must be reviewed again.
    def revision(proposal_id:str,body:RevisionRequest,c=Depends(db)):
        try:
            if body.manual is not None:return revise_manual(c,proposal_id,body.expected_revision_id,body.manual.model_dump(),body.rationale)
            return revise(c,proposal_id,body.expected_revision_id,body.alternative_account_id,[x.model_dump() for x in body.field_edits],body.rationale,body.evidence_ids)
        except ReviewError as e:conflict(e)
    @app.post('/api/v1/proposals/{proposal_id}/revert',status_code=201)
    def revert(proposal_id:str,body:RevertRequest,c=Depends(db)):
        writer=None
        try:
            decision=c.execute('SELECT d.decision FROM decisions d WHERE d.revision_id=?',(body.expected_revision_id,)).fetchone()
            written=c.execute("SELECT 1 FROM execution_steps s JOIN decisions d ON d.id=s.decision_id WHERE d.revision_id=? AND s.status IN ('verified','remote_recorded','unknown','intent_recorded')",(body.expected_revision_id,)).fetchone()
            if decision and decision['decision']=='approve' and written:
                try:writer=RemoteWriter(config)
                except ExecutionError as e:conflict(e)
            try:return revert_approval(c,proposal_id,body.expected_revision_id,writer,body.rationale)
            except ReviewError as e:conflict(e)
        finally:
            if writer:writer.close()
    # One shared handler for individual and bulk decisions. Only eligible, explicitly approved revisions reach execution.
    def make_decision(c,body):
        writer=None
        if body.decision=='approve':
            try:writer=RemoteWriter(config)
            except ExecutionError as e:conflict(e)
        try:
            result=decide(c,body.revision_id,body.decision,body.rationale,write_available=writer is not None)
            if writer:result['execution_state']=execute(c,result['id'],writer)
            return result
        except (ReviewError,ExecutionError) as e:conflict(e)
        finally:
            if writer:writer.close()
    @app.post('/api/v1/decisions',status_code=201)
    def decision(body:DecisionRequest,c=Depends(db)):return make_decision(c,body)
    @app.post('/api/v1/decisions/bulk-approve')
    # Process the selected revisions individually and report each result; a bulk action is not a blanket authorization.
    def bulk(body:BulkRequest,c=Depends(db)):
        if len(set(body.revision_ids))!=len(body.revision_ids):raise HTTPException(422,'Duplicate revision selection.')
        out=[]
        for rid in body.revision_ids:
            try:d=make_decision(c,DecisionRequest(revision_id=rid,decision='approve',rationale=body.rationale));out.append({'revision_id':rid,'decision':d,'error':None})
            except HTTPException as e:out.append({'revision_id':rid,'decision':None,'error':error('blocked',str(e.detail))})
        return {'results':out}
    @app.get('/api/v1/executions/{decision_id}')
    # Expose the durable execution checkpoints, including failures requiring investigation.
    def execution(decision_id:str,c=Depends(db)):
        d=not_found(c.execute('SELECT * FROM decisions WHERE id=?',(decision_id,)).fetchone())
        a=c.execute('SELECT * FROM execution_attempts WHERE decision_id=? ORDER BY attempt_number DESC LIMIT 1',(decision_id,)).fetchone()
        steps=[]
        for s in c.execute('SELECT * FROM execution_steps WHERE decision_id=? ORDER BY ordinal',(decision_id,)):
            steps.append({'id':s['id'],'ordinal':s['ordinal'],'kind':s['operation_kind'],'status':s['status'],'remote_account_id':s['remote_account_id'],'before':loads(s['before_json']) if s['before_json'] else None,'intended':loads(s['intended_json']),'after':loads(s['after_json']) if s['after_json'] else None})
        e=loads(a['error_json']) if a and a['error_json'] else None
        return {'decision_id':decision_id,'revision_id':d['revision_id'],'status':a['status'] if a else 'not_started','steps':steps,'error':error(e['code'],e['message']) if e else None,'updated_at':(a['finished_at'] or a['started_at']) if a else d['decided_at']}
    @app.get('/api/v1/audit')
    def audit_events(operator_id:str|None=None,run_id:str|None=None,revision_id:str|None=None,event_type:str|None=None,page_num:int=Query(1,alias='page',ge=1),page_size:int=Query(100,ge=1,le=100),c=Depends(db)):
        rows=[audit_view(r) for r in c.execute('SELECT * FROM audit_events ORDER BY happened_at DESC')]
        return page([r for r in rows if all(not v or r[k]==v for k,v in {'operator_id':operator_id,'run_id':run_id,'revision_id':revision_id,'event_type':event_type}.items())],page_num,page_size)
    @app.get('/api/v1/analytics')
    def analytics(operator_id:str|None=None,c=Depends(db)):
        rows=list_proposals(c,operator_id); counts={}
        for r in rows:counts[r['classification']]=counts.get(r['classification'],0)+1
        t=c.execute('SELECT min(created_at),max(created_at) FROM runs').fetchone()
        return {'operator_id':operator_id,'from':t[0] or now(),'to':t[1] or now(),'metrics':[{'key':s,'value':sum(r['decision_state']==s for r in rows),'denominator':len(rows),'unit':'count'} for s in ('pending','approved','rejected')],'classification_counts':[{'classification':k,'count':v} for k,v in counts.items()]}
    @app.post('/api/v1/ai/analyses',status_code=202)
    # Gemini only receives limited advisory evidence through the backend, never a key in the browser.
    def request_analysis(body:dict,c=Depends(db)):
        from .advice import analyze
        if set(body)-{'revision_id','run_id'}:raise HTTPException(422,'Invalid evidence scope.')
        try:return analyze(c,config,body.get('revision_id'),body.get('run_id'))
        except ValueError as e:conflict(e)
    @app.get('/api/v1/ai/analyses/{analysis_id}')
    def analysis(analysis_id:str,c=Depends(db)):
        from .advice import analysis_view
        return analysis_view(not_found(c.execute('SELECT * FROM ai_analyses WHERE id=?',(analysis_id,)).fetchone()))
    @app.get('/api/v1/rules')
    def rules(page_num:int=Query(1,alias='page',ge=1),page_size:int=Query(100,ge=1,le=100),c=Depends(db)):
        from .rules import view
        return page([view(r) for r in c.execute('SELECT * FROM rule_versions ORDER BY version DESC')],page_num,page_size)
    @app.post('/api/v1/rules',status_code=201)
    def draft_rule(body:dict,c=Depends(db)):
        from .rules import draft
        try:return draft(c,body['base_version_id'],body['config'],body['rationale'])
        except (ValueError,KeyError,TypeError) as e:conflict(e)
    @app.post('/api/v1/rules/{version_id}/evaluate')
    def evaluate_rule(version_id:str,c=Depends(db)):
        from .rules import evaluate
        try:return evaluate(c,version_id)
        except ValueError as e:conflict(e)
    @app.post('/api/v1/rules/{version_id}/promote')
    # Require the caller to identify the active rule and passing evaluation when promoting a human-selected version.
    def promote_rule(version_id:str,body:dict,c=Depends(db)):
        from .rules import promote
        try:return promote(c,version_id,body['expected_active_version_id'],body['expected_evaluation_id'],body['rationale'])
        except (ValueError,KeyError,TypeError) as e:conflict(e)
    return app

app=create_app()
