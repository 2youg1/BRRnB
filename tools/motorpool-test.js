'use strict'
const assert = require('node:assert/strict')
const { W } = require('../src/core.ts')
require('../game/atlas-art.js')
require('../game/atlas.js')
require('../game/road-art.js')
require('../game/cockpit.js')
require('../game/curb.js')
const { Garage: G, Motorpool: M, Ledger: L, Resale } = globalThis
const ride = require('./follow-route.js')
const clone = (v) => JSON.parse(JSON.stringify(v))
const start = (seed = 2030) => W.step(W.create(seed), 'leave').s
const ui = {
  label: (v) => v,
  row: (...v) => v.join(' '),
  line: (a, b) => a + ' ' + b,
  primary: (a, b) => a + b,
  act: (a, b) => a + b,
  note: (v) => v,
  travel: (n) => 'travel:' + n,
  fee: (n) => '¥' + n,
}
function atCurb(s, p) {
  const saved = JSON.stringify(s)
  const curb = Journey.curb(s, ui)
  const side = curb.match(/class="ra-motor".*?<\/svg>/s)[0]
  const overhead = Cargo.own(s, 0)
  assert.equal(JSON.stringify(s), saved)
  if (!p) {
    assert.match(side, /沧城公交/)
    assert.doesNotMatch(curb, /class="cargo-cutaway"|北 \d\d/)
    assert.doesNotMatch(overhead, /<svg/)
    return
  }
  assert.doesNotMatch(side, /沧城公交|undefined|NaN/)
  assert.ok(side.includes('>' + (p.id ? '北 ' + p.id.slice(1) : '上南泽') + '</text>'))
  assert.ok(side.includes(M.emblem(p.style)))
  assert.equal(side.includes('ra-vapor'), p.drive !== 'electric')
  for (const key of ['cab', 'box', 'stripe']) {
    const q = 'fill="#' + p[key] + '"'
    assert.ok(side.includes(q), key)
    assert.ok(overhead.includes(q), key)
  }
  assert.ok(curb.includes(overhead))
}
function run(s, ...args) {
  const res = ride(s, ...args)
  assert.ifError(res.error ? Error(args.join(' ') + ' ' + res.error) : null)
  assert(W.validSave(clone(res.s)), args.join(' '))
  return res.s
}
const call = (s, a, b) => require('./motors-service.js').transact(s, a, b, run)
function rejected(s, a, b) {
  const r = W.step(s, 'garage', a, b)
  assert(r.error, 'unexpectedly accepted ' + a + ' ' + b)
  assert.doesNotMatch(r.error, /undefined|Cannot read|is not a function/)
  assert.equal(r.s, s)
}
const otherSide =
  /卖方|卖家实收|原车主|对方实收|平台收|承担.{0,8}手续费|平台扣|平台手续费|(?:成交价|手续费|平台|承担).{0,5}(?:10%|一成)|undefined|NaN/
const privateFields = ['actual', 'wear', 'health', 'km', 'door', 'trim', 'odor', 'origin']
function sign(s, a, b) {
  const q = G.quote(s, a, b)
  const seen = call(s, 'review', a + (b ? '-' + b : ''))
  const ready = M.view(seen, ui, b ? Number(b.slice(1)) : undefined)
  if (M.is(b)) {
    assert.doesNotMatch(ready, otherSide)
    assert.match(ready, /车价 ¥/)
    if (q.count) {
      assert.match(ready, /期手续费/)
      assert.match(ready, /每期本金/)
      assert.match(ready, /应付总额/)
      assert.equal((ready.match(/class="gr-date"/g) || []).length, q.count)
    } else assert.doesNotMatch(ready, /手续费/)
  }
  const x = call(clone(seen), a, b)
  assert.equal(x.l.cash, s.l.cash + q.cash)
  if (M.is(b)) {
    const receipt = x.history.findLast((e) => e.title === '寄售场 · 成交联')
    assert.doesNotMatch(receipt.text, otherSide)
    assert.ok(receipt.text.includes('新接车价 ¥' + q.price / 100))
    if (q.count) assert.match(receipt.text, /手续费共.*下次/)
    else assert.doesNotMatch(receipt.text, /手续费/)
  }
  return x
}
function meet(s, id) {
  const r = call(s, 'contact', id)
  const x = G.appointment(r)
  assert.equal(x.id, id)
  assert.notEqual(x.where, s.loc)
  assert.equal(x.until - x.at, 72 * W.H)
  assert(r.t - s.t >= 8 * 60)
  assert(s.p.charge - r.p.charge >= 5)
  rejected(r, 'contact', id)
  rejected(r, 'check', id)
  rejected(r, 'review', 'buy-' + id)
  assert(M.view(r, ui, Number(id.slice(1))).includes('travel:' + x.where))
  const t = run(clone(r), 'travel', x.where)
  assert(G.here(t, id))
  return t
}
function wages(s) {
  assert(L.earn(s.l, 'one', '首班', 75000, s.t + 60))
  assert(L.earn(s.l, 'two', '次班', 75000, s.t + W.D))
  s.t += W.D * 2
  L.settle(s.l, s.t)
  assert(G.financing(s).limit)
}
const starter = start(),
  saved = clone(starter)
atCurb(starter, M.batch())
const noSeverance = W.step(W.create(2030, 'start', false, { savings: 3000, months: 0 }), 'leave').s
assert.equal(starter.l.cash, 1000000)
assert.equal(noSeverance.l.cash, 300000)
const firstVisit = call(meet(starter, 'm00'), 'check', 'm00')
const paidInFull = sign(firstVisit, 'buy', 'm00')
assert.equal(M.current(paidInFull), 'm00')
assert.equal(G.debt(paidInFull), 0)
const noFunds = call(meet(noSeverance, 'm00'), 'check', 'm00')
rejected(call(noFunds, 'review', 'buy-m00'), 'buy', 'm00')
let affordable = 0
assert.doesNotMatch(M.view(starter, ui), otherSide)
const previous = clone(starter)
previous.history.push({
  title: '寄售场 · 成交联',
  at: starter.t,
  text: '试车 成交 ¥5270，平台收 ¥527，原车主实收 ¥4743。',
})
assert.equal(W.restore(previous).history.at(-1).text, '试车 成交 ¥5270。')
assert.equal((M.view(starter, ui).match(/class="mp-sketch"/g) || []).length, 20)
assert.deepEqual(M.profile(starter), {
  drive: 'petrol',
  capacity: 45,
  consumption: 12.8,
  health: 0.85,
  wear: 0.28,
  heatpump: false,
  id: 'thin',
})
assert.deepEqual(starter, saved)
assert.equal(G.financing(starter).limit, 4)
const tags = new Set(),
  art = new Set(),
  costs = new Set()
let discounts = 0,
  undisclosed = 0
for (let i = 0; i < 20; i++) {
  const id = M.key(i),
    p = M.card(starter, id)
  assert.equal(p.i, i)
  tags.add(p.name)
  art.add(M.art(p))
  costs.add(p.price)
  assert.equal(p.who.score, Resale.seller(starter, i).score)
  assert(p.price >= 500000)
  assert(G.quote(starter, 'finance', id))
  assert(noSeverance.l.cash + G.quote(noSeverance, 'buy', id).cash < 0)
  if (starter.l.cash + G.quote(starter, 'buy', id).cash >= 0) affordable++
  const cover = M.view(starter, ui, String(i))
  assert.doesNotMatch(cover, otherSide)
  const listing = M.listing(starter, id)
  for (const k of [...privateFields, 'story', 'clue', 'last']) assert.ok(!Object.hasOwn(listing, k), k)
  assert.match(cover, /联系卖家/)
  assert.doesNotMatch(cover, /找保养旧票|试车与复验|公里。|漏风|车里有|实测|表显里程.{0,15}\d+\.\d|交车可走/)
  assert(!cover.includes(p.story) && !cover.includes(p.clue))
  const pair = M.view(starter, ui, 'pair' + i + 'x' + ((i + 1) % 20))
  assert.doesNotMatch(pair, otherSide)
  assert.match(pair, /未验/)
  assert.doesNotMatch(pair, /实测|万 km|交车可走|漏风/)
  assert.match(M.view(starter, ui, 'pair' + i + 'xmine'), /在用/)
  const full = clone(starter)
  assert(L.post(full.l, 'budget', '测试预算', 2200000, full.t))
  rejected(full, 'review', 'buy-' + id)
  rejected(full, 'papers', id)
  rejected(full, 'check', id)
  wages(full)
  const s = meet(full, id)
  assert.match(M.view(s, ui, i), /找保养旧票/)
  assert.match(M.view(s, ui, i), /试车与复验/)
  const a = call(s, 'papers', id)
  const ticket = M.listing(a, id)
  assert.equal(ticket.last, p.last)
  for (const k of privateFields) assert.ok(!Object.hasOwn(ticket, k), k)
  for (const pre of [s, a]) {
    const form = call(pre, 'review', 'buy-' + id)
    const detail = M.view(form, ui, i)
    assert.match(detail, /未试车/)
    assert.doesNotMatch(detail, otherSide)
    assert.doesNotMatch(detail, /漏风|有积味|水印|动力余况|磨耗|手续费|复验价/)
    assert.doesNotMatch(M.view(pre, ui, i), otherSide)
  }
  const b = call(a, 'check', id)
  assert.equal(M.listing(b, id).actual, p.actual)
  assert.doesNotMatch(M.view(b, ui, i), otherSide)
  const c = call(s, 'check', id)
  assert.equal(a.l.cash, s.l.cash - 800)
  assert.equal(b.l.cash, s.l.cash - 3600)
  assert.equal(c.l.cash, b.l.cash)
  assert.equal(c.t, b.t)
  rejected(b, 'check', id)
  rejected(b, 'papers', id)
  const test = M.card(b, id),
    offer = G.quote(b, 'buy', id)
  assert.match(M.view(c, ui, i), /实测/)
  assert.match(M.view(c, ui, 'pair' + i + 'xmine'), /实测/)
  assert(test.price >= 500000)
  if (test.claim - test.actual >= 10) {
    discounts++
    assert(test.concession > 0)
    assert(offer.price < G.quote(s, 'buy', id).price)
    assert.match(M.view(b, ui, i), /复验改价/)
  } else assert.equal(test.concession, 0)
  if (p.door >= 4 || p.odor || p.trim >= 52) undisclosed++
  rejected(b, 'buy', id)
  const x = sign(b, 'buy', id)
  assert.equal(M.current(x), id)
  assert.equal(G.model(x), p.type)
  assert.equal(G.name(x), p.name)
  atCurb(x, p)
  assert.equal(G.appointment(x), null)
  const drive = M.profile(x)
  assert.equal(drive.drive, test.drive)
  assert.equal(drive.health, test.health)
  assert.equal(drive.heatpump, test.heatpump)
  assert.equal(x.door, test.door)
  assert.equal(x.odor, test.odor)
  const h = x.l.entries.findLast((r) => r.handover).handover
  assert.equal(h.price, test.price)
  assert.equal(h.sellerFee, Resale.settlement(test.price).fee)
  assert.equal(G.quote(x, 'buy', id), null)
  rejected(x, 'papers', id)
  const bad = clone(x)
  bad.garage.motor.current = M.key((i + 1) % 20)
  assert(!W.validSave(bad))
  const tamper = clone(x)
  tamper.garage.motor.checked[id] = 1
  assert(!W.validSave(tamper))
  const hidden = clone(x)
  delete hidden.garage.motor
  assert(!W.validSave(hidden))
  assert(G.quote(x, 'sell').cash < h.price)
  const sale = sign(x.loc === 0 ? x : run(x, 'travel', 0), 'sell')
  assert.equal(M.profile(sale), null)
  atCurb(sale, null)
  assert.equal(G.model(sale), 'none')
  assert.equal(M.current(sale), '')
  assert.equal(G.quote(sale, 'buy', id), null)
  assert(G.position(sale).net < G.position(b).net)
  const loan = sign(c, 'finance', id)
  assert.equal(loan.garage.loan.principal, Math.ceil((offer.price - offer.net) / 2))
  const paid = sign(loan, 'repay')
  assert.equal(G.debt(paid), 0)
  assert.equal(M.current(paid), id)
  assert.equal(M.card(paid, id).sold, true)
  assert.equal(G.quote(paid, 'buy', id), null)
}
assert(affordable > 0)
assert.equal(tags.size, 20)
assert.equal(art.size, 20)
assert(costs.size >= 16)
assert(undisclosed > 0)
assert(discounts > 0)
for (const key of ['m1', 'm20', 'm01x', 'm001', '__proto__', 'constructor']) {
  assert.equal(M.card(starter, key), null)
  rejected(starter, 'check', key)
  rejected(starter, 'contact', key)
  rejected(starter, 'review', 'buy-' + key)
}
const cheap = call(starter, 'contact', 'm00')
const other = call(cheap, 'contact', 'm01')
assert.equal(G.appointment(other).id, 'm01')
const fake = clone(other)
fake.garage.appointment.where = fake.loc
assert(!W.validSave(fake))
const expired = clone(other)
expired.t = G.appointment(expired).until
assert.equal(G.appointment(expired), null)
rejected(expired, 'papers', 'm01')
const off = clone(starter)
off.p.charge = 0
rejected(off, 'contact', 'm14')
const lotteries = Array.from({ length: 20 }, () => ({
  quote: new Set(),
  seller: new Set(),
  quality: new Set(),
  starts: new Set(),
}))
const best = new Set()
let min = Infinity,
  max = 0
for (let seed = 1; seed <= 128; seed++) {
  const s = { ...starter, seed }
  let pick,
    top = 0
  for (let i = 0; i < 20; i++) {
    const id = M.key(i)
    const p = M.card(s, id)
    const x = M.card({ ...s, garage: { motor: { checked: { [id]: 2 }, sold: [] } } }, id)
    assert(x.price >= 500000 && x.price <= p.price)
    min = Math.min(x.price, min)
    max = Math.max(p.price, max)
    if (x.actual / x.price > top) {
      pick = id
      top = x.actual / x.price
    }
    const m = lotteries[i]
    m.quote.add(p.price)
    m.seller.add(p.who.name)
    m.quality.add(p.actual)
    m.starts.add(p.km)
  }
  best.add(pick)
}
for (const m of lotteries)
  assert(m.quote.size > 40 && m.seller.size > 5 && m.quality.size > 20 && m.starts.size > 90)
assert(best.size > 7)
console.log(
  '20 consignments × 128 seeds · ¥' +
    min / 100 +
    '–' +
    max / 100 +
    ' · ' +
    best.size +
    ' different value leaders · ' +
    discounts +
    ' revised prices · ' +
    undisclosed +
    ' mechanical or cabin issues'
)
