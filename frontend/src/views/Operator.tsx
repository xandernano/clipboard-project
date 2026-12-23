import { Link } from 'react-router';
import { useRead } from '../data/hooks';
import { day } from '../domain/labels';
import { Icon3D, Notice, PageHead, ToneMark } from '../ui/kit';
import { ReadView } from '../ui/ReadView';

export function OperatorView() {
  return <ReadView read={useRead('operator', (c) => c.operator())}>{(o, m) => { const partial = m.completeness === 'partial'; return <><PageHead icon="plug" title={o.name} sub="One operator is set up. Its settings are shown here and changed elsewhere." />
    <div className="two"><section className="glass card conn"><Icon3D name="plug" size={96} loop /><div><h2>Website source</h2><ToneMark tone={partial ? 'warn' : 'good'}>{partial ? 'Some pages not answering' : 'Answering normally'}</ToneMark></div><dl className="kv"><div><dt>Address</dt><dd className="id">{o.sourceUrl}</dd></div><div><dt>Layout</dt><dd>{o.listing}</dd></div><div><dt>Reader</dt><dd className="id">{o.adapter} {o.adapterVersion}</dd></div></dl></section>
      <section className="glass card conn"><Icon3D name="shield" size={96} loop /><div><h2>CRM connection</h2><ToneMark tone="good">Connected</ToneMark></div><dl className="kv"><div><dt>Access</dt><dd>Held by the backend. Credentials never reach this browser.</dd></div><div><dt>Writes</dt><dd>Only for approved revisions, after a fresh check.</dd></div></dl></section></div>
    <section className="glass card"><h2>Schedule</h2><dl className="kv"><div><dt>Runs</dt><dd>{o.schedule}</dd></div><div><dt>Last complete run</dt><dd><Link className="link" to={`/runs/${o.lastSuccessfulRunId}`}>{o.lastSuccessfulRunId}</Link></dd></div><div><dt>Monitoring since</dt><dd>{day(o.registeredAt)}</dd></div></dl></section>
    <Notice tone="info" title="Adding an operator is not designed yet">Registering operators and running against a chosen set of pages are open decisions. This page will not offer them until they are confirmed.</Notice></>; }}</ReadView>;
}
