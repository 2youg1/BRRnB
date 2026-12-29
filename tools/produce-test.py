import runpy
from pathlib import Path

web = runpy.run_path(str(Path(__file__).with_name('web-test.py')))
root = web['root']


def shot(game, name):
    page = game.page
    game.layout()
    page.evaluate('document.fonts.ready')
    assert page.evaluate("""() => {
      const sheet = document.querySelector('#panels > .stage.produce > .scroll')
      return sheet && sheet.clientWidth===innerWidth && sheet.clientHeight===innerHeight &&
        sheet.scrollHeight<=innerHeight+1 && getComputedStyle(document.querySelector('#world')).visibility==='hidden'
    }""")
    assert page.evaluate('s => W.validSave(s)', game.data())
    (root / 'local').mkdir(exist_ok=True)
    page.screenshot(path=root / 'local' / ('produce-' + name + '.png'))


def point(page, name, x=.5, y=.5):
    box = page.locator(name).first.bounding_box()
    return box['x'] + box['width'] * x, box['y'] + box['height'] * y


def drag(page, source, dest, release=True):
    page.mouse.move(*source)
    page.mouse.down()
    page.mouse.move(*dest, steps=6)
    if release:
        page.mouse.up()


def sunset(browser, url, _work):
    g = web['Game'](browser, url, 1280, 720)
    page = g.page
    page.set_default_timeout(5500)
    for zone, close in ((0, 14), (1, 16)):
        g.fixture(close - 1/60, zone)
        before = g.data()
        g.go('nav:area:'+str(zone), 'nav:aisle:market')
        shot(g, 'closing-'+str(zone))
        g.go('produce:stall:0')
        saved = g.data()
        assert '没付钱' in page.locator('.pm-say').inner_text()
        assert saved['produceShift']['stage'] == 'lane' and saved['produceShift']['rack'] == -1
        assert saved['t'] == close * 3600 and saved['l']['cash'] == before['l']['cash']
        g.reload()
        assert saved == g.data()
        shot(g, 'shut-'+str(zone))
        g.go('produce:stall:0')
        assert saved == g.data()
        g.go('produce:leave')
        assert 'produceShift' not in g.data() and g.data()['l']['cash'] == before['l']['cash']
        assert page.locator('.pm-room').count() == 0
    g.fixture(28*24+8, 0)
    g.go('nav:area:0','nav:aisle:market','produceview:neighbor')
    assert '霜斑' in page.locator('.pm-say').inner_text()
    shot(g, 'ice')
    g.go('produce:stall:0','produceview:say','produceview:say','produceview:say')
    assert '桥' in page.locator('.pm-say').inner_text()
    g.go('produce:back','produce:leave')
    g.close()
    print('Produce last-minute entry, closed market, reload, exit and no payment in both districts passed', flush=True)


def shop(browser, url, _work):
    g = web['Game'](browser, url, 1280, 720, sound=True)
    page = g.page
    page.set_default_timeout(6000)
    page.evaluate("""() => localStorage.setItem('shangnanze.2030.pref.1',
        JSON.stringify({still:false,sound:true,big:false}))""")
    g.fixture(10, 0)
    before = g.data()
    g.go('nav:area:0', 'nav:aisle:market')
    pos = lambda *args: point(page, *args)
    state = lambda: g.data()['produceShift']
    beam = lambda: state()['beam']
    shot(g, 'open')
    g.go('produceview:neighbor','produceview:neighbor')
    assert '葱' in page.locator('.pm-say').inner_text()
    shot(g, 'chat')
    g.go('produce:stall:0', 'produceview:say')
    shot(g, 'shop')
    g.go('produce:lot:f17', 'produce:pick:0')
    pick = '.pm-pick[data-i="0"]'
    drag(page, pos(pick, .25), pos(pick, .78))
    assert beam()['turned'] == 1
    shot(g, 'turn')
    g.go('produceview:price', 'produce:bid:1')
    dial = '.pm-dial'
    drag(page, pos(dial, .64), pos(dial, .48))
    assert beam()['tared']
    drag(page, pos(pick), pos('.pm-pan'), False)
    assert page.locator('.pm-ghost').count() == 1
    saved = g.data()
    web['freeze_and_return'](page)
    page.mouse.up()
    assert g.data() == saved and not page.locator('.pm-ghost').count()
    drag(page, pos(pick), pos('.pm-pan'))
    assert beam()['pan']
    rail = '.pm-slide'
    drag(page, pos('.pm-weight'), pos(rail, .95), False)
    assert page.locator('.pm-dial b').inner_text() == '轻'
    assert beam()['poise'] == 0
    page.mouse.move(5, 5)
    page.mouse.up()
    assert beam()['poise'] == 0
    assert page.locator('.pm-read').inner_text() == '0g'
    for tick in (15, 1, 20, 4, 13, 0, 9):
        x, y = pos(rail, tick / 20)
        page.mouse.move(*pos('.pm-weight'))
        page.mouse.down()
        page.mouse.move(x, y)
        page.mouse.up()
        assert beam()['poise'] == tick, (beam(), g.errors)
    page.wait_for_timeout(300)
    shot(g, 'weigh')
    drag(page, pos('.pm-pan'), pos('.pm-chute[data-i="0"]'))
    drag(page, pos('.pm-chute[data-i="0"]'), pos('.pm-pan'))
    assert beam()['trim'] == -2
    drag(page, pos('.pm-chute[data-i="1"]'), pos('.pm-pan'))
    assert beam()['trim'] == -1
    g.go('produce:tag')
    assert '沉' in page.locator('.pm-error').inner_text()
    shot(g, 'heavy')
    g.go('produce:less')
    assert page.locator('.pm-dial b').inner_text() == '平'
    page.keyboard.press('Escape')
    assert page.locator('#panels.resting').count()
    saved = g.data()
    g.reload()
    assert saved == g.data()
    shot(g, 'balanced')
    drag(page, pos('.pm-mark'), pos('.pm-pan'))
    g.go('produce:pack')
    drag(page, pos('[data-drag=hold]'), pos('.pm-bag[data-i="1"]'))
    assert state()['bags'] == [[], [0]]
    drag(page, pos('.pm-bag[data-i="1"]'), pos('.pm-bag[data-i="0"]'))
    assert state()['bags'] == [[0], []]
    shot(g, 'pack')
    drag(page, pos('.pm-cord', .22), pos('.pm-cord', .85))
    assert state()['tied'] == [True, False]
    shot(g, 'bound')
    drag(page,pos('.pm-bag[data-i="0"]', .72),pos('.pm-bag[data-i="0"]', .31))
    assert state()['tied'] == [False, False]
    g.go('produce:tie:0')
    drag(page, pos('.pm-pay'), pos('.pm-person'))
    paid = g.data()
    assert paid['l']['cash'] == before['l']['cash']-200
    assert len(paid['l']['entries']) == len(before['l']['entries'])+1
    g.reload()
    assert paid == g.data()
    shot(g, 'receipt')
    g.go('produce:leave:pantry')
    assert 'produceShift' not in g.data() and page.locator('.al-slot').count() == 1
    g.go('close','nav:area:0','pantry:buy:egg')
    drag(page, pos('.pm-dish[data-i="1"]'), pos('.pm-bag'))
    assert state()['bags'] == [[0], []]
    g.go('produce:tie:0')
    page.locator('.pm-pay').click()
    assert state()['stage'] == 'paid' and g.data()['t'] == paid['t'] + 600
    g.go('produce:leave')
    g.close()
    print('Produce real gestures, rapid weight, freeze, pause, error, tie, receipt, payment and side dish passed', flush=True)


def narrow(browser, url, _work):
    g = web['Game'](browser, url, 320, 568, touch=True)
    page = g.page
    page.set_default_timeout(6000)
    page.emulate_media(reduced_motion='reduce')
    page.evaluate("""() => localStorage.setItem('shangnanze.2030.pref.1',
        JSON.stringify({still:true,sound:false,big:true}))""")
    g.fixture(10, 0)
    g.go('nav:area:0', 'nav:aisle:market')
    shot(g, 'narrow-open')
    page.locator('.pm-lookup input').fill('胡萝卜')
    page.locator('.pm-lookup input').press('Enter')
    page.locator('.pm-match').first.tap()
    shot(g, 'narrow-stall')
    page.locator('.pm-bin').first.press('Enter')
    page.locator('.pm-dial').tap()
    g.button('produce:pick:0').tap()
    g.button('produce:flip').tap()
    shot(g, 'narrow-turn')
    touch = page.context.new_cdp_session(page)
    def send(kind, position=None):
        points = [] if position is None else [dict(x=position[0], y=position[1])]
        touch.send('Input.dispatchTouchEvent', dict(type='touch'+kind, touchPoints=points))
    source = point(page,'.pm-pick[data-i="0"]')
    target = point(page,'.pm-pan')
    send('Start',source)
    send('Move',target)
    send('Cancel')
    assert not g.data()['produceShift']['beam']['pan'] and not page.locator('.pm-ghost').count()
    send('Start',source)
    send('Move',((source[0]+target[0])/2,(source[1]+target[1])/2))
    send('Move',target)
    send('End')
    assert g.data()['produceShift']['beam']['pan']
    touch.detach()
    page.locator('.pm-slide').focus()
    for _ in range(9):
        page.keyboard.press('ArrowRight')
    assert g.data()['produceShift']['beam']['poise'] == 9
    for _ in range(2):
        g.button('produce:less').tap()
    assert page.locator('.pm-dial b').inner_text() == '平'
    shot(g, 'narrow-pan')
    for width, height in ((844, 390), (568, 320), (320, 568)):
        page.set_viewport_size({'width':width, 'height':height})
        page.wait_for_timeout(75)
        shot(g, 'small-'+str(width))
    for step in ('tag','pack','hold:0','bag:0'):
        g.button('produce:'+step).tap()
    shot(g, 'narrow-pack')
    g.button('produce:tie:0').tap()
    shot(g, 'narrow-tied')
    page.locator('.pm-pay').press('Enter')
    shot(g, 'narrow-paid')
    g.button('produce:leave').tap()
    g.button('pantry:buy:veg').tap()
    shot(g, 'narrow-side')
    assert not page.locator('.pm-room').evaluate('el=>el.getAnimations({subtree:true}).length')
    g.go('produce:side:veg','produce:bag:0','produce:tie:0','produce:undo:0','produce:lift:0',
         'produce:drop','produce:leave')
    g.close()
    print('Produce 320 big type, touch, landscape, keyboard, reduced motion and undo passed', flush=True)


if __name__ == '__main__':
    web['check'](sunset, shop, narrow, history=True)
