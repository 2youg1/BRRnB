import { enamel } from './effects.js'
import { blankets } from './textiles.js'

const { PI, sin, cos } = Math
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
export const yAxis = [0, 1, 0]
export const vec = (a, b, f) => a.map((x, i) => x + b[i] * f)
const scale = (a, f) => a.map((x) => x * f)
export const sub = (a, b) => vec(a, b, -1)
export const dot = (a, b) => a.reduce((n, x, i) => n + x * b[i], 0)
export const norm = (v) => scale(v, 1 / (Math.hypot(...v) || 1))
export const cross = ([a, b, c], [x, y, z]) => [b * z - c * y, c * x - a * z, a * y - b * x]

export function shapeBuffers() {
  return { box: [], tube: [], ball: [], rib: [], cover: [], pillow: [], enamel: [] }
}
export const kinds = Object.keys(shapeBuffers())

export function buildGeometry() {
  const ranges = shapeBuffers()
  const v = []
  const vert = (p, n) => v.push(...p, ...n)
  const tri = (a, b, c) => {
    vert(...a)
    vert(...b)
    vert(...c)
  }
  const section = (name, fn) => {
    const start = v.length / 6
    fn()
    ranges[name] = [start, v.length / 6 - start]
  }
  tessellate(section, tri)
  return { vertices: new Float32Array(v), ranges }
}

export function tessellate(section, tri, coarse = false) {
  const quad = (a, b, c, d) => {
    tri(a, b, c)
    tri(c, d, a)
  }
  section('box', () => {
    for (let axis = 0; axis < 3; axis++)
      for (let sign of [-1, 1]) {
        const co = (i, j) => {
          const b = [1, 1, 1],
            n = [0, 0, 0]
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
    const polar = (i, y) => [cos((PI * i) / (sides / 2)), y, sin((PI * i) / (sides / 2))]
    for (let i = 0; i < sides; i++) {
      const vc = (a, y) => [polar(a, y), polar(a, 0)]
      quad(vc(i, -1), vc(i + 1, -1), vc(i + 1, 1), vc(i, 1))
      for (let y of [-1, 1]) {
        const n = [0, y, 0]
        tri([polar(i, y), n], [polar(i + 1, y), n], [n, n])
      }
    }
  })
  section('ball', () => {
    const sides = coarse ? 8 : 16,
      rings = coarse ? 5 : 10
    const c = (i, j) => {
      const t = (PI * i) / (sides / 2),
        u = (PI * j) / rings
      const p = [cos(t) * sin(u), cos(u), sin(t) * sin(u)]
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
    const point = (i, s) => {
      const a = Math.max(0, i - 1),
        b = Math.min(xs.length - 1, i + 1)
      return [[xs[i], s, zs[i]], norm([-(zs[b] - zs[a]) * 0.154, 0, xs[b] - xs[a]])]
    }
    for (let i = 0; i < xs.length - 1; i++) quad(point(i, -1), point(i + 1, -1), point(i + 1, 1), point(i, 1))
  })
}
