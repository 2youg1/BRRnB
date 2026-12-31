import { required } from './service.ts'
import { jsonCopy as clone, rawStep, restored } from './service.ts'
import { isWorldCommand } from '../src/core.ts'
import { runtime } from './game.ts'
import * as stove from './stove-service.ts'
import assert from 'node:assert/strict'
import * as useRetailService from './retail-service.ts'
import * as useSalvageService from './salvage-service.ts'
import type { WorldState as State } from '../src/core'
import type { WorldCommand as Command } from '../src/core'
const { Grocer, Hydration, Metabolism, Resale, Stove } = runtime

const { W } = runtime
const { Kitchen: K, Provisions: I } = runtime
function base(ids: string[] = [], z = 0, d = 1) {
  const s = W.step(W.create(2030), 'leave').s
  s.t = (d - 1) * W.D + 10 * W.H
  s.loc = z
  s.lastMeal = s.lastRest = s.t
  s.schedule = []
  s.pressureTable = []
  for (const id of ids) I.receive(s, required(I.item(id)), 1)
  return s
}
function action(s: State, ...args: Command) {
  const old = clone(s)
  const r = useRetailService.play(s, ...args)
  assert.equal(r.error, undefined, JSON.stringify(args) + ' ' + r.error)
  assert.equal(r.s.failure, '')
  assert.ok(K.valid(r.s))
  assert.ok(W.validSave(clone(r.s)), JSON.stringify(args))
  assert.deepEqual(clone(useRetailService.play(restored(old), ...args).s), clone(r.s))
  assert.deepEqual(clone(s), old)
  return r.s
}
const step = (s: State, a: string, b?: string | number) =>
  action(s, ...(stove.handles(s, 'kitchen', a) ? stove.first(s, 'kitchen', a, b) : ['kitchen', a, b]))
const refuse = (s: State, ...args: unknown[]) => {
  if (isWorldCommand(args) && stove.handles(s, ...args)) refuse(s, ...stove.first(s, ...args))
  const old = clone(s)
  const r = rawStep(s, ...args)
  assert.ok(r.error, JSON.stringify(args))
  assert.doesNotMatch(r.error, /undefined|not a function|Cannot read/)
  assert.deepEqual(clone(r.s), old)
  assert.deepEqual(r.events, [])
}
function cook(s: State, mode: Parameters<typeof K.plan>[1], ids: string[]) {
  const q = K.plan(s, mode, ids)
  assert.equal(q.reason, '', mode + ' ' + q.reason)
  const started = step(s, 'start', [mode, ...ids].join('-'))
  const done = required(stove.visit(started, action))
  assert.ok(!done.cooking)
  assert.equal(done.t, s.t + q.min * 60)
  assert.equal(s.l.cash - done.l.cash, q.fee * 100)
  assert.deepEqual(required(K.boxes(done).at(-1)).entry, q.entry)
  return done
}
function shop() {
  const blocked = base(['n01'], 4)
  blocked.l.notes = 0
  blocked.p.charge = 0
  assert.match(K.plan(blocked, 'bench', ['n01']).reason, /电量/)
  refuse(blocked, 'kitchen', 'start', 'bench-n01')
  blocked.l.notes = 2000
  assert.equal(K.plan(blocked, 'bench', ['n01']).reason, '')
  const s = base()
  const one = action(s, 'grocer', 'shop', { items: { n01: 1 } })
  assert.equal(Grocer.water(one).uses, 0)
  refuse(one, 'kitchen', 'start', 'tap-n01')
  const two = action(one, 'grocer', 'shop', { items: { n01: 1 } })
  assert.equal(Grocer.water(two).uses, 1)
  const first = required(required(two.pantry).lots.find((x) => x.key === 'n01')).id
  const q = K.plan(two, 'tap', ['n01'])
  assert.equal(q.min, 12)
  assert.equal(required(q.entry).spicy, required(I.item('n01')).spicy)
  assert.equal(required(q.entry).nutrients.kcal, required(required(I.item('n01')).nutrients).kcal)
  const cooked = required(cook(two, 'tap', ['n01']))
  assert.equal(I.qty(cooked, 'n01'), 1)
  assert.ok(!required(cooked.pantry).lots.some((x) => x.id === first))
  assert.equal(Grocer.water(cooked).uses, 0)
  assert.equal(K.payload(cooked), required(q.entry).grams)
  assert.equal(I.payload(cooked), required(q.entry).grams + required(I.item('n01')).grams)
  refuse(cooked, 'kitchen', 'start', 'tap-n01')
  const fed = step(cooked, 'eat', '1')
  assert.equal(K.payload(fed), 0)
  assert.equal(required(fed.eaten.at(-1)).label, required(q.entry).name)
  assert.ok(required(fed.metabolism).spice > 0)
  refuse(fed, 'kitchen', 'eat', '1')
  const dry = base(['f97', 'f37'])
  assert.match(K.plan(dry, 'tap', ['f97']).reason, /挂面/)
  const after = clone(two)
  after.t += 7 * W.H
  assert.match(K.plan(after, 'tap', ['n01']).reason, /再消费/)
}
function van() {
  const kit = ['d13', 'd17', 'd19', 'd20', 'd87', 'd11']
  const ids = ['f97', 'f40', 'f37', 'f44']
  const s = base([...kit, ...ids, 'n01'])
  const q = K.plan(s, 'van', ids)
  assert.equal(q.cell, 30)
  for (const k of ['groups', 'kcal', 'carbs', 'vitamin', 'salt'] as const) {
    const expected = ids
      .map((id) => required(required(I.item(id)).nutrients)[k])
      .reduce((a, b) => (k === 'groups' ? a | b : a + b), 0)
    assert.equal(required(q.entry).nutrients[k], k === 'vitamin' ? Math.round(expected * 0.8) : expected, k)
  }
  assert.ok(!q.fee && q.min > 20 && q.min <= 45)
  const start = step(s, 'start', 'van-' + ids.join('-'))
  for (const id of ids) assert.equal(I.qty(start, id), 0)
  assert.equal(required(start.provisions).cells, 150)
  assert.deepEqual(
    Resale.inventory(start)
      .map((v) => v.id)
      .sort(),
    [...kit].sort()
  )
  assert.ok(Resale.inventory(start).every((v) => v.condition < 100))
  refuse(start, 'travel', '1')
  refuse(start, 'kitchen', 'start', 'tap-n01')
  for (const arg of ['0', '1-0-0', '1-1-4', '1-0-11', '1-0-2.5']) refuse(start, 'kitchen', 'heat', arg)
  const partial = action(start, ...stove.command(start))
  refuse(partial, ...stove.command(start))
  const stale = clone(partial)
  required(stale.cooking).stage = 1
  assert.ok(!W.validSave(stale))
  const done = required(stove.visit(partial, action))
  assert.ok(
    required(done.cabin).water > required(s.cabin).water && required(done.cabin).trim > required(s.cabin).trim
  )
  const hot = K.plan(done, 'van', ['n01'])
  assert.ok(hot.residual && hot.min === K.plan(s, 'van', ['n01']).min - 4)
  const cold = required(clone(done))
  cold.t += W.H
  assert.equal(K.boxes(cold)[0].hot, false)
  cold.t += 6 * W.H
  K.tick(cold, { note() {} })
  assert.equal(K.boxes(cold).length, 0)
  const stopped = step(start, 'stop', '1')
  assert.equal(K.boxes(stopped).length, 0)
  assert.equal(I.qty(stopped, ids[0]), 0)
  const wrong = step(step(step(start, 'drop', '0'), 'pour', '50'), 'flame', '3')
  const failed = step(step(wrong, 'watch', '5'), 'watch', '5')
  assert.equal(K.boxes(failed).length, 0)
  assert.ok(!failed.cooking)
  const reuse = base(['d13', 'd17', 'f13', 'f40', 'n01', 'd11', 'f97'])
  const bowl = cook(reuse, 'van', ['f13', 'f40'])
  assert.ok(required(Resale.assess(bowl, 'd11')).reason)
  const left = cook(bowl, 'van', ['n01'])
  assert.match(K.plan(left, 'van', ['f97']).reason, /上一份/)
  refuse(left, 'kitchen', 'wash')
  const empty = clone(s)
  required(empty.provisions).cells = 5
  refuse(empty, 'kitchen', 'start', 'van-n01')
  const charged = required(stove.visit(step(empty, 'charge'), action))
  assert.equal(charged.t - empty.t, K.charge(empty).min * 60)
  assert.equal(required(charged.provisions).cells, 185)
  assert.equal(charged.l.cash, empty.l.cash - 900)
  const saturated = clone(s)
  Object.assign(required(saturated.cabin), { water: 150, frost: 0 })
  refuse(saturated, 'kitchen', 'start', 'van-n01')
  required(saturated.cabin).frost = 65
  refuse(saturated, 'kitchen', 'start', 'van-n01')
  required(saturated.cabin).frost = 66
  assert.ok(!K.plan(saturated, 'van', ['n01']).reason)
  required(saturated.cabin).trim = 70
  assert.match(K.plan(saturated, 'van', ['n01']).reason, /内衬/)
  refuse({ ...s, loaded: true }, 'kitchen', 'start', 'van-n01')
  assert.ok(K.plan(Object.assign({ ...s }, { garage: { type: 'none' } }), 'van', ['n01']).reason)
}
function fire() {
  const ids = ['f13', 'f40']
  const all = [
    'd14',
    'd15',
    'd16',
    'd18',
    'd19',
    'd34',
    'd35',
    'd36',
    'd32',
    'd33',
    'd37',
    'd37',
    'd37',
    ...ids,
    ...ids,
    ...ids,
    ...ids,
    'n01',
  ]
  const s = base(all)
  const snow = base(all, 0, W.forecast(s).coldest)
  assert.match(K.plan(snow, 'pan', ids).reason, /封闭/)
  assert.match(K.plan({ ...s, loc: 4 }, 'pan', ids).reason, /灶位/)
  assert.match(K.plan(s, 'pan', ['n01', 'f13']).reason, /炖煮/)
  const first = required(cook(s, 'pan', ids))
  assert.equal(required(first.provisions).fuel, 90)
  assert.equal(I.qty(first, 'd16'), 0)
  const second = cook(first, 'pot', ids)
  const third = cook(second, 'pot', ids)
  assert.match(K.plan(third, 'pot', ids).reason, /洗锅/)
  const clean = required(stove.visit(step(third, 'wash'), action))
  assert.equal(required(clean.kitchen).soil, 0)
  assert.equal(I.qty(clean, 'd35') + I.qty(clean, 'd36'), 0)
  assert.ok(required(Resale.assess(clean, 'd34')).condition < 100)
  const fourth = required(cook(clean, 'pan', ids))
  assert.equal(required(fourth.provisions).fuel, 0)
  assert.equal(I.qty(fourth, 'd37'), 0)
  assert.match(K.plan(fourth, 'pot', ['n01']).reason, /燃料/)
  const bench = base(['f13', 'f40', 'd31', 'd37'])
  const rental = required(cook(bench, 'bench', ids))
  assert.equal(bench.l.cash - rental.l.cash, 800)
  assert.equal(I.qty(rental, 'd31') + I.qty(rental, 'd37'), 0)
  const used = base(['f13', 'f40'], 4, 5)
  const listing = required(Resale.offers(used).find((q) => q.id === 'd14'))
  const contacted = action(used, 'resale', 'contact', listing.key)
  const seen = useSalvageService.visit(contacted, 'inspect', listing.key, action)
  const pot = required(Resale.offers(seen).find((q) => q.id === 'd14'))
  const bought = useSalvageService.visit(seen, 'buy', pot.key, action)
  for (const id of ['d15', 'd16']) I.receive(bought, required(I.item(id)), 1)
  bought.loc = 5
  const result = cook(bought, 'pan', ids)
  assert.ok(pot.checked)
  assert.ok(required(Resale.assess(result, 'd14')).condition < pot.condition)
}
function recipes() {
  const primary = [
    'f09',
    'f11',
    'f12',
    'f13',
    'f14',
    'f16',
    'f33',
    'f34',
    'f35',
    'f36',
    'f37',
    'f55',
    'f65',
    'f68',
    'f71',
    'f72',
    'f121',
    'f122',
    'f123',
    'f124',
  ]
  const vegetables = I.all
    .filter((e) => e.group === '叶菜瓜果')
    .slice(0, 24)
    .map((e) => e.id)
  const s = base(['d14', 'd15', 'd16', ...primary, ...vegetables])
  const names = new Set()
  for (const a of primary)
    for (const b of vegetables) {
      const q = K.plan(s, 'pan', [a, b])
      assert.ok(!q.reason, q.reason)
      const r = stove.play(s, 'kitchen', 'start', 'pan-' + a + '-' + b)
      assert.equal(r.error, undefined)
      assert.ok(W.validSave(r.s))
      assert.equal(K.boxes(r.s)[0].name, required(q.entry).name)
      names.add(required(q.entry).name)
      assert.ok(Number.isFinite(required(q.entry).nutrients.kcal))
    }
  assert.ok(names.size >= 400)
  for (const ids of [
    [],
    ['d17'],
    ['f43'],
    ['f13', 'f13'],
    ['__proto__'],
    ['invalid'],
    ['f13', 'f40', 'f43', 'f17', 'n01'],
  ])
    assert.ok(K.plan(s, 'pan', ids).reason)
  const dairy = base(['f181', 'n01', 'd11'])
  const mixed = cook(dairy, 'bench', ['n01', 'f181'])
  const ate = step(mixed, 'eat', '1')
  assert.ok(required(ate.metabolism).mild > 0)
  console.log('Kitchen:', names.size, 'distinct protein + produce combinations cooked.')
}
function portions() {
  const s = base(['f189', 'f20', 'd11'], 4)
  const q = K.plan(s, 'bench', ['f20'])
  assert.equal(required(q.entry).nutrients.vitamin, 90)
  assert.equal(required(q.entry).kind, 'food')
  const cooked = cook(s, 'bench', ['f189'])
  const fed = step(cooked, 'eat', '1')
  assert.equal(required(fed.eaten.at(-1)).full, false)
  assert.equal(Hydration.intake(fed), 0)
  assert.equal(fed.lastMeal, s.lastMeal)
  assert.equal(required(fed.metabolism).portion, required(required(I.item('f189')).nutrients).kcal)
  const purchase = action(base(), 'grocer', 'shop', { items: { n01: 2 } })
  I.receive(purchase, required(I.item('v46')), 1)
  const poured = cook(purchase, 'tap', ['v46'])
  assert.equal(Hydration.intake(poured), 0)
  const cup = step(poured, 'eat', '1')
  assert.equal(Hydration.intake(cup), 260)
  assert.equal(required(cup.eaten.at(-1)).full, false)
  assert.equal(required(Metabolism.chart(cup).at(-1)).water, 260)
}
portions()
function interfaceTest() {
  const s = base(['d13', 'd17', 'n01', 'f37'])
  const select = Stove.lots(s)
  assert.deepEqual(
    select.map((l) => l.key),
    ['f37', 'n01']
  )
  const active = step(s, 'start', 'van-n01-f37')
  const board = Stove.replay(required(active.cooking))
  assert.ok(!board.cell)
  assert.equal(board.mark, 300)
  assert.deepEqual(
    board.food.map((l) => l.e.name),
    ['本地火鸡面', '鲜鸡蛋']
  )
  const ready = Stove.lunches(required(stove.visit(active, action)))
  assert.equal(ready[0].key, 'k1')
  assert.doesNotMatch(ready[0].name + ready[0].heat, /undefined|null/)
}
interfaceTest()
shop()
van()
fire()
recipes()
console.log(
  'Kitchen: checkout, hot water, cooking controls, nutrition, conservation, receipts, cleanup, expiry and reload passed.'
)
