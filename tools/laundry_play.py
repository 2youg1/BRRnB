def machine(game):
    return game.page.evaluate("s=>Laundry.machine(s,s.laundryShift)",game.data())


def set_slider(game, name, value):
    button=game.button("laundryview:"+name)
    button.focus()
    before=int(button.get_attribute("aria-label").split(" ")[1].rstrip("°C"))
    for _ in range(abs(before-value)//5):
        game.page.keyboard.press("ArrowRight" if value>before else "ArrowLeft")
    assert button.get_attribute("aria-label").split(" ")[1].rstrip("°C")==str(value)


def finish_wash(game, shot=lambda name: None):
    go=game.go
    m=machine(game)
    if m["stage"]=="wash":
        shot("wash")
        for _ in range(["fine","plain","heavy"].index(m["wash"])):
            go("laundryview:dial")
        temp=m["temp"]
        dose=game.page.evaluate("m=>Laundry.dose(m,m.temp)",m)
        set_slider(game,"heat",temp)
        set_slider(game,"soap",dose)
        shot("set")
        go(f'laundry:wash:{m["wash"]}.{temp}.{dose}')
        m=machine(game)
    if m["stage"]=="spin":
        shot("spin")
        speed=m["spin"]["limit"]
        for _ in range((speed-800)//200%3):
            go("laundryview:speed")
        go(f'laundry:spin:{(m["spin"]["heavy"]+3)%6}.{speed}')
        m=machine(game)
    assert m["stage"]=="dry"
    shot("dry")
    if m["dry"]=="flat":
        go("laundryview:dryer")
    for _ in range(12):
        if m["stage"]=="collect":
            shot("retrieve")
            go('laundry:collect:'+m["number"])
            shot("done")
            return
        if m["stage"]=="lint":
            shot("lint")
            go('laundry:lint:'+m["lint"])
        else:
            left,right=m["wet"]
            side='l' if left>right else 'm' if left==right else 'r'
            go('laundry:dry:'+m["dry"]+'.'+side)
        m=machine(game)
    raise AssertionError(m)


def wash_mat(game, shot=lambda name: None):
    go=game.go
    go("laundryview:counter","laundry:use:van")
    s=game.data()
    dark,digits=game.page.evaluate("s=>[Laundry.dark({...s,t:s.laundryShift.at},'van'),Laundry.balance({...s,t:s.laundryShift.at},'van').fits[0]]",s)
    shot("bag")
    go('laundryview:sort:'+dark[0],'laundryview:sort:'+dark[1],'laundry:bag:'+dark)
    shot("rub")
    mat=machine(game)["grit"]
    for tool in range(3):
        i=next(k for k,mark in enumerate(mat) if mark["tool"]==tool)
        go('laundryview:brush:'+str(tool))
        for _ in range(mat[i]["left"]):
            d=machine(game)["grit"][i]["dir"]
            go(f'laundry:rub:{tool}{i}{d}')
    shot("drum")
    for d in digits:
        go('laundryview:slot:'+d)
    shot("balance")
    go('laundry:load:'+digits)
    shot("coin")
    go('laundryview:pay','laundry:coin')
    finish_wash(game,shot)
