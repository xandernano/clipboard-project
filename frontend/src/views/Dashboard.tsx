// At-a-glance workspace health and review workload. Counts come from the latest local observations.

import { CopySimple, EyeSlash, Plus, Question, ShieldCheck, TagSimple } from '@phosphor-icons/react';
import { Link } from 'react-router';
import { useRead } from '../data/hooks';
import { CLASS, CLASS_ORDER, day, EXECUTION, isMoving, needsAttention, plural, RUN, stamp } from '../domain/labels';
import type { Classification, ExecutionState, Facility, Overview, ReadMeta } from '../domain/types';
import { Trend } from '../ui/charts';
import { DecisionMark, ExecutionTrack, IconWell, Notice, Roll, ToneMark } from '../ui/kit';
import { ReadView } from '../ui/ReadView';

const GLYPH: Partial<Record<Classification, typeof Plus>> = { correction: TagSimple, duplicate: CopySimple, create: Plus, uncertain: Question, absent: EyeSlash, protected_transition: ShieldCheck };

export function Dashboard() { return <ReadView read={useRead('overview', (c) => c.overview())}>{(d, m) => <Ready d={d} m={m} />}</ReadView>; }

function Ready({ d, m }: { d: Overview; m: ReadMeta }) {
  const { run, facilities, proposals } = d, n = (f: (p: Overview['proposals'][number]) => boolean) => proposals.filter(f).length;
  // Keep pending decisions and execution problems separate; both can require attention for different reasons.
  const pending = n((p) => p.decision.state === 'pending'), attention = proposals.filter(needsAttention), partial = m.completeness === 'partial';
  const execs: [ExecutionState | 'moving', number][] = [['verified', n((p) => p.execution.state === 'verified')], ['moving', n((p) => isMoving(p.execution.state))], ['stale', n((p) => p.execution.state === 'stale')], ['failed', n((p) => p.execution.state === 'failed')], ['recovery_needed', n((p) => p.execution.state === 'recovery_needed')]];
  const runs = [...d.recentRuns].filter((r) => r.state !== 'running').reverse();
  return (
    <>
      <section className="hero">
        <div><h1>{pending ? <><Roll value={pending} /> {pending === 1 ? 'proposal needs' : 'proposals need'} a decision</> : 'Nothing is waiting for a decision'}</h1>
          <p className="dim">{partial ? 'The latest run did not read every listed page.' : `The latest run finished ${stamp(run.endedAt!)} and read ${run.readPages} of ${run.listedPages} listed pages.`} Runs only read. Changes happen after a person approves them.</p>
          <Link to="/queue" className="btn ring primary">Open the review queue</Link></div>
        <IconWell name="facility" size={210} />
      </section>

      <Census facilities={facilities} meta={m} />

      <div className="two">
        <section className="glass card"><h2>What people decided</h2><p className="small dim">{plural(proposals.length, 'open or recent proposal')}. A decision is not a change.</p>
          <ul className="tally">{(['pending', 'approved', 'rejected'] as const).map((s) => <li key={s}><Link to={`/queue?decision=${s}`}><DecisionMark state={s} /><b><Roll value={n((p) => p.decision.state === s)} /></b></Link></li>)}</ul></section>
        <section className="glass card"><h2>What happened in the CRM</h2><p className="small dim">Live execution status of the {n((p) => p.decision.state === 'approved')} approved proposals.</p>
          <ul className="tally">{execs.map(([s, c]) => <li key={s}><Link to={`/queue?decision=all&exec=${s}`}>{s === 'moving' ? <span className="exec tone-busy"><span className="pips" aria-hidden><i className="on" /><i className="now" /><i /><i /></span>In progress</span> : <ExecutionTrack execution={{ state: s }} />}<b><Roll value={c} /></b></Link></li>)}</ul></section>
      </div>

      <div className="two">
        <section className="glass card"><h2>{attention.length ? `${plural(attention.length, 'approved change')} did not finish` : 'Every approved change finished or is in progress'}</h2>
          <ul className="attn">{attention.map((p) => <li key={p.id}><Link to={`/proposals/${p.id}`}><div><b>{p.facilityName}</b><span className="dim small">{EXECUTION[p.execution.state].meaning}</span></div><ExecutionTrack execution={p.execution} /></Link></li>)}</ul></section>
        <section className="glass card"><div className="row"><h2>Latest run</h2><span className="push"><ToneMark tone={partial ? 'warn' : RUN[run.state].tone}>{partial ? 'Partial coverage' : RUN[run.state].label}</ToneMark></span></div>
          <p className="small dim">Facilities on the website that match an account, by run.</p>
          <Trend label="Match coverage by run" unit="%" min={80} max={100} height={170} pts={runs.map((r) => ({ x: day(r.startedAt), y: r.matched === null || r.facilitiesFound === null ? null : Math.round((r.matched / r.facilitiesFound) * 1000) / 10, hollow: r.state === 'degraded', flag: r.state === 'failed' ? 'Run failed, coverage unknown' : r.state === 'degraded' ? 'Partial coverage' : `${r.matched} of ${r.facilitiesFound} facilities` }))} />
          <Link to={`/runs/${run.id}`} className="link small">See the checks for this run</Link></section>
      </div>
      {runs.some((r) => r.state === 'failed') && <Notice tone="info" title={`The run on ${day(runs.findLast((r) => r.state === 'failed')!.startedAt)} failed`} action={<Link className="link" to={`/runs/${runs.findLast((r) => r.state === 'failed')!.id}`}>See why</Link>}>Its results were set aside. No facility was treated as missing because of it.</Notice>}
    </>
  );
}

/** Every facility is one tile. Position says which source has it; color and glyph say what was found. */
function Census({ facilities, meta }: { facilities: Facility[]; meta: ReadMeta }) {
  const has = (f: Facility) => f.accounts.some((a) => a.role !== 'candidate');
  const rank = (f: Facility) => (f.classification === 'unchanged' ? 99 : CLASS_ORDER.indexOf(f.classification));
  const zone = (t: (f: Facility) => boolean) => facilities.filter(t).sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
  // One facility can have several CRM accounts. Group the facility tile by observed source coverage, not account count.
  const web = zone((f) => !!f.website && !has(f)), both = zone((f) => !!f.website && has(f)), crm = zone((f) => !f.website);
  const Tiles = ({ list }: { list: Facility[] }) => <ul className="tiles">{list.map((f) => { const G = GLYPH[f.classification]; return <li key={f.id}><Link to={f.proposalIds[0] ? `/proposals/${f.proposalIds[0]}` : `/facilities/${f.id}`} className={f.classification === 'unchanged' ? 'ok' : f.classification} style={{ '--c': CLASS[f.classification].color } as React.CSSProperties} data-tip={`${f.name}. ${CLASS[f.classification].label}`} aria-label={`${f.name}, ${CLASS[f.classification].label}`}>{G && <G size={17} weight="bold" aria-hidden />}</Link></li>; })}</ul>;
  return (
    <section className="glass card census">
      <div className="row wrap"><div><h2>{both.filter((f) => f.classification === 'unchanged').length} of {facilities.length} facilities agree in both places</h2><p className="small dim">One tile is one facility. Run <span className="id">{meta.runId}</span>, {stamp(meta.asOf)}.</p></div></div>
      <div className="zones">
        <div className="brk web"><b>{web.length + both.length}</b> on the website</div>
        <div className="zone z1"><Tiles list={web} /></div><div className="zone z2"><Tiles list={both} /></div><div className="zone z3"><Tiles list={crm} /></div>
        <div className="brk crm"><b>{both.length + crm.length}</b> in the CRM</div>
      </div>
      <ul className="keys">{CLASS_ORDER.map((c) => { const G = GLYPH[c]!; const k = facilities.filter((f) => f.classification === c).length; return <li key={c}><Link to={`/queue?decision=all&type=${c}`}><i style={{ background: CLASS[c].color }} className={c}><G size={14} weight="bold" aria-hidden /></i>{CLASS[c].plural}<b>{k}</b></Link></li>; })}</ul>
    </section>
  );
}
