import type { Paint } from './vehicle'
import type { SeedApi } from './state'
import type { GarageState as State, Ui, Actions, MotorStock } from './garage-state'
import type { DockVehicle } from './dock-state'
import type { EnergyReading } from './energy'
import { required } from './garage-state.ts'
import { interior } from './cargo-space.ts'
type Dependencies = {
  W: { seedAt: SeedApi['at']; zones: readonly (readonly [string, ...unknown[]])[]; temperature(s: State): number }
  Resale: {
    seller(s: State, i: number): { name: string; history: number; score: number; note: string }
    claim(s: State, i: number, actual: number): number
    settlement(n: number): { fee: number }
  }
  Motors: {
    discount(s: State, id: string, cap: number): number
    service(s: State, title: string, api: Actions): void
  }
  Garage: {
    fleetPower(s: State): { health: number; wear: number } | null
    here(s: State, id: string): boolean
    reason(s: State, id: string): string
    model(s: State): DockVehicle
    name(s: State): string
    odometer(s: State): number
    quote(s: State, mode: string, id: string): { cash: number; net?: number; minutes: number } | null
    debt(s: State): number
    plans(s: State, id: string, ui: Ui): string
    financing(s: State): { limit: number }
    view(s: State, ui: Ui): string
    request(s: State, id: string, ui: Ui): string
    visit(s: State, ui: Ui): string
  }
  meter(car: { t: number; loc: number; door: number; odor: number }): EnergyReading | null | undefined
}

export function createMotorpool(deps: Dependencies) {
  const catalogue = [
    [
      '荧火 26',
      'thin',
      'electric',
      1490,
      26,
      17.8,
      69,
      46,
      0,
      186,
      0,
      'e8c066',
      'e8e7cc',
      'e8ad46',
      '北岸面包房',
      '清早五点，二十扇卷帘门。上任司机把顺序写在遮阳板背面。',
      '短驳车。最冷的早班要在半道找插头。',
    ],
    [
      '月台 K4',
      'thin',
      'petrol',
      1330,
      42,
      13.7,
      76,
      53,
      0,
      216,
      1,
      'c55042',
      'e3dcbe',
      'bb5140',
      '雪线客站',
      '散客行李跟着大巴走。侧板上，过磅员画的身高线到了一米五。',
      '候车时常年怠速。尾门下缘有金属粉。',
    ],
    [
      '青芦 340',
      'thin',
      'electric',
      1690,
      34,
      16.9,
      78,
      34,
      0,
      148,
      2,
      '74c0a7',
      '6eafac',
      'f4edbf',
      '红砖里花铺',
      '窄巷倒车的后视镜，手柄上系两根褪色的红丝带。',
      '车内运过整桶鲜花。验车时按了按木地板。',
    ],
    [
      '巡湾 12',
      'thin',
      'petrol',
      1780,
      46,
      11.8,
      82,
      29,
      0,
      139,
      3,
      '87acd8',
      '33578d',
      '90bdde',
      '外海修造厂',
      '本来给船上送备件。门内磁贴吸着一颗找不着螺母的螺丝。',
      '海风把一边轮眉吹白了。门扣有旧盐渍。',
    ],
    [
      '轻舟 S',
      'thin',
      'electric',
      2140,
      42,
      16.1,
      86,
      23,
      1,
      112,
      4,
      'e5e3d3',
      'ede9db',
      '3585a4',
      '西山书店',
      '跑过十几所乡镇学校，旧课本每次都很快装满半厢。',
      '保养本夹了一张换泵单。书架上的铅笔线还在。',
    ],
    [
      '栗壳 6',
      'thin',
      'petrol',
      1620,
      40,
      12.1,
      79,
      41,
      0,
      172,
      5,
      'c58050',
      'c08b62',
      '533a35',
      '松岭果园',
      '每年九月多装一层木箱，十一月一到就拆掉。',
      '尾门内还有钉眼。车身有一侧补过漆。',
    ],
    [
      '霁蓝 47',
      'thin',
      'electric',
      2350,
      47,
      17.4,
      91,
      18,
      1,
      83,
      6,
      '4887bf',
      'eee3be',
      'e9914e',
      '白塔洗衣所',
      '只跑早晚两趟，送净单和收脏单的记号用两种颜色画。',
      '还挂着晾衣绳，旧隔板已经拆下。',
    ],
    [
      '铸字 55',
      'long',
      'petrol',
      2150,
      55,
      16.5,
      74,
      51,
      0,
      211,
      7,
      '8a949f',
      '737989',
      'd38d67',
      '旧师范印刷房',
      '后厢两排铁槽，刚好能推两台铅字车。车外的招牌字排反了。',
      '起步拖，机脚换过。长期跑重货。',
    ],
    [
      '墨线 40',
      'long',
      'electric',
      2280,
      40,
      23.7,
      66,
      47,
      0,
      195,
      8,
      'afaac9',
      '54517c',
      'beb4e8',
      '会展后街',
      '车顶离地下库限高杆只差一指。每次进去都有人抬头看。',
      '白天等散场，晚上才开工。补电单集中在凌晨。',
    ],
    [
      '远灯 L7',
      'long',
      'petrol',
      2720,
      62,
      14.2,
      88,
      25,
      0,
      121,
      9,
      'dc9a53',
      'f0ce8a',
      '914b36',
      '城南布景库',
      '侧帘拉开能搭个小戏台。旧票价刷掉了，还剩一个「童」字。',
      '保养票据里夹着一次尾门的工单。',
    ],
    [
      '长梭 56',
      'long',
      'electric',
      2990,
      56,
      21.8,
      82,
      29,
      1,
      128,
      10,
      '5a9b87',
      'c9d5b6',
      '498b78',
      '冰江金融街',
      '上半夜运撤场桌椅，下半夜给早会送一箱箱瓶装水。',
      '两班人只在充电站见面，交接簿写得很密。',
    ],
    [
      '麦田 58',
      'long',
      'petrol',
      2390,
      58,
      15.8,
      80,
      39,
      0,
      177,
      11,
      'eee2b6',
      'bda578',
      '8f6949',
      '北港粮仓',
      '粮袋擦过一根根横梁，厢里有三条发亮的线。',
      '冬天开库时总会起雾。门轴灌过油。',
    ],
    [
      '越江 68',
      'long',
      'electric',
      3470,
      68,
      22.6,
      93,
      13,
      1,
      62,
      12,
      '6c8aa5',
      '466984',
      'abd7db',
      '环城客运场',
      '整片侧板刷过广告，近看有四个游泳的人，游向驾驶室。',
      '车龄短，跨区跑得勤。票据上没有固定回站时间。',
    ],
    [
      '黑松 60',
      'long',
      'petrol',
      2910,
      60,
      14.7,
      89,
      20,
      0,
      99,
      13,
      '324b59',
      '445e6b',
      'd6b571',
      '南货编组站',
      '铁路桥旁调头方便，车身左后方还是擦出一小片亮银。',
      '上山拉过木料。表盘边沿有一道旧裂纹。',
    ],
    [
      '鱼尾 40',
      'insulated',
      'electric',
      2140,
      40,
      22.2,
      65,
      55,
      0,
      229,
      14,
      '9cbac3',
      'd6dada',
      '3d839d',
      '渔港批发市场',
      '鱼箱摞到半人高，门沿有几个曾经钉过塑料帘的小孔。',
      '早市前把冰水扫出去，挡边下留了道水线。',
    ],
    [
      '白桦 52',
      'insulated',
      'petrol',
      2420,
      52,
      14.6,
      76,
      42,
      0,
      182,
      15,
      'd2d1bc',
      'd8e6d9',
      '719683',
      '北岸奶站',
      '以前一户一瓶。玻璃箱搬走了，橡胶垫的圆印还在。',
      '老厢体，顶棚包过两层。一面侧板颜色较新。',
    ],
    [
      '雪衡 49',
      'insulated',
      'electric',
      2750,
      49,
      20.8,
      80,
      31,
      0,
      141,
      16,
      '6e95c0',
      'caddef',
      '496da4',
      '空港冷链园',
      '入场证背后是手写航班表。有三班是赶不上末班公交的。',
      '原制冷机已卸。只剩保温内衬，不能主动制冷。',
    ],
    [
      '赤砂 R',
      'insulated',
      'petrol',
      3090,
      56,
      13.5,
      88,
      20,
      0,
      119,
      17,
      'cc5e46',
      'f0dfc7',
      'b43b37',
      '半岛宴会厅',
      '车厢底板有两排圆扣，固定过婚宴蛋糕的架子。',
      '原主不肯在厢内抽烟。门边贴着密封条的日期。',
    ],
    [
      '雨燕 54',
      'insulated',
      'electric',
      3260,
      54,
      19.5,
      87,
      23,
      1,
      91,
      18,
      'c4a7bc',
      'eee0d8',
      'ad7991',
      '红砖里育苗场',
      '一年里有四个月车门一开，满满一车嫩叶都朝外转。',
      '育苗盘撤了，余下的水汽要开门放一放。',
    ],
    [
      '极昼 64',
      'insulated',
      'electric',
      3890,
      64,
      20.3,
      94,
      11,
      1,
      49,
      19,
      '518a91',
      'cee7de',
      '3e8992',
      '白塔疗养区',
      '第一趟送早餐，最后一趟收空盘。倒车声调得很轻。',
      '有热泵和新内衬。旧主把半年保养单按月订成了册。',
    ],
  ] as const
  const body = { thin: '薄壁短厢', long: '长轴高顶', insulated: '保温厢车' }
  const defaults = {
    thin: [45, 12.8, 0.85, 0.28],
    long: [56, 15.2, 0.82, 0.3],
    insulated: [52, 14.1, 0.84, 0.28],
  }
  const motor = (s: State) => s.garage?.motor
  const key = (i: number) => 'm' + String(i).padStart(2, '0')
  const is = (id: unknown): id is string => typeof id === 'string' && /^m[01]\d$/.test(id)
  const index = (id: string) => Number(id.slice(1))
  const fixed = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v))
  const rng = (s: State, i: number, b: number) => deps.W.seedAt(s.seed, 5726400 + 32 * i + b, 'garage.listing')
  const model = (id: string) => catalogue[index(id)][1]
  const current = (s: State) => motor(s)?.current || ''
  const taken = (s: State, id: string) => !!motor(s)?.sold.includes(id)
  const stamp = (s: State, id: string) => motor(s)?.checked[id] || 0
  const oldCard = (s: State, id: string) => {
    if (!is(id)) return null
    const i = index(id)
    const [
      name,
      type,
      drive,
      price,
      capacity,
      consumption,
      h,
      w,
      pump,
      odo,
      style,
      cab,
      box,
      stripe,
      origin,
      story,
      clue,
    ] = catalogue[i]
    const rand = (b: number, n: number) => rng(s, i, b) % n
    const who = deps.Resale.seller(s, i)
    const km = odo * 1000 + rand(0, 7300),
      last = km - 450 - rand(1, 14500)
    const stress = rand(2, 8) === 0 ? 11 : 0
    const health = fixed(h + rand(3, 13) - 6 - stress, 43, 98),
      wear = fixed(w + rand(4, 13) - 6 + stress, 7, 72)
    const door = rand(5, 5) + (w >= 45 ? 1 : 0)
    const odor = i === 14 || rand(6, w >= 40 ? 6 : 13) === 0 ? 2 : 0
    const trim = (door >= 4 ? 27 : 0) + (i === 2 || i === 18 || i === 14 ? 24 : 0) + rand(7, 31)
    const actual = fixed(
      Math.round(health * 0.6 + (100 - wear) * 0.4) -
        Math.floor(trim / 10) -
        (door >= 4 ? 9 : door * 2) -
        odor * 4,
      12,
      99
    )
    const claim = deps.Resale.claim(s, i, actual)
    const reduction =
      stamp(s, id) === 2 && claim - actual >= 10 ? Math.min(8, Math.floor((claim - actual) / 4)) : 0
    const concession = Math.round((price * reduction) / 100) * 100
    return {
      id,
      i,
      name,
      type,
      drive,
      asking: price * 100,
      concession,
      price: price * 100 - concession,
      capacity,
      consumption,
      health: health / 100,
      wear: wear / 100,
      heatpump: !!pump,
      km,
      last,
      style,
      cab,
      box,
      stripe,
      origin,
      story,
      clue,
      door,
      odor,
      trim,
      actual,
      claim,
      who,
      checked: stamp(s, id),
      sold: taken(s, id),
    }
  }
  function card(s: State, id: string | undefined) {
    if (!is(id)) return null
    if (taken(s, id)) {
      const past = s.l.entries.find((e) => e.handover?.lot === id)?.handover
      if (past && past.market === undefined) return oldCard(s, id)
    }
    const i = index(id)
    const [
      name,
      type,
      drive,
      base,
      capacity,
      consumption,
      h,
      w,
      pump,
      odo,
      style,
      cab,
      box,
      stripe,
      origin,
      story,
      clue,
    ] = catalogue[i]
    const rand = (b: number, n: number) => rng(s, i, b) % n
    const who = deps.Resale.seller(s, i)
    const use = rand(8, 47) - 23
    const km = fixed(odo * 1000 + use * 1900 + rand(0, 29000) - 14500, 21000, 295000)
    const last = km - 450 - rand(1, 14500)
    const stress = rand(2, 6) === 0 ? 13 : 0
    const health = fixed(h + rand(3, 29) - 13 - Math.round(use * 0.33) - stress, 41, 98)
    const wear = fixed(w + rand(4, 37) - 18 + Math.round(use * 0.48) + stress, 6, 83)
    const door = fixed(rand(5, 5) + (wear > 50 ? 1 : 0) - (wear < 18 ? 1 : 0), 0, 5)
    const damp = [2, 14, 18].includes(i)
    const odor = rand(6, damp ? 3 : wear >= 44 ? 5 : 13) === 0 ? 2 : 0
    const trim = fixed((door >= 4 ? 28 : 0) + (damp ? 16 : 0) + rand(7, 50), 0, 94)
    const actual = fixed(
      Math.round(health * 0.6 + (100 - wear) * 0.4) -
        Math.floor(trim / 10) -
        (door >= 4 ? 9 : door * 2) -
        odor * 4,
      12,
      99
    )
    const claim = fixed(deps.Resale.claim(s, i, actual) + rand(9, 11) - 5, 19, 99)
    const asking =
      1000 *
      fixed(
        Math.round(536 + 0.106 * (base - 1330) + rand(10, 191) - 82 + (claim - 65) * 0.7),
        505 + rand(11, 38),
        1050
      )
    const reduction =
      stamp(s, id) === 2 && claim - actual >= 10 ? Math.min(9, Math.floor((claim - actual) / 4)) : 0
    const cap = Math.min(asking - 500000, Math.round((asking * reduction) / 100000) * 1000)
    const concession = deps.Motors?.discount(s, id, cap) ?? cap
    return {
      id,
      i,
      name,
      type,
      drive,
      asking,
      concession,
      price: asking - concession,
      capacity,
      consumption,
      health: health / 100,
      wear: wear / 100,
      heatpump: !!pump,
      km,
      last,
      style,
      cab,
      box,
      stripe,
      origin,
      story,
      clue,
      door,
      odor,
      trim,
      actual,
      claim,
      who,
      checked: stamp(s, id),
      sold: taken(s, id),
    }
  }
  function profile(s: State): import('./energy').VehicleProfile | null {
    const type = s.garage?.type || 'thin'
    if (type === 'none') return null
    const id = current(s)
    if (!id) {
      const [capacity, consumption, health, wear] = defaults[type]
      return {
        drive: 'petrol',
        capacity,
        consumption,
        health,
        wear,
        ...deps.Garage?.fleetPower?.(s),
        heatpump: false,
        id: type,
      }
    }
    const { drive, capacity, consumption, health, wear, heatpump } = required(card(s, id))
    return { drive, capacity, consumption, health, wear, heatpump, id }
  }
  function value(s: State) {
    const p = card(s, current(s))
    if (!p) return 0
    const worn = Math.max(0, 70 - p.actual)
    const mark = Math.min(24, Math.ceil(worn / 2))
    return Math.floor(((p.price / 100) * (100 - mark)) / 100)
  }
  function ensure(s: State): MotorStock {
    return (required(s.garage).motor ??= { sold: [], checked: {}, current: '' })
  }
  function moved(s: State, id = '') {
    if (!motor(s) && !id) return
    const m = ensure(s)
    m.current = id
    if (id) m.sold.push(id)
  }
  const unit = (p: Choice, per = false) => (p.drive === 'electric' ? (per ? ' 度' : ' kWh') : ' L')
  const power = (p: Choice) => (p.drive === 'electric' ? '纯电' : '汽油')
  const money = (n: number) => '¥' + (n / 100).toFixed(n % 100 ? 2 : 0)
  const rate = (n: number) => Math.round(n * 100) + '%'
  const code = (p: { id: string }) => '北 ' + p.id.slice(1)
  const badgeNumber = (s: State) => (current(s) ? code({ id: current(s) }) : '上南泽')
  const stats = (p: Choice) => p.capacity + unit(p) + '　百公里 ' + p.consumption + unit(p, true)
  const description = (p: Choice) => p.name + ' · ' + body[p.type] + ' · ' + power(p)
  const defects = (p: Card) =>
    [
      p.door >= 4 ? '门扣回弹，重关仍漏风' : p.door >= 2 ? '门扣有磨痕' : '锁扣咬合稳',
      p.odor ? '厢里有积味，洁净货会退单' : '厢内无积味',
      p.trim >= 52 ? '内衬留着水印' : '内衬没有大片水印',
    ].join('。') + '。'
  const report = (p: Card) =>
    p.checked === 2
      ? '复验 ' + p.actual + ' 分。动力余况 ' + rate(p.health) + '，磨耗 ' + rate(p.wear) + '。' + defects(p)
      : '最近一张保养联 ' + p.last.toLocaleString('zh-CN') + ' 公里。' + p.clue
  function inspect(s: State, a: string, id: string, api: Actions) {
    const p = card(s, id)
    api.assert(p && !p.sold, '这辆车已交割。')
    api.assert(deps.Garage.here(s, id), deps.Garage.reason(s, id))
    const level = a === 'papers' ? 1 : 2
    const u = s.motorsShift
    api.assert(
      u?.id === id && u.key && (a === 'papers' || (a === 'check' && u.trial?.road === 4)),
      '先在车场对好钥匙，试开一圈。'
    )
    api.assert(p.checked < level, '这一项已经看过。')
    const title = (a === 'papers' ? '查旧票' : '试车复验') + ' · ' + p.name
    if (a === 'papers') api.pay(s, title, 8)
    else deps.Motors.service(s, title, api)
    const item = s.l.entries.at(-1)
    required(item).motorCheck = { id, level }
    ensure(s).checked[id] = level
    const seen = required(card(s, id))
    api.note(
      s,
      title,
      report(seen) + (seen.concession ? ' 报价有出入，改价少收 ' + money(seen.concession) + '。' : '')
    )
  }
  function valid(s: State) {
    const m = motor(s),
      rows = s.l.entries
    if (m === undefined)
      return !rows.some(
        (e) =>
          e.motorCheck ||
          e.handover?.lot ||
          (e.handover?.commission !== undefined &&
            deps.Resale.settlement(e.handover.gross).fee !== e.handover.commission)
      )
    if (
      !m ||
      !Array.isArray(m.sold) ||
      m.sold.length > 20 ||
      !m.checked ||
      Array.isArray(m.checked) ||
      typeof m.checked !== 'object'
    )
      return false
    const sold: string[] = [],
      checked: Record<string, number> = {}
    let id = ''
    for (const e of rows) {
      const h = e.handover
      if (h && h.commission !== undefined && deps.Resale.settlement(h.gross).fee !== h.commission) return false
      if (e.motorCheck) {
        const { id: k, level } = e.motorCheck
        if (!is(k) || ![1, 2].includes(level) || level <= (checked[k] || 0) || sold.includes(k)) return false
        if (e.amount !== -100 * ((level === 1 ? 8 : 36) - (checked[k] ? 8 : 0))) return false
        checked[k] = level
      }
      if (!h) continue
      if (h.lot) {
        const p = h.market === 2 ? card(s, h.lot) : oldCard(s, h.lot)
        if (h.market !== undefined && h.market !== 2) return false
        if (
          !p ||
          deps.Resale.settlement(p.price).fee !== h.sellerFee ||
          p.price !== h.price ||
          p.type !== h.to ||
          sold.includes(p.id)
        )
          return false
        id = p.id
        sold.push(id)
      } else if (h.gross || h.price) id = ''
    }
    if (id !== m.current || sold.length !== m.sold.length || sold.some((k, i) => k !== m.sold[i])) return false
    if (id && (model(id) !== s.garage?.type || card(s, id)?.km !== s.garage?.start)) return false
    return (
      Object.keys(m.checked).length === Object.keys(checked).length &&
      Object.entries(checked).every(([k, level]) => m.checked[k] === level)
    )
  }
  const emblem = (style: number) =>
    [
      'M1 9V5h2V3h3V2h8v1h3v2h2v4H1m5-4h2v2H6zm6 0h2v2h-2z',
      'M3 1h14v8h-4V6H7v3H3zm2 1v2h10V2z',
      'M8 0h4v3h4v4h-4v3H8V7H4V3h4z',
      'M9 0h2v6h5V4h3v4h-5v2H6V8H1V4h3v2h5z',
      'M2 1h6v1h4V1h6v7h-6v2H8V8H2z',
      'M7 2h3V0h3v3h4v5h-3v2H5V8H3V3h4z',
      'M2 1h16v2h-5v2h4v4H3V5h4V3H2z',
      'M2 1h7v8H2zM11 1h7v8h-7z',
      'M1 2h18v2H1zm3 4h12v2H4z',
      'M3 0h14v2h-2v8h-2V3H7v7H5V2H3z',
      'M1 1h11v2h5v2H6v2h13v2H3V7H1z',
      'M9 0h2v3h4v2h-4v5H9V5H5V3h4z',
      'M2 7h3V4h4V2h3v3h4v2h2v2H2z',
      'M9 0h2v2h2v2h2v2h2v2h-6v2H9V8H3V6h2V4h2V2h2z',
      'M1 2h3v2h3V2h8v2h3v3h-3v2H7V7H4v2H1z',
      'M4 0h4v2H7v2h2v6H3V4h2V2H4zm8 2h4v2h2v6h-7V4h1z',
      'M2 4h7V0h2v4h7v2h-7v4H9V6H2z',
      'M2 6h16v4H2zm3-4h10v3H5zm4-2h2v2H9z',
      'M2 1h5v1h3v5h1V4h2V2h5v3h-3v2h-3v3H8V7H5V5H2z',
      'M1 8h3V5h3V2h6v3h3v3h3v2H1z',
    ][style]
  function paintEmblem(ctx: CanvasRenderingContext2D, p: Paint, centerX: number, centerY: number, scale: number) {
    ctx.save()
    ctx.translate(Math.round(centerX - 10 * scale), Math.round(centerY - 5 * scale))
    ctx.scale(scale, scale)
    ctx.fillStyle = '#' + p.stripe
    ctx.fill(new Path2D(emblem(p.style)))
    ctx.restore()
  }
  function art(p: Paint) {
    const rect = (x: number, y: number, w: number, h: number, c: string) =>
      '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="#' + c + '"/>'
    const path = (d: string, c: string) => '<path d="' + d + '" fill="#' + c + '"/>'
    const c = p.cab,
      b = p.box,
      f = p.stripe
    const night = '132332',
      shadow = '36485d',
      steel = '8597a2',
      white = 'f5edcc',
      lit = 'ffd88b',
      ice = '82d4d0'
    const right = p.type === 'long' ? 112 : p.type === 'insulated' ? 103 : 97
    const top = p.type === 'long' ? 6 : p.type === 'insulated' ? 11 : 13
    const h = 42 - top
    const place = (x: number, y: number, a: string) =>
      '<g transform="translate(' + x + ' ' + y + ')">' + a + '</g>'
    const wheel = (x: number) =>
      place(
        x,
        45,
        path('M-7-3h2v-3h2v-1h7v2h2v2h1v7h-2v2H3v1h-6V5h-2V3h-2z', night) +
          rect(-5, -3, 10, 6, shadow) +
          rect(-3, -5, 6, 10, shadow) +
          rect(-3, -3, 6, 6, steel) +
          rect(-2, -3, 4, 2, white) +
          rect(-1, -1, 2, 2, night) +
          rect(4, -2, 1, 3, 'acbebb')
      )
    const symbol = emblem(p.style)
    const paint = [
      rect(40, 33, right - 41, 5, f) + rect(40, 30, right - 41, 2, f),
      rect(40, top + 2, right - 42, 3, f) + rect(40, 34, 24, 3, f) + rect(69, 34, right - 71, 3, f),
      path('M40 35h20v-2h13v-2h11v-2h' + (right - 85) + 'v5H84v2H73v2H40z', f),
      rect(42, top + 2, 4, h - 3, f) + rect(right - 10, top + 2, 4, h - 3, f) + rect(40, 36, right - 41, 2, f),
    ][p.style % 4]
    const bodywork =
      rect(38, top - 1, right - 36, h + 4, night) +
      rect(39, top, right - 39, h, b) +
      rect(39, top, right - 39, 2, white) +
      rect(39, top + 2, 2, h - 3, steel) +
      rect(right - 3, top + 2, 3, h - 2, shadow) +
      paint +
      place(Math.floor((right + 38) / 2) - 10, top + 6, path(symbol, f)) +
      rect(39, 41, right - 39, 2, steel) +
      rect(right - 2, 22, 2, 5, white) +
      rect(right - 2, 32, 2, 5, white) +
      rect(right - 2, 40, 3, 3, 'e97452') +
      (p.type === 'insulated'
        ? rect(33, 8, 6, 10, shadow) +
          rect(34, 9, 6, 8, 'cbd8dd') +
          rect(35, 11, 4, 2, steel) +
          rect(35, 14, 4, 1, steel)
        : '')
    const cabin =
      path('M3 44V31h3v-6h3v-6h3v-4h4v-2h19v4h2v26H3z', night) +
      path('M5 42V30h3v-5h3v-6h3v-3h20v3h1v23z', c) +
      rect(14, 14, 19, 2, white) +
      path('M9 29v-4h2v-5h3v-3h17v12z', night) +
      path('M17 27v-4h2v-5h11v9z', shadow) +
      path('M10 27v-3h2v-4h3v-2h2v3h-2v5h-2v1z', ice) +
      rect(19, 18, 9, 2, '94c1cd') +
      rect(28, 25, 2, 2, steel) +
      rect(6, 32, 28, 2, f) +
      rect(31, 29, 1, 12, shadow) +
      rect(26, 30, 4, 1, night) +
      rect(5, 35, 3, 4, lit) +
      rect(5, 39, 4, 2, 'd76e4c') +
      rect(3, 42, 9, 3, steel) +
      rect(13, 25, 4, 5, night) +
      rect(13, 26, 3, 1, steel) +
      (p.drive === 'electric'
        ? rect(11, 35, 5, 2, ice) + rect(32, 45, 25, 3, shadow) + rect(32, 45, 19, 1, ice)
        : rect(33, 44, 13, 4, steel) + rect(37, 44, 2, 4, shadow))
    const trim = [
      rect(17, 11, 11, 3, shadow) + rect(18, 11, 9, 2, lit),
      rect(15, 10, 19, 2, steel) +
        rect(18, 12, 1, 2, shadow) +
        rect(29, 12, 1, 2, shadow) +
        rect(16, 7, 9, 3, '875149') +
        rect(26, 8, 6, 2, '987246'),
      rect(11, 26, 1, 5, 'c14d50') + rect(13, 28, 1, 5, 'c14d50') + rect(15, 13, 18, 2, f),
      rect(36, 19, 2, 22, steel) + rect(5, 43, 14, 1, steel) + rect(5, 41, 2, 3, night),
      path('M21 13h5v-2h12v5H21z', c) + rect(24, 12, 13, 1, white),
      rect(18, 11, 16, 3, shadow) + rect(20, 9, 12, 3, f) + rect(12, 33, 7, 1, 'd3b58d'),
      rect(14, 13, 16, 2, white) + rect(22, 10, 4, 3, ice) + rect(30, 18, 1, 10, night),
      rect(6, 40, 32, 2, shadow) + rect(14, 11, 23, 3, steel) + rect(28, 9, 6, 3, f),
      rect(15, 10, 19, 4, c) + rect(20, 8, 13, 2, c) + rect(24, 7, 7, 1, lit),
      rect(9, 10, 27, 2, shadow) +
        rect(13, 12, 2, 3, steel) +
        rect(31, 12, 2, 3, steel) +
        rect(11, 8, 22, 2, '955f3f'),
      rect(18, 11, 15, 3, c) + rect(22, 9, 14, 3, f) + rect(42, 47, 14, 2, f),
      rect(34, 11, 2, 25, shadow) + rect(16, 13, 16, 3, f) + rect(13, 14, 8, 1, white),
      path('M13 15h3v-2h5v-2h5V9h10v7H13z', c) + rect(25, 10, 11, 2, ice),
      rect(4, 41, 34, 3, shadow) +
        rect(17, 10, 18, 2, steel) +
        rect(23, 12, 2, 2, night) +
        rect(18, 7, 6, 3, lit),
      rect(17, 12, 15, 3, steel) + rect(47, 40, 8, 1, '8a6751') + rect(57, 39, 5, 2, '8a6751'),
      rect(14, 11, 20, 2, shadow) + rect(17, 13, 2, 2, steel) + rect(29, 13, 2, 2, steel) + rect(19, 8, 11, 3, b),
      rect(20, 10, 6, 3, ice) + rect(14, 14, 16, 2, white) + rect(3, 40, 4, 4, 'aabecd'),
      path('M14 15h4v-3h7V9h8v7H14z', c) + rect(23, 8, 10, 2, white),
      rect(14, 12, 18, 2, f) + rect(18, 10, 12, 2, c) + rect(27, 21, 2, 4, '668271'),
      path('M14 15h4v-3h4v-2h11v6H14z', c) + rect(12, 35, 9, 1, white),
    ][p.style]
    const seam =
      p.style % 3 === 1 ? rect(right - 15, top + 2, 1, h - 3, steel) + rect(right - 13, 31, 3, 1, night) : ''
    const van =
      rect(1, 50, right + 6, 3, '1a283b') +
      rect(9, 43, right - 7, 3, night) +
      bodywork +
      cabin +
      trim +
      seam +
      wheel(21) +
      wheel(right - 14)
    return (
      '<svg class="mp-sketch" viewBox="0 0 124 57" shape-rendering="crispEdges" aria-hidden="true">' +
      place(Math.floor((119 - right) / 2), 0, van) +
      '</svg>'
    )
  }
  const priceText = (n: number) => (n < 0 ? '付 ' : '收 ') + money(Math.abs(n))
  const modes: Record<string, string> = {
    all: '全部',
    cheap: '低价',
    electric: '纯电',
    petrol: '汽油',
    long: '长轴',
    insulated: '保温',
    checked: '看过',
  }
  const hints = {
    thin: '薄壁货厢。门板内侧露着铆钉。',
    long: '长轴高顶。左右各有一排绑带扣。',
    insulated: '双层厢板。轮拱内侧包着一圈硬衬。',
  }
  const batch = (type: DockVehicle = 'thin'): Paint | undefined =>
    type === 'none'
      ? undefined
      : (
          {
            thin: { type, style: 5, cab: 'd6a362', box: 'bda989', stripe: '8c614b', drive: 'petrol' },
            long: { type, style: 9, cab: 'aa6954', box: 'e1ce9f', stripe: '87605a', drive: 'petrol' },
            insulated: {
              type,
              style: 15,
              cab: '95c0ca',
              box: 'ccd6dd',
              stripe: '547a98',
              drive: 'petrol',
            },
          } satisfies Record<Exclude<DockVehicle, 'none'>, Paint>
        )[type]
  function paintwork(s: State) {
    const p = card(s, current(s)) || batch(deps.Garage.model(s))
    if (!p) return null
    const { type, style, cab, box, stripe, drive } = p
    return { type, style, cab, box, stripe, drive }
  }
  const legacy = (s: State, type: DockVehicle) => art(required(batch(type || deps.Garage.model(s))))
  type Card = NonNullable<ReturnType<typeof card>>
  type Owned = NonNullable<ReturnType<typeof mine>>
  type Choice = Card | Owned
  type Forecast = ReturnType<typeof forecast>
  const show = (p: Choice) => p.checked === 2
  type Hidden =
    'health' | 'wear' | 'km' | 'door' | 'odor' | 'trim' | 'actual' | 'origin' | 'last' | 'clue' | 'story'
  type Listing = Omit<Card, Hidden> & Partial<Pick<Card, Hidden>>
  function listing(s: State, id: string | undefined) {
    const p: Listing | null = card(s, id)
    if (!p || p.checked === 2) return p
    for (const k of ['health', 'wear', 'km', 'door', 'odor', 'trim', 'actual', 'origin'] as const) delete p[k]
    if (!p.checked) for (const k of ['last', 'clue', 'story'] as const) delete p[k]
    return p
  }
  const hazard = (p: Choice) => show(p) && (p.door >= 4 || p.odor || p.trim >= 52)
  const idTag = (p: Choice) => (p.id === 'mine' ? '现车' : code(p))
  const link = (p: Choice) => (p.id === 'mine' ? 'nav:garage' : 'nav:motorpool:' + p.i)
  const point = (p: Choice, owner = false) => (owner ? '在用' : show(p) ? '实测 ' + p.actual : '自报 ' + p.claim)
  const bay = (p: Choice, badge: string, extra = '') =>
    '<div class="mp-bay' +
    (p.drive === 'electric' ? ' mp-electric' : '') +
    (show(p) ? ' mp-seen' : '') +
    '"><small>' +
    badge +
    '</small>' +
    art(p) +
    extra +
    '</div>'
  function mine(s: State) {
    const shell = deps.Garage.model(s),
      m = profile(s)
    if (!m || shell === 'none') return null
    return {
      ...required(batch(shell)),
      ...card(s, current(s)),
      ...m,
      id: 'mine',
      name: deps.Garage.name(s),
      checked: 2,
      km: deps.Garage.odometer(s),
      door: s.door,
      trim: s.cabin?.trim || 0,
      odor: s.odor,
      i: -1,
    }
  }
  function identity(s: State) {
    const p = mine(s)
    if (!p) return ''
    const tag = badgeNumber(s)
    const stat = (name: string, v: string, bad = false) =>
      '<div><small>' + name + '</small><b' + (bad ? ' class="gr-issue"' : '') + '>' + v + '</b></div>'
    return (
      '<div class="gr-cover"><div class="gr-folio"><div><span>' +
      power(p) +
      ' · ' +
      body[p.type] +
      (p.heatpump ? ' · 热泵' : '') +
      '</span><strong>' +
      p.name +
      '</strong></div><em>' +
      tag +
      '</em></div>' +
      bay(p, '行驶 ' + p.km.toLocaleString('zh-CN') + ' 公里') +
      '<div class="gr-stats">' +
      stat('动力余况', rate(p.health), p.health < 0.75) +
      stat('磨耗', rate(p.wear), p.wear > 0.38) +
      stat('尾门', p.door >= 4 ? '漏风' : p.door >= 2 ? '有磨痕' : '咬合稳', p.door >= 4) +
      stat('厢内', p.odor >= 2 ? '积味' : p.trim >= 52 || p.odor ? '发潮' : '干爽', !!p.odor || p.trim >= 52) +
      '</div><div class="gr-units"><span>' +
      stats(p) +
      '</span><b>' +
      body[p.type] +
      '</b></div></div>'
    )
  }
  function banner(s: State, ui: Ui) {
    const n = 20 - (motor(s)?.sold.length || 0)
    return ui.row('nav:motorpool', '北泽寄售场 · ' + n + ' 台', '纯电与汽油车 · 试车、对比、置换', '逛车市')
  }
  function confirm(s: State, p: Card, ui: Pick<Ui, 'line' | 'note'>) {
    return (
      bay(p, code(p) + ' · ' + (show(p) ? p.origin : '车型图')) +
      ui.note(
        (show(p) ? report(p) : '未试车。车主自报 ' + p.claim + ' 分，交割后自行整备。') +
          ' 余油或电量随车走，不另折现。'
      )
    )
  }
  function forecast(s: State, p: Choice) {
    const deck = interior('removed', 'none', p.type, p.id === 'mine' ? s.retrofit?.rail : undefined)
    const room = {
      rack: !!deck.rack,
      length: deck.length * 20,
      width: deck.width * 20,
    }
    if (!show(p)) return { ...room, meter: undefined }
    const own = p.id === 'mine'
    const g = s.garage
    const car = own
      ? s
      : {
          ...s,
          garage: {
            ...g,
            type: p.type,
            start: p.km,
            driven: 0,
            distance: 0,
            lot: (g?.lot || 0) + 1,
            motor: { ...motor(s), current: p.id },
          },
          tank: undefined,
          retrofit: undefined,
          heaterRun: undefined,
          cabinAir: undefined,
          door: p.door,
          odor: p.odor,
          cabin: { ...s.cabin, trim: p.trim, vent: false, water: 0, frost: 0 },
        }
    const meter = deps.meter(car)
    return { ...room, meter }
  }
  const seam = (p: Choice) => (p.door >= 4 ? '门缝透光' : p.door >= 2 ? '关门要使劲' : '压条贴合')
  const lining = (p: Choice) => (p.trim >= 70 ? '按下去渗水' : p.trim >= 28 ? '摸着发潮' : '摸着干爽')
  const ran = (v: number | undefined) => (v !== undefined && Number.isFinite(v) ? Math.floor(v) + ' km' : '—')
  const yuan = (v: number | undefined) => (Number.isFinite(v) ? '¥' + Number(v).toFixed(2) : '—')
  const routeCost = (q: Forecast) => (q.meter ? yuan(q.meter.kmCost) : '—')
  const statusLine = (name: string, v: string) => '<div><small>' + name + '</small><b>' + v + '</b></div>'
  function title(p: Card) {
    return (
      '<div class="mp-price"><div><small>' +
      body[p.type] +
      ' · ' +
      power(p) +
      (p.heatpump ? ' · 热泵' : '') +
      '</small><strong>' +
      p.name +
      '</strong></div>' +
      '<div><small>' +
      (p.concession ? '复验价' : '挂牌价') +
      '</small><b>' +
      money(p.price) +
      '</b></div></div>'
    )
  }
  const checkSummary = (p: Card, rateTitle: string) =>
    '<div class="mp-claim"><span>' +
    rateTitle +
    ' <b>' +
    point(p) +
    '</b></span><i><i style="width:' +
    p.claim +
    '%"></i>' +
    (show(p) ? '<em style="width:' + p.actual + '%"></em>' : '') +
    '</i></div>'
  function dealer(s: State, p: Card, ui: Ui) {
    const { note, row } = ui
    const meter = show(p)
      ? '<div class="mp-score">' +
        checkSummary(p, '挂牌 ' + p.claim + ' 分') +
        (p.concession ? '<strong>减 ' + money(p.concession) + '</strong>' : '') +
        '</div>'
      : checkSummary(p, '车况')
    const facts =
      '<div class="mp-file"><div><b>' +
      p.who.name +
      '</b><small>经手 ' +
      p.who.history +
      ' 笔</small></div><strong>信用 ' +
      p.who.score +
      '</strong></div>' +
      '<p class="mp-captionline">' +
      p.who.note +
      '</p>' +
      meter +
      (p.checked ? '<p class="mp-stub">旧票　' + report({ ...p, checked: 1 }) + '</p>' : '')
    const lead = facts + deps.Garage.request(s, p.id, ui)
    if (show(p))
      return (
        lead +
        '<div class="mp-result' +
        (hazard(p) ? ' mp-found' : '') +
        '"><b>' +
        point(p) +
        ' 分</b>　' +
        (p.claim > p.actual
          ? '低于挂牌 ' + (p.claim - p.actual) + ' 分'
          : p.claim === p.actual
            ? '与挂牌一致'
            : '高于挂牌 ' + (p.actual - p.claim) + ' 分') +
        '<small>动力余况 ' +
        rate(p.health) +
        '　磨耗 ' +
        rate(p.wear) +
        '</small>' +
        defects(p) +
        '</div>'
      )
    return (
      lead +
      (deps.Garage.here(s, p.id)
        ? row(
            'nav:motors',
            p.checked ? '试车与复验' : '找保养旧票 · 试车与复验',
            '钥匙另押 ¥100 · 调票费可抵复验',
            p.checked ? '¥28' : '¥36'
          )
        : '') +
      note('试车后发现车况与自述相差较大，可当面议价。')
    )
  }
  function winter(s: State, p: Card, q: Forecast) {
    const title =
      '<div class="mp-label"><b>' +
      (show(p) ? '车厢实看' : '厢型资料') +
      '</b><small>' +
      deps.W.zones[s.loc][0] +
      '　' +
      deps.W.temperature(s) +
      '°C</small></div>'
    const line = (name: string, value: string) =>
      '<div class="mp-night"><span>' + name + '</span><strong>' + value + '</strong></div>'
    const shelf =
      '<div class="mp-quick">' +
      statusLine('厢内净长', q.length + ' cm') +
      statusLine('厢内净宽', q.width + ' cm') +
      statusLine('电源尾架', q.rack ? '40×40 cm' : '无') +
      '</div>'
    const thermal = show(p) ? line('关上尾门', seam(p)) + line('压一压内衬', lining(p)) : ''
    const sheet = '<small>' + (show(p) ? '尺寸取自车身铭牌。改装件另计。' : '车门、内衬需到场查验。') + '</small>'
    return (
      '<div class="mp-thermal">' + title + shelf + '<p>' + hints[p.type] + '</p>' + thermal + sheet + '</div>'
    )
  }
  function powerPlan(p: Card, q: Forecast) {
    const e = q.meter
    return (
      '<div class="mp-quick">' +
      statusLine('表显里程', show(p) ? (p.km / 10000).toFixed(1) + ' 万 km' : '待试车') +
      statusLine('额定容量', p.capacity + unit(p)) +
      statusLine('标称百公里', p.consumption + unit(p, true)) +
      '</div>' +
      (e
        ? '<div class="mp-quick mp-range">' +
          statusLine('交车可走', ran(e.range)) +
          statusLine('补满估程', ran(e.fullRange)) +
          statusLine('每公里', routeCost(q)) +
          '</div>'
        : '')
    )
  }
  function trade(s: State, p: Card, ui: Ui) {
    const { line, row, label, note } = ui
    const cash = required(deps.Garage.quote(s, 'buy', p.id)),
      lien = deps.Garage.debt(s)
    const first = deps.Garage.model(s) === 'none'
    return (
      label(first ? '买车' : '以旧换车') +
      (p.concession ? line('原挂 ' + money(p.asking) + ' · 复验改价', '−' + money(p.concession)) : '') +
      (!first ? line('车行快收，扣寄存' + (lien ? '与原分期' : ''), priceText(required(cash.net))) : '') +
      line('本次现款交割', priceText(cash.cash)) +
      (first ? '' : note('旧车由车行收走，余油、余电及改造件不计价。')) +
      (s.job || s.loaded
        ? note('先交当前工单。')
        : (deps.Garage.here(s, p.id)
            ? row('nav:motors', '核对现款交割单', cash.minutes + ' 分钟', priceText(cash.cash))
            : '') + deps.Garage.plans(s, p.id, ui))
    )
  }
  function compare(s: State, a: Card, b: Choice, ui: Ui) {
    const { act, row, label, note } = ui
    const choices = [a, b],
      stats = choices.map((p) => forecast(s, p))
    const owner = (p: Choice) => p.id === 'mine'
    const both = choices
      .map((p, i) =>
        act(
          link(p),
          bay(p, idTag(p)) +
            '<span>' +
            p.name +
            '</span><small>' +
            (owner(p) ? '在用' : money(required(p.price))) +
            '</small>',
          'mp-side mp-side' + i
        )
      )
      .join('')
    const pair = (name: string, read: (p: Choice, q: Forecast) => string | number) =>
      '<div class="mp-pair"><span>' +
      name +
      '</span>' +
      choices.map((p, i) => '<b>' + read(p, stats[i]) + '</b>').join('') +
      '</div>'
    const terms = (p: Choice, mode: string) => {
      if (owner(p)) return '—'
      const q = deps.Garage.quote(s, mode, p.id)
      return q ? priceText(q.cash) : '—'
    }
    const known = (p: Choice, txt: string) => (show(p) ? txt : '未验')
    const metrics =
      pair('厢型', (p) => body[p.type]) +
      pair('能源', (p) => power(p) + (p.heatpump ? ' · 热泵' : '')) +
      pair('动力余况', (p) => known(p, rate(p.health))) +
      pair('百公里', (p) => p.consumption + unit(p, true)) +
      pair('里程表', (p) => known(p, (p.km / 10000).toFixed(1) + ' 万')) +
      (stats.some((q) => q.meter)
        ? pair('当下估程', (p, q) => known(p, ran(q.meter?.range))) +
          pair('满箱估程', (p, q) => known(p, ran(q.meter?.fullRange))) +
          pair('每公里', (p, q) => known(p, routeCost(q)))
        : '')
    const room =
      pair('厢内净长', (p, q) => q.length + ' cm') +
      pair('厢内净宽', (p, q) => q.width + ' cm') +
      pair('尾门', (p) => known(p, seam(p))) +
      pair('积味', (p) => known(p, p.odor ? '有' : '无')) +
      pair('内衬', (p) => known(p, lining(p)))
    const deal =
      pair('信用', (p) => (owner(p) ? '—' : required(p.who).score)) +
      pair('车况', (p) => point(p, owner(p))) +
      pair('现款', (p) => terms(p, 'buy')) +
      [2, 3, 4]
        .filter((n) => deps.Garage.financing(s).limit >= n)
        .map((n) => pair(n + ' 期首付', (p) => terms(p, 'finance' + n)))
        .join('') +
      pair('已欠', (p) => (owner(p) ? money(deps.Garage.debt(s)) : '—'))
    return (
      '<div class="mp"><div class="mp-top"><b>并排看车</b><small>' +
      deps.W.zones[s.loc][0] +
      ' · ' +
      deps.W.temperature(s) +
      '°C</small></div>' +
      '<div class="mp-double">' +
      both +
      '</div>' +
      metrics +
      label('现在 · ' + deps.W.temperature(s) + '°C') +
      room +
      note('铺开后按随车寝具量取。新接的车不带旧改件。') +
      label('交割后') +
      deal +
      note('首期含当期手续费，每多一期加收差额的 7%。点车图查验、看原票或签单。') +
      row('nav:motorpool:pin' + a.i, '换一辆对比', '保留 ' + a.name) +
      row('nav:motorpool', '回寄售场') +
      '</div>'
    )
  }
  const available = (s: State) =>
    catalogue.map((_, i) => card(s, key(i))).filter((p): p is Card => !!p && !p.sold)
  function yard(s: State, ui: Ui, filter: string, first: Card | null) {
    const { act, note, row } = ui
    const all = available(s).sort((a, b) => rng(s, a.i, 13) - rng(s, b.i, 13))
    const list = all.filter(
      (p) =>
        p.id !== first?.id &&
        (['all', 'cheap', p.drive, p.type].includes(filter) || (filter === 'checked' && p.checked))
    )
    if (filter === 'cheap') list.sort((p, q) => p.price - q.price)
    const pin = first ? 'pin' + first.i + '-' : ''
    const tabs = Object.keys(modes)
      .map((k) =>
        act(
          'nav:motorpool:' + pin + k,
          modes[k],
          'mp-tab' + (k === filter ? ' mp-active' : ''),
          'aria-pressed="' + (filter === k) + '"'
        )
      )
      .join('')
    const tiles = list
      .map((p) => {
        const text = show(p) ? '实测 ' + p.actual : p.checked ? '已看票' : '自报 ' + p.claim
        const pay = required(deps.Garage.quote(s, 'buy', p.id))
        const due =
          deps.Garage.model(s) === 'none' ? '' : (pay.cash > 0 ? '换回 ' : '补 ') + money(Math.abs(pay.cash))
        const path = first ? 'pair' + first.i + 'x' + p.i : p.i
        const css = 'mp-tile' + (hazard(p) ? ' mp-problem' : '') + (p.concession ? ' mp-cut' : '')
        return act(
          'nav:motorpool:' + path,
          '<span class="mp-image"><small>' +
            code(p) +
            '</small>' +
            art(p) +
            (p.concession ? '<em>降 ' + money(p.concession) + '</em>' : '') +
            '</span>' +
            '<span class="mp-caption"><b>' +
            p.name +
            '</b><small>' +
            power(p) +
            ' · ' +
            body[p.type].slice(0, 2) +
            (p.heatpump ? ' · 热泵' : '') +
            '</small>' +
            '<small>信用 ' +
            p.who.score +
            '　' +
            text +
            '</small>' +
            '<em>' +
            money(p.price) +
            (due ? '<small>' + due + '</small>' : '') +
            '</em></span>',
          css
        )
      })
      .join('')
    const lead = first
      ? '<div class="mp-pin"><span>已选 ' +
        first.name +
        '</span>' +
        act('nav:motorpool', '取消', 'mp-undo') +
        '</div>'
      : '<div class="mp-legend"><small>照片只认车型。约到现场，再查票试车。</small></div>'
    return (
      '<div class="mp"><div class="mp-top"><b>' +
      (first ? '选第二辆' : '北泽寄售场') +
      '</b><small>看车先约　' +
      list.length +
      ' 辆</small></div>' +
      deps.Garage.visit(s, ui) +
      lead +
      '<div class="mp-tabs">' +
      tabs +
      '</div>' +
      (tiles
        ? '<div class="mp-grid">' + tiles + '</div>'
        : note(filter === 'checked' ? '没有其他看过票据的车。' : '这排已经售空。')) +
      '</div>' +
      row('nav:garage', '收购与挂牌', '看现车估价、余欠与买家留言。') +
      row('nav:resale', '逛二手杂货')
    )
  }
  function view(s: State, ui: Ui, a: number | string) {
    const { row, note, label, act } = ui,
      g = s.garage
    if (g?.review && /-m[01]\d$/.test(g.review.id)) return deps.Garage.view(s, ui)
    const get = (i: number | string) => card(s, key(Number(i)))
    const pin = typeof a === 'string' && /^pin(\d{1,2})(?:-([a-z]+))?$/.exec(a)
    const pair = typeof a === 'string' && /^pair(\d{1,2})x(\d{1,2}|mine)$/.exec(a)
    if (pair) {
      const first = get(pair[1]),
        second = pair[2] === 'mine' ? mine(s) : get(pair[2])
      if (first && second && !first.sold && (!second.sold || second.id === 'mine') && first.id !== second.id)
        return compare(s, first, second, ui)
    }
    if (typeof a === 'number' || (typeof a === 'string' && /^(?:[0-9]|1[0-9])$/.test(a))) {
      const p = get(a)
      if (!p) return ''
      const own = current(s) === p.id
      const end = row('nav:motorpool', '回寄售场') + row('nav:garage', '我的车与转卖')
      const badge = bay(p, code(p) + ' ／ ' + (show(p) ? p.origin : '车型图'))
      if (p.sold) return badge + label(p.name) + note(own ? '钥匙在你手里。' : '这一辆已经过户。') + end
      const q = forecast(s, p)
      const cash = required(deps.Garage.quote(s, 'buy', p.id))
      const nav =
        '<div class="mp-nav">' +
        (mine(s) ? act('nav:motorpool:pair' + p.i + 'xmine', '和现车比', 'mp-reel') : '') +
        act('nav:motorpool:pin' + p.i, '挑另一辆比', 'mp-reel') +
        '</div>'
      const body =
        '<div class="mp"><div class="mp-picture">' +
        badge +
        title(p) +
        '</div>' +
        nav +
        powerPlan(p, q) +
        (p.checked ? '<p class="mp-story">' + p.story + '</p>' : '') +
        '<div class="mp-nudge"><span>置换试算</span><b>' +
        priceText(cash.cash) +
        '</b></div>' +
        dealer(s, p, ui) +
        winter(s, p, q) +
        trade(s, p, ui) +
        end +
        '</div>'
      return body
    }
    const first = pin && get(pin[1])
    const filter = pin ? pin[2] : a
    return yard(
      s,
      ui,
      typeof filter === 'string' && Object.hasOwn(modes, filter) ? filter : 'all',
      first && !first.sold ? first : null
    )
  }
  return Object.freeze({
    card,
    listing,
    is,
    key,
    moved,
    value,
    current,
    identity,
    inspect,
    batch,
    paintwork,
    badgeNumber,
    emblem,
    paintEmblem,
    profile,
    banner,
    description,
    confirm,
    view,
    valid,
    art,
    legacy,
    forecast,
  })
}
export type MotorpoolApi = ReturnType<typeof createMotorpool>
