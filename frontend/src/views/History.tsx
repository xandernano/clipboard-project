// Observed ownership timeline. Display source snapshots, reviewed changes and execution evidence without claiming unknown effective dates.

import { Link, useSearchParams } from 'react-router';
import { useRead } from '../data/hooks';
import { stamp } from '../domain/labels';
import type { Facility, HistoryEvent } from '../domain/types';
import { Blank, Icon3D, PageHead, Select, type IconName } from '../ui/kit';
import { ReadView } from '../ui/ReadView';

const KIND: Record<HistoryEvent['kind'], { icon: IconName; label: string }> = { snapshot: { icon: 'lens', label: 'Observed' }, affiliation: { icon: 'signpost', label: 'Observed operator' }, proposal: { icon: 'tray', label: 'Proposed' }, decision: { icon: 'stamp', label: 'Decided' }, execution: { icon: 'seal', label: 'Execution' } };
export function Timeline({ events }: { events: HistoryEvent[] }) {
  if (!events.length) return <Blank icon="signpost" title="No changes observed yet">Monitoring began before this facility first appeared, and nothing about it has changed since. Earlier ownership is not known.</Blank>;
  return <ol className="tl">{events.map((e) => <li key={e.id} className={`k-${e.kind}`}><Icon3D name={e.kind === 'execution' && e.title.includes('partly') ? 'chain' : KIND[e.kind].icon} size={54} /><div><span className="small faint">{KIND[e.kind].label} {stamp(e.at)}</span><b>{e.title}</b><span className="dim small">{e.detail}</span>{e.reference && (e.proposalId ? <Link className="link small" to={`/proposals/${e.proposalId}`}>{e.proposalId}</Link> : <span className="id faint">{e.reference}</span>)}</div></li>)}</ol>;
}
export function History() { return <ReadView read={useRead('facilities', (c) => c.facilities())}>{(d) => <Ready all={d} />}</ReadView>; }
function Ready({ all }: { all: Facility[] }) {
  const [q, setQ] = useSearchParams();
  if (!all.length) return <><PageHead icon="signpost" title="Ownership history" /><div className="glass card"><Timeline events={[]} /></div></>;
  const f = all.find((x) => x.id === q.get('facility')) ?? all.find((x) => x.classification === 'protected_transition' && x.history.some((h) => h.kind === 'decision')) ?? all[0]!;
  // The old and current account panels help explain why a protected CHOW transition preserves the predecessor.
  const old = f.accounts.find((a) => a.role === 'historical') ?? f.accounts.find((a) => a.protectedHistory), cur = f.accounts.find((a) => a.role === 'current' && a !== old);
  return <><PageHead icon="signpost" title="Ownership history" sub="What was observed, proposed, decided and confirmed. Dates are when this workspace saw something, not when it took legal effect." />
    <div className="selects one"><Select label="Facility" value={f.id} onChange={(v) => setQ({ facility: v }, { replace: true })} options={all.map((x) => [x.id, x.name] as const)} /></div>
    {old && <section className="glass card lineage"><div className="lin l"><Icon3D name="shield" size={74} /><div><span className="small faint">{old.role === 'historical' ? 'Predecessor, kept' : 'Existing account, protected'}</span><b>{old.name}</b><span className="small dim">{old.parent}</span><span className="id faint">{old.id}</span></div></div><span className="lin-line" aria-hidden /><div className="lin r"><Icon3D name={cur ? 'facility' : 'newplace'} size={74} /><div><span className="small faint">{cur ? 'Successor, current' : 'Successor, proposed'}</span><b>{cur?.name ?? f.name}</b><span className="small dim">{cur?.parent ?? 'Fernmoor Senior Living'}</span>{cur ? <span className="id faint">{cur.id}</span> : <span className="small faint">Does not exist yet</span>}</div></div></section>}
    <section className="glass card"><div className="row wrap"><h2>{f.name}</h2><Link className="link small push" to={`/facilities/${f.id}`}>Facility record</Link></div><Timeline events={f.history} /></section></>;
}
