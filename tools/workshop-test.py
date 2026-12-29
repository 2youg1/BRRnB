from pathlib import Path
import runpy

suite = runpy.run_path(str(Path(__file__).with_name("web-test.py")))
Game = suite["Game"]
save_key = suite["save_key"]


def fixture(game, zone, wear=0, motion=False):
    game.page.evaluate("""([key,loc,door,motion])=>{
      const s=W.step(W.create(2030),'leave').s
      Object.assign(s,{loc,door})
      if(!W.validSave(s))throw Error('无效的汽修存档')
      localStorage.setItem(key, JSON.stringify(s))
      localStorage.setItem('shangnanze.2030.pref.1',JSON.stringify({still:!motion,sound:false}))
    }""", [save_key, zone, wear, motion])
    game.reload()
    game.go('nav:area:'+str(zone), 'site:1', 'nav:workshop')
    game.layout()


def animations(game):
    return game.page.locator('.wk-room').evaluate('e=>e.getAnimations({subtree:true}).map(a=>a.animationName)')


def vehicle(game):
    assert game.page.locator('.wk-stage .mp-sketch').evaluate("""el=>{
      const scene=el.closest('.wk-stage').getBoundingClientRect()
      const body=el.firstElementChild.getBoundingClientRect()
      return body.width>scene.width*.18 && body.width<scene.width*.34 && scene.bottom>=body.bottom
    }""")


def probe(game, name):
    game.go('workshop:take:'+name, 'yes')
    assert game.button('workshop:diagnose').is_disabled()
    if name == 'wheel':
        game.page.locator('.wk-probe').drag_to(game.button('workshop:probe:0'))
        assert game.data()['workshopShift']['steps'] == [['probe','0']]
    else:
        game.go('workshop:probe:0')
    assert game.button('workshop:diagnose').is_disabled()
    game.go('workshop:probe:1')
    assert '未测' not in game.page.locator('.wk-checks').inner_text()
    game.layout()
    assert game.button('workshop:diagnose').is_enabled()
    game.go('workshop:diagnose')
    game.layout()


def tune(game, wrong=False):
    page = game.page
    setting = page.locator('.wk-spec b').text_content().replace(' ', '')
    ticks = [t.replace(' ', '') for t in page.locator('.wk-notch').all_text_contents()]
    index = ticks.index(setting)
    if wrong:
        game.go('workshop:dial:'+str((index+1)%4),'workshop:fit:0')
        assert '铭牌' in page.locator('.wk-fit-warning').inner_text()
    key = 'workshop:dial:'+str(index)
    game.button(key).focus()
    page.keyboard.press('Space')
    assert game.data()['workshopShift']['steps'][-1] == ['dial',str(index)]
    assert game.button(key).is_disabled()
    game.layout()


def next_move(game):
    return game.page.evaluate("""key=>{
      const s=JSON.parse(localStorage.getItem(key))
      const q=Workshop.current(s),u=Workshop.replay(s.workshopShift,q)
      return Workshop.hint(q.id,u)
    }""", save_key)


def solve(game):
    for _ in range(20):
        hint = next_move(game)
        if not hint:
            return
        if hint[0] in ('clip','pluck') and not game.button('workshop:'+hint[0]+':'+str(hint[1])).count():
            game.go('workshopview:'+hint[0])
        game.go('workshop:'+hint[0]+':'+str(hint[1]))
    raise AssertionError('工位没有复原')


def desktop(browser, url, _):
    game = Game(browser, url, 1280, 820)
    page = game.page
    fixture(game, 0, motion=True)
    assert 'wk-spin' in animations(game)
    assert page.locator('.wk-room').evaluate("e=>e.classList.contains('wk-arrive')")
    before = game.data()
    game.go('workshopview:bucket', 'workshopview:chess', 'workshopview:pump', 'workshopview:lift')
    assert before == game.data()
    game.go('workshop:take:wheel', 'no')
    assert before == game.data()
    probe(game, 'wheel')
    target = next_move(game)
    assert target[0] == 'clip'
    chip = game.button('workshop:clip:'+str(target[1]))
    page.locator('.wk-grab').drag_to(chip)
    assert game.data()['workshopShift']['steps'][-1] == ['clip',str(target[1])]
    assert game.button('workshop:fit:0').is_disabled()
    tune(game,wrong=True)
    game.go('workshop:fit:0','workshop:fit:1')
    assert '对角' in page.locator('.wk-reading').inner_text()
    assert '对角' in page.locator('.wk-fit-warning').inner_text()
    game.go('workshop:fit:2','workshop:fit:1','workshop:fit:3','workshop:test')
    assert '红珠' in page.locator('.wk-reading').inner_text()
    saved = game.data()
    game.reload()
    assert game.data() == saved
    game.go('workshop:chalk')
    assert page.locator('.wk-mark').evaluate('el=>document.activeElement===el')
    page.keyboard.press('Enter')
    solve(game)
    game.go('workshop:fit:0','workshop:fit:2','workshop:fit:1','workshop:fit:3','workshop:test')
    assert game.data()['l']['cash'] == before['l']['cash'] + 900
    assert game.button('workshop:take:wheel').is_disabled()
    game.go('workshopview:log')
    assert '黄顶出租' in page.locator('.wk-log').inner_text()
    game.layout()
    game.close()


def small(browser, url, _):
    game = Game(browser, url, 320, 568)
    page = game.page
    fixture(game, 0)
    game.go('close','nav:settings','large','close','nav:area:0','site:1','nav:workshop')
    assert not animations(game)
    game.layout()
    probe(game,'lamp')
    game.button('workshop:turn:0').focus()
    page.keyboard.press('ArrowDown')
    page.keyboard.press('ArrowRight')
    page.keyboard.press('Space')
    assert game.data()['workshopShift']['steps'][-1] == ['turn','4']
    solve(game)
    tune(game)
    game.go('workshop:fit:0','workshop:fit:1','workshop:test')
    game.layout()
    probe(game,'latch')
    game.go('workshop:nut:0','workshop:nut:1')
    page.locator('.wk-lock').scroll_into_view_if_needed()
    hook = page.locator('.wk-hook').bounding_box()
    x,y = hook['x']+hook['width']/2,hook['y']+hook['height']/2
    page.mouse.move(x,y)
    page.mouse.down()
    page.mouse.move(x+27,y+27,steps=5)
    page.mouse.up()
    assert game.data()['workshopShift']['steps'][-1] == ['rail','1']
    solve(game)
    tune(game)
    game.go('workshop:fit:0','workshop:fit:1','workshop:test')
    probe(game,'panel')
    game.go('workshop:press:4','workshop:reset','no','workshop:reset','yes')
    game.go('workshop:chalk')
    game.layout()
    assert page.locator('.wk-mark').evaluate('el=>el.getBoundingClientRect().top>0')
    solve(game)
    tune(game)
    game.go('workshop:fit:0','workshop:fit:1','workshop:test')
    probe(game,'wheel')
    game.go('workshop:quit','no','workshop:quit','yes')
    game.layout()
    assert 'workshopShift' not in game.data()
    assert not animations(game)
    game.close()


def customer(browser,url,_):
    for zone,w,h,price,minutes in [(0,1280,800,95,35),(6,844,390,66,70)]:
        game = Game(browser,url,w,h)
        fixture(game,zone,4,True)
        page = game.page
        if zone == 6:
            assert game.button('workshop:take:wheel').count() == 0
        before = game.data()
        game.go('workshop:inspect','yes')
        vehicle(game)
        game.go('workshop:authorize')
        assert '¥'+str(price) in page.locator('.confirm').inner_text()
        game.layout()
        game.go('no')
        assert before['l']['cash'] == game.data()['l']['cash']
        game.go('workshop:authorize','yes')
        assert page.locator('.wk-spanner').count()
        assert {'wk-spanner','wk-oil','wk-gap'} <= set(animations(game))
        assert game.data()['l']['cash'] == before['l']['cash'] - price*100
        game.reload()
        assert game.button('workshop:authorize').count() == 0
        page.set_viewport_size({'width':320,'height':568})
        game.layout()
        paid = game.data()
        assert game.button('workshop:verify').count() == 0
        game.go('workshopview:watch')
        assert game.data() == paid
        assert page.locator('.wk-progress span').count() == 3
        if zone == 0:
            page.keyboard.press('Space')
        else:
            gate = page.locator('.wk-push')
            gate.scroll_into_view_if_needed()
            r = gate.bounding_box()
            x,y = r['x'] + r['width']*0.7, r['y'] + r['height']*0.4
            page.mouse.move(x,y)
            page.mouse.down()
            page.mouse.move(x-50,y,steps=5)
            page.mouse.up()
        assert game.data() == paid
        assert game.button('workshop:verify').is_enabled()
        page.keyboard.press('Enter')
        game.layout()
        assert game.data()['door'] == 4
        assert game.button('workshop:collect').is_enabled()
        page.keyboard.press('Space')
        after = game.data()
        assert after['t'] == before['t'] + minutes*60
        assert after['door'] == 0 and 'workshopShift' not in after
        assert '取回车钥匙' in page.locator('.wk-talk').inner_text()
        game.close()


def roadside(browser,url,_):
    class Touch:
        def new_page(self, **kwargs):
            return browser.new_page(has_touch=True, **kwargs)

    for variant,price,minutes,reading in [(0,98,50,'230 kPa'),(1,73,30,'0 mm'),(2,115,45,'0 kg')]:
        touch = variant == 2
        game = Game(Touch() if touch else browser,url,320 if touch else 1180,568 if touch else 780)
        page = game.page
        if touch:
            page.emulate_media(reduced_motion='reduce')
        page.evaluate("""([key,variant])=>{
          const s=W.step(W.create(2030),'leave').s
          s.loc=9
          s.door=3
          if (variant !== 1) s.items.tool=true
          s.schedule=[{type:'tire',key:'1-tire',major:true,at:0,until:W.D,variant}]
          if(!W.validSave(s))throw Error('无效的街边检修存档')
          localStorage.setItem(key,JSON.stringify(s))
          localStorage.setItem('shangnanze.2030.pref.1',JSON.stringify({still:false,sound:false,big:variant===2}))
        }""", [save_key,variant])
        game.reload()
        before = game.data()
        if touch:
            game.go('nav:maptools')
        game.go('nav:history','nav:issues')
        assert game.button('resolve:1-tire:self').count() == game.button('resolve:1-tire:cash').count() == 0
        game.go('workshop:call:1-tire','yes')
        assert '松岭新城' in page.locator('.wk-clock').inner_text()
        assert page.locator('.wk-service-truck').count() == 1
        vehicle(game)
        assert not page.locator('.wk-hoist').count()
        assert game.button('workshop:authorize').count() == 0
        game.layout()
        if variant != 1:
            arrived = game.data()
            game.go('workshopview:kit')
            assert game.data() == arrived
            assert game.button('workshopview:kit').get_attribute('aria-pressed') == 'true'
        else:
            assert not game.button('workshopview:kit').count()
        if touch:
            game.button('workshop:inspect').tap()
        else:
            game.go('workshop:inspect')
        game.go('workshop:authorize')
        assert '¥'+str(price) in page.locator('.confirm').inner_text()
        game.go('no')
        assert before['l']['cash'] == game.data()['l']['cash']
        game.go('workshop:authorize','yes')
        paid = game.data()
        assert paid['l']['cash'] == before['l']['cash']-price*100
        assert paid['workshopShift']['phase'] == 'repaired'
        if touch:
            assert not animations(game)
        else:
            assert 'wk-work' in animations(game)
        game.reload()
        assert game.data() == paid
        game.go('workshopview:watch')
        assert game.data() == paid
        game.layout()
        if touch:
            game.button('workshop:verify').tap()
            assert not animations(game)
        else:
            page.keyboard.press('Enter')
        assert reading in page.locator('.wk-field').text_content()
        assert '1-tire' not in game.data()['cleared']
        game.layout()
        game.go('workshop:collect')
        after = game.data()
        assert after['door'] == 3 and after['cleared'] == ['1-tire']
        assert after['t'] == before['t'] + minutes*60
        assert 'workshopShift' not in after
        assert '签收回单' in page.locator('.wk-paper').inner_text()
        game.go('close')
        game.close()


if __name__ == '__main__':
    suite['check'](desktop,small,customer,roadside)
    print('汽修工位测量与调档、拖放、键盘、返工、两店与三种流动维修、大字、减动、触屏和读档通过')
