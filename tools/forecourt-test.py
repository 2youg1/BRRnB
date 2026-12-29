from pathlib import Path
import runpy

suite = runpy.run_path(str(Path(__file__).with_name("web-test.py")))
Game = suite["Game"]
save_key = suite["save_key"]
shots = Path(__file__).resolve().parents[1] / "local"
shots.mkdir(exist_ok=True)


def fixture(game, kind="gas", big=False, motion=True):
    game.page.evaluate("""([key,kind,big,motion])=>{
        let s=W.step(W.create(2030,'start',false,{savings:3000,months:0}),'leave').s
        const act=(...a)=>{
            const r=W.step(s,...a)
            if(r.error)throw Error(r.error)
            s=r.s
        }
        if(kind==='electric'){
            Ledger.post(s.l,'test','验车备用金',1000000,s.t)
            act('garage','contact','m02')
            s.loc=Garage.appointment(s).where
            act('garage','check','m02')
            act('garage','review','buy-m02')
            act('garage','buy','m02')
            s.t=20*W.D+7*W.H
            s.lastRest=s.lastMeal=s.t
            s.p=Power.create()
            s.tender='paper'
        }
        if(['shift','dry'].includes(kind)){
            s.tank={id:'thin-0',raw:0,prime:0,last:-1}
            if(kind==='shift') Ledger.post(s.l,'test','清账',-s.l.cash,s.t,-s.l.notes)
        }
        if(!W.validSave(s))throw Error('起点存档失效')
        localStorage.setItem(key,JSON.stringify(s))
        localStorage.setItem('shangnanze.2030.pref.1',JSON.stringify({big,still:!motion,sound:false}))
    }""", [save_key,kind,big,motion])
    game.reload()


def photo(game, key):
    game.layout()
    game.page.wait_for_timeout(510)
    game.page.locator('.sheet.forecourt').screenshot(path=shots / ('d04-'+key+'.png'),timeout=6000)


def board(game):
    return game.page.evaluate("""key=>{
        const s=JSON.parse(localStorage[key])
        if (!W.validSave(s)) throw Error('补给站存档失效')
        const p=Forecourt.board(s)
        return {...p,right:p.bays.findIndex((_,i)=>Forecourt.goodBay(p,i)), limit: Forecourt.limit(p)}
    }""", save_key)


def start(game, kind="gas", mode="small", big=False, motion=True):
    fixture(game,kind,big,motion)
    game.go('nav:area:'+str(game.data()['loc']),'nav:energy')
    game.go('energy:shift' if kind=='shift' else 'energy:fill:'+mode)
    game.layout()


def desktop(browser, url, _work):
    game=Game(browser,url,1360,900)
    page=game.page
    page.set_default_timeout(6500)
    start(game,mode="full")
    photo(game,'yard')
    assert 'fc-snow' in page.locator('.fc-room').evaluate('e=>e.getAnimations({subtree:true}).map(a=>a.animationName)')
    before=game.data()
    game.go('forecourtview:chat','forecourtview:cat','forecourtview:sign','forecourtview:van')
    assert before==game.data()
    p=board(game)
    game.go('forecourt:bay:'+str((p['right']+1)%3))
    assert board(game)['phase']=='wrong'
    photo(game,'wrong')
    game.go('forecourt:back')
    game.button('forecourtview:van').drag_to(game.button('forecourt:bay:'+str(p['right'])))
    assert board(game)['phase']=='flap'
    game.go('forecourt:open')
    photo(game,'rack')
    game.go('forecourt:pick:d0')
    wrong=game.data()
    game.go('forecourt:insert')
    assert wrong==game.data()
    game.go('forecourt:replace')
    game.button('forecourt:pick:p92').drag_to(page.locator('.fc-port'))
    assert board(game)['phase']=='terminal'
    photo(game,'pay')
    game.go('forecourtview:edit:1','forecourt:hold','no')
    assert board(game)['phase']=='terminal'
    game.go('forecourt:hold','yes')
    photo(game,'flow')
    credit=board(game)['cap']
    assert game.data()['l']['cash']==before['l']['cash']-credit*100
    game.go('forecourt:flow:grip')
    assert board(game)['amount']==board(game)['need']//4
    game.reload()
    page.locator('.fc-trigger').hover()
    page.mouse.down()
    page.wait_for_timeout(1710)
    page.mouse.up()
    assert board(game)['phase']=='trip'
    game.go('forecourt:reset')
    page.locator('.fc-trigger').hover()
    page.mouse.down()
    page.wait_for_timeout(300)
    page.mouse.up()
    assert board(game)['phase']=='slip'
    game.reload()
    photo(game,'slip')
    before_read=game.data()
    game.go('forecourt:read:'+str(p['serial']+1))
    assert before_read==game.data()
    game.go('forecourt:read:'+str(p['serial']),'forecourt:unplug')
    page.locator('[data-fc-move="rack"]').drag_to(game.button('forecourt:hang:p92'))
    assert board(game)['phase']=='close'
    game.go('forecourt:close')
    photo(game,'done')
    game.go('forecourt:leave')
    assert 'forecourtShift' not in game.data()
    assert game.data()['tank']['raw']==45000
    assert game.data()['l']['cash']==before['l']['cash']-p['fee']*100
    game.layout()
    game.close()
    print('桌面车道、错位、油枪、跳枪、费额和读档通过。',flush=True)


def touch_drag(game, source, target):
    page=game.page
    session=page.context.new_cdp_session(page)
    def point(item):
        r=item.bounding_box()
        return (r["x"]+r["width"]/2,r["y"]+r["height"]/2)
    a=point(source)
    b=point(target)
    for i in range(9):
        x,y=(v+(w-v)*i/7 for v,w in zip(a,b))
        session.send("Input.dispatchTouchEvent",{
            "type":"touchStart" if not i else "touchEnd" if i==8 else "touchMove",
            "touchPoints":[] if i==8 else [{"x":x,"y":y}]
        })
    session.detach()
    game.layout()


def mobile(browser,url,_work):
    game=Game(browser,url,320,740,touch=True)
    page=game.page
    page.set_default_timeout(6200)
    page.emulate_media(reduced_motion="reduce")
    start(game,kind='electric',mode="full",big=True,motion=False)
    assert page.locator('body.still').count()
    assert page.locator('.fc-room').evaluate("e=>e.getAnimations({subtree:true}).length")==0
    first=board(game)
    assert first['v']['ev']
    photo(game,'mobile')
    touch_drag(game,game.button('forecourtview:van'),game.button('forecourt:bay:'+str(first['right'])))
    assert board(game)['phase']=='flap'
    tap=lambda name:game.button(name).tap()
    tap('forecourt:open')
    photo(game,'electric-rack')
    touch_drag(game,game.button('forecourt:pick:dc'),page.locator('.fc-port'))
    assert board(game)['phase']=='terminal'
    photo(game,'electric-pay')
    tap('forecourt:hold')
    tap('yes')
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
    game.button('forecourtview:gear:1').focus()
    page.keyboard.press('ArrowRight')
    page.keyboard.press('Enter')
    photo(game,'electric')
    assert page.locator('.fc-trigger').is_enabled()
    def squeeze():
        page.locator('.fc-trigger').focus()
        page.keyboard.down('Space')
        page.wait_for_timeout(2050)
        page.keyboard.up('Space')
        game.layout()
    squeeze()
    p=board(game)
    assert p['phase']=='flow' and p['limit']==1
    assert p['v']['raw']+p['amount']==game.data()['tank']['raw']
    assert page.locator('.fc-trigger').is_disabled()
    photo(game,'electric-taper')
    game.button('forecourtview:gear:1').press("Enter")
    squeeze()
    assert board(game)['phase']=='slip'
    game.reload()
    photo(game,'electric-slip')
    tap('forecourt:read:'+str(first['serial']))
    tap('forecourt:unplug')
    tap('forecourt:hang:dc')
    tap('forecourt:close')
    tap('forecourt:leave')
    assert game.data()['tank']['raw']==first['v']['full']
    assert 'forecourtShift' not in game.data()
    game.layout()
    game.close()
    print('窄屏、大字、静音、减动、触摸、键盘、低温限流和高电量降流通过。',flush=True)


def dispatch(browser,url,_work):
    game=Game(browser,url,1280,860)
    page=game.page
    page.set_default_timeout(5800)
    start(game,kind='shift')
    photo(game,'sort')
    for _ in range(4):
        p=board(game)
        target=p['sorted'][p['picked']]['bin']
        game.button('forecourtview:parcel').drag_to(game.button('forecourt:sort:'+str(target)))
    assert board(game)['phase']=='yard'
    game.go('forecourt:cancel','energy:shift')
    p=board(game)
    game.go('forecourt:bay:'+str(p['right']),'forecourt:open','forecourt:pick:p92','forecourt:insert','forecourt:hold')
    for _ in range(4):
        game.go('forecourt:flow')
    game.go('forecourt:read:'+str(p['serial']),'forecourt:unplug','forecourt:hang:p92','forecourt:close','forecourt:leave')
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
    game.go('forecourt:bay:'+str(p['right']),'forecourt:open','forecourt:pick:p92','forecourt:insert','forecourt:hold','yes')
    for _ in range(4):
        game.go('forecourt:flow')
    game.go('forecourt:read:'+str(p['serial']),'forecourt:unplug','forecourt:hang:p92','forecourt:close')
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
    print('白班分拣、凭券接枪、出车补给和进驾驶室通过。',flush=True)


if __name__=="__main__":
    suite["check"](desktop,mobile,dispatch)
