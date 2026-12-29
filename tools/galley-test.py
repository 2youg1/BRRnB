from pathlib import Path
import runpy

web = runpy.run_path(str(Path(__file__).with_name("web-test.py")))
Game = web["Game"]
check = web["check"]


def spot(page, name):
    return page.locator('[data-spot="'+name+'"]')


def hit(page, *names):
    for name in names:
        spot(page, name).click(timeout=4600)


def collect(page):
    number = page.locator('.gy-ticket b').inner_text().split()[1]
    page.get_by_role('button', name=number+' 号 · 取餐').click()
    page.get_by_role('button', name='空位').first.click()


def dining_and_work(browser, url, _work):
    game = Game(browser, url, 320, 568)
    page = game.page
    go = game.go
    game.fixture(12, 1)
    go("nav:settings", "large", "close", "nav:area:1", "site:1", "nav:galley")
    game.layout()
    before = game.data()
    assert page.locator(".gy-view").evaluate("el=>!el.getAnimations({subtree:true}).length")
    hit(page, "bird", "tips", "log", "menu", "jar.radish", "dish.eel")
    game.layout()
    assert "脆萝卜" in game.button("galley:order:eel.radish").inner_text()
    hit(page, "dish.eel", "shift", "shift")
    assert not page.locator(".confirm").count() and before == game.data()
    hit(page, "shift", "take")
    game.layout()
    assert "赶船赏" in page.locator(".gy-watch").inner_text()
    page.wait_for_function("""() => parseFloat(document.querySelector('.gy-watch time').textContent) < 35""")
    assert not game.data()["galleyShift"]["steps"]
    hit(page,"tool.cut","raw.eel","tool.glaze","raw.eel","rice","raw.eel")
    game.button("galley:lay:left.eel").focus()
    page.keyboard.press("Enter")
    recorded = game.data()["galleyShift"]
    assert [step[0] for step in recorded["steps"]] == ["cut","glaze","rice","lay"]
    assert recorded["steps"][-1][1].startswith("left.eel~")
    assert int(recorded["steps"][-1][1].split("~")[-1]) > 0
    assert "欠3火" in page.locator(".gy-pan-title").first.inner_text()
    game.layout()
    pre = game.data()
    go("escape")
    assert page.locator(".sheet.deck-settings").count()
    assert page.locator('#panels.resting').count() and not page.locator("#world").is_visible()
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
    left = 35000 - sum(int(step[1].split("~")[-1]) for step in recorded["steps"]) - resumed["clock"]
    assert int(page.locator(".gy-watch").get_attribute("data-left")) == left
    hit(page,"fire.left","fire.even","pan.left")
    assert not game.button("galley:lift:left").count()
    hit(page,"side.radish","lift.left")
    assert not game.button("galley:pass").count()
    hit(page,"side.kelp","tray")
    assert not game.button("galley:serve:1.right").count()
    hit(page,"lane.right","guest.0")
    assert "galleyShift" not in game.data()
    assert game.data()["l"]["cash"] - before["l"]["cash"] in (700, 900)
    hit(page,"shift","take","tool.cut","raw.mackerel","tool.cut","raw.tofu",
        "raw.mackerel","pan.left","raw.tofu","pan.right")
    assert "鲅鱼柳" in page.locator(".gy-left").inner_text()
    assert "老豆腐" in page.locator(".gy-right").inner_text()
    game.layout()
    hit(page,"fire.right","fire.right")
    assert "焦黑" in page.locator(".gy-right").inner_text()
    hit(page,"pan.right")
    go("galleyview:off","galley:quit")
    cash = game.data()["l"]["cash"]
    hit(page,"dish.0","pay")
    assert game.data()["l"]["cash"] == cash - 1400
    game.reload()
    assert game.data()["galleyShift"]["phase"] == "cook"
    hit(page,"spice.vinegar","ticket")
    assert game.data()["galleyShift"]["phase"] == "collect"
    game.layout()
    collect(page)
    game.button("galley:eat").focus()
    page.keyboard.press("Space")
    assert game.data()["eaten"][-1]["label"] == "鱼丸汤面"
    assert "galleyShift" not in game.data()
    game.layout()
    assert "醋香" in page.locator(".gy-speech").inner_text()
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
    assert page.locator(".gy-enter").count()
    before = page.locator(".gy-effects").evaluate("el=>el.toDataURL()")
    page.wait_for_timeout(200)
    assert page.locator(".gy-effects").evaluate("el=>el.toDataURL()") != before
    hit(page,"chat","shift","take")
    source = spot(page,"raw.eel")
    source.drag_to(spot(page,"fire.even"))
    assert not game.data()["galleyShift"]["steps"]
    for item in ['cut','glaze']:
        spot(page,"tool."+item).drag_to(source)
    source.drag_to(spot(page,"pan.left"))
    assert game.data()["galleyShift"]["steps"][-1][1].startswith("left.eel~")
    spot(page, "pan.left").hover()
    page.mouse.down()
    title = page.locator(".gy-pan-title").first.bounding_box()
    page.mouse.move(title["x"] + title["width"] / 2, title["y"] + title["height"] / 2, steps=5)
    page.mouse.up()
    assert [step[0] for step in game.data()["galleyShift"]["steps"]] == ["cut","glaze","lay","flip"]
    assert page.locator(".gy-left").evaluate("el=>el.classList.contains('gy-touch')")
    game.layout()
    go("galleyview:off","galley:quit")
    game.fixture(12, 8)
    go("nav:area:8", "site:1", "nav:galley")
    assert not game.button("galley:take").count()
    assert "鸡蛋盖饭" in spot(page,"dish.1").inner_text()
    hit(page,"dish.1","pay","spice.chili")
    assert page.locator(".gy-dining .gy-shaker").count()==4
    spot(page,"ticket").drag_to(spot(page,"chef"))
    assert page.locator(".gy-dining .gy-from-stove").evaluate(
        "el => el.getAnimations().some(x => x.animationName === 'gy-pass')")
    collect(page)
    go("galley:eat")
    assert game.data()["eaten"][-1]["label"] == "鸡蛋盖饭"
    game.layout()
    game.close()


def table_service(browser, url, _work):
    game = Game(browser, url, 1024, 768)
    game.fixture(12, 1)
    page = game.page
    game.go("nav:area:1", "site:1", "nav:galley")
    before = game.data()["l"]["cash"]
    for table, keys in enumerate(["v4n4sq12a7zf", "v4v5sq9eadzcf",
                                  "v5n5v4b4s5q8ead2zcf", "v5n5m4b4v6s5q922eadzqca2zf"]):
        game.button("galleyview:choose:work").focus()
        page.keyboard.press("Enter")
        game.button("galley:take").focus()
        page.keyboard.press("Space")
        for key in keys:
            page.keyboard.press(key)
        route=page.get_by_role("button", name="过道")
        assert route.count(), (table,game.data()["galleyShift"])
        page.keyboard.press(route.get_attribute("aria-keyshortcuts").lower())
        page.keyboard.press(str(table+1))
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
    assert page.locator(".gy-view").evaluate("el=>!el.getAnimations({subtree:true}).length")
    for key in ("shift","take","tool.cut","raw.eel","tool.glaze","raw.eel","rice","raw.eel",
                "pan.left","fire.left","fire.even","pan.left","side.kelp","lift.left"):
        spot(page,key).tap()
    assert game.button("galley:pass").is_enabled()
    game.layout()
    for key in ("tray","lane.right","guest.0"):
        spot(page,key).tap()
    assert "galleyShift" not in game.data()
    for key in ("jar.kimchi","dish.eel","pay","spice.pepper","ticket"):
        spot(page,key).tap()
        game.layout()
    page.get_by_role("button",name="01 号 · 取餐").tap()
    page.get_by_role("button",name="空位").first.tap()
    spot(page,"eat").tap()
    assert game.data()["eaten"][-1]["label"] == "蒲烧鳗鱼饭配辣白菜"
    game.close()


def stopwatch(browser, url, _work):
    game = Game(browser, url, 1120, 820)
    page = game.page
    game.fixture(12, 1)
    page.clock.install()
    game.go("nav:area:1", "site:1", "nav:galley", "galleyview:choose:work","galley:take")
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
    game.go("galleyview:off")
    frozen = game.data()
    page.clock.fast_forward(72000)
    assert game.data() == frozen
    game.go("galleyview:back", "escape")
    frozen = game.data()
    page.clock.fast_forward(72000)
    assert game.data() == frozen
    game.go("close")
    assert int(page.locator(".gy-watch").get_attribute("data-left")) == 35000 - frozen["galleyShift"]["clock"]
    for key in "v4n4sq12a7zfd":
        page.keyboard.press(key)
    assert "¥9" in spot(page,"carry").inner_text()
    page.clock.fast_forward(60000)
    assert "已开船" in page.locator(".gy-watch").inner_text()
    assert "¥7" in spot(page,"carry").inner_text()
    expired = game.data()
    assert expired["t"] - hidden["t"] == 600
    game.reload()
    assert game.data() == expired
    assert int(page.locator(".gy-watch").get_attribute("data-left")) == 0
    page.keyboard.press("d")
    page.keyboard.press("1")
    assert game.data()["l"]["cash"] - hidden["l"]["cash"] == 700
    game.close()


if __name__ == "__main__":
    check(dining_and_work, surroundings, table_service, touch, stopwatch)
    print("渔港四桌双灶与各区堂食，窄屏大字、键盘、触控、拖拽、减动、进店动画、暂停与刷新通过")
