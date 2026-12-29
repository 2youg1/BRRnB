from pathlib import Path
from runpy import run_path
from dock_play import finish_dock

web = run_path(str(Path(__file__).with_name("web-test.py")))
Game, check, key, root = (web[name] for name in ("Game", "check", "save_key", "root"))
capture = root / "local" / "driving"
capture.mkdir(exist_ok=True, parents=True)
keys = {"left": "ArrowLeft", "gas": "ArrowUp", "center":"x", "coast":"s", "reverse":"r", "right": "ArrowRight", "brake": "ArrowDown",
        "lmirror": "q", "rmirror": "e", "beam": "f", "blade": "w", "cloth": "c", "demist": "d", "warm": "h"}


def load(game, hour, target, still=True, big=False, winter=False):
    page = game.page
    page.evaluate("""([key,hour,still,big,winter])=>{
        const s = winter ? W.create(2030,'ice') : W.step(W.create(2030,'easy'),'leave').s
        if (!winter) Object.assign(s,{t:hour*W.H,lastMeal:hour*W.H,lastRest:(hour-7)*W.H})
        if (!W.validSave(s)) throw Error('无效路况')
        localStorage.setItem(key,JSON.stringify(s))
        localStorage.setItem('shangnanze.2030.pref.1',JSON.stringify({still,sound:false,big}))
    }""", [key, hour, still, big, winter])
    game.reload()
    start = game.data()
    minutes = page.evaluate("([key,to])=>{let s=JSON.parse(localStorage.getItem(key));return W.road(s,s.loc,to).min}", [key,target])
    game.go("atlas", "nav:area:" + str(target))
    game.button("travel:" + str(target)).click()
    assert game.data()["journey"]["to"] == target
    assert not game.button("drive:on").count()
    assert not game.errors
    game.layout()
    return start["t"] + minutes * 60


def shot(game, name):
    game.layout()
    game.page.screenshot(path=str(capture / (name + ".png")))


def keyboard(game, action):
    game.page.keyboard.press(keys[action.split(":")[1]])
    game.layout()


def drag(game, selector, sign, touch=False):
    page = game.page
    el = page.locator(selector)
    box = el.bounding_box()
    x, y = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
    width = sign * box["width"] * .36
    if not touch:
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x + width, y, steps=5)
        assert page.locator(".dc-choice").count()
        page.mouse.up()
    else:
        session = page.context.new_cdp_session(page)
        for i in range(7):
            point = {"x": x + width*i/5, "y": y}
            session.send("Input.dispatchTouchEvent", {
                "type": "touchStart" if i == 0 else "touchMove" if i < 6 else "touchEnd",
                "touchPoints": [point] if i < 6 else []
            })
        session.detach()
    game.layout()


def desktop(browser, url, _):
    game = Game(browser, url, 1260, 920)
    page = game.page
    page.add_init_script("""{
        window.seen=[]
        document.addEventListener('animationstart',e=>window.seen.push(e.animationName))
    }""")
    eta = load(game, 21, 5, still=False)
    page.wait_for_function("seen.includes('dc-roll-out')")
    before = game.data()
    page.wait_for_timeout(1120)
    shot(game,"night")
    assert game.data() == before
    keyboard(game, "drive:left")
    turned = game.data()
    game.go("drive:gas")
    assert game.data() == turned
    assert "盲区" in page.locator("#notice").inner_text()
    keyboard(game,"drive:center")
    assert game.road_action() == "drive:lmirror"
    game.go("drive:lmirror")
    page.wait_for_timeout(550)
    mirror = page.locator(".dc-port canvas").evaluate("el=>el.toDataURL()")
    assert "黄顶出租" in page.locator(".dc-look").inner_text()
    shot(game,"mirror")
    held = game.data()
    page.keyboard.press("Escape")
    assert page.locator(".deck-settings").count()
    page.keyboard.press("ArrowLeft")
    assert game.data() == held
    page.keyboard.press("Escape")
    game.reload()
    assert game.data() == held
    assert "黄顶出租" in page.locator(".dc-look").inner_text()
    game.go("drive:brake")
    page.wait_for_timeout(650)
    assert page.locator(".dc-port canvas").evaluate("el=>el.toDataURL()") != mirror
    assert "空了" in page.locator(".dc-look").inner_text()
    drag(game,".dc-wheel",-1)
    assert game.data()["journey"]["cab"]["axle"]["angle"] == -2
    view = page.locator(".dc-pane canvas").evaluate("el=>el.toDataURL()")
    for action in ("gas","gas","center"):
        keyboard(game,"drive:" + action)
    page.wait_for_timeout(500)
    assert page.locator(".dc-pane canvas").evaluate("el=>el.toDataURL()") != view
    assert game.data()["journey"]["cab"]["axle"]["x"] < -120
    keyboard(game,"drive:gas")
    keyboard(game,"drive:gas")
    assert game.data()["journey"]["cab"]["step"] == 1
    assert game.road_action() == "drive:beam"
    page.keyboard.press("f")
    assert "中间有坑" in page.locator(".dc-look").inner_text()
    shot(game,"headlights")
    for _ in range(16):
        if page.locator(".dc-signs:not(.dc-caution)").count():
            break
        keyboard(game, game.road_action())
    assert page.locator(".dc-signs span").count() == 3
    assert "城南货场" in page.locator(".dc-signs").inner_text()
    shot(game,"junction")
    assert game.road_action() == "drive:lmirror"
    for _ in range(3):
        keyboard(game,"drive:gas")
    missed = game.data()
    assert missed["journey"]["cab"]["missed"]
    assert "回线" in page.locator(".dc-look").inner_text()
    game.reload()
    assert game.data() == missed
    game.drive(lambda action: keyboard(game,action))
    assert game.data()["loc"] == 5 and game.data()["t"] == eta + 300
    assert page.locator(".ra-arrive").count()
    game.close()
    print("夜路、驾驶室动效、急停、闪灯、键盘转弯、绕行与中途恢复通过",flush=True)


def touch(browser, url, _):
    game = Game(browser,url,320,690,touch=True)
    page = game.page
    page.emulate_media(reduced_motion="reduce")
    eta = load(game, 10, 1, big=True, winter=True)
    assert not page.locator(".dc-cab").evaluate("el=>el.getAnimations({subtree:true}).length")
    assert page.locator("body.still.large").count()
    assert "起雾" in page.locator(".dc-look").inner_text()
    shot(game,"fog")
    drag(game,".dc-pane",1,True)
    assert game.data()["journey"]["cab"]["cloth"]
    assert game.road_action() == "drive:blade"
    game.button("drive:blade").tap()
    assert game.data()["journey"]["cab"]["blade"]
    raw = game.data()["tank"]["raw"]
    for action in ["warm","demist"]:
        game.button("drive:" + action).tap()
        current = game.data()["tank"]["raw"]
        assert current < raw
        raw = current
    while game.road_action() not in ("drive:left","drive:right"):
        game.button(game.road_action()).tap()
    shot(game,"ice")
    drag(game,".dc-wheel",1 if game.road_action()=="drive:right" else -1,True)
    assert abs(game.data()["journey"]["cab"]["axle"]["angle"]) == 2
    for _ in range(7):
        if game.data()["journey"]["cab"]["step"]:
            break
        game.button(game.road_action()).tap()
    assert game.data()["journey"]["cab"]["step"] == 1
    state = game.data()
    page.locator("button[data-ra-mode='1']").tap()
    assert page.locator(".ra-chart:visible").count()
    page.keyboard.press("ArrowUp")
    assert game.data() == state
    page.locator("button[data-ra-mode='0']").tap()
    assert game.data() == state

    def tap(action):
        if page.locator(".dc-signs:not(.dc-caution)").count():
            shot(game,"small-signs")
        game.button(action).tap()
        game.layout()
    game.drive(tap)
    assert game.data()["loc"] == 1 and game.data()["t"] == eta
    game.close()
    print("320 大字、触屏擦窗与打轮、暖风除雾、导航、静音减动通过",flush=True)


def return_trip(browser,url,_):
    game = Game(browser,url,1100,865)
    load(game,10,8)
    start = game.data()
    shot(game,"day")
    game.page.locator(".dc-shoulder summary").click()
    game.go("drive:stop")
    assert game.data()["t"] == start["t"]+1800
    assert not game.button("drive:stop").count()
    page = game.page
    page.locator(".ra-modes button").filter(has_text="暖房").click()
    assert page.locator(".ra-rest:visible").count()
    page.locator("button[data-ra-mode='0']").click()
    page.locator(".dc-shoulder summary").click()
    game.go("drive:back")
    assert game.data()["journey"]["cab"]["back"]
    assert not game.button("drive:back").count()
    game.drive()
    assert game.data()["loc"] == start["loc"] and "journey" not in game.data()
    assert game.data()["tank"]["raw"] == start["tank"]["raw"]
    assert game.data()["l"]["cash"] == start["l"]["cash"]
    game.close()
    print("暖房接水、半程回车、手动返程和预扣一次通过",flush=True)


def handoff(game):
    page = game.page
    stage = page.locator("#panels > .stage.waybill")
    assert stage.count() == 1 and not page.locator("#world").is_visible()
    assert "等你交接" in stage.locator(".wd-next").inner_text()
    task = game.data()["bench"]["task"]
    assert task["title"] in stage.locator(".jt-tab").inner_text()
    assert stage.locator(".jt-pick").count() == len(task["items"])
    assert stage.locator(".scroll").evaluate("el=>el.scrollTop===0 && el.scrollWidth<=el.clientWidth+1")
    assert stage.locator(".jt-brief,.jt-pick").evaluate_all("""els=>els.every(el=>{
        const {top,bottom,left,right}=el.getBoundingClientRect()
        return top>=0 && bottom<=innerHeight+1 && left>=0 && right<=innerWidth+1 &&
            el.scrollWidth<=el.clientWidth+1 && el.contains(document.elementFromPoint((left+right)/2,(top+bottom)/2))
    })"""), page.viewport_size


def freight(browser, url, _):
    game = Game(browser,url,1024,868)
    page = game.page
    page.evaluate("""key=>{
        const s=W.step(W.create(2030,'easy'),'leave').s
        Object.assign(s,{t:10*W.H,lastMeal:10*W.H,lastRest:3*W.H})
        const j=W.orders(s).find(j=>j.from===s.loc && j.type==='lock' && !j.pro)
        const load=W.step(W.step(s,'reserve',j.id).s,'load').s
        if (!load.dockShift || !W.validSave(load)) throw Error('没有待运的货')
        localStorage.setItem(key,JSON.stringify(load))
    }""", key)
    game.reload()
    finish_dock(page)
    game.button("deliver").click()
    start = game.data()
    assert not start["bench"]["cab"]["done"] and not page.locator(".jobsim").count()
    assert not game.button("drive:on").count() and not game.button("drive:back").count()
    keyboard(game, "drive:warm")
    mirror = game.road_action()
    assert mirror in ("drive:lmirror", "drive:rmirror")
    keyboard(game, mirror)
    state = game.data()
    assert state["job"]["roadSpent"] == start["tank"]["raw"] - state["tank"]["raw"] > 0
    for action in ("escape", "nav:settings"):
        game.go(action)
        assert page.locator("#panels.resting .deck-settings").count() == 1
        game.go("close")
        assert page.locator("#panels > .stage.driving").count() == 1
        assert not page.locator("#world").is_visible()
        assert page.locator("#scene").evaluate("el => el.inert")
        assert game.data() == state
    game.reload()
    assert game.data() == state
    shot(game,"freight")
    game.drive()
    assert game.data()["bench"]["cab"]["done"] and page.locator(".jobsim").count()
    stopped = game.data()
    for w, h in [(1280, 720), (772, 1026), (320, 568), (844, 390)]:
        page.set_viewport_size({"width": w, "height": h})
        handoff(game)
    page.set_viewport_size({"width": 1280, "height": 720})
    shot(game, "handoff")
    page.locator("button[data-ra-mode='1']").click()
    assert page.locator("[data-ra-shot='1']:visible").count()
    page.locator("button[data-ra-mode='2']").click()
    assert page.locator("[data-ra-shot='2']:visible").count()
    game.reload()
    assert game.data() == stopped
    for _ in range(start["bench"]["segments"] - 1):
        handoff(game)
        game.go("task:" + str(game.data()["bench"]["task"]["answer"]))
    assert page.locator(".dc-signs span").count() == 3
    assert "东站广场" in page.locator(".dc-look").inner_text()
    shot(game,"freight-exit")
    game.finish()
    door = game.data()
    assert door["loc"] == start["job"]["from"] and door["dockShift"]["trip"] == start["bench"]["duration"]
    finish_dock(page)
    signed = game.data()
    assert signed["loc"] == start["job"]["to"] and not signed["job"]
    assert signed["t"] - start["t"] == start["bench"]["duration"] * 60
    assert signed["tank"]["raw"] == state["tank"]["raw"]
    assert signed["garage"]["distance"] == start["job"]["route"]["km"]
    game.close()
    print("装货、在途换道与读档、工位、按牌驶出及实物交货通过",flush=True)


if __name__ == "__main__":
    check(desktop,touch,return_trip,freight)
