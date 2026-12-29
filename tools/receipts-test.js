'use strict'

const assert = require('node:assert/strict')
for (const file of ['power', 'cargo', 'ledger', 'incidents', 'world', 'slot']) require('../game/' + file)
const { W, Slot, Garage, Motors, Solvency, Forecourt, Energy, Inn } = globalThis
const { through } = require('./follow-route.js')
const { command, finish } = require('./forecourt-service.js')
const { transact } = require('./motors-service.js')

function step(s, ...cmd) {
  const before = JSON.stringify(s)
  const r = W.step(s, ...cmd)
  const tag = [W.when(s.t), ...cmd, r.error].join(' ')
  assert(!r.error, tag)
  assert.equal(JSON.stringify(s), before, tag)
  const saved = Slot.read(JSON.stringify(r.s)).state
  assert(saved, tag)
  assert.deepEqual(saved, JSON.parse(JSON.stringify(r.s)), tag)
  assert.deepEqual(W.step(Slot.read(before).state, ...cmd), r, tag)
  const room = saved.innRoom?.ticket ? 2000 : 0
  const trial = saved.motorsShift?.trial ? 10000 : 0
  const q = Solvency.position(saved)
  const bill = saved.forecourtShift?.txn
  const pump = bill
    ? -saved.l.entries.find((row) => row.id === bill).amount - 100 * Forecourt.actual(Forecourt.board(saved))
    : 0
  assert.equal(q.liquid, saved.l.cash + W.bills(saved) + room + trial + pump, tag)
  if (trial || pump) assert(room, tag)
  return saved
}

function travel(s, to) {
  return s.loc === to ? s : through(step, step(s, 'travel', to))
}

function drive(seed) {
  let s = step(W.create(seed), 'leave')
  s = step(s, 'garage', 'contact', 'm02')
  const z = Garage.appointment(s).where
  s = travel(s, 2)
  const inn = (action, n = '') => {
    s = step(s, 'inn', action, n)
  }
  inn('bell')
  inn('look', 1)
  inn('listen')
  inn('flip')
  inn('sign', Inn.profile(s, 1, s.t).num)
  const room = s.innRoom.id
  inn('leave')
  s = transact(travel(s, z), 'check', 'm02', step)
  const key = s.l.entries.find((row) => row.motorKey === 'm02')
  assert.equal(key.amount, -Motors.deposit)
  s = step(s, 'garage', 'review', 'buy-m02')
  s = transact(s, 'buy', 'm02', step)
  assert(Energy.status(s).ev)
  const before = Solvency.position(s).liquid
  const initial = Energy.status(s).raw
  s = step(s, 'energy', 'fill', 'full')
  for (let i = 0; Forecourt.board(s).phase !== 'flow'; i++) {
    assert(i < 30)
    s = step(s, ...command(s))
  }
  assert.equal(Solvency.position(s).liquid, before)
  const bill = s.forecourtShift.txn
  s = step(s, 'forecourt', 'flow', '1.17')
  const cost = Forecourt.actual(Forecourt.board(s)) * 100
  assert(cost > 0)
  s = finish(step(s, 'forecourt', 'stop', ''), step)
  assert(Energy.status(s).raw > initial)
  assert.equal(Solvency.position(s).liquid + cost, before)
  s = travel(s, 2)
  inn('bell')
  const num = Inn.profileHere(s).num
  inn('counter')
  const wallet = s.l.cash
  inn('return', num)
  assert.equal(s.l.cash, wallet + 2000)
  inn('leave')
  for (const id of ['out/' + room, 'motors/return/' + key.id, 'release/' + bill]) {
    const rows = s.l.entries.filter((r) => r.id === id)
    assert.equal(rows.length, 1)
    assert(rows[0].amount > 0)
  }
}
drive(2030)
drive(7)
console.log('沿河带着房卡试车、跨区换购、部分充电与归还钥匙，三笔解冻逐步重放通过。')
