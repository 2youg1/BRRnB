'use strict'
const assert = require('node:assert/strict')
const { visit, command } = require('./salvage-service.js')
const retail = require('./retail-service.js')
for (const p of ['power', 'cargo', 'ledger', 'incidents', 'world', 'resale']) require('../game/' + p + '.js')
const { Provisions: I, Resale: R, W } = globalThis
const copy = (s) => JSON.parse(JSON.stringify(s))
const base = W.step(W.create(2030), 'leave').s
function at(day = 1, zone = 4) {
  const t = (day - 1) * W.D + 10 * W.H
  return { ...copy(base), loc: zone, t, lastMeal: t, lastRest: t, schedule: [], pressureTable: [] }
}
function step(s, ...args) {
  const old = copy(s)
  const r = W.step(s, ...args)
  assert.equal(r.error, undefined, args.join(' ') + ' ' + r.error)
  assert.equal(r.s.failure, '')
  assert.deepEqual(old, copy(s))
  assert.ok(R.valid(copy(r.s)))
  assert.ok(W.validSave(copy(r.s)))
  assert.deepEqual(copy(W.step(old, ...args).s), copy(r.s))
  return r.s
}
function refused(s, ...args) {
  const old = copy(s)
  const r = W.step(s, ...args)
  assert.ok(r.error)
  assert.doesNotMatch(r.error, /Cannot read|undefined|not a function/)
  assert.deepEqual(copy(r.s), old)
  assert.deepEqual(r.events, [])
}
function failsOnCounter(s, action, ref) {
  for (let j = 0; j < 20; j++) {
    const args = command(s, action, ref)
    if (['ticket', 'bid'].includes(args[1])) {
      refused(s, ...args)
      return
    }
    s = step(s, ...args)
  }
  assert.fail('没走到开条这一步')
}
const offer = (s, id) => R.offers(s).find((q) => q.id === id)
const contact = (s, id) => step(s, 'resale', 'contact', offer(s, id).key)
const inspect = (s, id) => visit(s, 'inspect', offer(s, id).key, step)
function buy(s, id) {
  const q = offer(s, id)
  const called = q.contacted ? s : contact(s, id)
  const ready = q.required && !q.checked ? inspect(called, id) : called
  return visit(ready, 'buy', q.key, step)
}
const ui = {
  act: (key, text, kind, attr) =>
    '<button data-go="' + key + '" class="' + kind + '" ' + (attr || '') + '>' + text + '</button>',
  row: () => '',
  note: (t) => t,
  label: (t) => t,
  travel: (n) => 'travel:' + n,
}
const foreknowledge = /余 ?[0-9]+ 次|修补后最多回到|还够用两次|余次|损耗偏快/
const privateBill = /平台扣|手续费|卖家实收|卖方实收|净收|10%|rs-receipt/
const market = (s) => R.view(s, ui).split('data-rs-rack="4"')[0]
const card = (s, id) =>
  R.view(s, ui)
    .split('<details')
    .find((v) => v.includes(I.item(id).name))

function distribution() {
  const ids = new Set(),
    people = new Set(),
    grades = new Set()
  let lots = 0,
    checked = 0,
    worst = 0,
    poor = 0,
    npoor = 0,
    honest = 0,
    nhonest = 0,
    faultPoor = 0,
    faultHonest = 0
  const schedules = new Set(),
    prices = new Map()
  for (let seed = 2030; seed < 2050; seed++)
    for (let day = 1; day <= 100; day += 4) {
      const s = at(day)
      s.seed = seed
      const list = R.offers(s)
      assert.equal(list.length, 12)
      assert.equal(new Set(list.map((x) => x.id)).size, 12)
      assert.deepEqual(list, R.offers(copy(s)))
      for (const q of list) {
        ids.add(q.id)
        people.add(q.vendor.id)
        schedules.add(q.start + '-' + q.finish + '-' + q.zone)
        if (!prices.has(q.id)) prices.set(q.id, new Set())
        prices.get(q.id).add(q.asking)
        for (const key of ['condition', 'quality', 'fixed', 'defect', 'where', 'settlement'])
          assert.ok(!Object.hasOwn(q, key))
        assert.ok(!q.contacted && !q.checked)
        assert.ok(q.asking < q.retail && q.shown % 10 === 0)
        let v = copy(s)
        v.loc = q.zone
        v = W.step(v, 'resale', 'contact', q.key).s
        const called = offer(v, q.id)
        assert.ok(called.contacted && called.where && !called.checked)
        for (const key of ['condition', 'quality', 'fixed', 'defect', 'settlement'])
          assert.ok(!Object.hasOwn(called, key))
        v = visit(v, 'inspect', q.key)
        const seen = offer(v, q.id)
        assert.ok(seen.checked && seen.condition > 0 && seen.quality >= 0 && typeof seen.defect === 'string')
        assert.ok(!Object.hasOwn(seen, 'settlement'))
        if (seen.defect) assert.equal(seen.quality, 0)
        grades.add(seen.quality)
        lots++
        const over = q.shown - seen.condition
        if (q.vendor.score < 72) {
          poor += over
          npoor++
          if (seen.defect) faultPoor++
        }
        if (q.vendor.score >= 90) {
          honest += over
          nhonest++
          if (seen.defect) faultHonest++
        }
        v = visit(v, 'buy', q.key)
        const used = R.assess(v, q.id)
        assert.ok(used.settlement.net < q.asking * 100)
        assert.ok(R.valid(v) && I.valid(v) && Outfit.valid(v))
        worst = Math.max(worst, used.settlement.net / (q.asking * 100))
        if (!used.service) {
          v = visit(v, 'repair', q.id)
          assert.ok(R.assess(v, q.id).settlement.net - used.repair * 100 <= used.settlement.net)
        }
        checked++
      }
    }
  assert.ok(ids.size >= 40 && people.size >= 12 && grades.size === 3 && checked > 5800)
  assert.ok(poor / npoor > honest / nhonest + 8)
  assert.ok(faultPoor / npoor > faultHonest / nhonest + 0.1)
  assert.ok(schedules.size > 15 && [...prices.values()].filter((v) => v.size > 1).length >= 40)
  console.log('Fault by seller credit <72, >=90', faultPoor + '/' + npoor, faultHonest + '/' + nhonest)
  console.log(
    'Trade floor:',
    lots,
    'lots,',
    ids.size,
    'items,',
    people.size,
    'vendors, max net recovery',
    worst.toFixed(3),
    'condition gap',
    (poor / npoor).toFixed(1),
    (honest / nhonest).toFixed(1)
  )
}
function trade() {
  const s = at(13)
  assert.deepEqual(R.settlement(26000), { gross: 26000, fee: 2600, net: 23400 })
  assert.deepEqual(R.settlement(1999), { gross: 1999, fee: 200, net: 1799 })
  assert.deepEqual(R.settlement(155), { gross: 155, fee: 16, net: 139 })
  assert.throws(() => R.settlement(1.2))
  const id = 'd11',
    q = offer(s, id)
  refused(s, 'resale', 'buy', q.key)
  refused(s, 'salvage', 'fetch', q.key)
  refused(s, 'resale', 'inspect', q.key)
  refused(at(17), 'resale', 'contact', q.key)
  refused(s, 'resale', 'buy', '__proto__')
  refused(s, 'salvage', 'fetch', '__proto__')
  const remote = { ...s, loc: 2 }
  assert.match(card(remote, id), /resale:contact/)
  assert.doesNotMatch(card(remote, id), /实测|验货条|余 [0-9]+ 次|不收修|修过了|resale:buy|resale:inspect/)
  const empty = copy(remote)
  empty.p.charge = 0
  refused(empty, 'resale', 'contact', q.key)
  const contacted = contact(remote, id)
  assert.ok(contacted.p.charge < remote.p.charge && contacted.t > remote.t)
  assert.equal(contacted.l.cash, remote.l.cash)
  assert.ok(card(contacted, id).includes('travel:' + q.zone))
  refused(contacted, 'resale', 'inspect', q.key)
  refused(contacted, 'salvage', 'fetch', q.key)
  refused(contacted, 'resale', 'buy', q.key)
  refused(contacted, 'resale', 'contact', q.key)
  const arrived = { ...W.restore(copy(contacted)), loc: q.zone }
  assert.match(card(arrived, id), /验货 ¥.*交接 ¥/)
  assert.match(card(arrived, id), /nav:salvage:/)
  assert.doesNotMatch(card(arrived, id), /resale:inspect|resale:buy/)
  refused({ ...arrived, t: arrived.t + 9 * W.H }, 'resale', 'inspect', q.key)
  refused({ ...arrived, t: arrived.t + 9 * W.H }, 'salvage', 'fetch', q.key)
  const inspected = inspect(arrived, id)
  assert.ok(offer(inspected, id).checked)
  assert.match(card(inspected, id), /验货条/)
  assert.equal(inspected.l.cash, s.l.cash - q.fee * 100)
  refused(inspected, 'resale', 'inspect', q.key)
  failsOnCounter(inspected, 'inspect', q.key)
  const acquired = buy(inspected, id)
  assert.equal(acquired.l.cash, inspected.l.cash - q.asking * 100)
  for (const stage of [s, remote, contacted, arrived, inspected, acquired]) {
    assert.doesNotMatch(market(stage), privateBill)
    assert.doesNotMatch(JSON.stringify(stage.history), privateBill)
  }
  const buyer = acquired.history.find((e) => e.title === '交接 · ' + q.name)
  assert.ok(buyer.text.includes('买入价 ¥' + q.asking))
  const legacy = copy(acquired)
  legacy.history.push({
    at: legacy.t,
    title: '交接 · ' + q.name,
    text: '已验。成交 ¥22，手续费 ¥2.20，卖家实收 ¥19.80。',
  })
  assert.equal(W.restore(legacy).history.at(-1).text, '已验。买入价 ¥22。')
  assert.equal(I.qty(acquired, id), 1)
  assert.equal(R.assess(acquired, id).condition, offer(inspected, id).condition)
  const wear = I.tip(acquired, I.item(id))
  assert.ok(wear && wear === R.tip(acquired, id))
  assert.doesNotMatch(wear, /[0-9]|可修|不收修|加固件|常规货|批次偏软/)
  assert.match(card(inspected, id), /实测.*(可修一次|修过了|不收修)/)
  for (const v of [inspected, acquired]) {
    assert.doesNotMatch(R.view(v, ui), foreknowledge)
    assert.doesNotMatch(JSON.stringify(v.history), foreknowledge)
  }
  legacy.history.push({
    at: legacy.t,
    title: '验货条 · ' + q.name,
    text: '实测 44。常规货 · 余 9 次 · 可修一次。',
  })
  legacy.history.push({ at: legacy.t, title: '快磨穿了', text: q.name + ' · 还够用两次。旧货摊可以修。' })
  const oldLines = W.restore(legacy).history.slice(-2)
  assert.doesNotMatch(JSON.stringify(oldLines), foreknowledge)
  assert.match(oldLines[0].text, /实测 44。常规货 · 可修一次/)

  refused(acquired, 'resale', 'buy', q.key)
  refused(acquired, 'salvage', 'fetch', q.key)
  refused(acquired, 'grocer', 'mart', { items: { d11: 1 } })
  const duplicate = retail.play(acquired, 'grocer', 'mart', { items: { d11: 1 } })
  assert.match(duplicate.error, /已经备好/)
  assert.equal(duplicate.s.l.cash, acquired.l.cash)
  assert.equal(I.qty(duplicate.s, id), I.qty(acquired, id))
  const fixed = visit(acquired, 'repair', id, step)
  assert.ok(R.assess(fixed, id).condition > offer(inspected, id).condition)
  refused(fixed, 'resale', 'repair', id)
  failsOnCounter(fixed, 'repair', id)
  assert.match(R.view(fixed, ui), /手续费 10%/)
  assert.match(R.view(fixed, ui), /卖出净收/)
  const sold = visit(fixed, 'sell', id, step)
  assert.match(W.restore(copy(sold)).history.find((e) => e.title === '收货条').text, /手续费.*转卖到账/)
  assert.equal(sold.l.cash - fixed.l.cash, R.assess(fixed, id).settlement.net)
  assert.ok(sold.l.cash < s.l.cash)
  assert.equal(I.qty(sold, id), 0)
  refused(sold, 'resale', 'sell', id)
  refused(sold, 'salvage', 'fetch', id)
  refused({ ...sold, loc: 14 }, 'resale', 'buy', q.key)
  const newItem = retail.visit(at(), step, 'grocer', 'mart', { items: { d14: 1 } })
  assert.equal(I.qty(newItem, 'd14'), 1)
  assert(!newItem.retailShift)
  const newSold = visit(newItem, 'sell', 'd14', step)
  assert.ok(newSold.l.cash < base.l.cash)
  const appointed = contact(at(9, 14), 'd17')
  refused(appointed, 'resale', 'buy', offer(appointed, 'd17').key)
  failsOnCounter(appointed, 'buy', offer(appointed, 'd17').key)
  assert.doesNotMatch(card(appointed, 'd17'), /resale:buy/)
  const sealed = buy(appointed, 'd17')
  assert.equal(sealed.provisions.cells, 0)
  refused(sealed, 'resale', 'repair', 'd17')
  failsOnCounter(sealed, 'repair', 'd17')
  sealed.provisions.cells = 120
  const removed = visit(sealed, 'sell', 'd17', step)
  assert.equal(removed.provisions.cells, 0)
  const low = buy(at(), 'd11')
  refused(low, 'resale', 'repair', 'd11')
  failsOnCounter(low, 'repair', 'd11')
  const scratched = at(5)
  const promised = contact(scratched, 'd14')
  assert.doesNotMatch(card(promised, 'd14'), /锅底不平|损耗偏快/)
  const checked = inspect(promised, 'd14')
  assert.match(card(checked, 'd14'), /锅底不平/)
  const blind = buy(promised, 'd14')
  assert.doesNotMatch(market(blind), privateBill)
  assert.doesNotMatch(R.view(blind, ui), foreknowledge)
  assert.doesNotMatch(R.tip(blind, 'd14'), /锅底不平|[0-9]|可修|不收修|批次偏软/)
  assert.doesNotMatch(JSON.stringify(blind.history), foreknowledge)
  assert.doesNotMatch(JSON.stringify(blind.history), privateBill)
  assert.deepEqual(R.assess(blind, 'd14'), R.assess(buy(checked, 'd14'), 'd14'))
  assert.ok(blind.l.cash > buy(checked, 'd14').l.cash)
  for (const change of [
    (p) => p.contacts.push(q.key),
    (p) => (p.contacts = []),
    (p) => (p.contacts = ['0']),
    (p) => (p.contacts = [q.key + '1']),
  ]) {
    const bad = copy(fixed)
    change(bad.resale)
    assert.ok(!R.valid(bad))
  }
  for (const mutate of [
    (q) => (q.quality = 7),
    (q) => (q.condition = 100.5),
    (q) => (q.paid = 2000),
    (q) => (q.fixed = 3),
  ]) {
    const bad = copy(fixed)
    mutate(bad.resale.goods.d11)
    assert.ok(!R.valid(bad) && !W.validSave(bad))
  }
}
function use() {
  const s = buy(at(5, 14), 'd08')
  s.p.charge = 500
  const wind = step(s, 'ration', 'd08', 'wind')
  assert.ok(wind.p.charge > s.p.charge)
  assert.ok(R.assess(wind, 'd08').condition < R.assess(s, 'd08').condition)
  let charges = 1
  const log = []
  while (I.has(wind, 'd08') && charges < 40) {
    R.use(wind, 'd08', {
      note(_state, title, text) {
        log.push(title + text)
      },
    })
    charges++
  }
  assert.ok(charges >= 4 && charges < 20)
  assert.doesNotMatch(log.join(''), foreknowledge)
  assert.match(log.join(''), /磨损明显.*报废/)
  assert.equal(I.has(wind, 'd08'), false)
  assert.ok(W.validSave(wind))
  refused(wind, 'ration', 'd08', 'wind')
  const gear = buy(at(9), 'd51')
  const ordinary = step(gear, 'ration', 'd51', 'wear')
  const locked = R.assess(ordinary, 'd51')
  assert.equal(locked.locked, true)
  assert.match(locked.reason, /正在使用/)
  assert.equal(locked.reason, locked.service)
  assert.doesNotMatch(locked.reason, /\d{2}:\d{2}|小时|分钟/)
  assert.ok(R.view(ordinary, ui).includes(locked.reason))
  refused(ordinary, 'resale', 'sell', 'd51')
  refused(ordinary, 'salvage', 'fetch', 'd51')
  refused(ordinary, 'resale', 'repair', 'd51')
  const until = ordinary.outfit.until.d51
  assert.deepEqual(R.assess({ ...ordinary, t: until - 1 }, 'd51'), locked)
  const free = R.assess({ ...ordinary, t: until }, 'd51')
  assert.equal(free.locked, false)
  assert.equal(free.reason, '')
  assert.equal(free.offer, locked.offer)
  assert.equal(free.repair, locked.repair)
  gear.resale.goods.d51.condition = 1
  const worn = step(gear, 'ration', 'd51', 'wear')
  assert.ok(Outfit.effects(worn).warm > 0)
  assert.equal(R.assess(worn, 'd51').condition, 0)
  refused(worn, 'resale', 'sell', 'd51')
  refused(worn, 'salvage', 'fetch', 'd51')
  worn.t = worn.outfit.until.d51
  R.tick(worn, { note() {} })
  assert.equal(I.has(worn, 'd51'), false)
  assert.equal(Outfit.effects(worn).warm, 0)
  assert.ok(Outfit.valid(worn) && R.valid(worn))
}
function orders() {
  const s = at(5)
  Supply.tick(s)
  s.subs.shop = { tier: 2, until: s.t + W.D }
  const station = require('./pickup-service.js')
  const channel = step(s, 'grocer', 'online', station.mart(s, { d13: 1, d06: 1 }))
  assert.equal(I.has(channel, 'd13'), false)
  assert.match(offer(channel, 'd13').reason, /在路上/)
  refused(channel, 'resale', 'buy', offer(s, 'd13').key)
  refused(channel, 'salvage', 'fetch', offer(s, 'd13').key)
  const ready = step(channel, 'platform', 'wait', 1)
  const received = station.visit(ready, step)
  assert.equal(R.assess(received, 'd13').condition, 100)
  assert.equal(I.qty(received, 'd13'), 1)
  refused(received, 'resale', 'buy', offer(s, 'd13').key)
  refused(received, 'salvage', 'fetch', offer(s, 'd13').key)
  const sold = visit(received, 'sell', 'd13', step)
  assert.equal(I.qty(sold, 'd13'), 0)
  const replacement = buy(sold, 'd13')
  assert.notEqual(R.assess(replacement, 'd13').condition, 100)
  const restored = W.restore(copy(replacement))
  assert.deepEqual(R.assess(restored, 'd13'), R.assess(replacement, 'd13'))
  assert.ok(W.validSave(restored))
}
function oldInventory() {
  const s = at()
  const saved = copy(s)
  saved.resale = { checked: [], bought: [], goods: {}, cycle: 0 }
  assert.ok(R.valid(saved))
  const pot = offer(saved, 'd14')
  assert.ok(pot)
  saved.loc = pot.zone
  const called = contact(saved, 'd14')
  assert.equal(offer(called, 'd14').key, pot.key)
  const looked = inspect(called, 'd14')
  assert.ok(offer(looked, 'd14').checked)
  const restored = W.restore(copy(looked))
  assert.deepEqual(R.offers(restored), R.offers(looked))
  const nextCycle = { ...looked, t: looked.t + 4 * W.D }
  assert.ok(R.offers(nextCycle).every((v) => !v.checked && !v.contacted))
  refused(nextCycle, 'resale', 'buy', pot.key)
  refused(nextCycle, 'salvage', 'fetch', pot.key)
  for (const id of ['d11', 'd13', 'd14', 'd15', 'd17', 'd18', 'd19', 'd20', 'd32', 'd87', 'd88'])
    I.receive(s, I.item(id), 1)
  assert.equal(s.resale, undefined)
  const legacy = W.restore(copy(s))
  assert.ok(W.validSave(legacy))
  for (const q of R.inventory(legacy)) {
    assert.equal(q.condition, 100)
    R.use(legacy, q.id, { note() {} })
    assert.ok(R.assess(legacy, q.id).condition < 100)
    assert.equal(I.qty(legacy, q.id), 1)
  }
  assert.ok(W.validSave(legacy))
  assert.ok(W.validSave(visit(legacy, 'sell', 'd17', step)))
  assert.ok(W.validSave(s) && !s.resale)
}
distribution()
trade()
use()
orders()
oldInventory()
console.log(
  'Resale: local hours, verified condition, device wear, sale fees, repair ceilings and retirement passed.'
)
