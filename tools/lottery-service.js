'use strict'
const { runtime } = require('./game.ts')
const { Lottery, Purse } = runtime
const assert = require('node:assert/strict')
function mark(s) {
  const { target, cells, ready } = Lottery.numbers(s)
  assert.ok(ready)
  const i = cells.indexOf(target)
  return String(i < 0 ? 3 : i)
}
function next(s, slot, kind) {
  const stage = s.lotteryShift?.stage
  const q = s.lottery?.open
  if (!stage) return q ? ['unclip'] : ['choose', String(slot)]
  if (stage === 'choose') return ['pay', kind]
  if (stage === 'feed') return q.change ? ['change'] : ['spread']
  if (stage === 'table') {
    if (!q.tool) return ['tool', 'coin']
    if (!Lottery.numbers(s).ready) return ['rub', '1,9;32,9;63,9;94,9']
    if (q.mark !== +mark(s)) return ['mark', mark(s)]
    return ['claim']
  }
  return ['leave']
}
function play(s, price, run, slot = price === 10 ? 0 : 3, kind = Purse.chargeable(s) ? 'mobile' : 'paper') {
  assert.equal(Lottery.cost(slot), price)
  for (let i = 0; i < 12; i++) {
    s = run(s, 'lottery', ...next(s, slot, kind))
    if (!s.lotteryShift) return s
  }
  throw Error('票根还在窗口。')
}
module.exports = { mark, next, play }
