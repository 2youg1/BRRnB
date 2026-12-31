import type { DockVehicle } from './dock-state'
import { H, end } from './calendar.ts'
import { reachableFlask } from './luggage.ts'
import { assertRule } from './rejection.ts'
import type { WorldState } from './state'
import type { Wardrobe } from './fabrics'
import type { PhysiologyState } from './physiology'
export type OutfitState = { until: Record<string, number>; cells: number }
type State = WorldState &
  Wardrobe & {
    physio?: PhysiologyState
    outfit?: OutfitState
    provisions?: { timers: Record<string, number> }
    pantry?: { lots: { key: string; until: number }[] }
  }
type Product = [name: string, description: string, price: number, days: number, grams: number, group: string]
type Option = { go: string; title: string; cost: number; minutes: number; reason: string; dark?: boolean }
type Actions = {
  note(s: State, title: string, text: string): void
  pay(s: State, title: string, cost: number): void
  advance(s: State, minutes: number): void
  counter(s: State, title: string, cost: number): void
}
type Cell = Pick<State['p'], 'capacity' | 'charge'>
type Dependencies = {
  Provisions: {
    has(s: State, id: string): boolean
    packed(s: State, id: string): boolean
    item(id: string): { name: string; days: number; group: string } | null
    take(s: State, id: string): boolean
  }
  Garage: { model(s: State): DockVehicle }
  Moisture: { canCharge(s: State): boolean; wipe(c: NonNullable<State['cabin']>, amount: number): void }
  Power: {
    ceiling: number
    minutes(p: Cell, watts: number, percent: number, limit: number): number
    info(p: Cell, temp: number): { locked: number }
    transfer(p: State['p'], watts: number, span: number, limit: number): number
  }
  Charging: { connected(s: State): boolean }
  W: {
    phoneTemp(s: State): number
    temperature(s: State): number
    forecast(s: State): { storm: boolean }
    power(s: State): { usable: number }
  }
  Disruption?: { grid?(s: State): { water: number } }
  Ledger: { network(s: State): { delay: number; fee: number } }
  Cargo: {
    interior(bed: State['bed'], locker: State['locker'], model: DockVehicle): { length: number; width: number }
  }
}
const cellLimit = 1000
const stock: Product[] = [
  ['保暖鞋垫', '毛毡贴底。趁干爽垫进靴子，挡一班的地凉。', 19, 0, 108, '衣着'],
  ['羊毛袜', '长筒厚袜，换下来的那双刚好挂在副驾。', 29, 0, 94, '衣着'],
  ['速干内衣', '有空换上干衣，再穿回去会干得快些。', 58, 0, 230, '衣着'],
  ['保暖护膝', '低头搬货时少一点腿脚负担。', 42, 0, 195, '衣着'],
  ['雨披', '折在塑料包里，穿上能少淋湿外套。', 25, 0, 220, '出行'],
  ['防滑冰爪', '扣在鞋外。冻天出门搬货，落脚更稳。', 39, 0, 290, '出行'],
  ['护耳帽', '绒布翻边放下来，遮住两只耳朵。', 34, 0, 150, '衣着'],
  ['针织脖套', '针脚细密，翻下来的那截正好压进衣领。', 23, 0, 125, '衣着'],
  ['棉手套', '手上少受寒。搬货防磨还得找劳保手套。', 16, 0, 122, '衣着'],
  ['防水外手套', '套在棉手套或劳保手套外，挡住雪水。', 29, 0, 148, '衣着'],
  ['暖手袋', '带隔套，装一杯保温壶里的温水。', 26, 0, 138, '出行'],
  ['便携坐垫', '车下歇一阵用，垫在冷板凳上。', 24, 0, 215, '出行'],
  ['润唇膏', '旅店柜台的小样，擦一次用完。', 4, 0, 6, '洗护'],
  ['护手霜', '单次小袋，洗完工装擦手。', 4, 0, 12, '洗护'],
  ['小牙刷', '折叠刷柄，自备旅行牙膏。', 9, 0, 24, '洗护'],
  ['旅行牙膏', '独立条装，配小牙刷用一次。', 2, 0, 5, '洗护'],
  ['便携漱口水', '独立一小杯，缺水时也能用。', 5, 0, 38, '洗护'],
  ['干洗喷雾', '试用瓶，局部清理一套工服，省下找水的工夫。', 14, 0, 108, '清洁'],
  ['旅行洗发水', '挤压小袋，要找水压够的地方用。', 6, 0, 32, '洗护'],
  ['小梳子', '放在上衣口袋。见人前整整头发。', 8, 0, 23, '洗护'],
  ['衣物除味片', '包在外套里一阵。货厢里陈年的腥气得另洗。', 5, 0, 15, '清洁'],
  ['可降解皂片', '薄薄一张，少量水也能洗手和领口。', 3, 0, 8, '清洁'],
  ['免洗消毒巾', '小包装，擦净指缝里的污迹。', 4, 0, 28, '清洁'],
  ['便携挂绳', '撑开挂衣，衣架、擦水布都能早些再用。', 13, 0, 88, '出行'],
  ['折叠衣架', '展开撑到肩线。配挂绳能多晾一件。', 16, 0, 105, '出行'],
  ['洗衣网袋', '和洗衣皂或洗衣液一起用，换洗时更省心。', 12, 0, 54, '清洁'],
  ['鞋用干燥包', '一对，吸走鞋垫里的潮气。', 6, 0, 119, '防潮'],
  ['除湿盒', '一次一盒，放在车厢内侧脚垫旁。', 15, 0, 315, '防潮'],
  ['玻璃防雾布', '清过积水再擦一遍，减轻窗边返潮。', 19, 0, 54, '防潮'],
  ['超细纤维布', '擦车窗或擦干袖子，用过记得晾。', 17, 0, 96, '清洁'],
  ['铝膜保温垫', '展开铺在寝具下，略减隔夜凉意。', 39, 0, 285, '防潮'],
  ['普通胶带', '透明薄胶带，2.4 米一小卷能补一遍内衬翘边。尾门锁扣得另修。', 6, 0, 79, '五金'],
  ['小捆扎带', '一组。固定网兜，一天后拆换。', 5, 0, 48, '工具'],
  ['车用清雪刷', '清掉车身积雪，风雪天上路省点时间。', 27, 0, 345, '工具'],
  ['铝合金铲', '折把。暴雪前清出一条出场路。', 58, 0, 810, '工具'],
  ['电池手电筒', '另配五号电池，夜班近处照明。', 28, 0, 152, '电子'],
  ['五号电池', '两节一组，够手电筒亮一个夜班。', 7, 0, 52, '电子'],
  ['备用充电线', '接便携充电宝，省下借线的 10 分钟和 ¥1。', 12, 0, 42, '电子'],
  ['便携充电宝', '空电交货，柜台可存两格。20 W，每次用一格，最多补 ' + cellLimit + ' mAh。', 89, 0, 244, '电子'],
  ['收纳网兜', '拎住一点零碎食物，配捆扎带额外加固。', 22, 0, 192, '容器'],
  ['保鲜膜', '小卷，拉开能绕干货盒一圈，沿盒口压紧。', 5, 0, 59, '容器'],
  ['保冷冰袋', '需到冷柜换冰，减缓短保食品受热损耗。', 18, 0, 240, '容器'],
  ['便携筷勺组', '扣在一起的旅行餐具，到灶台省配餐费。', 17, 0, 62, '厨具'],
  ['手动开罐器', '带转柄，吃罐头和备餐时省工夫。', 16, 0, 140, '厨具'],
]
const hardware: Product[] = [
  ['带线插排', '三位插板，自带 1.5 米软线和总开关。线收在背面，里面没有电池。', 32, 0, 385, '五金'],
  ['电工胶带', '2 米一卷的黑色窄胶带，适合整理细线。粗风管得另备支撑。', 8, 0, 52, '五金'],
  ['加厚布基胶带', '1.6 米宽面厚胶带，一卷补一遍车厢内衬，撑得比普通款久些。', 13, 0, 165, '五金'],
  ['两用螺丝刀', '换头柄，十字、一字各一头。柄尾有磁吸槽。', 14, 0, 127, '五金'],
  ['尖嘴钳', '带回弹簧的小钳子，钳口够得着窄缝里的小零件。', 19, 0, 177, '五金'],
  ['钢卷尺', '三米卷尺，背后有腰夹。先量一量床铺和货笼占了多少地方。', 12, 0, 115, '五金'],
  ['小锤', '一把短柄锤，柄尾磨出一道挂绳槽。', 16, 0, 318, '五金'],
  ['螺钉包', '每包 36 颗短螺钉，附垫片，装在分格小盒里。', 5, 0, 68, '五金'],
  ['线卡', '每包 30 枚窄线卡，卡背带小钉。只合细线的尺寸。', 6, 0, 47, '五金'],
  ['金属管箍', '一对带软垫的金属箍，箍口比线卡宽。', 9, 0, 118, '五金'],
  ['管托架', '一副折边托架，托住垂下来的重管。管箍另售。', 17, 0, 262, '五金'],
]
const ids = new Set([...stock.map((_, i) => 'd' + (45 + i)), ...hardware.map((_, i) => 'd' + (91 + i))])
const validId = (id: string) => ids.has(id)
const single = new Set(
  'd57 d58 d60 d61 d62 d63 d65 d66 d67 d71 d72 d76 d77 d81 d85 d92 d93 d98 d99 d100 d101'.split(' ')
)
const unique = (id: string) => validId(id) && !single.has(id)
export function createOutfit(deps: Dependencies) {
  const owned = (s: State, id: string) => deps.Provisions.has(s, id)
  const vehicle = (s: State) => deps.Garage.model(s) !== 'none'
  const live = (s: State, id: string) => (s.outfit?.until[id] ?? 0) > s.t
  const neutral = Object.freeze({
    warm: 0,
    gloves: false,
    rain: 1,
    drying: 1,
    knee: 1,
    light: 1,
    glass: 1,
    trim: 1,
    pad: 0,
    ice: 1,
    wrap: 1,
    capacity: 0,
    snow: 0,
  })
  function effects(s: State) {
    const net = !!s.provisions?.goods?.d84
    if (!s.outfit && !net) return neutral
    const has = (id: string) => live(s, id)
    const van = vehicle(s)
    const gloves = has('d53')
    const warm =
      Number(has('d45')) * 0.55 +
      Number(has('d46')) * 0.7 +
      Number(has('d51')) * 0.85 +
      Number(has('d52') && !s.items.scarf) * 0.75 +
      Number(has('d55')) * 0.65
    return {
      warm: Math.min(2.5, warm),
      gloves,
      rain: (has('d49') ? 0.46 : 1) * (has('d54') ? 0.83 : 1),
      drying: has('d47') ? 1.42 : 1,
      knee: (has('d48') ? 0.92 : 1) * (has('d50') ? 0.95 : 1),
      light: has('d80') ? 0.91 : 1,
      glass: van && has('d73') ? 0.7 : 1,
      trim: van ? Math.min(has('d72') ? 0.56 : 1, has('d76') || has('d93') ? 0.78 : 1) : 1,
      pad: Number(van && has('d75') && ['bag', 'mat', 'flat'].includes(s.bed)),
      ice: has('d86') ? 0.45 : 1,
      wrap: has('d85') ? 0.58 : 1,
      capacity: net ? (has('d77') ? 850 : 550) : 0,
      snow: van ? Number(has('d78')) * 3 + Number(has('d79')) * 6 : 0,
    }
  }

  const gear: Record<string, [string, number, number, string]> = {
    d45: ['垫进靴底', 4, 12, '脚下的铁板没那么凉了。'],
    d46: ['换上羊毛袜', 6, 10, '袜筒拉高，裤腿塞进袜口。'],
    d47: ['换上内衣', 8, 12, '袖口的湿气散得快些。'],
    d48: ['扣上护膝', 3, 8, '试着蹲了两下，松紧刚好。'],
    d49: ['套上雨披', 3, 6, '风吹得下摆一拍一拍的。'],
    d50: ['扣好冰爪', 5, 6, '踩在薄冰上，落脚稳一些。'],
    d51: ['放下帽耳', 2, 10, '远处的汽笛也跟着低了一截。'],
    d52: ['围好脖套', 2, 10, '风吹不到后颈了。'],
    d53: ['戴棉手套', 3, 8, '手背暖和了，掌心却没有防磨垫。'],
    d54: ['套上防水层', 2, 6, '袖口套在手套外面，少进些雪水。'],
    d55: ['装一杯壶里的温水', 4, 2, '隔着绒套，掌心先觉出一点热。'],
    d56: ['找张长椅坐一会儿', 18, 4, '长椅只空着一截，垫子折起来还能坐。'],
    d68: ['系绳晾挂', 6, 10, '挂绳绷紧了，湿布能摊开了。'],
    d69: ['撑开衣服晾一阵', 20, 4, '肩线撑开，袖口也翻了出来。'],
    d72: ['在脚垫旁拆封', 3, 24, '把盒盖拉开一格，露出一层吸湿珠。'],
    d73: ['擦一遍玻璃', 7, 8, '窗沿那圈水珠不容易往下淌了。'],
    d75: ['垫到铺盖底下', 6, 12, '垫子摊平，翻身时窸窸窣窣地响。'],
    d76: ['补车厢内衬边', 9, 24, '接缝压住了。尾门锁扣得另修。'],
    d78: ['扫净车顶积雪', 8, 8, '车头和车顶的雪扫干净了。'],
    d79: ['铲开车位前的积雪', 13, 8, '车场出口铲出两道轮印。'],
    d85: ['裹紧干货盒', 4, 18, '薄膜绷紧了，盒盖上的日期还看得清。'],
    d93: ['用布基胶带补内衬', 9, 48, '重新压过内衬。拇指摸得到底下那层粗布。'],
  }
  const care: Record<string, [string, number, number, number]> = {
    d57: ['擦润唇膏', 2, 0, 7],
    d58: ['抹护手霜', 3, 0, 10],
    d61: ['漱口', 3, 2, 3],
    d62: ['清理工服', 16, 17, 0],
    d63: ['借水池洗头', 18, 13, 5],
    d64: ['梳好头发', 4, 2, 1],
    d65: ['收好衣物除味', 10, 6, 0],
    d66: ['洗手和领口', 7, 7, 2],
    d67: ['擦净指缝', 4, 4, 3],
    d70: ['网袋装衣手洗', 27, 30, 3],
    d71: ['擦干靴里鞋面', 7, 0, 0],
  }
  const vehicleOnly = ['d72', 'd73', 'd75', 'd76', 'd78', 'd79', 'd93', 'd96']
  const timers: Record<string, number> = {
    ...Object.fromEntries(Object.entries(gear).map(([id, v]) => [id, v[2]])),
    d59: 6,
    d61: 4,
    d64: 8,
    d65: 6,
    d70: 6,
    d71: 4,
    d74: 4,
    d77: 24,
    d80: 8,
    d86: 8,
  }
  const busy = (s: State) => s.shift || s.bench || s.journey
  const inUse: Record<string, string> = {
    d45: '鞋垫还在靴子里。',
    d46: '羊毛袜还穿着。',
    d47: '速干内衣还穿着。',
    d48: '护膝还扣着。',
    d49: '雨披还披着。',
    d50: '冰爪还扣在鞋底。',
    d51: '帽耳还放着。',
    d52: '脖套还围着。',
    d53: '棉手套还戴着。',
    d54: '防水层还套在外面。',
    d55: '暖手袋摸着还有温度。',
    d68: '挂绳还绷着。',
    d69: '衣服还晾在架上。',
    d72: '脚垫旁的盒子已经拆封。',
    d73: '玻璃刚擦过。',
    d74: '布还湿着。',
    d75: '垫子还铺在底下。',
    d76: '胶带还粘得牢。',
    d77: '网兜还扎得很紧。',
    d78: '车顶刚扫过。',
    d79: '车位前刚铲过雪。',
    d80: '手电筒还亮着。',
    d85: '干货盒已经裹好了。',
    d86: '冰袋摸着还凉。',
    d93: '布基胶带还粘得牢。',
  }
  const activeReason = (s: State, id: string) => (live(s, id) ? inUse[id] || '刚用过，先歇一会儿。' : '')
  const grid = (s: State) => deps.Disruption?.grid?.(s) || { water: 1 }
  const warmFlask = (s: State) => s.flask && reachableFlask(s)?.sips && s.t - s.flask.filled < 6 * H
  const towel = (s: State) => (s.cabin?.water ?? 0) >= 1 || (s.cabin?.trim ?? 0) >= 1
  const wet = (s: State) => (s.physio?.wet || 0) > 1
  function chargeMinutes(s: State, dark = false) {
    if (!dark) return deps.Power.minutes(s.p, deps.Power.ceiling, 100, cellLimit)
    const capacity = s.p.capacity
    const locked = deps.Power.info({ capacity, charge: capacity }, deps.W.phoneTemp(s)).locked
    const charge = Math.min(locked, Math.max(0, capacity - cellLimit))
    return deps.Power.minutes({ capacity, charge }, deps.Power.ceiling, 100, cellLimit)
  }
  const full = (s: State) => s.p.charge >= s.p.capacity
  const blockCharge = (s: State) =>
    !deps.Moisture.canCharge(s) ? '手机接口有水滴警示。' : full(s) ? '手机已满电。' : ''
  const water = (s: State) => grid(s).water < 0.55
  const usePair = (id: string, other: string, main: string) => id === other || id === main
  const pair = (s: State, a: string, b: string) =>
    !owned(s, a)
      ? '还缺' + (deps.Provisions.item(a)?.name ?? a) + '。'
      : !owned(s, b)
        ? '还缺' + (deps.Provisions.item(b)?.name ?? b) + '。'
        : ''
  function gearReason(s: State, id: string) {
    switch (id) {
      case 'd45':
        return (s.physio?.wet ?? 0) >= 40 ? '先换下湿袜子。' : ''
      case 'd50':
        return deps.W.temperature(s) > 1 ? '天暖，鞋底用不上冰爪。' : ''
      case 'd52':
        return s.items.scarf ? '已经围着围巾。' : ''
      case 'd53':
        return s.items.gloves ? '劳保手套已经戴着了。' : ''
      case 'd54':
        return !s.items.gloves && !live(s, 'd53') ? '先戴棉手套或劳保手套。' : ''
      case 'd55':
        return !warmFlask(s) ? '保温壶里没有温水。' : ''
      case 'd69':
        return !wet(s) && !Object.values(s.rack || {}).some((v) => v > 0) ? '衣服还干爽。' : ''
      case 'd73':
        return (s.cabin?.water || 0) > 35 ? '先擦净窗槽。' : ''
      case 'd75':
        return !['mat', 'bag', 'flat'].includes(s.bed) ? '先把寝具铺开。' : ''
      case 'd76':
      case 'd93':
        return activeReason(s, id === 'd76' ? 'd93' : 'd76')
      case 'd78':
      case 'd79':
        return !deps.W.forecast(s).storm ? '路面还不用清雪。' : ''
      case 'd85':
        return !s.pantry?.lots.some((l) => l.until > s.t && (deps.Provisions.item(l.key)?.days ?? 0) > 3)
          ? '食袋里没有长保干货。'
          : deps.Provisions.packed(s, 'd29')
            ? '干货盒里已经放了干燥剂。'
            : ''
      default:
        return ''
    }
  }
  function options(s: State, id: string, display: boolean) {
    if (!validId(id) || !owned(s, id)) return []
    const out: Option[] = []
    const stop = busy(s) ? '先把手上的事做完。' : vehicleOnly.includes(id) && !vehicle(s) ? '车不在这里。' : ''
    const add = (key: string, title: string, minutes: number, reason = '', cost = 0) =>
      out.push({ go: 'ration:' + id + ':' + key, title, minutes, reason: stop || reason, cost })
    const nav = (to: string, title: string) =>
      out.push({ go: 'nav:' + to, title, reason: stop, cost: 0, minutes: 0 })
    if (gear[id]) {
      const [title, min] = gear[id]
      add('wear', title, min, activeReason(s, id) || gearReason(s, id))
      if (id === 'd73' && (s.cabin?.water ?? 0) > 35) nav('cabin', '先擦净窗槽')
      if (id === 'd75' && !['mat', 'bag', 'flat'].includes(s.bed)) nav('cargo', '先铺床')
    } else if (care[id]) {
      const [title, min] = care[id]
      const soap = id === 'd70'
      const slow = ['d63', 'd66', 'd70'].includes(id) && grid(s).water < 0.7
      const reason =
        activeReason(s, id) ||
        (soap && !owned(s, 'd26') && !owned(s, 'd09')
          ? '需要洗衣液或洗衣皂。'
          : (soap || id === 'd63') && water(s)
            ? '水压不足。'
            : id === 'd71' && !wet(s)
              ? '鞋袜还干着。'
              : '')
      add(
        'care',
        title + (soap ? (owned(s, 'd26') ? ' · 洗衣液' : ' · 洗衣皂') : ''),
        min + (slow ? 8 : 0),
        reason
      )
    } else if (usePair(id, 'd59', 'd60')) {
      add(
        'brush',
        '刷牙 · 用一条牙膏',
        6,
        activeReason(s, 'd59') ||
          pair(s, 'd59', 'd60') ||
          (water(s) && !reachableFlask(s)?.sips ? '水压低，壶里也没水。' : '')
      )
    } else if (id === 'd74') {
      add(
        'pane',
        '擦净窗槽',
        5,
        activeReason(s, id) || (!vehicle(s) ? '车不在这里。' : !towel(s) ? '没有积水。' : '')
      )
      add('cloth', '擦干袖子', 5, activeReason(s, id) || (!wet(s) ? '衣服还干爽。' : ''))
    } else if (id === 'd77' || id === 'd84') {
      add('tie', '固定网兜 · 加挂 300 克', 5, activeReason(s, 'd77') || pair(s, 'd84', 'd77'))
    } else if (usePair(id, 'd80', 'd81')) {
      add('lamp', '给手电筒装电池', 3, activeReason(s, 'd80') || pair(s, 'd80', 'd81'))
    } else if (usePair(id, 'd82', 'd83')) {
      const units = s.outfit?.cells || 0
      const noBank = !owned(s, 'd83') ? '还缺便携充电宝。' : ''
      const cable = owned(s, 'd82')
      const net = deps.Ledger.network(s)
      const dark = display && !deps.W.power(s).usable
      const extra = cable ? 0 : 10
      const plug = chargeMinutes(s, dark) + extra
      const refill = 20 * (2 - units) + net.delay
      const busyPort = deps.Charging.connected(s) ? '先拔掉共享充电宝。' : ''
      const late = (minutes: number) => (s.t + minutes * 60 >= end ? '入春前来不及了。' : '')
      add(
        'plug',
        (cable ? '接线' : '借线') + '用 1 格 · 余 ' + units + ' 格 · ' + deps.Power.ceiling + ' W',
        plug,
        noBank || busyPort || (!units ? '充电宝没有存电。' : blockCharge(s)) || late(dark ? extra + 1 : plug),
        cable ? 0 : 1
      )
      if (dark) out[out.length - 1].dark = true
      add(
        'store',
        '给充电宝存电 · ' + units + ' / 2 格',
        refill,
        noBank || (units >= 2 ? '充电宝已满。' : late(refill)),
        3 * (2 - units) + net.fee
      )
      if (!deps.Moisture.canCharge(s)) nav('cabin', '先晾手机')
    } else if (id === 'd86') {
      const q = deps.Ledger.network(s)
      add('ice', '冷柜换冰', 8 + q.delay, activeReason(s, id), 3 + q.fee)
    } else if (id === 'd87' || id === 'd88') nav('kitchen', id === 'd87' ? '带餐具去开伙' : '带开罐器去开伙')
    else if (id === 'd96') {
      const { length, width } = deps.Cargo.interior(s.bed, s.locker, deps.Garage.model(s))
      nav('cargo', length ? '看货位 · ' + length * 20 + ' × ' + width * 20 + ' 厘米' : '看货位')
    } else if (['d91', 'd92', 'd99'].includes(id)) nav('battery', '查看自备电源')
    else if (deps.Provisions.item(id)?.group === '五金' && vehicle(s)) nav('retrofit', '查看驻车改造')
    return out
  }
  function charge(s: State, out: Option, plug: boolean, api: Actions) {
    const span = plug ? chargeMinutes(s) : 0
    const start = s.t
    if (out.cost) api.pay(s, plug ? '借充电线' : '便携充电宝 · 存电', out.cost)
    api.advance(s, out.minutes)
    if (s.failure || s.mode === 'end' || s.t < start + out.minutes * 60) return
    if (!plug) {
      const p: OutfitState = (s.outfit ??= { until: {}, cells: 0 })
      p.cells = 2
      api.note(s, '便携充电宝', '两格灯都亮了。')
      return
    }
    if (!deps.Moisture.canCharge(s)) {
      api.note(s, '便携充电宝', '接口自检中断，拔了线。')
      return
    }
    assertRule(s.outfit, '充电宝没有存电。')
    const amount = deps.Power.transfer(s.p, deps.Power.ceiling, span, cellLimit)
    if (amount > 0) s.outfit.cells--
    api.note(s, '便携充电宝', '充入 ' + Math.round(amount) + ' mAh，还剩 ' + s.outfit.cells + ' 格。')
  }
  function manual(s: State, id: string, key: string, api: Actions) {
    const out = options(s, id, false).find((v) => v.go === 'ration:' + id + ':' + key)
    assertRule(out && !out.reason, out?.reason || '找不到这件用品。')
    if (key === 'plug' || key === 'store') return charge(s, out, key === 'plug', api)
    const k = key === 'brush' ? 'd59' : key === 'lamp' ? 'd80' : key === 'tie' ? 'd77' : id
    const consume =
      key === 'brush'
        ? 'd60'
        : key === 'lamp'
          ? 'd81'
          : key === 'tie'
            ? 'd77'
            : id === 'd70'
              ? owned(s, 'd26')
                ? 'd26'
                : 'd09'
              : single.has(id)
                ? id
                : ''
    if (out.cost) api.counter(s, out.title, out.cost)
    if (consume) assertRule(deps.Provisions.take(s, consume), '已经用完。')
    if (id === 'd55' || (key === 'brush' && water(s))) {
      assertRule(s.flask, '保温壶里没有温水。')
      s.flask.sips--
    }
    api.advance(s, out.minutes)
    if (s.mode === 'end') return
    const p: OutfitState = (s.outfit ??= { until: {}, cells: 0 })
    if (timers[k]) p.until[k] = s.t + timers[k] * H
    const skin = (soil: number, irritation: number) => {
      const a = (s.access ??= { soil: 0 })
      a.soil = Math.max(0, a.soil - soil)
      if (s.physio) s.physio.grit = Math.max(0, s.physio.grit - irritation)
    }
    const dry = (amount: number) => {
      if (s.physio) s.physio.wet = Math.max(0, s.physio.wet - amount)
    }
    if (care[k]) {
      skin(care[k][2], care[k][3])
      if (k === 'd70' && s.physio) s.physio.wet = Math.min(100, s.physio.wet + 15)
      if (k === 'd71') dry(13)
    }
    if (k === 'd46') dry(12)
    if (k === 'd47') dry(10)
    if (k === 'd56' && s.physio) s.physio.stiff = Math.max(0, s.physio.stiff - 6)
    if (k === 'd59') skin(3, 6)
    if (k === 'd68' && s.provisions) {
      for (const id of ['d07', 'd12', 'd24', 'd38', 'd40']) {
        const t = s.provisions.timers[id]
        if (t > s.t) s.provisions.timers[id] = Math.max(s.t, t - 2 * H)
      }
      if (live(s, 'd74')) p.until.d74 = Math.max(s.t, p.until.d74 - 2 * H)
    }
    if (k === 'd69') {
      const both = live(s, 'd68')
      const first = wet(s)
      dry(both ? 19 : 11)
      if (both || !first) {
        const rack = s.rack ?? {}
        const id = Object.keys(rack).sort((a, b) => rack[b] - rack[a])[0]
        if (id) rack[id] = Math.max(0, rack[id] - 18)
      }
    }
    if (k === 'd74') {
      if (key === 'cloth') dry(14)
      else if (s.cabin) {
        deps.Moisture.wipe(s.cabin, 84)
        s.cabin.trim = Math.max(0, s.cabin.trim - 9)
      }
    }
    api.note(s, deps.Provisions.item(id)?.name ?? out.title, gear[k]?.[3] || out.title + '。')
  }
  function remove(s: State, id: string) {
    if (!s.outfit || !unique(id)) return
    delete s.outfit.until[id]
    if (id === 'd83') s.outfit.cells = 0
  }
  function valid(s: State) {
    const p = s.outfit
    if (p === undefined) return true
    if (
      !p ||
      typeof p !== 'object' ||
      Array.isArray(p) ||
      !p.until ||
      typeof p.until !== 'object' ||
      Array.isArray(p.until)
    )
      return false
    if (!Number.isInteger(p.cells) || p.cells < 0 || p.cells > 2 || (p.cells && !owned(s, 'd83'))) return false
    for (const [id, t] of Object.entries(p.until)) {
      if (
        !validId(id) ||
        !Object.hasOwn(timers, id) ||
        !Number.isInteger(t) ||
        t < 0 ||
        t > s.t + timers[id] * H ||
        (unique(id) && !owned(s, id))
      )
        return false
    }
    return true
  }
  return Object.freeze({
    stock,
    hardware,
    effects,
    remove,
    valid,
    unique,
    includes: validId,
    actions: (s: State, id: string) => options(s, id, true),
    act: manual,
  })
}
export type OutfitApi = ReturnType<typeof createOutfit>
