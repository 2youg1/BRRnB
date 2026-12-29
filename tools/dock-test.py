import os
from pathlib import Path
import runpy
from dock_play import dock_board, finish_dock

web = runpy.run_path(str(Path(__file__).with_name("web-test.py")))
Game, check = web["Game"], web["check"]


def inspect(game, name):
    game.layout()
    page = game.page
    room = page.locator(".dk-room")
    assert room.count() == 1, (game.errors, page.locator("body").inner_text()[-140:])
    panel = page.locator(".sheet.loadingbay").bounding_box()
    assert panel["x"] >= 0 and panel["x"] + panel["width"] <= page.viewport_size["width"], (name, panel)
    assert all(v not in room.inner_text() for v in ("NaN", "undefined", "Infinity"))
    overflow = room.evaluate("""room=>[...room.querySelectorAll('button:not(.dk-spot),.dk-ticket,.dk-station,.dk-tools')]
        .filter(e=>e.clientWidth>0&&e.scrollWidth>e.clientWidth+2)
        .map(e=>[e.className,e.clientWidth,e.scrollWidth])""")
    assert not overflow, (name, overflow)
    if os.environ.get("DOCK_SHOTS"):
        path = Path(__file__).resolve().parents[1] / "local"
        path.mkdir(exist_ok=True)
        page.screenshot(path=path / ("dock-" + name + ".png"))


def point(locator, x=.5, y=.5):
    bounds = locator.bounding_box()
    return {"x": bounds["x"] + x * bounds["width"], "y": bounds["y"] + y * bounds["height"]}


def mouse(page, origin, end, shot=None):
    page.mouse.move(**point(origin))
    page.mouse.down()
    page.mouse.move(**end, steps=7)
    if shot:
        shot()
    page.mouse.up()


def pull(page, button, dx, dy):
    begin = point(button)
    mouse(page, button, {"x": begin["x"] + dx, "y": begin["y"] + dy})


def freight(browser, url, _work):
    game = Game(browser, url, 1230, 850, sound=True)
    page, go, hit = game.page, game.go, game.button
    game.fixture(10, 1)
    go("nav:settings", "still", "close", "nav:area:1", "nav:order:1-fish-1:local", "reserve:1-fish-1:local", "nav:dock")
    inspect(game, "yard")
    assert page.locator(".dk-room").evaluate("r=>r.getAnimations({subtree:true}).length>0")
    before = game.data()
    go("dockview:cat", "dockview:clerk", "load", "no")
    assert game.data() == before
    go("load", "yes")
    started = game.data()
    assert started["dockShift"] and started["l"]["cash"] < before["l"]["cash"]
    inspect(game, "gate")
    pull(page, hit("dock:open"), 0, -75)
    assert dock_board(page)["stage"] == "mat"
    pull(page, hit("dock:mat"), -102, 0)
    inspect(game, "fish")
    paired = dock_board(page)
    assert paired["stage"] == "stack"
    load = paired["plan"]["load"]
    i, j = sorted(range(2), key=lambda key: load[key]["rank"])
    old = game.data()
    mouse(page, hit("dockview:lid:0"), point(hit("dock:stack:0")))
    assert game.data() == old
    for k, info in enumerate(load):
        mouse(page, hit(f"dockview:lid:{k}"), point(hit("dock:stack:" + str(info["lid"]))))
    assert dock_board(page)["stage"] == "push"
    inspect(game, "loading")
    for n, item in enumerate((i, j)):
        box = page.locator(".dk-deck")
        position = point(box, (3 + 6 * n) / 13, .25)
        mouse(page, hit(f"dockview:select:{item}"), position, (lambda: inspect(game, "aim")) if n else None)
        assert dock_board(page)["boxes"][item]["x"] == n*6
    inspect(game, "strap")
    for n, item in enumerate((j, i)):
        go(f"dockview:select:{item}")
        ring = (load[item]["ring"] + 1 - n) % 3
        mouse(page, hit("dockview:belt"), point(hit(f"dock:tie:{item}.{ring}")))
        assert dock_board(page)["bands"][item] == ring
    assert "余量" in page.locator(".dk-talk").inner_text()
    go("dockview:adjust")
    inspect(game, "slack")
    go("dockview:gate")
    inspect(game, "closed-load")
    go("dock:close")
    loaded = game.data()
    assert loaded["job"]["stow"] and "dockShift" not in loaded
    hit("deliver").click()
    game.finish()
    assert dock_board(page)["stage"] == "jam"
    inspect(game, "snag")
    saved = game.data()
    go("escape", "close")
    game.reload()
    assert game.data() == saved
    pull(page, hit(f"dock:nudge:{j}"), -50, 0)
    go("dock:open", f"dockview:select:{i}", f"dock:free:{i}")
    stuck = game.data()
    go("dock:land")
    assert game.data() == stuck
    go(f"dockview:select:{j}", f"dock:free:{j}")
    mouse(page, hit(f"dockview:select:{j}"), point(hit("dock:park")))
    assert not dock_board(page)["boxes"][j]
    inspect(game, "parked")
    go(f"dockview:select:{i}")
    mouse(page, hit(f"dockview:select:{i}"), point(hit("dock:land")))
    assert dock_board(page)["landed"] == 1
    go("dock:land")
    inspect(game, "wet")
    go("dock:roll", "dock:close")
    paid = game.data()
    assert not paid["loaded"] and paid["loc"] == 5 and paid["odor"] == 1
    assert paid["l"]["cash"] == started["l"]["cash"] + before["job"]["gross"]*100
    game.reload()
    assert paid == game.data()
    game.close()


def touch(browser, url, _work):
    class Device:
        def new_page(self, **kw):
            return browser.new_page(has_touch=True, reduced_motion="reduce", **kw)

    game = Game(Device(), url, 320, 568)
    page, go = game.page, game.go
    page.evaluate("""key=>{
      const s=W.step(W.create(2030,'easy'),'leave').s
      Object.assign(s,{loc:4,bed:'flat'})
      if(!W.validSave(s))throw Error('无效存档')
      localStorage.setItem(key,JSON.stringify(s))
    }""", web["save_key"])
    game.reload()
    go("nav:settings", "large", "close", "nav:area:4", "nav:order:1-move-4:local", "reserve:1-move-4:local", "nav:dock")
    inspect(game, "blocked-320")
    assert game.button("load").is_disabled()
    go("nav:cargo", "move:bed", "nav:job", "nav:dock", "load", "yes")
    assert page.locator(".dk-room").evaluate("el=>!el.getAnimations({subtree:true}).length")
    inspect(game, "gate-320")
    game.button("dock:open").tap()
    page.locator(".dk-deck").scroll_into_view_if_needed()
    cdp = page.context.new_cdp_session(page)

    def swipe(name, points):
        cdp.send("Input.dispatchTouchEvent", {"type": "touch" + name, "touchPoints": points})

    origin = point(game.button("dock:mat"))
    dest = point(page.locator(".dk-deck"), .15, .4)
    before = game.data()
    swipe("Start", [origin])
    swipe("Move", [dest])
    swipe("Cancel", [])
    assert game.data() == before
    swipe("Start", [origin])
    swipe("Move", [dest])
    swipe("End", [])
    page.locator(".dk-rail").wait_for()
    inspect(game, "move-320")
    saved = game.data()
    go("dock:quit", "no")
    assert saved == game.data()
    game.reload()
    assert saved == game.data()
    load = dock_board(page)["plan"]["load"]
    for k, item in enumerate(load):
        game.button(f"dockview:lid:{k}").tap()
        game.button("dock:stack:"+str(item["lid"])).tap()
    inspect(game, "pack-320")
    finish_dock(page, keyboard=True)
    assert game.data()["bed"] == "folded"
    game.button("deliver").click()
    game.finish()
    inspect(game, "drop-320")
    finish_dock(page, keyboard=True)
    state = game.data()
    assert not state["loaded"] and len(state["punches"]) == 1
    game.close()



def handover(browser, url, _work):
    game = Game(browser, url, 320, 568)
    game.fixture(10, 0)
    game.go("nav:area:0", "nav:order:1-lock-0:local", "reserve:1-lock-0:local", "nav:dock", "load", "yes")
    finish_dock(game.page)
    game.button("deliver").click()
    game.finish()
    before = game.data()
    assert before["dockShift"]["trip"] > 0
    game.reload()
    game.go("dock:quit")
    assert "东站广场" in game.page.locator("body").inner_text()
    game.go("no")
    assert before == game.data()
    game.go("dock:quit", "yes")
    after = game.data()
    assert after["loc"] == after["parking"]["zone"] == 4
    assert not after["job"] and not after["loaded"]
    assert after["l"] == before["l"]
    assert after["garage"]["distance"] == before["job"]["route"]["km"]
    game.reload()
    assert after == game.data()
    game.layout()
    game.close()


if __name__ == "__main__":
    check(handover, freight, touch)
    print("货场完成指针装卸、卡门与暂放恢复、键盘、触摸取消、大字与静音减动复核。")
