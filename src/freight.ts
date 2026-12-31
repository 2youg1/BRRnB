import { cageHeight } from './coachwork.ts'
import type { Load } from './vehicle'
import type { Builder } from './coachwork'

const steel = 0x8f9da5,
  ink = 0x1e2d38
const paper = 0xefddba,
  strap = 0xc9712a
const digitMasks = [0x3f, 6, 0x5b, 0x4f, 0x66, 0x6d, 0x7d, 7, 0x7f, 0x6f]
const strokes = [
  [0, -1],
  [1, -0.5],
  [1, 0.5],
  [0, 1],
  [-1, 0.5],
  [-1, -0.5],
  [0, 0],
] as const

function tag(m: Builder, x: number, y: number, z: number, n: number, top: boolean, deck: boolean) {
  const bar = (u: number, v: number, k: number, w: number, h: number, d: number, c: number) => {
    if (top) m.block(x + (deck ? u : -u), y + k, z + v, w, d, h, c)
    else m.block(x + k, y - v, z + u, d, h, w, c)
  }
  bar(0, 0, 0, 0.325, 0.225, 0.015, ink)
  bar(0, 0, 0.01, 0.307, 0.201, 0.013, paper)
  for (const [i, b] of [Math.floor(n / 10), n % 10].entries()) {
    for (const [k, [u, v]] of strokes.entries()) {
      if (!(digitMasks[b] & (1 << k))) continue
      bar((i - 0.5) * 0.118 + u * 0.039, v * 0.077, 0.019, u ? 0.019 : 0.093, u ? 0.072 : 0.018, 0.006, ink)
    }
  }
}

export function waybill(m: Builder, b: Load, deck: boolean) {
  const { length: w, width: d } = b.at
  const x = b.at.x + w / 2,
    z = b.at.z + d / 2,
    h = cageHeight - 0.027
  tag(m, x - 0.087, h + 0.004, z, b.number, true, deck)
  tag(m, x + w / 2 - 0.009, 0.821, z, b.number, false, deck)
  if (!b.strapped) return
  const u = x + w * 0.236,
    v = z + d / 2 - 0.018
  for (const side of [-1, 1]) {
    const a = z + side * (d / 2 - 0.015),
      c = u + (b.loose ? 0.122 : 0)
    m.beam([u, 0.086, a], [c, 0.59, a], 0.023, 0.051, strap)
    m.beam([c, 0.59, a], [u, h, a], 0.023, 0.051, strap)
  }
  const sag = b.loose ? 0.043 : 0
  m.beam([u, h, z - d / 2 + 0.017], [u - sag, h - sag, z], 0.059, 0.014, strap)
  m.beam([u - sag, h - sag, z], [u, h, v], 0.059, 0.014, strap)
  m.block(u, h + 0.002, z + d * 0.254, 0.096, 0.031, 0.112, ink, 0.011)
  m.block(u, h + 0.018, z + d * 0.254, 0.059, 0.008, 0.069, steel)
}
