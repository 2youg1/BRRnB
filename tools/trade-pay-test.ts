import { required, restored as restoreSave, jsonCopy } from './service.ts'
import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import playWork from './play-work.ts'
import type { WorldState as State, WorldCommand as Command } from '../src/core'
const { Atlas, Bench, Blocks, Dispatch, Market, Town, Workdesk } = runtime

const { W } = runtime
const { Trades: T } = runtime
const ui: Parameters<typeof Town.create>[1] = {
  tag: (s) => s,
  act: () => '',
  row: (id, t, d, v) => id + '=' + v + '|',
  line: () => '',
  label: (s) => s,
  primary: () => '',
  note: (s) => s,
  travel: () => '',
  fee: (n) => '¥' + n,
  timeLeft: (n) => String(n),
}
const start = W.step(W.step(W.create(2030), 'take', 'tool').s, 'leave').s
function run(s: State, ...a: Command) {
  const r = playWork(s, ...a)
  assert.equal(r.error, undefined)
  assert(W.validSave(jsonCopy(r.s)))
  return r.s
}
const day = 35,
  z = 11,
  t = (day - 1) * W.D + 8 * W.H
const workDays = [1, 2, 5, 8, 11]
const punches = [11, 11, 11, 14, 18].map((zone, i) => ({
  zone,
  day: workDays[i],
  at: workDays[i] * W.D,
  gross: 200,
}))
const base = restoreSave({
  ...start,
  t,
  loc: z,
  civic: undefined,
  lastMeal: t - W.H,
  lastRest: t,
  schedule: [],
  items: { tool: true, gloves: true, jacket: true },
  workDays,
  punches,
  access: { soil: 0, addressUntil: 100, placement: { zone: z, day, fee: 26 } },
})
const s = Blocks.hubs[z] ? run(base, 'floor', 0) : base
const quote = T.plan(s, z)
assert.equal(quote.reason, '')
assert.equal(quote.supplies, 95)
assert.equal(quote.agency, 26)
assert.equal(quote.bonusPay, 6)
const safe = quote.market.price - 26 + 6 - 95
assert.equal(T.amount(quote), safe)
assert.equal(Atlas.detail(s, z).price, safe)
assert(
  Town.create(() => s, ui)
    .frontage(z)
    .includes('nav:trade:11=应计 ¥' + safe + '|')
)
assert(Workdesk.trade(s, ui, z).includes('<b>¥' + safe + '</b><span>应计</span>'))
assert(Market.bulletin(s, ui).includes('nav:trade:11=约 ¥' + safe + '|'))
const clocked = run(s, 'clockin', z)
assert.ok(clocked.access != null)
assert.equal(clocked.access.placement, undefined)
assert.equal(T.amount(T.plan(clocked, z)), safe)
assert.equal(T.options(clocked)[0].gross, safe)
assert.equal(T.options(clocked)[1].gross, safe + quote.bonus)
const changed = structuredClone(clocked)
changed.t += 4 * W.D
changed.subs = {}
changed.access = { soil: 90, addressUntil: 1 }
assert.equal(T.amount(required(T.signed(changed))), safe)
assert.equal(T.amount(T.plan(changed, z)), safe)
const legacy = structuredClone(clocked)
assert.ok(legacy.shift && !legacy.shift.academy)
delete legacy.shift.supplies
delete legacy.shift.bonus
delete legacy.shift.agency
assert.equal(T.options(legacy)[0].gross, safe)
assert(
  Town.create(() => legacy, ui)
    .shift()
    .includes('¥95 耗材')
)
for (const [i, o] of T.options(clocked).entries()) {
  const done = run(clocked, 'clockout', i)
  const p = done.punches.at(-1)
  assert.ok(p != null)
  assert.ok(!p.academy)
  assert.equal(p.gross, p.hit ? o.bad.gross : o.good.gross)
  const row = [...done.l.entries, ...done.l.pending].find((x) => x.id === 'shift-' + day)
  assert.ok(row != null)
  assert.equal(row.amount, p.gross * 100)
  assert.equal(T.record(done, z).supplies, 0)
  assert.equal(T.record(done, 14).supplies, 0)
}
{
  const screen: typeof ui = { ...ui, line: (a, b) => a + '｜' + b, timeLeft: (min) => min + ' 分钟' }
  const render = (s: State) => Workdesk.shift(s, screen, Bench.view(s, screen))
  const play = (s: State, ...args: Command) => {
    const r = W.step(s, ...args)
    assert.equal(r.error, undefined)
    const saved = jsonCopy(r.s)
    assert(W.validSave(saved))
    return restoreSave(saved)
  }
  const headers = []
  for (const [seed, hit] of [
    [2030, true],
    [2032, false],
  ] as const) {
    const early = play(play(W.create(seed), 'leave'), 'clockin', 0)
    assert.match(render(early), /第 1 段，共 1 段｜本段 120 分钟/)
    assert.ok(early.bench != null)
    const handoff = play(early, 'task', early.bench.task.answer)
    const offer = T.options(handoff)[1]
    const pending = play(handoff, 'clockout', 1)
    assert.ok(pending.shift && !pending.shift.academy)
    assert.equal(pending.shift.hit, hit)
    const card = render(pending)
    headers.push(card.split('<section class="jobsim')[0])
    assert.match(card, /待复核｜常规 120 分钟/)
    assert.match(card, /class="workline" aria-hidden="true"><i class="now"><\/i><\/div>/)
    assert.doesNotMatch(card, /wd-punch|本段|退回|aria-valuemax/)
    const other = structuredClone(pending)
    assert.ok(other.shift && !other.shift.academy)
    other.shift.hit = !hit
    assert.ok(other.bench != null)
    other.bench.duration = offer.min + (hit ? 0 : offer.late)
    other.bench.segments = Bench.segments(other.bench.duration)
    assert(W.validSave(other))
    assert.equal(render(other), card)
    assert.ok(pending.bench != null)
    let paid = play(pending, 'task', pending.bench.task.answer)
    if (hit) {
      const posted = render(paid)
      assert.match(posted, /第 2 段，共 2 段｜本段 88 分钟/)
      assert.match(posted, /复核单退回，返工多留 55 分钟/)
      assert.ok(paid.bench != null)
      paid = play(paid, 'task', paid.bench.task.answer)
    }
    assert.equal(paid.bench, null)
    assert.equal(paid.t - handoff.t, (hit ? 175 : 120) * 60)
    assert.equal(paid.workMinutes - handoff.workMinutes, hit ? 175 : 120)
    assert.equal(required(paid.punches.at(-1)).gross, (hit ? offer.bad : offer.good).gross)
  }
  assert.equal(headers[0], headers[1])
}
const other = [
  { job: 'drive', zone: z },
  { job: 'local', zone: z },
  { academy: true, episode: 1, zone: z },
] as const
for (const p of other)
  assert.deepEqual(T.record({ ...s, punches: [...punches, { ...punches[0], ...p }] }, z), T.record(s, z))
let tickets = 0
for (const loc of W.zones.keys())
  for (const ticket of Dispatch.offers({ ...s, loc })) {
    const record = T.record(s, ticket.zone)
    assert.equal(ticket.net, Math.max(1, ticket.gross - ticket.fee + record.bonusPay - record.supplies))
    if (record.supplies) tickets++
  }
assert(tickets > 0)
const entitled = structuredClone(s)
entitled.subs.jobs = { tier: 3, until: s.t + W.D }
const ads = W.intel(entitled, 'jobs').filter((v) => v.go?.startsWith('nav:trade:') && v.value)
assert(ads.length > 0)
for (const v of ads) {
  assert.ok(v.go != null)
  const id = Number(v.go.split(':')[2]),
    route = W.road(entitled, z, id),
    offer = T.record(entitled, id)
  const net =
    required(Dispatch.published(entitled, id)).market.price +
    offer.bonusPay -
    offer.supplies -
    (route.energy?.total ?? route.fee)
  assert.equal(v.value, '约 ¥' + net)
}
console.log('Signed tool shift, prior saves, task completion, 24-zone quotes, agency and map totals agree.')
