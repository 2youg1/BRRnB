from pathlib import Path
import runpy

web = runpy.run_path(str(Path(__file__).with_name("web-test.py")))


def full(game, name):
    page = game.page
    stage = page.locator("#panels > .stage." + name)
    assert stage.count() == 1 and stage.get_attribute("aria-label")
    assert not page.locator('#panels > .veil, #panels > [role="dialog"]').count()
    assert not page.locator("#world").is_visible()
    assert page.locator("#scene").evaluate("el => el.inert")
    assert stage.bounding_box() == dict(x=0, y=0, **page.viewport_size)
    assert stage.locator(":scope > .scroll").bounding_box() == stage.bounding_box()
    assert stage.locator(":scope > .fragment > header button").count() == 1
    game.layout()


def enter_and_resume(browser, url, _):
    game = web["Game"](browser, url, 1440, 900)
    page, go = game.page, game.go
    game.fixture(18, 2)
    go("nav:area:2")
    assert page.locator('#panels > [role="dialog"]').count()
    go("nav:bar")
    full(game, "tavern")
    go("close")
    assert page.locator("#world").is_visible() and not page.locator("#scene").evaluate("el => el.inert")
    go("nav:area:2", "nav:bar", "bar:take")
    assert page.locator(".stage").evaluate("e => e.inert")
    assert page.locator(".confirm").is_visible()
    go("no")
    assert not page.locator(".stage").evaluate("e => e.inert")
    go("bar:take", "yes", "barview:pick:gin", "bar:gauge:gin.60", "bar:pour:gin.60")
    progress = game.data()
    go("escape")
    assert not page.locator("#world").is_visible()
    assert page.locator("#panels.resting .deck-settings").count() == 1
    go("large", "close")
    full(game, "tavern")
    assert game.data() == progress
    page.set_viewport_size({"width": 320, "height": 568})
    full(game, "tavern")
    game.reload()
    assert game.data() == progress
    full(game, "tavern")
    go("bar:quit", "yes", "close")
    assert page.locator("#world").is_visible()
    assert not page.locator("#panels.resting, .stage").count()
    game.close()
    print("独立全屏、城市场景隔离、确认、暂停、键盘、窄屏和续档通过", flush=True)


if __name__ == "__main__":
    web["check"](enter_and_resume)
