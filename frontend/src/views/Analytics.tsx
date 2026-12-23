import { useState } from 'react';
// Operational metrics from the observed run and proposal history, not a calibrated estimate of real-world matching accuracy.

import { useRead } from '../data/hooks';
import { CLASS, CLASS_ORDER, day, EXECUTION, formatNumber, isMoving, localDayKey, plural, shortDay } from '../domain/labels';
import type { Overview } from '../domain/types';
import { Bars, Columns, Figure, Trend } from '../ui/charts';
import { ClassTag, Missing, Notice, PageHead, Seg } from '../ui/kit';
import { ReadView } from '../ui/ReadView';

type Range = '7' | '30' | '90' | 'all' | 'custom';
const RANGES: readonly (readonly [Range, string])[] = [['7', 'Last 7 days'], ['30', 'Last 30 days'], ['90', 'Last 90 days'], ['all', 'All time'], ['custom', 'Custom']];

function shiftDays(key: string, days: number) {
  const [y, m, d] = key.split('-').map(Number);
  const date = new Date(y!, m! - 1, d!);
  date.setDate(date.getDate() + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
function keyLabel(key: string) {
  const [y, m, d] = key.split('-').map(Number);
  return day(new Date(y!, m! - 1, d!, 12).toISOString());
}

export function Analytics() { return <ReadView read={useRead('overview', (c) => c.overview())}>{(d) => <Ready d={d} />}</ReadView>; }
function Ready({ d }: { d: Overview }) {
  const today = localDayKey(new Date().toISOString());
  const [range, setRange] = useState<Range>('30');
  const [from, setFrom] = useState(shiftDays(today, -29));
  const [to, setTo] = useState(today);
  const customFrom = from && to && from > to ? to : from;
  const customTo = from && to && from > to ? from : to;
  const start = range === 'all' ? '' : range === 'custom' ? customFrom : shiftDays(today, -(Number(range) - 1));
  const end = range === 'all' ? '' : range === 'custom' ? customTo : today;
  const inRange = (iso: string) => {
    const key = localDayKey(iso);
    return (!start || key >= start) && (!end || key <= end);
  };
  const runs = d.recentRuns.filter((r) => r.state !== 'running' && inRange(r.startedAt)).slice(0, 30).reverse();
  const P = d.proposals.filter((p) => inRange(p.observedAt));
  const period = range === 'all' ? 'all time' : start && end ? `${keyLabel(start)} to ${keyLabel(end)}` : 'the selected dates';
  const n = (f: (p: Overview['proposals'][number]) => boolean) => P.filter(f).length, appr = n((p) => p.decision.state === 'approved');
  const cls = CLASS_ORDER.map((c) => ({ label: CLASS[c].plural, value: n((p) => p.classification === c), color: CLASS[c].color, mark: <ClassTag cls={c} /> })).sort((a, b) => b.value - a.value);
  // Report verified execution outcomes separately from approvals.
  const out = [['Verified', 'verified', 'var(--c-create)'], ['In progress', 'moving', 'var(--c-uncertain)'], ['Out of date', 'stale', 'var(--c-correction)'], ['Failed', 'failed', 'var(--bad)'], ['Recovery needed', 'recovery_needed', 'var(--bad)']].map(([label, k, color]) => ({ label: label!, color: color!, value: n((p) => k === 'moving' ? isMoving(p.execution.state) : p.execution.state === k) }));
  const latest = runs.at(-1);
  const backlogMax = Math.max(4, ...runs.map((r) => r.pendingAfter ?? 0));
  return <><PageHead icon="bars" title="Analytics" sub={runs.length ? `${plural(runs.length, 'run')} from ${period}.` : `No runs in ${period}.`} />
    <section className="glass card an-range" aria-label="Time range">
      <div className="an-range-head"><h2>Time range</h2><span className="small dim">{range === 'all' ? 'Showing every recorded run' : `${keyLabel(start)} to ${keyLabel(end)}`}</span></div>
      <Seg label="Time range" value={range} onChange={setRange} options={RANGES} />
      {range === 'custom' && <div className="an-custom">
        <label className="op-field"><span>From</span><input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} /></label>
        <label className="op-field"><span>To</span><input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} /></label>
      </div>}
    </section>
    {runs.length === 0 && P.length === 0 ? <section className="glass card"><Missing>No analytics for this time range</Missing></section> : <>
    <div className="two an-grid">
      <Figure title="Backlog" note={`Proposals waiting for a decision after each run, ${period}.`} table={{ head: ['Run', 'Waiting'], rows: runs.map((r) => [day(r.startedAt), r.pendingAfter ?? 'Not available']) }}><Trend label="Proposals waiting for a decision after each run" unit="" min={0} max={backlogMax} pts={runs.map((r) => ({ x: day(r.startedAt), tick: shortDay(r.startedAt), y: r.pendingAfter, hollow: r.state === 'degraded', flag: r.state === 'failed' ? 'Run failed' : r.state === 'degraded' ? 'Partial coverage' : 'waiting' }))} /></Figure>
      <Figure title="Decisions per day" note={`Approved and rejected, ${period}.`} table={{ head: ['Day', 'Approved', 'Rejected'], rows: runs.map((r) => [day(r.startedAt), r.approved, r.rejected]) }}><Columns series={[{ label: 'Approved', color: 'var(--c-create)' }, { label: 'Rejected', color: 'var(--c-duplicate)' }]} days={runs.map((r) => ({ x: day(r.startedAt), tick: shortDay(r.startedAt), v: [r.approved, r.rejected], gap: r.state === 'failed' }))} /></Figure>
      <Figure title="Types of difference" note={`Out of ${plural(P.length, 'proposal')} in this range.`} table={{ head: ['Type', 'Proposals', `Share of ${P.length}`], rows: cls.map((c) => [c.label, c.value, `${formatNumber(P.length ? (c.value / P.length) * 100 : 0)}%`]) }}><Bars rows={cls} of={P.length} unit="proposals" /></Figure>
      <Figure title="What became of approvals" note={`Out of ${plural(appr, 'approved proposal')}. Only “verified” means the CRM changed as intended.`} table={{ head: ['Outcome', 'Proposals', 'Meaning'], rows: out.map((o) => [o.label, o.value, Object.values(EXECUTION).find((e) => e.label === o.label)?.meaning ?? 'Approved and not finished.']) }}><Bars rows={out} of={appr} unit="approved proposals" /></Figure>
    </div>
    <div className="two an-grid"><section className="glass card"><h2>Source census</h2><p className="small dim">{latest ? `From the latest run in this range, ${day(latest.startedAt)}.` : 'No run in this range.'}</p><dl className="kv">{([['Facilities on the website', latest?.facilitiesFound ?? d.websiteCount], ['CRM accounts', latest?.crmAccounts ?? d.accountCount], ['Facilities with gaps in their data', d.facilities.filter((f) => f.quality === 'partial').length]] as const).map(([k, v]) => <div key={k}><dt>{k}</dt><dd><b>{v == null ? 'Not available' : formatNumber(v)}</b></dd></div>)}</dl></section>
      <Notice tone="info" title="Signal scores are not probabilities">A score of 90 does not mean a 90% chance of being right. Scores can be compared with each other. Measured accuracy is on the Advice and rules page.</Notice></div></>}
  </>;
}
