import { required, restored as restoreSave, jsonCopy, rawStep } from './service.ts'
import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import * as waterpostService from './waterpost-service.ts'
import type { WorldState as State, WorldCommand as Command } from '../src/core'
const { W } = runtime
const { Places, Answers, AskDesk, Kitbag, Provisions, Metabolism } = runtime
function step(s: State, ...args: Command) {
  const before = structuredClone(s)
  const r = waterpostService.play(s, ...args)
  assert.ifError(r.error)
  assert.deepEqual(s, before)
  assert.ok(W.validSave(r.s))
  return r.s
}
function reject(s: State, ...args: unknown[]) {
  const before = structuredClone(s)
  const r = rawStep(s, ...args)
  assert.ok(r.error)
  assert.deepEqual(r.s, before)
  assert.deepEqual(s, before)
}
const base = step(step(step(W.create(2030), 'take', 'flask'), 'leave'), 'aiPlan', 'c')
Object.assign(base, { loc: 2, t: 18 * W.H, lastMeal: 0, lastRest: 0, thirst: 87 })
assert.ok(W.validSave(base))
const route = (q: string, s = base) => Places.directions(s, q)
for (const zone of W.zones.keys()) {
  for (const key of ['mart', 'market', 'shop', 'bar', 'site0', 'site1', 'site2', 'site3', 'site4', 'site5']) {
    const place = Places.get(key + '-' + zone)
    if (!place) continue
    const reply = Answers.answer(base, 'c', '', place.name + '怎么走？')
    assert.deepEqual(reply.places, [place.id], place.name)
  }
}
assert.deepEqual(required(route('本区有酒吧吗？')).places, ['bar-2'])
assert.deepEqual(required(route('老城超市')).places, ['mart-2'])
assert.deepEqual(required(route('新湾百货食品馆怎么走')).places, ['mart-3'])
assert.deepEqual(required(route('北岸工业园有酒吧吗？')).places, undefined)
assert.equal(route('附近超市一瓶水多少钱'), null)
for (const q of ['附近超市', '附近酒吧', '找便利店', '找图书馆']) {
  const choices = required(route(q)).places
  assert.ok(choices != null)
  assert.ok(choices.length && required(choices).length <= 3)
  const min = choices.map((id) => W.road(base, base.loc, required(Places.get(id)).zone).min)
  assert.deepEqual(
    min,
    [...min].sort((a, b) => a - b)
  )
}
const question = '楼顶酒吧怎么走？'
assert.match(required(route(question)).text, /新湾中心，开车约/)
assert.match(
  required(
    route(question, {
      ...base,
      parking: { ...required(base.parking), hold: { at: base.t, amount: 100 }, zone: 2 },
    })
  ).text,
  /步行约/
)
assert.match(
  required(
    route(question, { ...base, garage: { ...runtime.Garage.ensure(structuredClone(base)), type: 'none' } })
  ).text,
  /坐公交约/
)
reject(base, 'mark', 'bar-2')
const asked = step(base, 'ask', 'c', { text: '附近有酒吧吗？' })
assert.ok(asked.chats != null)
assert.ok(asked.chats.c != null)
assert.deepEqual(required(asked.chats.c.at(-1)).places, ['bar-2', 'bar-3'])
assert.match(AskDesk.view(asked, {}), /nav:mark:bar-3/)
const marked = step(asked, 'mark', 'bar-3')
assert.deepEqual(marked, { ...asked, waypoint: 'bar-3' })
assert.deepEqual(restoreSave(jsonCopy(marked)).waypoint, 'bar-3')
assert.deepEqual(step(marked, 'mark', ''), asked)
assert.deepEqual(step(marked, 'mark', 'bar-2'), { ...asked, waypoint: 'bar-2' })
for (const id of ['unknown', 'mart-2', null, ['bar-2'], '__proto__']) reject(asked, 'mark', id)
const dark = structuredClone(marked)
dark.p.charge = 0
reject(dark, 'mark', 'bar-2')
assert.ok(!step(dark, 'mark', '').waypoint)
assert.ok(asked.aiAccount != null)
assert.ok(asked.aiAccount.c != null)
reject({ ...asked, t: asked.aiAccount.c.until }, 'mark', 'bar-3')
assert.equal(W.validSave({ ...asked, waypoint: 'bar-999' }), false)
const invalid = structuredClone(asked)
assert.ok(invalid.chats != null)
assert.ok(invalid.chats.c != null)
invalid.chats.c[0].places = ['unknown']
assert.equal(W.validSave(invalid), false)
const shared = structuredClone(marked)
delete shared.chats
assert.ok(W.validSave(shared))
assert.ok(!step(shared, 'mark', '').waypoint)
for (const [id, ml] of [
  ['sip', 275],
  ['water', 330],
  ['v03', 500],
  ['s18', 550],
  ['v02', 560],
] as const) {
  const s = structuredClone(base)
  const ration = Provisions.item(id)
  if (ration) Provisions.receive(s, ration, 1)
  const args: Command = ration ? ['ration', id, 'eat'] : ['care', id]
  const after = step(s, ...args)
  assert.ok(Kitbag.feedback(s, after, args).startsWith('喝了 ' + ml + ' mL，'))
  assert.ok(after.thirst != null)
  assert.ok(s.thirst != null)
  assert.ok(after.thirst < s.thirst)
}
const snack = structuredClone(base)
Provisions.receive(snack, required(Provisions.item('s08')), 1)
const args: Command = ['ration', 's08', 'eat']
const after = step(snack, ...args)
assert.ok(Metabolism.satiety(after) > Metabolism.satiety(snack))
const text = Kitbag.feedback(snack, after, args)
assert.match(text, /肚子|饱/)
assert.doesNotMatch(text, /分|[0-9+-]/)
Provisions.receive(snack, required(Provisions.item('b01')), 1)
const fed = step(snack, 'ration', 'b01', 'eat')
const another = step(fed, ...args)
assert.notEqual(Kitbag.feedback(fed, another, args), text)
assert.equal(Kitbag.feedback(snack, step(snack, 'wait', 30), ['wait', 30]), '')
for (const id of ['f32', 'v41']) {
  const s = structuredClone(base)
  Provisions.receive(s, required(Provisions.item(id)), 1)
  const use: Command = ['ration', id, 'eat']
  assert.equal(Kitbag.feedback(s, step(s, ...use), use), '')
}
console.log('Street directions, saved markers and subjective food and drink feedback passed')
