import { H, D, clock, end } from './calendar.ts'
import type { WorldState, SeedApi } from './state'
import { pack as nutrients, type Nutrients } from './nutrition.ts'
import { assertRule } from './rejection.ts'
type State = WorldState & {
  habits?: HabitsState
  physio?: { debt: number; quiet: number }
  metabolism?: { drinkAt: number; dose: number; gas: number; stool: number }
}
type Drinker = State & { metabolism: NonNullable<State['metabolism']> }
type Drink = {
  proof?: number
  alcohol: number
  grams: number
  remainder?: boolean
  cocktail?: boolean
  nutrients: Nutrients
}
type Events = { note(s: State, title: string, text: string): void }
type Actions = Events & {
  advance(s: State, minutes: number): void
  weather(s: State): { feel: number }
  counter(s: State, name: string, fee: number): void
}
type Dependencies = {
  stream: SeedApi['stream']
  maxDose: number
  order(s: State, v: (typeof cocktails)[number] | undefined, api: Actions): void
}
export type HabitsState = ReturnType<typeof initial>
const clamp = (n: number, max = 1) => Math.min(max, Math.max(0, n))
const pack = 10,
  price = 68
const bars: Record<number, string> = { 2: '沿河老城 · 桥洞酒吧', 3: '新湾中心 · 楼顶酒吧' }
const cocktails = (
  [
    ['mojito', '莫吉托', '薄荷、青柠，碎冰沙沙响', 48, 10, 210, 88, 24, 'v43'],
    ['tonic', '金汤力', '杜松和柠檬皮，回口微苦', 46, 12, 200, 80, 15, 'v94'],
    ['daiquiri', '代基里', '青柠酸，蔗糖收尾', 52, 21, 110, 84, 17, 'v43'],
    ['margarita', '玛格丽特', '盐边、青柠和橙香', 58, 22, 130, 90, 20, 'v94'],
    ['sour', '威士忌酸', '柠檬酸里带一点烤糖味', 62, 19, 140, 86, 22, 'v42'],
    ['spritz', '阿佩罗橙光', '苦橙，气泡轻轻炸开', 56, 9, 220, 82, 19, 'v94'],
    ['cosmo', '大都会', '蔓越莓、橙皮，酸甜清亮', 64, 20, 125, 91, 23, 'v96'],
    ['colada', '椰林飘香', '椰乳浓，菠萝甜', 66, 12, 230, 94, 39, 'v43', 12],
    ['mary', '血腥玛丽', '番茄汁，胡椒和芹菜盐', 58, 13, 190, 76, 11, 'v95'],
    ['martini', '干马天尼', '橄榄咸香，尾调很干', 68, 32, 100, 79, 4, 'v96'],
    ['negroni', '内格罗尼', '苦橙、草药和甜橙皮', 68, 26, 120, 83, 16, 'v94'],
    ['manhattan', '曼哈顿', '酒渍樱桃和橡木香', 72, 29, 110, 87, 13, 'v44'],
    ['old', '古典', '方糖、苦精，橙皮擦过杯口', 72, 34, 110, 89, 12, 'v94'],
    ['mule', '姜汁骡子', '姜汁辛辣，青柠很酸', 54, 11, 220, 85, 25, 'v43'],
    ['island', '长岛冰茶', '可乐、柠檬，甜得像冰茶', 82, 21, 210, 92, 32, 'v43'],
  ] as const
).map(([id, name, flavor, fee, proof, grams, taste, sugar, fruit, fat = 0]) => {
  const alcohol = Math.round(grams * proof * 0.0079)
  const water = grams - alcohol - sugar - fat
  return Object.freeze({
    id,
    name,
    flavor,
    fee,
    proof,
    grams,
    taste,
    alcohol,
    kind: 'drink',
    cocktail: true,
    ingredients: [fruit],
    nutrients: nutrients(
      0,
      sugar,
      0,
      fat,
      0,
      0,
      id === 'mary' ? 490 : id === 'margarita' ? 155 : 8,
      0.85,
      0,
      water,
      alcohol,
      sugar,
      fat * 0.75,
      id === 'mary' ? 285 : id === 'colada' ? 170 : 30,
      id === 'mary' ? 0.5 : 0.1
    ),
  })
})
const degree = (v: Pick<Drink, 'proof' | 'alcohol' | 'grams'>) =>
  v.proof ?? Math.round(v.alcohol / (v.grams * 0.0079))
const initial = () => ({
  stock: 0,
  firstSmoke: -1,
  lastSmoke: -1,
  nicotine: 0,
  firstDrink: -1,
  drinking: 0,
  warmth: 0,
  hangover: 0,
  fat: 0,
  gut: 0,
})
const ensure = (s: State) => (s.habits ??= initial())
const strain = (s: State) =>
  clamp(
    (s.blue || 0) / 10 +
      (s.physio?.debt || 0) / 240 +
      (s.physio?.quiet || 0) / 400 +
      Math.min(0.35, (s.effort || 0) / 800)
  )
const maturity = (s: State, first: number) => (first < 0 ? 0 : clamp((s.t - first - 30 * D) / (10 * D)))
function craving(s: State) {
  const h = s.habits
  if (!h || h.lastSmoke < 0) return 0
  const stress = strain(s)
  const hours = (s.t - h.lastSmoke) / H
  return (
    maturity(s, h.firstSmoke) *
    clamp((h.nicotine - 12) / 60) *
    clamp((hours - 4 + 2 * stress) / 4) *
    (0.6 + 0.7 * stress)
  )
}
function hangover(s: State) {
  return (s.habits?.hangover ?? 0) > s.t && !!s.metabolism && s.t >= s.metabolism.drinkAt + 5 * H
}
function alertness(s: State) {
  const h = s.habits
  const fog = 28 * clamp((s.metabolism?.dose || 0) / 80)
  if (!h) return -fog
  const boost = h.lastSmoke < 0 ? 0 : clamp(1 - (s.t - h.lastSmoke) / (3 * H))
  const tolerance = (maturity(s, h.firstSmoke) * h.nicotine) / 100
  return boost * (26 - 13 * tolerance) - 23 * craving(s) - (hangover(s) ? 19 : 0) - fog
}
function warmth(s: State) {
  const p = s.metabolism
  if (!p) return 0
  if (!s.habits?.warmth) return 4 * clamp(p.dose / 14)
  return s.habits.warmth * clamp(1 - (s.t - p.drinkAt) / (2 * H))
}
function mood(s: State, relief: number) {
  s.blue = clamp((s.blue || 0) - relief, 8)
}
function sensation(s: State) {
  const dose = s.metabolism?.dose || 0
  if (dose >= 65) return '扶着墙也站不稳，刚才走过哪条街都记不清了。'
  if (dose >= 40) return '脚底下像踩着棉花，手里的东西拿不稳。'
  if (hangover(s)) return '脑袋一跳一跳地疼。'
  if (dose >= 26) return '眼前开始重影，胃里翻腾。'
  if (s.habits?.warmth && warmth(s)) return '脸上发热，手指还是凉的。'
  return dose ? '呼气时还有一股酒味。' : ''
}
function symptom(s: State) {
  const h = s.habits
  if (!h) return ''
  const text = [sensation(s)]
  if (craving(s) >= 0.15) text.push('手指总往烟盒上摸，眼皮也沉。')
  else if (h.lastSmoke >= 0 && s.t - h.lastSmoke < 2 * H) text.push('嘴里发苦，眼下倒是清醒了。')
  if (h.gut >= 0.5) text.push('胃里直泛酸。')
  if (h.fat >= 1.5) text.push('腰带换到了外面一格。')
  return text.join('')
}
function tick(s: State, api: Events) {
  const evening = s.t % D === 18 * H
  if (
    evening &&
    s.t >= (s.started || 0) + 30 * D &&
    !s.asleep &&
    s.t - (s.brightAt ?? -D) > 12 * H &&
    (s.effort >= 180 || (s.physio?.debt ?? 0) >= 35 || (s.physio?.quiet ?? 0) >= 70)
  ) {
    mood(s, -1)
    api.note(s, '傍晚', '亮灯的窗子一扇接一扇。今天还没给自己留点时间。')
  }
  const h = s.habits
  if (!h) return
  h.nicotine = Math.max(0, h.nicotine - (s.t - h.lastSmoke <= D ? 0.6 : 4) / 24)
  h.drinking = Math.max(0, h.drinking - (s.t - (s.metabolism?.drinkAt || 0) <= D ? 0.8 : 3) / 24)
  h.gut = Math.max(0, h.gut - 0.045 / 24)
  h.fat = Math.max(0, h.fat - 0.012 / 24)
  if (!h.nicotine) h.firstSmoke = -1
  if (!h.drinking) h.firstDrink = -1
  if (s.metabolism && hangover(s) && s.t - s.metabolism.drinkAt < 6 * H) {
    mood(s, -2)
    api.note(s, '头疼', '太阳穴发胀，嘴里干得厉害。')
  }
  if (!evening || s.asleep) return
  const drink = maturity(s, h.firstDrink) * clamp((h.drinking - 16) / 50)
  if (drink > 0.18 && s.metabolism && s.t - s.metabolism.drinkAt >= 18 * H) {
    mood(s, drink > 0.7 ? -2 : -1)
    api.note(s, '收工的点', '听见玻璃杯碰响，忽然很想再喝一杯。')
  }
  if (craving(s) > 0.23) {
    mood(s, -1)
    api.note(s, '摸口袋', '没点烟，手指却一直在捻着衣角。')
  }
}
function drink(s: State, v: Drink, taste: number) {
  const p = s.metabolism
  assertRule(p, '餐牌对不上，请再确认一遍。')
  const h = ensure(s)
  if (h.firstDrink < 0) h.firstDrink = s.t
  h.drinking = clamp(h.drinking + v.alcohol / 7, 100)
  const chronic = (maturity(s, h.firstDrink) * h.drinking) / 100
  const relief = (taste >= 85 ? 3 : taste >= 78 ? 2 : 1) + (v.cocktail ? 2 : 0)
  if (!v.cocktail || (!v.remainder && p.dose === v.alcohol))
    mood(s, Math.max(0, relief - Math.round(chronic * 2) - Math.floor((p.dose - v.alcohol) / 20)))
  h.warmth = Math.min(10, 2 + degree(v) / 4, p.dose)
  h.gut = clamp(h.gut + (v.alcohol / 720) * (1 + 4 * chronic))
  h.fat = clamp(h.fat + v.nutrients.kcal / 7700, 12)
  p.gas = clamp(p.gas + v.alcohol / 90)
  p.stool = clamp(p.stool + v.alcohol / 160)
  if (p.dose >= 26) h.hangover = s.t + Math.min(24, 10 + Math.floor(p.dose / 5)) * H
}
export function createHabits(deps: Dependencies) {
  function aftermath(s: Drinker, api: Pick<Actions, 'advance' | 'weather' | 'note'>) {
    const { dose, drinkAt } = s.metabolism
    const draw = deps.stream(s.seed, 'habits.drink', drinkAt, s.loc)
    const excess = clamp((dose - 55) / (deps.maxDose - 55))
    const unsteady = clamp((dose - 20) / 75)
    if (draw(10000) < 8500 * excess) {
      const cold = clamp(-api.weather(s).feel / 25)
      const roadside = cold > 0 && draw(100) < 40 + 50 * cold
      if (roadside) {
        s.inside = null
        api.advance(s, 90 + draw(7) * 15)
        if (s.mode !== 'city') return
      }
      s.failure = roadside
        ? '喝得太多，享平倒在了路边。被路人发现时，他已经失温，没能救回来。'
        : '酒精中毒。再睁眼时，急诊室的灯还亮着。这个冬天的行程到此为止。'
      s.ending = roadside ? 'frost' : 'health'
      s.mode = 'end'
      api.note(s, roadside ? '路边' : '急诊', s.failure)
    } else if (draw(10000) < 9000 * unsteady) {
      const blackout = draw(100) < 25 + 70 * unsteady
      s.inside = null
      mood(s, blackout ? -2 : -1)
      api.advance(s, blackout ? 60 + draw(9) * 15 : 10 + draw(5) * 5)
      if (s.mode === 'city')
        api.note(
          s,
          '回过神来',
          blackout
            ? '已经是 ' + clock(s.t) + '。靠在路边的护栏上，刚才的事一点也想不起来。'
            : '走了好一阵，才发现又绕回了原来的街口。'
        )
    }
  }
  function barIssue(s: State) {
    if (!bars[s.loc]) return '酒吧在沿河老城和新湾中心。'
    const t = s.t % D
    if (t > 100 * 60 && t < 18 * H) return '营业 18:00–02:00，01:40 停单。'
    if (s.t + 1200 > end) return '今晚已经停单了。'
    return ''
  }
  function smokeIssue(s: State) {
    if (!s.habits?.stock) return '烟盒空了。'
    if (s.habits.lastSmoke >= 0 && s.t - s.habits.lastSmoke < 45 * 60) return '上一支刚掐，喉咙还辣。'
    return ''
  }
  function act(s: State, action: string, id: string, api: Actions) {
    assertRule(!s.loaded && !s.job && !s.shift && !s.bench && !s.journey, '先交班，把手上的单子处理完。')
    if (action === 'bar')
      return deps.order(
        s,
        cocktails.find((v) => v.id === id),
        api
      )
    const h = ensure(s)
    if (action === 'buy') {
      assertRule(!h.stock, '口袋里还有烟。')
      api.counter(s, '街边烟摊 · 香烟', price)
      h.stock = pack
      api.advance(s, 5)
      api.note(s, '街边烟摊', '一小盒装进了口袋。')
    } else if (action === 'smoke') {
      const issue = smokeIssue(s)
      assertRule(!issue, issue)
      const gain = 1.6 + 2.5 * strain(s)
      if (h.firstSmoke < 0) h.firstSmoke = s.t
      if (h.lastSmoke < 0 || s.t - h.lastSmoke >= 3 * H) mood(s, 1)
      h.nicotine = clamp(h.nicotine + gain, 100)
      h.lastSmoke = s.t
      h.stock--
      api.advance(s, 5)
      api.note(s, '街边点烟', '风把烟吹回脸上。还剩 ' + h.stock + ' 支。')
    } else assertRule(false, '没有这个选项。')
  }
  function valid(s: State) {
    const h = s.habits
    if (h === undefined) return true
    if (!h || Array.isArray(h) || typeof h !== 'object') return false
    const fits = (x: number, max: number) => Number.isFinite(x) && x >= 0 && x <= max
    const stamp = (x: number) => Number.isSafeInteger(x) && x >= -1 && x <= s.t
    return (
      Number.isInteger(h.stock) &&
      fits(h.stock, pack) &&
      stamp(h.firstSmoke) &&
      stamp(h.lastSmoke) &&
      h.firstSmoke <= h.lastSmoke &&
      stamp(h.firstDrink) &&
      fits(h.nicotine, 100) &&
      fits(h.drinking, 100) &&
      h.nicotine > 0 === h.firstSmoke >= 0 &&
      h.drinking > 0 === h.firstDrink >= 0 &&
      fits(h.warmth, 10) &&
      fits(h.gut, 1) &&
      fits(h.fat, 12) &&
      Number.isSafeInteger(h.hangover) &&
      fits(h.hangover, s.t + D) &&
      (!(h.hangover || h.warmth || h.drinking || h.gut || h.fat) ||
        (!!s.metabolism &&
          s.metabolism.drinkAt >= Math.max(0, h.firstDrink) &&
          s.metabolism.drinkAt <= s.t &&
          h.hangover <= s.metabolism.drinkAt + D))
    )
  }
  return Object.freeze({
    pack,
    price,
    bars,
    cocktails,
    degree,
    barIssue,
    smokeIssue,
    act,
    tick,
    drink,
    aftermath,
    alertness,
    craving,
    warmth,
    symptom,
    sensation,
    valid,
  })
}
export type HabitsApi = ReturnType<typeof createHabits>
