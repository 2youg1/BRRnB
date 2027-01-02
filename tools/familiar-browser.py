import runpy
from pathlib import Path

web = runpy.run_path(str(Path(__file__).with_name("web-test.py")))


def load(game, kind):
    game.page.evaluate("""([key,kind])=>{
        let s=W.step(W.create(2030,'easy'),'leave').s
        Object.assign(s,{t:10*W.H,lastMeal:10*W.H,lastRest:3*W.H})
        function step(...args){
            const result=W.step(s,...args)
            if(result.error) throw Error(JSON.stringify(args)+': '+result.error)
            s=result.s
        }
        function drive(to){
            step('travel',to)
            for(let i=0;s.journey && i<80;i++) step(...drivingInput(s))
            if(s.loc!==to) throw Error('未抵达')
        }
        if(kind==='drive'){
            drive(2); drive(0); step('travel',2)
            for(let i=0;s.journey&&!Driving.steady(s)&&i<30;i++) step(...drivingInput(s))
            if(!Driving.steady(s)) throw Error('没有熟悉路况')
        } else if(kind==='walk'){
            step('walk','turn')
            for(let i=0;s.transitShift&&i<20;i++) step(...drivingInput(s))
            step('walk','far')
            if(!Transit.familiar(s)) throw Error('没认出熟路')
        } else {
            step('camp','permit')
            const spot=Camp.layout(s).bays.find(b=>b.type==='open').id
            step('camp','choose',spot)
            for(let i=0;s.campShift.stage==='drive'&&i<20;i++){
                const q=Camp.track(s)
                if(!q.issue){step('camp','brake');break}
                const steer=q.mark>16||Math.abs(q.car.a)<0.05?0:q.car.a>0?-2:2
                if(s.campShift.steer!==steer)step('camp','steer',steer+2)
                else step('camp','roll','back')
            }
            step('camp','leave'); drive(1); drive(0)
            step('camp','permit'); step('camp','choose',spot)
            if(!Camp.known(s)) throw Error('没记住泊位')
        }
        if(!W.validSave(s)) throw Error('无效测试存档')
        localStorage.setItem(key,JSON.stringify(s))
    }""", [web["save_key"], kind])
    game.reload()


def test(browser, url, _):
    game = web["Game"](browser, url, 1280, 800)
    load(game, "drive")
    before = game.data()
    expected = game.page.evaluate("s=>W.step(s,'drive','steady').s", before)
    button = game.button("drive:steady")
    assert button.is_visible()
    button.focus()
    button.press("Enter")
    after = game.data()
    assert after["t"] > before["t"]
    assert after["journey"]["cab"]["step"] == before["journey"]["cab"]["step"] + 1
    assert after["tank"] == expected["tank"]
    assert after["l"] == expected["l"]
    assert after["tank"]["raw"] == before["tank"]["raw"]
    game.layout()
    game.reload()
    assert game.data() == after
    game.close()

    game = web["Game"](browser, url, 320, 680, touch=True)
    load(game, "walk")
    before = game.data()
    action = "transit:familiar:" + str(before["transitShift"]["serial"])
    button = game.button(action)
    assert button.is_visible()
    button.tap()
    after = game.data()
    assert after["t"] - before["t"] == 1800
    assert after["transitShift"]["foot"]["step"] == 2
    assert not game.page.locator('[data-go^="transit:familiar:"]').count()
    game.layout()
    game.close()

    game = web["Game"](browser, url, 320, 680, touch=True)
    load(game, "park")
    before = game.data()
    button = game.button("camp:repeat")
    assert button.is_visible()
    button.tap()
    after = game.data()
    assert after["campShift"]["stage"] == "slip"
    assert after["campShift"]["moves"] == before["campMemory"][0]["moves"]
    assert after["t"] == before["t"] and after["l"] == before["l"]
    game.layout()
    game.close()
    print("熟路驾驶键盘、窄屏步行和泊车真实按钮及回档通过", flush=True)


if __name__ == "__main__":
    web["check"](test)
