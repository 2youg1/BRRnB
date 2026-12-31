from pathlib import Path
import runpy
from datetime import datetime,timezone,timedelta
from math import sin,cos

suite = runpy.run_path(str(Path(__file__).with_name("web-test.py")))
Game = suite["Game"]
save_key = suite["save_key"]
output = suite["root"] / "local" / "motors"
output.mkdir(parents=True, exist_ok=True)


def start(game, motion=False, large=False, zone=0):
    game.page.set_default_timeout(18000)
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
    assert g.page.locator('.mx-room').evaluate('e=>e.clientWidth===innerWidth && e.clientHeight===innerHeight')
    if g.page.locator('.mx-window').count():
        g.page.wait_for_selector('.mx-window:visible')
        assert g.page.locator('.mx-window canvas').evaluate("""c=>{
          const sample=c.getContext('2d').getImageData(c.width*.49-16,c.height-236,32,64).data
          return sample.some((r,i)=>i%4===0&&r>130)
        }"""),name
    g.page.screenshot(path=output / (name + '.png'))


def aim(g, selector, start, end, interrupt=None):
    target = g.page.locator(selector)
    target.scroll_into_view_if_needed()
    box = target.bounding_box()
    mouse = g.page.mouse
    def move(p):
        mouse.move(box['x']+p[0]*box['width']/100, box['y']+p[1]*box['height']/100, steps=5)
    move(start)
    mouse.down()
    move(end)
    if interrupt:
        saved=g.data()
        if interrupt=='history':
            suite['freeze_and_return'](g.page)
        else:
            g.page.evaluate("window.dispatchEvent(new Event('blur'))")
    mouse.up()
    if interrupt:
        assert g.data()==saved, (selector,interrupt)


def key(g, cmd):
    g.button(cmd).focus()
    g.page.keyboard.press('Space')
    assert not g.errors, g.errors


def image(g):
    return g.page.locator('.mx-room canvas').first.evaluate('c=>c.toDataURL()')


def movement(g, expected=True):
    before=image(g)
    if expected:
        g.page.wait_for_function("value => document.querySelector('.mx-room canvas').toDataURL() !== value",arg=before,polling=127,timeout=6000)
    else:
        for delay in (180,240,280):
            g.page.wait_for_timeout(delay)
            assert before==image(g)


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
    if drag:
        aim(g,'.mx-line',(12,30),(90,60))
    else:
        g.page.locator('.mx-line').focus()
        for _ in range(5):g.page.keyboard.press('ArrowRight')
    assert g.data()['motorsShift']['ink']


probes={
    'plate': ((22,47),(78,47)),
    'tyre': ((27,56),(71,44)),
    'paint': ((16,51),(54,51)),
    'seam': ((68,29),(68,75)),
    'lining': ((49,78),(49,31)),
}


def complete(g, k, touch=False):
    move=thumb if touch else aim
    move(g,'.mx-probe',*probes[k])
    assert g.page.locator('.mx-probe').is_disabled(),g.data()['motorsShift']


def trace(g,cmd,name):
    g.go(cmd)
    snap(g,name)


def wheel(g,side):
    p=g.page
    t0=datetime(2030,11,12,11,0,tzinfo=timezone.utc)
    p.clock.install(time=t0)
    p.clock.pause_at(t0+timedelta(seconds=9))
    p.keyboard.press('4')
    p.clock.fast_forward(100)
    p.keyboard.down('w')
    for _ in range(70):
        p.clock.fast_forward(100)
        trial=g.data()['motorsShift']['trial']
        if trial['car']['hit']:
            break
    p.keyboard.up('w')
    assert trial['car']['hit']=='cone',trial
    snap(g,'04-cones')
    p.keyboard.press('f')
    p.keyboard.press('4')
    p.clock.fast_forward(100)
    assert g.data()['motorsShift']['trial']['car']['gear']=='D'
    shift=g.data()['motorsShift']
    assert shift['trial']['car']['faults']==1 and not shift['trial']['car']['hit']
    pedal=''
    released=False
    spilled=False
    held=False
    checkpoint=0

    def drag(w):
        box=p.locator('.mx-wheel').bounding_box()
        angle=w/76
        p.mouse.move(box['x']+box['width']*(.5+.385*sin(angle)),box['y']+box['height']*(.5-.385*cos(angle)))

    for n in range(280):
        t=g.data()['motorsShift']['trial']
        c=t['car']
        assert not c['hit'],c
        assert not g.errors,g.errors
        if not held:
            drag(0)
            p.mouse.down()
            held=True
        if c['spill']==1:
            p.mouse.up()
            held=False
            if pedal:p.keyboard.up(pedal)
            pedal=''
            snap(g,'05-tea')
            p.keyboard.press('f')
            spilled=True
            continue
        if t['road']!=checkpoint:
            checkpoint=t['road']
            if checkpoint==3:snap(g,'06-bay')
        if 5500<c['z']<15000 and not released:
            snap(g,'05-trial')
            p.mouse.up()
            p.keyboard.up(pedal)
            pedal=''
            held=False
            p.evaluate("window.dispatchEvent(new Event('blur'))")
            freeze=g.data()
            p.clock.fast_forward(1000)
            assert freeze==g.data()
            p.keyboard.press('Escape')
            p.clock.fast_forward(900)
            assert freeze==g.data()
            p.keyboard.press('Escape')
            p.clock.fast_forward(110)
            assert freeze==g.data()
            released=True
            continue
        if c['z']>67000 and not c['speed']:
            break
        target=1970*side if t['road']==0 else 0 if t['road']==3 else -1970*side
        steer=max(-90,min(90,(target-c['x'])/17-c['heading']*.09))
        drag(steer)
        requested='w' if c['z']<62100 else 's' if c['z']>67700 or c['speed']>2500 else 'w' if c['speed']<1750 else ''
        if requested!=pedal:
            if pedal:p.keyboard.up(pedal)
            if requested:p.keyboard.down(requested)
            pedal=requested
        p.clock.fast_forward(102)
    if pedal:p.keyboard.up(pedal)
    p.mouse.up()
    assert released and spilled and checkpoint==3,c
    p.keyboard.press('1')
    p.clock.resume()
    assert g.data()['motorsShift']['trial']['road']==4,g.data()['motorsShift']['trial']
    snap(g,'06-park')
    saved=g.data()
    g.reload()
    assert g.data()==saved


def desktop(browser, url, _):
    g=Game(browser,url,1366,860)
    start(g,motion=True)
    snap(g,'01-yard')
    movement(g)
    before=g.data()
    g.go('motorsview:talk','motorsview:cup')
    assert g.data()==before
    d=meet(g,14)
    snap(g,'02-scan')
    aim(g,'[data-mx-scan]',(20,40),(33,48))
    assert g.data()['motorsShift']['spot']=='plate'
    aim(g,'.mx-probe',*probes['plate'],'history')
    complete(g,'plate')
    snap(g,'02-plate')
    g.go('motors:match:'+str((d['key']+1)%3))
    assert not g.data()['motorsShift']['key']
    key(g,'motors:match:'+str(d['key']))
    assert g.data()['motorsShift']['key']
    for spot,position in [('tyre',(23,72)),('paint',(56,44)),('seam',(89,53)),('lining',(72,30))]:
        aim(g,'[data-mx-scan]',(33,48),position)
        assert g.data()['motorsShift']['spot']==spot
        complete(g,spot)
        if spot=='tyre':
            snap(g,'03-tyre')
            saved=g.data()
            g.reload()
            assert saved==g.data()
        g.go('motors:mark:'+str(int(d['details'][spot][3])))
    g.go('motorsview:page:paper')
    money=g.data()['l']['cash']
    g.go('motors:ticket:'+d['plate'])
    assert g.data()['l']['cash']==money-800
    g.go('motors:borrow')
    assert g.data()['l']['cash']==money-10800
    g.go('motors:brake')
    aim(g,'.mx-key',(28,42),(50,15),'blur')
    aim(g,'.mx-key',(28,42),(50,15))
    aim(g,'.mx-key',(50,15),(81,31))
    assert g.data()['motorsShift']['trial']['notch']==2
    snap(g,'04-key')
    movement(g)
    g.go('motors:listen:1')
    aim(g,'.mx-gear',(29,14),(34,87),'history')
    aim(g,'.mx-gear',(29,14),(34,87))
    assert g.data()['motorsShift']['trial']['car']['gear']=='D'
    wheel(g,d['side'])
    g.go('motors:return')
    g.page.wait_for_selector('.mx-window[data-mx-face=tea]:visible')
    snap(g,'06-wet')
    assert g.data()['l']['cash']==money-3600
    g.go('motors:point:tyre')
    slider=g.page.locator('.mx-bid input')
    slider.focus()
    g.page.keyboard.press('End')
    trace(g,'motors:bid:990','07-deal')
    assert g.data()['garage']['checks']['m14']['counter']>0
    g.go('motors:point:motor','motors:bid:990')
    counter=g.data()['garage']['checks']['m14']['counter']
    g.page.locator('.mx-counter').click()
    assert g.data()['garage']['checks']['m14']['cut']==counter
    g.go('motorsview:page:plans','motors:review:finance4')
    g.page.wait_for_timeout(670)
    snap(g,'08-contract')
    assert g.page.locator('.gr-date').count()==4
    g.go('motors:sort:0.0')
    assert not g.data()['motorsShift']['sorted']
    sort(g)
    assert g.data()['garage']['lot']==0
    g.go('motors:sign:finance4-m14')
    assert g.data()['garage']['lot']==1
    assert g.data()['garage']['motor']['current']=='m14'
    assert g.data()['garage']['distance']==0
    g.page.wait_for_timeout(480)
    snap(g,'09-receipt')
    g.go('close')
    frozen=g.data()
    g.page.wait_for_timeout(420)
    assert g.data()==frozen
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
    movement(g,False)
    snap(g,'10-phone')
    touch(g,'motors:list')
    thumb(g,'[data-mx-scan]',(35,45),(52,46))
    touch(g,'motors:photo')
    assert g.data()['motorsShift']['shots']==['side'],g.data()['motorsShift']
    thumb(g,'[data-mx-scan]',(35,45),(87,54))
    touch(g,'motors:photo')
    assert g.data()['motorsShift']['shots']==['side'],g.data()['motorsShift']
    thumb(g,'[data-mx-scan]',(35,45),(87,54))
    slider=g.page.locator('.mx-lens input')
    slider.focus()
    g.page.keyboard.press('End')
    touch(g,'motors:photo')
    assert g.data()['motorsShift']['shots']==['side','latch']
    snap(g,'11-photo')
    saved=g.data()
    g.reload()
    assert saved==g.data()
    assert not g.button('motors:post:dash').count()
    touch(g,'motors:post:latch')
    assert g.data()['garage']['ad']
    touch(g,'motors:cancel')
    thumb(g,'.mx-peel',(15,50),(92,50))
    assert not g.data()['garage']['ad']
    key(g,'motors:sell')
    g.page.wait_for_selector('.mx-window:visible')
    snap(g,'11-opinion')
    key(g,'motors:review:sell')
    sort(g,False)
    key(g,'motors:sign:sell')
    assert g.data()['garage']['type']=='none'
    assert g.page.locator('.mx-stamp').inner_text()=='交割完毕'
    g.layout()
    g.close()

    g=Game(browser,url,320,620,touch=True)
    start(g,large=True)
    d=meet(g,2)
    thumb(g,'[data-mx-scan]',(51,59),(33,48))
    assert g.data()['motorsShift']['spot']=='plate'
    complete(g,'plate',True)
    snap(g,'12-keytag')
    touch(g,'motors:match:'+str(d['key']))
    for k,p in [('tyre','23.72'),('paint','56.44'),('seam','89.53'),('lining','72.30')]:
        key(g,'motors:light:'+p)
        if k=='paint':
            g.page.locator('.mx-probe').focus()
            for i in range(5):
                g.page.keyboard.press('ArrowRight')
        else:complete(g,k,True)
        key(g,'motors:mark:'+str(int(d['details'][k][3])))
        g.layout()
    touch(g,'motorsview:page:paper')
    touch(g,'motors:ticket:'+d['plate'])
    money=g.data()['l']['cash']
    touch(g,'motors:borrow')
    key(g,'motors:brake')
    key(g,'motors:turn:1')
    key(g,'motors:turn:2')
    touch(g,'motors:listen:0')
    movement(g,False)
    snap(g,'13-wheels')
    thumb(g,'.mx-gear',(9,44),(85,40))
    assert g.data()['motorsShift']['trial']['car']['gear']=='D'
    thumb(g,'.mx-wheel',(50,25),(19,26))
    touch(g,'motors:leave')
    assert g.data()['l']['cash']==money
    touch(g,'motors:meet:m02')
    key(g,'motors:light:33.48')
    complete(g,'plate',True)
    touch(g,'motors:match:'+str(d['key']))
    touch(g,'motorsview:page:plans')
    touch(g,'motors:review:finance4')
    g.page.locator('.gr-calendar').scroll_into_view_if_needed()
    snap(g,'14-terms')
    sort(g,False)
    touch(g,'motors:sign:finance4-m02')
    assert g.data()['garage']['motor']['current']=='m02'
    g.close()


def street(browser,url,_):
    g=Game(browser,url,1280,720)
    p=g.page
    p.reload(wait_until='domcontentloaded')
    g.go('start','begin','opening:skip','leave','yes','opening:skip','nav:area:0','nav:motors')
    def press(text):
        p.locator('.mx-room').get_by_role('button',name=text).first.click()
        g.layout()
    def shows(q,txt):
        actual=p.locator(q).first.inner_text()
        assert txt in actual,actual
    snap(g,'15-walk')
    press('茶缸')
    press('搭句话')
    press('拍照挂牌')
    shows('.mx-caption','合焦')
    press('快门')
    aim(g,'.mx-scope',(50,43),(89,53))
    shows('.mx-caption','尾门')
    snap(g,'16-found')
    press('快门')
    shows('.mx-caption','长焦')
    p.get_by_role('slider',name='变焦').press('End')
    for _ in range(5):p.keyboard.press('ArrowLeft')
    shows('.mx-caption','合焦')
    press('快门')
    press('跑长途')
    snap(g,'17-card')
    press('查看寄售卡')
    aim(g,'.mx-peel',(20,40),(83,45))
    press('车行收购')
    p.wait_for_selector('.mx-window:visible')
    snap(g,'18-offer')
    press('摊开过户簿')
    p.locator('.mx-item').drag_to(p.get_by_role('button',name='带走'))
    shows('.mx-caption','交车')
    snap(g,'19-wrong')
    for item,target in [('钥匙和油电','交车'),('随身包','带走')]:
        shows('.mx-item',item)
        p.locator('.mx-item').drag_to(p.locator('.mx-bin').filter(has_text=target))
    aim(g,'.mx-line',(10,44),(78,51),'history')
    aim(g,'.mx-line',(10,44),(78,51))
    press('盖章过户')
    shows('.mx-binder','交割完毕')
    press('带好随身包')
    snap(g,'20-walkback')
    press('北泽寄售簿')
    g.close()


if __name__=='__main__':
    suite['check'](desktop,mobile,street,history=True)
    print('寄售场 · 拖灯、冷启动、短道和议价过户通过')
