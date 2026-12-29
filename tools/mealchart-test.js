'use strict'
const { dine } = require('./play-service.js')
const assert = require('node:assert/strict')
for (const name of ['power', 'cargo', 'ledger', 'incidents', 'world', 'answers', 'aisle', 'mealchart'])
  require('../game/' + name + '.js')
const { Answers, MealChart, Metabolism: M, Provisions: P, W, Winter, Grocer, Kitchen } = globalThis
const base = (tier = 0) => {
  const s = W.step(W.create(2030), 'leave').s
  s.loc = 8
  if (tier) s.subs.body = { tier, until: s.t + 7 * W.D }
  return s
}
const ask = (s, q, id = '', history = []) => {
  const r = Answers.answer(s, 'm', id, q, history)
  assert.ok(!r.chat && r.text && r.text.length < 240, q + ' ' + r.text)
  assert.doesNotMatch(r.text, /NaN|undefined|Infinity|[<>]/, q)
  return r
}
const count = (html, pattern) => (html.match(pattern) || []).length
const render = (s, tier) => MealChart.view(s, { row: () => '<div>未连接</div>' }, tier)
for (let tier = 0; tier <= 3; tier++) {
  const s = base(tier),
    old = structuredClone(s)
  const html = render(s, 3)
  assert.equal(count(html, /class="mc-key"/g), tier >= 2 ? 11 : 0)
  assert.equal(count(html, /data-mc="key:/g), tier === 3 ? 11 : 0)
  assert.equal(count(html, /class="mc-advice"/g), Number(tier === 3))
  assert.equal(count(html, /class="mc-journal"/g), Number(tier === 1))
  for (const name of ['游离糖', '饱和脂肪', '总水分', '含食物水分', '营养估算'])
    assert.equal(html.includes(name), tier >= 2, name)
  if (tier >= 2) assert.match(html, /满意度 暂无记录/)
  if (tier === 3) assert.doesNotMatch(render(s, 2), /data-mc=|下一餐/)
  assert.deepEqual(s, old)
}
{
  const run = (s, ...args) => {
    const action = W.step(s, ...args)
    assert.equal(action.error, undefined, args.join(' '))
    assert.ok(W.validSave(action.s))
    return action.s
  }
  let pro = dine(base(2))
  assert.equal(pro.readings.length, 0)
  assert.doesNotMatch(render(pro, 3), /热汤面/)
  assert.match(render(pro, 3), /手记/)
  pro = run(pro, 'record')
  assert.match(render(pro, 2), /热汤面/)
  P.receive(pro, P.item('v10'), 1)
  pro = run(run(pro, 'wait', 180), 'ration', 'v10', 'eat')
  assert.match(render(pro, 2), /热汤面/)
  assert.doesNotMatch(render(pro, 2), /黑糖珍珠奶茶/)
  assert.ok(render(pro, 2).includes('游离糖 ' + M.chart(pro).at(-1).freeSugar + ' g'))
  const ultra = run(pro, 'subscribe', 'body', 3)
  assert.match(render(ultra, 3), /热汤面[\s\S]*黑糖珍珠奶茶/)
  assert.doesNotMatch(render(ultra, 2), /黑糖珍珠奶茶/)
  assert.equal(ultra.readings.length, 1)
  for (let i = 0; i < 4; i++) pro = run(pro, 'wait', 180)
  assert.equal(W.day(pro), 2)
  assert.doesNotMatch(render(pro, 2), /热汤面|黑糖珍珠奶茶/)
  assert.match(render(pro, 1), /热汤面/)
  assert.doesNotMatch(render(pro, 1), /黑糖珍珠奶茶/)
  let s = run(W.create(2030, 'easy'), 'leave')
  s = run(s, 'subscribe', 'body', 3)
  s = run(s, 'aiPlan', 'c')
  for (const id of ['v10', 'v03', 'f32']) P.receive(s, P.item(id), 1)
  const row = () => M.chart(s).at(-1)
  s = run(s, 'ration', 'v03', 'eat')
  assert.equal(row().tasted, 0)
  assert.equal(row().water, 500)
  assert.match(render(s, 3), /满意度 暂无记录/)
  s = run(s, 'ration', 'v10', 'eat')
  const rating = row().taste
  assert.ok(rating > 0)
  assert.equal(row().tasted, 1)
  const paused = W.step(s, 'ration', 'f32', 'eat')
  assert.match(paused.error, /缓一阵/)
  assert.deepEqual(paused.s, s)
  assert.equal(row().portions, 2)
  s = run(s, 'wait', 30)
  s = run(s, 'ration', 'f32', 'eat')
  assert.equal(row().portions, 3)
  assert.equal(row().tasted, 1)
  assert.equal(row().taste, rating)
  assert.equal(row().water, 500 + P.item('v10').nutrients.water + P.powderWater(P.item('f32')))
  assert.equal(row().freeSugar, P.item('v10').nutrients.freeSugar)
  assert.match(render(s, 3), /满意度 很喜欢/)
  assert.doesNotMatch(render(s, 3), /满意度 [0-9]|\d+ \/ 100/)
  const legacy = structuredClone(s)
  const day = legacy.metabolism.days.at(-1)
  delete day.tasted
  day.taste = day.portions * 42
  assert.match(render(legacy, 3), /满意度 不合口/)
  assert.doesNotMatch(render(legacy, 3), /满意度 [0-9]|42 分/)
  for (const [text, pattern] of [
    ['红豆面包的游离糖和总糖是多少？', /游离糖 16 克.*没有单列/],
    ['三顿咖喱换肉会腻吗？', /咖喱.*米饭/],
    ['火鸡面冲泡后的总水分？', /总水分 155 mL.*含加水 145 mL/],
    ['今天喝了多少水？', /总水分 1159 mL.*含食物/],
    ['今天摄入多少游离糖？', /游离糖 46 克/],
    ['今天摄入多少热量？', /562 千卡/],
  ]) {
    s = run(s, 'ask', 'c', { text })
    assert.match(s.chats.c.at(-1).answer, pattern)
  }
}
{
  const s = base(3)
  const old = globalThis.Metabolism
  const note = '咖喱换了肉，入口还是熟悉的味道。'
  const rows = Array.from({ length: 7 }, (_, i) => ({
    ...M.chart(s).at(-1),
    day: i + 1,
    freeSugar: i === 2 ? undefined : i * 1.5,
    saturatedFat: 12.3,
    water: 2080,
    portions: 1,
    labels: ['本地火鸡面'],
  }))
  s.t += 6 * W.D
  globalThis.Metabolism = { ...old, chart: () => rows, advice: () => note, guidance: () => note }
  try {
    const html = render(s, 3)
    assert.equal(count(html, /data-mc="day:/g), 7)
    assert.equal(count(html, /咖喱换了肉/g), 1)
    assert.match(html, /游离糖 9 g/)
    assert.match(html, /饱和脂肪 12.3 g/)
    assert.match(html, /总水分 2,080 mL/)
    assert.match(html, /本地火鸡面/)
    assert.doesNotMatch(html, /NaN|undefined|Infinity/)
    assert.match(ask(s, '我吃腻了，下顿配什么？').text, /咖喱换了肉/)
    assert.doesNotMatch(ask(base(2), '下顿配什么？').text, /咖喱换了肉/)
    assert.match(ask(base(), '咖喱饭换肉会腻吗？').text, /咖喱.*米饭/)
    assert.match(ask(base(), '吃腻了为什么心情差？').text, /满足感/)
  } finally {
    globalThis.Metabolism = old
  }
}
const assertFacts = (text, n, water) => {
  for (const label of [
    '按配方估算',
    n.kcal + ' 千卡',
    '碳水 ' + n.carbs + ' 克',
    '游离糖 ' + Math.round(n.freeSugar * 10) / 10 + ' 克',
    '饱和脂肪 ' + Math.round(n.saturatedFat * 10) / 10 + ' 克',
    '总水分 ' + Math.round(water) + ' mL',
    '维 C ' + n.vitamin + ' 毫克',
  ])
    assert.ok(text.includes(label), label + ' in ' + text)
}
const edible = P.all.filter((x) => x.nutrients)
{
  const s = base(2),
    old = structuredClone(s)
  for (const x of edible) {
    const r = ask(s, x.name + '的营养成分')
    assert.equal(r.id, x.id, x.name)
    assert.ok(r.text.includes(x.name))
    assertFacts(r.text, x.nutrients, x.nutrients.water + P.powderWater(x))
  }
  assert.ok(M.menu.includes('红豆面包'))
  for (const name of M.menu) {
    const n = M.profile(name)
    const r = ask(s, name + '的营养成分')
    assert.ok(r.text.includes(name))
    assertFacts(r.text, n, n.water)
  }
  assert.deepEqual(s, old)
}
{
  const s = base()
  for (const q of ['红豆面包热量', '火鸡面多少盐', '全脂牛奶总糖', '挂面和鸡蛋一起煮多少热量']) {
    const r = ask(s, q)
    assert.match(r.text, /知身 Pro/)
    assert.doesNotMatch(r.text, /千卡|毫克|总水分/)
  }
  s.subs.shop = { tier: 2, until: s.t + W.D }
  const listed = edible.find((x) => Grocer.quote(s, 'online', x.id))
  const unavailable = edible.find((x) => !Grocer.quote(s, 'online', x.id))
  assert.match(ask(s, listed.name + '的营养').text, /千卡/)
  assert.doesNotMatch(ask(s, '今天摄入了多少千卡？', listed.id).text, /千卡/)
  assert.doesNotMatch(ask(s, listed.name + '和' + unavailable.name + '的营养').text, /千卡/)
  assert.doesNotMatch(ask(s, '红豆面包营养').text, /千卡/)
  s.subs.shop.until = s.t
  assert.doesNotMatch(ask(s, listed.name + '的营养').text, /千卡/)
}
{
  const s = base(3),
    old = structuredClone(s)
  for (const [q, mode, ids] of [
    ['本地火鸡面热水冲泡后的营养', 'tap', ['n01']],
    ['奶粉冲泡后的营养和加水量', 'tap', ['v47']],
    ['挂面和鸡蛋一起煮的营养和热量', 'bench', ['f97', 'f37']],
    ['胡萝卜和豆干小炒营养成分', 'pan', ['f17', 'f14']],
  ]) {
    const p = Kitchen.plan(s, mode, ids).entry
    const t = ask(s, q).text
    assertFacts(t, p.nutrients, p.nutrients.water + p.water)
    if (p.water) assert.ok(t.includes('含加水 ' + p.water + ' mL'))
    else assert.doesNotMatch(t, /含加水/)
  }
  assert.match(
    ask(s, '两包火鸡面一共多少千卡？').text,
    new RegExp('× 2.*' + 2 * P.item('n01').nutrients.kcal + ' 千卡')
  )
  assert.match(ask(s, '火鸡面和进口火鸡面一起煮多少热量').text, /一包面/)
  assert.doesNotMatch(ask(s, '鸡蛋的维生素C含量').text, /泡腾片/)
  assert.match(ask(s, '全脂牛奶总糖').text, /游离糖 0 克.*总糖和添加糖没有单列/)
  assert.match(ask(s, '大瓶水一杯有多少毫升').text, /总水分 500 mL/)
  assert.match(ask(s, '两杯大瓶水一共多少毫升').text, /总水分 1000 mL/)
  assert.match(ask(s, '两瓶大瓶水一共多少毫升').text, /总水分 3000 mL/)
  assert.match(ask(s, '0瓶大瓶水一共多少毫升').text, /份数是零/)
  assert.doesNotMatch(ask(s, '大瓶水一杯有多少毫升').text, /碳水|饱和脂肪|游离糖|蛋白质/)
  assert.match(ask(s, '奶粉冲泡要多少水').text, /总水分 260 mL（含加水 260 mL）/)
  assert.match(ask(s, '胡萝卜和豆干小炒热量').text, /237 千卡/)
  assert.match(ask(s, '挂面和鸡蛋一起煮多少热量').text, /525 千卡.*含加水 190 mL/)
  assert.match(ask(s, '大瓶水整瓶有多少毫升').text, /总水分 1500 mL.*500 mL/)
  assert.match(ask(s, '一包蛋白粉加水后总水分').text, /总水分 240 mL（含加水 240 mL）/)
  assert.match(ask(s, '游离糖是什么').text, /果汁.*整果.*淀粉/)
  const history = [{ id: 'f97', question: '挂面和鸡蛋多少钱？', answer: '两样。', chat: false }]
  assert.match(ask(s, '刚才那两样一起煮完热量呢？', '', history).text, /鸡蛋.*挂面/)
  assert.deepEqual(s, old)
}
for (const kind of ['hotel', 'berth']) {
  const s = base()
  if (kind === 'berth') s.berth = { zone: s.loc, ready: s.t, paid: Winter.status(s).price, at: s.t }
  const q = Winter.quote(s, kind, 0, s.loc)
  assert.ok(q.open && !q.covered && q.fee)
  const a = ask(s, kind === 'hotel' ? '这边的公寓怎么收费？' : '集体宿舍怎么收费？').text
  assert.ok(a.includes(q.name) && a.includes('24 小时 ¥' + q.fee) && a.includes(W.when(q.until)), a)
  assert.doesNotMatch(a, /每晚|住一晚/)
  const rent = (kind === 'berth' ? require('./shelter-service.js') : require('./hotel-service.js')).play(
    s,
    'winter',
    'rent',
    kind
  )
  assert.equal(rent.error, undefined)
  const paid = rent.s
  assert.equal(Winter.held(paid).until, q.until)
  paid.loc = 5
  paid.t = q.until - 1
  const held = ask(paid, '什么时候退房？').text
  assert.ok(held.includes(q.name) && held.includes(W.when(q.until)))
  assert.match(held, /已付到/)
  assert.doesNotMatch(held, /¥/)
  paid.t = q.until
  assert.doesNotMatch(ask(paid, '酒店房费').text, /已付到/)
}
console.log(
  'Diet chart, app tiers, kitchen, daily room rates and food estimates passed',
  edible.length,
  'products and',
  M.menu.length,
  'meals'
)
