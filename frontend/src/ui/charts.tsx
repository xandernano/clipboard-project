// Shared chart rendering from already-computed values; the chart never determines CRM policy.

import { useState, type ReactNode } from 'react';

/** A figure with its period and denominator in the caption, and the same numbers as a table one click away. */
export function Figure({ title, note, table, children }: { title: string; note: string; table: { head: string[]; rows: (string | number)[][] }; children: ReactNode }) {
  return <figure className="glass card fig"><figcaption><h2>{title}</h2><p className="small dim">{note}</p></figcaption>{children}
    <details><summary>Show as a table</summary><div className="scroll"><table><thead><tr>{table.head.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead><tbody>{table.rows.map((r, i) => <tr key={i}>{r.map((c, k) => <td key={k}>{c}</td>)}</tr>)}</tbody></table></div></details></figure>;
}

export interface Pt { x: string; y: number | null; flag?: string; hollow?: boolean }
export function Trend({ pts, unit, min, max, height = 176, label }: { pts: Pt[]; unit: string; min: number; max: number; height?: number; label: string }) {
  const [hot, setHot] = useState<number | null>(null);
  const W = 520, H = height, L = 40, R = 22, T = 22, B = 26, n = pts.length;
  const x = (i: number) => L + (i * (W - L - R)) / Math.max(1, n - 1), y = (v: number) => T + (1 - (v - min) / (max - min)) * (H - T - B);
  // Break the trend line when a value is missing, rather than drawing an invented connection through it.
  const segs: string[] = []; let cur = '';
  pts.forEach((p, i) => { if (p.y === null) { if (cur) segs.push(cur); cur = ''; } else cur += `${cur ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p.y).toFixed(1)}`; }); if (cur) segs.push(cur);
  const last = pts.findLastIndex((p) => p.y !== null), show = hot ?? last, sp = pts[show];
  const ticks = [min, (min + max) / 2, max];
  return (
    <div className="trend">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} onPointerLeave={() => setHot(null)} onPointerMove={(e) => { const b = e.currentTarget.getBoundingClientRect(); setHot(Math.max(0, Math.min(n - 1, Math.round((((e.clientX - b.left) / b.width) * W - L) / ((W - L - R) / Math.max(1, n - 1)))))); }}>
        {ticks.map((t) => <g key={t}><line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="var(--rule)" /><text x={L - 9} y={y(t) + 4} textAnchor="end">{t}{unit}</text></g>)}
        {pts.map((p, i) => p.y === null && <g key={i}><rect x={x(i) - 9} y={T} width={18} height={H - T - B} rx={6} fill="var(--bad-w)" /></g>)}
        {hot !== null && <line x1={x(hot)} x2={x(hot)} y1={T} y2={H - B} stroke="var(--ink-3)" />}
        {segs.map((d) => <path key={d} d={d} fill="none" stroke="var(--c-create)" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />)}
        {pts.map((p, i) => p.y !== null && <circle key={i} cx={x(i)} cy={y(p.y)} r={i === show ? 6.5 : 4} fill={p.hollow ? 'var(--bg)' : 'var(--c-create)'} stroke={p.hollow ? 'var(--c-correction)' : 'var(--bg)'} strokeWidth={2.5} />)}
        {pts.map((p, i) => (i % 3 === (n - 1) % 3) && <text key={p.x} x={x(i)} y={H - 6} textAnchor={i === n - 1 ? 'end' : 'middle'}>{p.x}</text>)}
      </svg>
      {sp && <p className="read"><b>{sp.y === null ? 'Not available' : `${sp.y}${unit}`}</b> <span className="dim">{sp.x}{sp.flag ? `. ${sp.flag}` : ''}</span></p>}
    </div>
  );
}
export interface Bar { label: string; value: number; color: string; mark?: ReactNode }
// Scale bars relative to the largest observed count and present the actual values in the surrounding figure.
export function Bars({ rows, of, unit }: { rows: Bar[]; of: number; unit: string }) {
  const top = Math.max(1, ...rows.map((r) => r.value));
  return <ul className="hbars">{rows.map((r) => <li key={r.label} title={`${r.value} of ${of} ${unit}`}><span>{r.mark ?? r.label}</span><span className="tr"><i style={{ width: `${(r.value / top) * 100}%`, background: r.color }} /></span><b>{r.value}</b></li>)}</ul>;
}
// Display grouped daily counts while retaining gaps for incomplete observations.
export function Columns({ days, series }: { days: { x: string; v: number[]; gap?: boolean }[]; series: { label: string; color: string; hatch?: boolean }[] }) {
  const top = Math.max(1, ...days.map((d) => d.v.reduce((a, b) => a + b, 0)));
  return <><ul className="legend">{series.map((s) => <li key={s.label}><i style={{ background: s.color }} />{s.label}</li>)}</ul>
    <ol className="cols">{days.map((d, i) => <li key={d.x} title={`${d.x}: ${d.gap ? 'no complete run' : series.map((s, k) => `${s.label} ${d.v[k]}`).join(', ')}`}><span>{d.v.reduce((a, b) => a + b, 0) || ''}</span><div style={{ height: `${(d.v.reduce((a, b) => a + b, 0) / top) * 100}%` }}>{d.v.map((v, k) => v > 0 && <i key={k} style={{ flexGrow: v, background: series[k]!.color }} />)}</div><small>{i % 3 === (days.length - 1) % 3 ? d.x : ''}</small></li>)}</ol></>;
}
