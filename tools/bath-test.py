import runpy
from pathlib import Path

web = runpy.run_path(str(Path(__file__).with_name("web-test.py")))
key = web["save_key"]


def load(game, zone=2, hour=19, big=False, day=1, seed=2030):
    game.page.set_default_timeout(5800)
    game.page.evaluate(
        """([key, zone, hour, big, day, seed])=>{
        const s=W.step(W.create(seed),'leave').s
        const t=(day-1)*W.D+hour*W.H
        Object.assign(s,{loc:zone,t,lastMeal:t-4*W.H,lastRest:t-8*W.H,schedule:[]})
        Parking.arrive(s)
        if(!W.validSave(s))throw Error('浴场存档异常')
        localStorage.setItem(key,JSON.stringify(s))
        localStorage.setItem('shangnanze.2030.pref.1',JSON.stringify({big,sound:!big,still:big}))
    }""",
        [key, zone, hour, big, day, seed],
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
    hidden = page.evaluate("""() => [...document.querySelectorAll('.bt-room button, .bt-label span, .bt-room .bt-text, .bt-name, .bt-code')].filter(el=>{
        const b=el.getBoundingClientRect()
        if(b.width===0 || b.height===0)return false
        const at = document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)
        return b.left < -1 || b.right > innerWidth+1 || b.top < -1 || b.bottom > innerHeight+1 ||
            (el.tagName==='BUTTON' && at?.closest('button')!==el)
    }).map(el=>el.dataset.go || el.textContent)""")
    assert not hidden, (name, hidden)
    assert page.evaluate("key => W.validSave(JSON.parse(localStorage.getItem(key)))", key)


def moving(game):
    layer = game.page.locator(".bt-room canvas").last
    before = layer.evaluate("e=>e.toDataURL()")
    game.page.wait_for_timeout(315)
    return before != layer.evaluate("e=>e.toDataURL()")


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
    before = data()
    go("bathview:duck", "bathview:talk")
    game.button("bath:tag:0").drag_to(game.button("bathview:price"))
    assert data()["l"]["cash"] == before["l"]["cash"]
    photo(game, "pay")
    tag = data()["bathShift"]["tag"]
    punch = game.button(f"bath:punch:{tag}").bounding_box()
    page.mouse.move(punch["x"]+punch["width"]*.5, punch["y"]+punch["height"]*.5)
    page.mouse.down()
    web["freeze_and_return"](page)
    page.mouse.up()
    assert data()["l"] == before["l"]
    go(f"bath:punch:{tag}")
    photo(game, "shoes")
    go("bath:boots:1")
    photo(game, "locked")
    assert game.page.locator(".bt-bad").count()
    go("bath:borrow")
    game.button("bathview:boots").drag_to(game.button(f"bath:boots:{tag}"))
    photo(game, "jet")
    go("bath:head:0", "bath:wet")
    photo(game, "cold")
    assert data()["t"] == before["t"] + 600
    go("escape")
    assert page.locator("#panels.resting").count()
    assert not page.locator("#world").is_visible()
    go("escape")
    page.wait_for_timeout(370)
    stroke(page, '[data-go="bathview:valve"]', .15, 0)
    stroke(page, '[data-go="bathview:heat"]', .085, 0)
    photo(game, "warm")
    assert moving(game)
    page.set_viewport_size(dict(width=667, height=375))
    photo(game, "landscape")
    page.set_viewport_size(dict(width=1280, height=720))
    game.button("bath:float:0").drag_to(game.button("bath:head:0"))
    assert ["float", "0"] in data()["bathShift"]["steps"]
    current = data()
    game.reload()
    assert data() == current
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
    game.button("bathview:left").drag_to(game.button("bath:hang"))
    photo(game, "rack")
    go(f"bath:dress:{tag}")
    photo(game, "result")
    game.button("bathview:key").drag_to(game.button(f"bath:return:{tag}"))
    assert "bathShift" not in data()
    assert data()["breakDay"] == 1
    assert data()["t"] == before["t"] + 65*60
    assert data()["l"]["cash"] == before["l"]["cash"] - 2200
    assert any("蹼印" in e["text"] for e in data()["history"])
    go("site:1", "nav:laundry")
    assert page.locator(".stage.laundry").count()
    go("close", "nav:area:2", "site:4", "nav:bath")
    assert "已经歇过" in page.locator(".bt-text").inner_text()
    game.close()


def mobile(browser, url, _):
    game = web["Game"](browser, url, 320, 568, touch=True)
    load(game, 19, 11, True)
    photo(game, "narrow")
    def tap(action, u=.5, v=.5):
        box = game.button(action).bounding_box()
        game.page.touchscreen.tap(box["x"]+box["width"]*u, box["y"]+box["height"]*v)
    tap("bath:tag:1")
    tap("bath:punch:1")
    photo(game, "narrow-shoes")
    tap("bath:boots:1")
    tap("bath:head:2")
    tap("bathview:heat")
    photo(game, "narrow-hot")
    assert not moving(game)
    tap("bath:wet")
    photo(game, "narrow-pool")
    game.page.set_viewport_size(dict(width=1366, height=768))
    photo(game, "spring")
    game.page.set_viewport_size(dict(width=320, height=568))
    game.page.wait_for_timeout(140)
    assert game.button("bath:dip").count()
    tap("bathview:red", .5, .64)
    tap("bath:dip")
    photo(game, "narrow-towel")
    tap("bathview:left", .5, .19)
    tap("bathview:right", .5, .82)
    tap("bath:hang")
    photo(game, "narrow-rack")
    tap("bath:dress:1")
    assert "水珠" in game.page.locator(".bt-text").inner_text()
    tap("bath:fan")
    tap("bath:dress:1")
    tap("bath:return:1")
    assert game.data()["breakDay"] == 1
    game.close()


def keyboard(browser, url, _):
    game = web["Game"](browser, url, 1180, 800, sound=True)
    page, data = game.page, game.data
    load(game, 14, 10)
    photo(game, "red")
    def press(name, key="Enter"):
        for _ in range(18):
            if page.evaluate("document.activeElement?.dataset.go") == name:
                page.keyboard.press(key)
                game.layout()
                return
            page.keyboard.press("Tab")
        raise AssertionError((name, page.locator(".bt-room").inner_text(), game.errors))
    press("bath:tag:2")
    press("bath:punch:2")
    press("bath:boots:2")
    press("bath:head:0")
    press("bathview:heat", "ArrowRight")
    press("bathview:heat", "ArrowRight")
    press("bath:wet")
    photo(game, "pan")
    press("bath:scoop")
    photo(game, "spill")
    checkpoint = data()
    game.reload()
    assert data() == checkpoint
    press("bath:dump")
    press("bathview:heat", "ArrowRight")
    press("bath:scoop")
    press("bathview:left", "End")
    press("bathview:right", "Home")
    press("bath:hang")
    press("bath:fan")
    press("bath:dress:2")
    press("bath:return:2")
    assert data()["breakDay"] == 1
    game.close()


def pipes(browser, url, _):
    game = web["Game"](browser, url, 1366, 768, sound=True)
    page, go, data = game.page, game.go, game.data
    load(game, 2, 12, day=60, seed=2)
    photo(game, "repair")
    game.page.locator('[data-go^="bath:tag:"]').first.click()
    tag = data()["bathShift"]["tag"]
    go(f"bath:punch:{tag}", f"bath:boots:{tag}")
    def pick(label):
        text = page.locator(".bt-label", has_text=label).first.bounding_box()
        page.mouse.click(text["x"] + text["width"]*.5, text["y"] + text["height"]*.5)
    pick("共管")
    before = data()
    bb = game.button("bathview:heat").bounding_box()
    page.mouse.move(bb["x"]+bb["width"]*.5, bb["y"]+bb["height"]*.5)
    page.mouse.down()
    page.mouse.move(bb["x"]+bb["width"]*.86, bb["y"]+bb["height"]*.5, steps=5)
    web["freeze_and_return"](page)
    page.mouse.up()
    assert data() == before
    stroke(page, '[data-go="bathview:valve"]', .15, 0)
    def mix():
        box = game.button("bathview:heat").bounding_box()
        for j in [6, 7, 8, 9]:
            game.page.mouse.click(box["x"]+box["width"]*(.5+(j-5)*.088), box["y"]+box["height"]*.5)
            if "温和" in page.locator(".bt-room").inner_text():
                return
        raise AssertionError(page.locator(".bt-room").inner_text())
    mix()
    go("bath:wet")
    photo(game, "knock")
    assert "咚、咚" in page.locator(".bt-room").inner_text()
    pick("高箱")
    mix()
    game.button("bathview:sweep").press("ArrowLeft")
    checkpoint = data()
    game.reload()
    assert data() == checkpoint
    game.button("bathview:sweep").press("ArrowRight")
    go("bathview:early")
    photo(game, "early")
    go("bathview:stay", "bathview:early", "bath:leave:forfeit")
    assert "breakDay" not in data() and "bathShift" not in data()
    assert data()["l"]["cash"] == checkpoint["l"]["cash"]
    game.close()


if __name__ == "__main__":
    web["check"](desktop, mobile, keyboard, pipes, history=True)
