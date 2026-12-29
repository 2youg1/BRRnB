import os
from pathlib import Path
import runpy
import json
import subprocess
from dock_play import dock_board, finish_dock

web = runpy.run_path(str(Path(__file__).with_name("web-test.py")))
Game, check = web["Game"], web["check"]


def inspect(game, name):
    game.layout()
    page = game.page
    room = page.locator(".dk-room")
    room.locator("canvas").evaluate("c=>Promise.all(c.getAnimations().map(a=>a.finished))")
    assert room.count() == 1, (game.errors, page.locator("body").inner_text()[-140:])
    frame = dict(x=0, y=0, **page.viewport_size)
    stage = page.locator('#panels > .sheet.stage.loadingbay')
    assert stage.bounding_box() == stage.locator(':scope > .scroll').bounding_box() == frame
    assert room.locator("canvas").bounding_box() == frame and not page.locator("#world").is_visible()
    assert all(v not in room.inner_text() for v in ("NaN", "undefined", "Infinity"))
    overflow = room.evaluate("""room=>[...room.querySelectorAll('.dk-item span,.dk-ticket,.dk-paper,.dk-clock,.dk-talk')]
        .filter(e=>e.clientWidth>0&&(e.scrollWidth>e.clientWidth+2||e.getBoundingClientRect().left<-1||
         e.getBoundingClientRect().right>innerWidth+1||e.getBoundingClientRect().bottom>innerHeight+1||
         e.getBoundingClientRect().top<-1)).map(e=>[e.className,e.textContent,e.getBoundingClientRect().toJSON()])""")
    assert not overflow, (name, overflow)
    hidden = room.evaluate("""room=>[...room.querySelectorAll('button:enabled:not(.dk-ghost)')].filter(e=>{
        const r=e.getBoundingClientRect()
        return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button')!==e
    }).map(e=>e.dataset.go)""")
    assert not hidden,(name,hidden)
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
    game = Game(browser, url, 1280, 720, sound=True)
    page, go, hit = game.page, game.go, game.button
    game.fixture(10, 1)
    go("nav:settings", "still", "close", "nav:area:1", "nav:order:1-fish-1:local", "reserve:1-fish-1:local", "nav:dock")
    canvas=page.locator(".dk-room canvas")
    first=canvas.evaluate("el=>el.toDataURL()")
    page.wait_for_timeout(480)
    assert first != canvas.evaluate("el=>el.toDataURL()")
    inspect(game, "yard")
    before = game.data()
    go("dockview:cat", "dockview:clerk", "load", "no")
    assert game.data() == before
    go("load", "yes")
    started = game.data()
    assert started["dockShift"] and started["l"]["cash"] < before["l"]["cash"]
    inspect(game, "gate")
    door = hit("dock:open")
    assert page.locator(".dk-room").evaluate("r=>r.getAnimations({subtree:true}).length>0")
    pull(page, door, 0, -10)
    assert game.data() == started
    page.mouse.move(**point(door))
    page.mouse.down()
    page.mouse.move(**dict(point(door), y=point(door)["y"] - 180), steps=4)
    inspect(game, "lift")
    web["freeze_and_return"](page)
    page.mouse.up()
    assert game.data() == started
    page.mouse.move(**point(door))
    page.mouse.down()
    page.evaluate("window.dispatchEvent(new Event('blur'))")
    page.mouse.up()
    assert game.data() == started
    page.mouse.move(**point(door))
    page.mouse.down()
    go("escape")
    assert page.locator("#panels.resting .deck-settings").count() and not page.locator("#world").is_visible()
    page.mouse.up()
    go("close")
    assert game.data() == started
    pull(page, door, 0, -180)
    assert dock_board(page)["stage"] == "mat"
    inspect(game, "floor")
    mouse(page, hit("dock:mat"), point(page.locator(".dk-deck"),.22,.5),lambda:inspect(game,"unroll"))
    inspect(game, "fish")
    paired = dock_board(page)
    assert paired["stage"] == "stack"
    load = paired["plan"]["load"]
    i, j = sorted(range(2), key=lambda key: load[key]["rank"])
    old = game.data()
    mouse(page, hit("dockview:lid:0"), point(hit("dock:stack:0")))
    assert game.data() == old
    inspect(game, "wrong-lid")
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
        if n:
            hooked=game.data()
            game.reload()
            assert game.data()==hooked
            inspect(game, "ratchet")
        mark=dock_board(page)["teethMark"][item]
        mouse(page, hit("dockview:handle"), point(hit(f"dock:cinch:{item}.{mark}")), lambda: inspect(game, "teeth-"+str(n)))
        assert dock_board(page)["teeth"][item] == mark
    assert "余量" in page.locator(".dk-talk").inner_text()
    go("dockview:adjust")
    inspect(game, "slack")
    go("dockview:gate")
    inspect(game, "closed-load")
    pull(page,hit("dock:shut"),0,182)
    assert dock_board(page)["shut"]
    inspect(game,"latch")
    pull(page,hit("dock:close"),74,0)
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
    go("dock:open", f"dockview:select:{i}")
    inspect(game,"blocked")
    pull(page,hit(f"dock:free:{i}"),0,60)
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
    go("dock:roll","dock:shut")
    inspect(game, "receipt")
    go("dock:close")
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
    page.locator(".dk-stack").wait_for()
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
    game.button("dock:open").tap()
    loaded = dock_board(page)
    for item in sorted(range(3), key=lambda i: -loaded["boxes"][i]["x"]):
        game.button(f"dockview:select:{item}").tap()
        game.button(f"dock:free:{item}").tap()
        game.button("dock:park").tap()
    assert not any(dock_board(page)["boxes"])
    inspect(game, "park-three")
    assert not game.button("dock:park").count()
    game.reload()
    finish_dock(page, keyboard=True)
    state = game.data()
    assert not state["loaded"] and len(state["punches"]) == 1
    game.close()



def fleet(browser, url, work):
    saves = json.loads(subprocess.check_output(["node", str(Path(__file__).with_name("fleet-service.js"))]))
    game = Game(browser, url, 1440, 864)
    page, go, hit = game.page, game.go, game.button
    page.evaluate("window.sameDock = true")
    paints = set()
    for key in ["home", "m02", "m13", "m17"]:
        state = saves[key]
        state.update(t=34*3600, lastMeal=34*3600, lastRest=33*3600)
        path = work / ("dock-" + key + ".json")
        path.write_text(json.dumps(state, ensure_ascii=False), encoding="utf8")
        go("nav:settings")
        with page.expect_file_chooser() as chooser:
            go("import")
        chooser.value.set_files(path)
        go("yes")
        assert page.evaluate("window.sameDock") and game.data()["l"] == state["l"]
        go("nav:area:0", "nav:order:2-lock-0:local", "reserve:2-lock-0:local", "nav:dock")
        page.mouse.move(19, 210)
        inspect(game, "van-" + key)
        assert hit("load").is_disabled() == (key == "m13")
        paint = page.evaluate("s=>Motorpool.paintwork(s)", state)
        samples = page.locator(".dk-room canvas").evaluate("""(el,paint)=>{
            const px=el.getContext("2d").getImageData(0,0,el.width,el.height).data
            return ["cab","box","stripe"].map(k=>{
                const c=parseInt(paint[k],16)
                let n=0
                for(let i=0;i<px.length;i+=4)
                    if(Math.max(Math.abs(px[i]-(c>>>16)),Math.abs(px[i+1]-((c>>>8)&255)),
                        Math.abs(px[i+2]-(c&255)))<12)n++
                return n
            })
        }""", paint)
        assert min(samples) > 28, (key, samples)
        paints.add(paint["cab"])
        if key == "m13":
            before = game.data()
            go("nav:workshop", "workshop:inspect", "yes")
            spec = page.evaluate("s=>Workshop.order(s)", game.data())
            go("workshop:trace:" + str(spec["slot"]))
            if game.data()["workshopShift"]["phase"] == "review":
                go("workshop:strike:shop")
            go("workshop:authorize", "yes", "workshop:install:" + str(spec["size"]),
               "workshop:secure:" + str(spec["slot"]), "workshop:push")
            if spec["snag"]:
                go("workshop:correct:" + str(1 - spec["slot"]))
            go("workshop:verify", "workshop:collect")
            repaired = game.data()
            assert repaired["door"] == 0 and repaired["job"] == before["job"]
            assert repaired["l"]["cash"] == before["l"]["cash"] - 9500
            assert repaired["t"] == before["t"] + 60 * spec["total"]
            go("close")
            if not page.locator(".dk-room").count():
                go("nav:job", "nav:dock")
            inspect(game, "repaired")
            assert hit("load").is_enabled()
        if key != "m17":
            go("close")
    assert len(paints) == 4
    go("load", "yes", "dock:open")
    wet = dock_board(page)
    assert wet["damp"] and game.data()["job"]["rig"]["plate"] == "m17"
    inspect(game, "snow")
    blade = hit("dockview:blade")
    stain = hit("dock:wipe:" + str(wet["plan"]["stain"]))
    mouse(page, blade, point(stain), lambda: inspect(game, "sweep"))
    assert not dock_board(page)["damp"]
    for width, height in [(1024, 768), (844, 390), (360, 780)]:
        page.set_viewport_size(dict(width=width, height=height))
        page.wait_for_timeout(150)
        inspect(game, "mat-" + str(width))
    go("dock:mat")
    inspect(game, "seal-360")
    game.close()


def night(browser, url, _work):
    game = Game(browser, url, 1024, 672)
    go, hit, page = game.go, game.button, game.page
    game.fixture(20, 3)
    go("nav:area:3", "nav:order:1-move-3:local", "reserve:1-move-3:local", "nav:dock")
    inspect(game, "night")
    go("load", "yes", "dock:open", "dock:mat")
    inspect(game, "tarps")
    load = dock_board(page)["plan"]["load"]
    for i, row in enumerate(load):
        mouse(page, hit(f"dockview:lid:{i}"), point(hit(f"dock:stack:" + str(row["lid"]))))
        if not i:
            inspect(game, "covered")
    for k, item in enumerate(sorted(range(len(load)), key=lambda i: -load[i]["rank"])):
        mouse(page, hit(f"dockview:select:{item}"), point(page.locator(".dk-deck"), (3+6*k)/13,.25))
    inspect(game, "night-pack")
    best = load[0]["ring"]
    other = (best + 1) % 3
    mouse(page, hit("dockview:belt"), point(hit("dock:tie:0." + str(other))))
    mouse(page, hit("dock:tie:0." + str(other)), point(hit("dock:tie:0." + str(best))))
    assert dock_board(page)["bands"][0] == best and dock_board(page)["teeth"][0] == -1
    finish_dock(page)
    assert game.data()["job"]["loadSpent"] == 37
    hit("deliver").click()
    game.finish()
    arrival = game.data()
    game.reload()
    assert arrival == game.data()
    inspect(game, "night-arrival")
    finish_dock(page)
    assert game.data()["punches"][-1]["day"] == 2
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
    check(freight, touch, handover, fleet, night, history=True)
    print("货场完成指针装卸、卡门与暂放恢复、键盘、触摸取消、大字与静音减动复核。")
