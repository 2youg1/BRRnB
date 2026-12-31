import type { linenView } from './linen'

type Core = 'foam' | 'coir' | 'latex' | 'gel' | 'coil' | 'pocket' | 'double' | 'hybrid'
const cores: Record<string, Core> = {
  mFoam: 'foam',
  mWash: 'foam',
  mSupport: 'foam',
  mCoir: 'coir',
  mGel: 'gel',
  mLatex: 'latex',
  mPure: 'latex',
  mCoil: 'coil',
  mQuilt: 'coil',
  mPocket: 'pocket',
  mEdge: 'pocket',
  mFirm: 'pocket',
  mDouble: 'double',
  mHybrid: 'hybrid',
}
export const mattressCore = (id: string) => cores[id] ?? 'foam'

type Base = NonNullable<ReturnType<typeof linenView>['base']>
type Place = (
  x: number,
  y: number,
  z: number,
  length: number,
  height: number,
  width: number,
  color: string,
  radius: number,
  tag?: number
) => void

export function mattressPanel(place: Place, base: Base, l: number, w: number, panel?: number) {
  const { id, face, trim, depth: h, tag } = base
  const core = mattressCore(id)
  const springs = core === 'coil' || core === 'pocket' || core === 'double' || core === 'hybrid'
  const radius = Math.min(0.024, h * 0.23)
  place(0, 0, 0, l, h, w, face, radius, tag)
  const edge = (at: number, size: number, color: string, extra: number, material = 21) =>
    place(0, at, 0, l + extra * 0.4, size, w + extra, color, Math.min(size * 0.46, radius), material)
  const welt = Math.min(0.009, h * 0.106)
  const lip = h * 0.5 - Math.max(welt, radius * 0.74)
  for (const side of [-1, 1]) edge(side * lip, welt, trim, 0.004)
  if (springs) {
    const top = core === 'hybrid' ? 0.03 : h * (core === 'double' ? 0.19 : 0.24)
    const center = 0.5 * (lip - 0.5 * h + top)
    edge(-center, h - lip * 0.24 - top, trim, 0.002, core === 'coil' ? 22 : 21)
    edge(h * 0.5 - top, welt, trim, 0.0045)
    if (core === 'double') {
      edge(-0.13 * h, 0.012, face, 0.005)
      edge(0.177 * h, 0.019, trim, 0.003, 22)
    }
    if (core === 'hybrid') edge(h * 0.5 - top - 0.016, 0.014, 'c6b286', 0.0045)
    if (panel !== 1)
      for (const side of [-1, 1]) {
        const z = side * (w * 0.5 + 0.004)
        const x = panel === undefined ? l * 0.285 : 0
        for (const a of panel === undefined ? [-x, x] : [0]) {
          place(a, -center, z, 0.153, 0.031, 0.006, face, 0.003)
          for (const sign of [-1, 1])
            place(a + sign * 0.071, -center, z + side * 0.001, 0.019, 0.048, 0.006, trim, 0.002)
        }
      }
  } else if (core === 'latex' || core === 'coir') {
    edge(-h * 0.05, h * 0.39, trim, 0.003, core === 'coir' ? 22 : 21)
    if (core === 'latex') edge(-h * 0.05, 0.005, face, 0.004)
  } else if (core === 'gel') {
    edge(h * 0.125, 0.007, trim, 0.003)
  }
  if (panel === undefined || panel === 2) {
    const z = w * 0.221
    const end = l * 0.5 + 0.003
    if (!springs) {
      edge(-h * 0.176, 0.004, trim, 0.004)
      place(end, -h * 0.176, -z, 0.004, 0.009, 0.013, '75654e', 0.001, 6)
      place(end + 0.002, -h * 0.176, -z - 0.016, 0.003, 0.006, 0.026, 'c9b68e', 0.001, 6)
    }
    const size = Math.min(0.048, h * 0.5)
    place(end, 0, z, 0.004, size, 0.094, 'eadfc6', 0.001)
    place(end + 0.002, 0, z + 0.032, 0.002, 0.75 * size, 0.018, trim, 0.001)
    for (const sign of [-1, 1])
      place(
        end + 0.002,
        sign * 0.129 * size,
        z - 0.011,
        0.002,
        0.11 * size,
        sign > 0 ? 0.048 : 0.03,
        '5a524b',
        0.001
      )
  }
}
