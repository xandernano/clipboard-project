// Reusable controls and status markers. Keep decisions, execution stages and evidence visually distinct in every view.

import { CheckCircle, CircleDashed, CircleNotch, Database, Globe, Info, MagnifyingGlass, MinusCircle, Question, WarningCircle, WarningDiamond, XCircle } from '@phosphor-icons/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { band, CLASS, DECISION, EXECUTION, fieldName, formatNumber, isMoving, type Tone } from '../domain/labels';
import type { Classification, DecisionState, Execution, ExecutionState } from '../domain/types';
import { Icon3D, IconWell, type IconName } from './Icon3D';

/* ---- status. Two channels that never share a shape: a decision is a round stamp, an execution is a track. ---- */
export function DecisionMark({ state }: { state: DecisionState }) {
  const G = state === 'pending' ? CircleDashed : state === 'approved' ? CheckCircle : XCircle;
  return <span className={`dec dec-${state}`}><G size={18} weight={state === 'pending' ? 'bold' : 'fill'} aria-hidden />{DECISION[state]}</span>;
}
const TONE_ICON: Record<Tone, typeof Info> = { good: CheckCircle, warn: WarningDiamond, bad: WarningCircle, busy: CircleNotch, quiet: MinusCircle };
export function ToneMark({ tone, children }: { tone: Tone; children: ReactNode }) {
  const G = TONE_ICON[tone];
  return <span className={`tone tone-${tone}`}><G size={17} weight={tone === 'busy' ? 'bold' : 'fill'} aria-hidden />{children}</span>;
}
const REACHED: Record<ExecutionState, number> = { not_started: 0, awaiting: 0, revalidating: 1, executing: 2, verifying: 3, verified: 4, stale: 1, failed: 1, recovery_needed: 2 };
/** Four pips: queued, checked, written, read back. Only a full track means the change is in the CRM. */
export function ExecutionTrack({ execution }: { execution: Pick<Execution, 'state'> }) {
  const { state } = execution, e = EXECUTION[state], n = REACHED[state];
  return (
    <span className={`exec tone-${e.tone}`}>
      <span className="pips" aria-hidden>{[0, 1, 2, 3].map((i) => <i key={i} className={state === 'verified' || i < n - (e.tone === 'good' ? 0 : 1) ? 'on' : i === Math.max(0, n - 1) && state !== 'not_started' ? (isMoving(state) ? 'now' : 'stop') : ''} />)}</span>
      {e.label}
    </span>
  );
}
export function ClassTag({ cls }: { cls: Classification }) {
  return <span className="cls"><i style={{ background: CLASS[cls].color }} aria-hidden />{CLASS[cls].label}</span>;
}
/** Signal score. Always shown with its word, never with a percent sign: it ranks evidence and is not a probability. */
export function Score({ value, long = false }: { value: number; long?: boolean }) {
  const on = Math.ceil(value / 20);
  return <span className="score"><span className="sbars" aria-hidden>{[1, 2, 3, 4, 5].map((i) => <i key={i} className={i <= on ? 'on' : ''} />)}</span><b>{band(value)}</b><span className="faint">{formatNumber(value)}{long ? ' of 100' : ''}</span></span>;
}
export const SourceTag = ({ kind }: { kind: 'crm' | 'web' }) => <span className={`src src-${kind}`}>{kind === 'crm' ? <Database size={15} weight="fill" aria-hidden /> : <Globe size={15} weight="bold" aria-hidden />}{kind === 'crm' ? 'CRM record' : 'Website listing'}</span>;
// Show original and intended values without having to navigate away from the evidence.
export function BeforeAfter({ before, after, label }: { before: string | null; after: string; label?: string }) {
  return <span className="ba">{label && <span className="faint">{fieldName(label)}</span>}<span className={`ba-b${before === null ? ' nil' : ''}`}><span className="sr">from </span>{before ?? 'Empty'}</span><svg width="18" height="10" viewBox="0 0 18 10" aria-hidden><path d="M1 5h15M12 1l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg><span className="ba-a"><span className="sr">to </span>{after}</span></span>;
}

export function Roll({ value }: { value: number }) {
  return <span className="roll" role="img" aria-label={String(value)}>{String(value).split('').map((c, i, a) => <span key={a.length - i} className="d" aria-hidden><i style={{ transform: `translateY(-${Number(c)}em)` }}>{'0123456789'.split('').map((n) => <b key={n}>{n}</b>)}</i></span>)}</span>;
}

export function PageHead({ title, sub, icon, children }: { title: string; sub?: ReactNode; icon: IconName; children?: ReactNode }) {
  return <header className="phead"><IconWell name={icon} size={92} /><div><h1>{title}</h1>{sub && <p className="dim">{sub}</p>}</div>{children && <div className="acts">{children}</div>}</header>;
}
export function Notice({ tone, title, children, action }: { tone: 'warn' | 'bad' | 'info' | 'good'; title: string; children?: ReactNode; action?: ReactNode }) {
  const G = tone === 'info' ? Info : tone === 'good' ? CheckCircle : tone === 'warn' ? WarningDiamond : WarningCircle;
  return <div className={`notice n-${tone}`} role={tone === 'bad' || tone === 'warn' ? 'alert' : 'status'}><G size={22} weight="fill" aria-hidden /><div><b>{title}</b>{children && <div>{children}</div>}</div>{action && <div className="push">{action}</div>}</div>;
}
export function Blank({ icon, title, children, action }: { icon: IconName; title: string; children?: ReactNode; action?: ReactNode }) {
  return <div className="blank"><IconWell name={icon} size={116} /><h2>{title}</h2>{children && <p className="dim">{children}</p>}{action}</div>;
}
// Missing data is a separate state; do not present it as zero or an empty confirmed field.
export function Missing({ children = 'Not available' }: { children?: ReactNode }) { return <span className="missing"><Question size={15} weight="bold" aria-hidden />{children}</span>; }

/** Native dialog: focus trap, Escape and inert background come from the browser. */
export function Sheet({ open, onClose, title, children, wide = false, side = false }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean; side?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current; if (!d) return; if (open && !d.open) d.showModal(); if (!open && d.open) d.close(); }, [open]);
  return <dialog ref={ref} className={`sheet${wide ? ' wide' : ''}${side ? ' drawer' : ''}`} aria-label={title} onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }}>{open && <div className="sheet-in">{children}</div>}</dialog>;
}
export function Seg<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: readonly (readonly [T, string])[]; label: string }) {
  return <div className="seg" role="group" aria-label={label}>{options.map(([v, t]) => <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)}>{t}</button>)}</div>;
}
// Use labelled controls so keyboard and assistive technology users can select filters.
export function Select<T extends string>({ label, value, onChange, options }: { label: string; value: T; onChange: (v: T) => void; options: readonly (readonly [T, string])[] }) {
  return <label className="field"><span className="lab">{label}</span><select value={value} onChange={(e) => onChange(e.target.value as T)}>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select><svg width="12" height="8" viewBox="0 0 12 8" aria-hidden><path d="M1 1.5l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg></label>;
}
/** The text being typed lives here, not in the address. Address updates arrive a moment later and would drop letters.
    A change from elsewhere, such as “Clear filters”, is picked up while the box is not in use. */
export function SearchField({ label, placeholder, value, onChange }: { label: string; placeholder: string; value: string; onChange: (v: string) => void }) {
  const [text, setText] = useState(value), ref = useRef<HTMLInputElement>(null);
  useEffect(() => { if (document.activeElement !== ref.current) setText(value); }, [value]);
  return <label className="field grow"><MagnifyingGlass size={18} weight="bold" aria-hidden /><span className="sr">{label}</span><input ref={ref} type="search" placeholder={placeholder} value={text} onChange={(e) => { setText(e.target.value); onChange(e.target.value); }} /></label>;
}
export const Back = ({ to, children }: { to: string; children: ReactNode }) => <Link to={to} className="back"><svg width="16" height="12" viewBox="0 0 16 12" aria-hidden><path d="M15 6H2M7 1L2 6l5 5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>{children}</Link>;
export { Icon3D, IconWell, type IconName };
