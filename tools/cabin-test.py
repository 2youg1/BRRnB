from outpatient_play import finish as finish_clinic
from power_bay_play import finish as power_bay
import runpy
from pathlib import Path

web = runpy.run_path(str(Path(__file__).with_name("web-test.py")))
key = web["save_key"]


def restore(game, script):
    game.page.evaluate("""key => {
        const step=(s,...args)=>{
          const next=W.step(s,...args)
          if(next.error) throw Error(args.join(':')+' '+next.error)
          return next.s
        }
        let s=JSON.parse(localStorage.getItem(key))
        """ + script + """
        if (!W.validSave(s)) throw Error('测试存档校验不通过')
        localStorage.setItem(key,JSON.stringify(s))
    }""", key)
    game.reload()


def dimensions(game):
    page = game.page
    viewport = page.viewport_size
    for w, h in [(320, 568), (390, 844), (568, 320), (1280, 800)]:
        page.set_viewport_size({"width": w, "height": h})
        game.layout()
        issues = page.evaluate("""() => {
            const nodes = [...document.querySelectorAll(':is(.kb-console,.kb-heat) :is(summary,button,.kb-locked,dd,strong,small)')]
            return nodes.filter(el=>el.offsetWidth && (el.scrollWidth>el.clientWidth+2 ||
                el.matches('summary,button') && el.offsetHeight<44)).map(el=>el.outerHTML.slice(0,180))
        }""")
        assert not issues, (w, h, issues)
    page.set_viewport_size(viewport)


def test_warmers(browser, url, _work):
    class TouchBrowser:
        def new_page(self, **options):
            return browser.new_page(has_touch=True, **options)

    g = web["Game"](TouchBrowser(), url, 390, 844)
    page, go, data = g.page, g.go, g.data
    go("start", "begin", "opening:skip", "leave", "yes", "opening:skip", "nav:rest")
    assert "最多拆" not in page.locator(".kb-rest").inner_text()
    air = page.locator(".kb-console summary")
    heat = page.locator(".kb-heat summary")
    air.press("ArrowRight")
    air.press("ArrowDown")
    assert page.evaluate("document.activeElement.dataset.go") == "air:vent"
    start = data()
    page.keyboard.press("Enter")
    assert data()["cabin"]["vent"] and data()["t"] - start["t"] == 300
    assert page.locator(".kb-console details[open]").count() == 1
    assert page.evaluate("document.activeElement.dataset.go") == "air:vent"
    heat.press("Space")
    go("nav:rest:90")
    assert page.locator("[data-kb-fold][open]").count() == 2
    dimensions(g)
    before = data()
    go("heatkit:buy:palm")
    assert "¥68" in page.locator(".confirm").inner_text()
    go("no")
    assert data() == before and page.locator("[data-kb-fold][open]").count() == 2
    go("heatkit:buy:palm", "yes")
    assert before["l"]["cash"] - data()["l"]["cash"] == 6800
    assert data()["t"] - before["t"] == 4 * 60 and data()["localHeat"]["cell"] > 0
    assert page.locator("[data-kb-fold][open]").count() == 2
    go("heatkit:liner:on")
    assert data()["localHeat"]["liner"] and "已加隔层" in heat.inner_text()
    go("heatkit:liner:off", "heatkit:palm:high")
    assert not data()["localHeat"]["liner"]
    assert data()["localHeat"]["mode"] == 2
    assert page.locator(".kb-heat .kb-air-news").is_visible()
    heat.press("ArrowLeft")
    assert page.locator(".kb-heat .kb-air-news").is_visible()
    heat.press("Enter")
    go("heatkit:stop:all")
    assert data()["localHeat"]["mode"] == 0
    go("close", "nav:items")
    heat.tap()
    go("heatkit:buy:bottle", "yes", "heatkit:fill:shop")
    assert data()["localHeat"]["filled"] == data()["t"]
    assert data()["l"]["cash"] == before["l"]["cash"] - 9200
    go("heatkit:stop:all", "close", "nav:items", "nav:care")
    heat.tap()
    assert g.button("heatkit:fill:shop").count()
    dimensions(g)
    saved = data()
    g.reload()
    assert data() == saved
    restore(g, """
        s=step(W.create(2030),'leave')
        s.p.charge=0
    """)
    go("nav:items")
    heat.tap()
    before = data()
    go("heatkit:buy:bottle", "yes")
    assert data()["p"]["charge"] == 0
    assert before["l"]["cash"] - data()["l"]["cash"] == 2200
    g.close()
    print("Hand warmers, bottle, manual vent, payment, keyboard, focus, reload and four layouts passed")


def test_workshop(browser, url, _work):
    g = web["Game"](browser, url, 320, 568)
    page, go, data = g.page, g.go, g.data
    g.fixture(10, 0)
    go("nav:cargo", "nav:cabin")
    meter = page.locator(".kb-console")
    assert meter.locator("details[open]").count() == 1
    assert "无探头" in meter.inner_text()
    assert not g.button("air:fit").count()
    go("nav:retrofit", "retrofitview:bin:heat", "retrofit:pick:cell")
    power_bay(g)
    go("close", "nav:cargo", "nav:cabin")
    before = data()
    go("air:fit")
    power_bay(g,until="slip")
    assert "¥158" in page.locator(".pb-form").inner_text()
    power_bay(g)
    assert before["l"]["cash"] - data()["l"]["cash"] == 15800
    assert data()["t"] - before["t"] == 45 * 60 and data()["cabinAir"]["fan"] == "auto"
    assert "未装电池" in meter.inner_text()
    assert not g.button("air:high").count()
    assert not page.locator(".kb-spinning").count()
    go("nav:retrofit", "retrofitview:bin:cells", "retrofit:pick:order-rent")
    power_bay(g)
    restore(g, """
        s.lastMeal=s.lastRest=s.t=HousePower.status(s).order.ready
        Supply.tick(s)
    """)
    go("nav:area:0","nav:retrofit","retrofitview:bin:cells","retrofit:pick:collect")
    power_bay(g)
    go("close","nav:cargo", "nav:cabin")
    assert "ppm" in meter.inner_text()
    for mode in ["high", "off", "auto", "low"]:
        go("air:" + mode)
        assert data()["cabinAir"]["fan"] == mode
        assert meter.locator("details[open]").count() == 1
        spinning = page.evaluate("s=>CabinAir.panel(s).spinning", data())
        assert bool(page.locator(".kb-spinning").count()) == spinning
    assert not meter.evaluate("el=>el.getAnimations({subtree:true}).some(a=>a.animationName==='kb-spin')")
    page.evaluate("""
        localStorage.setItem('shangnanze.2030.pref.1',JSON.stringify({still:false,big:true,sound:false}))
    """)
    page.emulate_media(reduced_motion="no-preference")
    g.reload()
    go("nav:rest")
    assert meter.evaluate("el=>el.getAnimations({subtree:true}).some(a=>a.animationName==='kb-spin')")
    page.emulate_media(reduced_motion="reduce")
    assert not meter.evaluate("el=>el.getAnimations({subtree:true}).some(a=>a.animationName==='kb-spin')")
    meter.locator("summary").click()
    dimensions(g)
    restore(g, """
        s.cabin=Moisture.initial({...W.weather(s),temp:2,rh:99})
        s.cabin.glass=-6
    """)
    go("nav:rest")
    assert not page.locator(".kb-window .kb-glass-wet").count()
    assert "凝露" in meter.locator("summary").inner_text()
    meter.locator("summary").click()
    assert "ppm" not in meter.inner_text()
    dimensions(g)
    restore(g, """
        s.cabinAir.ice=100
        s.cabin.water=60
        s.cabin.frost=60
    """)
    go("nav:rest")
    assert page.locator(".kb-window .kb-glass-wet").count() == 2
    assert "白霜" in page.locator(".kb-bedtime").inner_text()
    assert "风机冻堵" in meter.locator("summary").inner_text()
    meter.locator("summary").click()
    assert not g.button("air:high").count()
    go("air:clear")
    assert data()["cabinAir"]["ice"] == 0
    restore(g, """
        Object.assign(s.cabin,{water:80,frost:54,glass:3})
    """)
    go("nav:cargo", "nav:cabin")
    pane = page.locator(".lb-pane")
    assert "霜边挂着水珠" in pane.get_attribute("aria-label")
    assert pane.locator(".lb-frost path").count() and pane.locator(".lb-drops g").count()
    animations = "el=>el.getAnimations({subtree:true}).map(a=>a.animationName)"
    assert "lb-drip" not in pane.evaluate(animations)
    page.emulate_media(reduced_motion="no-preference")
    assert {"lb-drip", "lb-crystal"}.issubset(pane.evaluate(animations))
    dimensions(g)
    g.close()
    print("Workshop, power source, probes, fan control, deicing and reduced motion passed")


def test_incidents(browser, url, _work):
    g = web["Game"](browser, url, 390, 844)
    page, go, data = g.page, g.go, g.data
    restore(g, """
        s=step(step(W.create(2030),'take','heat'),'leave')
    """)
    go("nav:rest")
    assert "预热 15 分钟" in page.locator(".kb-rest").inner_text()
    before = data()
    web["park"](g, "sleep:heat")
    notice = page.locator(".confirm").inner_text()
    assert "预热 15 分钟" in notice and "入睡前取下" in notice and "最多拆" not in notice
    parked = data()
    spot = parked["campShift"]
    bay = {key: spot[key] for key in ("zone", "site", "at", "lot", "spot")}
    memory = {"campMemory": parked["campMemory"]} if "campMemory" in parked else {}
    go("no","camp:leave")
    assert data() == {**before, "campBay": bay, **memory}
    page.locator(".kb-heat summary").click()
    go("heatkit:buy:bottle", "yes", "heatkit:fill:shop", "heatkit:patch:wear")
    assert "烫伤" in page.locator(".kb-heat summary").inner_text()
    restore(g, """
        s=step(step(s,'wait',180),'wait',60)
    """)
    go("nav:items")
    pouch = page.locator(".kb-heat")
    assert "水疱" in pouch.inner_text()
    assert pouch.locator('button[data-go="nav:checkup"]').is_visible()
    pouch.locator('button[data-go="nav:checkup"]').click()
    assert g.button("nav:area:3").count() and not g.button("checkup:burn").count()
    restore(g, "s.loc=3")
    go("nav:items", "nav:care", "nav:checkup", "checkup:burn")
    finish_clinic(page, "burn")
    assert data()["localHeat"]["wound"]["seen"] is not None
    restore(g, """
        s=step(W.create(2030),'leave')
        s.loc=5
        for(let d=1;d<=70;d++){
          s.lastMeal=s.lastRest=s.t=(d-1)*W.D+21*W.H
          Supply.tick(s)
        }
        if(!CabinAir.site(s).high)throw Error('没有触发货棚故障')
    """)
    go("nav:rest")
    assert not page.locator(".kb-night :is(.kb-risk,.kb-danger)").count()
    assert page.evaluate("s=>Repose.here(s)", data()) in page.locator(".kb-bedtime").inner_text()
    console = page.locator(".kb-console")
    assert "货棚" in console.inner_text() and "求助" in console.inner_text()
    assert g.button("air:away").count()
    assert console.locator("button").first.get_attribute("data-go") == "air:away"
    dimensions(g)
    go("air:away")
    assert data()["cabinAir"]["away"] > data()["t"]
    restore(g, """
        s=step(W.create(2030),'leave')
        s=step(s,'motors','sell')
        s=step(s,'motors','review','sell')
        for(const [i,[,box]] of Motors.parcels(s,s.motorsShift).entries())
          s=step(s,'motors','sort',i+'.'+Motors.bins.indexOf(box))
        s=step(s,'motors','ink','11.43/42.56/61.27/85.67')
        s=step(s,'motors','sign','sell')
    """)
    go("nav:rest")
    assert not console.count() and page.locator(".kb-heat").count() == 1
    g.close()
    print("Preheat, burn, outpatient treatment, depot exit and carless rest passed")


def test_notebook(browser, url, _work):
    g = web["Game"](browser, url, 390, 844)
    page, go, data = g.page, g.go, g.data
    go("start")
    page.locator("#start-seed").fill("路口2")
    go("begin", "opening:skip", "leave", "yes", "opening:skip", "nav:time", "walk:porch")
    assert data()["walked"] == 1 and "灰线" in page.locator(".kb-crossing p").inner_text()
    go("close", "nav:cargo", "nav:cabin")
    bookmark = page.locator('[data-go="nav:leaf:k15"]')
    before = data()
    assert not bookmark.count()
    go("nav:assistant:glass")
    assert data() == before and page.locator(".qd-send").count()
    prompt = "车窗为什么会起雾？"
    assert page.locator(".qd-write input").input_value() == prompt
    paid = data()
    assert paid["aiAccount"]["c"]["carried"] and before["l"] == paid["l"]
    assert paid["t"] == before["t"] and not paid.get("chats")
    go("ask:c")
    asked = data()
    assert [q["question"] for q in asked["chats"]["c"]] == [prompt]
    assert asked["t"] > paid["t"] and asked["p"]["charge"] < paid["p"]["charge"]
    assert not asked.get("pages") and not bookmark.count()
    go("nav:hub:8:4")
    assert data() == asked
    go("travel:8", "nav:area:8", "nav:hub:8", "chooseFloor:8:4", "floor:4:lift", "nav:shelf")
    page.locator('[aria-label="搜馆藏"]').fill("K15")
    before = data()
    go("study:index:k15", "study:stack:2", "study:pull:k15", "study:turn", "study:clip", "study:reverse")
    assert not data().get("pages")
    page.get_by_role("button", name="排风状况", exact=True).click()
    go("study:write", "study:leave:leaf")
    assert data()["pages"]["k15"] == data()["t"] == before["t"] + 3600
    go("close")
    for offline in (False, True):
        if offline:
            restore(g, "s.p.charge=0")
        before = data()
        go("nav:cargo", "nav:cabin")
        assert bookmark.count() == 1 and bookmark.is_visible()
        assert bool(g.button("nav:assistant:glass").count()) != offline
        go("nav:leaf:k15")
        assert page.locator(".leaf h3").inner_text() == "玻璃上的鱼"
        assert data() == before
        g.layout()
    g.close()
    print("Walk, included question, library trip and offline notebook passed")


if __name__ == "__main__":
    web["check"](test_warmers, test_workshop, test_incidents, test_notebook)
