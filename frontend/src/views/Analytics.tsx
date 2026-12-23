// Operational metrics from the observed run and proposal history, not a calibrated estimate of real-world matching accuracy.

import { useRead } from '../data/hooks';
import { CLASS, CLASS_ORDER, day, EXECUTION, isMoving } from '../domain/labels';
import type { Overview } from '../domain/types';
import { Bars, Columns, Figure, Trend } from '../ui/charts';
import { ClassTag, Missing, Notice, PageHead } from '../ui/kit';
import { ReadView } from '../ui/ReadView';

export function Analytics() { return <ReadView read={useRead('overview', (c) => c.overview())}>{(d) => <Ready d={d} />}</ReadView>; }
function Ready({ d }: { d: Overview }) {
  // Use recent finished runs for the reporting period. Keep incomplete observations distinguishable in charts.
  const runs = d.recentRuns.filter((r) => r.state !== 'running').slice(0, 14).reverse(), P = d.proposals, period = `${day(runs[0]!.startedAt)} to ${day(runs.at(-1)!.startedAt)}`;
  const n = (f: (p: Overview['proposals'][number]) => boolean) => P.filter(f).length, appr = n((p) => p.decision.state === 'approved');
  const cls = CLASS_ORDER.map((c) => ({ label: CLASS[c].plural, value: n((p) => p.classification === c), color: CLASS[c].color, mark: <ClassTag cls={c} /> })).sort((a, b) => b.value - a.value);
  // Report verified execution outcomes separately from approvals.
  const out = [['Verified', 'verified', 'var(--c-create)'], ['In progress', 'moving', 'var(--c-uncertain)'], ['Out of date', 'stale', 'var(--c-correction)'], ['Failed', 'failed', 'var(--bad)'], ['Recovery needed', 'recovery_needed', 'var(--bad)']].map(([label, k, color]) => ({ label: label!, color: color!, value: n((p) => k === 'moving' ? isMoving(p.execution.state) : p.execution.state === k) }));
  return <><PageHead icon="bars" title="Analytics" sub={`${runs.length} runs, ${period}. A failed run leaves a gap. It is never drawn as zero.`} />
    <div className="two">
      <Figure title="Backlog" note={`Proposals waiting for a decision after each run, ${period}.`} table={{ head: ['Run', 'Waiting'], rows: runs.map((r) => [day(r.startedAt), r.pendingAfter ?? 'Not available']) }}><Trend label="Proposals waiting for a decision after each run" unit="" min={0} max={Math.max(12,...runs.map(r=>r.pendingAfter??0))} pts={runs.map((r) => ({ x: day(r.startedAt), y: r.pendingAfter, hollow: r.state === 'degraded', flag: r.state === 'failed' ? 'Run failed' : r.state === 'degraded' ? 'Partial coverage' : 'waiting' }))} /></Figure>
      <Figure title="Decisions per day" note={`Approved and rejected, ${period}.`} table={{ head: ['Day', 'Approved', 'Rejected'], rows: runs.map((r) => [day(r.startedAt), r.approved, r.rejected]) }}><Columns series={[{ label: 'Approved', color: 'var(--c-create)' }, { label: 'Rejected', color: 'var(--c-duplicate)' }]} days={runs.map((r) => ({ x: day(r.startedAt), v: [r.approved, r.rejected], gap: r.state === 'failed' }))} /></Figure>
      <Figure title="Types of difference" note={`Out of ${P.length} open or recent proposals.`} table={{ head: ['Type', 'Proposals', `Share of ${P.length}`], rows: cls.map((c) => [c.label, c.value, `${P.length?Math.round((c.value / P.length) * 100):0}%`]) }}><Bars rows={cls} of={P.length} unit="proposals" /></Figure>
      <Figure title="What became of approvals" note={`Out of ${appr} approved proposals. Only “verified” means the CRM changed as intended.`} table={{ head: ['Outcome', 'Proposals', 'Meaning'], rows: out.map((o) => [o.label, o.value, Object.values(EXECUTION).find((e) => e.label === o.label)?.meaning ?? 'Approved and not finished.']) }}><Bars rows={out} of={appr} unit="approved proposals" /></Figure>
    </div>
    <div className="two"><section className="glass card"><h2>Source census</h2><dl className="kv">{([['Facilities on the website', d.websiteCount], ['CRM accounts', d.accountCount], ['Facilities with gaps in their data', d.facilities.filter((f) => f.quality === 'partial').length]] as const).map(([k, v]) => <div key={k}><dt>{k}</dt><dd><b>{v}</b></dd></div>)}<div><dt>Year over year</dt><dd><Missing>No year-over-year history available</Missing></dd></div></dl></section>
      <Notice tone="info" title="Signal scores are not probabilities">A score of 90 does not mean a 90% chance of being right. Scores can be compared with each other. Measured accuracy is on the Advice and rules page.</Notice></div></>;
}
