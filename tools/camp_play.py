def reverse(game, touch=False):
    page = game.page
    for _ in range(14):
        angle = page.locator(".cp-angle span").first.inner_text()
        rear = page.locator(".cp-back").inner_text()
        if "近乎平行" in angle and "约半米" in rear:
            return
        approach = any(mark in page.locator(".cp-message").inner_text() for mark in ("还没到青线", "还没到路边暗缝"))
        direction = "2" if approach else "0" if "右" in angle else "4" if "左" in angle else "2"
        if not page.locator('.cp-steer [data-go="camp:steer:' + direction + '"][aria-pressed="true"]').count():
            if touch:
                game.button("camp:steer:" + direction).tap()
            else:
                page.keyboard.press({"0": "ArrowLeft", "2": "Space", "4": "ArrowRight"}[direction])
        if touch:
            game.button("camp:roll:back").tap()
        else:
            page.keyboard.press("ArrowDown")
    raise AssertionError(page.locator(".cp-room").inner_text())
