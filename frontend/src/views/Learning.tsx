import { CheckCircle, XCircle } from '@phosphor-icons/react';
import { Link } from 'react-router';
import { useRead } from '../data/hooks';
import { day } from '../domain/labels';
import type { Learning as L } from '../domain/types';
import { Blank, Icon3D, Notice, PageHead } from '../ui/kit';
import { ReadView } from '../ui/ReadView';

export function Learning() { return <ReadView read={useRead('learning', (c) => c.learning())}>{(d) => <Ready d={d} />}</ReadView>; }
function Ready({ d }: { d: L }) {
  const now = d.rules.find((r) => r.status === 'active'), next = d.rules.find((r) => r.status === 'candidate');
  if (!now) return <><PageHead icon="spark" title="Advice and rules" /><div className="glass card"><Blank icon="spark" title="No labelled outcomes yet">Decisions made in the review queue become the examples that rule changes are tested on.</Blank></div></>;
  const rows = [['Right when it names a match', 'precision', true], ['Finds the match when there is one', 'recall', true], ['Sent to a person as uncertain', 'reviewRate', false]] as const;
  return <><PageHead icon="spark" title="Advice and rules" sub="How decisions turn into better matching rules. Rules change only when an analyst promotes them. Nothing tunes itself." />
    {next && <section className="glass card"><div className="row wrap"><h2>A new rule version is waiting for an analyst</h2><span className="push small dim">Tested on the same {next.benchmark.labelledCases} labelled cases</span></div>
      <div className="versus"><div className="vs"><span className="small faint">In use</span><b className="id">{now.version}</b></div><div className="vs new"><span className="small faint">Candidate</span><b className="id">{next.version}</b></div></div>
      <ul className="bench">{rows.map(([label, k, up]) => { const a = now.benchmark[k], b = next.benchmark[k], diff = Math.round((b - a) * 10) / 10, better = up ? diff > 0 : diff < 0; return <li key={k}><span>{label}</span><span className="dbl" aria-hidden><i style={{ width: `${a}%` }} /><i style={{ width: `${b}%` }} /></span><span>{a}%</span><b>{b}%</b><span className={better ? 'better' : 'worse'}>{diff > 0 ? '+' : ''}{diff} points, {better ? 'better' : 'worse'}</span></li>; })}</ul>
      <Notice tone="warn" title="Finds slightly fewer matches">{next.summary} It is right more often, and in return it misses one more match in 240.</Notice></section>}
    <div className="two"><section className="glass card"><h2>Checks for steps backward</h2><p className="small dim">Correct answers out of 60 cases of each kind.</p><table className="mini"><thead><tr><th scope="col">Kind of case</th><th scope="col">In use</th><th scope="col">Candidate</th></tr></thead><tbody>{d.regressions.map((r) => <tr key={r.label}><th scope="row">{r.label}</th><td>{r.active}</td><td><b>{r.candidate}</b> <span className={r.candidate < r.active ? 'worse' : 'better'}>{r.candidate === r.active ? 'same' : `${r.candidate > r.active ? '+' : ''}${r.candidate - r.active}`}</span></td></tr>)}</tbody></table></section>
      <section className="glass card"><h2>What changes in the candidate</h2><ul className="dots">{next?.changes.map((c) => <li key={c}>{c}</li>)}</ul><h3 className="mt">Promotion</h3><p className="dim small">Not available here yet. How an analyst promotes a version is an open decision, so this page is read-only.</p></section></div>
    <section className="glass card"><h2>Decisions used as examples</h2><ul className="outs">{d.outcomes.map((o) => <li key={o.id}>{o.agrees ? <CheckCircle size={22} weight="fill" className="g" aria-hidden /> : <XCircle size={22} weight="fill" className="b" aria-hidden />}<Link className="link" to={`/proposals/${o.proposalId}`}>{o.facilityName}</Link><span className="dim small">Rules said {o.predicted.toLowerCase()}. Reviewer said {o.decided.toLowerCase()}.</span><span className="small faint push">{day(o.at)}</span></li>)}</ul></section>
    <section className="glass card"><h2>Versions</h2><ul className="vers">{d.rules.map((r) => <li key={r.version}><Icon3D name={r.status === 'active' ? 'seal' : r.status === 'candidate' ? 'hourglass' : 'stamp'} size={52} /><div><b className="id">{r.version}</b><span className="dim small">{r.summary}</span></div><span className="small push">{r.status === 'active' ? 'In use' : r.status === 'candidate' ? 'Waiting for an analyst' : 'Retired'}</span></li>)}</ul></section></>;
}
