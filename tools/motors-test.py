from pathlib import Path
import runpy

suite = runpy.run_path(str(Path(__file__).with_name("web-test.py")))
Game = suite["Game"]
save_key = suite["save_key"]
output = suite["root"] / "local" / "motors"
output.mkdir(parents=True, exist_ok=True)


def start(game, motion=False, large=False, zone=0):
    game.page.set_default_timeout(6000)
    game.page.evaluate("""([key,motion,big,loc])=>{
      const s=W.step(W.create(2030),'leave').s
      Object.assign(s,{loc})
      if (!W.validSave(s)) throw Error('无效的车场存档')
      localStorage.setItem(key,JSON.stringify(s))
      localStorage.setItem('shangnanze.2030.pref.1',JSON.stringify({still:!motion,sound:false,big}))
    }""", [save_key, motion, large, zone])
    game.reload()
    game.go('nav:area:'+str(zone), 'nav:motors')
    game.layout()


def snap(g, name):
    g.layout()
    g.page.screenshot(path=output / (name + '.png'))


def aim(g, selector, start, end):
    target = g.page.locator(selector)
    target.scroll_into_view_if_needed()
    box = target.bounding_box()
    mouse = g.page.mouse
    def move(p):
        mouse.move(box['x']+p[0]*box['width']/100, box['y']+p[1]*box['height']/100, steps=12)
    move(start)
    mouse.down()
    move(end)
    mouse.up()


def key(g, cmd):
    g.button(cmd).focus()
    g.page.keyboard.press('Space')
    assert not g.errors, g.errors


def animate(g):
    return g.page.locator('.mx-room').evaluate("e=>e.getAnimations({subtree:true}).map(a=>a.animationName)")


def meet(g, number):
    g.go('nav:motorpool', 'nav:motorpool:'+str(number))
    assert not g.page.locator('[data-go^="garage:check:"]').count()
    code = 'm'+str(number).zfill(2)
    g.go('garage:contact:'+code)
    zone = g.data()["garage"]["appointment"]["where"]
    g.go("travel:"+str(zone), "nav:area:"+str(zone), "nav:motors", "motors:meet:"+code)
    return g.page.evaluate("s=>Motors.detail(s,s.motorsShift.id)", g.data())


def sort(g, drag=True):
    while g.page.locator('.mx-item').count():
        i, box = g.page.evaluate("""s=>{
          const u=s.motorsShift, items=Motors.parcels(s,u)
          const i=items.findIndex((_,n)=>!u.sorted.includes(n))
          return [i,Motors.bins.indexOf(items[i][1])]
        }""", g.data())
        cmd = f"motors:sort:{i}.{box}"
        if drag:
            g.page.locator('.mx-item').drag_to(g.button(cmd))
        else:
            key(g,cmd)
        assert i in g.data()['motorsShift']['sorted']
        g.layout()


def desktop(browser, url, _):
    g = Game(browser, url, 1366, 860)
    start(g, motion=True)
    snap(g,'01-yard')
    assert 'mx-flurry' in animate(g)
    before = g.data()
    g.go('motorsview:talk','motorsview:cup')
    assert g.data() == before
    d=meet(g,14)
    g.page.wait_for_timeout(390)
    aim(g, '[data-mx-scan]', (20,40), (33,48))
    assert g.data()['motorsShift']['spot']=='plate'
    snap(g,'02-plate')
    g.go('motors:match:'+str((d['key']+1)%3))
    assert not g.data()['motorsShift']['key']
    key(g,'motors:match:'+str(d['key']))
    assert g.data()['motorsShift']['key']
    for spot, position in [('tyre',(23,72)),('paint',(56,44)),('seam',(89,53)),('lining',(72,30))]:
        aim(g,'[data-mx-scan]',(33,48),position)
        assert g.data()['motorsShift']['spot']==spot
        if spot=='tyre':
            snap(g,'03-tyre')
        g.go('motors:mark:'+str(int(d['details'][spot][3])))
    g.go('motorsview:page:paper')
    money = g.data()['l']['cash']
    g.go('motors:ticket:'+d['plate'],'no')
    assert g.data()['l']['cash']==money
    g.go('motors:ticket:'+d['plate'],'yes','motors:borrow','yes')
    assert g.data()['l']['cash']==money-10800
    g.go('motors:brake')
    g.page.wait_for_timeout(390)
    aim(g, '[data-mx-drive]', (68,61), (76,49))
    aim(g, '[data-mx-drive]', (76,49), (87,58))
    assert g.data()['motorsShift']['trial']['notch']==2
    snap(g,'04-key')
    assert 'mx-needle' in animate(g)
    g.go('motors:listen:1','motors:pedal:gas')
    assert g.data()['motorsShift']['trial']['road']==0
    assert '副驾' in g.page.locator('.mx-tray').inner_text()
    for n,(lane,pedal,_) in enumerate(g.page.evaluate("s=>Motors.courses(s,s.motorsShift.id)",g.data())):
        aim(g,'[data-mx-drive]',(25,81),(25+lane*14,73))
        assert g.data()['motorsShift']['trial']['lane']==lane
        if n==1:
            snap(g,'05-trial')
            saved = g.data()
            g.reload()
            assert g.data()==saved
        g.go('motors:pedal:'+pedal)
        assert g.data()['motorsShift']['trial']['road']==n+1
    g.go('motors:return','yes')
    assert g.data()['l']['cash']==money-3600
    g.go('motors:point:tyre')
    slider=g.page.locator('.mx-bid input')
    slider.focus()
    g.page.keyboard.press('End')
    g.go('motors:bid:990')
    snap(g,'06-deal')
    assert g.data()['garage']['checks']['m14']['counter']>0
    g.go('motors:point:motor','motors:bid:990')
    counter = g.data()['garage']['checks']['m14']['counter']
    g.page.locator('.mx-counter').click()
    assert g.data()['garage']['checks']['m14']['cut']==counter
    g.go('motorsview:page:plans','motors:review:finance4')
    g.page.wait_for_timeout(440)
    snap(g,'07-contract')
    assert g.page.locator('.gr-date').count()==4
    g.go('motors:sort:0.0')
    assert not g.data()['motorsShift']['sorted']
    sort(g)
    g.go('motors:sign:finance4-m14','no')
    assert g.data()['garage']['lot']==0
    g.go('motors:sign:finance4-m14','yes')
    assert g.data()['garage']['lot']==1
    assert g.data()['garage']['motor']['current']=='m14'
    assert g.data()['garage']['distance']==0
    snap(g,'08-receipt')
    g.go('close')
    g.close()



def touch(g, cmd):
    g.button(cmd).tap()
    assert not g.errors, g.errors
    g.layout()


def thumb(g, selector, start, end):
    e=g.page.locator(selector)
    e.scroll_into_view_if_needed()
    box=e.bounding_box()
    device=g.page.context.new_cdp_session(g.page)
    def send(kind, p):
        point= [] if not p else [{'x':box['x']+box['width']*p[0]/100,'y':box['y']+box['height']*p[1]/100}]
        device.send('Input.dispatchTouchEvent', {'type':kind, 'touchPoints':point})
    send('touchStart',start)
    send('touchMove',end)
    send('touchEnd',None)
    device.detach()
    g.layout()


def mobile(browser,url,_):
    g=Game(browser,url,320,620,touch=True)
    g.page.emulate_media(reduced_motion="reduce")
    start(g,large=True,zone=4)
    assert not animate(g)
    snap(g,'09-phone')
    touch(g,'motors:list')
    thumb(g,'[data-mx-scan]',(35,45),(52,46))
    assert g.data()['motorsShift']['shots']==['side']
    touch(g,'motors:photo:87.54')
    snap(g,'10-photo')
    saved=g.data()
    g.reload()
    assert saved==g.data()
    assert g.button('motors:post:dash').is_disabled()
    touch(g,'motors:post:latch')
    touch(g,'yes')
    assert g.data()['garage']['ad']
    touch(g,'motors:cancel')
    touch(g,'motors:peel:card')
    touch(g,'yes')
    assert not g.data()['garage']['ad']
    key(g,'motors:sell')
    key(g,'motors:review:sell')
    sort(g,False)
    key(g,'motors:sign:sell')
    touch(g,'yes')
    assert g.data()['garage']['type']=='none'
    g.close()
    g=Game(browser,url,320,620,touch=True)
    start(g,large=True)
    d=meet(g,2)
    thumb(g,'[data-mx-scan]',(51,59),(33,48))
    assert g.data()['motorsShift']['spot']=='plate'
    snap(g,'11-keytag')
    touch(g,'motors:match:'+str(d['key']))
    for k,p in [('tyre','23.72'),('paint','56.44'),('seam','89.53'),('lining','72.30')]:
        key(g,'motors:light:'+p)
        key(g,'motors:mark:'+str(int(d['details'][k][3])))
        g.layout()
    touch(g,'motorsview:page:paper')
    touch(g,'motors:ticket:'+d['plate'])
    touch(g,'yes')
    money=g.data()['l']['cash']
    touch(g,'motors:borrow')
    touch(g,'yes')
    key(g,'motors:brake')
    key(g,'motors:turn:1')
    key(g,'motors:turn:2')
    touch(g,'motors:listen:0')
    assert not animate(g)
    snap(g,'12-wheels')
    touch(g,'motors:leave')
    touch(g,'yes')
    assert g.data()['l']['cash']==money
    touch(g,'motors:meet:m02')
    touch(g,'motors:light:33.48')
    touch(g,'motors:match:'+str(d['key']))
    touch(g,'motorsview:page:plans')
    touch(g,'motors:review:finance4')
    g.page.locator('.gr-calendar').scroll_into_view_if_needed()
    snap(g,'13-terms')
    sort(g,False)
    touch(g,'motors:sign:finance4-m02')
    touch(g,'yes')
    assert g.data()['garage']['motor']['current']=='m02'
    g.close()


if __name__ == '__main__':
    suite['check'](desktop,mobile)
    print('寄售场 · 拖灯、冷启动、短道和议价过户通过')
