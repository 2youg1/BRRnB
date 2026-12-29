from pathlib import Path
import runpy

tools = Path(__file__).resolve().parent
web = runpy.run_path(str(tools / "web-test.py"))
captures = web["root"] / "local" / "curb"


def street(browser, url, _work):
    game = web["Game"](browser, url, 1366, 768, touch=True)
    page, go = game.page, game.go
    page.set_default_timeout(11000)
    captures.mkdir(exist_ok=True, parents=True)

    def photo(name):
        page.wait_for_timeout(180)
        game.layout()
        labels = page.locator(".ra-scene:visible svg text")
        assert labels.evaluate_all("""tags => tags.every(t => getComputedStyle(t).textShadow === 'none')""")
        page.screenshot(path=captures / (name + ".png"))
        print(name, flush=True)

    def enter(zone):
        go("atlas", "nav:area:" + str(zone))
        game.button("travel:" + str(zone)).click()
        game.drive()
        assert game.data()["loc"] == zone
        page.locator("#panels > .stage.curbside").wait_for()
        assert not page.locator(".sheet[role=dialog]").count()
        assert page.locator(".ra-arrive").count() == 1

    game.fixture(10, 0)
    enter(1)
    state = game.data()
    photo("arrival")
    for w, h in [(1024, 768), (390, 844), (320, 568), (568, 320), (1920, 700), (2560, 720), (1280, 720)]:
        page.set_viewport_size({"width": w, "height": h})
        photo("street-" + str(w))
    page.locator('[data-ra-mode="2"]').tap()
    photo("bay")
    assert page.locator(".ra-cut:visible").count() == 1
    page.keyboard.press("Escape")
    assert page.locator(".ra-arrive:visible").count() == 1
    page.locator('[data-ra-mode="1"]').click()
    photo("route")
    assert page.locator(".ra-chart:visible").count() == 1
    assert page.locator(".ra-chart text").all_text_contents() == ["北岸工业园", "渔港市场", "北"]
    assert page.locator(".ra-chart").evaluate("""map=>{
        const van = map.querySelector('.ra-lead').getBoundingClientRect()
        return [...map.querySelectorAll('text')].every(e=>{
            const box=e.getBoundingClientRect()
            return van.bottom<box.top || van.top>box.bottom || van.left>box.right || van.right<box.left
        })
    }""")
    for w, h in [(320, 568), (568, 320), (390, 844), (1920, 1080)]:
        page.set_viewport_size({"width": w, "height": h})
        photo("route-" + str(w))
        svg = page.locator(".ra-chart > svg")
        assert svg.count() == 1
        assert svg.locator("text").all_text_contents() == ["北岸工业园", "渔港市场", "北"]
        assert svg.evaluate("""(el, upright) => {
            const map = el.getBoundingClientRect()
            const box = el.viewBox.baseVal
            if ((box.width === 216) !== upright) return false
            if (upright && (map.width / box.width * 11 < 13 || map.height < 250)) return false
            return [...el.querySelectorAll("text")].every(t => {
                const r = t.getBoundingClientRect()
                return r.width && r.top >= map.top && r.bottom <= map.bottom &&
                    r.left >= map.left && r.right <= map.right
            })
        }""", w < h)
        assert game.data() == state
    page.set_viewport_size({"width": 1280, "height": 720})
    page.locator('[data-ra-mode="0"]').click()
    page.keyboard.press("ArrowLeft")
    assert page.locator(".cb-walk").evaluate("b=>b===document.activeElement")
    page.keyboard.press("ArrowLeft")
    assert page.locator(".cb-backstreet").evaluate("b=>b===document.activeElement")
    assert game.data() == state
    game.button("permit").click()
    page.locator(".camp").wait_for()
    assert game.data()["campShift"]["kind"] == "permit"
    go("camp:leave", "close")
    assert game.data()["l"] == state["l"]
    game.close()


def crossings(browser, url, _work):
    game = web["Game"](browser, url, 1280, 720, touch=True)
    page, go = game.page, game.go
    page.set_default_timeout(16000)
    captures.mkdir(exist_ok=True, parents=True)
    game.fixture(10, 0)
    go("nav:area:0", "nav:motors", "nav:motorpool", "nav:motorpool:2", "garage:contact:m02")
    zone = game.data()["garage"]["appointment"]["where"]
    game.button("travel:" + str(zone)).click()
    game.drive()
    assert game.data()["loc"] == zone
    page.locator(".cb-keys").wait_for()
    first = game.data()
    page.locator(".cb-keys").hover()
    game.layout()
    page.screenshot(path=captures / "keys.png")
    page.locator(".cb-keys").click()
    assert page.locator(".stage.motors").count()
    assert game.data() == first
    go("close")
    page.evaluate(
        """key=>{
        const s=W.step(W.create(2030),'leave').s
        const t=48*W.H-6*60
        Object.assign(s,{t,lastMeal:t,lastRest:t-7*W.H,thirst:0,waypoint:'bar-2'})
        if(!W.validSave(s)) throw Error('沿河地址无效')
        localStorage.setItem(key,JSON.stringify(s))
        localStorage.setItem('shangnanze.2030.pref.1',JSON.stringify({still:false,sound:false,big:true}))
    }""",
        web["save_key"],
    )
    game.reload()
    go("atlas", "nav:area:2")
    game.button("travel:2").click()
    game.drive()
    assert game.data()["loc"] == 2
    third = game.data()
    assert third["t"] >= 48 * 3600
    box = page.locator(".cb-notices")
    box.wait_for()
    assert game.button("nav:bar").count()
    assert game.button("nav:cat").count()
    assert game.button("nav:vet:2").count()
    assert page.locator(".cb-walker").count() == 1
    page.wait_for_timeout(1650)
    assert page.locator(".ra-arrive .ra-seated:visible").count() == 0
    assert page.locator(".cb-walker:visible").count() == 1
    page.locator(".cb-walk").focus()
    page.keyboard.press("ArrowLeft")
    assert page.locator(".cb-moving").count()
    page.keyboard.press("ArrowRight")
    page.wait_for_timeout(920)
    assert not page.locator(".cb-moving").count()
    for w, h in [(1280, 720), (390, 844), (568, 320), (320, 568)]:
        page.set_viewport_size({"width": w, "height": h})
        page.wait_for_timeout(150)
        game.layout()
        page.screenshot(path=captures / ("notice-" + str(w) + ".png"))
        for key in ["nav:bar", "nav:cat", "nav:vet:2"]:
            game.button(key).tap(trial=True)
    assert game.data() == third
    page.locator('[data-ra-mode="1"]').tap()
    portrait = page.locator(".ra-chart.cb-portrait > svg")
    portrait.wait_for()
    game.layout()
    assert portrait.locator("text").all_text_contents() == ["北岸工业园", "沿河老城", "北"]
    assert portrait.evaluate("""el => el.getBoundingClientRect().width / el.viewBox.baseVal.width * 11 >= 13""")
    page.screenshot(path=captures / "route-big.png")
    page.keyboard.press("Escape")
    assert game.data() == third
    game.button("nav:bar").tap()
    assert page.locator(".stage.tavern").count()
    assert game.data() == third
    game.close()
    print("沿河跨夜，路标、寄售会面、猫箱和诊所都能从街口走到。", flush=True)


if __name__ == "__main__":
    web["check"](street, crossings)
