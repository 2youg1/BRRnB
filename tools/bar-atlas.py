import shutil
import subprocess
from pathlib import Path

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]


def render():
    with sync_playwright() as driver:
        browser = driver.chromium.launch(executable_path=shutil.which("chromium"), args=["--no-sandbox"])
        page = browser.new_page(viewport={"width": 2400, "height": 1008})
        for place in ("pier", "roof"):
            svg = subprocess.check_output(["bun", "tools/bar-poses.js", place], cwd=ROOT, text=True)
            page.set_content('<body style="margin:0">' + svg + "</body>")
            page.screenshot(path=ROOT / "game" / "art" / f"bar-shake-{place}.png", omit_background=True)
        browser.close()


if __name__ == "__main__":
    render()
