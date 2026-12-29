import os
import re
import runpy
from pathlib import Path

web = runpy.run_path(str(Path(__file__).with_name("web-test.py")))
stage = runpy.run_path(str(Path(__file__).with_name("stage-test.py")))
root = os.getenv("HAVEN_SHOTS")
Game = web["Game"]

def obj(g, key):
    return g.page.locator(f'[data-obj="{key}"]')

def center(g, key):
    r = obj(g, key).bounding_box()
    assert r, (key, g.errors)
    return r["x"] + r["width"]/2, r["y"] + r["height"]/2

def drag(g, start, target):
    m = g.page.mouse
    m.move(*center(g,start))
    m.down()
    m.move(*center(g,target),steps=7)
    m.up()
    assert not g.errors, g.errors

def photo(g, name):
    stage["full"](g, "haven")
    if root:
        g.page.mouse.move(1, 1)
        g.page.wait_for_timeout(265)
        g.page.screenshot(path=Path(root)/(name+".png"))
        print(name, g.page.locator(".hv-caption").inner_text(), flush=True)

def correct(g):
    i=int(obj(g,"ticket").get_attribute("aria-label").split()[-1])
    for lane in ["line0","line1"]:
        lo, hi = map(int,re.findall(r"\d+", obj(g,lane).get_attribute("aria-label")))
        if lo<=i<=hi:
            return lane
    raise AssertionError(i)

def desk(g,name):
    drag(g,"ticket",correct(g))
    photo(g,name+"desk")
    stamp="stamp"+str(1+"梅竹松".index(obj(g,"form").get_attribute("aria-label").split()[-1][0]))
    drag(g,stamp,"form")
    assert g.data()["havenShift"]["stamp"]
    photo(g,name+"money")
    drag(g,"wallet","slot")

def main(browser, url, _):
    g = Game(browser,url,1280,720)
    page,go = g.page,g.go
    page.set_default_timeout(7500)
    g.fixture(12,8)
    go("nav:area:8","nav:winter")
    photo(g,"entry")
    obj(g,"map").click()
    photo(g,"map")
    drag(g,"route","zone2")
    assert g.data()["coldRoute"]["zone"] == 2
    obj(g,"pack").click()
    photo(g,"pack")
    go("haven:page:hall")
    obj(g,"queue").click()
    photo(g,"queue")
    bad="line0" if correct(g)=="line1" else "line1"
    old=g.data()
    drag(g,"ticket",bad)
    photo(g,"error")
    assert old==g.data()
    desk(g,"")
    photo(g,"receipt")
    obj(g,"fold").click()
    go("haven:leave")
    page.evaluate("""key=>{
      const s=JSON.parse(localStorage.getItem(key))
      const t=10*W.D+21*W.H
      Object.assign(s,{t,lastMeal:t,lastRest:t-16*W.H})
      Supply.tick(s)
      if(!W.validSave(s))throw Error('无效宿舍测试存档')
      localStorage.setItem(key,JSON.stringify(s))
    }""",web["save_key"])
    g.reload()
    go("nav:area:8","nav:winter")
    obj(g,"queue").click()
    desk(g,"rent")
    photo(g,"bunk")
    if "红帘" in page.locator(".hv-caption").inner_text() or page.evaluate("key=>!Haven.cot(JSON.parse(localStorage.getItem(key))).plugged",web["save_key"]):
        gap=page.evaluate("key=>Haven.cot(JSON.parse(localStorage.getItem(key))).gap",web["save_key"])
        drag(g,"curtain","gap"+str(gap))
    drag(g,"roll","pillow")
    photo(g,"roll")
    obj(g,"lights").click()
    photo(g,"wake")
    assert g.data()["dream"]["kind"]=="berth",g.data()["havenShift"]
    g.close()

if __name__ == "__main__":
    web["check"](main)
