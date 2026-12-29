def object_at(page, name):
    return page.locator(f'.sl-room [data-sl="{name}"]')


def center(thing, portion=.5):
    bounds = thing.bounding_box()
    return bounds["x"] + bounds["width"] * portion, bounds["y"] + bounds["height"] * .5


def drag(page, source, dest):
    x, y = center(object_at(page, source))
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(*center(object_at(page, dest)), steps=12)
    page.mouse.up()


def resale_pan(page, activate, thumb, snap):
    def use(name):
        activate(object_at(page, name))

    use('call')
    use('unpack')
    use('part0')
    use('part1')
    if thumb:
        page.touchscreen.tap(*center(object_at(page, 'rail'), 15 / 25))
    else:
        object_at(page, 'rail').focus()
        for _ in range(15):
            page.keyboard.press("ArrowRight")
    use('pin')
    use('reverse')
    for i in range(3):
        use('grit' + str(i))
    use('ticket')
    use('stamp')
    use('money')
    use('give')
    assert "锅底不平" in page.locator('.sl-room').inner_text()
    snap('inspect')
    use('pin')
    use('stamp')
    use('money')
    use('give')
    assert "钱货两清" in page.locator('.sl-room').inner_text()
    snap('buy')
