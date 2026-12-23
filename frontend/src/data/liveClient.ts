// Translate local API responses into readable screen models, and send human actions back to the Python service.
// Do not move matching, billing or write authorization into this file.

import { NotFound, RevisionConflict, type ReconciliationClient, type DecisionInput } from './client';
import type { WireProposal, WireProposalDetail, WireFacilityDetail, WireFacilityFields, WireAccount, WireRun, WireOperator, WireAuditEvent, WireTimelineEvent, WireExecution, WireAIAnalysis, WireRuleVersion, WireDecision } from './wire';
import type { Advisory, Proposal, Classification, Facility, Run, AuditEvent, Operator, Overview, Read, Learning, CrmAccount, WebsiteRecord, Execution, HistoryEvent, FieldComparison, ManualEdit, ManualFields, ManualField } from '../domain/types';
import { ADVICE, conflictText, fieldName, formatNumber, humanize, proposalReason, signalDetail, signalLabel } from '../domain/labels';

// Keep backend classifications mapped to UI categories here. The backend retains the full classification in saved evidence.
const cls=(x:string):Exclude<Classification,'unchanged'>=> x==='reparent'?'correction':x==='absence'?'absent':x==='ambiguous'?'uncertain':x as Exclude<Classification,'unchanged'>;
const text=(x:unknown):string=> x==null?'':Array.isArray(x)?x.map(text).join(', '):typeof x==='number'?formatNumber(x):typeof x==='object'?JSON.stringify(x):String(x);
const nullable=(x:unknown):string|null=>x==null?null:text(x);
const num=(v:unknown):number|null=>typeof v==='number'&&Number.isFinite(v)?v:null;
// A decision and a verified write are different things. Only an applied backend execution becomes verified in the interface.
const executionState=(s:string):Execution['state']=>s==='applied'?'verified':s==='blocked'?'stale':s==='partial'?'recovery_needed':s as Execution['state'];
// Build display objects from observed account data; absent or unknown values are not invented.
const account=(a:WireAccount,facilityId:string|null,protectedHistory=false):CrmAccount=>({id:a.id,facilityId,name:a.fields.name,parent:a.parent_name??a.parent_id??'No parent',address:a.fields.address??'',city:a.fields.city??'',state:a.fields.state??'',phone:null,care:a.fields.care_offerings,role:a.relation==='unknown'?'candidate':a.relation,protectedHistory:protectedHistory||(Number(a.lifetime_revenue)>0&&Number(a.outstanding_ar)>0),lifetimeRevenue:a.lifetime_revenue??null,outstandingAR:a.outstanding_ar??null,status:a.status,observedAt:a.observed_at});
const website=(f:WireFacilityFields|null,e:{id:string;reference:string|null;observed_at:string}|undefined):WebsiteRecord|null=>f&&e?{name:f.name,address:f.address??'',city:f.city??'',state:f.state??'',phone:null,care:f.care_offerings,url:e.reference??'',snapshotId:e.id,observedAt:e.observed_at}:null;
const compare=(a:WireFacilityFields|null,b:WireFacilityFields|null):FieldComparison[]=>['name','address','city','state','postal_code','care_offerings'].map(k=>{const crm=nullable(a?.[k as keyof WireFacilityFields]),web=nullable(b?.[k as keyof WireFacilityFields]);return {field:fieldName(k),crm,website:web,agrees:crm===web}});
const FINDING: Record<string, string> = { evidence: 'What agrees', conflict: 'What does not fit', alternative: 'Another possibility', risk: 'What to watch', question: 'Open question', pattern: 'Worth noticing' };
const advisoryView=(a:WireAIAnalysis):Advisory=>a.status==='ready'?{state:'ready',summary:a.findings.map(f=>humanize(f.message)+(f.uncertain?' This is uncertain.':'')).join(' '),suggestion:a.recommendation?ADVICE[a.recommendation]??humanize(a.recommendation):undefined,findings:a.findings.map(f=>({kind:FINDING[f.kind]??humanize(f.kind),message:humanize(f.message),uncertain:f.uncertain})),evidence:a.findings.flatMap(f=>f.evidence_ids.map(id=>({kind:f.kind,label:FINDING[f.kind]??humanize(f.kind),reference:id})))}:{state:'unavailable',summary:a.fallback_explanation?humanize(a.fallback_explanation):undefined};
const counts=(m:unknown)=>{const out={correction:0,create:0,duplicate:0,absent:0,uncertain:0,protected_transition:0};if(m&&typeof m==='object')for(const [k,v] of Object.entries(m))if(typeof v==='number')out[cls(k)]+=v;return out};
const run=(r:WireRun,ps:Proposal[]=[]):Run=>({id:r.id,operatorId:r.operator_id,trigger:r.trigger_kind==='daily'?'schedule':'manual',startedAt:r.started_at??r.created_at,endedAt:r.finished_at,state:r.status==='queued'?'running':r.status,listedPages:num(r.metrics.pages)??0,readPages:r.coverage_state==='complete'?num(r.metrics.pages)??0:0,facilitiesFound:num(r.metrics.locations),crmAccounts:num(r.metrics.accounts),matched:num(r.metrics.matched),proposals:r.metrics.classification_counts?counts(r.metrics.classification_counts):null,pendingAfter:num(r.metrics.pending_count),approved:ps.filter(p=>p.runId===r.id&&p.decision.state==='approved').length,rejected:ps.filter(p=>p.runId===r.id&&p.decision.state==='rejected').length,verified:ps.filter(p=>p.runId===r.id&&p.execution.state==='verified').length,unresolved:ps.filter(p=>p.runId===r.id&&p.execution.state==='recovery_needed').length,checks:Array.isArray(r.metrics.health_checks)?(r.metrics.health_checks as Run['checks']).map(c=>({...c,label:humanize(c.label),detail:humanize(c.detail)})):[{label:'Website and CRM coverage',ok:r.coverage_state==='complete',detail:r.coverage_state==='complete'?'Every listed page was read.':'Some listed pages were not read.'}],errors:r.errors.map(e=>({code:e.code,message:humanize(e.message),reference:e.correlation_id??r.id}))});
const HISTORY_TITLE: Record<string, string> = { source_snapshot: 'Website checked', crm_snapshot: 'CRM account checked', ownership_observation: 'Owner observed', proposal_revision: 'Change proposed', decision: 'Decision recorded', execution: 'Sent to the CRM' };
const AUDIT_TITLE: Record<string, string> = {
  run_finished: 'Run finished',
  proposal_created: 'Proposal created',
  proposal_revised: 'Proposal edited',
  proposal_reverted: 'Decision reverted',
  review_approve: 'Proposal approved',
  review_reject: 'Proposal rejected',
  execution_applied: 'Change confirmed in the CRM',
  execution_verified: 'Change confirmed in the CRM',
  execution_failed: 'Change could not be sent',
  execution_blocked: 'Change was not sent',
  execution_partial: 'Change only partly sent',
  execution_unknown: 'Change needs a check',
  operator_updated: 'Operator settings updated',
  rule_drafted: 'Rule draft saved',
  rule_promoted: 'Rule put into use',
};
const CLASS_PHRASE: Record<string, string> = {
  correction: 'a correction',
  reparent: 'a parent-company change',
  create: 'a new account',
  duplicate: 'a duplicate cleanup',
  absence: 'a missing-listing review',
  protected_transition: 'a protected transition',
  ambiguous: 'an uncertain match',
};
function auditDetail(event: string, detail: Record<string, unknown> | null | undefined) {
  const d = detail && typeof detail === 'object' ? detail : {};
  const rationale = typeof d.rationale === 'string' && d.rationale.trim() ? humanize(d.rationale) : '';
  if (event === 'run_finished') {
    const count = typeof d.locations === 'number' ? formatNumber(d.locations) : null;
    const coverage = d.coverage === 'complete' ? 'The run read every listed page' : d.coverage === 'partial' ? 'The run could not read every listed page' : 'The run finished';
    return count === null ? `${coverage}.` : `${coverage} and found ${count} ${d.locations === 1 ? 'location' : 'locations'}.`;
  }
  if (event === 'proposal_created') {
    const kind = typeof d.classification === 'string' ? CLASS_PHRASE[d.classification] ?? 'a change' : 'a change';
    return `A proposal for ${kind} was added to the review queue.`;
  }
  if (event === 'review_approve') return rationale ? `Approved. ${rationale}` : 'A reviewer approved this proposal.';
  if (event === 'review_reject') return rationale ? `Rejected. ${rationale}` : 'A reviewer rejected this proposal.';
  if (event === 'proposal_revised') return rationale ? `A reviewer edited this proposal. ${rationale}` : 'A reviewer edited this proposal.';
  if (event === 'proposal_reverted') return rationale ? `This decision was reverted. ${rationale}` : 'This decision was reverted and the proposal was opened again.';
  if (event.startsWith('execution_')) {
    const steps = typeof d.verified_steps === 'number' ? d.verified_steps : null;
    if (event === 'execution_applied' || event === 'execution_verified') return steps === null ? 'The approved change was confirmed in the CRM.' : `${formatNumber(steps)} ${steps === 1 ? 'step was' : 'steps were'} confirmed in the CRM.`;
    if (event === 'execution_failed') return 'The approved change could not be sent to the CRM.';
    if (event === 'execution_blocked') return 'The approved change was not sent to the CRM.';
    if (event === 'execution_partial') return 'Only part of the approved change reached the CRM.';
    return 'The CRM result could not be confirmed.';
  }
  if (event === 'operator_updated') return 'The operator website setting was updated.';
  if (event === 'rule_drafted') return rationale ? `A new rule draft was saved. ${rationale}` : 'A new rule draft was saved.';
  if (event === 'rule_promoted') return rationale ? `A rule was put into use. ${rationale}` : 'A rule was put into use.';
  const parts = Object.entries(d).filter(([, v]) => v != null && v !== '').map(([k, v]) => `${fieldName(k)}: ${typeof v === 'number' ? formatNumber(v) : humanize(typeof v === 'string' ? v : text(v))}`);
  return parts.length ? parts.join('. ') + '.' : 'This event was recorded.';
}
function historyDetail(e: WireTimelineEvent) {
  const summary = e.summary ?? '';
  if (e.kind === 'source_snapshot') return 'This facility was seen on the operator website.';
  if (e.kind === 'crm_snapshot') return 'This CRM account was checked.';
  if (e.kind === 'ownership_observation') return /parent_id/.test(summary) ? 'The CRM parent company was recorded.' : 'The facility was seen on the operator website.';
  if (e.kind === 'decision') return summary === 'approve' ? 'A reviewer approved this change.' : summary === 'reject' ? 'A reviewer rejected this change.' : humanize(summary);
  return humanize(summary);
}
const history=(e:WireTimelineEvent,id:string):HistoryEvent=>({id:e.id,facilityId:id,at:e.observed_at,kind:e.kind==='ownership_observation'?'affiliation':e.kind==='proposal_revision'?'proposal':e.kind==='decision'?'decision':e.kind==='execution'?'execution':'snapshot',title:HISTORY_TITLE[e.kind]??humanize(e.kind.replaceAll('_',' ')),detail:historyDetail(e),reference:e.reference_id});

export class LiveReconciliationClient implements ReconciliationClient {
  private listeners=new Set<()=>void>();
  private base:string;
  private proposalRead: Promise<Read<Proposal[]>> | null = null;
  // The browser connects only to the local application API. External CRM and Gemini credentials belong in Python, not Vite.
  constructor(base=import.meta.env.VITE_LOCAL_API_BASE_URL??'http://127.0.0.1:8765/api/v1',private request:typeof fetch=fetch.bind(globalThis)){
    const url=new URL(base);if(!['127.0.0.1','localhost'].includes(url.hostname)||url.protocol!=='http:'||url.username||url.password||url.search||url.hash||url.pathname.replace(/\/$/,'')!='/api/v1')throw new Error('Use the local application service.');
    this.base=url.toString().replace(/\/$/,'');
  }
  // Central request boundary: reads default to GET, actions with a body to POST unless a method is specified. No remote fallback.
  private async get<T>(path:string,body?:unknown,method?:string):Promise<T>{
    let response:Response;try{response=await this.request(this.base+path,{method:method??(body===undefined?'GET':'POST'),credentials:'omit',headers:{Accept:'application/json',...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)})});}catch{throw new Error('Could not reach the local service.');}
    if(response.status===404)throw new NotFound('Record');
    if(!response.ok){const err=await response.json().catch(()=>({}));throw new Error(humanize(typeof err.message==='string'?err.message:typeof err.detail==='string'?err.detail:'The local service rejected the request.'));}
    return await response.json() as T;
  }
  // Collect pages from the local API rather than treating the first 100 results as a complete list.
  private async pages<T>(path:string):Promise<T[]>{
    const result:T[]=[];for(let n=1;n<=1000;n++){const x=await this.get<{data:T[];pagination:{total:number;page:number;page_size:number}}>(path+(path.includes('?')?'&':'?')+'page='+n+'&page_size=100');if(!Array.isArray(x.data)||x.pagination.page!==n||typeof x.pagination.total!=='number')throw new Error('Invalid page response.');result.push(...x.data);if(result.length===x.pagination.total)return result;if(!x.data.length||result.length>x.pagination.total)throw new Error('Incomplete response.');}throw new Error('Page limit exceeded.');
  }
  private meta<T>(data:T,r?:WireRun):Read<T>{return {data,meta:{asOf:r?.finished_at??r?.created_at??new Date().toISOString(),runId:r?.id??'',completeness:r&&r.coverage_state!=='complete'?'partial':'complete',notice:r&&r.coverage_state!=='complete'?'The latest run did not finish reading every page, so approvals are paused.':undefined}}}
  private async latest(){return (await this.pages<WireRun>('/runs'))[0]}
  private changed(){this.proposalRead=null;this.listeners.forEach(x=>x())}
  subscribe(listener:()=>void){this.listeners.add(listener);return()=>{this.listeners.delete(listener)}}
  // Assemble the evidence, intended operations, actual execution and optional advice for this exact proposal revision.
  private async detail(p:WireProposalDetail):Promise<Proposal>{
    const source=p.source_record, web=website(source,p.evidence.find(e=>e.source_kind==='website'));
    // Show the billing evidence supplied by the backend. This display flag is not the authority to reparent an account.
    const protectedIds=new Set(p.evidence.filter(e=>e.source_kind==='crm'&&Number(e.details.lifetime_revenue)>0&&Number(e.details.outstanding_ar)>0).map(e=>e.reference));
    const accounts=p.account_records.map(a=>account(a,p.facility_id,protectedIds.has(a.id)));
    const relevant=p.account_records.filter(a=>a.relation!=='candidate');
    const first=relevant[0]??p.account_records[0];
    const ops=p.operations.map(o=>({id:String(o.ordinal),verb:o.kind==='create'?'Create' as const:'Update' as const,target:o.account_id??'New facility account',summary:o.kind==='create'?'Create a new facility account':'Update this CRM account',changes:o.changes.map(c=>({field:fieldName(c.field),before:c.before==null?null:humanize(text(c.before)),after:c.after==='$created_account_id'?'The new account':humanize(text(c.after))}))}));
    let exec:Execution={state:p.execution_state==='not_started'&&p.decision_state==='approved'?'awaiting':executionState(p.execution_state),steps:[]};
    // An approved decision is not proof of a write. Fetch the saved execution and show each checkpoint when it exists.
    if(p.decision_id&&p.execution_state!=='not_started'){
      const e=await this.get<WireExecution>('/executions/'+encodeURIComponent(p.decision_id));
      exec={state:executionState(e.status),steps:e.steps.map(s=>({id:s.id,kind:'write',label:s.kind==='create'?'Create account':'Update account',state:s.status==='verified'?'done':s.status==='unknown'?'unknown':s.status==='failed'?'failed':s.status==='planned'?'waiting':'running',recordId:s.remote_account_id??undefined,note:s.status==='verified'?'Read back and verified':undefined})),verifiedAt:e.status==='applied'?e.updated_at:undefined,verifiedRecordId:e.status==='applied'?e.steps.at(-1)?.remote_account_id??undefined:undefined,message:e.error?.message?humanize(e.error.message):undefined,correlationId:e.decision_id};
    }
    let advisory:Proposal['advisory']={state:'unavailable'};
    if(p.ai_analysis){advisory=advisoryView(p.ai_analysis);}
    else if(p.ai_analysis_id){const a=await this.get<WireAIAnalysis>('/ai/analyses/'+encodeURIComponent(p.ai_analysis_id));advisory=advisoryView(a);}
    const score=(p.confidence.identity??0)*100;
    const reason=proposalReason(p.classification,p.summary);
    const explanation=humanize(p.confidence.explanation.replace(p.summary, reason));
    const manualFields=(f: Record<string, string> | undefined): ManualFields => Object.fromEntries((['name','address','city','state','postal_code','care_offerings','parent_id','status','note','successor_id','duplicate_id'] as ManualField[]).map((k) => [k, f?.[k] ?? ''])) as ManualFields;
    const manualEdit: ManualEdit | undefined = p.manual_edit ? {action:p.manual_edit.action, accountId:p.manual_edit.account_id, fields:manualFields(p.manual_edit.fields), statuses:p.manual_edit.statuses, accounts:p.manual_edit.accounts.map((a) => ({id:a.id, name:a.name, parentId:a.parent_id, parentName:a.parent_name, isParent:a.is_parent, protectedHistory:a.protected, fields:manualFields(a.fields)}))} : undefined;
    return {id:p.id,revision:p.revision_number,revisionId:p.revision_id,editableFields:p.editable_fields,manualEdit,previousApprovals:(p.previous_approvals??[]).map(a=>({decisionId:a.decision_id,revisionId:a.revision_id,revision:a.revision_number,at:a.decided_at,rationale:a.rationale,execution:a.execution_state,decision:a.decision==='reject'?'rejected':'approved'})),facilityId:p.facility_id??'',facilityName:source?.name??first?.fields.name??'Unidentified facility',place:[source?.city??first?.fields.city,source?.state??first?.fields.state].filter(Boolean).join(', '),operatorId:p.operator_id,runId:p.run_id,classification:cls(p.classification),severity:p.eligibility!=='eligible'||p.classification==='protected_transition'?'high':p.classification==='duplicate'?'medium':'low',score,evidenceConfidence:p.confidence,reason,explanation,observedAt:p.created_at,headlineChange:ops[0]?.changes[0]?{label:ops[0].changes[0].field,before:ops[0].changes[0].before,after:ops[0].changes[0].after}:null,website:web,accounts,comparison:compare(first?.fields??null,source),candidateComparisons:Object.fromEntries(relevant.map(a=>[a.id,compare(a.fields,source)])),signals:(p.candidates.find(c=>c.account_id===first?.id)?.signals??[]).map(s=>({id:s.field,label:signalLabel(s.field),detail:signalDetail(s.reason),contribution:(s.score??0)*100,reference:'Seen in the website and CRM records'})),conflicts:(p.candidates.find(c=>c.account_id===first?.id)?.conflicts??p.blocked_reasons).map(conflictText),candidates:p.candidates.map(c=>({accountId:c.account_id,name:accounts.find(a=>a.id===c.account_id)?.name??c.account_id,address:accounts.find(a=>a.id===c.account_id)?.address??'',score:(c.identity_score??0)*100,why:c.conflicts.map(conflictText).join('. ')||'Another account that was considered'})),policy:{ruleId:p.rule_version_id,version:p.rule_version_id,outcome:p.eligibility!=='eligible'?'blocked':p.classification==='protected_transition'?'protected':'allowed',explanation:reason},operations:ops,preconditions:['This is still the latest version of the proposal','The CRM account and its billing history have not changed since this review','Each update is read back from the CRM to confirm it landed'],consequence:reason,decision:{state:p.decision_state,revision:p.revision_number},execution:exec,advisory};
  }
  proposals(){
    if(!this.proposalRead){
      const pending=(async()=>{const [latest,rows]=await Promise.all([this.latest(),this.pages<WireProposalDetail>('/proposals?include=detail')]);return this.meta(await Promise.all(rows.map(d=>this.detail(d))),latest)})();
      this.proposalRead=pending;
      pending.finally(()=>{if(this.proposalRead===pending)this.proposalRead=null}).catch(()=>undefined);
    }
    return this.proposalRead;
  }
  async proposal(id:string,revisionId?:string){const [detail,latest]=await Promise.all([this.get<WireProposalDetail>('/proposals/'+encodeURIComponent(id)+(revisionId?'?revision_id='+encodeURIComponent(revisionId):'')),this.latest()]);return this.meta(await this.detail(detail),latest)}
  private async facilityView(id:string,ps:Proposal[],loaded?:WireFacilityDetail&{timeline?:WireTimelineEvent[]}):Promise<Facility>{
    const f=loaded??await this.get<WireFacilityDetail>('/facilities/'+encodeURIComponent(id));const t=loaded?.timeline??await this.pages<WireTimelineEvent>('/facilities/'+encodeURIComponent(id)+'/timeline');
    const web=website(f.fields,f.evidence.find(e=>e.source_kind==='website'));
    const relevant=ps.filter(p=>p.facilityId===f.id&&p.decision.state==='pending');
    return {id:f.id,name:f.fields.name,address:f.fields.address??'',city:f.fields.city??'',state:f.fields.state??'',operatorId:f.operator_id,classification:relevant[0]?.classification??'unchanged',quality:f.fields.address&&f.fields.city&&f.fields.state?'complete':'partial',lastObservedAt:web?.observedAt??null,website:web,accounts:f.accounts.map(a=>account(a,f.id)),proposalIds:f.proposal_ids,history:t.map(e=>history(e,f.id))};
  }
  async facilities(){const [latest,ps,rows]=await Promise.all([this.latest(),this.proposals(),this.pages<WireFacilityDetail&{timeline?:WireTimelineEvent[]}>('/facilities?include=detail')]);return this.meta(await Promise.all(rows.map(f=>this.facilityView(f.id,ps.data,f))),latest)}
  async facility(id:string){return this.meta(await this.facilityView(id,(await this.proposals()).data),await this.latest())}
  async runs(){const rows=await this.pages<WireRun>('/runs');return this.meta(rows.map(r=>run(r)),rows[0])}
  async run(id:string){const r=await this.get<WireRun>('/runs/'+encodeURIComponent(id));return this.meta(run(r),r)}
  // The dashboard only uses returned records and run metrics. A service with no observations should not show fabricated counts.
  async overview():Promise<Read<Overview>>{const latest=await this.latest();if(!latest)throw new Error('No observations yet. Start a read-only run from Runs.');const [p,f,rs]=await Promise.all([this.proposals(),this.facilities(),this.pages<WireRun>('/runs')]);return this.meta({run:run(latest,p.data),facilities:f.data,proposals:p.data,accountCount:num(latest.metrics.accounts)??0,websiteCount:num(latest.metrics.locations)??0,recentRuns:rs.map(r=>run(r,p.data))},latest)}
  async audit(){const [rows, proposals]=await Promise.all([this.pages<WireAuditEvent>('/audit'), this.pages<WireProposal>('/proposals')]);const byRevision=new Map(proposals.map(p=>[p.revision_id,p]));return this.meta(rows.map((a):AuditEvent=>{const p=a.revision_id?byRevision.get(a.revision_id):undefined;return {id:a.id,at:a.happened_at,kind:a.event_type.startsWith('run')?'run':a.event_type.startsWith('review')?'decision':a.event_type.startsWith('execution')?(a.event_type==='execution_applied'||a.event_type==='execution_verified'?'verified':a.event_type==='execution_failed'?'error':'execution'):a.event_type.includes('revised')?'revision':'proposal',title:AUDIT_TITLE[a.event_type]??humanize(a.event_type.replaceAll('_',' ')),detail:auditDetail(a.event_type,a.detail),actor:a.event_type.startsWith('review')||a.event_type==='proposal_revised'||a.event_type==='proposal_reverted'?'Reviewer':'Local workspace',correlationId:a.correlation_id,policyVersion:p?.rule_version_id??null,proposalId:p?.id,revision:p?.revision_number,runId:a.run_id??undefined}}),await this.latest())}
  async learning():Promise<Read<Learning>>{const rows=await this.pages<WireRuleVersion>('/rules');return this.meta({rules:rows.map(r=>{const e=r.evaluation as {labelled_cases?:number;candidate?:{precision:number;recall:number};baseline?:{precision:number;recall:number};historical_review_agreement?:{cases:number;baseline:number;candidate:number};limitation?:string}|null;return {version:r.id,status:r.status==='active'?'active':r.status==='superseded'?'retired':'candidate',config:r.config,evaluationId:(r.evaluation as {id?:string}|null)?.id,evaluationPassed:(r.evaluation as {passed?:boolean}|null)?.passed,summary:humanize(e?.limitation??'Versioned matching rules'),createdAt:r.created_at,baselineBenchmark:e?.baseline?{precision:e.baseline.precision*100,recall:e.baseline.recall*100}:undefined,historicalAgreement:e?.historical_review_agreement,benchmark:{labelledCases:e?.labelled_cases??0,precision:(e?.candidate?.precision??0)*100,recall:(e?.candidate?.recall??0)*100,reviewRate:0},changes:Object.entries(r.config).map(([k,v])=>k+': '+text(v))}}),outcomes:[],regressions:[]},await this.latest())}
  async operator():Promise<Read<Operator>>{const rows=await this.pages<WireOperator>('/operators');const o=rows.find(r=>r.enabled);if(!o)throw new Error('Configure an operator in the local service.');const r=await this.latest();return this.meta({id:o.id,name:o.name,adapter:o.adapter_key,adapterVersion:String(o.config_version),adapterState:r?.coverage_state==='complete'?'healthy':r?'degraded':'down',sourceUrl:o.source_url??'',listing:'Community directory',schedule:'Every day at 6:00 AM, local time. Enabled.',lastSuccessfulRunId:r?.status==='completed'?r.id:'',registeredAt:o.created_at??o.updated_at,crmState:r?.status==='completed'?'connected':o.crm_state??'unknown'},r)}
  // Check the current revision before sending a decision. Python repeats the authoritative check at approval time.
  async decide(input:DecisionInput){const current=await this.get<WireProposalDetail>('/proposals/'+encodeURIComponent(input.proposalId));if(current.revision_number!==input.revision||input.revisionId&&current.revision_id!==input.revisionId)throw new RevisionConflict(input.revision,current.revision_number);await this.get<WireDecision>('/decisions',{revision_id:current.revision_id,decision:input.decision==='approved'?'approve':'reject',rationale:input.rationale??null});this.changed();return (await this.proposal(input.proposalId)).data}
  async openRefreshedRevision(id:string){return (await this.proposal(id)).data}
  async revert(p:Proposal,rationale?:string){
    if(!p.revisionId)throw new Error('Missing exact revision.');
    const saved=await this.get<WireProposalDetail>('/proposals/'+encodeURIComponent(p.id)+'/revert',{expected_revision_id:p.revisionId,rationale:rationale??null});
    this.changed();
    return this.detail(saved);
  }
  async reviseManual(p:Proposal,edit:Pick<ManualEdit,'action'|'accountId'|'fields'>,rationale:string){
    if(!p.revisionId)throw new Error('Missing exact revision.');
    const saved=await this.get<WireProposalDetail>('/proposals/'+encodeURIComponent(p.id)+'/revisions',{expected_revision_id:p.revisionId,alternative_account_id:null,field_edits:[],rationale,evidence_ids:[],manual:{action:edit.action,account_id:edit.accountId||null,fields:edit.fields}});
    this.changed();
    return this.detail(saved);
  }
  // A manual edit identifies its expected revision. It requests a new plan, not a direct CRM field edit.
  async revise(p:Proposal,alternative:string|null,edits:{field:string;value:unknown}[],rationale:string){if(!p.revisionId)throw new Error('Missing exact revision.');await this.get('/proposals/'+encodeURIComponent(p.id)+'/revisions',{expected_revision_id:p.revisionId,alternative_account_id:alternative,field_edits:edits,rationale,evidence_ids:[]});this.changed()}
  async bulkApprove(revisionIds:string[]){const r=await this.get<{results:{revision_id:string;decision:WireDecision|null;error:{message:string}|null}[]}>('/decisions/bulk-approve',{revision_ids:revisionIds});this.changed();return r.results.map(x=>x.decision?'Approved. The change is being sent to the CRM.':humanize(x.error?.message??'This proposal could not be approved.')).join('\n')}
  // Advice requests refer to saved local evidence. The browser never passes provider secrets or raw CRM payloads.
  async requestRunAdvice(runId:string){return advisoryView(await this.get<WireAIAnalysis>('/ai/analyses',{run_id:runId}))}
  async requestAdvice(p:Proposal){await this.get('/ai/analyses',{revision_id:p.revisionId});this.changed()}
  // Draft, evaluate, and promote are separate local rule actions. None of these methods writes a CRM account.
  async draftRule(base:string,config:Record<string,unknown>,rationale:string){await this.get('/rules',{base_version_id:base,config,rationale});this.changed()}
  async evaluateRule(id:string){await this.get('/rules/'+encodeURIComponent(id)+'/evaluate',{});this.changed()}
  async promoteRule(id:string,active:string,evaluation:string,rationale:string){await this.get('/rules/'+encodeURIComponent(id)+'/promote',{expected_active_version_id:active,expected_evaluation_id:evaluation,rationale});this.changed()}
  async registerOperator(name:string,url:string){await this.get('/operators',{name,adapter_key:'community_directory',config:{source_url:url},enabled:true});this.changed()}
  async updateOperator(id:string,version:number,url:string){await this.get('/operators/'+encodeURIComponent(id),{expected_version:version,config:{source_url:url}},'PATCH');this.changed()}
  // Starting a run creates proposals only, whether the scope is the full operator or one facility.
  async startRun(facilityId?:string){const o=(await this.operator()).data;const r=await this.get<WireRun>('/runs',{operator_id:o.id,scope_kind:facilityId?'facility':'operator',facility_id:facilityId??null});this.changed();return run(r)}
}
