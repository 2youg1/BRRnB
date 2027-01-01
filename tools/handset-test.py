import functools
import http.server
import shutil
import sys
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright

folder = Path(sys.argv[1]) if sys.argv[1:] else Path(__file__).resolve().parents[1] / 'dist' / 'web'


class Local(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def exercise(browser, base):
    page = browser.new_page(viewport={'width': 390, 'height': 844}, reduced_motion='reduce')
    page.set_default_timeout(15000)
    errors = []
    page.on('pageerror', lambda err: errors.append(err.stack or str(err)))
    page.goto(base)
    key = 'shangnanze.2030.game.2'

    def data():
        return page.evaluate('key=>JSON.parse(localStorage[key])', key)

    def unit(k):
        return page.locator('button:not([inert] *)[data-go="'+k+'"]').first

    def go(*keys):
        for k in keys:
            unit(k).click()
        assert not errors, errors

    def seed(tier, cold_charge=None):
        page.evaluate("""([tier,charge,key])=>{
          let s=W.step(W.create(2030,'easy'),'leave').s
          if(tier)for (const name of Object.keys(W.apps)) {
            const r=W.step(s,'subscribe',name,tier)
            if(r.error)throw Error(r.error)
            s=r.s
          }
          if(tier>=2) {
            const id=tier===3?'v03':'v10'
            Provisions.receive(s,Provisions.item(id),1)
            const r=W.step(s,'ration',id,'eat')
            if(r.error)throw Error(r.error)
            s=r.s
          }
          if(charge!=null){
            s.p.charge=charge
            s.handset={at:s.t,temp:-13}
            if(W.power(s).usable||W.power(s).locked!==charge)throw Error('Bad cold battery fixture')
          }
          if(!W.validSave(s))throw Error('Invalid save')
          localStorage[key]=JSON.stringify(s)
          localStorage['shangnanze.2030.pref.1']=JSON.stringify({sound:false,still:true,big:tier===3})
        }""", [tier, cold_charge, key])
        page.reload()
        go('continue', 'nav:phone')

    def fits(panel='handset'):
        assert page.locator('.sheet.'+panel).count() == 1
        assert not page.evaluate("""()=>{
          const els=document.querySelectorAll('.handset,.handset .scroll,.hs-view,.hs-dock,.hs-filter,.hs-plan,.handset .wx-stats,.handset .gauge,.compare,.air-report,.uDelta,.uRead,.sheet.diet,.diet .scroll,.mc-table,.mc-key,.mc-note,.mc-numeric,.mc-advice')
          return Array.from(els).some(el=>el.clientWidth+2<el.scrollWidth)
        }"""), page.locator('.scroll').inner_text()[:600]
        assert not errors, errors

    seed(0)
    assert page.locator('.hs-paid0').count() == 6
    assert page.locator('.hs-status.hs-tier0').count() == 1
    assert page.locator('.hs-launch > small').all_text_contents() == ['招工','购物','身体','资讯','娱乐','金融']
    assert page.locator('.hs-dock').evaluate("el=>el.getBoundingClientRect().bottom <= el.closest('.scroll').getBoundingClientRect().bottom + 1")
    assert page.locator('.hs-home button').evaluate_all("els=>els.every(el=>el.offsetWidth>=48&&el.offsetHeight>=48)")
    before = data()
    go('app:jobs')
    week = unit('sub:jobs:1').inner_text()
    unit('term:jobs:7').press('ArrowRight')
    assert unit('term:jobs:30').evaluate("el=>el===document.activeElement && el.matches('[aria-pressed=true]')")
    month = unit('sub:jobs:1').inner_text()
    assert week != month
    unit('term:jobs:30').drag_to(unit('term:jobs:90'))
    assert unit('term:jobs:90').get_attribute('aria-pressed') == 'true'
    assert unit('sub:jobs:1').inner_text() not in (week, month)
    go('term:jobs:7')
    assert unit('sub:jobs:1').inner_text() == week
    go('sub:jobs:1', 'no')
    assert before == data()
    assert page.locator('.hs-plan').count() == 3
    go('sub:jobs:1', 'yes')
    initial = data()['subs']['jobs']['until']
    go('sub:jobs:2', 'yes', 'sub:jobs:3', 'yes')
    assert data()['subs']['jobs'] == {'tier': 3, 'until': initial}
    go('phoneHome')
    assert page.locator('.hs-paid3').count() == 1 and page.locator('.hs-paid0').count() == 5
    go('app:jobs')
    assert page.locator('.hs-status.hs-tier3').count() == 1
    go('phoneHome','app:body')
    assert page.locator('.hs-status.hs-tier0').count() == 1
    go('phoneHome','nav:plans')
    fits()
    for tier in (1, 2, 3):
        page.set_viewport_size({'width': 320 if tier == 3 else 390, 'height': 568 if tier == 3 else 844})
        seed(tier)
        fits()
        assert page.locator('.hs-paid'+str(tier)).count() == 6
        for k in ('jobs','shop','fun','bank','body','info'):
            go('app:'+k)
            fits()
            assert page.locator('.hs-view.hs-tier'+str(tier)).count() == 1
            assert page.locator('.hs-status.hs-tier'+str(tier)).count() == 1
            assert page.locator('.hs-brand').evaluate('el=>el.offsetHeight>=44')
            before = data()
            if k == 'jobs':
                total = page.locator('.hs-consign').count()
                for mode in ('near', 'cash'):
                    tab = page.locator('[data-hs-filter='+mode+']')
                    tab.press('Enter')
                    assert tab.get_attribute('aria-pressed') == 'true'
                    assert page.locator('.hs-consign:visible:not(.hs-'+mode+')').count() == 0
                    assert page.locator('.hs-consign:visible').count() == page.locator('.hs-consign.hs-'+mode).count()
                page.locator('[data-hs-filter=all]').click()
                assert page.locator('.hs-consign:visible').count() == total
            if k == 'fun':
                assert bool(unit('listen:film').count()) == (tier >= 2)
            horizon = {'jobs': [[], [2], [7]], 'info': [[], [7], [14, 7]], 'bank': [[], [], [7]]}
            if k in horizon:
                assert page.locator('.hs-chart input').evaluate_all('xs=>xs.map(x=>Number(x.max)+1)') == horizon[k][tier - 1]
            if k == 'shop':
                assert page.locator('.hs-report').count() == (0, 2, 5)[tier - 1]
            if k == 'body':
                assert page.locator('.hs-report').count() == tier - 1
            for slide in page.locator('.hs-chart input').all():
                slide.press('End')
                if k == 'info':
                    assert '预报' in slide.get_attribute('aria-valuetext') and '～' in slide.get_attribute('aria-valuetext')
                assert slide.input_value() == slide.get_attribute('max')
                assert slide.evaluate("el=>el.getAttribute('aria-valuetext')===el.closest('.hs-plot').querySelector('output').textContent")
            if k == 'body':
                fields = page.evaluate("""([key,tier])=>W.measurements(JSON.parse(localStorage[key]),tier).map(r=>r.name)""", [key,tier])
                assert len(fields) == (7 if tier == 1 else 37)
                for name in ('游离糖', '饱和脂肪', '钠负荷', '钾摄入', '铁摄入'):
                    assert (name in fields) == (tier >= 2)
                assert '身体量表 · '+str(len(fields))+' 项' in page.locator('.hs-body-summary').inner_text()
                before = data()
                go('nav:diet:body')
                fits('diet')
                assert page.locator('.mc-journal').count() == int(tier == 1)
                assert page.locator('.mc-key').count() == (0 if tier == 1 else 13)
                if tier >= 2:
                    today = page.evaluate("key=>Metabolism.chart(JSON.parse(localStorage[key])).at(-1)", key)
                    assert page.locator('.mc-numeric strong').inner_text().replace(',', '') == str(today['kcal'])
                    assert page.locator('.mc-advice').count() == int(tier == 3)
                    assert page.locator('button.mc-key').count() == (13 if tier == 3 else 0)
                    assert page.locator('.mc-key span').all_text_contents()[-4:] == ['总水分', '满意度', '游离糖', '饱和脂肪']
                    assert '含食物水分' in page.locator('.mc-hydration').inner_text()
                    assert '营养估算' in page.locator('.mc-choice time').inner_text()
                    assert not page.locator('.mc-key').nth(10).inner_text().strip().endswith('分')
                    assert '/ 100' not in page.locator('.mc-now').inner_text()
                    assert page.locator('.mc-key b').all_text_contents()[-2:] == [str(today['freeSugar']), str(today['saturatedFat'])]
                    if tier == 2:
                        assert today['freeSugar'] > 0 and today['saturatedFat'] > 0
                if tier == 3:
                    assert today['water'] == 500 and today['tasted'] == 0 and today['portions'] == 1
                    page.locator('[data-mc="key:protein"]').press('Enter')
                    assert page.locator('.mc-state b').inner_text().startswith('蛋白平衡')
                    page.locator('[data-mc="key:protein"]').press('ArrowDown')
                    assert page.locator('[data-mc="key:vitamin"]').get_attribute('aria-pressed') == 'true'
                    page.locator('[data-mc="key:taste"]').click()
                    assert page.locator('.mc-numeric strong').inner_text() == '—'
                    page.locator('[data-mc="key:taste"]').press('ArrowDown')
                    assert page.locator('[data-mc="key:saturatedFat"]').get_attribute('aria-pressed') == 'true'
                    for field, name, hint in (('potassium', '钾摄入', '蔬果'), ('iron', '铁摄入', '吸收'), ('saturatedFat', '饱和脂肪', '脂肪总量'), ('freeSugar', '游离糖', '果汁'), ('water', '口渴', '食物本身')):
                        page.locator('[data-mc="key:'+field+'"]').click()
                        assert page.locator('.mc-state b').inner_text().startswith(name)
                        assert hint in page.locator('.mc-note').inner_text()
                        assert float(page.locator('.mc-numeric strong').inner_text().replace(',', '')) == today[field]
                        fits('diet')
                assert data() == before
                go('back')
                go('nav:vitals:body')
                fits()
                assert page.locator('.vitals > .gauge > button > span:first-child').all_text_contents()[:len(fields)] == fields
                assert page.locator('.compare').count() == int(tier == 3)
                assert '/ 100' not in page.locator('.vitals').inner_text()
                if tier >= 2:
                    assert '°C' in page.locator('.vitals').inner_text()
                    assert not page.locator('.gauge .bands[aria-label]').count()
                if tier == 3:
                    page.locator('.uDelta button').nth(1).click()
                    assert page.locator('.uRead b').inner_text().startswith('困意')
                    page.locator('.uSegments button').nth(2).press('Enter')
                    cursor = page.locator('[aria-label="身体记录时点"]')
                    cursor.press('Home')
                    assert cursor.get_attribute('min') == cursor.input_value()
                    assert int(cursor.input_value()) < before['t']
                    cursor.press('End')
                    assert int(cursor.input_value()) == before['t']
                    assert page.locator('.uRead b').inner_text().startswith('寒意')
            if k == 'info':
                go('nav:weather:info')
                fits()
                assert page.locator('.air-report').count() == int(tier == 3)
                if tier == 3:
                    assert page.locator('.air-report tbody tr').count() == 2
                    assert '试睡' not in page.locator('.air-report').inner_text()
                if tier >= 2:
                    page.locator('.wx-quick button').first.click()
                    page.locator('.wx-track input').press('End')
                    assert ('回看' if tier == 2 else '预报') in page.locator('.wx-when').inner_text()
                    slider = page.locator('.wx-track input')
                    if tier == 3:
                        assert '发布' in page.locator('.wx-issue').inner_text()
                        assert '～' in page.locator('.wx-temp').inner_text()
                        assert '预报范围' in slider.get_attribute('aria-valuetext')
                        for button in page.locator('.wx-switch button').all():
                            button.click()
                            assert page.locator('.wx-band').count() >= 1
                            assert '预报范围' in slider.get_attribute('aria-valuetext')
                            fits()
                    else:
                        assert not page.locator('.wx-issue,.wx-band').count()
                        assert '回看' in slider.get_attribute('aria-valuetext')
                    slider.press('Home')
                    assert '实况' in page.locator('.wx-when').inner_text()
                    assert '～' not in page.locator('.wx-temp').inner_text()
            assert before == data()
            go('phoneHome')
        go('nav:battery')
        fits()
    dark = []
    for charge in [0, 50]:
        seed(0, charge)
        fits()
        assert page.locator('.hs-dead').count() == 1
        assert unit('warm').count()
        phone = page.locator('.sheet.handset').inner_html()
        go('nav:battery')
        fits()
        station = page.locator('.sheet.handset').inner_html()
        for text in [phone, station]:
            assert not any(k in text for k in ['hs-cell', 'hs-signal', 'hs-life', 'hs-power-top', 'mAh', '电池已经用尽'])
        assert unit('charge:80').count() and unit('charge:100').count()
        assert unit('nav:wallet').count() and unit('warm').count()
        dark.append((phone, station))
        before = data()
        unit('warm').press('Enter')
        assert data()['t'] == before['t'] + 1200 and data()['l']['cash'] == before['l']['cash']
        assert bool(page.locator('.hs-life').count()) == bool(charge)
        if charge:
            assert 'mAh' in page.locator('.hs-battery').inner_text()
            assert '暖意能留到' not in page.locator('.hs-battery').inner_text()
        else:
            go('nav:wallet')
            assert unit('wallet:boost').count()
    assert dark[0] == dark[1]
    price = page.evaluate("""key=>{
      let s
      for(let seed=1;seed<=256;seed++){
        const candidate=W.create(seed,'easy')
        if(!candidate.pressureTable.some(e=>e.key==='tariff'))continue
        s=W.step(candidate,'leave').s
        break
      }
      if(!s)throw Error('No tariff case in sampled seeds')
      s.t=s.pressureTable.find(e=>e.key==='tariff').at
      if(!W.validSave(s))throw Error('Invalid tariff case')
      localStorage[key]=JSON.stringify(s)
      return W.planPrice(s,'jobs',1)
    }""", key)
    page.reload()
    go('continue', 'nav:phone', 'app:jobs')
    fits()
    assert '通道费' in page.locator('.hs-terms').inner_text()
    assert '订阅 ¥'+str(price) in unit('sub:jobs:1').inner_text()
    go('sub:jobs:1','yes','nav:plans')
    assert '¥'+str(price) in page.locator('.hs-subs').inner_text()
    page.close()
    print('Six apps, four levels, upgrade, declined charge, keyboard, charts, small screen and depleted battery passed.')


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
