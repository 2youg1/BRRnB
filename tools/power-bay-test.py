import runpy
from pathlib import Path
from power_bay_play import center, drag, finish, key_slide, measure, panel, photo, save_key, shots

web=runpy.run_path(str(Path(__file__).with_name("web-test.py")))
Game=web['Game']


def loom(browser,url,_):
    game=Game(browser,url,1280,720,sound=True)
    page,go,hit=game.page,game.go,game.button
    page.set_default_timeout(9000)
    game.fixture(10,0)
    go('nav:settings','still','close','nav:area:0','nav:retrofit')
    original=game.data()
    photo(game,'garage')
    go('retrofitview:chat','retrofitview:tea')
    assert '搪瓷杯' in page.locator('.pb-tip').inner_text()
    hit('retrofit:pick:measure').press('Enter')
    frame=panel(game)
    box=hit('retrofitview:tape:260').bounding_box()
    x,y=box['x'],box['y']+box['height']/2
    right=x+box['width']-1
    page.mouse.move(x+26,y)
    page.mouse.down()
    page.mouse.move(x+box['width']*.53,y,steps=6)
    page.screenshot(path=shots/'d07-ruler.png')
    web['freeze_and_return'](page)
    page.mouse.up()
    assert panel(game)==frame
    drag(game,[(x+22,y),(right-92,y)])
    assert 100<panel(game)['cm']<258
    measure(game,frame)
    assert panel(game)['stage']=='sample'
    go('retrofitview:bin:heat','retrofit:pick:cell')
    photo(game,'store')
    saved=game.data()
    go('retrofit:take:1')
    assert saved==game.data()
    assert '孔位' in page.locator('.pb-warn').inner_text()
    drag(game,[center(hit('retrofit:take:0')),(616,125)])
    photo(game,'alignment')
    drag(game,[center(hit('retrofitview:ask')),center(hit('retrofit:place:tail'))])
    assert panel(game)['side']=='tail'
    go('retrofit:check','retrofit:revise','retrofit:place:tail')
    assert hit('retrofit:sign').is_disabled()
    go('retrofit:check')
    assert '尾架占 40' in page.locator('.pb-form').inner_text()
    assert not page.locator('.confirm').count()
    photo(game,'order')
    x,y=center(hit('retrofit:sign'))
    page.mouse.move(x-50,y)
    page.mouse.down()
    for j,k in [(-39,-8),(-21,9),(-2,-8),(9,4),(33,-5),(55,7)]:
        page.mouse.move(x+j,y+k,steps=2)
    page.screenshot(path=shots/'d07-ink.png')
    page.mouse.up()
    paid=game.data()
    assert paid['l']['cash']==original['l']['cash']-10900
    go('escape')
    assert not page.locator('.pb-room').is_visible()
    go('close')
    game.reload()
    assert game.data()==paid
    key_slide(game,'ratchet',90)
    assert panel(game)['bolt']==90
    photo(game,'stuck')
    go('retrofit:ratchet:0')
    b=hit('retrofitview:ratchet').bounding_box()
    scale=720/430
    drag(game,[(340,b['y']+b['height']*.71),(640+(panel(game)['target']/100-.5)*395*scale,480)])
    p=panel(game)
    assert p['stage']=='probe'
    photo(game,'terminals')
    go('retrofit:brush:'+str((p['pad']+1)%3))
    assert panel(game)==p
    drag(game,[center(hit('retrofitview:ask')),center(hit('retrofit:brush:'+str(p['pad'])))])
    p=panel(game)
    assert p['stage']=='wire' and p['columns']==2
    go('retrofit:clip:'+str(p['broken'][0]))
    assert p==panel(game)
    path=p['path']
    go('retrofit:clip:'+path[0])
    assert panel(game)['cable']==path[0]
    photo(game,'lead')
    go('retrofit:undo')
    start=center(hit('retrofitview:ask'))
    peg=[center(hit('retrofit:clip:'+i)) for i in path]
    drag(game,[start,peg[0],(2*peg[1][0]-start[0],peg[1][1])])
    assert panel(game)['stage']=='dial'
    go('retrofit:turn:1','retrofit:test')
    assert panel(game)['trip']
    photo(game,'trip')
    go('retrofit:reset')
    drag(game,[center(hit('retrofitview:rotate')),center(hit('retrofit:turn:3'))])
    assert panel(game)['dial']==3
    photo(game,'reading')
    go('retrofit:test')
    assert panel(game)['stage']=='receipt'
    go('retrofit:leave','close','nav:cargo')
    assert game.data()['t']==original['t']+67*60
    assert game.data()['l']['cash']==paid['l']['cash']
    page.locator('[data-open="book"]').click()
    assert '40 × 40' in page.locator('.cg-ticket').inner_text()
    page.screenshot(path=shots/'d07-rack.png')
    go('close','nav:area:0','nav:order:1-lock-0:local','reserve:1-lock-0:local','nav:dock','load','yes','dock:open')
    saved=game.data()
    assert saved['job']['rig']['rack']
    game.reload()
    assert saved==game.data()
    game.layout()
    page.wait_for_timeout(250)
    page.screenshot(path=shots/'d07-dock.png')
    web['finish_dock'](page)
    assert game.data()['loaded'] and not game.data().get('dockShift')
    game.close()
    print('桌面实车量尺、失焦、改签、棘轮返工、擦触点、拉线、复位、尾架货位和中断装货通过。',flush=True)


def touch(browser,url,_):
    game=Game(browser,url,320,568,touch=True)
    page,go,hit=game.page,game.go,game.button
    page.set_default_timeout(11500)
    game.fixture(10,6)
    go('nav:settings','large','close','nav:area:6','nav:retrofit')
    photo(game,'touch')
    hit('retrofitview:bin:heat').tap()
    hit('retrofit:pick:cell').tap()
    measure(game,panel(game),True)
    assert panel(game)['stage']=='stock'
    photo(game,'small-store')
    finish(game,'mount',touch=True)
    drag(game,[center(hit('retrofitview:ask')),center(hit('retrofit:place:wall'))],True)
    photo(game,'small-order')
    finish(game,'bolt',touch=True)
    photo(game,'small-ratchet')
    finish(game,'wire',touch=True)
    photo(game,'small-leads')
    finish(game,'dial',touch=True)
    photo(game,'small-meter')
    finish(game,touch=True)
    assert game.data()['retrofit']['rail']=='wall'
    hit('retrofitview:bin:heat').press('Enter')
    hit('retrofit:pick:unit-new').press('Enter')
    finish(game,'receipt',keyboard=True)
    assert game.data()['retrofit']['mode']=='night' and game.data()['retrofit']['fresh']
    photo(game,'small-heat')
    finish(game,keyboard=True)
    go('retrofitview:bin:state','retrofit:auto','retrofit:off')
    assert game.data()['retrofit']['mode']=='off'
    photo(game,'small-nameplate')
    go('retrofitview:bin:main','retrofitview:bin:power','retrofit:pick:remount')
    finish(game,touch=True)
    assert game.data()['retrofit']['rail']=='tail'
    go('retrofitview:bin:trim','retrofit:pick:pane')
    finish(game,'seal',touch=True)
    photo(game,'frost')
    patches=panel(game)['spots']
    drag(game,[center(hit('retrofitview:ask'))]+[center(hit('retrofit:press:'+str(i))) for i in patches],True)
    assert len(panel(game)['marks'])==2
    finish(game,touch=True)
    assert game.data()['retrofit']['installed']['pane']
    for w,h in [(390,844),(844,390),(568,320),(1024,768)]:
        page.set_viewport_size({'width':w,'height':h})
        photo(game,str(w)+'x'+str(h))
    game.close()
    print('触屏、键盘、大字、静音、减动、重装、暖风试机、夹层内窗、五种尺寸通过。',flush=True)


def outlet(browser,url,_):
    station=runpy.run_path(str(Path(__file__).with_name("forecourt-test.py")))
    game=Game(browser,url,1366,768,touch=True)
    page,go,hit=game.page,game.go,game.button
    page.set_default_timeout(9800)
    station['fixture'](game,'outlet',False,True)
    page.evaluate("""key=>{
      const s=JSON.parse(localStorage[key])
      s.loc=4
      s.retrofit.rail='tail'
      if(!W.validSave(s))throw Error('换购车存档无效')
      localStorage[key]=JSON.stringify(s)
    }""",save_key)
    game.reload()
    go('nav:area:4','nav:retrofit')
    initial=game.data()
    photo(game,'electric')
    go('retrofitview:bin:power','retrofit:pick:cabin')
    finish(game,'dial')
    go('retrofit:reserve:20','retrofit:turn:2')
    photo(game,'reserve')
    finish(game,'flow')
    saved=game.data()
    assert saved['t']==initial['t']+300
    x,y=center(hit('retrofitview:feed'))
    page.mouse.move(x,y)
    page.mouse.down()
    page.wait_for_timeout(520)
    page.screenshot(path=shots/'d07-current.png')
    web['freeze_and_return'](page)
    page.mouse.up()
    assert game.data()==saved
    go('retrofitview:feed')
    sent=game.data()['retrofitShift']['sent']
    assert 0<sent<100
    middle=game.data()
    game.reload()
    assert middle==game.data()
    go('retrofit:stop','retrofit:leave')
    state=game.data()
    assert state['retrofit']['power']==1700+sent
    assert state['l']['cash']==initial['l']['cash']
    assert panel(game)['stage']=='door'
    go('retrofitview:bin:power','retrofit:pick:charge')
    finish(game,'flow')
    x,y=center(hit('retrofitview:feed'))
    page.mouse.move(x,y)
    page.mouse.down()
    page.wait_for_timeout(1900)
    page.mouse.up()
    assert panel(game)['stage']=='receipt'
    photo(game,'charge-slip')
    finish(game)
    assert game.data()['retrofit']['power']==1800
    assert game.data()['l']['cash']<initial['l']['cash']
    game.close()
    print('换购纯电车、保留出行里程、外放中断恢复、停机和桩充结账通过。',flush=True)


if __name__=='__main__':
    web['check'](loom,touch,outlet,history=True)
