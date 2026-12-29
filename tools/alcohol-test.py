from waterpost_play import visit
from pathlib import Path
from runpy import run_path

web = run_path(str(Path(__file__).with_name("web-test.py")))
Game, check, key = (web[name] for name in ("Game", "check", "save_key"))


def enter(game, action):
    game.button(action).focus()
    game.page.keyboard.press("Enter")
    game.layout()


def load(game, seed, hour, dose=0, urge=0, broke=False):
    game.page.evaluate("""([key,seed,hour,dose,urge,broke])=>{
        const money=broke ? {savings:0,months:0} : undefined
        const s=W.step(W.create(seed,'start',false,money),'leave').s
        Object.assign(s,{loc:2,t:Math.round(hour*W.H),lastRest:(Math.floor(hour)-10)*W.H,bed:'bag'})
        s.lastMeal=s.t
        if (dose) Object.assign(s.metabolism,{dose,ban:s.t+W.D,drinkAt:s.t})
        if (hour === 22) Object.assign(s.physio,{pressure:82,reserve:45})
        s.hydration.urge=urge
        if(!W.validSave(s))throw Error('无效的街区存档')
        localStorage.setItem(key,JSON.stringify(s))
    }""", [key,seed,hour,dose,urge,broke])
    game.reload()
    return game.data()


def test_street(browser, base, _work):
    game = Game(browser, base, 320, 568)
    page = game.page
    go = game.go
    page.set_default_timeout(6000)
    before = load(game, 2030, 12-83/3600, urge=96)
    go('nav:settings', 'large', 'close')
    enter(game, 'nav:quick:water')
    assert '尿' in page.locator('.sheet').inner_text()
    assert '¥2' in game.button('care:toilet').inner_text()
    enter(game, 'care:toilet')
    visit(game,enter)
    after = game.data()
    assert after['t'] - before['t'] == 300
    assert before['l']['cash'] - after['l']['cash'] == 200
    assert after['hydration']['urge'] == 0
    game.reload()
    assert game.data() == after
    page.locator('.feel-summary').click()
    go('nav:quick:water', 'care:water')
    visit(game,enter)
    page.locator('.feel-summary').click()
    go('nav:quick:water')
    ml = game.data()['hydration']['drinks']['ml']
    assert ml > 0 and f'{ml} mL' in page.locator('.sheet').inner_text()
    game.layout()
    before = load(game, 2030, 11, urge=97, broke=True)
    go('nav:area:2', 'care:toilet')
    assert game.data() == before
    game.layout()
    for seed, outcome in [(2,'dui'), (0,'crash'), (1,'door'), (5,'injury'), (4,None)]:
        before = load(game, seed, 18, dose=85)
        go('atlas', 'nav:area:3')
        enter(game, 'travel:3')
        prompt = page.locator('.confirm').inner_text()
        assert '喝酒不开车' in prompt and '85' not in prompt and '%' not in prompt
        go('no')
        assert game.data() == before
        enter(game, 'travel:3')
        enter(game, 'yes')
        result = game.data()
        if outcome in ('dui','crash'):
            assert result['mode'] == 'end' and result['ending'] == outcome
            assert not game.button('drive:on').count()
        else:
            assert result['journey'].get('impact') == outcome
            assert (result['door'] == 4) == (outcome == 'door')
            assert (result['workload']['hand'] >= 50) == (outcome == 'injury')
            game.reload()
            assert not game.button('drive:on').count()
            assert '喝过酒，先靠边' in page.locator('.dc-warning').inner_text()
            assert game.button('drive:stop').count()
            page.locator(".dc-shoulder summary").click()
            page.wait_for_selector(".dc-field .ra-film:not([inert])")
            game.drive(lambda action: enter(game, action))
            assert game.data()['loc'] == 3
    load(game, 31, 22, 85, 100)
    page.locator('.feel-summary').click()
    go('nav:quick:water', 'care:water')
    visit(game,enter)
    go('nav:rest', 'nav:rest:480')
    web['park'](game, 'sleep:park:480')
    go('yes')
    woke = game.data()
    assert woke['dream']['reason'] == 'urge' and 45 <= woke['dream']['minutes'] < 480
    assert 0 < woke['metabolism']['dose'] < 70
    game.reload()
    go('nav:rest')
    assert '被尿憋醒' in page.locator('.sheet').inner_text()
    enter(game, 'care:toilet')
    visit(game,enter)
    assert game.data()['hydration']['urge'] == 0
    game.close()
    print('公厕计费与余额不足、键盘饮水、五种酒驾结果与夜醒读档通过')


if __name__ == '__main__':
    check(test_street)
