import { panel, panels, type WallPad } from '../bedding.ts'
import type { Primitives } from './body'

type Brush = Pick<Primitives, 'box' | 'ball' | 'rotY'>
const finish: Record<string, number> = {
  aWave: 50,
  wIvory: 51,
  wFoil: 52,
  aButyl: 53,
  aLight: 54,
  wBlack: 55,
  wGray: 56,
  aRubber: 57,
  wBubble: 58,
  wCell: 59,
  wWool: 60,
  wCork: 61,
}
const relief: Record<string, number> = { aWave: 0, aButyl: 1, aLight: 2, aRubber: 3 }
export const warmTags = panels.filter((p) => p.slot === 'warm').map((p) => finish[p.id])
export const firstLayeredTag = Math.max(...Object.values(finish)) + 1

function condensate(
  { ball }: Brush,
  wet: number,
  x: number,
  y: number,
  z: number,
  sign: number,
  pitch: number,
  seed: number
) {
  const spread = Math.min(1, (wet - 0.05) / 0.6)
  for (let j = 0; j < Math.ceil(wet * 5); j++) {
    const f = Math.sin(59 * seed + j * 13)
    const drop = x + pitch * 0.43 * Math.sin(47 * seed + 37 * j + 0.73)
    const size = (0.006 + 0.008 * spread) * (1 + 0.22 * f)
    ball(drop, y - size * 0.36, z, size * 0.72, size * (1.25 + 0.65 * f), size * 0.82, '789ba4', 35)
  }
  if (wet < 0.65) return
  const fill = (wet - 0.65) / 0.35,
    edge = (0.039 + 0.077 * fill) * pitch
  const center = x + pitch * 0.2 * Math.sin(73 * seed)
  ball(center, y + 0.004, z - sign * 0.001, edge * 3.1, 0.02 + 0.022 * fill, 0.023 + 0.017 * fill, '445862', 35)
  ball(center - edge * 0.49, y - 0.014, z + sign * 0.002, edge * 1.7, 0.009 + 0.01 * fill, 0.018, '7296a0', 35)
}

export function lineWall(
  brush: Brush,
  w: WallPad | undefined,
  x: number,
  y: number,
  z: number,
  width: number,
  height: number,
  sign = 1,
  clearance = 0.016
) {
  if (!w) return
  const { box, rotY } = brush
  const sound = panel(w.sound),
    warm = panel(w.warm)
  const face = warm ?? sound
  if (!face) return
  const layered = !!(warm && sound)
  const wet = w.water / 100
  const depth = ((warm?.mm ?? 0) + (sound?.mm ?? 0)) / 1000
  const wave = face.id === 'aWave'
  const peak = z + sign * Math.min(clearance, depth)
  const rise = wave ? Math.min(0.013, clearance * 0.54) : 0
  const front = peak - sign * rise
  const pitchMax = sound?.id === 'aButyl' ? 0.75 : sound?.id === 'aWave' ? 0.5 : face.id === 'wCork' ? 0.82 : 1
  const n = Math.ceil(width / pitchMax)
  const pitch = width / n
  const seam = layered ? sound.second : face.second
  const finishTag = layered
    ? firstLayeredTag + relief[sound.id] * warmTags.length + warmTags.indexOf(finish[face.id])
    : finish[face.id]
  const tag = finishTag + wet * 0.5
  const d = face.mm / 1000 - rise
  if (layered) {
    const backing = sound.mm / 1000
    box(x, y, front - sign * (d + backing / 2), width, height, backing, sound.main, finish[sound.id], 0.002)
  }
  for (let i = 0; i < n; i++) {
    const a = x - width / 2 + pitch * (i + 0.5)
    box(a, y, front - (sign * d) / 2, pitch, height, d, face.main, tag, 0.002)
    if (wave) {
      const slots = Math.max(2, Math.round(pitch / 0.054))
      const rib = Math.SQRT2 * (rise + 0.005)
      for (let j = 0; j < slots; j++) {
        const off = ((j + 0.5 - slots / 2) * pitch) / slots
        box(a + off, y, front - sign * 0.005, rib, height - 0.008, rib, '4a596e', tag, 0.002, rotY(Math.PI / 4))
      }
    }
    if (i > 0) box(a - pitch / 2, y, peak, 0.014, height, 0.004, seam, 21, 0.001)
    if (height > 1.5) {
      for (const side of [-1, 1]) {
        const h = y + side * (height / 2 - 0.008)
        box(a, h, peak, pitch, 0.016, 0.004, seam, 21, 0.001)
      }
    }
    if (wet >= 0.05 && y - height / 2 < 0.16) {
      condensate(
        brush,
        wet,
        a,
        y - height / 2 + 0.006,
        peak + sign * 0.002,
        sign,
        pitch,
        Math.round((a + 3 * y) * 100)
      )
    }
  }
  if (width > 2) {
    const a = x + width * 0.5 - 0.094
    const h = y + height / 2 - 0.081
    box(a, h, peak + sign * 0.001, 0.119, 0.049, 0.003, 'dfcaa5', 21)
    box(a - 0.044, h, peak + sign * 0.003, 0.015, 0.033, 0.001, face.second, 21)
    for (let j = 0; j < 3; j++)
      box(a + 0.008, h + 0.011 - j * 0.011, peak + sign * 0.003, 0.065 - j * 0.009, 0.003, 0.001, '4e5054', 21)
  }
}
