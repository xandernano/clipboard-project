// Inspect and edit local operator/source configuration. Credentials remain in the backend terminal environment.

import { Link } from 'react-router';
import { useState } from 'react';
import { useClient, useRead } from '../data/hooks';
import { day, runLabel } from '../domain/labels';
import { Icon3D, Notice, PageHead, ToneMark } from '../ui/kit';
import type { Operator } from '../domain/types';
import { ReadView } from '../ui/ReadView';

export function OperatorView() {
  return <ReadView read={useRead('operator', (c) => c.operator())}>{(o, m) => { const partial = m.completeness === 'partial'; return <><PageHead icon="plug" title={o.name} sub="Where this workspace reads facilities, and how it connects to the CRM." />
    <div className="two"><section className="glass card conn"><Icon3D name="plug" size={96} loop /><div><h2>Website source</h2><ToneMark tone={partial ? 'warn' : 'good'}>{partial ? 'Some pages not answering' : 'Answering normally'}</ToneMark></div><dl className="kv"><div><dt>Address</dt><dd className="id">{o.sourceUrl}</dd></div><div><dt>Layout</dt><dd>{o.listing}</dd></div><div><dt>Reader</dt><dd>{o.adapter === 'community_directory' ? 'Community directory reader' : o.adapter.replaceAll('_', ' ')}, version {o.adapterVersion}</dd></div></dl></section>
      <section className="glass card conn"><Icon3D name="shield" size={96} loop /><div><h2>CRM connection</h2><ToneMark tone={o.crmState==="connected"?"good":"warn"}>{o.crmState==="connected"?"Verified on last run":o.crmState==="unknown"?"Not checked yet":"Connection unavailable"}</ToneMark></div><dl className="kv"><div><dt>Access</dt><dd>The CRM sign-in stays on the local service and is never sent to this browser.</dd></div><div><dt>Writes</dt><dd>Only approved changes are sent, and only after a fresh check.</dd></div></dl></section></div>
    <section className="glass card"><h2>Schedule</h2><dl className="kv"><div><dt>Runs</dt><dd>{o.schedule}</dd></div><div><dt>Last complete run</dt><dd><Link className="link" to={`/runs/${o.lastSuccessfulRunId}`}>{o.lastSuccessfulRunId ? runLabel(o.lastSuccessfulRunId) : 'None yet'}</Link></dd></div><div><dt>Monitoring since</dt><dd>{day(o.registeredAt)}</dd></div></dl></section>
    <OperatorSettings o={o}/>
    <Notice tone="info" title="How the CRM connection works">The CRM sign-in is kept on the local service. Saving a new website here only changes where the next run looks. A run reads information and does not change CRM records.</Notice>
  </>; }}</ReadView>;
}

// Send the expected configuration version when updating; stale edits should be rejected instead of overwriting a newer setting.
function OperatorSettings({o}:{o:Operator}){
  const c=useClient(),[url,setUrl]=useState(o.sourceUrl),[name,setName]=useState(''),[newUrl,setNewUrl]=useState(''),[msg,setMsg]=useState(''),[busy,setBusy]=useState(false);
  if(!c.updateOperator)return null;
  const act=async(f:()=>Promise<void>)=>{setBusy(true);try{await f();setMsg('Operator settings saved.')}catch(e){setMsg(e instanceof Error ? e.message : String(e))}finally{setBusy(false)}};
  return <section className="glass card opset">
    <div><h2>Operator settings</h2><p className="small dim">Update the website this workspace reads, or add another operator.</p></div>
    <form className="op-form" onSubmit={(e) => { e.preventDefault(); void act(() => c.updateOperator!(o.id, Number(o.adapterVersion), url)); }}>
      <label className="op-field"><span>Source website</span><input type="url" value={url} onChange={e=>setUrl(e.target.value)} /></label>
      <div className="op-acts"><button type="submit" className="btn ring" disabled={busy||url===o.sourceUrl}>Save source</button></div>
    </form>
    <form className="op-form op-next" onSubmit={(e) => { e.preventDefault(); void act(() => c.registerOperator!(name, newUrl)); }}>
      <h3>Add another operator</h3>
      <div className="op-grid">
        <label className="op-field"><span>Name</span><input value={name} placeholder="Operator name" onChange={e=>setName(e.target.value)}/></label>
        <label className="op-field"><span>Website</span><input type="url" value={newUrl} placeholder="https://" onChange={e=>setNewUrl(e.target.value)}/></label>
      </div>
      <div className="op-acts"><button type="submit" className="btn plain" disabled={busy||!name.trim()||!newUrl.trim()}>Add operator</button></div>
    </form>
    {msg&&<p role="status">{msg}</p>}
  </section>;
}
