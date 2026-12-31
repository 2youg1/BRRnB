import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import * as OutpatientService from './outpatient-service.ts'
import type { WorldState } from '../src/core'
import { required, restored as restoreState, jsonCopy } from './service.ts'

const { Benefits, Complications, Conditioning, Supply } = runtime

const { W } = runtime
const { Clinic: C, CheckupView: V } = runtime
const keys = ['bp', 'glucose', 'a1c', 'ldl', 'tg'] as const
const clone = jsonCopy
const markup = {
  act: (id: string, body: string, css?: string, attr?: string) =>
    '<button data-go="' + id + '" class="' + css + '" ' + (attr || '') + '>' + body + '</button>',
  row: (id: string, title: string, desc: string) => [id, title, desc].join('|'),
}
function base(loc = 9, seed = 2030) {
  const s = W.step(W.create(seed), 'leave').s
  s.loc = loc
  return s
}
function success(s: WorldState, a: string, b?: string) {
  const before = structuredClone(s)
  const r = OutpatientService.play(s, 'checkup', a, b)
  assert.equal(r.error, undefined, [W.when(s.t), a, b, r.error].join(' '))
  assert.deepEqual(s, before)
  assert.equal(r.s.failure, '')
  assert.ok(C.valid(r.s))
  assert.ok(W.validSave(clone(r.s)), a)
  return r.s
}
function reject(s: WorldState, a: string, b?: string, match?: RegExp) {
  const before = structuredClone(s)
  const r = W.step(s, 'checkup', a, b)
  assert.ok(r.error, [a, b].join(' '))
  assert.doesNotMatch(r.error, /undefined|not a function|Cannot read/)
  if (match) assert.match(r.error, match)
  assert.deepEqual(r.events, [])
  assert.deepEqual(r.s, before)
  assert.deepEqual(s, before)
}
function charged(s: WorldState, a: string) {
  const q = C.quote(s, a)
  assert.equal(q.issue, '')
  const r = success(s, a)
  assert.equal(r.t - s.t, required(q.min) * 60)
  assert.equal(s.l.cash - r.l.cash, 100 * required(q.price))
  assert.ok(!r.warming)
  return r
}
function offices() {
  const s = base(0),
    before = structuredClone(s)
  assert.equal(C.site(s), null)
  assert.ok(C.valid(s))
  assert.deepEqual(C.reports(s), [])
  assert.equal(C.sites(s).length, 3)
  assert.match(V.link(s, markup), /nav:checkup/)
  const address = V.view(s, markup)
  for (const loc of [9, 19, 3]) assert.ok(address.includes('nav:area:' + loc))
  assert.ok(!address.includes('checkup:take'))
  assert.deepEqual(s, before)
  for (const a of ['take', 'visit', 'fill', 'review', 'lab', 'cancel', 'add', 'drop', 'other']) reject(s, a)
  const quotes = []
  for (const loc of [9, 19, 3]) {
    const t = base(loc),
      q = required(C.site(t))
    quotes.push(q)
    assert.equal(q.public, loc !== 3)
    assert.equal(q.issue, '')
    assert.equal(
      C.lines(t).reduce((sum, l) => sum + l.price, 0),
      q.price
    )
    reject({ ...t, t: q.open * 60 - 1 }, 'take', undefined, /挂号/)
    assert.equal(required(C.site({ ...t, t: q.open * 60 })).issue, '')
    const limit = (q.close - q.min) * 60
    assert.equal(required(C.site({ ...t, t: limit })).issue, '')
    reject({ ...t, t: limit + 1 }, 'take', undefined, /挂号/)
    reject({ ...t, l: { ...t.l, cash: q.price * 100 - 1 } }, 'take', undefined, /不够/)
    reject(Object.assign({ ...t }, { job: { id: 1 } }), 'visit')
    const v = charged(t, 'take')
    assert.equal(C.reports(v).length, 1)
    const report = C.reports(v)[0]
    assert.equal(report.price, q.price)
    assert.equal(report.loc, loc)
    assert.equal(report.t, v.t)
    assert.equal(Conditioning.items(report).length, 5)
    assert.deepEqual(
      Conditioning.items(report)
        .map((l) => l.key)
        .sort(),
      keys.slice().sort()
    )
    const { sbp, dbp, glucose, a1c, ldl, tg, gap } = Conditioning.sample(v)
    assert.deepEqual(report, { t: v.t, loc, price: q.price, sbp, dbp, glucose, a1c, ldl, tg, gap })
    assert.deepEqual(C.reports(restoreState(clone(v))), C.reports(v))
    const away = { ...v, loc: 0 }
    const copy = structuredClone(away)
    const html = V.view(away, markup)
    assert.match(html, /体检随访单/)
    assert.match(html, /一次读数不能确诊/)
    assert.doesNotMatch(html, /ck-trend|NaN|undefined|Infinity/)
    assert.deepEqual(copy, away)
    reject(v, 'fill')
    const held = charged(v, 'visit')
    const selected = C.lines(held).filter((l) => l.selected)
    assert.equal(selected.length, q.public ? 0 : 5)
    assert.ok(C.lines(held).every((l) => l.last === v.t))
    if (!q.public) {
      const partly = success(held, 'drop', 'tg')
      assert.equal(required(C.quote(held, 'lab').price) - required(C.quote(partly, 'lab').price), q.tests[4])
    }
  }
  for (const f of ['visit', 'review', 'med', 'nose', 'price'] as const)
    assert.ok(
      required(quotes[2])[f] > 2 * required(quotes[1])[f] && required(quotes[1])[f] >= required(quotes[0])[f]
    )
}
function access() {
  const owed = base()
  owed.t = required(Benefits.status(owed).next) + 10 * W.H
  owed.lastMeal = owed.lastRest = owed.t
  Supply.tick(owed)
  assert.equal(Benefits.status(owed).balance, 1000)
  for (const loc of [9, 19]) {
    const v = { ...owed, loc }
    assert.match(required(C.site(v)).issue, /专项扣除/)
    for (const a of ['take', 'visit']) reject(v, a, undefined, /专项扣除/)
    assert.match(V.view(v, markup), /nav:benefits/)
  }
  const paid = charged({ ...owed, loc: 3 }, 'take')
  assert.equal(Benefits.status(paid).balance, 1000)
  const settled = W.step(owed, 'civic', 'online')
  assert.equal(settled.error, undefined)
  assert.ok(Benefits.eligible(settled.s))
  assert.ok(C.reports(charged(settled.s, 'take')).length)
}
function repeats() {
  for (const [loc, seed, n] of [
    [3, 2039, 0],
    [3, 2030, 5],
    [9, 2030, 0],
    [9, 2041, 5],
    [19, 2041, 5],
    [19, 2030, 0],
  ] as const) {
    const measured = charged(base(loc, seed), 'take')
    const open = charged(measured, 'visit')
    assert.equal(required(C.order(open)).keys.length, n)
    assert.ok(C.lines(open).every((l) => l.last === measured.t))
    const canceled = success(open, 'cancel')
    const next = charged(canceled, 'visit')
    assert.deepEqual(required(C.order(next)).keys, required(C.order(open)).keys)
  }
}
function options() {
  const s = base(3)
  const visit = charged(s, 'visit')
  assert.equal(required(C.order(visit)).stage, 'request')
  assert.equal(required(C.order(visit)).keys.length, 5)
  assert.equal(C.reports(visit).length, 0)
  reject(visit, 'visit')
  reject(visit, 'take')
  reject(visit, 'review')
  reject(visit, 'fill')
  reject(visit, 'add', 'bp')
  reject(visit, 'drop', '__proto__')
  reject({ ...visit, loc: 19 }, 'lab')
  reject({ ...visit, loc: 19 }, 'drop', 'tg')
  const closed = success(visit, 'cancel')
  assert.equal(C.order(closed), null)
  assert.equal(closed.l.cash, visit.l.cash)
  assert.equal(closed.t, visit.t)
  reject(closed, 'cancel')
  let none = visit
  for (const k of keys) none = success(none, 'drop', k)
  assert.deepEqual(none.l, visit.l)
  assert.equal(none.t, visit.t)
  reject(none, 'lab')
  const direct = charged(none, 'review')
  assert.equal(C.reports(direct).length, 0)
  for (let mask = 1; mask < 32; mask++) {
    let partial = none
    const use = keys.filter((k, i) => mask & (1 << i))
    for (const k of use.slice().reverse()) partial = success(partial, 'add', k)
    assert.deepEqual(required(C.order(partial)).keys, use)
    const expected = C.lines(partial)
      .filter((x) => x.selected)
      .reduce((n, x) => n + x.price, 0)
    assert.equal(C.quote(partial, 'lab').price, expected)
    const lab = charged(partial, 'lab')
    assert.equal(required(C.order(lab)).stage, 'review')
    const report = C.reports(lab)[0]
    assert.equal(report.price, expected)
    for (const k of keys) assert.equal(Object.hasOwn(report, k === 'bp' ? 'sbp' : k), use.includes(k))
    assert.equal(Object.hasOwn(report, 'dbp'), use.includes('bp'))
    assert.equal(Conditioning.items(report).length, use.length)
    const html = V.view(lab, markup)
    assert.equal((html.match(/class="ck-reading"/g) || []).length, use.length)
    assert.doesNotMatch(html, /NaN|undefined|Infinity/)
    reject(lab, 'drop', use[0])
    reject(lab, 'lab')
    const canceled = success(lab, 'cancel')
    assert.deepEqual(C.reports(canceled), [report])
    const back = charged(lab, 'review')
    assert.deepEqual(C.reports(back), [report])
    if (C.order(back)) {
      assert.equal(required(C.order(back)).stage, 'fill')
      const got = charged(back, 'fill')
      assert.equal(C.order(got), null)
      assert.equal(required(got.clinic?.care[required(C.order(back)?.kind)]).t, got.t)
      assert.equal(required(got.clinic?.care[required(C.order(back)?.kind)]).loc, 3)
      assert.deepEqual(C.reports(got), [report])
      reject(got, 'fill')
    }
  }
  const expired = clone(visit)
  expired.t = C.expires(required(C.order(expired)))
  expired.lastMeal = expired.lastRest = expired.t
  assert.ok(C.expired(expired))
  reject(expired, 'lab')
  reject(expired, 'drop', 'tg')
  assert.match(V.view(expired, markup), /过期|到期/)
  assert.equal(C.order(success(expired, 'cancel')), null)
}
function symptoms(loc: number, seed: number, pressure = 116) {
  const s = base(loc, seed)
  s.conditioning = {
    at: s.t,
    from: s.t,
    runs: [],
    motion: 49,
    loss: 0.48,
    pressure,
    gly: 4.94,
    a1c: 5.24,
    ldl: 2.52,
    tg: 1.07,
    last: -1,
    difficulty: 0,
    complaint: 0,
  }
  assert.ok(W.validSave(s))
  return s
}
function returnVisit(s: WorldState) {
  let req = charged(s, 'visit')
  for (const k of required(C.order(req)).keys) req = success(req, 'drop', k)
  return charged(req, 'review')
}
function pharmacy() {
  for (const [loc, seed] of [
    [9, 2031],
    [19, 2060],
    [3, 2036],
  ] as const) {
    const s = symptoms(loc, seed)
    s.complications = { at: s.t, first: s.t, risk: 55, alarm: -1, visit: -1, noted: 3 }
    assert.ok(V.view(s, markup).includes(Complications.observe(s)[0].reading))
    const v = returnVisit(s)
    const full = required(C.order(v))
    assert.equal(full.kind, 'recovery')
    assert.equal(full.stage, 'fill')
    const basket = C.lines(v)
    assert.deepEqual(
      basket.map((x) => x.key),
      ['core', 'other', 'bag']
    )
    assert.ok('group' in basket[0] && 'group' in basket[1] && 'group' in basket[2])
    assert.equal(basket[0].group, basket[1].group)
    assert.notEqual(basket[1].group, basket[2].group)
    assert.equal(basket[0].price, required(C.site(v)).med)
    assert.ok(basket[1].price > basket[0].price)
    assert.equal((V.view(v, markup).match(/ck-choice/g) || []).length, 3)
    reject(v, 'drop', 'tg')
    reject(v, 'drop', 'constructor')
    reject(v, 'add', 'core')
    reject({ ...v, loc: 0 }, 'fill')
    reject({ ...v, l: { ...v.l, cash: required(C.quote(v, 'fill').price) * 100 - 1 } }, 'fill', undefined, /不够/)
    let empty = v
    for (const k of required(full.drugs)) empty = success(empty, 'drop', k)
    assert.equal(empty.t, v.t)
    assert.deepEqual(empty.l, v.l)
    reject(empty, 'fill')
    assert.equal(C.quote(empty, 'fill').price, 0)
    const canceled = success(empty, 'cancel')
    assert.equal(C.receipt(canceled), null)
    assert.equal(C.active(canceled, 'recovery'), false)
    for (let mask = 1; mask < 8; mask++) {
      let order = empty
      const list = basket.filter((l, i) => mask & (1 << i))
      for (const item of list.slice().reverse()) order = success(order, 'add', item.key)
      const q = C.quote(order, 'fill')
      assert.equal(
        q.price,
        list.reduce((sum, l) => sum + l.price, 0)
      )
      assert.equal(q.min, (loc === 3 ? 7 : 12) + 3 * (list.length - 1))
      const got = charged(order, 'fill')
      const r = required(C.receipt(got))
      assert.equal(r.t, got.t)
      assert.deepEqual(
        r.lines.map((l) => l.key),
        list.map((l) => l.key)
      )
      assert.equal(r.price, q.price)
      const drug = !!(mask & 3)
      assert.equal(C.active(got, 'recovery'), drug)
      assert.equal(C.active(got, 'followup'), false)
      assert.equal(required(got.complications).visit, drug ? got.t : -1)
      assert.equal(required(v.complications).risk - required(got.complications).risk, drug ? 22 : 0)
      assert.equal(C.active(got, 'recovery', got.t + 24 * W.H - 1), drug)
      assert.equal(C.active(got, 'recovery', got.t + 24 * W.H), false)
      assert.equal(C.active(got, 'recovery', got.t - 1), false)
      assert.equal(C.order(got), null)
      const again = charged(restoreState(clone(order)), 'fill')
      assert.deepEqual(clone(again), clone(got))
      assert.match(V.view(got, markup), /药房收据/)
      reject(got, 'fill')
      if (mask === 1) {
        assert.equal(C.order(returnVisit(got)), null)
        for (const edit of [
          { t: got.t + 1 },
          { loc: 7 },
          { price: 0 },
          { kind: 'random' },
          { drugs: ['core', 'core'] },
          { drugs: ['bag', 'core'] },
          { drugs: [] },
        ]) {
          const bad = clone(got)
          Object.assign(required(bad.clinic?.pickup), edit)
          assert.ok(!W.validSave(bad))
        }
      }
      if (mask === 4) assert.equal(required(C.lines(returnVisit(got)).find((l) => l.key === 'bag')).last, got.t)
    }
    for (const edit of [
      { kind: [] },
      { kind: '__proto__' },
      { drugs: ['other', 'core'] },
      { drugs: ['core', 'core'] },
      { drugs: ['bag', 'noise'] },
    ]) {
      const bad = clone(v)
      Object.assign(required(bad.clinic?.order), edit)
      assert.ok(!C.valid(bad))
    }
  }
  const t = symptoms(9, 2031, 154)
  const measured = charged(t, 'take')
  const sheet = returnVisit(measured)
  assert.equal(required(C.order(sheet)).kind, 'followup')
  const follow = charged(sheet, 'fill')
  assert.ok(C.active(follow, 'followup'))
  const urgent = returnVisit(follow)
  assert.equal(required(C.order(urgent)).kind, 'recovery')
  const both = charged(urgent, 'fill')
  assert.ok(C.active(both, 'recovery'))
  assert.ok(C.active(both, 'followup'))
  assert.ok(C.active(both, 'followup', follow.t + 14 * 24 * W.H - 1))
  assert.ok(!C.active(both, 'followup', follow.t + 14 * 24 * W.H))
  assert.ok(Reflect.apply(C.active, undefined, [{ t: 0, clinic: { care: { recovery: { t: 0 } } } }, 'recovery']))
  const same = clone(both)
  delete required(same.clinic).care.followup
  for (const v of [both, same]) {
    const met = {
      ...required(v.metabolism),
      salt: 5500,
      kcalTrend: 2250,
      freeSugar: 145,
      saturatedFat: 58,
      proteinDebt: 0.02,
    }
    Conditioning.advance(v, v.t, v.t + 24 * W.H, 'errand', met)
  }
  for (const k of ['pressure', 'gly', 'ldl', 'tg'] as const)
    assert.ok(required(both.conditioning)[k] < required(same.conditioning)[k], k)
}
function history() {
  let s = base(3)
  const previous = []
  for (let i = 0; i < 7; i++) {
    s = charged(s, 'take')
    previous.unshift(C.reports(s)[0])
    assert.deepEqual(C.reports(s), previous.slice(0, 6))
  }
  const before = structuredClone(s)
  const html = V.view(s, markup)
  assert.equal((html.match(/class="ck-trend"/g) || []).length, 5)
  assert.equal((html.match(/class="ck-old"/g) || []).length, 5)
  assert.equal((html.match(/class="ck-line ck-lower"/g) || []).length, 1)
  assert.doesNotMatch(html, /NaN|Infinity|undefined/)
  assert.deepEqual(s, before)
  const v = charged(s, 'visit')
  const d = success(v, 'drop', 'tg')
  const r = charged(d, 'lab')
  const chart = V.view(r, markup)
  assert.ok(chart.includes('5 次 · mmol/L'))
  const a = charged(r, 'review')
  const b = charged(restoreState(clone(r)), 'review')
  assert.deepEqual(clone(a), clone(b))
  for (const edit of [
    { t: s.t + 1 },
    { loc: 8 },
    { gap: -2 },
    { price: 0 },
    { dbp: 200 },
    { sbp: 2 },
    { glucose: -4 },
    { a1c: Infinity },
    { ldl: null },
    { tg: '1.00' },
    { note: '伪造' },
  ]) {
    const bad = clone(s)
    Object.assign(required(bad.clinic).reports[0], edit)
    assert.ok(!C.valid(bad))
    assert.ok(!W.validSave(bad))
  }
  for (const edit of [
    { stage: 'unknown' },
    { opened: v.t + 1 },
    { loc: -1 },
    { keys: ['bp', 'bp'] },
    { keys: ['tg', 'bp'] },
    { keys: ['invalid'] },
    { stage: 'fill', kind: 'false' },
  ]) {
    const bad = clone(v)
    Object.assign(required(bad.clinic?.order), edit)
    assert.ok(!C.valid(bad))
  }
  for (const reports of [null, previous, [previous[0], previous[0]]])
    assert.ok(!Reflect.apply(C.valid, undefined, [{ ...v, clinic: { ...v.clinic, reports } }]))
}
offices()
access()
repeats()
options()
pharmacy()
history()
console.log(
  'Three clinics, access, 31 lab selections, 21 pharmacy selections, care, invoices and paper history passed.'
)
