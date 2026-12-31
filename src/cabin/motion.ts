import { bedHeight, foldPitch, type Linen } from '../bedding.ts'
import type { FitItem, Layout } from './layout'
import type { Volume } from './routine'
type Path = NonNullable<ReturnType<typeof foldPath>>
type Frame = ReturnType<typeof actionFrame>
type Cage = Pick<Volume, 'x' | 'y' | 'w' | 'd' | 'h'> & { z?: number; travel?: number }
type Clip = {
  start: number
  duration: number
  pour?: boolean
  before?: Layout
  path?: Path
  reverse?: boolean
  cargo?: readonly Cage[]
}
export type Movement = {
  current?: Layout
  linen?: Linen
  open: boolean
  status?: string
  cages?: readonly Cage[]
  clip?: Clip
  pouring?: number
  moving?: Map<number, Frame>
  rolling?: Cage[]
}
import * as V from './layout.ts'
export const ease = (t: number) => {
  const k = V.limit(t, 0, 1)
  return k * k * (3 - 2 * k)
}
export function folded(o: FitItem, fold = !o.fold) {
  if (fold === o.fold) return { ...o }
  return V.bound({ ...o, fold, u: o.u + (o.turn === 2 ? (fold ? 24 : -24) : 0) })
}
export function actionFrame(from: FitItem, dest: FitItem, t: number) {
  const change = dest.fold !== from.fold
  const open = dest.fold ? from : dest
  const closed = dest.fold ? dest : from
  const corner = change ? folded(open, true) : dest
  const travelled = from.u !== dest.u || from.v !== dest.v || from.z !== dest.z || from.turn !== dest.turn
  const carry = (o: FitItem) => o.u !== closed.u || o.v !== closed.v || o.z !== closed.z || o.turn !== closed.turn
  const blend = (a: number, b: number, u: number) => a + (b - a) * u
  const fraction = dest.fold ? t : 1 - t
  const split = carry(corner) ? 0.64 : 1
  const u = change ? (split === 1 ? 0 : ease((fraction - split) / (1 - split))) : ease(t)
  const a = change ? corner : from,
    b = change ? closed : dest
  const y = Math.sin(Math.PI * u) * Math.min(0.19, Math.hypot(a.u - b.u, a.v - b.v) * 0.018)
  const rot = ((b.turn - a.turn + 6) % 4) - 2
  return {
    piece: { ...b, u: blend(a.u, b.u, u), v: blend(a.v, b.v, u), z: blend(a.z, b.z, u) },
    turn: a.turn + rot * u,
    lift: y,
    amount: change ? V.limit(fraction / split, 0, 1) : Number(dest.fold),
    travelled,
  }
}
export function hinge(i: number, fraction: number, h = 0.097) {
  const w = 0.568
  const arc = (x: number, y: number, a: number, u: number, v: number) => [
    u + (x - u) * Math.cos(a) - (y - v) * Math.sin(a),
    v + (x - u) * Math.sin(a) + (y - v) * Math.cos(a),
  ]
  let x = i * w,
    y = h / 2,
    rot = 0
  if (i === 2) {
    rot = ease((fraction - 0.13) / 0.435) * Math.PI
    ;[x, y] = arc(x, y, rot, w * 1.5, h)
  }
  if (i > 0) {
    const phi = ease((fraction - 0.535) / 0.415) * Math.PI
    ;[x, y] = arc(x, y, phi, w * 0.5, h * 1.5)
    y += 0.09 * Math.sin(phi)
    rot += phi
  }
  return { x, y, rot }
}
export function foldPath(first: Layout, last: Layout, linen?: Linen) {
  const before = V.one(first, 'mat'),
    after = V.one(last, 'mat')
  if (!before || !after || before.id !== after.id || before.fold === after.fold) return
  const open = before.fold ? after : before
  const lane = foldRoom(before.fold ? last : first, open, undefined, linen)
  if (!lane) return null
  return { open, lane, closed: before.fold ? before : after, reverse: before.fold }
}
export function foldFrame(path: Path, t: number) {
  const { open, lane, closed, reverse } = path
  const f = reverse ? 1 - t : t
  if (lane.v === open.v) return actionFrame(open, closed, f)
  const packed = folded(lane, true)
  if (f < 0.18) return actionFrame(open, lane, f / 0.18)
  if (f < 0.78) return actionFrame(lane, packed, (f - 0.18) / 0.6)
  return actionFrame(packed, closed, (f - 0.78) / 0.22)
}
export function animateScene(scene: Movement, now: number) {
  const clip = scene.clip
  if (!clip) return false
  if (clip.pour) {
    const t = V.limit((now - clip.start) / clip.duration, 0, 1)
    if (t < 1) {
      scene.pouring = t
      return true
    }
    delete scene.pouring
    delete scene.clip
    return false
  }
  const t = V.limit((now - clip.start) / clip.duration, 0, 1)
  for (const o of scene.current?.items ?? []) {
    const from = clip.before && V.item(clip.before, o.id)
    if (from && V.movable(o.t) && from.t === o.t) {
      const shift = clip.path && clip.duration > 1300
      const u = clip.path?.reverse ? 1 - t : t
      const progress = shift ? (o.t === 'mat' ? V.limit(u / 0.73, 0, 1) : ease((u - 0.69) / 0.31)) : u
      const p = clip.path?.reverse ? 1 - progress : progress
      const m = o.t === 'mat' && clip.path ? foldFrame(clip.path, p) : actionFrame(from, o, p)
      if (m.travelled || o.fold !== from.fold) scene.moving?.set(o.id, m)
    }
  }
  const cargo = clip.cargo
  if (cargo) {
    scene.rolling = cargo
      .map((c, i) => {
        const u = ease((clip.reverse ? 1 - t : t) * (1 + 0.58 * (cargo.length - 1)) - 0.58 * i)
        return { ...c, x: c.x + (1 - u) * (53 - c.x), travel: u * (53 - c.x) }
      })
      .filter((c) => c.x < 52.8)
  }
  if (t < 1) return true
  delete scene.clip
  delete scene.rolling
  scene.moving?.clear()
  return false
}
export function playback(a: Pick<Movement, 'current' | 'cages'> | null, b: Movement, key: string, now: number) {
  if (
    !a ||
    !b.open ||
    b.status ||
    !['fold', 'load', 'unload', 'stow', 'preview', 'cancel', 'restore', 'undo', 'redo'].includes(key)
  )
    return
  if (key === 'load' || key === 'unload') {
    const cargo = key === 'load' ? b.cages : a.cages
    if (!cargo?.length) return
    b.clip = { cargo, reverse: key === 'unload', start: now, duration: 605 + 340 * (cargo.length - 1) }
  } else {
    const before = a.current
    if (!before || !b.current) return
    if (
      !b.current.items.some((o) => {
        const old = V.item(before, o.id)
        return old && V.movable(o.t) && (o.fold !== old.fold || o.u !== old.u || o.v !== old.v || o.z !== old.z)
      })
    )
      return
    const path = foldPath(before, b.current, b.linen)
    if (path === null) return
    b.clip = {
      before,
      path,
      start: now,
      duration: key === 'fold' ? (path && path.open.v !== path.lane.v ? 1250 : 940) : path ? 1860 : 940,
    }
  }
  b.moving = new Map()
}

function obstructs(mat: FitItem, obstacles: (Volume & { id: number })[], pitch: number, hits?: Set<number>) {
  const m = V.volume(mat)
  const flip = mat.turn === 2 ? -1 : 1
  const head = m.x + (flip > 0 ? 6 : 30)
  const solids = obstacles.filter((b) => b.z + b.h > m.z && b.y < m.y + m.d && b.y + b.d > m.y)
  const radius = (pitch - 0.003) / 2
  const dx = 0.0474,
    dy = 0.0496
  const half = 0.283
  for (let j = 0; j <= 32; j++) {
    for (const i of [1, 2]) {
      const { x, y, rot } = hinge(i, j / 32, pitch)
      const X = head * dx + x * flip,
        Z = m.z * dy + y
      const c = Math.cos(rot) * flip,
        s = Math.sin(rot)
      const w = Math.abs(c) * half + Math.abs(s) * radius,
        h = Math.abs(s) * half + Math.abs(c) * radius
      if (Z + h > 34 * dy || X - w < -0.15 * dx || X + w > 52.15 * dx) {
        hits?.add(0)
        return true
      }
      for (const v of solids) {
        const hw = v.w * dx * 0.5,
          hh = v.h * dy * 0.5
        const x = X - v.x * dx - hw,
          z = Z - v.z * dy - hh
        if (Math.abs(x) >= w + hw || Math.abs(z) >= h + hh) continue
        if (
          Math.abs(x * c + z * s) < half + hw * Math.abs(c) + hh * Math.abs(s) &&
          Math.abs(z * c - x * s) < radius + hh * Math.abs(c) + hw * Math.abs(s)
        ) {
          hits?.add(v.id)
          return true
        }
      }
    }
  }
  return false
}
export function foldRoom(plan: Layout, mat: FitItem, hits?: Set<number>, linen?: Linen) {
  const pitch = foldPitch(linen)
  const obstacles = plan.items
    .filter((p) => p.id !== mat.id && p.t !== 'quilt')
    .map((o) => ({ ...V.volume(o), id: o.id }))
  if (plan.pack) obstacles.push({ id: 0, x: 3, y: 0, z: 12, w: 4, d: 1, h: 3 })
  if (!obstructs(mat, obstacles, pitch, hits)) return mat
  const m = V.volume(mat)
  const closed = V.volume(folded(mat, true))
  const clearance = (v: Volume, packed: boolean) => {
    const cm = bedHeight(linen, packed)
    return cm ? Math.ceil(cm / 5) : v.h
  }
  const flat = clearance(m, false),
    stack = clearance(closed, true)
  for (let n = 1; n <= 18; n++)
    for (const v of [m.y + n, m.y - n]) {
      if (v < 0 || v + m.d > 32) continue
      const trial = { ...mat, v }
      const lift = linen ? Math.min(0.19, n * 0.018) / 0.0496 : 0
      const y = Math.min(m.y, v),
        d = m.d + n
      if (m.z + Math.max(flat, stack) + lift > 34) continue
      const stopped = obstacles.find(
        (b) =>
          V.hits(b, { ...m, y, d, h: flat + lift }) || (linen && V.hits(b, { ...closed, y, d, h: stack + lift }))
      )
      if (stopped) {
        hits?.add(stopped.id)
        continue
      }
      if (!V.supports(plan, trial).includes(mat.z) || obstructs(trial, obstacles, pitch)) continue
      return trial
    }
  return null
}
