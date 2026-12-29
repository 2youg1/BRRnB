from pathlib import Path
import runpy
import re

web = runpy.run_path(str(Path(__file__).with_name('web-test.py')))
key = web['save_key']


def load(game, zone=0, day=1, minute=600, big=False, reports=False):
    page = game.page
    page.set_default_timeout(12000)
    page.evaluate("""([key,loc,day,minute,big,reports])=>{
        const s=W.step(W.create(2030),'leave').s
        const t=(day-1)*W.D+minute*60
        Object.assign(s,{loc,t,lastRest:t,lastMeal:t,schedule:[],pressureTable:[]})
        if(reports)s.reports={13:{day:day-1,until:day+3,strikes:1,checked:false},
            0:{day,until:day+4,strikes:1,checked:false}}
        Supply.tick(s)
        if(!W.validSave(s))throw Error('窗口测试存档无效')
        localStorage.setItem(key,JSON.stringify(s))
        localStorage.setItem('shangnanze.2030.pref.1', JSON.stringify({big,still:big,sound:!big}))
    }""", [key, zone, day, minute, big, reports])
    game.reload()


def shot(game, name):
    p = game.page
    p.mouse.move(1, 1)
    p.wait_for_timeout(360)
    game.layout()
    assert p.locator('#panels > .stage.post').bounding_box() == dict(x=0, y=0, **p.viewport_size)
    assert not p.locator('#world').is_visible()
    cut = p.evaluate("""()=>[...document.querySelectorAll('.pt-print span,.pt-head button,.pt-head span,.pt-voice')]
        .filter(e=>{
            const r=e.getBoundingClientRect()
            return r.left<-1||r.top<-1||r.right>innerWidth+1||r.bottom>innerHeight+1
        }).map(e=>e.innerText)""")
    assert not cut, (name, cut)
    assert p.evaluate("key=>W.validSave(JSON.parse(localStorage.getItem(key)))", key)
    p.screenshot(path=web["root"] / "local" / ("post-" + name + ".png"))
    print(name, p.locator(".pt-voice").inner_text(), flush=True)


def centre(target):
    r = target.bounding_box()
    return (r["x"] + r["width"] / 2, r["y"] + r["height"] / 2)


def point(game, label):
    return game.page.get_by_role("button", name=label, exact=True)


def desktop(browser, url, _):
    g = web['Game'](browser, url, 1280, 720, sound=True)
    p, go = g.page, g.go
    load(g)
    go('nav:area:0', 'nav:post')
    shot(g, 'street')
    go('postview:talk')
    assert '工牌' in p.locator('.pt-voice').inner_text()
    go('post:pick:book-0')
    shot(g, 'badge')
    go('escape')
    assert not p.locator('#world').is_visible()
    go('back')
    p.locator('[data-move=slip]').drag_to(g.button('post:queue'))
    shot(g, 'roll')
    before = g.data()
    assert before['postShift']['stage'] == 'bench'
    g.reload()
    assert g.data() == before
    item = point(g, '拉联单 北岸工业园 №979')
    item.click()
    point(g, '调日期轮 11月13日').click()
    before = g.data()
    a = centre(g.button('postview:stamp'))
    b = centre(g.button('postview:ring'))
    p.mouse.move(*a)
    p.mouse.down()
    p.mouse.move(*b, steps=5)
    web['freeze_and_return'](p)
    p.mouse.up()
    assert g.data() == before
    p.mouse.move(*a)
    p.mouse.down()
    p.mouse.move(2, 2, steps=3)
    p.mouse.up()
    assert g.data() == before
    g.button('postview:stamp').drag_to(g.button('postview:ring'))
    shot(g, 'signed')
    assert g.data()['postShift']['stage'] == 'signed'
    box = g.button('post:tear').bounding_box()
    p.mouse.move(box['x'] + 39, box['y'] + 16)
    p.mouse.down()
    p.mouse.move(box['x'] + 36, box['y'] + 270, steps=8)
    p.mouse.up()
    shot(g, 'stub')
    result = g.data()
    assert result['t'] == 37500
    assert result['access']['placement'] == dict(zone=0, day=2, fee=20)
    assert result['l']['cash'] == before['l']['cash']
    g.reload()
    assert g.data() == result
    go('post:leave')
    assert 'postShift' not in g.data()
    go('nav:post')
    assert '量规复检员' in p.locator('.pt-room').inner_text()
    go('close')
    assert not p.locator('.pt-room').count()
    g.close()


def read_form(g):
    rows = g.page.locator(".pt-print.pt-black").all_inner_texts()
    lines = rows[0].splitlines()
    day = re.search(r'(报到日|用至|退件日) (\d+)/(\d+)', g.page.locator('.pt-room').inner_text())
    assert day
    date = day[2] + '月' + day[3] + '日'
    return lines, date


def mobile(browser, url, _):
    g = web['Game'](browser, url, 320, 600, touch=True)
    p = g.page
    load(g, zone=4, day=17, minute=720, big=True)
    g.go('nav:area:4', 'nav:dispatch', 'nav:post')
    shot(g, 'small')
    assert not p.locator('.pt-room').evaluate('e=>e.getAnimations({subtree:true}).length')
    g.button('post:pick:mail').tap()
    g.button('post:queue').tap()
    shot(g, 'old')
    before = g.data()
    g.button('post:piece:1').tap()
    assert g.data() == before
    g.button('post:lift').tap()
    shot(g, 'lift')
    lines, date = read_form(g)
    sticker = point(g, '贴箱签 ' + ' '.join(lines))
    a = centre(sticker)
    b = centre(g.button('postview:address'))
    client = p.context.new_cdp_session(p)
    for name, xy in [('Start', a), ('Move', b), ('End', None)]:
        client.send('Input.dispatchTouchEvent', dict(type='touch'+name,
                    touchPoints=[dict(x=xy[0], y=xy[1], id=3)] if xy else []))
    assert g.data()['postShift']['choice'] >= 0
    point(g, '调日期轮 ' + date).tap()
    assert g.data()['postShift']['day'] >= 0
    g.button('postview:stamp').tap()
    p.locator('.pt-hit[data-go^="post:stamp:"]').tap()
    assert g.data()['postShift']['stage'] == 'signed'
    shot(g, 'mail')
    g.button('post:tear').tap()
    shot(g, 'address')
    s = g.data()
    assert s['l']['cash'] == before['l']['cash'] - 3500
    assert s['access']['addressUntil'] == 37
    assert s['t'] == before['t'] + 53 * 60
    g.button('post:back').tap()
    assert g.data()['l'] == s['l']
    g.close()


def keyboard(browser, url, _):
    g = web['Game'](browser, url, 1024, 768)
    p = g.page
    load(g, zone=8, day=17, minute=598, big=True, reports=True)
    g.go('nav:area:8', 'nav:post')
    g.button('post:pick:audit-0').press('Enter')
    g.button('post:pick:audit-13').press('Enter')
    g.button('post:queue').press('Enter')
    shot(g, 'audit')
    lines, date = read_form(g)
    label = '套框查底簿 ' + lines[0] + ' ' + date.replace('月', '/')[:-1]
    point(g, label).press('Enter')
    g.button('post:wheel:1').press('ArrowRight')
    bad = next(n for n in p.locator('[data-move=wheel]').all() if date not in n.get_attribute('aria-label'))
    bad.press('Enter')
    g.button('postview:stamp').press('Enter')
    p.keyboard.press('Enter')
    shot(g, 'mistake')
    assert g.data()['postShift']['misses'] == 1
    point(g, '调日期轮 ' + date).press('Enter')
    g.button('postview:stamp').press('Enter')
    p.keyboard.press('Enter')
    g.button('post:tear').press('Enter')
    assert g.data()['reports']['13']['checked']
    g.button('post:leave').press('Enter')
    g.close()


if __name__ == '__main__':
    web['check'](desktop, mobile, keyboard, history=True)
