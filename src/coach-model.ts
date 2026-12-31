import { buildBody } from '../prototypes/cabin/body.js'
import { lighting as fixtures, drinkLight as cup } from '../prototypes/cabin/fittings.js'
import { condition, type circuits, type faces, type types } from '../prototypes/cabin/layout.js'
import { initial } from '../prototypes/cabin/routine.js'
import { kinds, type buildGeometry } from '../prototypes/cabin/shapes.js'

type Face = keyof typeof faces
type Circuit = keyof typeof circuits
type Point = readonly [number, number, number]
type Leaves = readonly [left: number, right: number, front: number]

export type CoachItem = {
  id: number
  t: keyof typeof types
  f: Face
  u: number
  v: number
  z: number
  turn: number
  fold: boolean
  a?: number
  b?: number
  mode?: number
}
type Pin = { at: readonly number[]; kind?: string }
type Link = { pins: readonly Pin[]; rigid?: boolean; feed?: string; fix?: string; gap?: number }
export type CoachPlan = {
  boxed?: readonly { id: number }[]
  items: readonly CoachItem[]
  links: Partial<Record<Circuit, Link>>
  pack: boolean
  serial?: number
}
export type CoachCage = { x: number; y: number; z?: number; w: number; d: number; h: number; travel?: number }
export type CoachLine = {
  key: Circuit
  pts: readonly (readonly number[])[]
  spec?: { radius: number }
  error?: string
  short?: number
  clamps?: readonly (Pin & { kind: string; axis: readonly number[]; issue?: string })[]
}
export type CoachEnergy = {
  lines?: readonly CoachLine[]
  light?: boolean
  strip?: boolean
  heat?: boolean
  watts?: number
  working?: boolean
  fan?: boolean
  spinning?: boolean
}
type Motion = { piece: CoachItem; turn: number; lift: number; amount: number }
export type CoachScene = {
  paint?: { cab: string; box: string }
  editing?: CoachItem
  current: CoachPlan
  energy?: CoachEnergy
  lines?: readonly CoachLine[]
  water?: Partial<ReturnType<typeof initial>>
  cages?: readonly CoachCage[]
  rolling?: readonly CoachCage[]
  state?: { damp?: number } | null
  hour?: number
  moving?: ReadonlyMap<number, Motion>
  pouring?: number | null
}
export type CoachView = {
  mode?: 'overview' | 'truck' | 'surface' | 'deck' | 'freight'
  face?: Face
  wallNear?: 'L' | 'R' | null
  frontVisible?: boolean
  leaves?: Leaves
  dock?: boolean
  interior?: boolean
}

export type CoachKind = keyof ReturnType<typeof buildGeometry>['ranges']
export type CoachSolid = { handle: string; p: Point; axes: readonly [Point, Point, Point]; half: Point }
type Buffers = Record<CoachKind, Float32Array>
export type CoachModel = { parts: Buffers; solids: CoachSolid[] }

export function clothEnds({ parts }: CoachModel) {
  const { pillow, cover } = parts
  if (!pillow.length || !cover.length) return
  const center = (instance: Float32Array): Point => [instance[12], instance[13], instance[14]]
  const head = center(pillow)
  const middle = center(cover)
  const rear = head[0] > middle[0]
  const shift = Math.sign((middle[0] - head[0]) * cover[0]) * cover[3] * 0.57
  const other: Point = [middle[0] + cover[0] * shift, middle[1], middle[2] + cover[2] * shift]
  return { front: rear ? other : head, rear: rear ? head : other, middle }
}

export const coachKinds: readonly CoachKind[] = kinds as CoachKind[]
function buffers(read: (kind: CoachKind) => Float32Array): Buffers {
  return Object.fromEntries(coachKinds.map((kind) => [kind, read(kind)])) as Buffers
}

const shut: Leaves = [0, 0, 0]
function power(scene: CoachScene, leaves: Leaves) {
  const lines = scene.energy?.lines ?? scene.lines
  if (lines) return { light: false, strip: false, heat: false, watts: 0, ...scene.energy, lines }
  return { ...condition(scene.current, [...leaves]), ...scene.energy }
}

export function lighting(scene: CoachScene, leaves: Leaves = shut): number[] {
  return fixtures({ current: scene.current, energy: power(scene, leaves) })
}
export function drinkLight(scene: CoachScene): number[] {
  return cup(scene)
}

export function coachModel(scene: CoachScene, view: CoachView = {}): CoachModel {
  const {
    mode = 'overview',
    wallNear = 'L',
    frontVisible = true,
    face = 'F',
    leaves = shut,
    dock = false,
    interior = true,
  } = view
  const deck = mode === 'deck'
  const open = mode !== 'truck' && mode !== 'freight'
  const current = scene.current
  const floor = deck || !interior
  const layout = {
    ...scene,
    open,
    overview: deck || mode === 'overview',
    face,
    wallNear: deck ? null : wallNear,
    frontVisible: !deck && frontVisible,
    current:
      floor && open
        ? { ...current, pack: false, items: interior ? current.items.filter((o) => o.f === 'F') : [] }
        : current,
    energy: floor ? { lines: [] } : power(scene, leaves),
    water: { ...initial(), ...scene.water },
    cages: interior ? (scene.cages ?? []) : [],
    rolling: interior ? scene.rolling : undefined,
  }
  const { parts, solids }: { parts: Record<CoachKind, number[]>; solids: CoachSolid[] } = buildBody(layout, {
    leaves,
    dock,
    interior,
    chassis: deck,
    loose: mode === 'freight',
  })
  return { parts: buffers((kind) => new Float32Array(parts[kind])), solids }
}
