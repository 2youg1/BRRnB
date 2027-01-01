import functools
import http.server
import json
import os
import shutil
import sys
import threading
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright


site = Path(sys.argv[1]).resolve()
key = "shangnanze.2030.game.2"
hits = []
failures = []


class Handler(http.server.SimpleHTTPRequestHandler):
    def log_request(self, code="-", size="-"):
        path = urlsplit(self.path).path
        hits.append(path)
        if int(code) >= 400:
            failures.append((path, code))


def press(page, *steps):
    for step in steps:
        page.locator(f'button[data-go="{step}"]:visible:not([inert] *)').first.click()


def exercise(browser, url):
    page = browser.new_page(viewport={"width": 1280, "height": 800})
    page.on("pageerror", lambda error: failures.append(str(error)))
    page.add_init_script("""localStorage.setItem('shangnanze.2030.pref.1',JSON.stringify({sound:false,still:true}))""")
    page.goto(url)
    page.wait_for_selector('[data-go="start"]')
    assert page.evaluate("typeof W === 'undefined' && typeof Slot === 'undefined' && !window.drivingInput")
    assert page.evaluate("navigator.serviceWorker.ready.then(r => r.scope)") == url
    page.evaluate("document.fonts.ready")
    page.wait_for_function("""async () => {
        const c = await caches.open('brrnb:' + location.href)
        const paths = (await c.keys()).map(r => new URL(r.url).pathname)
        return ['game.js','game.css','art/title.webp'].every(x => paths.includes(location.pathname + x))
    }""")
    page.wait_for_timeout(1200)
    assert not any(p.endswith((".mp3", ".png", "vehicle.js")) for p in hits), hits
    assert all(p.startswith('/BRRnB/') for p in hits)
    print("Cold title requests", len(hits), "bytes", sum((site.parent / p[1:]).stat().st_size for p in hits if p.endswith((".js", ".css", ".woff2", ".webp"))))
    hits.clear()
    page.reload()
    page.wait_for_selector('[data-go="start"]')
    page.evaluate("document.fonts.ready")
    assert '/BRRnB/' in hits and not any(p.endswith(('game.js', '.css', '.woff2', 'title.webp')) for p in hits), hits
    print("Repeat title requests", hits)
    press(page, 'start')
    page.locator('#start-seed').fill('BRR-0-2030')
    press(page, 'begin', 'opening:skip', 'leave', 'yes', 'opening:skip')
    state = page.evaluate("key => localStorage.getItem(key)", key)
    assert json.loads(state)['seed'] == 2030
    assert not any(p.endswith((".mp3", "vehicle.js")) for p in hits), hits
    page.keyboard.press('c')
    page.wait_for_selector('[data-vehicle] canvas')
    assert '/BRRnB/vehicle.js' in hits
    page.evaluate("caches.delete('brrnb:' + location.href)")
    page.reload()
    press(page, 'continue')
    assert page.evaluate("key => localStorage.getItem(key)", key) == state
    press(page, 'nav:settings')
    with page.expect_download() as download:
        press(page, 'export')
    assert json.loads(download.value.path().read_text(encoding='utf-8')) == json.loads(state)
    page.context.close()
    page = browser.new_page(service_workers='block', viewport={"width": 360, "height": 740}, reduced_motion="reduce")
    page.goto(url)
    page.wait_for_selector('[data-go="start"]')
    press(page, 'nav:settings', 'large')
    assert page.locator('[data-go="import"]').is_visible()
    page.context.close()
    assert not failures, failures
    print("Pages cache, lazy vehicle, local save, backup and worker fallback passed")


assert site.name == 'BRRnB'
assert all((site / name).is_file() for name in ('index.html', 'LICENSE.txt', 'NOTICE.txt', 'licenses/babylonjs.txt'))
handler = functools.partial(Handler, directory=str(site.parent))
with http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as playwright:
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        chrome = os.getenv('CHROMIUM') or (None if Path(playwright.chromium.executable_path).is_file() else shutil.which('chromium'))
        browser = playwright.chromium.launch(executable_path=chrome)
        exercise(browser, f'http://127.0.0.1:{server.server_port}/BRRnB/')
        browser.close()
    finally:
        server.shutdown()
