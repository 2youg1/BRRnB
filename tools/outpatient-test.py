import runpy
from pathlib import Path
from outpatient_play import finish

web = runpy.run_path(str(Path(__file__).with_name("web-test.py")))
key = web["save_key"]


def load(game, zone=19, seed=2036, big=False, nose=False):
    page=game.page
    page.set_default_timeout(5000)
    page.evaluate("""([key, zone, seed, big, nose])=>{
      const s=W.step(W.create(seed,'easy'),'leave').s
      s.loc=zone
      if(nose) {
        s.t=Rhinitis.onset(s)+4*W.H
        s.lastRest=s.t-7*W.H
        s.lastMeal=s.t-2*W.H
        Supply.tick(s)
        Rhinitis.tick(s,{...W,note(){}})
        s.rhinitis.scene=0
      }
      s.conditioning={at:s.t,from:s.t,runs:[],motion:49,loss:.48,pressure:116,gly:4.94,a1c:5.24,ldl:2.52,tg:1.07,last:-1,difficulty:0,complaint:0}
      if(!W.validSave(s))throw Error('门诊存档异常')
      localStorage.setItem(key,JSON.stringify(s))
      localStorage.setItem('shangnanze.2030.pref.1',JSON.stringify({big,sound:!big,still:big}))
    }""",[key,zone,seed,big,nose])
    game.reload()
    game.go(f'nav:area:{zone}', 'nav:outpatient')


def photo(game,name):
    page = game.page
    page.mouse.move(1,1)
    page.wait_for_timeout(375)
    game.layout()
    assert page.locator('#panels > .stage.outpatient').bounding_box()==dict(x=0,y=0,**page.viewport_size)
    assert not page.locator('#world').is_visible()
    assert not page.locator('#panels > .veil').count()
    page.screenshot(path=web["root"] / "local" / ("op-"+name+".png"))
    print(name,page.locator('.op-caption').inner_text(),flush=True)
    assert page.evaluate("key => W.validSave(JSON.parse(localStorage.getItem(key)))", key)


def desktop(browser,url,_):
    game=web['Game'](browser,url,1280,720,sound=True)
    page,go,data=game.page,game.go,game.data
    load(game)
    photo(game,'desk')
    def drag(a,b):
        game.button(a).drag_to(game.button(b))
    drag('outpatientview:form:take','outpatientview:slot')
    photo(game,'queue')
    drag('outpatientview:paper:meal','outpatientview:clip')
    photo(game,'ready')
    code=page.locator('.op-print.op-number i').last.inner_text()
    page.locator('.op-room button[data-go^="outpatient:door:"][aria-label$="'+code+'"]').click()
    photo(game,'pay')
    drag('outpatientview:money:mobile','outpatientview:scanner')
    photo(game,'lab')
    go('outpatient:give')
    photo(game,'error')
    cells=page.locator('.op-print.op-cell').all_inner_texts()
    rail=game.button('outpatientview:mark')
    for i in range(cells.index(code)):
        rail.press('ArrowRight')
    game.button('outpatientview:length').press('End')
    go('outpatient:give')
    photo(game,'receipt')
    go('outpatient:collect')
    assert len(data()['clinic']['reports'])==1
    load(game,3)
    photo(game,'bay')
    go('outpatientview:form:visit')
    finish(page,'visit')
    photo(game,'return')
    go('outpatientview:form:lab')
    finish(page,'lab')
    go('outpatientview:form:review')
    finish(page,'review')
    go('outpatientview:form:fill','outpatient:ticket:fill','outpatientview:paper:script','outpatient:pin:script')
    code=page.locator('.op-print.op-number i').last.inner_text()
    page.locator('.op-room button[data-go^="outpatient:door:"][aria-label$="'+code+'"]').click()
    photo(game,'bill')
    go('outpatientview:money:mobile','outpatient:pay:mobile')
    photo(game,'pharmacy')
    game.close()


def mobile(browser,url,_):
    game=web['Game'](browser,url,320,640,touch=True)
    page=game.page
    load(game,9,big=True,nose=True)
    photo(game,'small')
    game.button('outpatientview:form:nose').tap()
    game.button('outpatient:ticket:nose').tap()
    photo(game,'wallet')
    game.button('outpatientview:paper:nose').tap()
    game.button('outpatient:pin:nose').tap()
    code=page.locator('.op-print.op-number i').last.inner_text()
    page.locator('.op-room button[data-go^="outpatient:door:"][aria-label$="'+code+'"]').tap()
    photo(game,'smallpay')
    game.button('outpatientview:money:paper').tap()
    game.button('outpatient:pay:paper').tap()
    photo(game,'calendar')
    game.close()


if __name__=='__main__':
    web['check'](desktop,mobile,history=True)
