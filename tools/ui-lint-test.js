'use strict'

const assert = require('node:assert/strict')
const { inspect } = require('./ui-lint.js')
assert.deepEqual(inspect('test.html', '<span>信任 75/100</span>'), [1])
for (const bad of [
  "const label = '耐心 +5 点'",
  "const label = '熟练度 −3 分'",
  "const label = '默契 +' + gain + ' 点'",
  "const label = '估算 ' + Math.round(value) + '/100'",
  'const label = `信任 ${n} / 100`',
  'const view = <b>{value} / 100</b>',
  'const view = <b aria-label="干劲 71/100" />',
  'const view = <b title={`信心 +${n} 分`} />',
])
  assert.deepEqual(inspect('example.tsx', '\n' + bad), [2], bad)
for (const good of [
  'const total = cash / 100 + fee',
  "const label = '温度 -10°C · +5 分钟 · 500 mL · 80 千卡'",
  "const label = '07 点开门，8-10 点营业，价格 ¥10'",
  "const label = used + ' / 100 mL'",
  'const view = <span>{cash / 100} 元</span>',
  'const label = `喝了 ${ml} mL，嗓子润了些。`',
])
  assert.deepEqual(inspect('example.tsx', good), [], good)
console.log('UI lint distinguishes score labels from measurements and arithmetic')
