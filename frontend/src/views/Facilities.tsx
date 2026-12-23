// Browse the observed facilities, including unchanged records. Facility identity is not the same as an individual CRM account.

import { ArrowSquareOut } from '@phosphor-icons/react';
import { Link, useParams, useSearchParams } from 'react-router';
import { useState } from 'react';
import { useClient, useRead } from '../data/hooks';
import { CLASS, CLASS_ORDER, day, plural, runLabel, stamp } from '../domain/labels';
import type { Classification, Facility } from '../domain/types';
import { Back, Blank, ClassTag, Icon3D, IconWell, Missing, PageHead, SearchField, Select } from '../ui/kit';
import { ReadView } from '../ui/ReadView';
import { Timeline } from './History';

type Sort = 'name' | 'city' | 'seen';
export function Facilities() { return <ReadView read={useRead('facilities', (c) => c.facilities())}>{(d) => <List all={d} />}</ReadView>; }
function List({ all }: { all: Facility[] }) {
  const [q, setQ] = useSearchParams(), g = (k: string) => q.get(k) ?? '', set = (k: string, v: string) => setQ((p) => { const n = new URLSearchParams(p); if (v) n.set(k, v); else n.delete(k); return n; }, { replace: true });
  const text = g('q').toLowerCase(), sort = (g('sort') || 'name') as Sort;
  // Search includes account IDs so a reviewer can locate a facility from the CRM browser.
  const rows = all.filter((f) => (!text || [f.name, f.address, f.city, f.state, f.id, ...f.accounts.map((a) => `${a.id} ${a.name}`)].join(' ').toLowerCase().includes(text)) && (!g('status') || f.classification === g('status')) && (!g('state') || f.state === g('state')) && (!g('quality') || f.quality === g('quality')))
    .sort((a, b) => sort === 'city' ? a.city.localeCompare(b.city) || a.name.localeCompare(b.name) : sort === 'seen' ? (a.lastObservedAt ?? '').localeCompare(b.lastObservedAt ?? '') : a.name.localeCompare(b.name));
  if (!all.length) return <><PageHead icon="facility" title="Facilities" /><div className="glass card"><Blank icon="facility" title="No facilities yet">They appear after the first complete run.</Blank></div></>;
  return <><PageHead icon="facility" title="Facilities" sub={`${plural(all.length, 'physical location')} seen on the website, in the CRM, or both.`} />
    <section className="filters"><div className="selects"><SearchField label="Search facilities" placeholder="Name, street, city or account" value={g('q')} onChange={(v) => set('q', v)} />
      <Select label="Status" value={g('status')} onChange={(v) => set('status', v)} options={[['', 'Any'], ...(['unchanged', ...CLASS_ORDER] as Classification[]).map((c): [string, string] => [c, CLASS[c].label])]} />
      <Select label="State" value={g('state')} onChange={(v) => set('state', v)} options={[['', 'Any'], ...[...new Set(all.map((f) => f.state))].sort().map((s): [string, string] => [s, s])]} />
      <Select label="Data" value={g('quality')} onChange={(v) => set('quality', v)} options={[['', 'Any'], ['complete', 'Complete'], ['partial', 'Has gaps']]} />
      <Select label="Sort" value={sort} onChange={(v) => set('sort', v)} options={[['name', 'Name'], ['city', 'City'], ['seen', 'Least recently seen']]} /></div></section>
    <p role="status"><b>{rows.length}</b> <span className="dim">of {all.length} shown</span></p>
    {rows.length ? <div className="glass tbl"><table className="stack"><thead><tr><th scope="col">Facility</th><th scope="col">City</th><th scope="col">Status</th><th scope="col">Accounts</th><th scope="col">Data</th><th scope="col">Last seen on website</th></tr></thead><tbody>{rows.map((f) => <tr key={f.id}><td data-l="Facility"><Link className="cover" to={`/facilities/${f.id}`}><b>{f.name}</b></Link><span className="small faint">{f.address}</span></td><td data-l="City">{f.city}, {f.state}</td><td data-l="Status"><ClassTag cls={f.classification} /></td><td data-l="Accounts">{f.accounts.filter((a) => a.role !== 'candidate').length || 'None'}</td><td data-l="Data">{f.quality === 'complete' ? 'Complete' : 'Has gaps'}</td><td data-l="Last seen">{f.lastObservedAt ? day(f.lastObservedAt) : <Missing />}</td></tr>)}</tbody></table></div>
      : <div className="glass card"><Blank icon="lens" title="No facilities match" action={<button className="btn plain" onClick={() => setQ({}, { replace: true })}>Clear filters</button>} /></div>}</>;
}

// Display historical and candidate accounts explicitly. A candidate does not establish current ownership.
const ROLE = { current: 'Current account', historical: 'Historical account', duplicate: 'Possible duplicate', candidate: 'Candidate, not confirmed' } as const;
export function FacilityDetail() { const { id = '' } = useParams(); const back = <Back to="/facilities">All facilities</Back>; return <ReadView back={back} read={useRead(`facility:${id}`, (c) => c.facility(id))}>{(f) => <>{back}<Detail f={f} /><TargetRun id={f.id} /></>}</ReadView>; }
function Detail({ f }: { f: Facility }) {
  return <>
    <header className="phead"><IconWell name={CLASS[f.classification].icon} size={108} /><div><h1>{f.name}</h1><p className="dim">{f.address}, {f.city}, {f.state}</p><div className="row wrap states"><ClassTag cls={f.classification} /><span className="dim small">{CLASS[f.classification].meaning}</span></div></div>{f.proposalIds[0] && <div className="acts"><Link className="btn ring primary" to={`/proposals/${f.proposalIds[0]}`}>Open the proposal</Link></div>}</header>
    <div className="two">
      <section className="glass card"><h2>Physical location</h2><p className="small dim">What the website shows. The place can stay the same while its accounts change.</p>{f.website ? <dl className="kv">{([['Name', f.website.name], ['Street', f.website.address], ['Phone', f.website.phone ?? 'Not shown'], ['Care offered', f.website.care.join(', ')], ['Last seen', stamp(f.website.observedAt)]] as const).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}<div><dt>Source</dt><dd><a className="link small" href={f.website.url} target="_blank" rel="noreferrer">Website page <ArrowSquareOut size={13} aria-hidden /></a> <span className="id faint">{f.website.snapshotId}</span></dd></div></dl> : <div className="mt"><Missing>Not on the website now</Missing><p className="small dim">Last seen {f.lastObservedAt && day(f.lastObservedAt)}. This does not show that it closed.</p></div>}</section>
      <section className="glass card"><h2>CRM accounts</h2><p className="small dim">A historical account is a kept record, not a duplicate.</p>{f.accounts.length ? <ul className="accts">{f.accounts.map((a) => <li key={a.id}><Icon3D name={a.protectedHistory ? 'shield' : a.role === 'duplicate' ? 'twins' : a.role === 'candidate' ? 'lens' : 'facility'} size={48} /><div><b>{a.name}</b><span className="small dim">{a.parent}</span></div><span className="id faint">{a.id}</span><span className="small">{ROLE[a.role]}{a.protectedHistory && ', protected'}</span></li>)}</ul> : <div className="mt"><Missing>No account</Missing></div>}</section>
    </div>
    <section className="glass card"><div className="row"><h2>Ownership history</h2><Link className="link small push" to={`/audit?q=${encodeURIComponent(f.name)}`}>Audit events</Link></div><Timeline events={f.history} /></section></>;
}

// Run a targeted read-only reconciliation after investigating a facility; changes still enter the review queue.
function TargetRun({id}:{id:string}){
  const client=useClient(),[busy,setBusy]=useState(false),[msg,setMsg]=useState(''),[failed,setFailed]=useState(false);
  if(!client.revise)return null;
  return <section className="glass card refresh-facility">
    <IconWell name="radar" size={56} />
    <div className="refresh-copy">
      <h2>Refresh this facility</h2>
      <p className="dim">Check the website and the CRM again for this facility only. Nothing is sent to the CRM.</p>
      {msg && <p className={`small refresh-msg${failed ? ' bad' : ''}`} role="status">{msg}</p>}
    </div>
    <button className="btn ring primary" disabled={busy} onClick={async()=>{setBusy(true);setFailed(false);try{const r=await client.startRun(id);setMsg('Run completed. '+runLabel(r.id))}catch(e){setFailed(true);setMsg(e instanceof Error ? e.message : String(e))}finally{setBusy(false)}}}>{busy ? 'Refreshing…' : 'Refresh this facility'}</button>
  </section>;
}
