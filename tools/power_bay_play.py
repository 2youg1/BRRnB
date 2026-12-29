from pathlib import Path

save_key = "shangnanze.2030.game.2"
shots=Path(__file__).resolve().parents[1]/'local'


def panel(game):
    return game.page.evaluate("""key=>{
      const s=JSON.parse(localStorage[key])
      if(!W.validSave(s))throw Error('工单不能续办')
      const p=s.retrofitShift,P=PowerBay
      if(!p)return {stage:'door'}
      function route(a){
          if(a.cable.length===spec.columns)return a.cable
          for(const row of [1,0,2]){
              if(P.route(s,a,row))continue
              const v=route({...a,cable:a.cable+row})
              if(v)return v
          }
      }
      const spec=P.wiring(s,p)
      const q=P.stock(s,p)
      return {stage:P.stage(s),...p,...spec,length:P.length(s),
        target:P.span(s,p),stock:q.options.indexOf(q.value),
        rail:P.site(s,p)[0],path:route(p),spots:P.marks(s,p)}
    }""", save_key)


def photo(game, name):
    game.layout()
    page=game.page
    page.mouse.move(0,0)
    page.wait_for_timeout(290)
    room=page.locator('#panels > .stage.powerbay .pb-room')
    assert not page.locator('#world').is_visible()
    assert room.count()==1
    bounds=room.bounding_box()
    assert bounds=={'x':0,'y':0,**page.viewport_size}, (name,bounds,page.viewport_size)
    shots.mkdir(exist_ok=True)
    page.screenshot(path=shots/('d07-'+name+'.png'),timeout=18000)


def center(btn):
    box=btn.bounding_box()
    return box['x']+box['width']/2,box['y']+box['height']/2


def drag(game, points, touch=False):
    page=game.page
    if touch:
        session=page.context.new_cdp_session(page)
        for i,(x,y) in enumerate(points):
            session.send("Input.dispatchTouchEvent",{'type':"touchMove" if i else "touchStart",'touchPoints':[{'x':x,'y':y}]})
        session.send("Input.dispatchTouchEvent",{'type':"touchEnd",'touchPoints':[]})
        session.detach()
    else:
        page.mouse.move(*points[0])
        page.mouse.down()
        for j in points[1:]:
            page.mouse.move(*j,steps=4)
        page.mouse.up()
    game.layout()


def key_slide(game,tool,amount):
    button=game.button('retrofitview:'+tool)
    button.focus()
    for _ in range(abs(amount)//10):
        game.page.keyboard.press('Shift+ArrowUp' if amount>0 else 'Shift+ArrowDown')
    for _ in range(abs(amount)%10):
        game.page.keyboard.press('ArrowUp' if amount>0 else 'ArrowDown')
    game.page.keyboard.press('Enter')


def measure(game,p,touch=False):
    box=game.button('retrofitview:tape:'+str(p['length'])).bounding_box()
    y=box['y']+box['height']/2
    x=box['x']
    drag(game,[(x+box['width']*.06,y),(x+box['width']*.63,y),(x+box['width']-1,y)],touch)


def finish(game,until=None,rail='wall',touch=False,keyboard=False):
    def choose(action):
        if keyboard:
            game.button(action).press('Enter')
        elif touch:
            game.button(action).tap()
        else:
            game.go(action)
    def press(s):
        choose('retrofit:'+str(s))
    for _ in range(35):
        p=panel(game)
        stage=p['stage']
        if stage==until or stage=='door':return p
        if stage=='measure':
            if keyboard:key_slide(game,'tape:'+str(p['length']),p['length']-p['cm'])
            else:measure(game,p,touch)
        elif stage=='stock':press('take:'+str(p['stock']))
        elif stage=='mount':press('place:'+(rail if p['a']=='cell' else p['rail']))
        elif stage=='lift':key_slide(game,'jack',p['target'])
        elif stage=='slip':press('sign' if p['checked'] else 'check')
        elif stage=='bolt':
            if game.button('retrofit:ratchet:0').count():press('ratchet:0')
            else:key_slide(game,'ratchet',p['target']-p['bolt'])
        elif stage=='seal':
            done=p['marks']
            if len(done)==2:press('roll')
            else:press('press:'+str(next(i for i in p['spots'] if str(i) not in done)))
        elif stage=='probe':press('brush:'+str(p['pad']))
        elif stage=='wire':
            press('clip:'+p['path'][len(p['cable'])] if p.get('path') else 'undo')
        elif stage=='dial':press('reset' if p['trip'] else 'test' if p['set']==p['dial'] else 'turn:'+str(p['set']))
        elif stage=='flow':choose('retrofitview:feed')
        elif stage=='receipt':press('leave')
        else:raise AssertionError(p)
        assert not game.errors, game.errors
    raise AssertionError(panel(game))
