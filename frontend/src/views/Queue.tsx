// The reviewer triages exactly identified proposal revisions here. Selection is not approval.

import { Link, useLocation, useSearchParams } from 'react-router';
import { useState } from 'react';
import { useClient, useRead } from '../data/hooks';
import { band, CLASS, CLASS_ORDER, day, EXECUTION, isMoving, needsAttention } from '../domain/labels';
import type { ExecutionState, Proposal } from '../domain/types';
import { BeforeAfter, Blank, ClassTag, DecisionMark, ExecutionTrack, Icon3D, PageHead, Score, SearchField, Seg, Select, Sheet } from '../ui/kit';
import { ReadView } from '../ui/ReadView';

const SEV = { high: 0, medium: 1, low: 2 }, SORTS = [['severity', 'Severity'], ['score', 'Signal score'], ['age', 'Oldest first'], ['new', 'Newest first']] as const;
const DEC = [['pending', 'Needs a decision'], ['approved', 'Approved'], ['rejected', 'Rejected'], ['all', 'All']] as const;
type Dec = (typeof DEC)[number][0]; type Sort = (typeof SORTS)[number][0];
const EXEC: [string, string][] = [['', 'Any'], ['attention', 'Did not finish'], ['moving', 'In progress'], ...(['verified', 'awaiting', 'stale', 'failed', 'recovery_needed', 'not_started'] as ExecutionState[]).map((s): [string, string] => [s, EXECUTION[s].label])];

// Keep filtering and sorting in a pure function so UI behavior can be tested without a browser connection.
export function filterProposals(all: Proposal[], q: URLSearchParams): Proposal[] {
  const g = (k: string) => q.get(k) ?? '', dec = (g('decision') || 'pending') as Dec, text = g('q').trim().toLowerCase(), ex = g('exec'), sort = (g('sort') || 'severity') as Sort;
  return all.filter((p) => (dec === 'all' || p.decision.state === dec) && (!g('type') || p.classification === g('type')) && (!ex || (ex === 'moving' ? isMoving(p.execution.state) : ex === 'attention' ? needsAttention(p) : p.execution.state === ex))
    && (!g('parent') || p.accounts.some(a=>a.role!=='candidate'&&a.parent===g('parent'))) && (!g('score') || band(p.score) === g('score')) && (!g('run') || p.runId === g('run')) && (!g('operator') || p.operatorId === g('operator'))
    && (!text || [p.facilityName, p.place, p.id, p.reason, ...p.accounts.flatMap((a) => [a.id, a.name, a.parent])].join(' ').toLowerCase().includes(text)))
    .sort((a, b) => sort === 'score' ? b.score - a.score : sort === 'age' ? a.observedAt.localeCompare(b.observedAt) : sort === 'new' ? b.observedAt.localeCompare(a.observedAt) : SEV[a.severity] - SEV[b.severity] || b.score - a.score);
}

export function Queue() { return <ReadView read={useRead('proposals', (c) => c.proposals())}>{(d) => <Ready all={d} />}</ReadView>; }
function Ready({ all }: { all: Proposal[] }) {
  const client=useClient(),[selected,setSelected]=useState<string[]>([]),[confirm,setConfirm]=useState(false),[result,setResult]=useState(''),[busy,setBusy]=useState(false);
  // URL filters preserve the queue view when navigating into evidence and returning to the list.
  const [q, setQ] = useSearchParams(), loc = useLocation(), rows = filterProposals(all, q), pending = all.filter((p) => p.decision.state === 'pending').length;
  const set = (k: string, v: string) => setQ((p) => { const n = new URLSearchParams(p); if (v) n.set(k, v); else n.delete(k); return n; }, { replace: true });
  // Counts for a decision tab are computed before applying the narrower filters.
  const dec = (q.get('decision') || 'pending') as Dec, type = q.get('type') ?? '', touched = [...q.keys()].some((k) => k !== 'sort');
  const inDec = all.filter((p) => dec === 'all' || p.decision.state === dec);
  if (!all.length) return <><PageHead icon="tray" title="Review queue" /><div className="glass card"><Blank icon="tray" title="No proposals">The next run will add one for each difference it finds. The schedule is on the <Link className="link" to="/operator">operator page</Link>.</Blank></div></>;
  return (
    <>
      <PageHead icon="tray" title="Review queue" sub={`${pending} of ${all.length} proposals need a decision. Filters change what is shown, never the data.`} />
      <section className="filters" aria-label="Filters">
        <div className="row wrap"><Seg label="Decision" value={dec} options={DEC} onChange={(v) => set('decision', v === 'pending' ? '' : v)} />
          <SearchField label="Search proposals" placeholder="Facility, city, account or ID" value={q.get('q') ?? ''} onChange={(v) => set('q', v)} /></div>
        <div className="chips" role="group" aria-label="Type">{CLASS_ORDER.map((c) => { const n = inDec.filter((p) => p.classification === c).length; return <button key={c} type="button" className="chip h3d" aria-pressed={type === c} onClick={() => set('type', type === c ? '' : c)}><Icon3D name={CLASS[c].icon} size={32} />{CLASS[c].plural}<b>{n}</b></button>; })}</div>
        <div className="selects"><Select label="Execution" value={q.get('exec') ?? ''} onChange={(v) => set('exec', v)} options={EXEC} />
          <Select label="Signals" value={q.get('score') ?? ''} onChange={(v) => set('score', v)} options={[['', 'Any'], ['Strong', 'Strong'], ['Moderate', 'Moderate'], ['Weak', 'Weak']]} />
          <Select label="Run" value={q.get('run') ?? ''} onChange={(v) => set('run', v)} options={[['', 'Any'], ...[...new Set(all.map((p) => p.runId))].sort().reverse().map((r): [string, string] => [r, r])]} />
          <Select label="Operator" value={q.get('operator') ?? ''} onChange={(v) => set('operator', v)} options={[['', 'All'], ...[...new Set(all.map(p=>p.operatorId))].map((id):[string,string]=>[id,id])]} />
          <Select label="Parent" value={q.get("parent")??""} onChange={v=>set("parent",v)} options={[[ "", "Any"],...[...new Set(all.flatMap(p=>p.accounts.filter(a=>a.role!=='candidate').map(a=>a.parent)))].sort().map((v):[string,string]=>[v,v])]} />
          <Select label="Sort" value={(q.get('sort') || 'severity') as Sort} onChange={(v) => set('sort', v === 'severity' ? '' : v)} options={SORTS} /></div>
      </section>
      <div className="row"><p role="status"><b>{rows.length}</b> <span className="dim">of {all.length} shown</span></p>{touched && <button className="link push" onClick={() => setQ({}, { replace: true })}>Clear filters</button>}</div>
      {client.bulkApprove&&<section className="glass card"><h2>Selected approvals ({selected.length})</h2><p className="small dim">Select specific eligible revisions, then confirm the exact set.</p><button className="btn ring" disabled={!selected.length||busy} onClick={()=>setConfirm(true)}>Review selected approvals</button>{result&&<p role="status" style={{whiteSpace:'pre-wrap'}}>{result}</p>}</section>}
      <Sheet title="Confirm selected approvals" open={confirm} onClose={()=>{if(!busy)setConfirm(false)}}><h2>Approve {selected.length} selected revisions?</h2><ul>{all.filter(p=>selected.includes(p.revisionId??'')).map(p=><li key={p.revisionId}>{p.facilityName} · revision {p.revision} · {p.reason}</li>)}</ul><button className="btn ring" disabled={busy||!selected.length} onClick={async()=>{setBusy(true);try{setResult(await client.bulkApprove!(selected));setSelected([]);setConfirm(false)}catch(e){setResult(String(e))}finally{setBusy(false)}}}>Confirm selected approvals</button></Sheet>
      {rows.length ? <ul className="queue">{rows.map((p) => <li key={p.revisionId??p.id}>{client.bulkApprove&&p.revisionId&&p.decision.state==='pending'&&p.policy.outcome!=='blocked'&&<label className="small"><input type="checkbox" checked={selected.includes(p.revisionId)} onChange={e=>setSelected(x=>e.target.checked?[...x,p.revisionId!]:x.filter(id=>id!==p.revisionId))}/> Select {p.facilityName}</label>}<Link to={`/proposals/${p.id}${p.decision.state!=='pending'&&p.revisionId?'?revision_id='+encodeURIComponent(p.revisionId):''}`} state={{ from: `/queue${loc.search}` }} className="glass qrow h3d">
        <Icon3D name={CLASS[p.classification].icon} size={62} />
        <div className="q-main"><div className="row wrap"><b className="q-name">{p.facilityName}</b><ClassTag cls={p.classification} />{p.severity === 'high' && <span className="sev">High severity</span>}</div><p className="dim">{p.reason}</p>{p.headlineChange ? <BeforeAfter {...p.headlineChange} /> : <span className="small faint">No change is proposed until the match is settled</span>}</div>
        <div className="q-side"><Score value={p.score} /><DecisionMark state={p.decision.state} /><ExecutionTrack execution={p.execution} /></div>
        <div className="q-age small faint"><span>{day(p.observedAt)}</span><span>{p.place}</span></div>
      </Link></li>)}</ul> : <div className="glass card"><Blank icon="lens" title="No proposals match these filters" action={<button className="btn plain" onClick={() => setQ({}, { replace: true })}>Clear filters</button>}>{pending} proposals still need a decision.</Blank></div>}
    </>
  );
}
