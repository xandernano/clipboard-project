// Search recorded actions and open their context. This screen reads the audit trail; it never changes it.

import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useRead } from '../data/hooks';
import { clock, day, localDayKey, runLabel } from '../domain/labels';
import type { AuditEvent } from '../domain/types';
import { BeforeAfter, Blank, Icon3D, PageHead, SearchField, Select, type IconName } from '../ui/kit';
import { ReadView } from '../ui/ReadView';

const KIND: Record<AuditEvent['kind'], [IconName, string]> = { proposal: ['tray', 'Proposals'], revision: ['tag', 'Revisions'], decision: ['stamp', 'Decisions'], execution: ['radar', 'Execution attempts'], checkpoint: ['lens', 'Checkpoints'], error: ['chain', 'Errors and unknowns'], verified: ['seal', 'Verified changes'], run: ['radar', 'Runs'] };
export function Audit() { return <ReadView read={useRead('audit', (c) => c.audit())}>{(d) => <Ready all={d} />}</ReadView>; }
function Ready({ all }: { all: AuditEvent[] }) {
  // Persist search/filter state in the URL and keep the open details panel as local UI state.
  const [q, setQ] = useSearchParams(), [open, setOpen] = useState<string | null>(null), text = (q.get('q') ?? '').toLowerCase(), kind = q.get('kind') ?? '';
  const set = (k: string, v: string) => setQ((p) => { const n = new URLSearchParams(p); if (v) n.set(k, v); else n.delete(k); return n; }, { replace: true });
  const rows = all.filter((e) => (!kind || e.kind === kind) && (!text || [e.title, e.detail, e.actor, e.correlationId, e.proposalId, e.runId, e.id].join(' ').toLowerCase().includes(text)));
  const days = [...new Set(rows.map((e) => localDayKey(e.at)))];
  return <><PageHead icon="stamp" title="Audit log" sub="Everything that was proposed, decided, attempted and confirmed. This log is read-only." />
    <section className="filters"><div className="selects"><SearchField label="Search events" placeholder="Facility, proposal, run or correlation ID" value={q.get('q') ?? ''} onChange={(v) => set('q', v)} /><Select label="Show" value={kind} onChange={(v) => set('kind', v)} options={[['', 'Everything'], ...Object.entries(KIND).filter(([k]) => all.some((e) => e.kind === k)).map(([k, v]): [string, string] => [k, v[1]])]} /></div></section>
    <p role="status"><b>{rows.length}</b> <span className="dim">of {all.length} events, shown in your local time</span></p>
    {rows.length ? days.map((d) => <section key={d} className="glass card aday"><h2>{day(rows.find((e) => localDayKey(e.at) === d)!.at)}</h2><ol className="alog">{rows.filter((e) => localDayKey(e.at) === d).map((e) => <li key={e.id} className={`a-${e.kind}`}>
      <button aria-expanded={open === e.id} className="h3d" onClick={() => setOpen(open === e.id ? null : e.id)}><time dateTime={e.at} className="id faint">{clock(e.at)}</time><Icon3D name={KIND[e.kind][0]} size={40} /><span className="a-t"><b>{e.title}</b><span className="dim small">{e.detail}</span></span><span className="small dim a-who">{e.actor}</span></button>
      {open === e.id && <dl className="kv">{e.after && <div><dt>Change</dt><dd><BeforeAfter before={e.before ?? null} after={e.after} /></dd></div>}{([['Event', e.id], ['Correlation ID', e.runId && e.correlationId === e.runId ? runLabel(e.correlationId) : e.correlationId], ['Policy version', e.policyVersion ?? 'Not applicable'], ['Revision', e.revision ?? 'Not applicable']] as const).map(([k, v]) => <div key={k}><dt>{k}</dt><dd className="id">{v}</dd></div>)}<div><dt>Related</dt><dd className="row wrap">{e.proposalId && <Link className="link" to={`/proposals/${e.proposalId}`}>Open the proposal</Link>}{e.runId && <Link className="link" to={`/runs/${e.runId}`}>{runLabel(e.runId)}</Link>}</dd></div></dl>}</li>)}</ol></section>)

      : <div className="glass card"><Blank icon={all.length ? 'lens' : 'stamp'} title={all.length ? 'No events match' : 'No events yet'} action={all.length ? <button className="btn plain" onClick={() => setQ({}, { replace: true })}>Clear filters</button> : undefined}>{!all.length && 'The first run will write the first event.'}</Blank></div>}</>;
}
