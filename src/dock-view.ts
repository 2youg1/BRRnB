import { deckBounds, gateBounds, overhead } from './angles.ts'
import { cageHeight, unit, type Motion } from './coachwork.ts'
import type { DockBox, DockPlan, DockStage, DockBoard } from './dock-state'
import type { Truck } from './vehicle'

export type YardView = {
  left: number
  top: number
  width: number
  height: number
  carts: readonly Cart[]
}
type Cart = { id: number; number: number; centerX: number; centerZ: number; scale: number }
type Rect = { x: number; y: number; w: number; h: number }
type Scene = {
  w: number
  h: number
  floor: number
  front: boolean
  portrait: boolean
  order: boolean
  what: DockStage | 'order'
  model: Truck
}
type Work = Scene & { p: DockBoard | null; q: DockPlan; carts: Rect[] }
type Grip = {
  kind: string
  key: string
  amount: number
  index: number
  cursor?: DockBox
  onDeck?: boolean
  x: number
  y: number
}
type Actions = Pick<Work, 'what' | 'p' | 'w' | 'h'> & { frame: YardView }

export function gate(scene: Scene) {
  const { model, front, portrait, order, w, h, floor } = scene
  const b = gateBounds(model)
  const bottom = front ? (order ? (portrait ? 0.565 : 0.684) : portrait ? 0.641 : 0.771) * h : floor + 3
  const k = front
    ? Math.min((w * 0.731) / b.width, (bottom - h * 0.113) / b.height)
    : Math.min((w * 0.345) / b.width, (floor - 16) / b.height)
  const x = (front ? 0.379 : 0.432) * w - (b.width * k) / 2
  const y = bottom - b.height * k
  const door = { x: x + b.door.x * k, y: y + b.door.y * k, w: b.door.w * k, h: b.door.h * k }
  const frame = { left: b.x - x / k, top: -b.y + y / k, width: w / k, height: h / k, carts: [] }
  return { x, y, body: b.width * k, base: bottom, door, frame }
}

export function loadingFloor(scene: Scene) {
  const { model, portrait, w, h, what } = scene
  const mat = what === 'mat' || what === 'roll' || what === 'scrape'
  const b = deckBounds(model)
  const span = portrait ? 0.99 : mat ? 0.876 : 0.634
  const roomH = portrait ? (mat ? 0.49 : 0.342) : 0.565
  const k = Math.min((w * span) / b.width, (h * roomH) / b.height)
  const left = w * (portrait || mat ? 0.5 : 0.318) - (k * b.width) / 2
  const top = h * (portrait ? (mat ? 0.475 : 0.405) : 0.562) - (k * b.height) / 2
  const cell = unit * k,
    row = cell * Math.sin(overhead)
  const x = left + k * b.left,
    y = top + k * b.top
  const deck = { x, y, w: k * model.length, h: k * model.width * Math.sin(overhead) }
  const area = (r: DockBox): Rect => ({ x: x + r.x * cell, y: y + r.y * row, w: r.w * cell, h: r.h * row })
  const boxArea = (r: DockBox): Rect => {
    const a = area(r)
    return { ...a, y: a.y - k * cageHeight * Math.cos(overhead) }
  }
  const location = (a: number, b: number, r: DockBox) =>
    [(a - x) / cell - r.w / 2, (b - y) / row - r.h / 2] as const
  return { deck, area, boxArea, cell, row, location, top, left, k, boundary: top + b.height * k + 3 }
}

export function apron(scene: Work, grid: ReturnType<typeof loadingFloor>): YardView {
  const { w, h, p, q } = scene
  const { k, deck } = grid
  const carts = scene.carts.flatMap((r, id) => {
    if (!r || p?.boxes[id]) return []
    const scale = Math.min(r.w / 1.2, r.h / (0.8 * Math.sin(overhead) + cageHeight * Math.cos(overhead))) / k
    const centerX = (r.x + r.w / 2 - deck.x) / k
    const centerZ =
      ((r.y + r.h / 2 - deck.y) / k + scale * cageHeight * 0.5 * Math.cos(overhead)) / Math.sin(overhead)
    return [{ id, number: q.load[id].number, scale, centerX, centerZ }]
  })
  return { left: -deck.x / k, top: deck.y / k, width: w / k, height: h / k, carts }
}

function carrying(scene: Actions, grip: Grip) {
  const { index: id, cursor } = grip
  if (grip.onDeck && cursor)
    return {
      id,
      scale: 1,
      x: unit * (cursor.x + cursor.w / 2),
      z: unit * (cursor.y + cursor.h / 2),
      length: unit * cursor.w,
      width: unit * cursor.h,
    }
  const cart = scene.frame.carts.find((c) => c.id === id)
  if (!cart) return
  const { scale } = cart
  const x = scene.frame.left + (grip.x * scene.frame.width) / scene.w
  const z =
    ((grip.y * scene.frame.height) / scene.h - scene.frame.top + 0.5 * scale * cageHeight * Math.cos(overhead)) /
    Math.sin(overhead)
  return { id, scale, x, z, length: 1.2, width: 0.8 }
}
export function motion(scene: Actions, grip?: Grip): Motion {
  const { what, p } = scene
  const action = grip?.kind === 'swipe' ? grip.key : ''
  const pull = grip?.amount ?? 0
  const mat = action === 'mat' ? pull : action === 'roll' ? 1 - pull : Number(!!p?.mat)
  const open = what === 'jam' ? 0.23 : action === 'reopen' || action === 'open' ? pull : p?.open ? 1 - pull : 0
  const latch = p?.shut && action === 'close' ? pull : 0
  return { open, mat, latch, carry: grip?.kind === 'fork' ? carrying(scene, grip) : undefined }
}
