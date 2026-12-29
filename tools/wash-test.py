import runpy
from pathlib import Path
from laundry_play import set_slider

web = runpy.run_path(str(Path(__file__).with_name("web-test.py")))
full = runpy.run_path(str(Path(__file__).with_name("stage-test.py")))["full"]
Game = web["Game"]


def middle(locator, ratio=0.5):
    box = locator.bounding_box()
    return box["x"] + ratio * box["width"], box["y"] + box["height"] / 2


def start_drag(page, origin, end):
    page.mouse.move(*middle(origin))
    page.mouse.down()
    page.mouse.move(*middle(end), steps=7)


def desktop(browser, url, _):
    game = Game(browser, url, 1280, 720, sound=True)
    p, go = game.page, game.go
    p.set_default_timeout(6500)
    p.evaluate("""key=>{
        const s=W.step(W.create(2030),'leave').s
        Object.assign(s,{loc:2,t:11*W.H,lastMeal:11*W.H,lastRest:5*W.H,odor:2})
        s.hydration.urge=99
        if(!W.validSave(s))throw Error('Invalid mat fixture')
        localStorage.setItem(key,JSON.stringify(s))
    }""", web["save_key"])
    game.reload()
    go("nav:settings", "still", "close", "nav:area:2", "site:1", "nav:laundry")
    full(game, "laundry")
    p.set_viewport_size({"width": 480, "height": 350})
    go("laundryview:slip", "laundryview:wring")
    assert "小宁" in p.locator(".lw-talk").inner_text()
    p.set_viewport_size({"width": 1280, "height": 720})
    start = game.data()
    go("laundryview:counter", "laundry:use:van", "laundryview:sort:0", "laundryview:sort:1", "laundry:bag:01")
    stain = p.locator('[data-streak="0"]')
    before = game.data()
    game.button("laundryview:brush:2").drag_to(stain)
    assert game.data() == before
    game.button("laundryview:brush:0").drag_to(p.locator('[data-streak="1"]'))
    go("laundryview:brush:1", "laundry:rub:12r", "laundryview:brush:2")
    p.mouse.move(*middle(stain, 0.81))
    p.mouse.down()
    for x in (0.19, 0.81, 0.19):
        p.mouse.move(*middle(stain, x), steps=5)
    p.mouse.up()
    assert game.data()["laundryShift"]["steps"][-1] == ["rub", "20lrl"]
    go("laundryview:slot:0", "laundryview:slot:1")
    assert "撞桶" in p.locator(".lw-bad").inner_text()
    assert game.button("laundry:load:01").is_disabled()
    go("laundryview:slot:0")
    p.locator(".lw-hold").drag_to(p.locator('[data-slot="4"]'))
    game.button("laundryview:slot:4").drag_to(game.button("laundryview:slot:3"))
    assert game.button("laundry:load:13").is_enabled()
    go("laundry:load:13")
    before = game.data()
    coin, chute = p.locator(".lw-coin"), p.locator(".lw-chute")
    for mode in ("blur", "freeze", "outside"):
        start_drag(p, coin, chute)
        if mode == "blur":
            p.evaluate("window.dispatchEvent(new Event('blur'))")
            p.evaluate("window.dispatchEvent(new Event('focus'))")
        elif mode == "freeze":
            web["freeze_and_return"](p)
        else:
            p.mouse.move(-12, -35)
        p.mouse.up()
        assert not p.locator(".lw-grabbed").count()
        assert game.data() == before
    coin.drag_to(chute)
    paid = game.data()
    assert paid["l"]["cash"] == start["l"]["cash"]-4800
    assert paid["odor"] == 2
    go("escape")
    assert p.locator("#panels.resting .deck-settings").count()
    assert not p.locator("#world").is_visible()
    go("close")
    full(game, "laundry")
    assert game.data() == paid
    game.reload()
    assert game.data() == paid
    go("laundryview:dial", "laundryview:dial")
    p.set_viewport_size({"width": 568, "height": 320})
    full(game, "laundry")
    set_slider(game, "heat", 40)
    slider = game.button("laundryview:soap")
    p.mouse.move(*middle(slider, 0.05))
    p.mouse.down()
    p.mouse.move(*middle(slider, 0.97), steps=8)
    p.mouse.up()
    go("laundry:wash:heavy.40.45")
    assert "沫子" in p.locator(".lw-talk").inner_text()
    p.set_viewport_size({"width": 1280, "height": 720})
    assert game.data()["t"] == paid["t"]+180
    set_slider(game, "soap", 25)
    go("laundry:wash:heavy.40.25", "laundryview:speed", "laundry:spin:1.1000")
    assert "咚" in p.locator(".lw-talk").inner_text()
    before = game.data()
    game.reload()
    assert game.data() == before
    go("laundryview:speed")
    p.locator(".lw-heavy").drag_to(game.button("laundry:spin:3.1000"))
    go("laundry:dry:low.r")
    p.locator(".lw-filter").drag_to(game.button("laundry:lint:l"))
    go("laundry:dry:low.r", "laundry:dry:low.r")
    pickup = game.data()
    assert pickup["odor"] == 2
    p.locator('.lw-tagged:not([data-go="laundry:collect:26"])').first.click()
    assert game.data() == pickup
    go("laundry:collect:26")
    done = game.data()
    assert "laundryShift" not in done and not done["odor"]
    assert done["l"]["cash"] == paid["l"]["cash"]
    assert done["t"] == start["t"]+104*60
    assert "实付 ¥48" in p.locator(".lw-talk").inner_text()
    go("close", "nav:area:2", "nav:bar")
    full(game, "tavern")
    go("close", "nav:area:2", "nav:laundry")
    full(game, "laundry")
    assert game.data() == done
    game.close()


def touch(browser, url, _):
    game = Game(browser, url, 320, 568, touch=True)
    p = game.page
    p.set_default_timeout(6500)
    p.emulate_media(reduced_motion="reduce")
    game.fixture(18, 4)

    def tap(*actions):
        for key in actions:
            game.button(key).tap()

    tap("nav:settings", "large", "close", "nav:area:4", "site:2", "nav:laundry")
    full(game, "laundry")
    assert not p.locator(".lw-room").evaluate("e=>e.getAnimations({subtree:true}).length")
    tap("laundryview:job:fold", "laundry:take:fold")
    a, b = p.locator(".lw-fabric").first, p.locator(".lw-fabric").nth(1)
    session = p.context.new_cdp_session(p)

    def finger(kind, point):
        points = [] if point is None else [{"x": point[0], "y": point[1]}]
        session.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": points})

    before = game.data()
    for end in ("touchCancel", "touchEnd"):
        finger("touchStart", middle(a))
        finger("touchMove", middle(b))
        finger(end, None)
        if end == "touchCancel":
            assert game.data() == before
    session.detach()
    assert game.data()["laundryShift"]["steps"] == [["fold", "l"]]
    tap("laundry:fold:l")
    folded = game.data()
    game.reload()
    full(game, "laundry")
    assert game.data() == folded
    tap("laundry:fold:u", "laundry:fold:d", "laundry:finish")
    assert game.data()["l"]["entries"][-1]["amount"] == 1100
    tap("laundryview:job:iron", "laundry:take:iron", "laundry:press:12")
    p.locator(".lw-mist").drag_to(p.locator(".lw-here"))
    assert game.data()["laundryShift"]["steps"][-1] == ["undo", ""]
    tap("laundryview:ask:quit", "laundry:quit", "close")
    assert p.locator("#world").is_visible()
    assert not p.locator(".lw-room, #panels.resting").count()
    game.close()


if __name__ == "__main__":
    web["check"](desktop, touch, history=True)
    print("厢垫手洗、投币中断、回退、暂停、撞桶、补救、错领、酒吧往返和触屏叠被通过", flush=True)
