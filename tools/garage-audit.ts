import assert from 'node:assert/strict'
import type { WorldCommand, WorldState as State } from '../src/core'
import type { Actions } from '../src/garage-state'
import { runtime } from './game.ts'
import ride, { through } from './follow-route.ts'
import * as forecourt from './forecourt-service.ts'
import { transact, unit } from './motors-service.ts'

const { Frost, Parking, Power, Resale, Solvency } = runtime
const { W } = runtime
const { Garage: G, Motorpool: M, Energy: E, Ledger: L } = runtime
const seeds = process.argv.includes('--full') ? [2030, 22, 449, 1001] : [2030]
const names = [...Array.from({ length: 20 }, (_, i) => M.key(i)), 'thin', 'long', 'insulated']
const methods = ['buy', 'finance2', 'finance3', 'finance4']

function vehicleRecord(s: State) {
  assert(s.garage, '缺少车辆档案')
  return s.garage
}
function energy(s: State) {
  const v = E.status(s)
  assert(v, '当前没有车辆')
  return v
}
function route(s: State, loaded = false) {
  const road = W.road(s, 12, 22, loaded)
  assert(road.energy, '本段应使用车辆')
  return { ...road, energy: road.energy }
}
function start(seed: number) {
  const s = W.step(W.create(seed, 'start', false, { savings: 3000, months: 0 }), 'leave').s
  assert(L.post(s.l, 'audit', '验车测试备用金', 9400000, s.t))
  return s
}
const clock = (s: State, t: number): State => ({
  ...structuredClone(s),
  t,
  lastRest: t - 2400,
  lastMeal: t - 1800,
  p: Power.create(),
})
const snapshot = (s: State) => [
  G.position(s),
  G.odometer(s),
  G.due(s),
  G.schedule(s),
  E.status(s),
  Solvency.position(s),
  M.paintwork(s),
]
let reads = 0,
  steps = 0
function loaded(s: State) {
  const restored = W.restore(JSON.parse(JSON.stringify(s)))
  assert(W.validSave(restored))
  assert.deepEqual(snapshot(restored), snapshot(s))
  reads++
  return restored
}
function run(s: State, ...cmd: WorldCommand): State {
  const result = W.step(s, ...cmd)
  assert(!result.error, JSON.stringify(cmd) + ' ' + result.error)
  steps++
  const after = loaded(result.s)
  return cmd[0] === 'forecourt' ? after : forecourt.finish(after, run)
}
const api: Actions = {
  L,
  assert,
  forecast: W.forecast,
  weather: W.weather,
  note() {},
  energy() {},
  pay: (s, title, yuan) => assert(L.post(s.l, 'p' + s.l.entries.length, title, Math.round(-100 * yuan), s.t)),
  advance(s, min) {
    s.t += min * 60
    L.settle(s.l, s.t)
    G.tick(s, api)
  },
}
function runLot(s: State, op: string, id?: string) {
  unit(s, op, id, api)
  assert(G.valid(s) && E.valid(s))
  return s
}
const arrive = (s: State, z = 0) => (s.loc === z ? s : through(run, run(s, 'travel', z)))
const visit = (s: State, a: string, b?: string): State => transact(s, a, b, run)
function trade(s: State, id: string | undefined, method: string, act = visit, inspect = true) {
  if (id) {
    s = act(s, 'contact', id)
    const appointment = G.appointment(s)
    assert(appointment)
    const z = appointment.where
    if (act === runLot) s.loc = z
    else s = arrive(s, z)
    if (inspect) s = act(s, M.is(id) ? 'check' : 'inspect', id)
    if (!G.quote(s, method, id)) {
      const cash = G.quote(s, 'buy', id)
      assert(cash && cash.gap !== undefined)
      const count = Number(method.at(-1))
      assert(count > G.financing(s).limit || cash.gap < count)
      method = 'buy'
    }
  } else {
    if (act === runLot) s.loc = 0
    else s = arrive(s)
    if (method === 'offer') {
      s = act(s, 'list')
      const ad = vehicleRecord(s).ad
      assert(ad)
      s.t = ad.at
      G.tick(s, api)
    }
  }
  const log = s.history.length
  const before = G.position(s),
    q = G.quote(s, method, id)
  assert(q && q.gross !== undefined)
  if (method.startsWith('finance')) assert.equal(q.count, Number(method.at(-1)))
  s = act(s, 'review', id ? method + '-' + id : method)
  s = act(s, method, id)
  const after = G.position(s)
  assert.equal(after.cash, before.cash + q.cash)
  assert.equal(after.car, q.principal + q.fee)
  assert.equal(
    after.net,
    before.net +
      after.vehicle -
      q.price -
      q.upfront -
      q.fee +
      q.gross -
      q.transfer -
      before.vehicle -
      q.commission
  )
  const parked = s.history.slice(log).filter((e) => e.text.includes('挪车 0.5 公里'))
  const fresh: State = { ...s, tank: undefined, garage: { ...vehicleRecord(s), driven: 0, distance: 0 } }
  if (!parked.length) assert.equal(s.tank, undefined)
  else {
    assert.ok(id && act !== runLot)
    const reposition = structuredClone(fresh)
    for (const e of parked) {
      reposition.t = e.at
      const q = E.relocation(reposition)
      assert.ok(!q.blocked && e.text.includes(q.text))
      E.reposition(reposition, q)
    }
    assert.deepEqual(s.tank, reposition.tank)
    assert.equal(vehicleRecord(s).distance, parked.length / 2)
  }
  if (id) {
    assert(q.price >= 500000 && after.net < before.net)
    const model = id === 'thin' || id === 'long' || id === 'insulated' ? M.batch(id) : M.card(s, id)
    assert(model)
    const { type, style, cab, box, stripe, drive } = model
    const paint = M.paintwork(s)
    assert(paint)
    assert.deepEqual(paint, { type, style, cab, box, stripe, drive })
    assert.match(M.emblem(style), /^M/)
    const image = M.art(paint)
    for (const color of [cab, box, stripe]) assert(image.includes('#' + color))
    const v = energy(fresh)
    assert(Math.abs(v.raw / v.full - 0.325) <= 0.075001)
    assert.equal(v.raw, v.usable + Math.round(1000 * v.locked))
    assert.equal(G.odometer(s), vehicleRecord(s).start + Math.floor(parked.length / 2))
  } else {
    assert.equal(q.commission, method === 'offer' ? Resale.settlement(q.gross).fee : 0)
    assert.equal(E.status(s), null)
    assert.equal(M.paintwork(s), null)
    assert.equal(s.l.vehiclePrincipal, undefined)
    assert.equal(after.net, after.cash)
  }
  return act === runLot ? loaded(s) : s
}
function tank(s: State, fraction: number) {
  const v = energy(s)
  s.tank = { id: v.id + '-' + vehicleRecord(s).lot, raw: fraction * v.full, prime: 0, last: -1 }
  return v.drive
}
function matrix(seed: number) {
  const initial = start(seed),
    bare = trade(structuredClone(initial), undefined, 'sell', runLot)
  const drives = new Set<string>()
  let n = 0,
    loss = Infinity
  for (const [i, from] of names.entries()) {
    const first = trade(structuredClone(from === 'thin' ? bare : initial), from, methods[i % 4], runLot)
    for (const [j, to] of names.entries()) {
      if (to === G.model(first) || to === M.current(first)) continue
      const source = tank(first, j % 2),
        before = G.position(first).net
      const second = trade(structuredClone(first), to, methods[(i + j) % 4], runLot, (i + j) % 3 !== 1)
      const cold = { ...structuredClone(second), loc: 12, t: 65 * W.D + 5 * W.H }
      tank(cold, 0)
      const freight = route(cold, true)
      assert.throws(() => E.burn(cold, freight, api), /车况有变/)
      const { energy: trip } = route(cold)
      const start = clock(cold, cold.t)
      const drive = forecourt.step(start, 'travel', 22)
      assert(!drive.error, drive.error)
      assert(E.valid(drive.s))
      assert.equal(drive.s.tank?.raw, trip.add - trip.used)
      drives.add(source + '>' + tank(second, 1 - (j % 2)))
      const sold = trade(second, undefined, j % 2 ? 'sell' : 'offer', runLot)
      loss = Math.min(loss, before - sold.l.cash)
      n++
    }
  }
  assert(n === 486 && drives.size === 4 && loss > 0)
  console.log('车行夹具 · 种子 %d · %d 种换购方向 · 换购再出售至少损失 ¥%s', seed, n, (loss / 100).toFixed(2))
}
function chain() {
  const initial = start(2030),
    loop = names.concat([
      'long',
      'thin',
      'insulated',
      'thin',
      'long',
      'insulated',
      'thin',
      'long',
      'insulated',
      'long',
      'insulated',
    ])
  let s = initial
  for (const [i, id] of loop.entries()) {
    if (G.model(s) === id) s = trade(s, undefined, 'sell')
    s = trade(s, id, methods[i % 4])
    assert.equal(vehicleRecord(s).lot, i + 1)
    const paid = run(s, 'energy', 'fill', 'small')
    assert(energy(paid).raw > energy(s).raw)
    assert.equal(G.position(paid).vehicle, G.position(s).vehicle)
    s = i % 6 === 2 ? trade(paid, undefined, 'sell') : paid
    const next = clock(initial, (W.day(s) * 24 + 9) * W.H)
    const { l, garage, tank, odor, door, seq, curtain, cabin, bed, history, civic, loc } = s
    s = { ...next, l, garage, tank, odor, door, seq, curtain, cabin, bed, history, civic, loc }
  }
  s = trade(s, undefined, 'sell')
  assert(s.l.cash < G.position(initial).net)
  console.log(
    'W.step · 联系、跨区、复验、换车、补能和回售 · 连换 %d 台，最后余 ¥%s。逐日重置钟点与生存状态，保留账本和车辆。',
    loop.length,
    (s.l.cash / 100).toFixed(2)
  )
}
function parked(s: State, t: number) {
  const at = clock(s, t - 300)
  assert(L.post(at.l, 'day/' + t, '停车专项备用金', Parking.dayRate(at) * 100, at.t))
  const r = ride(at, 'permit')
  assert(!r.error, r.error)
  assert.equal(r.s.t, t)
  assert.equal(r.s.l.cash, s.l.cash)
  return loaded(r.s)
}
function closing(id: string) {
  const buy = (d: number) => trade(clock(start(2030), (d - 1) * W.D + 8 * W.H), id, 'finance2')
  function spend(s: State) {
    assert(s.l.notes !== undefined)
    assert(L.post(s.l, 'expense', '支出', -s.l.cash, s.t, -s.l.notes))
    return s
  }
  const car = buy(70),
    due = G.due(car)
  assert(due >= 99 * W.D && due < W.end)
  const pre = parked(car, due - 600)
  for (const short of [false, true]) {
    const billed = run(short ? spend(pre) : pre, 'wait', 30)
    assert.equal(G.arrears(billed), short ? G.debt(car) : 0)
    assert.equal(Solvency.position(billed).hire, G.debt(billed))
    const end = run(parked(billed, W.end - 600), 'wait', 30)
    assert(end.t === W.end && end.mode === 'end')
    assert.equal(end.ending === 'lost', short)
    const moves = end.history.slice(car.history.length).filter((e) => e.text.includes('挪车 0.5 公里'))
    const expected = structuredClone(car)
    for (const move of moves) {
      expected.t = move.at
      const q = E.relocation(expected)
      assert(!q.blocked && move.text.includes(q.text))
      E.reposition(expected, q)
    }
    assert.equal(energy(end).raw, energy(expected).raw)
    assert.equal(vehicleRecord(end).distance, vehicleRecord(expected).distance)
  }
  let late = buy(43)
  const first = G.due(late)
  for (let i = 0; i < 12; i++) {
    const at = first + i * W.D
    late = parked(late, at - 600)
    if (!i) spend(late)
    const income = i === 7 ? 8001 : 1917
    const together = i === 8
    assert(L.earn(late.l, 's' + i, '工作到账', income, at + (together ? 0 : 300)))
    const old = G.position(late)
    late = run(late, 'wait', 30)
    if (together) assert.equal(late.l.entries.filter((r) => r.at === at && r.label === '车款分期').length, 1)
    const cut = together ? income : i >= 7 ? Math.floor(income / 2) : 0
    assert.equal(old.car - G.debt(late), old.cash + cut)
    assert.equal(late.l.cash, income - cut)
  }
  assert(G.arrears(late) > 0 && G.financing(late).limit === 0)
  assert(L.post(late.l, 'clear', '准备退车', G.debt(late), late.t))
  if (Frost.impaired(late)) {
    assert(L.post(late.l, 'warm', '看诊备用金', 18600, late.t))
    late = run(late, 'care', 'clinic')
    assert(!Frost.impaired(late))
  }
  const resold = trade(late, undefined, 'sell')
  assert.equal(resold.shortSince, undefined)
  assert.equal(G.arrears(resold), 0)
  assert.equal(G.debt(resold), 0)
}
console.log(
  '夹具 · 直接调用车行与能源，跳转至卖家和挂牌期限，不含路程或来电耗电。初始存款 ¥3,000，测试备用金 ¥94,000。跨月核款另给当次日票的等额备用金，登记后核对余额。'
)
for (const seed of seeds) matrix(seed)
chain()
for (const id of ['m01', 'm02', 'long', 'insulated']) closing(id)
console.log('W.step · 车款、逾期第七天、补扣、卖车和八个冬末分支通过。夹具跳至应付前并安排收入与支出。')
console.log('共 %d 次 W.step（不含开局），%d 次存档往返。未模拟完整百日。', steps, reads)
