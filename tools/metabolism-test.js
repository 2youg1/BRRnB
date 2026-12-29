'use strict'
const assert = require('node:assert/strict')
for (const id of ['power', 'cargo', 'ledger', 'incidents', 'world']) require('../game/' + id + '.js')
const { W, Metabolism: M, Provisions: P } = globalThis
const { H, D } = W
const base = () => W.step(W.create(2030), 'leave').s
const clone = (s) => JSON.parse(JSON.stringify(s))
const ingest = (s, id) => M.ingest(s, P.item(id).name, { entry: P.item(id) })
const advance = (s, seconds, activity) => {
  s.t += seconds
  M.advance(s, seconds, activity)
  assert.ok(M.valid(clone(s)))
}
const meal = (s, kcal, carbs) =>
  M.ingest(s, '剩下的小半碗', {
    entry: { kind: 'food', grams: 180, nutrients: M.pack(1, carbs, (kcal - carbs * 4) / 4, 0, 0, 0, 36) },
  })
function portions() {
  for (const [minutes, full] of [
    [149, true],
    [150, true],
    [151, false],
  ]) {
    const s = base()
    assert.equal(meal(s, 150, 28), false)
    advance(s, minutes * 60)
    assert.equal(meal(s, 200, 22), full)
    const row = M.chart(s).at(-1)
    assert.equal(row.meals, +full)
    assert.equal(row.kcal, 350)
    assert.equal(row.portions, 2)
    assert.equal(row.carbs, 50)
  }
  for (const id of ['v27', 'd41', 'd42', 'd43', 'd44', 'f32']) {
    const s = base()
    assert.equal(meal(s, 349, 72), false)
    assert.equal(ingest(s, id), false, id)
    assert.equal(s.metabolism.portion, 349)
  }
  const s = base()
  assert.equal(meal(s, 454, 25), false)
  assert.equal(meal(s, 1, 0), true)
  assert.equal(s.metabolism.portion, 0)
  assert.equal(M.ingest(s, '茶叶蛋', { side: true }), false)
  assert.equal(s.metabolism.served, 1)
  assert.throws(() => M.ingest(s, '不存在的配餐'), /餐牌/)
}
function activity() {
  const light = base(),
    heavy = base(),
    cold = base(),
    rest = base()
  heavy.labor = cold.labor = 'outside'
  cold.chill = 100
  cold.thermalReserve = 0.2
  rest.asleep = true
  for (const s of [light, heavy, cold, rest]) advance(s, 6 * H)
  const burn = (s) => M.chart(s).at(-1).burn
  assert.ok(burn(rest) < burn(light) && burn(light) < burn(heavy) && burn(heavy) < burn(cold))
  assert.ok(cold.metabolism.glycogen < heavy.metabolism.glycogen)
  for (const s of [heavy, cold]) advance(s, 2 * H)
  assert.ok(cold.metabolism.bank < heavy.metabolism.bank)
  const batch = base()
  ingest(batch, 'b02')
  const sliced = clone(batch)
  for (let i = 0; i < 8; i++) advance(sliced, H / 4)
  advance(batch, 2 * H)
  for (const k of ['bank', 'glycogen', 'pending', 'slow', 'swift', 'wave', 'tail', 'store'])
    assert.equal(batch.metabolism[k], sliced.metabolism[k], k)
  const exact = clone(batch)
  M.advance(batch, 2 * H)
  assert.deepEqual(clone(batch), exact)
  const a = base(),
    b = base()
  const plate = (s, fiber) =>
    M.ingest(s, '米饭', {
      entry: { kind: 'food', grams: 205, nutrients: M.pack(1, 72, 9, 5, fiber, 0, 0, 0.95) },
    })
  plate(a, 0)
  plate(b, 9)
  assert.ok(a.metabolism.swift > b.metabolism.swift)
  advance(a, H)
  advance(b, H)
  assert.ok(a.metabolism.wave > b.metabolism.wave)
  assert.ok(a.metabolism.slow < b.metabolism.slow)
}
function drinks() {
  const cup = Habits.cocktails.find((v) => v.id === 'colada')
  const origin = { ...base(), loc: 2, t: 18 * H }
  const whole = clone(origin)
  M.ingest(whole, cup.name, { entry: cup })
  const paid = W.step(origin, 'habit', 'bar', cup.id).s
  const full = W.step(paid, 'bar', 'watch', 'house').s
  assert.equal(full.metabolism.dose, 0)
  assert.deepEqual(full.palate, origin.palate)
  const sip = W.step(full, 'bar', 'sip').s
  assert.ok(M.gate(sip, cup) && M.gate(sip, P.item('v41')))
  const empty = W.step(sip, 'bar', 'savor').s
  assert.equal(empty.metabolism.dose, cup.alcohol - 16 / 60)
  for (const key of ['kcal', 'water', 'carbs', 'fat', 'freeSugar', 'saturatedFat']) {
    const amount = whole.metabolism.days.at(-1)[key]
    assert.equal(sip.metabolism.days.at(-1)[key], amount / 4)
    assert.equal(empty.metabolism.days.at(-1)[key], amount)
  }
  assert.deepEqual(empty.palate.at(-1).parts, whole.palate.at(-1).parts)
  assert.equal(empty.palate.at(-1).kcal, whole.palate.at(-1).kcal)
  assert.equal(empty.habits.fat, whole.habits.fat)
  for (const e of P.all.filter((x) => x.alcohol)) {
    const s = base()
    assert.equal(ingest(s, e.id), false)
    assert.equal(s.metabolism.pending, e.nutrients.kcal)
    assert.equal(M.chart(s).at(-1).kcal, e.nutrients.kcal)
    assert.equal(M.chart(s).at(-1).water, e.nutrients.water)
    assert.ok(M.warm(s) > 0 && M.sleep(s) < 1)
    assert.ok(M.gate(s, e))
    assert.equal(W.step(s, 'travel', '1').error, undefined)
    for (const [cmd, a] of [
      ['reserve', '1'],
      ['clockin', '0'],
    ])
      assert.match(W.step(s, cmd, a).error, /喝过酒/)
    s.lastRest = s.t + H
    advance(s, D - 1)
    assert.ok(M.locked(s))
    advance(s, 1)
    assert.ok(!M.locked(s))
    s.lastRest = s.t - D
    assert.ok(M.locked(s))
  }
  const s = base(),
    e = P.item('v32')
  P.receive(s, e, 8)
  let current = s
  for (let i = 0; i < 3; i++) {
    const result = W.step(current, 'ration', 'v32', 'eat')
    assert.equal(result.error, undefined)
    current = result.s
    assert.ok(W.validSave(clone(current)))
  }
  const refused = W.step(current, 'ration', 'v32', 'eat')
  assert.match(refused.error, /手心/)
  assert.deepEqual(clone(refused.s), clone(current))
  assert.ok(M.mask(current) > 0 && M.sleep(current) < 1)
  const level = current.metabolism.coffee
  advance(current, 6 * H)
  assert.ok(current.metabolism.coffee < level && current.metabolism.coffee > 0)
  assert.equal(M.gate(current, e), '')
  const thirsty = base()
  ingest(thirsty, 'v01')
  M.sip(thirsty, 240)
  assert.equal(M.chart(thirsty).at(-1).water, P.item('v01').grams + 240)
}
function reactions() {
  const hot = P.item('n04'),
    s = base()
  const risk = M.spiceChance(s, hot)
  assert.ok(risk > 0 && risk <= 0.75)
  const mild = clone(s)
  ingest(mild, 'v27')
  assert.ok(M.spiceChance(mild, hot) < risk)
  const cook = base()
  cook.loc = 4
  P.receive(cook, hot, 1)
  const tray = Kitchen.plan(cook, 'bench', ['n04'])
  assert.equal(tray.reason, '')
  const bowl = tray.entry
  const prepare = (seed) => {
    const r = clone(s)
    r.seed = seed
    M.ingest(r, bowl.name, { entry: bowl })
    return r
  }
  const batch = Array.from({ length: 40 }, (_, i) => prepare(2000 + i))
  const x = batch.find((t) => t.metabolism.queued)
  assert.ok(x && batch.some((t) => !t.metabolism.queued))
  assert.deepEqual(prepare(x.seed).metabolism, x.metabolism)
  const p = x.metabolism,
    early = p.spice
  ingest(x, 'v27')
  assert.ok(p.spice < early && p.queued > 0)
  advance(x, p.crampAt - x.t - 1)
  assert.ok(p.queued > 0)
  const before = x.thirst
  advance(x, 1)
  assert.equal(p.queued, 0)
  assert.ok(x.thirst > before)
  M.relieve(x)
  assert.equal(p.crampEnd, x.t)
  assert.ok(M.valid(x))
}
function week() {
  const s = base()
  for (let i = 0; i < 10; i++) {
    ingest(s, 'b01')
    for (let j = 0; j < 24; j++) advance(s, H)
  }
  const rows = M.chart(s)
  assert.deepEqual(
    rows.map((r) => r.day),
    [5, 6, 7, 8, 9, 10, 11]
  )
  assert.ok(rows[0].taste < P.item('b01').taste && rows[0].portions === 1)
  assert.ok(rows.at(-2).taste < rows[0].taste && rows.at(-2).tasted === 1)
  assert.ok(rows.at(-1).burn > 0 && rows.at(-1).kcal === 0)
  rows[0].labels.push('伪造')
  assert.equal(M.chart(s)[0].labels.length, 1)
  const readings = M.observe(s)
  assert.equal(readings.length, 12)
  assert.deepEqual(
    readings.slice(-2).map((r) => r.name),
    ['游离糖', '饱和脂肪']
  )
  assert.ok(readings.every((r) => r.level >= 0 && r.level <= 4 && r.history.length === 7 && r.detail))
  assert.ok(M.strain(s) > 0 && M.restore(s) < 1)
  assert.ok(M.valid({}))
  for (const edit of [
    { at: s.t + 1 },
    { coffee: -1 },
    { frames: ['1234'] },
    { served: 9999 },
    { days: [...s.metabolism.days, ...s.metabolism.days] },
  ]) {
    assert.ok(!M.valid({ ...s, metabolism: { ...s.metabolism, ...edit } }))
  }
}
function observations() {
  const C = globalThis.Conditioning
  const fresh = W.step(base(), 'wait', 180).s
  const note = (s, tier, name) => W.measurements(s, tier).find((r) => r.name === name)
  const first = M.observe(fresh, 3)
  assert.doesNotMatch(JSON.stringify(first), /最近甜饮|几天没买|下一杯|换份蒸鱼|留点汤底|甜椒|-0\.0 kg/)
  assert.equal(note(fresh, 2, '游离糖').level, 0)
  assert.equal(note(fresh, 2, '肌力变化'), undefined)
  const felt = clone(fresh)
  Object.assign(felt.metabolism, { wave: 40, tail: 0 })
  assert.match(M.symptom(felt), /^眼皮/)
  Object.assign(felt.metabolism, { wave: 0, proteinDebt: 0.5 })
  assert.match(M.symptom(felt), /^胳膊/)
  const s = clone(fresh)
  Object.assign(s.conditioning, { loss: 0.65, motion: 10, runs: [s.conditioning.at, 128] })
  s.metabolism.freeSugar = 190
  assert.ok(W.validSave(clone(s)))
  const before = clone(s)
  for (const tier of [0, 1]) {
    assert.deepEqual(C.observe(s, tier), [])
    assert.deepEqual(M.observe(s, tier), [])
    assert.equal(note(s, tier, '游离糖'), undefined)
    assert.equal(note(s, tier, '肌力变化'), undefined)
  }
  const sugar = note(s, 2, '游离糖')
  const muscle = note(s, 2, '肌力变化')
  assert.ok(sugar.level >= 2 && sugar.history.length >= 2)
  assert.match(muscle.detail, /肌力偏弱约 3 小时/)
  assert.doesNotMatch(sugar.detail + muscle.detail, /下一杯|无糖|活动肩背|可以|建议/)
  assert.match(note(s, 3, '游离糖').detail, /无糖/)
  assert.match(note(s, 3, '肌力变化').detail, /活动肩背/)
  assert.match(M.advice(s), /无糖/)
  assert.deepEqual(C.observe(s), C.observe(s, 3))
  assert.deepEqual(M.observe(s), M.observe(s, 3))
  assert.deepEqual(W.measurements(W.restore(clone(s)), 2), W.measurements(s, 2))
  assert.deepEqual(clone(s), before)
  const old = clone(fresh)
  old.metabolism.frames[0] = old.metabolism.frames[0].slice(0, 10)
  assert.ok(M.valid(old))
  assert.equal(note(old, 2, '游离糖').history.length, old.metabolism.frames.length - 1)
  assert.equal(note(old, 2, '钠负荷').history.length, old.metabolism.frames.length)
  ingest(fresh, 'b01')
  const recorded = M.chart(fresh).at(-1)
  assert.ok(recorded.portions)
  assert.ok(note(fresh, 2, '蛋白平衡').detail.includes(recorded.protein + ' g'))
  assert.ok(note(fresh, 2, '能量储备').detail.includes(recorded.kcal + ' 千卡'))
}
observations()
portions()
activity()
drinks()
reactions()
week()
console.log(
  'Metabolism: mixed meals, activity, digestion, drinks, alcohol, delayed reactions, rolling week and save limits passed.'
)
