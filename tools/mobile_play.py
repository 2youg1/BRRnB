def command(game):
    return game.page.evaluate("""() => {
      const s = JSON.parse(localStorage.getItem('shangnanze.2030.game.2'))
      const p = s.mobileShift
      const f = Mobile.fixture(s)
      const slot = k => Mobile.rack(s).findIndex(v => v.kind === k)
      const next = {
        intake: 'hand',
        bench: 'probe:'+f.cable,
        read: 'sign:'+p.plan+'-'+Mobile.quote(s).fee,
        open: 'recover',
        fit: 'part:'+f.part,
        verify: 'probe:'+f.cable,
        done: 'leave',
        rack: 'pull:'+slot('out'),
        wire: 'wire:'+f.cable,
        offer: 'pay:'+Mobile.quote(s).fee,
        timing: 'stop:'+p.bill?.minutes,
        reel: 'reel',
        guide: 'slot:'+slot('empty'),
        seat: 'seat:'+p.slot,
      }
      return 'mobile:'+next[p.phase]
    }""")


def finish(game, until=None):
    for _ in range(12):
        shift = game.data().get('mobileShift')
        if not shift or shift['phase'] == until:
            return
        action = command(game)
        if shift['phase'] == 'timing':
            button = game.button(action)
            size = button.bounding_box()
            button.click(position={'x': size['width'] - 7, 'y': size['height'] * 0.5})
        else:
            game.go(action)
        game.layout()
    raise AssertionError(game.data().get('mobileShift'))
