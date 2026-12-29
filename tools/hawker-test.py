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
    (root/'local').mkdir(exist_ok=True)
    clipped=g.page.locator('.hw-world .hw-object span,.hw-world .hw-word').evaluate_all("""nodes=>nodes.filter((el)=>{
        const r=el.getBoundingClientRect()
        return r.left< -1||r.right>innerWidth+1||r.top< -1||r.bottom>innerHeight+1
    }).map(e=>e.textContent)""")
    assert not clipped,(id,clipped)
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


def night(browser,url,_):
    g=start(browser,url,1366,768,12,True)
    p=g.page
    image(g,'night')
    g.go('close','nav:settings','still','close','nav:area:12','nav:stalls')
    first=p.locator('.hw-life').evaluate('e=>e.toDataURL()')
    p.wait_for_timeout(230)
    assert p.locator('.hw-life').evaluate('e=>e.toDataURL()')!=first
    hit(g,'apron','card','take','start','take')
    before=g.data()
    g.go('escape')
    assert p.locator('#panels.resting').count() and not p.locator('#world').is_visible()
    p.wait_for_timeout(200)
    assert g.data()==before
    g.go('still','large','close')
    p.set_viewport_size({'width':320,'height':568})
    item(g,'press').tap()
    image(g,'offer')
    item(g,'flask').tap()
    assert '纸杯' in p.locator('.hw-error').inner_text()
    for id in ['cup','press','water','drink']:
        item(g,id).tap()
    image(g,'taste')
    assert p.locator('.hw-error').count()==1
    g.reload()
    item(g,'thin').tap()
    image(g,'mild')
    item(g,'drink').tap()
    assert g.data()['flask']==before['flask'] and g.data()['workMinutes']==before['workMinutes']+3
    p.set_viewport_size({'width':1000,'height':764})
    for key in ['q','w','e','3','s','s']:
        p.keyboard.press(key)
    image(g,'burn')
    assert '焦壳' in p.locator('.hw-flavor').inner_text()
    for key in ['0','c']:
        p.keyboard.press(key)
    assert '金边' in p.locator('.hw-flavor').inner_text()
    g.go('hawkerview:quit','hawker:quit:return')
    assert g.data()['vendor']['book'][-1]['drop']
    g.close()
    print('晚市客人寄放、误拿水壶、调淡、触屏、关火铲焦与交班通过',flush=True)

def outing(browser,url,_):
    g=start(browser,url,390,844,2,True)
    p=g.page
    g.go('close','nav:settings','large','close','nav:area:2','nav:stalls')
    image(g,'mobile-front')
    hit(g,'guide')
    image(g,'map')
    hit(g,'guide','hot','pay')
    image(g,'hot')
    item(g,'rim').drag_to(item(g,'bowl'))
    assert g.data()['hawkerShift']['ladle']=='rim'
    hit(g,'bowl')
    image(g,'bowl')
    hit(g,'receipt','half','pay')
    start_bag=g.data()['meals']
    hit(g,'sleeve')
    image(g,'half')
    item(g,'knot').drag_to(item(g,'lunch'))
    assert g.data()['hawkerShift']['wrap']=='knot'
    g.reload()
    hit(g,'lunch')
    assert g.data()['meals']==start_bag+1
    hit(g,'receipt','cup','pay')
    if '杯托' in item(g,'drink').inner_text():
        hit(g,'drink')
    hot=g.data()
    item(g,'press').focus()
    p.keyboard.press('ArrowUp')
    assert g.data()['hawkerShift']['juice']==1
    p.keyboard.press('ArrowDown')
    assert g.data()['hawkerShift']['juice']==0
    p.set_viewport_size({'width':1170,'height':770})
    p.wait_for_timeout(220)
    x=item(g,'press').bounding_box()
    mx=x['x']+x['width']/2
    my=x['y']+x['height']/2
    before=g.data()
    p.mouse.move(mx,my)
    p.mouse.down()
    p.mouse.move(mx,my+70,steps=6)
    image(g,'measure')
    web['freeze_and_return'](p)
    p.mouse.up()
    assert g.data()==before
    if p.locator('#panels.resting').count():
        g.go('close')
    assert not p.locator('.hw-held').count()
    p.mouse.move(mx,my)
    p.mouse.down()
    p.mouse.move(mx,my+75,steps=5)
    p.mouse.up()
    assert g.data()['hawkerShift']['juice']>0
    hit(g,'water','drink')
    assert 'hawkerShift' not in g.data() and g.data()['l']['cash']==hot['l']['cash']
    g.go('close','nav:history','nav:jobs','nav:vendor','nav:vendor:noodles')
    image(g,'jobs')
    assert item(g,'card').count()==1
    g.close()
    print('触摸点热饭、报纸拆盒、杯中微调、换向、冻结恢复、接活台进摊通过',flush=True)

if __name__=='__main__':
    check(front,night,outing,history=True)
