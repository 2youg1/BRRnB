'use strict'
const assert = require('node:assert/strict')
const { checkBaseline, decodeReplay, record, replay } = require('./replay.mts')
const { cases } = require('../fixtures/season-replay.json')
const trace = record(2030, 'frugal', 1)
const copy = () => JSON.parse(JSON.stringify(trace))
const count = trace.commands.length
assert.ok(count > 1)
assert.equal(replay(decodeReplay(copy()), 0).reloads, 0)
assert.equal(replay(trace, 1).reloads, count)
assert.throws(() => replay(trace, -1), /重载间隔/)
assert.throws(() => checkBaseline(trace, cases[2]), /回放变化/)
const bad = copy()
bad.commands[0][0] = ['not-a-command']
assert.throws(() => decodeReplay(bad), /commands/)
const missing = copy()
delete missing.ends[count]
assert.throws(() => decodeReplay(missing), /检查点/)
const extra = copy()
extra.ends['01'] = extra.ends[count]
extra.summary.checkpoints++
assert.throws(() => decodeReplay(extra), /检查点/)
const altered = copy()
altered.commands[1][1][3]++
assert.throws(() => replay(decodeReplay(altered)), /第 2 次输入.*余额分/)
const drift = copy()
drift.ends[count].fields.l = '0'.repeat(64)
assert.throws(() => replay(decodeReplay(drift)), /顶层字段 l/)
console.log('Replay: per-command restores, missing checkpoint, invalid command, one cent and field drift passed')
