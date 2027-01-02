import { bench, cast, faceGrip, picture, preset, visibleGrip, type Camera } from './angles'
import { alignBerth } from './berth-projection'
import { control } from './cabin-touch'
import { coachKinds, type CoachModel } from './coach-model'
import { assemble, cabinScene } from './coach-parts'
import type { CabinStage, Motion, Point, VehicleRenderer } from './coachwork'
import { putItem } from './fit-space'

const dot = (a: Point, b: Point) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const sub = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const vertices: readonly Point[] = [
  [-1, -1, -1],
  [1, -1, -1],
  [1, 1, -1],
  [-1, 1, -1],
  [-1, -1, 1],
  [1, -1, 1],
  [1, 1, 1],
  [-1, 1, 1],
]
const sides = [
  [0, -1, [0, 3, 7, 4]],
  [0, 1, [1, 5, 6, 2]],
  [1, -1, [0, 4, 5, 1]],
  [1, 1, [3, 2, 6, 7]],
  [2, -1, [0, 1, 2, 3]],
  [2, 1, [4, 7, 6, 5]],
] as const
const lit: Point = [0.38, 0.82, -0.43]
type Facet = { points: readonly Point[]; depth: number; color: string }

function flatPaint(
  ctx: CanvasRenderingContext2D,
  geometry: CoachModel,
  camera: Camera,
  w: number,
  h: number,
  light: boolean
) {
  ctx.clearRect(0, 0, w, h)
  if (!camera.background) {
    const shade = ctx.createLinearGradient(0, 0, 0, h)
    shade.addColorStop(0, light ? '#59656c' : '#283849')
    shade.addColorStop(1, light ? '#263039' : '#0d1828')
    ctx.fillStyle = shade
    ctx.fillRect(0, 0, w, h)
  }
  const { eyePos, viewForward, viewRight, viewUp, kx, ky, shiftX, shiftY, ortho } = camera
  const faces: Facet[] = []
  for (const kind of coachKinds) {
    const parts = geometry.parts[kind]
    for (let i = 0; i < parts.length; i += 20) {
      const tag = parts[i + 19]
      if (tag === 33 || tag === 27 || tag === 28 || tag === 23) continue
      const center: Point = [parts[i + 12], parts[i + 13], parts[i + 14]]
      const axes = [0, 4, 8].map((j): Point => [parts[i + j], parts[i + j + 1], parts[i + j + 2]])
      const sizes = [parts[i + 3], parts[i + 7], parts[i + 11]]
      const d = sub(center, eyePos)
      const points = vertices.map((v): Point => {
        const pos: Point = [
          d[0] + axes[0][0] * sizes[0] * v[0] + axes[1][0] * sizes[1] * v[1] + axes[2][0] * sizes[2] * v[2],
          d[1] + axes[0][1] * sizes[0] * v[0] + axes[1][1] * sizes[1] * v[1] + axes[2][1] * sizes[2] * v[2],
          d[2] + axes[0][2] * sizes[0] * v[0] + axes[1][2] * sizes[1] * v[1] + axes[2][2] * sizes[2] * v[2],
        ]
        const z = dot(pos, viewForward)
        const f = ortho ? 1 : Math.max(0.018, z)
        return [
          ((1 + shiftX + (dot(pos, viewRight) * kx) / f) * w) / 2,
          ((1 - shiftY - (dot(pos, viewUp) * ky) / f) * h) / 2,
          z,
        ]
      })
      for (const [axis, sign, corners] of sides) {
        const normal = axes[axis]
        const toward = ortho ? dot(normal, viewForward) * sign : dot(normal, d) * sign + sizes[axis]
        if (toward >= 0) continue
        const face = corners.map((j) => points[j])
        if (face.some((p) => p[2] <= 0.018 || !Number.isFinite(p[0] + p[1]))) continue
        if (
          face.every((p) => p[0] < 0) ||
          face.every((p) => p[0] > w) ||
          face.every((p) => p[1] < 0) ||
          face.every((p) => p[1] > h)
        )
          continue
        const glow = (light ? 0.72 : 0.62) + Math.max(0, sign * dot(normal, lit)) * 0.36
        const color =
          'rgb(' + [16, 17, 18].map((j) => Math.round(255 * Math.min(1, parts[i + j] * glow))).join(',') + ')'
        const broadFloor = camera.overview && center[1] < 0.02 && sizes[0] > 0.55 && sizes[2] > 0.55
        const depth = broadFloor
          ? Math.max(...face.map((p) => p[2]))
          : face.reduce((n, p) => n + p[2], 0) / face.length
        faces.push({ points: face, depth, color })
      }
    }
  }
  faces.sort((a, b) => b.depth - a.depth)
  for (const { points, color } of faces) {
    ctx.beginPath()
    ctx.moveTo(points[0][0], points[0][1])
    for (const p of points.slice(1)) ctx.lineTo(p[0], p[1])
    ctx.closePath()
    ctx.strokeStyle = ctx.fillStyle = color
    ctx.lineWidth = 0.6
    ctx.fill()
    ctx.stroke()
  }
}

export function createFlatVehicle(): VehicleRenderer {
  let draw: (() => void) | undefined
  let close: (() => void) | undefined
  let pose: Motion = { open: 0, mat: 0, latch: 0 }
  const mount: VehicleRenderer['mount'] = (host: CabinStage, truck, mode, _still, yard) => {
    close?.()
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('无法创建二维画布')
    canvas.className = 'van-canvas van-flat-canvas'
    canvas.setAttribute('aria-hidden', 'true')
    host.append(canvas)
    host.dataset.renderer = '2d'
    const session = new AbortController()
    const { signal } = session
    const orbit = preset(mode === 'camp' ? 'top' : 'home')
    const live = mode === 'home'
    let camera: Camera | undefined, geometry: CoachModel | undefined
    let raf = 0
    pose = { open: 0, mat: Number(truck.mat), latch: 0 }
    function paint() {
      raf = 0
      if (!host.isConnected || signal.aborted || !host.clientWidth || !host.clientHeight) return
      const w = host.clientWidth,
        h = host.clientHeight
      const scale = Math.min(1.5, window.devicePixelRatio || 1, Math.sqrt(800000 / (w * h)))
      canvas.width = Math.max(1, Math.round(w * scale))
      canvas.height = Math.max(1, Math.round(h * scale))
      const edit = live ? host.preview : undefined
      const { camera: aim, view } = edit ? bench(edit, w, h) : picture(truck, mode, orbit, w / h, pose.open, yard)
      const scene = cabinScene(truck, view)
      const stage = edit
        ? {
            ...truck,
            bedding: edit.t === 'mat' ? null : truck.bedding,
            fitout: putItem(
              truck.fitout ?? { items: [], links: {}, pack: truck.battery !== 'none', serial: 0 },
              edit
            ),
          }
        : truck
      geometry = assemble(
        stage,
        edit && stage.fitout ? { ...scene, current: stage.fitout, editing: edit } : scene,
        view,
        pose,
        yard
      )
      camera = aim
      const day = !truck.night || scene.energy?.light || scene.energy?.heat
      flatPaint(ctx!, geometry, aim, canvas.width, canvas.height, !!day)
      if (live || mode === 'camp') host.dataset.light = !truck.night ? 'day' : day ? 'lit' : 'night'
      host.dataset.ready = ''
      if (mode === 'camp') alignBerth(host, truck, aim, geometry)
      if (live) host.hand?.project()
    }
    function request() {
      if (!raf && !signal.aborted) raf = requestAnimationFrame(paint)
    }
    if (live) {
      control(
        host,
        canvas,
        orbit,
        request,
        (x, y) => {
          if (host.preview)
            return cast(bench(host.preview, host.clientWidth, host.clientHeight).camera, [], x, y, host.preview)
          if (camera && geometry) return cast(camera, geometry.solids, x, y)
          return undefined
        },
        signal
      )
      host.view = {
        find(handle) {
          return camera && geometry ? visibleGrip(camera, geometry.solids, handle) : undefined
        },
        face(handle) {
          if (!camera || !geometry || host.preview) return
          const at = visibleGrip(camera, geometry.solids, handle)
          if (at) return at
          const target = faceGrip(camera, orbit, geometry.solids, handle)
          if (!target) return
          Object.assign(orbit, target)
          request()
          return { x: 0.5, y: 0.5 }
        },
        aim: request,
      }
    }
    const observer = new ResizeObserver(request)
    observer.observe(host)
    draw = request
    request()
    close = () => {
      session.abort()
      observer.disconnect()
      cancelAnimationFrame(raf)
      delete host.view
      delete host.dataset.ready
      delete host.dataset.renderer
      canvas.remove()
      close = draw = undefined
    }
    return close
  }
  return {
    mount,
    change(next) {
      pose = next
      draw?.()
    },
    dispose() {
      close?.()
    },
  }
}
