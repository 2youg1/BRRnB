'use strict'
const assert = require('node:assert/strict')
for (const src of ['cargo', 'power', 'ledger', 'incidents', 'world', 'slot']) require('../game/' + src + '.js')
const { Laundry: L, W, Slot, Ledger, Hydration } = globalThis
const { next } = require('./laundry-service.js')
const { H, D } = W
const copy = (v) => JSON.parse(JSON.stringify(v))
function base(loc = 2, t = 11 * H, seed = 2030) {
  const s = W.step(W.create(seed), 'leave').s
  Object.assign(s, { t, loc, lastRest: t - 4 * H, lastMeal: t, odor: 2 })
  s.hydration.urge = 99
  return s
}
const m = (s) => L.machine(s, s.laundryShift)
function act(s, ...args) {
  const before = copy(s)
  const r = W.step(s, 'laundry', ...args)
  assert.deepEqual(copy(s), before)
  assert.equal(r.error, undefined, args + ' ' + r.error)
  const save = Slot.read(JSON.stringify(r.s))
  assert.ok(save.state, args + ' ' + save.reason)
  assert.deepEqual(copy(save.state), copy(r.s))
  assert.deepEqual(copy(W.step(W.restore(before), 'laundry', ...args)), copy(r))
  return save.state
}
function reject(s, ...args) {
  const before = copy(s)
  const r = W.step(s, ...args)
  assert.ok(r.error, args.join(' '))
  assert.doesNotMatch(r.error, /undefined|cannot read/i)
  assert.equal(s, r.s)
  assert.deepEqual(copy(s), before)
}
function deny(s, ...args) {
  reject(s, 'laundry', ...args)
}
function until(s, stage) {
  for (let i = 0; i < 26; ++i) {
    if (m(s).stage === stage) return s
    s = act(s, ...next(s))
  }
  throw Error(stage)
}
function done(s) {
  const pickup = until(s, 'collect')
  return act(pickup, ...next(pickup))
}
const original = base()
deny({ ...original, garage: { type: 'none' } }, 'use', 'van')
deny({ ...original, parking: { hold: true } }, 'use', 'van')
reject(original, 'wash')
const start = act(original, 'use', 'van')
assert.ok(Hydration.urge(start) >= 99)
reject(start, 'inn', 'bell')
reject(start, 'bar', 'soft')
reject(start, 'travel', 4)
deny(start, 'use', 'worn')
const mat = act(start, ...next(start))
assert.equal(m(mat).stage, 'rub')
deny(mat, 'load', L.balance(original, 'van').fits[0])
deny(mat, 'coin')
const stains = m(mat).grit
const index = (tool) => stains.findIndex((k) => k.tool === tool)
const wipe = (tool) => String(tool) + index(tool) + stains[index(tool)].dir
deny(mat, 'rub', wipe(1))
deny(mat, 'rub', wipe(2))
deny(mat, 'rub', '00')
deny(mat, 'rub', '0' + index(0) + (stains[index(0)].dir === 'l' ? 'r' : 'l'))
const clean = act(act(mat, 'rub', wipe(0)), 'rub', wipe(1))
const brush = wipe(2)
deny(clean, 'rub', brush + brush[2])
const single = act(clean, 'rub', brush)
const all = act(clean, 'rub', brush + (brush[2] === 'l' ? 'rl' : 'lr'))
const repeated = until(single, 'load')
assert.equal(repeated.t, all.t)
assert.deepEqual(m(repeated), m(all))
const loaded = act(all, ...next(all))
assert.equal(loaded.l.cash, original.l.cash)
const paid = act(loaded, 'coin')
assert.equal(paid.l.cash, original.l.cash - 4800)
assert.equal(paid.odor, 2)
const aborted = act(paid, 'quit')
assert.equal(aborted.l.cash, paid.l.cash)
assert.equal(aborted.odor, 2)
assert.equal(aborted.laundryShift, undefined)
for (const patch of [
  { drum: 3 },
  { drum: -1 },
  { drum: 500 },
  { drum: null },
  { steps: [['bag', L.dark(original, 'van')]] },
  { steps: [...paid.laundryShift.steps, ['coin', '']] },
]) {
  const bad = copy(paid)
  Object.assign(bad.laundryShift, patch)
  assert.equal(Slot.decode(JSON.stringify(bad)), null)
}
deny(paid, 'coin')
deny(paid, 'wash', 'heavy')
deny(paid, 'wash', 'heavy.40.55')
deny(paid, 'wash', 'heavy.30.20')
deny(paid, 'wash', 'fine.40.25')
deny(paid, 'dry', 'low')
const excess = act(paid, 'wash', 'heavy.40.45')
assert.match(m(excess).warning, /沫子/)
const scarce = act(excess, 'wash', 'heavy.40.5')
assert.match(m(scarce).warning, /不够/)
assert.equal(scarce.t, paid.t + 360)
const spin = act(scarce, 'wash', 'heavy.35.' + L.dose(m(scarce), 35))
deny(spin, 'dry', 'low.r')
deny(spin, 'spin', '0.1200')
const knock = act(spin, 'spin', ((m(spin).spin.heavy + 1) % 6) + '.800')
assert.equal(knock.t, spin.t + 60)
assert.ok(m(knock).spin.knock)
assert.notEqual(m(knock).spin.heavy, m(spin).spin.heavy)
const moist = act(knock, 'spin', ((m(knock).spin.heavy + 3) % 6) + '.600')
assert.match(m(moist).warning, /滴水/)
deny(moist, 'dry', 'flat.r')
const clogged = act(moist, 'dry', 'low.l')
assert.equal(m(clogged).stage, 'lint')
deny(clogged, 'dry', 'low.r')
deny(clogged, 'lint', m(clogged).lint === 'l' ? 'r' : 'l')
const blown = act(clogged, ...next(clogged))
const basket = until(blown, 'collect')
assert.deepEqual(m(basket).wet, [0, 0])
assert.equal(basket.odor, 2)
deny(basket, 'collect')
deny(
  basket,
  'collect',
  m(basket).tags.find((n) => n !== m(basket).number)
)
const finished = act(basket, ...next(basket))
assert.equal(finished.odor, 0)
assert.equal(finished.l.cash, paid.l.cash)
assert.equal(finished.t, original.t + m(basket).min * 60)
assert.ok(finished.t >= original.t + 109 * 60)
assert.equal(finished.laundryShift, undefined)
deny(finished, 'collect', m(basket).number)
deny(finished, 'use', 'van')
const exact = base()
assert.ok(Ledger.post(exact.l, 'fees', '临时付费', 4800 - exact.l.cash, exact.t, -exact.l.notes, 'mix'))
const poor = copy(exact)
assert.ok(Ledger.post(poor.l, 'test', '少一分', -1, poor.t))
deny(poor, 'use', 'van')
assert.equal(done(act(exact, 'use', 'van')).l.cash, 0)
deny({ ...original, metabolism: { ...original.metabolism, dose: 6 } }, 'take', 'sock')
const close = base(2, 19 * H - 6000)
const last = until(act(close, 'use', 'van'), 'wash')
deny(last, 'wash', 'heavy.40.45')
assert.equal(done(last).t, 19 * H)
deny(base(2, 19 * H - 5999), 'use', 'van')
deny(base(8, W.end - 55 * 60), 'use', 'uniform')
const legacy = copy(until(act(base(), 'use', 'worn'), 'wash'))
delete legacy.laundryShift.drum
assert.ok(W.validSave(legacy))
deny(legacy, 'wash', 'fine')
const migrated = act(legacy, ...next(legacy))
assert.equal(migrated.laundryShift.drum, legacy.laundryShift.steps.length)
assert.equal(done(migrated).l.cash, legacy.l.cash)
const oldDry = copy(legacy)
oldDry.laundryShift.steps.push(['wash', 'fine'])
oldDry.t += 8 * 60
assert.ok(W.validSave(oldDry))
const oldPick = copy(oldDry)
oldPick.laundryShift.steps.push(['dry', 'low'])
oldPick.t += 8 * 60
assert.ok(W.validSave(oldPick))
assert.equal(done(oldPick).t, original.t + 24 * 60)
for (const loc of [2, 4]) {
  const s = base(loc)
  const q = L.ticket(s, 'sock')
  const duty = act(s, 'take', 'sock')
  assert.ok(Hydration.urge(duty) >= 99)
  assert.equal(Hydration.urge(act(duty, 'turn', 'l')), 0)
  assert.equal(q.id, 'laundry/' + loc + '/1/sock')
  const wash = done(act(s, 'use', 'van'))
  assert.equal(wash.t, s.t + W.washTime(s) * 60)
  const shift = act(wash, 'take', 'sock')
  reject(shift, 'inn', 'bell')
  assert.equal(act(shift, 'quit').laundryShift, undefined)
}
for (let day = 0; day < 100; day++) {
  const s = base(2, day * D + 11 * H)
  const item = L.services(s).find((i) => i.key === 'van')
  if (s.t + item.min * 60 > L.closing(s)) continue
  const v = L.machine(s, { at: s.t, zone: 2, job: 'self', key: 'van', steps: [], drum: 0 })
  assert.equal(L.drying(v.wet), 3)
  assert.equal(new Set(v.tags).size, 3)
  assert.ok(v.tags.includes(v.number))
  for (const t of [35, 40, 45]) {
    assert.ok(L.dose(v, t) >= 5 && L.dose(v, t) <= 45)
    assert.equal(L.dose(v, t) % 5, 0)
  }
}
console.log('厢垫搓洗、温控洗剂、撞桶、滤网、错领、旧单迁移、闭店边界和联动通过')
