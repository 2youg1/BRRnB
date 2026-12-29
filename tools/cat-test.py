import runpy
from retail_play import shop_one
from pathlib import Path

web = runpy.run_path(str(Path(__file__).with_name("web-test.py")))


def encounter(browser, url, _work):
    game = web["Game"](browser, url, 1230, 820)
    page, go, data = game.page, game.go, game.data
    page.emulate_media(reduced_motion="no-preference")
    page.evaluate("""() => localStorage.setItem('shangnanze.2030.pref.1',
        JSON.stringify({still:false,big:false,sound:false}))""")
    game.fixture(58, 0)
    start = data()
    go("nav:area:0")
    page.locator(".av-cat").press("Enter")
    assert "受伤" in page.locator(".cat-prose").inner_text()
    go("cat:decline")
    game.layout()
    page.keyboard.press("Escape")
    assert start == data()
    game.button("cat:adopt").press("Enter")
    page.keyboard.press("Tab")
    assert page.locator(":focus").get_attribute("data-go") == "yes"
    page.keyboard.press("Enter")
    page.locator(".cat-signs").wait_for()
    adopted = data()
    assert adopted["cat"]["phase"] == "home"
    go("nav:cat:food", "catBuy:d89")
    shop_one(page, "d89", ":cat")
    go("cat:feed", "nav:cat:play", "cat:chin")
    assert data()["cat"]["fed"] > adopted["t"]
    assert data()["cat"]["hissed"] == data()["t"]
    assert "挠了挠自己的下巴" in page.locator(".cat-note").inner_text()
    go("nav:cat:story", "cat:reply0", "nav:cat:clinic", "nav:vet:2", "travel:2")
    go("nav:area:2", "nav:vet:2", "cat:vet")
    assert "¥96" in page.locator(".confirm").inner_text()
    go("yes")
    saved = data()
    assert saved["cat"]["treated"] and saved["cat"]["choices"] == [0]
    assert saved["l"]["cash"] < adopted["l"]["cash"]
    game.reload()
    go("nav:items", "nav:cat", "nav:cat:book")
    assert "副驾保卫战" in page.locator(".cat-page").inner_text()
    assert data()["cat"] == saved["cat"]
    game.layout()
    game.close()
    print("Street cat, keyboard, checkout, play, directions, treatment and diary passed", flush=True)


def narrow(browser, url, _work):
    game = web["Game"](browser, url, 320, 568)
    page, go, data = game.page, game.go, game.data
    page.emulate_media(reduced_motion="reduce")
    page.evaluate("""() => localStorage.setItem('shangnanze.2030.pref.1',
        JSON.stringify({still:true,big:true,sound:false}))""")
    game.fixture(82, 4)
    go("nav:cat", "cat:decline", "yes", "close")
    assert data()["cat"]["phase"] == "declined"
    game.reload()
    assert not game.button("nav:cat").count()
    game.fixture(58, 2)
    for actions in [
        ("nav:cat",),
        ("cat:adopt",),
        ("yes",),
        ("nav:cat:food",),
        ("catBuy:d90",),
        ("cat:can",),
        ("nav:cat:nest", "cat:nest"),
        ("close", "nav:rest"),
        ("nav:cat", "nav:cat:story"),
        ("cat:reply1", "nav:cat:clinic", "nav:vet:2"),
    ]:
        go(*actions)
        if actions == ("catBuy:d90",):
            shop_one(page, "d90", ":cat")
        game.layout()
    assert data()["cat"]["nested"] > data()["cat"]["fed"] > 0
    game.close()
    print("Cat rescue, canned food, shelter and large type on narrow screen passed", flush=True)


if __name__ == "__main__":
    web["check"](encounter, narrow)
