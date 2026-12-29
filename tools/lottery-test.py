from pathlib import Path
import os
import runpy

web = runpy.run_path(str(Path(__file__).with_name("web-test.py")))
Game = web["Game"]
stage = runpy.run_path(str(Path(__file__).with_name("stage-test.py")))
directory = os.environ.get("LOTTERY_SHOTS")


def obj(g, name):
    return g.page.locator(f'[data-lo="{name}"]')


def xy(el, u=.5, v=.5):
    box = el.bounding_box()
    assert box, el
    return box["x"]+u*box["width"], box["y"]+v*box["height"]


def point(g, name):
    return xy(obj(g, name))


def snap(g, name):
    stage["full"](g, "lottery")
    if directory:
        print(name, g.page.locator(".lo-room output").inner_text(), flush=True)
        g.page.mouse.move(2, 2)
        g.page.wait_for_timeout(250)
        g.page.screenshot(path=Path(directory) / (name+".png"))


def drag(g, a, b):
    mouse = g.page.mouse
    x, y = point(g, a)
    mouse.move(x, y)
    mouse.down()
    mouse.move(*(point(g, b) if isinstance(b, str) else (x, y+b)), steps=5)
    mouse.up()
    assert not g.errors, g.errors


def scrape(g, end=.97):
    p = g.page
    foil = obj(g, "foil")
    p.mouse.move(*xy(foil, .02))
    p.mouse.down()
    p.mouse.move(*xy(foil, end), steps=12)
    p.mouse.up()
    assert not g.errors, g.errors


def read(g):
    target = obj(g, "ticket").get_attribute("aria-label").split(" ")[1]
    for i in range(3):
        if obj(g, "mark"+str(i)).get_attribute("aria-label") == "圈 "+target:
            return i
    return 3


def main(browser, url, _):
    g = Game(browser, url, 1280, 720)
    p, go = g.page, g.go
    p.set_default_timeout(6500)
    g.fixture(12, 4)
    go("nav:area:4", "site:3", "nav:lottery")
    snap(g, "entry")
    obj(g, "old").click()
    snap(g, "recipe")
    obj(g, "close").click()
    obj(g, "choose1").click()
    snap(g, "pay")
    drag(g, "twenty", "reader")
    snap(g, "feed")
    obj(g, "change").click()
    drag(g, "spread", 40)
    snap(g, "table")
    drag(g, "ticket", "lamp")
    snap(g, "light")
    obj(g, "coin").click()
    scrape(g, .45)
    snap(g, "half")
    scrape(g)
    snap(g, "open")
    answer = read(g)
    obj(g, "mark"+str((answer+1)%4)).click()
    drag(g, "ticket", "slot")
    snap(g, "wrong")
    obj(g, "mark"+str(answer)).click()
    drag(g, "ticket", "slot")
    snap(g, "stub")
    drag(g, "stub", 28)
    assert g.button("nav:lottery").count()
    go("nav:lottery")
    obj(g, "book").click()
    snap(g, "book")
    g.close()


if __name__ == "__main__":
    web["check"](main)
