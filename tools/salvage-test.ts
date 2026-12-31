import { required, restored as restoreSave, jsonCopy as clone, rawStep } from './service.ts'
import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import { visit, command } from './salvage-service.ts'
import * as motorsService from './motors-service.ts'
import * as transitService from './transit-service.ts'
import type { WorldState as State, WorldCommand as Command } from '../src/core'
const { Garage, Ledger, Parking, Purse, Supply } = runtime
const { W } = runtime
const { Salvage: S, Resale: R, Provisions: I } = runtime
function at(day = 5, zone = 4, minute = 600): State {
  const s = W.step(W.create(2030), 'leave').s
  s.loc = zone
  s.t = (day - 1) * W.D + 60 * minute
  s.lastMeal = s.lastRest = s.t
  s.schedule = []
  s.pressureTable = []
  Supply.tick(s)
  Parking.arrive(s, null)
  return s
}
function run(s: State, ...args: Command) {
  const before = clone(s)
  const { s: next, error, events } = W.step(s, ...args)
  assert.equal(error, undefined, JSON.stringify([...args, error]))
  assert.deepEqual(clone(s), before)
  assert.ok(W.validSave(clone(next)), JSON.stringify({ args, v: next.salvageShift }))
  const re = W.step(before, ...args)
  assert.deepEqual(clone(next), clone(re.s))
  assert.deepEqual(clone(events), clone(re.events))
  const loaded = restoreSave(clone(next))
  assert.deepEqual(loaded.salvageShift, next.salvageShift)
  assert.deepEqual(loaded.resale, next.resale)
  assert.equal(loaded.t, next.t)
  assert.deepEqual(loaded.l, next.l)
  return loaded
}
const go = (s: State, a: string, b: number | string = '') => run(s, 'salvage', a, String(b))
function denied(s: State, ...args: unknown[]) {
  const old = clone(s),
    r = rawStep(s, ...args)
  assert.ok(r.error, JSON.stringify(args))
  assert.doesNotMatch(r.error, /Cannot read|not a function|undefined/)
  assert.deepEqual(r.events, [])
  assert.strictEqual(r.s, s)
  assert.deepEqual(clone(s), old)
  return r.error
}
const refuse = (s: State, a: string, b: number | string = '') => denied(s, 'salvage', a, String(b))
function offer(s: State, key: string) {
  const q = S.find(s, key)
  assert.ok(q && 'key' in q)
  return q
}
function counter(s: State) {
  const shift = s.salvageShift
  assert.ok(shift && 'pan' in shift)
  return shift
}
const corrupt = (s: State, changes: Record<string, unknown>[]) => {
  for (const kv of changes) {
    const bad = clone(s)
    Object.assign(required(bad.salvageShift), kv)
    assert.ok(!W.validSave(bad), JSON.stringify(kv))
  }
}
function until(s: State, action: string, ref: string, stop: string) {
  for (let i = 0; i < 20; i++) {
    const args = command(s, action, ref)
    if (args[1] === stop) return s
    s = run(s, ...args)
  }
  throw Error('没到' + stop)
}
function kit() {
  const s = W.create(2030, 'ice')
  const cash = s.l.cash,
    notes = Purse.notes(s)
  const m = S.marks(s, required(S.find(s, 'tool')))
  assert.equal(s.loc, 4)
  assert.equal(m.parts.length, 3)
  assert.deepEqual(
    m.parts.map((a) => a[0]),
    ['wrench', 'pliers', 'oil']
  )
  denied(s, 'sell')
  refuse({ ...s, loc: 14 }, 'fetch', 'tool')
  refuse({ ...s, loaded: true }, 'fetch', 'tool')
  refuse({ ...s, locker: 'none' }, 'fetch', 'tool')
  refuse({ ...s, items: {} }, 'fetch', 'tool')
  refuse({ ...s, shift: { zone: s.loc, day: W.day(s), risk: 0 } }, 'fetch', 'tool')
  refuse(s, 'give', 'tool')
  const first = go(s, 'fetch', 'tool')
  for (const args of [
    ['mark', 'water-4'],
    ['travel', 0],
    ['sell'],
    ['ration', 'd08', 'wind'],
    ['resale', 'contact', '1107'],
    ['retail', 'door', 'shop'],
    ['scratch', 10],
  ])
    denied(first, ...args)
  refuse(first, 'fetch', 'tool')
  refuse(first, 'part', 0)
  refuse(first, 'slide', m.total)
  const open = go(first, 'unpack')
  refuse(open, 'unpack')
  refuse(open, 'scoop', '001')
  refuse(open, 'scoop', '123')
  assert.equal(counter(go(open, 'scoop', '210')).pan, 7)
  const two = go(go(open, 'part', 2), 'part', 1)
  refuse(two, 'part', 2)
  refuse(two, 'part', '1.5')
  refuse(two, 'take', 0)
  const light = go(two, 'slide', m.total)
  refuse(light, 'pin')
  const moved = go(go(light, 'take', 1), 'part', 0)
  const full = go(moved, 'part', 1)
  assert.ok(S.balanced(m, counter(full)))
  const weigh = go(full, 'pin')
  assert.equal(weigh.t, s.t + 180)
  const canceled = go(weigh, 'back')
  assert.equal(canceled.t, weigh.t)
  assert.equal(canceled.l.cash, cash)
  assert.deepEqual(canceled.items, s.items)
  assert.equal(canceled.locker, s.locker)
  refuse(weigh, 'bid', 90)
  refuse(weigh, 'wipe', '012')
  const face = go(weigh, 'flip')
  const clean = go(face, 'wipe', '02')
  refuse(clean, 'wipe', '0')
  refuse(clean, 'wipe', '0123')
  refuse(clean, 'bid', 90)
  const all = go(clean, 'wipe', '1')
  corrupt(all, [
    { zone: 14 },
    { clean: 8 },
    { pan: 0 },
    { face: 2 },
    { tick: 0 },
    { slip: 'sell', price: 90 },
    { at: s.t + 1 },
    { checked: true },
    { fix: 1 },
    { receipt: 'carry' },
  ])
  refuse(all, 'bid', 91)
  const offer = go(all, 'bid', 90)
  refuse(offer, 'money', 9000)
  const signed = go(offer, 'seal', 9000)
  refuse(signed, 'seal', 9000)
  refuse(signed, 'give', 'tool')
  const waiting = go(signed, 'money', 9000)
  assert.equal(waiting.l.cash, cash)
  assert.ok(waiting.items.tool)
  const back = go(go(waiting, 'undo'), 'back')
  assert.equal(back.l.cash, cash)
  assert.equal(back.locker, 'front')
  assert.ok(back.items.tool)
  refuse(waiting, 'give', 'd11')
  const sold = go(waiting, 'give', 'tool')
  assert.equal(sold.t, s.t + 15 * 60)
  assert.equal(sold.l.cash, cash + 9000)
  assert.equal(Purse.notes(sold), notes + 9000)
  assert.ok(!sold.items.tool)
  assert.equal(sold.locker, 'none')
  assert.equal(sold.l.entries.filter((e) => e.label === '旧工具箱转卖').length, 1)
  corrupt(sold, [{ zone: 14 }, { id: 'd11' }, { receipt: 'carry' }, { price: 89 }, { slip: 'sell' }])
  refuse(sold, 'give', 'tool')
  const out = go(sold, 'leave')
  assert.ok(out.resale != null)
  assert.ok(out.resale.shelves != null)
  assert.equal(out.resale.shelves[4].id, 'tool')
  assert.ok(!out.resale.shelves[14])
  const forged = clone(out)
  assert.ok(forged.resale != null)
  assert.ok(forged.resale.shelves != null)
  forged.resale.shelves[4].receipt = 'nosale'
  assert.ok(!W.validSave(forged))
  refuse(out, 'fetch', 'tool')
  denied(out, 'fix', 'self')
  const event = (state: State): State => ({
    ...state,
    schedule: [
      { key: '65-screen', type: 'screen', variant: 0, major: true, at: s.t - 1200, until: s.t + W.D * 2 },
    ],
  })
  const canRepair = (state: State) => {
    const issue = W.issues(event(state))[0]
    assert.ok('tool' in issue)
    return issue.tool
  }
  assert.equal(canRepair(back), true)
  assert.ok(run(event(back), 'resolve', '65-screen', 'self').cleared.includes('65-screen'))
  assert.equal(canRepair(out), false)
  denied(event(out), 'resolve', '65-screen', 'self')
  assert.ok(!S.mine(out).some((q) => q.id === 'tool'))
  const last = at(100, 4, 1425)
  last.items.tool = true
  last.locker = 'front'
  refuse({ ...last, t: last.t + 1 }, 'fetch', 'tool')
  const final = visit(last, 'tool', 'tool', run)
  assert.equal(final.t, W.end)
  assert.equal(final.mode, 'end')
  assert.ok(!final.salvageShift && !final.items.tool)
}
function appointment() {
  const s = at(),
    key = '1107'
  const unverified = S.find(s, key)
  assert.ok(unverified != null)
  assert.equal(unverified.id, 'd14')
  refuse(s, 'fetch', key)
  denied(s, 'resale', 'buy', key)
  denied(s, 'resale', 'inspect', key)
  const called = run(s, 'resale', 'contact', key)
  const q = offer(called, key)
  assert.ok(q.contacted && !q.checked && !('defect' in q))
  assert.equal(q.finish, 18)
  refuse({ ...called, loc: 14 }, 'fetch', key)
  const v = until(called, 'inspect', key, 'give')
  refuse(v, 'give', '1100')
  const seen = go(v, 'give', key)
  assert.equal(seen.t, called.t + 720)
  assert.equal(seen.l.cash, called.l.cash - q.fee * 100)
  assert.equal(I.qty(seen, q.id), 0)
  refuse(seen, 'ticket', 'inspect')
  const measured = offer(seen, key)
  assert.ok(measured.checked)
  assert.equal(measured.defect, '锅底不平')
  const mark = S.marks(seen, measured)
  assert.deepEqual(
    mark.parts.map(([id]) => id),
    ['d14', 'lid']
  )
  assert.equal(mark.grams, required(I.item('d14')).grams)
  refuse(seen, 'circle', (mark.spot + 1) % 3)
  const proven = go(seen, 'circle', mark.spot)
  refuse(proven, 'circle', mark.spot)
  assert.ok(proven.resale != null)
  assert.deepEqual(proven.resale.circled, [key])
  const again = until(go(proven, 'back'), 'buy', key, 'bid')
  const repeated = counter(again)
  assert.ok(repeated.proof && repeated.clean === 7)
  const prices = S.prices(measured, counter(proven))
  assert.ok(prices.limit < q.asking && prices.limit + q.fee >= q.asking)
  const over = go(proven, 'bid', prices.low)
  assert.equal(counter(over).bargain, prices.low)
  assert.equal(over.l.cash, seen.l.cash)
  refuse(over, 'bid', prices.low)
  const ok = go(over, 'bid', prices.limit)
  assert.ok(ok.salvageShift != null)
  assert.equal(ok.salvageShift.slip, 'buy')
  corrupt(ok, [{ price: prices.limit - 1 }, { price: prices.high + 1 }, { slip: 'inspect' }, { money: true }])
  const got = visit(ok, 'buy', key, run)
  assert.equal(got.t, seen.t + 600)
  assert.equal(got.l.cash, seen.l.cash - prices.limit * 100)
  assert.equal(required(R.assess(got, q.id)).paid, prices.limit)
  assert.equal(required(R.assess(got, q.id)).condition, measured.condition)
  assert.equal(I.qty(got, q.id), 1)
  refuse(got, 'fetch', key)
  assert.ok(offer(got, key).gone)
  const day4 = at(4)
  const prior = run(day4, 'resale', 'contact', '106')
  assert.ok(offer(prior, '106').contacted)
  const day5 = { ...prior, t: day4.t + W.D }
  assert.equal(S.find(day5, '106'), undefined)
  refuse(day5, 'fetch', '106')
  const fresh = run(day5, 'resale', 'contact', key)
  assert.ok(fresh.resale != null)
  assert.deepEqual(fresh.resale.contacts, [key])
  assert.deepEqual(fresh.resale.checked, [])
  assert.deepEqual(fresh.resale.bought, [])
  const late = { ...called, t: 4 * W.D + 17 * W.H + 48 * 60 }
  const result = until(late, 'inspect', key, 'back')
  assert.equal(result.t, 4 * W.D + 18 * W.H)
  refuse(result, 'bid', q.asking)
  assert.ok(offer(go(result, 'back'), key).checked)
  const last = { ...late, t: late.t + 120 }
  const interrupted = until(last, 'buy', key, 'slide')
  const off = go(interrupted, 'slide', 7)
  assert.equal(off.t, last.t + 60)
  refuse(off, 'pin')
  const withdrawn = go(off, 'back')
  assert.equal(withdrawn.t, last.t + 60)
  assert.equal(withdrawn.l.cash, last.l.cash)
  refuse(withdrawn, 'fetch', key)
  const target = until(off, 'buy', key, 'bid')
  refuse(target, 'ticket', 'inspect')
  const finish = visit(target, 'buy', key, run)
  assert.equal(finish.t, result.t)
  assert.equal(finish.l.cash, last.l.cash - q.asking * 100)
  refuse({ ...last, t: last.t + 1 }, 'fetch', key)
}
function barter() {
  const s = at(13),
    key = '3106'
  const q = offer(s, key)
  const offered = run(s, 'resale', 'contact', key)
  const x = until(offered, 'buy', key, 'money')
  const poor = clone(x)
  assert.ok(q != null)
  const target = q.asking * 100
  const notes = Purse.notes(poor)
  assert.ok(Ledger.post(poor.l, 'spend', '生活费', target - 1 - poor.l.cash, poor.t, -notes))
  refuse(poor, 'money', target)
  corrupt(poor, [{ money: true }])
  const exact = clone(poor)
  assert.ok(Ledger.post(exact.l, 'coin', '拾回一分', 1, exact.t))
  const dark = clone(exact)
  dark.p.charge = 0
  refuse(dark, 'money', target)
  const bought = visit(exact, 'buy', key, run)
  assert.equal(bought.l.cash, 0)
  const a = visit(offered, 'buy', key, run)
  const tool = R.assess(a, 'd11')
  const work = until(a, 'repair', 'd11', 'mend')
  assert.ok(tool != null)
  const m = S.marks(work, tool)
  refuse(work, 'mend', '0' + ((S.coupling(m, 0) + 1) % 3))
  const fixed = visit(work, 'repair', 'd11', run)
  const second = R.assess(fixed, 'd11')
  assert.equal(fixed.t, a.t + 32 * 60)
  assert.equal(fixed.l.cash, a.l.cash - tool.repair * 100)
  assert.ok(second != null)
  assert.equal(second.condition, Math.min(92, tool.condition + 32))
  const ready = until(fixed, 'sell', 'd11', 'bid')
  refuse(ready, 'ticket', 'repair')
  const sold = visit(ready, 'sell', 'd11', run)
  assert.equal(sold.t, fixed.t + 16 * 60)
  assert.equal(sold.l.cash, fixed.l.cash + second.settlement.net)
  assert.equal(I.qty(sold, 'd11'), 0)
  assert.ok(sold.l.cash < a.l.cash)
  const stock = at(5, 14)
  I.receive(stock, required(I.item('d17')), 1)
  assert.ok(stock.provisions != null)
  assert.equal(stock.provisions.cells, 180)
  const cheap = until(stock, 'sell', 'd17', 'wipe')
  const assessment = R.assess(cheap, 'd17')
  assert.ok(assessment != null)
  const haggled = go(cheap, 'bid', assessment.offer)
  const deal = counter(haggled)
  assert.ok(deal.bargain)
  assert.ok(!deal.slip)
  const full = visit(haggled, 'sell', 'd17', run)
  assert.equal(full.l.cash, stock.l.cash + assessment.settlement.net)
  assert.ok(full.provisions != null)
  assert.equal(full.provisions.cells, 0)
  assert.ok(!I.has(full, 'd17'))
  assert.ok(full.resale != null)
  assert.ok(full.resale.shelves != null)
  assert.equal(full.resale.shelves[14].id, 'd17')
  assert.ok(!full.resale.shelves[4])
  refusedOld(full, 'd17')
}
function refusedOld(s: State, id: string) {
  for (const a of ['buy', 'inspect', 'sell', 'repair']) denied(s, 'resale', a, id)
}
function pedestrian() {
  const base = at(9, 0)
  const a = run(base, 'garage', 'review', 'sell')
  const sold = motorsService.transact(a, 'sell', undefined, run)
  let passenger = run(sold, 'travel', 14)
  while (passenger.transitShift) passenger = run(passenger, ...transitService.command(passenger))
  assert.equal(passenger.loc, 14)
  const box = R.offers(passenger).find((v) => v.id === 'd17')
  assert.ok(box != null)
  assert.match(box.reason, /车不在身边/)
  denied(passenger, 'resale', 'contact', box.key)
  refuse(passenger, 'fetch', box.key)
  const socks = R.offers(passenger).find((v) => v.id === 'd12')
  assert.ok(socks != null)
  const called = run(passenger, 'resale', 'contact', socks.key)
  const measured = visit(called, 'inspect', socks.key, run)
  const bought = visit(measured, 'buy', socks.key, run)
  assert.ok(I.has(bought, 'd12'))
  assert.equal(Garage.model(bought), 'none')
}
function calibrate() {
  const s = at()
  const items = I.all.filter((q) => R.category(q.id) >= 0)
  assert.equal(items.length, 43)
  for (const item of items) {
    const m = S.marks(s, item)
    assert.equal(m.grams, item.grams)
    assert.ok(m.weights.every((a) => Number.isSafeInteger(a) && a > 0))
    assert.ok(m.total <= 25 && m.total > 0)
    assert.ok(Math.abs(m.total * m.unit - item.grams) <= m.unit * 0.5)
    assert.equal(
      m.weights.reduce((a, b) => a + b, 0),
      m.total
    )
  }
}
kit()
calibrate()
pedestrian()
appointment()
barter()
console.log('Scale, stamped goods, haggling, exchange, repairs and deadline recovery passed.')
