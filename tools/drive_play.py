from pathlib import Path

road_inputs = Path(__file__).with_name("follow-route.js").read_text(encoding="utf-8")


transit_inputs = Path(__file__).with_name("transit-service.js").read_text(encoding="utf-8")


def road_action(page):
    return page.evaluate("""()=>{const module={};
    const require = name => {if (name === './game.ts') return {runtime: window}
    const module={};
    """ + transit_inputs + """
    return module.exports}
    """ + road_inputs + """
    const state=JSON.parse(localStorage.getItem('shangnanze.2030.game.2'))
    return state.mode==='city' && (state.transitShift || state.journey || (Driving.active(state) && !Exposure.warning(state))) ?
        module.exports.next(state).join(':') : ''
    }""")


def finish_driving(page, press=None):
    moves = pedals = 0
    while moves < 46 and pedals <= 48:
        action = road_action(page)
        if not action:
            return
        if action in ('drive:gas', 'drive:coast', 'drive:center'):
            pedals += 1
        else:
            moves += 1
        if action == "transit:tap" and not page.locator('button[data-go="transit:tap"]').count():
            page.locator('button[data-part="card"]').click()
        if press:
            press(action)
        else:
            page.locator(f'button[data-go="{action}"]:visible:not(:disabled)').first.click()
    raise AssertionError(("Unfinished drive", page.locator("body").inner_text()[-400:]))
