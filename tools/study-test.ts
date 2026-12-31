import { required } from './service.ts'
import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import { visit } from './study-service.ts'
import { jsonCopy as clone } from './service.ts'
import { rawStep } from './service.ts'
import type { WorldState as State, WorldCommand as Command } from '../src/core'
const { Places } = runtime
const { W, Slot } = runtime
const { Ledger, Library, Study: R, Venues, Shangnanze } = runtime
const { H, D } = W
const reload = (s: State, shared = false) => Slot.read(Slot.exportText(s, shared)).state
function ready(loc: number, hour = 10, day = 1, setup?: Parameters<typeof W.create>[3]) {
  const s = W.step(W.create(2030, 'start', false, setup), 'leave').s
  const t = (day - 1) * D + hour * H
  Object.assign(s, { t, loc, lastMeal: t, lastRest: t, schedule: [] })
  assert.ok(W.validSave(s))
  return s
}
function step(s: State, ...args: Command) {
  const before = structuredClone(s)
  const r = W.step(s, ...args)
  const label = JSON.stringify(args) + ' ' + (r.error || '')
  assert.equal(r.error, undefined, label)
  assert.deepEqual(before, s)
  assert.ok(W.validSave(r.s), label)
  const round = reload(r.s)
  assert.deepEqual(round, clone(r.s), label)
  assert.deepEqual(clone(W.step(required(reload(s)), ...args).s), round, label)
  return round
}
function refuse(s: State, ...args: unknown[]) {
  const before = structuredClone(s)
  const r = rawStep(s, ...args)
  assert.ok(r.error, JSON.stringify(args))
  assert.doesNotMatch(r.error, /undefined|cannot read|not a function/i)
  assert.deepEqual(r.events, [])
  assert.equal(r.s, s)
  assert.deepEqual(s, before)
  return r.error
}
const doStudy = (s: State, ...cmds: string[]) =>
  cmds.reduce((t, cmd) => {
    const [action, arg] = cmd.split(':')
    return arg === undefined ? step(t, 'study', action) : step(t, 'study', action, arg)
  }, s)
const deny = (s: State, cmd: string) => refuse(s, 'study', ...cmd.split(':'))
const invalid = (s: State, mutate: (state: State) => void) => {
  const bad = clone(s)
  mutate(bad)
  assert.equal(reload(bad), null)
}
function floor() {
  const start = ready(8)
  const hall = step(start, 'floor', 4)
  const old = { ...hall, pages: { k13: hall.t - 60 } }
  assert.equal(required(Library.reference(required(reload(old)), 'k13')).go, 'nav:leaf:k13')
  assert.equal(required(Library.reference(required(reload(old, true)), 'k15')).go, 'nav:hub:8:4')
  deny(start, 'index:k15')
  deny(old, 'index:k13')
  deny(old, 'index:t00')
  deny(old, 'index:__proto__')
  refuse(old, 'read', 'k15')
  const index = doStudy(old, 'index:k15')
  assert.equal(Venues.active(index), 'study')
  for (const cmd of [
    'stack:0',
    'stack:03',
    'pull:k15',
    'turn',
    'clip',
    'reverse',
    'choose:2',
    'write',
    'index:k13',
  ])
    deny(index, cmd)
  for (const cmd of [
    ['wait', 30],
    ['travel', 2],
    ['floor', 2],
    ['ask', 'c', { text: '书' }],
    ['post', 'pick', 'mail'],
    ['mark', 'site0-8'],
  ])
    refuse(index, ...cmd)
  invalid(index, (s) => Reflect.set(required(s.studyShift), 'id', 'k13'))
  invalid(index, (s) => Reflect.set(required(s.studyShift), 'stage', 'turn'))
  invalid(index, (s) => (s.loc = 2))
  invalid(index, (s) => Reflect.set(required(s.studyShift), 'at', required(s.studyShift).at - 1))
  const near = doStudy(index, 'stack:2')
  deny(near, 'pull:k14')
  const cover = doStudy(near, 'pull:k15')
  deny(cover, 'pull:k15')
  assert.deepEqual(doStudy(cover, 'leave'), old)
  const slip = doStudy(cover, 'turn')
  assert.equal(slip.t, old.t + H)
  assert.equal(slip.breakDay, undefined)
  assert.deepEqual(slip.pages, old.pages)
  assert.ok(slip.inside != null)
  assert.ok(hall.inside != null)
  assert.equal(slip.inside.until, hall.inside.until)
  assert.equal(required(Library.reference(slip, 'k15')).go, 'nav:hub:8:4')
  deny(slip, 'turn')
  deny(slip, 'write')
  deny(slip, 'reverse')
  invalid(slip, (s) => Reflect.set(required(s.studyShift), 'slot', 1))
  invalid(slip, (s) => (required(s.studyNotes)[0].floor = 0))
  invalid(slip, (s) => (required(s.studyNotes)[0].stage = 'bound'))
  invalid(slip, (s) => required(s.studyNotes)[0].at--)
  invalid(slip, (s) => (required(s.studyNotes)[0].id = 'j01'))
  invalid(slip, (s) => required(s.studyNotes).push(required(s.studyNotes)[0]))
  const face = doStudy(slip, 'clip')
  deny(face, 'clip')
  const put = doStudy(face, 'leave')
  deny(put, 'index:k15')
  const resumed = doStudy(required(reload(put, true)), 'resume:0', 'reverse')
  const q = R.puzzle(resumed)
  deny(resumed, 'choose:' + ((q.answer + 1) % 3))
  const written = doStudy(resumed, 'choose:' + q.answer, 'write')
  deny(written, 'write')
  deny(written, 'turn')
  assert.ok(written.pages != null)
  assert.equal(written.pages.k15, slip.t)
  assert.equal(written.pages.k13, old.pages.k13)
  assert.deepEqual(written.l, slip.l)
  assert.deepEqual(written.parking, slip.parking)
  assert.deepEqual(R.exit(written, 'map'), ['area:0', 'building:0:5'])
  const home = doStudy(written, 'leave')
  deny(home, 'resume:0')
  deny(home, 'index:k15')
  const visit2 = visit(home, step, 't01')
  assert.match(deny(visit2, 'index:t02'), /余 15 分钟/)
  const edge = { ...old, inside: { ...required(old.inside), until: old.t + H } }
  assert.match(deny({ ...edge, inside: { ...edge.inside, until: old.t + H - 1 } }, 'index:k15'), /余 59 分钟/)
  const exact = visit(edge, step, 'k15')
  assert.equal(exact.inside, null)
  assert.ok(exact.pages != null)
  assert.equal(exact.pages.k15, edge.t + H)
  const noon = step(ready(8, 12), 'floor', 2)
  assert.match(deny(noon, 'index:k15'), /满座|咨询/)
  const unpaid = ready(8, 10, 29)
  assert.match(deny(unpaid, 'index:j06'), /欠缴/)
  assert.match(refuse(unpaid, 'floor', 4), /欠缴/)
}
function street() {
  const places = Shangnanze.roles.flatMap((v, z) => (v.includes('read') ? [z] : []))
  assert.equal(places.length, 11)
  for (const z of places) {
    const s = ready(z, z === 0 ? 18 : 10)
    const q = R.plan(s)
    const site = R.site(z)
    assert.equal(required(Venues.site(z, site)).id, 'study')
    assert.equal(required(Places.get('site' + site + '-' + z)).go, 'nav:study')
    assert.equal(new Set(R.picks(s)).size, 3)
    refuse(s, 'visit', z, site)
    const id = R.picks(s)[0]
    for (const t of [required(q).start * H - 1, required(q).finish * H]) deny({ ...s, t }, 'index:' + id)
    deny({ ...s, loaded: true }, 'index:' + id)
    for (const pick of R.picks(s)) {
      const v = visit(s, step, pick)
      assert.ok(q != null)
      assert.equal(v.t, s.t + q.min * 60)
      assert.equal(v.l.cash, s.l.cash - q.fee * 100)
      assert.equal(v.breakDay, W.day(s))
      assert.equal(v.warmUntil, v.t + H)
      assert.equal(v.pages, undefined)
      assert.ok(v.studyNotes != null)
      assert.equal(v.studyNotes.length, 1)
      assert.equal(v.studyNotes[0].stage, 'bound')
      assert.equal(v.workMinutes, s.workMinutes)
      assert.match(deny(v, 'index:' + id), /用掉/)
      const route = R.route(v.studyNotes[0])
      assert.equal(Shangnanze.roles[route.z][route.i], 'read')
      assert.notEqual(route.z, z)
      if (required(q).fee) {
        assert.equal(v.l.entries.filter((e) => e.label === required(q).name && e.amount === -800).length, 1)
        invalid(v, (d) => (required(d.studyNotes)[0].zone = z === 0 ? 2 : 0))
      }
    }
  }
}
function boundaries() {
  const at = ready(2, 10, 1, { savings: 8, months: 0 })
  const cover = doStudy(at, 'index:j02', 'stack:0', 'pull:j02')
  const short = clone(cover)
  assert.ok(Ledger.post(short.l, 'fare', '零钱', -1, short.t, -1, 'paper'))
  assert.ok(reload(short))
  assert.match(deny(short, 'turn'), /余额不足/)
  const off = clone(cover)
  off.phoneOff = true
  off.p.charge = 0
  const paid = doStudy(off, 'turn')
  assert.equal(paid.l.cash, 0)
  assert.equal(required(paid.l.entries.at(-1)).channel, 'paper')
  const cashless = clone(off)
  assert.ok(Ledger.post(cashless.l, 'deposit', '存入现钞', 0, cashless.t, -800, 'card'))
  assert.match(deny(cashless, 'turn'), /码没亮|手机|电量/)
  const weak = clone(cover)
  weak.empty = 47
  Object.assign(required(weak.metabolism), { bank: -2400, kcalTrend: 500, delta: -7.7 })
  const lost = doStudy(weak, 'turn')
  assert.equal(lost.t, 11 * H)
  assert.equal(lost.ending, 'hunger')
  assert.equal(lost.l.cash, 0)
  assert.equal(lost.studyNotes, undefined)
  assert.equal(lost.studyShift, undefined)
  assert.equal(lost.breakDay, undefined)
  const day1 = doStudy(ready(0, 20), 'index:j01', 'stack:0', 'pull:j01', 'turn', 'clip', 'leave')
  const day2 = step(day1, 'wait', 180)
  assert.equal(W.day(day2), 2)
  const ready2 = doStudy(day2, 'resume:0', 'reverse')
  const done = doStudy(ready2, 'choose:' + R.puzzle(ready2).answer, 'write', 'leave')
  assert.equal(done.t, day2.t)
  assert.deepEqual(done.l, day2.l)
  assert.equal(done.breakDay, 1)
  const last = ready(0, 20, 100)
  const final = visit(last, step)
  assert.equal(W.day(final), 100)
  const end = step(final, 'wait', 180)
  assert.equal(end.mode, 'end')
  assert.equal(end.t, W.end)
  deny(end, 'index:j01')
}
function index() {
  const s = ready(8)
  for (const a of Library.articles) {
    const stacks = R.racks(a.id)
    assert.equal(stacks.length, 3)
    assert.equal(stacks.flat().filter((id) => id === a.id).length, 1)
    assert.ok(stacks.flat().every(R.title))
    const q = R.puzzle(s, { id: a.id, at: s.t, zone: 8, floor: 0, stage: 'slip' })
    assert.equal(new Set(q.options).size, 3)
    assert.ok(q.options.every((x) => x?.trim().length))
    if (q.question === '接着是哪一句？')
      assert.ok(a.text.includes(q.first + q.second + q.options[q.answer]), a.id)
  }
}
floor()
street()
boundaries()
index()
console.log('375 篇馆藏、11 处阅览台、续抄、错架、分币、停机、读档、闭馆与百日末通过')
