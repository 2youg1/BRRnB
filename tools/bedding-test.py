import runpy
from pathlib import Path

from retail_play import retail_go, finish_retail

web = runpy.run_path(str(Path(__file__).with_name("web-test.py")))
root = web["root"]


def shot(game, name):
    game.layout()
    page = game.page
    page.evaluate("document.fonts.ready")
    page.evaluate("Promise.all(Array.from(document.querySelectorAll('img.rt-textile'), img => img.decode()))")
    assert page.evaluate("s=>W.validSave(s)", game.data())
    (root / "local").mkdir(exist_ok=True)
    page.screenshot(path=root / "local" / ("depot-" + name + ".png"))


def visit(browser, base, width, height):
    touch = width < 600
    game = web["Game"](browser, base, width, height, touch=touch)
    p = game.page
    p.evaluate("""([key,big])=>{
      const s=W.step(W.create(2030,'easy'),'leave').s
      Object.assign(s,{loc:4,t:10*W.H,lastMeal:10*W.H,lastRest:2*W.H})
      if(!W.validSave(s))throw Error("街区测试存档无效")
      localStorage.setItem(key,JSON.stringify(s))
      localStorage.setItem('shangnanze.2030.pref.1',JSON.stringify({big,still:true,sound:false}))
    }""", [web['save_key'], touch])
    game.reload()
    first = game.data()

    def look(label, item):
        tab = p.locator(".rt-sections button").get_by_text(label, exact=True)
        if touch:
            tab.tap()
        else:
            tab.press("Enter")
        for _ in range(4):
            if game.button("retailview:look:" + item).count():
                break
            p.locator(".rt-arrow").last.click()
        shot(game, item + "-shelf-" + str(width))
        if item == "aWave" and touch:
            for w, h in [(844, 390), (320, 568), (768, 540), (568, 320)]:
                p.set_viewport_size({"width": w, "height": h})
                p.evaluate("new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))")
                assert label in p.locator(".rt-heading").inner_text()
                assert p.locator(".rt-rail").evaluate("""el => {
                    const clock = document.querySelector('.rt-clock').getBoundingClientRect()
                    const arrow = el.querySelector('.rt-arrow').getBoundingClientRect()
                    const foot = document.querySelector('.rt-foot').getBoundingClientRect()
                    return (clock.bottom <= arrow.top || clock.right <= arrow.left) && foot.bottom <= innerHeight
                }"""), (w, h)
        retail_go(p, "view:look:" + item)
        if item == "aWave" and touch:
            assert p.locator(".rt-paper").evaluate("""el =>
                el.getBoundingClientRect().bottom <= document.querySelector('.rt-choices').getBoundingClientRect().top""")
            p.set_viewport_size({"width": width, "height": height})
        shot(game, item + "-" + str(width))

    game.go("nav:area:4", "nav:aisle:depot", "retail:take:hand")
    look("被子", "qSand")
    retail_go(p, ":pick:qSand")
    look("床垫", "mDouble")
    retail_go(p, ":pick:mDouble")
    look("保暖毯", "wIvory")
    retail_go(p, ":pick:wIvory")
    look("隔音棉", "aWave")
    retail_go(p, ":cut:aWave")
    assert game.data()["retailShift"]["items"][-1]["qty"] == 15
    retail_go(p, "view:basket")
    shot(game, "cart-" + str(width))
    retail_go(p, "view:close")
    finish_retail(p, ":cabin")
    paid = game.data()
    assert paid["l"]["cash"] == first["l"]["cash"] - 205410
    assert paid["wallStock"] == {"aWave": 15, "wIvory": 1} and "wallPad" not in paid
    assert not game.button("cabin:line:wIvory").count()
    game.go("cabin:line:aWave")
    shot(game, "measure-" + str(width))
    game.go("yes")
    assert game.data()["wallStock"] == {"wIvory": 1}
    assert game.data()["wallPad"]["sound"] == "aWave"
    assert game.data()["t"] == paid["t"] + 3600
    p.locator("[data-vehicle][data-ready] .van-canvas").wait_for(timeout=120000)
    game.go("close", "nav:area:4", "nav:aisle:depot", "retail:take:hand")
    look("保暖毯", "wIvory")
    assert "14 ㎡" in game.button("retail:cut:wIvory").inner_text()
    retail_go(p, ":cut:wIvory")
    finish_retail(p, ":cabin")
    assert game.data()["l"]["cash"] == first["l"]["cash"] - 254564
    game.go("cabin:line:wIvory", "yes")
    state = game.data()
    assert state["wallPad"]["warm"] == "wIvory" and state["wallPad"]["sound"] == "aWave"
    assert "wallStock" not in state
    assert p.evaluate("s=>W.validSave(s)", state)
    game.close()
    print("东站门市、货架分区、补料、分层满贴和小数结算通过", width, height, flush=True)


def real_store(browser, base, _work):
    visit(browser, base, 390, 844)
    visit(browser, base, 1280, 800)


if __name__ == "__main__":
    web["check"](real_store)
