import functools
import http.server
import shutil
import sys
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright
from outpatient_play import finish

folder = Path(sys.argv[1]) if sys.argv[1:] else Path(__file__).resolve().parents[1] / 'dist' / 'web'


class Local(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def exercise(browser, base):
    page = browser.new_page(viewport={'width': 320, 'height': 640}, reduced_motion='reduce')
    page.set_default_timeout(15000)
    page.set_default_navigation_timeout(60000)
    errors = []
    page.on('pageerror', lambda e: errors.append(e.stack or str(e)))
    page.goto(base)
    key = 'shangnanze.2030.game.2'

    def data():
        return page.evaluate('key=>JSON.parse(localStorage[key])', key)

    def unit(k):
        return page.locator('button:not([inert] *)[data-go="'+k+'"]').first

    def go(*commands):
        for command in commands:
            unit(command).click()
            assert not errors, errors

    def fits():
        assert page.locator('.ck-file').count() == 1
        assert not errors, errors
        bad = page.evaluate("""()=>{
          const nodes=document.querySelectorAll('.sheet,.sheet .scroll,.ck-file,.ck-file button,.ck-file section,.ck-file summary,.ck-ident,.ck-plot,.ck-reading,.ck-request')
          return [...nodes].filter(el=>el.clientWidth>0&&el.scrollWidth>el.clientWidth+2).map(el=>[el.className,el.clientWidth,el.scrollWidth])
        }""")
        assert not bad, bad
        text = page.locator('.ck-file').inner_text()
        assert all(value not in text for value in ('NaN', 'undefined', 'Infinity'))
        assert page.locator('.ck-file button:not(:disabled),.ck-file summary').evaluate_all('els=>els.every(el=>!el.offsetHeight||el.offsetHeight>=44)')

    def enter():
        page.reload()
        go('continue', 'nav:items', 'nav:care', 'nav:checkup')
        fits()

    def seed(loc, mode='empty', big=True, still=True):
        page.evaluate("""([key,loc,mode,big,still])=>{
          let s=W.step(W.create(2036,'easy'),'leave').s
          if(mode==='burn'){
            s=W.create(2030)
            for(const args of [['take','heat'],['leave'],['heatkit','buy','bottle'],['heatkit','fill','shop'],['heatkit','patch','wear'],['wait',180],['wait',60]]){
              const r=W.step(s,...args)
              if(r.error)throw Error(r.error)
              s=r.s
            }
            if(!LocalHeat.wound(s)?.blister)throw Error('Missing burn')
          }
          s.loc=loc
          if(mode==='history') s.loc=19
          if(mode==='paused'){
            s.t=Benefits.status(s).next+10*W.H
            s.lastMeal=s.lastRest=s.t
            Supply.tick(s)
          }
          if(mode==='symptoms'){
            s.conditioning={at:s.t,from:s.t,runs:[],motion:49,loss:.48,pressure:116,gly:4.94,a1c:5.24,ldl:2.52,tg:1.07,last:-1,difficulty:0,complaint:0}
          }
          if(!W.validSave(s))throw Error('Invalid save')
          localStorage[key]=JSON.stringify(s)
          localStorage['shangnanze.2030.pref.1']=JSON.stringify({sound:false,still,big})
        }""", [key,loc,mode,big,still])
        enter()
        if mode=='history':
            for _ in range(2):
                charge('take')
            page.evaluate('''([key,loc])=>{
              const s=JSON.parse(localStorage[key])
              s.loc=loc
              s.p.charge=0
              if(!W.validSave(s))throw Error('Invalid history')
              localStorage[key]=JSON.stringify(s)
            }''',[key,loc])
            enter()

    def charge(action):
        before = data()
        quote = page.evaluate('([key,a])=>Clinic.quote(JSON.parse(localStorage[key]),a)', [key, action])
        button = unit('checkup:'+action)
        assert button.is_enabled() and not quote['issue'], quote
        assert '¥'+str(quote['price']) in button.inner_text()
        button.click()
        assert data()['l'] == before['l'] and data()['t'] == before['t']
        finish(page,action)
        after = data()
        assert after['l']['cash'] == before['l']['cash'] - 100 * quote['price']
        assert after['t'] == before['t'] + 60 * quote['min']
        assert page.locator('.sheet .scroll').evaluate('el=>el.scrollTop') == 0
        fits()
        return after

    def amend(action, item):
        before = data()
        cmd = 'checkup:'+action+':'+item
        button = unit(cmd)
        assert button.get_attribute('aria-pressed') == ('true' if action == 'drop' else 'false')
        button.press('Enter')
        opposite = 'checkup:'+('add' if action == 'drop' else 'drop')+':'+item
        assert page.evaluate('()=>document.activeElement?.dataset.go') == opposite
        assert data()['l'] == before['l'] and data()['t'] == before['t']
        fits()

    for loc in [0, 9, 19, 3]:
        seed(loc, 'burn')
        assert '起了水疱' in page.locator('.ck-file').inner_text()
        if loc == 0:
            assert not unit('checkup:burn').count()
            assert page.locator('.ck-directory .ck-destination').count() == 3
        else:
            after = charge('burn')
            assert after['localHeat']['wound']['seen'] == after['t']
            assert not unit('checkup:burn').count()
            assert '已处理' in page.locator('.ck-file').inner_text()
            enter()
            assert data() == after
    seed(0, 'history')
    before = data()
    assert before['p']['charge'] == 0
    assert unit('checkup:take').count() == 0
    assert page.locator('.ck-trend').count() == 5
    assert page.locator('.ck-line.ck-lower circle').count() == 2
    first, last = page.locator('[data-metric=bp] .ck-plot time').all_text_contents()
    assert ':' in first and first != last
    assert page.locator('.ck-old').count() == 1
    assert page.locator('.ck-directory .ck-destination').count() == 3
    for row in page.locator('.ck-history summary').all():
        row.press('Enter')
        assert row.evaluate('e=>e.parentNode.open')
        fits()
    assert page.locator('[data-metric=glucose] .ck-values div small').count() == 2
    assert data() == before
    seed(9, 'paused')
    assert unit('checkup:take').is_disabled() and unit('checkup:visit').is_disabled()
    assert unit('nav:benefits').count() and unit('nav:area:3').count()
    assert '专项扣除' in page.locator('.ck-file').inner_text()
    seed(3, 'symptoms')
    charge('visit')
    assert page.locator('.ck-choice').count() == 5
    assert '这袋米' in page.locator('.ck-complaint').inner_text()
    amend('drop','ldl')
    amend('add','ldl')
    for item in ['ldl','tg','a1c']:
        amend('drop',item)
    lab = charge('lab')
    assert page.locator('.ck-fresh .ck-reading').count() == 2
    assert page.locator('.ck-fresh .ck-stamp').evaluate('el=>getComputedStyle(el).animationName') == 'none'
    assert '一次读数不能确诊' in page.locator('.ck-disclaimer').inner_text()
    assert 'ldl' not in lab['clinic']['reports'][0]
    assert unit('checkup:fill').count() == 0
    charge('review')
    assert page.locator('.ck-choice').count() == 3
    assert '柜台日用品' in page.locator('.ck-order').inner_text()
    for item in ['other','bag','core']:
        amend('drop',item)
    assert unit('checkup:fill').is_disabled()
    amend('add','core')
    assert '¥66' in unit('checkup:fill').inner_text()
    got = charge('fill')
    assert got['clinic']['pickup']['drugs'] == ['core']
    assert got['clinic']['care']['recovery']['t'] == got['t']
    assert '¥66' in page.locator('.ck-receipt').inner_text()
    assert '防潮袋' not in page.locator('.ck-receipt').inner_text()
    enter()
    assert data() == got
    charge('visit')
    assert '上次' in unit('checkup:drop:bp').inner_text()
    before = data()
    go('checkup:cancel')
    assert not data()['clinic']['order'] and before['t'] == data()['t']
    assert before['clinic']['reports'] == data()['clinic']['reports']
    page.set_viewport_size({'width': 1280, 'height': 800})
    page.emulate_media(reduced_motion='no-preference')
    seed(9, big=False, still=False)
    charge('take')
    assert page.locator('.ck-fresh .ck-stamp').evaluate('el=>getComputedStyle(el).animationName') == 'ck-seal'
    assert page.locator('.ck-reading').count() == 5
    page.locator('.ck-fresh').evaluate('el=>Promise.all(el.getAnimations({subtree:true}).map(a=>a.finished))')
    fits()
    charge('visit')
    assert page.locator('.ck-choice[aria-pressed=false]').count() == 5
    assert '不加检查' in unit('checkup:review').inner_text()
    charge('review')
    assert len(data()['clinic']['reports']) == 1
    page.evaluate("""key=>{
      const result=W.step(JSON.parse(localStorage[key]),'aiPlan','c')
      if(result.error||!W.validSave(result.s))throw Error(result.error||'Invalid subscription')
      localStorage[key]=JSON.stringify(result.s)
    }""", key)
    page.reload()
    go('continue', 'nav:phone', 'nav:assistant')
    before = data()
    page.locator('.qd-topic', has_text='体检').click()
    assert data() == before
    page.locator('.qd-compose input').press('Enter')
    last = data()['chats']['c'][-1]
    assert not last['chat']
    assert str(before['clinic']['reports'][0]['sbp'])+' / ' in last['answer']
    assert data()['clinic'] == before['clinic']
    go('nav:checkup')
    fits()
    assert len(data()['clinic']['reports']) == 1
    assert not errors, errors
    page.close()
    print('Clinic receipts, paper history, keyboard, reduced motion, no phone power and 320/1280px passed.')


if __name__ == '__main__':
    handler = functools.partial(Local, directory=str(folder))
    with http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as pw:
                browser = pw.chromium.launch(executable_path=shutil.which('chromium'), args=['--no-sandbox'])
                exercise(browser, 'http://127.0.0.1:'+str(server.server_port)+'/')
                browser.close()
        finally:
            server.shutdown()
