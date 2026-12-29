from pathlib import Path
import runpy

web = runpy.run_path(str(Path(__file__).with_name("web-test.py")))
Game = web["Game"]
check = web["check"]


def dining_and_work(browser, url, _work):
    game = Game(browser, url, 320, 568)
    page = game.page
    go = game.go
    game.fixture(12, 1)
    go("nav:settings", "large", "close", "nav:area:1", "site:1", "nav:galley")
    game.layout()
    before = game.data()
    assert page.locator(".gy-scene").evaluate("el=>!el.getAnimations({subtree:true}).length")
    go("galleyview:bird", "galleyview:tips", "galleyview:log", "galleyview:menu", "galleyview:side:radish")
    game.layout()
    go("galley:order:eel.radish")
    assert "脆萝卜" in page.locator(".confirm").inner_text()
    go("no", "galley:take", "no")
    assert before == game.data()
    go("galley:take", "yes")
    game.layout()
    assert "赶船赏" in page.locator(".gy-strip").inner_text()
    page.wait_for_function("""() => parseFloat(document.querySelector('.gy-watch time').textContent) < 35""")
    assert not game.data()["galleyShift"]["steps"]
    game.button("galley:lay:left.eel").focus()
    page.keyboard.press("Enter")
    recorded = game.data()["galleyShift"]
    assert recorded["steps"][0][0] == "lay"
    assert recorded["steps"][0][1].startswith("left.eel~")
    assert int(recorded["steps"][0][1].split("~")[-1]) > 0
    assert "差3格" in page.locator(".gy-left").inner_text()
    game.layout()
    pre = game.data()
    go("escape")
    assert page.locator(".sheet.deck-settings").count()
    paused = game.data()
    hold = paused["galleyShift"]["clock"]
    assert hold > 0
    assert paused == {**pre, "galleyShift": {**recorded, "clock": hold}}
    page.wait_for_timeout(320)
    assert paused == game.data()
    go("close")
    assert paused == game.data()
    page.wait_for_timeout(150)
    game.reload()
    resumed = game.data()["galleyShift"]
    assert resumed["steps"] == recorded["steps"] and resumed["clock"] > hold
    left = 35000 - int(recorded["steps"][0][1].split("~")[-1]) - resumed["clock"]
    assert int(page.locator(".gy-watch").get_attribute("data-left")) == left
    go("galley:fire:left", "galley:fire:even", "galley:flip:left")
    assert game.button("galley:lift:left").is_disabled()
    go("galley:side:radish", "galley:lift:left")
    assert game.button("galley:serve").is_disabled()
    go("galley:side:kelp", "galley:serve")
    assert "galleyShift" not in game.data()
    assert game.data()["l"]["cash"] - before["l"]["cash"] in (700, 900)
    go("galley:take", "yes", "galley:lay:left.mackerel", "galley:lay:right.tofu")
    assert "鲅鱼柳" in page.locator(".gy-left").inner_text()
    assert "老豆腐" in page.locator(".gy-right").inner_text()
    game.layout()
    go("galley:fire:right", "galley:fire:right")
    assert "焦黑" in page.locator(".gy-right").inner_text()
    go("galley:clean:right", "galley:quit", "yes")
    cash = game.data()["l"]["cash"]
    go("galley:order:soup", "yes")
    assert game.data()["l"]["cash"] == cash - 1400
    game.reload()
    assert game.data()["galleyShift"]["phase"] == "cook"
    go("galleyview:season:vinegar", "galley:cook:vinegar")
    assert game.data()["galleyShift"]["phase"] == "collect"
    game.layout()
    go("galley:collect")
    game.button("galley:eat").focus()
    page.keyboard.press("Space")
    assert game.data()["eaten"][-1]["label"] == "鱼丸汤面"
    assert "galleyShift" not in game.data()
    game.layout()
    assert "醋香" in page.locator(".gy-finish").inner_text()
    paid = game.data()
    go("galleyview:return")
    assert game.data() == paid
    game.close()


def surroundings(browser, url, _work):
    game = Game(browser, url, 1280, 900)
    page = game.page
    go = game.go
    game.fixture(14, 1)
    go("nav:settings", "still", "close", "nav:area:1", "site:1", "nav:galley")
    assert page.locator(".gy-view").evaluate("el=>el.classList.contains('gy-enter')")
    assert page.locator(".gy-scene").evaluate("el=>el.getAnimations({subtree:true}).length>10")
    go("galleyview:chat", "galley:take", "yes")
    source = page.locator(".gy-tray [data-raw]")
    source.drag_to(page.locator(".gy-valve"))
    assert not game.data()["galleyShift"]["steps"]
    source.drag_to(page.locator(".gy-left .gy-grip"))
    assert game.data()["galleyShift"]["steps"][0][1].startswith("left.eel~")
    pan = page.locator(".gy-left .gy-grip")
    pan.drag_to(page.locator(".gy-left .gy-pan-title"))
    assert [step[0] for step in game.data()["galleyShift"]["steps"]] == ["lay", "flip"]
    assert page.locator(".gy-left").evaluate("el=>el.classList.contains('gy-touch')")
    game.layout()
    go("galley:quit", "yes")
    game.fixture(12, 8)
    go("nav:area:8", "site:1", "nav:galley")
    assert not game.button("galley:take").count()
    assert "鸡蛋盖饭" in game.button("galley:order:local").inner_text()
    go("galley:order:local", "yes", "galleyview:season:chili")
    assert page.locator(".gy-dining .gy-shaker").count()
    go("galley:cook:chili")
    assert page.locator(".gy-dining .gy-from-stove").evaluate(
        "el => el.getAnimations().some(x => x.animationName === 'gy-pass-over')")
    go("galley:collect", "galley:eat")
    assert game.data()["eaten"][-1]["label"] == "鸡蛋盖饭"
    game.layout()
    game.close()


def table_service(browser, url, _work):
    game = Game(browser, url, 1024, 768)
    game.fixture(12, 1)
    page = game.page
    game.go("nav:area:1", "site:1", "nav:galley")
    before = game.data()["l"]["cash"]
    for table, keys in enumerate(["q12a7zf", "q9eadzcf", "8ead2zcf", "922eadzqca2zf"]):
        game.go("galley:take", "yes")
        if table >= 2:
            page.keyboard.press("Tab")
            page.keyboard.press("Enter")
        for key in keys:
            page.keyboard.press(key)
        state = game.data()
        assert "galleyShift" not in state, (table, state.get("galleyShift"))
        assert len([r for r in state["l"]["entries"] if r["id"].startswith("galley/")]) == table + 1
        assert page.locator(".gy-delivered").count()
        game.layout()
    assert not game.button("galley:take").count()
    assert before + 4500 <= game.data()["l"]["cash"] <= before + 5900
    game.go("galleyview:log")
    assert page.locator(".gy-book").inner_text().count("赶船赏") == 4
    paid = game.data()
    game.reload()
    assert game.data() == paid
    game.close()


def touch(browser, url, _work):
    class Device:
        def new_page(self, **args):
            return browser.new_page(**args, has_touch=True, reduced_motion="reduce")

    game = Game(Device(), url, 320, 568)
    game.fixture(12, 1)
    page = game.page
    game.go("nav:settings", "large", "still", "close", "nav:area:1", "site:1", "nav:galley")
    assert page.locator(".gy-scene").evaluate("el=>!el.getAnimations({subtree:true}).length")
    game.go("galley:take", "yes")
    game.button("galley:lay:left.eel").tap()
    game.button("galley:fire:left").tap()
    game.button("galley:fire:even").tap()
    page.locator(".gy-left .gy-grip").tap()
    game.button("galley:side:kelp").tap()
    page.locator(".gy-left .gy-grip").tap()
    assert game.button("galley:serve").is_enabled()
    game.layout()
    game.button("galley:serve").tap()
    assert "galleyShift" not in game.data()
    game.button("galleyview:side:kimchi").tap()
    game.button("galley:order:eel.kimchi").tap()
    game.button("yes").tap()
    for action in ["galleyview:season:pepper", "galley:cook:pepper", "galley:collect", "galley:eat"]:
        game.button(action).tap()
        game.layout()
    assert game.data()["eaten"][-1]["label"] == "蒲烧鳗鱼饭配辣白菜"
    game.close()


def stopwatch(browser, url, _work):
    game = Game(browser, url, 1120, 820)
    page = game.page
    game.fixture(12, 1)
    page.clock.install()
    game.go("nav:area:1", "site:1", "nav:galley", "galley:take", "yes")
    page.clock.fast_forward(1600)
    page.evaluate("""() => {
        Object.defineProperty(document, 'hidden', {configurable:true, value:true})
        document.dispatchEvent(new Event('visibilitychange'))
    }""")
    hidden = game.data()
    assert hidden["galleyShift"]["clock"] >= 1600
    page.clock.fast_forward(75000)
    assert game.data() == hidden
    page.evaluate("""() => {
        delete document.hidden
        document.dispatchEvent(new Event('visibilitychange'))
    }""")
    assert int(page.locator(".gy-watch").get_attribute("data-left")) == 35000 - hidden["galleyShift"]["clock"]
    page.clock.fast_forward(800)
    page.evaluate("""() => {
        Object.defineProperty(document, 'hasFocus', {configurable:true, value:()=>false})
        window.dispatchEvent(new Event('blur'))
    }""")
    blurred = game.data()
    assert blurred["galleyShift"]["clock"] >= hidden["galleyShift"]["clock"] + 800
    page.clock.fast_forward(72000)
    assert game.data() == blurred
    page.evaluate("""() => {
        delete document.hasFocus
        window.dispatchEvent(new Event('focus'))
    }""")
    game.go("galley:quit")
    frozen = game.data()
    page.clock.fast_forward(72000)
    assert game.data() == frozen
    game.go("no", "escape")
    frozen = game.data()
    page.clock.fast_forward(72000)
    assert game.data() == frozen
    game.go("close")
    assert int(page.locator(".gy-watch").get_attribute("data-left")) == 35000 - frozen["galleyShift"]["clock"]
    for key in "q12a7z":
        page.keyboard.press(key)
    assert "¥9" in game.button("galley:serve").inner_text()
    page.clock.fast_forward(60000)
    assert "已开船" in page.locator(".gy-watch").inner_text()
    assert "¥7" in game.button("galley:serve").inner_text()
    expired = game.data()
    assert expired["t"] - hidden["t"] == 360
    game.reload()
    assert game.data() == expired
    assert int(page.locator(".gy-watch").get_attribute("data-left")) == 0
    page.keyboard.press("f")
    assert game.data()["l"]["cash"] - hidden["l"]["cash"] == 700
    game.close()


if __name__ == "__main__":
    check(dining_and_work, surroundings, table_service, touch, stopwatch)
    print("渔港四桌双灶与各区堂食，窄屏大字、键盘、触控、拖拽、减动、进店动画、暂停与刷新通过")
