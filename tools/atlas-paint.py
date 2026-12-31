import base64
from art_module import mount
from pathlib import Path
from shutil import which
from playwright.sync_api import sync_playwright

repo = Path(__file__).resolve().parents[1]
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=which('chromium'))
    page = browser.new_page()
    mount(page, 'atlas-art')
    page.add_script_tag(path=repo / 'tools/atlas-paint.js')
    url = page.evaluate('''() => {
        const canvas = document.createElement("canvas")
        drawAtlas(canvas)
        return canvas.toDataURL("image/png")
    }''')
    (repo / 'game/art/atlas.png').write_bytes(base64.b64decode(url.split(',')[1]))
    browser.close()
