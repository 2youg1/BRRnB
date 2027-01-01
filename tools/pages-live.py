import os
import shutil
import sys
import time
from pathlib import Path
from playwright.sync_api import TimeoutError as BrowserTimeout, sync_playwright


url, tag = sys.argv[1:]


def check(browser):
    page = browser.new_page(viewport={"width": 1280, "height": 800}, reduced_motion="reduce")
    try:
        page.add_init_script("""localStorage.setItem('shangnanze.2030.pref.1',JSON.stringify({sound:false,still:true}))""")
        response = page.goto(url, wait_until="domcontentloaded", timeout=20000)
        if not response or not response.ok:
            return False
        page.wait_for_selector('[data-go="start"]', timeout=20000)
        source = page.locator('link[rel="alternate"]').get_attribute("href", timeout=3000)
        if not source or not source.endswith('/releases/tag/' + tag):
            return False
        badge = page.locator('.mh-version strong')
        if tag != 'v0.2.2' or badge.count():
            if badge.inner_text(timeout=3000) != tag or not badge.is_visible():
                return False
            print('Public title version', badge.inner_text(), page.url, flush=True)
            assert page.locator('.mh-latest').is_hidden()
            page.locator('.mh-version').click()
            page.wait_for_function('''() => !['检查中…', '当前版本'].includes(
              document.querySelector('.mh-version [role=status]').textContent
            ) || !document.querySelector('.mh-latest').hidden''', timeout=12000)
            print('Release check', page.locator('.mh-project').inner_text(), flush=True)
        page.evaluate("document.fonts.ready")
        page.mouse.move(0, 0)
        page.screenshot(path="title.png")
        return True
    except BrowserTimeout:
        return False
    finally:
        page.context.close()


with sync_playwright() as playwright:
    chrome = os.getenv('CHROMIUM') or (None if Path(playwright.chromium.executable_path).is_file() else shutil.which('chromium'))
    browser = playwright.chromium.launch(executable_path=chrome)
    for attempt in range(5):
        if check(browser):
            break
        if attempt < 4:
            time.sleep(15)
    else:
        raise RuntimeError(f"{url} did not display {tag}")
    browser.close()
