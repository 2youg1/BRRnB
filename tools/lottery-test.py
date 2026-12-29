from pathlib import Path
import os
import runpy

web = runpy.run_path(str(Path(__file__).with_name("web-test.py")))
Game = web["Game"]
stage = runpy.run_path(str(Path(__file__).with_name("stage-test.py")))
directory = os.environ.get("LOTTERY_SHOTS")


def obj(g, name):
    return g.page.locator(f'[data-lo="{name}"]')


def xy(el, u=0.5, v=0.5):
    box = el.bounding_box()
    assert box, el
    return box["x"] + u * box["width"], box["y"] + v * box["height"]


def point(g, name):
    return xy(obj(g, name))


def snap(g, name):
    stage["full"](g, "lottery")
    if directory:
        print(name, g.page.locator(".lo-room output").inner_text(), flush=True)
        g.page.mouse.move(2, 2)
        g.page.wait_for_timeout(250)
        g.page.screenshot(path=Path(directory) / (name + ".png"))


def drag(g, a, b):
    mouse = g.page.mouse
    x, y = point(g, a)
    mouse.move(x, y)
    mouse.down()
    mouse.move(*(point(g, b) if isinstance(b, str) else (x, y + b)), steps=5)
    mouse.up()
    assert not g.errors, g.errors


def scrape(g, end=0.97):
    p = g.page
    foil = obj(g, "foil")
    p.mouse.move(*xy(foil, 0.02))
    p.mouse.down()
    p.mouse.move(*xy(foil, end), steps=12)
    p.mouse.up()
    assert not g.errors, g.errors


def read(g):
    target = obj(g, "ticket").get_attribute("aria-label").split(" ")[1]
    for i in range(3):
        if obj(g, "mark" + str(i)).get_attribute("aria-label") == "圈 " + target:
            return i
    return 3


def main(browser, url, _):
    g = Game(browser, url, 1280, 720)
    p, go = g.page, g.go
    p.set_default_timeout(12000)
    g.fixture(12, 4)
    initial = g.data()
    go("nav:settings", "still", "close")
    go("nav:area:4", "site:3", "nav:lottery")
    snap(g, "entry")
    assert not p.locator('[data-go^="scratch:"]').count()
    obj(g, "bird").click()
    obj(g, "clerk").click()
    assert g.data() == initial
    obj(g, "old").click()
    snap(g, "recipe")
    obj(g, "close").click()
    obj(g, "choose1").click()
    snap(g, "pay")
    drag(g, "twenty", -38)
    assert g.data()["l"] == initial["l"]
    assert p.locator(".lo-warn").count()
    drag(g, "twenty", "reader")
    snap(g, "feed")
    assert g.data()["l"]["cash"] == initial["l"]["cash"] - 1000
    assert not p.locator(".hud").is_visible()
    assert g.data()["lottery"]["open"]["change"] == 10
    obj(g, "change").click()
    drag(g, "spread", 40)
    snap(g, "table")
    drag(g, "ticket", "lamp")
    snap(g, "light")
    obj(g, "coin").click()
    scrape(g, 0.45)
    snap(g, "half")
    half = g.data()
    assert any(half["lottery"]["open"]["mask"])
    assert not obj(g, "mark0").count()
    go("escape")
    assert p.locator("#panels.resting .deck-settings").count()
    go("close")
    assert g.data() == half
    g.reload()
    stage["full"](g, "lottery")
    assert g.data() == half
    obj(g, "pocket").click()
    tucked = g.data()
    assert tucked["lottery"] == half["lottery"] and not tucked.get("lotteryShift")
    go("site:3")
    assert g.button("nav:salvage").count() and g.button("nav:lottery").count()
    go("nav:salvage")
    stage["full"](g, "salvage")
    go("close", "nav:area:4", "site:3", "nav:lottery")
    assert g.data() == tucked
    obj(g, "unclip").click()
    g.reload()
    assert g.data()["lottery"] == tucked["lottery"]
    assert g.data()["l"] == tucked["l"]
    scrape(g)
    snap(g, "open")
    answer = read(g)
    obj(g, "mark" + str((answer + 1) % 4)).click()
    wrong = g.data()
    drag(g, "ticket", "slot")
    snap(g, "wrong")
    assert g.data() == wrong and p.locator(".lo-warn").count()
    obj(g, "mark" + str(answer)).click()
    drag(g, "ticket", "slot")
    snap(g, "stub")
    result = g.data()
    assert result["t"] == initial["t"] + 540
    assert not result["lottery"].get("open")
    assert result["l"]["cash"] == initial["l"]["cash"] - 1000
    g.reload()
    assert g.data() == result
    stage["full"](g, "lottery")
    drag(g, "stub", 28)
    assert g.button("nav:lottery").count()
    go("nav:laundry", "close", "nav:area:4", "nav:lottery")
    obj(g, "book").click()
    snap(g, "book")
    obj(g, "copy").click()
    assert "已核" in p.locator(".lo-hot").inner_text()
    assert g.data()["l"] == result["l"]
    obj(g, "close").click()
    go("close")
    assert p.locator("#world").is_visible()
    g.close()


def touch_drag(g, start, end, cancel=False):
    session = g.page.context.new_cdp_session(g.page)
    try:
        for i in range(9):
            pt = {
                "x": start[0] + (end[0] - start[0]) * i / 8,
                "y": start[1] + (end[1] - start[1]) * i / 8,
            }
            session.send(
                "Input.dispatchTouchEvent",
                {"type": "touchMove" if i else "touchStart", "touchPoints": [pt]},
            )
        session.send(
            "Input.dispatchTouchEvent",
            {"type": "touchCancel" if cancel else "touchEnd", "touchPoints": []},
        )
    finally:
        session.detach()


def mobile(browser, url, _):
    g = Game(browser, url, 320, 568, touch=True)
    p = g.page
    p.set_default_timeout(10000)
    p.emulate_media(reduced_motion="reduce")
    g.fixture(18, 4)
    g.go("nav:settings", "large", "close", "nav:area:4", "site:3", "nav:lottery")
    assert p.locator("body.large").count()
    snap(g, "narrow")
    obj(g, "choose4").tap()
    snap(g, "small-pay")
    before = g.data()
    touch_drag(g, point(g, "mobile"), point(g, "reader"), True)
    assert g.data() == before
    touch_drag(g, point(g, "mobile"), point(g, "reader"))
    snap(g, "small-feed")
    obj(g, "spread").tap()
    snap(g, "small-ticket")
    obj(g, "key").tap()
    obj(g, "lamp").tap()
    foil = obj(g, "foil")
    touch_drag(g, xy(foil, 0.98), xy(foil, 0.02))
    snap(g, "small-open")
    obj(g, "mark" + str(read(g))).tap()
    obj(g, "slot").tap()
    snap(g, "small-stub")
    obj(g, "stub").tap()
    assert g.data()["lottery"]["tickets"] == "2"
    assert not g.data().get("lotteryShift")
    assert g.button("nav:lottery").count()
    g.close()


def keyboard(browser, url, _):
    g = Game(browser, url, 1024, 768)
    p = g.page
    p.set_default_timeout(10000)
    g.fixture(15, 4)
    g.go("nav:area:4", "nav:lottery")

    def press(name):
        obj(g, name).press("Enter")
        assert not g.errors, g.errors

    press("choose5")
    press("mobile")
    press("reader")
    press("spread")
    press("coin")
    p.keyboard.press("ArrowLeft")
    for i in range(10):
        if not obj(g, "foil").count():
            break
        p.keyboard.press("Space")
        assert not g.errors, g.errors
    snap(g, "keyboard")
    assert p.locator("[data-lo=mark0]:focus").count()
    press("mark" + str(read(g)))
    press("slot")
    press("stub")
    assert not g.data().get("lotteryShift")
    g.close()


def freeze(browser, url, _):
    g = Game(browser, url, 1280, 800, sound=True)
    p = g.page
    p.set_default_timeout(12000)
    p.evaluate(
        """key=>{
       const s=W.step(W.create(9),'leave').s
       s.loc=4
       s.t=18*W.H+51*60
       if(!W.validSave(s))throw Error('窗口存档无效')
       localStorage.setItem(key,JSON.stringify(s))
    }""",
        web["save_key"],
    )
    g.reload()
    g.go("nav:area:4", "nav:lottery", "lottery:choose:3")
    before = g.data()
    p.mouse.move(*point(g, "mobile"))
    p.mouse.down()
    p.mouse.move(*point(g, "reader"), steps=5)
    web["freeze_and_return"](p)
    p.mouse.up()
    assert g.data() == before
    g.reload()
    assert g.data() == before
    drag(g, "mobile", "reader")
    assert g.data()["l"]["cash"] == before["l"]["cash"] - 2000
    obj(g, "spread").click()
    obj(g, "coin").click()
    foil = obj(g, "foil")
    p.mouse.move(*xy(foil, 0.02))
    p.mouse.down()
    p.mouse.move(*xy(foil, 0.62), steps=6)
    if directory:
        p.screenshot(path=Path(directory) / "hand.png")
    p.mouse.move(*xy(foil, 0.98), steps=4)
    p.mouse.up()
    index = read(g)
    assert index != 3
    drag(g, "pencil", "mark" + str(index))
    obj(g, "slot").click()
    snap(g, "evening")
    result = g.data()
    assert result["t"] == 19 * 3600
    assert result["l"]["cash"] == before["l"]["cash"] + 3000
    assert result["l"]["notes"] == before["l"]["notes"] + 5000
    obj(g, "stub").click()
    g.go("nav:lottery")
    obj(g, "choose0").click()
    snap(g, "shutter")
    assert p.locator(".lo-warn").count()
    assert not g.data().get("lotteryShift")
    assert g.data()["l"] == result["l"]
    g.close()


if __name__ == "__main__":
    web["check"](main, mobile, keyboard, freeze, history=True)
