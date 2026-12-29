from pathlib import Path
from runpy import run_path

web=run_path(str(Path(__file__).with_name("web-test.py")))
Game,check,key,freeze=(web[name] for name in ("Game","check","save_key","freeze_and_return"))
images=Path(__file__).resolve().parents[1]/"local"


def load(game, zone=2, hour=17, full=False):
    game.page.evaluate("""([key,loc,hour,full])=>{
      let s=W.create(2030)
      if(full) for(const k of ['flask','cup']) s=W.step(s,'take',k).s
      s=W.step(s,'leave').s
      if(full)s.flask.sips=0
      Object.assign(s,{loc,t:Math.floor(hour*W.H),lastMeal:Math.floor(hour*W.H),lastRest:Math.floor((hour-8)*W.H)})
      s.hydration.urge=92
      s.thirst=76
      if(!W.validSave(s))throw Error('街区存档损坏')
      localStorage.setItem(key,JSON.stringify(s))
    }""",[key,zone,hour,full])
    game.reload()
    game.page.set_default_timeout(5000)
    return game.data()


def save(game,name):
    game.layout()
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
    game.go('waterpost:push')
    after=game.data()
    assert after['t']==before['t']+300 and after['l']['cash']==before['l']['cash']-200
    assert not after['hydration']['urge']
    save(game,'wash')
    drag(page,'palms','soap','wash','dry')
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
    game.go('waterpost:place:warm','waterpost:pour:110','waterpost:serve','waterpost:leave')
    game.close()


if __name__=='__main__':
    check(test_desktop,test_small,history=True)
