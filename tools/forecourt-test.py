from power_bay_play import finish as power_bay
from pathlib import Path
from functools import lru_cache
import subprocess
import json
import runpy
import re

suite = runpy.run_path(str(Path(__file__).with_name("web-test.py")))
Game = suite["Game"]
save_key = suite["save_key"]
shots = Path(__file__).resolve().parents[1] / "local"
shots.mkdir(exist_ok=True)


@lru_cache(maxsize=1)
def charged_car():
    run = subprocess.run(
        ["node", str(Path(__file__).with_name("electric-fixture.js"))],
        capture_output=True, text=True, check=True
    )
    return json.loads(run.stdout)


def fixture(game, kind="gas", big=False, motion=True, sound=False):
    car=charged_car() if kind in ("electric", "outlet") else None
    game.page.evaluate("""([key,kind,big,motion,car,sound])=>{
        const s=car||W.step(W.create(2030,'start',false,{savings:3000,months:0}),'leave').s
        if(car){
            s.tender='paper'
            if(kind==='outlet'){
                s.retrofit={lot:s.garage.lot,installed:{cell:true},power:1700,mode:'off',ice:0,lint:0,at:-1}
                Purse.pay(s,'车厢 · 驻车电源座',109)
            }else{
                s.t=20*W.D+7*W.H
                s.lastRest=s.lastMeal=s.t
                s.p=Power.create()
            }
        }
        if(kind==='frost'){
            s.t=65*W.D+23*W.H
            s.lastMeal=s.lastRest=s.t
            s.p=Power.create()
            s.tender='paper'
        }
        if(['shift','dry','meter'].includes(kind)){
            s.tank={id:'thin-0',raw:0,prime:0,last:-1}
            if(kind==='shift') Ledger.post(s.l,'test','清账',-s.l.cash,s.t,-s.l.notes)
            if(kind==='meter') Ledger.post(s.l,'test','留三元',300-s.l.cash,s.t,300-s.l.notes)
        }
        if(!W.validSave(s))throw Error('起点存档失效')
        localStorage.setItem(key,JSON.stringify(s))
        localStorage.setItem('shangnanze.2030.pref.1',JSON.stringify({big,still:!motion,sound}))
    }""", [save_key,kind,big,motion,car,sound])
    game.reload()


def photo(game, key):
    game.layout()
    game.page.wait_for_timeout(300)
    check=game.page.locator('.fc-room').bounding_box()
    assert game.page.locator('#panels > .stage.forecourt').count()==1
    assert not game.page.locator('#world').is_visible()
    viewport=game.page.viewport_size
    assert check['width']==viewport['width'] and check['height']==viewport['height'],(key,check,viewport)
    assert check['x']==check['y']==0,(key,check)
    game.page.screenshot(path=shots/('d04-'+key+'.png'),timeout=8000)


def board(game):
    return game.page.evaluate("""key=>{
        const s=JSON.parse(localStorage[key])
        if (!W.validSave(s)) throw Error('补给站存档失效')
        const p=Forecourt.board(s)
        return {...p,right:p.bays.findIndex((_,i)=>Forecourt.goodBay(p,i)), limit: Forecourt.limit(p)}
    }""", save_key)


def enter(game,kind='gas',big=False,motion=True):
    fixture(game,kind,big,motion)
    game.go('nav:area:'+str(game.data()['loc']),'nav:energy')
    game.layout()


def middle(item):
    r=item.bounding_box()
    return (r['x']+r['width']/2,r['y']+r['height']/2)


def drag(game,source,target,touch=False,relative=False):
    page=game.page
    x,y=middle(source)
    a,b=target if isinstance(target,tuple) else middle(target)
    if relative:
        a,b=x+a,y+b
    if not touch:
        page.mouse.move(x,y)
        page.mouse.down()
        page.mouse.move(a,b,steps=8)
        page.mouse.up()
    else:
        session=page.context.new_cdp_session(page)
        for i in range(8):
            point={'x':x+(a-x)*i/6,'y':y+(b-y)*i/6}
            session.send('Input.dispatchTouchEvent',{
                'type':'touchStart' if i==0 else 'touchMove' if i<7 else 'touchEnd',
                'touchPoints':[point] if i<7 else []
            })
        session.detach()
    game.layout()


def align(game,touch=False):
    page=game.page
    van=page.locator('.fc-profile')
    page.wait_for_timeout(470 if not touch else 90)
    x,y=middle(van)
    target=middle(page.locator('.fc-stopper'))[0]
    stop=middle(page.locator('.fc-sight'))[0]
    drag(game,van,(x+target-stop,y),touch)


def follow_meter(game,p):
    game.go('forecourt:read:'+str(p['serial']),'forecourt:unplug',
            'forecourt:hang:'+p['nozzle'],'forecourt:close')


def only_signs(browser,url,_work):
    game=Game(browser,url,1536,864)
    page=game.page
    page.set_default_timeout(11000)
    fixture(game,sound=True)
    start=game.data()
    game.go('nav:area:0')
    page.get_by_text('沿街补给站',exact=True).first.scroll_into_view_if_needed()
    page.screenshot(path=shots/'d04-street.png')
    page.get_by_text('沿街补给站',exact=True).first.click()
    page.locator('.fc-preset').filter(has_text='4 L').click()
    label=page.locator('.fc-triangle').inner_text()
    side='左侧' if '◀' in label else '右侧'
    lane=page.locator('.fc-bay').filter(has_text='油机').filter(has_text=side)
    drag(game,page.locator('.fc-van'),lane)
    align(game)
    def swipe(item,dx,dy):
        drag(game,item,(dx,dy),relative=True)
    swipe(page.locator('.fc-port'),-45,0)
    fuel=page.locator('.fc-port').inner_text().replace('口','').strip()
    handle=page.locator('.fc-gun').filter(has_text=fuel)
    drag(game,handle,(680,520))
    assert page.locator('.fc-status').inner_text().startswith('请提枪')
    drag(game,handle,page.locator('.fc-port'))
    for _ in range(3):
        page.get_by_role('button',name='增加一元').click()
    assert page.locator('.fc-spent').inner_text()=='¥30'
    swipe(page.locator('.fc-card'),55,0)
    page.get_by_role('button',name='按住加油').click()
    assert '1.000 L' in page.locator('.fc-count').inner_text()
    page.locator('.fc-stop').click()
    serial=re.search(r'\d+',page.locator('.fc-serialplate').inner_text()).group()
    slip=page.locator('.fc-ticket').filter(has_text='机号 '+serial)
    assert '实收 ¥7' in slip.inner_text()
    swipe(slip,0,35)
    swipe(page.locator('.fc-grip'),42,0)
    drag(game,page.locator('.fc-grip'),handle)
    swipe(page.locator('.fc-port'),37,0)
    assert '离站退 ¥23' in page.locator('.fc-lastbill').inner_text()
    photo(game,'one-litre')
    page.locator('.fc-leave').click()
    done=game.data()
    assert done['l']['cash']==start['l']['cash']-700
    assert done['tank']['raw']==7800
    game.go('close')
    game.layout()
    assert not page.locator('.fc-room').count()
    game.close()
    print('桌面 1536×864 · 只读现场标记，空拖、刷卡、撕票、实收七元和原路退二十三元通过。',flush=True)


def desktop(browser,url,_work):
    game=Game(browser,url,1280,720)
    page=game.page
    page.set_default_timeout(11000)
    enter(game)
    sound=page.evaluate("()=>JSON.parse(localStorage['shangnanze.2030.pref.1']).sound")
    assert sound is False
    snow=page.locator('[data-paper="weather"]')
    first=snow.evaluate("e=>e.toDataURL()")
    page.wait_for_timeout(310)
    assert first!=snow.evaluate("e=>e.toDataURL()")
    photo(game,'entry')
    game.go('energy:fill:full')
    before=game.data()
    game.go('forecourtview:chat','forecourtview:cat','forecourtview:sign','forecourtview:van')
    assert before==game.data()
    photo(game,'yard')
    game.go('forecourt:bay:0')
    assert '停错' in page.locator('.fc-message').text_content() or '车顶' in page.locator('.fc-message').text_content()
    photo(game,'wrong')
    game.go('forecourt:back')
    drag(game,game.button('forecourtview:van'),game.button('forecourt:bay:1'))
    photo(game,'align')
    profile=page.locator('.fc-profile')
    x,y=middle(profile)
    drag(game,profile,(x+440,y))
    assert '过线' in page.locator('.fc-message').text_content()
    photo(game,'overline')
    game.reload()
    align(game)
    game.go('forecourt:open')
    photo(game,'rack')
    game.go('forecourt:pick:d0')
    wrong=game.data()
    game.go('forecourt:insert')
    assert wrong==game.data()
    game.go('forecourt:replace')
    gun=game.button('forecourt:pick:p92')
    x,y=middle(gun)
    a,b=middle(page.locator('.fc-port'))
    page.mouse.move(x,y)
    page.mouse.down()
    page.mouse.move((x+a)/2,(y+b)/2,steps=6)
    page.screenshot(path=shots/'d04-cable.png')
    page.mouse.move(a,b,steps=6)
    page.mouse.up()
    photo(game,'pay')
    game.go('forecourtview:edit:1')
    card=game.button('forecourt:hold')
    x,y=middle(card)
    drag(game,card,(x+65,y))
    photo(game,'flow')
    credit=board(game)['cap']
    assert game.data()['l']['cash']==before['l']['cash']-credit*100
    before_hold=game.data()
    handle=page.locator('.fc-trigger')
    handle.hover()
    page.mouse.down()
    page.wait_for_timeout(240)
    page.evaluate("()=>window.dispatchEvent(new Event('blur'))")
    page.wait_for_timeout(1200)
    page.mouse.up()
    assert game.data()==before_hold
    handle.hover()
    page.mouse.down()
    assert page.locator('.fc-squeezing').count()
    suite['freeze_and_return'](page)
    assert not page.locator('.fc-squeezing').count()
    page.mouse.up()
    assert game.data()==before_hold
    page.keyboard.press('Escape')
    assert page.locator('.fc-room').count()==0
    page.wait_for_timeout(320)
    assert page.locator('#panels.resting').count()==1
    assert not page.locator('#world').is_visible()
    page.screenshot(path=shots/'d04-paused.png')
    page.keyboard.press('Escape')
    assert game.data()==before_hold
    game.go('forecourt:flow')
    assert board(game)['amount']==board(game)['need']//4
    game.reload()
    page.wait_for_timeout(330)
    page.locator('.fc-trigger').hover()
    page.mouse.down()
    page.wait_for_timeout(440)
    page.screenshot(path=shots/'d04-pressure.png')
    page.wait_for_timeout(1520)
    page.mouse.up()
    assert board(game)['phase']=='trip'
    photo(game,'foam')
    game.go('forecourt:reset','forecourt:flow')
    assert board(game)['phase']=='slip'
    game.reload()
    photo(game,'slip')
    before_read=game.data()
    game.go('forecourt:read:205')
    assert before_read==game.data()
    game.go('forecourt:read:204','forecourt:unplug')
    game.reload()
    photo(game,'hang')
    drag(game,page.locator('[data-fc-move="rack"]'),game.button('forecourt:hang:p92'))
    assert board(game)['phase']=='close'
    game.go('forecourt:close')
    photo(game,'done')
    game.go('forecourt:leave')
    assert 'forecourtShift' not in game.data()
    assert game.data()['tank']['raw']==45000
    assert game.data()['l']['cash']==before['l']['cash']-board_fee(before,game)*100
    game.layout()
    game.close()
    print('桌面 1280×720 · 看车位、挪车过线、错枪、压枪、暂停、失焦、跳枪、核票和归还通过。',flush=True)


def board_fee(before,game):
    return game.page.evaluate('s=>Forecourt.board(s).fee',before)


def mobile(browser,url,_work):
    game=Game(browser,url,320,740,touch=True)
    page=game.page
    page.set_default_timeout(11000)
    page.emulate_media(reduced_motion='reduce')
    enter(game,kind='electric',big=True,motion=False)
    assert page.locator('body.still').count()
    assert page.locator('.fc-room').evaluate("e=>e.getAnimations({subtree:true}).length")==0
    photo(game,'mobile')
    game.go('energy:fill:full')
    first=board(game)
    assert first['v']['ev']
    drag(game,game.button('forecourtview:van'),game.button('forecourt:bay:'+str(first['right'])),True)
    assert board(game)['phase']=='align'
    align(game,True)
    tap=lambda name:game.button(name).tap()
    tap('forecourt:open')
    photo(game,'electric-rack')
    drag(game,game.button('forecourt:pick:dc'),page.locator('.fc-port'),True)
    assert board(game)['phase']=='latch'
    photo(game,'electric-lock')
    port=game.button('forecourt:latch:'+first['turn'])
    x,y=middle(port)
    drag(game,port,(x+(30 if first['turn']=='right' else -30),y),True)
    assert board(game)['phase']=='terminal'
    photo(game,'electric-pay')
    tap('forecourt:hold')
    assert page.locator('.fc-trigger').is_disabled()
    limit=board(game)['limit']
    assert 1<limit<3
    tap('forecourtview:gear:3')
    tap('forecourt:flow')
    assert board(game)['phase']=='trip'
    assert board(game)['amount']==0
    photo(game,'electric-cut')
    tap('forecourt:reset')
    game.reload()
    game.button('forecourtview:gear:1').first.focus()
    page.keyboard.press('ArrowRight')
    page.keyboard.press('Enter')
    assert page.locator('.fc-trigger').is_enabled()
    photo(game,'electric')
    def squeeze():
        page.locator('.fc-trigger').focus()
        page.keyboard.down('Space')
        page.wait_for_timeout(2100)
        page.keyboard.up('Space')
        game.layout()
    squeeze()
    p=board(game)
    assert p['phase']=='flow' and p['limit']==1
    assert p['v']['raw']+p['amount']==game.data()['tank']['raw']
    assert page.locator('.fc-trigger').is_disabled()
    photo(game,'electric-taper')
    game.button('forecourtview:gear:1').press('Enter')
    squeeze()
    assert board(game)['phase']=='slip'
    game.reload()
    photo(game,'electric-slip')
    tap('forecourt:read:'+str(first['serial']))
    tap('forecourt:unplug')
    tap('forecourt:hang:dc')
    tap('forecourt:close')
    photo(game,'mobile-done')
    tap('forecourt:leave')
    assert game.data()['tank']['raw']==first['v']['full']
    assert 'forecourtShift' not in game.data()
    game.layout()
    game.close()
    print('触屏 320×740 · 大字、静音、减动、拖车、锁环、键盘、低温限流、高电量降流通过。',flush=True)


def outlet(browser,url,_work):
    game=Game(browser,url,320,568,touch=True)
    page=game.page
    page.set_default_timeout(10500)
    enter(game,kind='outlet',big=True,motion=False)
    before=game.data()
    photo(game,'device')
    assert not game.button('energy:cabin').count()
    game.button('forecourtview:socket').tap()
    assert '0.5 kWh' in page.locator('.fc-info').inner_text()
    assert game.data()==before
    photo(game,'source')
    game.button('energy:cabin').tap()
    power_bay(game,touch=True)
    after=game.data()
    assert after['l']['cash']==before['l']['cash']
    assert after['retrofit']['power']==1800
    initial=page.evaluate('s=>Energy.status(s).raw',before)
    assert initial-after['tank']['raw']==500
    assert after['t']-before['t']==22*60
    if not game.button('energy:cabin').count():game.button('forecourtview:socket').tap()
    assert game.button('energy:cabin').is_disabled()
    game.go('forecourtview:socket')
    game.page.set_viewport_size({'width':844,'height':390})
    photo(game,'wide')
    middle_bay = page.locator('.fc-bay .fc-lanetitle').nth(1)
    assert middle_bay.evaluate('''el => {
        const a=el.getBoundingClientRect(), b=document.querySelector('.fc-van').getBoundingClientRect()
        return a.bottom<=b.top || a.right<=b.left || a.left>=b.right
    }''')
    game.close()
    print('触屏 320×568 与横屏 844×390 · 驻车电源铭牌、动力电池外放与耗时通过。',flush=True)


def dispatch(browser,url,_work):
    game=Game(browser,url,1360,920)
    page=game.page
    page.set_default_timeout(11000)
    enter(game,kind='shift')
    game.go('energy:shift')
    photo(game,'sort')
    for _ in range(4):
        p=board(game)
        target=p['sorted'][p['picked']]['bin']
        drag(game,game.button('forecourtview:parcel'),game.button('forecourt:sort:'+str(target)))
    assert board(game)['phase']=='yard'
    game.go('forecourt:cancel','energy:shift')
    p=board(game)
    game.go('forecourt:bay:'+str(p['right']))
    align(game)
    game.go('forecourt:open','forecourt:pick:p92','forecourt:insert','forecourt:hold')
    for _ in range(4):
        game.go('forecourt:flow')
    follow_meter(game,p)
    game.go('forecourt:leave')
    assert game.data()['tank']['raw']==1600
    assert game.data()['l']['cash']==0
    fixture(game,kind='dry')
    origin=game.data()
    game.go('atlas','nav:area:1')
    game.button("travel:1").click()
    p=board(game)
    assert p['service']=='travel'
    assert 'journey' not in game.data()
    photo(game,'trip')
    game.go('forecourt:bay:'+str(p['right']))
    align(game)
    game.go('forecourt:open','forecourt:pick:p92','forecourt:insert','forecourt:hold')
    for _ in range(4):
        game.go('forecourt:flow')
    follow_meter(game,p)
    game.reload()
    game.go('forecourt:leave')
    assert game.data()['journey']['to']==1
    game.drive()
    arrived=game.data()
    assert arrived['loc']==1
    assert arrived['tank']['raw']==p['route']['energy']['to']
    assert arrived['l']['cash']==origin['l']['cash']-p['route']['fee']*100
    assert arrived['t']==origin['t']+p['route']['min']*60
    game.layout()
    game.close()
    print('桌面 1360×920 · 白班分拣、凭券接枪、出车补给、驾驶室和跨区到达通过。',flush=True)


def night(browser,url,_work):
    game=Game(browser,url,1440,900)
    page=game.page
    page.set_default_timeout(11000)
    enter(game,kind='frost')
    photo(game,'night')
    game.go('energy:fill:small')
    p=board(game)
    game.go('forecourt:bay:'+str(p['right']))
    align(game)
    photo(game,'ice')
    if board(game)['phase']=='frozen':
        game.go('forecourt:wipe:'+p['turn'])
    game.go('forecourt:open','forecourt:pick:p92','forecourt:insert','forecourt:hold')
    photo(game,'night-grip')
    game.go('forecourt:stop')
    follow_meter(game,p)
    game.go('forecourt:leave')
    enter(game,kind='meter',motion=False)
    game.go('energy:bay:1')
    align(game)
    game.go('forecourt:open','forecourt:pick:p92','forecourt:insert')
    slider=page.locator('.fc-scale input')
    slider.press('End')
    assert game.button('forecourt:hold').is_disabled()
    slider.press('Home')
    assert game.button('forecourt:hold').is_enabled()
    game.go('forecourt:cancel')
    assert board(game)['phase']=='unlock'
    game.go('forecourt:unplug','forecourt:hang:p92','forecourt:close')
    assert 'forecourtShift' not in game.data()
    assert game.data()['l']['cash']==300
    game.close()
    print('桌面 1440×900 · 深冬夜班、预算上下限和撤单归枪通过。',flush=True)


if __name__=='__main__':
    suite["check"](desktop,only_signs,mobile,outlet,dispatch,night,history=True)
