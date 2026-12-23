#!/usr/bin/env python3
"""Checks every view in both themes at three widths: axe-core rules, console errors, sideways overflow.
usage: npm run build && npx vite preview --port 4173 &   then   python3 tools/qa/audit.py"""
import os
from playwright.sync_api import sync_playwright
# Run browser layout and accessibility checks against the isolated QA build, not the production data entry point.
AXE = open(os.path.join(os.path.dirname(__file__), '../../node_modules/axe-core/axe.min.js')).read()
R = ['/', '/queue', '/queue?decision=all', '/proposals/prp_4102', '/proposals/prp_4103', '/proposals/prp_4105', '/proposals/prp_4106', '/proposals/prp_4107', '/proposals/prp_4108', '/proposals/prp_4109', '/proposals/prp_4110', '/proposals/prp_4111', '/proposals/prp_4113', '/proposals/prp_4114', '/facilities', '/facilities/fac_003', '/facilities/fac_006', '/history', '/runs', '/runs/run_1216', '/runs/run_1219', '/audit', '/analytics', '/learning', '/operator']
bad = 0; seen = {}; script_errors = []
# Each viewport/theme combination gets its own browser context. Record overflow, accessibility failures and script errors.
with sync_playwright() as p:
    b = p.chromium.launch()
    for th in ('dark', 'light'):
        for w in (1440, 1024, 390):
            c = b.new_context(viewport={'width': w, 'height': 900}, reduced_motion='reduce'); c.add_init_script(f"localStorage.setItem('orw-theme','{th}')"); pg = c.new_page()
            pg.on('pageerror', lambda e: script_errors.append(str(e))); pg.on('console', lambda m: m.type == 'error' and script_errors.append(m.text[:200]))
            for r in R:
                pg.goto(f'http://localhost:4173/test-browser.html#{r}'); pg.wait_for_selector('.view h1'); pg.wait_for_timeout(420)
                o = pg.evaluate('document.documentElement.scrollWidth-innerWidth')
                if o > 0: print('OVERFLOW', th, w, r, o); bad += 1
                if w == 1024: continue
                pg.evaluate(AXE)
                for v in pg.evaluate("axe.run(document,{resultTypes:['violations']}).then(r=>r.violations.map(v=>({id:v.id,n:v.nodes.length,h:v.nodes.slice(0,2).map(n=>n.html.slice(0,150)+' | '+(n.failureSummary||'').slice(0,240))})))"):
                    bad += 1; k = (v['id'], th)
                    if k not in seen: seen[k] = 1; print(v['id'], th, w, r, v['n'], *v['h'], sep='\n   ')
            c.close()
    b.close()
print('problems:', bad, 'script errors:', len(script_errors))
for msg in script_errors: print('SCRIPT ERROR', msg)
raise SystemExit(1 if bad or script_errors else 0)
