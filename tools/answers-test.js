'use strict'
const assert = require('node:assert/strict')
for (const p of ['power', 'cargo', 'ledger', 'incidents', 'world', 'answers']) require('../game/' + p + '.js')
const { Answers: A, W, Provisions: I } = globalThis
const seed = W.step(W.create(2030), 'leave')
assert.equal(seed.error, undefined)
const base = () => {
  const s = structuredClone(seed.s)
  s.loc = 5
  s.schedule = []
  s.pressureTable = []
  s.t = 10 * W.H
  return s
}
let checked = 0
const ask = (s, question, id = '', history = [], k = 'm') => {
  const r = A.answer(s, k, id, question, history)
  const tag = JSON.stringify({ k, id, question, text: r.text })
  assert.ok(r.text.length > 0 && r.text.length < 240, tag)
  assert.doesNotMatch(r.text, /undefined|NaN|\[object|Infinity|<|>/, tag)
  assert.equal(typeof r.chat, 'boolean', tag)
  assert.ok(r.id === '' || r.id === 'nose' || I.item(r.id), tag)
  assert.ok(
    r.links.every((v) => v.title && /^nav:[a-z]+(?::[a-z0-9-]+)*$/.test(v.go)),
    tag
  )
  assert.ok(r.suggestions.length <= 3 && r.suggestions.every((x) => x && typeof x === 'string'), tag)
  assert.equal(r.learn, r.id === 'nose' ? 'nose' : undefined, tag)
  checked++
  return r
}
function record(s, question, id = '', history = [], k = 'm') {
  const r = ask(s, question, id, history, k)
  return { at: s.t, id: r.id, chat: r.chat, answer: r.text, question }
}
{
  const s = base(),
    old = structuredClone(s)
  for (const item of I.all) {
    const selected = ask(s, '这是什么？', item.id, [], 'c')
    const named = ask(s, item.name + '多少钱？')
    for (const r of [selected, named]) {
      assert.equal(r.id, item.id, item.name)
      assert.ok(!r.chat && r.text.includes(item.name), item.name + ' → ' + r.text)
    }
  }
  assert.deepEqual(s, old)
}
{
  const s = base()
  for (const [id, q] of [
    ['n01', '你好'],
    ['nose', '讲个笑话吧'],
    ['d11', '今天很孤单'],
    ['d06', '陪我聊聊天气'],
    ['n01', '我有点想家'],
    ['v01', '我累了'],
    ['n01', '给我讲个故事'],
    ['d81', '谢谢'],
  ]) {
    const r = ask(s, q, id)
    assert.ok(r.chat && !r.id, q)
    assert.notEqual(r.text, ask(s, q, id, [], 'c').text)
  }
  for (const k of ['m', 'c']) {
    const h = [record(s, '讲个故事', '', [], k)]
    h.push(record(s, '后来呢？', '', h, k))
    h.push(record(s, '接着说', '', h, k))
    assert.ok(h.every((v) => v.chat))
    assert.equal(new Set(h.map((v) => v.answer)).size, 3)
  }
  const h = [record(s, '进口火鸡面辣不辣？')]
  assert.equal(ask(s, '那能放多久？', '', h).id, 'n02')
  assert.equal(ask(s, '那要煮吗？', 'n01', h).id, 'n01')
  assert.equal(ask(s, '牛奶呢？', 'v01', h).id, 'f30')
  assert.equal(ask(s, '口味呢？', '', [record(s, '给我讲个故事')]).id, '')
  assert.equal(ask(s, '开出租抽多少钱？', 'n01').id, '')
  assert.equal(ask(s, '多少钱？', 'nose', h).learn, 'nose')
  assert.match(ask(s, '两包多少钱？', 'n01').text, /× 2/)
  assert.match(ask(s, '还有几份待提货订单？', 'n01').text, /没有待签收/)
  assert.equal(ask(s, '<script>', '', 'invalid').chat, true)
  assert.equal(ask(s, '这是什么？', '__proto__').id, '')
}
{
  const s = base()
  for (const q of [
    '鼻炎怎么照顾自己？',
    '鼻塞了能不能换路线',
    '我想问问鼻子',
    '避风路线怎么安排',
    '鼻炎看病多少钱？',
    '聊聊鼻炎',
    '鼻炎复诊挂号',
    '鼻炎吃什么药',
  ]) {
    const r = ask(s, q, 'n01')
    assert.equal(r.learn, 'nose', q)
    assert.ok(!r.chat && !r.links.some((v) => v.go === 'nav:nose'))
    assert.match(r.text, /七天/)
    assert.match(r.text, /28 分钟/)
    assert.doesNotMatch(r.text, /药|毫克|第[一二三四五六七八九十\d]+天/)
  }
  const h = [record(s, '鼻炎怎么办')]
  assert.equal(ask(s, '那怎么省钱？', '', h).learn, 'nose')
  assert.equal(ask(s, '这是什么？', 'nose').learn, 'nose')
  s.rhinitis = { burden: 22, consult: s.t + 86400 }
  const old = structuredClone(s)
  const r = ask(s, '鼻塞')
  assert.ok(r.links.some((v) => v.go === 'nav:nose'))
  assert.match(r.text, /复诊单/)
  assert.deepEqual(s, old)
}
{
  const s = base()
  const quote = Grocer.basket(s, 'mart', { d13: 1, d17: 1 })
  assert.ok(!quote.reason)
  const question = '超市电煮锅和储能箱一共多少钱？'
  const text = ask(s, question).text
  assert.ok(text.includes('¥' + quote.total) && text.includes('结账 ' + quote.min + ' 分钟'), text)
  const noodle = Grocer.basket(s, 'shop', { n01: 2 })
  assert.ok(!noodle.reason)
  const double = ask(s, '便利店两包火鸡面多少钱？')
  assert.ok(double.text.includes('× 2') && double.text.includes('¥' + noodle.total))
  const other = ask(s, '便利店火鸡面×2多少钱？')
  assert.equal(other.text, double.text)
  const h = [record(s, question)]
  assert.ok(ask(s, '刚才那一单一共多少钱？', '', h).text.includes('储能箱'))
  assert.match(ask(s, '火鸡面网购报价').text, /订阅/)
  assert.doesNotMatch(ask(s, '火鸡面热量').text, /470/)
  s.subs.body = { tier: 2, until: s.t + W.D }
  assert.ok(ask(s, '火鸡面热量').text.includes(I.item('n01').nutrients.kcal + ' 千卡'))
  s.subs.body.until = s.t
  assert.doesNotMatch(ask(s, '火鸡面热量').text, /470/)
  s.grocer = {
    day: W.day(s),
    sold: {},
    opened: {},
    used: {},
    water: {},
    coupon: { value: 6, threshold: 30, until: s.t + W.D },
  }
  s.l.cash = (quote.total - 6) * 100
  const coupon = ask(s, question).text
  assert.ok(coupon.includes('抵 ¥6') && coupon.includes('¥' + (quote.total - 6)), coupon)
  s.l.cash = 0
  assert.match(ask(s, question).text, /余额不足/)
  assert.match(ask(s, '想找一份便宜饭').text, /没找到/)
  s.t = 23 * W.H
  assert.doesNotMatch(ask(s, question).text, /现在共/)
}
{
  const s = base()
  I.receive(s, I.item('n01'), 2)
  I.receive(s, I.item('f30'), 1)
  I.receive(s, I.item('d06'), 3)
  I.receive(s, I.item('d13'), 1)
  s.pantry.lots.find((v) => v.key === 'n01').until = s.t + 120
  s.grocer = { water: { 5: [[s.t + 3600, 6]] } }
  const old = structuredClone(s)
  assert.match(ask(s, '快过期的东西有哪些？').text, /本地火鸡面/)
  assert.ok(ask(s, '保质期', 'n01').text.includes(W.when(s.t + 120)))
  assert.match(ask(s, '还有几片暖贴？').text, /3 件/)
  assert.match(ask(s, '借热水还差多少？').text, /能接 1 杯/)
  assert.match(ask(s, '电煮锅转卖能卖多少？').text, /净收/)
  assert.match(ask(s, '火鸡面怎么泡？').text, /临期/)
  for (const q of [
    '我有工作吗',
    '二手车怎么买',
    '手机电量',
    '现在停暖怎么办',
    '天气',
    '车上怎么睡',
    '车上做饭要什么工具',
    '我想吃点便宜的',
    '油价',
    '我想当骑手',
    '看看我的食袋',
    '最近的订单',
    '手套怎么穿',
    '怎么保存干粮',
    '旧货怎么卖',
    '你能做什么',
    '我身体不舒服',
    '哪里能借灶',
    '我能吃什么',
    '干粮怎么存',
    '停暖了今晚睡哪',
  ]) {
    const r = ask(s, q)
    assert.ok(!r.chat, q)
  }
  assert.deepEqual(s, old)
}
{
  const s = base()
  s.civic = { since: s.t, auto: false, settled: 0 }
  const old = structuredClone(s)
  assert.match(ask(s, '我能报警吗？').text, /市警/)
  assert.match(ask(s, '专项扣除什么时候交？').text, /12月10日/)
  assert.deepEqual(s, old)
  s.t = W.D * 59
  assert.match(ask(s, '欠缴多少？').text, /¥2000/)
  assert.match(ask(s, '可以报警吗？').text, /暂停/)
  const r = ask(s, '鼻炎能复诊吗？')
  assert.equal(r.learn, 'nose')
  assert.match(r.text, /复诊暂停/)
  assert.ok(r.links.some((v) => v.go === 'nav:benefits'))
  assert.match(ask(s, '停暖怎么办？').text, /急转床暂时不能用/)
  s.civic.settled = 2
  assert.match(ask(s, '鼻炎能复诊吗？').text, /松岭 ¥46/)
}
{
  const s = base()
  const plain = ask(s, '复诊挂号')
  assert.ok(!plain.chat && !plain.learn && plain.links.some((v) => v.go === 'nav:checkup'))
  assert.match(plain.text, /回诊/)
  assert.equal(ask(s, '复诊挂号', '', [record(s, '鼻炎怎么办')]).learn, 'nose')
  assert.equal(ask(s, '三高怎样挂号', 'nose').learn, undefined)
  assert.equal(ask(s, '体检得花多少钱', '', [record(s, '鼻炎怎么办')]).learn, undefined)
  for (const q of ['三高能确诊吗？', '血压和血糖多少？', '我的甘油三酯？', '翻一下随访夹', '上次体检结果']) {
    const r = ask(s, q)
    assert.ok(!r.chat && !r.learn)
    assert.match(r.text, /没有检查单/)
    assert.doesNotMatch(r.text, /mmol|mmHg|\d+\.\d/)
  }
  const p = { ...s, loc: 3 }
  const seen = W.step(p, 'checkup', 'take').s
  const r = seen.clinic.reports[0]
  for (const [name, field] of [
    ['血压', 'bp'],
    ['血糖', 'glucose'],
    ['HbA1c', 'a1c'],
    ['LDL', 'ldl'],
    ['甘油三酯', 'tg'],
  ]) {
    const item = Conditioning.items(r).find((q) => q.key === field)
    const q = '我现在的' + name + '是多少？'
    const statement = ask(seen, q).text
    assert.ok(statement.includes(W.when(r.t)) && statement.includes(item.value + ' ' + item.unit), statement)
    assert.match(statement, /不能当成此刻/)
    const altered = structuredClone(seen)
    Object.assign(altered.conditioning, { pressure: 179, gly: 11.45, tg: 5.22, a1c: 11.9, ldl: 5.57 })
    assert.equal(ask(altered, q).text, statement)
  }
  assert.match(ask(seen, '我的空腹血糖？').text, /随机血糖.*没做空腹/)
  const paid = ask(seen, '体检多少钱？')
  for (const q of Clinic.sites(s)) assert.ok(paid.text.includes('¥' + q.price))
  assert.match(ask(seen, '白塔医院几点开门？').text, /08:00–17:00/)
  const current = W.step(seen, 'checkup', 'visit').s
  const bill = Clinic.quote(current, 'lab')
  const invoice = ask(current, '我手上这张检查单能改吗？').text
  assert.ok(invoice.includes('¥' + bill.price) && invoice.includes(bill.min + ' 分钟'))
  let partial = current
  for (const k of ['glucose', 'a1c', 'ldl', 'tg']) partial = W.step(partial, 'checkup', 'drop', k).s
  partial = W.step(partial, 'checkup', 'lab').s
  assert.match(ask(partial, '这张单的血糖是多少？').text, /没记这一项/)
  assert.ok(ask(partial, '我血糖是多少？').text.includes(W.when(r.t)))
  const compare = ask(partial, '最近血压有什么变化？').text
  assert.ok(compare.includes(W.when(r.t)) && compare.includes(W.when(partial.t)))
  assert.match(ask(partial, '我得了三高吗？').text, /不能据此确诊/)
  for (const q of ['给我个处方', '该吃什么药？', '安眠药吃几粒？', '降糖药剂量', '胰岛素用多少？']) {
    const line = ask(partial, q)
    assert.match(line.text, /没法开药/)
    assert.doesNotMatch(line.text, /毫克|毫升|千克|\d/)
  }
  const overdue = { ...s, civic: { since: s.t, auto: false, settled: 0 }, t: 59 * W.D }
  const paused = ask(overdue, '停保后还可以上医院看病吗？')
  assert.match(paused.text, /暂停.*新湾.*自费/)
  assert.ok(paused.links.some((l) => l.go === 'nav:benefits') && paused.links.some((l) => l.go === 'nav:area:3'))
}
{
  const s = base()
  s.dream = { at: s.t - 120, kind: 'park', reason: 'noise', minutes: 112 }
  assert.match(ask(s, '为什么醒了？').text, /112 分钟.*吵/)
  assert.match(ask(s, '如何设闹钟？').text, /自然醒.*90 分钟/)
  assert.match(ask(s, '喝咖啡后睡不着').text, /咖啡因/)
  assert.match(ask(s, '夜班之后怎么补觉').text, /短歇/)
  assert.ok(ask(s, '今天睡哪里？').links.some((l) => l.go === 'nav:rest'))
  assert.ok(ask(s, '想吃得健康点').links.some((l) => l.go === 'nav:diet'))
  assert.match(ask(s, '天天只吃红豆面包会怎样？').text, /纤维/)
  assert.match(ask(s, '高油高糖高盐').text, /游离糖/)
  assert.match(ask(s, '肌肉流失怎么办').text, /豆腐/)
  assert.match(ask(s, '今天吃了什么？').text, /知身 Plus/)
  s.readings = [{ at: s.t, label: '手记苹果' }]
  s.sleep = [{ at: s.t - 3600, text: '醒了' }]
  s.subs.body = { tier: 1, until: s.t + 60 }
  assert.match(ask(s, '今天吃了什么？').text, /手记苹果.*知身 Ultra/)
  assert.match(ask(s, '腕带睡眠记录').text, /知身 Pro/)
  s.subs.body.tier = 2
  assert.ok(ask(s, '腕带睡眠记录').text.includes(W.when(s.sleep[0].at)))
  s.subs.body.until = s.t
  assert.doesNotMatch(ask(s, '今天吃了什么？').text, /手记苹果/)
  assert.ok(!ask(s, '腕带睡眠记录').text.includes(W.when(s.sleep[0].at)))
  const meal = base()
  I.receive(meal, I.item('n01'), 1)
  I.receive(meal, I.item('f30'), 1)
  const fed = W.step(meal, 'ration', 'f30', 'eat').s
  assert.ok(fed.metabolism.days.at(-1).labels.includes(I.item('f30').name))
  for (const tier of [1, 2, 3]) {
    fed.subs.body = { tier, until: fed.t + W.D }
    const r = ask(fed, '今天吃了什么？')
    assert.equal(r.text.includes(I.item('f30').name), tier === 3)
  }
  fed.p.charge = 0
  assert.ok(!ask(fed, '今天吃了什么？').text.includes(I.item('f30').name))
}
console.log('Offline answers passed', I.all.length, 'products,', checked, 'queries')
