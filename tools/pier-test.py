import runpy
from pathlib import Path

root = Path(__file__).resolve().parents[1]
web = runpy.run_path(str(root / "tools" / "web-test.py"))
Game, check = web["Game"], web["check"]


def snap(g, name):
    p = g.page
    if name in ("order", "tip", "wet"):
        p.wait_for_timeout(640)
    g.layout()
    assert p.locator(".stage.tavern").bounding_box() == dict(x=0, y=0, **p.viewport_size)
    assert not p.locator("#world").is_visible()
    p.screenshot(path=root / "local" / ("bar-" + name + ".png"))


def center(node):
    r = node.bounding_box()
    return r["x"] + r["width"]/2, r["y"] + r["height"]/2


def drag(p, source, dest):
    p.mouse.move(*center(source))
    p.mouse.down()
    p.mouse.move(*center(dest), steps=6)
    p.mouse.up()


def pier(browser, url, _):
    g = Game(browser, url, 1280, 800, True)
    p, go = g.page, g.go
    p.set_default_timeout(6500)
    g.fixture(18, 2)
    go("nav:area:2", "nav:laundry", "close", "nav:settings", "still", "close", "nav:area:2", "nav:bar")
    p.wait_for_function("getComputedStyle(document.querySelector('.br-door')).visibility==='hidden'")
    snap(g, "pier")
    start = g.data()
    go("bar:take", "yes")
    assert g.data()["barShift"]["steps"] == []
    snap(g, "order")
    go("barview:pick:gin")
    before = g.data()
    p.locator(".br-hand").hover()
    p.mouse.down()
    p.wait_for_selector(".br-jet")
    web["freeze_and_return"](p)
    p.mouse.up()
    assert not p.locator(".br-jet").count() and g.data() == before
    p.locator(".br-hand").hover()
    p.mouse.down()
    p.wait_for_selector(".br-jet")
    p.evaluate("""() => {
        Object.defineProperty(document, 'hidden', {configurable:true, value:true})
        document.dispatchEvent(new Event('visibilitychange'))
        delete document.hidden
        document.dispatchEvent(new Event('visibilitychange'))
    }""")
    p.mouse.up()
    assert not p.locator(".br-jet").count() and g.data() == before
    p.locator(".br-hand").focus()
    p.keyboard.down("Space")
    p.wait_for_selector(".br-jet")
    p.keyboard.up("Space")
    assert g.data()["barShift"]["steps"][-1][0] == "gauge"
    go("bar:adjust")
    stocked = g.data()
    p.mouse.move(*center(g.button("barview:pick:gin")))
    p.mouse.down()
    p.mouse.move(4, 5, steps=4)
    p.mouse.up()
    assert stocked == g.data() and not p.locator(".br-jet").count()
    p.mouse.move(*center(g.button("barview:pick:gin")))
    p.mouse.down()
    p.mouse.move(*center(p.locator(".br-jig")), steps=8)
    p.wait_for_selector(".br-jet")
    p.wait_for_timeout(400)
    snap(g, "flow")
    p.wait_for_function("document.querySelector('.br-call').innerText.includes('溢')")
    p.mouse.up()
    assert g.data()["barShift"]["steps"][-1] == ["spill", "gin.60"]
    snap(g, "sleeve")
    go("bar:wipe")
    measured = g.data()
    g.reload()
    assert g.data() == measured
    drag(p, p.locator(".br-jig"), p.locator(".br-beaker"))
    go("barview:pick:dry")
    g.button("bar:gauge:dry.5").focus()
    p.keyboard.press("ArrowRight")
    p.keyboard.press("Enter")
    assert g.data()["barShift"]["steps"][-1] == ["gauge", "dry.10"]
    go("bar:pour:dry.10", "barview:tool:stir")
    drag(p, g.button("bar:ice:stir.chips"), p.locator(".br-filter"))
    assert "换冰" in p.locator(".br-call").inner_text()
    go("bar:ice:stir.block")
    x, y = center(p.locator(".br-bigtool"))
    p.mouse.move(x, y)
    p.mouse.down()
    for dx, dy in [(42, 35), (0, 70), (-42, 35), (0, 0)]:
        p.mouse.move(x+dx, y+dy, steps=4)
    p.mouse.up()
    assert g.data()["barShift"]["steps"][-1] == ["turn", "stir.2"]
    pending = g.data()
    go("escape", "close")
    assert g.data() == pending
    g.reload()
    assert g.data() == pending and "2 / 4" in p.locator(".br-needle").inner_text()
    go("bar:turn:stir.2", "bar:mix:stir")
    drag(p, g.button("bar:dress:lime"), p.locator(".br-showdrink"))
    assert "换成橄榄" in p.locator(".br-call").inner_text()
    snap(g, "rim")
    go("bar:dress:olive")
    drag(p, p.locator(".br-transfer"), p.locator(".br-pad"))
    assert "滑远" in p.locator(".br-call").inner_text()
    snap(g, "wet")
    go("bar:prepare:towel")
    drag(p, p.locator(".br-transfer"), p.locator(".br-pad"))
    assert "barShift" not in g.data()
    assert g.data()["l"]["cash"] == start["l"]["cash"]+1100
    snap(g, "tip")
    go("bar:take", "yes", "bar:suggest:manhattan", "barview:pick:rye", "bar:gauge:rye.50", "bar:pour:rye.50",
       "barview:tool:stir", "bar:ice:stir.block", "bar:turn:stir.2", "bar:turn:stir.1", "bar:mix:stir")
    snap(g, "short")
    go("bar:lift")
    assert "50 / 50 ml" in p.locator(".br-ticket").inner_text()
    go("bar:quit", "yes", "close", "nav:area:2", "nav:laundry")
    assert p.locator(".stage.laundry").count()
    assert g.data()["l"]["cash"] == start["l"]["cash"] + 1100
    g.close()
    print("桥洞酒吧从洗衣房来回、冻结、溢杯、擦拭、实物拖动、换冰、续档、递交、返工通过", flush=True)


def roof(browser, url, _):
    g = Game(browser, url, 320, 568, touch=True)
    p = g.page
    p.set_default_timeout(5600)
    p.emulate_media(reduced_motion="reduce")
    g.fixture(18, 3)

    def tap(*keys):
        for key in keys:
            g.button(key).tap()
        g.layout()

    tap("nav:settings", "large", "close", "nav:area:3", "nav:bar")
    snap(g, "320")
    start = g.data()
    tap("bar:take", "yes")
    snap(g, "320-work")
    for k, n in [("rum", "60"), ("lime", "20"), ("sugar", "2")]:
        v = k + "." + n
        tap("barview:pick:"+k, "bar:gauge:"+v, "bar:pour:"+v)
    tap("barview:tool:shake")
    ice = "chips" if "碎冰" in p.locator(".br-call").inner_text() else "block"
    tap("bar:ice:shake."+ice, "bar:turn:shake.2")
    snap(g, "320-shake")
    tap("bar:turn:shake.2", "bar:turn:shake.1", "bar:mix:shake", "bar:dress:lime")
    assert not p.locator(".br-stage").evaluate("el=>el.getAnimations({subtree:true}).length")
    slide = g.data()
    g.reload()
    assert g.data() == slide
    snap(g, "320-ring")
    p.locator(".br-pad").tap()
    assert g.data()["l"]["cash"] == start["l"]["cash"]
    tap("bar:prepare:screen")
    p.locator(".br-pad").tap()
    assert g.data()["l"]["cash"] == start["l"]["cash"]+1100
    assert "barShift" not in g.data()
    snap(g, "320-result")
    tap("bar:soft", "yes", "bar:watch:twist", "barview:nose")
    snap(g, "320-guest")
    tap("bar:sip", "yes", "bar:return", "yes")
    assert g.data()["metabolism"]["dose"] == 0
    assert g.data()["l"]["cash"] == start["l"]["cash"]-700
    tap("close")
    assert not p.locator(".br-stage").count()
    g.close()
    print("楼顶酒吧 320 大字触屏、减动静音、五拍、挡风转盘、无酒精试饮与离店通过", flush=True)


if __name__ == "__main__":
    check(pier, roof, history=True)
