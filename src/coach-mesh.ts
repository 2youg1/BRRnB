import { tessellate } from '../prototypes/cabin/shapes.js'
import type { CoachKind } from './coach-model'
import type { Point } from './coachwork'

type Corner = readonly [position: Point, normal: Point]
type Mesh = {
  vertices: Float32Array
  indices: Uint16Array | Uint32Array
  full: number
}
type Draft = { points: number[]; elements: number[]; full: number }

function templates() {
  const models = new Map<CoachKind, Draft>()
  const seen = new Map<Corner | string, number>()
  let shape: Draft, fabric: boolean
  function section(kind: CoachKind, draw: () => void) {
    seen.clear()
    fabric = kind === 'pillow' || kind === 'cover'
    shape = models.get(kind) ?? { points: [], elements: [], full: 0 }
    draw()
    if (!models.has(kind)) {
      shape.full = shape.elements.length
      models.set(kind, shape)
    }
  }
  function write(vertex: Corner) {
    const key = fabric ? vertex : vertex.join()
    let index = seen.get(key)
    if (index === undefined) {
      index = shape.points.length / 6
      seen.set(key, index)
      shape.points.push(...vertex[0], ...vertex[1])
    }
    shape.elements.push(index)
  }
  function triangle(a: Corner, b: Corner, c: Corner) {
    write(a)
    write(b)
    write(c)
  }
  tessellate(section, triangle)
  tessellate(section, triangle, true)
  const ready = new Map<CoachKind, Mesh>()
  for (const [kind, { points, elements, full }] of models) {
    const Indices = points.length / 6 <= 65536 ? Uint16Array : Uint32Array
    ready.set(kind, { vertices: new Float32Array(points), indices: new Indices(elements), full })
  }
  return ready
}
export const coachMeshes = templates()
