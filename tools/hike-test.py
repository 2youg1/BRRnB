import runpy
from pathlib import Path

web = runpy.run_path(str(Path(__file__).with_name("web-test.py")))
Game = web["Game"]
check = web["check"]


def test(browser, url, _):
    g = Game(browser, url, 1280, 720)
    p = g.page
    p.set_default_timeout(10000)
    g.fixture(19, 7)
    g.go("nav:area:7", "site:5", "nav:hike")
    assert p.locator("#panels > .sheet.stage.hike").is_visible()
    g.layout()
    key = p.keyboard.press
    key("ArrowUp")
    assert g.data()["hikeShift"]["node"] == 1
    key("Space")
    assert g.data()["hikeShift"]["lens"] == [0, 0, 35, 0]
    q = p.evaluate('''() => Hike.viewfinder(JSON.parse(localStorage.getItem("shangnanze.2030.game.2")),1)''')
    b = p.locator(".hk-window canvas").bounding_box()
    p.mouse.click(b['x'] + b['width'] * (.5 + q["x"] / 320), b['y'] + b['height'] * (.5 + q["y"] / 200))
    key("Space")
    assert g.data()["hikeShift"]["miss"]
    g.reload()
    assert p.locator(".hk-error").is_visible()
    for _ in range(round((q["focus"] - 35) / 5)):
        key("d")
    for _ in range(q["light"]):
        key("w")
    assert p.locator(".hk-snap.hk-ready").is_visible()
    key("Space")
    assert len(g.data()["hikeAlbum"]) == 1
    g.reload()
    assert "白塔" in p.locator("figcaption").inner_text()
    for k in ["Enter", "ArrowRight", "ArrowUp", "ArrowLeft", "Space"]:
        key(k)
    assert not g.data().get("hikeShift")
    assert g.data()["walked"] == 1
    g.go("nav:hike", "hikeview:book:0")
    assert "白塔" in p.locator("figcaption").inner_text()
    g.close()


if __name__ == "__main__":
    check(test)
