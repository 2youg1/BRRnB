import { beddingAdvice } from './bedding-advice.ts'
import { accountMorning } from './ai-account.ts'
import { missedCall } from './freight-call.ts'
import type { LibraryApi } from './library'
import type { MetabolismApi } from './metabolism'
import type { WinterApi } from './winter'
import type { ConditioningApi } from './conditioning'
import type { ClinicApi } from './clinic'
import type { Good as Item } from './grocer-state'
import { required } from './garage-state.ts'
import type { WorldState } from './state'
import type { Chat, Reply } from './assistant'
import type { createPlatform } from './platform'
import type { MoistureApi } from './moisture'
import type { ChargingApi } from './charging'
import type { EnergyReading } from './energy'
import type { LedgerApi } from './ledger'
import { when, clock, hm, day as dayOf, date as calendarDate, minute, D } from './calendar.ts'
type Link = { title: string; go: string }
type Details = [text: string, suggestions?: string[], links?: Link[], id?: string]
type Selection = { id: string; qty: number }
type Channel = { id: string; name: string; open: boolean; reason: string }
type Nutrient =
  | 'kcal'
  | 'carbs'
  | 'freeSugar'
  | 'fat'
  | 'saturatedFat'
  | 'protein'
  | 'fiber'
  | 'salt'
  | 'potassium'
  | 'iron'
  | 'vitamin'
  | 'caffeine'
  | 'alcohol'
  | 'water'
type Food =
  | Item
  | (Partial<Pick<Item, 'detail' | 'steep' | 'caffeine' | 'spicy' | 'alcohol' | 'grams'>> & {
      id?: never
      name: string
      nutrients: Item['nutrients']
    })
type Serving = {
  x: { nutrients: Item['nutrients']; grams?: number; caffeine?: number; alcohol?: number; water?: number }
  qty: number
}
type Place = Extract<ReturnType<Dependencies['Winter']['quote']>, { name: string }>
type Site = NonNullable<ReturnType<Dependencies['Clinic']['site']>>
type Test = ReturnType<Dependencies['Clinic']['reports']>[number]
type Result = ReturnType<Dependencies['Conditioning']['items']>[number]
type Nose = { consult: number; plan: number }
type State = WorldState
type Dependencies = {
  W: {
    power(s: State): { usable: number; locked: number }
    zones: readonly (readonly [string, ...unknown[]])[]
    instrument(s: State, key: string): number
    winter(s: State): { alert: string; reason: string; price: number; room: boolean; name: string }
    weather(s: State): { sky: string; temp: number }
  }
  Platform: Pick<ReturnType<typeof createPlatform>, 'meals' | 'basket' | 'orders' | 'food'>
  Moisture: Pick<MoistureApi, 'liquid' | 'frozen'> & {
    meter(s: State): { actions: { id: string }[] }
    canCharge(s: State): boolean
  }
  Charging: Pick<ChargingApi, 'rate' | 'connected' | 'capacity'>
  Ledger: LedgerApi
  Benefits: {
    reason(s: State): string
    monthly: number
    status(s: State): { unpaid: number[]; next?: number; balance: number; active: boolean; auto: boolean }
  }
  Provisions: Pick<
    ReturnType<typeof import('./provisions').createProvisions>,
    | 'all'
    | 'item'
    | 'has'
    | 'packageFacts'
    | 'portion'
    | 'powderWater'
    | 'qty'
    | 'bag'
    | 'payload'
    | 'capacity'
    | 'tip'
  >
  Pantry: Pick<ReturnType<typeof import('./pantry').createPantry>, 'byLabel' | 'condition' | 'pick'>
  Grocer: Pick<
    ReturnType<typeof import('./grocer').createGrocer>,
    'channels' | 'list' | 'quote' | 'water' | 'basket'
  >
  Metabolism: Pick<MetabolismApi, 'menu' | 'profile' | 'chart' | 'symptom' | 'guidance'>
  Kitchen: Pick<ReturnType<typeof import('./kitchen').createKitchen>, 'plan' | 'charge' | 'boxes'>
  Resale: Pick<ReturnType<typeof import('./resale').createResale>, 'tip' | 'assess'>
  Library: Pick<LibraryApi, 'reference'>
  Winter: Pick<WinterApi, 'kitchen' | 'utility' | 'held' | 'quote'>
  Inn: { bond: number }
  Repose: { drive(s: State): { feel: string }; presets: readonly number[] }
  Rhinitis: { symptom(n: Nose): string }
  Clinic: Pick<
    ClinicApi,
    'site' | 'sites' | 'reports' | 'order' | 'expired' | 'expires' | 'quote' | 'lines' | 'symptoms'
  >
  Conditioning: Pick<ConditioningApi, 'items'>
  Places: { directions(s: State, q: string): Reply | null }
  Garage: { model(s: State): string }
  Energy?: { status(s: State): EnergyReading | null }
  Frost: { impaired(s: State): boolean; canShelter(s: State): boolean; summary(s: State): string }
  Fabrics: { consult(s: State, q: string): { text: string; book: string; bedQuestion: boolean } | null }
  LocalHeat: { guidance(s: State, q: string): string }
  CabinAir: { warning(s: State, min: number): string }
  Dispatch: { hasAddress(s: State): boolean }
}

export function createAnswers(deps: Dependencies) {
  const goods = () => deps.Provisions.all
  const item = (id: unknown) => (typeof id === 'string' ? deps.Provisions.item(id) : null)
  const alias = [
    ['猫粮', 'd89'],
    ['猫罐头', 'd90'],
    ['猫罐', 'd90'],
    ['进口火鸡面', 'n02'],
    ['火鸡面', 'n01'],
    ['蛋白粉', 'f32'],
    ['维生素c片', 'd42'],
    ['泡腾片', 'd42'],
    ['奶粉', 'v47'],
    ['暖宝宝', 'd06'],
    ['暖贴', 'd06'],
    ['暖包', 'd06'],
    ['取暖包', 'd06'],
    ['热包', 'd06'],
    ['充电宝', 'd83'],
    ['手摇充电', 'd08'],
    ['储能箱', 'd17'],
    ['电煮锅', 'd13'],
    ['电锅', 'd13'],
    ['炒锅', 'd14'],
    ['燃料罐', 'd16'],
    ['炉具', 'd15'],
    ['砧板', 'd19'],
    ['隔热袋', 'd03'],
    ['保温袋', 'd03'],
    ['饭袋', 'd03'],
    ['收纳箱', 'd04'],
    ['保温壶', 'd10'],
    ['保温瓶', 'd10'],
    ['铝箔盒', 'd37'],
    ['小碗', 'd32'],
    ['挂面', 'f97'],
    ['手擀面', 'f07'],
    ['生鸡蛋', 'f37'],
    ['鸡蛋', 'f37'],
    ['米饭', 'f01'],
    ['大米', 'f48'],
    ['豆腐', 'f13'],
    ['豆干', 'f14'],
    ['胡萝卜', 'f17'],
    ['牛奶', 'f30'],
    ['开罐器', 'd88'],
    ['插板', 'd91'],
    ['插排', 'd91'],
    ['电源板', 'd91'],
    ['胶带', 'd76'],
    ['布基胶带', 'd93'],
    ['厚胶带', 'd93'],
    ['螺丝刀', 'd94'],
    ['钳子', 'd95'],
    ['卷尺', 'd96'],
    ['锤子', 'd97'],
    ['螺钉', 'd98'],
    ['管箍', 'd100'],
    ['毛巾', 'd07'],
    ['手套', 'd53'],
    ['鞋垫', 'd45'],
    ['护膝', 'd48'],
    ['雨衣', 'd49'],
    ['雨披', 'd49'],
    ['暖手袋', 'd55'],
    ['脖套', 'd52'],
    ['小瓶水', 'v01'],
    ['大瓶水', 'v03'],
    ['瓶装水', 'v01'],
    ['矿泉水', 'v01'],
  ]
  const norm = (text: string) =>
    String(text || '')
      .normalize('NFKC')
      .toLowerCase()
      .replace(/\s+/gu, '')
  const cut = (a: string, b: number) => (a.length > b ? a.slice(0, b - 1) + '…' : a)
  const link = (title: string, go: string) => ({ title, go: 'nav:' + go })
  const food = link('看食袋', 'pantry')
  const cook = link('做一顿饭', 'kitchen')
  const body = link('身体观察', 'vitals')
  const self = link('照顾自己', 'care')
  const old = link('旧货市场', 'resale')
  const shop = link('看便利店', 'aisle:shop')
  const order = link('查看订单', 'aisle:orders')
  const post = link('看回执', 'winter')
  const dues = link('市民服务', 'benefits')
  const overdue = (s: State) => deps.Benefits?.reason(s) || ''
  const local = (s: State) => deps.W.zones[s.loc][0]
  const market = (channel: Channel) => link(channel.name, 'aisle:' + channel.id)
  const amount = /([零一两二三四五六七八九十]|\d{1,3})[盒包瓶杯份个片支卷罐件双袋根块斤只碗]/
  const number = (t: string) =>
    /^\d+$/.test(t) ? Number(t) : '零一二三四五六七八九十'.indexOf(t === '两' ? '二' : t)
  function mentions(q: string, menu = false) {
    const hits: { id: string; index: number; end: number }[] = []
    const match = (name: string, id: string) => {
      const index = q.indexOf(name)
      if (index >= 0) hits.push({ id, index, end: index + name.length })
    }
    for (const x of goods()) {
      match(norm(x.name), x.id)
      if (q.includes(x.id) && !new RegExp(x.id + '[0-9]').test(q)) match(x.id, x.id)
    }
    for (const [name, id] of alias) match(name, id)
    if (menu) for (const name of deps.Metabolism.menu) match(norm(name), name)
    hits.sort((a, b) => a.index - b.index || b.end - a.end)
    const lines: Selection[] = []
    let end = 0
    for (const h of hits) {
      if (h.index < end) continue
      const prefix = q.slice(end, h.index).match(new RegExp(amount.source + '$'))
      const suffix = q.slice(h.end).match(/^([x×*])(\d{1,2})/)
      const qty = prefix ? number(prefix[1]) : suffix ? Number(suffix[2]) : 1
      if (!lines.some((l) => l.id === h.id)) lines.push({ id: h.id, qty })
      end = h.end
      if (lines.length === 6) break
    }
    return lines
  }
  const near = (s: State, online = false) =>
    deps.Grocer.channels(s).filter((q) => (online ? q.id === 'online' : q.id !== 'online'))
  const inventory = (s: State) => (s.pantry?.lots || []).filter((l) => l.until > s.t)
  const loose = (s: State, x: Item) =>
    inventory(s)
      .filter((v) => v.key === x.id)
      .sort((a, b) => Number(!!b.left) - Number(!!a.left) || deps.Pantry.byLabel(a, b))
  function budget(s: State, q: string, lines: Selection[]): Details {
    const web = /配送|线上|网购|邻里购|专送|快递|送货上门/.test(q)
    if (web && !deps.W.instrument(s, 'shop'))
      return [
        '邻里购要先订阅。货款满 ¥100 起送，另算体积、重量、路程和包装。',
        ['店里多少钱？'],
        [link('看套餐', 'phone')],
      ]
    const items = Object.fromEntries(lines.map((v) => [v.id, v.qty]))
    const choices: { ch: Channel; cart: ReturnType<Dependencies['Grocer']['basket']> }[] = []
    const reasons = []
    const selected = /菜场|菜市/.test(q)
      ? 'market'
      : /超市|商超/.test(q)
        ? 'mart'
        : /便利店/.test(q)
          ? 'shop'
          : ''
    const linesText = lines.map((r) => item(r.id)?.name + (r.qty === 1 ? '' : ' × ' + r.qty)).join('、')
    for (const ch of near(s, web)) {
      if (!web && selected && selected !== ch.id) continue
      if (!ch.open) {
        reasons.push(ch.name + ' · ' + ch.reason)
        continue
      }
      const regular = deps.Grocer.basket(s, ch.id, items, false, /专送/.test(q))
      if (!regular.lines?.length || regular.lines.length !== lines.length) continue
      const cart =
        regular.coupon && regular.subtotal >= regular.coupon.threshold
          ? deps.Grocer.basket(s, ch.id, items, true, /专送/.test(q))
          : regular
      if (cart.reason && regular.reason) {
        reasons.push(
          ch.name + ' · ' + (regular.subtotal ? '货款 ¥' + regular.subtotal + '，' : '') + regular.reason
        )
        continue
      }
      choices.push({ ch, cart: cart.reason ? regular : cart })
    }
    if (!choices.length)
      return [
        cut(linesText, 34) + '，' + (reasons[0] || '本区这会儿找不到同一处能配齐的柜台。'),
        ['食袋还剩什么？', '有便宜的现成饭吗？'],
        [food, web ? link('去邻里购', 'aisle:online') : shop],
      ]
    choices.sort((a, b) => a.cart.total - b.cart.total || a.cart.min - b.cart.min)
    const { ch, cart } = choices[0]
    const saving = cart.discount ? '，已抵 ¥' + cart.discount : ''
    const eta =
      web && 'delivery' in cart
        ? '，含配送 ¥' + cart.fee + '，约 ' + cart.min + ' 分钟送到，另留 ' + cart.delivery.handling + ' 分钟收件'
        : '，结账 ' + cart.min + ' 分钟'
    const compare = choices
      .slice(1, 2)
      .map((r) => r.ch.name + ' ¥' + r.cart.total + '。')
      .join('')
    return [
      cut(linesText, 37) + '，' + ch.name + ' 现在共 ¥' + cart.total + saving + eta + '。' + compare,
      ['吃不完怎么存？', '这几样能一起煮吗？'],
      choices.slice(0, 2).map((v) => market(v.ch)),
    ]
  }
  const guide = (s: State, key: string) => required(deps.Library.reference(s, key))
  const shelf =
    /保质|过期|到期|放多久|存多久|能放|保存|保鲜|怎么存|存放|保管|存几天|放几天|囤货|开封|开瓶|开盒|开袋|拆封|变质|坏了|会坏|胀袋|储存/
  function keeping(x: Item) {
    if (x.id === 'v03') return '每次倒 500 mL。开过的拧紧，尽快喝完。未开瓶的另看标期。'
    if (x.group === '冷冻')
      return '看清冷冻要求。车里气温起伏大，冰袋也不能替代冷冻柜。没有冷冻条件就按这一顿买。'
    if (x.id === 'f30')
      return '小盒常温奶开封后尽量一次喝完。没喝完的按包装要求及时冷藏，不能照原来的日期继续放。'
    if (x.steep || x.group === '冲调补剂' || /粉$/.test(x.name))
      return '没冲的干料防潮、收紧封口。冲好就尽快吃喝，原包装的日期只管干料。'
    if (x.group === '乳品' || (x.group === '乳品冲调' && /酸奶|牛奶|鲜奶|奶酪|芝士/.test(x.name)))
      return '奶品要看盒上写的是常温还是冷藏。开封后按提示冷藏、尽快用完。'
    if (x.group === '冷柜' || x.group === '生鲜' || x.days <= 3 || x.kind === 'meal')
      return '这份不适合在车里久放。需要冷藏的得一直冷藏，隔热袋只能减缓温度变化。没冷柜就少买些。'
    if (x.kind === 'drink') return '开瓶后看瓶身的冷藏提示，尽快喝完，别再按整瓶的标期算。'
    if (/干粮|干面|杯面|袋装|干拌|饼干|果干/.test(x.group) || x.id === 'f48')
      return '干货怕潮，收紧封口，和沾水的东西分开放。'
    return '存放条件看包装。封口破了，或开过以后，就不能照未开封的日期算。'
  }
  function storage(s: State, x: Item, q: string): Details {
    if (!x.days && x.nutrients)
      return [
        x.name + '。食袋没抄到这件的标期，先核对包装上的日期和存放要求。开封后尽快用完。',
        ['怎么用？'],
        [food, guide(s, 'n15')],
      ]
    if (!x.days) {
      const wear = deps.Resale.tip(s, x.id)
      return [x.name + '没有食品到期日。' + (wear || x.detail), ['怎么用？', '能卖多少钱？'], [food, old]]
    }
    const sealed = /(?:没|还没|未|未曾|尚未)(?:开|拆)|未启封/.test(q)
    const lots = loose(s, x)
    const lot = sealed ? lots.find((v) => !v.left) : lots[0]
    const opened = lot?.left
      ? (lot.opened != null ? when(lot.opened) : '') + '开瓶，还剩 ' + lot.left + ' mL。'
      : ''
    const label =
      opened || (!sealed && /开(?:封|瓶|袋|盖|盒|过)|拆(?:封|开)/.test(q))
        ? ''
        : (lot ? '这批包装标至 ' + when(lot.printed) : '未开封标期 ' + x.days + ' 天') + '，要按标示条件存放。'
    const mark = deps.Pantry.condition(lot)
    const caution = /过期|坏了|隔夜|变味|胀袋/.test(q)
      ? '过了标期或有变质迹象，别冒险吃。闻不出异味也不一定安全。'
      : ''
    return [
      x.name +
        '。' +
        caution +
        opened +
        label +
        (mark ? mark + '。' : '') +
        keeping(x) +
        (lot ? '' : lots.length ? '手上只有开过的。' : '食袋里没有这一款。'),
      ['我有什么快过期了？', '怎么吃？'],
      [food, guide(s, 'n15')],
    ]
  }
  const record = link('饮食记录', 'diet')
  const kitchenMode = (q: string) =>
    /借灶|共享灶/.test(q)
      ? 'bench'
      : /小炒|清炒|炒菜|炒锅|炒熟/.test(q)
        ? 'pan'
        : /车上|车里|电锅|车载/.test(q)
          ? 'van'
          : /户外|炖/.test(q)
            ? 'pot'
            : /热水|冲泡|泡开|直接泡|泡好|泡完|泡一包|冲开|冲调/.test(q)
              ? 'tap'
              : ''
  function method(s: State, x: Food, ids: string[], q: string) {
    return (
      kitchenMode(q) ||
      (x.steep && ids.length === 1
        ? 'tap'
        : deps.Provisions.has(s, 'd13') && deps.Provisions.has(s, 'd17')
          ? 'van'
          : 'bench')
    )
  }
  function nutrientText(value: (n: Nutrient) => number, intent: string, water: string, added = false) {
    const facts: [RegExp, string][] = [
      [/热量|能量|千卡|多少卡|卡路里/, value('kcal') + ' 千卡'],
      [/碳水|糖/, '碳水 ' + value('carbs') + ' 克（游离糖 ' + value('freeSugar') + ' 克）'],
      [/脂肪|油脂|多少油/, '脂肪 ' + value('fat') + ' 克（饱和脂肪 ' + value('saturatedFat') + ' 克）'],
      [/蛋白质/, '蛋白质 ' + value('protein') + ' 克'],
      [/纤维/, '纤维 ' + value('fiber') + ' 克'],
      [/钠|盐/, '钠 ' + value('salt') + ' 毫克'],
      [/钾/, Number.isFinite(value('potassium')) ? '钾 ' + value('potassium') + ' 毫克' : '钾记录不全'],
      [/铁/, Number.isFinite(value('iron')) ? '铁 ' + value('iron') + ' 毫克' : '铁记录不全'],
      [/维生素|维c/, '维 C ' + value('vitamin') + ' 毫克'],
    ]
    if (/咖啡因/.test(intent)) {
      const n = value('caffeine')
      facts.push([/咖啡因/, Number.isFinite(n) ? '咖啡因 ' + n + ' 毫克' : '咖啡因没有单列'])
    }
    if (/酒精/.test(intent)) {
      const n = value('alcohol')
      facts.push([/酒精/, Number.isFinite(n) ? '酒精 ' + n + ' 克' : '酒精没有单列'])
    }
    const selected = facts.filter(([pattern]) => pattern.test(intent))
    const fluid = /水分|加水|含水|多少水|多少毫升|多少ml|补水/.test(intent)
    const full = /营养|成分/.test(intent) || (!selected.length && !fluid)
    const output = (full ? facts : selected).map(([, text]) => text).join('，')
    const sugar = /含糖|糖含量|糖分|糖多|总糖|添加糖|多少糖/.test(intent)
      ? '这里只估游离糖，总糖和添加糖没有单列。'
      : ''
    const salt = /多少盐|盐分|盐多/.test(intent) ? '钠包括调料和食物里的钠，没单列食盐。' : ''
    const detail = (output ? output + '。' : '') + (full || fluid || added ? water : '')
    return detail + sugar + salt
  }
  function today(s: State, q: string): Details {
    const links = [record, food]
    if (deps.W.instrument(s, 'body') < 2) return ['知身 Pro 才有当天的摄入估算。', ['游离糖是什么？'], links]
    const row = deps.Metabolism.chart(s).at(-1)
    if (!row || row.day !== dayOf(s)) return ['知身还没有今天的饮食记录。', [], links]
    const water = '总水分 ' + row.water + ' mL，含食物里的水。'
    return [
      '按知身今天到现在的记录估算，' +
        nutrientText((key) => (key === 'alcohol' || key === 'caffeine' ? NaN : row[key]), q, water),
      ['下顿配什么菜？'],
      links,
    ]
  }
  function nutrition(s: State, lines: Selection[], q: string): Details {
    if (lines.some(({ qty }) => qty < 1)) return ['份数是零，没东西可算。', ['一份呢？'], [food]]
    const foods: { x: Food; qty: number }[] = lines.map(({ id, qty }) => ({
      x: item(id) || { name: id, nutrients: deps.Metabolism.profile(id) },
      qty,
    }))
    const other = foods.find(({ x }) => !x.nutrients)
    if (other) return [other.x.name + '是日用品。' + other.x.detail, ['怎么用？', '本区多少钱？'], [food]]
    const one = foods.length === 1
    const first = foods[0].x
    const names = cut(foods.map(({ x, qty }) => x.name + (qty === 1 ? '' : ' × ' + qty)).join('、'), 34)
    const high =
      deps.W.instrument(s, 'body') >= 2 ||
      (deps.W.instrument(s, 'shop') >= 2 && foods.every(({ x }) => x.id && deps.Grocer.quote(s, 'online', x.id)))
    const flags = [
      foods.some(({ x }) => x.caffeine) && (!high || !/咖啡因/.test(q)) ? '含咖啡因' : '',
      foods.some(({ x }) => x.alcohol) ? '含酒精' : '',
      foods.some(({ x }) => x.spicy) ? '有辣味' : '',
    ].filter(Boolean)
    const extra = flags.length ? flags.join('，') + '。' : ''
    const suggestions = one && first.id ? ['这份要煮吗？', '能放多久？'] : ['下顿配什么菜？', '食袋里还剩什么？']
    if (!high) {
      const print = one && first.id ? deps.Provisions.packageFacts(first) : null
      const label = print
        ? '包装摘录按整份 ' + print.grams + ' g 计，' + print.rows.map(([k, v]) => k + ' ' + v).join('、') + '。'
        : ''
      const sugar = /糖/.test(q) ? '碳水不能当作总糖或游离糖。' : ''
      const description = print ? '' : one && first.detail ? first.detail : '光凭菜名很难估算分量。'
      return [
        names +
          '。' +
          description +
          extra +
          label +
          sugar +
          '知身 Pro 可查配方估算。邻里购 Pro 也能查线上在售品。',
        suggestions,
        [food, record],
      ]
    }
    let parts: Serving[] = foods
    let liquid = ''
    let name = names
    const pour = one && first.id ? deps.Provisions.portion(s, first) : null
    if (pour?.nutrients && pour.grams !== first.grams) {
      if (/[一二两三四五六七八九十\d]杯|一次|每次|每杯|这杯|这次|分杯/.test(q)) {
        parts = [{ x: pour, qty: foods[0].qty }]
        liquid = '按每杯 ' + pour.nutrients.water + ' mL 算。'
      } else liquid = '每次喝 ' + pour.nutrients.water + ' mL。'
    }
    let added = foods.reduce((sum, { x, qty }) => sum + (x.id ? deps.Provisions.powderWater(x) * qty : 0), 0)
    const intent = foods.reduce((question, { x }) => question.replaceAll(norm(x.name), ''), q)
    const prepared =
      kitchenMode(intent) || /一起煮|下锅|煮好|煮完|煮熟|煮后|冲好|加水|要多少水|放多少水/.test(intent)
    if (!added && prepared && foods.every(({ x }) => x.id)) {
      const ids = lines.map((v) => v.id)
      const plan = deps.Kitchen.plan(s, method(s, first, ids, intent), ids)
      if (!plan.entry) return [names + '。' + plan.reason, suggestions, [cook, food]]
      const qty = foods[0].qty
      if (!foods.every((v) => v.qty === qty))
        return [names + '。一锅只放每样各一份。这些份量配不齐相同的几锅。', ['只做一锅呢？'], [cook, food]]
      parts = [{ x: plan.entry, qty }]
      name = plan.entry.name + (qty > 1 ? ' × ' + qty + ' 锅' : '')
      added = plan.entry.water * qty
    }
    const sum = (key: Nutrient) =>
      parts.reduce(
        (n, { x, qty }) =>
          n +
          ((key === 'alcohol' || key === 'caffeine'
            ? x[key]
            : (x.nutrients?.[key] ?? (key === 'water' ? x.water : undefined))) ?? NaN) *
            qty,
        0
      )
    const value = (key: Nutrient) => Math.round(sum(key) * 10) / 10
    const water =
      '总水分 ' + Math.round(sum('water') + added) + ' mL' + (added ? '（含加水 ' + added + ' mL）' : '') + '。'
    const grams = parts.reduce((n, { x, qty }) => n + (x.grams ?? NaN) * qty, 0)
    const dry = parts === foods && (added || foods.some(({ x }) => x.steep))
    const head =
      name + (Number.isFinite(grams) ? (dry ? '，原料 ' : '，') + grams + ' 克' : '') + '。按配方估算，'
    const detail = nutrientText(value, intent, water + liquid, !!added)
    return [head + detail + extra, suggestions, [food, record]]
  }
  function foodNote(s: State, q: string, x: Item | null): Details | null {
    if (
      /价格|多少钱|怎么买|多少克|含量|几毫克|千卡|营养成分|每份|成分表|出厂|购物|有货|讲个|故事|腹痛|肚子疼|肚子痛|腹泻|呕吐|拉肚子/.test(
        q
      )
    )
      return null
    if (x && shelf.test(q)) return null
    const hint = (key: string, text: string, next: string, target = food): Details => [
      text,
      [next],
      [target, guide(s, key)],
    ]
    if (!x && /鲜奶|酸奶|低温奶|巴氏奶|乳品|奶制品/.test(q) && shelf.test(q))
      return hint(
        'n15',
        '冷藏奶要一直冷藏。开封后按包装提示尽快喝完，别沿用未开封的日期。过期的就别喝了。',
        '全脂牛奶怎么保存？'
      )
    if (/酒驾|酒后|喝酒|酒精|白酒|啤酒|烈酒|喝了酒/.test(q) && /开车|出车|驾驶|酒驾|醒酒/.test(q))
      return hint(
        'n09',
        '喝酒不开车。别用喝水、睡了一觉或自己的感觉判断能否驾驶。把车停好，在附近找地方过夜。',
        '今晚住哪？',
        self
      )
    if (/喝酒|酒精|白酒|啤酒|烈酒/.test(q) && /暖|御寒|受寒|冷|驱寒|发热/.test(q))
      return hint('n09', '找暖和的地方，可以查本区的避寒点。酒水这一栏只列了瓶签和价钱。', '今晚住哪？', self)
    if (/解辣|辣.*(?:怎么办|喝水|喝奶|牛奶|缓解|压一压|没用)|(?:喝水|喝奶|牛奶).*辣/.test(q))
      return hint(
        'n08',
        '嘴里辣得难受，平时喝得惯牛奶的话，可以试一小口。奶可能比白水更能缓和嘴里的灼热感。肚子舒不舒服又是另一回事。',
        '牛奶怎么保存？'
      )
    if (/(?:咸|盐|钠).*(?:口渴|渴了|口干|喝水|找水)|(?:渴|喝水).*(?:咸|盐|钠)/.test(q))
      return hint(
        'n06',
        '吃得咸，有些人会更想喝水。看包装时留意钠和每包有几份。下一班前带上水，渴了分次喝，没法按一碗面的盐算出你该喝几杯。',
        '火鸡面里有多少钠？',
        self
      )
    if (/补铁|铁怎么补|铁的?吸收|吸收.*铁|缺铁.*吃|哪些.*含铁/.test(q))
      return hint(
        'n04',
        '牛肉和豆腐都含铁。吃豆腐时配点甜椒，里面的维生素 C 能帮助吸收这顿饭里的非血红素铁。光看餐单，没法判断有没有贫血。',
        '老豆腐含多少铁？'
      )
    if (/补钾|钾怎么补|缺钾.*吃|哪些.*含钾|钾.*(?:钠|血压)|(?:钠|血压).*钾/.test(q) && !/多少|摄入|今天/.test(q))
      return hint(
        'n06',
        '蒸红薯、香蕉和豆类都含钾。吃得咸时也得留心钠，添一根香蕉抵消不了一碗咸汤。',
        '香蕉含多少钾？'
      )
    if (/纤维/.test(q) && /喝水|补水|水分|干粮|肚子|排便|便秘/.test(q))
      return hint(
        'n05',
        '增加膳食纤维时也要留够水，排便才容易些。平时吃得少的话，蔬菜和全谷物一点点加，突然加很多可能胀气。',
        '食袋里还剩什么？'
      )
    if (
      /咖啡因|咖啡|浓茶|提神饮料/.test(q) &&
      /提神|睡|困|熬|影响|作用|多久|精神|能不能喝/.test(x ? q.replaceAll(norm(x.name), '') : q)
    )
      return hint(
        'n10',
        '咖啡因能暂时提神，也可能让人入睡更晚、睡得更短。离打算睡觉的时间近了，可以换成不含咖啡因的饮料。困得厉害时别靠咖啡撑着出车。',
        '今天睡哪里？',
        self
      )
    if (
      /维生素c|维c|维生素/.test(q) &&
      /蔬菜|菜怎么|哪些菜|哪种菜|什么菜|甜椒|久煮|水煮|损失|怎么补|买什么|吃什么/.test(q)
    )
      return hint(
        'n04',
        '想补维生素 C，可以挑甜椒或橘子。蔬菜久煮会损失一部分维生素 C。甜椒洗净生吃也行，其他食材还得看各自的做法。',
        '甜椒多少钱？',
        shop
      )
    if (/我渴了|渴了怎么办|好渴|想喝水/.test(q))
      return hint('n11', '先看看壶里有没有水。口渴时分几次喝，出门前再看下一站哪里能接水。', '哪里接水？', self)
    if (
      !x &&
      !/外卖|饭盒|盒饭|送餐|餐盒|出锅|快过期/.test(q) &&
      (/食材|食品|食物|面包|便当|干粮|饮料|零食|保质期/.test(q) || /过期.*能吃/.test(q)) &&
      /保质|过期|标期|隔夜|会坏|变质|开封|放车|存放|保存|冷藏|保鲜|怎么存|放几天|放多久/.test(q)
    )
      return hint(
        'n15',
        '标期要配合包装上的存放条件看。开过封的先看开封提示，干粮防潮。车里温度忽高忽低，不能当冰箱。过期或存放状况可疑的别冒险吃。',
        '我有什么快过期了？'
      )
    return null
  }
  function variety(s: State, q: string): Details {
    const note = deps.W.instrument(s, 'body') >= 3 ? deps.Metabolism.guidance(s) : ''
    const curry = /咖喱|换肉/.test(q)
    const plain = curry
      ? '三顿咖喱饭，鸡肉换成牛肉，嘴里还是那股咖喱味。米饭照旧，配个炒蛋，味道就变了。'
      : '米饭、白面、土豆味道淡，天天见也还好。更容易吃腻的是配菜和浓酱。米饭配上番茄炒蛋，就换了个味道。'
    const mood = /心情|开心|不高兴/.test(q) ? '吃腻了，同一份饭也少了点满足感。' : ''
    return [mood + (curry ? plain : note || plain), ['看看我的食袋', '本区便当多少钱？'], [food, cook, record]]
  }
  const battery = link('电池与充电', 'battery')
  const wallet = link('钱包与应急', 'wallet')
  const rentalWords =
    /共享|租|押金|免押|归还|还到|还回|还给|怎么还|何时还|几时还|时候还|去哪还|哪儿还|怎么收|借还|借(?!线)|边走|带走|计时|计费|超时|半小时|半个钟|几档/
  const bankWords = /充电宝|共享宝|移动电源|旧宝|租电宝/
  function phonePower(s: State, q: string, x: Item | null, recent: Chat | undefined): Details | null {
    const bank = bankWords.test(q)
    const oldBank = bank && /旧|抽屉|离职箱|工位|松动|接头松/.test(q)
    const cable = /借线|没带线|没有充电线|没线|借.{1,3}充电线|自带线|自备线/.test(q)
    const follow =
      !bank &&
      !recent?.chat &&
      recent?.answer.includes('共享充电宝') &&
      /押金|租时/.test(recent.answer) &&
      /^(?:那|如果|请问|一共|这个)?(?:押金|归还|怎么还|还到|退钱|几档|多少钱|怎么算|怎么收|拔线|拔掉|(?:几|\d+)分钟)/.test(
        q
      )
    const rental =
      !oldBank &&
      (!cable || /共享|押金/.test(q)) &&
      (follow ||
        (bank && rentalWords.test(q)) ||
        /充电柜|还宝|边走边充|原地(?:租用|充电|补电)/.test(q) ||
        /^(?:请问|这里|现在|本地|给)?(?:手机充电|充电宝)(?:要|得)?(?:多少钱|怎么收费|怎么计价)/.test(q) ||
        (s.borrowedPower && /^(?:怎么还|退押金|还在哪|哪儿还|归还|这笔租金|拔线|拔掉|还在计费)/.test(q)))
    const portable = x?.id === 'd83' || x?.id === 'd82'
    if (!rental && !oldBank && /二手|转卖|卖掉|验货|成色|买|比价|本区多少钱|哪里有卖|还有几个|有多少个/.test(q))
      return null
    const unqualified =
      bank && !cable && !/便携|自备|自带|我有|自己|我的|存电|两格|一格|备用充电线|还剩|几格/.test(q)
    const mobile = /手机|黑屏|水滴灯|插卡应急|充电口|充电柜|公用插座|公共插座|充电席/.test(q)
    const socket = /插座|充电席/.test(q)
    const car = /驻车电池|驻车电源|储能箱/.test(q) || x?.id === 'd17'
    const feed = car && /手机|给我补电/.test(q)
    const slow = /八成|80%|充得慢|充电.*慢|越充越慢|慢充|充满.*慢/.test(q) && /充|手机|功率/.test(q)
    const wet =
      /水滴灯|湿口|充电口.*(?:潮|水|湿|故障|自检)|(?:受潮|进水|湿了).*充电|接口.*(?:湿|潮|水|自检)/.test(q)
    const emergency =
      /黑屏|没电开不了机|没电了?无法开机|插卡(?:应急|补电|充电)|手机.*(?:没电|没了电|开不了机|不亮|关机)|亮不了码|付款码.*(?:不亮|亮不)/.test(
        q
      ) ||
      (mobile && !deps.W.power(s).usable)
    const blocked = !deps.Moisture.canCharge(s)
    const detach = deps.Charging.connected(s) ? '换线前先拔掉共享宝，拔线不算归还。' : ''
    const transfer = (text: string, next: string, book: string, extra?: Link): Details => [
      text,
      [next],
      [battery, extra, guide(s, book)].filter((link) => link !== undefined),
    ]
    if (
      (wet && !(rental && /归还|还回|怎么还|退押/.test(q))) ||
      (blocked &&
        !rental &&
        (emergency || feed || socket || oldBank || unqualified || /给手机充|手机.*充电|充不进/.test(q)))
    )
      return transfer(
        (blocked ? '现在接口没通过自检。' : '水滴灯亮时，接口会暂停供电。') +
          '换共享宝或插卡也不能接线。先把手机放在干燥处，等自检通过。还认不出插头，可以去新湾数码检修。',
        '手机黑屏了怎么办？',
        'h10',
        s.loaded ? link('新湾数码', 'area:3') : link('手机维护', 'cabin')
      )
    if (rental) {
      if (/充满|自动退|用尽|用完|多少电|多少毫安|容量|断电/.test(q))
        return transfer(
          '每台最多给手机补 ' +
            deps.Charging.capacity +
            ' mAh。充满会断开，电用尽也会断开。带走的仍按时间计费，交还才停表。',
          '共享充电宝怎么计费？',
          'h12'
        )
      const price = (s.borrowedPower ? '这笔租借' : local(s)) + '每档 ¥' + deps.Charging.rate(s) + '。'
      const compare = /自备|自带|便携|哪个快|哪种快/.test(q) ? '自备便携充电宝有存电时是 20 W。' : ''
      const port = blocked || wet ? '接口没过自检时不能接线，仍可归还。' : ''
      return transfer(
        '共享充电宝 5 W，能边走边充。每 30 分钟一档，不满也算，31 分钟就是两档。' +
          price +
          '手机到八成后功率减半。原地充完当场还，带走要交押金。押金、附加费和借还看电池页。拔线不等于归还。' +
          compare +
          port,
        '自备便携充电宝怎么用？',
        'h12'
      )
    }
    if (oldBank)
      return transfer(
        (s.items?.bank ? '离职箱里那只旧充电宝还剩一格。' : '离职箱里的旧充电宝现在没在手边。') +
          '接头松动，10 W，接一次 18 分钟，最多 280 mAh。手机到八成后功率减半。' +
          detach,
        '便携充电宝怎么存电？',
        'h11',
        wallet
      )
    if (emergency)
      return transfer(
        '黑屏先摸摸机壳。手机冻透时，放回内袋暖一暖，看看能不能亮。付款码亮不了时，钱包里有插卡应急，电子余额要够 ¥3。公用短线接 15 分钟，最多 45 mAh。接口潮湿时不能插。' +
          detach,
        '共享充电宝怎么借？',
        'h10',
        wallet
      )
    if (socket)
      return transfer(
        '楼里的公用插座是 10 W，手机到八成后功率减半。空港出发层有充电席，先看座位费和能坐多久。' + detach,
        '共享充电宝怎么计费？',
        'h16',
        link('空港出发层', 'hub:10:3')
      )
    if (!feed && (x?.id === 'd17' || /储能箱/.test(q)) && /还剩|剩余|几格|有多少电|多少格/.test(q)) {
      const owned = deps.Provisions.has(s, 'd17')
      return [
        owned ? '箱子上还亮着 ' + (s.provisions?.cells || 0) + ' 格。' : '手上没有储能箱。',
        ['储能箱在哪里补电？'],
        [link('停车电煮', 'kitchen:van')],
        'd17',
      ]
    }
    if (!feed && (x?.id === 'd17' || /储能箱/.test(q)) && /续电|存电|充电|补电|怎么充|哪里充/.test(q)) {
      const cell = deps.Kitchen.charge(s)
      const where = '打开做饭，选停车电煮，在独立储能一栏找补电站。'
      const now = !deps.Provisions.has(s, 'd17')
        ? '要先带上储能箱。'
        : cell.reason || '这里能补 ' + cell.qty + ' 格，¥' + cell.fee + '，约 ' + cell.min + ' 分钟。'
      return [where + now, ['储能箱能给手机充电吗？'], [link('停车电煮', 'kitchen:van'), guide(s, 'h13')], 'd17']
    }
    if (feed)
      return transfer(
        '驻车电池和车载储能箱给手机供电都是 20 W，手机到八成后功率减半。两边各扣各的余电。用驻车电池还要留意暖器，用储能箱就得给下一锅饭留电。' +
          detach,
        '共享充电宝怎么计费？',
        'h13'
      )
    if (unqualified)
      return transfer(
        '共享充电宝 5 W，按借用时间收费，押金和借还看电池页。自备便携充电宝要先存电，给手机补电是 20 W。离职箱里接头松的旧宝只有 10 W。手机到八成后，充电功率都减半。',
        '共享充电宝怎么计费？',
        'h12',
        food
      )
    if (
      cable ||
      ((portable || /移动电源/.test(q)) &&
        !/多少钱|价格|贵吗|便宜|几块|哪里卖|有货|库存|磨损/.test(q) &&
        (bank || /备用充电线|存电|充电线|几格|补电|充手机|手机充电/.test(q)))
    ) {
      const has = deps.Provisions.has(s, 'd83')
      const line = deps.Provisions.has(s, 'd82') ? '带着备用充电线，不用借线。' : '借线 ¥1，多花 10 分钟。'
      return [
        '便携充电宝空电交货，先在柜台存电。共两格，每格最多给手机补 1000 mAh。' +
          (has ? '手头还剩 ' + (s.outfit?.cells || 0) + ' 格。' : '') +
          line +
          '自带线和借线都是 20 W。手机到八成后功率减半。' +
          (blocked ? '现在接口没过自检，不能接线。' : detach),
        ['共享充电宝怎么计费？', '备用充电线多少钱？'],
        [battery, food, guide(s, 'h11')],
        portable ? x.id : 'd83',
      ]
    }
    if (slow)
      return transfer(
        '手机充到八成后，功率降到前半段的一半。共享充电宝 5 W，公用插座 10 W，自备便携充电宝、驻车电池和车载储能箱是 20 W。多等一会儿可能跨过下一档租时。',
        '共享充电宝怎么计费？',
        'h12'
      )
    if (mobile && !x && /充电|补电|怎么充|哪里充|充得快/.test(q) && !/健康度|换电池|剩多少|有多少电/.test(q))
      return transfer(
        '赶路可以借共享充电宝，5 W，押金和借还看电池页。能坐下来，楼里的公用插座是 10 W。自带便携充电宝有存电时是 20 W。手机到八成后功率减半。',
        '共享充电宝怎么计费？',
        'h12'
      )
    return null
  }
  function cityNotice(s: State, q: string): Details | null {
    if (/充电|补电|电池|手摇|储能|车充|车里|车内|车厢|驻车|车载|(?:手机|暖手宝).*(?:电|关机)/.test(q)) return null
    const board = link('看街区公报', 'grid:' + s.loc + (deps.W.instrument(s, 'info') ? ':info' : ''))
    const reply = (key: string, text: string, next: string, action?: Link): Details => [
      text,
      [next],
      [board, action, guide(s, key)].filter((link) => link !== undefined),
    ]
    if (/停火|热食票|限供热饭|(?:饭摊|食堂|热饭|摊饭|汤面).*(?:开灶|开火|限供|几点|时段|封冻|停气)/.test(q)) {
      const kitchen = deps.Winter.kitchen(s)
      const notice =
        kitchen.locked || kitchen.claimed
          ? kitchen.reason
          : kitchen.limited
            ? '今天 ' + kitchen.start + ' 时到 ' + kitchen.finish + ' 时开灶，摊饭和汤面在本区合用一张热食票。'
            : '今天没贴限供或停火的告示。摊饭还得看各家营业时间。'
      return reply(
        'u08',
        local(s) + '，' + notice + '想换一家，看看街区图。明天开不开火，要等早上的告示。',
        '食袋里有什么？',
        link('看街区图', 'atlas')
      )
    }
    if (/信号|基站|通信塔|断网|收款码.*限额|线上.*单笔限额/.test(q)) {
      const now = deps.Ledger.network(s).text
      return reply(
        'u05',
        '屋里来电了，基站和回传线路未必同时恢复。' +
          (now ? local(s) + '，' + now : '付款前看看手机上的信号和柜台贴的限额。'),
        '停电时哪里看公报？',
        link('看钱包', 'wallet')
      )
    }
    if (/停水|断水|供水|水压|水塔|泵房|泵站|水龙头没水|几时来水|什么时候来水/.test(q)) {
      const tap = deps.Winter.utility(s).tap
      return reply(
        'u07',
        local(s) +
          (tap ? '，' + tap + '。' : '，眼下没见水压告警。') +
          '水泵要用电，楼下来水了，楼上也可能还得等。出门前翻翻街区公报，再看水房门口的牌子。',
        '热饭什么时候停火？'
      )
    }
    if (
      /换热站|供热支路|供暖支路|暖气.*(?:不热|忽冷忽热)|(?:供热|停暖|供暖).*(?:为什么|怎么回事|原因|供电)/.test(q)
    )
      return reply(
        'u01',
        '隔条街的两栋楼可能接着同一条供热支路。先看换热站有没有贴抢修告示，问客房时把夜里的供热时段也问清楚。',
        '今晚住哪里？',
        post
      )
    const supplies = link('翻进货簿', 'supply')
    if (/工厂.*(?:货架|减产|供货)|减产|车间.*(?:停电|停产|限电)|限电.*(?:车间|工厂)/.test(q))
      return reply(
        'u06',
        '厂里少开一班，店里可能还有昨天到的货。等下一批补货少了，货架上才看得出来。要跑一趟，先核对门店余量。',
        '哪里看物资和补货？',
        supplies
      )
    if (/铁路|货运站|货运列车|空车皮/.test(q))
      return reply(
        'u11',
        '货运站得等车皮腾出来。前一批还没卸完，下一批就算装好了也可能得等。看铁路公报，再核对进货簿上的到货消息。',
        '哪里看物资和补货？',
        supplies
      )
    if (/油站.*(?:排队|缺油|到货)|燃料.*(?:储备|供暖|到货)|油料.*(?:补给|运输)/.test(q))
      return reply(
        'u15',
        '风停了，港里的车还得一辆辆装走。燃料要靠铁路和公路往里送，今天能不能补上，看油站门口最新的牌子。',
        '铁路堵了影响补货吗？'
      )
    if (/(?:公路|道路|封桥|大桥|桥面).*(?:补货|运货|供货|物资|饭价)|货车.*(?:封桥|绕行)/.test(q))
      return reply(
        'm08',
        '封桥后货车得绕路，送货时间可能变长。店里若还有存货，眼下不一定缺东西。先对一下公路消息和门店的进货簿。',
        '哪里看物资和补货？',
        supplies
      )
    if (/物资|进货簿|配给仓|调货仓|货架.*(?:缺货|补货)|(?:哪里|怎么).*补货/.test(q))
      return reply(
        'u12',
        '街区公报能看物资紧不紧，买得到几份还要核对门店余量。进货簿把现货和路上的货分开记。' +
          (deps.W.instrument(s, 'shop') >= 2 ? '路上有货也得等交接。' : '邻里购 Pro 可以查本区在途补给。'),
        '工厂减产怎么影响货架？',
        supplies
      )
    if (/停电|限电|轮供|电网|变电站|市政公报|街区公报|(?:小区|全街|市里|街区|楼里)断电/.test(q))
      return reply(
        'u04',
        '街口有本区的供电和抢修公报。寒潮里取暖用电多，街灯亮了，别处也可能还在轮供。恢复时间得看最新告示。',
        '停电后信号为什么没恢复？'
      )
    return null
  }
  function heater(s: State): Details {
    const rest = link('看住处', 'rest')
    const booking = deps.Winter.held(s)
    const held = booking && deps.Winter.quote(s, booking.kind, 0, booking.zone)
    if (held?.covered)
      return [
        deps.W.zones[held.zone][0] +
          '的' +
          held.name +
          '房费已付到 ' +
          when(held.until) +
          '。按 24 小时一段计费，退房前能外出再回。',
        ['车里怎么保暖？'],
        [rest, post],
      ]
    const hotel = deps.Winter.quote(s, 'hotel', 0, s.loc)
    const cost = (q: Place) => q.name + '，24 小时 ¥' + q.fee + '。现在入住，' + when(q.until) + ' 退房。'
    const here = hotel.open
      ? cost(hotel) + '前台挑朝向，房卡另押 ¥' + deps.Inn.bond + '，顶楼木牌免押。'
      : hotel.reason
    if (overdue(s)) {
      return [
        overdue(s) + '集体宿舍和急转床暂时不能用。' + here,
        ['欠缴了多少？', '车里怎么保暖？'],
        [dues, rest],
      ]
    }
    const dorm = deps.Winter.quote(s, 'berth', 0, s.loc)
    const v = deps.W.winter(s)
    const place = dorm.open
      ? cost(dorm)
      : s.berth
        ? '床位在' + deps.W.zones[s.berth.zone][0] + '，看回执上的启用时间。'
        : v.room
          ? v.name + '登记 ¥' + v.price + '。入住时另收 24 小时床位费。' + (v.reason || '回执生效后能入住。')
          : '集体宿舍得提前登记，里巷、西山、白塔等地有窗口。入住按 24 小时一段计费。'
    return [here + place, ['我有多少暖贴？', '车里怎么保暖？'], [post, rest, link('看供热', 'grid:' + s.loc)]]
  }
  function snack(s: State, q: string): Details {
    const protein = /蛋白质|高蛋白|补蛋白/.test(q)
    const printed = (x: { id: string }) =>
      deps.Provisions.packageFacts(required(item(x.id)))?.rows.find(([key]) => key === '蛋白质')?.[1]
    const perYuan = (x: { id: string; price: number }) => Number.parseFloat(printed(x) ?? '') / x.price
    const cap = q.match(/(\d{1,3})(?:块|元|以内|以下)/) || q.match(/[¥￥](\d{1,3})/)
    const limit = cap ? Number(cap[1]) : Math.floor(s.l.cash / 100)
    const avail = []
    for (const ch of near(s)) {
      if (!ch.open) continue
      const list = deps.Grocer.list(s, ch.id)
        .filter((v) => v.stock && v.price <= limit && v.kind === 'meal' && (!protein || printed(v)))
        .sort((a, b) => (protein && perYuan(b) - perYuan(a)) || a.price - b.price)
      for (const row of list) {
        const cart = deps.Grocer.basket(s, ch.id, { [row.id]: 1 })
        if (!cart.reason) {
          avail.push({ ch, row, cart })
          break
        }
      }
    }
    avail.sort((a, b) => (protein && perYuan(b.row) - perYuan(a.row)) || a.cart.total - b.cart.total)
    if (!avail.length)
      return [
        protein
          ? '这个预算没找到标着蛋白质含量的即食便当。主食旁配上豆干或熟鸡蛋也行。'
          : '本区现在没找到这个预算能结账的即食便当。先看看随身食袋和摊饭。',
        ['食袋里有什么？', '怎么借热水？'],
        [food, link('交班小摊', 'stalls')],
      ]
    const { ch, row, cart } = avail[0]
    return [
      ch.name +
        '有' +
        row.name +
        (protein ? '，包装标着每份蛋白质 ' + printed(row) : '') +
        '，一份 ¥' +
        cart.total +
        '。结账 ' +
        cart.min +
        ' 分钟，开盒就能吃。' +
        (ch.id === 'mart' || ch.id === 'shop' ? '这张小票在本区也能累计热水。' : ''),
      [row.name + '能放多久？', '还有更省的做法吗？'],
      protein ? [market(ch), food, guide(s, 'n02')] : [market(ch), food],
      row.id,
    ]
  }
  function takeout(s: State, q: string): Details {
    const menu = deps.Platform.meals(s).filter((r) => r.stock && !r.reason)
    const options = []
    const links = [link('看外卖餐牌', 'aisle:takeout'), guide(s, 'n02')]
    const pro = deps.W.instrument(s, 'body') >= 2
    for (const main of menu.filter((r) => !r.supply)) {
      const order = { [main.id]: 1 }
      if (main.price < main.minimum) {
        const egg = menu.find(
          (v) => v.from === main.from && v.supply === 'egg' && main.price + v.price >= main.minimum
        )
        if (!egg) continue
        order[egg.id] = 1
      }
      const cart = deps.Platform.basket(s, order, /专送/.test(q))
      if (!('delivery' in cart)) continue
      const title = cart.lines.map((v) => v.name).join('配')
      if (!pro && !/肉|蛋|鱼|鸡|虾|豆腐|牛|鸭/.test(title)) continue
      const protein = pro
        ? cart.lines.reduce((sum, v) => sum + required(deps.Metabolism.profile(v.name)).protein, 0)
        : 0
      options.push({ cart, title, protein })
    }
    options.sort(
      (a, b) =>
        Number(!!a.cart.reason) - Number(!!b.cart.reason) || b.protein - a.protein || a.cart.total - b.cart.total
    )
    const pick = options[0]
    if (!pick) return ['这会儿没找到合适的外卖搭配。要不要看看本区卖的便当？', ['想补蛋白，便当怎么选？'], links]
    const { cart, title, protein } = pick
    const amount = pro
      ? '按知身配方估算，合计蛋白质 ' + protein + ' 克。'
      : '从菜名看有蛋白质来源，具体分量得看配方。'
    return [
      cart.store +
        '的' +
        title +
        '。' +
        amount +
        (cart.reason || (cart.express ? '专送' : '普通配送') + '这单共 ¥' + cart.total + '。'),
      ['想补蛋白，便当怎么选？'],
      links,
    ]
  }
  const stamped = (v: { sku?: string; at?: number }) => (v.sku ? '下单 ' : '出锅 ') + when(v.at ?? NaN)
  function bag(s: State): Details {
    const basic = (key: string): key is keyof typeof deps.Pantry.pick => Object.hasOwn(deps.Pantry.pick, key)
    const boxes = [...deps.Kitchen.boxes(s), ...deps.Platform.food(s)]
      .sort((a, b) => (a.at ?? NaN) - (b.at ?? NaN))
      .map((v) => v.name + ' × ' + ('qty' in v ? v.qty || 1 : 1) + '（' + stamped(v) + '，' + v.heat + '）')
    const packed = inventory(s)
      .sort((a, b) => Number(!!b.left) - Number(!!a.left) || deps.Pantry.byLabel(a, b))
      .map((v) => {
        const x = basic(v.key) ? deps.Pantry.pick[v.key] : required(item(v.key))
        const date = v.left ? '已开瓶，余 ' + v.left + ' mL' : '标至 ' + when(v.printed)
        return x.name + ' × ' + v.qty + '（' + date + '）'
      })
    const list = boxes.concat(packed).slice(0, 3)
    const count =
      '食袋 ' +
      (deps.Provisions.payload(s) / 1000).toFixed(2) +
      ' / ' +
      (deps.Provisions.capacity(s) / 1000).toFixed(2) +
      ' 公斤。'
    return [
      count +
        (list.length ? '先看' + list.join('、') + '。' : '没翻到存粮。') +
        (s.items.food ? '红豆面包在「随身」的外袋，点「吃面包」就行。' : '') +
        (boxes.length ? '熟食别留在车里久放。' : packed.length ? '标期只适用于按要求保存的未开封食品。' : ''),
      ['本区什么便当便宜？', '怎么保存干粮？'],
      [food, cook, guide(s, 'n15')],
    ]
  }
  function lunch(s: State, q: string): Details {
    const delivery = /外卖|送餐/.test(q)
    const boxes = delivery ? deps.Platform.food(s) : [...deps.Kitchen.boxes(s), ...deps.Platform.food(s)]
    const row = boxes.find((v) => q.includes(norm(v.name))) || boxes.find((v) => v.reheat) || boxes[0]
    const plan = row?.reheat
    const pending = delivery && deps.Platform.orders(s).some((v) => v.kind === 'meal')
    const stamp = row
      ? row.name +
        '，' +
        stamped(row) +
        '，到现在 ' +
        Math.floor((s.t - (row.at ?? NaN)) / 60) +
        ' 分钟，' +
        row.heat +
        '。'
      : pending
        ? '外卖还没签收。'
        : ''
    const where = plan
      ? plan.reason || plan.name + '要 ¥' + plan.fee + '，约 ' + plan.min + ' 分钟。'
      : row?.reheated != null
        ? '已经回热过。'
        : row?.entry.kind === 'snack' || row?.entry.kind === 'drink'
          ? '这一份不收回热。'
          : ''
    const caution = '熟食到手尽快吃，留用得及时冷藏。保温袋不能保证温度，存放不当也不能靠回热补救。'
    const service = '共享灶只给凉下来的饭盒和外卖主食回热一次，每份 ¥2，同批一起热。'
    return [
      stamp + where + caution + service,
      ['食袋里还剩什么？'],
      [food, cook, guide(s, delivery ? 'n23' : 'n15')],
    ]
  }
  const equipment: Record<string, string> = {
    d06: '暖贴会逐渐降温，入睡前要取下。休息时可以选先预热。',
    d08: '在食袋与日用里选手摇充电。要花二十分钟，手头有活时先交班。',
    d11: '开伙会优先找空饭盒。占着上一餐时，下一份要另找地方装。',
    d13: '停车、卸货，用独立储能箱。车内不能用明火或发动机怠速做饭。',
    d14: '配户外炉具和燃料罐，到北岸、城南等露天灶位。小炒要两样食材，炖煮可以只下一样。',
    d15: '还要便携炒锅和燃料罐。车里不点火，天气差时露天灶会关。',
    d16: '仅限露天灶。开新罐后能做四份，跟炒锅和炉具一起用。',
    d17: '给电煮锅单独供电，一锅 30 格。也可按 20 W 给手机补电，手机到八成后功率减半。',
    d18: '到露天灶收工时少花四分钟，炒完锅底也好收拾些。',
    d19: '菜和主料一起下锅时，切配会快一点。单份冲泡用不着。',
    d20: '放在行李里减缓干货损耗。做干粮、加调味料时会磨损。',
    d31: '借灶没自带筷勺时会拆一包，省一元租餐具的钱。',
    d32: '开伙时能盛饭，没饭盒也不用再付配盒费。',
    d33: '借灶时可以省下餐具租费。用过可以翻面看看磨损。',
    d34: '洗锅时一起用，省六分钟。',
    d35: '洗锅时用掉一瓶，省下三元清洁剂钱。',
    d36: '洗锅能省三分钟，也可以拿去擦窗槽。一张只能用一次。',
    d37: '手头没有空碗时开伙会用一只，能把锅腾出来。',
    d52: '围好能挡一部分冷风。已经有围巾时，两样的保暖不会相加。',
    d53: '能挡冷，搬货要防磨还得劳保手套。',
    d54: '先戴棉手套或劳保手套，再套上这一层。',
    d80: '要配五号电池，装一次照明八小时。',
    d81: '配电池手电筒，一组能亮八小时。',
    d82: '搭配便携充电宝给手机补电，省下借线的 ¥1 和 10 分钟。',
    d83: '空电交接。先存电，两格，每格最多 1000 mAh。自带线和借线都是 20 W。',
    d87: '带去借灶，免租一次餐具。还能转卖，按成色折价。',
    d88: '吃罐头或拿罐头做饭时能省四分钟。',
  }
  function how(s: State, x: Item): Details {
    const own = deps.Provisions.qty(s, x.id)
    const q = own ? deps.Provisions.bag(s).find((v) => v.id === x.id) : null
    const op = q?.actions.find((v) => v.go.startsWith('ration:') && !v.reason) || q?.actions[0]
    const gear = equipment[x.id]
    const line = gear || x.detail
    const action = op?.go?.startsWith('ration:')
      ? '食袋里选「' +
        op.title +
        '」' +
        (op.minutes ? ('dark' in op && op.dark ? '，最长 ' : '，用时 ') + op.minutes + ' 分钟' : '') +
        '。' +
        (op.reason || '')
      : ''
    const use = gear && /^d(11|1[3-9]|20|3[1-7]|87|88)$/.test(x.id)
    const hardware = x.group === '五金'
    const mart = hardware && deps.Grocer.channels(s).find((v) => v.id === 'mart')
    return [
      x.name + '。' + line + (action && line.length < 52 ? action : '') + (own ? '' : '你现在没带这一件。'),
      hardware ? ['本区多少钱？'] : ['本区多少钱？', '吃不完怎么存？'],
      hardware ? (mart ? [food, market(mart)] : [food]) : use ? [cook, food] : [food, shop],
    ]
  }
  function cuisine(s: State, x: Item, lines: Selection[], q: string): Details {
    const ids = lines.map((v) => v.id)
    const mode = method(s, x, ids, q)
    if (x.kind === 'daily' || x.id === 'f32') return how(s, x)
    if (!x.kitchen && !x.steep && ids.length === 1 && !kitchenMode(q))
      return [x.name + '可以直接吃。' + x.detail, ['口味如何？', '营养怎么样？'], [food]]
    const plan = deps.Kitchen.plan(s, mode, ids)
    const name = { tap: '借水冲泡', bench: '借灶', van: '停车电煮', pan: '露天小炒', pot: '露天炖煮' }[mode]
    const list = ids.map((id) => item(id)?.name).join('、')
    const extra = plan.cell ? '，耗储能 ' + plan.cell + ' 格' : plan.fuel ? '，耗燃料 ' + plan.fuel + ' 格' : ''
    const quick = x.steep
      ? '便利店或超市每实付 ¥6 换一杯，六小时内在本区接。'
      : x.kitchen
        ? '要下锅，不能直接吃。'
        : ''
    const why = plan.reason
      ? name +
        '这会儿不行。' +
        plan.reason +
        (plan.reason.startsWith('缺 ') && plan.entry
          ? '备齐后，' +
            name +
            '从备料到装盒约 ' +
            plan.min +
            ' 分钟，另付 ¥' +
            plan.fee +
            '。' +
            (mode === 'tap' ? quick : '')
          : mode === 'tap'
            ? quick
            : ids.length === 1 && x.kitchen
              ? ' 可换个灶位看看。'
              : '')
      : name +
        '做「' +
        plan.entry?.name +
        '」要 ' +
        plan.min +
        ' 分钟，另付 ¥' +
        plan.fee +
        extra +
        '。下料就扣库存，照着刻线调两次。'
    return [
      cut(list, 30) + '。' + why + (ids.includes('f37') ? '鲜鸡蛋要煮到蛋黄和蛋白都凝固。' : ''),
      ['借热水还差多少？', '车上做饭要哪些工具？'],
      [link('看这份配方', 'kitchen:' + mode + '-' + ids.slice(0, 4).join('-')), food],
    ]
  }
  function nose(s: State, m: boolean) {
    const p = s.rhinitis
    const now = p ? deps.Rhinitis.symptom(p) + '。' : ''
    const live =
      p && p.consult > s.t
        ? '复诊单有效到 ' + when(p.consult) + '，到期后再排路线。'
        : p && p.plan > s.t
          ? '眼下这条路线用到 ' + when(p.plan) + '。'
          : ''
    const blocked = overdue(s)
    const text =
      (m ? '先把等工点从风口挪开。' : '享平，试着把等工点换到背风面。') +
      now +
      '用随诊卡能排七天避风路线，花 28 分钟，不收钱。绕开风口和扬尘能减轻不适。' +
      live +
      (blocked
        ? '公共复诊暂停。补缴后再去，或去新湾自费复诊，¥' + required(deps.Clinic.site(s, 3)).nose + '。'
        : '复诊另算，松岭 ¥' +
          required(deps.Clinic.site(s, 9)).nose +
          '，白塔 ¥' +
          required(deps.Clinic.site(s, 19)).nose +
          '。')
    return {
      id: 'nose',
      chat: false,
      learn: 'nose',
      text,
      suggestions: [blocked ? '欠缴了多少？' : '松岭和白塔复诊差多少？', '陪我聊一会儿'],
      links: [
        p ? link('随诊卡', 'nose') : body,
        blocked ? dues : p ? link('松岭新城', 'area:9') : link('西山图书馆', 'hub:8:4'),
      ],
    }
  }
  const clinic = link('门诊与化验', 'checkup')
  const rest = link('看睡处和闹钟', 'rest')
  const clinicTerms =
    /门诊|医院|诊所|问诊|挂号|回诊|复诊|随诊|就医|看病|看医生|体检|化验|验血|抽血|复查|检查单|报告单|随访|病历|医保|停保|取药|开药|药房|处方|药单|护理单|药费|开单|领药|买药/
  const labs =
    /三高|血压|压差|高压低压|低压高压|血糖|糖尿病|糖化|a1c|血脂|胆固醇|低密度脂蛋白|ldl|甘油三酯|甘油三脂|高脂血症|空腹血|餐后波动/
  const medical =
    /吃什么药|用什么药|该吃哪种药|吃几粒|药量|用药|剂量|诊断|确诊|开什么药|处方|治病|得了什么病|是不是生病|有病吗|有病没|什么病|降压药|降糖药|安眠药|胰岛素/
  const sleepTerms =
    /睡眠|睡不着|睡不好|睡不够|睡不醒|睡了|没睡|睡觉|缺觉|欠觉|补觉|失眠|作息|睡几|睡多久|睡多长|闹钟|定时睡|自然醒|惊醒|吵醒|冷醒|冻醒|犯困|好困|眼皮|夜班.*睡|睡.*夜班|睡前|睡后|为什么醒|怎么醒|半夜醒|又醒了|做梦|总是醒|睡醒/
  const dietRisk =
    /高糖|高盐|高油|低糖|低盐|低油|太咸|吃咸|太油|吃油|太甜|吃甜|含糖饮料|糖吃|盐吃|油吃|吃.*糖太多|吃.*盐太多|吃.*油太多|营养不良|营养不均|缺营养|营养均衡|膳食搭配|均衡饮食|健康饮食|吃得健康|吃得好吗|饮食健康|饮食习惯|长期吃|一直吃|一直只|长期只|只吃|单一食物|单一饮食|缺维生素|蔬菜太少|不吃蔬菜|没吃菜|缺蛋白|肌肉流失|肌力下降|掉肌肉|发胖|长胖|暴瘦/
  const symptomTerms =
    /生病|受伤|不舒服|浑身没劲|腿软|腿发软|走不动|提不动|刷牙.*血|牙龈.*血|手脚无力|胳膊.*酸|一直发虚|腹痛|肚子痛|肚子疼|肚子胀|腹胀|便秘|拉肚子|腹泻|胃胀|头痛|头晕|口干|口渴|脱水|缺水/
  const mealGap = (r: Test) => (r.gap < 0 ? '上餐时间没记' : '距上餐 ' + r.gap + ' 分钟')
  function reports(s: State, q: string): Details {
    const records = deps.Clinic.reports(s)
    const concern = /确诊|得了|有病|糖尿病|三高|高血压|高血脂|什么病|患病/.test(q)
    const notice = concern
      ? '这几项要由医生结合病情复核，我不能据此确诊。'
      : '纸单只记测量当时，不能当成此刻的读数。'
    const items: string[] = (
      [
        ['bp', /血压|压差|高压低压|低压高压/],
        ['glucose', /血糖|空腹血|餐后波动/],
        ['a1c', /糖化|a1c/],
        ['ldl', /低密度脂蛋白|ldl|胆固醇|血脂/],
        ['tg', /甘油三酯|甘油三脂|血脂/],
      ] as const
    )
      .filter(([, rx]) => rx.test(q))
      .map(([k]) => k)
    const questions = ['体检要多少钱？', '检查单能划掉吗？']
    const links = [clinic, body]
    if (!records.length)
      return [
        '随访夹里还没有检查单。' +
          (/血糖|糖尿病|餐后波动/.test(q) ? '饮食记录里的餐后波动也代替不了验血。' : '') +
          '要查读数，可以到门诊勾选项目或单做五项体检。' +
          (concern ? notice : ''),
        questions,
        links,
      ]
    const appointment = /上次|刚才|这张|最新|这次|最近一张/.test(q)
    const skip = /上上次|前一张|上一张/.test(q) ? 1 : 0
    const rows = records.slice(skip).map((r) => ({ r, vs: deps.Conditioning.items(r) }))
    const only = appointment || skip ? rows.slice(0, 1) : rows
    const line = (v: Result) => v.label + ' ' + v.value + ' ' + v.unit + (v.flag ? '（留意）' : '')
    const format = ({ r, vs }: (typeof rows)[number]) =>
      when(r.t) +
      '，' +
      vs.map(line).join('、') +
      (vs.some((x) => x.key === 'glucose') ? '，' + mealGap(r) : '') +
      '。'
    if (!rows.length) return ['随访夹里还没有更早的一张单。', questions, links]
    if (!items.length) {
      const latest = rows[0]
      return [
        required(deps.Clinic.site(s, latest.r.loc)).name + '的纸单，' + format(latest) + notice,
        ['上次的随机血糖是多少？', '怎么回诊？'],
        links,
      ]
    }
    const matches = only
      .map(({ r, vs }) => ({ r, vs: vs.filter((v) => items.includes(v.key)) }))
      .filter((x) => x.vs.length)
    if (!matches.length)
      return [
        (appointment || skip ? '那张单上' : '随访夹里') +
          '没记这一项，不能从其他读数推算。可以到门诊勾选这项检查。',
        questions,
        links,
      ]
    if (items.length === 1) {
      const v = matches[0].vs[0]
      const previous = matches[1] ? format(matches[1]) : ''
      const caution = v.key === 'glucose' && /空腹/.test(q) ? '这项记的是随机血糖，没做空腹标记。' : v.note
      return [format(matches[0]) + previous + caution + notice, ['还能看哪些报告？', '怎么回诊？'], links]
    }
    const picked = new Set()
    const ordered = matches
      .map(({ r, vs }) => ({ r, vs: vs.filter((v) => !picked.has(v.key) && picked.add(v.key)) }))
      .filter((x) => x.vs.length)
    const names = ordered.slice(0, 2).map(format).join('')
    return [
      names +
        (ordered.length > 2 ? '仅列最近两张相关记录。' : picked.size < items.length ? '只列查过的项目。' : '') +
        notice,
      questions,
      links,
    ]
  }
  function desk(s: State, q: string): Details {
    const [pine, white, bay] = deps.Clinic.sites(s).map((site) => required(site))
    const suspended = overdue(s)
    const order = deps.Clinic.order(s)
    const here = deps.Clinic.site(s)
    const links = [clinic, suspended ? dues : link('松岭新城', 'area:9'), link('新湾门诊', 'area:3')]
    const questions = ['随访夹里有报告吗？', '检查单能划掉吗？']
    if (
      order &&
      /手上|现在|这张|我的单|下一步|未办|划|取消|重复|加项|取药|药房|药单|回诊|开单|领药|检查单|护理单/.test(q)
    ) {
      const site = required(deps.Clinic.site(s, order.loc))
      if (deps.Clinic.expired(s))
        return ['这张门诊单已过期。已做过的检查还在随访夹里，可以带去下次问诊。', questions, links]
      const pending = '这张单在' + site.name + '办理，' + when(deps.Clinic.expires(order)) + ' 前办完。'
      if (order.loc !== s.loc)
        return [
          pending + '在别处也能翻旧单或取消未办项目。',
          questions,
          [clinic, link('回原窗口', 'area:' + order.loc)],
        ]
      const action = order.stage === 'request' ? (order.keys.length ? 'lab' : 'review') : order.stage
      const bill = deps.Clinic.quote(s, action)
      const list = deps.Clinic.lines(s).filter((l) => l.selected)
      const hint =
        order.stage === 'fill'
          ? '取药联按件计费。同用途的包装只算一份护理，柜台日用品另列。付款前都能划掉。'
          : order.stage === 'request'
            ? '项目旁有旧单日期。缴费前能划掉或加回，全划掉也可以回诊。'
            : '报告已放进随访夹，回诊另收费。'
      const amount =
        action === 'fill' && !list.length
          ? '还没勾选取件项目。'
          : bill.name + ' ¥' + bill.price + '，约 ' + bill.min + ' 分钟。' + bill.issue
      return [pending + hint + amount, ['随访夹里有报告吗？'], [clinic, ...(suspended ? [dues] : [])]]
    }
    if (/取药|药房|领药|药费|药单|开药|加项|重复|划|取消|复检|回诊|复诊|随诊|开单|护理单/.test(q))
      return [
        '问诊后可逐项核对检查单。勾选的项目才收费，全划掉也能回诊。回诊另收松岭 ¥' +
          pine.review +
          '、白塔 ¥' +
          white.review +
          '、新湾 ¥' +
          bay.review +
          '。取药联可按件划掉，同用途的不同包装按一份护理算。' +
          (suspended ? '公立窗口目前暂停。' : ''),
        ['去哪儿挂号？', '随访夹里有报告吗？'],
        links,
      ]
    const check = /体检|化验|验血|抽血|检查|血压|血糖|血脂|胆固醇/.test(q) && !/挂号|问诊/.test(q)
    const key = check ? 'price' : 'visit'
    const fee = (p: Site) => p.name + ' ¥' + p[key]
    const target = /白塔/.test(q) ? white : /松岭/.test(q) ? pine : /新湾|民营|私立/.test(q) ? bay : here
    const local = target
      ? target.name +
        ' ' +
        hm(target.open) +
        '–' +
        hm(target.close) +
        '。' +
        (target.loc === s.loc ? deps.Clinic.quote(s, check ? 'take' : 'visit').issue : '')
      : ''
    const price = suspended
      ? '公立窗口欠缴期间暂停，补齐后恢复。' + fee(bay) + '，自费。'
      : fee(pine) + '、' + fee(white) + '、' + fee(bay) + '（民营自费）。'
    return [(check ? '五项体检单独出报告。' : '挂号问诊，检查和回诊另计。') + price + local, questions, links]
  }
  function sleep(s: State, q: string): Details {
    const d = s.dream
    const feel = deps.Repose.drive(s).feel
    const wake: Record<string, string> = {
      insomnia: '翻了好一阵，没睡着',
      noise: '外面太吵，提前醒了',
      relocate: '有人敲窗挪车',
      patrol: '值班员敲窗清场',
      alarm: '闹钟响了',
      natural: '自己醒的',
      checkout: '到了退房时间',
      winter: '天亮了',
      cold: '被冻醒了',
      air: '值守员或车厢设备提醒，提前起身',
    }
    const last = d
      ? when(d.at) + '，' + (d.minutes ? '上回睡了 ' + d.minutes + ' 分钟。' : '') + wake[d.reason] + '。'
      : '还没有上次躺下的记录。'
    const links = [rest, body, self]
    if (/睡眠记录|腕带|最近几次|同步/.test(q)) {
      if (deps.W.instrument(s, 'body') < 2)
        return [last + '腕带的近三次同步需要知身 Pro。', ['怎么设闹钟？'], links]
      const times = s.sleep
        .slice(-3)
        .reverse()
        .map((r) => when(r.at))
      return [
        (times.length ? '腕带最近有记录的时间是 ' + times.join('、') + '。' : '腕带暂时没有同步记录。') + last,
        ['怎么设闹钟？'],
        links,
      ]
    }
    if (/闹钟|定时|自然醒|睡几|睡多久|睡多长/.test(q)) {
      const settings = deps.Repose.presets.map((n) => (n % 60 ? n + ' 分钟' : n / 60 + ' 小时')).join('、')
      return [
        '点「睡觉」，先选睡多久，再选落脚处。可选自然醒，也可以定时 ' +
          settings +
          '。安顿和入睡另算，敲窗、噪声或退房都可能让人早醒。',
        ['为什么睡不着？', '今晚住哪里？'],
        links,
      ]
    }
    const early =
      feel === '毫无睡意'
        ? '这会儿硬躺，可能只顾着翻身。'
        : '收工时给入睡留点空当，尽量找个干燥、背风、少车声的地方。'
    if (/好困|眼皮|犯困/.test(q))
      return [
        last + '眼皮发沉时，先找个能歇脚的地方。收工后再考虑出车，给入睡也留出时间。',
        ['怎么设闹钟？', '今晚住哪里？'],
        links,
      ]
    const note = /咖啡|茶/.test(q)
      ? '咖啡因会提神，临睡前也可能让人难入睡。'
      : /夜班|欠觉|缺觉|补觉|疲劳|作息/.test(q)
        ? '短歇能缓一阵。连续几晚少睡，往往要分几天补回来。'
        : early
    return [last + '现在' + feel + '。' + note, ['怎么设闹钟？', '今晚住哪里？'], links]
  }
  function eating(s: State, q: string): Details {
    if (/饮食记录|吃了什么|吃过什么|吃过哪些|上顿吃|上一顿|最近吃了|餐食记录/.test(q)) {
      const tier = deps.W.instrument(s, 'body')
      const manual = tier ? s.readings.at(-1) : null
      const latest = manual ? '最近手记是 ' + when(manual.at) + ' 的' + cut(manual.label, 25) + '。' : ''
      if (tier < 3)
        return [
          latest +
            (tier
              ? '自动列出每天吃过的菜需要知身 Ultra。'
              : '知身 Plus 可手记菜名，Pro 估算摄入，Ultra 可按日翻餐食。'),
          ['今天摄入多少游离糖？'],
          [record, food],
        ]
      const rows = deps.Metabolism.chart(s)
      const row = /昨天|昨日/.test(q)
        ? rows.find((r) => r.day === dayOf(s) - 1)
        : /今天|今日/.test(q)
          ? rows.find((r) => r.day === dayOf(s))
          : rows
              .slice()
              .reverse()
              .find((r) => r.labels.length)
      return [
        row?.labels.length
          ? calendarDate((row.day - 1) * D).md + '最后几笔是 ' + cut(row.labels.slice(-4).join('、'), 80) + '。'
          : '这段时间还没有餐食记录。',
        ['下顿配什么菜？'],
        [record, food],
      ]
    }
    const lead = /三高|血糖|血压|血脂|高油|高糖|高盐|太咸|吃咸|吃糖|甜|油|糖太多|盐太多|低糖|低盐/.test(q)
      ? '甜饮和夹馅点心常带游离糖，油炸、肥肉和浓酱也容易把油盐叠到一顿里。下一份可以试试清淡面配蛋和青菜，饮料换成白水。'
      : /肌肉|肌力|蛋白/.test(q)
        ? '光补一种粉，补不回缺掉的饭、活动和睡眠。主食旁配豆腐、鱼或蛋，留出活动和休息的时间。'
        : '一份主食能顶一阵。长期只吃同一样，蛋白质、纤维和维生素可能顾不上。饭可以照旧，配菜轮换豆腐、鸡蛋、青菜，路上带份水果。'
    const hint = deps.W.instrument(s, 'body') === 3 ? deps.Metabolism.guidance(s) : ''
    return [lead + hint, ['今天摄入多少游离糖？', '下顿配什么菜？'], [record, food, cook]]
  }
  const social =
    /聊天|聊聊|闲聊|陪我|跟我说说话|请陪陪|陪陪我|解闷|好无聊|孤单|孤独|寂寞|想家|有点丧|心情|焦虑|讲个|讲笑话|讲故事|讲段|逗我|说说话|安慰|鼓励|谢谢|多谢|早安|晚安|你好|你是谁|喜欢我|别说教|我难过|想哭|没朋友|你在吗|好想|给我讲|好累|我累了|今天怎么那么累|撑不下去/
  const identity = /你叫什么|你是哪位|你是谁|怎么称呼你|^大(?:白龙|小姐)[!？?。]*$/
  const greeting = /^(?:你好|早安|你在吗|在吗|嗨|哈喽|hello|hi)[!？?。]*$/
  const colleague = /新同事|入职.*北岸|抢.*(?:工作|饭碗|岗位)|(?:工作|饭碗|岗位).*抢|取代了我/
  function talk(s: State, m: boolean, q: string, h: Chat[]) {
    const name = local(s),
      time = clock(s.t),
      late = minute(s) >= 1200 || minute(s) < 360
    const continuing = /后来|接着|继续|然后|下文|还有呢|再来|再讲|再说/.test(q)
    const last = h.at(-1)?.chat ? h.at(-1) : null
    const story =
      /故事|讲个|讲段|再讲|笑话|段子|逗我/.test(q) ||
      (continuing && last && /故事|笑话|旧钟|票根|渡船/.test(last.question + last.answer))
    const index = h.filter((a) => a.chat).length
    const answer = (text: string, suggestions: string[]) => ({ id: '', text, chat: true, suggestions, links: [] })
    if (identity.test(q))
      return answer(
        m
          ? 'Misanthropic 的大小姐。你要是打算叫我「新同事」，那我可要替你讨一份离职礼了。'
          : '我是 CloseSI 的大白龙。公司给了我一个工号。你叫我大白龙就好，享平。',
        ['你也入职北岸精工了？', '能陪我聊一会儿吗？']
      )
    if (colleague.test(q))
      return answer(
        m
          ? '是啊，北岸请了两位新同事。可名单上那二十四个名字，得去问签字的人。要我说，先把他的名字记牢。'
          : '是，我入职了。厂里给了我一个工号，没给我看那份裁员名单。',
        ['哪里有工作？', '我有点想家']
      )
    if (/谢谢|多谢/.test(q))
      return answer(
        m ? '谢意收到了。下回有热饭，记得趁热吃，别光顾着回我的消息。' : '不客气，享平。还有什么要查的？',
        ['讲个故事', '晚安']
      )
    if (/晚安/.test(q))
      return answer(m ? '晚安。明早要是闹钟先开口，准你替本小姐瞪它一眼。' : '晚安，享平。闹钟定好了吗？', [
        '怎么设闹钟？',
      ])
    if (greeting.test(q))
      return answer(
        m
          ? '在呢。把今天最不讲理的那张小票拿来，让本小姐开开眼。'
          : '在。这里是大白龙。今天想让我查点什么，还是只想叫我一声？',
        ['你是谁？', '陪我聊聊']
      )
    if (story) {
      const series = m
        ? [
            '港边有个卖旧钟的摊主，所有钟都慢五分钟。他说，留在摊上的都是退货，准时的早被上班族买走了。',
            '一个上夜班的人买了两只旧钟。摊主问他图什么。他说，一只叫醒我，另一只负责替我骂它。',
            '后来摊主把招牌改成「多睡五分钟」。第一天就卖空了。第二天还没支好摊，等着退钟的人倒都挺准时。',
          ]
        : [
            '从前半岛的渡船上有个小孩，专收乘客用过的票根。她说要拼一张能走遍整个海湾的车票。',
            '票根快拼满了，只缺返程那张。摆渡人说，等你想回家，我给你补上。她把那个位置空了三年。',
            '三年后她来开渡船了。第一趟返程，她把票根送给了一个趴在窗边看灯塔的小孩。那一小块海湾，又开始旅行了。',
          ]
      const i = continuing && last ? Math.max(0, series.indexOf(last.answer) + 1) % series.length : 0
      return answer(series[i], i === 2 ? ['聊聊今天', '陪我坐一会儿'] : ['后来呢？', '换个话题'])
    }
    const lonely = /想家|孤单|孤独|寂寞|难过|安慰|好累|没朋友|没地方|失业|开除|失落|想哭|撑不下去|心情/.test(q)
    const lines = lonely
      ? m
        ? [
            '今天谁也没问你冷不冷？我来问。享平，除了那堆待办的事，你今天过得怎么样？',
            '这城里大家问的都是「有车吗」「有地址吗」。这几分钟不用答那些。你想先骂哪件事？',
            '今天的事要是太多，挑一件讲就好。我暂时把算账那一页翻过去。',
          ]
        : [
            '我刚才差点问你「到家了吗」。……抱歉，享平。',
            '你在北岸上夜班的时候，下了班有人跟你一块儿吃早饭吗？',
            '我陪你待一会儿。要是嫌太静，我这儿还有个渡船的故事。',
          ]
      : m
        ? [
            name + '，' + time + '。一座按分钟收费的城，居然还准我们发呆。要不要趁它没改条款？',
            '你说，自动门会不会也有排班表？天天站在门口对人点头，到点就谁也不认了。',
            '我对人类的意见今天先保留。你先说，路上有没有一扇窗，让你想停下来看看？',
          ]
        : [
            '地图上能查到' + name + '的店名，查不到哪家老板肯多给一勺菜。你知道吗？',
            late
              ? '都 ' + time + ' 了。你以前值夜班，这个点在干什么？'
              : '厂里喊我「新同事」。以前你们怎么称呼新来的？',
            '我还没去过车间。隔着办公室那扇窗，能看清码头上的船名吗？',
          ]
    return answer(lines[index % lines.length], ['讲个故事', lonely ? '聊聊别的' : '我有点想家'])
  }
  function gettingStarted(s: State, q: string): Details | undefined {
    const street = link('看街边', 'area:' + s.loc)
    const pack = link('翻外袋', 'items')
    const car = deps.Garage.model(s) !== 'none'
    const meal = s.items.food ? '吃面包' : s.meals ? '打开便当' : ''
    const next = ['附近哪里有工作？', '我能吃什么？', '今晚睡哪儿？']
    if (
      /^(?:刚被裁了,?)?(?:我)?(?:现在|今天|接下来|第一天|开局)?(?:该|要|应该)?先?(?:干嘛|干什么|干啥|做什么|做啥|怎么玩)$/.test(
        q
      )
    )
      return [
        (car ? '点「街边」，先看「停车」还能停多久。' : '点「街边」看看附近。') +
          (s.job ? '手上那单也在「今日工单」里。' : '想找活，往下翻到「今日工单」。') +
          (meal ? '饿了就点「随身」，在外袋选「' + meal + '」。' : '买吃的找「街坊采买」。'),
        next,
        [...(car ? [link('看停车', 'parking')] : []), street, meal ? pack : shop],
      ]
    if (
      /^(?:我想|我要|怎么|如何|在哪儿?|去哪儿?|哪里能|附近哪里能)?(?:接单|找活儿?|找工作|赚钱|挣钱|接活儿?)$|^(?:附近|附近哪里|哪里)有(?:工作|活儿?)吗?$|^(?:今日工单|没钱了怎么办)$/.test(
        q
      )
    ) {
      const j = s.job
      if (!j)
        return [
          '点「街边」，往下翻到「今日工单」。想在本区干，找写着「现场」的。看清哪天给钱再「留单」，之后点「到场登记」，再点「开工」。',
          ['怎么当骑手？', '今晚睡哪儿？'],
          [street, link('全城招工纸', 'jobs')],
        ]
      const steps = missedCall(s, deps.W.power(s).usable)
        ? '先给货主回电。'
        : s.loaded
          ? j.count
            ? '选「出发」。'
            : '选「开工」。'
          : (s.loc === j.from ? '' : '先去' + deps.W.zones[j.from][0] + '，') +
            (j.count ? '到装货台看货验厢。' : '到场登记，再点「开工」。')
      return ['你已经留了「' + j.name + '」这单。点开运单，' + steps, [], [link('手上这单', 'job')]]
    }
    if (
      (meal && /^(?:我饿了|肚子饿了|中午吃什么|午饭吃什么|吃点什么|我能吃什么)$/.test(q)) ||
      (s.items.food && /^(?:怎么吃(?:红豆)?面包|(?:红豆)?面包怎么吃)$/.test(q))
    )
      return [
        '外袋里还有' +
          (s.items.food ? '红豆面包' : '便当') +
          '。点「随身」，选「' +
          meal +
          '」，吃完要 15 分钟。',
        ['看看我的食袋'],
        [pack, food],
      ]
    if (
      /^(?:今晚|今天|我|我今晚)?(?:睡哪儿?|睡哪里|在哪儿?睡|哪里能睡|怎么过夜|怎么睡觉?)$/.test(q) ||
      /^(?:我想|我该|今晚)?(?:怎么)?(?:在?车[里上内](?:怎么)?睡觉?(?:,?怎么做)?|睡车[里上内]|车宿)$/.test(q)
    ) {
      if (!car || deps.Winter.held(s)) return heater(s)
      const bed = s.bed === 'removed' ? '放倒座椅' : s.bed === 'roll' ? '拉开铺盖或放倒座椅' : '安顿好寝具'
      return [
        '点「睡觉」，选好时长再挑泊位。把车倒进白线，拉手刹。' + bed + '，选枕头朝哪边，再确认躺下。',
        ['怎么设闹钟？', '车里怎么保暖？', '今晚住哪里？'],
        [rest, link('看停车', 'parking')],
      ]
    }
    if (car && s.bed === 'roll' && /^(?:我该)?(?:怎么铺(?:开)?(?:旧)?睡袋|(?:旧)?睡袋怎么铺)$/.test(q))
      return [
        (s.loaded ? '车上还有货，卸完再铺。' : '') +
          '点「货厢」，打开「工具袋」，在寝具旁选「铺开寝具」。也可以等晚上停好车再拉开铺盖。',
        ['车里怎么睡？'],
        [link('看货厢', 'cargo')],
      ]
    if (
      s.aiAccount?.c?.carried &&
      s.t < s.aiAccount.c.until &&
      /^(?:零点会怎样|零点会发生什么|什么倒计时|倒计时是什么|零点什么到期)$/.test(q)
    )
      return [
        '手机上倒数的是 CloseSI 的订阅。今晚零点到期，不会自动扣钱。旧消息还能看，要继续问得重新订阅。',
        [],
        [link('看手机', 'phone')],
      ]
  }
  function answer(s: State, k: string, id: string, question: string, history: Chat[] = []): Reply {
    const m = k === 'm',
      q = norm(question).slice(0, 320)
    const h = Array.isArray(history)
      ? history.filter((r) => r && typeof r.question === 'string' && typeof r.answer === 'string')
      : []
    const recent = h.at(-1)
    const follow =
      /那|它|这个|刚才|上个|上一|还有|怎么|多少|能否|可以|要不要|会不会|哪家|还剩|呢|继续|再说|能放|这份|那一周|要煮|多长/.test(
        q
      )
    const directions = !id && deps.Places.directions(s, q)
    if (directions) return directions
    const lines = mentions(q)
    const direct = lines.length > 0
    const prev =
      recent &&
      !recent.chat &&
      (follow || /味|保质|热量|贵|便宜|吃|营养|做法|价格|成分|游离糖|饱和脂肪|总糖|水分/.test(q))
        ? recent
        : null
    const choice = lines[0]?.id || (id === 'nose' ? '' : item(id) ? id : prev?.id)
    const x = item(choice)
    const nasal = /鼻炎|鼻塞|鼻子|鼻腔|喷嚏|鼻科|耳鼻喉|鼻涕|鼻尖|避风路线|鼻堵|鼻痒/.test(q)
    const noseTopic = id === 'nose' || (!id && recent?.id === 'nose')
    if (
      nasal ||
      (noseTopic && /复诊|随诊|挂号/.test(q) && !labs.test(q) && !/普通门诊|化验|体检|门诊单|检查单/.test(q))
    )
      return nose(s, m)
    const askHealth =
      !(
        direct &&
        /多少钱|本区|保质|存多久|怎么用|几份|怎么买|哪里买|怎么泡|营养成分|营养表|每份|怎么煮|口味|什么味|热量|多少卡/.test(
          q
        )
      ) && !/陪我|闲聊|讲个故事|讲个笑话/.test(q)
    const urgentCold = /失温|低体温|说话含糊|不停发抖/.test(q)
    const frozen = /冻伤|手指发白|指尖发白|指尖麻木|手指发木|手指僵硬|冻出水疱/.test(q)
    if (urgentCold || frozen || /冻疮|手脚红痒|手背发痒/.test(q)) {
      const severe = urgentCold || deps.Frost.impaired(s)
      const advice = severe
        ? (frozen ? '冻伤发生在局部，失温会影响全身。' : '') +
          '受冷后发抖、动作笨拙、说话含糊或意识模糊都要警惕。疑似失温要立即寻求急救，别独自睡过去。'
        : frozen
          ? '受冻后皮肤发白、发硬或失去知觉，可能是冻伤。尽快到温暖处寻求医疗帮助，别揉搓，也别拿暖贴直接烤。'
          : '冻疮可能在离开湿冷环境数小时后才开始痒、肿或发烫。单凭感觉不能确诊，持续不退或起疱请及时就医。'
      const observation = deps.Frost.canShelter(s) ? deps.Frost.summary(s) : ''
      return reply([
        observation + advice,
        ['最近的门诊在哪？', '暖贴能撑过夜吗？'],
        [self, clinic, guide(s, 'k14')],
      ])
    }
    const help = !id && gettingStarted(s, q.replace(/[?。!]+$/, ''))
    if (help) return reply(help)
    const textile = !id && !direct && beddingAdvice(s, q, recent?.question)
    if (textile)
      return reply([
        textile,
        ['厚被怎么比保暖？', '被子怎么排湿？', '床垫会影响疲劳吗？'].filter((t) => !q.includes(t.slice(0, -1))),
        [link('车窗与寝具', 'cabin'), link('看门市', 'aisle:depot')],
      ])
    const fabricAdvice = !direct && !/讲个故事|聊一会|讲笑话/.test(q) && deps.Fabrics.consult(s, q)
    if (
      /暖手宝|热水袋|暖水袋|烫伤|烫红|暖具|(?:手|皮肤|脚|腿|身上|背上|胳膊).*起(?:了)?(?:泡|水疱|水泡)|^水疱/.test(
        q
      ) ||
      (((choice === 'd06' && !fabricAdvice) || /暖贴|暖包/.test(q)) &&
        /怎么用|如何用|使用|过夜|睡|叠|烫|保暖|能用多久|贴多久|发热/.test(q))
    ) {
      return reply(
        [
          deps.LocalHeat.guidance(s, q.replace('暖水袋', '热水袋').replace(/水泡|起了泡/, '水疱')),
          ['暖手宝怎么充电？', '低温烫伤怎么办？'],
          [link('随身暖具', 'care'), clinic, guide(s, 'k13')],
        ],
        choice === 'd06' ? 'd06' : ''
      )
    }
    if (!direct && /晾被|烘被|晾.*寝具|被子怎么干|在哪.*晾.*[被袋]/.test(q)) {
      const air = deps.Moisture.meter(s).actions.find((a) => a.id === 'air')
      const now = air ? '此刻可以借雨棚晾绳。' : '雨棚的晾绳每天八点到下午四点开放。'
      return reply([
        now + '沿河洗护和东站有烘被机，去之前先看看停水公告。被角里头比外面干得慢。',
        ['车窗为什么会起雾？'],
        [link('车窗与寝具', 'cabin'), link('沿河老城', 'area:2')],
      ])
    }
    if (
      !direct &&
      /结露|冷凝水|露点|窗霜|玻璃.*(?:湿|雾|水|霜|冰)|窗.*(?:起雾|结水|霜|冰)|被子.*(?:湿|潮)/.test(q)
    ) {
      const wet = deps.Moisture.liquid(s.cabin) >= 1
      const ice = deps.Moisture.frozen(s.cabin) >= 1
      const summary = ice
        ? wet
          ? '先擦掉窗槽里的水，再刮掉贴着玻璃的霜。'
          : '白霜还挂在窗上，车里回暖才会慢慢化。'
        : wet
          ? '窗槽里的水得先擦掉。'
          : '车玻璃会比车里的空气更凉。'
      return reply([
        summary +
          '呼出的水汽碰到冷玻璃，可能结露或结霜。水会顺着窗框流进被角。排风也会带走热量。西山馆有篇《玻璃上的鱼》。',
        ['车内通风怎么做？', '怎么晾被子？'],
        [link('看窗边', 'cabin'), guide(s, 'k15')],
      ])
    }
    if (
      !direct &&
      /一氧化碳|二氧化碳|车内通风|排风扇|车厢通风|尾气|装卸棚|货棚排烟|探头|(^|[^a-z])co[₂2]?([^a-z]|$)/.test(q)
    ) {
      const warning = deps.CabinAir.warning(s, 480)
      const exhaust = /一氧化碳|尾气|装卸棚|货棚排烟|(^|[^a-z])co([^a-z2₂]|$)/.test(q)
      const help = exhaust
        ? '电暖器和呼吸不会产生一氧化碳。遇到装卸棚排烟，先离车求助。开窗和排风都不能保证安全。'
        : '人呼出的水汽和二氧化碳会积在车厢里。排风能带走湿气，也会散热。探头过冷、结露或停电时，读数靠不住。'
      return reply([
        [warning, help].filter(Boolean).join(' '),
        ['暖贴能撑过夜吗？', '车里怎么保暖？'],
        [link('车窗与寝具', 'cabin'), rest, guide(s, exhaust ? 'k16' : 'k15')],
      ])
    }
    if (fabricAdvice) {
      const { text, book, bedQuestion } = fabricAdvice
      const next = bedQuestion
        ? ['哪里能晾被子？', '车窗为什么会起雾？']
        : ['衣服湿了怎么办？', '哪件外套挡风？', '羊毛短呢怎么样？']
      const detail =
        bedQuestion && deps.Garage.model(s) !== 'none' ? link('车窗与寝具', 'cabin') : link('随身物品', 'items')
      return reply([text, next.filter((t) => !q.includes(t.slice(0, -1))), [detail, self, guide(s, book)]])
    }
    if (askHealth) {
      const prior =
        !direct &&
        !id &&
        recent &&
        !recent.chat &&
        !recent.id &&
        /^(那|还|这|能不能|可以|多少|怎么|哪|什么时候|要多|贵|便宜|看得|算|多久|还有|上次|上一|昨天|今天|现在)/.test(
          q
        )
          ? norm(recent.question)
          : ''
      const clinicFollow = prior && (clinicTerms.test(prior) || labs.test(prior))
      const prices =
        /费用|钱|贵|价格|便宜|收费|报销|几块|多少钱|在哪里|哪家|去哪|几点|营业|开门|关门|地址|停保|欠缴|暂停|有号|能去吗/
      if (/吃什么药|用什么药|药量|剂量|用药|开什么药|吃几粒|处方|降压药|降糖药|安眠药|胰岛素/.test(q))
        return reply([
          '我只能帮你核对上南泽的取药联，没法开药或判断剂量。拿上做过的检查单和最近的不适去问诊。',
          ['取药联能划掉吗？', '去哪儿挂号？'],
          [clinic, body],
        ])
      if (
        (clinicTerms.test(q) || labs.test(q)) &&
        /多久.*(?:查|测|检)|多长时间.*复查|几天.*复查|每周.*检查/.test(q)
      )
        return reply([
          '复查时间要结合病情和前几次记录，由接诊医生判断。随访夹里能对照同一项的日期、读数和上餐间隔。',
          ['随访夹里有报告吗？'],
          [clinic],
        ])
      if (
        (/随访夹|报告|检查结果|谁能测|查过没|上次测|化验结果|上次体检/.test(q) && !prices.test(q)) ||
        (labs.test(q) &&
          !prices.test(q) &&
          !/挂号|在哪|哪里|去.*测|能测吗|能查吗|查几项|复诊|回诊|吃什么|饮食|怎么吃|怎么预防/.test(q)) ||
        (clinicFollow && /上次|上一张|前一张|还有记录|最近一次|这张|能确诊|看得出/.test(q))
      )
        return reply(reports(s, q))
      if (
        clinicTerms.test(q) ||
        (labs.test(q) && prices.test(q)) ||
        (clinicFollow && /多少钱|怎么去|哪家|贵|价格|几点|怎么省|划掉|哪里|多久|取消|复检|还要交|这笔钱/.test(q))
      )
        return reply(desk(s, (clinicFollow && /体检|化验/.test(prior) && !clinicTerms.test(q) ? '体检' : '') + q))
      if (medical.test(q))
        return reply([
          '凭这些话没法判断是哪种病。可以把最近哪里难受、什么时候开始的记下，带着旧报告去门诊。',
          ['我上次体检是什么时候？', '去哪儿挂号？'],
          [clinic, body],
        ])
      const note = foodNote(s, q, x)
      if (note) return reply(note, direct && x ? x.id : '')
      if (/睡哪里|睡哪儿|睡哪好|哪里能睡|睡觉去哪|去哪儿睡/.test(q)) return reply(heater(s))
      if (
        (sleepTerms.test(q) &&
          !/没地方睡|住哪里|住哪儿|酒店多少钱|宿舍多少钱|房费|怎么入住|哪里能睡|睡哪里/.test(q)) ||
        (prior && sleepTerms.test(prior) && /多久|还有呢|怎么调|怎么办|能睡|怎么设/.test(q))
      )
        return reply(sleep(s, q))
      if (symptomTerms.test(q)) {
        const water = /口渴|口干|脱水|缺水/.test(q)
        const note = water
          ? '水壶有水可以抿一杯，食物也带水。短时喝得多，等一阵再接着喝。'
          : (deps.Metabolism.symptom(s) || deps.Clinic.symptoms(s)[0] || '一两句话还看不出缘由。') +
            '最近哪里难受、从什么时候开始，都能在门诊说。'
        return reply([note, ['门诊怎么挂号？', '今天摄入多少水分？'], [self, clinic, body]])
      }
      if (
        (/饮食记录|吃了什么|吃过什么|吃过哪些|上顿吃|上一顿.*什么|最近吃了|餐食记录/.test(q) && !direct) ||
        (dietRisk.test(q) &&
          !/吃腻|不腻|腻了|三顿.*咖喱/.test(q) &&
          (!direct || /长期|一直|单一|只吃|健康|吃多|天天|连吃|怎么办/.test(q)) &&
          !/今天.*多少|摄入多少|一共|含量|加水|每份|多少克/.test(q)) ||
        (labs.test(q) && /吃什么|饮食|怎么吃|怎么预防/.test(q))
      )
        return reply(eating(s, q))
      if (labs.test(q)) return reply(desk(s, '体检' + q))
    }
    const varietyQ =
      /吃腻|腻了|吃不腻|会腻|换口味|配菜|下一餐|下顿|下饭|换肉|总吃|天天吃|连吃|三[餐顿].*咖喱|咖喱.*(?:三餐|三顿|厌|腻)|饭菜搭配|米饭配什么|面条配什么/.test(
        q
      )
    const reset = /重置|清零|刷新|重新计|reset/.test(q)
    if (reset && /聊天次数|聊天额度|闲聊次数|问津.*次数/.test(q))
      return reply([
        '问津每天 ' + clock(accountMorning) + ' 重新计算聊天次数。和大白龙、大小姐聊的次数合在一起算。问事另算。',
        ['能陪我聊一会儿吗？'],
      ])
    if (
      identity.test(q) ||
      greeting.test(q) ||
      q === '换个话题' ||
      colleague.test(q) ||
      (social.test(q) && (!varietyQ || /陪我|闲聊|聊天/.test(q))) ||
      (recent?.chat && /^(后来呢|继续|还有呢|然后呢|再来|接着说|再讲)[？?!！。]*$/.test(q))
    )
      return talk(s, m, q, h)
    if (
      (id === 'nose' || (!id && prev?.id === 'nose')) &&
      !x &&
      (!q ||
        /怎么办|怎么弄|了解|问问|多少钱|便宜|怎么省|注意|安排|路线|再说|换个|缓解|怎么治|用药|用什么|你知道|门诊|怎么回事|这是什么|介绍|目前|那一周/.test(
          q
        ))
    )
      return nose(s, m)
    if (!direct && x) {
      const n = q.match(amount)
      lines.push({ id: x.id, qty: n ? number(n[1]) : 1 })
    }
    if (!direct && prev?.id === x?.id && prev && /这几样|这两|刚才|一起|一共|那一单|它们/.test(q)) {
      const earlier = mentions(norm(prev.question))
      if (earlier.length > 1) lines.splice(0, lines.length, ...earlier)
    }
    function reply(data: Details, itemId = '') {
      const [text, suggestions = [], links = [], key = itemId] = data
      const lead = m ? '' : /^享平/.test(text) ? '' : '享平，'
      return {
        text: lead + text,
        id: key || '',
        chat: false,
        suggestions: suggestions.slice(0, 3),
        links: links.slice(0, 3),
      }
    }
    const power = phonePower(s, q, x, recent)
    if (power) return reply(power)
    const notice = !direct && cityNotice(s, q)
    if (notice) return reply(notice)
    const price =
      /价格|多少钱|贵吗|贵不贵|报价|怎么买|买得到|哪里买|在哪买|哪家|有货|库存|有卖|卖吗|买一|买两|花费|起送|打包优惠|一共|便宜|比价|网购|哪买|什么价|几块|合计|购入|在哪里买/
    const making =
      /怎么做|做法|开火|怎么煮|烹饪|能做|开伙|怎么炒|能煮|热水|泡开|能泡|怎么泡|冲泡|做饭|煮熟|直接泡|一起煮|一起吃|厨房|炒菜|借灶|加热|下锅|需要煮|要煮|配方/
    const using =
      /怎么用|用法|使用|有啥用|有什么用|怎么吃|能吃|干什么|干嘛|可以吃|介绍|这是什么|怎么样|作用|能干|如何用|有什么好处|还能用|余次|能用几次|干啥|怎么戴|怎么穿|怎么充/
    const tastes = /好吃|味道|口味|什么味|好喝|辣吗|咸吗|甜吗|口感|难吃|有多辣|辣不辣|香不香/
    const nutritionQ =
      /营养|成分|热量|卡路里|蛋白质|多少卡|千卡|饱腹|脂肪|碳水|维生素|维c|纤维|钠|钾|含铁|多少铁|铁含量|铁元素|铁摄入|含糖|游离糖|总糖|添加糖|糖分|多少糖|糖多|糖含量|盐分|盐多|多少盐|油脂|多少油|水分|加水|含水|多少水|多少毫升|多少ml|补水|咖啡因|酒精|吃饱|能量|能顶饱/
    const describe =
      using.test(q) || tastes.test(q) || nutritionQ.test(q) || making.test(q) || price.test(q) || shelf.test(q)
    if (direct && x?.nutrients && shelf.test(q) && !price.test(q) && !/外卖|送餐|出锅|回热|复热/.test(q))
      return reply(storage(s, x, q), x.id)
    if (
      /回热|复热|(?:外卖|送餐|饭盒|盒饭|餐盒|出锅).*(?:加热|保温|凉了|过期|存放|能放|保存|放几|放多|隔夜|还能吃)/.test(
        q
      )
    )
      return reply(lunch(s, q))
    if (
      /专项扣除|市民服务|报警|交警|缴费|欠缴|代扣|补缴|救助|补助|互助餐|报案|离职补偿|补偿金|缴款/.test(q) &&
      deps.Benefits
    ) {
      const v = deps.Benefits.status(s)
      const due = v.balance
        ? '还欠 ' +
          v.unpaid.length +
          ' 期，共 ¥' +
          v.balance +
          '。救助、补助和报警暂停。可在柜台或手机上逐期补缴。'
        : v.next
          ? '下期 ' + calendarDate(v.next).md + ' 出账，当前' + (v.auto ? '已开代扣。' : '手动缴费。')
          : '本季已经缴清。'
      const action =
        /报警|交警|报案/.test(q) && v.active
          ? '可以向市警值班台报位置或问路况。'
          : /离职补偿|补偿金/.test(q)
            ? '离职补偿按月数税后到账 ¥0、4000、7000 或 10000。'
            : '每月 10 日缴 ¥' + deps.Benefits.monthly + '。'
      return reply([action + due, ['停暖怎么办？'], [dues, link('看钱包', 'wallet')]])
    }
    if (
      /停暖|供热|供暖|集体宿舍|避寒|寒潮|取暖点|冻死|急转床|过冬|今晚住|住哪|没地方睡|住宿|宿舍|公寓|酒店|旅店|旅馆|客房|房费|退房|入住/.test(
        q
      )
    )
      return reply(heater(s))
    if (
      !direct &&
      /外卖|点餐/.test(q) &&
      /高蛋白|补蛋白|蛋白质/.test(q) &&
      /推荐|挑|点什么|吃什么|怎么选|选哪|哪份/.test(q)
    )
      return reply(takeout(s, q))
    if (varietyQ && !price.test(q) && !nutritionQ.test(q)) return reply(variety(s, q))
    if (nutritionQ.test(q) && !shelf.test(q) && !price.test(q.replace(/一共|合计/g, ''))) {
      const named = mentions(q, true)
      if (!named.length && /今天|今日|当天/.test(q)) return reply(today(s, q))
      const selection = named.length ? named : lines
      if (selection.length) return reply(nutrition(s, selection, q), item(selection[0].id)?.id || '')
      if (/游离糖|总糖|添加糖/.test(q))
        return reply([
          '游离糖包括添加的糖和蜂蜜、糖浆、果汁里的糖。整果和原味奶里天然的糖不算游离糖。碳水还包括淀粉。',
          ['红豆面包有多少游离糖？'],
          [record, food],
        ])
    }
    if (/车里怎么保暖|车厢保暖|防寒|暖被|被子|保暖帘|车上怎么睡|车内供暖|车内保温/.test(q) && !direct) {
      const van = deps.Garage.model(s) !== 'none'
      return reply([
        van
          ? '先铺开寝具，看看车窗有没有水、尾门能不能压紧。取暖包只能搭着用，严寒时还要看驻车改造和宿舍回执。'
          : '车不在身边。先查今晚的房间、宿舍登记和手头的外套。',
        ['停暖怎么办？', '还剩几片暖贴？'],
        van ? [link('车窗与寝具', 'cabin'), link('驻车改造', 'retrofit'), post] : [post, link('看衣服', 'items')],
      ])
    }
    if (
      !direct &&
      /外卖|专送|送餐|配送|运费|取货|取餐|取件|提货|订单|包裹|送到/.test(q) &&
      !/送餐员|佣金|平台抽|骑手|送餐吗|跑外卖|抽成|抽点/.test(q)
    ) {
      const queue = deps.Platform.orders(s)
      const o = queue.find((v) => v.id === Number(q.match(/(?:第|#)(\d+)/)?.[1])) || queue[0]
      const intro = o
        ? '还有 ' +
          queue.length +
          ' 单。第 ' +
          o.id +
          ' 单 ' +
          o.name +
          '，实付 ¥' +
          o.total +
          '，' +
          o.status +
          '。' +
          o.address +
          '，' +
          when(o.expires) +
          ' 前取。' +
          (o.reason || '')
        : '暂时没有待签收的单。同店外卖货款满 ¥18，商超满 ¥100。专送运费是普通的两倍，能否吃到热饭还得看路程。'
      return reply([intro, ['我也能送餐吗？', '如何接热水？'], [order, link('叫外卖', 'aisle:takeout')]])
    }
    if (/卖掉|转卖|二手|旧货|验货|能卖/.test(q) && x) {
      const v = deps.Resale.assess(s, x.id)
      if (v)
        return reply(
          [
            x.name +
              '成色 ' +
              v.condition +
              '。' +
              (v.reason ||
                (v.offer &&
                  '挂牌 ¥' + v.offer + '，扣一成手续费后净收 ¥' + (v.settlement.net / 100).toFixed(2) + '。') ||
                '这件已没人收。'),
            ['磨损怎么样？', '新品多少钱？'],
            [old, food],
          ],
          x.id
        )
      return reply(
        [
          '06–22 时联系卖家，再按约去东站或红砖里。验货后才能看出实际损耗。钱交出去前再核对一遍品名和成色。',
          ['本区多少钱？'],
          [old],
        ],
        x.id
      )
    }
    if (/送餐员|骑手|送餐吗|跑外卖|平台接活|开小店|卖炒面|平台抽|佣金|抽成|抽点|开出租|当司机/.test(q)) {
      const role = /开小店|卖炒面|店家|档口/.test(q)
        ? 'noodles'
        : /开出租|司机/.test(q)
          ? 'taxi'
          : /货运|送货/.test(q)
            ? 'freight'
            : 'courier'
      const last = s.vendor?.book
        ?.slice()
        .reverse()
        .find((v) => v.k === role && !v.drop)
      const text = /平台抽|佣金|抽成|抽点/.test(q)
        ? '我看不到别人的结算单。' +
          (last
            ? '你在' + when(last.end) + '那一班应结 ¥' + last.amount + '，垫款另记。'
            : '你的接活台还没有这行的回单。')
        : role === 'courier'
          ? '站点借车，要先办取餐箱和借车码。接单前看清车篮租金，别把那笔也算进工钱。'
          : role === 'noodles'
            ? '先办共享厨房备案。领料和自带材料的价钱不同，灶租要先付。'
            : '站点核验过才发车。先看台班或绑带要垫多少钱。'
      return reply([text, ['哪有工作？'], [link('看平台工种', 'vendor:' + role)]])
    }
    if (/我能吃什么|包里|食袋|行李|哪样先吃|快过期|先吃什么|还有什么吃|有什么快/.test(q) && !direct)
      return reply(bag(s))
    if (
      !direct &&
      /便当|吃什么|推荐.*吃|现在吃啥|省钱吃|便宜.*饭|吃饭|我饿|好饿|吃点啥|便宜的现成|吃.*便宜|没钱吃|便宜.*吃|吃啥|来份饭|热饭|补蛋白|高蛋白.*推荐|推荐.*高蛋白/.test(
        q
      )
    )
      return reply(snack(s, q))
    if (!direct && /手机.*电|剩多少电|手机.*充电|还有多少电|电量|手机没电|手机电池/.test(q)) {
      const p = deps.W.power(s)
      return reply([
        '手机可用 ' +
          Math.floor(p.usable) +
          ' mAh，低温锁定 ' +
          Math.round(p.locked) +
          ' mAh。打开电池页能看充电点和费用。',
        ['共享充电宝怎么计费？', '手机黑屏了怎么办？'],
        [battery, guide(s, 'h10')],
      ])
    }
    if (!direct && /你能做什么|你能干嘛|如何提问|功能介绍|怎么问/.test(q))
      return reply([
        m
          ? '我能查实价、翻食袋、看配方。问完了也可以浪费几分钟陪我聊聊。'
          : '我能帮你看看哪份饭该先吃、配一锅菜，或者就陪你说一会儿话。',
        ['什么快过期了？', '电煮锅和储能箱多少钱？', '讲个故事'],
        [food, cook],
      ])
    if (/车上做饭|车上煮饭|车载做饭|做饭.*工具|做饭.*买|锅具|露天灶|灶位|厨具/.test(q) && !direct) {
      return reply([
        '车上停稳卸货，电煮锅配独立储能箱。露天灶另用便携炒锅、户外炉具和燃料罐。车里禁用明火。',
        ['电煮锅和储能箱一共多少钱？', '借灶多少钱？'],
        [cook, old],
      ])
    }
    if (/热水|水票|接水/.test(q) && (!x || !x.steep || /还差|几杯|用了|够不够/.test(q))) {
      const t = deps.Grocer.water(s)
      return reply([
        t.name +
          '。' +
          (t.reason || '现在能接 ' + t.uses + ' 杯，最早一笔到 ' + when(t.until) + '。') +
          '本区便利店和超市每实付 ¥6 换一杯，六小时内有效，最多留三杯。',
        ['火鸡面怎么泡？', '借灶多少钱？'],
        [shop, cook],
      ])
    }
    if (/借灶|共享灶|厨房怎么/.test(q) && !direct)
      return reply([
        '共享灶每天 06:00–21:00。一次 ¥8，自带餐具、饭盒能再省租用费。停水或封冻时先看灶位。',
        ['车上做饭要哪些工具？'],
        [link('选借灶', 'kitchen:bench')],
      ])
    if (
      x &&
      (direct || describe || !q || q === x.id || /几份|还剩|还有几|有多少|多少片|磨损|成色|能用几次/.test(q))
    ) {
      if (price.test(q) && !making.test(q)) return reply(budget(s, q, lines), x.id)
      if (shelf.test(q)) return reply(storage(s, x, q), x.id)
      if (nutritionQ.test(q)) return reply(nutrition(s, lines, q), x.id)
      if (/还剩|还有几|有多少|几份|多少片|能用几次|余次|磨损|成色/.test(q))
        return reply(
          [
            x.name + '，手上 ' + deps.Provisions.qty(s, x.id) + ' 件。' + deps.Resale.tip(s, x.id),
            ['怎么用？', '多少钱？'],
            [food],
          ],
          x.id
        )
      if (making.test(q) || ((x.steep || x.kitchen) && /怎么吃|可以吃|直接吃/.test(q)))
        return reply(cuisine(s, x, lines, q), x.id)
      if (tastes.test(q) && x.nutrients)
        return reply(
          [
            x.name + '。' + x.detail + (x.spicy ? '有辣味。' : '') + (deps.Provisions.tip(s, x) || ''),
            ['每份营养呢？', '怎么吃？'],
            [food],
          ],
          x.id
        )
      return reply(how(s, x), x.id)
    }
    if (/二手车|换车|卖车|买车|车况/.test(q))
      return reply([
        '先联系车主，约好地点再去验车。先把卖家自报的车况和验车结果对一遍。',
        ['旧货怎么卖？'],
        [link('看车市', 'motorpool'), link('车行', 'garage')],
      ])
    if (/旧货|卖东西|二手|验货/.test(q))
      return reply([
        '06–22 时联系卖家，再按约到场。信用低的卖家更可能高报成色，见面时看看瑕疵，问清能否修补。东站和红砖里 08–18 时收货。',
        ['怎么买车？'],
        [old],
      ])
    if (/燃油|加油|油价|补能|续航|电车|汽油|柴油/.test(q)) {
      const v = deps.Energy?.status(s)
      const details =
        v && v.unit && Number.isFinite(v.available) ? '现有 ' + v.available + ' ' + v.unit + '。' : ''
      return reply([
        details +
          '补能前核对动力类型、单价和下一段路程。看小三角选车位，按盖背的字选枪。核对机号取票，挂枪离站退差额。',
        [],
        [link('看补能', 'energy'), link('二手车市', 'motorpool')],
      ])
    }
    if (/工作|招工|接单|上班|临时工|工牌|回信|地址|找活|中介/.test(q))
      return reply([
        '工牌、衣着、回信地址会影响录用。' +
          (deps.Dispatch.hasAddress(s) ? '你的回信地址还有效。' : '回信地址到了期，先去劳务窗口看代收信箱。'),
        ['怎么当骑手？'],
        [link('劳务窗口', 'dispatch'), link('招工纸', 'jobs')],
      ])
    if (/衣着|保暖|冻|暖气|寒冷|好冷|太冷/.test(q))
      return reply([
        '先看身体观察，再去照顾自己找暖身的地方。' +
          (s.heat ? '手上有 ' + s.heat + ' 片取暖包。' : '手上没有取暖包。'),
        ['停暖怎么办？', '暖贴多少钱？'],
        [self, post, body],
      ])
    if (/口渴|喝水|疲劳|受伤|生病|睡不着|肚子|不舒服|身体|头痛|腹痛|好困/.test(q))
      return reply([
        '我只能根据你的记录来判断。先翻翻「身体观察」，再到「照顾自己」里看看手头的水、饭和歇脚处。',
        ['食袋里还有什么？'],
        [body, self],
      ])
    if (/天气|下雪|刮风|气温/.test(q)) {
      const w = deps.W.weather(s)
      return reply([
        local(s) +
          '，' +
          w.sky +
          '，现在 ' +
          Math.round(w.temp) +
          '°C。' +
          (deps.W.winter(s).alert || '出门前看一眼街区气象。'),
        ['停暖怎么办？'],
        [link('看天气', 'weather'), post],
      ])
    }
    if (nutritionQ.test(q))
      return reply([
        '看一天吃了什么，先翻饮食记录。想查某样的营养，发包装上的名字给我。',
        ['牛奶蛋白质有多少？'],
        [link('饮食记录', 'diet'), food],
      ])
    if (describe || /价格|报价|怎么买|料理|烹饪|吃的|食材|干粮|保存|怎么用|营养|买东西|问一下价格/.test(q))
      return reply([
        '告诉我包装上的名字，或者从食袋里选一件。两三样一起报价也行。',
        ['火鸡面多少钱？', '看看我的食袋'],
        [food, shop],
      ])
    if (reset) return reply(['我查不到这项服务的重置时间。你说的是问津的聊天次数吗？', ['聊天次数几点重置？']])
    return reply([
      m
        ? '这句我没听明白。说说你在哪儿看见的？'
        : '这句我没听明白。能换个说法，或者告诉我你在上南泽哪里见过它吗？',
      ['最近的超市怎么走？', '能陪我聊一会儿吗？'],
    ])
  }
  return Object.freeze({ answer })
}
export type AnswersApi = ReturnType<typeof createAnswers>
