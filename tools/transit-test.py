import json
import os
import runpy
import subprocess
from pathlib import Path

web = runpy.run_path(str(Path(__file__).with_name("web-test.py")))
passenger = json.loads(subprocess.check_output(["node", "-e", """
for (const f of ['power','cargo','ledger','incidents','world']) require('./game/'+f)
const s=W.step(W.create(2030),'leave').s
const seller=W.step(s,'garage','review','sell').s
console.log(JSON.stringify(require('./tools/motors-service').transact(seller,'sell')))
"""], cwd=web["root"]))


def start(g, origin=2, end=23, minute=1080, large=False, motion=False):
    p = g.page
    p.evaluate("""([key,s,loc,m])=>{
      Object.assign(s,{loc,t:m*60,lastRest:(m-240)*60,lastMeal:(m-120)*60,pressureTable:[],schedule:[]})
      if(!W.validSave(s)) throw Error('无效的乘车存档')
      localStorage.setItem(key,JSON.stringify(s))
    }""", [web["save_key"], passenger, origin, minute])
    g.reload()
    if large:
        g.go("nav:settings", "large", "close")
    if motion:
        g.go("nav:settings", "still", "close")
    g.go("atlas", "nav:area:" + str(end))
    g.button("travel:" + str(end)).click()
    p.wait_for_selector(".ts-stop")
    assert g.data()["loc"] == origin


def part(g, name):
    return g.page.locator('.ts-scene [data-part="' + name + '"]')


def read(g, name):
    return part(g, name).inner_text()


def aim(g, name):
    r = part(g, name).bounding_box()
    return r["x"] + r["width"] * .5, r["y"] + r["height"] * .5


def hold(g, name, target):
    mouse = g.page.mouse
    mouse.move(*aim(g, name))
    mouse.down()
    mouse.move(*target, steps=5)


def screenshot(g, work, label):
    p = g.page
    g.layout()
    if p.locator(".ts-scene").count():
        box = p.locator("#panels > .sheet.stage.transit > .scroll").bounding_box()
        assert all(abs(box[k] - v) < 1 for k, v in dict(x=0, y=0, **p.viewport_size).items()), box
        faults = p.locator(".ts-scene button").evaluate_all("""items=>items.flatMap(el=>{
          const r=el.getBoundingClientRect()
          if(r.x<-.5 || r.y<-.5 || r.right>innerWidth+.5 || r.bottom>innerHeight+.5 ||
              r.width<43.9 || r.height<43.9)return [el.dataset.part]
          const top=document.elementFromPoint(r.x+r.width*.5,r.y+r.height*.5)
          if (!el.contains(top) && !(el.dataset.part.startsWith('lane') && top.dataset.part==='walker'))
            return [el.dataset.part+'→'+top.className]
          return []
        })""")
        assert not faults, (label, p.viewport_size, faults)
    where = Path(os.environ.get("TRANSIT_ALBUM", work))
    where.mkdir(exist_ok=True, parents=True)
    p.wait_for_timeout(120)
    p.screenshot(path=str(where / f'{p.viewport_size["width"]}-{label}.png'))
    assert not g.errors, g.errors


def step(g):
    lanes = [read(g, name) for name in ("lane0", "lane1")]
    name = "lane" + str(lanes.index("↑"))
    part(g, name).click()


def interrupted(g):
    p = g.page
    state = g.data()
    p.keyboard.press("Escape")
    assert p.locator("#panels.resting").count() == 1, p.locator("body").inner_text()[-160:]
    p.keyboard.press("b")
    p.keyboard.press("ArrowDown")
    assert state == g.data()
    g.go("close")
    assert state == g.data()


def desktop(browser, base, work):
    g = web["Game"](browser, base, 1280, 720, sound=True)
    start(g, motion=True)
    p = g.page
    key = p.keyboard.press
    cash = g.data()["l"]["cash"]
    shot = lambda tag: screenshot(g, work, tag)
    assert "南湾科创园" in read(g, "across") and "百年床铺" in read(g, "front")
    shot("stop")
    key("m")
    shot("map")
    assert "298 路" in read(g, "route0")
    part(g, "route1").click()
    assert "67 路" in read(g, "front")
    key("m")
    key("1")
    key("c")
    shot("street")
    assert "红灯" in read(g, "lane0")
    x, y = aim(g, "walker")
    hold(g, "walker", (960, y - 107))
    p.mouse.up()
    assert g.data()["transitShift"]["foot"]["progress"] == 2
    g.reload()
    assert g.data()["transitShift"]["foot"]["progress"] == 2
    shot("midstep")
    key("ArrowDown")
    key("Shift+ArrowRight")
    assert g.data()["transitShift"]["foot"]["progress"] == 1
    key("ArrowRight")
    shot("far")
    key("ArrowLeft")
    assert "南湾科创园" in read(g, "front")
    part(g, "door").click()
    assert "¥6" in read(g, "fare")
    shot("reader")
    before = g.data()
    hold(g, "card", (430, 130))
    p.mouse.up()
    assert before == g.data()
    shot("misread")
    hold(g, "card", aim(g, "pad"))
    alt = browser.new_page()
    alt.bring_to_front()
    p.wait_for_timeout(75)
    if p.evaluate("document.hasFocus()"):
        p.evaluate("window.dispatchEvent(new Event('blur'))")
    p.bring_to_front()
    p.evaluate("window.dispatchEvent(new Event('focus'))")
    p.mouse.up()
    assert before == g.data()
    alt.close()
    hold(g, "card", aim(g, "pad"))
    web["freeze_and_return"](p)
    p.mouse.up()
    assert before == g.data()
    hold(g, "card", aim(g, "pad"))
    shot("tap")
    p.mouse.up()
    assert g.data()["l"]["cash"] == cash - 600
    assert "西山大学城" in read(g, "display")
    p.wait_for_timeout(1080)
    shot("ride")
    p.mouse.move(490, 367)
    p.mouse.down()
    p.mouse.move(745, 302, steps=8)
    p.mouse.up()
    x, y = aim(g, "rail")
    hold(g, "rail", (x - 384, y + 82))
    p.mouse.up()
    assert "西山大学城" in read(g, "display")
    hold(g, "rail", (x - 17, y + 84))
    shot("hand")
    p.mouse.up()
    assert "南湾科创园" in read(g, "display")
    interrupted(g)
    key("b")
    g.reload()
    assert "下车灯" in read(g, "bell")
    shot("bell")
    key("Space")
    shot("doors")
    part(g, "out").click()
    assert "298 路" in read(g, "front")
    shot("transfer")
    key("m")
    shot("single")
    key("m")
    key("Enter")
    assert "换乘票" in read(g, "card")
    shot("ticket")
    part(g, "card").click()
    part(g, "pad").click()
    assert g.data()["l"]["cash"] == cash - 600
    key("Space")
    assert "会展后街" in read(g, "display")
    key("b")
    key("Space")
    part(g, "out").click()
    assert g.data()["loc"] == 23 and g.data()["l"]["cash"] == cash - 600
    assert "会展后街" in p.locator(".ra-chart svg").get_attribute("aria-label")
    shot("curb")
    g.close()
    print("傍晚走到对面，乘 70 路到南湾换 298 路。刷卡、拖环、存读、失焦、冻结和换乘通过。", flush=True)


def alternate(browser, base, work):
    g = web["Game"](browser, base, 960, 760)
    start(g)
    p = g.page
    key = p.keyboard.press
    shot = lambda tag: screenshot(g, work, tag)
    origin = g.data()
    cash = origin["l"]["cash"]
    def restart():
        p.evaluate("([k,s])=>localStorage.setItem(k,JSON.stringify(s))", [web["save_key"], origin])
        g.reload()
    def ride():
        key("c")
        key("ArrowRight")
        key("ArrowLeft")
        key("Enter")
        part(g, "card").click()
        part(g, "pad").click()
    ride()
    key("b")
    key("Space")
    early = g.data()
    key("Enter")
    assert g.data()["loc"] == 8 and g.data()["l"]["cash"] == cash - 600
    assert p.locator(".ra-chart svg").get_attribute("aria-label") == "沿河老城到西山大学城"
    shot("early")
    p.evaluate("([k,s])=>localStorage.setItem(k,JSON.stringify(s))", [web["save_key"], early])
    g.reload()
    part(g, "back").click()
    step(g)
    step(g)
    g.go("transit:hail", "transitview:card", "transit:tap")
    key("Space")
    key("Enter")
    assert g.data()["loc"] == 2 and g.data()["l"]["cash"] == cash - 900
    assert p.locator(".ra-chart svg").get_attribute("aria-label") == "沿河老城到西山大学城，折返"
    shot("return")
    restart()
    ride()
    key("Space")
    key("b")
    key("Space")
    key("Enter")
    key("x")
    assert g.data()["loc"] == 11 and g.data()["l"]["cash"] == cash - 600
    assert p.locator(".ra-chart svg").get_attribute("aria-label") == "沿河老城到西山大学城到南湾科创园"
    shot("short")
    restart()
    g.go("transit:hail", "transitview:card", "transit:tap")
    key("Space")
    key("Enter")
    shot("wrong")
    key("f")
    step(g)
    step(g)
    key("x")
    assert g.data()["loc"] == 2 and g.data()["l"]["cash"] == cash - 300
    assert p.locator(".ra-chart").count() == 0
    start(g, 0, 2, 1411)
    assert "末班已过" in read(g, "front")
    shot("closed")
    part(g, "door").click()
    assert g.data()["t"] == (1411 + 3 + 30) * 60
    assert "首班未到" in read(g, "front")
    assert "候车" in read(g, "door")
    shot("night")
    for _ in range(12):
        if "候车" not in read(g, "door"):
            break
        part(g, "door").click()
    assert "上车" in read(g, "door")
    part(g, "door").click()
    assert g.data()["t"] == (1440 + 303) * 60
    shot("morning")
    g.close()
    print("提前下车、掉头、坐反、换乘离开和等隔日首班通过。", flush=True)


def touch(browser, base, work):
    g = web["Game"](browser, base, 320, 720, touch=True)
    start(g, large=True)
    p = g.page
    shot = lambda tag: screenshot(g, work, tag)
    tap = lambda name: part(g, name).tap()
    cash = g.data()["l"]["cash"]
    shot("stop")
    tap("poster")
    shot("map")
    tap("route0")
    tap("across")
    shot("street")
    tap("signal")
    tap("pace")
    tap("lane0")
    shot("far")
    tap("lane0")
    tap("door")
    shot("reader")
    tap("card")
    tap("pad")
    shot("ride")
    tap("rail")
    tap("rail")
    assert "坐过" in p.locator(".ts-hint").inner_text()
    shot("miss")
    tap("out")
    shot("lost")
    tap("foot")
    shot("recover")
    step(g)
    step(g)
    assert "298 路" in read(g, "front")
    tap("door")
    shot("ticket")
    tap("card")
    tap("pad")
    tap("rail")
    tap("bell")
    tap("rail")
    shot("door")
    tap("out")
    assert g.data()["loc"] == 23 and g.data()["l"]["cash"] == cash - 600
    shot("curb")
    g.close()
    print("窄屏大字触屏过站，步行补救后原票换乘通过。", flush=True)


def payment(browser, base, work):
    g = web["Game"](browser, base, 1024, 640)
    start(g, 0, 2)
    g.go("transit:hail")
    p = g.page
    p.evaluate("""key=>{
      const s=JSON.parse(localStorage.getItem(key))
      s.p.charge=0
      Ledger.post(s.l,'notes-in','存入现钞',0,s.t,-s.l.notes)
      if(!W.validSave(s))throw Error('黑屏测试存档异常')
      localStorage.setItem(key,JSON.stringify(s))
    }""", web["save_key"])
    g.reload()
    assert "没亮" in read(g, "pad")
    blocked = g.data()
    g.go("transitview:card", "transit:tap")
    assert blocked == g.data()
    screenshot(g, work, "dark")
    p.evaluate("""key=>{
      const s=JSON.parse(localStorage.getItem(key))
      Ledger.post(s.l,'notes-out','取出纸币',0,s.t,300)
      if(!W.validSave(s))throw Error('现钞测试存档异常')
      localStorage.setItem(key,JSON.stringify(s))
    }""", web["save_key"])
    g.reload()
    assert "投钞" in read(g, "pad")
    screenshot(g, work, "notes")
    hold(g, "card", aim(g, "pad"))
    p.mouse.up()
    assert g.data()["l"]["notes"] == 0
    assert g.data()["l"]["entries"][-1]["channel"] == "paper"
    g.drive()
    assert g.data()["loc"] == 2
    g.close()
    print("付款码熄灭时拒付，现钞投入并入账通过。", flush=True)


def wide(browser, base, work):
    g = web["Game"](browser, base, 812, 390, touch=True)
    start(g)
    shot = lambda tag: screenshot(g, work, tag)
    shot("stop")
    g.go("transitview:map")
    shot("map")
    g.go("transitview:map", "transit:cross")
    shot("street")
    step(g)
    step(g)
    g.go("transit:hail")
    shot("reader")
    g.go("transitview:card", "transit:tap")
    shot("ride")
    g.drive()
    assert g.data()["loc"] == 23
    g.close()
    print("横屏换乘通过。", flush=True)


if __name__ == "__main__":
    web["check"](desktop, alternate, touch, wide, payment, history=True)
