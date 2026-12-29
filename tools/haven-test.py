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
    if root and name in {"entry","queue","bunk","roll","small","smallmap","smallpack","aided","wake","error","receipt","shelter"}:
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
    for gap in page.locator('[data-obj^="gap"]').all():
        if "在飘" in gap.get_attribute("aria-label"):
            drag(g,"curtain",gap.get_attribute("data-obj"))
            break
    drag(g,"roll","pillow")
    photo(g,"roll")
    state = g.data()
    go("escape")
    assert page.locator("#panels.resting").count()
    go("close")
    g.reload()
    assert g.data()==state
    obj(g,"alarm").focus()
    page.keyboard.press("ArrowRight")
    assert g.data()["havenShift"]["alarm"]==90
    obj(g,"lights").focus()
    page.keyboard.press("Enter")
    photo(g,"wake")
    assert g.data()["dream"]["kind"]=="berth",g.data()["havenShift"]
    g.close()

def mobile(browser,url,_):
    g = Game(browser,url,320,568,touch=True)
    page,go = g.page,g.go
    page.set_default_timeout(8500)
    page.evaluate("""key=>{
      const s=W.create(2030,'ice')
      localStorage.setItem(key, JSON.stringify(s))
      localStorage.setItem('shangnanze.2030.pref.1',JSON.stringify({sound:false,still:true,big:true}))
    }""",web["save_key"])
    g.reload()
    go("nav:area:4","nav:winter")
    photo(g,"small")
    obj(g,"map").tap()
    photo(g,"smallmap")
    obj(g,"pack").tap()
    photo(g,"smallpack")
    obj(g,"patch").tap()
    obj(g,"bed").tap()
    assert g.data()["bedPatch"]
    g.reload()
    assert g.data()["bedPatch"]
    obj(g,"cloth").tap()
    obj(g,"coat").tap()
    assert g.data()["localHeat"]["liner"]
    page.evaluate("""key=>{
      const s=JSON.parse(localStorage.getItem(key))
      s.frost={at:s.t,load:80,numb:80,bite:50,damp:2,pernio:0,flare:0,seen:false}
      localStorage.setItem(key, JSON.stringify(s))
    }""",web["save_key"])
    g.reload()
    go("haven:rescue:shelter")
    assert g.data()["frost"]["seen"]
    photo(g,"aided")
    page.set_viewport_size({"width":1024,"height":768})
    page.wait_for_timeout(100)
    obj(g,"fold").click()
    photo(g,"shelter")
    g.close()

if __name__ == "__main__":
    web["check"](main,mobile)
