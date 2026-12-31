import { interior, plan } from '../game/cargo-space.js'
import {
  cargoFloor,
  circuits,
  put,
  remove,
  dimensions,
  footprint,
  type faces,
  type types,
} from '../prototypes/cabin/layout.js'
import type { fasteners } from '../prototypes/cabin/spans.js'
import type { DockBox, DockDeck, DockRail, DockVehicle } from './dock-state'
import type { Bedding, Locker } from './handling'

export type FitType = keyof typeof types
export type FitFace = keyof typeof faces
export type FitCircuit = keyof typeof circuits
export type FitFix = Exclude<keyof typeof fasteners, 'screw'>
export type FitPin = { at: [number, number, number]; fix: FitFix }
export type FitLink = {
  feed: 'strip' | 'cell'
  rigid: boolean
  gap: number
  fix: FitFix
  pins: FitPin[]
}
export type FitItem = {
  id: number
  t: FitType
  f: FitFace
  u: number
  v: number
  z: number
  a: number
  b: number
  fold: boolean
  turn: number
  mode?: number
}
export type FitWater = Record<'left' | 'serving' | 'heat' | 'tea' | 'wet' | 'melt' | 'byBed', number>
export type PackedThing = { id: number; t: 'mug' | 'flask'; u: number; v: number; turn: number }
export type FitPlan = {
  boxed?: PackedThing[]
  items: FitItem[]
  links: Partial<Record<FitCircuit, FitLink>>
  serial: number
  pack: boolean
  water?: FitWater
}
export type FitObstacle = DockBox & Readonly<{ name: string; id?: number; baseCm: number }>

type Layout = Pick<DockDeck, 'obstacles' | 'fittedMat'>
type Floor = Pick<DockDeck, 'bed' | 'locker' | 'rack'>

export function hasFitMat(fitout?: FitPlan) {
  return fitout?.items.some((item) => item.t === 'mat') ?? false
}

type Size = (item: FitItem) => readonly number[]
export const itemSize: Size = dimensions
export const contactSize: Size = footprint
export const putItem: (plan: FitPlan, item: FitItem) => FitPlan = put
export const removeItem: (plan: FitPlan, id: number) => FitPlan = remove
const floorFor: (fitout: FitPlan) => FitObstacle[] = cargoFloor
const circuitKeys = Object.keys(circuits) as FitCircuit[]

export function fitStamp(fitout: FitPlan) {
  const items = fitout.items
    .slice()
    .sort((a, b) => a.id - b.id)
    .map(({ id, t, f, u, v, z, a, b, fold, turn }) => [id, t, f, u, v, z, a, b, fold, turn])
  const links = circuitKeys.map((key) => {
    const link = fitout.links[key]
    if (!link) return null
    const pins = link.pins.map(({ at: [x, y, z], fix }) => [x, y, z, fix])
    return [key, link.feed, link.rigid, link.gap, link.fix, pins]
  })
  const boxed = fitout.boxed?.map(({ id, t, u, v, turn }) => [id, t, u, v, turn])
  return JSON.stringify(boxed ? [fitout.pack, items, links, boxed] : [fitout.pack, items, links])
}

let projected: { key: string; layout: Layout } | undefined

function project(type: DockVehicle, fitout?: FitPlan): Layout {
  if (type !== 'thin' || !fitout) return {}
  const key = fitStamp(fitout)
  if (key === projected?.key) return projected.layout
  const obstacles = floorFor(fitout)
  obstacles.sort((a, b) => b.x + b.w - (a.x + a.w) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
  for (const obstacle of obstacles) Object.freeze(obstacle)
  Object.freeze(obstacles)
  const layout = { obstacles, fittedMat: hasFitMat(fitout) }
  projected = { key, layout }
  return layout
}

function overlaps(a: DockBox, b?: DockBox | null) {
  return b && a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
}

const bedHeightCm = {
  removed: 0,
  bag: 15,
  roll: 36,
  mat: 31,
  upright: 82,
  flat: 49,
  folded: 96,
} as const satisfies Record<Bedding, number>
export function deckConflict({ bed, locker, rack, obstacles }: Floor & Layout, mode: Bedding) {
  if (obstacles) {
    for (const r of obstacles) {
      if (r.baseCm < bedHeightCm[mode] && overlaps(r, bed)) return '寝具和' + r.name + '占了同一处。'
      if (r.baseCm < 35 && overlaps(r, locker)) return '工具箱和' + r.name + '占了同一处。'
      if (r.baseCm < 38 && overlaps(r, rack)) return '电源尾架和' + r.name + '占了同一处。'
    }
  }
  return ''
}

export function gearConflict(
  type: DockVehicle,
  bed: Bedding,
  locker: Locker,
  rail?: DockRail,
  fitout?: FitPlan
): string {
  if (type !== 'thin' || !fitout) return ''
  const layout = project(type, fitout)
  const floor: Floor = interior(layout.fittedMat ? 'removed' : bed, locker, type, rail)
  return deckConflict({ ...floor, ...layout }, bed)
}

export function refitDeck(
  type: DockVehicle,
  bed: Bedding,
  locker: Locker,
  count: number,
  rail: DockRail | undefined,
  layout: Layout
): DockDeck {
  const { obstacles, fittedMat } = layout
  const deck: DockDeck = plan(fittedMat ? 'removed' : bed, locker, count, type, rail, obstacles)
  if (obstacles) {
    deck.obstacles = obstacles
    deck.fittedMat = fittedMat
  }
  return deck
}

export function fitDeck(
  type: DockVehicle,
  bed: Bedding,
  locker: Locker,
  count = 0,
  rail?: DockRail,
  fitout?: FitPlan
): DockDeck {
  return refitDeck(type, bed, locker, count, rail, project(type, fitout))
}
