import os
import runpy
from pathlib import Path
from dock_play import finish_dock

web = runpy.run_path(str(Path(__file__).with_name("web-test.py")))
save_key = web["save_key"]


def prepare(game, *, rack=False, still=True, big=False):
    game.page.evaluate("""([key,rack,still,big])=>{
        let s=W.create(2030,'easy')
        for(const action of [['take','cup'],['take','bag'],['take','tool'],['leave']]){
            const next=W.step(s,...action)
            if(next.error)throw Error(next.error)
            s=next.s
        }
        s.loc=4
        s=W.step(s,'move','bed').s
        if(rack)Retrofit.complete(s,'cell','tail')
        if(!W.validSave(s))throw Error('货厢测试存档无效')
        localStorage.setItem(key,JSON.stringify(s))
        localStorage.setItem('shangnanze.2030.pref.1',JSON.stringify({still,big,sound:false}))
    }""", [save_key, rack, still, big])
    game.reload()
    game.go('nav:area:4', 'nav:order:1-move-4:local', 'reserve:1-move-4:local', 'nav:dock')
    assert game.button('load').is_enabled()
    game.go('nav:cargo')


def shot(page, name):
    if os.environ.get('CARGO_SHOTS'):
        path = Path(os.environ['CARGO_SHOTS'])
        path.mkdir(parents=True, exist_ok=True)
        page.mouse.move(2, 2)
        page.screenshot(path=path / ('cargo-' + name + '.png'))


def inspect(game, name, capacity):
    page = game.page
    game.layout()
    bay = page.locator('.cg-bay')
    assert not bay.locator('[data-preview],[data-plan]').count()
    bay.locator('[data-vehicle][data-renderer="3d"][data-ready] .van-canvas').wait_for()
    assert bay.locator('[data-lens][aria-pressed="true"]').count() == 1
    assert bay.locator('.cg-journal').count() == 1
    assert all(hint not in bay.inner_html() for hint in ('直推', '还差', '试摆', '货位', '斜线', '忙到'))
    if capacity is not None:
        assert page.evaluate("""s => Cargo.plan(s.bed, s.locker, s.job.count, Garage.model(s), s.retrofit?.rail).capacity""",
                             game.data()) == capacity
        assert '待装货' in bay.locator('.cg-journal').text_content()
    else:
        assert '已装车' in bay.locator('.cg-journal').text_content()
    problems = page.locator('.cg-bay').evaluate("""el=>{
        const contents=el.querySelector('[data-vehicle]')
        const {left,right}=contents.getBoundingClientRect()
        const invalid=[...el.querySelectorAll('button')].filter(b=>{
            if(!b.offsetWidth||b.closest('[data-panel]'))return false
            const r=b.getBoundingClientRect()
            return r.width<42 || r.height<42 || r.left<left-2 || r.right>right+2 ||
                b.scrollWidth>b.clientWidth+1
        }).map(b=>[b.dataset.go,b.getBoundingClientRect().toJSON(),b.scrollWidth,b.clientWidth])
        if(/NaN|undefined|Infinity/.test(el.outerHTML))invalid.push('non-numeric')
        return invalid
    }""")
    assert not problems, (name, problems)
    shot(page, name)


def keyboard(browser, url, _work):
    game = web['Game'](browser, url, 1280, 800)
    page, hit, go = game.page, game.button, game.go
    prepare(game)
    before = game.data()
    inspect(game, 'blocked', 0)
    stage = page.locator('.cg-bay [data-vehicle]')
    assert '工具箱靠尾门' in stage.get_attribute('aria-description')
    page.locator('[data-lens="rear"]').click()
    assert stage.get_attribute('data-camera') == 'rear'
    assert game.data() == before
    game.reload()
    page.keyboard.press('c')
    inspect(game, 'restored', 0)
    for _ in range(6):
        if page.evaluate("document.activeElement?.dataset.open") == 'tools':
            page.keyboard.press('Enter')
            break
        page.keyboard.press('Tab')
    assert page.evaluate("document.activeElement?.dataset.go") == 'move:bed'
    page.keyboard.press('Enter')
    folded = game.data()
    assert folded['bed'] == 'roll' and folded['locker'] == 'rear'
    assert folded['t'] == before['t'] + 600
    assert page.evaluate("document.activeElement?.dataset.go") == 'move:bed'
    inspect(game, 'rolled', 2)
    hit('move:locker').press('Enter')
    ready = game.data()
    assert ready['locker'] == 'front' and ready['t'] == folded['t'] + 600
    assert before['l']['cash'] == ready['l']['cash']
    inspect(game, 'ready', 3)
    game.reload()
    assert game.data() == ready
    go('nav:job', 'nav:dock', 'load', 'yes')
    started = game.data()
    finish_dock(page, keyboard=True)
    loaded = game.data()
    assert loaded['job']['stow']
    go('close', 'nav:cargo')
    inspect(game, 'loaded', None)
    assert not page.locator('.cg-moves button').count()
    assert page.locator('.cg-tags span').count() == 3
    tags = page.evaluate('s=>Dock.manifest(s).plan.load.map(x=>String(x.number))', loaded)
    assert [tag.split()[-1] for tag in page.locator('.cg-tags span').all_text_contents()] == tags
    game.reload()
    assert game.data() == loaded
    go('nav:cargo')
    assert [tag.split()[-1] for tag in page.locator('.cg-tags span').all_text_contents()] == tags
    manual = page.evaluate("""([s,steps,key])=>{
        for(let [cmd,val] of steps){
            if(cmd==='push'){
                const [i,x,y,turn]=val.split('.').map(Number)
                if(x===6)val=[i,7,y,turn].join('.')
            }
            if(cmd==='cinch'){
                const i=Number(val.split('.')[0])
                val=i+'.'+Dock.tension(Dock.board(s),i)
            }
            const next=W.step(s,'dock',cmd,val)
            if(next.error)throw Error(next.error)
            s=next.s
        }
        if(!W.validSave(s))throw Error('实装存档无效')
        localStorage.setItem(key,JSON.stringify(s))
        return Dock.manifest(s).boxes.map(({x,y})=>[x,y])
    }""", [started, loaded['job']['stow'], save_key])
    assert any(x == 7 for x, _ in manual)
    game.reload()
    go('nav:cargo')
    actual = page.evaluate("""s=>Cargo.rig(s).freight.map(({at})=>[Math.round(at.x*5),Math.round(at.z*5)])""",game.data())
    description=page.locator('[data-vehicle]').get_attribute('aria-description')
    for x,y in manual:
        assert f'距前壁 {x*20} 厘米，距左壁 {y*20} 厘米' in description
    assert actual == manual
    assert [tag.split()[-1] for tag in page.locator('.cg-tags span').all_text_contents()] == tags
    game.close()


def touch(browser, url, _work):
    game = web['Game'](browser, url, 320, 568, touch=True)
    page, hit = game.page, game.button
    page.emulate_media(reduced_motion='reduce')
    prepare(game, still=False, big=True)
    before = game.data()
    inspect(game, 'big', 0)
    page.locator('[data-open="tools"]').tap()
    assert game.data() == before
    hit('move:bed').tap()
    assert not page.locator('.cg-bay').evaluate("el=>el.getAnimations({subtree:true}).length")
    hit('move:locker').tap()
    inspect(game, 'big-ready', 3)
    page.set_viewport_size({'width': 568, 'height': 320})
    inspect(game, 'landscape', 3)
    page.set_viewport_size({'width': 390, 'height': 844})
    prepare(game, rack=True)
    inspect(game, 'rack', 0)
    assert '40 × 40' in page.locator('.cg-ticket').text_content()
    page.locator('[data-open="tools"]').tap()
    hit('move:locker').tap()
    hit('move:bed').tap()
    inspect(game, 'rack-ready', 2)
    game.go('nav:job', 'nav:dock')
    assert hit('load').is_enabled()
    before = game.data()
    game.go('load', 'yes')
    paid = game.data()
    assert paid['l']['cash'] == before['l']['cash'] - 2800
    game.go('dock:quit', 'yes')
    assert not game.data()['job'] and game.data()['l']['cash'] == paid['l']['cash']
    page.emulate_media(reduced_motion='no-preference')
    prepare(game, still=False)
    page.locator('[data-vehicle][data-ready]').wait_for()
    page.locator('[data-open="tools"]').tap()
    assert page.evaluate("""()=>{
        document.querySelector('[data-go="move:locker"]').click()
        return document.querySelector('.cg-bay [data-moving]')!==null
    }""")
    page.locator('.cg-bay [data-ready]:not([data-moving])').wait_for()
    assert game.data()['locker'] == 'front'
    game.close()


def dock_rework(browser, url, _work):
    game = web['Game'](browser, url, 320, 568, touch=True)
    page, go, hit = game.page, game.go, game.button
    prepare(game, big=True)
    go('nav:job', 'nav:dock')
    before = game.data()
    go('load', 'yes', 'dock:open')
    paid = game.data()
    assert paid['l']['cash'] == before['l']['cash'] - 2800
    assert not page.locator('[data-go^="cargo-"]').count()
    shot(page, 'dock-mat')
    go('dock:mat')
    tags = page.evaluate('s=>Dock.board(s).plan.load', game.data())
    for i, tag in enumerate(tags):
        lid = next(k for k, item in enumerate(tags) if item['lid'] == i)
        go(f'dockview:lid:{lid}', f'dock:stack:{i}')
    for w, h in ((320, 568), (568, 320), (1280, 800), (390, 844)):
        page.set_viewport_size({'width': w, 'height': h})
        page.wait_for_function('w => document.querySelector(".dk-room").offsetWidth === w', arg=w)
        page.evaluate('()=>new Promise(r => requestAnimationFrame(()=>requestAnimationFrame(r)))')
        shot(page, f'dock-{w}')
        game.layout()
        for control in ('dock:move:bed', 'dock:move:locker'):
            hit(control).click(trial=True)
            assert hit(control).bounding_box()['height'] >= 42
    previous = game.data()
    go('dockview:select:0')
    hit('dock:push').focus()
    page.keyboard.press('Home')
    assert all(v not in page.locator('.dk-talk').inner_text() for v in ('受阻', '挡', '蹭', '不下'))
    shot(page, 'dock-aim')
    page.keyboard.press('Enter')
    collision = game.data()
    assert collision['workMinutes'] == previous['workMinutes'] + 2
    assert '寝具' in page.locator('.dk-talk').inner_text()
    shot(page, 'dock-hit')
    game.reload()
    assert game.data() == collision
    hit('dock:move:bed').tap()
    moved = game.data()
    assert moved['bed'] == 'roll' and moved['t'] == collision['t'] + 600
    hit('dock:move:locker').press('Enter')
    assert game.data()['locker'] == 'front' and game.data()['t'] == moved['t'] + 600
    finish_dock(page, keyboard=True)
    loaded = game.data()
    assert loaded['job']['loadSpent'] == 67
    assert loaded['t'] == before['t'] + 67 * 60
    assert loaded['l']['cash'] == paid['l']['cash']
    game.reload()
    assert game.data() == loaded
    game.close()


def flat_fallback(browser, url, _work):
    from camp_play import reverse
    game = web['Game'](browser, url, 1280, 800)
    page, go, data = game.page, game.go, game.data
    page.add_init_script("""(() => {
        const get = HTMLCanvasElement.prototype.getContext
        HTMLCanvasElement.prototype.getContext = function(kind, ...args) {
            return /webgl/i.test(kind) ? null : get.call(this, kind, ...args)
        }
    })()""")
    prepare(game)

    def painted(host):
        stage = page.locator(host)
        stage.locator('canvas.van-flat-canvas').wait_for()
        page.locator(host + '[data-renderer="2d"][data-ready]').wait_for()
        assert stage.locator('canvas').count() == 1
        assert not stage.locator('button').count()
        assert stage.locator('canvas').evaluate("""c=>{
            const image=c.getContext('2d').getImageData(0,0,c.width,c.height).data
            const palette=new Set()
            let solid=0
            for(let i=0;i<image.length;i+=64){
                if(!image[i+3])continue
                solid++
                palette.add((image[i]<<16)|(image[i+1]<<8)|image[i+2])
            }
            return solid>100 && palette.size>12
        }""")

    painted('.cg-bay [data-vehicle]')
    shot(page,'flat-cargo')
    before = data()
    go('move:bed')
    assert data()['bed'] == 'roll' and data()['t'] == before['t']+600
    painted('.cg-bay [data-vehicle]')
    page.locator('[data-lens="top"]').click()
    assert page.locator('.cg-bay [data-vehicle]').get_attribute('data-camera') == 'top'
    go('close')

    camp = runpy.run_path(str(Path(__file__).with_name('camp-test.py')))
    camp['load'](game)
    go('nav:rest','nav:rest:480','sleep:rough:480')
    assert '没有停车线' in page.locator('.cp-message').inner_text()
    assert not page.locator('.cp-booth,.cp-height').count()
    assert page.locator('[data-space="open"]').get_attribute('aria-label').startswith('路边空地')
    assert page.locator('[data-space="bus"]').get_attribute('aria-label').startswith('送货车旁')
    assert page.locator('[data-space="lock"]').get_attribute('aria-label').startswith('堆物处')
    shot(page,'flat-curb')
    page.locator('[data-space="open"]').click()
    reverse(game)
    go('camp:brake')
    painted('.cp-interior')
    go('camp:bed:lay','yes','camp:head:front')
    painted('.cp-interior')
    shot(page,'flat-berth')
    page.set_viewport_size({'width':320,'height':568})
    game.layout()
    go('sleep:rough:480','yes')
    assert not data().get('campShift')
    page.set_viewport_size({'width':1280,'height':800})
    if game.button('close').count():
        go('close')
    go('atlas','nav:area:1')
    game.button('travel:1').click()
    game.drive()
    painted('.ra-arrive [data-street]')
    shot(page,'flat-street')
    assert not page.locator('.ra-arrive [data-street] button').count()
    game.close()
    print('关闭 WebGL 后，二维货厢、路边停车、过夜与到达街景可操作。', flush=True)


if __name__ == '__main__':
    web['check'](keyboard, touch, dock_rework, flat_fallback)
    print('货厢通过键盘、触屏、大字、减动、实装笼签、受阻返工、垫付交班和刷新检查。')
