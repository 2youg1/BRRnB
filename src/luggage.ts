import { create, hits, volume as bounds } from '../prototypes/cabin/layout.js'
import { itemSize, type FitItem, type FitPlan, type PackedThing } from './fit-space.ts'
import { assertRule } from './rejection.ts'
import type { WorldState } from './state'

type OnBoard = Pick<WorldState, 'fitout' | 'flask'>
export function boxed({ fitout }: OnBoard, type: PackedThing['t']) {
  return Array.isArray(fitout?.boxed) && fitout.boxed.some((o) => o?.t === type)
}
export function reachableFlask(s: OnBoard) {
  return boxed(s, 'flask') ? undefined : s.flask
}

const volume: (item: FitItem) => Record<'x' | 'y' | 'z' | 'w' | 'd' | 'h', number> = bounds

function rotate(x: number, y: number, turn: number) {
  switch ((turn + 4) % 4) {
    case 1:
      return [-y, x]
    case 2:
      return [-x, -y]
    case 3:
      return [y, -x]
    default:
      return [x, y]
  }
}
export function onLid(o: FitItem, bin: FitItem) {
  if (o.f !== 'F' || o.id === bin.id) return false
  const a = volume(o),
    b = volume(bin)
  return a.z === b.z + b.h && a.x >= b.x && a.x + a.w <= b.x + b.w && a.y >= b.y && a.y + a.d <= b.y + b.d
}
function tuck(o: FitItem, bin: FitItem): PackedThing {
  assertRule(o.t === 'mug' || o.t === 'flask', '箱盖上还搁着别的东西。')
  const a = volume(o),
    b = volume(bin)
  const [u, v] = rotate(2 * (a.x - b.x) + a.w - b.w, 2 * (a.y - b.y) + a.d - b.d, -bin.turn)
  return { id: o.id, t: o.t, u, v, turn: (o.turn - bin.turn + 4) % 4 }
}
function lift(p: FitPlan, bin: FitItem, packed: PackedThing): FitItem {
  const { id, t, u, v, turn } = packed
  const [x, y] = rotate(u, v, bin.turn)
  const b = volume(bin)
  const o: FitItem = { ...create(p, t, 'F'), id, turn: (bin.turn + turn) % 4 }
  const [w, h] = itemSize(o)
  return { ...o, u: b.x + (b.w + x - w) / 2, v: b.y + (b.d + y - h) / 2, z: b.z + b.h }
}

export function packedCorrectly(p: FitPlan) {
  if (p.boxed === undefined) return true
  const bin = p.items.find((o) => o.t === 'bin')
  if (!bin || !Array.isArray(p.boxed) || !p.boxed.length || p.boxed.length > 2) return false
  const ids = new Set(p.items.map((o) => o.id))
  let prior: FitItem | undefined
  for (const x of p.boxed) {
    if (
      !x ||
      !['mug', 'flask'].includes(x.t) ||
      ![x.id, x.turn, x.u, x.v].every(Number.isSafeInteger) ||
      x.id < 1 ||
      x.id > p.serial ||
      ids.has(x.id) ||
      x.turn < 0 ||
      x.turn > 3
    )
      return false
    ids.add(x.id)
    const next = lift(p, bin, x)
    if (prior && hits(volume(next), volume(prior))) return false
    prior = next
    if (!Number.isInteger(next.u) || !Number.isInteger(next.v) || !onLid(next, bin)) return false
  }
  return true
}
export function pack(p: FitPlan, bin: FitItem) {
  assertRule(bin.t === 'bin' && !p.boxed, '箱带已经扣紧。')
  const boxed = p.items.filter((o) => onLid(o, bin)).map((o) => tuck(o, bin))
  assertRule(boxed.length, '箱盖上没搁东西。')
  return { ...p, items: p.items.filter((o) => !boxed.some((b) => b.id === o.id)), boxed }
}
export function unpack(p: FitPlan, bin: FitItem): FitPlan {
  assertRule(bin.t === 'bin' && p.boxed, '箱里没收着杯壶。')
  assertRule(!p.items.some((o) => onLid(o, bin)), '箱盖上压着东西。')
  const plan = { ...p, items: [...p.items, ...p.boxed.map((x) => lift(p, bin, x))] }
  delete plan.boxed
  return plan
}
