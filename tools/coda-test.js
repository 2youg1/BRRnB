'use strict'
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
for (const name of ['coda', 'power', 'cargo', 'ledger', 'incidents', 'world']) require('../game/' + name + '.js')
const { Coda: C, W, Garage, Benefits } = globalThis
const ui = {
  line: (k, n) => '<p>' + k + ' ' + n + '</p>',
  act: (go, text) => '<button data-go="' + go + '">' + text + '</button>',
  note: (t) => t,
  cash: (n) => '¥' + (n / 100).toFixed(2),
  timeLeft: (n) => n + '分',
  I: (icon) => icon,
  ribbonLink: () => '<button data-go="nav:ribbon">行车纸带</button>',
  town: { memories: () => '<p>见过的人</p>' },
}
const previous = [
  ['air', '货棚排烟，一氧化碳中毒。'],
  ['health', '手上的伤一直没缓过来。连日受寒、缺觉，饭没吃够。'],
  ['hunger', '连日没能吃饱，眼前一阵发黑。'],
  ['fatigue', '连续两夜没合眼。'],
  ['frost', '带着一身寒意熬过半夜。'],
  ['lost', '连续三十一天，还是填不上到期的账。'],
  ['spring', ''],
]
const base = W.step(W.create(2030), 'leave').s
const art = {
  dataset: {},
  style: { setProperty() {}, removeProperty() {} },
  removeAttribute() {},
  setAttribute() {},
}
globalThis.document = { getElementById: () => art }
globalThis.Image = class {}
for (const [k, failure] of previous) {
  const s = { ...base, t: k === 'spring' ? W.end : 68 * W.D + 22 * W.H, mode: 'end', failure }
  assert.equal(C.key(s), k)
  s.ending = k
  assert.equal(C.key({ ...s, failure: '旧档' }), k)
  assert.equal(C.key({ ...s, ending: '__proto__' }), k)
  assert(W.validSave(s), k)
  const saved = structuredClone(s)
  C.mount(s, true)
  const view = C.view(s, ui)
  assert.equal(C.current().key, k)
  assert.ok(view.includes('cd-' + k))
  assert.ok(view.includes('第 ' + (k === 'spring' ? 100 : 69) + ' 天'))
  for (const cmd of ['nav:history', 'home', 'nav:ribbon']) assert.ok(view.includes('data-go="' + cmd + '"'))
  for (const text of [
    '见过的人',
    '可用余额',
    '待结工钱',
    '车行快收净价',
    '未清车款',
    '周转款余欠',
    '欠缴专项扣除',
    '净结余',
  ])
    assert.ok(view.includes(text))
  assert.ok(view.includes(failure))
  assert.ok(view.includes('<details'))
  assert.ok(!C.view({ ...s, failure: '<img />' }, ui).includes('<img />'))
  const a = C.balances(s)
  assert.equal(a.total, Garage.position(s).net - Benefits.status(s).balance * 100)
  assert.equal(a.total, a.vehicle + a.pending + a.cash - a.turnover - a.car - a.unpaid)
  assert.deepEqual(saved, s)
  C.clear()
  assert(!C.current())
  const data = fs.readFileSync(path.join(__dirname, '../game/art/last-' + k + '.png'))
  assert.deepEqual([data.readUInt32BE(16), data.readUInt32BE(20)], [1672, 941])
}
const poor = {
  ...base,
  mode: 'end',
  t: 68 * W.D,
  garage: { type: 'none' },
  l: { ...base.l, cash: 37, notes: 0, pending: [{ amount: 450 }], debt: 73000 },
}
const money = C.balances(poor)
assert(money.unpaid > 0)
assert.equal(money.total, 37 + 450 - 73000 - money.unpaid)
assert.ok(C.view(poor, ui).includes('−' + ui.cash(-money.total)))
console.log('Coda passed · seven endings, legacy reasons, dates, assets, liabilities and actions')
