// Observe manual, scheduled and targeted ingestion runs. Starting a run cannot approve or write anything.

import { CheckCircle, XCircle } from '@phosphor-icons/react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useClient, useRead } from '../data/hooks';
import { CLASS, CLASS_ORDER, plural, RUN, runLabel, stamp, time } from '../domain/labels';
import type { Advisory, Run } from '../domain/types';
import { Back, Blank, Icon3D, IconWell, Missing, Notice, PageHead, ToneMark } from '../ui/kit';
import { ReadView } from '../ui/ReadView';

const total = (r: Run) => (r.proposals ? Object.values(r.proposals).reduce((a, b) => a + b, 0) : null);
export function Runs() { return <ReadView read={useRead('runs', (c) => c.runs())}>{(d) => <List runs={d} />}</ReadView>; }
function List({ runs }: { runs: Run[] }) {
  // Disable the trigger while a run is being started or the current run is in progress.
  const client = useClient(), nav = useNavigate(), [busy, setBusy] = useState(false), [err,setErr]=useState(""), running = runs.some((r) => r.state === 'running');
  return <><PageHead icon="radar" title="Runs" sub="A run reads the website and the CRM, then proposes changes. It cannot approve or write anything."><div><button className="btn ring" disabled={busy || running} onClick={async () => { setBusy(true); try { const r = await client.startRun(); nav(`/runs/${r.id}`); } catch(e){setErr(String(e))} finally { setBusy(false); } }}>{running ? 'A run is in progress' : 'Start a read-only run'}</button>{err&&<p role="alert">{err}</p>}</div></PageHead>
    {runs[0] && <RunDigest r={runs[0]} />}
    {runs.length ? <div className="glass tbl"><table className="stack"><thead><tr><th scope="col">Run</th><th scope="col">Result</th><th scope="col">Pages read</th><th scope="col">Matched</th><th scope="col">Accounts</th><th scope="col">Differences</th><th scope="col">Started by</th></tr></thead><tbody>{runs.map((r) => <tr key={r.id}><td data-l="Run"><Link className="cover" to={`/runs/${r.id}`}><b>{stamp(r.startedAt)}</b></Link><span className="id faint">{runLabel(r.id)}</span></td><td data-l="Result"><ToneMark tone={RUN[r.state].tone}>{RUN[r.state].label}</ToneMark></td><td data-l="Pages read"><Cover r={r} /></td><td data-l="Matched">{r.matched === null ? <Missing /> : `${r.matched} of ${r.facilitiesFound}`}</td><td data-l="Accounts">{r.crmAccounts ?? <Missing />}</td><td data-l="Differences">{total(r) ?? <Missing />}</td><td data-l="Started by">{r.trigger === 'manual' ? 'Person' : 'Schedule'}</td></tr>)}</tbody></table></div> : <div className="glass card"><Blank icon="radar" title="No runs yet">The first scheduled run will appear here.</Blank></div>}</>;
}
const Cover = ({ r }: { r: Run }) => <span className="cover-bar"><span className="tr" aria-hidden><i className={r.readPages < r.listedPages && r.state !== 'running' ? 'short' : ''} style={{ width: `${(r.readPages / r.listedPages) * 100}%` }} /></span>{r.readPages} of {r.listedPages}</span>;

export function RunDetail() {
  const { id = '' } = useParams(), back = <Back to="/runs">All runs</Back>, all = useRead('runs', (c) => c.runs());
  return <ReadView back={back} read={useRead(`run:${id}`, (c) => c.run(id))}>{(r) => { const list = all.status === 'ready' ? all.data : []; const prev = list.slice(list.findIndex((x) => x.id === r.id) + 1).find((x) => x.state === 'completed'); return <>{back}<Detail r={r} prev={prev} /></>; }}</ReadView>;
}
// Compare with a prior run where available. Missing counts remain missing, not zero.
function Detail({ r, prev }: { r: Run; prev?: Run }) {
  const delta = (a: number | null, b?: number | null) => a === null || b === null || b === undefined ? <Missing /> : a === b ? 'No change' : `${a > b ? 'Up' : 'Down'} ${Math.abs(a - b)}`;
  return <>
    <header className="phead"><IconWell name={r.state === 'failed' ? 'plug' : r.state === 'running' ? 'radar' : r.state === 'degraded' ? 'hourglass' : 'seal'} size={108} /><div><h1>Run of {stamp(r.startedAt)}</h1><p className="dim">{r.trigger === 'manual' ? 'Started by a person' : 'Started by the schedule'}{r.endedAt ? `, finished ${time(r.endedAt)}` : ''}. <span className="id">{runLabel(r.id)}</span></p><div className="states"><ToneMark tone={RUN[r.state].tone}>{RUN[r.state].label}</ToneMark></div></div></header>
    {r.state === 'failed' && <Notice tone="bad" title="This run did not read enough of the website">A location that was not read is not a location that disappeared. No facility was marked as missing, and no proposal was raised.</Notice>}
    {r.state === 'degraded' && <Notice tone="warn" title="Some pages could not be read">No new proposals are activated until coverage is complete.</Notice>}
    {r.state === 'running' ? <section className="glass card"><h2>Reading {r.readPages} of {r.listedPages} pages</h2><div className="mt big-tr"><span className="tr" role="progressbar" aria-label="Pages read" aria-valuenow={r.readPages} aria-valuemin={0} aria-valuemax={r.listedPages}><i style={{ width: `${(r.readPages / r.listedPages) * 100}%` }} /></span></div><p className="small dim mt">Results appear when every check has finished. </p></section> : <>
      <RunDigest r={r}/>
      <div className="two"><section className="glass card"><h2>Checks</h2><ul className="checks">{r.checks.map((c) => <li key={c.label}>{c.ok ? <CheckCircle size={22} weight="fill" className="g" aria-label="Passed" /> : <XCircle size={22} weight="fill" className="b" aria-label="Did not pass" />}<div><b>{c.label}</b><span className="small dim">{c.detail}</span></div></li>)}</ul></section>
        <section className="glass card"><h2>What it counted</h2><table className="mini"><thead><tr><th scope="col"><span className="sr">Measure</span></th><th scope="col">This run</th><th scope="col">Since {prev ? stamp(prev.startedAt) : 'previous'}</th></tr></thead><tbody>{([['Facilities on the website', r.facilitiesFound, prev?.facilitiesFound], ['CRM accounts', r.crmAccounts, prev?.crmAccounts], ['Facilities matched', r.matched, prev?.matched], ['Waiting for a decision', r.pendingAfter, prev?.pendingAfter]] as const).map(([k, v, b]) => <tr key={k}><th scope="row">{k}</th><td><b>{v ?? <Missing />}</b></td><td className="dim">{delta(v, b)}</td></tr>)}</tbody></table></section></div>
      {r.errors.length > 0 && <section className="glass card"><h2>{plural(r.errors.length, 'error')}</h2><ul className="checks">{r.errors.map((e) => <li key={e.code}><Icon3D name="plug" size={48} /><div><b>{e.message}</b><span className="id faint">{e.code}, {e.reference === r.id ? runLabel(e.reference) : e.reference}</span></div></li>)}</ul></section>}
      {r.proposals && <section className="glass card"><h2>{plural(total(r) ?? 0, 'difference')} found</h2><ul className="kinds">{CLASS_ORDER.filter((c) => r.proposals![c]).map((c) => <li key={c}><Icon3D name={CLASS[c].icon} size={60} /><b>{r.proposals![c]}</b><span>{r.proposals![c] === 1 ? CLASS[c].label : CLASS[c].plural}</span></li>)}</ul></section>}</>}</>;
}

const digestRequests = new Map<string, Promise<Advisory>>();
// The optional digest analyzes recorded coverage and counts; no proposal or CRM state changes as a result.
function RunDigest({r}:{r:Run}){
  const client=useClient(),[result,setResult]=useState<Advisory|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
  useEffect(() => {
    if (!client.requestRunAdvice || r.state === 'running') return;
    let live = true;
    let pending = digestRequests.get(r.id);
    if (!pending) {
      pending = client.requestRunAdvice(r.id);
      digestRequests.set(r.id, pending);
      pending.finally(() => digestRequests.delete(r.id)).catch(() => undefined);
    }
    setBusy(true);
    pending.then((value) => { if (live) setResult(value); }).catch((e) => { if (live) setError(e instanceof Error ? e.message : String(e)); }).finally(() => { if (live) setBusy(false); });
    return () => { live = false; };
  }, [r.id, r.state]);
  if(!client.requestRunAdvice||r.state==='running')return null;
  const findings = result?.findings;
  return <section className="glass card"><h2>Run insights</h2><p className="dim">A plain-language note about this run. It cannot change proposals or CRM records.</p>
    {busy && !result && <p className="dim" role="status">Preparing run insights…</p>}
    {findings?.length ? <ul className="adv-notes">{findings.map((f, i) => <li key={i}><span className="adv-kind">{f.kind}</span><span>{f.message}{f.uncertain ? ' This is uncertain.' : ''}</span></li>)}</ul> : result && <p role="status">{result.summary??'Insights are not available right now. The recorded checks are still here.'}</p>}
    {result?.suggestion && <p className="adv-next"><b>{result.suggestion}.</b></p>}
    {error&&<p role="alert">{error}</p>}</section>;
}
