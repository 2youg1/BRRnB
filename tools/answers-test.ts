import { required } from './service.ts'
import { runtime } from './game.ts'
import { through } from './follow-route.ts'
import assert from 'node:assert/strict'
import * as MobileService from './mobile-service.ts'
import * as StudyService from './study-service.ts'
import * as OutpatientService from './outpatient-service.ts'
import type { WorldState, WorldCommand } from '../src/core'

const { Charging, Clinic, Conditioning, Grocer, Kitchen, Library, Metabolism, Platform, Winter } = runtime

const { W } = runtime
const { Answers: A, Provisions: I } = runtime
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
const ask = (s: WorldState, question: string, id = '', history: Parameters<typeof A.answer>[4] = [], k = 'm') => {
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
function record(s: WorldState, question: string, id = '', history: Parameters<typeof A.answer>[4] = [], k = 'm') {
  const r = ask(s, question, id, history, k)
  return { at: s.t, end: s.t, id: r.id, chat: r.chat, answer: r.text, question }
}
{
  const s = base()
  const old = structuredClone(s)
  const start = ask(s, '我现在该干嘛？')
  assert.match(start.text, /街边.*停车.*今日工单/)
  assert.doesNotMatch(start.text, /吃面包/)
  for (const q of ['附近哪里有工作？', '怎么接单', '我想赚钱']) {
    const work = ask(s, q)
    assert.match(work.text, /留单.*到场登记.*开工/)
    assert.equal(work.links[0].go, 'nav:area:' + s.loc)
  }
  for (const q of ['今晚睡哪儿？', '车里怎么睡', '我想在车上睡觉，怎么做？'])
    assert.match(ask(s, q).text, /泊位.*手刹.*放倒座椅.*枕头/)
  assert.deepEqual(s, old)
  s.items.food = true
  s.bed = 'roll'
  assert.match(ask(s, '我饿了').text, /外袋.*吃面包/)
  assert.equal(ask(s, '怎么吃面包').links[0].go, 'nav:items')
  assert.match(ask(s, '我该怎么铺睡袋？').text, /货厢.*工具袋.*铺开寝具/)
}
{
  const s = base(),
    old = structuredClone(s)
  for (const [name, id] of [
    ['插板', 'd91'],
    ['厚胶带', 'd93'],
    ['胶带', 'd76'],
    ['电工胶带', 'd92'],
    ['管箍', 'd100'],
  ] as const) {
    const q = ask(s, name + '多少钱？')
    assert.equal(q.id, id)
    assert.ok(q.text.includes(required(I.item(id)).name))
  }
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
  const old = structuredClone(s)
  for (const provider of ['c', 'm']) {
    const history = [record(s, '共享充电宝怎么收费？', 'd83', [], provider)]
    for (const q of [
      '租充电宝多少钱？',
      '借共享宝能免押金吗？',
      '31 分钟怎么算？',
      '怎么还？',
      '手机充电多少钱？',
      '充电柜能原地用吗？',
    ]) {
      const r = ask(s, q, 'd83', history, provider)
      assert.equal(r.id, '')
      assert.match(
        r.text,
        /共享充电宝 5 W.*30 分钟.*31 分钟.*两档.*城南货场每档 ¥2.*原地充完当场还.*带走要交押金.*拔线不等于归还/
      )
      assert.doesNotMatch(r.text, /便携充电宝|结账|打包|超市|押金 ¥/)
      assert.ok(r.links.some((v) => v.go === 'nav:battery'))
      assert.ok(r.links.some((v) => v.title.includes('H12')))
    }
    history.push(record(s, '31 分钟怎么算？', '', history, provider))
    assert.match(ask(s, '那押金呢？', '', history, provider).text, /押金.*借还看电池页/)
    for (const id of ['d82', 'd83', 'v01']) {
      const price = ask(s, required(I.item(id)).name + '多少钱？', '', history, provider)
      assert.equal(price.id, id)
      assert.doesNotMatch(price.text, /共享|押金|借用/)
    }
    for (const [q, expected, id] of [
      ['充电宝没带线可以借吗？', /两格.*1000 mAh.*借线 ¥1.*10 分钟.*20 W.*八成后功率减半/, 'h11'],
      ['借线多少钱？', /借线 ¥1.*10 分钟.*20 W/, 'h11'],
      ['我的移动电源一格能充多少？', /两格.*1000 mAh.*20 W/, 'h11'],
      ['手机黑屏了怎么办？', /内袋.*插卡应急.*¥3.*15 分钟.*45 mAh/, 'h10'],
      ['插卡补电要多少钱？', /插卡应急.*¥3.*15 分钟.*45 mAh/, 'h10'],
      ['充电口潮了还能插卡吗？', /插卡也不能接线.*自检/, 'h10'],
      ['湿口能用共享宝吗？', /换共享宝或插卡也不能接线/, 'h10'],
      ['共享和自带充电宝哪个快？', /共享充电宝 5 W.*自备便携充电宝.*20 W/, 'h12'],
      ['旧充电宝能充多少？', /接头松动.*10 W.*18 分钟.*280 mAh/, 'h11'],
      ['公用插座多少瓦？', /公用插座.*10 W.*座位费/, 'h16'],
      ['储能箱能给手机充电吗？', /驻车电池.*储能箱.*20 W.*八成后/, 'h13'],
      ['手机充到 80% 怎么变慢了？', /八成.*一半.*5 W.*10 W.*20 W/, 'h12'],
    ] as const) {
      const res = ask(s, q, '', [], provider)
      assert.ok(!res.chat && res.links.some((v) => v.go === 'nav:battery'), q)
      assert.match(res.text, expected, q)
      assert.ok(
        res.links.some((v) => v.go === 'nav:hub:8:4' && v.title.includes(id.toUpperCase())),
        q
      )
      const read = ask({ ...s, pages: { [id]: s.t } }, q, '', [], provider)
      assert.ok(
        read.links.some((v) => v.go === 'nav:leaf:' + id),
        q
      )
    }
  }
  assert.deepEqual(s, old)
  const step = (state: WorldState, ...a: WorldCommand) => {
    const result = MobileService.play(state, ...a)
    assert.equal(result.error, undefined)
    assert.ok(!result.s.failure && W.validSave(result.s))
    return result.s
  }
  assert.match(ask(seed.s, '充电宝多少钱？').text, /北岸工业园每档 ¥3/)
  const rented = step(seed.s, 'charge', 'take')
  assert.ok(Charging.connected(rented))
  assert.match(ask(rented, '怎么用自备充电宝？').text, /换线前先拔掉共享宝/)
  assert.equal(required(Charging.status({ ...rented, t: rented.t + 30 * 60 })).fee, 3)
  assert.equal(required(Charging.status({ ...rented, t: rented.t + 30 * 60 + 1 })).fee, 6)
  const arrived = through(step, step(rented, 'travel', 5))
  assert.equal(arrived.loc, 5)
  assert.ok(arrived.borrowedPower)
  const quote = ask(arrived, '拔掉了怎么还收费？')
  assert.match(quote.text, /这笔租借每档 ¥3.*拔线不等于归还/)
  assert.doesNotMatch(quote.text, /每档 ¥2|押金 ¥/)
  const returned = step(arrived, 'charge', 'return')
  assert.ok(!returned.borrowedPower)
  assert.match(ask(returned, '租充电宝多少钱？').text, /城南货场每档 ¥2/)
  const empty = structuredClone(seed.s)
  I.receive(empty, required(I.item('d83')), 1)
  const ready = step(empty, 'ration', 'd83', 'store')
  assert.equal(required(ready.outfit).cells, 2)
  const used = step(ready, 'ration', 'd83', 'plug')
  assert.match(ask(used, '我的便携充电宝还有几格？').text, /还剩 1 格.*借线 ¥1/)
  I.receive(used, required(I.item('d82')), 1)
  assert.match(ask(used, '我的充电宝怎么用？').text, /带着备用充电线.*不用借线.*20 W/)
  const rim = { ...used, cabin: { ...required(used.cabin), glass: 2, water: 70, frost: 70 } }
  assert.match(ask(rim, '窗上的霜怎么处理？').text, /白霜还挂在窗上.*玻璃上的鱼/)
  rim.cabin.frost = 39
  assert.match(ask(rim, '为什么车玻璃上有冰？').text, /先擦掉窗槽里的水，再刮掉.*霜/)
  rim.cabin.frost = 0
  assert.match(ask(rim, '车窗为什么会起雾？').text, /窗槽里的水得先擦掉/)
  const wet = { ...used, cabin: { ...required(used.cabin), blocked: true } }
  for (const q of ['我要给手机充电', '插卡应急怎么用？', '公用插座能充吗？', '旧充电宝能用吗？']) {
    const r = ask(wet, q)
    assert.match(r.text, /没通过自检.*插卡也不能接线/)
    assert.ok(r.links.some((v) => v.go === 'nav:cabin'))
  }
  assert.match(ask(wet, '共享充电宝怎么还？').text, /归还.*不能接线/)
  const wetRental = { ...arrived, cabin: { ...required(arrived.cabin), blocked: true } }
  assert.match(ask(wetRental, '水滴灯还亮着可以归还共享宝吗？').text, /不能接线.*仍可归还/)
  const wetReturn = step(wetRental, 'charge', 'return')
  assert.ok(!wetReturn.borrowedPower)
  assert.match(Charging.quote(wetReturn, 'take').issue, /自检/)
  assert.match(ask(s, '手机还有多少电？').text, /手机可用.*低温锁定/)
  const sent = step(step(seed.s, 'aiPlan', 'c'), 'ask', 'c', { id: 'd83', text: '租充电宝多少钱？' })
  assert.equal(required(sent.chats?.c?.at(-1)).id, '')
  assert.match(required(sent.chats?.c?.at(-1)).answer, /共享充电宝 5 W/)
  const dead = structuredClone(sent)
  dead.p.charge = 0
  const refused = W.step(dead, 'ask', 'c', { text: '手机黑屏了怎么办？' })
  assert.ok(refused.error)
  assert.deepEqual(refused.s, dead)
  const seat = step(through(step, step(seed.s, 'travel', 8)), 'floor', 4)
  for (const [id, pattern] of [
    ['h10', /黑屏.*内袋.*插卡/],
    ['h12', /共享柜.*二十九分钟.*三十一分钟.*八成.*押金/],
    ['h13', /电煮锅.*手机.*驻车电池.*锅/],
  ] as const) {
    const book = required(Library.articles.find((a) => a.id === id))
    assert.match(book.text, pattern)
    assert.doesNotMatch(book.text, /d83|mAh|\d+ W|电池页/)
    const read = StudyService.visit(seat, step, id)
    assert.equal(read.t, seat.t + W.H)
    assert.equal(required(Library.reference(read, id)).go, 'nav:leaf:' + id)
  }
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
  ] as const) {
    const r = ask(s, q, id)
    assert.ok(r.chat && !r.id, q)
    assert.notEqual(r.text, ask(s, q, id, [], 'c').text)
  }
  for (const k of ['m', 'c']) {
    const unknown = ask(s, 'tibo什么时候reset', '', [], k)
    assert.ok(!unknown.chat)
    assert.match(unknown.text, /查不到.*重置时间/)
    assert.doesNotMatch(unknown.text, /06:00/)
    const follow = ask(s, unknown.suggestions[0], '', [], k)
    assert.ok(!follow.chat)
    assert.match(follow.text, /06:00.*合在一起/)
    assert.match(ask(s, '聊天次数何时 RESET？', '', [], k).text, /06:00/)
    assert.ok(ask(s, '在吗？', '', [], k).chat)
    const h = [record(s, '讲个故事', '', [], k)]
    h.push(record(s, '后来呢？', '', h, k))
    h.push(record(s, '接着说', '', h, k))
    assert.ok(h.every((v) => v.chat))
    assert.equal(new Set(h.map((v) => v.answer)).size, 3)
    const missed = ask(s, '月兔几时回来？', '', h, k)
    assert.ok(!missed.chat)
    assert.match(missed.text, /没听明白/)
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
  assert.equal(
    (Reflect.apply(ask, undefined, [s, '<script>', '', 'invalid']) as ReturnType<typeof ask>).chat,
    false
  )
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
  Reflect.set(s, 'rhinitis', { burden: 22, consult: s.t + 86400 })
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
  assert.doesNotMatch(ask(s, '车上做饭要哪些工具？').text, /¥/)
  const supply = structuredClone(s)
  assert.match(ask(supply, '储能箱哪里补电？').text, /带上储能箱/)
  I.receive(supply, required(I.item('d17')), 1)
  const station = ask(supply, '储能箱在哪里补电？')
  assert.match(ask(supply, '没电开不了机怎么办？').text, /插卡应急/)
  assert.match(ask(supply, '共享充电宝充满自动退吗？').text, /4500 mAh.*交还/)
  assert.match(ask(supply, '车载储能箱还剩几格？').text, /180 格/)
  const plan = Kitchen.charge(supply)
  assert.ok(station.links.some((l) => l.go === 'nav:kitchen:van'))
  assert.ok(station.text.includes('¥' + plan.fee) && station.text.includes(plan.min + ' 分钟'))
  assert.match(ask(supply, '储能箱能给手机充电吗？').text, /20 W/)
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
  assert.ok(ask(s, '火鸡面热量').text.includes(required(I.item('n01')?.nutrients).kcal + ' 千卡'))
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
  for (const [question, note, key] of [
    ['热饭什么时候停火？', /今天.*告示.*明天/, 'u08'],
    ['停电后信号为什么没恢复？', /基站.*回传线路/, 'u05'],
    ['怎么知道哪里停水？', /水泵.*街区公报/, 'u07'],
    ['工厂减产怎么影响货架？', /补货.*货架/, 'u06'],
    ['供暖支路是什么？', /供热支路.*抢修告示/, 'u01'],
    ['油站为什么排队？', /燃料.*公路/, 'u15'],
    ['电网轮供怎么办？', /供电.*轮供/, 'u04'],
    ['哪里看物资和补货？', /门店余量.*在途补给/, 'u12'],
    ['铁路堵了影响补货吗？', /车皮.*进货簿/, 'u11'],
    ['桥面结冰会耽误补货吗？', /货车.*绕路/, 'm08'],
    ['高盐会不会口渴？', /钠.*喝/, 'n06'],
    ['吃什么补钾？', /蒸红薯.*香蕉.*钠/, 'n06'],
    ['吃豆腐怎么补铁？', /甜椒.*维生素 C.*非血红素铁/, 'n04'],
    ['火鸡面太辣了怎么办？', /牛奶.*灼热/, 'n08'],
    ['喝酒能御寒吗？', /避寒点.*瓶签和价钱/, 'n09'],
    ['咖啡因会影响睡眠吗？', /提神.*入睡/, 'n10'],
    ['膳食纤维和喝水有什么关系？', /留够水.*胀气/, 'n05'],
    ['维生素C高的菜怎么做？', /甜椒.*久煮/, 'n04'],
    ['食材放车里会坏吗？', /标期.*开封.*冰箱/, 'n15'],
  ] as const) {
    for (const provider of ['c', 'm']) {
      const r = ask(s, question, '', [], provider)
      assert.match(r.text, note, question)
      assert.ok(!r.chat)
      assert.ok(r.links.some((v) => v.go === 'nav:hub:8:4' && v.title.includes(key.toUpperCase())))
      assert.ok(!Library.has(s, key))
      const later = ask({ ...s, pages: { [key]: s.t } }, question, '', [], provider)
      assert.ok(later.links.some((v) => v.go === 'nav:leaf:' + key))
    }
  }
  assert.match(ask(s, '酒后能开车吗？').text, /喝酒不开车/)
  for (const question of ['喝酒能御寒吗？', '罐装啤酒有什么成分？', '酒后能开车吗？'])
    assert.doesNotMatch(ask(s, question).text, /发热|散热|耽误出车|别开车|宿醉|中毒/)
  const board = 'nav:grid:' + s.loc
  assert.equal(ask(s, '怎么知道哪里停水？', 'f30').links[0].go, board)
  const subscribed = { ...s, subs: { info: { tier: 2, until: s.t + 3600 } } }
  assert.equal(ask(subscribed, '街区公报在哪？').links[0].go, board + ':info')
  assert.equal(ask({ ...subscribed, t: s.t + 3600 }, '街区公报在哪？').links[0].go, board)
  assert.match(ask(s, '宿舍一晚算多久？').text, /24 小时/)
  const { peak } = Winter.windows(s)
  const tonight = { ...s, loc: 2, t: (peak - 1) * W.D - 600 }
  const tomorrow = { ...tonight, t: (peak - 1) * W.D }
  const pending = ask(tonight, '明天食堂会停火吗？').text
  assert.match(pending, /明天.*告示/)
  assert.doesNotMatch(pending, /封冻|今天停火/)
  assert.match(ask(tomorrow, '今天食堂会停火吗？').text, /管线封冻.*今天停火/)
  const used = { ...tonight, soupStubs: { 2: peak - 1 } }
  assert.match(ask(used, '我还有热食票吗？').text, /已兑/)
  assert.match(ask(s, '鸡蛋要煮多久？').text, /备料到装盒约.*蛋黄和蛋白都凝固/)
  assert.match(ask(s, '保质期和开封有关系吗？').text, /存放条件.*开封/)
  assert.match(ask(s, '红豆面包过期了还能吃吗？').text, /别冒险吃/)
  assert.match(ask(s, '火鸡面过期了还能吃吗？').text, /别冒险吃/)
  assert.match(ask(s, '原味酸奶怎么保存？').text, /冷藏/)
  assert.match(ask(s, '全脂牛奶未开封能放多久？').text, /未开封标期 45 天/)
  assert.doesNotMatch(ask(s, '提神饮料含多少咖啡因？').text, /咖啡因 \d+/)
  const measured = { ...s, subs: { body: { tier: 2, until: s.t + W.D } } }
  assert.match(ask(measured, '提神饮料含多少咖啡因？').text, /估算.*咖啡因 109 毫克/)
  assert.match(ask(measured, '两瓶低糖咖啡多少咖啡因？').text, /咖啡因 166 毫克/)
  assert.match(ask(measured, '罐装啤酒多少酒精？').text, /酒精 12 克/)
  assert.match(ask(measured, '今天喝了多少咖啡因？').text, /咖啡因没有单列/)
  const h = [record(s, '牛奶多少钱？')]
  const opened = ask(s, '那开封后还能放几天？', '', h)
  assert.equal(opened.id, 'f30')
  assert.match(opened.text, /开封.*喝完.*冷藏/)
  assert.doesNotMatch(opened.text, /45 天|干燥剂|干货|调料盒/)
  const first = W.step(W.create(2030), 'leave').s
  const r = ask(first, '晚饭想吃点蛋白质，吃什么？')
  const printed = required(
    required(I.packageFacts(required(I.item(r.id)))).rows.find(([tag]) => tag === '蛋白质')
  )[1]
  assert.ok(r.text.includes('每份蛋白质 ' + printed))
  assert.doesNotMatch(r.text, /千卡|游离糖/)
  const shop = required(r.links[0].go.split(':').at(-1))
  const cart = Grocer.basket(first, shop, { [r.id]: 1 })
  assert.ok(!cart.reason && r.text.includes('¥' + cart.total))
  const question = '高蛋白外卖推荐什么？'
  const closed = ask(first, question)
  assert.match(closed.text, /菜名.*开通邻里购/)
  assert.doesNotMatch(closed.text, /克|抽成|佣金|¥/)
  first.subs.shop = { tier: 1, until: first.t + W.D }
  const basic = ask(first, question)
  assert.match(basic.text, /菜名.*这单共 ¥/)
  assert.doesNotMatch(basic.text, /蛋白质 \d+|抽成|佣金/)
  first.subs.body = { tier: 2, until: first.t + W.D }
  const advanced = ask(first, question)
  const quote = Platform.basket(first, { t00: 1, t03: 1 })
  const protein = quote.lines.reduce((sum, v) => sum + required(Metabolism.profile(v.name)).protein, 0)
  assert.ok(!quote.reason && advanced.text.includes('¥' + quote.total))
  assert.ok(advanced.text.includes(quote.lines.map((v) => v.name).join('配')))
  assert.ok(advanced.text.includes('估算，合计蛋白质 ' + protein + ' 克'))
  assert.doesNotMatch(advanced.text, /抽成|佣金|补贴|骑手/)
}
{
  const s = base()
  for (const item of I.all.filter((v) => v.nutrients)) {
    for (const question of ['保质期有几天？', '开封后还能放几天？', '放车里会坏吗？']) {
      const r = ask(s, item.name + question)
      assert.equal(r.id, item.id, item.name + question)
      assert.ok(!r.chat && r.text.includes(item.name))
      if (!item.days) assert.match(r.text, /没抄到.*标期/)
      else if (question.includes('保质期')) assert.ok(r.text.includes('未开封标期 ' + item.days + ' 天'))
      else if (question.includes('开封')) assert.ok(!r.text.includes('标期 ' + item.days + ' 天'))
    }
  }
  assert.doesNotMatch(ask(s, '鲜鸡蛋的营养成分').text, /算作|千卡|克蛋白/)
}
{
  const s = base()
  I.receive(s, required(I.item('n01')), 2)
  I.receive(s, required(I.item('f30')), 1)
  I.receive(s, required(I.item('d06')), 3)
  I.receive(s, required(I.item('d13')), 1)
  required(s.pantry?.lots.find((v) => v.key === 'n01')).until = s.t + 120
  Reflect.set(s, 'grocer', { water: { 5: [[s.t + 3600, 6]] } })
  const old = structuredClone(s)
  assert.match(ask(s, '快过期的东西有哪些？').text, /本地火鸡面/)
  const label = ask(s, '保质期', 'n01').text
  const lot = required(s.pantry?.lots.find((v) => v.key === 'n01'))
  assert.ok(label.includes('标至 ' + W.when(lot.printed)))
  assert.ok(!label.includes(W.when(lot.until)))
  assert.ok(!ask(s, '快过期的东西有哪些？').text.includes(W.when(lot.until)))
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
  const seen = OutpatientService.play(p, 'checkup', 'take').s
  const r = required(seen.clinic).reports[0]
  for (const [name, field] of [
    ['血压', 'bp'],
    ['血糖', 'glucose'],
    ['HbA1c', 'a1c'],
    ['LDL', 'ldl'],
    ['甘油三酯', 'tg'],
  ] as const) {
    const item = required(Conditioning.items(r).find((q) => q.key === field))
    const q = '我现在的' + name + '是多少？'
    const statement = ask(seen, q).text
    assert.ok(statement.includes(W.when(r.t)) && statement.includes(item.value + ' ' + item.unit), statement)
    assert.match(statement, /不能当成此刻/)
    const altered = structuredClone(seen)
    Object.assign(required(altered.conditioning), { pressure: 179, gly: 11.45, tg: 5.22, a1c: 11.9, ldl: 5.57 })
    assert.equal(ask(altered, q).text, statement)
  }
  assert.match(ask(seen, '我的空腹血糖？').text, /随机血糖.*没做空腹/)
  const paid = ask(seen, '体检多少钱？')
  for (const q of Clinic.sites(s)) assert.ok(paid.text.includes('¥' + q.price))
  assert.match(ask(seen, '白塔医院几点开门？').text, /08:00–17:00/)
  const current = OutpatientService.play(seen, 'checkup', 'visit').s
  const bill = Clinic.quote(current, 'lab')
  const invoice = ask(current, '我手上这张检查单能改吗？').text
  assert.ok(invoice.includes('¥' + bill.price) && invoice.includes(bill.min + ' 分钟'))
  let partial = current
  for (const k of ['glucose', 'a1c', 'ldl', 'tg']) partial = W.step(partial, 'checkup', 'drop', k).s
  partial = OutpatientService.play(partial, 'checkup', 'lab').s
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
  Reflect.set(s, 'sleep', [{ at: s.t - 3600, text: '醒了' }])
  s.subs.body = { tier: 1, until: s.t + 60 }
  assert.match(ask(s, '今天吃了什么？').text, /手记苹果.*知身 Ultra/)
  assert.match(ask(s, '腕带睡眠记录').text, /知身 Pro/)
  s.subs.body.tier = 2
  assert.ok(ask(s, '腕带睡眠记录').text.includes(W.when(s.sleep[0].at)))
  s.subs.body.until = s.t
  assert.doesNotMatch(ask(s, '今天吃了什么？').text, /手记苹果/)
  assert.ok(!ask(s, '腕带睡眠记录').text.includes(W.when(s.sleep[0].at)))
  const meal = base()
  I.receive(meal, required(I.item('n01')), 1)
  I.receive(meal, required(I.item('f30')), 1)
  const fed = W.step(meal, 'ration', 'f30', 'eat').s
  assert.ok(required(fed.metabolism?.days.at(-1)).labels.includes(required(I.item('f30')).name))
  for (const tier of [1, 2, 3]) {
    fed.subs.body = { tier, until: fed.t + W.D }
    const r = ask(fed, '今天吃了什么？')
    assert.equal(r.text.includes(required(I.item('f30')).name), tier === 3)
  }
  fed.p.charge = 0
  assert.ok(!ask(fed, '今天吃了什么？').text.includes(required(I.item('f30')).name))
}
console.log('Offline answers passed', I.all.length, 'products,', checked, 'queries')
