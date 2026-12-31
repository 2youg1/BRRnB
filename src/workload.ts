import { H } from './calendar.ts'
import type { WorldState } from './state'
type State = WorldState & {
  workload?: WorkloadState
  walking?: string
  frost?: { load: number; numb: number; bite: number; pernio: number }
  physio?: { debt: number; sleep?: readonly number[] }
  sleepQuality?: number
  job?: { type?: string } | null
  bench?: { a?: unknown }
}
type Job =
  number | string | { kind?: string; type?: string; count?: number; zone?: number; academy?: boolean } | undefined
type Motion = readonly [number, number, number]
type Dependencies = {
  strain(s: State): number
  effects(s: State): { knee: number; light: number } | undefined
}
type Events = { note?(s: State, title: string, text: string): void }
export type WorkloadState = ReturnType<typeof create>
const keys = ['back', 'hand', 'focus'] as const
const names = ['腰背', '手腕', '专注']
const clamp = (x: number) => Math.max(0, Math.min(100, x))
const box = (x: number) => Math.max(0, Math.min(1, x || 0))
const create = () => ({ back: 0, hand: 0, focus: 0, bout: 0, last: 0, used: 0, at: -1, warn: 0 })
const state = (s: State) => s.workload || create()
function injure(s: State) {
  const p = (s.workload ??= create())
  p.hand = clamp(p.hand + 58)
  p.back = clamp(p.back + 36)
  s.strain = Math.min(360, (s.strain || 0) + 150)
}
const roles: Motion[] = [
  [0.48, 0.96, 0.94],
  [0.95, 1.13, 0.73],
  [0.72, 0.98, 0.61],
  [0.86, 0.88, 0.86],
  [0.62, 0.84, 0.98],
  [0.66, 0.72, 1.03],
  [1.04, 1.17, 0.84],
  [1.03, 0.79, 0.72],
  [0.48, 0.82, 0.77],
  [1.22, 0.97, 0.6],
  [0.66, 0.78, 1.08],
  [1.07, 1.08, 0.98],
  [0.6, 0.53, 0.95],
  [1.16, 0.98, 0.63],
  [1.01, 1.05, 0.79],
  [0.53, 0.78, 0.86],
  [0.64, 0.61, 0.93],
  [0.81, 0.79, 1.02],
  [0.97, 1.1, 0.86],
  [0.64, 0.61, 0.68],
  [0.51, 0.71, 0.81],
  [1.12, 0.95, 0.65],
  [0.72, 0.85, 1.04],
  [0.55, 0.86, 0.98],
]
const local: Motion = [0.92, 0.9, 0.63]
const night: Motion = [0.6, 0.49, 1.1]
const drive: Motion = [0.83, 0.55, 1.07]
const commute: Motion = [0.42, 0.22, 0.55]
function handling(count?: number) {
  const n = Math.min(4, Math.max(1, count || 1))
  return [1.1 + 0.18 * n, 0.94 + 0.12 * n, 0.62]
}
function target(job: Job): Motion {
  const info = typeof job === 'object' ? job : undefined
  if (job === 'bar') return [0.82, 1.24, 1.08]
  if (job === 'academy' || info?.academy || info?.kind === 'academy') return night
  if (job === 'local' || info?.type === 'local' || info?.kind === 'local') return local
  if (job === 'drive' || info?.kind === 'drive' || info?.count) {
    const cargo = handling(info?.count)
    return [0.68 + 0.32 * cargo[0], 0.42 + 0.32 * cargo[1], drive[2]]
  }
  return roles[typeof job === 'number' ? job : (info?.zone ?? -1)] || [1, 1, 1]
}
function motion(s: State, key: string) {
  if (s.walking === 'walk' && s.parking?.hold) return [0.32, 0.8, 0.42]
  if (key === 'travelMinutes') return s.garage?.type === 'none' ? [0.2, 0.06, 0.14] : commute
  if (s.labor === 'drive') return drive
  if (s.labor === 'outside' && s.job?.count) return handling(s.job.count)
  if (s.bench) return target(s.bench.job)
  if (s.shift) return target(s.shift)
  return s.job?.type === 'local' ? local : [0.58, 0.43, 0.5]
}
export function createWorkload(deps: Dependencies) {
  const need = (s: State) =>
    Math.max(box((s.empty || 0) / 40), box(deps.strain(s)), box(((s.t - (s.lastMeal ?? s.t)) / H - 10) / 14))
  const cold = (s: State) =>
    box(Math.max((s.frost?.load || 0) / 90, (s.chill || 0) / 100, 1 - (s.thermalReserve ?? 1)))
  const debt = (s: State) => box((s.physio?.debt || 0) / 80)
  const grade = (x: number) => (x >= 75 ? 4 : x >= 52 ? 3 : x >= 33 ? 2 : x >= 16 ? 1 : 0)
  function dominant(p: WorkloadState) {
    return p.back >= p.hand && p.back >= p.focus ? 0 : p.hand >= p.focus ? 1 : 2
  }
  function log(s: State, minutes: number, key = 'workMinutes', load?: Motion) {
    if (!(minutes > 0 && Number.isFinite(minutes))) return
    const p = (s.workload ??= create())
    const task = load || motion(s, key)
    const worked = key === 'workMinutes'
    const rush = s.bench?.command === 'clockout' && Number(s.bench.a) === 1
    const chill = cold(s),
      nutrition = need(s),
      lack = debt(s)
    const handCold = Math.max(
      chill,
      box((s.frost?.numb || 0) / 100),
      box(((s.frost?.bite || 0) + 0.5 * (s.frost?.pernio || 0)) / 100)
    )
    const hour = (s.t / H) % 24
    const dark = hour <= 6 || hour > 22
    const cost = [
      1 + 0.22 * chill + 0.14 * nutrition,
      1 + 0.33 * handCold + 0.1 * nutrition,
      1 + 0.42 * lack + 0.2 * Number(dark) + 0.17 * nutrition,
    ]
    const gear = deps.effects(s)
    if (gear) {
      cost[0] *= gear.knee
      if (dark) cost[2] *= gear.light
    }
    const h = minutes / 60
    const span = (worked ? 1 : 0.48) * h
    const accrued = (x: number) => Math.max(0, x - 3) ** 2
    const push = ((accrued(p.bout + span) - accrued(p.bout)) * 0.05) / span
    for (const [i, k] of keys.entries()) {
      const gain = 7.5 * task[i] * h * cost[i] * (1 + push + (rush ? 0.28 : 0))
      p[k] = clamp(p[k] + gain)
    }
    p.used = Math.min(60, p.used + minutes)
    p.bout = Math.min(16, p.bout + span)
    if (worked) p.last = s.t
  }
  function tick(s: State, api: Events = {}) {
    const p = s.workload
    if (!p || s.t % H || p.at === s.t) return
    const free = box(1 - p.used / 60)
    p.used = 0
    p.at = s.t
    const sleep = box(s.physio?.sleep?.at(-1) ?? (s.asleep ? (s.sleepQuality ?? 1) : 0))
    const quiet = box(((s.t - p.last) / H - 15) / 10)
    const healing = free * (1 - 0.31 * need(s)) * (1 - 0.27 * debt(s)) * (1 - 0.25 * cold(s))
    const rest = 0.009 + 0.015 * sleep + 0.03 * quiet
    p.back *= Math.exp(-healing * rest)
    p.hand *= Math.exp(-healing * (rest + 0.0015))
    p.focus *= Math.exp(-healing * (0.011 + 0.024 * sleep + 0.024 * quiet))
    p.bout *= Math.exp(-free * (0.39 + 0.35 * sleep))
    const i = dominant(p),
      severity = grade(p[keys[i]])
    if (severity > p.warn && severity >= 3 && !s.asleep)
      api.note?.(s, ['伸直腰', '松开手', '停下看一眼'][i], sensation(s))
    if (severity >= 3 || severity <= 1) p.warn = severity
  }
  function assessment(s: State, job: Job) {
    const p = state(s)
    const use = target(job)
    return keys.map((k, i) => p[k] * (0.54 + 0.46 * use[i]))
  }
  function permitted(s: State, job: Job) {
    if (!s.workload) return ''
    const check = assessment(s, job)
    const load = Math.max(...check)
    if (load < 69) return ''
    return (
      ['腰还直不起来，这班先放下。', '握不稳东西，这班先放下。', '看串了好几行，这班先放下。'][
        check.indexOf(load)
      ] + '歇一阵，再看轻些的活。'
    )
  }
  const penalty = (s: State, job: Job) =>
    s.workload ? Math.min(15, Math.max(0, Math.ceil((Math.max(...assessment(s, job)) - 43) * 0.5))) : 0
  const words = [
    ['腰背松快', '腰眼发紧', '起身得慢一点', '弯腰时要扶一下', '直起腰费劲'],
    ['手腕灵活', '腕子发紧', '提手勒得慌', '握把总要换手', '捏不稳细件'],
    ['头脑清楚', '心思飘了一下', '单号要看两遍', '常把相邻的行看串', '跟不上叫号了'],
  ]
  const advice = [
    '搬卸和久坐都费腰，找一班少搬的活。',
    '紧握和反复装配都费手，试试引导或值班。',
    '开车、核单都要盯得久，留一段时间好好睡。',
  ]
  function sensation(s: State) {
    const p = state(s),
      i = dominant(p)
    const level = grade(p[keys[i]])
    return level < 2 ? '' : words[i][level] + '。'
  }
  function observe(s: State, tier = 3) {
    if (tier < 2) return []
    const p = state(s)
    const entries = [
      '本季累计在途 ' + Math.round(s.travelMinutes || 0) + ' 分钟。',
      '本季累计工作 ' + Math.round(s.workMinutes || 0) + ' 分钟。',
      p.last ? '距上次干活约 ' + ((s.t - p.last) / H).toFixed(1) + ' 小时。' : '还没有上工记录。',
    ]
    return keys.map((k, i) => {
      const level = grade(p[k])
      return {
        name: names[i],
        level,
        reading: words[i][level],
        score: p[k],
        detail: entries[i] + (tier >= 3 && level ? advice[i] : ''),
      }
    })
  }
  function valid(s: State) {
    const p = s.workload
    if (p === undefined) return true
    const finite = (v: number, top: number) => Number.isFinite(v) && v >= 0 && v <= top
    return (
      !!p &&
      keys.every((k) => finite(p[k], 100)) &&
      finite(p.bout, 16) &&
      finite(p.used, 60) &&
      Number.isSafeInteger(p.at) &&
      (p.at === -1 || (finite(p.at, s.t) && p.at % H === 0)) &&
      Number.isSafeInteger(p.last) &&
      finite(p.last, s.t) &&
      Number.isInteger(p.warn) &&
      finite(p.warn, 4)
    )
  }
  return Object.freeze({
    create,
    valid,
    log,
    tick,
    injure,
    permitted,
    penalty,
    sensation,
    observe,
  })
}
export type WorkloadApi = ReturnType<typeof createWorkload>
