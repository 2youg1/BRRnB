import * as Schema from 'effect/Schema'
import type { Mutable } from 'effect/Types'
import { D, H } from './calendar.ts'
import type { WorldState } from './state'

type State = Pick<WorldState, 't' | 'asleep' | 'labor'> & {
  hydration?: HydrationState
  thirst?: number
  metabolism?: { salt: number; protein: number; stomach?: number }
}
const clip = (n: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n))
const liquidLimit = 1000
const buffer = 450
const limit = 3500
const toilet = Object.freeze({ name: '街边公厕', fee: 2, minutes: 5 })
const initial = (s: State): HydrationState => ({
  gap: clip((s.thirst || 0) * 9, 0, 900),
  pending: 0,
  recent: 0,
  load: 0,
  urge: 0,
})
const ensure = (s: State) => (s.hydration ??= initial(s))
const urge = (s: State) => s.hydration?.urge ?? 0
const day = (s: State) => Math.floor((s.t || 0) / D)
const intake = (s: State) => (s.hydration?.drinks?.day === day(s) ? s.hydration.drinks.ml : 0)
function volume(ml: number) {
  return 0.094 * Math.min(ml, 3200) + 25 * (1 - Math.exp(-Math.max(0, ml - 3200) / 750))
}
const parched = (s: State) =>
  (s.thirst || 0) >= 60 &&
  (s.hydration?.gap || 0) - (s.hydration?.pending || 0) > 850 &&
  (s.t % D < 6 * H || intake(s) < 65 * ((s.t % D) / H - 6))
function fill(s: State, amount: number) {
  ensure(s).urge = clip(urge(s) + amount, 0, 100)
}
function addThirst(s: State, amount: number) {
  const before = s.thirst || 0
  const after = clip(before + amount, 0, 100)
  if (after > before) fill(s, (after - before) * 0.1)
  s.thirst = after
}
function relieve(s: State) {
  ensure(s).urge = 0
}
function sensation(s: State) {
  const n = urge(s)
  return n >= 90 ? '快憋不住了' : n >= 75 ? '尿急，想找厕所' : n >= 50 ? '有些尿意' : ''
}
function pressure(gap: number) {
  const x = clip((gap - 850) / 1600)
  return x * x * (3 - 2 * x)
}
const strain = (s: State) =>
  s.hydration?.load === undefined ? 0 : 0.4 * pressure(s.hydration.gap) + 0.6 * s.hydration.load
const fullness = (s: State) => (s.hydration?.gastric ?? 0) * 0.42
const excessLiquid = (ml: number) => Math.max(0, ml - 560)
const distension = (s: State) => clip(excessLiquid(s.hydration?.gastric ?? 0) / 340)
const sloshing = (s: State) => (distension(s) > 0.2 ? '肚子里晃着水，直想打嗝。' : '')
function gate(s: State, ml: number) {
  if (!Number.isFinite(ml) || ml <= 0) return '杯子里的分量不对。'
  if ((s.hydration?.recent || 0) + ml > liquidLimit) return '肚子里还晃着水，缓一阵再喝。'
  return (s.metabolism?.stomach ?? 0) + (s.hydration?.gastric ?? 0) + ml > 1700
    ? '胃里撑得慌，这一杯也喝不下。'
    : ''
}
function take(s: State, ml: number, alcohol = false, liquid = ml, kcal = 0) {
  if (!ml) return
  const p = ensure(s)
  if (liquid > 0) {
    p.gastric = Math.min(liquidLimit, (p.gastric ?? 0) + liquid)
    if (kcal > 0) p.rich = Math.min(p.gastric, (p.rich ?? 0) + Math.min(liquid, kcal / 0.8))
    const before = intake(s)
    p.drinks = { day: day(s), ml: before + liquid }
    const extra = volume(p.drinks.ml) - volume(before)
    p.filtering = (p.filtering || 0) + extra
  }
  const net = ml * (alcohol ? 0.54 : 1)
  p.pending = clip(p.pending + net, 0, 5000)
  p.recent = clip(p.recent + liquid, 0, liquidLimit)
  s.thirst = clip((s.thirst || 0) - net * 0.086, 0, 100)
}
function loss(s: State, ml: number) {
  const p = ensure(s)
  p.gap = clip(p.gap + ml, -buffer, limit)
}
function advance(s: State, h: number, cost: { base: number; cold: number }) {
  if (h <= 0) return
  const p = ensure(s)
  const salt = clip(((s.metabolism?.salt || 0) - 2150) / 3400)
  const protein = clip(((s.metabolism?.protein || 0) - 75) / 80)
  const rate = 46 + Math.max(0, cost.base - 95) * 0.65 + cost.cold * 0.3 + salt * 14 + protein * 10
  while (h > 0) {
    const dt = Math.min(h, 0.25)
    const before = p.gastric ?? 0
    const rich = p.rich ?? 0
    const slower = rich * 2 ** (-dt / 0.75)
    const remaining = (before - rich) * 2 ** (-dt * 4) + slower
    if (slower >= 0.01) p.rich = slower
    else delete p.rich
    if (remaining >= 0.01) p.gastric = remaining
    else delete p.gastric
    const surplus = clip((p.pending - p.gap - buffer) / buffer)
    const rush = (excessLiquid(before) - excessLiquid(remaining)) * surplus
    const absorbed = p.pending * (1 - Math.exp(-dt / 0.55))
    p.pending -= absorbed
    if (p.filtering) {
      const filtered = p.filtering * (1 - Math.exp(-(dt + rush / 2400) / 0.75))
      p.filtering -= filtered
      if (p.filtering < 0.001) delete p.filtering
      fill(s, filtered)
    }
    p.recent *= Math.exp(-dt / 1.35)
    const clearance = 35 * Math.exp(-Math.max(0, p.gap) / 760) + Math.max(0, -p.gap) / 1.1
    p.gap = clip(p.gap + (rate + clearance) * dt - absorbed, -buffer, limit)
    const target = pressure(p.gap)
    p.load += (target - p.load) * (1 - Math.exp(-dt / (target > p.load ? 12 : 5)))
    h -= dt
  }
}
function tick(s: State) {
  const base = s.asleep ? 1 : s.labor === 'outside' ? 11 : s.labor === 'inside' ? 8 : s.labor === 'drive' ? 6 : 5
  const p = s.hydration
  const signal = p ? clip((p.gap - p.pending - 450) * 0.07, 0, 94) * clip(1 - p.recent / 990) : 0
  const floor = signal * (s.asleep && p ? 0.65 + 0.35 * pressure(p.gap) : 1)
  addThirst(s, Math.max(base, floor - (s.thirst || 0)))
}

const range = (minimum: number, maximum: number) => Schema.Finite.check(Schema.isBetween({ minimum, maximum }))
const percent = range(0, 100)
const record = Schema.Struct({
  gap: range(-buffer, limit),
  pending: range(0, 5000),
  recent: range(0, liquidLimit),
  gastric: Schema.optional(range(0, liquidLimit)),
  rich: Schema.optional(range(0, liquidLimit)),
  urge: Schema.optional(percent),
  filtering: Schema.optional(range(0, 700)),
  drinks: Schema.optional(
    Schema.Struct({ day: Schema.Int.check(Schema.isGreaterThanOrEqualTo(0)), ml: range(0, 30000) })
  ),
  load: range(0, 1),
})
export type HydrationState = Mutable<typeof record.Type>
const isThirst = Schema.is(percent)
const isRecord = Schema.is(record)
function valid(s: State) {
  if (s.thirst !== undefined && !isThirst(s.thirst)) return false
  const p = s.hydration
  return (
    p === undefined ||
    (isRecord(p) &&
      (p.rich ?? 0) <= (p.gastric ?? 0) &&
      (p.gastric ?? 0) <= p.recent &&
      (!p.drinks || p.drinks.day <= day(s)))
  )
}
export const Hydration = Object.freeze({
  advance,
  take,
  gate,
  strain,
  valid,
  loss,
  fullness,
  distension,
  sloshing,
  tick,
  intake,
  parched,
  addThirst,
  urge,
  fill,
  relieve,
  sensation,
  toilet,
})
