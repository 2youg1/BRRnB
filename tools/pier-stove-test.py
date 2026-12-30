from pathlib import Path
import runpy

galley = runpy.run_path(str(Path(__file__).with_name('galley-test.py')))
Game, hit, spot = (galley[key] for key in ('Game','hit','spot'))
check = galley['check']
key = galley['web']['save_key']
folder = Path(__file__).resolve().parents[1] / "local"


def picture(game, name):
    page = game.page
    page.mouse.move(0,0)
    game.layout()
    stage = page.locator('#panels > .sheet.galley.stage')
    bounds = dict(x=0,y=0,**page.viewport_size)
    assert stage.bounding_box()==stage.locator('.scroll').bounding_box()==bounds
    assert not page.locator('#world').is_visible()
    assert not page.locator('.confirm').count()
    assert stage.locator('header button').bounding_box()==dict(
        x=bounds["width"]-56,y=12,width=44,height=44)
    page.screenshot(path=folder/('pier-'+name+'.png'))


def center(item):
    box=item.bounding_box()
    return (box["x"]+box["width"]/2,box["y"]+box["height"]/2)


def drag(page, *items):
    page.mouse.move(*center(items[0]))
    page.mouse.down()
    for item in items[1:]:
        page.mouse.move(*center(item),steps=7)
    page.mouse.up()


def two_tables(browser,url,_work):
    game=Game(browser,url,1280,720,True)
    page=game.page
    page.set_default_timeout(12000)
    game.fixture(12,1)
    game.go('nav:settings','still','close','nav:area:1','site:1','nav:galley')
    page.wait_for_timeout(420)
    picture(game,'entry')
    start=game.data()
    drag(page,spot(page,'dish.0'),spot(page,'till'))
    assert game.data()==start and '鱼丸汤面' in spot(page,'pay').inner_text()
    drag(page,spot(page,'jar.kimchi'),spot(page,'dish.eel'))
    assert game.data()==start and '配辣白菜' in spot(page,'pay').inner_text()
    hit(page,'bird','neighbor','shift','take')
    picture(game,'prep')
    page.mouse.move(*center(spot(page,'tool.cut')))
    page.mouse.down()
    page.mouse.move(*center(spot(page,'raw.eel')),steps=5)
    assert page.locator('.gy-ghost').count()==1
    page.evaluate("window.dispatchEvent(new Event('blur'))")
    page.evaluate("window.dispatchEvent(new Event('focus'))")
    page.mouse.up()
    assert not page.locator('.gy-ghost').count()
    assert not game.data()['galleyShift']['steps']
    before=game.data()
    drag(page,spot(page,'tool.glaze'),spot(page,'raw.eel'))
    assert game.data()==before and "用不上" in page.locator('.gy-speech').inner_text()
    for tool in ['cut','glaze']:
        drag(page,spot(page,'tool.'+tool),spot(page,'raw.eel'))
    drag(page,spot(page,'rice'),spot(page,'tray'))
    drag(page,spot(page,'raw.eel'),spot(page,'pan.left'))
    hit(page,'fire.left')
    drag(page,spot(page,'fire.left'),spot(page,'fire.even'))
    drag(page,spot(page,'pan.left'),page.locator('.gy-pan-title').first)
    picture(game,'flip')
    drag(page,spot(page,'side.kelp'),spot(page,'tray'))
    page.wait_for_timeout(380)
    picture(game,'frying')
    drag(page,spot(page,'pan.left'),spot(page,'tray'))
    hit(page,'tool.cut','raw.next','raw.next','pan.right')
    picture(game,'two')
    hit(page,'tray')
    picture(game,'room')
    game.reload()
    assert game.data()['galleyShift']['steps'][-1][0]=='pass'
    tray=spot(page,'carry')
    page.mouse.move(*center(tray))
    page.mouse.down()
    page.mouse.move(*center(spot(page,'lane.left')),steps=6)
    assert page.locator('.gy-track').count()
    page.screenshot(path=folder/'pier-slide.png')
    page.mouse.move(*center(spot(page,'guest.0')),steps=7)
    page.mouse.up()
    assert not page.locator('.gy-track').count()
    assert game.data()['galleyShift']['steps'][-1][0]=='stumble'
    picture(game,'spill')
    drag(page,spot(page,'wipe'),tray)
    before=game.data()
    drag(page,tray,spot(page,'lane.right'),spot(page,'guest.2'))
    assert game.data()==before and '桌号' in page.locator('.gy-speech').inner_text()
    drag(page,tray,spot(page,'lane.right'),spot(page,'guest.0'))
    assert game.data()['l']['cash']-start['l']['cash'] in (600,800)
    assert game.data()['galleyShift']['line']=='11010'
    game.reload()
    assert '鲅鱼柳' in spot(page,'pan.right').inner_text()
    page.set_viewport_size(dict(width=1440,height=900))
    page.wait_for_timeout(200)
    picture(game,'resume')
    for letter in 'sv5qdacz9f':
        page.keyboard.press(letter)
    assert game.data()['galleyShift']['steps'][-1][0]=='pass'
    game.go('galleyview:off','galley:quit','close')
    assert 'galleyShift' not in game.data()
    assert not page.locator('.gy-view').count()
    before=game.data()
    page.wait_for_timeout(100)
    assert before==game.data()
    game.close()


def city_food(browser,url,_work):
    game=Game(browser,url,390,844,touch=True)
    game.fixture(18,8)
    page=game.page
    page.set_default_timeout(12000)
    game.go('nav:settings','large','close','nav:area:8','site:1','nav:galley')
    picture(game,'campus')
    hit(page,'dish.1','pay')
    picture(game,'order')
    game.reload()
    spot(page,'stove').tap()
    assert '滑蛋' in page.locator('.gy-speech').inner_text()
    spot(page,'spice.chili').tap()
    picture(game,'chili')
    spot(page,'ticket').tap()
    picture(game,'pickup')
    before=game.data()
    page.locator('[data-go="galleyview:say:pass"]').first.tap()
    assert game.data()==before
    page.get_by_role('button',name='01 号 · 取餐').tap()
    game.reload()
    picture(game,'seat')
    before=game.data()
    page.get_by_role('button',name='有人').first.tap()
    assert game.data()==before
    page.get_by_role('button',name='空位').first.tap()
    spot(page,'tea').tap()
    assert not spot(page,'tea').count()
    game.reload()
    picture(game,'tea')
    drag(page,spot(page,'sticks'),spot(page,'eat'))
    assert game.data()['eaten'][-1]['label']=='鸡蛋盖饭'
    assert game.data()['hydration']['drinks']['ml']==150
    page.wait_for_timeout(1800)
    picture(game,'finished')
    game.go('galleyview:return','close','nav:area:8','site:0')
    assert game.button('nav:study').count()
    game.close()


def weather(browser,url,_work):
    game=Game(browser,url,1280,800)
    game.fixture(32,1)
    page=game.page
    page.set_default_timeout(12000)
    game.go('atlas','nav:area:1','site:1','nav:galley','galleyview:choose:work','galley:take')
    picture(game,'morning')
    game.go('galleyview:off','galley:quit','close')
    for day in [62,67]:
        page.evaluate("""([key,day])=>{
        const s=W.step(W.create(2030),'leave').s
        const t=(day-1)*W.D+12*W.H
        Object.assign(s,{t,loc:1,lastRest:t-5*W.H,lastMeal:t})
        if(!W.validSave(s))throw Error("无效的天气存档")
        localStorage.setItem(key,JSON.stringify(s))
        }""",[key,day])
        game.reload()
        game.go("nav:area:1","site:1","nav:galley")
        if day==62:
            hit(page,'shift','take')
            assert '风硬' in page.locator('.gy-book').inner_text()
            picture(game,'cold')
            game.go('galleyview:off','galley:quit')
        else:
            hit(page,'valve')
            assert '冻' in page.locator('.gy-speech').inner_text()
            hit(page,'shift')
            assert not spot(page,'take').count()
            hit(page,'dish.0')
            assert not spot(page,'pay').count()
            picture(game,'locked')
        game.go("close")
    game.close()


if __name__=='__main__':
    folder.mkdir(exist_ok=True)
    check(two_tables,city_food,weather)
    print("渔港双灶连做、滑倒擦盘、堂食取号和热茶、大学城往返、风雪和停火实机通过")
