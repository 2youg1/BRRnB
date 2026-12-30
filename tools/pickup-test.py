from pathlib import Path
import runpy

web = runpy.run_path(str(Path(__file__).with_name('web-test.py')))
key = web['save_key']
folder = web['root'] / 'local'


def load(g, big=False, online=False, dark=False):
    p = g.page
    p.set_default_timeout(8000)
    p.evaluate("""([key,big,online,dark])=>{
      let s=W.step(W.create(2030),'leave').s
      const t=10*W.H
      Object.assign(s,{loc:online?5:0,t,lastMeal:t,lastRest:t,schedule:[],pressureTable:[],
        subs:{shop:{tier:2,until:W.D}}})
      Supply.tick(s)
      if(online){
        const cart=Grocer.basket(s,'online',{v03:4,d06:3})
        for(const op of [['grocer','online',Platform.ticket(s,cart,'27')],['platform','wait',1]]) {
          const r=W.step(s,...op)
          if(r.error)throw Error(r.error)
          s=r.s
        }
      }
      if(dark)s.p.charge=0
      if(!W.validSave(s))throw Error('自提柜样本存档无效')
      localStorage[key]=JSON.stringify(s)
      localStorage['shangnanze.2030.pref.1']=JSON.stringify({big,sound:!big,still:big})
    }""", [key, big, online, dark])
    g.reload()


def shot(g, name, station=True):
    p = g.page
    p.mouse.move(1, 1)
    p.wait_for_timeout(340)
    g.layout()
    assert p.evaluate('key=>W.validSave(JSON.parse(localStorage[key]))', key)
    if station:
        assert not p.locator('#world').is_visible()
        assert p.locator('.stage.pickup').bounding_box() == dict(x=0, y=0, **p.viewport_size)
        outside = p.evaluate("""()=>[...document.querySelectorAll('.pk-room button,.pk-say,.pk-slip,.pk-top span')]
          .filter(el=>{
            const r=el.getBoundingClientRect()
            return r.left<0||r.top<0||r.right>innerWidth+1||r.bottom>innerHeight+1||
              r.height<1||!el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
          }).map(el=>[el.className,el.innerText])""")
        assert not outside, (name, outside)
        assert p.evaluate("""()=>document.querySelector('.pk-slip').getBoundingClientRect().bottom <=
          document.querySelector('.pk-say').getBoundingClientRect().top"""), name
    folder.mkdir(exist_ok=True)
    p.screenshot(path=folder / ('pickup-' + name + '.png'))
    print(name, g.data()['t'], flush=True)


def centre(node):
    r = node.bounding_box()
    return r['x'] + r['width'] / 2, r['y'] + r['height'] / 2


def mouse(browser, url, _):
    g = web['Game'](browser, url, 1366, 840, sound=True)
    p, go = g.page, g.go
    load(g)
    go('nav:area:0', 'nav:pickup')
    shot(g, 'street')
    go('app:shop', 'nav:aisle:takeout')
    for action in ['add:t01', 'add:t03', 'cart', 'send:1']:
        p.locator(f'[data-al="{action}"]:visible').first.click()
    plate = p.get_by_label('自提柜门牌')
    before = g.data()
    plate.fill('99')
    assert g.button('platform:takeout').is_disabled() and g.data() == before
    plate.fill('12')
    shot(g, 'phone', False)
    go('platform:takeout', 'no')
    assert g.data() == before
    go('platform:takeout', 'yes')
    ticket = g.data()['platform']['orders'][0]
    assert ticket['total'] == 40 and ticket['plate'] == '12'
    assert before['l']['cash'] - g.data()['l']['cash'] == 4000
    go('nav:time', 'walk:block')
    assert g.data()['platform']['orders'][0]['arrived']
    go('nav:aisle:orders')
    shot(g, 'arrival', False)
    go('nav:pickup:1')
    shot(g, 'cabinet')
    before = g.data()
    go('pickup:open:1.1')
    assert '柜号对不上' in p.locator('.pk-say').inner_text() and g.data() == before
    go('pickup:drop:1', 'no')
    assert g.data() == before
    go('pickup:open:1.5')
    shot(g, 'open')
    go('pickup:pull:1')
    shot(g, 'seal')
    x, y = centre(g.button('pickup:tear:1'))
    p.mouse.move(x, y)
    p.mouse.down()
    p.mouse.move(x - 100, y, steps=5)
    p.mouse.up()
    assert 'checked' not in g.data()['platform']['orders'][0]
    p.mouse.move(x, y)
    p.mouse.down()
    p.mouse.move(x + 160, y, steps=6)
    p.mouse.up()
    assert g.data()['platform']['orders'][0]['checked'] == 0
    shot(g, 'tray')
    item = g.button('pickup:pack:1.t01')
    target = p.locator('.pk-target')
    before = g.data()
    p.mouse.move(*centre(item))
    p.mouse.down()
    p.mouse.move(*centre(target), steps=5)
    p.keyboard.press('Escape')
    p.mouse.up()
    assert g.data() == before and item.is_visible()
    item.drag_to(target)
    assert g.data()['platform']['orders'][0]['checked'] == 1
    shot(g, 'liner')
    go('escape')
    assert not p.locator('#world').is_visible()
    go('back')
    before = g.data()
    g.reload()
    assert g.data() == before
    go('pickup:leave', 'nav:pickup', 'pickup:open:1.5', 'pickup:pull:1', 'pickup:lift:1')
    go('pickup:pack:1.t03')
    assert not g.data()['platform']['food']
    shot(g, 'ready')
    counted = g.data()
    go('pickup:leave')
    parked = g.data()
    assert 'pickupShift' not in parked and parked['platform'] == counted['platform']
    g.reload()
    go('nav:area:0', 'nav:pickup')
    for step in ('pickup:open:1.5', 'pickup:pull:1'):
        assert '已点齐' in target.inner_text()
        assert not g.button('pickup:sign:1').count()
        go(step)
    assert g.data() == counted and g.button('pickup:sign:1').is_visible()
    go('pickup:sign:1')
    final = g.data()
    assert not final['platform']['orders'] and len(final['platform']['food']) == 2
    assert final['l'] == before['l']
    assert p.locator('.al-taste').count() == 2
    g.reload()
    go('nav:area:0', 'nav:pickup')
    assert not g.button('pickup:sign:1').count() and g.data() == final
    g.close()


def touch(browser, url, _):
    g = web['Game'](browser, url, 320, 568, touch=True)
    p = g.page
    load(g, True, True, True)
    order = g.data()['platform']['orders'][0]
    g.go('nav:area:5', 'nav:pickup')
    shot(g, 'small')
    assert not p.locator('.pk-room').evaluate('el=>el.getAnimations({subtree:true}).length')
    for action in ['open:1.'+str(order['slot']), 'pull:1', 'tear:1']:
        g.button('pickup:'+action).tap()
    shot(g, 'small-tray')
    item = g.button('pickup:pack:1.v03')
    client = p.context.new_cdp_session(p)
    a = centre(item)
    b = centre(p.locator('.pk-slip'))
    for name, point in [('Start',a), ('Move',b), ('End',None)]:
        client.send('Input.dispatchTouchEvent',dict(type='touch'+name, touchPoints=[dict(x=point[0],y=point[1],id=2)] if point else []))
    assert g.data()['platform']['orders'][0]['checked']==1
    shot(g, 'small-fold')
    p.set_viewport_size({'width':568, 'height':320})
    g.button('pickup:lift:1').tap()
    shot(g, 'landscape')
    g.button('pickup:pack:1.d06').tap()
    shot(g, 'landscape-sign')
    g.button('pickup:sign:1').tap()
    final = g.data()
    assert not final['platform']['orders'] and final['heat'] >= 3
    assert p.evaluate('s=>Provisions.qty(s,"v03")',final) == 4
    g.reload()
    assert g.data()==final
    g.close()


def keyboard(browser, url, _):
    g=web['Game'](browser,url,1024,768)
    load(g, True, True)
    p=g.page
    order=g.data()['platform']['orders'][0]
    g.go('nav:area:5','nav:pickup')
    col=(order['slot']-1)%3
    row=(order['slot']-1)//3
    for keypress in ['ArrowDown']*row+['ArrowRight']*col+['Enter']*3:
        p.keyboard.press(keypress)
    assert g.data()['platform']['orders'][0]['checked']==0
    for action in ['pack:1.v03','lift:1','pack:1.d06','sign:1']:
        g.button('pickup:'+action).press('Enter')
    assert not g.data()['platform']['orders']
    g.close()


if __name__ == '__main__':
    web['check'](mouse,touch,keyboard)
