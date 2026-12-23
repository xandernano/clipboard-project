// Compares the saved source and CRM evidence, shows exact intended changes, records a decision and displays execution feedback.

import { ArrowSquareOut, CheckCircle, Circle, CircleNotch, MinusCircle, Question, ShieldCheck, WarningDiamond, X, XCircle } from '@phosphor-icons/react';
import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { RevisionConflict } from '../data/client';
import { useClient, useRead } from '../data/hooks';
import { CLASS, clock, EXECUTION, fieldName, formatNumber, isMoving, runLabel, stamp } from '../domain/labels';
import type { ExecutionState, ManualAction, ManualEdit, ManualField, ManualFields, Operation, Proposal, StepState } from '../domain/types';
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
      <DecisionCard key={p.id} p={p} />
      <div className="split">
        <div className="col"><Seam p={p} /><Writes p={p} /><Evidence p={p} /><Technical p={p} /></div>
        <aside className="col side"><Advisory p={p} /></aside>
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
      {p.accounts.filter(a=>a.role!=='candidate'&&a.lifetimeRevenue!==undefined).length>0&&<div className="glass card billing-evidence"><h3>Billing history and account status</h3><table className="mini"><thead><tr><th>Account</th><th>Lifetime revenue</th><th>Outstanding receivables</th><th>Status</th></tr></thead><tbody>{p.accounts.filter(a=>a.role!=='candidate').map(a=><tr key={a.id}><td>{a.name}</td><td>{a.lifetimeRevenue==null?'Unknown':'$'+formatNumber(Number(a.lifetimeRevenue))}</td><td>{a.outstandingAR==null?'Unknown':'$'+formatNumber(Number(a.outstandingAR))}</td><td>{a.status??'Unknown'}</td></tr>)}</tbody></table></div>}
      {p.accounts.some((x) => x.role === 'duplicate' || x.role === 'historical') && <ul className="accts">{p.accounts.map((x) => <li key={x.id}><Icon3D name={x.protectedHistory ? 'shield' : 'facility'} size={44} /><div><b>{x.name}</b><span className="small dim">{x.parent}</span></div><span className="id faint">{x.id}</span><span className="small">{x.role === 'current' ? 'Current account' : x.role === 'historical' ? 'Historical account' : 'Possible duplicate'}{x.protectedHistory && ', protected'}</span></li>)}</ul>}
    </section>
  );
}

// This is the proposed operation preview, or the applied change only when verified. It is not a direct editor of CRM values.
function Writes({ p }: { p: Proposal }) {
  return <section className="glass card"><h2>{p.operations.length ? (p.execution.state === 'verified' ? 'What was saved' : 'What will be saved') : 'Nothing will be saved'}</h2>
    {!p.operations.length && <p className="dim mt">{p.policy.explanation}</p>}
    <ol className="ops">{p.operations.map((o, i) => <li key={o.id}>{p.operations.length > 1 && <span className="num" aria-hidden>{i + 1}</span>}<div><b>{o.summary}</b><ul>{o.changes.map((c) => <li key={c.field}><BeforeAfter label={c.field} before={c.before} after={c.after} /></li>)}</ul></div></li>)}</ol>
    {p.operations.length > 1 && <p className="small dim">These happen in order. If one fails, the rest will not be sent.</p>}</section>;
}

// Signal contributions explain the candidate ranking; a high score is not proof or permission to write.
function Evidence({ p }: { p: Proposal }) {
  const top = Math.max(1,...p.signals.map((s) => s.contribution));
  return <section className="glass card"><div className="row wrap"><h2>Evidence</h2><span className="push"><Score value={p.score} long /></span></div><p className="small dim">These signals show how closely the records match. The score is a ranking, not a chance of being right.</p>{p.evidenceConfidence&&<dl className="kv"><div><dt>Identity evidence</dt><dd>{p.evidenceConfidence.identity===null?"Unresolved":formatNumber(p.evidenceConfidence.identity*100)+" of 100"}</dd></div><div><dt>Ownership evidence</dt><dd>{p.evidenceConfidence.ownership===null?"Not settled":"Seen directly"}</dd></div><div><dt>Change evidence</dt><dd>{p.evidenceConfidence.change===null?"Not settled":"A difference was found"}</dd></div></dl>}
    <ul className="sigs">{p.signals.map((s) => <li key={s.id}><div><b>{s.label}</b><span className="small dim">{s.detail}</span></div><span className="tr" aria-hidden><i style={{ width: `${(s.contribution / top) * 100}%` }} /></span><b className="pt">+{formatNumber(s.contribution)}</b></li>)}</ul>
    {p.conflicts.length > 0 && <Notice tone="warn" title={p.conflicts.length > 1 ? 'Evidence that points the other way' : 'One thing does not fit'}><ul>{p.conflicts.map((c) => <li key={c}>{c}</li>)}</ul></Notice>}
    {p.candidates.length > 0 && <><h3 className="mt">Other accounts considered</h3><ul className="cands">{p.candidates.map((c) => <li key={c.accountId}><div><b>{c.name}</b><span className="small dim">{c.address}</span><span className="small">{c.why}</span></div><Score value={c.score} /></li>)}</ul></>}</section>;
}

function Technical({ p }: { p: Proposal }) {
  return <details className="glass card tech"><summary><h2>Technical details</h2></summary><dl>
    {([['Proposal', p.id], ['Revision', p.revision], ['Run', <Link key="r" className="link" to={`/runs/${p.runId}`}>{runLabel(p.runId)}</Link>], ['Policy rule', `${p.policy.ruleId}, ${p.policy.version}`], ['Evidence read', stamp(p.observedAt)], ['Source page', p.website ? p.website.url : 'None'], ['Correlation ID', p.execution.correlationId ?? 'None yet']] as const).map(([k, v]) => <div key={k}><dt>{k}</dt><dd className="id">{v}</dd></div>)}</dl>
    <h3>Signal references</h3><dl>{p.signals.map((s) => <div key={s.id}><dt>{s.label}</dt><dd className="id">{s.reference}</dd></div>)}</dl>
    <p className="row wrap"><Link className="link" to={`/facilities/${p.facilityId}`}>Facility record</Link><Link className="link" to={`/audit?q=${p.id}`}>Audit events</Link></p></details>;
}

/* ---- deciding ---- */
const RAW_FIELDS: ManualField[] = ['name', 'address', 'city', 'state', 'postal_code', 'care_offerings', 'parent_id', 'status', 'note', 'successor_id', 'duplicate_id'];
const IDENTITY_FIELDS: ManualField[] = ['name', 'address', 'city', 'state', 'postal_code', 'care_offerings'];

function accountName(edit: ManualEdit, id: string) {
  if (!id) return 'Empty';
  if (id === '$created_account_id') return 'The new account';
  const found = edit.accounts.find((a) => a.id === id);
  return found ? found.name : id;
}
function shown(edit: ManualEdit, field: ManualField, value: string) {
  if (!value) return 'Empty';
  if (field === 'parent_id' || field === 'successor_id' || field === 'duplicate_id') return accountName(edit, value);
  return value;
}
function manualProblem(edit: ManualEdit): string | null {
  const f = edit.fields;
  const target = edit.accounts.find((a) => a.id === edit.accountId);
  if (edit.action !== 'create' && !target) return 'Choose the CRM account this change should update.';
  for (const field of ['name', 'address', 'city'] as ManualField[]) {
    if (!f[field].trim() && (edit.action !== 'update' || target?.fields[field])) return `Enter a ${fieldName(field).toLowerCase()}.`;
  }
  if (f.state.trim() && !/^[A-Za-z]{2}$/.test(f.state.trim())) return 'Use a two-letter state.';
  if (!f.state.trim() && (edit.action !== 'update' || target?.fields.state)) return 'Enter a state.';
  const zip = f.postal_code.trim();
  if (!zip && (edit.action !== 'update' || target?.fields.postal_code)) return 'Enter a ZIP code.';
  if (zip && !/^\d{5}$/.test(zip) && !(edit.action === 'update' && zip === target?.fields.postal_code)) return 'Use a five-digit ZIP code.';
  if (!f.care_offerings.trim()) return 'Enter the care offered.';
  if (!f.status.trim()) return 'Choose a status.';
  if (!f.parent_id) return edit.action === 'update' ? 'Choose a parent company.' : 'Choose a parent company for the new account.';
  if (edit.action !== 'create' && f.parent_id === edit.accountId) return 'An account cannot be its own parent.';
  if (edit.action === 'update' && target?.protectedHistory && f.parent_id !== target.fields.parent_id) return 'This account has billing history, so its parent cannot be changed directly. Keep the old account and open a new one instead.';
  if (edit.action === 'update' && target?.protectedHistory && f.duplicate_id && f.duplicate_id !== target.fields.duplicate_id) return 'This account has billing history, so it cannot be marked as a duplicate.';
  if (edit.action === 'update' && (f.successor_id === edit.accountId || f.duplicate_id === edit.accountId)) return 'An account cannot be linked to itself.';
  if (edit.action === 'transition' && target && !target.protectedHistory) return 'This account has no protected billing history. Update the existing account instead.';
  if (edit.action !== 'update') {
    const clash = edit.accounts.find((a) => a.id !== (edit.action === 'transition' ? edit.accountId : '') && !a.fields.successor_id && !a.fields.duplicate_id && a.fields.status.toLowerCase() !== 'inactive' && a.fields.address.trim().toLowerCase() === f.address.trim().toLowerCase() && a.fields.city.trim().toLowerCase() === f.city.trim().toLowerCase() && a.fields.state.trim().toLowerCase() === f.state.trim().toLowerCase());
    if (clash) return `${clash.name} already uses this address. Update that account instead.`;
  }
  if (!manualOperations(edit).length) return 'Nothing would change. Edit a field, or reject this proposal.';
  return null;
}
function manualOperations(edit: ManualEdit): Operation[] {
  const f = edit.fields;
  const target = edit.accounts.find((a) => a.id === edit.accountId);
  const change = (field: ManualField, before: string | null, after: string) => ({ field: fieldName(field), before: before === null ? null : shown(edit, field, before), after: shown(edit, field, after) });
  if (edit.action === 'create' || edit.action === 'transition') {
    const fields = RAW_FIELDS.filter((field) => field !== 'successor_id' && field !== 'duplicate_id' && f[field].trim());
    const created: Operation = { id: 'manual-create', verb: 'Create', target: 'New facility account', summary: 'Create a new facility account', changes: fields.map((field) => change(field, null, f[field].trim())) };
    if (edit.action === 'create') return [created];
    return [created, { id: 'manual-link', verb: 'Link', target: target?.id ?? '', summary: 'Keep the old account and link it to the new one', changes: [change('successor_id', target?.fields.successor_id ?? '', '$created_account_id')] }];
  }
  if (!target) return [];
  const changes = RAW_FIELDS.filter((field) => f[field].trim() !== (target.fields[field] ?? '').trim()).map((field) => change(field, target.fields[field] || null, f[field].trim()));
  return changes.length ? [{ id: 'manual-update', verb: 'Update', target: target.id, summary: `Update ${target.name}`, changes }] : [];
}
function sameEdit(a: ManualEdit, b: ManualEdit) {
  return a.action === b.action && a.accountId === b.accountId && RAW_FIELDS.every((field) => a.fields[field].trim() === b.fields[field].trim());
}

// Manual corrections become a new proposal revision. The backend validates editable fields and rechecks the billing policy.
function ManualEditor({ edit, onChange, reason, onReason, disabled }: { edit: ManualEdit; onChange: (next: ManualEdit) => void; reason: string; onReason: (value: string) => void; disabled: boolean }) {
  const target = edit.accounts.find((a) => a.id === edit.accountId);
  const setField = (field: ManualField, value: string) => onChange({ ...edit, fields: { ...edit.fields, [field]: value } });
  const setAction = (action: ManualAction) => {
    if (action === edit.action) return;
    const accounts = edit.accounts;
    let accountId = edit.accountId;
    if (action !== 'create' && !accountId) accountId = accounts.find((a) => !a.isParent)?.id ?? accounts[0]?.id ?? '';
    const chosen = accounts.find((a) => a.id === accountId);
    const fields: ManualFields = { ...edit.fields };
    if (action === 'update' && chosen) {
      fields.parent_id = chosen.protectedHistory ? chosen.fields.parent_id : (edit.fields.parent_id || chosen.fields.parent_id);
      fields.successor_id = chosen.fields.successor_id;
      fields.duplicate_id = chosen.fields.duplicate_id;
      if (!fields.status) fields.status = chosen.fields.status;
    }
    if (action !== 'update') {
      fields.successor_id = '';
      fields.duplicate_id = '';
      if (!fields.status) fields.status = 'Active';
    }
    onChange({ ...edit, action, accountId: action === 'create' ? '' : accountId, fields });
  };
  const setAccount = (accountId: string) => {
    const chosen = edit.accounts.find((a) => a.id === accountId);
    if (!chosen) { onChange({ ...edit, accountId }); return; }
    const fields = { ...edit.fields };
    if (edit.action === 'update') {
      for (const field of RAW_FIELDS) {
        if (!IDENTITY_FIELDS.includes(field)) fields[field] = chosen.fields[field];
      }
      if (chosen.protectedHistory) fields.parent_id = chosen.fields.parent_id;
    } else if (edit.action === 'transition') {
      fields.successor_id = '';
      fields.duplicate_id = '';
    }
    onChange({ ...edit, accountId, fields });
  };
  const parents = edit.accounts.filter((a) => a.isParent || a.id === edit.fields.parent_id);
  const others = edit.accounts.filter((a) => a.id !== edit.accountId);
  const careOptions = [...new Set(edit.accounts.map((a) => a.fields.care_offerings).filter(Boolean))];
  const control = (field: ManualField) => {
    const id = `manual-${field}`;
    const value = edit.fields[field];
    const current = edit.action === 'update' ? target?.fields[field] ?? '' : edit.action === 'transition' && (field === 'successor_id') ? '' : target?.fields[field] ?? '';
    const changed = edit.action === 'update' ? value.trim() !== current.trim() : true;
    let input;
    if (field === 'parent_id') {
      input = <select id={id} value={value} disabled={disabled} onChange={(e) => setField(field, e.target.value)}>
        <option value="">Choose a parent company</option>
        {parents.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        {value && !parents.some((a) => a.id === value) && <option value={value}>{accountName(edit, value)}</option>}
      </select>;
    } else if (field === 'status') {
      input = <select id={id} value={value} disabled={disabled} onChange={(e) => setField(field, e.target.value)}>
        {!edit.statuses.includes(value) && <option value={value}>{value || 'Choose a status'}</option>}
        {edit.statuses.map((s) => <option key={s} value={s}>{s}</option>)}
      </select>;
    } else if (field === 'successor_id' || field === 'duplicate_id') {
      input = <select id={id} value={value} disabled={disabled} onChange={(e) => setField(field, e.target.value)}>
        <option value="">None</option>
        {others.map((a) => <option key={a.id} value={a.id}>{a.name} · {a.fields.city || a.id}</option>)}
        {value && !others.some((a) => a.id === value) && <option value={value}>{accountName(edit, value)}</option>}
      </select>;
    } else if (field === 'note') {
      input = <textarea id={id} value={value} disabled={disabled} onChange={(e) => setField(field, e.target.value)} placeholder="Optional note" />;
    } else if (field === 'care_offerings') {
      input = <><input id={id} list="manual-care" value={value} disabled={disabled} onChange={(e) => setField(field, e.target.value)} placeholder="Assisted Living" /><datalist id="manual-care">{careOptions.map((c) => <option key={c} value={c} />)}</datalist></>;
    } else {
      input = <input id={id} value={value} disabled={disabled} maxLength={field === 'state' ? 2 : field === 'postal_code' ? 10 : undefined} onChange={(e) => setField(field, field === 'state' ? e.target.value.toUpperCase() : e.target.value)} />;
    }
    const hint = edit.action === 'update' && target ? `Now ${shown(edit, field, current)}` : edit.action === 'create' ? 'Written on the new account' : field === 'parent_id' ? 'Parent of the new account' : 'Written on the new account';
    const label = field === 'successor_id' ? 'Successor account' : fieldName(field);
    return <label key={field} className={`raw-field${changed && edit.action === 'update' ? ' changed' : ''}${field === 'note' ? ' wide' : ''}`} htmlFor={id}>
      <span>{label}{changed && edit.action === 'update' && <em>Changed</em>}</span>
      <span className="raw-control">{input}</span>
      <small>{hint}</small>
    </label>;
  };
  const visible = RAW_FIELDS.filter((field) => edit.action === 'update' || (field !== 'successor_id' && field !== 'duplicate_id'));
  return (
    <div className="raw-editor">
      <div className="raw-head">
        <h3>Correct the proposal</h3>
        <p className="small dim">These are the CRM values that will be saved. Change any of them if the recommendation is wrong.</p>
      </div>
      <div className="raw-top">
        <label className="raw-field" htmlFor="manual-action"><span>What should happen</span>
          <span className="raw-control"><select id="manual-action" value={edit.action} disabled={disabled} onChange={(e) => setAction(e.target.value as ManualAction)}>
            <option value="update">Update an existing account</option>
            <option value="create">Create a new account</option>
            <option value="transition">Keep the old account and open a new one</option>
          </select></span>
        </label>
        {edit.action !== 'create' && <label className="raw-field" htmlFor="manual-account"><span>{edit.action === 'transition' ? 'Old account to keep' : 'Account to update'}</span>
          <span className="raw-control"><select id="manual-account" value={edit.accountId} disabled={disabled} onChange={(e) => setAccount(e.target.value)}>
            <option value="">Choose an account</option>
            {edit.accounts.map((a) => <option key={a.id} value={a.id}>{a.name} · {a.fields.address || a.id}</option>)}
          </select></span>
          <small>{target ? target.id : 'Choose the CRM account'}</small>
        </label>}
      </div>
      <div className="raw-grid">{visible.map(control)}</div>
      <label className="raw-field wide" htmlFor="manual-reason"><span className="raw-reason">Reason <span className="faint">(optional)</span></span>
        <span className="raw-control"><textarea id="manual-reason" value={reason} disabled={disabled} onChange={(e) => onReason(e.target.value)} placeholder="Why these values are the right ones" /></span>
      </label>
    </div>
  );
}

// A human must confirm the exact revision. Backend policy and fresh CRM checks remain authoritative.
function DecisionCard({ p }: { p: Proposal }) {
  const client = useClient(), [ask, setAsk] = useState<'approved' | 'rejected' | null>(null), [busy, setBusy] = useState(false), [why, setWhy] = useState(''), [err, setErr] = useState<Error | null>(null);
  const open = p.decision.state === 'pending', blocked = p.policy.outcome === 'blocked';
  const canEdit = open && !!client.reviseManual && !!p.manualEdit;
  const [mode, setMode] = useState<'recommended' | 'manual'>('recommended');
  const [edit, setEdit] = useState<ManualEdit | null>(p.manualEdit ?? null);
  useEffect(() => { setEdit(p.manualEdit ?? null); setMode('recommended'); }, [p.revisionId]);
  const manual = canEdit && mode === 'manual' && !!edit;
  const dirty = manual && !!edit && !!p.manualEdit && !sameEdit(edit, p.manualEdit);
  const problem = manual && edit ? manualProblem(edit) : null;
  const preview = manual && edit ? manualOperations(edit) : p.operations;
  const cannotApprove = manual ? !!problem : blocked;
  const send = async () => {
    if (!ask || busy) return;
    setBusy(true); setErr(null);
    try {
      let target = p;
      if (ask === 'approved' && manual && edit && (dirty || blocked)) {
        target = await client.reviseManual!(p, edit, why.trim() || 'Entered manually during review.');
      }
      await client.decide({ proposalId: target.id, revision: target.revision, revisionId: target.revisionId, decision: ask, rationale: why.trim() || undefined });
      setAsk(null); window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) { setErr(e as Error); } finally { setBusy(false); }
  };
  const saveEdits = async () => {
    if (!edit || !client.reviseManual || busy || problem) return;
    setBusy(true); setErr(null);
    try { await client.reviseManual(p, edit, why.trim() || 'Entered manually during review.'); setMode('recommended'); }
    catch (e) { setErr(e as Error); }
    finally { setBusy(false); }
  };
  return (
    <section className="glass card decide"><h2>{open ? 'Your decision' : p.decision.state === 'approved' ? 'Approved' : 'Rejected'}</h2>
      {p.headlineChange && !manual && <BeforeAfter {...p.headlineChange} />}
      {open ? <p className="dim">{p.consequence}</p> : <p className="dim">Decided{p.decision.at ? ` on ${stamp(p.decision.at)}` : ''}{p.decision.byRole ? ` by ${p.decision.byRole.toLowerCase()}` : ''}.{p.decision.rationale && <> “{p.decision.rationale}”</>}</p>}
      <div className={`pol pol-${manual && !problem ? 'allowed' : p.policy.outcome}`}>{(manual ? !!problem : blocked) ? <XCircle size={20} weight="fill" aria-hidden /> : <ShieldCheck size={20} weight="fill" aria-hidden />}<div><b>{manual ? (problem ? 'These edits cannot be approved yet' : 'Your edits can be approved') : p.policy.outcome === 'allowed' ? 'This change is safe to apply' : p.policy.outcome === 'protected' ? 'Keep the old account as it is' : 'This cannot be approved yet'}</b><span className="small">{manual ? (problem ?? 'The values below will be saved exactly as entered.') : p.policy.explanation}</span></div></div>
      {canEdit && edit && <>
        <Seg label="How to decide" value={mode} onChange={setMode} options={[['recommended', 'Use the recommendation'], ['manual', 'Edit the fields myself']] as const} />
        {manual && <ManualEditor edit={edit} onChange={setEdit} reason={why} onReason={setWhy} disabled={busy} />}
      </>}
      {open && <><div className="acts2"><button className="btn ring primary" disabled={cannotApprove || busy} aria-describedby={cannotApprove ? 'why-not' : undefined} onClick={() => { setErr(null); setAsk('approved'); }}>{manual && (dirty || blocked) ? 'Approve my edits' : 'Approve this change'}</button>
        {manual && <button className="btn plain" disabled={busy || !!problem || (!dirty && !blocked)} onClick={saveEdits}>Save edits</button>}
        <button className="btn plain" disabled={busy} onClick={() => { setErr(null); setAsk('rejected'); }}>Reject this change</button></div>
        <p className="small faint" id="why-not">{cannotApprove ? (manual ? problem : 'You cannot approve this yet because there is nothing to send. You can edit the fields yourself, or reject it.') : manual ? 'Approving saves the fields you entered. Saving an edit does not change the CRM by itself.' : 'You will see exactly what will be sent before it is saved.'}</p>
        {err && !ask && <Notice tone="bad" title="Your edits were not saved">{err.message}</Notice>}</>}
      {p.decision.state === 'rejected' && <p className="small dim">Nothing was sent to the CRM. You can cancel this rejection and decide again.</p>}
      {(p.decision.state === 'approved' || p.decision.state === 'rejected') && client.revert && <RevertApproval p={p} />}
      {(p.previousApprovals?.length ?? 0) > 0 && <div className="prev-approvals"><h3>Previous decisions</h3><ul>{p.previousApprovals!.map((a) => <li key={a.decisionId}><b>Revision {a.revision}</b><span className="small dim">{a.decision === 'rejected' ? 'Rejected' : 'Approved'} {stamp(a.at)}{a.rationale ? `. ${a.rationale}` : ''}</span></li>)}</ul></div>}
      <Sheet open={!!ask} onClose={() => { if (!busy) { setAsk(null); setErr(null); } }} title={ask === 'approved' ? 'Approve this change' : 'Reject this change'}>
        <div className="row"><Icon3D name={ask === 'approved' ? CLASS[p.classification].icon : 'stamp'} size={72} loop /><h2>{ask === 'approved' ? 'Approve' : 'Reject'} this change for {p.facilityName}?</h2></div>
        {ask === 'approved' ? <>
          <h3>These updates will be saved</h3><ol className="ops">{preview.map((o) => <li key={o.id}><div><b>{o.summary}</b><ul>{o.changes.map((c) => <li key={c.field}><BeforeAfter label={c.field} before={c.before} after={c.after} /></li>)}</ul></div></li>)}</ol>
          <h3>The update only goes through if all of this is still true</h3><ul className="pre">{p.preconditions.map((x) => <li key={x}><CheckCircle size={18} aria-hidden />{x}</li>)}</ul>
          <p className="dim">{p.consequence} A CRM update may be hard to undo.</p></>
          : <><p className="dim">Nothing will be sent. This same proposal will not come back unless the evidence changes.</p><label><b>Reason</b> <span className="faint">(optional)</span><textarea value={why} onChange={(e) => setWhy(e.target.value)} placeholder="What the evidence missed" /></label></>}
        {err && <Notice tone="bad" title={err instanceof RevisionConflict ? 'This proposal has changed since you opened it' : 'Your decision was not saved'}>{err.message}</Notice>}
        <div className="row wrap end"><button className="btn plain" disabled={busy} onClick={() => setAsk(null)}>Cancel</button><button className="btn ring primary" disabled={busy} aria-busy={busy} onClick={send}>{busy ? <><CircleNotch size={18} weight="bold" className="turn" aria-hidden />Saving</> : ask === 'approved' ? 'Approve this change' : 'Reject this change'}</button></div>
        <button className="icon-btn close" aria-label="Close" disabled={busy} onClick={() => setAsk(null)}><X size={18} weight="bold" /></button>
      </Sheet>
    </section>
  );
}

function RevertApproval({ p }: { p: Proposal }) {
  const client = useClient(), [open, setOpen] = useState(false), [busy, setBusy] = useState(false), [err, setErr] = useState<string | null>(null);
  const rejected = p.decision.state === 'rejected';
  const label = rejected ? 'Cancel this rejection' : 'Revert this approval';
  const send = async () => {
    if (!client.revert || busy) return;
    setBusy(true); setErr(null);
    try { await client.revert(p, rejected ? 'Rejection cancelled.' : 'Approval reverted.'); setOpen(false); window.location.hash = `#/proposals/${p.id}`; window.scrollTo({ top: 0, behavior: 'smooth' }); }
    catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  };
  return <>
    <button type="button" className="btn plain" onClick={() => setOpen(true)}>{label}</button>
    <Sheet open={open} onClose={() => { if (!busy) setOpen(false); }} title={label}>
      <h2>{rejected ? `Cancel this rejection for ${p.facilityName}?` : `Revert this approval for ${p.facilityName}?`}</h2>
      <p className="dim">{rejected ? 'The rejection will be cancelled. The proposal will open again so you can edit it and decide again. Nothing is sent to the CRM.' : 'The CRM values from before this approval will be restored. The proposal will open again so you can edit it and decide again.'}</p>
      {!rejected && p.operations.some((o) => o.verb === 'Create') && <p className="dim">A new account cannot be deleted. It will be marked inactive instead.</p>}
      {err && <Notice tone="bad" title={rejected ? 'This rejection was not cancelled' : 'This approval was not reverted'}>{err}</Notice>}
      <div className="row wrap end"><button type="button" className="btn plain" disabled={busy} onClick={() => setOpen(false)}>Cancel</button><button type="button" className="btn ring primary" disabled={busy} onClick={send}>{busy ? 'Reverting' : 'Revert and reopen'}</button></div>
      <button type="button" className="icon-btn close" aria-label="Close" disabled={busy} onClick={() => setOpen(false)}><X size={18} weight="bold" /></button>
    </Sheet>
  </>;
}

const adviceRequests = new Map<string, Promise<void>>();
function loadAdvice(client: ReturnType<typeof useClient>, p: Proposal) {
  const key = p.revisionId ?? p.id;
  const pending = adviceRequests.get(key);
  if (pending) return pending;
  const next = client.requestAdvice!(p).finally(() => { adviceRequests.delete(key); });
  adviceRequests.set(key, next);
  return next;
}
const adviceTried = new Set<string>();

// The optional evidence summary can fail without preventing ordinary human evidence review.
function Advisory({ p }: { p: Proposal }) {
  const a = p.advisory, client=useClient(), [busy,setBusy]=useState(false),[err,setErr]=useState('');
  const key = p.revisionId ?? p.id;
  const ask = async () => { setBusy(true); setErr(''); try { await loadAdvice(client, p); } catch (e) { setErr(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); } };
  useEffect(() => {
    if (a.state === 'ready' || !client.requestAdvice || adviceTried.has(key)) return;
    adviceTried.add(key);
    void ask();
  }, [key, a.state]);
  const findings = a.findings?.length ? a.findings : null;
  return <section className="glass card adv"><div className="row"><Icon3D name="spark" size={52} /><div><h2>Evidence summary</h2><p className="small dim">A plain-language note from Gemini. It does not approve or change anything.</p></div></div>
    {a.state === 'ready' ? <>
      {findings ? <ul className="adv-notes">{findings.map((f, i) => <li key={i}><span className="adv-kind">{f.kind}</span><span>{f.message}{f.uncertain ? ' This is uncertain.' : ''}</span></li>)}</ul> : <p>{a.summary}</p>}
      {a.suggestion && <p className="adv-next"><b>{a.suggestion}.</b></p>}
    </> : busy || (client.requestAdvice && !adviceTried.has(key)) ? <p className="dim" role="status">Preparing the evidence summary…</p> : <><Missing>Summary unavailable</Missing>{a.summary&&<p className="small dim">{a.summary}</p>}{client.requestAdvice&&<button className="btn plain" disabled={busy} onClick={() => { adviceTried.delete(key); void ask(); }}>{busy ? 'Asking Gemini…' : 'Try the summary again'}</button>}{err&&<p role="alert">{err}</p>}<p className="small dim">The evidence on this page can still be reviewed without this summary.</p></>}</section>;
}

/* ---- execution feedback ---- */
const EXEC_ICON: Record<ExecutionState, IconName> = { not_started: 'hourglass', awaiting: 'hourglass', revalidating: 'radar', executing: 'stamp', verifying: 'lens', verified: 'seal', stale: 'hourglass', failed: 'plug', recovery_needed: 'chain' };
const HEAD: Record<ExecutionState, string> = { not_started: '', awaiting: 'Waiting to send to the CRM', revalidating: 'Checking the current CRM account', executing: 'Sending to the CRM', verifying: 'Confirming the CRM update', verified: 'Confirmed in the CRM', stale: 'The account changed after approval', failed: 'Stopped before anything was sent', recovery_needed: 'Partly saved and needs attention' };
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
