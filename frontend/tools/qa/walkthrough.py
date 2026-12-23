#!/usr/bin/env python3
"""Films the running prototype by stepping its clock, so every frame is exact. Real clicks and typing; only the pointer is drawn on.
usage: npm run build && npx vite preview --port 4173 &   then   python3 tools/qa/walkthrough.py OUT.mp4 [--dry]"""
import base64, math, subprocess, sys, time
from playwright.sync_api import sync_playwright
OUT, DRY, FPS = sys.argv[1], '--dry' in sys.argv, 30
# This optional capture script produces a walkthrough of the isolated UI only, not the required real assessment recording.
DT = 1000 / FPS
STEP = '''(dt)=>{const M=window.__m??=new Map();for(const a of document.getAnimations()){let t=M.get(a);const el=a.effect?.target;if(t===undefined){t=0;try{a.pause()}catch{}}else{const run=!(a instanceof CSSAnimation)||getComputedStyle(el,a.effect.pseudoElement||null).animationPlayState.split(',').some(x=>x.trim()==='running');if(run)t+=dt}
 M.set(a,t);const end=a.effect.getComputedTiming().endTime;if(t>=end){try{a.finish()}catch{}M.delete(a)}else a.currentTime=t}}'''
CURSOR = '''()=>{const c=document.createElement('div');c.id='__c';c.setAttribute('popover','manual');c.style.cssText='position:fixed;inset:auto;left:0;top:0;margin:0;border:0;padding:0;background:none;overflow:visible;pointer-events:none;width:30px;height:30px;z-index:2147483647';c.innerHTML='<svg width="30" height="30" viewBox="0 0 30 30" style="filter:drop-shadow(0 3px 5px rgba(0,0,0,.45))"><path d="M5 3l18 12.5-8.2 1.4L10.3 25z" fill="#fff" stroke="#1F1F1F" stroke-width="2" stroke-linejoin="round"/></svg>';document.body.append(c);c.showPopover();window.__cur=(x,y,s)=>{if(document.querySelector('dialog[open]')&&!window.__top){c.hidePopover();c.showPopover();window.__top=1}if(!document.querySelector('dialog[open]'))window.__top=0;c.style.transform=`translate(${x-5}px,${y-3}px) scale(${s})`}}'''
# Advance a controlled browser clock with each captured frame so interactions and animations are repeatable.
class Film:
    def __init__(s, pg, sink): s.pg, s.sink, s.x, s.y, s.n, s.marks = pg, sink, 900, 520, 0, []; s.cdp = pg.context.new_cdp_session(pg)
    def frame(s, press=1.0):
        s.pg.clock.run_for(34 if s.n % 3 == 2 else 33); s.pg.evaluate(f'(d)=>{{({STEP})(d);window.__cur({s.x},{s.y},{press})}}', DT); s.n += 1
        if s.sink: s.sink.write(base64.b64decode(s.cdp.send('Page.captureScreenshot', {'format': 'jpeg', 'quality': 93})['data']))
    def hold(s, sec):
        for _ in range(round(sec * FPS)): s.frame()
    def to(s, x, y, sec=.6):
        x0, y0, n = s.x, s.y, max(2, round(sec * FPS))
        for i in range(1, n + 1):
            t = i / n; e = t * t * t * (t * (6 * t - 15) + 10); s.x, s.y = x0 + (x - x0) * e, y0 + (y - y0) * e; s.pg.mouse.move(s.x, s.y); s.frame()
    def box(s, sel, nth=0):
        l = s.pg.locator(sel).nth(nth)
        for _ in range(60):
            if l.count() and l.bounding_box(): break
            s.frame()
        b = l.bounding_box(); assert b, sel; return b
    def show(s, sel, nth=0, sec=.7):
        b = s.box(sel, nth); H = s.pg.viewport_size['height']
        if b['y'] < 70 or b['y'] + b['height'] > H - 50: s.scroll(b['y'] + b['height'] / 2 - H / 2, sec); b = s.box(sel, nth)
        s.to(b['x'] + b['width'] * .5, b['y'] + b['height'] * .55, sec); return b
    def click(s, sel, nth=0, sec=.7, after=.7):
        s.show(sel, nth, sec); s.hold(.12); s.pg.mouse.down(); [s.frame(.86) for _ in range(3)]; s.pg.mouse.up(); s.hold(after)
    def scroll(s, dy, sec=.9):
        y0 = s.pg.evaluate('scrollY'); n = max(2, round(sec * FPS))
        for i in range(1, n + 1): t = i / n; e = t * t * t * (t * (6 * t - 15) + 10); s.pg.evaluate(f'scrollTo({{top:{y0 + dy * e},behavior:"instant"}})'); s.pg.mouse.move(s.x, s.y); s.frame()
    def top(s, sec=.8): s.scroll(-s.pg.evaluate('scrollY'), sec)
    def type(s, text):
        for ch in text: s.pg.keyboard.type(ch); s.frame(); s.frame(); s.frame()
    def until(s, text, sec=14):
        for _ in range(sec * FPS):
            if s.pg.get_by_text(text, exact=True).count(): return
            s.frame()
        raise SystemExit(f'never saw {text}')
    def mark(s, name): s.marks.append((s.n / FPS, name)); print(f'{s.n / FPS:6.1f}s {name}', flush=True)
nav = lambda t: f'.rail a:has-text("{t}")'
# This sequence demonstrates the fixture interface. Change the steps here when rehearsing a different test scenario.
def story(f):
    f.mark('dashboard'); f.hold(1.6); f.show('.z2 .tiles a', 3); f.hold(.8); f.show('.z2 .tiles a', 10, .5); f.hold(.8); f.show('.z3 .tiles a', 0, .7); f.hold(.7)
    f.scroll(560, 1.2); f.hold(1.2); f.scroll(520, 1.0); f.show('.trend svg', 0, .5); b = f.box('.trend svg'); f.to(b['x'] + b['width'] * .52, b['y'] + 90, .6); f.hold(.8); f.top(1.0)
    f.mark('queue and filters'); f.click('.hero a.btn', after=1.0); f.click('.chip:has-text("Protected")', after=1.0); f.click('.chip:has-text("Protected")', after=.4); f.click('input[type=search]', after=.2); f.type('graystone'); f.hold(.8)
    f.mark('proposal evidence'); f.click('.qrow:has-text("Larkmoor")', after=1.2); f.show('.half.l', 0); f.hold(.9); f.scroll(620, 1.2); f.hold(1.3); f.scroll(420, .9); f.hold(1.0); f.top(1.0)
    f.mark('approve, execute, verify'); f.click('.decide .btn.primary', after=1.6); f.click('dialog .btn.primary', after=.3); f.until('Verified in the CRM'); f.hold(2.0)
    f.mark('partial write'); f.click('.rail-foot .btn', after=.6); f.click('dialog button:has-text("Partly applied")', after=.5); f.click('dialog button[aria-label="Close"]', after=.3); f.click(nav('Review queue'), after=.8); f.click('.qrow:has-text("Quillwater")', after=.9); f.click('.decide .btn.primary', after=1.0); f.click('dialog .btn.primary', after=.3); f.until('Partly applied, recovery needed'); f.hold(2.0)
    f.mark('stale revision'); f.click(nav('Review queue'), after=.6); f.click('.seg button:has-text("Approved")', after=.9); f.click('.qrow:has-text("Saltgrass")', after=1.4); f.click('.fresh .btn', after=1.6)
    f.mark('light theme, reject'); f.click('.rail-foot .icon-btn', after=1.0); f.click(nav('Review queue'), after=.8); f.click('.qrow:has-text("Juniper")', after=1.0); f.click('.card .seg button', 0, after=.8); f.click('.decide .btn.plain', after=.6); f.click('dialog textarea', after=.2); f.type('Separate wing'); f.hold(.3); f.click('dialog .btn.primary', after=1.4)
    f.mark('facilities and history'); f.click(nav('Facilities'), after=1.1); f.click(nav('Ownership history'), after=1.4); f.scroll(320, .9); f.hold(.9)
    f.mark('audit'); f.click(nav('Audit log'), after=1.0); f.click('.alog button', 1, after=1.5)
    f.mark('runs'); f.click(nav('Runs'), after=.9); f.click('.phead .btn', after=.4); f.until('Checks'); f.hold(1.4); f.click(nav('Runs'), after=.6); f.click('tr:has-text("run_1216") a', after=1.6)
    f.mark('analytics'); f.click(nav('Analytics'), after=1.0); b = f.box('.trend svg'); f.to(b['x'] + b['width'] * .45, b['y'] + 90, .6); f.to(b['x'] + b['width'] * .8, b['y'] + 90, 1.0); f.hold(.4)
    f.mark('advice and operator'); f.click(nav('Advice'), after=1.6); f.click(nav('Operator'), after=1.4)
    f.mark('error and retry'); f.click('.rail-foot .btn', after=.5); f.click('dialog button:has-text("Error")', after=.5); f.click('dialog button[aria-label="Close"]', after=1.0); f.click('.rail-foot .btn', after=.4); f.click('dialog button:has-text("Normal")', after=.4); f.click('dialog button[aria-label="Close"]', after=.8)
    f.mark('back to dashboard'); f.click('.rail-foot .icon-btn', after=.4); f.click(nav('Dashboard'), after=1.0); f.scroll(560, 1.1); f.hold(1.8)
with sync_playwright() as p:
    b = p.chromium.launch(); c = b.new_context(viewport={'width': 1600, 'height': 900}, device_scale_factor=1.2); pg = c.new_page()
    pg.on('pageerror', lambda e: print('PAGE ERROR', e)); pg.on('console', lambda m: m.type == 'error' and print('CONSOLE', m.text[:200]))
    pg.clock.install(time=1_766_413_200); pg.add_init_script("localStorage.setItem('orw-theme',localStorage.getItem('orw-theme')||'dark');const o=scrollTo;window.scrollTo=(a,b)=>typeof a==='object'?o({...a,behavior:'instant'}):o(a,b)")
    pg.goto('http://localhost:4173/#/'); pg.clock.pause_at(1_766_413_202); pg.clock.run_for(600); pg.wait_for_selector('.census'); pg.evaluate('document.fonts.ready'); pg.wait_for_timeout(600); pg.evaluate(CURSOR)
    ff = None if DRY else subprocess.Popen(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', str(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', OUT], stdin=subprocess.PIPE)
    t = time.time(); f = Film(pg, ff.stdin if ff else None)
    try: story(f)
    finally:
        pg.screenshot(path=OUT + '.last.png'); print(f'{f.n} frames, {f.n / FPS:.1f}s of film, {time.time() - t:.0f}s of work')
        if ff: ff.stdin.close(); ff.wait()
    b.close()
