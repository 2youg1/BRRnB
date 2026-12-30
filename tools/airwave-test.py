import math
import os
import runpy
from pathlib import Path

web = runpy.run_path(str(Path(__file__).with_name("web-test.py")))
Game = web["Game"]
slot = web["save_key"]


def shot(game, name):
    game.layout()
    page = game.page
    if page.locator(".aw-desk").count():
        for selector in (".aw-leave", ".aw-base output"):
            b = page.locator(selector).bounding_box()
            assert b and 0 <= b["y"] and b["y"] + b["height"] <= page.viewport_size["height"] + 1, (name, b)
        assert not page.locator(".aw-desk").evaluate("""d=>[...d.querySelectorAll('button,.aw-screen,.aw-paper')]
            .filter(n=>n.scrollWidth > n.clientWidth + 3).map(n=>n.className)"""), name
    folder = os.environ.get("AIRWAVE_SHOTS")
    if folder:
        page.screenshot(path=str(Path(folder) / (name + ".png")))


def choose(page, selector):
    for _ in range(40):
        if page.locator(selector + ":focus").count():
            page.keyboard.press("Enter")
            return
        page.keyboard.press("Tab")
    raise AssertionError((selector, page.evaluate("document.activeElement.outerHTML")[:200]))


def by_key(game, fm):
    page = game.page
    delta = fm - game.data()["airwave"]["dial"]
    side = "ArrowRight" if delta > 0 else "ArrowLeft"
    shifts, singles = divmod(abs(delta), 10)
    for _ in range(shifts):
        page.keyboard.press("Shift+" + side)
    for _ in range(singles):
        page.keyboard.press(side)
    assert game.data()["airwave"]["dial"] == fm
    assert page.locator(".aw-dial:focus").count()


def by_scale(page, fm, touch=False):
    scale = page.locator(".aw-ruler")
    scale.scroll_into_view_if_needed()
    b = scale.bounding_box()
    x, y = b["x"] + (fm - 880) * b["width"] / 200, b["y"] + b["height"] / 2
    if touch:
        page.touchscreen.tap(x, y)
    else:
        page.mouse.click(x, y)


def fingers(game, fm):
    page = game.page
    cdp = page.context.new_cdp_session(page)
    dial = page.locator(".aw-dial")
    dial.scroll_into_view_if_needed()
    b = dial.bounding_box()
    for action, n in [("touchStart", 912), ("touchMove", 944), ("touchMove", fm), ("touchEnd", fm)]:
        rad = math.radians((n - 880) * 1.5 - 150)
        point = dict(x=b["x"] + b["width"] * (.5 + .37 * math.sin(rad)),
                     y=b["y"] + b["height"] * (.5 - .37 * math.cos(rad)))
        cdp.send("Input.dispatchTouchEvent", dict(type=action, touchPoints=[] if action == "touchEnd" else [point]))
    cdp.detach()
    page.wait_for_timeout(330)
    assert game.data()["airwave"]["dial"] == fm, game.data()["airwave"]


def keyboard(browser, url, _):
    g = Game(browser, url, 1366, 768, sound=True)
    page = g.page
    page.set_default_timeout(5500)
    g.fixture(22, 0)
    page.keyboard.press("r")
    g.go("radio:mode-1", "radio:dial-1")
    original = page.evaluate("Radio.status()")
    choose(page, ".aw-link")
    shot(g, "desk")
    b = page.locator(".aw-ruler").bounding_box()
    page.mouse.move(b["x"] + 12, b["y"] + 8)
    page.mouse.down()
    page.mouse.move(b["x"] + 56, b["y"] + 12)
    assert page.locator(".aw-dial").get_attribute("aria-valuenow") != "88.0"
    page.evaluate('window.dispatchEvent(new Event("blur"))')
    page.mouse.up()
    assert page.locator(".aw-dial").get_attribute("aria-valuenow") == "88.0"
    by_key(g, 968)
    assert page.evaluate("Radio.status().station") == "暮城"
    shot(g, "tuned")
    page.keyboard.press("Enter")
    assert "雪线支路" in page.locator(".aw-tape").inner_text()
    g.go("escape")
    old = g.data()
    page.keyboard.press("ArrowRight")
    assert g.data() == old
    g.go("escape")
    by_key(g, 1035)
    page.keyboard.press("Enter")
    choose(page, ".aw-flip")
    shot(g, "write")
    choose(page, '[data-pos="01"]')
    g.reload()
    assert page.locator('[data-pos="01"]').get_attribute("aria-pressed") == "true"
    choose(page, '[data-pos="10"]')
    assert page.locator('[data-pos="10"]:focus').count()
    old = g.data()
    choose(page, ".aw-send")
    assert g.data() == old
    assert "路名" in page.locator(".aw-error").inner_text()
    shot(g, "mistake")
    choose(page, '[data-pos="00"]')
    choose(page, ".aw-send")
    g.reload()
    assert page.locator(".aw-sent").count()
    by_key(g, 1061)
    shot(g, "letter")
    page.keyboard.press("Enter")
    letter = page.locator(".aw-letter").inner_text()
    assert "雪线支路" in letter
    shot(g, "read")
    g.reload()
    assert page.locator(".aw-letter").inner_text() == letter
    assert not page.locator(".aw-record,.aw-next").count()
    choose(page, ".aw-leave")
    status = page.evaluate("Radio.status()")
    assert all(status[k] == original[k] for k in ("station", "mode", "volume", "id", "paused"))
    assert "旧票与回信" in page.locator(".aw-link").inner_text()
    g.close()


def touch(browser, url, _):
    for width, height in ((320, 568), (844, 390), (667, 375)):
        g = Game(browser, url, width, height, touch=True)
        page = g.page
        page.set_default_timeout(5000)
        page.emulate_media(reduced_motion="reduce")
        page.evaluate("""localStorage.setItem("shangnanze.2030.pref.1",
            JSON.stringify({sound:false,still:true,big:true}))""")
        g.fixture(22, 0)
        if not g.button("nav:radio").count():
            g.button("nav:maptools").tap()
        g.button("nav:radio").tap()
        page.locator(".aw-link").tap()
        shot(g, "big" + str(width))
        fingers(g, 968)
        page.locator(".aw-record").tap()
        by_scale(page, 1035, True)
        page.locator(".aw-record").tap()
        assert "夜间行车" in page.locator(".aw-tape").inner_text(), (width, g.data()["airwave"],page.locator(".aw-desk").inner_text())
        page.locator(".aw-flip").tap()
        for key in ("01", "10"):
            page.locator('[data-pos="' + key + '"]').tap()
        page.locator(".aw-send").tap()
        assert "路名" in page.locator(".aw-error").inner_text()
        shot(g, "wrong" + str(width))
        page.locator('[data-pos="00"]').tap()
        page.locator(".aw-send").tap()
        by_scale(page, 1061, True)
        page.locator(".aw-record").tap()
        assert "雪线支路" in page.locator(".aw-letter").inner_text()
        assert not page.evaluate("Radio.status().playing")
        assert not page.locator(".aw-desk").evaluate("el=>el.getAnimations({subtree:true}).length")
        shot(g, "received" + str(width))
        page.locator(".aw-leave").tap()
        g.close()


def news(browser, url, _):
    g = Game(browser, url, 1280, 720)
    page = g.page
    page.set_default_timeout(4000)
    for day, zone, text in [(28, 4, "东站洗衣房停水"), (66, 9, "热水袋暂停灌装")]:
        for tier in ("free", "expired", "paid", "today"):
            page.evaluate("""([slot,d,z,tier])=>{
                const s=W.step(W.create(2030),'leave').s
                const t=(d-1+Number(tier==='today'))*W.D+12*W.H
                Object.assign(s,{loc:z,t,lastMeal:t,lastRest:t-5*W.H})
                if(tier==='expired'||tier==='paid') s.subs.info={tier:1,until:t+Number(tier==='paid')*W.H}
                if(!W.validSave(s)) throw Error('无效的街区存档')
                localStorage.setItem(slot,JSON.stringify(s))
            }""", [slot, day, zone, tier])
            g.reload()
            page.keyboard.press("r")
            g.go("airwave:enter:radio")
            desk = page.locator(".aw-desk").inner_text()
            assert (text in desk) == (tier in ("paid", "today")), (day, tier, desk)
            shot(g, "news-" + str(day) + "-" + tier)
    g.close()


def patrol(browser, url, _):
    g = Game(browser, url, 1366, 768)
    page = g.page
    page.set_default_timeout(6000)
    page.evaluate("""key=>{
        const s=W.step(W.create(2030),'leave').s
        Object.assign(s,{loc:0,t:10*W.H,lastMeal:10*W.H,lastRest:5*W.H,
            tank:{id:'thin-0',raw:0,last:-1,prime:0}})
        delete s.parking
        Parking.arrive(s)
        s.t=11*W.H-5
        localStorage.setItem(key,JSON.stringify(s))
    }""", slot)
    g.reload()
    g.go("nav:radio", "airwave:enter:radio")
    by_scale(page, 968)
    page.locator(".aw-record").click()
    held = g.data()
    assert held["parking"]["position"] == "impound" and "airwaveShift" not in held
    assert not held["airwave"]["tickets"][0]["clips"]
    assert not page.locator(".aw-desk").count()
    g.reload()
    assert g.data() == held
    g.go("nav:radio")
    assert page.locator(".bc-radio").is_visible() and not page.locator(".aw-link").count()
    g.close()


def audio(browser, url, _):
    g = Game(browser, url, 1366, 768, sound=True)
    page = g.page
    page.set_default_timeout(6000)
    def seekable(route):
        response = route.fetch()
        data = response.body()
        first = int(route.request.headers.get("range", "bytes=0-").split("=")[1].split("-")[0])
        route.fulfill(status=206, body=data[first:], content_type="audio/mpeg", headers={
            "Accept-Ranges": "bytes", "Content-Range": f"bytes {first}-{len(data)-1}/{len(data)}"
        })
    page.route("**/ost/*.mp3", seekable)
    page.add_init_script("""window.decks=[]
        window.Audio = new Proxy(window.Audio, { construct(target,args) {
            const media=Reflect.construct(target,args)
            window.decks.push(media)
            return media
        }})
        window.level=()=>Math.max(0,...decks.filter(d=>!d.muted && !d.paused).map(d=>d.volume))""")
    g.fixture(13, 2)
    g.go("nav:radio", "radio:mode-1", "radio:dial-1")
    page.wait_for_function("decks.at(-1)?.volume > .4 && decks.at(-1).seekable.length && decks.at(-1).seekable.end(0) > 24")
    page.locator('.bc-radio [data-radio="seek"]').evaluate("""bar=>{
        bar.value=24
        bar.dispatchEvent(new Event("input",{bubbles:true}))
    }""")
    page.wait_for_function("decks.at(-1).currentTime >= 24")
    original = page.evaluate("Radio.status()")
    g.go("airwave:enter:radio")
    page.wait_for_function("level() === 0")
    by_scale(page, 968)
    saved = page.evaluate("JSON.parse(localStorage['empty-van.radio.v1']).seek")
    assert saved >= 24
    page.wait_for_function("level() > .4")
    page.locator(".aw-tools input").press("Home")
    page.wait_for_function("level()===0 && Radio.status().volume===0")
    page.locator(".aw-tools input").press("End")
    page.wait_for_function("level()>.98 && Radio.status().volume===1")
    by_scale(page, 924)
    page.wait_for_function("decks.at(-1).readyState >= 2 && decks.at(-1).currentTime < 5")
    assert page.evaluate("Radio.status().id") == original["id"]
    page.locator(".aw-leave").click()
    restored = page.evaluate("decks.at(-1).currentTime")
    assert saved - .1 <= restored < saved + 2, (saved, restored)
    assert page.evaluate("Radio.status().id") == original["id"]
    g.go("close", "nav:area:8")
    g.button("travel:8").click()
    assert "FM 弱" in page.locator(".dc-route").inner_text()
    page.wait_for_function("Math.abs(level() - .18) < .001")
    shot(g, "tunnel")
    g.drive()
    page.wait_for_function("level()>.98")
    assert g.data()["loc"] == 8
    g.close()


web["check"](keyboard, touch, news, patrol, audio)
print("旧票夹 · 键盘、手拧触控、错误改圈、静音大字、刷新、明日简讯、巡查代管、原曲进度与隧道衰减通过")
