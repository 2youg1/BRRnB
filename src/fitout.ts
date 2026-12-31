import { bedHeight, sleeperCm, type Linen } from './bedding.ts'
import { connections, timerSeconds } from './fit-energy.ts'
import { onLid, pack, unpack, packedCorrectly } from './luggage.ts'
import * as Result from 'effect/Result'
import * as V from './cabin/layout.ts'
import { folded, foldRoom } from './cabin/motion.ts'
import { fasteners } from './cabin/spans.ts'
import type { FitCommand } from './fit-command'
import {
  putItem,
  removeItem,
  gearConflict,
  type FitFix,
  type FitItem,
  type FitType,
  type FitPlan,
} from './fit-space.ts'
import { installedRail, type BatteryRail } from './vehicle-power.ts'
import type { Bedding } from './handling'
import type { WorldState } from './state'
import { assertRule } from './rejection.ts'

type Tools = {
  advance(s: WorldState, minutes: number, kind: 'handling'): void
  delay(s: WorldState, action: 'move'): number
  note(s: WorldState, title: string, body: string): void
}
type LayoutChange = Exclude<FitCommand, { _tag: 'Heat' }>
type Position = Extract<FitCommand, { _tag: 'Install' | 'Place' }>
type Work = { plan: FitPlan; minutes: number; receipt: string }
const supplies = {
  electric: 'd92',
  cloth: 'd93',
  tie: 'd77',
  tape: 'd76',
  clip: 'd99',
  clamp: 'd100',
  bracket: 'd101',
} as const
const goods = { cell: 'd17', strip: 'd91', mug: 'd32' } as const
const product = (s: WorldState, id: string) => !!s.provisions?.goods?.[id]?.qty

export function carriedFasteners(s: WorldState): FitFix[] {
  return (Object.keys(supplies) as FitFix[]).filter((fix) => product(s, supplies[fix]))
}

export function ownedFittings(s: WorldState): Record<FitType, boolean> {
  const fan = !!s.cabinAir && s.cabinAir.fan !== 'none'
  return {
    bin: !!s.pantry?.box,
    cell: product(s, goods.cell),
    strip: product(s, goods.strip),
    mug: product(s, goods.mug),
    mat: s.bed === 'mat' || s.bed === 'upright',
    deck: !!s.gear?.shelf,
    quilt: !!s.gear?.wrap,
    lamp: !!s.gear?.lamp,
    flask: !!s.items.flask,
    boots: !!s.gear?.boots,
    heater: !!s.retrofit?.installed.unit,
    fan,
    inlet: fan,
    vent: fan,
  }
}

export const inUse = (s: WorldState, id: string) =>
  !!s.fitout &&
  [...s.fitout.items, ...(s.fitout.boxed ?? [])].some(
    ({ t }) => Object.hasOwn(goods, t) && goods[t as keyof typeof goods] === id
  )
const foldItem: (item: FitItem) => FitItem = folded
export function currentPlan(s: WorldState): FitPlan {
  return s.fitout ?? { ...V.empty(), pack: installedRail(s) === 'wall' }
}

const fact = (message: string) =>
  message.replace(/[，。](先把|试试|移高|往高处|加密|换个|给固定点).*/, '').replace(/。$/, '')
function issue(s: WorldState, plan: FitPlan, rail = installedRail(s) ?? undefined): string {
  const invalid = V.validate(plan)
  if (invalid) return fact(invalid)
  if (plan.pack !== (rail === 'wall')) return '驻车电源座位置不符'
  if (!packedCorrectly(plan)) return '箱内物件有误'
  if (plan.boxed?.some((x) => x.t === 'mug') && s.kitchen?.boxes?.some((b) => b.bowl === 'd32'))
    return '碗里还盛着饭'
  const available = ownedFittings(s)
  const seen = new Set<string>()
  for (const entry of plan.boxed ?? []) {
    if (seen.has(entry.t) || !available[entry.t]) return '箱内物件对不上'
    seen.add(entry.t)
  }
  for (const item of plan.items) {
    const { t, a, b } = item
    if (seen.has(t) || !available[t] || a !== V.types[t].size[0] || b !== V.types[t].size[1])
      return '手头没有这件' + V.types[t].name
    seen.add(t)
  }
  const bed = plan.items.find((o) => o.t === 'mat')
  if (bed && s.linen) {
    const region = V.volume(bed)
    const top = bedHeight(s.linen, bed.fold) ?? 0
    const rest = { ...region, h: Math.max(region.h, Math.ceil((top + (bed.fold ? 0 : sleeperCm)) / 5)) }
    if (
      rest.z + rest.h > 34 ||
      plan.items.some((o) => o.id !== bed.id && o.t !== 'quilt' && V.hits(rest, V.volume(o)))
    )
      return '铺盖太厚，上方空间不够'
  }
  const lines = V.routes(plan)
  for (const line of lines) if (line.error) return fact(String(line.error))
  const stock = V.stock(lines)
  if (stock.error) return fact(stock.error)
  for (const kind of Object.keys(stock.counts) as FitFix[]) {
    if (!product(s, supplies[kind])) return '工具袋里没有' + fasteners[kind].name
  }
  return fact(gearConflict('thin', s.bed, s.locker, rail, plan, bedHeight(s.linen)))
}

export function fitLinen(s: WorldState, linen: Linen) {
  const copy = { ...s, linen }
  if (s.bed !== 'mat' && s.bed !== 'upright') {
    const problem = replaceBedding(copy, 'upright')
    if (problem) return problem
  }
  if (copy.fitout) {
    const problem = issue(copy, copy.fitout)
    if (problem) return problem + '。'
  }
  s.bed = copy.bed
  if (copy.fitout) s.fitout = copy.fitout
  else delete s.fitout
  s.linen = linen
  return ''
}
export function replaceBedding(s: WorldState, bed: Extract<Bedding, 'roll' | 'upright' | 'folded'>) {
  if (s.fitout) {
    const mat = s.fitout.items.find((item) => item.t === 'mat')
    const plan = mat ? removeItem(s.fitout, mat.id) : s.fitout
    const problem = issue({ ...s, bed }, plan)
    if (problem) return problem + '。'
    if (plan.items.length) s.fitout = plan
    else delete s.fitout
  }
  s.bed = bed
  return ''
}

export function mountIssue(s: WorldState, rail: BatteryRail = 'wall') {
  if (!s.fitout) return ''
  if (rail === 'tail' && s.fitout.links.heat) return '暖器专线还接在壁座上。'
  const reason = issue(s, { ...s.fitout, pack: rail === 'wall' }, rail)
  return reason ? reason + '。' : ''
}

export function validFitout(s: WorldState) {
  const p = s.fitout
  const remainder = s.portableRemainder
  if (
    remainder !== undefined &&
    (!Number.isSafeInteger(remainder) || remainder < 0 || remainder >= 3600 || !product(s, goods.cell))
  )
    return false
  if (p === undefined) return true
  if ((s.garage?.type ?? 'thin') !== 'thin' || !p || issue(s, p)) return false
  const mat = p.items.find((i) => i.t === 'mat')
  return !mat || mat.fold === (s.bed === 'upright')
}

function position(o: FitItem, { f, u, v, z, turn }: Position): FitItem {
  return { ...o, f, u, v, z, turn }
}
function place(s: WorldState, p: FitPlan, cmd: Position): Work {
  const install = cmd._tag === 'Install'
  const item: FitItem | undefined = install ? V.create(p, cmd.t, cmd.f) : p.items.find((o) => o.id === cmd.id)
  assertRule(item, '手上是空的。')
  if (install) {
    assertRule(
      ownedFittings(s)[item.t] && !p.items.some((i) => i.t === item.t) && !p.boxed?.some((i) => i.t === item.t),
      '手边没有这件东西。'
    )
    if (item.t === 'mat') item.fold = s.bed === 'upright'
  } else
    assertRule(
      item.u !== cmd.u || item.v !== cmd.v || item.z !== cmd.z || item.f !== cmd.f || item.turn !== cmd.turn,
      '东西还在原处。'
    )
  const next = position(item, cmd)
  const minutes = V.movable(item.t) ? (item.t === 'mat' ? 10 : 4) : 15
  const support = next.z
    ? p.items.some((other) => other.t === 'bin' && onLid(next, other))
      ? '周转箱盖上'
      : '层板上'
    : V.faces[cmd.f]
  const receipt = V.types[item.t].name + (V.movable(item.t) ? '放在' : '固定在') + support + '。'
  return { plan: putItem(p, next), receipt, minutes }
}

function work(s: WorldState, p: FitPlan, cmd: LayoutChange): Work {
  switch (cmd._tag) {
    case 'Install':
    case 'Place':
      return place(s, p, cmd)
    case 'Unplug': {
      assertRule(p.links[cmd.circuit], '线已经收好了。')
      const links = { ...p.links }
      delete links[cmd.circuit]
      return { plan: { ...p, links }, minutes: 4, receipt: V.circuits[cmd.circuit][2] + '收起来了。' }
    }
    case 'Wire': {
      const { circuit, feed, gap, fix, rigid, pins } = cmd
      assertRule(!p.links[circuit], '这条线还挂着。')
      const plan = structuredClone(p)
      plan.links[circuit] = {
        feed,
        gap,
        fix,
        rigid,
        pins: pins.map((pin) => ({ at: [...pin.at], fix: pin.fix })),
      }
      return {
        plan,
        minutes: circuit === 'duct' ? 15 : 6 + pins.length,
        receipt: V.circuits[circuit][2] + '接好了。',
      }
    }
    default: {
      const o = p.items.find((i) => i.id === cmd.id)
      assertRule(o, '没摸到这件东西。')
      const name = V.types[o.t].name
      switch (cmd._tag) {
        case 'Pack':
          return { plan: pack(p, o), minutes: 3, receipt: '杯壶垫稳，扣紧了箱带。' }
        case 'Unpack':
          return { plan: unpack(p, o), minutes: 3, receipt: '解开箱带，把东西摆回箱盖。' }
        case 'PutAway': {
          assertRule(o.t !== 'bin', '周转箱得在厢里找位置。')
          assertRule(o.t !== 'mat', '床垫还在车上。')
          const plan: FitPlan = removeItem(p, o.id)
          const wires = Object.keys(p.links).length - Object.keys(plan.links).length
          const receipt =
            o.t === 'cell'
              ? '储能箱搬到副驾脚下。'
              : o.t === 'heater'
                ? '暖器装回原厂支架。'
                : name + '收起来了。'
          return { plan, minutes: (V.movable(o.t) ? 4 : 12) + 4 * wires, receipt }
        }
        case 'Fold': {
          assertRule(o.t === 'mat')
          const dest = foldItem(o)
          assertRule(!!foldRoom(p, o.fold ? dest : o, undefined, s.linen), '床垫转过来时卡住了。')
          return {
            plan: putItem(p, dest),
            minutes: 10,
            receipt: dest.fold ? '床垫叠成三折。' : '铺开床垫，抻平了被角。',
          }
        }
        case 'Switch': {
          assertRule(o.t === 'lamp' || o.t === 'strip', '没有这个开关。')
          const mode = V.setting(o) ? 0 : 1
          return {
            plan: putItem(p, { ...o, mode }),
            minutes: 1,
            receipt: name + '的开关拨到' + (mode ? '开' : '关') + '了。',
          }
        }
      }
    }
  }
}

export function tryFit(s: WorldState, cmd: LayoutChange): Result.Result<Work, string> {
  const order = work(s, currentPlan(s), cmd)
  const problem = issue(s, order.plan)
  return problem ? Result.fail(problem) : Result.succeed(order)
}
export function applyFit(s: WorldState, p: FitPlan) {
  const mat = p.items.find((i) => i.t === 'mat')
  if (mat) s.bed = mat.fold ? 'upright' : 'mat'
  if (p.items.length) s.fitout = p
  else delete s.fitout
  if (s.retrofit?.preheatUntil && (!p.links.heat || !connections(s).heater)) delete s.retrofit.preheatUntil
}
export function arrangeCabin(s: WorldState, cmd: FitCommand, tools: Tools) {
  assertRule((s.garage?.type ?? 'thin') === 'thin', '孔距和车厢对不上。')
  assertRule(!s.loaded, '车里还有货。')
  if (cmd._tag === 'Heat') {
    const r = s.retrofit
    assertRule(
      r?.installed.unit && s.fitout?.items.some((i) => i.t === 'heater' && i.id === cmd.id),
      '没找到暖器。'
    )
    if (r.preheatUntil) delete r.preheatUntil
    else r.preheatUntil = s.t + timerSeconds
    const start = !!r.preheatUntil
    tools.advance(s, 1, 'handling')
    if (s.mode === 'city')
      tools.note(
        s,
        '暖器定时旋钮',
        start ? (r.preheatUntil ? '格栅里泛起了橙光。' : '旋钮弹了回来，格栅还是冷的。') : '旋钮回到零位。'
      )
    return
  }
  const result = tryFit(s, cmd)
  if (Result.isFailure(result)) {
    tools.advance(s, 2, 'handling')
    tools.note(s, '没放成', result.failure + '。')
    return
  }
  const { plan, minutes, receipt } = result.success
  tools.advance(s, minutes + (minutes >= 10 ? tools.delay(s, 'move') : 0), 'handling')
  if (s.mode !== 'city' || s.failure) return
  applyFit(s, plan)
  tools.note(s, '车厢', receipt)
}

export function moveBedding(s: WorldState) {
  const mat = s.fitout?.items.find((o) => o.t === 'mat')
  if (!mat) return false
  const result = tryFit(s, { _tag: 'Fold', id: mat.id })
  assertRule(Result.isSuccess(result), Result.isFailure(result) ? result.failure + '。' : '')
  applyFit(s, result.success.plan)
  return true
}
export function checkClearance(s: WorldState) {
  if (!s.fitout) return
  const reason = gearConflict('thin', s.bed, s.locker, s.retrofit?.rail, s.fitout, bedHeight(s.linen))
  assertRule(!reason, reason)
}
