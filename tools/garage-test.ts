import { required } from './service.ts'
import { jsonCopy as clone } from './service.ts'
import { runtime } from './game.ts'
import { dine } from './play-service.ts'
import assert from 'node:assert/strict'
import complete from './play-work.ts'
import * as useMotorsService from './motors-service.ts'
import type { WorldState as State } from '../src/core'
import type { WorldCommand as Command } from '../src/core'
const { Cargo, Ledger, Moisture, Power, Thermal } = runtime

const { W } = runtime
const { Garage: G, Ledger: L } = runtime
const start = (seed = 2030) => W.step(W.create(seed, 'start', false, { savings: 680, months: 0 }), 'leave').s
const ui = {
  fee: (n: number) => String(n),
  act: (id: string, title: string) => id + ' ' + title,
  row: (id: string, title: string, detail?: string, val?: string) => [id, title, detail, val].join('|'),
  label: (x: string) => x,
  line: (a: string, b: string) => a + ' ' + b,
  note: (x: string) => x,
  primary: (id: string, title: string) => id + ' ' + title,
  travel: (zone: number) => '去' + zone,
}
const api = {
  L,
  energy: (s: State, n: number) => assert(Power.use(s.p, n, 10)),
  forecast: W.forecast,
  weather: W.weather,
  assert: (ok: unknown, text: string) => {
    if (!ok) throw Error(text)
  },
  note: (s: State, title: string, text: string) => s.history.push({ at: s.t, title, text }),
  pay: (s: State, title: string, yuan: number) =>
    assert.ok(
      L.post(
        s.l,
        'receipt' + s.seq++,
        title,
        Math.round(-yuan * 100),
        s.t,
        Math.min(0, Ledger.mobile(s.l) - Math.round(100 * yuan))
      )
    ),
  advance: (s: State, m: number) => {
    s.t += m * 60
    L.settle(s.l, s.t)
    G.tick(s, api)
  },
}
function act(s: State, a: string, b?: string) {
  if (
    ['inspect', 'list', 'cancel'].includes(a) ||
    (a !== 'review' &&
      a !== 'repay' &&
      s.garage?.review?.id === a + (b ? '-' + b : '') &&
      s.garage.review.funds === s.l.cash &&
      s.garage.review.cash + s.l.cash >= 0)
  )
    useMotorsService.unit(s, a, b, api)
  else G.act(s, 'garage', a, b, api)
  assert.equal(G.valid(clone(s)), true)
  assert.equal(Moisture.valid(s), true)
  assert.equal(
    s.l.cash,
    s.l.entries.reduce((v, x) => v + x.amount, 0)
  )
}
function eligible(s: State) {
  assert.ok(L.earn(s.l, 'pay-A', '第一班', 36000, s.t + 60))
  assert.ok(L.earn(s.l, 'pay-B', '第二班', 44000, s.t + W.D))
  waitUntil(s, s.t + 2 * W.D)
  assert.ok(L.post(s.l, 'reserves', '前期积蓄', 620000, s.t))
  return s
}
function meet(s: State, type: string) {
  act(s, 'contact', type)
  assert.throws(() => act(s, 'review', 'buy-' + type), /现场/)
  s.loc = required(G.appointment(s)).where
  assert(G.here(s, type))
}
function sign(s: State, a: string, b?: string) {
  if (b && !G.here(s, b)) meet(s, b)
  if (['offer', 'sell'].includes(a)) s.loc = 0
  const q = required(G.quote(s, a, b))
  act(s, 'review', b ? a + '-' + b : a)
  const paper = G.view(s, ui)
  assert.ok(paper.includes(a === 'repay' ? 'garage:repay' : 'nav:motors'))
  if (a !== 'repay') assert.ok(!paper.includes('garage:' + a))
  if (a === 'offer') {
    assert.match(paper, /平台手续费 · 10%/)
    assert.match(paper, /交车净得/)
  } else assert.doesNotMatch(paper, /平台手续费|原车主|卖家实收|卖方实收/)
  if (q.count) assert.match(paper, /应付总额.*首期后余欠/)
  if (b && !required(s.garage).checked.some((body) => body === b))
    assert.doesNotMatch(paper, /上次保养单|锁扣有磨痕|有鱼腥味|侧板软包洇湿/)
  const before = s.l.cash
  act(s, a, b)
  assert.equal(s.l.cash, before + q.cash)
}
function waitUntil(s: State, t: number) {
  assert.ok(s.t <= t)
  api.advance(s, (t - s.t) / 60)
}
const baseline = start()
const original = clone(baseline)
assert.equal(G.model(baseline), 'thin')
assert.equal(G.valid(baseline), true)
assert.equal(G.debt(baseline), 0)
assert.equal(required(G.quote(baseline, 'sell')).cash, 140000)
assert.match(G.view(baseline, ui), /320 × 180 厘米/)
assert.match(G.view(baseline, ui), /280 × 140 厘米/)
assert.deepEqual(clone(baseline), original)
assert.throws(() => act({ ...start(), loc: 1 }, 'list'), /受理/)
assert.throws(() => act({ ...start(), t: 18 * W.H }, 'list'), /受理/)
assert.throws(() => act(Object.assign(start(), { job: { count: 2 } }), 'review', 'sell'), /退掉/)
assert.throws(() => act({ ...start(), loaded: true }, 'review', 'sell'), /退掉/)
assert.throws(() => act(start(), 'review', 'buy-constructor'), /业务/)
assert.throws(() => act(start(), 'sell'), /核对/)
const pending = start()
act(pending, 'review', 'sell')
G.drive(pending, 33)
assert.throws(() => act(pending, 'sell'), /核对/)
act(pending, 'review', 'sell')
api.advance(pending, 1)
assert.throws(() => act(pending, 'sell'), /核对/)
assert.throws(() => act(pending, 'review', 'buy-long'), /联系/)
assert(G.quote(pending, 'finance4', 'long'))
meet(pending, 'long')
act(pending, 'review', 'buy-long')
const before = clone(pending)
assert.throws(() => act(pending, 'buy', 'long'), /钱还不够/)
assert.deepEqual(clone(pending), before)
act(pending, 'back')

const inventory = start()
Object.assign(inventory, {
  items: { bag: true, curtain: true, tool: true },
  bed: 'bag',
  locker: 'front',
  liner: true,
  meals: 2,
  heat: 3,
  curtain: { hung: true, damp: 3 },
})
Object.assign(required(inventory.cabin), {
  bedding: 37,
  trim: 70,
  port: 88,
  fault: true,
  blocked: true,
  vent: true,
  water: 85,
})
Object.assign(inventory, { odor: 2, door: 4 })
assert.equal(required(G.quote(inventory, 'sell')).cash, 105000)
sign(inventory, 'sell')
assert.equal(G.model(inventory), 'none')
assert.equal(G.quote(inventory, 'sell'), null)
assert.throws(() => act(inventory, 'list'), /没有车/)
assert.equal(required(inventory.cabin).water, 0)
assert.equal(required(inventory.cabin).trim, 0)
assert.equal(required(inventory.cabin).vent, false)
G.drive(inventory, 90)
assert.equal(required(inventory.garage).driven, 0)
eligible(inventory)
sign(inventory, 'finance', 'thin')
assert.equal(G.model(inventory), 'thin')
assert.deepEqual(inventory.items, { bag: true, curtain: true, tool: true })
assert.deepEqual(inventory.curtain, { hung: false, damp: 3 })
assert.deepEqual(
  [inventory.liner, inventory.bed, inventory.locker, inventory.meals, inventory.heat],
  [true, 'roll', 'front', 2, 3]
)
assert.deepEqual(
  [
    required(inventory.cabin).bedding,
    required(inventory.cabin).port,
    required(inventory.cabin).fault,
    required(inventory.cabin).blocked,
  ],
  [37, 88, true, true]
)

const first = eligible(start()),
  second = eligible(start())
meet(first, 'long')
meet(second, 'long')
act(first, 'inspect', 'long')
assert.ok(L.post(second.l, 'extra', '额外现金', 250000, second.t))
act(second, 'inspect', 'long')
assert.equal(required(first.history.at(-1)).text, required(second.history.at(-1)).text)
assert.throws(() => act(first, 'inspect', 'long'), /看过/)
const q1 = required(G.quote(first, 'finance', 'long')),
  cash1 = first.l.cash
sign(first, 'finance', 'long')
sign(second, 'buy', 'long')
assert.deepEqual(
  [required(first.garage).start, first.door, first.odor, required(first.cabin).trim],
  [required(second.garage).start, second.door, second.odor, required(second.cabin).trim]
)
assert.ok(required(q1.price) >= 500000)
assert.equal(q1.principal, Math.ceil((required(q1.price) - required(q1.net)) / 2))
assert.equal(required(required(first.garage).loan).principal, q1.principal)
assert.equal(
  required(required(first.garage).loan).fee + required(q1.upfront),
  Math.round((required(q1.gap) * 7) / 100)
)
assert.equal(first.l.cash, cash1 + q1.cash)
assert.equal(G.debt(first), q1.principal + required(q1.fee))

const finance = eligible(start())
assert.ok(L.borrow(finance.l, 'bank', 50000, finance.t))
const old = finance.l.debt
assert.ok(L.earn(finance.l, 'prior', '已结的工资', 9000, finance.t))
api.advance(finance, 0)
const previousBank = finance.l.debt
assert.equal(previousBank, old - 2250)
const loanQuote = required(G.quote(finance, 'finance', 'long')),
  total = required(loanQuote.principal) + required(loanQuote.fee)
sign(finance, 'finance', 'long')
assert.equal(G.debt(finance), total)
assert.equal(finance.l.debt, previousBank)
assert.ok(L.earn(finance.l, 'pay1', '零工', 10003, finance.t + 5 * 60))
api.advance(finance, 5)
assert.equal(G.debt(finance), total)
assert.equal(finance.l.debt, previousBank - 2500)
const settled = clone(finance)
G.tick(finance, api)
assert.deepEqual(clone(finance), settled)
const reloaded = clone(finance)
assert.ok(L.post(reloaded.l, 'cashback', '退押金', 2000, reloaded.t))
api.advance(reloaded, 0)
assert.equal(G.debt(reloaded), total)
assert.ok(L.earn(reloaded.l, 'pay2', '零工', 10002, reloaded.t + 60))
api.advance(reloaded, 1)
assert.equal(G.debt(reloaded), total)
assert.equal(reloaded.l.debt, previousBank - 5001)
const bankLeft = reloaded.l.debt
assert.ok(L.post(reloaded.l, 'gift', '测试补款', 145000, reloaded.t))
sign(reloaded, 'repay')
assert.equal(G.debt(reloaded), 0)
assert.equal(reloaded.l.debt, bankLeft)
assert.ok(L.earn(finance.l, 'payoff', '多笔合款', 1500000, finance.t))
api.advance(finance, 0)
assert.equal(G.debt(finance), total)
assert.equal(finance.l.debt, 0)
waitUntil(finance, G.due(finance))
assert.equal(G.debt(finance), 0)
assert.equal(required(finance.l.entries.at(-1)).amount, -total)

const underwater = start()
sign(underwater, 'sell')
assert.ok(L.post(underwater.l, 'old-model', '旧版车款', -60000, underwater.t))
required(underwater.l.entries.at(-1)).handover = {
  from: 'none',
  to: 'thin',
  old: 0,
  gross: 0,
  transfer: 0,
  price: 200000,
  principal: 140000,
  fee: 11200,
}
Object.assign(required(underwater.garage), {
  type: 'thin',
  start: 181000,
  lot: 1,
  sales: { thin: 1, long: 0, insulated: 0 },
  loan: {
    at: underwater.t,
    principal: 140000,
    fee: 11200,
    balance: 151200,
    cursor: underwater.l.entries.length,
    remainder: 0,
  },
})
G.restore(underwater)
assert(G.valid(underwater))
const legacy = clone(underwater)
assert(L.earn(legacy.l, 'wage', '工资', 10005, legacy.t))
api.advance(legacy, 0)
assert.equal(G.debt(legacy), 151200 - 2001)
assert.equal(G.due(legacy), Infinity)
assert(G.valid(legacy))
const resale = required(G.quote(underwater, 'sell'))
assert.ok(resale.cash < 0)
assert.ok(
  L.post(underwater.l, 'spend', '现金花完', -underwater.l.cash, underwater.t, -required(underwater.l.notes))
)
act(underwater, 'review', 'sell')
assert.throws(() => act(underwater, 'sell'), /钱还不够/)
assert.ok(G.debt(underwater) > 0)
assert.equal(G.model(underwater), 'thin')
assert.ok(L.post(underwater.l, 'earn', '补足过户款', -resale.cash, underwater.t))
act(underwater, 'review', 'sell')
act(underwater, 'sell')
assert.equal(underwater.l.cash, 0)
assert.equal(G.debt(underwater), 0)
assert.equal(G.model(underwater), 'none')

const expired = start()
act(expired, 'list')
assert.throws(() => act(expired, 'list'), /挂牌/)
assert.equal(G.quote(expired, 'offer'), null)
waitUntil(expired, required(required(expired.garage).ad).until)
assert.equal(required(expired.garage).ad, null)
assert.equal(G.quote(expired, 'offer'), null)
act(expired, 'list')
act(expired, 'cancel')
assert.equal(required(expired.garage).ad, null)
const offer = start()
act(offer, 'list')
G.drive(offer, 111)
assert.equal(required(offer.garage).driven, 111)
assert.equal(required(offer.garage).distance, 55.5)
delete required(offer.garage).distance
assert.equal(G.odometer(offer), 184675)
G.drive(offer, 77, 8)
assert.equal(G.odometer(offer), 184683)
assert.equal(required(offer.garage).distance, 63.5)
assert.equal(required(offer.garage).driven, 188)
assert.ok(G.valid(offer))
waitUntil(offer, required(required(offer.garage).ad).at)
assert.ok(required(G.quote(offer, 'offer')).cash > required(G.quote(offer, 'sell')).cash)
const bid = required(G.quote(offer, 'offer')).cash
assert.equal(
  required(G.quote(offer, 'offer')).commission,
  Math.round(required(required(G.quote(offer, 'offer')).gross) / 10)
)
offer.odor = 2
assert.equal(required(G.quote(offer, 'offer')).cash, bid - 13500)
sign(offer, 'offer')
assert.match(required(offer.history.findLast((r) => r.title === '车行交割联')).text, /平台扣/)
assert.equal(required(offer.garage).ad, null)
assert.equal(G.model(offer), 'none')
assert.equal(G.quote(offer, 'offer'), null)
assert.throws(() => act(offer, 'sell'), /车或买家/)

const invalid = [
  (s: State) => {
    Object.assign(required(s.garage), { type: 'toString' })
  },
  (s: State) => {
    required(s.garage).driven = -1
  },
  (s: State) => {
    required(s.garage).distance = 890000
  },
  (s: State) => {
    required(required(s.garage).loan).balance = -1
  },
  (s: State) => {
    const loan = required(required(s.garage).loan)
    loan.count = required(loan.count) + 1
  },
  (s: State) => {
    required(required(s.garage).loan).fee++
  },
  (s: State) => {
    Object.assign(required(s.garage), { checked: ['unknown'] })
  },
]
for (const corrupt of invalid) {
  const copy = clone(first)
  corrupt(copy)
  assert.equal(G.valid(copy), false)
}

const resaleCases = new Set()
for (let seed = 0; seed < 128; seed++) {
  const s = eligible(start(seed))
  assert.ok(L.post(s.l, 'budget', '测试预算', 900000, s.t))
  sign(s, 'sell')
  for (const type of ['thin', 'long', 'insulated']) {
    s.loc = 0
    if (W.minute(s) >= 930) waitUntil(s, (W.day(s) * 24 + 9) * W.H)
    const prior = s.l.cash
    sign(s, seed % 2 ? 'finance' : 'buy', type)
    s.loc = 0
    act(s, 'list')
    waitUntil(s, required(required(s.garage).ad).at)
    resaleCases.add(required(required(s.garage).ad).percent)
    assert.ok(required(G.quote(s, 'offer')).cash > required(G.quote(s, 'sell')).cash)
    sign(s, 'offer')
    assert.ok(s.l.cash < prior)
    assert.equal(G.debt(s), 0)
  }
}
assert.equal(resaleCases.size, 5)
console.log('garage: 384 round trips, all five offer bands, independent debts and inventory OK')

if (process.argv.includes('--integrated')) {
  let s = start()
  const run = (...args: Command) => {
    const r = complete(s, ...args)
    assert.ifError(r.error ? Error(JSON.stringify(args) + ' ' + r.error) : null)
    assert.ok(W.validSave(clone(r.s)), JSON.stringify(args))
    assert.equal(r.s.mode, 'city')
    s = r.s
  }
  const trade = (a: string, b?: string) => {
    run('garage', 'review', b ? a + '-' + b : a)
    s = clone(s)
    s = useMotorsService.transact(s, a, b)
  }
  s = useMotorsService.transact(s, 'list')
  trade('sell')
  assert.equal(G.model(s), 'none')
  assert.equal(s.l.cash, 208000)
  for (const kind of ['rough', 'park', 'heat']) assert.ok(W.step(s, 'sleep', kind).error)
  const job = W.orders(s).find((j) => !j.count && j.from === s.loc)
  assert.ok(job)
  s = dine(s)
  run('reserve', job.id)
  run('load')
  run('deliver')
  assert.ok(s.done.includes(job.id))
  run('travel', 8)
  assert.equal(required(s.garage).driven, 0)
  s = dine(s)
  while (W.minute(s) < 22 * 60 && W.minute(s) > 6 * 60) run('wait', 30)
  run('sleep', 'hotel')
  assert.equal(s.nights, 1)
  run('travel', 4)
  while (W.minute(s) < 8 * 60) run('wait', 30)
  assert(G.quote(s, 'finance', 'thin'))
  assert.ok(L.earn(s.l, 'wages-prev', '第二日结款', 27000, s.t + 60))
  s = dine(s)
  run('travel', 10)
  while (W.minute(s) < 22 * 60 && W.minute(s) > 6 * 60) run('wait', 30)
  run('sleep', 'hotel')
  while (W.minute(s) < 8 * 60) run('wait', 30)
  assert.ok(L.post(s.l, 'old-reserve', '补入存款', 460000, s.t))
  run('garage', 'contact', 'thin')
  run('travel', required(G.appointment(s)).where)
  const approved = G.quote(s, 'finance', 'thin')
  assert(approved)
  trade('finance', 'thin')
  assert.equal(G.model(s), 'thin')
  assert.equal(G.debt(s), required(approved.principal) + required(approved.fee))
  assert.ok(L.earn(s.l, 'pending/check', '上期工钱', 12000, s.t + 60))
  run('wait', 30)
  assert.equal(G.debt(s), required(approved.principal) + required(approved.fee))
  run('travel', s.loc === 0 ? 4 : 0)
  assert.ok(required(s.garage).driven > 0)
  const bad = clone(s)
  required(required(bad.garage).loan).balance = -1
  assert.equal(W.validSave(bad), false)
  console.log(
    'garage integrated: sale, local work, public travel, hotel, repurchase, installment deferral, driving and save validation OK'
  )
}

for (const [type, width, length] of [
  ['thin', 1.6, 2.6],
  ['long', 1.8, 3.2],
  ['insulated', 1.4, 2.8],
] as const) {
  const base = start()
  for (const bed of Object.keys(W.beds).filter((key): key is keyof typeof W.beds => Object.hasOwn(W.beds, key)))
    for (const locker of ['none', 'front', 'rear'] as const) {
      const s = Object.assign({ ...base }, { bed, locker, garage: { type } })
      const rig = Cargo.rig(s)
      assert.equal(Math.round(rig.width * 100), width * 100)
      assert.equal(Math.round(rig.length * 100), length * 100)
      assert.equal(!!rig.locker, locker !== 'none')
      assert.equal(!!rig.bedding, bed !== 'removed')
      assert.deepEqual(Cargo.inspect(s).layout, Cargo.plan(bed, locker, 0, type))
      assert.doesNotMatch(Cargo.own(s), /NaN|undefined/)
    }
}
assert.ok(Cargo.plan('roll', 'rear', 0, 'none').fits)
assert.ok(!Cargo.plan('roll', 'rear', 1, 'none').fits)
assert.doesNotMatch(Cargo.own(Object.assign(start(), { garage: { type: 'none' } })), /data-vehicle/)

function microclimate(type: string, vent: boolean) {
  const s: State = Object.assign(start(), { t: 0, bed: 'bag', garage: { type }, asleep: true, lodging: 'park' })
  Reflect.deleteProperty(s, 'cabin')
  Reflect.deleteProperty(s, 'cabinAir')
  const weather = () => ({ temp: -12, wind: 5, uv: 0, rh: 78, precip: 0 })
  Moisture.ensure(s, { weather }).vent = vent
  for (let i = 0; i < 10; i++) {
    s.t += W.H
    Moisture.tick(s, { weather })
    assert.equal(required(s.cabinAir).at, s.t)
    assert.ok(required(s.cabinAir).co2 > 420)
    assert.ok(Moisture.valid(s))
  }
  return s.cabin
}
const thinAir = required(microclimate('thin', false))
assert.ok(required(microclimate('insulated', false)).water > thinAir.water)
assert.ok(required(microclimate('long', false)).water < thinAir.water)
assert.ok(required(microclimate('long', true)).temp < required(microclimate('thin', true)).temp)
const passenger = start()
passenger.bed = 'bag'
passenger.items.curtain = true
passenger.curtain = { hung: true, damp: 3 }
required(passenger.cabin).bedding = 61
sign(passenger, 'sell')
passenger.loc = 3
const stationary = required(clone(passenger.cabin))
const shower = () => ({ temp: 0, wind: 8, uv: 0, rh: 95, precip: 8 })
passenger.labor = 'outside'
for (let h = 11; h <= 17; h++) {
  passenger.t = h * W.H
  Moisture.tick(passenger, { weather: shower })
}
delete passenger.labor
const noCar = Moisture.view(passenger, ui)
assert.match(noCar, /cabin:port/)
assert.match(noCar, /cabin:repair/)
assert.doesNotMatch(noCar, /车厢|寝具|车窗|后视镜|cabin:(air|dry|vent|wipe)/)
for (const k of ['bedding', 'glass', 'water', 'wind', 'vapor', 'temp', 'trim'] as const)
  assert.equal(stationary[k], required(passenger.cabin)[k])
assert.ok(!Moisture.canCharge(passenger))
assert.equal(Moisture.warmth(passenger), 0)
assert.equal(Thermal.plan(passenger, 'park', { low: -20, sky: '', storm: false }, 480).bonus, 0)
for (const k of ['vent', 'wipe', 'air', 'dry'])
  assert.throws(() => Moisture.use(passenger, 'cabin', k, null, api), /车已经交了/)
for (const k of ['service', 'toggle', 'dry'])
  assert.ok(Thermal.action(passenger, k, { low: 0, sky: '', storm: false }).error)
for (const action of ['port', 'repair']) {
  const p = clone(passenger)
  Moisture.use(p, 'cabin', action, null, api)
  assert.ok(Moisture.canCharge(p))
  assert.equal(required(p.cabin).bedding, 61)
}
console.log('garage: 63 fitted diagrams, vehicle climates and off-vehicle phone care OK')
