import runpy
from pathlib import Path

web = runpy.run_path(str(Path(__file__).with_name("web-test.py")))
key = web["save_key"]


def load(game, small=False, hour=22, zone=2):
    game.page.set_default_timeout(14000)
    game.page.evaluate(
        """([key, big, h, loc])=>{
        const s=W.step(W.create(2030),'leave').s
        Object.assign(s,{loc,t:h*W.H,lastMeal:h*W.H,lastRest:7*W.H,schedule:[]})
        s.p.charge=510
        s.hydration.urge=55
        Parking.arrive(s)
        if(!W.validSave(s))throw Error('invalid save')
        localStorage.setItem(key,JSON.stringify(s))
        localStorage.setItem('shangnanze.2030.pref.1',JSON.stringify({big,sound:!big,still:big}))
    }""",
        [key, small, hour, zone],
    )
    game.reload()


def photo(game, name):
    game.layout()
    game.page.wait_for_timeout(445)
    game.page.locator(".sheet").screenshot(
        path=web["root"] / "local" / ("hotel-" + name + ".png")
    )
    assert game.page.evaluate(
        "key => W.validSave(JSON.parse(localStorage.getItem(key)))", key
    )


def drag(page, start, end):
    x = page.locator(start)
    x.scroll_into_view_if_needed()
    a = x.bounding_box()
    b = page.locator(end).bounding_box()
    page.mouse.move(a["x"] + a["width"] / 2, a["y"] + a["height"] / 2)
    page.mouse.down()
    page.mouse.move(b["x"] + b["width"] / 2, b["y"] + b["height"] / 2, steps=12)
    page.mouse.up()


def desktop(browser, url, _):
    game = web["Game"](browser, url, 1366, 824, sound=True)
    page, go, data = game.page, game.go, game.data
    load(game)
    go("nav:area:2", "site:2", "nav:inn")
    photo(game, "lobby")
    assert (
        page.locator(".ih-scene").evaluate("x=>x.getAnimations({subtree:true}).length")
        > 0
    )
    go("innview:clerk", "inn:bell", "inn:look:1", "inn:listen", "inn:flip")
    photo(game, "desk")
    before = data()
    go("inn:sign:214", "no")
    assert data() == before
    go("inn:sign:214", "yes")
    paid = data()
    assert paid["l"]["cash"] == before["l"]["cash"] - 17200
    photo(game, "hall")
    go("inn:door:215")
    assert data() == paid
    drag(page, ".ih-fob", '.ih-scene [data-go="inn:door:214"]')
    assert data()["innShift"]["stage"] == "room", data()["innShift"]
    photo(game, "room")
    go("inn:inspect")
    photo(game, "bed")
    drag(page, ".ih-grip0", ".ih-mark-0")
    assert data()["innRoom"]["ends"][0] == 3
    half = data()
    game.reload()
    assert data() == half
    drag(page, ".ih-grip1", ".ih-mark-1")
    go("inn:pillow:window", "inn:page:glass")
    photo(game, "glass")
    go("inn:call", "inn:curtain", "inn:page:sink")
    photo(game, "sink")
    go("inn:pour:125", "inn:drink", "inn:toilet", "inn:tap:4", "inn:tap:5", "inn:wash")
    assert data()["innRoom"]["washed"]
    go("inn:page:lamp", "inn:probe:1")
    photo(game, "lamp")
    go("inn:probe:0", "inn:plug:0", "innview:drawer", "inn:alarm:480")
    photo(game, "ready")
    go("inn:lights", "yes")
    awake = data()
    assert awake["dream"]["minutes"] == 480 and awake["dream"]["reason"] == "alarm", (
        awake["dream"]
    )
    assert awake["p"]["fullCharges"] == 1
    assert awake["p"]["charge"] == awake["p"]["capacity"] - 111
    assert awake["innRoom"]["plug"] == -1
    game.reload()
    assert data() == awake
    photo(game, "awake")
    go("inn:hall", "inn:counter")
    photo(game, "return")
    drag(page, ".ih-fob", '.ih-scene [data-go="inn:return:214"]')
    go("yes")
    assert data()["l"]["cash"] == before["l"]["cash"] - 15200
    photo(game, "out")
    go("inn:leave")
    assert not data().get("innShift")
    game.close()


def handheld(browser, url, _):
    game = web["Game"](browser, url, 320, 690, touch=True)
    page, data = game.page, game.data
    page.emulate_media(reduced_motion="reduce")
    load(game, True)

    def tap(*actions):
        for action in actions:
            game.button(action).tap()
            game.layout()

    def keypress(action, letter="Enter"):
        control = page.locator('.ih-panel [data-go="' + action + '"]').first
        control.focus()
        page.keyboard.press(letter)
        game.layout()

    tap("nav:rest", "nav:rest:180", "sleep:hotel:180")
    assert data()["innShift"]["minutes"] == 180
    assert not page.locator(".ih-live").count()
    assert page.locator("body.large.still").count()
    tap("inn:look:2", "inn:flip")
    photo(game, "small-desk")
    before = data()
    tap("inn:sign:301", "yes")
    assert data()["l"]["cash"] == before["l"]["cash"] - 15200
    keypress("inn:door:301")
    tap("inn:inspect")
    photo(game, "small-bed")
    keypress("inn:tuck:0.2", "ArrowDown")
    assert data()["innRoom"]["ends"] == [2, 2]
    keypress("inn:tuck:0.3")
    keypress("inn:tuck:1.3")
    keypress("inn:pillow:wall")
    tap("inn:page:glass", "inn:seal", "inn:curtain")
    photo(game, "small-glass")
    tap("inn:page:lamp")
    keypress("inn:alarm:180", "ArrowRight")
    alarm = data()["innRoom"]["alarm"]["at"]
    assert alarm == 25 * 3600 + 300
    photo(game, "small-alarm")
    tap("inn:lights", "yes")
    assert data()["t"] == alarm
    assert data()["dream"]["reason"] == "alarm"
    tap("inn:leave")
    assert "innShift" not in data()
    game.close()
    print("窄屏、减动静音、大字、触摸、键盘拨针、免押木牌通过", flush=True)


if __name__ == "__main__":
    web["check"](desktop, handheld)
