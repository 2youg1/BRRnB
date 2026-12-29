import runpy
from pathlib import Path
from retail_play import retail_go, pick_product, finish_retail

web = runpy.run_path(str(Path(__file__).with_name('web-test.py')))
root = web['root']


def shot(game, name):
    game.layout()
    page = game.page
    page.evaluate('document.fonts.ready')
    page.evaluate('Promise.all([...document.querySelectorAll(".rt-room *")].flatMap(el=>el.getAnimations()).map(a=>a.finished.catch(()=>{})))')
    assert page.evaluate("""() => {
      const sheet = document.querySelector('#panels > .stage.retail > .scroll')
      return sheet && sheet.clientWidth===innerWidth && sheet.clientHeight===innerHeight &&
        sheet.scrollHeight<=innerHeight+1 && getComputedStyle(document.querySelector('#world')).visibility==='hidden'
    }""")
    assert page.evaluate('s => W.validSave(s)', game.data())
    (root / 'local').mkdir(exist_ok=True)
    page.screenshot(path=root / 'local' / ('retail-' + name + '.png'))


def point(page, selector):
    box = page.locator(selector).first.bounding_box()
    return (box['x']+box['width']/2, box['y']+box['height']/2)


def drag(page, source, *targets):
    page.mouse.move(*point(page, source))
    page.mouse.down()
    for el in targets:
        page.mouse.move(*point(page, el), steps=10)
    page.mouse.up()


def shop(browser, url, _work):
    game = web['Game'](browser, url, 1280, 720, sound=True)
    page, data = game.page, game.data
    page.set_default_timeout(8500)
    page.evaluate("""() => localStorage.setItem('shangnanze.2030.pref.1',
        JSON.stringify({still:false, sound:true, big:false}))""")
    game.fixture(18, 0)
    before = data()
    game.go('nav:area:0', 'nav:aisle:mart')
    page.wait_for_timeout(380)
    shot(game, 'door')
    retail_go(page, 'view:chat', ':take:wheel')
    shot(game, 'floor')
    drag(page, '.rt-cart', '[data-go="retail:go:0"]')
    page.locator('.rt-shelves').wait_for()
    shot(game, 'bento')
    retail_go(page,'view:look:b19')
    shot(game,'compare')
    retail_go(page,'view:pin')
    other=page.locator('.rt-goods:not([data-id=b19])').first
    other.click()
    assert '酱菜白饭盒' in page.locator('.rt-compare').inner_text()
    shot(game,'pinned')
    retail_go(page,'view:close')
    page.mouse.move(*point(page,'[data-id=b19]'))
    page.mouse.down()
    page.mouse.move(*point(page, '.rt-cart'), steps=6)
    frozen = data()
    web['freeze_and_return'](page)
    page.mouse.up()
    assert data() == frozen and page.locator('.rt-carry').count() == 0
    drag(page, '[data-id=b19]', '.rt-cart')
    assert data()['retailShift']['items'] == [{'id':'b19','red':True,'qty':1}]
    retail_go(page,'view:look:b19')
    shot(game, 'later-batch')
    retail_go(page, ':pick:b19','view:basket')
    shot(game, 'basket')
    retail_go(page, ':drop:1')
    shot(game, 'put-back')
    retail_go(page,'view:close', ':back')
    shot(game,'heading-out')
    retail_go(page,':go:3')
    page.locator('.rt-shelves').wait_for()
    pick_product(page, 'f71')
    retail_go(page, ':queue')
    shot(game, 'queue')
    game.reload()
    retail_go(page, ':join:1')
    page.locator('.rt-belt').wait_for()
    shot(game,'belt')
    retail_go(page,':lift:0', ':scan')
    assert not data()['retailShift']['read']
    shot(game, 'wrong-side')
    retail_go(page, ':turn', ':scan', ':bag:0')
    retail_go(page,':unpack:0')
    shot(game,'unpacked')
    retail_go(page,':bag:0', ':lift:1', ':turn', ':scan', ':bag:0')
    assert '保冷袋' in page.locator('#notice').inner_text()
    assert data()['retailShift']['bags'] == [[0], []]
    shot(game,'wrong-bag')
    saved = data()
    page.keyboard.press('Escape')
    assert page.locator('#panels.resting').count()
    assert page.locator('#world').evaluate('el=>getComputedStyle(el).visibility') == 'hidden'
    game.reload()
    assert saved == data()
    retail_go(page, ':bag:1')
    shot(game,'ready')
    expected=page.evaluate('s=>Retail.quote(s).total',data())
    drag(page, '.rt-pay', '.rt-glass')
    assert data()['l']['cash'] == before['l']['cash'] - expected*100
    assert len(data()['l']['entries']) == len(before['l']['entries'])+1
    game.reload()
    shot(game,'paid')
    retail_go(page,':leave:pantry')
    assert 'retailShift' not in data() and page.locator('.al-slot').count()==2
    assert page.locator('.rt-room').count()==0
    game.go('close','nav:area:0','buy:tool:local')
    retail_go(page,':take:hand')
    shot(game,'tools')
    pick_product(page,'tool')
    finish_retail(page)
    assert data()['items']['tool']
    game.close()
    print('Retail desktop, drag, suspended drag, date choice, packing failure, reload and depot passed',flush=True)


def small(browser,url,_work):
    game = web['Game'](browser,url,320,568,touch=True)
    page=game.page
    page.set_default_timeout(8500)
    page.emulate_media(reduced_motion='reduce')
    page.evaluate("""() => localStorage.setItem('shangnanze.2030.pref.1',
        JSON.stringify({still:true,sound:false,big:true}))""")
    game.fixture(18,0)
    game.go('nav:area:0','nav:aisle:shop')
    shot(game,'small-door')
    game.button('retail:take:hand').tap()
    page.locator('.rt-find input').fill('小瓶纯净水')
    page.locator('.rt-find input').press('Enter')
    shot(game,'small-floor')
    page.locator('.rt-island.rt-lit').first.tap()
    shot(game,'small-water')
    game.button('retailview:look:v01').tap()
    game.button('retail:pick:v01').tap()
    for key in [':queue', ':join:0', ':lift:0', ':scan', ':bag:0']:
        game.button('retail'+key).press('Enter')
    shot(game, 'small-pay')
    page.locator('.rt-pay').tap()
    assert any(l['key']=='v01' for l in game.data()['pantry']['lots'])
    page.set_viewport_size({'width':844,'height':390})
    shot(game,'wide-receipt')
    game.button('retail:leave').press('Enter')
    assert not game.data().get('retailShift')
    game.close()
    print('Retail narrow, touch, muted, reduced motion and keyboard passed',flush=True)


if __name__ == '__main__':
    web['check'](shop,small,history=True)
