// Review saved matching versions and evaluation results. The reviewer, not Gemini, can explicitly promote a passing draft.

import { useState } from 'react';
import { useClient, useRead } from '../data/hooks';
import type { Learning as L } from '../domain/types';
import { formatNumber } from '../domain/labels';
import { Blank, Icon3D, Notice, PageHead } from '../ui/kit';
import { ReadView } from '../ui/ReadView';

const RULE_FIELDS: Record<string, { label: string; hint: string; group: 'match' | 'weight' }> = {
  threshold: { label: 'Match threshold', hint: 'How close a record must be before it counts as a match.', group: 'match' },
  margin: { label: 'Lead over the next match', hint: 'How far ahead the best match must be.', group: 'match' },
  name_threshold: { label: 'Name threshold', hint: 'How similar the names must be.', group: 'match' },
  street_weight: { label: 'Street weight', hint: 'How much the street address counts.', group: 'weight' },
  name_weight: { label: 'Name weight', hint: 'How much the facility name counts.', group: 'weight' },
  city_weight: { label: 'City weight', hint: 'How much the city counts.', group: 'weight' },
  state_weight: { label: 'State weight', hint: 'How much the state counts.', group: 'weight' },
  postal_weight: { label: 'ZIP code weight', hint: 'How much the ZIP code counts.', group: 'weight' },
};
const WEIGHTS = ['street_weight', 'name_weight', 'city_weight', 'state_weight', 'postal_weight'];

function ruleField(key: string) {
  return RULE_FIELDS[key] ?? { label: key.replaceAll('_', ' ').replace(/^./, (c) => c.toUpperCase()), hint: '', group: 'match' as const };
}

export function Learning() { return <ReadView read={useRead('learning', (c) => c.learning())}>{(d) => <Ready d={d} />}</ReadView>; }
function Ready({ d }: { d: L }) {
  const client = useClient(), current = d.rules.find(r => r.status === 'active'), candidate = d.rules.find(r => r.status === 'candidate');
  const [config, setConfig] = useState<Record<string, string>>({}), [why, setWhy] = useState(''), [promoteWhy, setPromoteWhy] = useState(''), [busy, setBusy] = useState(false), [message, setMessage] = useState('');
  const act = async (f: () => Promise<void>) => { setBusy(true); setMessage(''); try { await f(); setMessage('Saved to the local rule history.'); } catch (e) { setMessage(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); } };
  const shown = (key: string, value: unknown) => config[key] ?? (typeof value === 'number' ? formatNumber(value).replaceAll(',', '') : String(value ?? ''));
  const entries = current?.config ? Object.entries(current.config) : [];
  const weightTotal = WEIGHTS.reduce((sum, key) => {
    const raw = shown(key, current?.config?.[key]);
    const n = Number(raw);
    return sum + (Number.isFinite(n) ? n : 0);
  }, 0);
  const hasWeights = WEIGHTS.some((key) => current?.config && key in current.config);
  const weightsOk = !hasWeights || Math.abs(weightTotal - 1) < 0.005;
  const field = (key: string, value: unknown) => {
    const meta = ruleField(key);
    return <label key={key} className="op-field"><span>{meta.label}</span><input type="number" min="0" max="1" step="0.01" inputMode="decimal" value={shown(key, value)} onChange={e => setConfig({ ...config, [key]: e.target.value })} />{meta.hint && <small className="small dim">{meta.hint}</small>}</label>;
  };
  const match = entries.filter(([key]) => ruleField(key).group === 'match');
  const weights = entries.filter(([key]) => ruleField(key).group === 'weight');
  return <><PageHead icon="spark" title="Advice and rules" sub="Review the matching rules and choose which version is in use." />
    {!current ? <div className="glass card"><Blank icon="spark" title="No rule versions yet">Start a run to set up the matching rules.</Blank></div> : <>
    <section className="glass card rules-card">
      <div><h2>Current rules</h2><p className="small dim">Version {current.version}. The weights below must add up to 1. Billing and approval rules cannot be changed here.</p></div>
      {current.config && <>
        <div className="rules-group"><h3>Matching</h3><div className="rules-grid">{match.map(([key, value]) => field(key, value))}</div></div>
        <div className="rules-group"><div className="rules-group-head"><h3>Weights</h3><span className={`small ${weightsOk ? 'dim' : 'rules-warn'}`}>Total {formatNumber(weightTotal)} of 1</span></div><div className="rules-grid">{weights.map(([key, value]) => field(key, value))}</div></div>
      </>}
      {client.draftRule && current.config && <form className="op-form" onSubmit={(e) => { e.preventDefault(); void act(() => client.draftRule!(current.version, { ...current.config, ...Object.fromEntries(Object.entries(config).map(([k, v]) => [k, Number(v)])) }, why)); }}>
        <label className="op-field"><span>Reason for change</span><textarea value={why} placeholder="Why this change is needed" onChange={e => setWhy(e.target.value)} /></label>
        <div className="op-acts"><button type="submit" className="btn ring primary" disabled={busy || !why.trim() || !Object.keys(config).length || !weightsOk}>Create rule draft</button></div>
      </form>}
    </section>
    {candidate && <section className="glass card rules-card"><h2>Candidate rule</h2><p>{candidate.summary}</p>{candidate.changes.length > 0 && <ul className="rules-changes">{candidate.changes.map(c => <li key={c}>{c}</li>)}</ul>}
      {candidate.benchmark.labelledCases > 0 ? <dl className="kv"><div><dt>Regression cases</dt><dd>{formatNumber(candidate.benchmark.labelledCases)}</dd></div><div><dt>Precision</dt><dd>{candidate.baselineBenchmark ? formatNumber(candidate.baselineBenchmark.precision) + "% → " : ""}{formatNumber(candidate.benchmark.precision)}%</dd></div><div><dt>Recall</dt><dd>{candidate.baselineBenchmark ? formatNumber(candidate.baselineBenchmark.recall) + "% → " : ""}{formatNumber(candidate.benchmark.recall)}%</dd></div></dl> : <p className="dim">No measured evaluation is available yet.</p>}
      {candidate.historicalAgreement && <p className="small dim">Past reviewer agreement: {formatNumber(candidate.historicalAgreement.baseline)} → {formatNumber(candidate.historicalAgreement.candidate)} of {formatNumber(candidate.historicalAgreement.cases)}.</p>}
      {client.evaluateRule && <div className="op-acts"><button type="button" className="btn plain" disabled={busy} onClick={() => act(() => client.evaluateRule!(candidate.version))}>Run evaluation</button></div>}
      {client.promoteRule && candidate.evaluationId && <form className="op-form" onSubmit={(e) => { e.preventDefault(); void act(() => client.promoteRule!(candidate.version, current.version, candidate.evaluationId!, promoteWhy)); }}>
        <label className="op-field"><span>Reason for putting this version into use</span><textarea value={promoteWhy} onChange={e => setPromoteWhy(e.target.value)} /></label>
        <div className="op-acts"><button type="submit" className="btn ring primary" disabled={busy || !candidate.evaluationId || !candidate.evaluationPassed || !promoteWhy.trim()}>Use this version</button></div>
      </form>}
      <Notice tone="info" title="Evaluation is advisory">No rule is put into use automatically. Review the results and choose a version yourself.</Notice></section>}
    {message && <p role="status">{message}</p>}
    <section className="glass card"><h2>Versions</h2><ul className="vers">{d.rules.map(r => <li key={r.version}><Icon3D name={r.status === 'active' ? 'seal' : r.status === 'candidate' ? 'hourglass' : 'stamp'} size={52} /><div><b>Version {r.version}</b><span className="dim small">{r.summary === 'Versioned matching rules' ? 'Matching rules' : r.summary}</span></div><span className="small push">{r.status === 'active' ? 'In use' : r.status === 'candidate' ? 'Candidate' : 'Retired'}</span></li>)}</ul></section></>}
  </>;
}
