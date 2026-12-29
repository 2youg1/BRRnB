from pathlib import Path
import runpy

web = runpy.run_path(str(Path(__file__).with_name("web-test.py")))
Game, check = web['Game'], web['check']
root = Path(__file__).resolve().parents[1]

def start(browser,url,width=1280,height=720,zone=0,touch=False):
    g=Game(browser,url,width,height,touch=touch)
    p=g.page
    p.set_default_timeout(4000)
    p.evaluate("""([k,z])=>{
        const s=W.step(W.create(2030),'leave').s
        s.loc=z
        s.t=Stalls.local(s).start*60+60
        s.lastRest=s.t-4*W.H
        s.lastMeal=s.t-4*W.H
        s.items.flask=s.items.book=true
        s.flask={sips:0,filled:s.t}
        s.subs={shop:{tier:1,until:W.D*7}}
        Supply.tick(s)
        if(!W.validSave(s))throw Error('测试存档无效')
        localStorage.setItem(k,JSON.stringify(s))
    }""",[web['save_key'],zone])
    g.reload()
    g.go('nav:area:'+str(zone),'nav:stalls')
    p.evaluate('document.fonts.ready')
    return g

def image(g,id):
    g.layout()
    g.page.screenshot(path=root/'local'/('hawker-'+id+'.png'))

def item(g,id):
    return g.page.locator('[data-spot="'+id+'"]')

def hit(g,*ids):
    for id in ids:
        try:
            item(g,id).click()
        except Exception as error:
            raise AssertionError((id,g.errors,g.page.locator('body').inner_text()[-500:])) from error

def front(browser,url,_):
    g=start(browser,url)
    p=g.page
    image(g,'front')
    hit(g,'flask')
    item(g,'pay').drag_to(item(g,'owner'))
    image(g,'drink')
    charged=g.data()
    assert charged['hawkerShift']['kind']=='flask'
    hit(g,'press')
    g.go('escape')
    assert p.locator('#panels.resting').count() and not p.locator('#world').is_visible()
    g.go('close')
    g.reload()
    assert g.data()['hawkerShift']['juice']==4
    hit(g,'water')
    image(g,'pour')
    hit(g,'drink')
    image(g,'done')
    assert g.data()['flask']['sips']==2 and g.data()['l']['cash']==charged['l']['cash']
    hit(g,'receipt','apron')
    image(g,'hire')
    hit(g,'card','take','start','take')
    image(g,'work')
    before=g.data()
    item(g,'nest').drag_to(item(g,'wok'))
    hit(g,'greens','fire3','soy','wok')
    image(g,'flip')
    assert g.data()['hawkerShift']['steps'][-1]=='flip.low'
    g.reload()
    p.set_viewport_size({'width':320,'height':568})
    g.go('escape','large','close')
    image(g,'mobile')
    p.set_viewport_size({'width':1280,'height':720})
    g.go('escape','large','close')
    for i in range(before['vendor']['shift']['q']['n']):
        order=p.locator('.hw-order').inner_text()
        if i:
            hit(g,'nest','greens','fire3','soy','wok')
        if '酱重些' in order:
            hit(g,'soy')
        if '脆边' in order:
            hit(g,'wok')
        hit(g,'fire0')
        item(g,'wok').drag_to(item(g,'box'))
        if '撒葱' in order:
            hit(g,'herb')
        if '两双' in order or '我有筷子' in order:
            hit(g,'sticks')
        if '我有筷子' in order:
            hit(g,'sticks')
        target=p.locator('[data-role=person].chosen')
        if not i:
            image(g,'pack')
        item(g,'box').drag_to(target)
        assert not p.locator('.hw-error').count(),(order,p.locator('.hw-line').inner_text())
    after=g.data()
    assert not after['vendor']['shift'] and not after.get('hawkerShift')
    assert after['vendor']['book'][-1]['misses']==0
    assert after['workMinutes']-before['workMinutes']==sum(before['vendor']['shift']['q']['stages'])
    image(g,'wage')
    g.go('close')
    assert p.locator('#world').is_visible()
    g.close()
    print('街口进摊、自带壶、暂停续档、五单合账与全程实物交接通过',flush=True)

if __name__=='__main__':
    check(front)
