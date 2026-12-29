from pathlib import Path
from runpy import run_path

web=run_path(str(Path(__file__).with_name("web-test.py")))
Game,check,key,freeze=(web[name] for name in ("Game","check","save_key","freeze_and_return"))
images=Path(__file__).resolve().parents[1]/"local"


def load(game, zone=2, hour=17, full=False, online=False):
    game.page.evaluate("""([key,loc,hour,full,online])=>{
      let s=W.create(2030)
      if(full) for(const k of ['flask','cup']) s=W.step(s,'take',k).s
      s=W.step(s,'leave').s
      if(full)s.flask.sips=0
      if(online)s=W.step(s,'aiPlan','c').s
      Object.assign(s,{loc,t:Math.floor(hour*W.H),lastMeal:Math.floor(hour*W.H),lastRest:Math.floor((hour-8)*W.H)})
      s.hydration.urge=92
      s.thirst=76
      if(!W.validSave(s))throw Error('街区存档损坏')
      localStorage.setItem(key,JSON.stringify(s))
    }""",[key,zone,hour,full,online])
    game.reload()
    game.page.set_default_timeout(9000)
    return game.data()


def save(game,name):
    game.layout()
    size=game.page.viewport_size
    scene=game.page.locator('#panels > .sheet.stage.waterpost .scroll')
    if scene.count():
        box=scene.bounding_box()
        assert box and box['x']==box['y']==0 and box['width']==size['width'] and box['height']==size['height']
        pause=game.page.locator('.waterpost header button[data-go="nav:settings"]').bounding_box()
        assert pause==dict(x=size['width']-56,y=12,width=44,height=44),pause
    images.mkdir(exist_ok=True)
    game.page.wait_for_timeout(180)
    game.page.screenshot(path=images/("waterpost-"+name+".png"))


def target(page,name):
    return page.locator('.wp-hot[data-prop="'+name+'"]').first


def center(page,name):
    box=target(page,name).bounding_box()
    return box['x']+box['width']/2,box['y']+box['height']/2


def drag(page,source,*targets):
    page.mouse.move(*center(page,source))
    page.mouse.down()
    for aim in targets:
        page.mouse.move(*center(page,aim),steps=11)
    page.mouse.up()


def test_desktop(browser,base,_tmp):
    game=Game(browser,base,1280,720)
    page=game.page
    before=load(game,2,19,True)
    game.go('nav:area:2','care:toilet')
    save(game,'gate')
    free=page.locator('[data-vacant="yes"]').first
    taken=page.locator('[data-vacant="no"]')
    if taken.count():
        taken.click()
        save(game,'busy')
    drag(page,'bag',free.get_attribute('data-prop'))
    drag(page,'paper','reader')
    save(game,'ticket')
    assert game.data()['waterpostShift']['fare']=='paper'
    game.reload()
    assert game.data()['waterpostShift']['fare']=='paper'
    game.go('waterpost:push')
    after=game.data()
    assert after['t']==before['t']+300 and after['l']['cash']==before['l']['cash']-200
    assert not after['hydration']['urge']
    save(game,'wash')
    drag(page,'palms','soap','wash')
    assert game.data()['waterpostShift']['hands']=='w'
    save(game,'rinsed')
    drag(page,'palms','dry')
    assert game.data()['waterpostShift']['hands']=='d'
    save(game,'dry')
    game.go('waterpost:walk:water')
    save(game,'water')
    drag(page,'cup','cold')
    game.go('waterpost:pour:110','waterpost:place:warm','waterpost:pour:110')
    save(game,'mix')
    game.go('waterpost:pour:110','waterpost:serve')
    save(game,'served')
    assert game.data()['hydration']['drinks']['ml']==330
    game.go('waterpost:leave')
    game.close()


def test_small(browser,base,_tmp):
    game=Game(browser,base,320,568,touch=True)
    page=game.page
    load(game,1,14)
    game.go('nav:settings','large','close','nav:quick:water','care:toilet')
    save(game,'small-gate')
    page.locator('[data-vacant="yes"]').first.tap()
    target(page,'mobile').tap()
    target(page,'reader').tap()
    target(page,'push').tap()
    save(game,'small-wash')
    target(page,'wash').tap()
    target(page,'dry').tap()
    target(page,'walk').tap()
    save(game,'small-water')
    target(page,'warm').tap()
    target(page,'drip').tap()
    assert game.data()['waterpostShift']['ml']==5
    target(page,'drain').tap()
    target(page,'warm').tap()
    target(page,'serve').tap()
    save(game,'small-served')
    assert game.data()['hydration']['drinks']['ml']==110
    drag(page,'back','leave')
    assert 'waterpostShift' not in game.data()
    game.close()



def test_keys(browser,base,_tmp):
    game=Game(browser,base,960,720)
    page=game.page
    before=load(game,21,15,True,True)
    game.go('nav:phone','nav:assistant')
    page.locator('.qd-write input').fill('本区公共饮水点在哪？')
    page.keyboard.press('Enter')
    game.go('nav:mark:water-21')
    assert game.data()['waypoint']=='water-21'
    game.go('nav:area:21','care:water')
    page.keyboard.press('v')
    assert game.data()['waterpostShift']['kind']=='refill'
    page.keyboard.press('1')
    assert game.data()['waterpostShift']['tap']==''
    page.keyboard.press('2')
    page.keyboard.press('2')
    save(game,'keys')
    game.reload()
    for _ in range(4):
        page.keyboard.press('2')
    assert game.data()['waterpostShift']['ml']==550
    assert not game.data()['flask']['sips']
    page.keyboard.press('h')
    assert game.data()['flask']['sips']==2
    assert game.data()['l']['cash']==before['l']['cash']-200
    save(game,'bottle')
    game.reload()
    page.keyboard.press('q')
    assert not game.data().get('waterpostShift')
    game.go('nav:quick:water','care:sip')
    assert game.data()['hydration']['drinks']['ml']==275
    game.go('nav:quick:water','care:toilet')
    page.keyboard.press('1' if 'A 空位' in page.locator('.wp-play').inner_text() else '2')
    for keyname in ['c','f','g','s','w','d','q']:
        page.keyboard.press(keyname)
    assert not game.data().get('waterpostShift')
    assert not game.data()['hydration']['urge']
    assert game.data()['l']['cash']==before['l']['cash']-400
    game.close()


def test_motion(browser,base,_tmp):
    game=Game(browser,base,1366,768,sound=True)
    page=game.page
    load(game,18,23)
    game.go('nav:settings','still','close','nav:area:18','care:water','waterpost:place:cold')
    before=game.data()
    page.mouse.move(*center(page,'cold'))
    page.mouse.down()
    page.wait_for_timeout(310)
    assert page.locator('.wp-meter').inner_text()!='0/330 mL'
    assert before==game.data()
    freeze(page)
    page.mouse.up()
    assert game.data()==before
    page.mouse.move(*center(page,'cold'))
    page.mouse.down()
    page.mouse.move(90,23,steps=3)
    page.mouse.up()
    assert game.data()==before
    page.mouse.move(*center(page,'cold'))
    page.mouse.down()
    page.keyboard.press('Escape')
    page.mouse.up()
    assert game.data()==before and page.locator('#panels.resting').count()
    save(game,'pause')
    game.go('close')
    page.mouse.move(*center(page,'cold'))
    page.mouse.down()
    page.wait_for_timeout(430)
    save(game,'flow')
    page.mouse.up()
    poured=game.data()['waterpostShift']['ml']
    assert 110<poured<=330
    page.mouse.down()
    page.wait_for_timeout(1200)
    page.mouse.up()
    wet=game.data()
    assert wet['waterpostShift']['spill']
    assert wet['t']==before['t']
    save(game,'spill')
    target(page,'serve').click()
    assert game.data()==wet
    game.reload()
    drag(page,'rag','cup')
    assert not game.data()['waterpostShift']['spill']
    drag(page,'cup','drain')
    assert game.data()['waterpostShift']['ml']==0
    target(page,'dial').click()
    target(page,'clerk').click()
    game.go('waterpost:pour:110','waterpost:place:warm','waterpost:pour:110')
    page.wait_for_timeout(320)
    save(game,'winter')
    drag(page,'cup','serve')
    assert game.data()['hydration']['drinks']['ml']==220
    save(game,'return')
    target(page,'leave').click()
    page.wait_for_timeout(120)
    assert not page.locator('.wp-play').count()
    after=game.data()
    for letter in ['i','s','d','x','v','2']:
        page.keyboard.press(letter)
    assert after==game.data() and not page.locator('.wp-play').count()
    game.close()


def test_sizing(browser,base,_tmp):
    game=Game(browser,base,390,844,touch=True)
    page=game.page
    load(game,6,11,True)
    game.go('nav:settings','large','close','nav:quick:water','care:toilet')
    for w,h in [(390,844),(768,1024),(568,320)]:
        page.set_viewport_size(dict(width=w,height=h))
        save(game,'gate-'+str(w))
    target(page,'walk').tap()
    for w,h in [(568,320),(768,1024),(390,844),(320,568)]:
        page.set_viewport_size(dict(width=w,height=h))
        save(game,'water-'+str(w))
    target(page,'switch').tap()
    target(page,'warm').tap()
    for _ in range(5):
        target(page,'warm').tap()
    save(game,'small-bottle')
    target(page,'serve').tap()
    assert game.data()['flask']['sips']==2
    target(page,'leave').tap()
    game.close()


def test_stalls(browser,base,_tmp):
    hawker=run_path(str(Path(__file__).with_name('hawker-test.py')))
    game=hawker['start'](browser,base)
    page=game.page
    page.set_default_timeout(9000)
    item,hit=hawker['item'],hawker['hit']
    hit(game,'flask')
    item(game,'pay').drag_to(item(game,'owner'))
    hit(game,'press','water','drink')
    apple=game.data()
    assert apple['flask']['sips']==2 and apple['flask']['apple']
    assert not apple['hydration'].get('drinks')
    hit(game,'receipt')
    game.go('close','nav:quick:water','care:sip','nav:quick:water','care:sip')
    empty=game.data()
    assert empty['hydration']['drinks']['ml']==550 and not empty['flask']['sips']
    game.go('nav:quick:water','care:refill')
    drag(page,'cup','warm')
    for _ in range(5):
        target(page,'warm').click()
    game.reload()
    drag(page,'cup','serve')
    full=game.data()
    assert full['flask']==dict(sips=2,filled=full['t'])
    assert full['l']['cash']==empty['l']['cash']-200
    assert full['hydration']['drinks']['ml']==550
    game.go('waterpost:leave','nav:quick:water','care:sip')
    assert game.data()['hydration']['drinks']['ml']==825
    game.go('nav:area:0','nav:stalls')
    assert '壶里有水' in item(game,'flask').inner_text()
    hit(game,'flask')
    assert not game.data().get('hawkerShift')
    assert game.data()['flask']['sips']==1
    game.close()


if __name__=='__main__':
    check(test_desktop,test_small,test_keys,test_motion,test_sizing,test_stalls,history=True)
    print('街边水亭 · 拖挂、投币、洗手、换杯混水、长按溢水与撤回、还杯、键盘、触摸、设置、页面冻结和读档通过')
