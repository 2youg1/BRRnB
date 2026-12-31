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
    assert game.button('load').is_disabled()
    game.go('nav:cargo')


def inspect(game, name, capacity, preview=None):
    page = game.page
    game.layout()
    assert page.locator('.cg-bay').get_attribute('data-preview') == preview
    visible = page.locator('.cg-ticket:visible')
    assert visible.count() == 1
    if capacity is not None:
        assert '可直推 ' + str(capacity) + ' 笼' in visible.inner_text()
        assert bool(visible.locator('.cg-short').count()) == (capacity < 3)
    problems = page.locator('.cg-bay').evaluate("""el=>{
        const contents=el.querySelector('.cg-map')
        const {left,right}=contents.getBoundingClientRect()
        const invalid=[...el.querySelectorAll('button')].filter(b=>{
            if(!b.offsetWidth)return false
            const r=b.getBoundingClientRect()
            return r.width<42 || r.height<42 || r.left<left-2 || r.right>right+2 ||
                b.scrollWidth>b.clientWidth+1
        }).map(b=>[b.dataset.go,b.getBoundingClientRect().toJSON(),b.scrollWidth,b.clientWidth])
        if(/NaN|undefined|Infinity/.test(el.outerHTML))invalid.push('non-numeric')
        return invalid
    }""")
    assert not problems, (name, problems)
    if os.environ.get('CARGO_SHOTS'):
        path = Path(os.environ['CARGO_SHOTS'])
        path.mkdir(parents=True, exist_ok=True)
        page.mouse.move(2, 2)
        page.screenshot(path=path / ('cargo-' + name + '.png'))


def keyboard(browser, url, _work):
    game = web['Game'](browser, url, 1280, 800)
    page, hit, go = game.page, game.button, game.go
    prepare(game)
    before = game.data()
    inspect(game, 'blocked', 0)
    assert page.locator('.cg-map text:visible').text_content() == '60 cm'
    assert '80 cm' in page.locator('.cg-ticket:visible').inner_text()
    assert page.evaluate("""s=>{
        const snapshot=JSON.stringify(s)
        const result=W.step(s,'load')
        return !!result.error && !result.events.length && result.s===s && snapshot===JSON.stringify(s)
    }""", before)
    for _ in range(8):
        if page.evaluate("document.activeElement?.dataset.go") == 'cargo-try:bed':
            break
        page.keyboard.press('Tab')
    assert page.evaluate("document.activeElement?.dataset.go") == 'cargo-try:bed'
    page.keyboard.press('Enter')
    inspect(game, 'try-bed', 2, 'bed')
    assert page.evaluate("document.activeElement?.dataset.go") == 'move:bed'
    assert '共 3 笼' in hit('cargo-add:locker').inner_text()
    hit('cargo-add:locker').press('Enter')
    inspect(game, 'try-both', 3, 'both')
    assert game.data() == before
    page.keyboard.press('Escape')
    inspect(game, 'reset', 0)
    assert page.evaluate("document.activeElement?.dataset.go") == 'cargo-try:bed'
    go('cargo-icon:locker')
    inspect(game, 'try-locker', 1, 'locker')
    game.reload()
    assert game.data() == before
    page.keyboard.press('c')
    inspect(game, 'restored', 0)
    go('cargo-icon:bed', 'cargo-add:locker')
    hit('move:bed').press('Enter')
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
    assert not page.locator('.cg-move,.cg-target').count()
    assert page.locator('.cg-map .crate').count() == 3
    tags = page.evaluate('s=>Dock.manifest(s).plan.load.map(x=>String(x.number))', loaded)
    assert page.locator('.cg-map text').all_text_contents() == tags
    game.reload()
    assert game.data() == loaded
    go('nav:cargo')
    assert page.locator('.cg-map text').all_text_contents() == tags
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
    actual = page.locator('.cg-map .crate').evaluate_all("""items=>items.map(item=>{
        const pos=item.parentElement.transform.baseVal.getItem(0).matrix
        return [pos.e/12,pos.f/12]
    })""")
    assert actual == manual
    assert page.locator('.cg-map text').all_text_contents() == tags
    game.close()


def touch(browser, url, _work):
    game = web['Game'](browser, url, 320, 568, touch=True)
    page, hit = game.page, game.button
    page.emulate_media(reduced_motion='reduce')
    prepare(game, still=False, big=True)
    before = game.data()
    inspect(game, 'big', 0)
    hit('cargo-try:locker').tap()
    inspect(game, 'big-locker', 1, 'locker')
    hit('cargo-try:bed').tap()
    inspect(game, 'big-both', 3, 'both')
    hit('cargo-icon:locker').tap()
    inspect(game, 'big-bed', 2, 'bed')
    hit('cargo-clear').tap()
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
    assert '40 × 40' in page.locator('.cg-rack').inner_text()
    hit('cargo-try:bed').tap()
    hit('cargo-add:locker').tap()
    inspect(game, 'rack-both', 2, 'both')
    hit('move:locker').tap()
    hit('move:bed').tap()
    inspect(game, 'rack-ready', 2)
    game.go('nav:job', 'nav:dock')
    assert hit('load').is_disabled()
    page.emulate_media(reduced_motion='no-preference')
    prepare(game, still=False)
    animation = page.evaluate("""()=>{
        document.querySelector('[data-go="move:locker"]').click()
        return document.querySelector('.cg-map .locker').getAnimations().map(action=>action.effect.getKeyframes())
    }""")
    assert len(animation) == 1 and animation[0][0]['transform'] != animation[0][-1]['transform']
    page.wait_for_function("!document.querySelector('.cg-map .locker').getAnimations().length")
    assert game.data()['locker'] == 'front'
    game.close()


if __name__ == '__main__':
    web['check'](keyboard, touch)
    print('货厢通过键盘、触屏、大字、减动、无耗时试摆、货位实装、尾架受阻和刷新检查。')
