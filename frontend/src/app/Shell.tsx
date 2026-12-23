// The persistent layout around every screen: navigation, connection status, focus management and theme.

import { Flask, List, Moon, Sun, X } from '@phosphor-icons/react';
import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router';
import type { NextOutcome, ReadMode } from '../data/client';
import { useClient, useRead, useSimulation } from '../data/hooks';
import { BackendStatus } from '../ui/BackendStatus';
import { Icon3D, Seg, Sheet, type IconName } from '../ui/kit';

// Navigation is grouped by the work a reviewer does. Keep labels here aligned with the routes.
const NAV: { to: string; label: string; icon: IconName; end?: boolean }[][] = [
  [{ to: '/', label: 'Dashboard', icon: 'gauge', end: true }, { to: '/queue', label: 'Review queue', icon: 'tray' }],
  [{ to: '/facilities', label: 'Facilities', icon: 'facility' }, { to: '/history', label: 'Ownership history', icon: 'signpost' }, { to: '/audit', label: 'Audit log', icon: 'stamp' }],
  [{ to: '/runs', label: 'Runs', icon: 'radar' }, { to: '/analytics', label: 'Analytics', icon: 'bars' }],
  [{ to: '/learning', label: 'Advice and rules', icon: 'spark' }, { to: '/operator', label: 'Operator', icon: 'plug' }],
];

// Remember the display preference locally. Theme never affects reconciliation or decisions.
export function useTheme() {
  const [theme, set] = useState(() => (document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'));
  useEffect(() => { document.documentElement.dataset.theme = theme; try { localStorage.setItem('orw-theme', theme); } catch { /* storage is optional */ } }, [theme]);
  return [theme, () => set((t) => (t === 'dark' ? 'light' : 'dark'))] as const;
}

function pageTitle(path: string) {
  if (path === '/' || path === '') return 'Dashboard';
  if (path.startsWith('/queue')) return 'Review queue';
  if (path.startsWith('/proposals')) return 'Proposal';
  if (path.startsWith('/facilities')) return 'Facilities';
  if (path.startsWith('/history')) return 'Ownership history';
  if (path.startsWith('/audit')) return 'Audit log';
  if (path.startsWith('/runs')) return 'Runs';
  if (path.startsWith('/analytics')) return 'Analytics';
  if (path.startsWith('/learning')) return 'Advice and rules';
  if (path.startsWith('/operator')) return 'Operator';
  return 'Ownership Reconciliation';
}

export function Shell() {
  const [theme, toggle] = useTheme(), [menu, setMenu] = useState(false), [sim, setSim] = useState(false);
  const loc = useLocation(), main = useRef<HTMLElement>(null), first = useRef(true), settings = useSimulation();
  const read = useRead('nav', (c) => c.proposals());
  // Use live queue data for the count. No badge is shown until a successful read.
  const pending = read.status === 'ready' ? read.data.filter((p) => p.decision.state === 'pending').length : null;
  const title = pageTitle(loc.pathname);
  useEffect(() => { document.title = `${title} · Ownership Reconciliation`; }, [title]);
  // Close the small-screen menu and return keyboard focus to the main region when navigating.
  useEffect(() => { setMenu(false); if (first.current) { first.current = false; return; } window.scrollTo(0, 0); main.current?.focus({ preventScroll: true }); }, [loc.pathname]);
  const changed = settings && (settings.readMode !== 'normal' || settings.nextOutcome !== 'verified' || !settings.advisoryAvailable);
  return (
    <>
      <div className="aurora" aria-hidden /><div className="grain" aria-hidden />
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); main.current?.focus(); }}>Skip to content</a>
      <header className="mobar glass blur"><button className="icon-btn menu-btn" aria-label={menu ? 'Close menu' : 'Open menu'} aria-expanded={menu} onClick={() => setMenu(!menu)}>{menu ? <X size={20} weight="bold" /> : <List size={20} weight="bold" />}</button><b>{title}</b><button className="icon-btn theme-toggle" onClick={toggle} aria-label={theme === 'dark' ? 'Use light theme' : 'Use dark theme'}>{theme === 'dark' ? <Sun size={19} weight="bold" /> : <Moon size={19} weight="bold" />}</button></header>
      <div className="frame">
        <nav className={`rail glass blur${menu ? ' open' : ''}`} aria-label="Workspace">
          <div className="brand h3d"><span className="ring well"><Icon3D name="chain" size={44} loop /></span><span>Ownership<br />Reconciliation</span></div>
          {NAV.map((g, i) => <ul key={i}>{g.map((n) => <li key={n.to}><NavLink to={n.to} end={n.end} className="h3d"><Icon3D name={n.icon} size={42} /><span>{n.label}</span>{n.to === '/queue' && pending !== null && <em aria-label={`${pending} need a decision`}>{pending}</em>}</NavLink></li>)}</ul>)}
          {settings && <div className="rail-foot">
            <button className="btn plain sm" onClick={() => setSim(true)}><Flask size={18} weight="fill" aria-hidden />Test controls{changed && <i className="dot"><span className="sr">settings changed</span></i>}</button>
          </div>}
        </nav>
        <main ref={main} id="main" tabIndex={-1}>
          <button className="icon-btn desk-theme" onClick={toggle} aria-label={theme === 'dark' ? 'Use light theme' : 'Use dark theme'}>{theme === 'dark' ? <Sun size={19} weight="bold" /> : <Moon size={19} weight="bold" />}</button>
          <BackendStatus />
          <div className="view" key={loc.pathname}><Outlet /></div>
        </main>
      </div>
      <Simulation open={sim} onClose={() => setSim(false)} />
    </>
  );
}

const READ: [ReadMode, string][] = [['normal', 'Normal'], ['loading', 'Loading'], ['empty', 'Empty'], ['degraded', 'Partial'], ['error', 'Error']];
const NEXT: [NextOutcome, string][] = [['verified', 'Verified'], ['stale', 'Out of date'], ['partial', 'Partly applied'], ['failed', 'Failed']];
// The test harness supplies these controls. LiveReconciliationClient has no settings/configure methods, so they never appear in the live app.
function Simulation({ open, onClose }: { open: boolean; onClose: () => void }) {
  const c = useClient(), s = useSimulation(); if (!s || !c.configure) return null;
  const set = c.configure.bind(c);
  return (
    <Sheet open={open} onClose={onClose} title="Test controls" side>
      <div className="row"><h2>Test controls</h2><button className="icon-btn push" onClick={onClose} aria-label="Close"><X size={18} weight="bold" /></button></div>
      <p className="dim">Explore different workflow outcomes using sample records.</p>
      <h3>What views receive</h3><Seg label="What views receive" value={s.readMode} options={READ} onChange={(readMode) => set({ readMode })} />
      <h3>How the next approval turns out</h3><Seg label="How the next approval turns out" value={s.nextOutcome} options={NEXT} onChange={(nextOutcome) => set({ nextOutcome })} />
      <h3>Advisory summaries</h3><Seg label="Advisory summaries" value={s.advisoryAvailable ? 'on' : 'off'} options={[['on', 'Available'], ['off', 'Unavailable']]} onChange={(v) => set({ advisoryAvailable: v === 'on' })} />
      <button className="btn plain" onClick={() => { c.reset?.(); onClose(); }}>Reset sample records</button>
    </Sheet>
  );
}
