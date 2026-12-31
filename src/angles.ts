import type { FitItem } from './fit-space'
import { dx, dy, dz, base } from '../prototypes/cabin/fittings.js'
import type { Frame } from './coach-pass'
import type { YardView } from './dock-view'
import type { CoachView, CoachSolid } from './coach-model'
import type { Point, SceneView } from './coachwork'
import type { Truck } from './vehicle'

export type Lens = 'home' | 'rear' | 'top' | 'berth' | 'street'
export type Orbit = { yaw: number; pitch: number; zoom: number; lens: Lens }
type Bounds = Pick<Truck, 'length' | 'width' | 'height'>
export const overhead = 1.293
const crane: Orbit = { lens: 'top', yaw: 0, pitch: overhead, zoom: 1 }
const apron: Orbit = { lens: 'rear', yaw: 1.075, pitch: 0.236, zoom: 1 }

export function preset(lens: Lens): Orbit {
  switch (lens) {
    case 'home':
      return { lens, yaw: 2.42, pitch: 0.445, zoom: 0.895 }
    case 'rear':
      return { lens, yaw: 1.55, pitch: 0.19, zoom: 1 }
    case 'top':
      return { lens, yaw: 0, pitch: Math.PI / 2, zoom: 1 }
    case 'berth':
      return { lens, yaw: Math.PI / 2 + 0.674, pitch: 0.125, zoom: 1 }
    case 'street':
      return { lens, yaw: 1.029, pitch: 0.26, zoom: 1 }
  }
}

export function deckBounds({ length: l, width: w }: Bounds) {
  const left = 1.664,
    top = 0.631
  return { left, top, width: l + left + 0.284, height: top + w * Math.sin(overhead) + 0.363 }
}

function basis({ yaw, pitch }: Orbit) {
  const a = Math.sin(yaw),
    b = Math.cos(yaw),
    u = Math.sin(pitch),
    v = Math.cos(pitch)
  return {
    offset: [a * v, u, b * v] as Point,
    project: (x: number, y: number, z: number) => [x * b - z * a, (x * a + z * b) * u - y * v] as const,
  }
}

function bounds({ length: l, width: w, height: h }: Bounds, orbit: Orbit, focus: boolean) {
  const { project } = basis(orbit)
  const corners: (readonly [number, number])[] = []
  const cornersOf = (x1: number, x2: number, y1: number, y2: number, z1: number, z2: number) => {
    for (const x of [x1, x2]) for (const y of [y1, y2]) for (const z of [z1, z2]) corners.push(project(x, y, z))
  }
  if (focus) cornersOf(0, l, 0, 1.38, 0, w)
  else {
    cornersOf(-1.55, -0.18, -0.29, 1.146, w / 2 - 0.88, w / 2 + 0.88)
    cornersOf(-1.27, l - 0.52, -0.711, -0.23, -0.11, w + 0.11)
    cornersOf(-0.11, l + 0.115, -0.16, h + 0.102, -0.11, w + 0.11)
    cornersOf(l, l + 0.247, -0.38, 0, -0.11, w + 0.11)
  }
  const horizontal = corners.map(([x]) => x),
    vertical = corners.map(([, y]) => y)
  const left = Math.min(...horizontal),
    right = Math.max(...horizontal)
  const top = Math.min(...vertical),
    bottom = Math.max(...vertical)
  return { x: (left + right) / 2, y: (top + bottom) / 2, width: right - left, height: bottom - top }
}

export function gateBounds(t: Bounds) {
  const box = bounds(t, apron, false)
  const { project } = basis(apron)
  const top = project(t.length + 0.1, t.height - 0.123, t.width / 2)
  const bottom = project(t.length + 0.1, 0.077, t.width / 2)
  const width = box.width + 0.48,
    height = box.height + 0.22
  const x = box.x - width / 2,
    y = box.y - height / 2
  return {
    x,
    y,
    width,
    height,
    door: { x: top[0] - x, y: top[1] - y, w: t.width * Math.sin(apron.yaw), h: bottom[1] - top[1] },
  }
}

const dot = (p: Point, q: Point) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2]
const move = (p: Point, q: Point, k: number): Point => [p[0] + k * q[0], p[1] + k * q[1], p[2] + k * q[2]]
export type Camera = Pick<
  Frame,
  | 'viewRight'
  | 'viewUp'
  | 'viewForward'
  | 'eyePos'
  | 'kx'
  | 'ky'
  | 'shiftX'
  | 'shiftY'
  | 'ortho'
  | 'background'
  | 'key'
  | 'open'
  | 'overview'
>
type Picture = { camera: Camera; view: CoachView }

function axes({ yaw, pitch }: Orbit, ortho = false) {
  const a = Math.sin(yaw),
    b = Math.cos(yaw),
    u = Math.sin(pitch),
    v = Math.cos(pitch),
    k = ortho ? 1 : -1
  return {
    viewForward: [-a * v, -u, k * b * v] as Point,
    viewRight: [b, 0, k * a] as Point,
    viewUp: [-a * u, v, k * b * u] as Point,
  }
}

function planar(t: Truck, view: SceneView, aspect: number, door: number, yard?: YardView): Picture {
  const deck = view === 'deck'
  const curb = view === 'street'
  const angle = deck ? crane : curb ? { ...apron, yaw: Math.PI + 0.25, pitch: 0.127 } : apron
  const basis = axes(angle, true)
  const rect = () => {
    if (yard) return yard
    if (deck) {
      const d = deckBounds(t)
      return { ...d, left: -d.left }
    }
    const box = bounds(t, angle, false)
    const width = Math.max(box.width + 0.108, (box.height + 0.154) * aspect)
    const height = width / aspect
    return { left: box.x - width / 2, top: height / 2 - box.y, width, height }
  }
  const { left, top, width, height } = rect()
  return {
    camera: {
      ...basis,
      eyePos: move([-t.length / 2, 0, t.width / 2], basis.viewForward, -14),
      kx: 2 / width,
      ky: 2 / height,
      shiftX: -1 - (2 * left) / width,
      shiftY: 1 - (2 * top) / height,
      ortho: true,
      background: deck ? 2 : 1,
      key: deck ? [1, 4.12, -0.9] : [2.5, 3.7, -2.8],
      open: deck,
      overview: deck,
    },
    view: { mode: deck ? 'deck' : 'truck', leaves: [door, door, 0], interior: deck || !!door },
  }
}

export function picture(
  t: Truck,
  mode: SceneView,
  orbit: Orbit,
  aspect: number,
  door: number,
  yard?: YardView
): Picture {
  if (mode !== 'home' && mode !== 'camp' && mode !== 'passage') return planar(t, mode, aspect, door, yard)
  const { lens, zoom, yaw } = orbit
  const outside = lens === 'street',
    top = lens === 'top',
    inside = lens === 'berth',
    rear = lens === 'rear'
  const open = lens === 'home' || top
  const basis = axes(orbit)
  const fov = inside ? 1.242 : rear ? 1.18 : 0.623
  const ky = top
    ? Math.min(1.62 / t.width, (1.79 * aspect) / t.length) * zoom
    : open
      ? 3.25
      : (inside || rear ? zoom : 1) / Math.tan(fov / 2)
  const kx = ky / aspect
  const extent = Math.max(t.width / 1.6, t.length / 2.6, t.height / 1.78)
  const wallNear = top ? null : Math.cos(yaw) < -0.09 ? 'L' : Math.cos(yaw) > 0.09 ? 'R' : null
  const distance = outside ? Math.max(1.94 * ky, 3.32 * kx) + 1.08 : Math.max(1.73 * kx, 1.42 * ky) + 1.14
  const eyePos: Point = inside
    ? [t.length / 2 - 0.119, 0.884, -t.width / 2 + 0.33]
    : rear
      ? [t.length / 2 + 0.74, 1.36, 0.036]
      : move(
          outside ? [-0.48, 0.44, 0] : top ? [0, 0, 0] : [0.04, 0.79, 0.01],
          basis.viewForward,
          (-distance * extent) / zoom
        )
  const leaves = rear ? 1 : outside ? door : 0
  return {
    camera: {
      ...basis,
      eyePos,
      kx,
      ky,
      shiftX: 0,
      shiftY: outside ? 0.016 : open && mode === 'home' ? 0.068 : 0,
      ortho: top,
      background: 0,
      key: open ? [1.94, 3.23, wallNear === 'R' ? 1.99 : -1.99] : [2.57, 1.48, -0.34],
      open,
      overview: open,
    },
    view: {
      mode: open ? 'overview' : 'truck',
      wallNear,
      frontVisible: !top && Math.sin(yaw) > 0.08,
      leaves: [leaves, leaves, 0],
      dock: rear || outside,
    },
  }
}

export function bench({ f }: FitItem, width: number, height: number): Picture {
  const aspect = width / height,
    pad = Math.min(0.61, Math.max(0.17, (width <= 565 ? 228 : 167) / height))
  const left = f === 'L',
    right = f === 'R'
  const basis = axes({
    lens: 'top',
    zoom: 1,
    yaw: left ? Math.PI : 0,
    pitch: left || right ? 0 : f === 'F' ? Math.PI / 2 : -Math.PI / 2,
  })
  const ky = Math.min((1 - pad) * 0.97, 0.692 * aspect)
  return {
    camera: {
      ...basis,
      eyePos: move([0, 0.855, 0], basis.viewForward, -4),
      kx: ky / aspect,
      ky,
      shiftX: 0,
      shiftY: pad - 0.046,
      ortho: true,
      background: 0,
      key: [1.94, 3.23, right ? 1.99 : -1.99],
      open: true,
      overview: false,
    },
    view: { mode: 'surface', face: f, wallNear: left ? 'L' : right ? 'R' : null, frontVisible: false },
  }
}
export function cast(camera: Camera, solids: readonly CoachSolid[], x: number, y: number, item?: FitItem) {
  const { viewForward, viewRight, viewUp, eyePos, shiftX, shiftY, kx, ky, ortho } = camera
  const offset = (p: Point) => move(move(p, viewRight, (x - shiftX) / kx), viewUp, (y - shiftY) / ky)
  const eye = ortho ? offset(eyePos) : eyePos
  const ray = ortho ? viewForward : offset(viewForward)
  let nearest = Number.POSITIVE_INFINITY,
    handle = ''
  for (const item of solids) {
    const d = move(eye, item.p, -1)
    let near = 0.018,
      far = nearest
    for (let i = 0; i < 3; i++) {
      const u = dot(d, item.axes[i]),
        w = dot(ray, item.axes[i]),
        r = item.half[i]
      if (Math.abs(w) < 1e-7) {
        if (Math.abs(u) > r) far = -1
      } else {
        const a = (-r - u) / w,
          b = (r - u) / w
        near = Math.max(near, Math.min(a, b))
        far = Math.min(far, Math.max(a, b))
      }
      if (near > far) break
    }
    if (near <= far) {
      nearest = near
      handle = item.handle
    }
  }
  const wall = item?.f === 'L' || item?.f === 'R'
  return {
    handle,
    at: { x: (x + 1) / 2, y: (1 - y) / 2 },
    u: 26 + eye[0] / dx,
    v: wall ? (eye[1] - base) / dy : 16 - eye[2] / dz,
  }
}

function grips(solids: readonly CoachSolid[], handle: string) {
  const area = ({ half: [a, b, c] }: CoachSolid) => a * b + a * c + b * c
  return solids
    .filter((piece) => piece.handle === handle)
    .sort((a, b) => area(b) - area(a))
    .slice(0, 5)
}

export function faceGrip(camera: Camera, orbit: Orbit, solids: readonly CoachSolid[], handle: string) {
  if (orbit.lens !== 'berth' && orbit.lens !== 'rear') return
  for (const grip of grips(solids, handle)) {
    const [x, y, z] = move(camera.eyePos, grip.p, -1)
    const pitch = Math.atan2(y, Math.hypot(x, z))
    if (pitch < -1.4 || pitch > 1.51) continue
    const target = { ...orbit, yaw: Math.atan2(x, z), pitch }
    const hit = cast({ ...camera, ...axes(target) }, solids, 0, 0)
    if (hit.handle === handle) return target
  }
}

export function gripAt(camera: Camera, solids: readonly CoachSolid[], handle: string, point: Point) {
  const { eyePos, viewForward, viewRight, viewUp, kx, ky, shiftX, shiftY, ortho } = camera
  const d = move(point, eyePos, -1)
  const depth = ortho ? 1 : dot(d, viewForward)
  if (depth < 0.018) return
  const x = shiftX + (dot(d, viewRight) * kx) / depth,
    y = shiftY + (dot(d, viewUp) * ky) / depth
  if (Math.abs(x) > 0.95 || Math.abs(y) > 0.94) return
  const hit = cast(camera, solids, x, y)
  if (hit.handle === handle) return hit.at
}

export function visibleGrip(camera: Camera, solids: readonly CoachSolid[], handle: string) {
  for (const piece of grips(solids, handle)) {
    const at = gripAt(camera, solids, handle, piece.p)
    if (at) return at
  }
}
