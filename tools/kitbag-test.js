'use strict'
const { transact } = require('./motors-service.js')
const assert = require('node:assert/strict')
const { W, Slot } = require('../src/core.ts')
require('../game/icons.js')
require('../game/desk.js')
require('../game/checkup-view.js')
require('../game/kitbag.js')
for (const file of ['slot', 'folio', 'logbook']) require('../game/' + file + '.js')
const { Ledger, Folio, Kitbag: K } = globalThis
const office = W.create(2030)
const city = W.step(office, 'leave').s
const fixture = (day, hour, z, source = city) => {
  const t = (day - 1) * W.D + hour * W.H
  return { ...structuredClone(source), t, lastRest: t, lastMeal: t, loc: z }
}
function step(s, ...params) {
  const result =
    params[0] === 'winter'
      ? require('./shelter-service.js').play(s, ...params)
      : params[0] === 'walk'
        ? require('./transit-service.js').play(s, ...params)
        : require('./retail-service.js').play(s, ...params)
  assert.equal(result.error, undefined, params + ' ' + result.error)
  return result.s
}
const act = (id, text, cls = '') => '<button data-go="' + id + '" class="' + cls + '">' + text + '</button>'
const row = (id, text, detail = '', amount = '', _icon = '', cls = '') => act(id, text + detail + amount, cls)
const join = (...parts) => parts.join('')
const ui = {
  row,
  act,
  line: join,
  label: join,
  note: join,
  fee: (n) => '¥' + n,
  cash: (n) => '¥' + n / 100,
  I: Icon,
  heroPhoto: () => '',
  foodBag: () => row('nav:pantry', '食袋'),
  odorText: () => '',
  cabinLink: () => row('nav:cabin', '车窗'),
  soup: () => row('eat:hot', '面'),
  dealer: () => row('nav:garage', '车'),
  shelterRows: () => row('shelter:plain', '避寒'),
  town: { parcel: () => '', curtain: () => '' },
  timeLeft: (n) => n + ' 分钟',
}
const routes = ['rest', 'care', 'time', 'items', 'winter']
let checks = 0,
  moves = 0
function view(s, key) {
  const before = JSON.stringify(s)
  assert.ok(K.handles(key))
  const [title, body] = K.view(s, key, '', '', ui)
  assert.equal(JSON.stringify(s), before, key + ' mutated save')
  assert.ok(title && body)
  assert.doesNotMatch(body, /undefined|NaN|Infinity|\[object Object\]/)
  checks++
  return body
}
assert.equal(K.handles('constructor'), false)
assert.match(view(office, 'items'), /工位纸箱/)
const adopted = step(fixture(3, 9, 2), 'cat', 'adopt')
assert.match(view(adopted, 'items'), /小黄毛/)
assert.match(view(adopted, 'rest'), /nav:cat/)
assert.ok(view(adopted, 'rest').includes(Avenue.cat))
for (const h of [5, 6, 10, 18, 23])
  for (let z = 0; z < W.zones.length; z++) {
    const s = fixture(3, h, z)
    for (const key of routes) {
      const body = view(s, key)
      if (key === 'items') assert.match(body, /nav:energy/)
      if (key === 'care') {
        for (const go of ['care:water', 'care:rest', 'tend:look', 'tend:stretch', 'nav:vitals'])
          assert.ok(body.includes(go))
        const gate = Admission.breakPlan(s)
        assert.equal(body.includes('care:warm'), gate.open !== false)
        if (gate.open === false) assert.ok(body.includes(gate.reason || gate.text))
      }
      if (key === 'rest') {
        assert.ok(body.includes('sleep:park'))
        assert.ok(body.includes(Repose.here(s)))
        assert.ok(body.includes(Repose.drive(s).feel))
        assert.doesNotMatch(
          body,
          /可能冻醒|已接连受寒|可能醒不过来|有失温危险|kb-danger|kb-risk|估时含入睡|提前醒|容易失眠|绕到背街挪车|趁无人时偷停/
        )
        const rough = W.sleepPlan(s, 'rough')
        if (rough.parking.patrols && !rough.issue && !rough.parkingIssue) {
          moves++
          assert.ok(body.includes('若被劝离，另花 ' + Repose.moveMinutes + ' 分钟。' + Energy.relocation(s).text))
          assert.doesNotMatch(body, /预计挪车 [0-9]/)
        }
        for (const mark of [90, 180, 360, 480, 540]) assert.ok(body.includes('nav:rest:' + mark))
        assert.ok(body.includes('shelter:plain'))
      }
    }
  }
assert.ok(moves > 0)
const fog = fixture(3, 10, 0)
fog.cabin = Moisture.initial({ ...W.weather(fog), temp: 4, rh: 99 })
fog.cabin.glass = -5
assert.ok(Moisture.meter(fog).glass < Moisture.meter(fog).dew)
assert.doesNotMatch(view(fog, 'rest'), /kb-glass-wet/)
fog.cabin.water = 50
fog.cabin.glass = 12
assert.ok(Moisture.meter(fog).glass > Moisture.meter(fog).dew)
assert.match(view(fog, 'rest'), /kb-glass-wet/)
assert.match(view(fog, 'rest'), /窗上挂着水珠/)
fog.cabin.frost = 22
assert.match(view(fog, 'rest'), /窗角的霜边挂着水珠/)
fog.cabin.frost = 50
assert.match(view(fog, 'rest'), /窗角结霜/)
for (const day of [2, 65]) {
  const s = fixture(day, 22, 2)
  s.lastRest -= 14 * W.H
  s.heat = 2
  const observed = view(s, 'rest')
  assert.ok(observed.includes(W.sleepPlan(s, 'heat').heatNote))
  assert.ok(observed.indexOf('sleep:park') < observed.indexOf('sleep:heat'))
  try {
    globalThis.W = {
      ...W,
      sleepPlan(...args) {
        const p = W.sleepPlan(...args)
        return {
          ...p,
          cold: !p.cold,
          peril: !p.peril,
          noise: '未出现的异响',
          feel: '隐含睡意',
          estimate: 997,
          airRisk: !p.airRisk,
          interruption: '未来警报',
          parking: { ...p.parking, patrols: p.parking.patrols ? 0 : 3 },
        }
      },
    }
    assert.ok(view(s, 'rest') === observed, '切换后台预演不应改变界面')
  } finally {
    globalThis.W = W
  }
}
for (const hours of [8, 13, 21])
  for (const n of [90, 180, 360, 480, 540]) {
    const base = fixture(3, hours, 2)
    const before = structuredClone(base)
    const [, chosen] = K.view(base, 'rest', String(n), '', ui)
    assert.match(chosen, new RegExp('sleep:park:' + n + '"'))
    assert.ok(chosen.includes('sleep:hotel:' + n + '"'))
    assert.ok(!chosen.includes('sleep:park"'))
    assert.equal(chosen.match(/kb-preset chosen/g)?.length, 1)
    assert.deepEqual(base, before)
  }
const sold = transact(step(city, 'garage', 'review', 'sell'), 'sell', undefined, step)
assert.doesNotMatch(view(sold, 'items'), /nav:energy/)
assert.doesNotMatch(view(sold, 'rest'), /shelter:plain|sleep:park|sleep:rough|nav:parking|车内/)
assert.match(view(sold, 'rest'), /nav:garage/)
const wet = fixture(65, 18, 2)
wet.frost = { at: wet.t, load: 70, numb: 78, damp: 11, bite: 9, flare: 0, pernio: 0, seen: false }
wet.p.charge = 0
const civic = view(wet, 'winter')
assert.match(civic, /服务暂停/)
assert.doesNotMatch(civic, /data-go="winter:register"|data-go="sleep:/)
assert.match(view(wet, 'care'), /care:clinic/)
assert.doesNotMatch(view(wet, 'care'), /care:shelter|care:aid/)
assert.doesNotMatch(view(wet, 'rest'), /sleep:refuge|sleep:quilt|sleep:berth/)
const icy = W.create(2030, 'ice')
icy.t += 12 * W.H
icy.frost = { ...wet.frost }
assert.match(view(icy, 'care'), /care:shelter/)
assert.match(view(icy, 'rest'), /急转床/)
const queue = step({ ...city, loc: 2 }, 'winter', 'register')
assert.match(view(queue, 'winter'), /审核中/)
const ready = fixture(10, 18, 2, queue)
assert.match(view(ready, 'winter'), /sleep:berth/)
assert.match(view(ready, 'rest'), /sleep:berth/)
const active = step(city, 'clockin', 0)
assert.match(view(active, 'care'), /care:water/)
assert.match(view(active, 'rest'), /nav:shift/)
assert.doesNotMatch(view(active, 'time'), /data-go="wait:/)
const library = fixture(6, 12, 8)
library.inside = { floor: 2, until: library.t + 42 * 60 }
const a = view(library, 'time')
assert.doesNotMatch(a, /data-go="wait:/)
assert.match(a, /walk:turn/)
assert.match(a, /walk:block/)
assert.match(a, /walk:far/)
assert.match(a, /可停留至 .*12:42/)
assert.match(a, /离开楼内/)
library.inside.direct = true
assert.doesNotMatch(view(library, 'time'), /data-go="wait:/)
const outing = step(step(city, 'buy', 'gloves'), 'walk', 'porch')
const text = `小票上写的 "&yen;" 与 '¥'，甲 & 乙。`
const escaped = '小票上写的 &quot;&amp;yen;&quot; 与 &#39;¥&#39;，甲 &amp; 乙。'
outing.history.at(-1).title = '出门走走 · ' + text
outing.history.at(-1).text = text
outing.l.entries.at(-1).label = text
assert.ok(Ledger.earn(outing.l, 'part-time', text, 1200, outing.t + W.H))
const shared = Slot.exportText(outing, true)
const loaded = Slot.read(shared).state
const journal = { ...ui, ribbonLink: () => '', money: ui.cash, note: (value) => '<p>' + value + '</p>' }
const folio = (key) => Folio.view(loaded, key, '', '', journal)[1]
const diary = folio('history')
assert.ok(diary.includes('<small>出门走走 · ' + escaped + '</small>'))
assert.ok(diary.includes('<b>出门走走 · ' + escaped + '</b><p>' + escaped + '</p>'))
assert.ok(view(loaded, 'time').includes(escaped + '</small><p>' + escaped + '</p>'))
assert.equal(folio('receipts').split(escaped).length - 1, 2)
assert.equal(Slot.exportText(loaded, true), shared)
console.log(
  'Kitbag',
  checks,
  'renders, 24 zones, five time windows, welfare, shelter, arrival, parking, library, dead battery and active shift passed'
)
