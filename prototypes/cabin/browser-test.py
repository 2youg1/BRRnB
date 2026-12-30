import functools
import http.server
import shutil
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright


def check(browser, base):
    errors = []
    shop = browser.new_page()
    shop.goto(base + "/dist/web/index.html")
    shop.wait_for_function("window.Aisle && window.Provisions && window.W")
    shop.wait_for_selector("#art .film-art", timeout=45000)
    shop.locator('[data-go="nav:settings"]').click()
    shop.locator('[data-film="night"]').evaluate("e=>{e.value=65;e.dispatchEvent(new Event('input',{bubbles:true}))}")
    assert shop.locator(".cd-film output").last.inner_text()=="65%"
    shop.locator('[data-go="neutral"]').click()
    shop.wait_for_selector("#art .film-art", state="detached")
    shop.reload()
    shop.wait_for_function("window.FilmScene && FilmScene.prefs.night===65")
    page = browser.new_page(viewport={"width": 1200, "height": 820}, reduced_motion="reduce")
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.goto(base + "/prototypes/cabin/winter.html")
    ready = "document.querySelector('#boot').hidden"
    page.wait_for_function(ready, timeout=60000)

    def button(key):
        return page.locator('[data-do="' + key + '"]').first

    def act(*keys):
        for key in keys:
            control = button(key)
            assert control.is_enabled(), (key, page.locator("#caption").inner_text())
            control.evaluate("b=>b.click()")

    def same(key, product):
        actual = button(key).locator("img").get_attribute("src")
        assert actual in shop.evaluate("id=>Aisle.art(Provisions.item(id),true)", product), product

    page.locator("#build").click()
    same("new-cell", "d17")
    same("new-strip", "d91")
    act("tab-daily")
    same("new-flask", "d10")
    same("new-mug", "d32")
    act("tab-goods")
    for product in ["d76", "d77"] + ["d" + str(i) for i in range(92, 102)]:
        same("info-" + product, product)
    shop.close()
    act("tab-parts", "new-cell", "apply", "new-strip")
    page.keyboard.press("ArrowUp")
    for _ in range(22):
        page.keyboard.press("ArrowRight")
    assert "10 厘米" in page.locator("#caption").inner_text()
    assert button("apply").is_disabled()
    act("tug")
    assert button("apply").is_disabled()
    for _ in range(4):
        page.keyboard.press("ArrowLeft")
    act("apply")
    assert "×0" in button("new-strip").inner_text()
    act("undo", "new-mat", "apply", "new-bin", "apply", "tab-cargo")
    assert "0 / 4" in page.locator("#measure").inner_text()
    act("preview", "stow", "load")
    page.reload()
    page.wait_for_function(ready, timeout=60000)
    page.locator("#build").click()
    act("unload", "restore", "face-L", "new-fan", "apply", "new-vent", "apply")
    act("tab-links", "wire-duct", "fix-cloth")
    assert button("apply").is_disabled() and "粗管" in page.locator("#caption").inner_text()
    act("fix-clamp", "apply")
    page.set_viewport_size({"width": 320, "height": 568})
    act("tab-parts")
    assert page.locator("#desk").evaluate("e => e.scrollWidth <= e.clientWidth + 1")
    assert page.locator("#faces").bounding_box()["x"] + page.locator("#faces").bounding_box()["width"] <= 321
    page.set_viewport_size({"width": 1140, "height": 750})
    act("reset", "reset", "full", "new-mat", "apply", "new-bin")
    page.locator("#view").focus()
    for _ in range(33):
        page.keyboard.press("ArrowLeft")
    for _ in range(3):
        page.keyboard.press("ArrowDown")
    act("apply", "tab-daily", "new-flask", "apply", "new-mug", "apply", "new-boots", "apply")
    act("drink-fill")
    assert "250 ml" in page.locator("#desk").inner_text()
    act("tab-cargo", "preview")
    assert "还有水" in page.locator("#caption").inner_text()
    act("undo", "tab-rest", "sleep")
    page.locator("#pillow").evaluate("e=>e.click()")
    page.locator("#tea").evaluate("e=>e.click()")
    assert "250 ml" in page.locator("#daily-info").inner_text()

    def time(value):
        page.locator("#hour").evaluate("(e,v)=>{e.value=v;e.dispatchEvent(new Event('input'))}", value)

    time(5)
    page.locator("#tea").evaluate("e=>e.click()")
    assert "125 ml" in page.locator("#daily-info").inner_text()
    page.locator("#toggle").evaluate("e=>e.click()")
    assert "关尾门" in page.locator("#toggle").inner_text()
    time(0)
    assert "250 ml" in page.locator("#daily-info").inner_text()
    assert "贴边全开" in page.locator("#toggle").inner_text()
    time(5)
    assert "125 ml" in page.locator("#daily-info").inner_text()
    assert "关尾门" in page.locator("#toggle").inner_text()
    page.locator("#film-switch").click()
    assert page.locator("#film-time").inner_text() == "22:25"
    page.locator("#film-hour").evaluate("e=>{e.value=720;e.dispatchEvent(new Event('input',{bubbles:true}))}")
    assert not page.locator("#film-follow").is_checked()
    assert page.locator("#film-time").inner_text() == "12:00"
    assert page.locator("#hour").input_value() == "5"
    page.locator("#film-follow").check()
    time(96)
    page.wait_for_function("document.querySelector('#film-time').textContent==='06:00'")
    key = "brrnb.cabin.lab.4"
    before = page.evaluate("key => localStorage.getItem(key)", key)
    assert before
    page.goto(base + "/prototypes/cabin/winter.html#overnight")
    page.reload()
    page.wait_for_function(ready, timeout=60000)
    assert page.locator("header h1").inner_text() == "改装短厢"
    assert "22:00" in page.locator("#night-info").inner_text()
    page.locator("#build").click()
    act("reset", "reset")
    assert page.evaluate("key => localStorage.getItem(key)", key) == before
    assert not errors, errors
    page.close()


if __name__ == "__main__":
    folder = Path(__file__).resolve().parents[2]
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(folder))
    flags = ["--enable-unsafe-webgpu", "--enable-unsafe-swiftshader", "--enable-features=Vulkan",
             "--use-angle=swiftshader", "--use-vulkan=swiftshader"]
    with http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(executable_path=shutil.which("chromium"), args=flags)
                check(browser, "http://127.0.0.1:" + str(server.server_port))
                browser.close()
                print("货架与背包 16 个商品图标、线长、回弹、拆装、装车、重载、风管、热水、开门回放和窄屏检查通过")
        finally:
            server.shutdown()
