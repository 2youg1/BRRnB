;(() => {
  'use strict'
  const plate = (zone) => String(12 + zone * 3)
  const label = (slot) => 'ABC'[Math.floor((slot - 1) / 3)] + (((slot - 1) % 3) + 1)
  const local = (s) => Platform.orders(s).filter((q) => q.zone === s.loc)
  const due = (s, q) => q.due <= s.t
  function assign(s, v, used) {
    const first = v.large ? 7 : 1
    const count = v.large ? 3 : 6
    const draw = W.seedAt(s.seed, 894000 + v.zone * 17 + v.id, 'pickup.door')
    for (let i = 0; i < count; i++) {
      const slot = first + ((draw + i) % count)
      if (!used.has(slot)) return slot
    }
  }
  function slots(s, pending) {
    const taken = new Map()
    for (const v of pending) if (v.slot) taken.set(v.id, v.slot)
    for (const v of pending) if (!v.slot) taken.set(v.id, assign(s, v, new Set(taken.values())))
    return taken
  }
  const part = (v) => Math.min(20, Math.floor((v.handling * 30) / (v.lines.length + 1)))
  const spent = (v) => (v.checked === undefined ? 0 : (1 + v.checked) * part(v))
  const remaining = (v) => v.handling * 60 - spent(v)
  const covered = (q) => q.lines.length > 1 && q.checked === q.lines.length - 1 && !q.lifted
  const working = (s) => !!(s.shift || s.bench || s.vendor?.shift || s.journey)
  function link(s, ui) {
    if (working(s)) return ''
    const orders = local(s)
    const ready = orders.filter((q) => due(s, q))
    const status = ready.length ? ready.length + ' 单待取' : orders.length ? '配送中' : '全天'
    return ui.row(
      'nav:pickup',
      '街角自提柜',
      Platform.position(s.loc) + ' ' + plate(s.loc) + ' 号',
      status,
      'pin'
    )
  }
  function act(s, action, b, api) {
    const p = s.pickupShift
    const { assert } = api
    if (action === 'leave') {
      assert(p, '已经在街口了。')
      delete s.pickupShift
      return
    }
    const id = String(b).split('.')[0]
    const q = local(s).find((v) => String(v.id) === id)
    assert(q && (!p || p.id === q.id), '这张取件联不在本柜。')
    if (action === 'drop') {
      assert(b === id, '请核对弃单号码。')
      Platform.drop(s, q, api)
      delete s.pickupShift
      return
    }
    assert(due(s, q), '货还在路上。')
    if (action === 'open') {
      assert(!p, '手里还有一件。')
      assert(b === id + '.' + q.slot, '柜号对不上。看取件联右上角。')
      assert(!q.reason, q.reason)
      s.pickupShift = { id: q.id, zone: s.loc, stage: 'open' }
      return
    }
    assert(p, '先核对柜号开门。')
    if (action === 'pull') {
      assert(p.stage === 'open' && b === id, '包裹已经在台上了。')
      p.stage = 'bench'
      return
    }
    assert(p.stage === 'bench', '先把包裹提到台上。')
    assert(!q.reason, q.reason)
    const row = s.platform.orders.find((v) => v.id === q.id)
    if (action === 'tear') {
      assert(q.checked === undefined && b === id, '封条已经撕开了。')
      api.advance(s, part(q) / 60, 'handling')
      if (!s.failure) row.checked = 0
      return
    }
    assert(q.checked !== undefined, '封条还没撕开。')
    if (action === 'lift') {
      assert(covered(q) && b === id, '先点清上面这层。')
      row.lifted = true
      return
    }
    if (action === 'pack') {
      const item = q.lines[q.checked]
      assert(!covered(q), '这格是空的。底下好像还压着东西。')
      assert(item && b === id + '.' + item.id, '和圈里的货名对不上。再看看包装。')
      api.advance(s, part(q) / 60, 'handling')
      if (!s.failure) {
        row.checked++
        delete row.lifted
      }
      return
    }
    assert(action === 'sign' && b === id && q.checked === q.lines.length, '还有东西没点清。')
    if (Platform.collect(s, q, api)) delete s.pickupShift
  }
  function valid(s) {
    const p = s.pickupShift
    if (p === undefined) return true
    if (
      !p ||
      s.mode !== 'city' ||
      s.inside ||
      working(s) ||
      p.zone !== s.loc ||
      !['open', 'bench'].includes(p.stage)
    )
      return false
    return !!s.platform?.orders?.some((q) => q.id === p.id && q.zone === s.loc && due(s, q))
  }
  globalThis.Pickup = Object.freeze({ plate, label, link, local, slots, spent, remaining, covered, act, valid })
})()
