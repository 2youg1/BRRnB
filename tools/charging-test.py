import runpy
from mobile_play import finish
from pathlib import Path

cabin = runpy.run_path(str(Path(__file__).with_name("cabin-test.py")))
web = cabin["web"]
restore = cabin["restore"]


def plug(game):
    game.go("nav:phone", "nav:battery")
    game.layout()
    assert game.page.locator(".hs-rent").count() == 1


def exercise(browser, url, _work):
    for w, h, big in [(390, 844, False), (320, 568, True), (568, 320, True), (1280, 800, False)]:
        game = web["Game"](browser, url, w, h)
        page = game.page
        go = game.go
        go("start", "begin", "opening:skip", "leave", "yes", "opening:skip")
        page.evaluate("""big => localStorage.setItem('shangnanze.2030.pref.1',
            JSON.stringify({still:true,sound:false,big}))""", big)
        restore(game, "s.p.charge=110")
        plug(game)
        card = page.locator(".hs-rent")
        assert "共享充电宝" in card.inner_text() and "5 W" in card.inner_text()
        before = game.data()
        go("charge:take")
        game.layout()
        assert "押金 ¥60" in page.locator(".mb-room").inner_text()
        assert not page.locator(".confirm").count()
        go("mobile:leave")
        assert game.data() == before
        go("charge:take")
        finish(game)
        taken = game.data()
        assert taken["borrowedPower"]["plugged"] and taken["l"]["cash"] == before["l"]["cash"] - 6000
        assert "正在充电" in card.inner_text()
        assert not game.button("charge:take").count() and not game.button("charge:100").count()
        game.layout()
        game.reload()
        assert game.data() == taken
        plug(game)
        go("close", "nav:time", "walk:block")
        if game.button("close").count():
            go("close")
        plug(game)
        charged = game.data()
        assert charged["borrowedPower"]["spent"] == 540000
        assert charged["p"]["cycles"] == 1 and charged["p"]["charge"] > 600
        assert "已计 ¥3" in card.inner_text()
        go("bankPlug:off")
        assert "已计 ¥6" in card.inner_text()
        assert game.button("bankPlug:on").count() and "已拔线" in card.inner_text()
        go("charge:return")
        finish(game)
        returned = game.data()
        assert "borrowedPower" not in returned
        assert returned["l"]["cash"] == before["l"]["cash"] - 600
        assert returned["l"]["entries"][-1]["amount"] == 5400
        assert game.button("charge:take").count()
        restore(game, """Power.replace(s.p)
            s.p.charge=50
            s.handset={at:s.t,temp:-19}
            for(const k of ['d08','d17','d83']) Provisions.receive(s, Provisions.item(k), 1)""")
        plug(game)
        assert "最长" in game.button("charge:80").inner_text()
        assert "20 W" in game.button("fastCharge:box:80").inner_text()
        go("fastCharge:box:80", "yes")
        state = game.data()
        assert state["p"]["charge"] > 3900
        assert state["provisions"]["cells"] == 161
        assert state["l"]["cash"] == returned["l"]["cash"]
        game.layout()
        restore(game, "s.p.charge=0")
        plug(game)
        go("charge:10")
        finish(game)
        after = game.data()
        assert after["p"]["charge"] == 180
        assert after["l"]["notes"] == state["l"]["notes"] - 300
        assert "borrowedPower" not in after
        game.layout()
        game.close()
    print("Shared bank, cancel, reload, metering, return, dark phone, private supply and cash passed", flush=True)


if __name__ == "__main__":
    web["check"](exercise)
