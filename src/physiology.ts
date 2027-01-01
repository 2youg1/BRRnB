import type { ConditioningState } from './conditioning'
import { H } from './calendar.ts'
import { assertRule } from './rejection.ts'
import type { SeedApi, WorldState } from './state'
import { Hydration, type HydrationState } from './hydration.ts'
import type { Weather, Forecast } from './climate'
import type { MetabolismApi } from './metabolism'
import type { RhinitisApi } from './rhinitis'
export type SleepCycle = { ends: number[]; count: number; pending: number; reserve: number }
export type PhysiologyState = ReturnType<typeof initial>
type State = WorldState & {
  physio?: PhysiologyState
  hydration?: HydrationState
  thirst?: number
  sleepDebt?: number
  pauseUntil?: number
  sleepQuality?: number
  conditioning?: ConditioningState
  walking?: string
  sleepCycle?: SleepCycle
  sleepStart?: number
  recline?: boolean
  restored?: number
  reading?: boolean
}
type Motion = readonly [number, number, number]
type Report = Pick<Weather, 'precip' | 'rh' | 'visibility' | 'gust' | 'feel'>
type Observations = {
  weather?(s: State): Weather
  forecast?(s: State): Partial<Forecast>
  temperature?(s: State): number
  soreness?(s: State): number
  note?(s: State, title: string, message: string): void
}
type Actions = {
  pay(s: State, title: string, fee: number): void
  advance(s: State, min: number, kind?: string): void
  note(s: State, title: string, message: string): void
}
type Row = {
  name: string
  level: number
  reading: string
  detail: string
  history?: number[]
  score?: number | null
  value?: string
}
type Ui = { row: (id: string, name: string, value: string, price: string, icon: string) => string }
type Dependencies = {
  seedAt: SeedApi['at']
  Habits?: { alertness(s: State): number }
  Metabolism?: Pick<
    MetabolismApi,
    'mask' | 'slower' | 'sleep' | 'restore' | 'appetite' | 'movementCost' | 'satiety'
  >
  Rhinitis?: Pick<RhinitisApi, 'sleep' | 'drag'>
  Palate?: { level(s: State): number }
  Conditioning?: { exertion(s: State): number }
  Outfit?: { effects(s: State): { rain: number; drying: number } }
  Provisions?: { packed(s: State, id: string): boolean }
  Pantry?: { recovery(s: State): number }
  Moisture?: { sorption(s: State): { uptake: number; drying: number } }
  Admission?: {
    rest(s: State, label: string, api: Actions): void
    breakPlan(s: State): { open: boolean; where: string; fee: number }
  }
  hand(s: State): number
}
const bound = (x: number) => Math.max(0, Math.min(100, x))
const relax = (x: number, target: number, rate: number) => target + (x - target) * Math.exp(-rate)
const rank = (x: number, a: number, b: number, c: number, d: number) =>
  x >= d ? 4 : x >= c ? 3 : x >= b ? 2 : x >= a ? 1 : 0
const grade = (x: number) => rank(x, 20, 40, 65, 85)
type Baseline = { t: number; lastMeal: number; lastRest: number; sleepDebt?: number }
const elapsed = (s: Baseline, key: 'lastRest' | 'lastMeal') => Math.max(0, (s.t - (s[key] ?? s.t)) / H)
const initial = (s: Baseline, offset = 0) => ({
  at: -1,
  pressure: relax(12, 100, Math.max(0, elapsed(s, 'lastRest') - offset) / 18.2),
  debt: bound((s.sleepDebt || 0) * 1.5),
  reserve: 96,
  boost: 0,
  danger: 0,
  drift: 0,
  wet: 0,
  grit: 0,
  stiff: 0,
  eyes: 0,
  quiet: 0,
  sleep: [] as number[],
  frames: [] as string[],
  breaks: [] as [number, number][],
  window: 0,
  clock: -1,
})
const state = (s: State) => s.physio || initial(s)
const ensure = (s: State) => (s.physio ||= initial(s))
export function createPhysiology(deps: Dependencies) {
  const repetition = (s: State) => deps.Palate?.level(s) || 0
  const fields = [
    'pressure',
    'debt',
    'reserve',
    'boost',
    'danger',
    'drift',
    'wet',
    'grit',
    'stiff',
    'eyes',
    'quiet',
  ] as const

  function valid(s: State) {
    const p = s.physio
    if (p === undefined) return true
    if (p?.clock !== undefined) {
      if (
        !Number.isSafeInteger(p.clock) ||
        p.clock < -1 ||
        p.clock > s.t ||
        !Number.isFinite(p.window) ||
        p.window < 0 ||
        p.window > 1
      )
        return false
      if (
        !Array.isArray(p.breaks) ||
        p.breaks.length > 240 ||
        p.breaks.some(
          (v, i) =>
            !Array.isArray(v) ||
            v.length !== 2 ||
            !Number.isInteger(v[0]) ||
            v[0] < 0 ||
            v[0] > s.t ||
            (i > 0 && v[0] <= p.breaks[i - 1][0]) ||
            !Number.isFinite(v[1]) ||
            v[1] < 0 ||
            v[1] > 570
        )
      )
        return false
    }
    return (
      !!p &&
      fields.every((k) => Number.isFinite(p[k]) && p[k] >= 0 && p[k] <= 100) &&
      Number.isInteger(p.at) &&
      (p.at === -1 || (p.at >= 0 && p.at % H === 0 && p.at <= s.t)) &&
      Array.isArray(p.sleep) &&
      p.sleep.length <= 24 &&
      p.sleep.every((x) => Number.isFinite(x) && x >= 0 && x <= 1) &&
      Array.isArray(p.frames) &&
      p.frames.length <= 7 &&
      p.frames.every((x) => typeof x === 'string' && /^[0-4]{17}$/.test(x))
    )
  }

  function fatigue(s: State) {
    const { pressure, debt, reserve, boost, wet, stiff, eyes, drift } = state(s)
    const angle = ((s.t / H - 4) * Math.PI) / 12
    const phase = 13 * Math.cos(angle) + 3 * Math.cos(2 * angle)
    const breakBoost = bound((((s.pauseUntil || 0) - s.t) / H) * 30 - 100)
    const mask =
      (deps.Metabolism?.mask?.(s) || 0) * (0.96 - debt * 0.007) +
      0.22 * Math.max(boost, breakBoost) * (1 - 0.007 * debt) * (0.45 + 0.0055 * reserve)
    const spirits = (deps.Habits?.alertness(s) || 0) - Math.max(0, (s.blue || 0) - 2) * 1.5
    const sleepy = bound(pressure + phase + 0.15 * debt + 0.06 * drift - mask - spirits - 12)
    const task = Math.max(0, stiff - 55, eyes - 55, wet - 55)
    const fatigue = bound(0.86 * (100 - reserve) + 0.55 * debt + 0.8 * Math.max(0, pressure - 63) + 0.22 * task)
    const level = grade(Math.max(fatigue, sleepy, debt))
    return { pressure, phase, reserve, mask, debt, fatigue, sleepy, level }
  }

  function tired(s: State) {
    const f = fatigue(s)
    return f.fatigue >= 60 || f.sleepy >= 60 || f.pressure >= 76 || f.debt >= 52
  }

  function collapseRisk(s: State) {
    if (sleeping(s)) return 0
    const p = state(s)
    const stretch = Math.max(0, p.danger - 4) / 36
    const debt = Math.max(0, p.debt - 70) / 30
    const pressure = Math.min(1, Math.max(0, p.pressure - 60) / 25)
    const shortage = Math.min(1, Math.max(0, 5 - sleepHours(s)) / 3)
    return -Math.expm1(-0.1 * stretch ** 3 - 0.01 * (debt * pressure) ** 2 * shortage)
  }

  function exhausted(s: State) {
    const risk = collapseRisk(s)
    return risk > 0 && deps.seedAt(s.seed, 4590000 + s.t / H, 'sleep.collapse') / 2 ** 32 < risk
  }

  function workDelay(s: State) {
    const p = state(s),
      f = fatigue(s)
    const load = Math.max(f.fatigue, f.sleepy, p.eyes, p.stiff, p.wet)
    return (
      (load >= 88 ? 20 : load >= 70 ? 10 : 0) +
      (deps.Metabolism?.slower?.(s) || 0) +
      (deps.Rhinitis?.drag?.(s) || 0)
    )
  }

  function sleepDelay(s: State) {
    const p = state(s)
    const unease = Math.max(p.grit, p.wet, p.drift, s.blue >= 3 ? Math.min(p.quiet, repetition(s)) : 0)
    return unease >= 90 ? 30 : unease >= 70 ? 15 : 0
  }

  function weather(s: State, api: Observations) {
    const w = api.weather?.(s)
    if (w) return w
    const f = api.forecast?.(s) || {}
    const temp = api.temperature?.(s) ?? f.low ?? 0
    return {
      temp,
      feel: temp,
      wind: 0,
      gust: 0,
      rh: 60,
      visibility: 15,
      sky: f.sky,
      precip: f.storm ? 1.5 : f.sky === '小雪' ? 0.3 : 0,
    }
  }

  function shelter(s: State) {
    if (s.asleep) return '过夜中'
    if (s.warming) return '门厅内'
    if (s.labor === 'outside') return ''
    if (s.labor === 'drive') return '驾驶室内'
    return s.labor === 'inside' || s.inside || s.mode === 'office' ? '室内' : ''
  }

  const effort = (s: State) => deps.Metabolism?.movementCost(s) ?? 1
  function lift(s: State, count: number) {
    if (!count) return
    const p = ensure(s)
    const demand =
      (0.033 * count + 0.005 * count ** 2) *
      (s.items.gloves ? 0.87 : 1) *
      (1 + 0.005 * p.debt + 0.003 * p.stiff) *
      deps.hand(s) *
      (deps.Conditioning?.exertion(s) ?? 1)
    p.reserve = relax(p.reserve, 0, demand * effort(s))
    p.stiff = relax(p.stiff, 100, 0.6 * demand)
    Hydration.addThirst(s, 2 * count)
  }
  const sleeping = (s: State) => !!s.asleep
  function qualityOf(s: State, p: PhysiologyState) {
    return (
      (deps.Rhinitis?.sleep?.(s) ?? 1) *
      (deps.Metabolism?.sleep?.(s) ?? 1) *
      (s.sleepQuality ?? 1) *
      (1 - 0.15 * Number(s.rest < 0) - 0.0008 * p.drift - 0.0007 * p.wet)
    )
  }
  function integrate(s: State, seconds: number, motion?: Motion) {
    if (!(seconds > 0)) return
    const p = (s.physio ??= initial(s, seconds / H))
    if (p.clock === s.t) return
    const began = s.t - seconds
    if (p.clock !== began) p.window = 0
    p.clock = s.t
    p.breaks ??= []
    const span = seconds / H
    if (motion) {
      const [back, hand, focus] = motion
      const dark = (s.t / H) % 24 < 7 || (s.t / H) % 24 > 17
      const demand = (0.4 * back + 0.4 * hand + 0.2 * focus) * span
      p.stiff = relax(p.stiff, 100, 0.09 * back * span)
      p.eyes = relax(p.eyes, 100, (dark ? 0.165 : 0.105) * focus * span)
      spendReserve(s, p, 0.066 * demand, span)
      s.effort = (s.effort || 0) + demand * 60
    }
    if (s.walking && s.walking !== 'porch')
      p.reserve = relax(p.reserve, 0, 0.082 * span * (deps.Conditioning?.exertion(s) ?? 1) * effort(s))
    if (s.streaming) p.eyes = relax(p.eyes, 100, 0.25 * span)
    const quality = sleeping(s) ? qualityOf(s, p) : 0
    p.window = Math.min(1, (p.window || 0) + quality * span)
    if (!sleeping(s)) p.pressure = relax(p.pressure, 100, span / 18.2)
    if (quality > 0) {
      const ceiling = 100 - 30 * (s.conditioning?.difficulty || 0)
      const recovery =
        0.17 *
        (deps.Metabolism?.restore?.(s) ?? 1) *
        (deps.Pantry?.recovery(s) ?? 1) *
        quality *
        (1 - 0.005 * p.debt) *
        (1 - 0.001 * repetition(s))
      let credit = quality * span
      let gain = recovery * span
      const cycle = s.sleepCycle
      if (cycle && s.sleepStart !== undefined) {
        const end = s.sleepStart + cycle.ends[cycle.count] * 60
        const fraction = Math.min(1, Math.max(0, (end - began) / seconds))
        const held = 0.35
        cycle.pending += credit * fraction * held
        cycle.reserve += gain * fraction * held
        credit *= 1 - held
        gain *= 1 - held
        if (s.t >= end) {
          credit += cycle.pending
          gain += cycle.reserve
          cycle.count++
          cycle.pending = quality * span * (1 - fraction) * held
          cycle.reserve = recovery * span * (1 - fraction) * held
        }
      }
      if (s.recline) s.restored = (s.restored || 0) + credit * 60
      p.pressure = relax(p.pressure, 0, credit / 4.2)
      p.reserve = relax(p.reserve, ceiling, gain)
    }
  }
  function record(s: State, start: number, minutes: number) {
    if (minutes < 15) return false
    const p = ensure(s)
    const times = (p.breaks || []).filter((x) => x[0] > s.lastRest && s.t - x[0] <= 18 * H)
    const long = (s.t - start) / 60
    times.push([s.t, Math.min(long, minutes)])
    const rested = times.reduce((n, x) => n + x[1], 0) >= 270
    p.breaks = rested ? [] : times
    if (rested) s.lastRest = s.t
    return rested
  }
  const sleepHours = (s: State) => (s.physio?.window || 0) + (s.physio?.sleep || []).reduce((a, b) => a + b, 0)
  function sleepCycle(s: State, p: PhysiologyState) {
    if (p.clock !== s.t) integrate(s, H)
    const quality = p.window
    p.window = 0
    p.sleep.push(quality)
    if (p.sleep.length > 24) p.sleep.shift()
    const slept = p.sleep.reduce((a, b) => a + b, 0)
    const gap = p.sleep.length < 24 ? 0 : Math.max(0, 1 - slept / 7.5)
    if (sleeping(s)) {
      p.debt = relax(p.debt, 0, quality * (0.026 + 0.006 * Math.min(4, Math.max(0, slept - 6))))
    } else if (gap) {
      p.debt = relax(p.debt, 100, 0.042 * gap ** 1.5 * (1 + 0.008 * p.debt))
    } else if (slept >= 7.5) p.debt = relax(p.debt, 0, 0.006)
    p.danger = bound(p.danger + (sleeping(s) ? -Math.round(5 * quality) : p.pressure >= 76 ? 1 : -1))
    const hour = (s.t / H) % 24
    const offCycle = sleeping(s) ? hour >= 10 && hour <= 17 : hour >= 1 && hour <= 5
    p.drift = offCycle ? relax(p.drift, 100, 0.055) : relax(p.drift, 0, 0.013)
  }

  function spendReserve(s: State, p: PhysiologyState, work: number, span: number) {
    const need = Math.max(s.chill || 0, s.thirst || 0, 2 * (s.empty || 0), p.wet * 0.8) / 100
    const load = (work && s.labor !== 'drive' ? work * effort(s) : work) + 0.025 * need ** 2 * span
    const burden =
      (1 + 0.6 * need ** 2 + (p.debt / 100) ** 2 + 0.35 * (p.pressure / 100) ** 3) *
      (deps.Conditioning?.exertion(s) ?? 1)
    p.reserve = relax(p.reserve, 0, load * burden)
  }

  function exertion(s: State, p: PhysiologyState, w: Report, motion: Motion | undefined) {
    const working = !sleeping(s) && !!s.labor
    const outside = !shelter(s)
    const open = outside ? (s.labor === 'outside' ? 1 : 0.18) : 0
    const gear = deps.Outfit?.effects(s)
    const damp =
      open *
      (gear?.rain ?? 1) *
      (deps.Provisions?.packed(s, 'd30') ? 0.76 : 1) *
      Math.min(0.27, w.precip * 0.18 + (w.precip > 0 ? 0.04 : 0))
    const drying = (gear?.drying ?? 1) * (sleeping(s) ? 0.06 : !open ? 0.14 : w.rh < 70 ? 0.08 : 0.025)
    const cloth = deps.Moisture?.sorption(s) || { uptake: 1, drying: 1 }
    p.wet = damp ? relax(p.wet, 100, damp * cloth.uptake) : relax(p.wet, 0, drying * cloth.drying)
    const friction = p.wet * 0.00045 + open * (0.012 + Math.max(0, 45 - w.rh) * 0.001)
    p.grit = friction > 0.006 ? relax(p.grit, 100, friction) : relax(p.grit, 0, 0.018)
    if (!motion) {
      const drive = working && s.labor === 'drive'
      const focus = s.reading || s.streaming || (working && s.labor !== 'outside')
      const dark = (s.t / H) % 24 < 7 || (s.t / H) % 24 > 17
      p.stiff = working
        ? relax(p.stiff, 100, drive ? 0.18 : 0.09)
        : relax(p.stiff, 0, sleeping(s) ? 0.075 : 0.045)
      p.eyes = focus
        ? relax(p.eyes, 100, 0.105 + (dark ? 0.06 : 0) + (drive && w.visibility < 3 ? 0.05 : 0))
        : relax(p.eyes, 0, sleeping(s) ? 0.2 : 0.095)
      if (!sleeping(s)) {
        const ceiling = 100 - 30 * (s.conditioning?.difficulty || 0)
        spendReserve(s, p, working ? (outside ? 0.085 : drive ? 0.053 : 0.066) : 0, 1)
        if (!working) p.reserve = relax(p.reserve, ceiling, 0.02 * (1 - 0.008 * p.debt))
      }
    }
    p.boost = relax(p.boost, 0, sleeping(s) ? 1.6 : 0.58)
    if (working) p.boost = Math.max(p.boost, 0.45 * p.reserve)
  }

  function connection(s: State, p: PhysiologyState) {
    const last = s.trail?.at(-1)
    const conversation = last?.kind === 'meet' && last.end > p.at && last.end <= s.t
    const changed = s.brightAt > p.at && s.brightAt <= s.t
    if (conversation) p.quiet *= 0.35
    else if (changed) p.quiet *= 0.78
    else if (!s.asleep) p.quiet = relax(p.quiet, 100, 0.012)
    if (changed && !s.asleep) {
      p.boost = Math.max(p.boost, 45)
      p.stiff *= 0.8
      p.eyes *= 0.8
    }
  }

  function tick(s: State, api: Observations = {}, motion?: Motion) {
    if (s.t % H || s.physio?.at === s.t) return
    const p = (s.physio ||= initial(s, 1))
    const previous = p.frames.at(-1)
    const danger = p.danger
    sleepCycle(s, p)
    exertion(s, p, weather(s, api), motion)
    connection(s, p)
    p.at = s.t
    const next = levels(s, api).join('')
    p.frames.push(next)
    if (p.frames.length > 7) p.frames.shift()
    if (s.asleep || !api.note) return
    for (const [index, title, text] of alerts) {
      if (next[index] >= '3' && (!previous || previous[index] < '3')) api.note(s, title, text)
    }
    if (danger < 4 && p.danger >= 4)
      api.note(s, '断了片刻', '明明睁着眼，刚才那几秒却怎么都想不起来。已经太久没好好睡了。')
    if (danger < 16 && p.danger >= 16)
      api.note(s, '胸口一阵乱跳', '心跳突然又重又快，眼前暗了下去。扶稳了，好一会儿才看清东西。')
    if (next[9] === '4' && previous?.[9] !== '4') {
      api.note(
        s,
        '好几晚没歇够',
        '刚才已经核过一遍的单子，又从头看起。再这么熬下去，可能会倒下。要留出几晚补觉。'
      )
    }
  }

  const alerts = [
    [4, '手上慢了', '还能接上话，手里的纸箱却得分两次挪。歇一会儿，别再连轴转。'],
    [9, '少睡的几晚', '闹钟响完，还以为是昨天。翻到昨晚核过的单子，又算了一遍。'],
    [10, '袖口湿透', '袖口沉甸甸的，手背也开始发凉。找个门厅晾一晾。'],
    [11, '肩膀发紧', '拿随车本的时候，转身都得侧着挪。不妨停下伸个懒腰。'],
    [14, '看串了行', '回单末尾那串小字看了两遍，还是容易串行。抬眼看看远处。'],
    [16, '衣领磨得慌', '衣领一碰脖子就发痒。找水池洗把脸，擦一擦领口。'],
  ] as const

  function levels(s: State, api: Observations) {
    const p = state(s),
      f = fatigue(s)
    const burden = (s.strain || 0) + Math.max(0, (s.effort || 0) - 240)
    const arms = api.soreness?.(s) ?? rank(burden, 90, 180, 300, 361)
    const hungry = elapsed(s, 'lastMeal') * (1 - Math.max(0, (deps.Metabolism?.satiety(s) ?? 0) - 0.25))
    const appetite = deps.Metabolism?.appetite(s) || 0
    return [
      Math.max(rank(hungry, 6, 12, 18, 24), rank(appetite, 0.37, 0.63, 0.87, 0.99)),
      rank(s.thirst ?? 0, 25, 50, 75, 90),
      rank(s.chill ?? 0, 25, 50, 75, 90),
      Math.max(grade(f.sleepy), rank(elapsed(s, 'lastRest'), 16, 21, 30, 46)),
      grade(f.fatigue),
      Math.max(arms, burden >= 360 ? 4 : 0),
      rank(s.blue, 1, 3, 6, 8),
      rank(s.empty, 4, 12, 24, 36),
      rank(s.cold, 1, 2, 3, 4),
      rank(p.debt, 12, 28, 48, 72),
      grade(p.wet),
      grade(p.stiff),
      grade(repetition(s)),
      grade(p.drift),
      grade(p.eyes),
      grade(p.quiet),
      grade(p.grit),
    ]
  }

  const scales = [
    [
      '饥饿',
      '不饿|有些空|肚子在叫|饿得发慌|胃里饿得疼',
      '肚子里还有些饱意。|胃里空了一块，开始想吃的。|隔着外套都能听见肚子咕噜响。|胃里一阵阵收紧，手也有点抖。|胃里一阵阵抽得疼。',
      '可以先吃带着的便当。手头紧时看看附近有没有互助餐。',
    ],
    [
      '口渴',
      '不渴|嘴唇有点干|口干|嗓子发涩|说话费劲',
      '嘴里还润着。|不自觉地抿了几次嘴。|舌尖扫过上颚，干得发黏。|咽一口唾沫，嗓子里直发紧。|张了张口，声音又轻又哑。',
      '留意水壶里的余量，经过饮水点时可以接水。',
    ],
    [
      '日间受寒',
      '手是暖的|指尖微凉|手背发冷|指节不灵|手指僵硬',
      '指尖和掌心一样暖。|指尖碰到掌心，凉丝丝的。|手背发紧，直想往袖子里缩。|试了两下，手指才弯过来。|手指蜷着，怎么也握不紧。',
      '在门厅里能暂时回暖。睡觉时的保温还得另做准备。',
    ],
    [
      '困意',
      '清醒|打了个哈欠|眼皮发沉|直犯困|几乎睁不开眼',
      '眼睛睁着很轻松。|刚打完哈欠，眼角还带着泪。|眨一下眼就想多闭一会儿。|头不自觉地点了两下。|才睁开眼，眼皮又合上了。',
      '清醒时长和昼夜节律都会影响困意。短歇只能暂时提神。',
    ],
    [
      '疲劳',
      '有劲|想坐一会儿|动作慢了|提不起劲|很难集中',
      '抬手迈步都很轻快。|站着时总想找个地方靠一靠。|刚站直就想再坐下。|胳膊和腿都沉甸甸的。|刚想好的事，转眼就忘了一半。',
      '劳动、缺餐和欠觉都会消耗体力。班间可以歇脚。',
    ],
    [
      '手臂负担',
      '轻松|手心发酸|手臂发沉|常要停手|抬手都费劲',
      '握拳再松开，手心不酸。|手指一收紧，掌心就发酸。|胳膊抬久了直往下坠。|抬起手没一会儿就得放下。|想把手举到肩头，胳膊直打颤。',
      '搬抬和返工会累积负担。下一班可以找少搬运的活。',
    ],
    [
      '心情',
      '松快|有点闷|不想动|心里堵得慌|坐立不安',
      '心里还算平静。|刚刚又叹了口气。|对什么都打不起兴致。|心里像压了块石头。|坐着也烦，站起来也烦。',
      '收工后可以走走，或找一处喜欢的地方歇脚。',
    ],
    [
      '连日缺餐',
      '吃得够|有几顿凑合|皮带松了|腿脚发软|快撑不住',
      '没有饿得发虚的感觉。|有几顿没吃饱。|裤腰有些空，皮带往里收了一眼。|膝盖发软，站久了直晃。|腿使不上力，眼前一阵阵发黑。',
      '看看近几天的饭量。互助餐只能顶一阵，还得安排接下来的几顿。',
    ],
    [
      '夜间受冻',
      '睡着时不冷|睡着时发冷|被角总凉|几次冻醒|冻得直抖',
      '睡着时没怎么觉着冷。|睡着时脚底一阵凉。|翻身时总想把手藏进袖子里。|冻醒时肩膀缩得发酸。|醒了有一阵，身上还在抖。',
      '下一觉优先找暖和的睡处，睡前核对一下供暖和电量。',
    ],
    [
      '睡眠积欠',
      '歇得够|少睡了些|没睡够|醒来也累|困得发懵',
      '没觉得缺觉。|这觉醒得早了点。|一停下来就想再睡一觉。|刚起身就觉得没歇过。|一恍神，连刚才做到哪儿都想不起来。',
      '短歇不能补足睡眠。接下来几次休息都留够睡觉的时间。',
    ],
    [
      '衣物潮湿',
      '干爽|袖口微潮|摸着湿|袖口沉重|里外湿透',
      '衣料摸着干爽。|袖口靠手腕的地方有些潮。|衣角摸着又湿又凉。|一抬胳膊，袖口往下坠。|衣服贴在身上，里层也湿了。',
      '雨雪天露天干活容易打湿衣袖，可以借门厅晾衣。',
    ],
    [
      '肩背僵硬',
      '灵活|有点紧|拧身发紧|转身费劲|坐不住了',
      '转身时肩背很松。|肩膀往后一收，有一点紧。|腰一转，肩背跟着绷起来。|回头看时得连身子一起转。|背上僵得厉害，换了好几个姿势。',
      '久坐和重复操作都会加重僵硬。放下手里的活，活动肩背。',
    ],
    [
      '饭菜重复',
      '有变化|又是这份|有些吃腻|连吃了好几顿|闻到就腻',
      '嘴里没留下腻味。|刚吃过这个味道。|吃了几口就觉得腻。|这味道连着几顿都一样。|一闻见这味道就没了胃口。',
      '看看近几天最常吃的配菜和酱汁，换个味道试试。',
    ],
    [
      '作息错位',
      '睡醒有精神|睡点有些乱|白天犯困|昼夜颠倒|睡意没准头',
      '睡醒时脑子还清楚。|最近入睡的时刻不大一样。|天还亮着就直打哈欠。|天黑了还很清醒，白天却总困。|想睡时睡不着，忙起来又犯困。',
      '凌晨清醒和白天补觉都会影响作息。给睡眠留一段相对固定的时间。',
    ],
    [
      '用眼负担',
      '看得轻松|有点涩|字看着累|容易串行|反复看错行',
      '看小字也很清楚。|眨眼时有点涩。|盯着字看了一会儿，眼睛发酸。|读到行尾，视线总滑到下一行。|同一行反复看，还是看串了。',
      '室内细活和夜间行车容易累眼，可以停下来看看远处。',
    ],
    [
      '独处感',
      '自在|周围很静|想找人说话|觉得孤单|想听个熟声',
      '独自待着也挺自在。|耳边安安静静的。|有句话在嘴边，想说给谁听。|好一阵没跟人聊过天了。|周围有动静，还是想听见熟人的声音。',
      '可以找街坊聊聊，或写几行近况。',
    ],
    [
      '衣领摩擦',
      '没感觉|有点痒|领口发涩|磨得不舒服|碰着就难受',
      '衣领贴着脖子，没觉得磨。|领口蹭过的地方有点痒。|布料发硬，擦过脖子有点涩。|一扭头，脖子后面就磨得慌。|衣领轻轻一碰，皮肤就刺痛。',
      '衣物潮湿和露天劳动会加重摩擦，洗漱和晾衣能缓解。',
    ],
  ]
  function observe(s: State, tier = 0, api: Observations = {}) {
    const p = state(s),
      f = fatigue(s),
      current = levels(s, api)
    const first = p.frames.length === 7 ? p.frames[0] : ''
    const limit = tier >= 2 ? scales.length : 7
    const index = (n?: number) => Math.round(bound(n || 0))
    const scores =
      tier >= 2
        ? [
            null,
            index(s.thirst),
            index(s.chill),
            index(f.sleepy),
            index(f.fatigue),
            Math.round((s.strain || 0) + Math.max(0, (s.effort || 0) - 240)),
            s.blue || 0,
            s.empty || 0,
            index((s.cold || 0) * 20),
            index(p.debt),
            index(p.wet),
            index(p.stiff),
            index(repetition(s)),
            index(p.drift),
            index(p.eyes),
            index(p.quiet),
            index(p.grit),
          ]
        : []
    return scales
      .flatMap(([name, labels, sensations, help], i) => {
        const level = current[i]
        if (i >= limit && level < 3) return []
        const thin = i === 2 && s.thermalReserve < 0.35 && level < 2
        const reading = thin ? '暖意留不住' : labels.split('|')[level]
        const row: Row = {
          name,
          level,
          reading,
          detail: thin ? '手才暖了一会儿，又凉了。' : sensations.split('|')[level],
        }
        if (tier >= 2) {
          if (i === 0) row.detail += '距上顿饭 ' + elapsed(s, 'lastMeal').toFixed(1) + ' 小时。'
          else row.score = scores[i]
          row.history = p.frames.map((frame) => Number(frame[i]))
          if (i === 9 && p.sleep.length === 24)
            row.detail += '近一天有效睡眠约 ' + p.sleep.reduce((a, b) => a + b, 0).toFixed(1) + ' 小时。'
          if (first) {
            const change = level - Number(first[i])
            row.detail += change === 0 ? '与六小时前同档。' : change > 0 ? '比六小时前加重。' : '比六小时前好转。'
          } else row.detail += '趋势待记。'
        }
        if (tier >= 3 && (level || thin)) {
          if (i === 3 && f.mask >= 5 && current[9]) row.detail += '眼下提了神，欠觉还在。'
          const delay = i === 4 ? workDelay(s) : 0
          if (delay) row.detail += '当前货运估计多用 ' + delay + ' 分钟。'
          row.detail += help
        }
        return [row]
      })
      .sort((a, b) => b.level - a.level)
  }

  function environment(s: State, tier = 0, api: Observations = {}) {
    const w = weather(s, api),
      place = shelter(s)
    const outside = place ? place + '，看的是外面的情形。' : ''
    const rows = [
      [
        '室外寒意',
        rank(-w.feel, 0, 8, 16, 25),
        '温和|有凉意|脸颊发冷|刺骨|冷得难熬',
        w.feel + '°C',
        '脸上没什么凉意。|脸颊有点凉。|露在外面的皮肤有点刺痛。|风一吹，脖子就往衣领里缩。|呼出的白气贴着脸，脸颊冻得发疼。',
        '风会带走热量。门厅里能暂时避风。',
      ],
      [
        '雨雪沾衣',
        rank(w.precip, 0.05, 0.4, 1, 2),
        '没有雨雪|零星飘落|雨雪不断|雨雪很密|雨雪很大',
        w.precip + ' 毫米/时',
        '眼下没有雨雪落下来。|偶尔有几滴水或雪花落下来。|路面上不断有新的湿痕。|雨雪连成一片。|雨雪密得快看不清对面。',
        '露天停留越久，衣袖越容易湿。可以找地方晾干。',
      ],
      [
        '阵风',
        rank(w.gust, 4, 7, 11, 16),
        '风轻|有风|风急|阵风很紧|强风不停',
        w.gust + ' 米/秒',
        '几乎听不到风声。|风声时断时续。|一阵风卷着地上的碎纸跑。|风声一下高过一下。|风刮得呼呼响。',
        '阵风会加重露天工位的寒意，接班前可以看一眼风向。',
      ],
      [
        '街面视距',
        rank(-w.visibility, -10, -5, -2, -1),
        '看得远|远处模糊|看不清街尾|轮廓模糊|只见近处',
        w.visibility + ' 公里',
        '远处楼顶的轮廓很清楚。|远处的楼有点发灰。|街尾的楼和天色混在一起。|远处的楼只剩淡淡的影子。|近处的路牌还看得清。',
        '视距短时，盯着路面开车更费眼。',
      ],
      [
        '街面潮湿',
        rank(w.rh + (w.precip > 0 ? 40 : 0), 55, 70, 85, 100),
        '干爽|略潮|湿润|潮气重|潮气很重',
        w.rh + '% 相对湿度',
        '空气很干。|空气里有一丝潮气。|空气里有股潮气。|脸上有点湿。|周围的空气湿漉漉的。',
        '湿度高或有雨雪时，晾衣比晴天慢。可以借门厅晾衣。',
      ],
    ] as const
    const limit = tier >= 2 ? 5 : 2
    return rows
      .flatMap(([name, level, text, value, felt, help], i) => {
        if (i >= limit && level < 3) return []
        const underCover = place && (i === 0 || i === 4)
        const reading = underCover && tier < 2 ? '在' + place : text.split('|')[level]
        const detail = underCover
          ? place + (i === 0 ? '，外面的风吹不到脸上。' : '，雨雪没有直接落在身上。')
          : outside + felt.split('|')[level]
        const row: Row = { name, level, reading, detail }
        if (tier >= 2) row.value = value
        if (tier >= 3 && level) row.detail += help
        return [row]
      })
      .sort((a, b) => b.level - a.level)
  }

  const actions = [
    ['rinse', '洗脸擦领口', 15, '减轻摩擦', 'cup', '镜子里的人抬起头，领口的盐印淡了。'],
    ['stretch', '活动肩背', 15, '松一松肩膀，暂时提神', 'gloves', '把袖口捋上去，肩膀总算松开了一点。'],
    ['look', '停下望远', 10, '歇眼，暂时提神', 'bag', '从小字上挪开眼，数了数远处亮着的窗。'],
    ['dry', '借门厅晾衣', 35, '晾干袖口和衣角', 'jacket', '衣袖搭在椅背上，水印缩成了一道细边。'],
    [
      'talk',
      '写几句近况',
      20,
      '缓一缓独处的闷劲',
      'bag',
      '写到“我这里也下雪了”，想起上次看雪的那个人。没有寄出去。',
    ],
  ] as const

  function care(s: State, cmd: string, a: string, _b: unknown, api: Actions) {
    if (cmd !== 'tend') return false
    const action = actions.find((row) => row[0] === a)
    assertRule(action, '没有这项休息安排。')
    const [, title, min, , , text] = action
    const labor = s.labor
    const warming = s.warming
    if (labor) delete s.labor
    if (a === 'dry') {
      deps.Admission?.rest(s, '晾衣', api)
      s.warming = true
    }
    try {
      api.advance(s, min, a === 'stretch' ? 'exercise' : undefined)
    } finally {
      if (labor) s.labor = labor
      if (warming === undefined) delete s.warming
      else s.warming = warming
    }
    if (s.mode === 'end' || s.failure) return true
    const p = ensure(s)
    if (a === 'rinse') p.grit *= 0.25
    if (a === 'stretch') {
      p.stiff *= 0.43
      p.boost = Math.max(70, p.boost)
    }
    if (a === 'look') {
      p.eyes *= 0.4
      p.boost = Math.max(55, p.boost)
    }
    if (a === 'dry') p.wet *= Math.pow(0.23, deps.Moisture?.sorption(s).drying ?? 1)
    if (a === 'talk') p.quiet *= 0.65
    api.note(s, title, text)
    return true
  }

  function buttons(s: State, { row }: Ui) {
    const gate = deps.Admission?.breakPlan(s)
    return actions
      .filter(([id]) => id !== 'dry' || gate?.open !== false)
      .map(([id, name, min, effect, icon]) =>
        row(
          'tend:' + id,
          id === 'dry' && gate ? '借' + gate.where + '晾衣' : name,
          effect + ' · ' + min + ' 分钟',
          '¥' + (id === 'dry' ? gate?.fee || 0 : 0),
          icon
        )
      )
      .join('')
  }

  return Object.freeze({
    integrate,
    record,
    sleepHours,
    lift,
    tick,
    care,
    observe,
    environment,
    buttons,
    fatigue,
    valid,
    tired,
    collapseRisk,
    exhausted,
    workDelay,
    sleepDelay,
  })
}
export type PhysiologyApi = ReturnType<typeof createPhysiology>
