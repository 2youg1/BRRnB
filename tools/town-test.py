import os
import runpy
from pathlib import Path
from playwright.sync_api import expect

web = runpy.run_path(str(Path(__file__).with_name("web-test.py")))
Game = web["Game"]


def test(browser, url, work):
    game = Game(browser, url, 1230, 806)
    page, click, data = game.page, game.go, game.data
    seed, finish = game.fixture, game.finish

    def layout():
        game.layout()
        if os.environ.get("STILLS"):
            path = web['root'] / 'local' / 'town'
            if os.environ['STILLS'] != "1":
                path = Path(os.environ['STILLS']).resolve()
            if not any(d == path or d in path.parents for d in (Path('/tmp'),web['root'] / 'local')):
                raise ValueError("Choose local/ or /tmp for STILLS")
            path.mkdir(exist_ok=True,parents=True)
            page.locator(".sheet").screenshot(path=path / f"n-{page.locator('.sheet h2').inner_text()}.png")

    click("start","begin","opening:skip","leave","yes","opening:skip")
    assert data()["l"]["cash"] == 1000000 and data()["civic"]["months"] == 2
    click("nav:area:0","site:0","nav:person:12","meet:12:1","local","nav:trade:0","clockin:0")
    finish()
    click("clockout:0")
    finish()
    assert data()['punches'][0]['zone'] == 0
    click("nav:history","nav:ribbon")
    layout()
    click("close","nav:weather")
    assert not page.locator(".wx-stats").count()
    click("close","nav:items","nav:vitals")
    assert page.locator(".gauge").count() >= 9
    click("close","nav:phone","app:body","sub:body:1","yes","app:body","nav:vitals:body")
    assert not page.locator(".compare").count()
    click("nav:plan:body","sub:body:2","yes","app:body","nav:vitals:body")
    expected = page.evaluate("s => W.measurements(s,2).length + W.environment(s,2).length", data())
    assert expected >= 25 and page.locator(".gauge").count() == expected, (expected,page.locator(".gauge").count())
    click("nav:plan:body","sub:body:3","yes","app:body","nav:vitals:body")
    assert page.locator(".compare").count() == 1
    page.locator(".uSegments button").nth(2).click()
    cursor = page.locator('[aria-label="身体记录时点"]')
    cursor.press("Home")
    assert cursor.input_value() == cursor.get_attribute('min')
    cursor.press("ArrowRight")
    assert int(cursor.input_value()) > int(cursor.get_attribute('min'))
    cursor.press("End")
    assert int(cursor.input_value()) == data()['t']
    assert page.locator(".uRead b").inner_text().startswith("寒意")
    assert page.locator(".excerpt").count() == 1
    trace_index = page.evaluate("s => W.measurements(s,3).findIndex(r => r.history?.length > 1)", data())
    assert trace_index >= 0
    page.locator(".gauge button").nth(trace_index).click()
    assert page.locator(".trace").count()
    layout()
    page.set_viewport_size({"width": 320, "height": 680})
    layout()
    click("close","nav:phone","app:info","sub:info:2","yes","app:info","nav:weather:info")
    assert not page.locator('.ultra').count()
    page.locator('[aria-label="回看时点"]').press('End')
    assert '回看' in page.locator('.wx-when').inner_text()
    click("nav:plan:info","sub:info:3","yes","app:info","nav:weather:info")
    assert page.locator('.ultra').count()==1
    assert page.locator(".wx-switch button").count() == 8
    old = data()
    page.locator(".wx-switch button").last.click()
    page.locator('[aria-label="后一时点"]').click()
    page.locator('[aria-label="预报时点"]').press("End")
    assert data() == old
    layout()
    click("close","nav:cargo","nav:cabin")
    if not game.button("air:vent").is_visible():
        page.locator(".kb-console summary").click()
    click("air:vent")
    assert data()['cabin']['vent']
    layout()
    seed(10, 0)
    click("nav:phone","app:fun","sub:fun:2","yes","app:fun")
    name=page.locator('[data-go="listen:film"] b').inner_text()
    click("listen:film")
    assert len(data()['nightmail'])==1 and name in page.locator(".scroll").inner_text()
    assert not page.locator('[data-go="listen:read"]').count()
    layout()
    click("close","nav:time","walk:porch")
    assert data()["walked"] == 1
    last = data()["history"][-1]
    assert page.locator('.kb-crossing p').inner_text() == last["text"]
    assert last["title"].split(" · ")[1] in page.locator('.kb-crossing').inner_text()
    assert not page.locator('[data-go="walk:porch"]').count()
    layout()
    click("close","nav:maptools","nav:history")
    expect(page.locator('.fo-write')).to_contain_text(last["text"], use_inner_text=True)
    attendant = page.evaluate("() => Faces.all[120]")
    assert attendant["zone"] == 12 and attendant["start"] <= 10 < attendant["finish"]
    for hour, present in [(attendant["finish"], False), (10, True)]:
        seed(hour, 12)
        click("nav:area:12","nav:contacts:12:zone")
        assert attendant["name"] not in page.locator(".sheet").inner_text()
        click("nav:person:120")
        assert bool(page.locator(".sheet .likeness").count()) == present
        assert bool(page.locator('[data-go="meet:120:0"]').count()) == present
        if present:
            assert page.locator(".sheet .likeness").first.get_attribute("style")
        else:
            assert attendant["name"] not in page.locator(".sheet").inner_text()
        layout()
    click("meet:120:1")
    assert data()["faces"]["120"]
    click("close","nav:area:12","nav:contacts:12:zone")
    assert attendant["name"] in page.locator(".sheet").inner_text()
    seed(10, 8)
    click("nav:area:8","nav:hub:8","chooseFloor:8:4","floor:4:lift","nav:shelf")
    page.locator('[aria-label="搜馆藏"]').fill('T01')
    assert page.locator(".spine").count() == 1
    layout()
    before = data()
    click("study:index:t01","study:stack:0","study:pull:t01","study:turn","study:clip","study:reverse")
    assert not data().get("pages")
    page.get_by_role("button", name="空气里的水分", exact=True).click()
    click("study:write","study:leave:leaf")
    assert data()["t"]-before["t"] == 3600
    assert data()["blue"] < before["blue"]
    assert len(page.locator(".leaf").inner_text()) > 210
    layout()
    click("close","nav:maptools","nav:history","nav:pages","nav:leaf:t01")
    assert data()["t"]-before["t"] == 3600
    page.set_viewport_size({"width": 1230, "height": 806})
    seed(20,8)
    click("nav:area:8","nav:academy","academy","tend:stretch")
    loaded = data()
    page.reload()
    click("continue")
    assert data()["bench"] == loaded["bench"]
    finish()
    click("patrol:0")
    finish()
    assert len(data()["punches"]) == 1 and data()["punches"][0]["academy"]
    paid = data()
    click("nav:rest","nav:rest:90","nav:rest:360")
    assert page.locator('.kb-preset[aria-pressed="true"][data-go="nav:rest:360"]').count()==1
    assert not page.locator('.sheet header [data-go="back"]').count()
    quote = page.evaluate('s=>W.sleepPlan(s,"park",0,360)',paid)
    web["park"](game, "sleep:park:360")
    text = page.locator(".confirm").inner_text()
    sound = page.evaluate('s=>Repose.here(s,"park")',paid)
    for word in ("6 小时",sound,quote["feel"],"¥"+str(quote["fee"])):
        assert word in text, (word,text)
    if quote["noise"] and quote["noise"] != sound:
        assert quote["noise"] not in text, text
    layout()
    spot = data()["campShift"]
    bay = {key: spot[key] for key in ("zone", "site", "at", "lot", "spot")}
    memory = data().get("campMemory")
    click("no", "camp:leave")
    assert data() == {**paid, "campBay": bay, **({"campMemory": memory} if memory is not None else {})}
    web["park"](game, "sleep:park:360")
    click("yes")
    slept = data()
    assert slept["nights"] == 1 and slept["dream"]["kind"] == "park"
    assert 45 <= slept["dream"]["minutes"] <= 360
    click("nav:rest")
    assert page.locator(".kb-last-sleep").count()==1
    layout()
    game.close()
    print("Town, tier upgrades, weather cursor, library, notebook, care, reload and night shift passed")


def job_flow(browser, url, work):
    game = Game(browser, url, 1230, 806)
    page, click, data = game.page, game.go, game.data

    def fixture(hour, minute):
        page.evaluate("""([key,hour,minute])=>{
          const s=W.step(W.create(2041),'leave').s
          const t=W.D+hour*W.H+minute*60
          Object.assign(s,{loc:4,t,lastMeal:t,lastRest:t,schedule:[]})
          delete s.civic
          if(!W.validSave(s))throw Error('无效的招工测试存档')
          localStorage.setItem(key,JSON.stringify(s))
        }""", [web["save_key"], hour, minute])
        game.reload()

    fixture(4, 46)
    click("nav:area:4", "nav:trade:4")
    expect(game.button("nav:time")).to_contain_text("06:00 开放登记")
    assert not game.button("clockin:4").count()
    page.set_viewport_size({"width": 320, "height": 680})
    game.layout()
    page.set_viewport_size({"width": 1230, "height": 806})
    before = data()
    click("nav:time")
    assert data() == before
    assert game.button("nav:trade:4").is_visible()
    click("walk:porch")
    assert data()["t"] > before["t"]
    assert data()["l"]["cash"] == before["l"]["cash"]
    click("nav:trade:4", "nav:jobs", "nav:trade:3")
    expect(page.locator(".scroll")).to_contain_text("资格未满足 · 出工记录 0 / 2 天")
    assert game.button("travel:3").is_visible()
    assert not game.button("nav:time").count()
    page.set_viewport_size({"width": 320, "height": 680})
    game.layout()
    page.set_viewport_size({"width": 1230, "height": 806})

    fixture(6, 0)
    click("nav:area:4", "nav:hub:4", "chooseFloor:4:0", "floor:0:lift", "nav:trade:4", "clockin:4")
    game.finish()
    click("clockout:0")
    assert data()["shift"]["hit"] is True
    expect(page.locator(".scroll")).not_to_contain_text("来单重号")
    click("task:" + str(data()["bench"]["task"]["answer"]))
    expect(page.locator(".scroll")).to_contain_text("实物配对通过")
    expect(page.locator(".scroll")).to_contain_text("站务处两张寻物来单重号")
    game.finish()
    assert data()["punches"][-1]["gross"] == 106
    expect(page.locator("#notice")).to_contain_text("少计 ¥13")
    assert "站务处的两张寻物来单用了同一编号" in data()["history"][-1]["text"]
    game.layout()
    game.close()
    print("Job board waiting shortcut, eligibility marker, return and actual glove-work settlement passed")


if __name__ == "__main__":
    web["check"](test, job_flow)
