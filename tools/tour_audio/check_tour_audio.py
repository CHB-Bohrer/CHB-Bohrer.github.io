"""Open a tour in headless Chrome and confirm that every sentence has a matching recorded clip that loads.

    python tools/tour_audio/check_tour_audio.py <tour folder>      (needs: pip install playwright; CHROMIUM_PATH or playwright's Chromium)
"""
import functools
import http.server
import os
import pathlib
import sys
import threading

from playwright.sync_api import sync_playwright

tour = pathlib.Path(sys.argv[1]).resolve()


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a, **k):
        pass


handler = functools.partial(Quiet, directory=str(tour))
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None)
    pg = b.new_page()
    errors = []
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.goto(f"http://127.0.0.1:{srv.server_address[1]}/index.html", wait_until="load")
    pg.wait_for_timeout(2500)
    res = pg.evaluate("""async () => {
        const beats = T.scenes.flatMap(s => s.beats.map((b, i) => ({key: s.id + ':' + i, text: b.s})));
        const files = beats.map(b => clipFor(b.key, b.text));
        const missing = beats.filter((b, i) => !files[i]).map(b => b.key);
        const load = (f) => new Promise((res) => { const a = new Audio(); a.preload = 'auto';
            a.oncanplaythrough = () => res(a.duration); a.onerror = () => res(-1); a.src = f; setTimeout(() => res(-2), 8000); });
        const durs = [];
        for (const f of files) durs.push(f ? await load(f) : 0);
        const sel = document.querySelector('select.voice') || document.querySelector('select');
        const first = [...document.querySelectorAll('select')].map(s => s.options[0] && s.options[0].textContent.trim());
        return {sentences: beats.length, clips: Object.keys(window.CLIPS || {}).length, missing, bad: durs.filter(d => d < 0).length,
                minutes: durs.reduce((a, d) => a + Math.max(d, 0), 0) / 60, useClips: T.useClips, selected: sel && sel.selectedOptions[0] && sel.selectedOptions[0].textContent.trim(), first};
    }""")
    b.close()
srv.shutdown()
print(res)
ok = res["sentences"] == res["clips"] and not res["missing"] and res["bad"] == 0 and res["useClips"] and not errors
print("page errors:", errors or "none")
print("PASS" if ok else "FAIL")
sys.exit(0 if ok else 1)
