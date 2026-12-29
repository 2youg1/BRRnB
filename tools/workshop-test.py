from functools import lru_cache
from pathlib import Path
import os
import runpy
from workshop_play import service

suite=runpy.run_path(str(Path(__file__).with_name('web-test.py')))
Game=suite['Game']
key=suite['save_key']


@lru_cache(maxsize=1)
def own_cars():
    return runpy.run_path(str(Path(__file__).with_name('paintwork-test.py')))['snapshots']()


def picture(game,name):
    game.layout()
    if os.getenv('WORKSHOP_PICS'):
        game.page.wait_for_timeout(300)
        Path('local').mkdir(exist_ok=True)
        game.page.screenshot(path='local/'+name+'.png')


def fixture(game,zone=0,door=0,motion=False,big=False,incident=-1,model=''):
    p=game.page
    p.set_default_timeout(4500)
    p.evaluate("""([key,loc,door,motion,big,variant,model,bought])=>{
        const s=bought||W.step(W.create(2030),'leave').s
        if(model&&(Motorpool.current(s)!==model||s.loc!==loc))throw Error('车型或送修地点不符')
        if(!bought)Object.assign(s,{loc,door})
        if(variant>=0){
          if(variant!==1)s.items.tool=true
          s.schedule=[{type:'tire',key:'1-tire',major:true,at:0,until:W.D,variant}]
        }
        if(!W.validSave(s))throw Error('无效的工位存档')
        localStorage.setItem(key,JSON.stringify(s))
        localStorage.setItem('shangnanze.2030.pref.1',JSON.stringify({still:!motion,sound:false,big}))
    }""",[key,zone,door,motion,big,incident,model,own_cars()['dock' if zone==6 else model] if model else None])
    game.reload()
    if incident<0:
        game.go('nav:area:'+str(zone),'site:1','nav:workshop')
        full(game)
        p.evaluate('document.fonts.ready')
        p.wait_for_function("""()=>{const c=document.querySelector('.wk-fx')
          const img=c.getContext('2d').getImageData(0,0,c.width,c.height).data
          let count=0
          for(let i=0;i<img.length;i+=4)if(img[i]>155&&img[i+1]>90&&img[i+2]<170&&img[i+3]===255)count++
          return count>230}""")
    game.layout()


def full(g):
    p=g.page
    stage=p.locator('#panels > .stage.workshop')
    stage.locator('.wk-view').evaluate('e=>Promise.all(e.getAnimations().map(a=>a.finished))')
    assert stage.count()==1 and not p.locator('#world').is_visible()
    rect=dict(x=0,y=0,**p.viewport_size)
    assert stage.bounding_box()==stage.locator('.scroll').bounding_box()==stage.locator('.wk-view').bounding_box()==rect
    assert stage.locator(':scope > .fragment > header button').bounding_box()['width']==44
    g.layout()


def ticket(g):
    return g.page.evaluate("""key=>{
      const s=JSON.parse(localStorage.getItem(key)),q=Workshop.current(s),u=Workshop.replay(s.workshopShift,q)
      return {q,u,hint:Workshop.hint(q.id,u)}
    }""",key)


def take(g,name):
    g.go('workshopview:ticket:'+name,'workshop:take:'+name,'yes')
    assert g.data()['workshopShift']['id']==name
    return ticket(g)['q']


def center(b):
    r=b.bounding_box()
    return r['x']+r['width']*.5,r['y']+r['height']*.5


def drag(g,start,end,touch=False):
    x,y=center(start)
    a,b=center(end)
    if touch:
        cd=g.page.context.new_cdp_session(g.page)
        def finger(kind,points):
            cd.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':points})
        finger('touchStart',[{'x':x,'y':y}])
        for i in range(1,7):
            finger('touchMove',[{'x':x+(a-x)*i/6,'y':y+(b-y)*i/6}])
        finger('touchEnd',[])
        cd.detach()
    else:
        g.page.mouse.move(x,y)
        g.page.mouse.down()
        g.page.mouse.move(a,b,steps=6)
        g.page.mouse.up()


def setup(g,name,touch=False):
    q=take(g,name)
    p=g.page
    if name=='wheel':
        picture(g,'lift')
        assert g.button('workshopview:handle').evaluate('e=>e===document.activeElement')
        before=g.data()
        x,y=center(g.button('workshopview:handle'))
        a,b=center(g.button('workshop:pad:'+str(q['slot'])))
        for event in ['blur','visibilitychange','pointercancel','out']:
            p.mouse.move(x,y)
            p.mouse.down()
            p.mouse.move(a,b,steps=4)
            if event=='out':p.mouse.move(-15,-10)
            else:p.evaluate("""type=>{
                const target=type==='blur'?window:type==='visibilitychange'?document:document.querySelector('.wk-things')
                target.dispatchEvent(new Event(type))
            }""",event)
            p.mouse.up()
            assert before==g.data()
        g.go('workshop:pad:'+str((q['slot']+1)%3))
        assert '薄板' in p.locator('.wk-speech').inner_text()
        picture(g,'bad-lift')
        assert g.data()['t']==before['t']+60
        drag(g,g.button('workshopview:handle'),g.button('workshop:pad:'+str(q['slot'])))
        assert g.button('workshopview:handle').evaluate('e=>e===document.activeElement')
        assert p.locator('[data-go="workshopview:handle"]').count()==1
        g.go('workshopview:tray')
        assert '磁铁' in p.locator('.wk-speech').inner_text()
    else:g.go('workshop:pad:'+str(q['slot']))
    g.go('workshop:lift:'+str(q['height']))
    assert not g.button('workshop:diagnose:0').count()
    drag(g,g.button('workshopview:tool:torch'),g.button('workshop:light:0'),touch)
    assert ticket(g)['u']['light']
    if q['dirty']:g.go('workshopview:tool:rag','workshop:wipe:0')
    wrong=g.data()
    g.go('workshopview:tool:'+q['opener'],'workshop:probe:0')
    assert wrong==g.data()
    drag(g,g.button('workshopview:tool:'+q['tester']),g.button('workshop:probe:0'),touch)
    assert ticket(g)['u']['examined']==[0]
    assert not g.button('workshop:diagnose:0').count()
    g.go('workshop:probe:1')
    picture(g,name+'-read')
    if name=='wheel':
        prior=g.data()
        g.go('escape')
        assert not p.locator('#world').is_visible() and p.locator('#panels.resting').count()
        picture(g,'pause')
        g.go('close')
        full(g)
        assert g.data()==prior
        g.go('workshopview:tool:socket','workshop:diagnose:'+str(1-q['fault']))
        assert not ticket(g)['u']['diagnosed']
    g.go('workshopview:tool:'+q['opener'],'workshop:diagnose:'+str(q['fault']))
    picture(g,name+'-remove')
    if name=='lamp':
        g.go('workshopview:tool:driver','workshop:remove:2')
        assert '保险' in p.locator('.wk-speech').inner_text()
        g.go('workshopview:tool:pliers','workshop:remove:0','workshopview:tool:driver','workshop:remove:1','workshop:remove:2')
    else:
        g.go('workshopview:tool:'+q['opener'])
        for i in ([0,2,1,3] if name=='wheel' else [0,1]):g.go('workshop:remove:'+str(i))
    g.go('workshop:part:'+str((q['match']+1)%3))
    assert '合不到底' in p.locator('.wk-speech').inner_text()
    picture(g,name+'-part')
    g.go('workshop:part:'+str(q['match']))
    picture(g,name+'-bench')
    return q


def adjust(g,q,op,i):
    tool={'pluck':'pluck','rail':'hand'}.get(op,q['adjust'])
    g.go('workshopview:tool:'+tool,'workshop:'+op+':'+str(i))


def solve(g):
    for _ in range(26):
        data=ticket(g)
        if not data['hint']:return
        adjust(g,data['q'],*data['hint'])
    raise AssertionError('工位没有复原')


def fit(g,q,wrong=False):
    p=g.page
    level=q['gauge']['set']
    g.go('workshop:seat')
    picture(g,q['id']+'-mount')
    if wrong:
        g.go('workshop:dial:'+str((level+1)%4),'workshopview:tool:torque','workshop:fit:0')
        assert '铭牌' in p.locator('.wk-speech').inner_text()
    if ticket(g)['u']['dial']!=level:
        g.button('workshop:dial:'+str(level)).focus()
        p.keyboard.press('Space')
    assert ticket(g)['u']['dial']==level
    name=q['id']
    if name=='panel':g.go('workshopview:tool:hand','workshop:fit:0')
    g.go('workshopview:tool:'+q['finisher'])
    if name!='panel':g.go('workshop:fit:0')
    if wrong:
        g.go('workshop:fit:1')
        assert '对角' in p.locator('.wk-speech').inner_text()
    if name=='wheel':g.go('workshop:fit:2')
    g.go('workshop:fit:1')
    if name=='wheel':g.go('workshop:fit:3')
    picture(g,name+'-recheck')
    trigger=g.button('workshop:test')
    if name=='wheel':
        x,y=center(trigger)
        before=g.data()
        p.mouse.move(x,y)
        p.mouse.down()
        p.mouse.move(x,y-35,steps=4)
        p.mouse.up()
        assert before==g.data()
        p.mouse.move(x,y)
        p.mouse.down()
        p.mouse.move(x,y+48,steps=4)
        p.mouse.up()
    elif name=='lamp':
        trigger.focus()
        p.keyboard.press('Enter')
    elif name=='latch':trigger.tap()
    else:
        x,y=center(trigger)
        p.mouse.move(x,y)
        p.mouse.down()
        p.mouse.move(x+49,y,steps=5)
        p.mouse.up()
    picture(g,name+'-tested')


def desktop(browser,url,_):
    g=Game(browser,url,1280,800)
    fixture(g,motion=True)
    p=g.page
    picture(g,'entrance')
    before=g.data()
    g.go('workshopview:bucket','workshopview:chess','workshopview:pump','workshopview:lift','workshopview:tea')
    assert before==g.data()
    for item in ['lamp','wheel']:
        g.go('workshopview:ticket:'+item)
        assert not g.button('workshop:inspect').count()
        assert g.button('workshop:take:'+item).evaluate('e=>e===document.activeElement')
        p.keyboard.press('Enter')
        assert g.button('yes').count() and before==g.data()
        g.go('no','workshopview:back')
        assert not g.button('workshop:take:'+item).count()
        assert g.button('workshopview:ticket:'+item).evaluate('e=>e===document.activeElement')
        assert g.button('workshop:inspect').count()==1
    assert before==g.data()
    q=setup(g,'wheel')
    op,i=ticket(g)['hint']
    assert op=='clip'
    drag(g,g.button('workshopview:tool:clip'),g.button('workshop:clip:'+str(i)))
    assert ticket(g)['u']['weights'][i]==1
    fit(g,q,True)
    assert '红珠' in p.locator('.wk-speech').inner_text()
    picture(g,'failed-test')
    saved=g.data()
    g.reload()
    assert g.data()==saved
    g.go('workshop:chalk')
    p.keyboard.press('Enter')
    assert ticket(g)['u']['mark'] is None
    solve(g)
    fit(g,q)
    assert g.data()['l']['cash']==before['l']['cash']
    assert ticket(g)['u']['passed']
    picture(g,'passed')
    g.go('workshop:deliver')
    assert g.data()['l']['cash']==before['l']['cash']+900
    assert not g.button('workshop:take:wheel').count()
    picture(g,'pay')
    g.go('workshopview:log')
    assert '黄顶出租' in p.locator('.wk-speech').inner_text()
    g.go('close')
    assert p.locator('#world').is_visible()
    g.close()


def small(browser,url,_):
    g=Game(browser,url,320,568,touch=True)
    p=g.page
    p.emulate_media(reduced_motion='reduce')
    fixture(g,big=True)
    picture(g,'small')
    assert not p.locator('.wk-room').evaluate('e=>e.getAnimations({subtree:true}).length')
    for name in ['lamp','latch','panel']:
        q=setup(g,name,True)
        if name=='lamp':
            g.go('workshopview:tool:pliers')
            g.button('workshop:turn:0').focus()
            for keypress in ['ArrowDown','ArrowRight','Space']:p.keyboard.press(keypress)
            assert g.data()['workshopShift']['steps'][-1]==['turn','4.pliers']
        if name=='latch':
            g.go('workshopview:tool:spanner','workshop:nut:0','workshop:nut:1','workshopview:tool:hand')
            _,i=ticket(g)['hint']
            drag(g,g.button('workshopview:handle'),g.button('workshop:rail:'+str(i)),True)
            assert g.data()['workshopShift']['steps'][-1]==['rail',str(i)+'.hand']
        if name=='panel':
            g.go('workshopview:tool:sucker','workshop:press:4','workshop:reset','no','workshop:reset','yes','workshop:chalk')
        solve(g)
        fit(g,q)
        g.go('workshop:deliver')
        full(g)
    take(g,'wheel')
    g.go('workshop:quit','no','workshop:quit','yes')
    assert 'workshopShift' not in g.data()
    g.close()


def livery(g,name):
    data=g.page.evaluate("""key=>{
      const s=JSON.parse(localStorage.getItem(key)),car=Motorpool.card(s,Motorpool.current(s))||Motorpool.batch(Garage.model(s))
      const rig=WorkshopArt.fleet(s)
      if(!rig||rig.id!==Motorpool.current(s)||['cab','box','stripe','style','type','drive'].some(k=>rig[k]!==car[k]))
        throw Error('送修车辆与实际车源不符')
      const canvas=document.querySelector('.wk-view')
      const rgba=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data
      const pixels=new Map()
      for(let i=0;i<rgba.length;i+=4){
        const rgb=(rgba[i]<<16)+(rgba[i+1]<<8)+rgba[i+2]
        pixels.set(rgb,1+(pixels.get(rgb)||0))
      }
      return ['cab','box','stripe'].map(k=>[k,car[k],pixels.get(parseInt(car[k],16))||0])
    }""",key)
    picture(g,name)
    for k,colour,count in data:
        assert count>=30,(name,k,colour,count)
    return [c for _,c,_ in data]


def ownership(browser,url,_):
    g=Game(browser,url,1280,800)
    palette=set()
    for model,loc in [('',0),('m02',0),('m13',0),('m17',6)]:
        fixture(g,loc,3,False,False,-1,model)
        name='fleet-'+(model or 'default')
        colours=livery(g,name)
        palette.add(tuple(colours))
        if not loc:
            g.go('workshopview:ticket:wheel')
            assert '拿钥匙开工' in g.button('workshop:take:wheel').get_attribute('aria-label')
            g.go('workshopview:back')
            assert livery(g,name+'-back')==colours
        g.go('workshop:inspect','yes')
        assert livery(g,name+'-tail')==colours
        spec=g.page.evaluate("""key=>Workshop.order(JSON.parse(localStorage.getItem(key)))""",key)
        g.go('workshop:trace:'+str(spec['slot']))
        if not model:
            assert g.data()['workshopShift']['phase']=='review'
            assert livery(g,name+'-review')==colours
            g.go('workshop:strike:shop')
        elif g.data()['workshopShift']['phase']=='review':
            g.go('workshop:strike:shop')
        assert g.data()['workshopShift']['phase']=='quote'
        assert livery(g,name+'-quote')==colours
        quote=g.data()
        g.go('workshop:authorize','yes')
        paid=g.data()
        assert paid['l']['cash']==quote['l']['cash']-(6600 if loc else 9500)
        assert livery(g,name+'-opening')==colours
        g.reload()
        assert g.data()==paid
        assert livery(g,name+'-resume')==colours
        g.go('workshop:install:'+str(spec['size']),'workshop:secure:'+str(spec['slot']),'workshop:push')
        if spec['snag']:
            g.go('workshop:correct:'+str(1-spec['slot']))
        g.go('workshop:verify','workshop:collect')
        returned=g.data()
        assert returned['door']==0 and 'workshopShift' not in returned
        assert returned['l']['cash']==paid['l']['cash']
        assert returned['t']==paid['workshopShift']['at']+spec['total']*60
        assert livery(g,name+'-collected')==colours
    assert len(palette)==4
    g.close()


def customer(browser,url,_):
    for z,w,h,cost in [(0,1280,800,95),(6,844,390,66)]:
        g=Game(browser,url,w,h,touch=z==6)
        fixture(g,z,4,True)
        picture(g,'garage'+str(z))
        if z:assert not g.button('workshopview:ticket:wheel').count()
        before=g.data()
        g.go('workshop:inspect','yes')
        if z:g.page.set_viewport_size({'width':320,'height':568})
        service(g,lambda name:picture(g,'owner'+str(z)+'-'+name),z==6)
        assert g.data()['l']['cash']==before['l']['cash']-cost*100
        g.close()


def roadside(browser,url,_):
    for variant,cost in enumerate([98,73,115]):
        touch=variant==2
        g=Game(browser,url,320 if touch else 1180,568 if touch else 780,touch=touch)
        fixture(g,9,3,not touch,touch,variant)
        before=g.data()
        if touch:g.go('nav:maptools')
        g.go('nav:history','nav:issues')
        assert not g.button('resolve:1-tire:self').count() and not g.button('resolve:1-tire:cash').count()
        g.go('workshop:call:1-tire','yes')
        assert '松岭新城' in g.page.locator('.wk-clock').inner_text()
        if variant!=1:
            arrived=g.data()
            g.go('workshopview:kit')
            assert g.data()==arrived
            assert g.button('workshopview:kit').get_attribute('aria-pressed')=='true'
        else:assert not g.button('workshopview:kit').count()
        service(g,lambda name:picture(g,'road'+str(variant)+'-'+name),touch)
        assert g.data()['door']==3 and g.data()['cleared']==['1-tire']
        assert g.data()['l']['cash']==before['l']['cash']-cost*100
        g.go('close')
        g.close()


def handover(browser,url,_):
    mx=runpy.run_path(str(Path(__file__).with_name('motors-test.py')))
    station=runpy.run_path(str(Path(__file__).with_name('forecourt-test.py')))
    g=Game(browser,url,1440,864)
    page=g.page
    page.set_default_timeout(20000)
    g.go('start','begin','opening:skip','leave','yes','opening:skip','nav:area:0','site:1','nav:workshop')
    old=livery(g,'handover-before')
    cash=g.data()['l']['cash']
    g.go('close','nav:area:0','nav:motors')
    offer=mx['meet'](g,2)
    mx['aim'](g,'[data-mx-scan]',(19,36),(33,48))
    assert g.data()['motorsShift']['spot']=='plate'
    mx['complete'](g,'plate')
    g.go('motors:match:'+str(offer['key']))
    picture(g,'handover-lot')
    g.go('motorsview:page:plans','motors:review:buy')
    mx['sort'](g)
    g.go('motors:sign:buy-m02')
    bought=g.data()
    assert bought['garage']['motor']['current']=='m02' and bought['door']==1
    assert bought['l']['cash']==cash-551000
    picture(g,'handover-receipt')
    g.go('close','atlas','nav:area:0','travel:0','nav:area:0','nav:energy','energy:fill:full')
    board=station['board'](g)
    assert board['v']['ev']
    g.go('forecourt:bay:'+str(board['right']))
    station['align'](g)
    g.go('forecourt:open')
    station['drag'](g,g.button('forecourt:pick:dc'),page.locator('.fc-port'))
    g.go('forecourt:latch:'+board['turn'],'forecourt:hold','forecourtview:gear:1','forecourt:flow')
    flow=station['board'](g)
    assert flow['phase']=='flow' and flow['amount']>0
    picture(g,'handover-charge')
    g.go('forecourt:stop')
    station['follow_meter'](g,board)
    g.go('forecourt:leave')
    filled=g.data()
    assert not filled.get('forecourtShift') and filled['tank']['raw']>board['v']['raw']
    assert filled['l']['cash']==bought['l']['cash']-700
    if g.button('close').count():g.go('close')
    g.go('nav:area:0','site:1','nav:workshop')
    actual=livery(g,'handover-after')
    assert old!=actual
    g.go('workshop:inspect','yes')
    service(g,lambda name:picture(g,'handover-'+name))
    returned=g.data()
    assert returned['door']==0 and returned['garage']['motor']['current']=='m02'
    assert returned['l']['cash']==filled['l']['cash']-9500
    assert livery(g,'handover-home')==actual
    g.go('close','nav:rest','nav:rest:480','sleep:park:480')
    page.locator('[data-space="open"]').click()
    picture(g,'handover-park')
    g.go('camp:leave')
    assert g.data()['l']['cash']==returned['l']['cash']
    g.close()


if __name__=='__main__':
    suite['check'](ownership,desktop,small,customer,roadside,handover)
    print('初始与三辆换购车配色、汽修拖放和失焦、键盘与试车返工、两店和三种流动检修、触屏大字、静音、减动和读档通过')
