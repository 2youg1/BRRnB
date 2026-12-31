export type Point = readonly [x: number, y: number, z: number]
export type Corner = readonly [position: Point, normal: Point]
export type Kind = 'box' | 'tube' | 'ball' | 'rib' | 'cover' | 'pillow' | 'enamel'
export type Section = (kind: Kind, draw: () => void) => void
export type Quad = (a: Corner, b: Corner, c: Corner, d: Corner) => void
type Triangle = (a: Corner, b: Corner, c: Corner) => void
export const mapPoint = (p: Point, fn: (value: number, index: number) => number): [number, number, number] => [
  fn(p[0], 0),
  fn(p[1], 1),
  fn(p[2], 2),
]
import { enamel } from './effects.ts'
import { blankets } from './textiles.ts'

const { PI, sin, cos } = Math
export const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x))
export const yAxis: Point = [0, 1, 0]
export const vec = (a: Point, b: Point, f: number) => mapPoint(a, (x, i) => x + b[i] * f)
const scale = (a: Point, f: number) => mapPoint(a, (x) => x * f)
export const sub = (a: Point, b: Point) => vec(a, b, -1)
export const dot = (a: Point, b: Point) => a.reduce((n, x, i) => n + x * b[i], 0)
export const norm = (v: Point) => scale(v, 1 / (Math.hypot(...v) || 1))
export const cross = ([a, b, c]: Point, [x, y, z]: Point): Point => [b * z - c * y, c * x - a * z, a * y - b * x]

export function shapeBuffers(): Record<Kind, number[]> {
  return { box: [], tube: [], ball: [], rib: [], cover: [], pillow: [], enamel: [] }
}
export const kinds = Object.keys(shapeBuffers()) as Kind[]

export function buildGeometry() {
  const ranges = shapeBuffers()
  const v: number[] = []
  const vert = (p: Point, n: Point) => v.push(...p, ...n)
  const tri = (a: Corner, b: Corner, c: Corner) => {
    vert(...a)
    vert(...b)
    vert(...c)
  }
  const section = (name: Kind, fn: () => void) => {
    const start = v.length / 6
    fn()
    ranges[name] = [start, v.length / 6 - start]
  }
  tessellate(section, tri)
  return { vertices: new Float32Array(v), ranges }
}

export function tessellate(section: Section, tri: Triangle, coarse = false) {
  const quad = (a: Corner, b: Corner, c: Corner, d: Corner) => {
    tri(a, b, c)
    tri(c, d, a)
  }
  section('box', () => {
    for (let axis = 0; axis < 3; axis++)
      for (const sign of [-1, 1]) {
        const co = (i: number, j: number): Corner => {
          const b: [number, number, number] = [1, 1, 1],
            n: [number, number, number] = [0, 0, 0]
          const seq = [-1, 0, 0, 1]
          b[axis] = sign
          n[axis] = sign
          for (const [a, k] of [
            [(axis + 1) % 3, i],
            [(axis + 2) % 3, j],
          ]) {
            b[a] = k < 2 ? -1 : 1
            n[a] = seq[k]
          }
          return [b, norm(n)]
        }
        if (coarse) {
          quad(co(1, 1), co(2, 1), co(2, 2), co(1, 2))
          continue
        }
        for (let i = 0; i < 3; i++)
          for (let j = 0; j < 3; j++) quad(co(i, j), co(i + 1, j), co(i + 1, j + 1), co(i, j + 1))
      }
  })
  section('tube', () => {
    const sides = coarse ? 8 : 24
    const polar = (i: number, y: number): Point => [cos((PI * i) / (sides / 2)), y, sin((PI * i) / (sides / 2))]
    for (let i = 0; i < sides; i++) {
      const vc = (a: number, y: number): Corner => [polar(a, y), polar(a, 0)]
      quad(vc(i, -1), vc(i + 1, -1), vc(i + 1, 1), vc(i, 1))
      for (const y of [-1, 1]) {
        const n: Point = [0, y, 0]
        tri([polar(i, y), n], [polar(i + 1, y), n], [n, n])
      }
    }
  })
  section('ball', () => {
    const sides = coarse ? 8 : 16,
      rings = coarse ? 5 : 10
    const c = (i: number, j: number): Corner => {
      const t = (PI * i) / (sides / 2),
        u = (PI * j) / rings
      const p: Point = [cos(t) * sin(u), cos(u), sin(t) * sin(u)]
      return [p, p]
    }
    for (let i = 0; i < sides; i++)
      for (let j = 0; j < rings; j++) quad(c(i, j), c(i + 1, j), c(i + 1, j + 1), c(i, j + 1))
  })
  blankets(section, quad, coarse)
  enamel(section, quad)
  section('rib', () => {
    const xs = [-1, -0.62, -0.55, -0.49, -0.28, -0.22, -0.154, 0.154, 0.22, 0.28, 0.49, 0.55, 0.62, 1]
    const zs = [-1, -1, -0.96, -0.81, 0.81, 0.96, 1, 1, 0.96, 0.81, -0.81, -0.96, -1, -1]
    const point = (i: number, s: number): Corner => {
      const a = Math.max(0, i - 1),
        b = Math.min(xs.length - 1, i + 1)
      return [[xs[i], s, zs[i]], norm([-(zs[b] - zs[a]) * 0.154, 0, xs[b] - xs[a]])]
    }
    for (let i = 0; i < xs.length - 1; i++) quad(point(i, -1), point(i + 1, -1), point(i + 1, 1), point(i, 1))
  })
}
