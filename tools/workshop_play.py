def service(game, picture=None, touch=False):
    page=game.page
    order=lambda:page.evaluate("""key=>Workshop.order(JSON.parse(localStorage.getItem(key)))""","shangnanze.2030.game.2")
    def go(key):
        action='workshop:'+key
        if touch:
            game.button(action).tap()
        else:
            game.go(action)
    def shot(name):
        if picture:
            picture(name)
    spec=order()
    if spec['owner']:
        shot('paper')
        go('trace:'+str(spec['slot']))
        if game.data()['workshopShift']['phase']=='review':
            shot('review')
            assert not game.button('workshop:authorize').count()
            go('strike:'+str(spec['extra']))
    else:
        shot('curb')
        go('inspect')
    quote=game.data()
    assert quote['workshopShift']['phase']=='quote'
    shot('quote')
    go('authorize')
    assert '¥' in page.locator('.confirm').inner_text()
    game.layout()
    if picture:
        game.go('no')
        assert game.data()==quote
        go('authorize')
    if picture and spec['owner']:
        confirmation=game.button('yes')
        if touch:
            confirmation.tap()
        else:
            confirmation.click(trial=True)
            r=confirmation.bounding_box()
            page.mouse.move(r['x']+r['width']/2,r['y']+r['height']/2)
            page.mouse.down()
            assert game.data()==quote
            page.mouse.up()
    else:game.go('yes')
    paid=game.data()
    assert paid['workshopShift']['phase']=='opened'
    assert paid['l']['cash']<quote['l']['cash']
    if picture and spec['owner'] and not touch:
        page.mouse.up()
        assert game.data()==paid
    if picture:
        shot('opened')
        game.reload()
        assert game.data()==paid
        assert not game.button('workshop:authorize').count()
        go('install:'+str((spec['size']+1)%3))
        assert game.data()==paid
        shot('mismatch')
    go('install:'+str(spec['size']))
    assert game.data()['workshopShift']['phase']=='installed'
    shot('installed')
    go('secure:'+str(spec['slot']))
    done=game.data()
    assert done['workshopShift']['phase']=='repaired'
    assert done['l']['cash']==paid['l']['cash']
    if picture:
        game.go('workshopview:watch')
        assert game.data()==done
        shot('fixed')
    if spec['owner']:
        assert not game.button('workshop:verify').count()
        if touch:
            go('push')
        else:
            rect=game.button('workshop:push').bounding_box()
            x,y=rect['x']+rect['width']/2,rect['y']+rect['height']/2
            page.mouse.move(x,y)
            page.mouse.down()
            page.mouse.move(x-55,y,steps=6)
            page.mouse.up()
        if spec['snag']:
            assert game.data()['workshopShift']['phase']=='snag'
            shot('snag')
            go('correct:'+str(1-spec['slot']))
        assert game.data()['workshopShift']['phase']=='pushed'
    go('verify')
    assert game.data()['workshopShift']['phase']=='checked'
    shot('verified')
    assert game.data()['door']==quote['door']
    assert game.data()['cleared']==quote['cleared']
    go('collect')
    result=game.data()
    assert result['l']['cash']==paid['l']['cash']
    assert 'workshopShift' not in result
    assert result['t']==quote['workshopShift']['at']+spec['total']*60
    assert result['door']==(0 if spec['owner'] else quote['door'])
    shot('result')
