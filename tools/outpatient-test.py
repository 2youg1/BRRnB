import runpy
from pathlib import Path

from outpatient_play import finish

web = runpy.run_path(str(Path(__file__).with_name("web-test.py")))
key = web["save_key"]


def load(game, zone=19, seed=2036, big=False, nose=False):
    page = game.page
    page.set_default_timeout(14000)
    page.evaluate(
        """([key, zone, seed, big, nose])=>{
      const s=W.step(W.create(seed,'easy'),'leave').s
      s.loc=zone
      if(nose) {
        s.t=Rhinitis.onset(s)+4*W.H
        s.lastRest=s.t-7*W.H
        s.lastMeal=s.t-2*W.H
        Supply.tick(s)
        Rhinitis.tick(s,{...W,note(){}})
        s.rhinitis.scene=0
      }
      s.conditioning={at:s.t,from:s.t,runs:[],motion:49,loss:.48,pressure:116,gly:4.94,a1c:5.24,ldl:2.52,tg:1.07,last:-1,difficulty:0,complaint:0}
      if(!W.validSave(s))throw Error('门诊存档异常')
      localStorage.setItem(key,JSON.stringify(s))
      localStorage.setItem('shangnanze.2030.pref.1',JSON.stringify({big,sound:!big,still:big}))
    }""",
        [key, zone, seed, big, nose],
    )
    game.reload()
    game.go(f"nav:area:{zone}", "nav:outpatient")


def photo(game, name):
    page = game.page
    page.mouse.move(1, 1)
    page.wait_for_timeout(375)
    game.layout()
    assert page.locator("#panels > .stage.outpatient").bounding_box() == dict(x=0, y=0, **page.viewport_size)
    assert not page.locator("#world").is_visible()
    assert not page.locator("#panels > .veil").count()
    cut = page.evaluate("""()=>[...document.querySelectorAll('.op-print i,.op-caption,.op-head b,.op-head i,.op-head button')].filter(e=>{
      const {left,top,right,bottom}=e.getBoundingClientRect()
      return left < -1 || top < -1 || right>innerWidth+1 || bottom>innerHeight+1
    }).map(e=>e.innerText)""")
    assert not cut, (name, cut)
    page.screenshot(path=web["root"] / "local" / ("op-" + name + ".png"))
    print(name, page.locator(".op-caption").inner_text(), flush=True)
    assert page.evaluate("key => W.validSave(JSON.parse(localStorage.getItem(key)))", key)


def desktop(browser, url, _):
    game = web["Game"](browser, url, 1280, 720, sound=True)
    page, go, data = game.page, game.go, game.data
    load(game)
    photo(game, "desk")

    def drag(a, b):
        game.button(a).drag_to(game.button(b))

    drag("outpatientview:form:take", "outpatientview:slot")
    photo(game, "queue")
    drag("outpatientview:paper:meal", "outpatientview:clip")
    photo(game, "ready")
    code = page.locator(".op-print.op-number i").last.inner_text()
    page.locator('.op-room button[data-go^="outpatient:door:"][aria-label$="' + code + '"]').click()
    photo(game, "pay")
    drag("outpatientview:money:mobile", "outpatientview:scanner")
    photo(game, "lab")
    go("outpatient:give")
    photo(game, "error")
    cells = page.locator(".op-print.op-cell").all_inner_texts()
    rail = game.button("outpatientview:mark")
    for i in range(cells.index(code)):
        rail.press("ArrowRight")
    game.button("outpatientview:length").press("End")
    go("outpatient:give")
    photo(game, "receipt")
    drag("outpatientview:reply", "outpatient:collect")
    assert len(data()["clinic"]["reports"]) == 1
    load(game, 3)
    photo(game, "bay")
    go("outpatientview:form:visit")
    finish(page, "visit")
    photo(game, "return")
    go("outpatientview:form:lab")
    finish(page, "lab")
    go("outpatientview:form:review")
    finish(page, "review")
    go(
        "outpatientview:form:fill",
        "outpatient:ticket:fill",
        "outpatientview:paper:script",
        "outpatient:pin:script",
    )
    code = page.locator(".op-print.op-number i").last.inner_text()
    page.locator('.op-room button[data-go^="outpatient:door:"][aria-label$="' + code + '"]').click()
    photo(game, "bill")
    go("outpatientview:money:mobile", "outpatient:pay:mobile")
    photo(game, "pharmacy")
    money = data()["l"]["cash"]
    while not game.button("outpatient:give").count():
        front = page.locator('.op-room [data-drag^="front"]').first
        i = front.get_attribute("data-go").split(":")[-1]
        front.click()
        back = page.locator('.op-room [data-drag="box' + i + '"]')
        label = back.get_attribute("aria-label")
        if code in label and "封好" in label:
            back.drag_to(page.locator('.op-room [aria-label="药袋"]'))
        else:
            saved = data()
            back.click()
            assert data() == saved
            assert page.locator(".op-bad").count()
    photo(game, "bag")
    go("outpatient:give", "outpatient:collect")
    assert data()["l"]["cash"] == money
    assert data()["clinic"]["pickup"]["t"] == data()["t"]
    game.close()


def mobile(browser, url, _):
    game = web["Game"](browser, url, 320, 640, touch=True)
    page = game.page
    load(game, 9, big=True, nose=True)
    photo(game, "small")
    game.button("outpatientview:form:nose").tap()
    game.button("outpatient:ticket:nose").tap()
    photo(game, "wallet")
    game.button("outpatientview:paper:nose").tap()
    game.button("outpatient:pin:nose").tap()
    code = page.locator(".op-print.op-number i").last.inner_text()
    page.locator('.op-room button[data-go^="outpatient:door:"][aria-label$="' + code + '"]').tap()
    photo(game, "smallpay")
    game.button("outpatientview:money:paper").tap()
    game.button("outpatient:pay:paper").tap()
    photo(game, "calendar")
    before = game.data()
    game.button("outpatient:give").tap()
    assert game.data() == before
    game.button("outpatient:memory:wake").tap()
    game.button("outpatient:memory:ticket").tap()
    target = page.locator(".op-print.op-light").first.inner_text()
    for cell in page.locator(".op-print.op-cell").all():
        month, day = map(int, cell.inner_text().split("."))
        if str(month) + "月" + str(day) + "日" in target:
            r = cell.bounding_box()
            page.touchscreen.tap(r["x"] + r["width"] / 2, r["y"] + r["height"] / 2)
            break
    game.reload()
    game.button("outpatient:give").tap()
    photo(game, "nosecard")
    assert game.data()["rhinitis"]["memory"]["choice"] == "ticket"
    game.button("outpatient:collect").tap()
    assert game.data()["rhinitis"]["visits"] == 1
    page.evaluate(
        """key=>{
      const s=JSON.parse(localStorage.getItem(key))
      s.loc=3
      s.t=s.rhinitis.consult-2*W.D
      s.lastRest=s.lastMeal=s.t
      Supply.tick(s)
      if(!W.validSave(s))throw Error('复诊存档异常')
      localStorage.setItem(key,JSON.stringify(s))
    }""",
        key,
    )
    game.reload()
    game.go("nav:area:3", "nav:outpatient")
    game.button("outpatientview:prior:nose").tap()
    photo(game, "month")
    game.button("outpatient:attach:nose").tap()
    assert game.data()["outpatientShift"]["paper"] == "nose"
    game.close()


def standby(browser, url, _):
    game = web["Game"](browser, url, 1024, 768, sound=True)
    page, go, data = game.page, game.go, game.data
    load(game, 19, 881)
    go("outpatientview:bird")
    assert "海鸥" in page.locator(".op-caption").inner_text()
    go("outpatientview:form:visit", "outpatient:ticket:visit")
    saved = data()
    sheet = page.locator('.op-room [data-drag="spent"],.op-room [data-drag="junk"]').first
    sheet.drag_to(game.button("outpatientview:clip"))
    assert data() == saved
    assert page.locator(".op-bad").count()
    game.button("outpatientview:paper:notes").drag_to(game.button("outpatientview:clip"))
    code = page.locator(".op-print.op-number i").last.inner_text()
    page.locator('.op-room button[data-go^="outpatient:door:"]:not([aria-label$="' + code + '"])').first.click()
    assert data()["t"] == saved["t"] + 4 * 60 and data()["l"] == saved["l"]
    photo(game, "requeue")
    saved = data()
    go("escape")
    assert not page.locator("#world").is_visible()
    assert page.locator("#panels.resting").count()
    go("escape")
    assert data() == saved
    game.reload()
    assert data() == saved
    code = page.locator(".op-print.op-number i").last.inner_text()
    game.button("outpatientview:folder").drag_to(
        page.locator('.op-room button[data-go^="outpatient:door:"][aria-label$="' + code + '"]')
    )
    before = data()
    cash = game.button("outpatientview:money:paper").bounding_box()
    machine = game.button("outpatientview:scanner").bounding_box()

    def center(d):
        return d["x"] + d["width"] / 2, d["y"] + d["height"] / 2

    page.mouse.move(*center(cash))
    page.mouse.down()
    page.mouse.move(*center(machine), steps=4)
    photo_path = web["root"] / "local" / "op-inhand.png"
    page.screenshot(path=photo_path)
    web["freeze_and_return"](page)
    page.mouse.up()
    assert data() == before
    go("outpatientview:money:paper", "outpatient:pay:paper")
    paid = data()
    assert paid["l"]["cash"] == before["l"]["cash"] - 1800
    go("outpatientview:early", "outpatientview:stay")
    assert data() == paid
    game.reload()
    assert data() == paid
    game.button("outpatientview:pencil").drag_to(game.button("outpatient:mark:rest"))
    photo(game, "consult")
    go("outpatient:give")
    done = data()
    assert "睡眠" in done["history"][-1]["text"]
    game.reload()
    assert data() == done
    photo(game, "handoff")
    game.button("outpatientview:reply").drag_to(game.button("outpatient:transfer:lab"))
    forwarded = data()
    assert forwarded["outpatientShift"]["paper"] == "request"
    assert forwarded["t"] == done["t"] and forwarded["l"] == done["l"]
    go("outpatient:leave", "nav:outpatient")
    game.button("outpatientview:prior:lab").drag_to(game.button("outpatientview:slot"))
    assert data() == forwarded
    go("outpatient:leave")
    assert not data().get("outpatientShift")
    page.wait_for_timeout(300)
    assert not page.locator(".op-exit,.op-room").count()
    game.close()


def supplies(browser, url, _):
    game = web["Game"](browser, url, 1180, 800)
    page, go, data = game.page, game.go, game.data
    load(game, 3)
    page.evaluate(
        """key=>{
      const s=JSON.parse(localStorage.getItem(key))
      s.localHeat={at:s.t,cell:null,mode:0,hand:null,bottle:false,filled:null,liner:false,body:0,fingers:0,warned:true,residue:null,wound:{at:s.t-80*60,seen:null,site:'hand'}}
      if(!W.validSave(s))throw Error('暖具存档异常')
      localStorage.setItem(key,JSON.stringify(s))
    }""",
        key,
    )
    game.reload()
    go(
        "nav:area:3",
        "nav:outpatient",
        "outpatientview:form:burn",
        "outpatient:ticket:burn",
        "outpatientview:paper:heat",
        "outpatient:pin:heat",
    )
    code = page.locator(".op-print.op-number i").last.inner_text()
    page.locator('.op-room button[data-go^="outpatient:door:"][aria-label$="' + code + '"]').click()
    go("outpatientview:money:mobile", "outpatient:pay:mobile")
    photo(game, "sealed")
    seal = game.button("outpatient:unwrap").bounding_box()
    mouse = page.mouse

    def tear(a, b):
        mouse.move(seal["x"] + seal["width"] * a, seal["y"] + seal["height"] * 0.5)
        mouse.down()
        mouse.move(seal["x"] + seal["width"] * b, seal["y"] + seal["height"] * 0.5, steps=5)
        mouse.up()

    before = data()
    tear(0.8, 0.3)
    assert data() == before
    tear(0.64, 0.97)
    assert data()["outpatientShift"]["unwrapped"]
    game.reload()
    assert data()["outpatientShift"]["unwrapped"]
    page.set_viewport_size({"width": 568, "height": 320})
    photo(game, "open")
    cell = page.locator(".op-print.op-cell").filter(has_text=code)
    r = cell.bounding_box()
    page.mouse.click(r["x"] + r["width"] / 2, r["y"] + r["height"] / 2)
    go("outpatient:give", "outpatient:collect")
    assert data()["localHeat"]["wound"]["seen"] == data()["t"]
    game.close()


if __name__ == "__main__":
    web["check"](desktop, mobile, standby, supplies, history=True)
