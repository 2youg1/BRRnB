from pathlib import Path
from runpy import run_path

road = run_path(str(Path(__file__).with_name('driving-test.py')))
web = road['web']
Game, check, freeze = (web[k] for k in ('Game', 'check', 'freeze_and_return'))
load = road['load']
pictures = web['root'] / 'local' / 'axle'
pictures.mkdir(exist_ok=True, parents=True)


def frame(game, name):
    game.layout()
    game.page.wait_for_timeout(540)
    game.page.screenshot(path=str(pictures / (name + '.png')))


def axle(game):
    return game.data()['journey']['cab']['axle']


def point(button):
    box = button.bounding_box()
    return box['x'] + box['width'] / 2, box['y'] + box['height'] / 2


def press(game, *keys):
    for key in keys:
        game.page.keyboard.press(key)
        game.layout()


def full(game):
    page = game.page
    sheet = page.locator('#panels > .sheet.stage.driving > .scroll')
    rect = sheet.bounding_box()
    assert rect['width'] == page.viewport_size['width'] and rect['height'] == page.viewport_size['height']
    assert not page.locator('#world').is_visible()
    assert page.locator('#scene').evaluate('el=>el.inert')


def late(browser, url, _):
    game = Game(browser, url, 1280, 720)
    page = game.page
    eta = load(game, 21, 5, still=False)
    full(game)
    before = game.data()
    frame(game, '01-bridge')
    assert before == game.data()
    game.go('drive:lmirror')
    assert '黄顶出租' in page.locator('.dc-port').inner_text()
    frame(game, '02-taxi')
    press(game, 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'ArrowUp', 'x')
    assert axle(game)['x'] < -120
    frame(game, '03-steer')
    press(game, 'ArrowUp', 'ArrowUp')
    assert '近光' in page.locator('.dc-look').inner_text()
    press(game, 'f')
    assert '中间有坑' in page.locator('.dc-look').inner_text()
    frame(game, '04-hole')
    press(game, 'e', 'ArrowRight', 'ArrowUp', 'ArrowUp', 'x', 'ArrowUp')
    assert '红灯' in page.locator('.dc-look').inner_text()
    press(game, 's', 's', 's', 's')
    assert '斑马线' in page.locator('.dc-look').inner_text()
    frame(game, '05-zebra')
    press(game, 'ArrowDown')
    assert '绿灯' in page.locator('.dc-look').inner_text()
    press(game, 'ArrowUp', 'ArrowUp')
    assert '城南货场' in page.locator('.dc-signs span').first.inner_text()
    frame(game, '06-fork')
    press(game, 'q', 'ArrowLeft', 'ArrowUp', 's', 'x', 'ArrowUp', 's')
    assert axle(game)['bay'] == 'left'
    frame(game, '07-bay')
    press(game, 'ArrowUp', 'ArrowUp')
    assert '过线' in page.locator('.dc-look').inner_text()
    frame(game, '08-too-late')
    parked = game.data()
    assert parked['loc'] == before['loc']
    waiting = []
    delayed = page.context.new_cdp_session(page)
    delayed.send('Network.enable')
    delayed.send('Network.setCacheDisabled', {'cacheDisabled': True})
    delayed.on('Fetch.requestPaused', lambda request: waiting.append(request['requestId']))
    delayed.send('Fetch.enable', {'patterns': [{'urlPattern': '*/art/streets1.png'}]})
    game.reload()
    assert game.data() == parked
    press(game, 'r', 's', 's')
    frame(game, '09-missing')
    assert waiting
    def lit():
        return page.locator('.dc-pane canvas').evaluate('''el=>{
            const c=el.getContext('2d')
            const pix=c.getImageData(el.width*.08,el.height*.22,el.width*.19,el.height*.37).data
            let n=0
            for(let i=0;i<pix.length;i+=4)if(pix[i]>149&&pix[i]>pix[i+2]*1.18)n++
            return n
        }''')
    assert lit() > 180
    assert not page.evaluate('DrivePixels.ready(CampPixel.image(5))')
    for request in waiting:
        delayed.send('Fetch.continueRequest', {'requestId': request})
    delayed.send('Fetch.disable')
    delayed.send('Network.setCacheDisabled', {'cacheDisabled': False})
    delayed.detach()
    page.wait_for_function('()=>DrivePixels.ready(CampPixel.image(5))')
    frame(game, '09-retry')
    assert lit() > 180
    assert axle(game)['v'] == 16
    city = game.data()
    game.reload()
    assert game.data() == city
    press(game, 'ArrowDown')
    result = game.data()
    assert result['loc'] == 5 and result['t'] == eta + 180
    assert result['tank']['raw'] == before['tank']['raw']
    assert result['l']['cash'] == before['l']['cash']
    assert result['garage']['distance'] == before['journey']['km']
    assert not page.locator('.dc-cab').count()
    frame(game, '10-arrival')
    game.go('close')
    press(game, 'ArrowUp', 'ArrowDown')
    assert game.data() == result
    game.close()
    print('1280 全幅夜路逐段实开，镜中车、灯、斑马线、分道、黄线倒回、重载和里程通过', flush=True)


def held(browser, url, _):
    game = Game(browser, url, 1366, 768)
    page = game.page
    load(game, 21, 5)
    full(game)
    before = game.data()
    wheel = page.locator('.dc-wheel')
    x, y = point(wheel)
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x - 90, y, steps=3)
    assert page.locator('.dc-choice').count()
    freeze(page)
    page.mouse.up()
    assert not page.locator('.dc-choice').count()
    assert game.data() == before
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x + 20, y - 440, steps=5)
    page.mouse.up()
    assert game.data() == before
    press(game, 'q', 'ArrowDown', 'ArrowLeft')
    page.keyboard.down('ArrowUp')
    press(game, 'Escape')
    assert page.locator('#panels.resting .deck-settings').count()
    paused = game.data()
    assert 0 < axle(game)['z'] < 2900
    page.wait_for_timeout(850)
    assert game.data() == paused
    frame(game, '11-paused')
    page.keyboard.up('ArrowUp')
    press(game, 'Escape')
    assert game.data() == paused
    page.keyboard.down('ArrowUp')
    page.evaluate("window.dispatchEvent(new Event('blur'))")
    stopped = game.data()
    assert stopped != paused
    page.wait_for_timeout(830)
    page.keyboard.up('ArrowUp')
    page.evaluate("window.dispatchEvent(new Event('focus'))")
    assert game.data() == stopped
    press(game, 'x')
    page.keyboard.down('ArrowUp')
    page.wait_for_function("document.querySelector('.dc-look').textContent.includes('近光')")
    page.wait_for_timeout(900)
    page.keyboard.up('ArrowUp')
    assert game.data()['journey']['cab']['step'] == 1 and not axle(game)['z']
    assert game.data()['journey']['cab']['report'] == 'merge'
    press(game, 'f', 'e', 'ArrowRight')
    page.mouse.move(*point(game.button('drive:gas')))
    page.mouse.down()
    page.wait_for_function("document.querySelector('.dc-meter b').textContent.includes('32')")
    page.mouse.up()
    stopped = game.data()
    assert axle(game)['v'] == 32
    page.wait_for_timeout(670)
    assert game.data() == stopped
    game.reload()
    assert game.data() == stopped
    page.locator('.dc-shoulder summary').click()
    frame(game, '12-pull-over')
    press(game, 'ArrowUp', 'ArrowLeft', 'ArrowDown')
    assert game.data() == stopped
    game.go('drive:stop')
    assert axle(game)['v'] == axle(game)['angle'] == axle(game)['drift'] == 0
    assert game.data()['t'] == stopped['t'] + 1800
    game.close()
    print('1366 按住键盘与鼠标、松开、拖出、页面冻结与返回、暂停、失焦和靠边通过', flush=True)


def fingers(browser, url, _):
    game = Game(browser, url, 320, 568, touch=True)
    page = game.page
    page.emulate_media(reduced_motion='reduce')
    load(game, 10, 1, big=True, winter=True)
    full(game)
    before = game.data()
    frame(game, '13-frozen')
    cdp = page.context.new_cdp_session(page)

    def touch(name, *points):
        cdp.send('Input.dispatchTouchEvent', {'type': 'touch' + name, 'touchPoints': list(points)})

    def button(name, finger):
        x, y = point(game.button('drive:' + name))
        return {'id': finger, 'x': x, 'y': y}

    turn = button('center', 4)
    off = {**turn, 'x': turn['x'] + 49}
    fan = button('demist', 6)
    touch('Start', turn)
    touch('Move', off)
    touch('Start', off, fan)
    touch('End', fan)
    assert game.data() == before
    touch('Cancel')
    assert game.data() == before
    assert not page.locator('.dc-choice').count()
    game.button('drive:demist').tap()
    demisted = game.data()
    assert demisted['tank']['raw'] < before['tank']['raw']
    game.button('drive:blade').tap()
    game.button('drive:rmirror').tap()
    frame(game, '14-right')
    game.button('drive:brake').tap()
    game.button('drive:right').tap()
    gas = button('gas', 1)
    touch('Start', gas)
    page.wait_for_function("document.querySelector('.dc-meter b').textContent.includes('16')")
    touch('Cancel')
    held = game.data()
    assert axle(game)['v'] == 16
    page.wait_for_timeout(800)
    assert game.data() == held
    page.set_viewport_size({'width': 844, 'height': 390})
    full(game)
    frame(game, '15-landscape')
    page.set_viewport_size({'width': 390, 'height': 844})
    full(game)
    frame(game, '16-portrait')
    assert game.data() == held
    cdp.detach()
    game.close()
    print('320 大字触屏、并发触点、取消持续踩踏、减动、横竖切换通过', flush=True)


def short_trip(browser, url, _):
    game = Game(browser, url, 1280, 720)
    page = game.page
    eta = load(game, 10, 1)
    assert game.data()['journey']['km'] == 6

    def hold(key, text):
        page.keyboard.down(key)
        page.wait_for_function("v=>document.querySelector('.dc-look').textContent.includes(v)", arg=text,
                               timeout=7500)
        page.keyboard.up(key)

    press(game, 'q', 'ArrowDown', 'a')
    assert axle(game)['angle'] == -1
    frame(game, '17-short')
    hold('ArrowUp', '红灯')
    press(game, 'ArrowUp', 's', 'ArrowDown')
    assert '绿灯' in page.locator('.dc-look').inner_text()
    hold('ArrowUp', '渔港市场')
    press(game, 'q', 'ArrowDown', 'a')
    hold('s', '黄线')
    press(game, 's', 'ArrowDown')
    assert game.data()['loc'] == 1 and game.data()['t'] == eta
    game.close()
    print('6 公里短途用两次微调和三次按住通过，全程未碰路缘、压线或多耗时', flush=True)


def rigs(browser, url, _):
    pool = run_path(str(Path(__file__).with_name('paintwork-test.py')))['snapshots']()
    game = Game(browser, url, 1280, 720)
    page = game.page
    front = set()
    for name in ('home', 'm02', 'm13', 'm17'):
        page.evaluate('''([key,s])=>{
            if(!W.validSave(s)) throw Error('无效车辆')
            localStorage.setItem(key,JSON.stringify(s))
        }''', [web['save_key'], pool[name]])
        game.reload()
        game.go('atlas', 'nav:area:1')
        game.button('travel:1').click()
        full(game)
        paint = page.evaluate('s=>Motorpool.paintwork(s)', game.data())
        frame(game, '18-' + name)
        if name != 'home':
            assert page.locator('.dc-meter em').inner_text() == name.upper()
        hues = page.locator('.dc-lanes canvas').evaluate('''(el,paint)=>{
            const pix=el.getContext('2d').getImageData(0,0,el.width,el.height).data
            const used=new Set()
            for(let i=0;i<pix.length;i+=4)used.add((pix[i]<<16)+(pix[i+1]<<8)+pix[i+2])
            return ['cab','box','stripe'].map(k=>used.has(parseInt(paint[k],16)))
        }''', paint)
        assert all(hues), (name, paint, hues)
        front.add(page.locator('.dc-port canvas').evaluate('el=>el.toDataURL()'))
        if name == 'm02':
            page.set_viewport_size({'width': 320, 'height': 690})
            frame(game, '18-plate')
            assert page.locator('.dc-plate:visible').inner_text() == 'M02'
            page.set_viewport_size({'width': 1280, 'height': 720})
    assert len(front) == 4
    eta = page.evaluate('''([key,s])=>{
        const route = W.road(s,0,2)
        s.tank.raw=route.energy.used+15
        if(!W.validSave(s)) throw Error('长轴车存档异常')
        localStorage.setItem(key,JSON.stringify(s))
        return s.t+route.min*60
    }''', [web['save_key'], pool['m13']])
    game.reload()
    game.go('atlas', 'nav:area:2')
    game.button('travel:2').click()
    press(game, 'e', 'ArrowRight', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'x', 'ArrowUp')
    press(game, 's', 's', 's', 's', 'ArrowDown', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp')
    assert axle(game)['v'] == 44 and axle(game)['z'] == 1920
    press(game, 'ArrowDown')
    assert '挡杆' in page.locator('.dc-look').inner_text()
    assert axle(game)['z'] == 2899 and axle(game)['mark'] == 2
    frame(game, '19-barrier')
    saved = game.data()
    game.reload()
    assert game.data() == saved
    press(game, 'r')
    game.drive(lambda action: road['keyboard'](game, action))
    arrived = game.data()
    assert arrived['t'] == eta + 60 and arrived['loc'] == 2
    assert arrived['tank']['raw'] == 15
    assert arrived['garage']['distance'] == pool['m13']['garage']['distance'] + 8
    game.close()
    print('现车、M02、M13、M17 换车编号、镜侧车身、仪表三色与余量不足时的挡杆刹停通过', flush=True)


if __name__ == '__main__':
    check(late, held, fingers, short_trip, rigs, history=True)
