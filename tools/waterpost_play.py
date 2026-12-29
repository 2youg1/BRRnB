def visit(game,enter):
    p=game.data().get("waterpostShift")
    if not p:
        return
    if p["stage"]=="gate":
        door=game.page.locator('[data-vacant="yes"]').first.get_attribute("data-go")
        for key in (door,"waterpostview:pick:paper","waterpost:fare:paper","waterpost:push","waterpost:hands:w","waterpost:hands:d"):
            enter(game,key)
    elif p["stage"]=="tap":
        enter(game,"waterpost:place:warm")
        for _ in range(3 if p["kind"]=="water" else 5):
            enter(game,"waterpost:pour:110")
        enter(game,"waterpost:serve")
    enter(game,"waterpost:leave")
