import type { PowerEntry } from '../src/vehicle-power'
import { required } from './service.ts'
import { jsonCopy as clone, rawStep, restored as restoreSave } from './service.ts'
import { runtime } from './game.ts'
import * as bay from './power-bay-service.ts'
import { transact } from './motors-service.ts'
import { through } from './follow-route.ts'
import assert from 'node:assert/strict'
import type { WorldState as State } from '../src/core'
import type { WorldCommand as Command } from '../src/core'
const { Disruption, PowerBayRoom, Purse } = runtime

const { W } = runtime
const { HousePower, Retrofit, Ledger, Garage, Supply, Winter, Energy } = runtime
const { H, D } = W
const status = HousePower.status
function offer(s: State, a: 'order-rent') {
  const q = required(Retrofit.offer(s, a))
  assert.ok('ready' in q && q.a === a)
  return q
}
function refund(s: State) {
  const q = required(Retrofit.offer(s, 'return'))
  assert.ok('refund' in q && q.a === 'return')
  return q.refund
}
const view = (s: State) => {
  PowerBayRoom.select(s, 'bin', 'cells')
  return [Retrofit.view(s), ...PowerBayRoom.menu(s, 'cells').map((item) => item.title)].join(' ')
}
function record(s: State, type: string) {
  const rows: PowerEntry[] = s.l.entries
  return required(rows.findLast((r) => r.housePower?.action === type))
}
function step(s: State, ...cmd: Command) {
  const before = clone(s)
  const r = bay.play(s, ...cmd)
  const msg = JSON.stringify([...cmd, W.when(s.t), s.loc, r.error, r.s.failure])
  assert.equal(r.error, undefined, msg)
  assert.equal(r.s.failure, '', msg)
  assert.deepEqual(before, clone(s), msg)
  assert.ok(W.validSave(clone(r.s)), msg)
  assert.deepEqual(restoreSave(clone(r.s)), clone(r.s), msg)
  assert.deepEqual(clone(bay.play(restoreSave(before), ...cmd).s), clone(r.s), msg)
  return r.s
}
const fit = (s: State, a: string) => step(s, 'retrofit', a)
function refuse(s: State, ...cmd: unknown[]) {
  const before = clone(s)
  const r = rawStep(s, ...cmd)
  assert.ok(r.error, JSON.stringify(cmd))
  assert.doesNotMatch(r.error, /undefined|cannot read|is not a function/i)
  assert.deepEqual(r.events, [])
  assert.equal(r.s, s)
  assert.deepEqual(before, clone(s))
}
function corrupt(s: State, action: string, patch: (r: PowerEntry) => void) {
  const copy = clone(s)
  patch(record(copy, action))
  assert.equal(W.validSave(copy), false, action + ' ' + String(patch))
}
function open(seed = 2030) {
  const s = W.begin(seed, 'start', { savings: 3000, months: 2 })
  return step(step(step(s, 'opening', 'skip'), 'leave'), 'opening', 'skip')
}
function time(s: State, t: number, loc = s.loc) {
  const v = clone(s)
  Object.assign(v, { t, lastMeal: t, lastRest: t, loc, schedule: [] })
  Supply.tick(v)
  assert.ok(W.validSave(clone(v)), W.when(t))
  return v
}
function take(s: State) {
  const order = status(s).order
  const pickup = time(s, required(order).ready, required(order).zone)
  const q = required(Retrofit.offer(pickup, 'collect'))
  assert.ok('total' in q && q.a === 'collect')
  const delivered = fit(pickup, 'collect')
  assert.equal(q.total, required(order).total)
  assert.equal(q.deposit, required(order).deposit)
  assert.equal(q.fee + required(order).paid, required(order).total)
  assert.equal(delivered.l.cash, pickup.l.cash - 100 * q.fee)
  assert.equal(delivered.t, pickup.t + q.min * 60)
  assert.ok(!status(delivered).order)
  assert.equal(required(status(delivered).pack).at, delivered.t)
  assert.equal(required(delivered.retrofit).power, (HousePower.capacity(delivered) * 7) / 10)
  refuse(delivered, 'retrofit', 'collect')
  return delivered
}
const boot = open()
assert.equal(boot.l.cash, 1000000)
assert.equal(boot.l.notes, 10000)
assert.equal(HousePower.capacity(boot), 0)
assert.equal(status(boot).pack, null)
assert.match(view(boot), /预订新驻车电池/)
assert.match(view(boot), /不含电池/)
const q = required(offer(boot, 'order-rent'))
assert.deepEqual([q.total, q.fee, q.deposit, q.min, q.zone], [1960, 180, 1200, 15, 0])
const order = fit(boot, 'order-rent')
const pending = status(order).order
assert.equal(required(pending).ready, q.ready)
assert.equal(required(pending).until, q.ready + 5 * D)
assert.equal(order.t - boot.t, 15 * 60)
assert.equal(order.l.cash, boot.l.cash - 18000)
assert.equal(order.l.notes, boot.l.notes)
assert.equal(status(order).deposit, 0)
assert.equal(HousePower.capacity(order), 0)
assert.match(view(order), /撤销预订/)
assert.match(view({ ...order, loc: 5 }), /运送/)
for (const a of ['order-rent', 'order-new', 'order-used', 'collect', 'upgrade', 'return'])
  refuse(order, 'retrofit', a)
refuse(order, 'garage', 'review', 'sell')
const cancelled = fit(order, 'cancel')
assert.equal(cancelled.t - order.t, 300)
assert.equal(cancelled.l.cash, boot.l.cash - 2000)
assert.equal(cancelled.l.notes, boot.l.notes)
assert.equal(status(cancelled).order, null)
refuse(cancelled, 'retrofit', 'cancel')
const expired = time(order, required(pending).until, 2)
refuse(expired, 'retrofit', 'collect')
expired.p.charge = 0
const voided = fit(expired, 'cancel')
assert.equal(voided.l.cash, boot.l.cash - 6000)
assert.equal(voided.l.notes, boot.l.notes)
assert.equal(HousePower.exitIssue(voided), '')
const paper = fit(step(boot, 'wallet', 'paper'), 'order-rent')
assert.equal(record(paper, 'order').channel, 'mix')
assert.equal(paper.l.notes, 0)
const mixed = fit(paper, 'cancel')
assert.equal(mixed.l.notes, boot.l.notes)
assert.equal(mixed.l.cash, boot.l.cash - 2000)
assert.equal(record(mixed, 'cancel').channel, 'mix')
corrupt(order, 'order', (r) => {
  assert.ok(r.housePower?.action === 'order')
  r.housePower.ready -= D
})
corrupt(order, 'order', (r) => {
  required(r.housePower).zone = 7
})
corrupt(order, 'order', (r) => {
  delete r.housePower
})
corrupt(order, 'order', (r) => {
  Object.assign(r, { amount: -100 })
})
corrupt(mixed, 'cancel', (r) => {
  Object.assign(r, { notes: required(r.notes) - 200 })
})
corrupt(mixed, 'cancel', (r) => {
  Object.assign(required(r.housePower), { source: 'pay0' })
})
corrupt(mixed, 'cancel', (r) => {
  Object.assign(r, { amount: r.amount + 100 })
})
const mounted = fit(order, 'cell')
assert.equal(required(mounted.retrofit).power, 0)
assert.equal(HousePower.capacity(mounted), 0)
refuse(mounted, 'retrofit', 'charge')
refuse(time(order, required(pending).ready), 'retrofit', 'collect')
refuse(time(mounted, required(pending).ready - 60), 'retrofit', 'collect')
refuse(time(mounted, required(pending).ready, 4), 'retrofit', 'collect')
refuse(time(mounted, required(pending).ready + 10 * H), 'retrofit', 'collect')
const old = fit(mounted, 'unit')
const fresh = fit(mounted, 'unit-new')
assert.equal(old.l.cash - fresh.l.cash, 15800)
refuse(fresh, 'retrofit', 'unit')
refuse(old, 'retrofit', 'unit-new')
assert.equal(W.validSave({ ...clone(old), retrofit: { ...old.retrofit, fresh: true } }), false)
assert.equal(W.validSave({ ...clone(mounted), retrofit: { ...mounted.retrofit, power: 1 } }), false)
assert.equal(Retrofit.plan(old, 'heat', 240).draw, 0)
assert.match(Retrofit.plan(old, 'heat', 240).text, /空着/)
const rental = take(old)
const end = required(status(rental).pack).until
assert.equal(end, rental.t + 30 * D)
assert.equal(required(rental.retrofit).power, 1260)
assert.equal(status(rental).deposit, q.deposit)
assert.equal(HousePower.capacity(rental), 1800)
assert.equal(rental.l.cash, boot.l.cash - (q.total + 109 + 122) * 100)
assert.match(view(rental), /退回|退押金/)
refuse(rental, 'garage', 'review', 'sell')
for (const action of ['order-rent', 'order-new', 'order-used', 'upgrade', 'cancel'])
  refuse(rental, 'retrofit', action)
corrupt(rental, 'collect', (r) => {
  required(r.housePower).zone = 4
})
corrupt(rental, 'collect', (r) => {
  Object.assign(r, { amount: r.amount + 300 })
})
corrupt(rental, 'collect', (r) => {
  Object.assign(required(r.housePower), { source: 'pay0' })
})
corrupt(rental, 'collect', (r) => {
  required(r.housePower).lot++
})
const charged = fit(rental, 'charge')
assert.equal(required(charged.retrofit).power, 1800)
const expiring = time(rental, end - H)
assert.equal(Retrofit.plan(expiring, 'heat', 60).draw, 60)
assert.equal(Retrofit.plan(expiring, 'heat', 61).draw, 0)
const finish = time(rental, end - required(Retrofit.offer(expiring, 'charge')).min * 60)
refuse(finish, 'retrofit', 'charge')
const stopped = time(rental, end)
assert.equal(status(stopped).live, false)
assert.equal(HousePower.capacity(stopped), 0)
assert.equal(stopped.l.cash, rental.l.cash)
assert.equal(stopped.l.debt, 0)
assert.match(view(stopped), /已停供/)
refuse(stopped, 'garage', 'review', 'sell')
refuse(stopped, 'retrofit', 'charge')
assert.equal(Retrofit.plan(stopped, 'heat', 60).draw, 0)
for (const place of HousePower.shops) {
  const here = time(stopped, end, place)
  const back = fit(here, 'return')
  assert.equal(back.t - here.t, 35 * 60)
  assert.equal(back.l.cash, here.l.cash + 120000)
  assert.equal(back.l.notes, here.l.notes)
  assert.equal(required(back.retrofit).power, 0)
  assert.equal(required(back.retrofit).mode, 'off')
  assert.equal(status(back).deposit, 0)
  assert.equal(status(back).pack, null)
  assert.equal(HousePower.exitIssue(back), '')
  refuse(back, 'retrofit', 'return')
  refuse(back, 'retrofit', 'charge')
  corrupt(back, 'return', (r) => {
    required(r.housePower).zone = 5
  })
  corrupt(back, 'return', (r) => {
    Object.assign(r, { amount: r.amount + 100 })
  })
  corrupt(back, 'return', (r) => {
    Object.assign(required(r.housePower), { source: 'pay0' })
  })
}
const stranded = time(stopped, end, 3)
stranded.p.charge = 0
assert.ok(
  Ledger.post(stranded.l, 'clear', '提款耗尽', -stranded.l.cash, stranded.t, -required(stranded.l.notes), 'mix')
)
assert.equal(stranded.l.cash, 0)
assert.equal(refund(stranded), 1110)
const courier = fit(stranded, 'return')
assert.equal(courier.t - stranded.t, 110 * 60)
assert.equal(courier.l.cash, 111000)
assert.equal(required(courier.retrofit).power, 0)
assert.equal(courier.l.notes, 0)
assert.equal(status(courier).pack, null)
refuse(courier, 'retrofit', 'return')
corrupt(courier, 'return', (r) => {
  Object.assign(r, { amount: 120000 })
})
corrupt(courier, 'return', (r) => {
  Object.assign(required(r.housePower), { desk: true })
})
const missing = clone(stranded)
missing.garage = transact(step(boot, 'garage', 'review', 'sell'), 'sell', undefined, step).garage
delete missing.retrofit
assert.equal(refund(missing), 1110)
const recovery = bay.play(missing, 'retrofit', 'return')
assert.equal(recovery.error, undefined)
assert.equal(HousePower.exitIssue(recovery.s), '')
assert.ok(HousePower.valid(recovery.s))
const again = fit(fit(rental, 'return'), 'order-rent')
assert.equal(required(again.retrofit).power, 0)
assert.equal(HousePower.capacity(again), 0)
assert.equal(again.l.cash, boot.l.cash - (760 + 109 + 122 + 180) * 100)
const second = take(again)
assert.equal(second.l.cash, boot.l.cash - (760 + 109 + 122 + 1960) * 100)
assert.equal(required(second.retrofit).power, 1260)
const mixedRental = take(step(old, 'wallet', 'paper'))
assert.equal(record(mixedRental, 'collect').notes, -10000)
const restored = fit(mixedRental, 'return')
assert.equal(restored.l.notes, 10000)
assert.equal(restored.l.cash, boot.l.cash - (760 + 109 + 122) * 100)
assert.equal(record(restored, 'return').notes, 10000)
assert.equal(record(restored, 'return').channel, 'mix')
const box = { innerHTML: '', getAnimations: () => [], animate: () => {} }
Object.assign(globalThis, { document: { querySelector: () => box } })
Purse.pulse(mixedRental, restored, false, (n) => '¥' + n / 100)
assert.match(box.innerHTML, /现钞 ¥100<br>扫码 ¥1100/)
Purse.pulse(paper, mixed, false, (n) => '¥' + n / 100)
assert.match(box.innerHTML, /现钞 ¥100<br>扫码 ¥60/)
Purse.pulse(boot, paper, false, (n) => '¥' + n / 100)
assert.match(box.innerHTML, /现钞 ¥100<br>扫码 ¥80/)
Reflect.deleteProperty(globalThis, 'document')
const paid = fit(boot, 'cell')
const used = take(fit(paid, 'order-used'))
const bought = take(fit(paid, 'order-new'))
assert.equal(HousePower.capacity(used), 1440)
assert.equal(HousePower.capacity(bought), 1800)
assert.equal(required(used.retrofit).power, 1008)
assert.equal(required(fit(used, 'charge').retrofit).power, 1440)
assert.equal(bought.l.cash, paid.l.cash - 489000)
assert.equal(used.l.cash, paid.l.cash - 248000)
assert.equal(status(used).deposit, 0)
assert.equal(required(status(bought).pack).until, 0)
assert.ok(status(time(bought, W.end - 6 * H)).live)
refuse(used, 'retrofit', 'order-new')
refuse(bought, 'retrofit', 'upgrade')
refuse(bought, 'retrofit', 'return')
const trade = fit(used, 'upgrade')
assert.equal(required(status(trade).pack).kind, 'used')
assert.equal(required(status(trade).order).total, 3890)
assert.equal(HousePower.capacity(trade), 1440)
const keep = fit(trade, 'cancel')
assert.equal(keep.l.cash, used.l.cash - 2000)
assert.equal(HousePower.capacity(keep), 1440)
assert.deepEqual(status(keep).pack, status(used).pack)
const revised = take(fit(keep, 'upgrade'))
assert.equal(required(status(revised).pack).kind, 'new')
assert.equal(HousePower.capacity(revised), 1800)
assert.equal(required(revised.retrofit).power, 1260)
assert.equal(revised.l.cash, keep.l.cash - 389000)
assert.equal(revised.t - required(status(fit(keep, 'upgrade')).order).ready, 85 * 60)
refuse(revised, 'retrofit', 'upgrade')
const sold = transact(step(revised, 'garage', 'review', 'sell'), 'sell', undefined, step)
assert.equal(Garage.model(sold), 'none')
assert.equal(HousePower.capacity(sold), 0)
assert.equal(status(sold).pack, null)
assert.equal(sold.retrofit, undefined)
refuse(sold, 'retrofit', 'order-rent')
const upgraded = take(fresh)
for (const [s, lint, ice] of [
  [upgraded, 70, 0],
  [rental, 100, 1],
] as const) {
  const run = clone(s)
  Retrofit.enter(run, 'heat', 100)
  run.t += 100 * 60
  Retrofit.finish(run)
  assert.equal(required(run.retrofit).lint, lint)
  assert.equal(required(run.retrofit).power, 1160)
  run.t = Math.ceil(run.t / H) * H
  Object.assign(required(run.cabin), { glass: -4, water: 76, frost: 76 })
  Retrofit.tick(run)
  assert.equal(required(run.retrofit).ice, ice)
}
let ev = step(boot, 'garage', 'contact', 'm02')
ev = through(step, step(ev, 'travel', required(Garage.appointment(ev)).where))
ev = transact(ev, 'check', 'm02', step)
ev = transact(step(ev, 'garage', 'review', 'finance4-m02'), 'finance4', 'm02', step)
assert.ok(required(Energy.status(ev)).ev)
const booked = fit(ev, 'order-rent')
const cleared = step(step(booked, 'garage', 'review', 'repay'), 'garage', 'repay')
assert.equal(Garage.debt(cleared), 0)
assert.deepEqual(status(cleared).order, status(booked).order)
const socket = fit(time(cleared, cleared.t, required(status(cleared).order).zone), 'cell')
assert.match(required(Energy.offer(socket, 'cabin', undefined)).reason, /空着/)
refuse(socket, 'energy', 'cabin')
const electric = take(socket)
const transfer = required(Energy.offer(electric, 'cabin', undefined))
assert.equal(transfer.reason, '')
const fed = step(electric, 'energy', 'cabin')
assert.equal(required(fed.retrofit).power - required(electric.retrofit).power, transfer.n)
assert.equal(required(Energy.status(electric)).raw - required(Energy.status(fed)).raw, transfer.n * 5)
const coldPack = clone(electric)
required(coldPack.cabinAir).cell = 4
assert.match(required(Energy.offer(coldPack, 'cabin', undefined)).reason, /低于 5℃/)
refuse(coldPack, 'energy', 'cabin')
required(coldPack.cabinAir).cell = 5
assert.match(required(Energy.offer(coldPack, 'cabin', undefined)).reason, /外放温度保护/)
refuse(coldPack, 'energy', 'cabin')
const fan = step(electric, 'air', 'fit')
const running = step(fan, 'air', 'high')
const partial = step(running, 'air', 'vent')
assert.ok(required(partial.cabinAir).credit > 0)
const topping = required(Energy.offer(partial, 'cabin', undefined))
assert.equal(topping.reason, '')
const toppedFan = step(partial, 'energy', 'cabin')
assert.equal(required(toppedFan.retrofit).power, HousePower.capacity(partial))
assert.equal(required(toppedFan.cabinAir).credit, 0)
assert.ok(required(toppedFan.cabinAir).cell < 20)
assert.equal(required(Energy.status(partial)).raw - required(Energy.status(toppedFan)).raw, topping.n * 5)
assert.equal(toppedFan.t - partial.t, topping.min * 60)
assert.equal('airCharging' in toppedFan ? toppedFan.airCharging : undefined, undefined)
const dead = time(electric, required(status(electric).pack).until)
refuse(dead, 'energy', 'cabin')
const tiny = time(electric, required(status(electric).pack).until - transfer.min * 60)
refuse(tiny, 'energy', 'cabin')
const late = time(boot, W.end - 5 * H)
refuse(late, 'retrofit', 'order-rent')
refuse(late, 'retrofit', 'order-used')
const oldReceipt = clone(paid)
Object.assign(required(oldReceipt.l.entries.at(-1)), { label: '车厢 · 驻车电源座' })
required(oldReceipt.retrofit).power = 1200
assert.ok(W.validSave(clone(oldReceipt)))
assert.equal(HousePower.capacity(restoreSave(clone(oldReceipt))), 1800)
assert.equal(required(status(oldReceipt).pack).kind, 'legacy')
assert.equal(required(restoreSave(clone(paid)).retrofit).power, 0)
refuse(oldReceipt, 'retrofit', 'order-rent')
const dates = []
for (const seed of [2030, 17, 701, 3031, 4096]) {
  const s = open(seed)
  const { first } = Winter.windows(s)
  const when = (d: number, z: number) => offer({ ...s, loc: z, t: (d - 1) * D + 10 * H }, 'order-rent')
  const early = required(when(first - 7, 4))
  const last = required(when(first - 2, 4))
  const arrival = (q: { ready: number }) => W.day({ t: q.ready })
  assert.ok(arrival(early) <= first)
  assert.ok(arrival(last) > first + 1)
  assert.ok(last.delay > early.delay)
  assert.ok(HousePower.shops.some((z) => arrival(when(first - 2, z)) < arrival(last)))
  for (const z of HousePower.shops) {
    let before = 0
    for (let d = 1; d <= 95; d++) {
      const item = required(when(d, z))
      assert.ok(item.ready >= before)
      before = item.ready
      if (item.reason) continue
      const day = arrival(item)
      assert.ok(day >= d + 2 && day <= 100)
      assert.equal(item.ready % W.D, 8 * H)
      assert.ok(Disruption.freight(s, z, day).level < 2)
      assert.ok(Disruption.freight(s, item.depot, day).level < 2)
      assert.equal(item.total, 1960)
    }
  }
  dates.push([seed, first, arrival(early), arrival(last)])
}
console.log(
  '驻车电源 · 预订、排队、退押、复购、换车及 1900 组运力日历通过。种子、寒潮首日、提前一周与提前两天下单到货日',
  dates
)
