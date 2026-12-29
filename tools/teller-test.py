from pathlib import Path
import os
import runpy

web = runpy.run_path(str(Path(__file__).with_name("web-test.py")))
Game = web["Game"]
stage = runpy.run_path(str(Path(__file__).with_name("stage-test.py")))
snapshots = os.environ.get("TELLER_SHOTS")


def snap(game, name):
    stage["full"](game, "teller")
    if snapshots:
        game.page.mouse.move(2, 2)
        game.page.wait_for_timeout(310)
        game.page.screenshot(path=Path(snapshots) / (name + ".png"))


def obj(game, name):
    return game.page.locator('[data-ze="' + name + '"]')


def center(item):
    r = item.bounding_box()
    assert r, item
    return r["x"] + r["width"] / 2, r["y"] + r["height"] / 2


def drag(game, source, target, pause=False):
    mouse = game.page.mouse
    x, y = center(obj(game, source))
    mouse.move(x, y)
    mouse.down()
    destination = center(obj(game, target)) if isinstance(target, str) else (x, y + target)
    mouse.move(*destination, steps=6)
    if pause:
        if snapshots:
            game.page.screenshot(path=Path(snapshots) / ("held-" + source + ".png"))
        return
    mouse.up()
    assert not game.errors, game.errors


def load(game, hour=12, zone=3, day=1, savings=680, dark=False, app=False):
    game.page.evaluate(
        """([key,t,loc,savings,dark,app]) => {
      let s = W.step(W.create(2030,'start',false,{savings,months:0}),'leave').s
      Object.assign(s,{loc,t,lastRest:t,lastMeal:t,pressureTable:[],schedule:[]})
      Supply.tick(s)
      if(dark)s.p.charge=0
      if(app)s=W.step(s,'subscribe','bank',2).s
      if(!W.validSave(s))throw Error('网点账目不符')
      localStorage.setItem(key,JSON.stringify(s))
    }""",
        [web["save_key"], (day - 1) * 86400 + hour * 3600, zone, savings, dark, app],
    )
    game.reload()
    return game.data()


def inspect_ticket(game):
    number = obj(game, "ticket").get_attribute("aria-label").split()[-1]
    return next(i for i in ("window1", "window2") if number in obj(game, i).get_attribute("aria-label"))


def match(game):
    rows = game.page.locator(".ze-letter").all_text_contents()
    return next(
        "match" + str(i)
        for i in range(3)
        if any(
            obj(game, "match" + str(i)).get_attribute("aria-label")[3:] in row.replace("　", " ")
            for row in rows
        )
    )


def resume(game):
    old = game.data()
    game.reload()
    stage["full"](game, "teller")
    assert game.data() == old


def desk(browser, url, _):
    g = Game(browser, url, 1280, 720, sound=True)
    p, go = g.page, g.go
    p.set_default_timeout(4500)
    initial = load(g)
    go("nav:area:3", "site:1", "nav:teller")
    assert not p.locator('[data-go^="loan:desk"]').count()
    snap(g, "hall")
    go("tellerview:bird", "tellerview:book:1")
    snap(g, "book")
    go("tellerview:book:2", "tellerview:book:0")
    assert g.data() == initial
    go("teller:number:loan")
    snap(g, "queue")
    window = inspect_ticket(g)
    before = g.data()
    drag(g, "ticket", "window1" if window == "window2" else "window2")
    assert g.data() == before and "另一扇窗" in p.locator(".ze-say").inner_text()
    drag(g, "ticket", window)
    assert g.data()["tellerShift"]["stage"] == "desk"
    go("teller:amount:200")
    snap(g, "slips")
    right = match(g)
    wrong = "match1" if right == "match0" else "match0"
    before = g.data()
    drag(g, wrong, "receipt")
    assert g.data() == before and p.locator(".ze-warn").count()
    snap(g, "miss")
    go("escape")
    assert p.locator("#panels.resting .deck-settings").count()
    go("still", "close")
    resume(g)
    drag(g, right, "receipt")
    snap(g, "pen")
    drag(g, "pen", "sign", True)
    p.mouse.up()
    assert g.data()["tellerShift"]["stage"] == "signed"
    snap(g, "sign")
    drag(g, "stamp", "stampPad", True)
    p.mouse.up()
    assert g.data()["tellerShift"]["stage"] == "sealed"
    snap(g, "stamp")
    before = g.data()
    assert before["l"] == initial["l"]
    drag(g, "paper", "slot", True)
    web["freeze_and_return"](p)
    p.mouse.up()
    assert g.data() == before
    resume(g)
    drag(g, "paper", "slot")
    assert g.data()["l"]["debt"] == 21050
    snap(g, "loan-stub")
    resume(g)
    drag(g, "tear", 33)
    assert not g.data().get("tellerShift")
    go("teller:number:pay")
    obj(g, inspect_ticket(g)).click()
    obj(g, match(g)).click()
    drag(g, "scanPhone", "reader")
    assert g.data()["tellerShift"]["scanned"]
    go("teller:sign", "teller:stamp", "teller:lodge", "teller:tear")
    assert g.data()["l"]["cash"] == initial["l"]["cash"] - 1050
    assert not g.data()["l"]["debt"]
    go("close")
    assert p.locator("#world").is_visible()
    g.close()


def atm(browser, url, _):
    g = Game(browser, url, 1366, 768)
    p, go = g.page, g.go
    p.set_default_timeout(4500)
    before = load(g, dark=True)
    go("nav:wallet")
    assert not p.locator('[data-go^="wallet:draw"],[data-go^="wallet:deposit"]').count()
    go("nav:teller")
    drag(g, "bankcard", "atm")
    snap(g, "atm")
    drag(g, "card", "slot")
    go("teller:mode:draw")
    p.keyboard.press("5")
    p.keyboard.press("0")
    snap(g, "key")
    go("teller:enter", "teller:push:0", "teller:feed")
    assert "多了" in p.locator(".ze-warn").inner_text()
    drag(g, "pull0", "push0")
    drag(g, "push2", "pull2")
    go("teller:push:2", "teller:push:3")
    snap(g, "rack")
    go("teller:feed")
    snap(g, "verify")
    go("teller:release")
    snap(g, "cash")
    drag(g, "cash0", 110, True)
    p.mouse.up()
    snap(g, "part")
    assert g.data()["tellerShift"]["lifted"] == 1
    assert g.data()["l"] == before["l"]
    resume(g)
    drag(g, "cash1", 30)
    snap(g, "stub")
    after = g.data()
    assert after["l"]["notes"] == before["l"]["notes"] + 5000 and after["t"] - before["t"] == 600
    go("teller:tear")
    drag(g, "card", 108, True)
    p.mouse.up()
    assert g.data()["l"] == after["l"]
    go(
        "teller:number:atm",
        "teller:insert",
        "teller:mode:deposit",
        "teller:digit:1",
        "teller:digit:0",
        "teller:digit:0",
        "teller:enter",
    )
    go("teller:split:0", "teller:push:1", "teller:push:1")
    snap(g, "split")
    go("teller:feed")
    if g.data()["tellerShift"]["stage"] == "crease":
        snap(g, "crease")
        drag(g, "crease", 25)
        go("teller:feed")
    go("teller:edit", "teller:feed", "teller:book")
    assert g.data()["l"]["notes"] == after["l"]["notes"] - 10000
    go("teller:tear", "teller:take", "close")
    go("nav:wallet", "nav:teller", "teller:number:atm", "teller:insert", "teller:mode:draw")
    for digit in "300":
        p.keyboard.press(digit)
    go("teller:enter", "teller:push:0", "teller:push:0", "teller:push:1")
    for i in range(5):
        go("teller:push:3")
    go("teller:feed", "teller:release")
    snap(g, "wad")
    assert "机内 3 张" in p.locator(".ze-hot").inner_text()
    drag(g, "cash4", 96, True)
    p.mouse.up()
    assert g.data()["tellerShift"]["lifted"] == 5
    snap(g, "last-three")
    go("teller:cancel", "close")
    assert g.data()["l"]["notes"] == after["l"]["notes"] - 10000
    load(g, hour=19, app=True)
    go("nav:area:3", "nav:teller", "teller:number:loan")
    assert not g.data().get("tellerShift") and p.locator(".ze-warn").count()
    snap(g, "night")
    go("close", "nav:phone", "app:bank", "loan:app:100", "yes")
    assert g.data()["l"]["debt"] == 10525
    g.close()


def small(browser, url, _):
    g = Game(browser, url, 320, 568, touch=True)
    p, go = g.page, g.go
    p.set_default_timeout(4000)
    initial = load(g, day=29, zone=1, savings=1000)
    p.emulate_media(reduced_motion="reduce")
    go("nav:settings", "large", "close", "nav:area:1", "nav:teller")
    snap(g, "slim")

    def tap(*names):
        for name in names:
            obj(g, name).tap()
            assert not g.errors, g.errors

    tap("numbercivic")
    tap(inspect_ticket(g))
    snap(g, "narrow-slip")
    tap(match(g))
    snap(g, "narrow-count")
    tap("push0")
    snap(g, "narrow-reader")
    tap("scanPhone")
    snap(g, "narrow-pen")
    tap("pen", "stamp", "lodge")
    assert g.data()["l"]["cash"] == 0
    assert g.data()["t"] == initial["t"] + 2400
    snap(g, "narrow-stub")
    tap("tear")
    load(g)
    go("nav:area:3", "nav:teller")
    tap("numberloan")
    tap(inspect_ticket(g), "amt1")
    snap(g, "narrow-terms")
    tap(match(g), "pen", "stamp")
    snap(g, "narrow-stamp")
    go("teller:cancel")
    assert not g.data()["l"]["debt"]
    tap("atm", "card", "draw", "key2", "key0", "keyenter")
    snap(g, "narrow-rack")
    tap("push2", "feed", "verify", "cash0", "tear", "card")
    assert g.data()["l"]["notes"] == 12000
    p.set_viewport_size({"width": 844, "height": 390})
    snap(g, "short")

    def keyboard(name):
        obj(g, name).focus()
        p.keyboard.press("Space")

    keyboard("atm")
    keyboard("card")
    keyboard("deposit")
    for action in ["key2", "key0", "keyenter", "push2", "feed"]:
        keyboard(action)
    if obj(g, "crease").count():
        keyboard("crease")
        keyboard("feed")
    for action in ["verify", "tear", "card"]:
        keyboard(action)
    assert g.data()["l"]["notes"] == 10000
    g.close()


if __name__ == "__main__":
    web["check"](desk, atm, small, history=True)
    print("泽行大厅、验联、签字骑缝章、ATM 拆钞、窄屏触摸、键盘、冻结和回单重载通过")
