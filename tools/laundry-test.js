'use strict'
const assert = require('node:assert/strict')
for (const file of ['cargo', 'power', 'ledger', 'incidents', 'world', 'slot']) require('../game/' + file + '.js')
const { Laundry: L, Slot, W } = globalThis
const { H, D } = W
function base(loc = 2, t = 11 * H, seed = 2030) {
  const s = W.step(W.create(seed), 'leave').s
  return Object.assign(s, { loc, t, lastMeal: t, lastRest: t - 5 * H })
}
function step(s, ...args) {
  const before = JSON.stringify(s)
  const r = W.step(s, 'laundry', ...args)
  assert.equal(JSON.stringify(s), before)
  assert.equal(r.error, undefined, args.join(' ') + ' ' + r.error)
  const saved = Slot.read(JSON.stringify(r.s))
  assert.ok(saved.state, args.join(' ') + ' ' + saved.reason)
  assert.equal(saved.state.labor, undefined)
  assert.equal(saved.state.warming, undefined)
  return saved.state
}
function refuse(s, ...args) {
  const before = JSON.stringify(s)
  const r = W.step(s, ...args)
  assert.ok(r.error, args.join(' '))
  assert.equal(r.s, s)
  assert.equal(JSON.stringify(r.s), before)
}
const reject = (s, ...args) => refuse(s, 'laundry', ...args)
const current = (s) => L.replay(s.laundryShift, L.ticket(s, s.laundryShift.job))
function damaged(s, patch) {
  assert.equal(Slot.decode(JSON.stringify({ ...s, laundryShift: { ...s.laundryShift, ...patch } })), null)
}
function path(q, a = [q.origin]) {
  const i = a.at(-1)
  if (i === q.end) return a.length + q.studs.length === 16 ? a.slice(1) : null
  for (const j of L.cells) {
    if (q.studs.includes(j) || a.includes(j)) continue
    if (Math.abs((i % 4) - (j % 4)) + Math.abs(Math.floor(i / 4) - Math.floor(j / 4)) !== 1) continue
    const route = path(q, a.concat(j))
    if (route) return route
  }
  return null
}
function folds(q, a = []) {
  const { layers, across, down } = L.quilt(a)
  assert.equal(layers.flat().length, 16)
  if (!across && !down) {
    const top = layers.filter((r) => r.length).map((r) => r.at(-1))
    return q.print.every((code, i) => code === top[i]) ? a : null
  }
  for (const key of Object.keys(L.edges)) {
    if (!(key === 'l' || key === 'r' ? across : down)) continue
    const route = folds(q, a.concat(key))
    if (route) return route
  }
  return null
}
function complete(s, job) {
  const q = L.ticket(s, job)
  if (job === 'sock') {
    for (let i = 0; i < q.top.length; i++) {
      const p = current(s)
      const moves = p.bottom.indexOf(L.partner(q, p.top[0]))
      assert.ok(moves >= 0)
      for (let n = 0; n < moves; n++) s = step(s, 'turn', 'l')
      s = step(s, 'clip', '0')
    }
  } else if (job === 'iron') for (const i of path(q)) s = step(s, 'press', String(i))
  else for (const key of folds(q)) s = step(s, 'fold', key)
  assert.ok(current(s).done)
  reject(s, 'reset')
  return s
}
const first = base()
assert.equal(Slot.decode(JSON.stringify(first)).laundryShift, undefined)
reject(base(0), 'take', 'sock')
reject(base(4, 6 * H - 1), 'use', 'worn')
reject(base(2, 19 * H), 'use', 'worn')
reject(W.create(2030, 'ice'), 'use', 'uniform')
reject(W.create(2030, 'ice'), 'take', 'fold')
reject(base(2, 19 * H - 17 * 60 + 1), 'take', 'fold')
reject({ ...first, job: { type: 'local' } }, 'take', 'fold')
reject({ ...first, rest: -1 }, 'take', 'iron')
reject({ ...first, workload: { hand: 95, back: 0, focus: 0 } }, 'take', 'sock')
reject(first, 'take', '__proto__')
reject(first, 'collect')
reject(first, 'finish')
reject(first, 'use', 'curtain')
reject(first, 'use', 'bed')
reject(first, 'use', 'van')
reject(first, 'use', 'constructor')
reject(first, 'use', 'worn.0')
const order = step(first, 'take', 'sock')
assert.equal(order.workMinutes, 5)
assert.ok(order.physio.reserve < first.physio.reserve)
for (const action of [
  ['wait', 1],
  ['travel', 4],
  ['mark', ''],
  ['laundry', 'take', 'iron'],
  ['laundry', 'use', 'worn'],
  ['bar', 'take'],
  ['laundry', 'turn', 'u'],
  ['laundry', 'clip', '00'],
  ['laundry', 'clip', 0],
  ['laundry', 'press', '5'],
  ['laundry', 'finish'],
])
  refuse(order, ...action)
const turned = step(order, 'turn', 'l')
const pulled = step(order, 'turn', 'r2')
assert.deepEqual(current(pulled), current(step(step(order, 'turn', 'r'), 'turn', 'r')))
assert.equal(pulled.t, order.t + 120)
for (const code of ['r1', 'r4', 'r0', 'r-1', 'l5', 'l02']) reject(order, 'turn', code)
const sockMin = L.ticket(first, 'sock').min
assert.equal(sockMin, 19)
reject(base(2, 19 * H - sockMin * 60 + 1), 'take', 'sock')
let lastSocks = step(base(2, 19 * H - sockMin * 60), 'take', 'sock')
for (let left = 4; left > 0; left--) {
  const q = L.ticket(lastSocks, 'sock')
  let p = current(lastSocks)
  let column = p.top.findIndex((n, i) => L.partner(q, n) === p.bottom[i])
  if (column < 0) {
    lastSocks = step(lastSocks, 'turn', 'l')
    p = current(lastSocks)
    column = p.top.findIndex((n, i) => L.partner(q, n) === p.bottom[i])
  }
  lastSocks = step(lastSocks, 'clip', String(column))
}
assert.equal(step(lastSocks, 'finish').t, 19 * H)
for (const patch of [
  { zone: 4 },
  { at: order.t },
  { id: 'laundry/4/1/sock' },
  { job: 'fold' },
  { steps: [] },
  { extra: 0 },
  { steps: [['clip', '4']] },
  { steps: [['turn', null]] },
  { steps: [['clip', '-1']] },
  { steps: [['quit', '']] },
])
  damaged(turned, patch)
const wrong = step(
  turned,
  'clip',
  String(
    current(turned).top.findIndex((n, i) => L.partner(L.ticket(first, 'sock'), n) !== current(turned).bottom[i])
  )
)
assert.ok(current(wrong).error)
assert.deepEqual(current(wrong).bottom, current(turned).bottom)
const quit = step(wrong, 'quit')
assert.equal(quit.laundryShift, undefined)
assert.equal(quit.l.cash, first.l.cash)
const ready = complete(wrong, 'sock')
const done = step(ready, 'finish')
assert.equal(done.l.cash, first.l.cash + L.ticket(first, 'sock').wage * 100)
assert.deepEqual(done, step(ready, 'finish'))
reject(done, 'finish')
reject(done, 'take', 'sock')
const ironing = step(first, 'take', 'iron')
const r = L.ticket(first, 'iron')
const badPress = step(ironing, 'press', String(r.end))
assert.ok(current(badPress).error)
const stood = step(ironing, 'press', String(path(r)[0]))
assert.deepEqual(current(step(stood, 'undo')).runs, [[r.origin]])
assert.equal(current(step(stood, 'reset')).rework, true)
const close = base(2, 19 * H - 17 * 60)
const neat = complete(step(close, 'take', 'fold'), 'fold')
const paid = step(neat, 'finish')
assert.equal(paid.t, 19 * H)
assert.equal(paid.l.cash, close.l.cash + 1100)
const open = step(close, 'take', 'fold')
const rest = step(step(open, 'fold', 'r'), 'undo')
const late = step(complete(rest, 'fold'), 'finish')
assert.equal(late.t, 19 * H)
assert.equal(late.l.cash, first.l.cash)
assert.equal(late.laundryShift, undefined)
const made = new Set()
for (const loc of [2, 4]) {
  for (let d = 0; d < 3; d++) {
    let s = base(loc, d * D + 10 * H, loc === 2 ? 2030 : '那只漏水的鸭子')
    for (const job of L.jobs) {
      const q = L.ticket(s, job)
      made.add(q.lost)
      const original = s.l.cash
      s = step(complete(step(s, 'take', job), job), 'finish')
      assert.equal(s.l.cash - original, (q.wage + 2) * 100)
      assert.ok(L.paid(s, job))
      assert.equal(L.paid({ ...s, t: s.t + D }, job), undefined)
      assert.equal(s.workDays.length, 1)
      assert.equal(s.trail.at(-1).kind, 'work')
      assert.equal(s.laundryShift, undefined)
    }
  }
}
assert.equal(made.size, 18)
for (let d = 0; d < 100; d++) {
  const s = { ...first, t: d * D + 9 * H }
  assert.ok(path(L.ticket(s, 'iron')))
  assert.ok(folds(L.ticket(s, 'fold')))
  for (const key of ['van', 'bed', 'curtain']) {
    const q = L.balance(s, key)
    const slots = [...q.fits[0]].map(Number)
    const test = L.balance(s, key, slots)
    assert.ok(!slots.includes(q.fixed))
    assert.equal(new Set(slots).size, q.count)
    assert.equal(test.dx, 0)
    assert.equal(test.dy, 0)
  }
}
function spray(s, key) {
  for (const i of L.cells)
    for (const j of L.cells.slice(i + 1))
      for (const k of L.cells.slice(j + 1)) {
        if (!L.prewash(s, key, [i, j, k]).left.length) return [i, j, k].map((n) => n.toString(16)).join('')
      }
  throw Error('喷头覆盖不到全部污点')
}
function wash(s, key, manual = false) {
  const start = s
  const q = L.services(s).find((r) => r.key === key)
  const dark = L.dark(s, key)
  s = step(s, 'use', key)
  reject(s, 'bag', '22')
  reject(s, 'coin')
  reject(s, 'collect')
  s = step(s, 'bag', dark)
  const next = require('./laundry-service.js').next
  const stage = () => L.machine(s, s.laundryShift).stage
  while (stage() === 'rub') s = step(s, ...next(s))
  reject(s, 'load', '000')
  if (q.balance) reject(s, 'load')
  s = step(
    s,
    'load',
    key === 'uniform'
      ? L.length(start)
      : q.balance
        ? L.balance(start, key).fits[0]
        : manual
          ? spray(start, key)
          : ''
  )
  reject(s, 'wash', q.wash)
  const coin = step(s, 'coin')
  reject(coin, 'coin')
  assert.equal(coin.l.cash, start.l.cash - 100 * (q.fee - (manual ? 4 : 0)))
  if (q.fee) {
    const fake = structuredClone(coin)
    fake.l.entries.findLast((r) => r.label === q.label).label = '其他收费'
    assert.equal(Slot.decode(JSON.stringify(fake)), null)
  }
  const left = step(coin, 'quit')
  assert.equal(left.l.cash, coin.l.cash)
  if (!q.fee) {
    assert.equal(left.items.towel, undefined)
    assert.equal(left.access?.cleanUntil, undefined)
  }
  assert.equal(left.laundryShift, undefined)
  s = coin
  if (q.wash) {
    reject(s, 'dry', q.dry)
    reject(s, 'wash', q.wash)
    s = step(s, ...next(s))
    assert.equal(stage(), 'spin')
    s = step(s, ...next(s))
  }
  reject(s, 'collect')
  reject(s, 'dry', q.dry)
  while (stage() !== 'collect') s = step(s, ...next(s))
  reject(s, 'collect')
  s = step(s, ...next(s))
  assert.equal(s.t, start.t + 60 * (q.min + (manual ? 4 : 0)))
  assert.equal(s.laundryShift, undefined)
  reject(s, 'collect')
  assert.equal(s.workMinutes, start.workMinutes)
  return s
}
for (const loc of [2, 4]) {
  const city = base(loc)
  city.odor = 2
  city.items.curtain = true
  city.curtain = { hung: true, damp: 3 }
  city.bed = 'bag'
  city.cabin.bedding = 74
  city.items.jacket = true
  city.rack = { wool: 65 }
  city.physio.wet = 46
  assert.equal(wash(city, 'van').odor, 0)
  assert.deepEqual(wash(city, 'curtain').curtain, { hung: true, damp: 0 })
  assert.equal(wash(city, 'bed').cabin.bedding, 0)
  assert.equal(wash(city, 'worn', true).physio.wet, 0)
  assert.equal(wash(city, 'wool').rack.wool, 0)
  reject({ ...city, parking: { hold: true } }, 'use', 'van')
  reject({ ...city, loaded: true }, 'use', 'van')
}
reject({ ...first, l: { ...first.l, cash: 0 } }, 'use', 'uniform')
const tight = { ...first, t: 19 * H - 24 * 60, l: { ...first.l, cash: 700 } }
reject(tight, 'use', 'worn')
const closing = base(2, 19 * H - 24 * 60)
const lastWash = step(step(closing, 'use', 'worn'), 'bag', L.dark(closing, 'worn'))
reject(lastWash, 'load', spray(closing, 'worn'))
assert.equal(wash(closing, 'worn').t, 19 * H)
const cold = W.create(2030, 'ice')
assert.match(L.gate({ ...cold, loc: 4 }), /水管/)
reject({ ...cold, loc: 4 }, 'take', 'iron')
reject({ ...cold, loc: 4 }, 'use', 'van')
const point = base(8, D - 300)
point.items.towel = true
const washed = wash(point, 'uniform')
assert.equal(washed.l.cash, point.l.cash)
assert.equal(washed.items.towel, undefined)
assert.equal(washed.access.cleanUntil, washed.t + 48 * H)
reject(washed, 'use', 'uniform')
reject(point, 'use', 'worn')
assert.equal(wash(base(1), 'uniform').access.soil, 0)
const lateBag = base(8, D - 60)
assert.notEqual(L.dark(lateBag, 'uniform'), L.dark({ ...lateBag, t: D }, 'uniform'))
assert.equal(wash(lateBag, 'uniform').access.soil, 0)
console.log('两地洗衣、十八件失物、熨烫与折叠、绳夹配袜、自助机和代收券、打烊与逐步读档通过')
