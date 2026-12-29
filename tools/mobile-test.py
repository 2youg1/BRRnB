import os
import re
import runpy
from pathlib import Path

cabin = runpy.run_path(str(Path(__file__).with_name("cabin-test.py")))
web = cabin["web"]
restore = cabin["restore"]


def item(page, name):
    return page.locator('.mb-room [data-id="' + name + '"]')


def marked(page, label):
    return page.get_by_role("button", name=re.compile(label)).first


def point(locator, x=0.5, y=0.5):
    r = locator.bounding_box()
    assert r
    return r["x"] + x * r["width"], r["y"] + y * r["height"]


def pull(page, start, target, release=True):
    page.mouse.move(*point(start))
    page.mouse.down()
    page.mouse.move(*target, steps=4)
    if release:
        page.mouse.up()


def frame(game, label):
    game.layout()
    page = game.page
    viewport = page.viewport_size
    rect = page.locator("#panels > .sheet.stage.mobile > .scroll").bounding_box()
    assert rect["width"] == viewport["width"] and rect["height"] == viewport["height"]
    assert not page.locator(".confirm").count()
    assert page.locator("#scene").evaluate("el=>el.inert")
    assert not page.locator("#world").is_visible()
    if path := os.environ.get("MOBILE_FRAMES"):
        page.screenshot(path=Path(path) / (label + ".png"))


def bench(browser, url, _):
    game = web["Game"](browser, url, 1280, 720)
    page, go, data = game.page, game.go, game.data
    page.evaluate("""()=>localStorage.setItem('shangnanze.2030.pref.1',
      JSON.stringify({still:false,sound:false}))""")
    game.fixture(19, 3)
    before = data()
    go("nav:area:3", "site:2", "replace")
    frame(game, "counter")
    tray, phone = item(page, "tray"), item(page, "phone")
    pull(page, phone, (2, 2))
    assert data()["mobileShift"]["phase"] == "intake"
    pull(page, phone, point(tray))
    state = data()
    assert state["mobileShift"]["phase"] == "bench"
    pull(page, marked(page, "裂口"), point(item(page, "scope")))
    assert "断路 0 V" in page.locator(".mb-room").inner_text()
    assert data() == state
    frame(game, "continuity")
    pull(page, marked(page, "扁口"), point(phone))
    assert "扁插头" in page.locator(".mb-error").inner_text()
    assert data() == state
    pull(page, marked(page, "圆口 · 接手机"), point(phone))
    assert data()["mobileShift"]["phase"] == "read"
    item(page, "meter").press("Enter")
    assert "回温 " in page.locator(".mb-room").inner_text()
    frame(game, "compare")
    pull(page, item(page, "pen"), point(item(page, "slip")))
    opened = data()
    assert opened["l"]["cash"] == before["l"]["cash"] - 49900
    assert opened["t"] == before["t"] + 1500
    page.wait_for_timeout(830)
    frame(game, "open")
    game.reload()
    assert data() == opened
    pull(page, item(page, "used"), point(item(page, "bin")))
    fit = data()
    assert fit["mobileShift"]["phase"] == "fit"
    side = re.search("缺口朝([左右])", page.locator(".mb-room").inner_text())[1]
    pull(page, marked(page, "3200"), point(phone))
    assert data() == fit
    assert "小容量" in page.locator(".mb-error").inner_text()
    frame(game, "sample")
    pull(page, marked(page, "5000 " + side), point(phone))
    assert data()["mobileShift"]["phase"] == "verify"
    page.wait_for_timeout(670)
    frame(game, "meter")
    marked(page, "圆口 · 接手机").press("Enter")
    result = data()
    assert result["p"]["charge"] == 5000 and result["t"] == before["t"] + 5400
    page.wait_for_timeout(770)
    frame(game, "received")
    item(page, "slip").click()
    assert not page.locator(".mb-room").count()
    game.close()
    print("Bench, continuity meter, diagnosis, signature, restoration, wrong sample and signed receipt passed", flush=True)


def cabinet(browser, url, _):
    game = web["Game"](browser, url, 1280, 720)
    page, go, data = game.page, game.go, game.data
    game.fixture(19, 1)
    restore(game, "s.p.charge=0; Ledger.post(s.l,'cash','取现',0,s.t,10000,'card')")
    before = data()
    go("nav:area:1", "charge:street")
    number = re.search("取 (\\d+) 号", page.locator(".mb-room").inner_text())[1]
    frame(game, "cabinet")
    take = marked(page, "槽 " + number)
    pull(page, take, point(take, 0.5, 0.57))
    assert data()["mobileShift"]["phase"] == "rack"
    pull(page, take, point(take, 0.5, 0.92))
    assert data()["mobileShift"]["phase"] == "wire"
    phone = item(page, "phone")
    start = data()
    pull(page, marked(page, "扁口"), point(phone))
    assert data() == start
    assert "口子太窄" in page.locator(".mb-error").inner_text()
    pull(page, marked(page, "圆口"), point(phone), False)
    frame(game, "wire")
    page.mouse.up()
    pull(page, item(page, "reel"), point(item(page, "bank")))
    assert data() == start
    marked(page, "圆口").click()
    frame(game, "paper")
    pull(page, item(page, "pay"), point(item(page, "reader")))
    paid = data()
    assert paid["l"]["notes"] == before["l"]["notes"] - 300
    assert paid["mobileShift"]["phase"] == "timing"
    game.reload()
    assert data() == paid
    meter = item(page, "stop")
    page.mouse.move(*point(meter, 0.06))
    page.mouse.down()
    page.mouse.move(*point(meter, 0.5), steps=4)
    frame(game, "partial")
    assert "5 分" in page.locator(".mb-counter").inner_text()
    page.mouse.up()
    guard = data()
    assert guard["mobileShift"]["phase"] == "guide"
    assert guard["mobileShift"]["bill"]["minutes"] == 5
    bank = item(page, "bank")
    pull(page, bank, point(marked(page, "槽 检")))
    assert data() == guard
    assert "检修条" in page.locator(".mb-error").inner_text()
    frame(game, "jam")
    pull(page, bank, point(marked(page, "槽 空")))
    pushed = data()
    assert pushed["mobileShift"]["phase"] == "seat"
    slot = marked(page, "推到底")
    pull(page, slot, point(slot, 0.5, 0.43))
    assert "半路松手" in page.locator(".mb-error").inner_text()
    assert data() == pushed
    frame(game, "half")
    pull(page, slot, point(slot, 0.5, 0.12), False)
    web["freeze_and_return"](page)
    page.mouse.up()
    assert data() == pushed
    go("escape")
    assert page.locator("#panels.resting .deck-settings").count()
    go("close")
    assert data() == pushed
    pull(page, slot, point(slot, 0.5, 0.89))
    assert data() == guard
    pull(page, bank, point(marked(page, "槽 空")))
    slot = marked(page, "推到底")
    pull(page, slot, point(slot, 0.5, 0.16))
    after = data()
    assert after["t"] == before["t"] + 540
    assert after["p"]["charge"] == 90
    assert after["l"]["cash"] == before["l"]["cash"] - 300
    frame(game, "light")
    item(page, "slip").press("Enter")
    assert not page.locator(".mb-room").count()
    game.close()
    print("Physical drawer, black phone cash, early pull, jam, spring, freeze, pause and latch passed", flush=True)


def offline(browser, url, _):
    game = web["Game"](browser, url, 320, 568, touch=True)
    page, go, data = game.page, game.go, game.data
    page.evaluate("""()=>localStorage.setItem('shangnanze.2030.pref.1',
      JSON.stringify({still:true,sound:false,big:true}))""")
    game.fixture(14, 1)
    restore(game, """s.p.charge=0;s.phoneOff=true
      if (s.l.notes) Ledger.post(s.l,'cash','存现',0,s.t,-s.l.notes,'card')""")
    before = data()
    go("nav:phone", "nav:battery", "charge:10")
    number = re.search("取 (\\d+) 号", page.locator(".mb-room").inner_text())[1]
    marked(page, "槽 " + number).tap()
    marked(page, "圆口").tap()
    frame(game, "cashless")
    assert "插卡档" in page.locator(".mb-say").inner_text()
    start = data()
    item(page, "pay").tap()
    assert data() == start
    marked(page, "选择插卡").tap()
    marked(page, "圆口").tap()
    frame(game, "boost")
    item(page, "pay").tap()
    stop = item(page, "stop")
    stop.press("Home")
    stop.press("ArrowRight")
    assert "1 分" in page.locator(".mb-counter").inner_text()
    stop.press("End")
    frame(game, "time")
    stop.press("Enter")
    result = data()
    assert result["l"]["cash"] == before["l"]["cash"] - 300 and result["phoneOff"]
    assert result["p"]["charge"] == 45
    assert result["l"]["entries"][-1]["channel"] == "card"
    frame(game, "ticket")
    item(page, "slip").tap()
    go("handset:on")
    assert not data().get("phoneOff")
    game.layout()
    game.close()
    print("320 px large type, touch, manual shutdown, no notes, emergency card, keys and restart passed", flush=True)


def library(browser, url, _):
    game = web["Game"](browser, url, 390, 844)
    page, go, data = game.page, game.go, game.data
    game.fixture(11, 8)
    restore(game, """s=step(W.create(2030,'start',false,{savings:0,months:0}),'leave')
      s.loc=8;s.p.charge=0""")
    go("nav:phone", "nav:battery", "charge:10")
    number = re.search("取 (\\d+) 号", page.locator(".mb-room").inner_text())[1]
    marked(page, "槽 " + number).click()
    marked(page, "圆口").click()
    assert "西山馆" in page.locator(".mb-say").inner_text()
    before = data()
    item(page, "pay").click()
    assert before == data() and not before["l"]["cash"]
    assert "西山馆" in page.locator(".mb-error").inner_text()
    frame(game, "empty")
    go("mobile:leave", "close", "nav:area:8", "nav:hub:8", "chooseFloor:8:2", "floor:2:lift", "tenant:2")
    assert data()["p"]["charge"] > 900 and data()["l"]["cash"] == 0
    game.layout()
    game.close()
    print("Empty wallet, failed payment, free desk and power restored passed", flush=True)


if __name__ == "__main__":
    web["check"](bench, cabinet, offline, library, history=True)
