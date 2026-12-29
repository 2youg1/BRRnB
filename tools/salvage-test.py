import runpy
import sys
from pathlib import Path
from salvage_play import object_at, center, drag, resale_pan

web = runpy.run_path(str(Path(__file__).with_name("web-test.py")))
key = web["save_key"]


def load(browser, url, width, height, scene, touch=False, still=False):
    game = web['Game'](browser, url, width, height, sound=not still, touch=touch)
    page = game.page
    page.set_default_timeout(5400)
    page.evaluate("""([key,scene,still])=>{
      const s=scene==='night'?W.create(2030,'ice'):W.step(W.create(2030),'leave').s
      if(scene!=='night'){
        const t=4*W.D+10*W.H
        Object.assign(s,{t,lastMeal:t,lastRest:t,loc:scene==='brick'?14:4,pressureTable:[],schedule:[]})
        Supply.tick(s)
        Parking.arrive(s)
        if(scene==='brick'){
          for(const id of ['d11','d54','d13','d17'])Provisions.receive(s,Provisions.item(id),1)
          for(let i=0;i<13;i++)Resale.use(s,'d11',{note(){}})
        }
      }
      if(!W.validSave(s))throw Error('无效的旧市存档')
      localStorage[key]=JSON.stringify(s)
      localStorage['shangnanze.2030.pref.1']=JSON.stringify({sound:!still,big:still,still})
    }""", [key, scene, still])
    game.reload()
    return game


def snap(game, name):
    page = game.page
    page.mouse.move(1, 1)
    page.wait_for_function('key=>CampPixel.image(JSON.parse(localStorage[key]).loc).complete',arg=key)
    page.wait_for_timeout(220)
    game.layout()
    assert page.locator('#panels > .sheet.stage.salvage .scroll').bounding_box() == dict(x=0,y=0,**page.viewport_size)
    assert not page.locator('#world').is_visible()
    assert page.evaluate("key=>W.validSave(JSON.parse(localStorage[key]))",key)
    page.screenshot(path=web['root'] / 'local' / ('salvage-' + name + '.png'))
    blocked = page.evaluate("""()=>[...document.querySelectorAll('.sl-room button')].filter(e=>{
        const b=e.getBoundingClientRect()
        return b.left<-.5 || b.right>innerWidth+.5 || b.top<-.5 || b.bottom>innerHeight+.5 ||
            document.elementFromPoint(b.x+b.width*.5,b.y+b.height*.5)?.closest('button')!==e
      }).map(e=>e.dataset.sl)""")
    assert not blocked, (name,blocked)


def changing(page):
    screen = page.locator('.sl-host')
    before = screen.evaluate("c=>c.toDataURL()")
    page.wait_for_timeout(388)
    return before != screen.evaluate("c=>c.toDataURL()")


def night(browser, url, _):
    game = load(browser, url, 1280, 720, 'night')
    p = game.page
    data = game.data
    def use(name):
        object_at(p, name).click()
        assert not game.errors, game.errors

    game.go('nav:area:4','site:3')
    assert game.button('nav:lottery').count()
    game.go('nav:salvage')
    snap(game,'door')
    assert changing(p)
    before = data()
    use('duck')
    snap(game,'duck')
    use('clerk')
    assert data() == before
    drag(p,'own','weigh')
    use('unpack')
    drag(p,'part2','tray')
    use('take2')
    use('part0')
    use('part1')
    snap(game,'weigh')
    assert data()['salvageShift']['pan'] == 3
    game.go("escape")
    assert not p.locator('#world').is_visible()
    game.go("escape")
    assert data()['salvageShift']['pan'] == 3
    game.reload()
    assert data()['salvageShift']['pan'] == 3
    use('take0')
    use('take1')
    p.mouse.move(*center(object_at(p,'part0')))
    p.mouse.down()
    p.mouse.move(*center(object_at(p,'part2')),steps=5)
    p.mouse.move(*center(object_at(p,'tray')),steps=6)
    p.mouse.up()
    assert data()['salvageShift']['pan']==7
    prior = data()
    use('pin')
    assert prior == data()
    snap(game,'miss')
    slider = object_at(p,'rail')
    p.mouse.move(*center(slider,.006))
    p.mouse.down()
    p.mouse.move(*center(slider,14/25),steps=13)
    p.mouse.up()
    assert data()['salvageShift']['tick'] == 14
    use('pin')
    use('reverse')
    snap(game,'rust')
    drag(p,'cloth','grit2')
    assert data()['salvageShift']['clean'] == 7
    use('pin')
    drag(p,'stamp','seal')
    assert data()['salvageShift']['seal']
    p.mouse.move(*center(object_at(p,'money')))
    p.mouse.down()
    web['freeze_and_return'](p)
    p.mouse.up()
    assert not data()['salvageShift']['money']
    drag(p,'money','till')
    assert data()['salvageShift']['money']
    use('undo')
    assert before['l']['cash'] == data()['l']['cash'] and data()['items']['tool']
    use('pin')
    use('stamp')
    use('money')
    game.reload()
    snap(game,'funds')
    drag(p,'give','handover')
    snap(game,'sold')
    assert data()['t'] == before['t'] + 900 and data()['l']['cash'] == before['l']['cash'] + 9000
    assert data()['locker'] == 'none' and not data()['items'].get('tool')
    game.reload()
    assert data()['salvageShift']['receipt']
    use('leave')
    assert not data().get('salvageShift')
    assert not p.locator('.sl-room').count()
    game.close()
    print('Toolbox, pinning, pause, freeze and handover passed',flush=True)


def market(browser,url,_):
    game = load(browser,url,1366,768,'market',still=True)
    p=game.page
    game.go('nav:area:4','nav:salvage')
    assert not changing(p)
    def keypress(name):
        object_at(p,name).press('Enter')
        assert not game.errors,game.errors

    keypress('lot1')
    snap(game,'seller')
    assert '便携炒锅' in p.locator('.sl-room').inner_text()
    keypress('call')
    assert game.data()['resale']['contacts'] == ['1107']
    keypress('call')
    keypress('unpack')
    keypress('part0')
    keypress('part1')
    for _ in range(3):
        p.keyboard.press('Shift+ArrowRight')
    keypress('pin')
    keypress('reverse')
    keypress('grit1')
    game.reload()
    keypress('grit0')
    keypress('grit2')
    keypress('ticket')
    keypress('stamp')
    keypress('money')
    keypress('give')
    snap(game,'defect')
    keypress('fault0')
    assert not game.data()['salvageShift']['proof']
    keypress('fault2')
    assert game.data()['salvageShift']['proof']
    p.keyboard.press('Home')
    keypress('pin')
    snap(game,'counter')
    assert game.data()['salvageShift']['bargain']==14
    for _ in range(3):
        p.keyboard.press('ArrowRight')
    keypress('pin')
    keypress('stamp')
    keypress('money')
    keypress('give')
    snap(game,'purchased')
    keypress('leave')
    assert game.data()['resale']['goods']['d14']['paid']==17
    game.close()
    print('Shelf, seller call, verified defect and counteroffer passed',flush=True)


def brick(browser,url,_):
    game = load(browser,url,320,640,'brick',touch=True,still=True)
    p=game.page
    game.go('nav:area:14','nav:salvage')
    snap(game,'narrow')
    def use(name):
        object_at(p, name).tap()
        assert not game.errors,game.errors

    use('pocket1')
    use('pocket1')
    use('own')
    use('unpack')
    snap(game,'narrow-scale')
    use('part1')
    use('part0')
    p.touchscreen.tap(*center(object_at(p,'rail'),20/25))
    use('pin')
    snap(game,'narrow-rust')
    for i in range(3):
        use('grit'+str(i))
    use('ticket')
    use('from0')
    use('to1')
    assert game.data()['salvageShift']['fix']==0
    snap(game,'repair-miss')
    for i in range(3):
        use('from'+str(i))
        use('to'+str(i))
    use('stamp')
    use('money')
    snap(game,'narrow-slip')
    use('give')
    assert game.data()['resale']['goods']['d11']['fixed']
    snap(game,'fixed')
    assert object_at(p,'leave').is_visible() and not object_at(p,'from0').count()
    game.reload()
    assert object_at(p,'leave').is_visible() and not object_at(p,'from0').count()
    use('leave')
    assert not game.data().get('salvageShift') and not p.locator('.sl-room').count()
    game.close()
    print('Touch, large type, repairs and corrected stitching passed',flush=True)


def remote(browser,url,_):
    game = load(browser,url,390,844,'market',touch=True,still=True)
    p=game.page
    game.go('nav:area:4','nav:resale')
    p.locator('.rs-card').filter(has_text='便携炒锅').locator('summary').tap()
    game.go('resale:contact:1107','nav:salvage:1107')
    resale_pan(p, lambda x:x.tap(), True, lambda k:snap(game,'mobile-'+k))
    assert game.data()['resale']['goods']['d14']['paid']==21
    game.close()
    print('Classified to counter touch handover passed',flush=True)


if __name__ == "__main__":
    tests = {s.__name__:s for s in [night,market,brick,remote]}
    web["check"](*[tests[k] for k in (sys.argv[1:] or tests)],history=True)
