import runpy
from laundry_play import finish_wash
from pathlib import Path

web = runpy.run_path(str(Path(__file__).with_name("web-test.py")))
Game = web["Game"]
check = web["check"]


def counter(browser, url, _work):
    game = Game(browser, url, 1280, 800)
    page = game.page
    go = game.go
    page.set_default_timeout(6000)
    game.fixture(11, 2)
    go("nav:settings", "still", "close", "nav:area:2", "site:1", "nav:laundry")
    names = page.locator(".lw-room").evaluate("""e=>e.getAnimations({subtree:true})
        .map(a=>a.animationName)""")
    assert "lw-arrive" in names, names
    canvas=page.locator(".lw-room canvas")
    def pixels():
        return canvas.evaluate("e=>e.toDataURL()")
    frame=pixels()
    page.wait_for_timeout(570)
    assert frame!=pixels()
    frame=pixels()
    page.wait_for_timeout(220)
    assert frame!=pixels()
    game.layout()
    start = game.data()
    go("laundryview:duck", "laundryview:chat", "laundryview:book", "laundryview:home", "laundryview:counter")
    assert game.data() == start
    go("laundry:use:worn", "laundryview:sort:0", "laundryview:sort:1")
    assert game.button("laundry:bag:01").is_disabled()
    go("laundryview:sort:1", "laundryview:sort:3", "laundry:bag:03")
    go("laundryview:spray:6", "laundryview:spray:10", "laundryview:spray:12")
    go("laundry:load:6ac", "laundryview:pay")
    assert "¥7" in page.locator(".lw-copy").inner_text()
    go("laundryview:pay")
    assert game.data()["l"]["cash"] == start["l"]["cash"]
    go("laundryview:pay", "laundry:coin")
    paid = game.data()
    assert paid["l"]["cash"] == start["l"]["cash"] - 700
    game.reload()
    assert game.data() == paid
    finish_wash(game)
    assert "laundryShift" not in game.data()
    assert game.data()["t"] == start["t"] + 28 * 60
    assert "实付 ¥7" in page.locator(".lw-talk").inner_text()
    go("laundryview:job:fold", "laundry:take:fold")
    page.locator(".lw-fabric").first.drag_to(page.locator(".lw-fabric").nth(1))
    folded = game.data()
    assert folded["laundryShift"]["steps"] == [["fold", "l"]]
    go("laundryview:lift")
    assert page.locator(".lw-through").count() and game.button("laundry:fold:r").is_disabled()
    go("laundryview:lift")
    assert game.data() == folded
    go("laundry:fold:r", "laundry:fold:d", "laundry:fold:d")
    assert "压在里面" in page.locator(".lw-error").inner_text()
    go("laundryview:ask:reset", "laundry:reset", "laundry:fold:d")
    game.reload()
    go("laundry:fold:d", "laundry:fold:l", "laundry:fold:r", "laundry:finish")
    assert game.data()["l"]["cash"] == paid["l"]["cash"] + 900
    go("laundryview:book")
    assert "铁瓶盖" in page.locator(".lw-copy").inner_text()
    game.layout()
    game.close()


def small(browser, url, _work):
    game = Game(browser, url, 320, 568)
    page = game.page
    go = game.go
    page.set_default_timeout(6000)
    game.fixture(11, 2)
    go("nav:settings", "large", "close", "nav:area:2", "nav:laundry")
    assert not page.locator(".lw-room").evaluate("e=>e.getAnimations({subtree:true}).length")
    game.layout()
    go("laundryview:job:iron", "laundry:take:iron")
    game.button("laundry:press:2").focus()
    page.keyboard.press("ArrowRight")
    assert page.evaluate("document.activeElement.dataset.go") == "laundry:press:3"
    page.keyboard.press("Enter")
    assert "斜" in page.locator(".lw-error").inner_text()
    game.layout()
    page.locator(".lw-here").drag_to(game.button("laundry:press:5"))
    assert game.data()["laundryShift"]["steps"][-1] == ["press", "5"]
    game.button("laundry:press:6").focus()
    assert page.locator(".lw-glide").count()
    page.keyboard.press("Enter")
    assert page.evaluate("document.activeElement.classList.contains('lw-here')")
    go("laundry:press:2", "laundry:press:3")
    game.reload()
    go("laundry:press:15", "laundry:press:14", "laundry:press:10")
    game.layout()
    game.button("laundry:finish").press("Enter")
    assert game.data()["l"]["entries"][-1]["amount"] == 1000
    go("laundryview:job:sock", "laundry:take:sock", "laundry:clip:0")
    assert "纸签" in page.locator(".lw-error").inner_text()
    game.layout()
    go("laundryview:ask:quit", "laundryview:ask:", "laundryview:ask:quit", "laundry:quit")
    go("laundryview:job:sock", "laundry:take:sock")
    page.locator(".lw-lower").first.drag_to(page.locator(".lw-lower").nth(2))
    assert game.data()["laundryShift"]["steps"] == [["turn", "r2"]]
    go("laundry:clip:0")
    game.reload()
    go("laundry:clip:0", "laundry:turn:l", "laundry:clip:0", "laundry:clip:0", "laundry:finish")
    assert game.data()["l"]["entries"][-1]["amount"] == 1000
    game.layout()
    game.fixture(18, 4)
    go("nav:area:4", "site:2", "nav:laundry", "laundryview:job:fold", "laundry:take:fold")
    game.layout()
    go("laundry:fold:l", "laundry:fold:l", "laundry:fold:u", "laundry:fold:d", "laundry:finish")
    assert game.data()["l"]["entries"][-1]["amount"] == 1100
    game.fixture(21, 4)
    go("nav:area:4", "nav:laundry")
    assert page.locator(".lw-shut").count() == 1
    assert not game.button("laundry:use:worn").count()
    game.layout()
    game.close()


def morning(browser, url, _work):
    game = Game(browser, url, 320, 568)
    page = game.page
    page.emulate_media(reduced_motion="reduce")
    page.evaluate("""key=>{
        const s=W.step(W.create(2030),'leave').s
        const t=W.D + 8 * W.H
        Object.assign(s,{loc:11,t,lastMeal:t,lastRest:t,access:{soil:99}})
        Supply.tick(s)
        localStorage.setItem(key, JSON.stringify(s))
    }""", web["save_key"])
    game.reload()
    go = game.go
    page.set_default_timeout(6000)
    go("nav:settings", "large", "still", "close", "nav:area:11", "nav:dispatch")
    assert "袖口快洗" in game.button("nav:laundry").inner_text()
    go("nav:laundry")
    assert page.locator(".sheet.laundry header h2").evaluate(
        "e=>e.offsetHeight < 1.8 * parseFloat(getComputedStyle(e).fontSize)")
    assert not page.locator(".lw-room").evaluate("e=>e.getAnimations({subtree:true}).length")
    start = game.data()
    go("laundryview:counter","laundry:use:cuff")
    game.layout()
    before = game.data()
    go("laundry:probe:l")
    assert game.data() == before
    go("laundry:probe:r", "laundryview:pay", "laundryview:pay")
    assert game.data()["l"]["cash"] == start["l"]["cash"]
    go("laundryview:pay", "laundry:coin")
    game.layout()
    page.locator(".lw-brush").first.drag_to(page.locator('[data-stain="1"]'))
    wiped = game.data()
    assert wiped["laundryShift"]["steps"][-1] == ["scrub", "01"]
    assert wiped["l"]["cash"] == start["l"]["cash"] - 900
    game.reload()
    assert game.data() == wiped
    game.button("laundryview:brush:1").press("Enter")
    assert page.evaluate("document.activeElement.dataset.go") == "laundry:scrub:10"
    page.keyboard.press("Enter")
    go("laundryview:brush:2", "laundry:scrub:25")
    game.layout()
    go("laundryview:peg:0", "laundryview:peg:1")
    assert game.button("laundry:hang:01").is_disabled()
    go("laundryview:peg:1", "laundryview:peg:2")
    assert game.button("laundry:hang:02").is_enabled()
    game.button("laundryview:peg:0").drag_to(game.button("laundryview:peg:1"))
    assert game.button("laundry:hang:01").is_disabled()
    game.button("laundryview:peg:0").drag_to(game.button("laundryview:peg:2"))
    go("laundry:hang:02")
    game.reload()
    game.layout()
    before = game.data()
    go("laundry:stamp:10")
    assert game.data() == before
    go("laundry:stamp:12")
    done = game.data()
    assert done["t"] == start["t"] + 600
    assert done["l"]["cash"] == wiped["l"]["cash"]
    assert "laundryShift" not in done
    assert "10:10" in page.locator(".lw-talk").inner_text()
    game.layout()
    go("close", "nav:area:11", "nav:dispatch")
    assert "10:10 到期" in page.locator(".sheet").inner_text()
    game.close()


if __name__ == "__main__":
    check(counter, small, morning)
    print("Laundry shifts, sleeve wash, dragging, keyboard, large text, reload and receipts passed", flush=True)
