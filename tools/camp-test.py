import runpy
from pathlib import Path
from camp_play import reverse

web = runpy.run_path(str(Path(__file__).with_name("web-test.py")))
key = web["save_key"]


def load(game, large=False, drunk=False):
    game.page.evaluate("""([key,big,drunk])=>{
        const s=W.step(W.create(2030),'leave').s
        Object.assign(s,{loc:2,t:22*W.H,lastMeal:22*W.H,lastRest:7*W.H,bed:'roll',schedule:[]})
        s.items.curtain=true
        s.curtain={hung:false,damp:0}
        s.gear={cloth:true}
        s.cabin={...Moisture.initial(W.weather(s)),water:140,frost:129}
        if(drunk) Object.assign(s.metabolism,{dose:60,ban:s.t+W.D,drinkAt:s.t})
        Parking.arrive(s)
        if(!W.validSave(s))throw Error('invalid save')
        localStorage.setItem(key,JSON.stringify(s))
        localStorage.setItem('shangnanze.2030.pref.1',JSON.stringify({big,sound:!big,still:big}))
    }""", [key, large, drunk])
    game.reload()


def photo(game, name):
    game.layout()
    page = game.page
    stage = page.locator("#panels > .stage.camp")
    clip = stage.bounding_box()
    assert clip == dict(x=0, y=0, **page.viewport_size)
    assert not page.locator("#panels > .veil, #panels > [role=dialog]").count()
    assert not page.locator("#world").is_visible()
    interior = stage.locator(".cp-interior")
    if interior.count():
        interior.locator("canvas.van-canvas").wait_for()
        page.locator(".cp-interior[data-ready]").wait_for()
        assert interior.bounding_box() == clip
    else:
        assert stage.locator("canvas").evaluate(
            "el => el.getContext('2d').getImageData(370,200,1,1).data[3]===255"
        )
    page.wait_for_timeout(320)
    page.screenshot(path=web["root"] / "local" / ("camp-" + name + ".png"), clip=clip)
    assert page.evaluate("key => W.validSave(JSON.parse(localStorage.getItem(key)))", key)


def drag(page, selector, other, amount=0):
    target = page.locator(selector)
    target.scroll_into_view_if_needed()
    start = target.bounding_box()
    end = page.locator(other).bounding_box()
    page.mouse.move(start["x"] + start["width"] * .5, start["y"] + start["height"] * .5)
    page.mouse.down()
    page.mouse.move(end["x"] + end["width"] * (.5 + amount), end["y"] + end["height"] * .5, steps=8)
    page.mouse.up()


def test_drive(browser, url, _):
    game = web["Game"](browser, url, 1280, 800, sound=True)
    page, go, data = game.page, game.go, game.data
    load(game)
    go("nav:rest", "nav:rest:480", "sleep:park:480")
    assert page.locator(".cp-live").count()
    assert page.locator(".cp-scene").evaluate("x=>x.getAnimations({subtree:true}).length") > 0
    photo(game, "entry")
    before = data()
    page.locator('[data-space="beam"]').hover()
    assert "限高" in page.locator(".cp-message").inner_text()
    assert not page.locator(".cp-watch").count()
    assert "过不去" not in page.locator(".cp-message").inner_text()
    page.mouse.move(5, 5)
    assert "白线" in page.locator(".cp-message").inner_text()
    go("campview:kiosk")
    page.locator('[data-space="lock"]').click()
    assert data() == before
    page.locator('[data-space="bus"]').click()
    go("camp:brake")
    assert data()["campShift"]["stage"] == "drive"
    brake = game.button("camp:brake")
    initial = brake.get_attribute("class")
    assert initial == "cp-hit cp-stop"
    assert brake.get_attribute("aria-describedby") == "cp-heading cp-mirrors"
    assert "后距" in page.locator("#cp-mirrors").inner_text()
    assert "cm" not in page.locator(".cp-radar").inner_text()
    photo(game, "turn")
    drag(page, ".cp-rim", ".cp-rim", .44)
    assert data()["campShift"]["steer"] == 2
    page.keyboard.press("ArrowDown")
    progress = data()
    assert len(progress["campShift"]["moves"]) == 1
    game.reload()
    assert data() == progress
    reverse(game)
    assert game.button("camp:brake").get_attribute("class") == initial
    assert "半米" in page.locator(".cp-back").inner_text()
    again = page.locator(".cp-again").bounding_box()
    assert again["x"] + again["width"] < page.locator(".cp-leave").bounding_box()["x"]
    photo(game, "reverse")
    page.keyboard.press("p")
    assert data()["campShift"]["stage"] == "cabin"
    parked = data()
    go("camp:leave")
    assert data()["campBay"]["spot"] == parked["campShift"]["spot"]
    game.reload()
    at_rest = data()
    go("nav:rest", "nav:rest:480", "sleep:rough:480")
    assert "车还在另一边" in page.locator(".cp-controls").inner_text()
    go("camp:leave")
    assert data() == at_rest
    game.reload()
    go("nav:rest", "nav:rest:480", "sleep:park:480")
    assert not page.locator(".cp-bayrow").count()
    go("camp:stay")
    assert data()["t"] == parked["t"] and data()["l"] == parked["l"]
    assert data()["campShift"]["spot"] == parked["campShift"]["spot"]
    assert game.button("sleep:park:480").is_disabled()
    go("camp:bed:lay", "yes")
    assert data()["bed"] == "bag"
    drag(page, ".cp-front", ".cp-rear")
    assert data()["campShift"]["head"] == "rear"
    go("camp:drape")
    assert data()["curtain"]["hung"]
    photo(game, "berth")
    go("campview:tab")
    assert "看不清" in page.locator(".cp-controls").inner_text()
    photo(game, "glass")
    drag(page, ".cp-wipe0", ".cp-wipe2")
    assert data()["campShift"]["wiped"] == 7 and data()["cabin"]["water"] == 0
    go("camp:listen", "camp:vent")
    assert data()["cabin"]["vent"]
    assert "05:20" in page.locator(".cp-controls").inner_text()
    photo(game, "clear")
    go("camp:again", "no")
    before = data()
    go("sleep:park:480", "no")
    assert data() == before
    go("sleep:park:480", "yes")
    wake = data()
    assert wake["dream"]["reason"] == "noise" and wake["t"] == 29 * 3600 + 1200
    assert len([e for e in wake["l"]["entries"] if "restBay" in e]) == 1
    game.reload()
    assert data() == wake
    go("nav:rest", "sleep:park", "camp:stay", "campview:tab")
    assert "已经开走" in page.locator(".cp-controls").inner_text()
    photo(game, "dawn")
    go("camp:leave")
    assert data() == wake
    game.close()
    print("倒车手势、键盘修正、存读档、挂帘擦窗与班车叫醒通过", flush=True)


class Touch:
    def __init__(self, browser):
        self.browser = browser

    def new_page(self, **kwargs):
        return self.browser.new_page(has_touch=True, reduced_motion="reduce", **kwargs)


def test_touch(browser, url, _):
    game = web["Game"](Touch(browser), url, 320, 680)
    page, go, data = game.page, game.go, game.data
    load(game, True)
    go("nav:area:2", "nav:parking", "permit")
    assert page.locator("body.large.still").count()
    assert not page.locator(".cp-live").count()
    assert page.locator(".cp-height").inner_text() in page.locator('[data-space="beam"]').get_attribute("aria-label")
    photo(game, "small-entry")
    page.locator('[data-space="wall"]').tap()
    assert "青线" in page.locator(".cp-message").inner_text()
    photo(game, "small-wall")
    for _ in range(2):
        game.button("camp:roll:back").tap()
        if "压着青线" in page.locator(".cp-message").inner_text():
            break
    assert "压着青线" in page.locator(".cp-message").inner_text()
    photo(game, "small-edge")
    reverse(game, touch=True)
    assert not page.locator(".cp-gold").count()
    go("camp:again")
    page.locator('[data-space="open"]').tap()
    photo(game, "small-turn")
    reverse(game, touch=True)
    game.button("camp:brake").tap()
    photo(game, "small-ticket")
    before = data()
    go("permit", "no")
    assert data() == before
    go("permit", "yes")
    assert data()["l"]["cash"] < before["l"]["cash"]
    assert not game.button("permit").count()
    load(game, True, True)
    go("nav:rest", "sleep:park")
    assert not page.locator(".cp-bayrow").count()
    go("camp:stay", "camp:bed:seat", "camp:head:rear")
    assert not game.button("camp:again").count()
    photo(game, "small-bed")
    go("campview:tab")
    photo(game, "small-glass")
    game.button("camp:wipe:0").tap()
    assert data()["campShift"]["wiped"] == 1
    go("camp:leave")
    assert not data().get("campShift")
    game.close()
    print("窄屏大字、减动静音、触摸日票与醉后原地车宿通过", flush=True)


if __name__ == "__main__":
    web["check"](test_drive, test_touch)
