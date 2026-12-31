import * as floor from '../prototypes/cabin/clearance.js'
import type { DockBox, DockDeck, DockRail, DockTurn, DockVehicle } from './dock-state'
import type { Bedding, Locker } from './handling'

export const { cellCm, clearanceCm } = floor
export const cage: (x: number, y: number, turn: DockTurn) => DockBox = floor.cage
export const blocks: (box: DockBox, obstacle?: DockBox | null) => boolean = floor.blocks
const arrange: (length: number, width: number, stops: readonly DockBox[]) => DockBox[] = floor.arrange

type Floor = Pick<DockDeck, 'length' | 'width' | 'bed' | 'locker' | 'rack'>
type Dimensions = readonly [number, number]
type Arrangements = Map<string, { layout: readonly DockBox[]; used: number }>
const layouts: Arrangements = new Map()
const fitted = new WeakMap<readonly DockBox[], Arrangements>()
const area = (r: DockBox) => r.w * r.h
const shortVan: Dimensions = [floor.shortVan[0], floor.shortVan[1]]
const vehicles: Record<DockVehicle, Dimensions> = {
  thin: shortVan,
  insulated: [14, 7],
  long: [16, 9],
  none: [0, 0],
}
const beds: Record<Bedding, Dimensions> = {
  flat: [9, 3],
  folded: [9, 1],
  removed: [0, 0],
  mat: [9, 4],
  upright: [9, 2],
  bag: [10, 3],
  roll: [2, 2],
}
export function interior(mode: Bedding, position: Locker, vehicle: DockVehicle = 'thin', rail?: DockRail): Floor {
  if (
    !Object.hasOwn(vehicles, vehicle) ||
    !Object.hasOwn(beds, mode) ||
    !['front', 'rear', 'none'].includes(position)
  )
    throw new RangeError('货厢配置无效')
  const [length, width] = vehicles[vehicle]
  if (vehicle === 'none') return { length, width, bed: null, locker: null }
  const [w, h] = beds[mode]
  const bed = w ? { x: 0, y: 0, w, h } : null
  const locker =
    position === 'none' ? null : { x: position === 'front' ? 0 : length - 2, y: width - 2, w: 2, h: 2 }
  const rack = rail === 'tail' ? { x: length - 2, y: 0, w: 2, h: 2 } : null
  return { length, width, bed, locker, ...(rack ? { rack } : {}) }
}

function occupied(length: number, width: number, obstacles: readonly DockBox[]) {
  const swept = obstacles.slice().sort((a, b) => a.y - b.y)
  const edges = new Set<number>()
  for (const r of swept) {
    edges.add(Math.max(0, r.x))
    edges.add(Math.min(length, r.x + r.w))
  }
  let previous = 0
  let total = 0
  for (const x of [...edges].sort((a, b) => a - b)) {
    let end = 0
    for (const r of swept) {
      if (r.x >= x || r.x + r.w <= previous) continue
      const start = Math.max(end, r.y)
      const stop = Math.min(width, r.y + r.h)
      if (stop <= start) continue
      total += (stop - start) * (x - previous)
      end = stop
      if (end === width) break
    }
    previous = x
  }
  return total
}

function plansFor(obstacles: readonly DockBox[] | undefined): Arrangements {
  if (!obstacles?.length) return layouts
  if (!Object.isFrozen(obstacles)) return new Map()
  const known = fitted.get(obstacles)
  if (known) return known
  const cache: Arrangements = new Map()
  fitted.set(obstacles, cache)
  return cache
}

export function plan(
  mode: Bedding,
  position: Locker,
  count = 0,
  vehicle: DockVehicle = 'thin',
  rail?: DockRail,
  obstacles?: readonly DockBox[]
): DockDeck {
  if (!Number.isSafeInteger(count) || count < 0) throw new RangeError('货笼数量无效')
  const deck = interior(mode, position, vehicle, rail)
  const { length, width, bed, locker, rack } = deck
  const key = [vehicle, mode, position, !!rack].join('/')
  const cache = plansFor(obstacles)
  let entry = cache.get(key)
  if (!entry) {
    const stops = [bed, locker, rack].filter((box) => box != null)
    if (obstacles) stops.push(...obstacles)
    entry = { layout: arrange(length, width, stops), used: occupied(length, width, stops) }
    cache.set(key, entry)
  }
  const { layout, used } = entry
  const capacity = layout.length
  const cages = layout.slice(0, count).map((box) => ({ ...box }))
  const free = length * width - used - cages.reduce((sum, box) => sum + area(box), 0)
  return {
    ...deck,
    cages,
    free,
    capacity,
    fits: count <= capacity,
  }
}
