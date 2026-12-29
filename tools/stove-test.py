from pathlib import Path
import runpy
from stove_play import object_at, touch, steam

web = runpy.run_path(str(Path(__file__).with_name("web-test.py")))
Game, check, key = web["Game"], web["check"], web["save_key"]
folder = Path(__file__).resolve().parents[1] / "local"
folder.mkdir(exist_ok=True)


def fixture(game, ids, zone=0, hour=12, delivery=False):
    game.page.evaluate("""([key,ids,loc,hour,delivery])=>{
      let s=W.step(W.create(2030),'leave').s
      Object.assign(s,{loc,t:hour*W.H,lastMeal:hour*W.H,lastRest:(hour-8)*W.H,
        schedule:[],pressureTable:[],subs:{shop:{tier:2,until:W.D}}})
      for(const id of ids) Provisions.receive(s,Provisions.item(id),1)
      if (delivery) {
        for(const op of [['platform','takeout',{items:{t01:2}}],['platform','wait',1],['wait',60],['platform','collect',1]]) {
          const r=W.step(s,...op)
          if(r.error)throw Error(r.error)
          s=r.s
        }
      }
      if(!W.validSave(s))throw Error('Invalid food bag')
      localStorage[key]=JSON.stringify(s)
    }""", [key,ids,zone,hour,delivery])
    game.reload()
    game.go('nav:area:'+str(zone),'nav:pantry')
    if not delivery:
        game.go('nav:kitchen')


def shot(game,name):
    game.layout()
    page=game.page
    page.mouse.move(1,1)
    page.wait_for_timeout(350)
    assert page.locator('#panels > .stage.scullery').count()==1
    assert page.locator('#panels > .stage > .scroll').bounding_box()==dict(x=0,y=0,**page.viewport_size)
    assert not page.locator('.confirm').count()
    assert page.evaluate('key=>W.validSave(JSON.parse(localStorage[key]))',key)
    page.screenshot(path=folder/('灶边-'+name+'.png'))


def kitchen(browser,url,_work):
    g=Game(browser,url,1280,720)
    page=g.page
    page.set_default_timeout(5000)
    fixture(g,['f13','f40','f43','f33','f48','n01','d11','d14','d15','d16','d17'])
    g.go('close','nav:settings','still','close')
    if not page.locator('.st-kitchen').count():
        g.go('nav:area:0','nav:pantry','nav:kitchen')
    first=g.data()
    shot(g,'门口')
    object_at(page,'lot1').drag_to(object_at(page,'tray'))
    assert object_at(page,'pick1').count()
    touch(page,'lot2')
    shot(g,'托盘')
    assert first==g.data()
    touch(page,'hire')
    assert g.data()['l']['cash']==first['l']['cash']-900
    object_at(page,'food1').drag_to(object_at(page,'pot'))
    assert not g.data()['cooking']['turns']
    assert '冲洗' in page.locator('.st-bottom').inner_text()
    shot(g,'沾泥')
    object_at(page,'food0').drag_to(object_at(page,'board'))
    touch(page,'board')
    shot(g,'刀下')
    object_at(page,'board').drag_to(object_at(page,'pot'))
    touch(page,'jug','jug','pot','flame','flame','lid','timer')
    assert object_at(page,'lid').inner_text()=='揭盖'
    shot(g,'焖煮')
    g.go('escape')
    hold=g.data()
    assert page.locator('#panels.resting').count()
    assert not page.locator('#world').is_visible()
    page.wait_for_timeout(270)
    assert hold==g.data()
    g.go('close')
    assert object_at(page,'lid').inner_text()=='揭盖'
    g.reload()
    assert g.data()['cooking']['turns']==hold['cooking']['turns']
    touch(page,'timer','lid')
    object_at(page,'food1').drag_to(object_at(page,'sink'))
    board=object_at(page,'board').bounding_box()
    x,y=board['x']+board['width']*.5,board['y']+board['height']*.5
    page.mouse.move(x,y-28)
    page.mouse.down()
    page.mouse.move(x,y+26,steps=7)
    page.mouse.up()
    assert ['cut','thin'] in g.data()['cooking']['turns']
    touch(page,'board','box','sink')
    object_at(page,'ladle').drag_to(object_at(page,'pot'))
    touch(page,'off')
    shot(g,'出锅')
    object_at(page,'pot').drag_to(object_at(page,'box'))
    touch(page,'box')
    after=g.data()
    assert not after.get('cooking') and after['kitchen']['boxes'][0]['ids']==['f13','f40']
    assert after['t']==first['t']+32*60
    shot(g,'带走')
    touch(page,'eat')
    assert not g.data()['kitchen']['boxes']
    g.go('close')
    assert not page.locator('.st-kitchen').count()
    g.close()


def compact(browser,url,_work):
    g=Game(browser,url,320,568,touch=True)
    p=g.page
    fixture(g,['f13','f40','f43','d14','d15','d16','d11'],0,17)
    g.go('close','nav:settings','large','close','nav:area:0','nav:pantry','nav:kitchen')
    for name in ['stovepan','lot1','lot2','lot3']:
        object_at(p,name).tap()
    shot(g,'窄屏选锅')
    for name in ['hire','food2','pot','food0','board','board','food1','knife','board','board','sink']:
        object_at(p,name).tap()
    assert ['oil','5'] in g.data()['cooking']['turns']
    assert not p.locator('.st-kitchen').evaluate('e=>e.getAnimations({subtree:true}).length')
    shot(g,'窄屏')
    for keypress in ['f','f','z','s','s','s','s','s','s','x']:
        p.keyboard.press(keypress)
    for _ in range(3):
        p.keyboard.press('1')
    p.keyboard.press('p')
    assert g.data()['cooking']['turns'][-1]==['oil','13']
    for keypress in ['z','z']:
        p.keyboard.press(keypress)
    assert g.data()['provisions']['fuel']==90
    assert len(g.data()['kitchen']['boxes'])==1
    shot(g,'窄屏带走')
    touch(p,'boxes','wash','water','stain0')
    g.reload()
    touch(p,'stain1','stain2','stain3','clean')
    assert g.data()['kitchen']['soil']==0
    g.close()


def reheating(browser,url,_work):
    g=Game(browser,url,1366,768)
    fixture(g,[],delivery=True)
    before=g.data()
    g.page.locator('.al-reheat').click()
    assert before==g.data()
    steam(g.page,2)
    after=g.data()
    assert after['platform']['food'][0]['reheated']==after['t']
    assert before['l']['cash']-after['l']['cash']==400
    assert after['t']-before['t']==600
    g.close()


if __name__=='__main__':
    check(kitchen,compact,reheating)
