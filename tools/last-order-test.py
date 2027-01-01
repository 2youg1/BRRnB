import json
import os
import runpy
import subprocess
from pathlib import Path
from dock_play import finish_dock
from camp_play import reverse

web = runpy.run_path(str(Path(__file__).with_name('web-test.py')))


def prepare(game):
    raw = subprocess.check_output(['node', 'tools/last-order-service.ts'], cwd=web['root'])
    s = json.loads(raw)
    game.page.evaluate("""([key,s])=>{
        if(!W.validSave(s))throw Error('末单存档无效')
        localStorage.setItem(key, JSON.stringify(s))
    }""", [web['save_key'], s])
    game.reload()
    assert game.data() == s


def checkpoint(game, when, yuan, *, reload=False):
    s = game.data()
    assert game.page.evaluate('s=>W.validSave(s)', s)
    stamp = game.page.evaluate('t=>W.when(t)', s['t'])
    assert stamp == when, (stamp, when, s['history'][-1])
    assert s['l']['cash'] == yuan * 100, (when, s['l']['cash'], yuan)
    assert s['mode'] == 'city'
    if reload:
        game.reload()
        assert game.data() == s, when
    return s


def photo(game, name):
    game.layout()
    if os.environ.get('CARGO_SHOTS'):
        path = Path(os.environ['CARGO_SHOTS'])
        path.mkdir(parents=True, exist_ok=True)
        game.page.mouse.move(1, 1)
        game.page.screenshot(path=path / ('last-' + name + '.png'))


def phone(game, bed):
    page, hit = game.page, game.button
    page.emulate_media(reduced_motion='reduce')
    for width, height in [(320, 568), (568, 320)]:
        page.set_viewport_size(dict(width=width, height=height))
        page.evaluate("""localStorage['shangnanze.2030.pref.1']=JSON.stringify({big:true,sound:false,still:false})""")
        game.reload()
        assert page.locator('body.large').count() and not page.locator('.cp-live').count()
        assert game.data() == bed
        for selector in ['.cp-heater', '.cp-front', '.cp-rear', '.cp-lamp']:
            rect = page.locator(selector).bounding_box()
            assert rect['width'] >= 42 and rect['height'] >= 42, (selector, rect)
            assert rect['x'] >= 0 and rect['y'] + rect['height'] <= height, (selector, rect)
        hit('campview:heater').tap()
        assert page.locator('.cp-rocker').count() == 3
        assert page.locator('.cp-panel').evaluate("""panel=>{
            const rect = panel.getBoundingClientRect()
            return rect.left >= 0 && rect.right <= innerWidth && rect.bottom <= innerHeight &&
                [...panel.querySelectorAll('button')].every(b=>b.offsetHeight>=42 && b.scrollWidth<=b.clientWidth)
        }""")
        photo(game, 'dial-' + str(width))
        hit('campview:heater').tap()
        assert game.data() == bed
        hit('campview:heater').tap()
        hit('camp:heater:auto').tap()
        assert game.data()['retrofit']['mode'] == 'auto'
        hit('campview:heater').tap()
        hit('camp:heater:off').tap()
        assert game.data() == bed
    page.set_viewport_size(dict(width=1280, height=800))
    page.evaluate("""localStorage['shangnanze.2030.pref.1']=JSON.stringify({big:false,sound:false,still:true})""")
    game.reload()


def last_order(browser, url, _work):
    game = web['Game'](browser, url, 1280, 800, touch=True)
    page, hit, go = game.page, game.button, game.go
    prepare(game)
    go('nav:area:4', 'nav:order:4-move-4:local', 'reserve:4-move-4:local')
    order = checkpoint(game, '11月15日 18:02', 4699, reload=True)
    assert order['job']['count'] == 3 and order['job']['to'] == 2
    assert order['bed'] == 'bag' and order['locker'] == 'rear'
    go('nav:cargo', 'move:bed')
    folded = checkpoint(game, '11月15日 18:12', 4699)
    assert folded['bed'] == 'roll' and folded['locker'] == 'rear'
    go('move:locker')
    ready = checkpoint(game, '11月15日 18:22', 4699, reload=True)
    assert ready['locker'] == 'front' and not ready['loaded']
    go('nav:job', 'nav:dock', 'load', 'yes')
    assert game.data()['l']['cash'] == 467100
    finish_dock(page, keyboard=True)
    loaded = checkpoint(game, '11月15日 19:07', 4671, reload=True)
    assert loaded['loaded'] and loaded['job']['stow']
    assert page.evaluate("""s=>['bed','locker'].every(item=>{
        const before=JSON.stringify(s)
        const result=W.step(s,'move',item)
        return !!result.error && result.s===s && !result.events.length && before===JSON.stringify(s)
    })""", loaded)
    go('nav:cargo')
    assert page.locator('.cg-tags span').count() == 3
    assert not hit('move:bed').count() and not hit('move:locker').count()
    photo(game, 'loaded')
    go('close', 'nav:job', 'deliver')
    done = checkpoint(game, '11月15日 23:32', 4887, reload=True)
    assert done['loc'] == 2 and not done['job'] and not done['loaded']
    assert done['bed'] == 'roll' and done['locker'] == 'front'
    go('nav:rest', 'nav:rest:480', 'sleep:park:480')
    page.locator('.cp-bayrow[data-space="open"]').click()
    reverse(game)
    page.keyboard.press('p')
    parked = checkpoint(game, '11月15日 23:32', 4887)
    assert parked['campShift']['stage'] == 'cabin'
    assert hit('sleep:park:480').is_disabled()
    go('camp:bed:lay', 'yes', 'camp:head:rear')
    bed = checkpoint(game, '11月15日 23:42', 4887, reload=True)
    assert bed['bed'] == 'bag' and bed['campShift']['head'] == 'rear'
    assert bed['retrofit']['mode'] == 'off' and bed['retrofit']['power'] == 1260
    photo(game, 'bunk')
    phone(game, bed)
    for _ in range(8):
        if page.evaluate("document.activeElement?.dataset.go") == 'campview:heater':
            break
        page.keyboard.press('Tab')
    assert page.evaluate("document.activeElement?.dataset.go") == 'campview:heater'
    page.keyboard.press('Enter')
    assert hit('camp:heater:off').is_disabled()
    assert page.locator('.cp-panel samp').inner_text() == '70%'
    photo(game, 'switch')
    page.keyboard.press('Tab')
    assert page.evaluate("document.activeElement?.dataset.go") == 'camp:heater:night'
    page.keyboard.press('Enter')
    assert page.evaluate("document.activeElement?.dataset.go") == 'campview:heater'
    ready = checkpoint(game, '11月15日 23:42', 4887, reload=True)
    assert ready['campShift'] == bed['campShift']
    assert ready['retrofit'] == {**bed['retrofit'], 'mode': 'night'}
    assert not ready.get('heaterRun')
    assert hit('camp:head:rear').get_attribute('aria-pressed') == 'true'
    go('sleep:park:480', 'no')
    assert game.data() == ready
    go('sleep:park:480', 'yes')
    wake = checkpoint(game, '11月16日 08:47', 4851, reload=True)
    assert wake['dream'] == dict(at=wake['t'], kind='park', minutes=440, reason='noise'), wake['dream']
    assert wake['retrofit']['power'] == 715 and wake['retrofit']['lint'] == 545
    assert wake['heat'] == ready['heat'] == 0
    assert not wake.get('campShift') and not wake.get('heaterRun')
    assert wake['campBay']['spot'] == parked['campShift']['spot']
    charges = wake['l']['entries'][len(ready['l']['entries']):]
    assert [row['amount'] for row in charges if 'restBay' in row] == [-3600]
    go('nav:area:4', 'travel:4')
    morning = checkpoint(game, '11月16日 10:36', 4851, reload=True)
    assert morning['loc'] == 4 and morning['bed'] == 'bag'
    assert not morning.get('campBay') and not morning.get('journey')
    assert morning['retrofit']['power'] == wake['retrofit']['power']
    game.close()


if __name__ == '__main__':
    web['check'](last_order)
    print('末单通过正式开局、收床挪箱、装卸锁定、停泊供暖、中途醒来和次日出车回归。')
