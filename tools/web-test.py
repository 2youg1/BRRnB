import functools
import http.server
import json
import os
import shutil
import tempfile
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright
from dock_play import finish_dock
from camp_play import reverse
from retail_play import shop_one
from laundry_play import wash_mat
from workshop_play import service as workshop_service
from drive_play import road_action, finish_driving
from pickup_play import finish_pickup

root = Path(__file__).resolve().parents[1]
save_key = "shangnanze.2030.game.2"


class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


class Server(http.server.ThreadingHTTPServer):
    def handle_error(self, request, client_address):
        import sys
        if not isinstance(sys.exc_info()[1], (BrokenPipeError, ConnectionResetError, ConnectionAbortedError)):
            super().handle_error(request, client_address)


class Game:
    def __init__(self, browser, url, width, height, sound=False, touch=False):
        options = {"has_touch": True} if touch else {}
        self.page = page = browser.new_page(viewport={"width": width, "height": height}, **options)
        self.errors = []
        page.on("pageerror", lambda e: self.errors.append(str(e)))
        page.on("console", lambda e: self.errors.append(e.text) if e.type == "error" else None)
        page.set_default_timeout(45000)
        page.add_init_script("""if (location.protocol !== 'about:') {
            localStorage.setItem('shangnanze.2030.pref.1', localStorage.getItem('shangnanze.2030.pref.1') ||
                JSON.stringify({still:true, sound:SOUND}))
        }""".replace("SOUND", str(sound).lower()))
        page.goto(url, wait_until="domcontentloaded")
        page.wait_for_selector('[data-go="start"]')

    def data(self):
        return self.page.evaluate("key => JSON.parse(localStorage.getItem(key))", save_key)

    def reload(self):
        self.page.reload(wait_until="domcontentloaded")
        self.go("continue")

    def fixture(self, hour, zone):
        self.page.evaluate("""([key,hour,loc])=>{
          const s=W.step(W.create(2030),'leave').s
          Object.assign(s,{loc,t:hour*W.H,lastMeal:hour*W.H,lastRest:(hour-8)*W.H,thirst:0,blue:4})
          if(!W.validSave(s))throw Error('无效的街区测试存档')
          localStorage.setItem(key,JSON.stringify(s))
        }""", [save_key, hour, zone])
        self.reload()

    def button(self, action):
        if action.startswith("radio:"):
            return self.page.locator(f'button[data-radio="{action[6:]}"]:visible').first
        return self.page.locator(f'button:not([inert] *)[data-go="{action}"]:visible').first

    def go(self, *actions):
        page = self.page
        for action in actions:
            if os.environ.get("TRACE_STEPS"):
                print("→", action, flush=True)
            if action.startswith(('move:', 'nav:cabin', 'nav:job', 'nav:retrofit', 'nav:garage', 'curtain:','air')) and page.locator('.cg-bay').count() and not self.button(action).count():
                for panel in ('tools','book'):
                    if page.locator(f'.cg-bay [data-panel="{panel}"] [data-go="{action}"]').count():
                        toggle = page.locator(f'.cg-bay [data-open="{panel}"]')
                        if not toggle.is_visible():
                            page.keyboard.press('Escape')
                        toggle.click()
                        break
            if action == "nav:time" and not self.button(action).count():
                self.go("nav:maptools")
            if action == "escape":
                page.keyboard.press("Escape")
                continue
            if action == "begin" and not page.locator("#start-seed").input_value():
                page.locator("#start-seed").fill("BRR-0-2030")
            try:
                self.button(action).click()
            except Exception as exc:
                raise AssertionError((action, self.errors, page.locator("body").inner_text()[-580:])) from exc
            if action == "atlas":
                assert page.locator(".am-list-row").count() == 24
            if action == "walk" or action.startswith("walk:"):
                if action == "walk" and self.data().get("hikeShift"):
                    for n, station in enumerate([1, 3, 1, 0]):
                        self.go(f"hike:move:{n}.{station}.100")
                        if not self.data().get("hikeShift"):
                            break
                    if self.data().get("hikeShift"):
                        self.go("hike:leave:4")
                else:
                    assert self.data()["transitShift"]["kind"] == "stroll"
                    self.drive()
            if action.startswith("travel:"):
                state = self.data()
                assert (state.get("journey") or state["transitShift"])["to"] == int(action.split(":")[1])
                self.drive()
                self.go("close")
            if action == "deliver":
                self.finish()
                finish_dock(page)
                if self.button("stealth").count() or self.button("permit").count():
                    self.go("close")
            assert not self.errors, self.errors

    def road_action(self):
        return road_action(self.page)

    def drive(self, press=None):
        finish_driving(self.page, press or self.go)

    def finish(self):
        for _ in range(16):
            bench = self.data().get("bench")
            if not bench:
                return
            if bench.get("cab") and not bench["cab"]["done"] and self.button("drive:lmirror").count():
                self.drive()
                continue
            key = "task:" + str(bench["task"]["answer"])
            if not self.button(key).count():
                key = next((f"care:{name}" for name in ("shelter","warm","water","meal","snack")
                            if self.button(f"care:{name}").count()), key)
            self.go(key)
        raise AssertionError(("Unfinished shift", self.data()["bench"]))

    def layout(self):
        assert not self.errors, self.errors
        overflowing = self.page.evaluate("""() => [...document.querySelectorAll('.sheet,.scroll,.confirm')]
            .filter(d=>d.scrollWidth>d.clientWidth+3).map(d=>[d.className,d.clientWidth,d.scrollWidth])""")
        assert not overflowing, (self.page.viewport_size, overflowing, self.page.locator("body").inner_text()[-280:])

    def close(self):
        assert not self.errors, self.errors
        self.page.context.close()


def park(game, action):
    page = game.page
    game.go(action)
    if game.button("camp:stay").count():
        game.go("camp:stay")
    else:
        page.locator('.cp-bayrow[data-space="open"]').click()
        reverse(game)
        game.go('camp:brake')
    if game.data()["campShift"]["stage"] == "cabin":
        action_id = 'spread' if game.button('camp:bed:spread').count() else 'seat'
        game.go("camp:bed:" + action_id, "camp:head:rear")
    game.go(action)


def freeze_and_return(page):
    page.evaluate("""() => {
        window.lifeLog = []
        for (const kind of ['pagehide', 'freeze', 'resume', 'pageshow']) {
            window.addEventListener(kind, e => window.lifeLog.push([kind, e.persisted]), {capture: true, once: true})
        }
    }""")
    page.goto("about:blank")
    page.wait_for_timeout(400)
    page.go_back(wait_until="commit")
    for _ in range(100):
        if page.evaluate("window.lifeLog?.length === 4"):
            break
        page.wait_for_timeout(50)
    assert page.evaluate("window.lifeLog") == [
        ["pagehide", True], ["freeze", None], ["resume", None], ["pageshow", True]
    ]


def check(*suites, history=False):
    web = Path(os.getenv("GAME_WEB", root / "dist" / "web")).resolve()
    assert (web / "index.html").is_file(), f"Build first or point GAME_WEB to a web build: {web}"
    handler = functools.partial(Handler, directory=str(web))
    with Server(("127.0.0.1", 0), handler) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with tempfile.TemporaryDirectory() as path, sync_playwright() as p:
                chrome = os.environ.get("CHROMIUM") or shutil.which("chromium")
                options = {"ignore_default_args": ["--disable-back-forward-cache"]} if history else {}
                browser = p.chromium.launch(executable_path=chrome, **options)
                try:
                    for suite in suites:
                        suite(browser, f"http://127.0.0.1:{server.server_port}/", Path(path))
                finally:
                    browser.close()
        finally:
            server.shutdown()


def test_masthead(browser, base, _work):
    version = 'v' + json.loads((root / 'package.json').read_text(encoding='utf-8'))['version']
    for mode in ("normal", "reduce", "still"):
        page = browser.new_page(reduced_motion="reduce" if mode == "reduce" else "no-preference")
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.add_init_script("""localStorage.setItem('shangnanze.2030.pref.1',
            JSON.stringify({sound:false,still:STILL}))""".replace("STILL", str(mode == "still").lower()))
        page.goto(base, wait_until="domcontentloaded")
        sign = page.locator(".titlemark")
        assert sign.locator("svg").get_attribute("aria-label") == "BRR&B"
        names, frames = sign.evaluate("""el => {
            const motion = el.getAnimations({subtree:true})
            motion.forEach(a => a.pause())
            const style = k => getComputedStyle(el.querySelector('.mh-' + k))
            const tilt = k => {
                const m = new DOMMatrixReadOnly(style(k).transform)
                return Math.atan2(m.b, m.a) * 180 / Math.PI
            }
            const frames = [0, 236, 322, 471, 571, 670, 900, 1350].map(t => {
                motion.forEach(a => a.currentTime = t)
                return [tilt('brr'), tilt('vacancy'), +style('lamps').opacity, +style('red').opacity]
            })
            return [motion.map(a => a.animationName), frames]
        }""")
        if mode == "normal":
            assert {"mh-shiver", "mh-hang", "mh-powder", "mh-filament"} <= set(names), names
            assert frames[1][0] < -1 and abs(frames[3][0]) < .1 and frames[4][0] > 1, frames
            assert frames[2][1] > 2 and frames[5][1] < -2, frames
            assert frames[0][2:] == [0, 0] and 0 < frames[6][2] < 1 and frames[6][3] == 0, frames
        else:
            assert not names and frames[0] == [0, 0, 1, 1], (mode, names, frames)
        assert frames[-1] == [0, 0, 1, 1]
        page.evaluate("document.fonts.ready")
        note = page.locator('.mh-notice')
        assert 'MPL-2.0 开源' in note.inner_text() and 'GitHub 免费分发' in note.inner_text()
        for w, h in [(1280, 800), (320, 568), (400, 500), (844, 390)]:
            page.set_viewport_size({"width": w, "height": h})
            assert note.evaluate('''el => {
                const r = el.getBoundingClientRect()
                return r.right <= innerWidth && r.bottom <= innerHeight && r.left >= 0 &&
                    getComputedStyle(el).textAlign === 'right' &&
                    [...document.querySelectorAll('.mh-footer,.mh-project,.mh-key')].every(
                        b => b.getBoundingClientRect().bottom <= r.top)
            }'''), (mode, w, h)
            assert page.locator('.mh-version strong').inner_text() == version
            assert page.locator('.mh-latest').is_hidden()
            star = page.locator('.mh-star')
            assert '点点 Star' in star.inner_text()
            assert star.get_attribute('href') == 'https://github.com/2youg1/BRRnB'
            for link in ('star', 'version'):
                entry = page.locator(f'.mh-project .mh-{link}')
                assert entry.evaluate("""el => {
                    const r=el.getBoundingClientRect()
                    return r.left>=0 && r.top>=0 && r.right<=innerWidth && r.bottom<=innerHeight &&
                        el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
                }"""), (mode, w, h, link)
            assert sign.evaluate("""el => {
                const r = el.getBoundingClientRect()
                return r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight &&
                  [...document.querySelectorAll('.mh-key')].every(b => {
                    const m = b.getBoundingClientRect()
                    return r.bottom <= m.top && m.bottom <= innerHeight &&
                      b.contains(document.elementFromPoint(m.x + m.width/2, m.y + m.height/2))
                  })
            }"""), (mode, w, h)
        if mode == 'normal':
            release = "https://api.github.com/repos/2youg1/BRRnB/releases/latest"
            button = page.locator('.mh-version')
            status = button.locator('[role="status"]')
            link = page.locator('.mh-latest')
            for item in (star, link):
                assert item.get_attribute('target') == '_blank'
                assert item.get_attribute('rel') == 'noopener noreferrer'
            assert link.get_attribute('href') == 'https://github.com/2youg1/BRRnB/releases/latest'
            tag = version

            def answer(route):
                assert route.request.method == 'GET'
                assert not route.request.post_data
                route.fulfill(json={'tag_name': tag}, headers={'Access-Control-Allow-Origin': '*'})

            page.route(release, answer)
            button.press('Enter')
            status.filter(has_text='已是最新版').wait_for()
            assert link.is_hidden()
            tag = 'v999.0.0'
            page.context.route(star.get_attribute('href'), lambda route: route.fulfill(body='GitHub'))
            with page.expect_popup() as popup:
                star.click()
            popup.value.close()
            link.filter(has_text='获取最新版 v999.0.0').wait_for()
            assert button.locator('strong').inner_text() == version
            for w, h in [(1280, 800), (320, 568), (400, 500), (844, 390)]:
                page.set_viewport_size({"width": w, "height": h})
                assert link.evaluate("""el => {
                    const r = el.getBoundingClientRect()
                    return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)) &&
                        [...document.querySelectorAll('.mh-key,.logo,.controls,.mh-footer')].every(other => {
                            const b = other.getBoundingClientRect()
                            return r.right<=b.left || b.right<=r.left || r.bottom<=b.top || b.bottom<=r.top
                        })
                }"""), (w, h)
            page.unroute(release)
            page.route(release, lambda route: route.abort())
            button.click()
            status.filter(has_text='检查失败').wait_for()
            assert link.is_hidden() and button.locator('strong').inner_text() == version
        assert page.locator(".mh-key").evaluate_all("a=>a.map(b=>b.dataset.go)") == ["start", "ice", "nav:settings"]
        page.locator('.mh-key[data-go="nav:settings"]').click()
        page.locator('.sheet [data-go="close"]').click()
        assert sign.evaluate("""el => getComputedStyle(el.querySelector('.mh-red')).opacity === '1' &&
            !el.getAnimations({subtree:true}).some(a => a.playState === 'running')""")
        page.context.close()
        assert not errors, errors
    print("Masthead swing, lamps, GitHub links, menu hit targets, return and reduced motion passed", flush=True)


def test_layover(browser, base, _work):
    game = Game(browser, base, 320, 568)
    page = game.page
    go = game.go
    game.fixture(18, 2)
    go("nav:settings", "large", "close", "nav:items", "nav:care", "nav:habits")
    game.layout()
    go("habit:buy", "no")
    assert "habits" not in game.data()
    go("habit:buy", "yes", "habit:smoke", "nav:bar", "barview:list")
    assert game.data()["habits"]["stock"] == 9
    assert page.locator("button[data-go^='habit:bar:']").count() == 15
    game.layout()
    menu = page.locator(".kb-drinks").inner_text()
    go("habit:bar:mojito")
    game.layout()
    receipt = page.locator(".confirm").inner_text()
    for word in ("宿醉", "中毒", "失控", "出车", "接班", "暖和", "恢复", "心情"):
        assert word not in menu + receipt
    go("yes")
    assert game.data()["metabolism"]["dose"] == 0
    assert game.data()["barShift"]["phase"] == "paid"
    game.layout()
    go("bar:watch:house", "bar:sip", "yes")
    assert game.data()["barShift"]["phase"] == "tasted"
    assert "还剩四分之三杯" in page.locator(".br-bill").inner_text()
    go("bar:savor", "yes")
    assert game.data()["metabolism"]["dose"] > 0
    go("barview:list")
    assert page.locator(".kb-drinks").inner_text() == menu
    go("habit:bar:mojito")
    assert page.locator(".confirm").inner_text() == receipt
    go("no")
    game.reload()
    go("nav:settings", "abandon", "no")
    assert game.data()["habits"]["stock"] == 9
    go("abandon", "yes")
    assert game.data() is None
    page.reload(wait_until="domcontentloaded")
    game.button("start").wait_for()
    assert not game.button("continue").count()
    go("nav:settings")
    assert not game.button("abandon").count()
    go("close")
    page.evaluate("""key=>{
        const s=W.step(W.create(2030,'start',false,{savings:0,months:0}),'leave').s
        s.t=23*W.H
        s.tank={id:'thin-0',raw:0,last:-1,prime:0}
        Ledger.earn(s.l,'delayed','冻库周转款',7200,31*W.H)
        localStorage.setItem(key,JSON.stringify(s))
    }""", save_key)
    game.reload()
    go("nav:rest", "nav:rest:360")
    park(game, "sleep:stranded:360")
    detail = page.locator(".confirm").inner_text()
    assert "街边应急留宿" in detail and "闹钟" not in detail, detail
    go("no", "camp:leave")
    park(game, "sleep:lot:360")
    go("yes")
    due = game.data()["parking"]["hold"]["amount"]
    game.reload()
    go("nav:cargo")
    assert game.button("reclaim").count()
    game.layout()
    go("close", "atlas", "nav:area:1")
    for dest in (1, 0):
        if not dest:
            go("nav:area:0")
        button = game.button("travel:" + str(dest))
        assert "步行" in button.inner_text()
        button.click()
        assert game.data()["transitShift"]["kind"] == "hold"
        game.drive()
        assert game.data()["loc"] == dest and game.data()["parking"]["zone"] == 0
        game.layout()
    go("reclaim", "yes")
    assert "hold" not in game.data()["parking"]
    assert game.data()["l"]["cash"] == 7200 - due
    game.close()
    print("Bar, cigarettes, abandonment, parking, walking and retrieval passed", flush=True)


def test_payslip(browser, base, work):
    game = Game(browser, base, 390, 844)
    page = game.page
    game.go("start")
    assert page.locator(".ct-series code").inner_text() == "No.114514"
    savings = page.locator("#start-savings")
    assert savings.input_value() == "3000"
    assert page.locator('[data-go="contract:months:2"]').get_attribute("aria-pressed") == "true"
    total = page.locator("#start-total")
    assert total.inner_text().replace(",", "") == "¥10000"
    game.go("contract:months:0")
    assert total.inner_text().replace(",", "") == "¥3000"
    game.go("contract:months:2")
    assert total.inner_text().replace(",", "") == "¥10000"
    assert savings.get_attribute("maxlength") == "4"
    savings.fill("")
    page.context.grant_permissions(["clipboard-write"], origin=base.rstrip("/"))
    page.evaluate("navigator.clipboard.writeText('99999')")
    savings.press("Control+v")
    assert savings.input_value() == "9999"
    savings.fill("")
    savings.press_sequentially("99999")
    assert savings.input_value() == "9999"
    game.go("contract:months:3")
    assert total.inner_text().replace(",", "") == "¥19999"
    game.go("begin")
    initial = game.data()
    assert initial["civic"]["savings"] == 9999
    assert initial["l"]["cash"] == 999900
    assert [(e["id"],e["amount"]) for e in initial["l"]["entries"]] == [("savings",999900)]
    game.go("opening:skip")
    settled = game.data()
    assert settled["l"]["cash"] == 1999900
    assert [e["amount"] for e in settled["l"]["entries"] if e["id"] == "office"] == [1000000]
    game.reload()
    assert game.data() == settled
    game.close()
    print("Payslip, keyboard and paste limits, office payment and reload passed", flush=True)


def check_sent(page):
    sent = page.locator('.qd-letter[open] .qd-sent')
    assert not page.locator('.qd-appeal').count()
    assert '申诉已发送' in sent.inner_text() and '麻烦转人工' in sent.inner_text()
    assert sent.evaluate("""e => {
        const box = e.getBoundingClientRect(), view = e.closest('.scroll').getBoundingClientRect()
        return document.activeElement === e && box.top >= view.top - 1 && box.bottom <= view.bottom + 1
    }""")


def test_first_night(browser, base, work):
    game = Game(browser, base, 320, 568, touch=True)
    page, go, data = game.page, game.go, game.data
    go('nav:settings','large','close','start')
    page.locator('#start-savings').fill('0')
    go('contract:months:0','begin')
    assert set(data()['aiAccount']) == {'c','m'}
    go('opening:skip')
    assert '趁着收拾东西，赶快抓点有用的走。' in page.locator('.speech').inner_text()
    unsealed = data()
    go('leave')
    assert '空着手走' in page.locator('.dsk-none').inner_text()
    go('no')
    assert data() == unsealed
    go('leave','yes','opening:kick','opening:return','opening:door')
    assert '我今晚睡哪儿' in page.locator('.ob-words').inner_text()
    go('opening:locked')
    assert page.locator('.ob-lines').is_visible()
    assert page.locator('.ob-shout .ob-bleep').all_text_contents() == ['**', '**']
    assert '抢我的工作' in page.locator('.ob-shout').inner_text()
    assert not data()['aiAccount']['m']['banned']
    page.keyboard.press('Enter')
    page.locator('.ob-hangup img').wait_for()
    assert data()['aiAccount']['m']['banned']
    for width, height in [(320,568),(568,320),(920,540)]:
        page.set_viewport_size({"width":width,"height":height})
        assert page.locator('.ob-conversation').evaluate('e=>e.scrollWidth <= e.clientWidth + 1')
        assert page.locator('.ob-hangup img').evaluate('e=>e.complete && e.naturalWidth > 0')
    assert page.locator('.ob-hangup .qd-mail-link').inner_text() == 'Your account has been suspended'
    assert 'Usage Policy' not in page.locator('.ob-hangup').inner_text()
    go('nav:aiMail:latest')
    assert 'revoked your access to 大小姐' in page.locator('.qd-letter[open]').inner_text()
    page.set_viewport_size({"width":320,"height":568})
    game.layout()
    before = data()
    go('aiAppeal:' + str(before['t']))
    assert data()['t'] == before['t'] and data()['prologue'] == 'reply'
    check_sent(page)
    page.locator('.qd-letter summary').first.click()
    assert not page.locator('.qd-letter[open]').count()
    page.locator('.qd-letter summary').first.click()
    assert '麻烦转人工' in page.locator('.qd-letter[open]').inner_text()
    go('close')
    go('opening:skip')
    initial = data()
    assert initial['l']['cash'] == 0 and initial['mode'] == 'city'
    assert not page.locator('.first-night').count()
    assert page.locator('.ai-remaining').inner_text() == '13:35:00'
    page.set_viewport_size({"width":320,"height":568})
    go('nav:settings','nav:guide:0')
    assert page.locator('.fn-next').evaluate('e=>e===document.activeElement')
    page.keyboard.press('Enter')
    assert '赚第一笔' in page.locator('.first-night').inner_text()
    go('guide:0','guide:0:parking')
    assert '夜泊' in page.locator('.fn-demo p').inner_text()
    go('guide:1','guide:1:local')
    assert '到场登记' in page.locator('.fn-demo p').inner_text()
    go('guide:2','guide:3')
    assert '吃面包' not in page.locator('.fn-talk').inner_text()
    go('guide:3:water','guide:4','guide:4:gate')
    assert '¥2' in page.locator('.fn-demo p').inner_text()
    game.layout()
    go('escape','close')
    assert data() == initial
    go('nav:area:0')
    assert game.button('care:toilet').is_visible()
    go('close','nav:phone')
    assert page.locator('.hs-mail svg').first.evaluate('el=>Math.abs(el.clientWidth-el.clientHeight)<1')
    go('app:jobs','sub:jobs:1')
    assert '电子余额不足' in page.locator('.hs-refuse').inner_text()
    assert game.button('yes').is_disabled()
    go('no','phoneHome','nav:assistant')
    assert game.button('ask:c').is_visible()
    assert page.locator('.qd-greet .ai-look').count() == 1
    field = page.locator('.qd-write input')
    page.locator('.qd-starter').first.press('Enter')
    assert field.input_value() == '我现在该先做什么？'
    assert field.evaluate('e=>e===document.activeElement')
    page.locator('.qd-expand').press('Enter')
    assert page.locator('.qd-expand').get_attribute('aria-expanded') == 'true'
    assert page.locator('.qd-section').count() == 5
    assert not page.locator('.qd-log').is_visible()
    page.locator('.qd-topic').last.press('Escape')
    assert page.locator('.qd-expand').evaluate('el=>el===document.activeElement')
    assert page.locator('.qd-log').is_visible()
    assert field.input_value() == '我现在该先做什么？'
    page.locator('.qd-expand').press('Enter')
    page.locator('.qd-topic',has_text='先做什么').click()
    assert page.locator('.qd-expand').get_attribute('aria-expanded') == 'false'
    assert field.input_value() == '我现在该先做什么？'
    assert data() == initial
    field.fill('tibo什么时候reset')
    assert '问事' in page.locator('.qd-cost').inner_text()
    field.press('Enter')
    assert '查不到' in page.locator('.qd-reply p').last.inner_text()
    assert not data()['chats']['c'][-1]['chat']
    field.fill('晚安')
    go('ask:c')
    assert page.locator('.qd-reply .ai-look').last.get_attribute('data-look') == '9'
    assert data()['l']['cash'] == 0 and data()['t'] > initial['t']
    go('close')
    assert page.locator('.ai-remaining').inner_text() != '13:35:00'
    page.evaluate("""key=>{
        const s=JSON.parse(localStorage[key])
        s.t=W.D
        if(!W.validSave(s))throw Error('bad midnight')
        localStorage[key]=JSON.stringify(s)
    }""",save_key)
    game.reload()
    assert not page.locator('.ai-remaining').count()
    go('nav:phone','nav:assistant')
    idle = page.locator('.qd-pass .ai-mascot')
    assert 'dragon.png' in idle.evaluate('e=>getComputedStyle(e).backgroundImage')
    assert not page.locator('.qd-compose,.qd-intro').count()
    go('close','nav:settings','still','close','nav:phone','nav:assistant')
    assert 'dragon.gif' in idle.evaluate('e=>getComputedStyle(e).backgroundImage')
    game.layout()
    page.evaluate("""key=>{
        const s=JSON.parse(localStorage[key])
        s.t=s.aiAccount.mail[0].sent+12*W.H-60
        const r=W.step(s,'wait',30)
        if(r.error||!W.validSave(r.s))throw Error(r.error||'bad appeal')
        localStorage[key]=JSON.stringify(r.s)
    }""",save_key)
    game.reload()
    go('nav:phone','nav:aiMail')
    assert not page.locator('.qd-letter[open],.qd-appeal').count()
    assert page.locator('.qd-letter summary strong').all_text_contents() == [
        'Your account will remain closed', 'Your account has been suspended']
    assert page.locator('.qd-letter summary small').first.inner_text().startswith('申诉结果')
    assert page.locator('.qd-letter summary small').last.inner_text().startswith('已申诉')
    assert 'final decision' not in page.locator('.qd-mailbox').inner_text()
    page.locator('.qd-letter summary').first.click()
    assert 'This is our final decision.' in page.locator('.qd-letter[open]').inner_text()
    assert 'when your account was put on hold.' in page.locator('.qd-letter[open] p').last.inner_text()
    game.layout()
    go('close')
    game.fixture(10,0)
    go('nav:phone','nav:assistant')
    page.locator('[data-q="provider:m"]').click()
    assert 'lady.gif' in idle.evaluate('e=>getComputedStyle(e).backgroundImage')
    page.evaluate("""key=>{
        let s=W.create(0)
        for(const args of [['take','bag'],['leave'],['aiPlan','m'],['ask','m',{text:'你好'}]]) {
          const r=W.step(s,...args)
          if(r.error)throw Error(r.error)
          s=r.s
        }
        s.t=30*W.H-60
        s.lastMeal=s.lastRest=s.t-2*W.H
        if (!W.validSave(s))throw Error('bad dawn')
        localStorage[key]=JSON.stringify(s)
    }""",save_key)
    game.reload()
    go('nav:cargo','move:bed')
    assert data()['aiAccount']['m']['banned']
    assert page.locator('#account-alert .qd-meme').count() == 1
    go('escape','close')
    assert not page.locator('#account-alert .qd-meme').count()
    game.reload()
    go('nav:phone','nav:assistant')
    page.locator('[data-q="provider:m"]').click()
    assert page.locator('.qd-log .qd-meme').count() == 1
    assert not page.locator('#account-alert .qd-meme').count()
    go('back','nav:aiMail')
    assert not page.locator('.qd-letter[open]').count()
    page.locator('.qd-letter summary').press('Enter')
    page.locator('.qd-appeal').press('Enter')
    check_sent(page)
    game.reload()
    go('nav:phone','nav:aiMail')
    page.locator('.qd-letter summary').click()
    assert '麻烦转人工' in page.locator('.qd-sent').inner_text()
    assert not page.locator('.qd-appeal').count()
    game.close()
    print('Both AI accounts, guide replay, midnight expiry, idle portraits and dawn suspension passed',flush=True)


def run(browser, base, work):
    game = Game(browser, base, 1320, 820, sound=True)
    pg, go, data = game.page, game.go, game.data
    assert_page = game.layout

    def snap(name):
        pg.screenshot(path=work / (name+'.png'))

    snap('title')
    go('start','begin')
    assert data()['seed'] == 2030
    assert data()['hero']=='享平' and data()['prologue']
    assert '上南泽' in pg.title()
    snap('morning')
    game.reload()
    assert pg.locator('#art.porch').count()==1
    for scene in ('morning','commute','meeting','agenda','roster','result'):
        assert data()['prologue'] == scene
        if scene == 'result':
            assert pg.locator('.ob-words small').inner_text() == '享平'
        go('opening:'+scene)
    assert '享平' in pg.locator('.speech small').inner_text()
    assert '趁着收拾东西，赶快抓点有用的走。' in pg.locator('.speech').inner_text()
    for drawer, item in [('locker','bag'), ('tools','tool'), ('desk','cup')]:
        go('nav:drawer:'+drawer,'take:'+item)
        if item == 'bag':
            assert '卷紧点' in pg.locator('[data-object="bag"] .dsk-detail').inner_text()
        go('close')
        assert data()['items'][item]
    assert '再拿一件' in pg.locator('.speech').inner_text()
    go('leave','yes')
    for scene in ('kick','return','door','locked'):
        assert data()['prologue'] == scene
        if scene == 'locked':
            assert '睡袋在车上' in pg.locator('.ob-words').inner_text()
        go('opening:'+scene)
    assert data()['prologue'] == 'call'
    assert pg.locator('.ob-lines .ai-face').count() == 2
    assert not data()['aiAccount']['m']['banned']
    go('opening:call')
    assert data()['prologue'] == 'reply' and data()['aiAccount']['m']['banned']
    assert not pg.locator('#account-alert img').count()
    assert '13:35:00' in pg.locator('.ob-expiry').inner_text()
    assert '刚才输入的是中国文字对吧' in pg.locator('.ob-hangup img.qd-meme').get_attribute('alt')
    assert '刚才输入的是中国文字对吧' not in pg.locator('.ob-hangup').inner_text()
    game.reload()
    go('opening:reply')
    assert data()['mode']=='city'
    before=data()
    assert before['aiAccount']['c']['until'] == 86400
    for index, title in enumerate(('认认路','赚第一笔','逛便利店','吃饭喝水','找公厕','旧货交易','布置车厢','找地方睡')):
        if index:
            go('guide:'+str(index))
        assert pg.locator('.first-night h2').inner_text() == title
        if index == 4:
            assert '街边公厕' in pg.locator('.fn-demo').inner_text()
        for button in pg.locator('.fn-pick').all():
            button.click()
            assert_page()
        if index == 6:
            assert '铺开寝具' in pg.locator('.fn-demo').inner_text()
            assert '能装' not in pg.locator('.fn-demo').inner_text()
            assert pg.locator('.fn-demo [data-vehicle]').count() == 1
            assert not pg.locator('.fn-demo .fn-pick').count()
        assert data() == before
    go('close')
    assert game.button('nav:phone').last.is_visible()
    go('nav:area:0','porch')
    assert pg.locator('#art.porch').count()==1
    assert not pg.locator('.residence,.incident-btn,.hud').count()
    snap('revisit')
    go('nav:radio','close','depart','porch','escape','close')
    assert before==data()
    print('Two apartment visits and radio, state unchanged')

    go('nav:phone','app:jobs','sub:jobs:1','no')
    assert data()["l"]["cash"] == 1000000
    assert data()["civic"]["months"] == 2
    go('sub:jobs:1','yes','app:jobs','nav:order:1-lock-0:remote','reserve:1-lock-0:remote','nav:dock','load','yes')
    finish_dock(pg)
    assert data()['loaded']
    go('deliver')
    s=data()
    assert s['loc']==4 and len(s['l']['pending'])==1 and s['door']==1
    print('Loaded and delivered',s['l']['cash'],s['l']['pending'],flush=True)
    go('nav:area:4','buy:meals:local')
    shop_one(pg, 'meals')
    go('buy:heat:local')
    shop_one(pg, 'heat')
    go('close','nav:cargo','move:bed','move:locker','close','nav:items','eat:meals','close')
    while 6<=data()['t']/3600%24<18:
        go('nav:rest','shelter:plain')
    go('nav:rest')
    park(game, 'sleep:heat')
    go('yes')
    assert data()['nights']==1
    snap('night')
    prog=data()
    go('nav:settings')
    with pg.expect_download() as evt:
        go('export')
    download=evt.value
    download.save_as(work / 'saved.json')
    go('home')
    game.reload()
    assert data()==prog
    go('nav:time','walk:far','close','nav:settings')
    with pg.expect_file_chooser() as ev:
        go('import')
    ev.value.set_files(work / 'saved.json')
    go('yes')
    assert prog==data()
    print('restore verified',data()['t'],flush=True)
    go('nav:settings','home','ice','yes','close')
    assert data()['scenario']=='ice'
    go('nav:radio','radio:mode-2','radio:track-81')
    pg.wait_for_function('Radio.status().playing && Radio.status().id===81')
    assert pg.evaluate('Radio.status().playing'),pg.evaluate('Radio.status()')
    assert pg.evaluate('Radio.status().title')=='一百天以后'
    go('radio:next')
    pg.wait_for_function('Radio.status().playing && Radio.status().id===1')
    assert pg.evaluate('Radio.status().title')=='最后的早班'
    go('radio:dial-3')
    snap('radio')
    go('close','nav:phone')
    snap('phone')
    go('app:info')
    assert_page()
    go('close','nav:cargo')
    snap('cargo')
    go('close','nav:area:2','travel:2','nav:time','walk:block','close','nav:area:2','nav:laundry')
    wash_mat(game)
    go('close','nav:area:2','nav:order:65-clean-2:local','reserve:65-clean-2:local','nav:dock','load','yes')
    finish_dock(pg)
    go('deliver')
    print('D65 cash',data()['l']['cash'],'debt',data()['l']['debt'],flush=True)
    assert data()['l']['cash']>33000 and data()['l']['debt']<56000
    go('nav:settings','home','start','begin','yes','opening:skip','leave','yes','opening:skip')
    assert data()["seed"] == 2030
    event=pg.evaluate("""() => {
    const s=JSON.parse(localStorage.getItem('shangnanze.2030.game.2'))
    let major=s.schedule.find(e=>e.major)
    s.t=major.at+21600;s.lastRest=s.lastMeal=s.t
    if(!W.validSave(s))throw Error("invalid incident state")
    localStorage.setItem('shangnanze.2030.game.2',JSON.stringify(s));return major
    }""")
    game.reload()
    go('nav:history','nav:issues')
    assert_page()
    snap('incidents')
    if event['type']=='tire':
        go('workshop:call:'+event['key'],'yes')
        workshop_service(game)
        go('close')
    else:
        go('resolve:'+event['key']+':cash','yes')
    assert event['key'] in data()['cleared']
    go('nav:settings','still','close')
    pg.evaluate("document.fonts.ready")
    snap('city')
    for w,h in [(360,640),(844,390),(320,568),(768,1024)]:
        pg.set_viewport_size({'width':w,'height':h})
        for k in ['phone','cargo','radio','area:0','rest','history','receipts']:
            if k=='receipts':go('nav:wallet')
            if k in ('radio','history'):go('nav:maptools')
            go('nav:'+k)
            assert_page()
            go('close')
        print(w,h,'OK',flush=True)
    game.close()


def test_city(browser, base, work):
    game = Game(browser, base, 1344, 840)
    pg, go, data = game.page, game.go, game.data

    def snap(name):
        pg.screenshot(path=work / ('city-'+name+'.png'))

    def size(w,h):
        pg.set_viewport_size({'width':w,'height':h})

    go('start','begin','opening:skip','leave','yes','opening:skip','atlas')
    assert pg.locator('.board [data-zone]').count()==24
    snap('outer')
    loaded = pg.evaluate("async()=>Promise.all(Array.from(document.fonts,f=>f.load().then(v=>v.family)))")
    assert {'Beicang Sans','Fusion Pixel SC','Zeyin Serif','Zeyin Mono','Beigang Sign','River Dot'}<=set(loaded),loaded
    go('nav:area:8','site:0')
    snap('reading')
    assert not pg.locator('[data-go^="visit:"]').count()
    go('travel:8')
    assert data()['loc']==8
    go('nav:area:8','site:1')
    snap('school')
    go('nav:galley','galleyview:choose:local','galley:order:local','galley:cook:plain')
    number = pg.locator('.gy-ticket b').inner_text().split()[1]
    go('galley:collect:'+number)
    pg.get_by_role("button", name="空位").first.click()
    go('galley:eat','close')
    assert data()['eaten'][-1]['label']=='鸡蛋盖饭'
    go('nav:area:8','site:0','nav:study','study:index:j06','study:stack:1','study:pull:j06',
       'study:turn','study:clip','study:reverse')
    pg.get_by_role('button', name='最下层', exact=True).click()
    go('study:write','study:leave','close')
    assert data()['breakDay']==1
    go('nav:area:8','site:5')
    assert '¥112' in pg.locator('.scroll').inner_text()
    cash = data()['l']['cash']
    go('nav:inn','inn:bell','inn:look:2','inn:flip')
    assert '支付 ¥112' in pg.locator('.inn .scroll').inner_text()
    go('inn:flip','inn:leave')
    assert data()['l']['cash'] == cash and 'innRoom' not in data()
    go('close','atlas','nav:area:10','travel:10','nav:area:10')
    snap('airport')
    go('close')
    game.layout()
    for w,h in [(390,844),(320,568),(667,375),(768,1024),(1024,768),(1440,900)]:
        size(w,h)
        pg.wait_for_timeout(60)
        if w in (390,320,667):snap('outer'+str(w))
        missing=pg.evaluate("""() => {
    const all=[...document.querySelectorAll('.pin .sign,.change-map,.cornerTools .icon-btn,.hud button,.dockbtn,.radioBtn,.incident-btn,.activejob')]
    return all.filter(e=>e.getClientRects().length).flatMap(e=>{
     const r=e.getBoundingClientRect(),x=(r.x+r.right)/2,y=(r.y+r.bottom)/2
     const target=document.elementFromPoint(x,y)
                    return (r.left<-1||r.top<-1||r.right>innerWidth+1||r.bottom>innerHeight+1||!e.closest('button').contains(target))?[[e.outerHTML.slice(0,80),r.x,r.y,r.right,r.bottom]]:[]
                })
        }""")
        assert not missing, (w,h,missing)
        go('nav:area:10','site:4')
        assert not pg.evaluate("Array.from(document.querySelectorAll('.sheet,.scroll,.confirm')).some(d=>d.scrollWidth>d.clientWidth+4)")
        if w==390:snap('airport390')
        go('close')
    size(1290,840)
    result = pg.evaluate("""() => {
        const click = (root,g) => {
            const btn = document.querySelector(root+' [data-go="'+g+'"]')
            if (!btn) throw Error(g)
            btn.click()
        }
        const visits = []
        for(let n=0;n<24;n++){
            click('#scene','atlas')
            click('.atlas-index','nav:area:'+n)
            for(let i=0;i<6;i++){
                click('.site-grid','site:'+i)
                const name=document.querySelector('.sheet h2').textContent
                if(name!==Shangnanze.streets[n][i] || document.querySelectorAll('.ds-lot[aria-pressed=true]').length!==1) throw Error(n+' '+i)
                visits.push(name)
            }
            click('.sheet','close')
        }
        return visits.length
    }""")
    print(result, 'street locations visited',flush=True)
    assert result==144
    game.close()
    print("Browser workflows passed")


def test_quick(browser, url, _work):
    game = Game(browser, url, 320, 568)
    page, go = game.page, game.go
    page.evaluate("""key=>{
        let s=W.create(2030)
        for(const args of [['take','food'],['take','flask'],['leave'],['aiPlan','c']]) s=W.step(s,...args).s
        Object.assign(s,{loc:2,t:18*W.H,lastMeal:0,lastRest:0,thirst:87})
        for(const id of ['s01','s18','v03','v41']) Provisions.receive(s, Provisions.item(id), 1)
        if(!W.validSave(s)) throw Error('无效的体感测试存档')
        localStorage.setItem(key, JSON.stringify(s))
        localStorage.setItem('shangnanze.2030.pref.1', JSON.stringify({still:true,sound:false,big:true}))
    }""", save_key)
    game.reload()
    start = game.data()
    assert page.locator('.field-tools button:visible').count() == 3
    assert not game.button('nav:history').count()
    go('nav:maptools', 'map:layer:1', 'nav:maptools', 'map:layer:0', 'nav:quick:food')
    assert page.locator('.kb-quick .feelings button:visible').count() == 4
    assert not game.button('ration:v03:eat').count()
    assert '6 分钟' in game.button('ration:s01:eat').inner_text()
    assert '吃得挺饱' not in page.locator('.kb-quick').inner_text()
    assert game.data() == start
    game.layout()
    go('ration:s01:eat')
    assert page.locator('#notice').inner_text() == '垫了垫肚子，还想再吃点。'
    go('nav:quick:water')
    for item in ['s01','v41']:
        assert not game.button('ration:'+item+':eat').count()
    assert '550 mL' in game.button('ration:s18:eat').inner_text()
    assert '500 mL' in game.button('ration:v03:eat').inner_text()
    go('ration:v03:eat')
    assert page.locator('#notice').inner_text() == '喝了 500 mL，嗓子润了些。'
    assert next(l['left'] for l in game.data()['pantry']['lots'] if l['key']=='v03') == 1000
    page.locator('.feel-summary').click()
    go('nav:quick:fatigue', 'nav:quick:sleep')
    assert game.button('nav:rest').count()
    go('close', 'nav:phone', 'nav:assistant')
    page.locator('.qd-topic', has_text='找酒吧').click()
    page.keyboard.press('Enter')
    game.button('nav:mark:bar-3').wait_for()
    before = game.data()
    go('nav:mark:bar-3')
    assert game.data() == dict(before, waypoint='bar-3')
    marker = page.locator('.am-destination')
    assert marker.inner_text() == '楼顶酒吧'
    for w,h in [(568,320),(1280,800),(320,568)]:
        page.set_viewport_size({'width':w,'height':h})
        page.wait_for_timeout(180)
        assert marker.is_visible()
        assert page.locator('.field-tools button:visible').count() == (4 if w == 1280 else 3)
        game.layout()
    go('nav:area:3','travel:3','nav:area:3','nav:bar')
    assert '楼顶酒吧' in page.locator('.sheet').inner_text()
    go('close')
    game.reload()
    assert marker.inner_text() == '楼顶酒吧'
    go('nav:area:3','unmark')
    assert not marker.count() and 'waypoint' not in game.data()
    game.close()
    print('Quick actions, mobile controls and saved directions passed',flush=True)


def test_collapse(browser, url, _work):
    for width, height in [(320, 568), (1280, 800)]:
        game = Game(browser, url, width, height)
        page = game.page
        page.evaluate("""([key,small])=>{
            const s=W.step(W.create(2030),'leave').s
            s.t=56*W.H-60
            s.lastMeal=s.t
            s.lastRest=6*W.H
            Object.assign(s.physio,{pressure:95,danger:30,debt:82,sleep:Array(24).fill(0)})
            s.history.push({at:s.t-W.H,title:'断了片刻',text:'刚才那几秒怎么都想不起来。'})
            if(!W.validSave(s))throw Error('缺觉存档无效')
            localStorage.setItem(key,JSON.stringify(s))
            localStorage.setItem('shangnanze.2030.pref.1',JSON.stringify({sound:false,big:small,still:small}))
        }""", [save_key, width == 320])
        game.reload()
        game.go('nav:items', 'nav:care')
        game.button('care:rest').press('Enter')
        article = page.locator('.cd-fatigue')
        article.wait_for()
        assert game.data()['t'] == 56 * 3600
        assert '猝死' in article.locator('.cd-cause').inner_text()
        review = article.locator('.cd-review').inner_text()
        assert all(x in review for x in ['有效睡眠', '断了片刻', '急救'])
        assert '%' not in review
        assert article.evaluate('(d) => d.scrollWidth <= d.clientWidth + 2')
        article.locator('summary').press('Enter')
        article.locator('.cd-paper').wait_for()
        game.button('home').press('Enter')
        game.button('start').wait_for()
        game.close()


def test_intake(browser, url, _work):
    for width, height, item, panel, count, feeling in [
        (320, 568, 'v03', 'water', 2, '直想打嗝'),
        (1280, 800, 'b02', 'food', 3, '直泛酸'),
    ]:
        game = Game(browser, url, width, height)
        page = game.page
        page.evaluate("""([key,id,small])=>{
            const s=W.step(W.create(2030),'leave').s
            Provisions.receive(s,Provisions.item(id),id==='b02'?4:1)
            if(!W.validSave(s))throw Error('饮食存档无效')
            localStorage.setItem(key,JSON.stringify(s))
            localStorage.setItem('shangnanze.2030.pref.1',JSON.stringify({sound:false,big:small,still:small}))
        }""", [save_key, item, width == 320])
        game.reload()
        quick = 'nav:quick:' + panel
        use = 'ration:' + item + ':eat'
        def open_panel():
            if not game.button(quick).count():
                page.locator('.feel-summary').click()
            game.go(quick)
        for i in range(count):
            open_panel()
            game.button(use).press('Enter')
            page.locator('.kb-quick').wait_for(state='hidden')
            if i == 0:
                assert feeling not in page.locator('#notice').inner_text()
        assert feeling in page.locator('#notice').inner_text()
        saved = game.data()
        game.reload()
        open_panel()
        assert feeling in page.locator('.kb-quick').inner_text()
        game.layout()
        game.button(use).press('Enter')
        assert saved == game.data()
        game.close()
    print('Meal and drink sensations, keyboard, refusal and reload passed', flush=True)


def test_bar(browser, base, _work):
    game = Game(browser, base, 320, 568)
    page = game.page
    go = game.go
    game.fixture(18, 2)
    go("nav:settings", "large", "close", "nav:area:2", "nav:bar")
    before = game.data()
    go("barview:demo")
    assert not page.locator(".br-stage").evaluate("el=>el.getAnimations({subtree:true}).length")
    assert page.locator(".br-prop").is_visible()
    go("barview:label:front")
    assert "绝对精神" in page.locator(".br-label").inner_text()
    assert page.locator(".br-label svg").count() == 1
    game.layout()
    game.button("barview:label:back").focus()
    page.keyboard.press("Enter")
    assert "扬弃" in page.locator(".br-fine").inner_text()
    game.layout()
    go("barview:menu")
    assert game.data() == before
    go("barview:chat", "barview:bell", "barview:page:14")
    assert "长岛冰茶" in page.locator(".br-paper").inner_text()
    game.layout()
    go("barview:menu", "barview:route", "barview:flip:0", "barview:flip:1")
    assert "到站了" in page.locator(".br-puzzle").inner_text()
    go("barview:ride")
    assert game.data() == before
    game.layout()
    go("barview:menu", "bar:take", "no")
    assert game.data() == before
    go("bar:take", "yes", "barview:pick:gin", "bar:gauge:gin.60")
    game.button("bar:pour:gin.60").focus()
    page.keyboard.press("Enter")
    assert game.data()["barShift"]["steps"] == [["gauge","gin.60"], ["pour", "gin.60"]]
    game.layout()
    go("escape")
    assert game.button("large").is_visible()
    go("close")
    game.reload()
    go("barview:detail")
    assert "60 / 60 ml" in page.locator(".br-ticket").inner_text()
    go("barview:detail", "barview:pick:dry", "bar:gauge:dry.10", "bar:pour:dry.10")
    go("barview:tool:stir", "bar:ice:stir.block", "bar:turn:stir.2", "bar:turn:stir.2", "bar:mix:stir", "bar:dress:olive")
    glass = page.locator(".br-transfer")
    glass.focus()
    for _ in range(7):
        page.keyboard.press("ArrowRight")
    page.keyboard.press("Enter")
    game.layout()
    assert "barShift" not in game.data()
    assert game.data()["l"]["cash"] == before["l"]["cash"] + 1100
    go("barview:book")
    assert "1 / 15" in page.locator(".br-book").inner_text()
    go("barview:menu", "bar:take", "yes")
    game.layout()
    assert page.locator(".br-ask .br-item").count() == 3
    go("bar:suggest:manhattan", "barview:pick:lime", "bar:gauge:lime.30", "bar:pour:lime.30",
       "barview:tool:stir", "bar:ice:stir.block", "bar:turn:stir.1", "bar:turn:stir.2", "bar:mix:stir")
    assert "多放" in page.locator(".br-spill").inner_text()
    go("bar:wash", "yes", "bar:quit", "yes")
    assert game.data()["l"]["cash"] == before["l"]["cash"] + 1100
    assert not page.locator(".br-stage").evaluate("el=>el.getAnimations({subtree:true}).length")
    go("bar:soft", "yes")
    paid = game.data()
    game.reload()
    assert game.data() == paid
    assert game.button("bar:return").is_visible()
    game.button("bar:watch:house").focus()
    page.keyboard.press("Enter")
    assert "无酒精" in page.locator(".br-bill").inner_text()
    assert not page.locator(".br-room").evaluate("el=>el.getAnimations({subtree:true}).length")
    game.layout()
    go("bar:sip", "yes", "bar:savor", "yes")
    assert game.data()["metabolism"]["dose"] == 0
    assert game.data()["l"]["cash"] == paid["l"]["cash"]
    assert game.button("bar:take").count()
    game.close()

    game = Game(browser, base, 1280, 850, True)
    page = game.page
    game.fixture(18, 3)
    game.go("nav:settings", "still", "close", "nav:history", "nav:jobs", "nav:bar")
    assert page.locator(".br-stage.br-arrive").count()
    page.wait_for_function("document.querySelector('.br-door').getBoundingClientRect().width > 0 && getComputedStyle(document.querySelector('.br-door')).visibility === 'hidden'")
    game.go("barview:demo")
    assert page.locator(".br-stage.br-do-shake .br-shake").count()
    film = page.locator(".br-shake image")
    assert film.get_attribute("href").endswith("bar-shake-roof.png")
    assert film.evaluate("""el => {
        const [roll] = el.getAnimations()
        const keys = roll.effect.getKeyframes()
        if (keys.length !== 25) return false
        roll.pause()
        const poses = keys.slice(0, -1).map((k, i) => {
            roll.currentTime = (k.offset + keys[i + 1].offset) * roll.effect.getTiming().duration / 2
            const m = new DOMMatrix(getComputedStyle(el).transform)
            return -m.m41 / 200 - 6 * m.m42 / 126
        })
        roll.play()
        return poses.every((pose, i) => pose === i)
    }""")
    assert game.button("barview:demo").evaluate("el=>getComputedStyle(el).backgroundColor") == "rgba(0, 0, 0, 0)"
    game.go("barview:list", "habit:bar:daiquiri", "yes")
    assert game.data()["metabolism"]["dose"] == 0
    assert page.locator(".br-do-order .br-docket").count()
    game.go("bar:watch:twist")
    assert page.locator(".br-do-shake .br-shake").count()
    assert game.data()["barShift"]["rim"] == "lemon"
    assert game.button("bar:take").count() == 0
    page.wait_for_function("getComputedStyle(document.querySelector('.br-serve')).opacity === '1' && getComputedStyle(document.querySelector('.br-shake')).opacity === '0'")
    game.go("barview:nose", "bar:sip", "yes")
    assert page.locator(".br-do-sip .br-hold").count()
    tasted = game.data()
    assert tasted["metabolism"]["dose"] > 0
    game.reload()
    assert game.data() == tasted
    assert not page.locator(".br-do-sip,.br-arrive").count()
    game.go("bar:return", "no")
    assert game.data() == tasted
    game.go("bar:return", "yes")
    assert page.locator(".br-do-return .br-returned").count()
    assert "barShift" not in game.data() and game.data()["l"] == tasted["l"]
    assert game.data()["metabolism"]["drinkAt"] == tasted["metabolism"]["drinkAt"]
    game.layout()
    game.go("close")
    assert not page.locator(".br-room").count()
    game.close()
    print("Bar entrance, recommendations, custom pours, keyboard, reload, closing and serving passed", flush=True)



def test_phone(browser, base, _work):
    game = Game(browser, base, 320, 640)
    page, go, data = game.page, game.go, game.data
    page.set_default_timeout(6000)
    page.emulate_media(reduced_motion="reduce")
    def seed(pro=False, reserve=False):
        page.evaluate("""([key,pro,reserve])=>{
          let s=W.create(2030)
          const play=(...args)=>{
            const result=W.step(s,...args)
            if(result.error)throw Error(result.error)
            s=result.s
          }
          play('take','jacket')
          play('leave')
          play('subscribe','fun',1)
          if(pro)play('subscribe','body',2)
          if(reserve) {
            play('subscribe','jobs',1)
            play('reserve','1:local:all','remote')
          } else {
            play('subscribe','shop',1)
            s.t=18*W.H
            play('open','shop')
            play('platform','takeout',Platform.ticket(s,Platform.basket(s,{t01:1}),Pickup.plate(s.loc)))
            s.p.charge=732
          }
          if(!W.validSave(s))throw Error('手机测试存档无效')
          localStorage[key]=JSON.stringify(s)
          localStorage['shangnanze.2030.pref.1']=JSON.stringify({still:true,sound:false,big:true})
        }""", [save_key,pro,reserve])
        game.reload()
    seed()
    assert not page.locator('.calendar[data-go]').count()
    go('nav:time')
    assert not page.locator('.sheet [data-go^="wait:"]').count()
    go('app:fun')
    assert 'mAh' not in page.locator('.sheet').inner_text()
    assert '倒计时 3 秒' in page.locator('.hs-shot').inner_text()
    game.layout()
    game.button('stream:next').press('Enter')
    assert data()['linqin']['seconds'] == 300
    assert '翻评论找结局' in page.locator('.hs-reel-actions').inner_text()
    page.wait_for_timeout(300)
    go('stream:next')
    assert data()['linqin']['seconds'] == 1200
    go('stream:due:1','yes')
    assert data()['t'] == data()['platform']['orders'][0]['due']
    assert data()['p']['charge'] == 350
    go('nav:aisle:orders','nav:pickup:1')
    finish_pickup(go,data()['platform']['orders'][0])
    go('close','nav:phone','nav:battery','nav:battery:today')
    assert '电池健康度' in page.locator('.hs-life').inner_text()
    assert '林檎短剧' in page.locator('.hs-usage-row').all_inner_texts()[0]
    assert not page.locator('.hs-usage-tabs, .hs-usage-plot, .hs-usage-row small').count()
    game.layout()
    seed(pro=True)
    go('nav:phone','app:fun')
    page.locator('#lq-stop').fill('18:27')
    go('stream:clock','yes')
    assert data()['linqin']['seconds'] == 1500
    go('close','nav:phone','nav:battery','nav:battery:today')
    graph = page.locator('.hs-chart input')
    graph.press('End')
    assert '18:00' in graph.get_attribute('aria-valuetext')
    assert '%' in page.locator('.hs-usage-row small').first.inner_text()
    go('nav:battery:week','nav:battery:week:fun')
    assert '林檎短剧' in page.locator('.hs-usage-plot').inner_text()
    assert 'mAh' in page.locator('.hs-usage-plot output').inner_text()
    game.layout()
    seed(reserve=True)
    before = data()
    go('nav:job')
    assert not game.button('replyJob').count()
    assert '货主会来电' not in page.locator('.sheet').inner_text()
    assert '10:15' not in page.locator('.sheet').inner_text()
    assert '10:45' not in page.locator('.sheet').inner_text()
    go('close','nav:phone','nav:battery','handset:off','no')
    assert data()==before
    go('handset:off','yes')
    assert data()['phoneOff'] and data()['t']==before['t']+180
    game.reload()
    go('nav:phone')
    assert not page.locator('.hs-launch, .hs-cell, .hs-signal').count()
    go('close','nav:time')
    assert not game.button('app:fun').count()
    go('walk:turn','close','nav:job')
    assert '未接来电' not in page.locator('.sheet').inner_text()
    assert not game.button('replyJob').count() and game.button('load').count()
    go('close','nav:phone','handset:on')
    assert data()['p']==before['p'] and 'phoneOff' not in data()
    assert '未接来电' in page.locator('.sheet').inner_text()
    game.layout()
    go('nav:job')
    assert '10:15' in page.locator('.sheet').inner_text()
    assert '10:45' not in page.locator('.sheet').inner_text()
    go('replyJob')
    assert 'replyBy' not in data()['job']
    assert game.button('load').count()
    seed(reserve=True)
    go('nav:phone','nav:battery','handset:off','yes','close','nav:time','walk:far','close')
    game.reload()
    go('nav:job')
    assert '未接来电' not in page.locator('.sheet').inner_text() and game.button('load').count()
    go('close','nav:phone','handset:on')
    assert not data()['job'] and '另找司机' in page.locator('.sheet').inner_text()
    game.layout()
    game.close()
    print('Shorts, orders, energy analysis, offline calls and job recovery passed',flush=True)


if __name__ == "__main__":
    check(test_masthead, test_layover, test_bar, test_payslip, test_first_night, run, test_city, test_quick, test_intake, test_collapse, test_phone)
