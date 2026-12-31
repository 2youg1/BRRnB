'use strict'
const { runtime } = require('./game.ts')
const { Admission, Streetside } = runtime
const { through } = require('./follow-route.ts').default
const assert = require('node:assert/strict')
const { W } = runtime
const { AskDesk, Answers, AIAccount } = runtime
const copy = (s) => JSON.parse(JSON.stringify(s))
function step(s, ...args) {
  const before = copy(s)
  const r = W.step(s, ...args)
  assert.equal(r.error, undefined, JSON.stringify([args, r.error]))
  assert.deepEqual(copy(s), before)
  assert.ok(W.validSave(copy(r.s)))
  assert.deepEqual(copy(W.restore(copy(r.s))), copy(r.s))
  return r.s
}
function reject(s, ...args) {
  const before = copy(s)
  const r = W.step(s, ...args)
  assert.ok(r.error)
  assert.doesNotMatch(r.error, /undefined|Cannot read|not a function/)
  assert.equal(r.s, s)
  assert.deepEqual(copy(s), before)
}
function exchange(s, k, text, id = '') {
  const before = copy(s)
  const thread = s.chats?.[k] || []
  const message = Answers.answer(s, k, id, text, thread)
  const cost = AIAccount.quote(s, k, message.chat)
  assert.deepEqual(AskDesk.preview(s, k, { text, id }), cost)
  assert.deepEqual(s, before)
  const state = step(s, 'ask', k, { id, text })
  assert.equal(state.t - s.t, cost.minutes * 60)
  assert.ok(s.p.charge - state.p.charge >= cost.energy)
  assert.equal(state.l.cash, s.l.cash)
  assert.equal(state.chats[k].length, Math.min(22, thread.length + 1))
  assert.deepEqual(state.chats[k].at(-1), {
    at: s.t,
    end: state.t,
    id: message.id,
    question: text,
    answer: message.text,
    chat: message.chat,
  })
  assert.deepEqual(state.chats[k].slice(0, -1), thread.slice(-21))
  assert.deepEqual(W.step(copy(s), 'ask', k, { text, id }).s, state)
  return state
}
let entry = W.begin(2030, 'start')
for (const arg of [['opening', 'skip'], ['take', 'tool'], ['leave'], ['opening', 'skip']])
  entry = step(entry, ...arg)
assert.ok(AskDesk.valid(entry))
const firstDay = exchange(entry, 'c', '你是谁？')
assert.match(firstDay.chats.c[0].answer, /CloseSI 的大白龙/)
assert.match(exchange(firstDay, 'c', '你为什么抢我工作？').chats.c.at(-1).answer, /入职/)
assert.equal(firstDay.l.cash, entry.l.cash)
assert.match(AskDesk.view(entry, {}), /13:35:00/)
const emotions = [
  '通知',
  '附近',
  '怎么办',
  '天气',
  '危险',
  '喝水',
  '生病',
  '生气',
  '失落',
  '晚安',
  '难过',
  '好累',
  '欠费',
  '你好',
  '谢谢',
  '笑话',
]
for (const k of ['m', 'c']) {
  const variations = emotions.map((question) => AskDesk.reaction(k, { question }))
  assert.equal(new Set(variations).size, 16)
  for (const look of variations) assert.match(AskDesk.expression(k, look), new RegExp('data-look="' + look + '"'))
}
entry = copy(entry)
delete entry.aiAccount
assert.ok(W.validSave(entry))
assert.match(AskDesk.view(entry, {}, 'nose'), /鼻炎随诊/)
for (const k of ['m', 'c']) {
  const q = AIAccount.status(entry, k)
  const html = AskDesk.contract(entry, k)
  assert.ok(html.includes('¥' + q.price) && html.includes(W.when(entry.t + 30 * W.D)))
  assert.doesNotMatch(html, /5%|概率|随机/)
  assert.equal(html.includes('剩余服务不退'), k === 'm')
  reject(entry, 'ask', k, { text: '你好' })
}
const paid = step(step(entry, 'aiPlan', 'c'), 'aiPlan', 'm')
assert.match(exchange(paid, 'm', '你是谁？').chats.m[0].answer, /Misanthropic 的大小姐/)
assert.match(exchange(paid, 'm', '你也入职北岸精工了？').chats.m[0].answer, /新同事/)
for (const k of [0, null, 'ml', 'toString', '__proto__', ['c']]) reject(paid, 'ask', k, { text: '你好' })
for (const b of [
  null,
  {},
  [],
  { id: 'nope', text: '多少钱' },
  { id: ['d11'], text: '多少钱' },
  { text: 7 },
  { text: false },
  { text: '你好', links: [] },
  { id: '__proto__', text: 'a' },
  { id: 'constructor', text: 'a' },
])
  reject(paid, 'ask', 'm', b)
for (const text of [
  '',
  ' ',
  '\n',
  '语'.repeat(321),
  '<script>',
  '＜img onerror＝1＞',
  'a\u202e选',
  'javascript:',
  'JaVaScRiPt：x',
  'https://site.invalid',
  'a.com',
  'data:text/plain,x',
  '//evil.test',
  'a\0b',
  '\ud800',
])
  reject(paid, 'ask', 'c', { text })
let thread = paid
for (const k of ['m', 'c']) {
  for (const q of ['讲个故事', '后来呢？', '接着说']) thread = exchange(thread, k, q)
  assert.equal(new Set(thread.chats[k].map((q) => q.answer)).size, 3)
}
assert.notEqual(thread.chats.c[0].answer, thread.chats.m[0].answer)
assert.equal(AIAccount.status(thread, 'c').kin, 6)
assert.equal(AIAccount.status(thread, 'm').kin, 6)
assert.ok(W.validSave(thread))
const nose = exchange(paid, 'm', '怎么安排避风路线？', 'nose')
assert.ok(nose.noseNote)
assert.equal(nose.chats.m[0].id, 'nose')
let ask = exchange(paid, 'c', '本地火鸡面多少钱？')
for (const text of ['这份怎么用？', '口味呢？', '营养呢？', '要不要煮？', '能放多久？', '本区多少钱？']) {
  ask = exchange(ask, 'c', text, 'n01')
  assert.equal(ask.chats.c.at(-1).id, 'n01')
}
const html = AskDesk.view(ask, {}, 'n01')
assert.equal((html.match(/data-q="topic:/g) || []).length, 6)
assert.ok(html.includes('本地火鸡面'))
assert.ok(!html.includes('javascript:'))
const escaped = exchange(paid, 'c', '问你 & "你好" \'有人吗\'')
assert.match(AskDesk.view(escaped, {}), /问你 &amp; &quot;你好&quot; &#39;有人吗&#39;/)
let capped = paid
for (let i = 0; i < 24; i++) capped = exchange(capped, 'm', '本区多少钱？ ' + i, 'd06')
assert.equal(capped.chats.m.length, 22)
assert.equal(capped.chats.m[0].question, '本区多少钱？ 2')
assert.match(AskDesk.view(capped, {}, 'd06'), /问津/)
const good = capped.chats.m.at(-1)
for (const chats of [
  null,
  [],
  {},
  false,
  { z: [good] },
  { m: [] },
  { m: [null] },
  { m: Array(23).fill(good) },
  { m: [good, good] },
  ...[
    { at: -1 },
    { end: capped.t + 1 },
    { id: 'fake' },
    { question: '\u2067' },
    { chat: 2 },
    { answer: '<iframe>' },
    { answer: 'https://example.invalid' },
    { answer: 'a'.repeat(641) },
    { links: ['nav:wallet'] },
  ].map((change) => ({ m: [{ ...good, ...change }] })),
]) {
  assert.ok(!AskDesk.valid({ ...capped, chats }))
  assert.ok(!W.validSave({ ...capped, chats }))
}
const low = { ...paid, p: { ...paid.p, charge: 0 } }
assert.match(AskDesk.preview(low, 'c', { text: '讲个故事' }).reason, /电量/)
reject(low, 'ask', 'c', { text: '讲个故事' })
const office = step(step(W.create(2030), 'leave'), 'aiPlan', 'c')
for (const locked of [step(office, 'clockin', 0), step(office, 'travel', 9)]) {
  const reason = AskDesk.preview(locked, 'c', { text: '嗨' }).reason
  assert.match(reason, /到站|交班/)
  reject(locked, 'ask', 'c', { text: '嗨' })
}
const campus = through(step, step(step(W.create(2030), 'leave'), 'travel', 8))
const active = (s) => step(step(step(step(s, 'floor', 4), 'aiPlan', 'c'), 'subscribe', 'fun', 1), 'open', 'fun')
const reading = active(campus)
assert.ok(reading.inside)
const chair = reading.inside.until
const relaxed = step(exchange(reading, 'c', '你好'), 'listen', 'mail')
assert.equal(relaxed.inside.until, chair)
assert.equal(relaxed.indoor[8].study, chair)
const lastMinute = active([180, 180, 30].reduce((s, n) => step(s, 'wait', n), campus))
assert.ok(lastMinute.inside)
const deadline = Streetside.closing(lastMinute)
const street = exchange(lastMinute, 'c', '你好')
assert.ok(lastMinute.t < deadline && deadline <= street.t)
assert.equal(street.inside, null)
assert.ok(street.history.some((row) => row.at === deadline && row.title.startsWith('闭馆')))
for (const [cmd, a] of [
  ['borrow', 'app'],
  ['repay', 'app'],
  ['civic', 'auto'],
  ['grocer', 'online'],
  ['platform', 'takeout'],
  ['platform', 'wait'],
  ['resale', 'contact'],
])
  assert.ok(Admission.indoor(cmd, a))
for (const [cmd, a] of [
  ['borrow', 'counter'],
  ['repay', 'bank'],
  ['civic', 'desk'],
  ['grocer', 'shop'],
  ['platform', 'collect'],
  ['resale', 'buy'],
])
  assert.ok(!Admission.indoor(cmd, a))
const direct = { ...reading, inside: { ...reading.inside, direct: true } }
Admission.prepare(direct, 'ask', 'c')
assert.equal(direct.inside, null)
const atClinic = { ...paid, loc: 3 }
const before = exchange(atClinic, 'c', '我有三高吗？')
assert.match(before.chats.c.at(-1).answer, /没有检查单/)
assert.ok(!before.noseNote)
assert.match(AskDesk.view(before, {}), /data-go="nav:checkup"/)
let measured = step(before, 'checkup', 'take')
while (measured.outpatientShift)
  measured = step(measured, ...require('./outpatient-service.ts').command(measured))
const paper = measured.clinic.reports[0]
const known = exchange(measured, 'c', '上次血糖是多少？')
assert.ok(known.chats.c.at(-1).answer.includes(paper.glucose.toFixed(1) + ' mmol/L'))
assert.ok(known.chats.c.at(-1).answer.includes(W.when(paper.t)))
assert.ok(!known.noseNote)
const desk = exchange(known, 'c', '问诊挂号多少钱？')
for (const zone of [9, 3]) assert.ok(AskDesk.view(desk, {}).includes('nav:area:' + zone))
const rest = exchange(desk, 'c', '怎么设闹钟？')
assert.match(rest.chats.c.at(-1).answer, /自然醒/)
assert.ok(AskDesk.view(rest, {}).includes('nav:rest'))
console.log(
  'AskDesk passed · both subscriptions, deterministic messages, six questions, bounded plain transcripts, locked states and restored saves'
)
