import json
import runpy
from pathlib import Path

web = runpy.run_path(str(Path(__file__).with_name("web-test.py")))
key = web["save_key"]
spare = key + ".prev"


def visit(context, url):
    page = context.new_page()
    page.set_default_timeout(45000)
    page.goto(url, wait_until="domcontentloaded")
    page.wait_for_selector('button[data-go="start"]')
    return page


def click(page, *actions):
    for action in actions:
        if action == "nav:time" and not page.locator('[data-go="nav:time"]:visible').count():
            click(page, "nav:maptools")
        page.locator(f'button[data-go="{action}"]:visible:not([inert] *)').first.click()


def warning(page, text):
    issue = page.locator(".cd-storage .cd-issue")
    issue.wait_for()
    assert text in issue.inner_text(), issue.inner_text()


def disk(page, slot=key):
    return page.evaluate("k => JSON.parse(localStorage.getItem(k))", slot)


def download(page, work, name, action="export"):
    with page.expect_download() as event:
        click(page, action)
    path = work / (name + ".json")
    event.value.save_as(path)
    content = json.loads(path.read_text(encoding="utf-8"))
    assert page.evaluate("s => W.validSave(W.restore(s))", content)
    return content


def advance(page, minutes, *, writable=True, backup=True):
    click(page, "nav:time")
    previous = disk(page)
    copy = disk(page, spare)
    for turn in range(1 + minutes // 15):
        before = disk(page)
        if turn == 0:
            click(page, "walk:far" if minutes == 60 else "walk:block")
        else:
            lane = page.locator('button[data-go^="transit:step:"][aria-label*="通行"]:visible')
            lane.first.click()
        if writable:
            assert before != disk(page)
            assert disk(page, spare) == (before if backup else None)
            previous = before
        else:
            assert disk(page) == previous and disk(page, spare) == copy
    assert not page.locator('.ts-scene').count()
    click(page, "close")
    return previous


def exercise(browser, url, work):
    errors = []
    context = browser.new_context(viewport={"width": 390, "height": 844})
    context.on("page", lambda page: page.on("pageerror", lambda e: errors.append(str(e))))
    context.add_init_script("""if(location.protocol==='http:')localStorage.setItem('shangnanze.2030.pref.1',JSON.stringify({still:true,sound:false}))""")
    first = visit(context, url)
    start = first.evaluate("""key=>{
        const s=W.step(W.create(2030),'leave').s
        if(!W.validSave(s))throw Error('初始存档无效')
        localStorage.setItem(key,JSON.stringify(s))
        return s
    }""", key)
    first.reload(wait_until="domcontentloaded")
    click(first, "continue")
    second = visit(context, url)
    click(second, "continue", "nav:settings")
    first.evaluate("localStorage.setItem('unrelated','yes')")
    assert not second.locator(".cd-issue").count()
    crossing = advance(first, 60)
    active = disk(first)
    assert crossing["transitShift"]["kind"] == "stroll" and crossing["t"] == start["t"] + 2700
    assert active["t"] == start["t"] + 3600 and disk(first, spare) == crossing
    warning(second, "另一个窗口")
    click(second, "close")
    advance(second, 30, writable=False)
    click(second, "nav:settings")
    warning(second, "暂停写入")
    draft = download(second, work, "other-tab")
    assert draft["t"] == start["t"] + 1800
    assert disk(second) == active and disk(first, spare) == crossing
    click(second, "home", "continue", "nav:settings")
    assert download(second, work, "in-memory") == draft
    assert disk(second) == active
    second.reload(wait_until="domcontentloaded")
    click(second, "continue", "nav:settings")
    assert download(second, work, "after-reload") == active
    second.close()
    print("Two tabs kept separate, stale export and reload passed", flush=True)

    first.evaluate("""k=>{
      const write=Storage.prototype.setItem
      window.rejectCount=0
      window.quota='once'
      Storage.prototype.setItem=function(id,v){
        if((id===k&&(quota==='always'||quota==='once'))||(id===k+'.prev'&&quota==='spare')){
          rejectCount++
          if(quota==='once')quota=''
          throw new DOMException('测试存储空间不足','QuotaExceededError')
        }
        return write.call(this,id,v)
      }
    }""", key)
    last = advance(first, 30)
    after = disk(first)
    assert first.evaluate("rejectCount") == 1
    assert last["t"] == active["t"] + 900 and disk(first, spare) == last
    assert after["t"] == active["t"] + 1800
    first.evaluate("quota='spare'")
    advance(first, 60, backup=False)
    click(first, "nav:settings")
    warning(first, "当前进度已保存")
    click(first, "close")
    current = disk(first)
    assert current["t"] == after["t"] + 3600 and disk(first, spare) is None
    first.evaluate("quota='always'")
    advance(first, 30, writable=False)
    click(first, "nav:settings")
    warning(first, "无法保存")
    pending = download(first, work, "full")
    assert pending["t"] == current["t"] + 1800 and disk(first) == current
    first.evaluate("quota=''")
    click(first, "home")
    assert disk(first) == pending and disk(first, spare) == current
    print("Storage quota retry, failed backup, unsaved export and recovery passed", flush=True)

    first.evaluate("k=>localStorage.setItem(k,'{')", key)
    first.reload(wait_until="domcontentloaded")
    click(first, "nav:settings")
    warning(first, "已读取最近")
    assert disk(first) == current and download(first, work, "restored") == current
    first.evaluate("k=>{localStorage.setItem(k,'{}');localStorage.removeItem(k+'.prev')}", key)
    first.reload(wait_until="domcontentloaded")
    click(first, "nav:settings")
    warning(first, "无法读取")
    assert not first.locator('[data-go="continue"]').count()
    assert first.locator('[data-go="export"]').is_disabled()
    with first.expect_file_chooser() as event:
        click(first, "import")
    event.value.set_files(work / "other-tab.json")
    click(first, "yes")
    assert disk(first) == draft
    print("Backup fallback, rejected damaged slot and manual restore passed", flush=True)
    context.close()

    context = browser.new_context()
    context.on("page", lambda page: page.on("pageerror", lambda e: errors.append(str(e))))
    context.add_init_script("""Object.defineProperty(window,'localStorage',{
      get(){throw new DOMException('测试存储权限拒绝','SecurityError')}
    })""")
    page = visit(context, url)
    click(page, "nav:settings")
    warning(page, "无法保存")
    click(page, "close", "start", "begin", "yes", "opening:skip", "leave", "yes", "opening:skip", "nav:settings")
    warning(page, "无法保存")
    assert download(page, work, "denied")["mode"] == "city"
    context.close()
    assert not errors, errors
    print("Denied access still allows play and export", flush=True)


def transfer(browser, url, work):
    errors = []

    def open_game(width):
        context = browser.new_context(viewport={"width": width, "height": 844})
        context.grant_permissions(["clipboard-read", "clipboard-write"], origin=url.rstrip("/"))
        context.on("page", lambda page: page.on("pageerror", lambda e: errors.append(str(e))))
        context.add_init_script("""if(location.protocol==='http:')localStorage.setItem('shangnanze.2030.pref.1',JSON.stringify({still:true,sound:false}))""")
        return visit(context, url)

    def load_to(page, name):
        with page.expect_file_chooser() as chooser:
            click(page, "import")
        chooser.value.set_files(work / (name + ".json"))

    first = open_game(390)
    click(first, "start")
    field = first.locator("#start-seed")
    field.fill("BRR-123")
    click(first, "begin")
    assert disk(first) is None and field.is_visible()
    field.fill("上南泽")
    first.locator("#start-savings").fill("99999")
    assert first.locator("#start-savings").input_value() == "9999"
    click(first, "contract:savings:3000", "contract:months:1", "contract:months:2")
    assert field.input_value() == "上南泽"
    click(first, "begin", "opening:skip", "leave", "yes", "opening:skip", "nav:settings")
    opening = disk(first)
    code = first.locator("#world-seed").inner_text()
    assert code == opening["seed"] == "BRR-6B5E-631B-B073-51F7" and opening["l"]["cash"] == 1000000
    click(first, "copyseed")
    first.wait_for_function("async code => await navigator.clipboard.readText() === code",arg=code)
    click(first, "close", "nav:phone", "nav:assistant")
    assert first.locator(".qd-compose").is_visible()
    assert first.locator(".qd-until").inner_text().startswith("大白龙")
    first.locator('[data-q="provider:m"]').click()
    assert not first.locator(".qd-compose").count()
    assert first.locator(".qd-meme").is_visible()
    click(first, "aiPlan:m", "yes")
    member = disk(first)
    assert member["l"]["cash"] == opening["l"]["cash"] - 15900
    question = "小窗 321 这里玻璃上都是水，怎么办？"
    write = first.locator(".qd-compose input")
    write.fill(question)
    assert disk(first) == member
    write.press("Enter")
    first.wait_for_function("k=>!!JSON.parse(localStorage[k]).chats",arg=key)
    click(first, "close", "nav:settings")
    full = download(first, work, "full-world")
    shared = download(first, work, "share-world", "share")
    assert full == disk(first) and full["t"] > member["t"]
    assert full["p"]["charge"] < member["p"]["charge"]
    assert question == full["chats"]["m"][-1]["question"]
    assert "玻璃上的鱼" in full["chats"]["m"][-1]["answer"]
    assert "小窗 321" not in json.dumps(shared,ensure_ascii=False)
    assert shared == {k:v for k,v in full.items() if k != "chats"}
    first.context.close()

    other = open_game(1280)
    click(other, "nav:settings")
    load_to(other, "share-world")
    assert "不含问津对话。" in other.locator(".save-ticket").inner_text()
    assert code in other.locator(".save-ticket").inner_text()
    assert disk(other) is None and not other.locator('[data-go="backuphere"]').count()
    click(other, "yes")
    assert disk(other) == shared
    click(other, "nav:phone", "nav:assistant")
    assert other.locator(".qd-compose").is_visible()
    click(other, "close", "nav:settings", "home", "start")
    other.locator("#start-seed").fill("  " + code.lower() + "  ")
    click(other, "begin", "yes", "opening:skip", "leave", "yes", "opening:skip", "nav:settings")
    assert disk(other) == opening
    load_to(other, "full-world")
    assert "含问津对话。" in other.locator(".save-ticket").inner_text()
    assert "不含问津对话" not in other.locator(".save-ticket").inner_text()
    assert code in other.locator(".save-ticket").inner_text()
    assert download(other, work, "before-restore", "backuphere") == opening
    click(other, "no")
    assert disk(other) == opening
    load_to(other, "full-world")
    click(other, "yes")
    assert disk(other) == full and disk(other, spare) == opening
    other.reload(wait_until="domcontentloaded")
    click(other, "continue", "nav:phone", "nav:assistant")
    assert question in other.locator(".sheet").inner_text()
    click(other, "close", "nav:settings")
    other.set_viewport_size({"width": 568, "height": 320})
    click(other, "large")
    load_to(other, "share-world")
    ticket = other.locator(".save-ticket")
    assert "不含问津对话。载入后，本机的对话也会被替换。" in ticket.inner_text()
    focus = "document.activeElement.dataset.go"
    assert other.evaluate(focus) == "backuphere"
    with other.expect_download() as event:
        other.keyboard.press("Enter")
    assert json.loads(event.value.path().read_text(encoding="utf-8")) == full
    for w, h in [(568, 320), (480, 270), (320, 568)]:
        other.set_viewport_size({"width": w, "height": h})
        assert ticket.evaluate("""el => {
            const toast = document.querySelector('#notice.visible')?.getBoundingClientRect()
            return el.scrollHeight <= el.clientHeight + 1 && el.scrollWidth <= el.clientWidth + 1 &&
              [...el.querySelectorAll('button')].every(b => {
                const r = b.getBoundingClientRect()
                return r.height >= 44 && r.bottom <= innerHeight && r.top >= (toast?.bottom || 0)
              })
        }"""), (w, h)
    other.set_viewport_size({"width": 568, "height": 320})
    for expected in ("no", "yes", "backuphere"):
        other.keyboard.press("Tab")
        assert other.evaluate(focus) == expected
    other.keyboard.press("Escape")
    assert other.evaluate(focus) == "import"
    assert disk(other) == full and disk(other, spare) == opening
    for text, message in [
        ("{", "JSON"),
        (json.dumps({"schema_version": 2}), "更新的游戏版本"),
        (json.dumps({**full, "sleep": {}}), "缺少必要记录"),
        ("雪"*1000001,"3 MB"),
    ]:
        (work / "invalid.json").write_text(text,encoding="utf-8")
        load_to(other, "invalid")
        other.wait_for_function("text=>document.getElementById('notice').textContent.includes(text)",arg=message)
        assert not other.locator(".save-ticket").count()
        assert disk(other) == full and disk(other, spare) == opening
    other.context.close()
    assert not errors, errors
    print("Seed replay, paid knowledge, full backup, private copy, preview, rollback and cross-profile transfer passed",flush=True)


def late_game(browser, url, work):
    errors = []
    context = browser.new_context(viewport={"width": 390, "height": 844}, reduced_motion="reduce")
    context.on("page", lambda page: page.on("pageerror", lambda e: errors.append(str(e))))
    page = visit(context, url)
    page.evaluate("""() => {
      const slot = Slot.open()
      slot.configure({still:true, sound:false, big:true})
      const city = W.step(W.create(2030), 'leave').s
      const joined = W.step(city, 'aiPlan', 'c').s
      let s = W.step(joined, 'ask', 'c', {id:'', text:'下雪了，公厕在哪里？'}).s
      for (let i = 0; i < 1800; i++) s.history.push({at:s.t, title:'街口 '+i, text:'沿着车辙往前走。'})
      if (!slot.write(s)) throw Error(slot.notice)
      for (const id of ['toilet-0', '']) {
        const turn = W.step(s, 'mark', id)
        if (turn.error || turn.s.t !== s.t || !slot.write(turn.s)) throw Error(turn.error || slot.notice)
        s = turn.s
      }
    }""")
    page.reload(wait_until="domcontentloaded")
    click(page, "continue", "nav:phone", "nav:assistant")
    original = page.evaluate("Slot.open().value")
    assert "waypoint" not in original and len(original["history"]) >= 1800
    second = visit(context, url)
    click(second, "continue", "nav:settings")
    button = page.locator('button[data-go="nav:mark:toilet-0"]:visible').first
    button.focus()
    page.keyboard.press("Enter")
    page.wait_for_function("() => Slot.open().value.waypoint === 'toilet-0'")
    active = page.evaluate("Slot.open().value")
    assert active["t"] == original["t"] and active["history"] == original["history"]
    assert page.evaluate("""key => {
        const copy = k => JSON.parse(localStorage[k])[0]
        return copy(key) !== copy(key+'.prev') &&
          localStorage[key].length * 2 < Slot.exportText(Slot.open().value).length
    }""", key)
    warning(second, "另一个窗口")
    assert download(second, work, "older-world") == original
    second.close()
    page.reload(wait_until="domcontentloaded")
    click(page, "continue", "nav:settings")
    assert download(page, work, "late-world") == active
    assert download(page, work, "late-share", "share") == {k: v for k, v in active.items() if k != "chats"}
    recipient = browser.new_context(reduced_motion="reduce")
    recipient.on("page", lambda tab: tab.on("pageerror", lambda e: errors.append(str(e))))
    target = visit(recipient, url)
    click(target, "nav:settings")
    with target.expect_file_chooser() as chooser:
        click(target, "import")
    chooser.value.set_files(work / "late-world.json")
    click(target, "yes")
    target.wait_for_function("() => Slot.open().value?.waypoint === 'toilet-0'")
    assert target.evaluate("Slot.open().value") == active
    recipient.close()
    page.evaluate("""key => {
      localStorage.removeItem(key+'.journals.'+JSON.parse(localStorage[key])[0])
    }""", key)
    page.reload(wait_until="domcontentloaded")
    click(page, "nav:settings")
    warning(page, "已读取最近")
    assert download(page, work, "late-recovered") == original
    click(page, "close", "continue", "nav:settings", "abandon", "yes")
    page.wait_for_selector('button[data-go="start"]')
    assert page.evaluate("""key => localStorage[key] === 'null' &&
        !Object.keys(localStorage).some(k => k.startsWith(key+'.')) &&
        Slot.open().preferences().big""", key)
    page.reload(wait_until="domcontentloaded")
    page.wait_for_selector('button[data-go="start"]')
    assert not page.locator('[data-go="continue"]').count()
    context.close()
    assert not errors, errors
    print("Long journals, keyboard mark, stale copy, recovery, private export and deletion passed", flush=True)


if __name__ == "__main__":
    web["check"](exercise, transfer, late_game)
