#!/usr/bin/env python3
"""Render the 3D icon set to looping WebP sprite strips.
setup:  npm i three@0.170   (in this folder), pip install playwright pillow numpy
usage:  python3 render_icons.py OUT_DIR [only=name,name] [--stills]
Each icon is auto-fitted so no loop frame leaves 42% of the frame radius.
<name>-dark.webp = white icon for dark mode, <name>-light.webp = black icon for light mode. 30 frames, 168px, one row."""
import base64, functools, http.server, io, os, sys, threading
import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright
FIT, F, PX = .42, 30, 168
# Render static artwork into the supplied output folder using a temporary localhost server. No application or CRM connection is needed.
here = os.path.dirname(os.path.abspath(__file__)); out = os.path.abspath(sys.argv[1]); os.makedirs(out, exist_ok=True)
args = [a for a in sys.argv[2:] if a != '--stills']; stills = '--stills' in sys.argv
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(http.server.SimpleHTTPRequestHandler, directory=here))
srv.RequestHandlerClass.log_message = lambda *a: None
threading.Thread(target=srv.serve_forever, daemon=True).start()
img = lambda d: Image.open(io.BytesIO(base64.b64decode(d.split(',')[1]))).convert('RGBA')
def rad(im):
    a = np.asarray(im.getchannel('A')); y, x = np.nonzero(a > 10)
    return float(np.hypot(x - a.shape[1] / 2, y - a.shape[0] / 2).max()) if len(x) else 0
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(); pg.on('pageerror', lambda e: print('ERR', e)); pg.goto(f'http://127.0.0.1:{srv.server_port}/icons3d.html'); pg.wait_for_function('!!window.renderIcon', timeout=60000)
    R = lambda n, s, f, m, sc: img(pg.evaluate(f'renderIcon("{n}",{s},{f},{F},"{m}",{sc})'))
    for n in (args[0].split(',') if args else pg.evaluate('window.__icons')):
        # Fit every frame inside the same icon bounds to avoid a size jump during animation.
        sc = .9 * FIT * 128 / max(rad(R(n, 128, f, 'white', .9)) for f in range(0, F, 3))
        for m, t in (('white', 'dark'), ('black', 'light')):
            fr = [0, 10, 20] if stills else range(F)
            strip = Image.new('RGBA', (PX * len(fr), PX))
            for i, f in enumerate(fr): strip.paste(R(n, PX * 2, f, m, sc).resize((PX, PX), Image.LANCZOS), (i * PX, 0))
            strip.save(f'{out}/{n}-{t}.webp', quality=82, alpha_quality=90, method=5)
        print(n, round(sc, 3), flush=True)
    b.close()
