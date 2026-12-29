import runpy
from pathlib import Path

web = runpy.run_path(str(Path(__file__).with_name("web-test.py")))
key = web["save_key"]


def load(game, zone=2, hour=19, big=False, day=1):
    game.page.set_default_timeout(5800)
    game.page.evaluate(
        """([key, zone, hour, big, day])=>{
        const s=W.step(W.create(2030),'leave').s
        const t=(day-1)*W.D+hour*W.H
        Object.assign(s,{loc:zone,t,lastMeal:t-4*W.H,lastRest:t-8*W.H,schedule:[]})
        Parking.arrive(s)
        if(!W.validSave(s))throw Error('浴场存档异常')
        localStorage.setItem(key,JSON.stringify(s))
        localStorage.setItem('shangnanze.2030.pref.1',JSON.stringify({big,sound:!big,still:big}))
    }""",
        [key, zone, hour, big, day],
    )
    game.reload()
    game.go(f"nav:area:{zone}", "site:4" if zone == 2 else "site:3", "nav:bath")


def photo(game, name):
    page = game.page
    page.wait_for_timeout(375)
    page.mouse.move(1, 1)
    game.layout()
    assert page.locator("#panels > .stage.bath").bounding_box() == dict(x=0, y=0, **page.viewport_size)
    assert not page.locator("#world").is_visible()
    assert not page.locator("#panels > .veil").count()
    page.screenshot(path=web["root"] / "local" / ("bath-" + name + ".png"))
    assert page.evaluate("key => W.validSave(JSON.parse(localStorage.getItem(key)))", key)


def stroke(page, selector, dx, dy):
    bb = page.locator(selector).bounding_box()
    x = bb["x"]+bb["width"]*.5
    y = bb["y"]+bb["height"]*.5
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x+bb["width"]*dx, y+bb["height"]*dy, steps=10)
    page.mouse.up()


def desktop(browser, url, _):
    game = web["Game"](browser, url, 1280, 720, sound=True)
    page, go, data = game.page, game.go, game.data
    load(game)
    photo(game, "desk")
    page.locator('[data-go^="bath:tag:"]').first.click()
    photo(game, "pay")
    tag = data()["bathShift"]["tag"]
    go(f"bath:punch:{tag}")
    photo(game, "shoes")
    go("bath:boots:1")
    photo(game, "locked")
    game.button("bathview:boots").drag_to(game.button(f"bath:boots:{tag}"))
    photo(game, "jet")
    go("bath:head:0", "bath:wet")
    photo(game, "cold")
    stroke(page, '[data-go="bathview:heat"]', .085, 0)
    go("bath:wet")
    photo(game, "sweep")
    bb = game.button("bathview:sweep").bounding_box()
    page.mouse.move(bb["x"]+7, bb["y"]+bb["height"]*.46)
    page.mouse.down()
    page.mouse.move(bb["x"]+bb["width"]-7, bb["y"]+bb["height"]*.46, steps=8)
    page.mouse.up()
    photo(game, "wring")
    stroke(page, '[data-go="bathview:left"]', 0, -.33)
    stroke(page, '[data-go="bathview:right"]', 0, .33)
    photo(game, "twist")
    go("bath:hang")
    photo(game, "rack")
    go(f"bath:dress:{tag}")
    photo(game, "result")
    game.button("bathview:key").drag_to(game.button(f"bath:return:{tag}"))
    assert "bathShift" not in data()
    assert data()["breakDay"] == 1
    game.close()


def mobile(browser, url, _):
    game = web["Game"](browser, url, 320, 568, touch=True)
    load(game, 19, 11, True)
    photo(game, "narrow")
    game.close()


if __name__ == "__main__":
    web["check"](desktop, mobile, history=True)
