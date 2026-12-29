'use strict'
const assert = require('node:assert/strict')
for (const key of ['power', 'cargo', 'ledger', 'incidents', 'world', 'checkup-view', 'slot'])
  require('../game/' + key + '.js')
const { LocalHeat: L, W, Frost, Exposure, Clinic, Provisions, Slot } = globalThis
const { D, H } = W
const json = (s) => JSON.parse(JSON.stringify(s))
const api = { assert: assert.ok, note() {} }
const markup = {
  act: (id, body) => id + ' ' + body,
  row: (id, title, content) => id + ' ' + title + ' ' + content,
}
function run(s, ...args) {
  const old = structuredClone(s)
  const retail = require('./retail-service.js')
  const clinic = require('./outpatient-service.js')
  const play = clinic.handles(s, ...args)
    ? clinic.play
    : retail.handles(s, ...args)
      ? retail.play
      : require('./camp-driver.js').play
  const r = play(s, ...args)
  assert.equal(r.error, undefined, args.join('/') + ' · ' + r.error)
  assert.equal(r.s.failure, '')
  assert.deepEqual(s, old)
  const v = Slot.decode(JSON.stringify(r.s))
  assert.ok(v, args.join('/') + ' invalid save')
  assert.deepEqual(json(play(W.restore(json(old)), ...args).s), json(r.s))
  return v
}
function deny(s, ...args) {
  const old = structuredClone(s)
  const r = W.step(s, ...args)
  assert.ok(r.error, args.join('/'))
  assert.doesNotMatch(r.error, /not a function|undefined|Cannot read/)
  assert.deepEqual(r.events, [])
  assert.deepEqual(r.s, old)
  assert.deepEqual(s, old)
  return r.error
}
const start = () => run(run(W.create(2030), 'take', 'heat'), 'leave')
const item = (s, key) => L.options(s).actions.find((v) => v.go === 'heatkit:' + key)
function use(s, key) {
  const q = item(s, key)
  assert.ok(q, key)
  assert.equal(q.reason, '', q.title + ' · ' + q.reason)
  const v = run(s, ...q.go.split(':'))
  const fee = Number(q.value.match(/¥(\d+)/)?.[1] || 0)
  assert.equal(s.l.cash - v.l.cash, 100 * fee, key)
  const minutes = Number(q.value.match(/(\d+) 分/)[1])
  assert.equal(v.t - s.t, minutes * 60, key)
  return v
}
function pulse(s, sec) {
  s.t += sec
  L.advance(s, sec, api)
  assert.ok(L.valid(s))
}
function stock() {
  const fresh = run(W.create(2030), 'leave')
  assert.equal(fresh.heat, 0)
  deny(fresh, 'heatkit', 'patch', 'wear')
  const fromShelf = run(fresh, 'grocer', 'shop', { items: { d06: 1 }, coupon: false })
  assert.equal(fromShelf.heat, 1)
  assert.ok(fromShelf.l.cash < fresh.l.cash)
  assert.equal(Provisions.qty(use(fromShelf, 'patch:wear'), 'd06'), 0)
  const fromBundle = run({ ...fresh, loc: 4 }, 'buy', 'heat')
  assert.equal(fromBundle.heat, 3)
  assert.equal(Provisions.qty(use(fromBundle, 'patch:wear'), 'd06'), 2)
  const base = start()
  assert.equal(base.heat, 2)
  assert.ok(L.valid(base))
  for (const heat of [-1, 1.2, '4', null]) assert.equal(W.validSave({ ...base, heat }), false)
  const opened = use(base, 'patch:wear')
  assert.equal(opened.heat, 1)
  assert.equal(opened.packUntil, base.t + 6 * H)
  assert.match(L.patchIssue(opened), /发热/)
  deny(opened, 'heatkit', 'patch', 'wear')
  const legacy = json(opened)
  delete legacy.localHeat
  assert.ok(W.validSave(legacy))
  assert.deepEqual(L.effect(legacy), L.effect(opened))
  for (const t of [-1, 1.2, legacy.t + 6 * H + 1, null]) assert.ok(!W.validSave({ ...legacy, packUntil: t }))
  assert.ok(run(legacy, 'wait', 30).localHeat.body > 0)
  const water = use(base, 'buy:bottle')
  const both = use(water, 'buy:palm')
  assert.equal(base.l.cash - both.l.cash, 9000)
  assert.equal(both.localHeat.cell, 2 * H)
  deny(both, 'heatkit', 'buy', 'palm')
  deny(both, 'heatkit', 'buy', 'bottle')
  deny(base, 'heatkit', 'fill', 'shop')
  deny(base, 'heatkit', 'palm', 'eco')
  deny(base, 'heatkit', '__proto__', 'off')
  const cashless = json(base)
  cashless.l.cash = 0
  assert.match(deny(cashless, 'heatkit', 'buy', 'palm'), /余额/)
  const dead = json(base)
  dead.p.charge = 0
  dead.l.notes = 0
  assert.match(deny(dead, 'heatkit', 'buy', 'bottle'), /付款|现金/)
  const paper = use({ ...base, p: { ...base.p, charge: 0 } }, 'buy:bottle')
  assert.equal(base.l.notes - paper.l.notes, 2200)
  const withoutStore = { ...base, loc: 1, t: 2 * H }
  assert.match(deny(withoutStore, 'heatkit', 'buy', 'palm'), /营业|打烊/)
  assert.match(deny({ ...both, loc: 1, t: 23 * H - 60 }, 'heatkit', 'fill', 'shop'), /打烊/)
  const late = { ...both, loc: 4, t: W.end - 60 }
  assert.match(deny(late, 'heatkit', 'fill', 'shop'), /来不及完成/)
  const flask = json(water)
  Provisions.receive(flask, Provisions.item('d10'), 1)
  flask.flask = { sips: 2, filled: flask.t }
  assert.equal(item({ ...flask, items: { ...flask.items, flask: false } }, 'fill:flask'), undefined)
  const filled = use(flask, 'fill:flask')
  assert.equal(filled.flask.sips, 0)
  assert.equal(filled.localHeat.filled, filled.t)
  assert.equal(filled.thirst >= flask.thirst, true)
  deny(filled, 'heatkit', 'fill', 'shop')
  for (const mod of [{ sips: 1 }, { apple: true }, { filled: flask.t - 6 * H }]) {
    deny({ ...flask, flask: { ...flask.flask, ...mod } }, 'heatkit', 'fill', 'flask')
  }
  const source = json(both)
  Provisions.receive(source, Provisions.item('d17'), 1)
  const noCar = { ...source, garage: { ...source.garage, type: 'none' } }
  assert.equal(item(noCar, 'power:cell'), undefined)
  assert.equal(item(noCar, 'palm:eco').reason, '')
  assert.equal(item(noCar, 'power:shop').reason, '')
  const full = use(source, 'power:cell')
  assert.equal(full.localHeat.cell, 4 * H)
  assert.equal(source.provisions.cells - full.provisions.cells, 12)
  deny(full, 'heatkit', 'power', 'shop')
  const empty = { ...source, provisions: { ...source.provisions, cells: 0 } }
  deny(empty, 'heatkit', 'power', 'cell')
  const damp = { ...source, cabin: { ...source.cabin, port: 65 } }
  for (const kind of ['cell', 'shop']) assert.match(deny(damp, 'heatkit', 'power', kind), /潮/)
  const network = globalThis.Disruption
  try {
    for (const key of ['power', 'water']) {
      globalThis.Disruption = { ...network, grid: (s) => ({ ...network.grid(s), [key]: 0 }) }
      deny(both, 'heatkit', 'fill', 'shop')
      if (key === 'power') deny(both, 'heatkit', 'power', 'shop')
    }
  } finally {
    globalThis.Disruption = network
  }
  return both
}
function devices(s) {
  const eco = use(s, 'palm:eco')
  const strong = use(s, 'palm:high')
  assert.ok(L.effect(strong).bonus > L.effect(eco).bonus)
  deny(strong, 'heatkit', 'power', 'shop')
  deny(strong, 'heatkit', 'palm', 'high')
  const off = use(strong, 'stop:all')
  assert.equal(L.effect(off).bonus, 0)
  assert.equal(off.localHeat.cell, s.localHeat.cell - 120)
  const timed = run(strong, 'wait', 60)
  assert.equal(timed.localHeat.mode, 0)
  assert.equal(timed.localHeat.cell, s.localHeat.cell - 50 * 60)
  assert.ok(!L.effect(timed).bonus)
  const refilled = use(timed, 'power:shop')
  assert.equal(refilled.localHeat.cell, timed.localHeat.cell + 2 * H)
  const p = use(s, 'patch:wear')
  const at = (m) => L.effect(p, s.t + m * 60).bonus
  assert.ok(at(0) === 0 && at(3) < at(15) && at(15) < at(30) && at(30) < 3)
  assert.ok(at(30) > at(260) && at(260) > at(325) && at(360) === 0)
  const water = use(s, 'fill:shop')
  const r = (m) => L.effect(water, water.t + m * 60).bonus
  assert.ok(r(0) === 0 && r(10) > r(60) && r(60) > r(180) && r(240) === 0)
  const both = use(water, 'patch:wear')
  const labels = [0, 30, 180, 300].map((min) => L.options({ ...both, t: both.t + min * 60 }).label)
  for (const label of labels) assert.doesNotMatch(label, /\d+:\d+|用尽/)
  assert.match(labels[0], /暖贴正升温/)
  assert.match(labels[0], /外套渐暖/)
  assert.match(labels[1], /暖贴还热着/)
  assert.match(labels[1], /水袋还热着/)
  assert.match(labels[2], /水袋渐凉/)
  assert.match(labels[3], /暖贴渐凉/)
  assert.match(L.options(both).notice, /烫伤/)
  const combined = use(both, 'palm:high')
  assert.ok(L.options(combined).label.includes('定时 ' + W.clock(both.t + 25 * 60)))

  const t = combined.t + 15 * 60
  const peak = L.effect(combined, t)
  assert.ok(peak.bonus > L.effect(both, t).bonus && peak.bonus < 4.75)
  assert.ok(peak.bonus < at(17) + r(17) + L.effect(strong, strong.t + 15 * 60).bonus)
  assert.equal(peak.until, both.t + 25 * 60)
  const old = structuredClone(combined)
  assert.ok(L.effect({ ...combined, physio: { ...combined.physio, wet: 95 } }, t).bonus < peak.bonus)
  assert.ok(L.effect({ ...combined, vendor: { shift: {} } }, t).bonus < peak.bonus)
  assert.match(L.guidance(combined, '热水袋'), /热水袋/)
  L.options(combined)
  L.relief({ ...combined, t: combined.t + H }, combined.t)
  assert.deepEqual(combined, old)
  return both
}
function skin(s) {
  const cooled = run(s, 'wait', 60)
  const released = use(cooled, 'stop:all')
  assert.ok(released.localHeat.body < cooled.localHeat.body)
  assert.equal(L.effect(released).bonus, 0)
  assert.equal(L.wound(run(released, 'wait', 180)), null)
  const safe = use(s, 'liner:on')
  deny(safe, 'heatkit', 'liner', 'on')
  assert.match(L.options(safe).label, /隔层/)
  const later = run(safe, 'wait', 180)
  assert.ok(!L.wound(later))
  const t = run(s, 'wait', 180)
  assert.ok(L.wound(t) && !L.wound(t).blister)
  assert.ok(!L.effect(t).bonus && t.localHeat.filled == null)
  assert.equal(L.options(t).level, 2)
  assert.equal(Complications.factors(t).burn, false)
  deny(t, 'heatkit', 'patch', 'wear')
  const sore = run(t, 'wait', 60)
  assert.ok(L.wound(sore).blister && L.pain(sore) > L.pain(t))
  assert.equal(Complications.factors(sore).burn, true)
  assert.match(L.guidance(sore, '烫伤'), /水疱/)
  assert.ok(L.options(sore).actions.some((q) => q.go === 'nav:checkup'))
  assert.match(CheckupView.view(sore, markup), /门诊地址/)
  deny(sore, 'checkup', 'burn')
  const protectedOnce = run(use(start(), 'patch:wear'), 'wait', 180)
  assert.ok(!L.wound(protectedOnce) && L.options(protectedOnce).level === 1)
  return sore
}
function clinic(s) {
  const fees = []
  for (const loc of [9, 19, 3]) {
    const here = { ...s, loc }
    const q = Clinic.quote(here, 'burn')
    assert.equal(q.issue, '')
    assert.match(CheckupView.view(here, markup), /checkup:burn/)
    const cared = run(here, 'checkup', 'burn')
    fees.push(q.price)
    assert.equal(here.l.cash - cared.l.cash, 100 * q.price)
    assert.equal(cared.t - here.t, q.min * 60)
    assert.ok(L.wound(cared).dressed && L.pain(cared) < L.pain(here))
    assert.equal(Complications.factors(cared).burn, false)
    assert.equal(Clinic.reports(cared).length, 0)
    assert.equal(Clinic.order(cared), null)
    assert.doesNotMatch(CheckupView.view(cared, markup), /checkup:burn/)
    deny(cared, 'checkup', 'burn')
    deny(cared, 'heatkit', 'patch', 'wear')
    const waiting = json(here)
    pulse(waiting, 4 * D)
    pulse(cared, 4 * D)
    assert.ok(L.wound(waiting) && !L.wound(cared))
    pulse(waiting, 4 * D)
    assert.equal(L.wound(waiting), null)
  }
  assert.deepEqual(fees, [20, 30, 154])
  const single = run({ ...s, loc: 3 }, 'checkup', 'visit')
  const after = run(single, 'checkup', 'burn')
  assert.deepEqual(Clinic.order(single), Clinic.order(after))
  assert.deepEqual(Clinic.reports(single), Clinic.reports(after))
  const short = json(s)
  short.loc = 9
  short.l.cash = 0
  deny(short, 'checkup', 'burn')
  const dark = json(s)
  dark.loc = 9
  dark.p.charge = 0
  dark.l.notes = 0
  assert.match(Clinic.quote(dark, 'burn').issue, /付款/)
  assert.match(deny(dark, 'checkup', 'burn'), /付款/)
  const shut = { ...s, loc: 9, t: 23 * H }
  assert.match(deny(shut, 'checkup', 'burn'), /挂号时间/)
  const owed = json(s)
  const jump = Benefits.status(owed).next + 10 * H - owed.t
  owed.t += jump
  owed.localHeat.wound.at += jump
  owed.localHeat.at = owed.lastMeal = owed.lastRest = owed.t
  Supply.tick(owed)
  assert.equal(Benefits.status(owed).balance, 1000)
  for (const loc of [9, 19]) assert.match(deny({ ...owed, loc }, 'checkup', 'burn'), /专项扣除/)
  const cared = run({ ...owed, loc: 3 }, 'checkup', 'burn')
  assert.ok(L.wound(cared).dressed)
  assert.equal(Benefits.status(cared).balance, 1000)
  const noInjury = { ...start(), loc: 9 }
  deny(noInjury, 'checkup', 'burn')
}
function division(s) {
  for (const offset of [0, 13, 32, 59]) {
    for (const t of [1, 599, 1493, 3600, 9600, 15130, 21600, 72000]) {
      const whole = json(s)
      whole.t += offset
      whole.localHeat.at += offset
      whole.localHeat.hand = whole.t
      whole.localHeat.mode = 2
      const parts = json(whole)
      pulse(whole, t)
      for (let rem = t; rem > 0;) {
        const n = Math.min(rem, 1 + ((rem * 59) % 703))
        pulse(parts, n)
        rem -= n
      }
      assert.deepEqual(parts.localHeat, whole.localHeat)
      assert.equal(parts.packUntil, whole.packUntil)
      const before = json(whole)
      L.advance(whole, t, api)
      assert.deepEqual(whole, before)
    }
  }
}
function sleep(s) {
  const v = use(use(s, 'fill:shop'), 'palm:high')
  v.recline = true
  L.open(v, api)
  assert.equal(v.heat, s.heat - 1)
  pulse(v, 15 * 60)
  const body = v.localHeat.body
  assert.ok(body > 0)
  v.asleep = true
  v.sleepStart = v.t
  const first = L.effect(v)
  assert.ok(first.bonus > 3 && first.bonus < 4.75)
  const predicted = [1, 15, 30, 90].map((n) => L.effect(v, v.t + n * 60))
  for (const [i, delta] of [1, 14, 15, 60].entries()) {
    pulse(v, delta * 60)
    assert.deepEqual(L.effect(v), predicted[i])
    assert.equal(v.localHeat.mode, 0)
    assert.equal(v.localHeat.filled, null)
    assert.equal(v.packUntil, 0)
    assert.ok(v.localHeat.body < body)
  }
  assert.equal(predicted[3].bonus, 0)
  assert.ok(predicted[2].bonus > 0 && predicted[2].bonus < predicted[1].bonus)
  pulse(v, 7 * H)
  assert.equal(v.heat, s.heat - 1)
  assert.equal(L.wound(v), null)
  assert.equal(L.effect(v).bonus, 0)
}
function outside(s) {
  const test = (q, env) => {
    const v = { ...json(q), ...env }
    const elapsed = 15 * 60
    v.t += elapsed
    Exposure.integrate(v, { note() {}, weather: () => ({ temp: -21, feel: -26, precip: 0 }) }, elapsed)
    return [v.frost.load, v.frost.numb, v.chill]
  }
  const hot = use(s, 'palm:high')
  const off = json(hot)
  off.localHeat.mode = 0
  off.localHeat.hand = null
  assert.equal(Frost.environment(hot), 'street')
  const a = test(hot),
    b = test(off)
  for (let i = 0; i < a.length; i++) assert.ok(a[i] > 0 && a[i] < b[i], a + ' vs ' + b)
  for (const env of [
    { parked: true, bedComfort: -18 },
    { recline: true, freezing: true, bedComfort: -18 },
    { warming: true },
  ]) {
    assert.deepEqual(test(hot, env), test(off, env))
  }
}
function bad(s) {
  const h = s.localHeat
  for (const fragment of [
    { mode: 8 },
    { mode: 1, hand: null },
    { hand: 1 },
    { cell: 4 * H + 1 },
    { cell: -1 },
    { cell: 0, mode: 1, hand: s.t },
    { bottle: false, filled: s.t },
    { filled: s.t + 1 },
    { filled: s.t - 4 * H },
    { at: s.t + 1 },
    { body: -1 },
    { fingers: 118000 },
    { liner: 1 },
    { warned: 0 },
    { residue: { at: s.t, bonus: 5 } },
    { wound: { at: s.t + 1, site: 'body', seen: null } },
  ]) {
    assert.equal(W.validSave({ ...s, localHeat: { ...h, ...fragment } }), false, JSON.stringify(fragment))
  }
}
function repeated(s) {
  let hand = use(s, 'power:shop')
  for (let i = 0; i < 4; i++) {
    hand = run(use(hand, 'palm:high'), 'wait', 30)
    assert.equal(hand.localHeat.mode, 0)
    if (i < 3) assert.equal(L.wound(hand), null)
  }
  assert.equal(L.wound(hand).region, '手掌')
  assert.ok(!L.wound(hand).blister)
  const treated = run({ ...hand, loc: 3 }, 'checkup', 'burn')
  assert.ok(L.wound(treated).dressed)
  assert.ok(!L.wound(run(treated, 'wait', 180)).blister)
  let patch = use(s, 'patch:wear')
  for (let i = 0; i < 2; i++) patch = run(patch, 'wait', 180)
  assert.ok(!L.wound(patch) && L.options(patch).level === 1)
  const twice = run(use(patch, 'patch:wear'), 'wait', 60)
  assert.equal(L.wound(twice).region, '腰侧')
  assert.equal(twice.heat, 0)
}
function nights(s) {
  const ready = { ...s, loc: 2, bed: 'bag' }
  const miss = run(ready, 'sleep', 'heat', 480)
  assert.equal(miss.dream.reason, 'insomnia')
  assert.equal(miss.heat, s.heat - 1)
  assert.equal(miss.packUntil, miss.t + 6 * H - 15 * 60)
  const night = { ...ready, t: 20 * H }
  const combined = use(use(night, 'fill:shop'), 'palm:eco')
  const before = structuredClone(combined)
  const forecast = W.sleepPlan(combined, 'heat', 0, 480)
  assert.deepEqual(forecast, W.sleepPlan(combined, 'heat', 0, 480))
  assert.deepEqual(combined, before)
  assert.equal(forecast.heat, 1)
  assert.equal(forecast.wake, 480)
  const rested = run(combined, 'sleep', 'heat', 480)
  assert.equal(rested.heat, combined.heat - 1)
  assert.equal(rested.packUntil, 0)
  assert.equal(rested.localHeat.filled, null)
  assert.equal(rested.localHeat.mode, 0)
  assert.equal(L.effect(rested).bonus, 0)
  assert.equal(rested.t - combined.t, forecast.estimate * 60)
  assert.equal(rested.dream.minutes, forecast.wake)
  const on = use(combined, 'patch:wear')
  assert.equal(W.sleepPlan(on, 'heat', 0, 480).heat, 0)
  const conserved = run(on, 'sleep', 'heat', 480)
  assert.equal(conserved.heat, on.heat)
  assert.equal(conserved.packUntil, 0)
}
const base = stock()
repeated(base)
nights(base)
division(use(use(base, 'fill:shop'), 'patch:wear'))
sleep(base)
outside(base)
bad(base)
const both = devices(base)
const sore = skin(both)
clinic(sore)
console.log(
  'Local warmth, device stock, phase limits, counter payment, separation, skin changes and independent treatment passed.'
)
