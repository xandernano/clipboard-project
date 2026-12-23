// Compares the saved source and CRM evidence, shows exact intended changes, records a decision and displays execution feedback.

import { ArrowSquareOut, CheckCircle, Circle, CircleNotch, MinusCircle, Question, ShieldCheck, WarningDiamond, X, XCircle } from '@phosphor-icons/react';
import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { RevisionConflict } from '../data/client';
import { useClient, useRead } from '../data/hooks';
import { CLASS, clock, EXECUTION, isMoving, stamp } from '../domain/labels';
import type { ExecutionState, Proposal, StepState } from '../domain/types';
import { Back, BeforeAfter, DecisionMark, ExecutionTrack, Icon3D, IconWell, Missing, Notice, Score, Seg, Sheet, SourceTag, type IconName } from '../ui/kit';
import { ReadView } from '../ui/ReadView';

export function ProposalDetail() {
  const { id = '' } = useParams(), loc = useLocation(), from = (loc.state as { from?: string } | null)?.from ?? '/queue';
  const revisionId = new URLSearchParams(loc.search).get('revision_id') ?? undefined;
  const back = <Back to={from}>Back to the review queue</Back>;
  return <ReadView back={back} read={useRead(`proposal:${id}:${revisionId??''}`, (c) => c.proposal(id,revisionId))}>{(p) => <>{back}<Ready p={p} /></>}</ReadView>;
}

// Keep the evidence and decision actions together for the revision currently being shown.
function Ready({ p }: { p: Proposal }) {
  const c = CLASS[p.classification], started = p.execution.state !== 'not_started';
  return (
    <>
      <header className="phead"><IconWell name={c.icon} size={108} /><div><h1>{p.facilityName}</h1><p className="dim">{c.label}. {p.reason}</p>
        <div className="row wrap states"><DecisionMark state={p.decision.state} /><ExecutionTrack execution={p.execution} /><span className="rev">Revision {p.revision}</span></div></div></header>
      {started && <ExecutionPanel p={p} />}
      <div className="split">
        <div className="col"><Seam p={p} /><Writes p={p} /><Evidence p={p} /><Technical p={p} /></div>
        <aside className="col side"><DecisionCard key={p.revision} p={p} /><RevisionEditor key={p.revisionId} p={p} /><Advisory p={p} /></aside>
      </div>
    </>
  );
}

/* ---- the seam: where the sources agree the bar is one piece, where they differ it is split ---- */
// Compare a source with each relevant CRM candidate, including duplicate copies. Do not select an account just because it ranks first.
function Seam({ p }: { p: Proposal }) {
  const cands = Object.keys(p.candidateComparisons), many = cands.length > 1, duplicate = p.classification === 'duplicate';
  const [pick, setPick] = useState((duplicate ? cands[1] : cands[0]) ?? ''), rows = many ? p.candidateComparisons[pick] ?? p.comparison : p.comparison;
  const a = many ? p.accounts.find((x) => x.id === pick) : p.accounts.find((x) => x.role !== 'candidate'), differ = rows.filter((r) => !r.agrees).length;
  return (
    <section className="glass card"><h2>{!p.website ? 'The website no longer shows this facility' : !a ? 'The CRM has no account for this listing' : differ ? (p.execution.state === 'verified' ? `${differ} of ${rows.length} fields differed when reviewed` : `${differ} of ${rows.length} fields differ`) : duplicate ? 'The listing matches this account' : 'Every field agrees'}</h2>
      {many && <div className="mt"><Seg label="Compare the listing with" value={pick} onChange={setPick} options={cands.map((id) => [id, p.accounts.find((x) => x.id === id)?.name ?? id] as const)} /></div>}
      <div className="seam" role="table" aria-label="Field comparison">
        <div role="row" className="s-row s-head"><span role="columnheader" className="sr">Field</span><span role="columnheader"><SourceTag kind="crm" />{a ? <span className="id faint">{a.id}</span> : <span className="faint small">No account</span>}</span><span role="columnheader"><SourceTag kind="web" />{p.website ? <a className="id faint" href={p.website.url} target="_blank" rel="noreferrer" title={p.website.url}>{p.website.snapshotId}<ArrowSquareOut size={13} aria-hidden /><span className="sr">, opens the source page</span></a> : <span className="faint small">Not listed</span>}</span></div>
        {rows.map((r) => r.agrees
          ? <div role="row" key={r.field} className="s-row same"><span role="rowheader">{r.field}</span><span role="cell" className="fused"><span>{r.crm}</span><small><CheckCircle size={16} weight="fill" aria-hidden />Same in both</small></span></div>
          : <div role="row" key={r.field} className="s-row diff"><span role="rowheader">{r.field}</span><span role="cell" className={`half l${r.crm === null ? ' none' : ''}`}>{r.crm ?? 'No value'}</span><span role="cell" className={`half r${r.website === null ? ' none' : ''}`}>{r.website ?? 'Not shown'}</span></div>)}
      </div>
      <p className="small dim">{p.explanation}</p>
      {p.accounts.filter(a=>a.role!=='candidate'&&a.lifetimeRevenue!==undefined).length>0&&<div className="glass card billing-evidence"><h3>Billing history and account status</h3><table className="mini"><thead><tr><th>Account</th><th>Lifetime revenue</th><th>Outstanding receivables</th><th>Status</th></tr></thead><tbody>{p.accounts.filter(a=>a.role!=='candidate').map(a=><tr key={a.id}><td>{a.name}</td><td>{a.lifetimeRevenue==null?'Unknown':'$'+Number(a.lifetimeRevenue).toLocaleString()}</td><td>{a.outstandingAR==null?'Unknown':'$'+Number(a.outstandingAR).toLocaleString()}</td><td>{a.status??'Unknown'}</td></tr>)}</tbody></table></div>}
      {p.accounts.some((x) => x.role === 'duplicate' || x.role === 'historical') && <ul className="accts">{p.accounts.map((x) => <li key={x.id}><Icon3D name={x.protectedHistory ? 'shield' : 'facility'} size={44} /><div><b>{x.name}</b><span className="small dim">{x.parent}</span></div><span className="id faint">{x.id}</span><span className="small">{x.role === 'current' ? 'Current account' : x.role === 'historical' ? 'Historical account' : 'Possible duplicate'}{x.protectedHistory && ', protected'}</span></li>)}</ul>}
    </section>
  );
}

// This is the proposed operation preview, or the applied change only when verified. It is not a direct editor of CRM values.
function Writes({ p }: { p: Proposal }) {
  return <section className="glass card"><h2>{p.operations.length ? (p.execution.state === 'verified' ? 'What was written' : 'What would be written') : 'Nothing would be written'}</h2>
    {!p.operations.length && <p className="dim mt">{p.policy.explanation}</p>}
    <ol className="ops">{p.operations.map((o, i) => <li key={o.id}>{p.operations.length > 1 && <span className="num" aria-hidden>{i + 1}</span>}<div><b>{o.summary}</b><ul>{o.changes.map((c) => <li key={c.field}><BeforeAfter label={c.field} before={c.before} after={c.after} /></li>)}</ul></div></li>)}</ol>
    {p.operations.length > 1 && <p className="small dim">These run in order. If one fails, the rest do not start.</p>}</section>;
}

// Signal contributions explain the candidate ranking; a high score is not proof or permission to write.
function Evidence({ p }: { p: Proposal }) {
  const top = Math.max(1,...p.signals.map((s) => s.contribution));
  return <section className="glass card"><div className="row wrap"><h2>Evidence</h2><span className="push"><Score value={p.score} long /></span></div><p className="small dim">Signals support the ranking; the score is not a probability.</p>{p.evidenceConfidence&&<dl className="kv"><div><dt>Identity evidence</dt><dd>{p.evidenceConfidence.identity===null?"Unresolved":Math.round(p.evidenceConfidence.identity*100)+" of 100"}</dd></div><div><dt>Ownership evidence</dt><dd>{p.evidenceConfidence.ownership===null?"Undetermined":"Direct observation"}</dd></div><div><dt>Change evidence</dt><dd>{p.evidenceConfidence.change===null?"Undetermined":"Observed discrepancy"}</dd></div></dl>}
    <ul className="sigs">{p.signals.map((s) => <li key={s.id}><div><b>{s.label}</b><span className="small dim">{s.detail}</span></div><span className="tr" aria-hidden><i style={{ width: `${(s.contribution / top) * 100}%` }} /></span><b className="pt">+{s.contribution}</b></li>)}</ul>
    {p.conflicts.length > 0 && <Notice tone="warn" title={p.conflicts.length > 1 ? 'Evidence that points the other way' : 'One thing does not fit'}><ul>{p.conflicts.map((c) => <li key={c}>{c}</li>)}</ul></Notice>}
    {p.candidates.length > 0 && <><h3 className="mt">Other accounts considered</h3><ul className="cands">{p.candidates.map((c) => <li key={c.accountId}><div><b>{c.name}</b><span className="small dim">{c.address}</span><span className="small">{c.why}</span></div><Score value={c.score} /></li>)}</ul></>}</section>;
}

function Technical({ p }: { p: Proposal }) {
  return <details className="glass card tech"><summary><h2>Technical details</h2></summary><dl>
    {([['Proposal', p.id], ['Revision', p.revision], ['Run', <Link key="r" className="link" to={`/runs/${p.runId}`}>{p.runId}</Link>], ['Policy rule', `${p.policy.ruleId}, ${p.policy.version}`], ['Evidence read', stamp(p.observedAt)], ['Source page', p.website ? p.website.url : 'None'], ['Correlation ID', p.execution.correlationId ?? 'None yet']] as const).map(([k, v]) => <div key={k}><dt>{k}</dt><dd className="id">{v}</dd></div>)}</dl>
    <h3>Signal references</h3><dl>{p.signals.map((s) => <div key={s.id}><dt>{s.label}</dt><dd className="id">{s.reference}</dd></div>)}</dl>
    <p className="row wrap"><Link className="link" to={`/facilities/${p.facilityId}`}>Facility record</Link><Link className="link" to={`/audit?q=${p.id}`}>Audit events</Link></p></details>;
}

/* ---- deciding ---- */
// A human must confirm the exact revision. Backend policy and fresh CRM checks remain authoritative.
function DecisionCard({ p }: { p: Proposal }) {
  const client = useClient(), [ask, setAsk] = useState<'approved' | 'rejected' | null>(null), [busy, setBusy] = useState(false), [why, setWhy] = useState(''), [err, setErr] = useState<Error | null>(null);
  const open = p.decision.state === 'pending', blocked = p.policy.outcome === 'blocked';
  // Guard the action while the previous request is in flight. Do not replay an approval if a remote outcome is uncertain.
  const send = async () => { if (!ask || busy) return; setBusy(true); setErr(null); try { await client.decide({ proposalId: p.id, revision: p.revision, revisionId: p.revisionId, decision: ask, rationale: why.trim() || undefined }); setAsk(null); window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { setErr(e as Error); } finally { setBusy(false); } };
  return (
    <section className="glass card decide"><h2>{open ? 'Your decision' : p.decision.state === 'approved' ? 'Approved' : 'Rejected'}</h2>
      {p.headlineChange && <BeforeAfter {...p.headlineChange} />}
      {open ? <p className="dim">{p.consequence}</p> : <p className="dim">Revision {p.decision.revision}, {p.decision.at && stamp(p.decision.at)}, by the {p.decision.byRole?.toLowerCase()} role.{p.decision.rationale && <> “{p.decision.rationale}”</>}</p>}
      <div className={`pol pol-${p.policy.outcome}`}>{p.policy.outcome === 'blocked' ? <XCircle size={20} weight="fill" aria-hidden /> : <ShieldCheck size={20} weight="fill" aria-hidden />}<div><b>{p.policy.outcome === 'allowed' ? 'Policy allows this' : p.policy.outcome === 'protected' ? 'Policy protects the old account' : 'Policy does not allow a change yet'}</b><span className="small">{p.policy.explanation}</span></div></div>
      {open && <><div className="acts2"><button className="btn ring primary" disabled={blocked} aria-describedby={blocked ? 'why-not' : undefined} onClick={() => setAsk('approved')}>Approve revision {p.revision}</button><button className="btn plain" onClick={() => setAsk('rejected')}>Reject</button></div>
        <p className="small faint" id="why-not">{blocked ? 'Approval is off because there is no operation to approve. Rejecting records that this proposal should not come back unchanged.' : 'You will see every write before anything is recorded.'}</p></>}
      {p.decision.state === 'rejected' && <p className="small dim">Nothing was sent to the CRM. This proposal will not come back unless the evidence changes.</p>}
      <Sheet open={!!ask} onClose={() => { if (!busy) { setAsk(null); setErr(null); } }} title={ask === 'approved' ? `Approve revision ${p.revision}` : `Reject revision ${p.revision}`}>
        <div className="row"><Icon3D name={ask === 'approved' ? CLASS[p.classification].icon : 'stamp'} size={72} loop /><h2>{ask === 'approved' ? 'Approve' : 'Reject'} revision {p.revision} for {p.facilityName}?</h2></div>
        {ask === 'approved' ? <>
          <h3>These changes will be written</h3><ol className="ops">{p.operations.map((o) => <li key={o.id}><div><b>{o.summary}</b><ul>{o.changes.map((c) => <li key={c.field}><BeforeAfter label={c.field} before={c.before} after={c.after} /></li>)}</ul></div></li>)}</ol>
          <h3>Execution stops unless all of this is still true</h3><ul className="pre">{p.preconditions.map((x) => <li key={x}><CheckCircle size={18} aria-hidden />{x}</li>)}</ul>
          <p className="dim">{p.consequence} It may not be possible to undo a write to the CRM.</p></>
          : <><p className="dim">Nothing is written. The same proposal will not be raised again unless the evidence changes.</p><label><b>Reason</b> <span className="faint">(optional)</span><textarea value={why} onChange={(e) => setWhy(e.target.value)} placeholder="What the evidence missed" /></label></>}
        {err && <Notice tone="bad" title={err instanceof RevisionConflict ? 'This revision is no longer current' : 'The decision was not recorded'}>{err.message}</Notice>}
        <div className="row wrap end"><button className="btn plain" disabled={busy} onClick={() => setAsk(null)}>Cancel</button><button className="btn ring primary" disabled={busy} aria-busy={busy} onClick={send}>{busy ? <><CircleNotch size={18} weight="bold" className="turn" aria-hidden />Recording</> : ask === 'approved' ? `Approve revision ${p.revision}` : `Reject revision ${p.revision}`}</button></div>
        <button className="icon-btn close" aria-label="Close" disabled={busy} onClick={() => setAsk(null)}><X size={18} weight="bold" /></button>
      </Sheet>
    </section>
  );
}

// The optional evidence summary can fail without preventing ordinary human evidence review.
function Advisory({ p }: { p: Proposal }) {
  const a = p.advisory, client=useClient(), [busy,setBusy]=useState(false),[err,setErr]=useState('');

  return <section className="glass card adv"><div className="row"><Icon3D name="spark" size={52} /><div><h2>Evidence summary</h2><p className="small dim">Review the evidence before making a decision.</p></div></div>
    {a.state === 'ready' ? <><p>{a.summary}</p>{a.suggestion && <p><b>{a.suggestion}.</b></p>}<ul className="refs">{a.evidence?.map((e) => <li key={e.reference}><span>{e.label}</span><span className="id faint">{e.reference}</span></li>)}</ul></> : <><Missing>Summary unavailable</Missing>{a.summary&&<p className="small dim">{a.summary}</p>}{client.requestAdvice&&<button className="btn plain" disabled={busy} onClick={async()=>{setBusy(true);setErr("");try{await client.requestAdvice!(p)}catch(e){setErr(String(e))}finally{setBusy(false)}}}>Request evidence summary</button>}{err&&<p role="alert">{err}</p>}<p className="small dim">The evidence and policy on this page do not depend on it. Review can continue.</p></>}</section>;
}

/* ---- execution feedback ---- */
const EXEC_ICON: Record<ExecutionState, IconName> = { not_started: 'hourglass', awaiting: 'hourglass', revalidating: 'radar', executing: 'stamp', verifying: 'lens', verified: 'seal', stale: 'hourglass', failed: 'plug', recovery_needed: 'chain' };
const HEAD: Record<ExecutionState, string> = { not_started: '', awaiting: 'Waiting to execute', revalidating: 'Checking the live record', executing: 'Writing to the CRM', verifying: 'Reading the record back', verified: 'Verified in the CRM', stale: 'The record changed after approval', failed: 'Stopped before writing anything', recovery_needed: 'Partly applied, recovery needed' };
function StepGlyph({ s }: { s: StepState }) {
  const word = { waiting: 'Not started', running: 'In progress', done: 'Done', failed: 'Failed', unknown: 'Unknown', skipped: 'Did not run' }[s];
  const G = { waiting: Circle, running: CircleNotch, done: CheckCircle, failed: XCircle, unknown: Question, skipped: MinusCircle }[s];
  return <><G size={24} weight={s === 'waiting' ? 'regular' : s === 'running' || s === 'unknown' ? 'bold' : 'fill'} className={s === 'running' ? 'turn' : ''} aria-hidden /><span className="st-word">{word}</span></>;
}
// Keep stale, failed and uncertain execution distinct from success. An uncertain write must be investigated, not resubmitted.
function ExecutionPanel({ p }: { p: Proposal }) {
  const e = p.execution, client = useClient(), [busy, setBusy] = useState(false), tone = EXECUTION[e.state].tone;
  return (
    <section className={`glass card xpanel x-${tone}`} aria-label="Execution">
      <div className="x-top"><Icon3D key={e.state} name={EXEC_ICON[e.state]} size={104} loop /><div role="status"><h2>{HEAD[e.state]}</h2><p className="dim">{e.message}</p></div></div>
      <ol className="steps" style={{ '--n': e.steps.length } as React.CSSProperties}>{e.steps.map((s) => <li key={s.id} className={`st st-${s.state}`}><StepGlyph s={s.state} /><b>{s.label}</b>{(s.at || s.recordId) && <span className="small faint">{s.at && clock(s.at)} {s.recordId && <span className="id">{s.recordId}</span>}</span>}{s.note && <span className="small">{s.note}</span>}</li>)}</ol>
      {e.state === 'verified' && <dl className="proof"><div><dt>Record</dt><dd className="id">{e.verifiedRecordId}</dd></div>{p.headlineChange && <div><dt>Change</dt><dd><BeforeAfter {...p.headlineChange} label={undefined} /></dd></div>}<div><dt>Verified</dt><dd>{e.verifiedAt && stamp(e.verifiedAt)}</dd></div></dl>}
      {e.state === 'stale' && p.refreshed && <div className="fresh"><div><b>Revision {p.refreshed.revision} has fresh evidence</b><ul>{p.refreshed.whatChanged.map((c) => <li key={c.field}><BeforeAfter label={c.field} before={c.before} after={c.after} /></li>)}</ul><p className="small dim">The approval of revision {p.revision} does not carry over.</p></div><button className="btn ring primary" disabled={busy} onClick={async () => { setBusy(true); try { await client.openRefreshedRevision(p.id); } finally { setBusy(false); } }}>Review revision {p.refreshed.revision}</button></div>}
      {e.state === 'recovery_needed' && <Notice tone="bad" title="Do not send this again">Sending it twice could create a second record. A maintainer needs to inspect the CRM with correlation ID <span className="id">{e.correlationId}</span>, then resume or close the change.</Notice>}
      {e.state === 'failed' && <Notice tone="info" title="No clean-up is needed">Nothing was written, so the CRM is unchanged. Whether a reviewer can start this again is still being decided, so there is no retry here.</Notice>}
      {isMoving(e.state) && <p className="small faint row"><WarningDiamond size={16} aria-hidden />Approved is not the same as applied. This panel turns to “Verified” only after the record is read back.</p>}
    </section>
  );
}

// Manual corrections become a new proposal revision. The backend validates editable fields and rechecks the billing policy.
function RevisionEditor({p}:{p:Proposal}){
 const client=useClient(),[alternative,setAlternative]=useState(''),[edits,setEdits]=useState<Record<string,string>>({}),[rationale,setRationale]=useState(''),[busy,setBusy]=useState(false),[err,setErr]=useState('');
 if(!client.revise||!p.editableFields?.length||p.decision.state!=='pending')return null;
 return <section className="glass card"><h2>Correct the proposal</h2><p className="small dim">Create a new revision for review. This does not write to the CRM.</p><label>Alternative account<select value={alternative} onChange={e=>setAlternative(e.target.value)}><option value="">Keep the proposed account</option>{p.candidates.map(c=><option key={c.accountId} value={c.accountId}>{c.name} · {c.address}</option>)}</select></label>{p.editableFields.map(f=><label key={f}>{f.replaceAll('_',' ')}<input value={edits[f]??''} placeholder="Leave blank to keep value" onChange={e=>setEdits({...edits,[f]:e.target.value})}/></label>)}<label>Reason<textarea value={rationale} onChange={e=>setRationale(e.target.value)}/></label><button className="btn ring" disabled={busy||!rationale.trim()||(!alternative&&!Object.values(edits).some(x=>x.trim()))} onClick={async()=>{setBusy(true);setErr('');try{await client.revise!(p,alternative||null,Object.entries(edits).filter(([,v])=>v.trim()).map(([field,value])=>({field,value:field==='care_offerings'?value.split(',').map(x=>x.trim()):value})),rationale)}catch(e){setErr(String(e))}finally{setBusy(false)}}}>Save new revision</button>{err&&<p role="alert">{err}</p>}</section>
}
