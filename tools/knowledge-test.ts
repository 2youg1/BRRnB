import { required } from './service.ts'
import { rawStep } from './service.ts'
import { runtime } from './game.ts'
import { through } from './follow-route.ts'
import assert from 'node:assert/strict'
import * as useTransitService from './transit-service.ts'
import * as useStudyService from './study-service.ts'
import type { WorldState as State } from '../src/core'
import type { WorldCommand as Command } from '../src/core'
import './season-bot.ts'
const { W, WorldSeed, Answers, AskDesk, Library, Slot } = runtime
function step(s: State, ...args: Command) {
  const r = args[0] === 'walk' ? useTransitService.play(s, ...args) : W.step(s, ...args)
  assert.equal(
    r.error,
    undefined,
    args.map((v) => (typeof v === 'object' ? JSON.stringify(v) : v)).join('/') + ' ' + r.error
  )
  assert.ok(W.validSave(r.s), args.map((v) => (typeof v === 'object' ? JSON.stringify(v) : v)).join('/'))
  return r.s
}
function refuse(s: State, error: RegExp, ...args: unknown[]) {
  const before = JSON.stringify(s)
  const r = rawStep(s, ...args)
  assert.match(required(r.error), error)
  assert.equal(JSON.stringify(r.s), before)
}
function start(seed: State['seed']) {
  return step(step(step(W.begin(seed), 'opening', 'skip'), 'leave'), 'opening', 'skip')
}
function walk(n: number) {
  const initial = start(WorldSeed.parse('路口' + n))
  const s = step(initial, 'walk', 'porch')
  assert.equal(s.t, initial.t + 25 * 60)
  assert.equal(s.walked, 1)
  const event = required(s.history.at(-1))
  assert.equal(event.at, s.t)
  assert.match(event.title, /出门走走.*交班廊/)
  assert.equal(Library.model(s, true).count, 0)
  refuse(s, /已经/, 'walk', 'porch')
  return event.text
}
const encounters = [2, 5, 14].map(walk)
assert.equal(walk(2), encounters[0])
assert.equal(new Set(encounters).size, 3)
assert.match(encounters[0], /灰线/)
assert.match(encounters[2], /暖贴/)

const initial = start(2030)
delete initial.aiAccount
assert.ok(W.validSave(initial))
const question = { text: '车窗为什么会起雾？' }
function subscribe(k: 'm' | 'c', fee: number) {
  refuse(initial, /订阅/, 'ask', k, question)
  const paid = step(initial, 'aiPlan', k)
  assert.equal(initial.l.cash - paid.l.cash, fee)
  assert.equal(initial.p.charge - paid.p.charge, 19)
  assert.equal(required(required(paid.aiAccount)[k]).uses, 0)
  assert.equal(paid.chats, undefined)
  const asked = step(paid, 'ask', k, question)
  const minutes = (asked.t - paid.t) / 60
  assert.ok([3, 4, 5].includes(minutes))
  assert.equal(paid.p.charge - asked.p.charge, 8 + 3 * minutes + minutes / 4)
  assert.equal(asked.l.cash, paid.l.cash)
  assert.equal(required(required(asked.aiAccount)[k]).uses, 1)
  assert.match(required(required(asked.chats)[k])[0].answer, /水汽/)
  assert.equal(Library.model(asked, true).count, 0)
  return asked
}
subscribe('m', 15900)
const asked = subscribe('c', 19900)
const paper = (s: State) => Library.page(s, 'k15', { row: () => '', note: (v) => v })
assert.match(paper(asked), /先借/)
refuse(asked, /西山图书馆/, 'read', 'k15')
function visit(s: State) {
  const arrival = through(step, step(s, 'travel', 8))
  assert.equal(arrival.loc, 8)
  const hall = step(arrival, 'floor', 4, 'lift')
  assert.equal(required(hall.inside).floor, 4)
  return hall
}
const free = useStudyService.visit(visit(initial), step, 'k15')
assert.equal(required(AskDesk.sources(free, 'glass').note).go, 'nav:leaf:k15')
refuse(free, /订阅/, 'ask', 'c', question)
const hall = visit(asked)
const read = useStudyService.visit(hall, step, 'k15')
assert.equal(read.t - hall.t, 3600)
assert.equal(read.l.cash, hall.l.cash)
assert.equal(required(read.pages).k15, read.t)
refuse(read, /已经/, 'read', 'k15')
const home = through(step, step(read, 'travel', 0))
assert.equal(home.loc, 0)
const backup = Slot.read(Slot.exportText(home)).state
const copy = Slot.exportText(home, true)
assert.ok(!copy.includes(question.text))
const shared = required(Slot.read(copy).state)
assert.deepEqual(required(backup).chats, read.chats)
assert.equal(shared.chats, undefined)
assert.deepEqual(shared.aiAccount, home.aiAccount)
assert.deepEqual(shared.pages, read.pages)
assert.equal(Library.model(shared, true).rows[0].id, 'k15')
shared.p.charge = 0
assert.ok(W.validSave(shared))
assert.equal(AskDesk.sources(shared, 'glass').ask, null)
refuse(shared, /电量/, 'ask', 'c', question)
assert.match(paper(shared), /玻璃上的鱼/)
const restarted = start(shared.seed)
assert.equal(Library.model(restarted, true).count, 0)
assert.equal(step(restarted, 'ask', 'c', question).l.cash, restarted.l.cash)

let log = asked
for (const [topic, text, id, expected] of [
  ['glass', question.text, 'k15', /水汽/],
  ['air', '车里有尾气怎么办？', 'k16', /离车/],
  ['cold', '冻伤和失温有什么区别？', 'k14', /失温/],
  ['clothes', '衣服怎么选？', 't24', /晾干/],
  ['damp', '衣服湿了怎么办？', 't64', /避风/],
  ['warmers', '暖贴能撑过夜吗？', 'k13', /余温/],
  ['bedding', '化纤睡袋和羽绒睡袋怎么选？', 'c40', /羽绒/],
] as const) {
  const before = AskDesk.sources(log, topic)
  assert.equal(before.note, null)
  assert.equal(required(before.ask).go, 'nav:assistant:' + topic)
  const answer = Answers.answer(log, 'c', '', text, required(required(log.chats).c))
  log = step(log, 'ask', 'c', { text })
  assert.match(required(required(required(required(log.chats).c)).at(-1)).answer, expected, topic)
  assert.ok(
    answer.links.some((ref) => ref.title.includes(id.toUpperCase()) && ref.go === 'nav:hub:8:4'),
    id
  )
  assert.equal(Library.model(log, true).count, 0)
  const known = useStudyService.visit(hall, step, id)
  assert.equal(required(AskDesk.sources(known, topic).note).go, 'nav:leaf:' + id)
  const follow = Answers.answer(known, 'c', '', text, required(required(known.chats).c))
  assert.ok(
    follow.links.some((ref) => ref.go === 'nav:leaf:' + id),
    id
  )
}
console.log('Seeded encounters, subscriptions, topic changes, library access and offline shared notes passed')
