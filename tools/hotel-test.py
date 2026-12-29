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
    page = game.page
    game.layout()
    page.wait_for_timeout(550)
    page.mouse.move(1, 1)
    stage = page.locator("#panels > .stage.inn")
    assert stage.bounding_box() == dict(x=0, y=0, **page.viewport_size)
    assert not page.locator("#world").is_visible()
    assert not page.locator("#panels > .veil").count()
    bounds = page.locator(".ih-room").bounding_box()
    assert (
        bounds["width"] >= page.viewport_size["width"] - 1
        and bounds["height"] >= page.viewport_size["height"] - 1
    ), bounds
    page.screenshot(path=web["root"] / "local" / ("hotel-" + name + ".png"))
    assert page.evaluate(
        "key => W.validSave(JSON.parse(localStorage.getItem(key)))", key
    )


def drag(page, start, end):
    element = page.locator(start).first
    element.scroll_into_view_if_needed()
    a = element.bounding_box()
    if isinstance(end, tuple):
        base = page.locator(".ih-scene").bounding_box()
        destination = (
            base["x"] + base["width"] * end[0] / 600,
            base["y"] + base["height"] * end[1] / 360,
        )
    else:
        b = page.locator(end).first.bounding_box()
        destination = b["x"] + b["width"] / 2, b["y"] + b["height"] / 2
    page.mouse.move(a["x"] + a["width"] / 2, a["y"] + a["height"] / 2)
    page.mouse.down()
    page.mouse.move(*destination, steps=9)
    page.mouse.up()


def desktop(browser, url, _):
    game = web["Game"](browser, url, 1366, 824, sound=True)
    page, go, data = game.page, game.go, game.data
    load(game)
    go("nav:area:2", "site:2", "nav:inn")
    photo(game, "lobby")
    assert page.locator(".ih-live").count()
    clock = "()=>document.querySelector('.ih-room canvas').toDataURL()"
    prior = page.evaluate(clock)
    page.wait_for_timeout(460)
    assert page.evaluate(clock) != prior
    go("innview:clerk", "inn:bell", "inn:look:1", "inn:listen")
    photo(game, "desk")
    go("inn:flip")
    photo(game, "signature")
    before = data()
    pen = page.locator(".ih-sign").bounding_box()
    page.mouse.move(pen["x"] + 40, pen["y"] + 92)
    page.mouse.down()
    page.mouse.move(pen["x"] + pen["width"] - 35, pen["y"] + 94, steps=5)
    web["freeze_and_return"](page)
    page.mouse.up()
    assert data() == before
    drag(page, ".ih-sign", (420, 215))
    assert data() == before
    go("inn:flip", "inn:flip")
    page.wait_for_timeout(400)
    drag(page, ".ih-sign", (480, 212))
    paid = data()
    assert paid["l"]["cash"] == before["l"]["cash"] - 17200
    photo(game, "hall")
    go("inn:door:215")
    assert data() == paid
    photo(game, "wrong")
    page.set_viewport_size({"width": 1280, "height": 720})
    page.wait_for_timeout(500)
    drag(page, ".ih-fob", '.ih-scene [data-go="inn:door:214"]')
    assert data()["innShift"]["stage"] == "room", data()["innShift"]
    assert not page.locator("#notice.rejected").count()
    photo(game, "room")
    go("inn:page:bed", "inn:inspect")
    photo(game, "bed")
    drag(page, ".ih-grip0", ".ih-mark-0")
    assert data()["innRoom"]["ends"][0] == 3
    half = data()
    page.keyboard.press("Escape")
    assert not page.locator(".ih-room").count()
    assert page.locator("#panels.resting").count() == 1
    assert not page.locator("#world").is_visible()
    page.wait_for_timeout(340)
    page.keyboard.press("Escape")
    assert page.locator(".ih-room").count()
    assert data() == half
    game.reload()
    assert data() == half
    drag(page, ".ih-grip1", ".ih-mark-1")
    go(
        "inn:pillow:window",
        "inn:page:chamber",
        "inn:page:phone",
        "inn:receiver",
        "innview:dial:3",
    )
    photo(game, "call")
    go("inn:call", "inn:page:chamber", "inn:page:glass")
    photo(game, "glass")
    go("inn:curtain", "inn:page:chamber", "inn:page:sink")
    photo(game, "sink")
    drag(page, ".ih-pot", (509, 192))
    assert data()["innRoom"]["cup"] == 125
    go("inn:drink", "inn:toilet")
    drag(page, ".ih-tap", (190, 158))
    assert data()["innRoom"]["tap"] == 5
    go("inn:wash")
    assert data()["innRoom"]["washed"]
    go("inn:page:chamber", "inn:page:lamp", "inn:probe:1")
    photo(game, "lamp")
    go("inn:probe:0")
    drag(page, ".ih-wire", (96, 96))
    assert data()["innRoom"]["plug"] == 0
    go("innview:drawer", "inn:alarm:480")
    photo(game, "ready")
    go("inn:lights")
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
    go("innview:drawer", "inn:stamp")
    photo(game, "stamp")
    assert data()["innRoom"]["stamp"] == data()["t"]
    go("innview:drawer", "inn:page:chamber", "inn:hall", "inn:counter")
    photo(game, "return")
    drag(page, ".ih-fob", ".ih-slot")
    assert data()["l"]["cash"] == before["l"]["cash"] - 15200
    photo(game, "out")
    go("inn:leave")
    assert not data().get("innShift")
    assert not page.locator(".ih-room").count()
    assert not page.locator("#panels.resting").count()
    assert page.locator("#world").is_visible()
    settled = data()
    go("site:2", "nav:inn", "innview:album", "innview:leaf:2")
    photo(game, "album")
    assert "214 室" in page.locator(".ih-voice").inner_text()
    go("innview:leaf:7", "innview:close")
    assert data() == settled
    game.close()
    print(
        "桌面旅店，取消签字、错门、铺床和读档、内线、冲澡、饮水、充电、夜宿、退押通过",
        flush=True,
    )


def lighthouse(browser, url, _):
    game = web["Game"](browser, url, 2048, 1078)
    page, go, data = game.page, game.go, game.data
    street = url + "art/streets1.png"
    isolated = street.replace("127.0.0.1", "localhost")
    assert isolated != street
    page.route(street, lambda route: route.fulfill(status=302, headers={"Location": isolated}))
    with page.expect_response(isolated) as asset:
        load(game, hour=(19 * 60 + 19) / 60, zone=7)
        go("nav:area:7", "nav:inn")
    assert asset.value.ok
    assert "白塔客栈" in page.locator(".ih-watch").inner_text()
    photo(game, "lighthouse")
    canvas = page.locator(".ih-world canvas")
    assert len(canvas.screenshot()) > 80000
    before = data()
    go("inn:bell", "inn:look:2", "inn:flip")
    page.get_by_role("button", name="签名支付").click()
    number = page.locator(".ih-voice strong").inner_text().split()[1]
    go("inn:door:" + number, "inn:page:glass")
    stay = data()
    assert stay["l"]["cash"] == before["l"]["cash"] - 12800
    game.reload()
    assert data() == stay
    page.set_viewport_size({"width": 1280, "height": 720})
    photo(game, "lighthouse-window")
    assert len(canvas.screenshot()) > 50000
    go("inn:page:chamber", "inn:hall", "inn:counter", "innview:give", "inn:return:" + number, "inn:leave")
    assert not data().get("innShift") and not data().get("innRoom")
    game.close()
    print("白塔客栈，街景隔离时按铃、入住、读档看海和退房通过", flush=True)


def sheets(browser, url, _):
    game = web["Game"](browser, url, 1280, 720)
    page, go, data = game.page, game.go, game.data
    load(game, zone=14)
    go("nav:rest", "nav:rest:180", "sleep:hotel:180", "inn:look:2", "inn:flip")
    page.get_by_role("button", name="签名支付").click()
    number = page.locator(".ih-voice strong").inner_text().split()[1]
    go("inn:door:" + number, "inn:page:bed", "inn:inspect")
    before = data()
    photo(game, "damp")
    page.get_by_role("button", name="角上有蓝印").click()
    assert data()["t"] == before["t"] + 60
    assert data()["innRoom"]["rejected"]
    photo(game, "swatch")
    game.reload()
    drag(page, '[aria-label^="绣着小太阳"]', (335, 215))
    assert data()["t"] == before["t"] + 480
    assert data()["innRoom"]["linen"]
    photo(game, "dry")
    game.close()
    print("布草架上找床单、错拿后读档重铺通过", flush=True)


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
        control = game.button(action)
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
    tap("inn:sign:301")
    assert data()["l"]["cash"] == before["l"]["cash"] - 15200
    keypress("inn:door:301")
    tap("inn:page:bed", "inn:inspect")
    photo(game, "small-bed")
    keypress("inn:tuck:0.2", "ArrowDown")
    assert data()["innRoom"]["ends"] == [2, 2]
    keypress("inn:tuck:0.3")
    keypress("inn:tuck:1.3")
    keypress("inn:pillow:wall")
    tap("inn:page:chamber", "inn:page:glass", "inn:seal", "inn:curtain")
    photo(game, "small-glass")
    tap("inn:page:chamber", "inn:page:lamp")
    keypress("inn:alarm:180", "ArrowRight")
    alarm = data()["innRoom"]["alarm"]["at"]
    assert alarm == 25 * 3600 + 300
    photo(game, "small-alarm")
    tap("inn:lights")
    assert data()["t"] == alarm
    assert data()["dream"]["reason"] == "alarm"
    tap("inn:page:chamber", "inn:hall", "inn:leave")
    assert "innShift" not in data()
    game.close()
    print("窄屏、减动静音、大字、触摸、键盘拨针、免押木牌通过", flush=True)


if __name__ == "__main__":
    web["check"](desktop, lighthouse, sheets, handheld, history=True)
