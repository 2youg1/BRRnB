import type { FitCircuit, FitLink, FitItem } from './layout'
import { distance } from './routine.ts'
type Surface = { items: readonly FitItem[] }
export const fasteners = {
  tape: { name: '普通胶带', load: 36, qty: 24 },
  electric: { name: '电工胶带', load: 56, qty: 20 },
  cloth: { name: '加厚布基胶带', load: 125, qty: 16 },
  tie: { name: '小捆扎带', load: 145, qty: 6 },
  clip: { name: '线卡', load: 290, qty: 30 },
  clamp: { name: '金属管箍', load: 890, qty: 16 },
  bracket: { name: '管托架', load: 2500, qty: 8 },
  screw: { name: '螺钉', load: 1600, qty: 36 },
}
export function wiring(key: FitCircuit): FitLink {
  const duct = key === 'duct'
  return {
    pins: [],
    feed: 'cell',
    rigid: false,
    fix: duct ? 'clamp' : ['heat', 'supply'].includes(key) ? 'clip' : 'electric',
    gap: key === 'supply' ? 0 : duct ? 12 : 10,
  }
}
export function profile(key: FitCircuit, rigid: boolean) {
  const [mass, radius, flex, name] = (
    {
      light: [64, 0.13, 0.14, '细灯线'],
      motor: [94, 0.17, 0.16, '风机软线'],
      supply: [180, 0.21, 0.18, '插排软线'],
      heat: [255, 0.24, 0.21, '粗护套线'],
      duct: [810, 0.84, 0.23, '波纹软管'],
    } as const
  )[key]
  return rigid
    ? { mass: mass + 250, radius: radius + 0.14, flex: 0, name: key === 'duct' ? '硬风管' : '硬线槽' }
    : { mass, radius, flex, name }
}
const dotAt = (a: readonly number[], b: readonly number[], f: number) => a.map((x, i) => x + (b[i] - x) * f)
function covered(s: Surface, [x, y, z]: readonly number[]) {
  return s.items.some((o) => {
    if (
      o.t !== 'quilt' ||
      !(
        (o.f === 'L' && y === 0) ||
        (o.f === 'R' && y === 32) ||
        (o.f === 'T' && z === 34) ||
        (o.f === 'F' && z === 0)
      )
    )
      return false
    const v = o.f === 'L' || o.f === 'R' ? z : y
    return x > o.u && x < o.u + (o.turn % 2 ? o.b : o.a) && v > o.v && v < o.v + (o.turn % 2 ? o.a : o.b)
  })
}
export function span(
  s: Surface,
  key: FitCircuit,
  choice: FitLink,
  bends: readonly (readonly number[])[],
  tension = 1
) {
  const { rigid, fix, gap, pins } = choice
  const spec = profile(key, rigid)
  const anchors = [bends[0]]
  const clamps: {
      at: readonly number[]
      kind: keyof typeof fasteners
      load: number
      issue: string
      pinIndex: number
      axis: number[]
    }[] = [],
    pts = [bends[0]]
  let length = 0,
    drop = 0,
    error = ''
  for (let i = 1; i < bends.length; i++) {
    const a = bends[i - 1],
      b = bends[i]
    const freeLead = a[1] > 0 && a[1] < 32 && a[2] > 0 && a[2] < 34
    let count = freeLead || !gap || a[2] + b[2] === 0 ? 1 : Math.ceil(distance(a, b) / gap)
    if (bends.length === 2 && (rigid || key === 'duct') && distance(a, b) > 3) count = Math.max(2, count)
    for (let j = 1; j <= count; j++) anchors.push(dotAt(a, b, j / count))
  }
  for (let i = 1; i < anchors.length; i++) {
    const a = anchors[i - 1],
      b = anchors[i],
      len = distance(a, b)
    const sag = Math.min(a[2], b[2], Math.hypot(b[0] - a[0], b[1] - a[1]) * spec.flex * tension)
    drop = Math.max(drop, sag)
    const n = sag > 0 ? Math.min(12, Math.ceil(len / 2)) : 1
    for (let j = 1; j <= n; j++) {
      const t = j / n,
        p = dotAt(a, b, t)
      p[2] -= 4 * t * (1 - t) * sag
      length += distance(pts[pts.length - 1], p)
      pts.push(p)
    }
    if (i === anchors.length - 1) continue
    const pinIndex = pins.findIndex((p) => distance(p.at, b) < 0.01)
    const pin = pins[pinIndex]
    const kind: keyof typeof fasteners = rigid ? 'screw' : pin?.fix || fix
    const holder = fasteners[kind]
    const load = Math.ceil(((len + distance(b, anchors[i + 1])) / 40) * spec.mass * (b[2] === 34 ? 1.5 : 1))
    const tape = ['tape', 'electric', 'cloth'].includes(kind)
    let issue = ''
    if (!rigid && key === 'duct' && tape) issue = holder.name + '贴不住粗管，换管箍或托架'
    else if (!rigid && key === 'duct' && ['clip', 'tie'].includes(kind)) issue = '固定件套不住粗管，换管箍或托架'
    else if (tape && covered(s, b)) issue = '胶带下是隔热毯，移到铁皮上或换机械固定'
    else if (load > holder.load) issue = holder.name + '承不住这段重量，缩小间距或换固定件'
    if (!error) error = issue
    clamps.push({ at: b, kind, load, issue, pinIndex, axis: anchors[i + 1].map((v, k) => v - a[k]) })
  }
  return { clamps, pts, length, drop, error, spec }
}
