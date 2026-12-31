import { required } from './service.ts'
import { runtime } from './game.ts'
import assert from 'node:assert/strict'
const { schedule, weekly } = runtime.Incidents
const types = new Set(['plow', 'tire', 'pipes', 'check', 'grid', 'detour', 'screen', 'spill', 'ramp', 'kitchen'])
const weeklyTypes = new Set(['van', 'water', 'line', 'lot', 'paper', 'drawer', 'road'])
const weeklyStarts = new Set()
const weeklyGaps = new Set()
let weeklyDays = 0
let sameDay = 0
let overlaps = 0
const sizes = new Set()
const starts = new Set()
const seeds = 10000
let count = 0
let days = 0
let shortest = Infinity
let longest = 0

for (let seed = 0; seed < seeds; seed++) {
  const rows = schedule(seed)
  const small = weekly(seed)
  assert.deepEqual(rows, runtime.Incidents.schedule(seed))
  assert.deepEqual(small, runtime.Incidents.weekly(seed))
  assert.equal(small.length, 14)
  assert.ok(small[0].day >= 2 && small[0].day <= 7)
  assert.ok(required(small.at(-1)).day >= 94 && required(small.at(-1)).day <= 100)
  weeklyStarts.add(small[0].type)
  for (const offset of [0, 7]) {
    assert.deepEqual(new Set(small.slice(offset, offset + 7).map((row) => row.type)), weeklyTypes)
  }
  for (const [i, row] of small.entries()) {
    assert.ok(Number.isInteger(row.day))
    if (!i) continue
    assert.notEqual(row.type, small[i - 1].type)
    const gap = row.day - small[i - 1].day
    weeklyGaps.add(gap)
    weeklyDays += gap
  }
  if (small.some((a) => rows.some((b) => a.day === b.day))) sameDay++
  if (small.some((a) => rows.some((b) => a.day >= b.day && a.day <= b.day + 2))) overlaps++
  assert.ok(rows.length === 8 || rows.length === 9)
  assert.ok(rows[0].day >= 4 && required(rows.at(-1)).day <= 98)
  assert.equal(new Set(rows.map((row) => row.type)).size, rows.length)
  const mean = (required(rows.at(-1)).day - rows[0].day) / (rows.length - 1)
  assert.ok(mean >= 10 && mean <= 15)
  sizes.add(rows.length)
  starts.add(rows[0].type)
  const months = new Map([
    [10, 0],
    [11, 0],
    [0, 0],
    [1, 0],
  ])
  for (const [i, { day, type }] of rows.entries()) {
    assert.ok(Number.isInteger(day) && types.has(type))
    const month = new Date(Date.UTC(2030, 10, 11 + day)).getUTCMonth()
    months.set(month, required(months.get(month)) + 1)
    if (!i) continue
    const gap = day - rows[i - 1].day
    assert.ok(gap >= 7 && gap <= 17)
    shortest = Math.min(shortest, gap)
    longest = Math.max(longest, gap)
    days += gap
    count++
  }
  for (const total of months.values()) assert.ok(total >= 1 && total <= 3)
}

assert.equal(sizes.size, 2)
assert.deepEqual(starts, types)
assert.deepEqual(weeklyStarts, weeklyTypes)
assert.deepEqual(weeklyGaps, new Set([6, 7, 8, 9]))
assert.ok(sameDay > 0 && sameDay < seeds)
assert.ok(overlaps > sameDay && overlaps < seeds)
console.log(
  seeds +
    ' seeds, ' +
    count +
    ' gaps, mean ' +
    (days / count).toFixed(3) +
    ' days, range ' +
    shortest +
    '–' +
    longest +
    ', 1–3 per calendar month'
)
console.log(
  'Weekly: 14 events, mean ' +
    (weeklyDays / (seeds * 13)).toFixed(3) +
    ' days, range 6–9, same-day seeds ' +
    sameDay +
    ', 3-day overlap seeds ' +
    overlaps
)

const { applies } = runtime.Incidents
const stories = runtime.Stories
const unique = new Set<string>()
const isType = (k: string): k is Parameters<typeof applies>[1]['type'] => Object.hasOwn(stories, k)
const sample = runtime.W.create(2030)
let vehicles = 0
for (const [type, variants] of Object.entries(stories)) {
  assert.ok(types.has(type) || weeklyTypes.has(type))
  assert.ok(isType(type))
  for (const [variant, row] of variants.entries()) {
    const e: Parameters<typeof applies>[1] & { variant: number } = { type, variant }
    delete sample.garage
    assert.ok(applies(sample, e))
    assert.ok(applies(Object.assign(sample, { garage: { type: 'long' } }), e))
    const linked = ['plow', 'tire', 'check', 'detour', 'ramp', 'van', 'lot', 'drawer', 'road'].includes(type)
    assert.equal(applies(Object.assign(sample, { garage: { type: 'none' } }), e), !linked)
    if (linked) vehicles++
    assert.ok(!unique.has(row[0]))
    unique.add(row[0])
    if (types.has(type)) {
      assert.ok(typeof row[3] === 'number' && typeof row[4] === 'number' && typeof row[6] === 'number')
      assert.ok(row[3] > 0 && row[4] > 0 && row[6] > 0)
      assert.equal(row[7], type === 'screen' || type === 'tire')
    } else {
      assert.ok(typeof row[2] === 'number' && typeof row[3] === 'string' && typeof row[5] === 'number')
      assert.ok(row[2] > 15 && row[2] < 720 && row[5] > 0)
      assert.ok(row[3].length >= 10)
    }
  }
}
assert.equal(unique.size, 80)
assert.equal(vehicles, 44)
console.log('All 80 headlines unique, 44 tied to the car and 36 still applicable on foot')
