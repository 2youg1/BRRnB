import os
import runpy
from pathlib import Path

web = runpy.run_path(str(Path(__file__).with_name("web-test.py")))
stage = runpy.run_path(str(Path(__file__).with_name("stage-test.py")))
Game = web["Game"]


def snap(game, name):
    stage["full"](game, "study")
    page = game.page
    overflow = page.locator(".su-main").evaluate("m => m.scrollWidth - m.clientWidth")
    assert overflow < 3, (name, overflow)
    if os.environ.get("STUDY_STILLS"):
        target = Path(os.environ["STUDY_STILLS"])
        target.mkdir(parents=True, exist_ok=True)
        page.wait_for_timeout(460)
        page.screenshot(path=target / (name + ".png"))


def drag(game, action, x, y, interrupt=False):
    btn = game.button("study:" + action)
    btn.scroll_into_view_if_needed()
    r = btn.bounding_box()
    cx, cy = r["x"] + r["width"] / 2, r["y"] + r["height"] / 2
    mouse = game.page.mouse
    mouse.move(cx, cy)
    mouse.down()
    mouse.move(cx + x, cy + y, steps=8)
    if interrupt:
        if os.environ.get("STUDY_HISTORY"):
            web["freeze_and_return"](game.page)
        else:
            game.page.evaluate("document.dispatchEvent(new Event('freeze'))")
    mouse.up()


def test_school(browser, url, _work):
    g = Game(browser, url, 1366, 768, sound=True)
    page, go, data = g.page, g.go, g.data
    page.set_default_timeout(7000)
    page.evaluate("localStorage.setItem('shangnanze.2030.pref.1',JSON.stringify({still:false,sound:true}))")
    g.fixture(18, 0)
    go("nav:area:0", "site:5", "nav:study")
    start = data()
    snap(g, "01-school")
    go("studyview:ask")
    assert "铜尺" in page.locator(".su-voice").inner_text() or "刻度" in page.locator(".su-voice").inner_text()
    assert data() == start
    go("study:index:j01")
    before = data()
    go("study:stack:2")
    assert data() == before and "J01" in page.locator(".su-miss").inner_text()
    go("escape")
    assert page.locator("#panels.resting .deck-settings").count() == 1
    assert not page.locator("#world").is_visible()
    go("close")
    assert data() == before
    snap(g, "02-index")
    go("study:stack:0")
    shelf = data()
    drag(g, "pull:j01", 0, 47, interrupt=True)
    assert data() == shelf and not g.button("study:pull:j01").evaluate("b => b.style.translate")
    drag(g, "pull:j02", 0, 34)
    assert data() == shelf
    assert "推回" in page.locator(".su-miss").inner_text()
    drag(g, "pull:j01", 0, 47)
    cover = data()
    assert cover["studyShift"]["stage"] == "cover"
    drag(g, "turn", -50, 0, interrupt=True)
    assert data() == cover and not page.locator(".confirm").count()
    drag(g, "turn", -50, 0)
    assert page.locator(".stage").evaluate("e=>e.inert")
    assert "支付 ¥8" in page.locator(".confirm").inner_text() and data() == cover
    go("no")
    assert data() == cover
    go("study:turn", "yes")
    paid = data()
    snap(g, "02-stub")
    assert paid["l"]["cash"] == start["l"]["cash"] - 800
    assert paid["t"] == start["t"] + 65 * 60
    assert paid["breakDay"] == 1 and not paid.get("pages")
    g.reload()
    assert paid == data()
    drag(g, "clip", -56, 0)
    assert data()["studyNotes"][0]["stage"] == "face"
    go("study:leave", "close", "nav:history", "nav:pages", "study:resume:0")
    drag(g, "reverse", 38, 0)
    before = data()
    page.get_by_role("button", name="9 厘米", exact=True).click()
    assert data() == before and "对不上" in page.locator(".su-voice").inner_text()
    page.get_by_role("button", name="8 厘米", exact=True).click()
    drag(g, "write", 46, 0)
    done = data()
    assert done["studyNotes"][0]["stage"] == "bound" and not done.get("pages")
    assert done["t"] == paid["t"] and done["l"] == paid["l"] and done["parking"] == paid["parking"]
    snap(g, "03-route")
    go("study:leave:map")
    assert "社区书屋" in page.locator(".site-grid .chosen").inner_text()
    assert data()["loc"] == 0 and not g.button("nav:study").count()
    go("close", "nav:area:0", "site:5", "nav:study")
    assert not g.button("study:index:j01").count()
    go("close", "nav:history", "nav:pages")
    page.locator(".su-scrap summary").first.click()
    assert "8 厘米" in page.locator(".su-scrap").inner_text()
    g.close()
    print("工会夜校鼠标拖动、错架错书、暂停、付费确认、重开续抄与票背街区通过")


def test_touch(browser, url, _work):
    g = Game(browser, url, 320, 568, touch=True)
    page, go, data = g.page, g.go, g.data
    page.set_default_timeout(7000)
    page.emulate_media(reduced_motion="reduce")
    page.evaluate("localStorage.setItem('shangnanze.2030.pref.1',JSON.stringify({still:true,big:true,sound:false}))")
    g.fixture(10, 8)
    assert page.locator("body.large,html.large").count()

    def tap(action):
        g.button("study:" + action).tap()

    go("nav:area:8", "nav:hub:8", "chooseFloor:8:4", "floor:4:lift", "nav:shelf")
    page.locator('[aria-label="搜馆藏"]').fill("T01")
    before = data()
    for cmd in ["index:t01", "stack:0"]:
        tap(cmd)
    snap(g, "04-spines-320")
    for cmd in ["pull:t01", "turn", "clip", "reverse"]:
        tap(cmd)
    snap(g, "05-clues-320")
    assert page.locator(".su-main").evaluate("el=>el.scrollHeight<=el.clientHeight+1")
    assert data()["t"] == before["t"] + 3600 and not data().get("pages")
    assert not data().get("breakDay")
    g.reload()
    page.get_by_role("button", name="空气里的水分", exact=True).tap()
    tap("write")
    snap(g, "06-ink-320")
    assert data()["pages"]["t01"] == before["t"] + 3600
    tap("leave:leaf")
    assert "隔夜重了多少" in page.locator(".leaf").inner_text()
    go("nav:shelf")
    page.locator('[aria-label="搜馆藏"]').fill("K15")
    for cmd in ["index:k15", "stack:2", "pull:k15"]:
        tap(cmd)
    page.set_viewport_size(dict(width=667, height=375))
    for cmd in ["turn", "clip", "reverse"]:
        tap(cmd)
    snap(g, "07-paper-667")
    assert page.locator(".su-main").evaluate("el=>el.scrollHeight<=el.clientHeight+1")
    page.get_by_role("button", name="排风状况", exact=True).tap()
    tap("write")
    tap("leave:leaf")
    saved = data()
    assert saved["t"] == before["t"] + 7200
    assert saved["pages"]["k15"] == saved["t"]
    assert saved["l"]["cash"] == before["l"]["cash"]
    assert saved["inside"]["until"] == before["inside"]["until"]
    go("close", "nav:maptools", "nav:history", "nav:pages", "nav:leaf:k15")
    assert data() == saved
    g.close()
    print("西山馆 320 大字静音触摸、减动、667 横屏、两篇共用阅览条与重读通过")


def test_keys(browser, url, _work):
    g = Game(browser, url, 1200, 768)
    page, data = g.page, g.data
    page.set_default_timeout(7000)

    def press(key):
        for _ in range(100):
            if page.evaluate("id=>document.activeElement?.dataset.go===id",key):
                page.keyboard.press("Enter")
                return
            page.keyboard.press("Tab")
        raise AssertionError((key,page.locator("body").inner_text()[-300:]))

    for cents in (799,800):
        page.evaluate("""([key,cents])=>{
          const s=W.step(W.create(2030,'start',false,{savings:8,months:0}),'leave').s
          s.loc=2
          s.p.charge=0
          s.phoneOff=true
          if(cents===799) Ledger.post(s.l,'fare','零钱',-1,s.t,-1,'paper')
          if(!W.validSave(s))throw Error('无效的测试存档')
          localStorage.setItem(key,JSON.stringify(s))
        }""", [web["save_key"],cents])
        g.reload()
        for key in ["nav:area:2","site:5","nav:study","study:index:j02","study:stack:0","study:pull:j02"]:
            press(key)
        before=data()
        press("study:turn")
        if cents==799:
            assert data()==before and "余额不足" in page.locator(".su-voice").inner_text()
            press("study:leave")
        else:
            assert "现钞" in page.locator(".confirm").inner_text()
            for key in ["yes","study:clip","study:reverse"]:
                press(key)
            snap(g,"08-community")
            correct=page.get_by_role("button",name="社区书屋",exact=True)
            press(correct.get_attribute("data-go"))
            press("study:write")
            assert data()["l"]["cash"]==0
            assert data()["studyNotes"][0]["stage"]=="bound"
            press("study:leave")
    g.close()
    print("社区书屋全键盘、关机现钞与少一分钱通过")


if __name__ == "__main__":
    web["check"](test_school, test_touch, test_keys, history=bool(os.environ.get("STUDY_HISTORY")))
