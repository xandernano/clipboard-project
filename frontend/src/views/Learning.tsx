// Review saved matching versions and evaluation results. The reviewer, not Gemini, can explicitly promote a passing draft.

import { useState } from 'react';
import { useClient,useRead } from '../data/hooks';
import type { Learning as L } from '../domain/types';
import { Blank, Icon3D, Notice, PageHead } from '../ui/kit';
import { ReadView } from '../ui/ReadView';

export function Learning() { return <ReadView read={useRead('learning', (c) => c.learning())}>{(d) => <Ready d={d} />}</ReadView>; }
function Ready({ d }: { d: L }) {
  const client=useClient(),current=d.rules.find(r=>r.status==='active'),candidate=d.rules.find(r=>r.status==='candidate'),[config,setConfig]=useState<Record<string,string>>({}),[why,setWhy]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
  // Keep edits and evaluation actions local to the rules API and show errors without claiming they succeeded.
  const act=async(f:()=>Promise<void>)=>{setBusy(true);setMessage('');try{await f();setMessage('Saved to the local rule history.')}catch(e){setMessage(String(e))}finally{setBusy(false)}};
  return <><PageHead icon="spark" title="Advice and rules" sub="Review matching rules, test changes and explicitly choose which version is in use."/>
    {!current?<div className="glass card"><Blank icon="spark" title="No rule versions yet">Run reconciliation to initialize the rule configuration.</Blank></div>:<>
    <section className="glass card"><h2>Current rules</h2><p className="dim">{current.version}</p><p className="small dim">Matching weights must total 1.00. Billing and approval rules cannot be changed here.</p>{current.config&&Object.entries(current.config).map(([key,value])=><label key={key}>{key.replaceAll('_',' ')}<input type="number" step="0.01" value={config[key]??String(value)} onChange={e=>setConfig({...config,[key]:e.target.value})}/></label>)}
      {client.draftRule&&current.config&&<><label>Reason for change<textarea value={why} onChange={e=>setWhy(e.target.value)}/></label><button className="btn ring" disabled={busy||!why.trim()||!Object.keys(config).length} onClick={()=>act(()=>client.draftRule!(current.version,{...current.config,...Object.fromEntries(Object.entries(config).map(([k,v])=>[k,Number(v)]))},why))}>Create rule draft</button></>}</section>
    {candidate&&<section className="glass card"><h2>Candidate rule</h2><p>{candidate.summary}</p><ul>{candidate.changes.map(c=><li key={c}>{c}</li>)}</ul>
      {candidate.benchmark.labelledCases>0?<dl className="kv"><div><dt>Regression cases</dt><dd>{candidate.benchmark.labelledCases}</dd></div><div><dt>Precision</dt><dd>{candidate.baselineBenchmark?candidate.baselineBenchmark.precision.toFixed(1)+"% → ":""}{candidate.benchmark.precision.toFixed(1)}%</dd></div><div><dt>Recall</dt><dd>{candidate.baselineBenchmark?candidate.baselineBenchmark.recall.toFixed(1)+"% → ":""}{candidate.benchmark.recall.toFixed(1)}%</dd></div></dl>:<p>No measured evaluation is available yet.</p>}
      {candidate.historicalAgreement&&<p className="small dim">Past reviewer agreement: {candidate.historicalAgreement.baseline} → {candidate.historicalAgreement.candidate} of {candidate.historicalAgreement.cases}. Decisions are not validated truth labels.</p>}{client.evaluateRule&&<button className="btn plain" disabled={busy} onClick={()=>act(()=>client.evaluateRule!(candidate.version))}>Run evaluation</button>}
      {client.promoteRule&&candidate.evaluationId&&<><label>Promotion rationale<textarea value={why} onChange={e=>setWhy(e.target.value)}/></label><button className="btn ring" disabled={busy||!candidate.evaluationPassed||!why.trim()} onClick={()=>act(()=>client.promoteRule!(candidate.version,current.version,candidate.evaluationId!,why))}>Promote evaluated version</button></>}
      <Notice tone="info" title="Evaluation is advisory">No rule is promoted automatically. Review the limitations and explicitly choose a version.</Notice></section>}
    {message&&<p role="status">{message}</p>}
    <section className="glass card"><h2>Versions</h2><ul className="vers">{d.rules.map(r=><li key={r.version}><Icon3D name={r.status==='active'?'seal':r.status==='candidate'?'hourglass':'stamp'} size={52}/><div><b className="id">{r.version}</b><span className="dim small">{r.summary}</span></div><span className="small push">{r.status==='active'?'In use':r.status==='candidate'?'Candidate':'Retired'}</span></li>)}</ul></section></>}
  </>;
}
