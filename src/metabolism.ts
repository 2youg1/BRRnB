import { H, D } from './calendar.ts'
import { reject } from './rejection.ts'
import type { WorldState, SeedApi } from './state'
import type { ConditioningState, ConditioningApi } from './conditioning'
import { Hydration, type HydrationState } from './hydration.ts'
import { BodyMass } from './body-mass.ts'
import { Minerals, type MineralState } from './minerals.ts'
import type { HabitsState } from './habits'
import { pack, type Nutrients } from './nutrition.ts'
type State = WorldState & {
  metabolism?: MetabolismState
  conditioning?: ConditioningState
  hydration?: HydrationState
  habits?: HabitsState
  physio?: { wet: number; reserve: number; debt: number }
  frost?: { load: number }
  thirst?: number
  walking?: string
  reading?: boolean
  parked?: boolean
  freezing?: boolean
  barShift?: { phase?: string; id?: string }
}
type Food = {
  name?: string
  id?: string
  kind?: string
  group?: string
  spicy?: number
  flavor?: string
  detail?: string
  taste?: number
  caffeine?: number
  hot?: boolean
  cocktail?: boolean
  remainder?: boolean
  grams?: number
  water?: number
  alcohol?: number
  nutrients: Nutrients
}
type Drink = Food & { alcohol: number; grams: number }
const isDrink = (entry: Food | null): entry is Drink => !!entry?.alcohol && entry.grams !== undefined
type Portion = { entry?: Food | null; side?: boolean; pulp?: number }
type Events = { note?(s: State, title: string, text: string): void }
type Cost = { busy: boolean; base: number; cold: number }
type Dependencies = {
  seedAt: SeedApi['at']
  Conditioning: ConditioningApi
  Palate: {
    suggestion: (s: State) => string
    level(s: State): number
    valid(s: State): boolean
    taste(s: State, label: string, entry: Food | undefined, n: Nutrients): { loss: number; used: boolean }
  }
  Habits: {
    warmth(s: State): number
    drink(s: State, entry: Drink, taste: number): void
  }
  Provisions?: {
    find(name: string): { nutrients?: Nutrients | null } | null
    powderWater(entry: Food): number
    plainWater(entry: Food): boolean
  }
}
type Daily = ReturnType<typeof daily>
export type MetabolismState = ReturnType<typeof initial> & {
  minerals?: MineralState
  arriving?: number
  hungerHours?: number
  balance?: number
  demand?: number
  leanDelta?: number
  usualDelta?: number
  waterAt?: number
  waterMl?: number
  repeat?: unknown
  flavor?: unknown
}
const flaskWater = 275,
  waterCup = 250,
  maxDose = 120
const clamp = (x: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x))

const filling = (kcal: number, carbs: number) => kcal >= 350 && (carbs >= 30 || kcal >= 455)
const regular: Record<string, Parameters<typeof pack>> = {
  炒面: [3, 91, 21, 25, 5, 9, 1340, 0.69, 0, 221, 0, 6, 6, 490, 3.2, 0.3],
  红豆面包: [1, 59, 8, 10, 3, 0, 280, 0.91, 0, 37, 0, 16, 3, 180, 2.0, 0],
  热汤面: [1, 109, 18, 13, 3, 2, 1470, 0.81, 0, 268, 0, 2, 3, 365, 2.3, 0],
  鱼丸汤面: [3, 94, 27, 16, 4, 4, 1670, 0.76, 0, 270, 0, 3, 4, 510, 2.8, 0.3],
  便当: [3, 101, 25, 20, 5, 2, 968, 0.72, 0, 248, 0, 6, 5, 640, 3.1, 0.4],
  白菜炖肉: [6, 46, 31, 32, 6, 30, 1170, 0.48, 0, 278, 0, 3, 11, 785, 3.3, 0.4],
  鲅鱼水饺: [3, 95, 33, 21, 4, 3, 1140, 0.73, 0, 243, 0, 1, 5, 510, 2.5, 0.3],
  打卤面: [1, 114, 18, 17, 4, 5, 1630, 0.82, 0, 236, 0, 3, 5, 390, 2.5, 0.1],
  烧味饭: [3, 100, 34, 35, 3, 3, 1520, 0.76, 0, 218, 0, 11, 12, 550, 3.2, 0.5],
  站台盒饭: [7, 94, 27, 23, 5, 18, 1090, 0.74, 0, 241, 0, 6, 5, 615, 3.4, 0.4],
  砂锅豆腐: [2, 52, 32, 24, 5, 7, 1250, 0.53, 0, 272, 0, 4, 5, 580, 4.6, 0],
  牛肉烩饭: [3, 102, 34, 25, 4, 11, 1080, 0.71, 0, 221, 0, 5, 9, 675, 4.1, 1.0],
  紫菜虾仁馄饨: [7, 81, 26, 16, 6, 16, 1350, 0.69, 0, 269, 0, 3, 5, 490, 2.7, 0.2],
  鸡蛋盖饭: [3, 107, 22, 19, 2, 3, 840, 0.8, 0, 244, 0, 3, 5, 435, 2.8, 0],
  土豆排骨饭: [3, 114, 29, 24, 5, 13, 1120, 0.82, 0, 223, 0, 7, 8, 865, 3.4, 0.5],
  咖喱鸡排饭: [3, 116, 30, 30, 4, 7, 1280, 0.78, 0, 208, 0, 7, 9, 725, 2.9, 0.3],
  双拼饭: [3, 104, 34, 36, 3, 3, 1480, 0.77, 0, 209, 0, 10, 11, 590, 3.5, 0.6],
  杂鱼豆腐锅: [2, 38, 41, 23, 4, 8, 1270, 0.56, 0, 293, 0, 3, 5, 675, 3.9, 0.4],
  萝卜牛腩与杂粮饭: [7, 99, 32, 24, 9, 20, 1070, 0.6, 0, 226, 0, 5, 7, 860, 4.9, 1.1],
  末班鸡蛋炒饭: [3, 110, 23, 26, 3, 4, 1150, 0.79, 0, 194, 0, 2, 6, 440, 2.9, 0],
  白菜炖粉条和花卷: [5, 112, 16, 15, 7, 20, 1280, 0.8, 0, 227, 0, 3, 4, 610, 3.1, 0],
  鱼片粥和煎饺: [3, 100, 27, 20, 3, 2, 1470, 0.84, 0, 251, 0, 2, 6, 430, 2.4, 0.2],
  蒸蛋与茄子饭: [7, 93, 24, 20, 6, 13, 990, 0.76, 0, 257, 0, 5, 4, 610, 2.8, 0],
  土豆烧鸡和紫米饭: [3, 105, 31, 22, 6, 13, 1110, 0.63, 0, 229, 0, 4, 6, 795, 3.1, 0.4],
  咖喱土豆盖饭: [1, 111, 12, 17, 5, 9, 1060, 0.85, 0, 236, 0, 6, 5, 825, 2.5, 0],
  锅贴豆腐汤: [3, 82, 31, 26, 4, 2, 1530, 0.71, 0, 257, 0, 3, 8, 505, 3.6, 0.3],
  杂粮饭配卤鸡: [3, 97, 34, 27, 7, 6, 1300, 0.66, 0, 236, 0, 6, 7, 670, 4.0, 0.4],
  菌菇砂锅: [4, 58, 21, 21, 9, 16, 1260, 0.54, 0, 298, 0, 2, 4, 760, 3.5, 0],
  番茄牛肉饭: [7, 95, 31, 21, 5, 23, 880, 0.73, 0, 244, 0, 8, 7, 750, 4.4, 1.1],
  辣白菜煎饼: [5, 89, 17, 28, 6, 12, 1630, 0.68, 0, 180, 0, 5, 6, 585, 3.5, 0.3],
  青椒肉丝饭: [7, 94, 31, 23, 6, 34, 1050, 0.74, 0, 242, 0, 4, 7, 710, 3.4, 0.4],
  海带炖肉: [6, 52, 33, 32, 7, 11, 1270, 0.51, 0, 273, 0, 3, 10, 655, 3.2, 0.4],
  蒸鱼配蔬菜: [6, 43, 39, 22, 8, 46, 960, 0.49, 0, 272, 0, 3, 4, 790, 3.0, 0.2],
  豆腐鸡蛋饭: [3, 95, 30, 23, 5, 4, 920, 0.74, 0, 243, 0, 3, 5, 510, 3.8, 0],
  酸菜白肉: [6, 38, 27, 39, 6, 10, 1640, 0.5, 0, 280, 0, 2, 15, 635, 2.8, 0.4],
  鸡肉焗饭: [3, 98, 36, 31, 3, 4, 1060, 0.73, 0, 221, 0, 5, 13, 640, 3.2, 0.4],
  三色盖饭: [7, 95, 29, 23, 6, 23, 910, 0.71, 0, 255, 0, 3, 5, 725, 3.9, 0.3],
  鸡蛋焖饭: [3, 98, 29, 24, 3, 3, 1030, 0.78, 0, 240, 0, 4, 6, 465, 3.1, 0],
  海带豆干烩饭: [7, 96, 26, 19, 8, 14, 1320, 0.68, 0, 245, 0, 4, 5, 605, 4.8, 0],
  萝卜蛋花汤: [6, 22, 15, 12, 5, 22, 1040, 0.54, 0, 318, 0, 1, 3, 615, 2.4, 0],
  双蛋煎饭: [3, 100, 32, 29, 3, 1, 1260, 0.77, 0, 220, 0, 2, 7, 420, 3.1, 0],
  海带萝卜汤: [4, 20, 6, 4, 6, 19, 1230, 0.5, 0, 332, 0, 2, 1, 610, 1.6, 0],
  苹果杂粮粥: [5, 83, 12, 5, 8, 9, 235, 0.72, 0, 291, 0, 4, 1, 440, 2.8, 0],
  海带萝卜拌菜: [4, 9, 3, 4, 5, 14, 540, 0.45, 0, 104, 0, 2, 1, 310, 1.2, 0],
  茶叶蛋: [2, 1, 7, 5, 0, 0, 246, 0.2, 0, 42, 0, 0, 2, 75, 1.0, 0],
  小苹果: [4, 21, 1, 0, 4, 8, 2, 0.48, 0, 144, 0, 0, 0, 170, 0.2, 0],
  热苹果水: [0, 6, 0, 0, 0, 2, 0, 0.67, 0, flaskWater, 0, 4, 0, 26, 0.0, 0],
}
const profiles = Object.fromEntries(Object.entries(regular).map(([name, data]) => [name, pack(...data)]))
const sequence = (s: Pick<State, 't'>) => Math.min(100, Math.floor(s.t / D) + 1)
const burnFields = [
  'kcal',
  'burn',
  'protein',
  'fat',
  'carbs',
  'fiber',
  'vitamin',
  'salt',
  'potassium',
  'iron',
  'freeSugar',
  'saturatedFat',
  'water',
  'taste',
  'tasted',
  'meals',
  'portions',
] as const
const daily = (day: number) => ({
  day,
  kcal: 0,
  burn: 0,
  protein: 0,
  fat: 0,
  carbs: 0,
  fiber: 0,
  vitamin: 0,
  salt: 0,
  potassium: 0,
  iron: 0,
  freeSugar: 0,
  saturatedFat: 0,
  water: 0,
  taste: 0,
  tasted: 0,
  meals: 0,
  portions: 0,
  labels: [] as string[],
})
const track = ['protein', 'fat', 'fiber', 'vitamin', 'salt', 'freeSugar', 'saturatedFat'] as const
const trends = {
  freeSugar: 30,
  saturatedFat: 17,
  kcalTrend: 2110,
  proteinDebt: 0,
  depletion: 0,
  quick: 0,
  lasting: 0,
}
const initial = (t: number) => ({
  ...trends,
  at: t,
  bank: 3350,
  glycogen: 282,
  pending: 0,
  stomach: 0,
  swift: 0,
  slow: 0,
  wave: 0,
  tail: 0,
  protein: 68,
  fat: 62,
  fiber: 21,
  vitamin: 64,
  salt: 2180,
  store: 850,
  gas: 0,
  odor: 0,
  stool: 0,
  delta: 0,
  crampAt: 0,
  crampEnd: 0,
  queued: 0,
  spice: 0,
  spiceHeat: 0,
  mild: 0,
  dose: 0,
  drinkAt: 0,
  ban: 0,
  coffee: 0,
  portion: 0,
  carbs: 0,
  since: t,
  serial: 0,
  served: 0,
  pleasantAt: 0,
  days: [] as Daily[],
  frames: [] as string[],
  frameAt: -1,
  warning: 0,
})
const view = (s: State): MetabolismState => s.metabolism || initial(s.t)
function ensure(s: State, t = s.t) {
  const p: MetabolismState = (s.metabolism ||= initial(t))
  if (p.kcalTrend === undefined) {
    for (const key of Object.keys(trends) as (keyof typeof trends)[]) p[key] ??= trends[key]
    for (const row of p.days) {
      row.freeSugar ??= 0
      row.saturatedFat ??= 0
      row.tasted ??= row.portions
    }
    delete p.repeat
    delete p.flavor
  }
  if (p.days.length && p.days.at(-1)?.tasted === undefined) for (const row of p.days) row.tasted ??= row.portions
  return p
}
function ledger(p: MetabolismState, t: number) {
  const d = sequence({ t })
  if (p.days.at(-1)?.day !== d) {
    p.days = p.days.filter((r) => r.day > d - 7)
    p.days.push(daily(d))
  }
  return p.days[p.days.length - 1]
}
const chart = (s: State) => {
  const d = sequence(s)
  return (s.metabolism?.days || [])
    .filter((r) => r.day > d - 7)
    .map((r) => {
      const obj = { ...daily(r.day), labels: r.labels.slice() }
      for (const k of burnFields) {
        if ((k === 'iron' || k === 'potassium') && r[k] === undefined) {
          Reflect.deleteProperty(obj, k)
          continue
        }
        obj[k] = Math.round(
          k === 'taste'
            ? r.taste / Math.max(1, r.tasted ?? r.portions)
            : k === 'tasted'
              ? (r.tasted ?? r.portions)
              : (r[k] ?? 0)
        )
      }
      if (r.iron !== undefined) obj.iron = Math.round(r.iron * 10) / 10
      return obj
    })
}
const burden = (p: MetabolismState) => clamp((p.stomach - 680) / 550)
const excess = (x: number, ok: number, hard: number) => clamp((x - ok) / (hard - ok))
const deficit = (x: number, ok: number, min: number) => clamp((ok - x) / (ok - min))
const share = (p: MetabolismState, k: 'freeSugar' | 'saturatedFat') =>
  (100 * (p[k] || 0) * (k === 'freeSugar' ? 4 : 9)) / Math.max(1200, p.kcalTrend || 0)
const satiety = (s: State) => {
  const p = s.metabolism
  const bulk = clamp(((p?.stomach ?? 0) + Hydration.fullness(s)) / 405)
  const nutrients = (p?.quick ?? 0) + (p?.lasting ?? 0)
  return clamp(0.6 * bulk + 0.56 * -Math.expm1(-nutrients / 400))
}
const hungerHours = (s: State) => Math.max(0, (s.t - (s.lastMeal ?? s.t)) / H) + (s.metabolism?.hungerHours ?? 0)
const appetite = (s: State) => {
  const p = s.metabolism
  if (!p) return 0
  const drive = BodyMass.drive(p)
  const need = clamp((hungerHours(s) - 2) / 4 + drive)
  return clamp(need * (1 - satiety(s)) * (0.73 + 0.27 * deficit(sugar(p), 0, -12) + drive * 0.55))
}
function hunger(s: State) {
  const p = s.metabolism
  if (!p) return
  const available = p.bank + p.pending * 0.82
  const hungry = deficit(available, 310, -2350)
  const severe = deficit(p.kcalTrend, 1380, 540)
  const wasted = deficit(p.delta, -3.9, -8.4)
  const rate = hungry * Math.max(severe, 0.76 * wasted) + 0.32 * wasted * deficit(p.kcalTrend, 1610, 940)
  const relief = rate > 0 ? 0 : clamp(0.24 + available / 1090, 0.23, 1.85)
  s.empty = clamp((s.empty || 0) + rate - relief, 0, 49)
}
const ranges = (p: MetabolismState) => {
  const thin = deficit(p.bank + p.pending * 0.82, 1430, -1400)
  const fuel = deficit(p.glycogen, 124, 12)
  const protein = deficit(p.protein, 54, 21)
  const fat = deficit(p.fat, 38, 9)
  const rough = deficit(p.fiber, 19, 5)
  const trace = deficit(p.store, 420, 60)
  const pressure = excess(p.salt, 2140, 5200)
  const sweet = excess(share(p, 'freeSugar'), 9, 24)
  const rich = excess(share(p, 'saturatedFat'), 9, 21)
  const depletion = p.depletion || 0
  const proteinDebt = p.proteinDebt || 0
  const load = excess(BodyMass.fat(p), 2.4, 10)
  return { thin, fuel, protein, fat, rough, trace, pressure, load, sweet, rich, depletion, proteinDebt }
}
const active = (p: MetabolismState, t: number) => t >= p.crampAt && t < p.crampEnd
const intoxicated = (s: State) => (s.metabolism?.dose ?? 0) > 0
const locked = (s: State) =>
  intoxicated(s) ||
  (s.metabolism?.ban ?? 0) > s.t ||
  !!(s.metabolism?.drinkAt && s.lastRest <= s.metabolism.drinkAt)
const stop = (s: State) => (locked(s) ? '喝过酒，暂时不接班。' : '')
const moveIssue = (s: State) => (intoxicated(s) ? '身上还有酒气，不能自行挪车。' : '')
const sugar = (p: MetabolismState) => p.wave - 0.42 * p.tail
const swing = (p: MetabolismState) => Math.max(excess(sugar(p), 25, 45), deficit(sugar(p), -5, -14))
const distension = (s: State, p: MetabolismState) =>
  Math.max(
    burden(p),
    0.52 * Hydration.distension(s),
    0.85 * excess(p.stomach + (s.hydration?.gastric ?? 0), 980, 1550)
  )
const gut = (s: State, p: MetabolismState) =>
  Math.max(active(p, s.t) ? 0.83 : 0, p.stool * 0.86, distension(s, p) * 0.75, p.gas * 0.65)
const energyShortage = (p: MetabolismState) => Math.min(deficit(p.bank, 1650, 200), deficit(p.glycogen, 125, 25))
function extraEffort(s: State) {
  const p = s.metabolism
  const dry = excess(Hydration.strain(s), 0.23, 0.74)
  return 0.16 * Math.max(dry, p ? energyShortage(p) : 0, p ? excess(distension(s, p), 0.2, 0.9) : 0)
}
const movementCost = (s: State) =>
  1 + extraEffort(s) + (s.metabolism ? BodyMass.effort(s.metabolism, s.conditioning?.motion) : 0)
function stomachFeeling(s: State) {
  const full = s.metabolism ? distension(s, s.metabolism) : 0
  if (full > 0.72) return '胃顶得难受，嗓子眼里直泛酸。'
  return Hydration.sloshing(s) || (full > 0.22 ? '吃得有点撑，想松一松腰带。' : '')
}
function intakeFeeling(s: State) {
  const full = stomachFeeling(s)
  if (full) return full
  if (Hydration.parched(s)) return '喉咙干得发疼，腿脚也发软。'
  if (Hydration.strain(s) > 0.42)
    return (s.thirst ?? 0) >= 50 ? '嘴里干得发涩，腿脚也发沉。' : '嗓子润了些，身上还是发乏。'
  const p = s.metabolism
  if (p && p.bank < 150 && p.glycogen < 48) return '走两步就发虚，手也暖不起来。'
  return p && energyShortage(p) > 0.32 ? '两条腿发空，没多少力气了。' : ''
}
function strain(s: State) {
  const p = s.metabolism
  if (!p) return 0
  const r = ranges(p)
  const response = swing(p)
  return clamp(
    0.47 * r.thin +
      0.2 * r.fuel +
      0.18 * r.protein +
      0.13 * r.trace +
      0.12 * r.fat +
      0.11 * r.load +
      0.18 * gut(s, p) +
      0.23 * response +
      0.14 * r.proteinDebt +
      0.1 * Minerals.fatigue(p) +
      0.16 * r.depletion +
      0.07 * r.sweet * response +
      0.07 * r.rich * r.load +
      0.05 * appetite(s) +
      0.23 * Hydration.strain(s)
  )
}
export function createMetabolism(deps: Dependencies) {
  const { Conditioning, Palate } = deps
  function thermal(s: State) {
    const p = s.metabolism
    if (!p) return 0
    return clamp(
      0.14 * Conditioning.warmth(s) +
        0.15 * BodyMass.light(p) +
        0.6 * deficit(p.bank + p.pending * 0.25, 1030, -1150) +
        0.34 * deficit(p.glycogen, 110, 18) +
        0.4 * clamp(p.dose / 14) +
        0.09 * deficit(p.store, 340, 38) +
        0.08 * (p.proteinDebt || 0)
    )
  }
  const profile = (name: string) =>
    Object.hasOwn(profiles, name) ? profiles[name] : deps.Provisions?.find(name)?.nutrients || null

  const diet = (s: State) => {
    const p = s.metabolism
    const hadTime = s.t - (s.started ?? s.history?.[0]?.at ?? s.t) >= 3 * D
    if (!hadTime || !p) return { sparse: false, plain: false }
    const sparse = p.bank + Math.min(1500, p.pending) < 590
    const plain = Palate.level(s) > 58
    return { sparse, plain }
  }
  const sleep = (s: State) =>
    s.metabolism
      ? clamp(
          1 -
            excess(s.metabolism.coffee, 31, 185) * 0.27 -
            0.15 * gut(s, s.metabolism) -
            clamp(s.metabolism.dose / 16) * 0.27,
          0.57,
          1
        )
      : 1
  const mask = (s: State) =>
    s.metabolism ? clamp(s.metabolism.coffee / 97) * Math.max(0, 1 - s.metabolism.coffee / 600) * 26 : 0
  const warm = (s: State) => (s.metabolism ? clamp(s.metabolism.spiceHeat) * 6 + deps.Habits.warmth(s) : 0)
  const sweat = (s: State) =>
    s.metabolism
      ? s.metabolism.odor *
        (s.labor === 'outside' ? 2.4 : s.labor ? 1.55 : s.asleep ? 0.39 : 0.97) *
        (1 + (s.physio?.wet || 0) / 130)
      : 0
  const restore = (s: State) =>
    s.metabolism?.store === undefined
      ? 1
      : Math.max(
          0.46,
          1 -
            0.36 * strain(s) -
            0.14 * Hydration.strain(s) -
            0.14 * (s.metabolism.proteinDebt || 0) -
            0.12 * (s.metabolism.depletion || 0) -
            0.23 * (s.conditioning?.difficulty || 0)
        )
  const slower = (s: State) =>
    s.metabolism
      ? Math.round(
          (5 *
            (3 * excess(gut(s, s.metabolism), 0.48, 0.98) +
              2 * excess(swing(s.metabolism), 0.36, 1) +
              2 * BodyMass.heavy(s.metabolism) +
              1.5 * BodyMass.weak(s.metabolism) +
              3 * (s.metabolism.depletion || 0) +
              2 * (s.metabolism.proteinDebt || 0) +
              2 * Hydration.strain(s) +
              7 * (s.conditioning?.difficulty || 0))) /
            5
        ) * 5
      : 0
  const waterSinceDrink = (p: MetabolismState) => (p.waterAt === undefined ? 0 : (p.waterMl ?? waterCup))
  function clearWater(p: MetabolismState) {
    delete p.waterAt
    delete p.waterMl
  }
  function plainWater(s: State, ml: number) {
    const p = s.metabolism
    if (!p?.dose || !ml) return
    p.waterMl = Math.min(waterCup, waterSinceDrink(p) + ml)
    p.waterAt = s.t
  }
  function sip(s: State, ml: number) {
    const stop = Hydration.gate(s, ml)
    if (stop) reject(stop)
    ledger(ensure(s), s.t).water += ml
    Hydration.take(s, ml)
    plainWater(s, ml)
  }
  const liquid = (entry: Pick<Food, 'kind' | 'group'>) =>
    entry.kind === 'drink' || entry.group === '饮料' || entry.group === '冲泡'
  const milliliters = (entry: Pick<Food, 'group' | 'water' | 'grams'> & { nutrients?: Nutrients | null }) =>
    entry.group === '冲泡' ? entry.water || 0 : (entry.grams ?? entry.nutrients?.water ?? 0)
  const dairy = (entry: Food) =>
    [
      'v27',
      'v28',
      'v30',
      'v33',
      'f29',
      'f30',
      's23',
      'v11',
      'f181',
      'f182',
      'f184',
      'f185',
      's123',
      's125',
      'v73',
      'v75',
      'v79',
      'v80',
      'v81',
      'v83',
      'v87',
      'v88',
    ].includes(entry.id ?? '')
  const supplement = (entry: Food) => entry.kind === 'daily' || entry.id === 'f32'
  const solids = (entry: Food) => {
    if (liquid(entry)) return 0
    const n = entry.nutrients
    return entry.grams ?? Math.max(35, n.water + n.protein + n.carbs + n.fat + n.fiber + 6)
  }
  function gate(s: State, entry: Food | null) {
    const p = s.metabolism
    if (!entry) return ''
    const volume = liquid(entry)
      ? milliliters(entry)
      : supplement(entry)
        ? entry.water || deps.Provisions?.powderWater(entry) || 0
        : 0
    const pause = volume && Hydration.gate(s, volume)
    if (pause) return pause
    if (entry.alcohol) {
      if (s.loaded || s.job || s.bench || s.shift || s.journey || s.vendor?.shift || s.cooking)
        return '还要上工或出车。'
      const cup = s.barShift
      const sameCup =
        entry.cocktail && entry.remainder && cup?.customer && cup.phase === 'tasted' && cup.id === entry.id
      if (!sameCup && p?.ban && s.t - p.drinkAt < 15 * 60) return '刚喝过酒，先歇会儿。'
    }
    if (!p) return ''
    const size = p.stomach + (s.hydration?.gastric ?? 0)
    if (entry.caffeine && p.coffee > 340) return '手心都在抖，杯子先放下。'
    if (p.pending + entry.nutrients.kcal > caps.pending) return '一阵反胃，先缓一缓。'
    if (!liquid(entry) && (size > 1140 || (size > 850 && size + solids(entry) > 1250)))
      return '胃里撑得慌，等一阵再吃。'
    return ''
  }
  function digest(p: MetabolismState, h: number, scale: number) {
    const fastCarbs = p.swift * -Math.expm1(-h / 0.44)
    const slowCarbs = p.slow * -Math.expm1(-h / 2.25)
    const other = Math.max(0, p.pending - 4 * (p.swift + p.slow))
    const available = 4 * (fastCarbs + slowCarbs) + other * -Math.expm1(-h / 1.85)
    const fraction = available > 0 ? Math.min(1, (360 * h) / available) : 1
    const fast = fastCarbs * fraction
    const slow = slowCarbs * fraction
    const energy = Math.min(p.pending, available * fraction)
    p.swift -= fast
    p.slow -= slow
    p.pending -= energy
    p.quick *= Math.exp(-h / 1.45)
    const onset = Math.exp(-h / 0.35)
    const fade = Math.exp(-h / 5.8)
    const arriving = p.arriving ?? 0
    p.lasting = p.lasting * fade + (arriving * (fade - onset) * 5.8) / (5.8 - 0.35)
    p.arriving = arriving * onset
    p.stomach *= Math.exp(-h / (1.79 + burden(p) * 0.74))
    p.wave = p.wave * Math.exp(-h / 0.86) + (fast + 0.61 * slow) * scale
    p.tail = p.tail * Math.exp(-h / 2.65) + (fast + 0.61 * slow) * 0.72 * scale
    return { carbs: fast + slow, energy }
  }
  function spend(
    s: State,
    p: MetabolismState,
    h: number,
    activity: string | undefined,
    cost: Cost,
    start: number,
    next: number
  ) {
    const load = cost.busy
    const moving = !s.asleep && s.labor !== 'drive' && cost.base > 95
    const spent = h * (BodyMass.hourly(p, cost.base, moving) + cost.cold)
    const { carbs, energy } = digest(p, h, Conditioning.response(s))
    const need = (spent * (load ? 0.59 : s.asleep ? 0.35 : 0.47)) / 4
    p.glycogen = clamp(p.glycogen + carbs - need, 0, 379)
    p.bank = clamp(p.bank + energy - spent + (3350 - p.bank) * -Math.expm1(-h / 78), -6900, 4800)
    BodyMass.advance(p, h, energy, spent)
    Minerals.advance(p, h)
    const r = ranges(p)
    Hydration.advance(s, h, cost)
    const harsh = Math.max(clamp((s.thirst || 0) / 85), Hydration.strain(s))
    const fermentation = excess(p.protein, 91, 163) * (0.19 + 0.81 * r.rough)
    const surge = excess(p.fiber, 33, 58)
    const delay = 1 - Math.exp(-h / 26)
    p.gas = clamp(p.gas + (fermentation * 0.9 + surge * 0.53 - p.gas) * (1 - Math.exp(-h / 7)))
    p.odor = clamp(p.odor + (p.gas * 0.85 + fermentation * 0.29 - p.odor) * (1 - Math.exp(-h / 24)))
    p.stool = clamp(
      p.stool +
        ((0.37 + 0.58 * r.rough) * harsh * 0.72 +
          0.71 * r.rough +
          0.37 * surge * harsh +
          0.85 * (s.habits?.gut || 0) -
          p.stool) *
          delay
    )
    p.store = clamp(p.store * Math.exp(-h / 355) - h * (0.2 + 0.07 * Number(load)), 0, 1400)
    const shortage = deficit(p.protein, load ? 62 : 53, 19)
    p.proteinDebt = clamp(
      p.proteinDebt + (shortage - p.proteinDebt) * (1 - Math.exp(-h / (shortage > p.proteinDebt ? 140 : 88)))
    )
    const depleted = deficit(p.store, 185, 32)
    p.depletion = clamp(
      p.depletion + (depleted - p.depletion) * (1 - Math.exp(-h / (depleted > p.depletion ? 218 : 114)))
    )
    p.kcalTrend *= Math.exp(-h / 60)
    p.spice *= Math.exp(-h / 0.65)
    p.spiceHeat *= Math.exp(-h / 0.72)
    p.mild *= Math.exp(-h / 0.26)
    if (p.dose > 0) {
      const rate = s.asleep ? 1 + Math.round(14 * (waterSinceDrink(p) / waterCup) ** 2) : 1
      p.dose = Math.max(0, Math.round(p.dose * H) - (next - start) * rate) / H
      if (!p.dose) clearWater(p)
    }
    p.coffee *= Math.exp(-h / 6.2)
    for (const key of track) p[key] *= Math.exp(-h / 60)
    const dry = h * (r.pressure * 2.15 + r.sweet * 0.46 + p.spice * 1.47 + clamp(p.dose / 13) * 1.3)
    if (dry > 0.0001) Hydration.addThirst(s, dry)
    const dizzy = swing(p) * (0.5 + 0.5 * harsh)
    if (s.physio && !s.asleep) {
      const work = activity === 'handling' ? 2.8 : activity === 'exercise' ? 1.85 : 0
      const exertion = work ? work * Conditioning.exertion(s) * movementCost(s) : 0
      s.physio.reserve = clamp(
        s.physio.reserve -
          h *
            (exertion +
              (1.9 + 0.8 * r.sweet) * dizzy +
              0.28 * r.trace +
              0.62 * r.depletion +
              0.45 * r.proteinDebt +
              0.35 * Minerals.fatigue(p) +
              0.25 * appetite(s) +
              (load ? 0.88 * r.protein : 0)),
        0,
        100
      )
    }
    Conditioning.advance(s, start, next, activity, p)
    return spent
  }
  function advance(s: State, seconds: number, activity?: string, api?: Events) {
    if (seconds <= 0) return
    const start = s.t - seconds
    const p = ensure(s, start)
    let at = Math.max(start, p.at)
    if (at >= s.t) return
    const busy = !!s.labor || activity === 'workMinutes'
    const base = s.asleep
      ? 68
      : s.labor === 'outside'
        ? 240
        : s.labor === 'drive'
          ? 123
          : s.labor === 'inside'
            ? 164
            : busy
              ? 189
              : activity === 'handling'
                ? 230
                : activity === 'exercise'
                  ? 164
                  : activity === 'errand'
                    ? 143
                    : s.walking
                      ? 197
                      : activity === 'travelMinutes'
                        ? 115
                        : s.reading
                          ? 86
                          : 95
    const exposed =
      !s.warming &&
      !s.inside &&
      !s.reading &&
      !s.parked &&
      (!s.asleep || s.freezing) &&
      s.labor !== 'inside' &&
      s.labor !== 'drive'
    const cold = exposed
      ? clamp((s.frost?.load || 0) / 60 + (s.chill || 0) / 170 + (1 - (s.thermalReserve ?? 1)) * 0.56) * 44
      : 0
    const cost = { busy, base, cold }
    while (at < s.t) {
      const next = Math.min(s.t, (Math.floor(at / 900) + 1) * 900)
      const h = (next - at) / H
      const row = ledger(p, at)
      row.burn += spend(s, p, h, activity, cost, at, next)
      if (p.queued && next >= p.crampAt) {
        const pain = p.queued
        p.queued = 0
        Hydration.loss(s, 130 + pain * 5)
        Hydration.addThirst(s, pain)
        if (s.physio) s.physio.reserve = clamp(s.physio.reserve - pain * 0.38, 0, 100)
        s.blue = Math.min(8, (s.blue || 0) + 1)
        api?.note?.(s, '找厕所', '刚才那阵辣劲过去了，肚子却又拧了一下。')
      }
      at = next
    }
    p.at = s.t
    if (s.t % H === 0 && p.frameAt !== s.t) {
      p.frameAt = s.t
      p.frames.push(levels(s, p).join(''))
      if (p.frames.length > 7) p.frames.shift()
      if (!s.asleep && s.mode === 'city' && s.t % D === 12 * H && api?.note) {
        const event = Minerals.notice(p, s.t)
        if (event) api.note(s, event[0], event[1])
      }
      if (s.t % D === 6 * H) {
        const code = p.store < 236 ? 1 : p.odor > 0.42 ? 2 : p.stool > 0.59 ? 3 : p.delta > 4.5 ? 4 : 0
        if (code !== p.warning) {
          if (code) {
            const [title, message] = (
              [
                ['', ''],
                ['水果摊', '路边橘子剥开的那阵清香，我记了好久。'],
                ['衣领', '洗过的工装又闷出了一股味道。肚子里也胀得很。'],
                ['隔间', '冲水声响过两轮，我还没能站起来。'],
                ['扣眼', '工装裤在腰上又勒出了一圈印。'],
              ] as const
            )[code]
            api?.note?.(s, title, message)
          }
          p.warning = code
        }
      }
    }
  }
  function spiceChance(s: State, entry: Food) {
    if (!entry.spicy) return 0
    const p = view(s)
    return clamp(
      (entry.spicy / 5) ** 1.85 *
        (0.46 +
          0.23 * p.gas +
          0.17 * p.stool +
          0.1 * Number((s.thirst || 0) > 55) +
          0.1 * Number(s.t - s.lastMeal > 12 * H)) *
        (1 - p.mild * 0.24),
      0,
      0.75
    )
  }
  function ingest(s: State, label: string, opts: Portion = {}) {
    const { entry = null, side = false } = opts
    const base = entry?.nutrients || profile(label)
    const drink = isDrink(entry) ? entry : null
    if (!base || (entry?.alcohol && !drink)) reject('餐牌对不上，请再确认一遍。')
    const pulp = label === '热苹果水' && opts.pulp ? opts.pulp / 2 : 1
    const n =
      pulp === 1
        ? base
        : {
            ...base,
            carbs: base.carbs * pulp,
            kcal: base.kcal * pulp,
            vitamin: base.vitamin * pulp,
            potassium: base.potassium * pulp,
            freeSugar: base.freeSugar * pulp,
          }

    const p = ensure(s)
    const portion = entry || { kind: label === '热苹果水' ? 'drink' : 'meal', nutrients: n }
    const reason = gate(s, portion)
    if (reason) reject(reason)
    const { protein, carbs, fat, fiber, speed, kcal, vitamin, freeSugar = 0 } = n
    const additive = entry && supplement(entry)
    const beverage = entry ? liquid(entry) : label === '热苹果水'
    const extra = entry?.caffeine || 0
    const alcohol = drink?.alcohol ?? 0
    const water = (entry?.water || 0) + (n.water || 0)
    const volume = solids(portion)
    const rush = clamp(
      (speed * (0.58 + 0.42 * speed) + (0.28 * freeSugar) / Math.max(1, carbs)) /
        (1 + 0.013 * protein + 0.014 * fat + 0.045 * fiber + 0.00044 * p.stomach)
    )
    const staying = clamp(
      (0.33 * carbs * (1 - rush) * 4 + protein * 10 + fat * 6 + fiber * 21) / Math.max(1, kcal),
      0.05,
      0.94
    )
    const signal = (0.56 * kcal + 5 * protein + 1.5 * fat + 12 * fiber) * (beverage ? 0.43 : additive ? 0.58 : 1)
    const delayed = signal * staying * 0.7
    p.arriving = (p.arriving ?? 0) + delayed
    p.quick += signal - delayed
    p.kcalTrend += (kcal * 24) / 60
    p.swift += carbs * rush
    p.slow += carbs * (1 - rush)
    p.pending += kcal
    p.stomach += volume
    Minerals.ingest(p, n)
    p.store = clamp(p.store + Math.min(vitamin, 134) * (0.9 - 0.36 * clamp(p.store / 1250)), 0, 1400)
    for (const key of track) p[key] += ((n[key] || 0) * 24) / 60
    p.coffee += extra
    if (alcohol) {
      p.dose = Math.min(maxDose, p.dose + alcohol)
      p.drinkAt = s.t
      p.ban = s.t + 24 * H
      clearWater(p)
      Hydration.fill(s, alcohol * 0.8)
    } else if (entry && water && deps.Provisions?.plainWater(entry)) plainWater(s, milliliters(entry))
    if (entry && dairy(entry)) {
      p.mild = 1
      p.spice *= 0.16
    }
    if (entry?.hot || (!entry && !side && !['红豆面包', '便当'].includes(label)))
      p.spiceHeat = clamp(p.spiceHeat + 0.65)
    if (entry?.spicy) {
      const roll =
        deps.seedAt(s.seed, 1901237 + p.serial * 137 + s.t / 60, 'health.digestion', p.serial, s.t) % 10000
      if (!active(p, s.t) && !p.queued && roll < spiceChance(s, entry) * 10000) {
        p.crampAt = s.t + (38 + (roll % 65)) * 60
        p.crampEnd = p.crampAt + (128 + (roll % 56)) * 60
        p.queued = Math.round(8 + entry.spicy * 3)
      }
      p.spiceHeat = clamp(p.spiceHeat + entry.spicy * 0.2)
      p.spice = clamp(p.spice + (entry.spicy / 4) * (1 - p.mild * 0.28), 0, 1.5)
    }
    p.serial++
    const row = ledger(p, s.t)
    for (const k of ['potassium', 'iron'] as const)
      if (row[k] !== undefined || !row.portions) row[k] = (row[k] ?? 0) + n[k]
    for (const k of track) row[k] += n[k] || 0
    row.carbs += carbs
    row.kcal += kcal
    row.water += water
    row.portions++
    row.labels.push(label)
    const taste = Palate.taste(s, label, entry ?? undefined, n)
    const satisfaction = clamp((entry?.taste ?? 65) - taste.loss - 18 * burden(p), 0, 100)
    if (taste.used) {
      row.taste += satisfaction
      row.tasted++
    }
    if (drink) deps.Habits.drink(s, drink, satisfaction)
    else if (entry && taste.used && satisfaction >= 84 && s.t - p.pleasantAt >= 10 * H) {
      s.blue = Math.max(0, (s.blue || 0) - 1)
      p.pleasantAt = s.t
    }
    Hydration.take(
      s,
      water,
      !!alcohol,
      beverage ? (entry ? milliliters(entry) : water) : additive ? entry?.water || 0 : 0,
      kcal
    )
    if (side) return false
    if (s.t - p.since > 2.5 * H || !p.portion) {
      p.since = s.t
      p.portion = 0
      p.carbs = 0
    }
    if (!additive && !beverage) {
      p.portion += kcal
      p.carbs += carbs
    }
    const meal = !entry || entry.kind === 'meal' || (!beverage && !additive && filling(p.portion, p.carbs))
    if (meal || (!additive && !beverage && kcal >= 150)) {
      p.hungerHours = Math.min(6, hungerHours(s)) * clamp(1 - volume / 470)
      s.lastMeal = s.t
    }
    if (meal) {
      row.meals++
      p.portion = 0
      p.carbs = 0
      p.served++
    }
    return meal
  }
  const relieve = (s: State) => {
    const p = ensure(s)
    if (active(p, s.t)) p.crampEnd = s.t
    p.stool *= 0.73
    p.gas *= 0.81
  }
  function symptom(s: State) {
    const p = s.metabolism
    if (!p) return intakeFeeling(s)
    if (active(p, s.t)) return '小腹又拧了一阵，得找间厕所。'
    if (p.spice > 0.55) return '舌尖还辣得发麻。'
    if (p.coffee > 231) return '手心有点抖，脑子停不下来。'
    if (p.dose > 3) return '脸发烫，指尖却还是冰的。'
    const feeling = intakeFeeling(s)
    if (feeling) return feeling
    if (sugar(p) < -9 && ((s.thirst || 0) >= 35 || swing(p) > 0.45)) return '刚才还精神，站起来却有点晕。'
    if (sugar(p) > 36) return '眼皮一阵阵发沉。'
    if (p.odor > 0.4) return '腹里胀，衣领也有一股闷味。'
    if (p.stool > 0.63) return '这两天坐在马桶上的时间越来越长。'
    if (Minerals.fatigue(p) > 0.32) return '这阵子总觉得累，走到楼梯转角就想歇口气。'
    const discomfort = Conditioning.symptoms(s)[0]
    if (discomfort) return discomfort
    if (p.proteinDebt > 0.43) return '胳膊发酸，好一阵都没缓过来。'
    if (BodyMass.heavy(p) > 0.45) return '上车得扳着门框使劲，弯腰系鞋带也费劲了。'
    if (BodyMass.weak(p) > 0.32) return '工装裤空了一圈，抬箱子时腿也没以前稳。'
    if (p.delta > 3) return '工装的腰带又往外放了一眼。'
    return ''
  }
  function fullness(s: State) {
    const feeling = stomachFeeling(s)
    if (feeling) return feeling
    const full = satiety(s)
    if (full >= 0.8) return '吃得挺饱。'
    if (full >= 0.4) return '肚子里有底了。'
    return '垫了垫肚子，还想再吃点。'
  }
  function aftertaste(s: State, entry: Food) {
    const p = view(s)
    if (entry.alcohol) return entry.detail || entry.flavor
    if (dairy(entry) && p.spice > 0.02) return '奶味盖过去，舌头终于不那么辣了。'
    if ((entry.spicy ?? 0) >= 2) return '后颈出了一层细汗，冷风里忍不住吸了一口气。'
    if (Palate.level(s) > 58 && entry.nutrients?.kcal > 120) return '又是这个味道。'
    if (entry.hot) return '碗沿还暖，想再捧一会儿。'
    if ((entry.taste ?? 0) >= 84) return '舍不得扔，连袋角也舔干净了。'
    return entry.detail
  }
  const grade = (x: number) => (x > 0.84 ? 4 : x > 0.59 ? 3 : x > 0.33 ? 2 : x > 0.13 ? 1 : 0)
  const levels = (s: State, p: MetabolismState) => {
    const r = ranges(p)
    return [
      r.thin,
      r.fuel,
      swing(p),
      Math.max(r.protein, excess(p.protein, 113, 198)),
      Math.max(r.fat, excess(p.fat, 90, 146)),
      Math.max(r.rough, excess(p.fiber, 36, 64)),
      r.trace,
      r.pressure,
      gut(s, p),
      Math.max(BodyMass.heavy(p), deficit(p.delta, -2, -7)),
      r.sweet,
      r.rich,
      Minerals.lowK(p),
      Minerals.lowIron(p),
    ].map(grade)
  }
  const scales = [
    ['能量储备', '充足|略有缺口|消耗过快|收支吃紧|积欠', '连续少吃和额外产热都要动用储备。'],
    ['可用糖原', '够用|在消耗|不足|余量偏低|快见底', '露天搬运和打颤都会加快消耗。'],
    ['餐后波动', '平缓|略有波动|起伏|不稳|急剧起伏', '看的是这几小时的变化，起身发晕时先歇一会儿。'],
    ['蛋白平衡', '适中|稍少|偏少|不足|持续不足', '身体恢复得慢时，也看看这几天吃过的蛋、鱼和豆类。'],
    ['脂肪摄入', '适中|略少|偏低|不足|持续不足', '一把花生、一点油或一份鱼肉都能给清淡的饭加些能量。'],
    ['膳食纤维', '适中|略少|偏少|不足|持续不足', '补些蔬菜，别忘了随身带水。'],
    ['维生素 C', '有余量|有消耗|储备下降|储备偏低|持续不足', '储备在下降。下一餐可以配点甜椒或橘子。'],
    ['钠负荷', '适中|稍多|偏高|过量|持续偏高', '留点汤底。下次经过饮水点可以带上壶。'],
    ['胃肠反应', '平静|有点胀|不适|影响活动|急迫', '干粮配水。吃得太快、太辣，也可能要找厕所。'],
    ['体重趋势', '变化不大|有所上升|持续上升|腰带变紧|行动费力', '从入冬起算，几周的能量差才显得出来。'],
    ['游离糖', '适中|稍多|偏高|过量|持续偏高', '游离糖在近期供能中占比偏高。下一杯可以选无糖的。'],
    ['饱和脂肪', '适中|稍多|偏高|过量|持续偏高', '换份蒸鱼，或者把肉酱换成豆腐。'],
    ['钾摄入', '平稳|稍少|偏少|较少|很少', '这几天可以换着吃些土豆、豆类和蔬果，咸汤也别顿顿喝光。'],
    ['铁摄入', '平稳|稍少|偏少|较少|很少', '可以选牛肉，或是豆子配甜椒。持续乏力要去门诊看看。'],
  ]
  const fullnessAdvice = '先歇一会儿，等胃里松快些再搬东西。'
  function observe(s: State, tier = 3) {
    if (tier < 2) return []
    const p = view(s)
    const full = active(p, s.t) ? '' : stomachFeeling(s)
    const indices = levels(s, p)
    const last = p.days.at(-1)
    const today = last?.day === sequence(s) ? last : null
    const intake = (field: (typeof burnFields)[number], label: string, unit: string) =>
      today?.portions && Number.isFinite(today[field])
        ? '今日' +
          label +
          '共 ' +
          (field === 'iron' ? Math.round(today[field] * 10) / 10 : Math.round(today[field])) +
          ' ' +
          unit +
          '。'
        : today?.portions && today[field] === undefined
          ? '今天的' + label + '摄入记录不全。'
          : '今天还没有' + label + '的摄入记录。'
    const records = [
      intake('kcal', '热量', '千卡') + (today?.burn ? '累计消耗约 ' + Math.round(today.burn) + ' 千卡。' : ''),
      intake('carbs', '碳水化合物', 'g'),
      '记录餐后的相对变化。',
      intake('protein', '蛋白质', 'g'),
      intake('fat', '脂肪', 'g'),
      intake('fiber', '膳食纤维', 'g'),
      intake('vitamin', '维生素 C', 'mg'),
      intake('salt', '钠', 'mg'),
      full ||
        (active(p, s.t) ? '小腹发紧，便意很急。' : p.gas > 0.36 ? '肚子里胀着气。' : '记录腹胀和排便时的不适。'),
      '与入冬时相比的估计变化。',
      intake('freeSugar', '游离糖', 'g'),
      intake('saturatedFat', '饱和脂肪', 'g'),
      intake('potassium', '钾', 'mg'),
      intake('iron', '铁', 'mg'),
    ]
    const weight = Number(p.delta.toFixed(1))
    const values = [
      Math.round(clamp(p.bank / 48, 0, 100)),
      Math.round(p.glycogen) + ' g',
      Math.round(sugar(p)),
      Math.round(p.protein) + ' g / 日',
      Math.round(p.fat) + ' g / 日',
      Math.round(p.fiber) + ' g / 日',
      Math.round(p.store / 14),
      Math.round(p.salt) + ' mg / 日',
      Math.round(gut(s, p) * 100),
      (weight > 0 ? '+' : '') + weight.toFixed(1) + ' kg',
      ...(['freeSugar', 'saturatedFat'] as const).map(
        (k) => Math.round(p[k] || 0) + ' g / 日 · ' + Math.round(share(p, k)) + '% 供能'
      ),
      p.minerals ? Math.round(Minerals.potassium(p)) + ' mg / 日' : '暂无记录',
      p.minerals ? Minerals.iron(p).toFixed(1) + ' mg / 日' : '暂无记录',
    ]
    const high = '适中|稍多|偏多|较高|持续偏高'
    return scales.map(([name, words, detail], i) => {
      const level = indices[i]
      if (i === 3 && p.protein > 100) {
        words = high
        detail = '近期蛋白摄入偏多，可以对照餐单看看蔬菜和主食的分量。'
      }
      if (i === 4 && p.fat > 85) {
        words = high
        detail = '同样一盒饭，油炸或拌酱会多带进不少能量。'
      }
      if (i === 5 && p.fiber > 34) {
        words = high
        detail = '纤维加得太快，肚子可能胀得更难受。'
      }
      if (i === 8 && full) detail = fullnessAdvice
      if (i === 9) {
        if (p.delta < 0) {
          words = '变化不大|稍微下降|持续下降|衣服宽了|体力不支'
          detail = '对照这周吃饭和出工的记录。正餐配上蛋或豆腐，吃不下大份时可以分开吃，带一包坚果。'
        } else {
          detail = '对照这周的餐单和活动记录。可以把部分甜食换成蔬菜配蛋或豆腐，留着主食，歇好再走动。'
        }
      }
      const reading =
        i === 2 && level
          ? sugar(p) < 0
            ? '快速回落'
            : '快速上升'
          : i === 8 && active(p, s.t)
            ? '腹泻'
            : words.split('|')[level]
      const history = p.frames.filter((frame) => i < frame.length).map((frame) => Number(frame[i]))
      const note = records[i] + (tier >= 3 && level ? detail : '')
      const value = values[i]
      return {
        name,
        level,
        reading,
        ...(typeof value === 'number' ? { score: value } : { value }),
        detail: note,
        history,
      }
    })
  }
  function advice(s: State) {
    const p = view(s)
    if (active(p, s.t)) return '附近找间厕所，补水后再赶路。'
    if (stomachFeeling(s)) return fullnessAdvice
    if (p.spice > 0.5) return '舌尖还在烧，食袋里的牛奶能压一压辣。'
    if (p.coffee > 70 && s.t % D > 16 * H) return '喝进去的咖啡还在提神，夜里可能睡不踏实。'
    if (p.gas > 0.36 || p.odor > 0.32) return '蛋白粉先放一放，菜摊收市前看看有没有拌菜。'
    if (p.stool > 0.62) return '这几天的干粮多，带壶水。水果和杂粮分几顿吃。'
    const ranked = observe(s).sort((a, b) => b.level - a.level)
    if (ranked[0].level >= 1) return ranked[0].detail
    if (p.pending > 1080) return '有些东西分量小，热量却不少。可以看看今天的饮食周记。'
    if (p.glycogen < 172) return '如果还要搬货，先留一份米饭或面包。'
    return Palate.suggestion(s) || '这几顿搭配还好。收拾食袋时把快到期的放在上面。'
  }
  const caps = {
    proteinDebt: 1,
    depletion: 1,
    quick: 20000,
    lasting: 20000,
    kcalTrend: 50000,
    freeSugar: 3000,
    saturatedFat: 3000,
    bank: 4800,
    glycogen: 379,
    pending: 6000,
    stomach: 6000,
    swift: 1600,
    slow: 1600,
    wave: 1600,
    tail: 2000,
    protein: 3000,
    fat: 3000,
    fiber: 3000,
    vitamin: 8000,
    salt: 150000,
    store: 1400,
    gas: 1,
    odor: 1,
    stool: 1,
    delta: 22,
    queued: 36,
    spice: 1.5,
    spiceHeat: 1,
    mild: 1,
    dose: maxDose,
    coffee: 1000,
    portion: 1000,
    carbs: 800,
  }
  const word = (s: unknown) => typeof s === 'string' && s.length <= 79 && !/[<>&]/.test(s)
  const integer = (x: number, lo: number, hi: number) => Number.isSafeInteger(x) && x >= lo && x <= hi
  function valid(s: State) {
    const p = s.metabolism
    if (!Hydration.valid(s) || !Palate.valid(s)) return false
    if (p === undefined) return s.palate === undefined
    if (!p || typeof p !== 'object' || Array.isArray(p) || !integer(p.at, 0, s.t)) return false
    if (!BodyMass.valid(p) || !Minerals.valid(p.minerals, p.at)) return false
    if (p.arriving !== undefined && (!Number.isFinite(p.arriving) || p.arriving < 0 || p.arriving > 20000))
      return false
    if (
      p.hungerHours !== undefined &&
      (!Number.isFinite(p.hungerHours) || p.hungerHours < 0 || p.hungerHours > 6)
    )
      return false
    if (
      !integer(p.frameAt, -1, s.t) ||
      (p.frameAt !== -1 && p.frameAt % H) ||
      !Array.isArray(p.frames) ||
      p.frames.length > 7 ||
      !p.frames.every((x) => typeof x === 'string' && /^[0-4]{10}(?:[0-4]{2}){0,2}$/.test(x))
    )
      return false
    for (const k of Object.keys(caps) as (keyof typeof caps)[]) {
      const max = caps[k]
      if (p.kcalTrend === undefined && Object.hasOwn(trends, k) && p[k] === undefined) continue
      if (!Number.isFinite(p[k]) || p[k] < (k === 'bank' ? -6900 : k === 'delta' ? -12 : 0) || p[k] > max)
        return false
    }
    if (
      !(['since', 'pleasantAt', 'drinkAt'] as const).every((k) => integer(p[k], 0, s.t)) ||
      (p.waterAt !== undefined && (!p.dose || !integer(p.waterAt, p.drinkAt, s.t))) ||
      (p.waterMl !== undefined && (p.waterAt === undefined || !integer(p.waterMl, 1, waterCup))) ||
      !integer(p.ban, 0, s.t + D) ||
      !integer(p.crampAt, 0, s.t + 2 * H) ||
      !integer(p.crampEnd, p.crampAt, s.t + 6 * H)
    )
      return false
    if (!integer(p.warning, 0, 4) || !integer(p.serial, 0, 100000) || !integer(p.served, 0, p.serial))
      return false
    if (!Array.isArray(p.days) || p.days.length > 7) return false
    return p.days.every(
      (r, i) =>
        r &&
        integer(r.day, 1, sequence(s)) &&
        (!i || r.day > p.days[i - 1].day) &&
        Array.isArray(r.labels) &&
        r.labels.length <= 500 &&
        r.labels.every(word) &&
        burnFields.every(
          (k) =>
            ((k === 'potassium' ||
              k === 'iron' ||
              k === 'tasted' ||
              (p.kcalTrend === undefined && Object.hasOwn(trends, k))) &&
              r[k] === undefined) ||
            (Number.isFinite(r[k]) && r[k] >= 0 && r[k] <= 2000000)
        ) &&
        integer(r.tasted ?? r.portions, 0, r.portions) &&
        r.taste <= (r.tasted ?? r.portions) * 100 &&
        integer(r.meals, 0, r.portions) &&
        r.labels.length === r.portions
    )
  }
  return Object.freeze({
    flaskWater,
    maxDose,
    menu: Object.freeze(Object.keys(profiles)),
    guidance: Palate.suggestion,
    hunger,
    satiety,
    fullness,
    intakeFeeling,
    extraEffort,
    movementCost,
    liquid,
    milliliters,
    appetite,
    pack,
    filling,
    profile,
    chart,
    advance,
    ingest,
    valid,
    view,
    diet,
    gate,
    stop,
    locked,
    intoxicated,
    moveIssue,
    relieve,
    strain,
    thermal,
    restore,
    mask,
    sweat,
    slower,
    sleep,
    warm,
    aftertaste,
    spiceChance,
    observe,
    advice,
    symptom,
    sip,
  })
}
export type MetabolismApi = ReturnType<typeof createMetabolism>
