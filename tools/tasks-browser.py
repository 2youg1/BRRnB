import functools
import http.server
import shutil
import sys
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright
from dock_play import finish_dock
from drive_play import finish_driving


class Local(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def center(element):
    bounds = element.bounding_box()
    return {'x': bounds['x'] + bounds['width']/2, 'y': bounds['y'] + bounds['height']/2}


def test(browser, url):
    pg = browser.new_page(viewport={'width': 320, 'height': 568}, has_touch=True, reduced_motion='reduce')
    pg.set_default_timeout(30000)
    errors = []
    pg.on('pageerror', lambda err: errors.append(str(err)))
    pg.goto(url)
    key = 'shangnanze.2030.game.2'

    def data():
        return pg.evaluate('key=>JSON.parse(localStorage[key])', key)

    pg.evaluate("""key=>{
      const s=W.step(W.create(2030,'easy'),'leave').s
      const j=W.orders(s).find(j=>j.from===s.loc&&j.count&&!j.pro)
      const reserved=W.step(s,'reserve',j.id)
      const loaded=W.step(reserved.s,'load')
      if(!loaded.s.dockShift||!W.validSave(loaded.s))throw Error('Invalid task')
      localStorage[key]=JSON.stringify(loaded.s)
      localStorage['shangnanze.2030.pref.1']=JSON.stringify({big:true,sound:false,still:true})
    }""", key)
    pg.reload()
    pg.locator('[data-go=continue]').first.click()
    finish_dock(pg, keyboard=True)
    pg.locator('[data-go=deliver]').first.click()
    assert data()['bench']['task']['station'] and data()['bench']['segments'] >= 3
    departed = data()
    assert not departed['bench']['cab']['done'] and not pg.locator('.jobsim').count()
    finish_driving(pg)
    pg.locator('.jobsim').wait_for()
    for w, h in [(568, 320), (667, 375), (844, 390), (320, 568)]:
        pg.set_viewport_size({'width': w, 'height': h})
        assert pg.locator('.stage.waybill .scroll').evaluate('e=>e.scrollTop===0')
        assert pg.locator('.jt-handle,.jt-pick').evaluate_all('''els=>els.length>1 && els.every(el=>{
          const {top,bottom,left,right}=el.getBoundingClientRect()
          return top>=0 && bottom<=innerHeight+1 && left>=0 && right<=innerWidth+1 &&
            el.contains(document.elementFromPoint((left+right)/2,(top+bottom)/2))
        })'''), (w,h)
    assert pg.evaluate("document.querySelector('.jobsim').getAnimations({subtree:true}).length===0")
    before = data()
    task = before['bench']['task']
    wrong = (task['answer'] + 1) % len(task['items'])
    handle = center(pg.locator('.jt-handle'))
    target = center(pg.locator('.jt-pick').nth(wrong))
    client = pg.context.new_cdp_session(pg)

    def touch(kind, points):
        client.send('Input.dispatchTouchEvent', {'type': 'touch' + kind, 'touchPoints': points})

    touch('Start', [handle])
    touch('Move', [target])
    touch('Cancel', [])
    assert data() == before
    touch('Start', [handle])
    touch('Move', [target])
    touch('End', [])
    pg.wait_for_function("key=>JSON.parse(localStorage[key]).bench.step>0", arg=key)
    state = data()
    assert state['bench']['step'] == 1 and state['bench']['misses'] == 1
    assert '15 分钟' in state['bench']['feedback']
    while state.get('bench'):
        finish_driving(pg)
        task = state['bench']['task']
        matches = pg.locator('.jobsim .jt-pick')
        assert matches.count() == len(task['items'])
        assert all(matches.nth(i).get_attribute('aria-label') for i in range(matches.count()))
        assert pg.evaluate("""()=>Array.from(document.querySelectorAll('.jobsim,.jt-pick,.jt-control')).every(
            el=>el.scrollWidth<=el.clientWidth+1)""")
        matches.first.focus()
        for _ in range(task['answer']):
            pg.keyboard.press('ArrowRight')
        assert pg.evaluate("document.activeElement.dataset.go") == 'task:' + str(task['answer'])
        pg.keyboard.press('Enter')
        assert not errors, errors
        updated = data()
        assert updated['t'] > state['t']
        state = updated
    finish_dock(pg, keyboard=True)
    state = data()
    assert not state['loaded'] and state['loc'] == before['job']['to']
    assert state['workMinutes'] - departed['workMinutes'] == departed['bench']['duration'] + 15
    pg.close()
    print('Touch cancel, touch release, retry, keyboard and delivery passed at 320 × 568.')


if __name__ == '__main__':
    folder = Path(sys.argv[1]) if sys.argv[1:] else Path(__file__).resolve().parents[1] / 'dist' / 'web'
    handler = functools.partial(Local, directory=str(folder))
    with http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as pw:
                browser = pw.chromium.launch(executable_path=shutil.which('chromium'), args=['--no-sandbox'])
                test(browser, 'http://127.0.0.1:' + str(server.server_port) + '/')
                browser.close()
        finally:
            server.shutdown()
