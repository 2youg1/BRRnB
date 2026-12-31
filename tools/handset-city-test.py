from drive_play import finish_driving
from stove_play import steam
from pickup_play import finish_pickup
import functools
from retail_play import pick_product, finish_retail, retail_go
import http.server
import shutil
import sys
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright

folder = Path(sys.argv[1]) if sys.argv[1:] else Path(__file__).resolve().parents[1] / 'dist' / 'web'
key = 'shangnanze.2030.game.2'


class Local(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def check(browser, base):
    page = browser.new_page(viewport={'width': 1366, 'height': 850}, reduced_motion='reduce')
    errors = []
    page.on('pageerror', lambda err: errors.append(err.stack or str(err)))
    page.goto(base)
    page.wait_for_function('window.Gridline && window.Aisle && window.W')
    assert page.evaluate("""()=>{
      const drawings=Provisions.all.map(Aisle.art)
      return drawings.length===677&&new Set(drawings).size===drawings.length&&drawings.every(x=>x.startsWith('<svg')&&!/undefined|NaN/.test(x))&&
        Provisions.all.every(it=>Provisions.section(it).department&&Provisions.section(it).aisle)
    }""")

    def go(*routes):
        for action in routes:
            page.locator('[data-go="'+action+'"]:visible:not(:disabled):not(.veil)').first.click(timeout=6000)
            assert not errors, errors

    def shelf(action):
        page.locator('[data-al="'+action+'"]:visible:not(:disabled)').first.click(timeout=6000)
        assert not errors, errors

    def data():
        return page.evaluate('key=>JSON.parse(localStorage[key])', key)

    def store(tier):
        page.evaluate("""([key,tier])=>{
          let s=W.begin(2030,'easy')
          for(const a of [['opening','skip'],['take','tool'],['leave'],['opening','skip'],['subscribe','shop',tier],['subscribe','body',tier],['subscribe','info',tier]]){
            const result=W.step(s,...a)
            if(result.error)throw Error(result.error)
            s=result.s
          }
          if(!W.validSave(s))throw Error('Invalid fixture')
          localStorage[key]=JSON.stringify(s)
          localStorage['shangnanze.2030.pref.1']=JSON.stringify({sound:false,still:true,big:tier===2})
        }""", [key, tier])
        page.reload()
        go('continue')

    def buy(channel, n):
        quote = page.evaluate("""([key,channel])=>{
          const b=Aisle.basket()
          const s=JSON.parse(localStorage[key])
          return channel==='takeout'?Platform.basket(s,b.items,b.express):Grocer.basket(s,channel,b.items,b.coupon,b.express)
        }""", [key, channel])
        assert quote['count'] == n and not quote['reason'], quote['reason']
        before = data()
        page.get_by_label('自提柜门牌').fill('12')
        go('platform:takeout' if channel == 'takeout' else 'grocer:'+channel, 'yes')
        after = data()
        assert before['l']['cash']-after['l']['cash'] == quote['total']*100
        assert len(after['l']['entries']) == len(before['l']['entries'])+1
        assert page.evaluate("key=>W.validSave(JSON.parse(localStorage[key]))", key)
        if channel in ('online', 'takeout'):
            assert page.locator('.al-order-card').count() == 1
            order = after['platform']['orders'][0]
            assert order['total'] == order['merchant']+order['rider']+order['platform']
            assert order['commission'] == (order['subtotal']+2)//3
            assert order['deliveryCommission'] == (order['fee']+1)//2
            assert order['platform'] == order['commission']+order['deliveryCommission']-order['discount']
            assert page.locator('.al-transit').evaluate('node=>node.clientWidth>node.parentElement.clientWidth*.7')
            assert order['express'] == quote['express'] and order['due'] == quote['due']
            assert after['t'] < order['due']
            fits()
            delivery_controls()
            go('nav:time')
            while data()['t'] < order['due']:
                go('walk:block')
                finish_driving(page, go)
                page.wait_for_timeout(300)
            go('nav:aisle:orders')
            assert data()['t'] >= order['due']
            go('nav:pickup:'+str(order['id']))
            finish_pickup(go,order)
            assert not data()['platform']['orders']
            assert page.evaluate("key=>W.validSave(JSON.parse(localStorage[key]))", key)
        else:
            assert page.locator('.al-slip').is_visible() and '¥'+str(quote['total']) in page.locator('.al-slip').inner_text()
        assert page.locator('.sheet.pantry').count() == 1
        assert page.evaluate('Aisle.basket()') == {'items': {}, 'coupon': False}
        return quote

    def delivery_controls():
        original = page.viewport_size
        for width, height in [(320, 680), (568, 320), (390, 844), (1366, 850)]:
            page.set_viewport_size({'width': width, 'height': height})
            fits()
            page.mouse.move(width / 2, height * .6)
            page.mouse.wheel(0, 2500)
            page.wait_for_function("""()=>{
              const box=document.querySelector('.al-deliveries')
              return box.scrollTop+box.clientHeight>=box.scrollHeight-1
            }""", timeout=3000)
            assert page.locator('.al-switches button').evaluate_all("""buttons=>{
              const outer=document.querySelector('.sheet.aisle > .scroll')
              const frame=outer.getBoundingClientRect()
              return outer.scrollHeight<=outer.clientHeight+1&&buttons.length===4&&buttons.every(button=>{
                const r=button.getBoundingClientRect()
                return r.height>=44&&r.width>=44&&r.top>=frame.top&&r.bottom<=frame.bottom&&
                  [r.top+3,r.bottom-3].every(y=>button.contains(document.elementFromPoint(r.x+r.width/2,y)))
              })
            }"""), (width, height)
        page.set_viewport_size(original)

    def fits():
        assert not page.evaluate("""()=>{
          return Array.from(document.querySelectorAll('.sheet,.sheet .scroll,.al-store,.al-rack,.al-receipt,.al-deliveries,.al-paper,.al-specials,.al-lunchbox,.gl-top,.gl-output')).some(el=>el.scrollWidth>el.clientWidth+2)
        }""")
        assert not errors, errors

    page.set_viewport_size({'width': 320, 'height': 568})
    store(2)
    page.keyboard.press('p')
    go('app:shop', 'nav:aisle:online')
    search = page.locator('.al-search input')
    search.fill('插板')
    page.locator('[data-al="item:d91"]').focus()
    page.keyboard.press('Enter')
    assert '只备一件' in page.locator('.al-flags').inner_text()
    shelf('add:d91')
    page.keyboard.press('Escape')
    search.fill('五金')
    found = page.locator('.al-slot .al-label').evaluate_all("nodes=>nodes.map(el=>el.dataset.al.split(':')[1])")
    assert {'d76', *('d'+str(i) for i in range(91, 102))} <= set(found), found
    fits()
    store(2)
    go('nav:area:0', 'nav:aisle:mart')
    retail_go(page, ':take:wheel')
    for product in ('d91', 'd76', 'd92', 'd93', 'd96'):
        pick_product(page, product)
    assert page.evaluate('s=>Retail.quote(s).count', data()) == 5
    finish_retail(page, ':pantry')
    shelf('item:d93')
    assert '已有 1 件' in page.locator('.al-flags').inner_text()
    fits()
    go('ration:d93:wear')
    assert 'd93' not in data()['provisions']['goods']
    shelf('item:d76')
    assert page.locator('[data-go="ration:d76:wear"]').is_disabled()
    page.keyboard.press('Escape')
    shelf('item:d96')
    page.locator('.al-use[data-go="nav:cargo"]').click()
    assert page.locator('.cg-bay [data-vehicle]').is_visible()
    fits()
    print('Hardware shelf, narrow checkout, lining tape and cargo measurements passed')

    page.set_viewport_size({'width': 1366, 'height': 850})
    store(3)
    go('nav:area:0', 'nav:aisle:mart')
    retail_go(page, ':take:wheel')
    before = data()
    count = page.evaluate('s=>new Set(Grocer.list(s,"mart").map(it=>Provisions.section(it).department)).size', before)
    assert page.locator('.rt-island').count() == count
    page.locator('.rt-island').last.click()
    retail_go(page, 'view:index')
    aisle = page.locator('.rt-ruled span').first.inner_text()
    page.locator('.rt-ruled').first.click()
    assert page.evaluate("""aisle=>Array.from(document.querySelectorAll('.rt-goods')).every(el=>
      Provisions.section(Provisions.item(el.dataset.id)).aisle===aisle)""", aisle)
    assert page.locator('.rt-goods').count() > 0
    retail_go(page, ':back', ':go:0')
    for product in ('b01', 'b02', 'b03'):
        pick_product(page, product)
    retail_go(page, 'view:basket', ':drop:1')
    assert {v['id']: v['qty'] for v in data()['retailShift']['items']} == {'b01':1,'b03':1}
    retail_go(page, 'view:close')
    pick_product(page, 'b02')
    assert data()['l'] == before['l']
    assert data().get('grocer') == before.get('grocer')
    mart = page.evaluate('s=>Retail.quote(s)', data())
    assert mart['count'] == 3 and not mart['reason'], mart
    fits()
    finish_retail(page, ':pantry')
    assert before['l']['cash']-data()['l']['cash'] == mart['total']*100
    assert len(data()['l']['entries']) == len(before['l']['entries'])+1
    assert page.evaluate("key=>W.validSave(JSON.parse(localStorage[key]))", key)
    assert page.locator('.al-slot').count() == 3
    page.set_viewport_size({'width': 390, 'height': 844})
    shelf('item:b01')
    assert page.locator('[data-go="nav:assistant:b01"]').is_visible()
    assert '钠' in page.locator('.al-print-facts').inner_text()
    assert '游离糖' in page.locator('.al-nutrients').inner_text()
    fits()
    go('ration:b01:eat')
    assert page.locator('.al-slot').count() == 2
    go('close')
    page.keyboard.press('p')
    assert page.locator('[data-go="nav:assistant"]').is_visible()
    go('app:shop', 'nav:aisle:online')
    shelf('tab:food')
    shown = page.locator('.al-slot').count()
    assert shown <= 42
    if page.locator('.al-more').count():
        shelf('more')
        assert page.locator('.al-slot').count() > shown
    shelf('catalog')
    count = page.evaluate('s=>new Set(Grocer.list(s,"online").map(it=>Provisions.section(it).department)).size', data())
    assert page.locator('.al-dept').count() == count
    page.locator('.al-dept').last.click()
    aisle = page.locator('.al-rack-pick span').first.inner_text()
    page.locator('.al-rack-pick').first.click()
    assert page.evaluate("""aisle=>Array.from(document.querySelectorAll('.al-label')).every(el=>
      Provisions.section(Provisions.item(el.dataset.al.split(':')[1])).aisle===aisle)""", aisle)
    assert page.locator('.al-label').count() > 0
    page.locator('.al-search input').fill('火鸡面')
    assert page.locator('.al-slot').count() >= 2
    shelf('item:n01')
    assert page.locator('.al-water').is_visible()
    assert page.locator('.al-tip').is_visible()
    assert '1670 mg' in page.locator('.al-print-facts').inner_text()
    assert '冲泡后留水' in page.locator('.al-keep').inner_text()
    shelf('add:n01')
    page.keyboard.press('Escape')
    shelf('cart')
    assert page.locator('[data-go="grocer:online"]').is_disabled()
    shelf('return')
    page.locator('.al-search input').fill('')
    shelf('tab:daily')
    shelf('add:d13')
    shelf('cart')
    shelf('coupon')
    shelf('send:1')
    assert page.evaluate('Aisle.basket().express') is True
    shelf('send:0')
    fits()
    delivery = buy('online', 2)
    assert delivery['voucher'] == 6
    shelf('item:n01')
    assert page.locator('[data-go="nav:kitchen:n01"]').count() == 1
    go('close')
    page.set_viewport_size({'width': 320, 'height': 568})
    page.keyboard.press('p')
    go('app:shop', 'nav:aisle:takeout')
    shelf('add:t03')
    shelf('cart')
    assert page.locator('[data-go="platform:takeout"]').is_disabled()
    shelf('return')
    shelf('add:t01')
    fits()
    shelf('cart')
    shelf('send:1')
    fits()
    meal = buy('takeout', 2)
    assert meal['express'] and meal['fee'] == 2*meal['regular']
    assert page.locator('.al-taste').count() == 2
    fits()
    page.locator('.al-taste').first.click()
    assert page.locator('.al-taste').count() == 1
    assert page.evaluate("key=>W.validSave(JSON.parse(localStorage[key]))", key)
    print('Checkout, coupon, delivery, pickup and takeout passed', mart['total'], delivery['total'], meal['total'])

    store(2)
    go('nav:phone', 'app:shop', 'nav:aisle:takeout')
    shelf('add:t01')
    shelf('add:t01')
    shelf('cart')
    buy('takeout', 2)
    print('Delivery controls passed at both text sizes')

    store(1)
    page.evaluate("""key=>{
      let s=JSON.parse(localStorage[key])
      Provisions.receive(s,Provisions.item('v03'),2)
      for(const a of [['ration','v03','eat'],['platform','takeout'],['platform','wait',1],['wait',60]]){
        if(a[1]==='takeout')a.push(Platform.ticket(s,Platform.basket(s,{t01:2}),Pickup.plate(s.loc)))
        const r=W.step(s,...a)
        if(r.error||!W.validSave(r.s))throw Error(r.error||a.join(' '))
        s=r.s
      }
      localStorage[key]=JSON.stringify(s)
    }""", key)
    page.reload()
    go('continue','nav:area:0','nav:pickup')
    finish_pickup(go,data()['platform']['orders'][0])
    assert page.locator('.al-reheat').is_enabled()
    assert '¥4' in page.locator('.al-reheat').inner_text()
    fits()
    before=data()
    page.locator('.al-reheat').click()
    assert before==data()
    steam(page,2)
    go('close','nav:area:0','nav:pantry')
    after=data()
    assert after['l']['cash'] == before['l']['cash'] - 400
    assert after['platform']['food'][0]['expires'] <= before['platform']['food'][0]['expires']
    assert '已回热' in page.locator('.al-lunchbox').inner_text()
    assert page.locator('.al-reheat').count() == 0
    shelf('item:v03')
    assert '1 瓶未开' in page.locator('.al-keep').inner_text()
    assert '1000 mL' in page.locator('.al-ingredients').inner_text()
    label=page.locator('.al-print-facts').inner_text()
    assert '1500 g' in label and '饱和脂肪' in label and '游离糖' not in label
    assert page.locator('.al-nutrients').count() == 0
    fits()
    print('Opened bottle, basic package and reheated delivery passed')

    for tier in [1, 2, 3]:
        page.set_viewport_size({'width': 320, 'height': 568})
        store(tier)
        go('nav:area:0', 'nav:grid:0')
        assert page.locator('.gl-node').count() == 9
        assert page.locator('.gl-date,.gl-switch').count() == 0
        assert not page.locator('.gl-routes,.gl-reading > p').count()
        if tier == 2:
            for node, book in [
                ('water', 'U07'), ('power', 'U04'), ('signal', 'U05'), ('heatSupply', 'U01'),
                ('industry', 'U06'), ('fuel', 'U15'), ('essentials', 'U12'), ('road', 'M08'), ('rail', 'U11'),
            ]:
                page.locator('[data-gl="node:'+node+'"]').click()
                shelf_link = page.locator('.gl-reading [data-go="nav:hub:8:4"]')
                assert book in shelf_link.inner_text()
                assert shelf_link.bounding_box()['height'] >= 44
                assert not page.locator('.gl-routes,.gl-reading > p').count()
                fits()
            before = data()
            shelf_link.click()
            assert '地方志' in page.locator('.sheet.hub').inner_text()
            assert before == data()
            go('back')
        fits()
        go('back', 'nav:aisle:market')
        assert page.locator('#panels > .stage.produce').count() == 1
        fits()
        go('produce:stall:0')
        page.locator('.pm-groups').select_option(index=1)
        page.locator('.pm-sorts').select_option('price')
        assert page.evaluate('''s=>{
          const rows=[...document.querySelectorAll('.pm-bin')].map(el=>Produce.goods(s,el.dataset.id))
          const group=document.querySelector('.pm-groups').value
          return group && rows.length>0 && rows.every((q,i)=>Provisions.section(q).aisle===group&&(!i||q.price>=rows[i-1].price))
        }''',data())
        fits()
        page.locator('.pm-bin').first.press('Enter')
        go('produceview:facts')
        assert page.locator('.al-nutrients').count() == int(tier >= 2)
        if tier>=2:
            assert '游离糖' in page.locator('.al-nutrients').inner_text()
        fits()
        go('produceview:facts','produce:back','produce:back','produce:leave','close')
        page.keyboard.press('p')
        go('app:info', 'nav:grid:0:info')
        assert page.locator('.gl-date').count() == (5 if tier == 3 else 3)
        assert page.locator('.gl-switch').count() == int(tier >= 2)
        page.locator('[data-gl="node:signal"]').click()
        assert '基站' in page.locator('.gl-reading > p').inner_text()
        assert page.locator('.gl-routes').is_visible()
        assert 'U05' in page.locator('.gl-reading [data-go="nav:hub:8:4"]').inner_text()
        before = data()
        if tier >= 2:
            page.locator('[data-gl="mode"]').click()
            assert page.locator('.gl-marker').count() == 24
            for zone in (23, 21):
                page.locator('[data-gl="zone:'+str(zone)+'"]').click()
                assert page.locator('.gl-top select').input_value() == str(zone)
            page.locator('.gl-picker').select_option('rail')
            page.locator('[data-gl="mode"]').click()
            assert page.locator('[data-gl="node:rail"]').get_attribute('aria-pressed') == 'true'
        page.locator('.gl-date').last.click()
        fits()
        assert before == data()
        print('City grid and nutrition labels passed', tier)
    page.close()


if __name__ == '__main__':
    handler = functools.partial(Local, directory=str(folder))
    with http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as pw:
                browser = pw.chromium.launch(executable_path=shutil.which('chromium'), args=['--no-sandbox'])
                check(browser, 'http://127.0.0.1:'+str(server.server_port)+'/')
                browser.close()
        finally:
            server.shutdown()
