// Inspect and edit local operator/source configuration. Credentials remain in the backend terminal environment.

import { Link } from 'react-router';
import { useState } from 'react';
import { useClient, useRead } from '../data/hooks';
import { day } from '../domain/labels';
import { Icon3D, Notice, PageHead, ToneMark } from '../ui/kit';
import type { Operator } from "../domain/types";
import { ReadView } from '../ui/ReadView';

export function OperatorView() {
  return <ReadView read={useRead('operator', (c) => c.operator())}>{(o, m) => { const partial = m.completeness === 'partial'; return <><PageHead icon="plug" title={o.name} sub="Operator website and CRM connection settings." />
    <div className="two"><section className="glass card conn"><Icon3D name="plug" size={96} loop /><div><h2>Website source</h2><ToneMark tone={partial ? 'warn' : 'good'}>{partial ? 'Some pages not answering' : 'Answering normally'}</ToneMark></div><dl className="kv"><div><dt>Address</dt><dd className="id">{o.sourceUrl}</dd></div><div><dt>Layout</dt><dd>{o.listing}</dd></div><div><dt>Reader</dt><dd className="id">{o.adapter} {o.adapterVersion}</dd></div></dl></section>
      <section className="glass card conn"><Icon3D name="shield" size={96} loop /><div><h2>CRM connection</h2><ToneMark tone={o.crmState==="connected"?"good":"warn"}>{o.crmState==="connected"?"Verified on last run":o.crmState==="unknown"?"Not checked yet":"Connection unavailable"}</ToneMark></div><dl className="kv"><div><dt>Access</dt><dd>Held by the backend. Credentials never reach this browser.</dd></div><div><dt>Writes</dt><dd>Only for approved revisions, after a fresh check.</dd></div></dl></section></div>
    <section className="glass card"><h2>Schedule</h2><dl className="kv"><div><dt>Runs</dt><dd>{o.schedule}</dd></div><div><dt>Last complete run</dt><dd><Link className="link" to={`/runs/${o.lastSuccessfulRunId}`}>{o.lastSuccessfulRunId}</Link></dd></div><div><dt>Monitoring since</dt><dd>{day(o.registeredAt)}</dd></div></dl></section>
    <OperatorSettings o={o}/><Notice tone="info" title="Connection settings">Configure operator sources and credentials in the local backend. Runs do not modify CRM records.</Notice></>; }}</ReadView>;
}

// Send the expected configuration version when updating; stale edits should be rejected instead of overwriting a newer setting.
function OperatorSettings({o}:{o:Operator}){const c=useClient(),[url,setUrl]=useState(o.sourceUrl),[name,setName]=useState(''),[newUrl,setNewUrl]=useState(''),[msg,setMsg]=useState(''),[busy,setBusy]=useState(false);if(!c.updateOperator)return null;const act=async(f:()=>Promise<void>)=>{setBusy(true);try{await f();setMsg('Operator settings saved.')}catch(e){setMsg(String(e))}finally{setBusy(false)}};return <section className="glass card"><h2>Operator settings</h2><label>Source website<input value={url} onChange={e=>setUrl(e.target.value)}/></label><button className="btn ring" disabled={busy||url===o.sourceUrl} onClick={()=>act(()=>c.updateOperator!(o.id,Number(o.adapterVersion),url))}>Save source</button><h3>Register another operator</h3><label>Name<input value={name} onChange={e=>setName(e.target.value)}/></label><label>Website<input value={newUrl} onChange={e=>setNewUrl(e.target.value)}/></label><button className="btn plain" disabled={busy||!name.trim()||!newUrl.trim()} onClick={()=>act(()=>c.registerOperator!(name,newUrl))}>Register operator</button>{msg&&<p role="status">{msg}</p>}</section>}
