import { coachPass, engineFor, type Frame } from './coach-pass'
import { lighting, drinkLight, type CoachModel } from './coach-model'
import { assemble, cabinScene } from './coach-parts'
import {
  visibleGrip,
  type Search,
  cast,
  picture,
  bench,
  preset,
  type Camera,
  type Orbit,
  type Lens,
} from './angles'
import type { CabinStage, EngineScript, Motion, VehicleRenderer } from './coachwork'
import { xyz } from '../prototypes/cabin/fittings.js'
import type { Truck } from './vehicle'
import { playback, animateScene } from '../prototypes/cabin/motion.js'
import { putItem } from './fit-space'
import { pos } from '../prototypes/cabin/layout.js'

const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))
type Contact = { x: number; y: number; drag: boolean; lift: boolean }
type Hit = ReturnType<typeof cast>
const isLens = (key: string | undefined): key is Lens =>
  key === 'berth' || key === 'rear' || key === 'top' || key === 'home' || key === 'street'

function control(
  host: HTMLElement,
  canvas: HTMLCanvasElement,
  orbit: Orbit,
  request: () => void,
  pick: (x: number, y: number) => Hit | undefined,
  signal: AbortSignal
) {
  const buttons = host.closest('.cg-bay')?.querySelectorAll<HTMLButtonElement>('[data-lens]') ?? []
  const contacts = new Map<number, Contact>()
  const refresh = () => {
    host.dataset.camera = orbit.lens
    for (const b of buttons)
      if (isLens(b.dataset.lens)) b.setAttribute('aria-pressed', String(b.dataset.lens === orbit.lens))
  }
  const look = (lens: Lens) => {
    Object.assign(orbit, preset(lens))
    refresh()
    request()
  }
  const turn = () => host.dispatchEvent(new Event('coachturn', { bubbles: true }))
  const zoom = (factor: number) => {
    turn()
    orbit.zoom = clamp(orbit.zoom * factor, 0.72, 2.6)
    request()
  }
  const rotate = (dx: number, dy: number) => {
    if (orbit.lens === 'top') return
    turn()
    orbit.yaw += dx
    const inVan = orbit.lens === 'berth' || orbit.lens === 'rear'
    orbit.pitch = clamp(orbit.pitch + dy, inVan ? -1.4 : 0.02, 1.51)
    request()
  }
  const gap = () => {
    const [a, b] = contacts.values()
    return Math.max(1, Math.hypot(a.x - b.x, a.y - b.y))
  }
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      if (e.button !== 0 || contacts.size >= 2) return
      canvas.setPointerCapture(e.pointerId)
      const lift = !!host.dataset.grasp && hit(e)?.handle === host.dataset.grasp
      contacts.set(e.pointerId, { x: e.clientX, y: e.clientY, drag: false, lift })
      if (contacts.size === 2)
        for (const hand of contacts.values()) {
          hand.drag = true
          hand.lift = false
        }
    },
    { signal }
  )
  canvas.addEventListener(
    'pointermove',
    (e) => {
      const hand = contacts.get(e.pointerId)
      if (!hand) {
        if (e.pointerType === 'mouse' && !host.dataset.aim) hover(e)
        return
      }
      const dx = e.clientX - hand.x,
        dy = e.clientY - hand.y
      if (!hand.drag && Math.abs(dx) + Math.abs(dy) < 5) return
      const before = contacts.size === 2 ? gap() : 0
      hand.drag = true
      hand.x = e.clientX
      hand.y = e.clientY
      if (hand.lift && host.dataset.grasp) {
        hand.lift = false
        host.dispatchEvent(new Event('coachlift', { bubbles: true }))
      }
      if (host.dataset.aim) {
        if (!before) tap(e)
        return
      }
      if (before) zoom(gap() / before)
      else rotate(-dx * 0.007, -dy * 0.007)
    },
    { signal }
  )
  canvas.addEventListener('lostpointercapture', (e) => contacts.delete(e.pointerId), { signal })
  let pointer = 0
  function hover(e: PointerEvent) {
    if (pointer) return
    pointer = requestAnimationFrame(() => {
      pointer = 0
      if (signal.aborted || contacts.size || host.dataset.aim) return
      const target = hit(e)
      const reachable = !!target && /^(obj\d+|cage\d+|bed|locker)$/.test(target.handle)
      host.toggleAttribute('data-pull', reachable && target.handle === host.dataset.grasp)
      host.toggleAttribute('data-reach', reachable)
    })
  }
  signal.addEventListener('abort', () => cancelAnimationFrame(pointer), { once: true })
  function hit(e: PointerEvent) {
    const b = canvas.getBoundingClientRect()
    return pick(((e.clientX - b.left) * 2) / b.width - 1, 1 - ((e.clientY - b.top) * 2) / b.height)
  }
  function tap(e: PointerEvent) {
    const target = hit(e)
    if (target) host.dispatchEvent(new CustomEvent('coachpick', { detail: target, bubbles: true }))
  }
  canvas.addEventListener(
    'pointerup',
    (e) => {
      const hand = contacts.get(e.pointerId)
      contacts.delete(e.pointerId)
      if (hand && !hand.drag) tap(e)
    },
    { signal }
  )
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      zoom(Math.exp(-clamp(e.deltaY, -180, 180) * 0.0014))
    },
    { signal, passive: false }
  )
  const keys: Record<string, () => void> = {
    ArrowLeft: () => rotate(0.14, 0),
    ArrowRight: () => rotate(-0.14, 0),
    ArrowUp: () => rotate(0, -0.12),
    ArrowDown: () => rotate(0, 0.12),
    Home: () => look('home'),
    '+': () => zoom(1.16),
    '=': () => zoom(1.16),
    '-': () => zoom(1 / 1.16),
  }
  host.addEventListener(
    'keydown',
    (e) => {
      if (!Object.hasOwn(keys, e.key) || e.altKey || e.ctrlKey || e.metaKey) return
      e.preventDefault()
      e.stopPropagation()
      keys[e.key]()
    },
    { signal }
  )
  for (const b of buttons) {
    const key = b.dataset.lens
    if (isLens(key)) b.addEventListener('click', () => look(key), { signal })
    if (key === 'out' || key === 'in')
      b.addEventListener('click', () => zoom(key === 'in' ? 1.16 : 1 / 1.16), { signal })
  }
  refresh()
}

function alignHeater(host: HTMLElement, truck: Truck, camera: Camera, geometry: CoachModel) {
  const button = host.parentElement?.querySelector<HTMLElement>('.cp-heater')
  if (!button) return
  const unit = truck.fitout?.items.find((item) => item.t === 'heater')
  const at = visibleGrip(camera, geometry.solids, unit ? 'obj' + unit.id : 'heater')
  button.removeAttribute('data-anchored')
  if (!at || host.clientWidth < 650 || host.clientHeight < 440) return
  const x = host.clientWidth * at.x
  const y = host.clientHeight * at.y
  if (x < 90 || x > host.clientWidth - 90 || y < 80 || y > host.clientHeight - 125) return
  button.style.setProperty('--unit-x', x + 'px')
  button.style.setProperty('--unit-y', y + 'px')
  button.dataset.anchored = ''
  const label = button.getBoundingClientRect()
  for (const other of host.parentElement?.querySelectorAll('.cp-hit:not(.cp-heater) i') ?? []) {
    const r = other.getBoundingClientRect()
    if (r.left < label.right && r.right > label.left && r.bottom > label.top && r.top < label.bottom) {
      button.removeAttribute('data-anchored')
      break
    }
  }
}

function createVehicle(): VehicleRenderer {
  const canvas = document.createElement('canvas')
  canvas.className = 'van-canvas'
  canvas.setAttribute('aria-hidden', 'true')
  let draw: (() => void) | undefined
  let rendered: { key: string; geometry: CoachModel; frame: Frame } | undefined
  const engine = engineFor(canvas)
  const software = /swiftshader|llvmpipe|software rasterizer/i.test(engine.getGlInfo().renderer)
  const create = () => {
    try {
      return coachPass(engine, () => {
        rendered = undefined
        draw?.()
      })
    } catch (error) {
      engine.dispose()
      throw error
    }
  }
  const pass = create()
  let last: { plate: string; orbit: Orbit; loaded: boolean; model: Truck } | undefined
  let pose: Motion = { open: 0, mat: 0, latch: 0 }
  const change = (next: Motion) => {
    pose = next
    draw?.()
  }
  const mount: VehicleRenderer['mount'] = (host, t, mode, still, yard) => {
    host.append(canvas)
    const live = mode === 'home'
    const modelKey = JSON.stringify([mode, t, yard])
    const loaded = t.freight.length > 0
    const start =
      mode === 'camp'
        ? 'berth'
        : mode === 'passage'
          ? 'home'
          : loaded
            ? 'rear'
            : t.fitout?.items.length
              ? 'berth'
              : 'home'
    const orbit = live && last?.plate === t.badge && last.loaded === loaded ? last.orbit : preset(start)
    const prior = live && last?.plate === t.badge ? last.model : undefined
    if (live) last = { plate: t.badge, orbit, loaded, model: t }
    const session = new AbortController()
    const { signal } = session
    pose = { open: 0, mat: +t.mat, latch: 0 }
    let raf = 0,
      resting = 0,
      refine = 0
    let geometry: CoachModel | undefined, frame: Frame | undefined, camera: Camera | undefined
    const surface: CabinStage = host
    let editing = surface.preview
    let installed: ReturnType<typeof cabinScene> | undefined
    let stamp = 0
    let signature = '',
      fast = false
    const movement: {
      current: Truck['fitout']
      open: boolean
      moving?: import('./coach-model').CoachScene['moving']
    } = { current: t.fitout, open: true }
    const carry = !still && prior?.locker && t.locker ? prior.locker.x - t.locker.x : 0
    const startTime = performance.now()
    if (carry) host.dataset.moving = ''
    if (!still && prior?.fitout && t.fitout)
      playback({ current: prior.fitout }, movement, 'fold', performance.now())
    host.addEventListener(
      'coachaim',
      () => {
        editing = surface.preview
        stamp++
        interact()
      },
      { signal }
    )
    function render(now: number) {
      raf = 0
      if (signal.aborted || !host.isConnected || !host.clientWidth || !host.clientHeight || engine.isDisposed)
        return
      const w = host.clientWidth,
        h = host.clientHeight
      const density = mode === 'street' ? Math.max(1, host.getBoundingClientRect().width / w) : 1
      const budget = fast ? (software ? 128000 : 490000) : mode === 'passage' ? 800000 : 2240000
      const ratio = Math.min(
        mode === 'street' ? 6 : 2,
        (window.devicePixelRatio || 1) * density,
        Math.sqrt(budget / (w * h))
      )
      const width = Math.max(1, Math.round(w * ratio)),
        height = Math.max(1, Math.round(h * ratio))
      const { camera: aim, view } = editing
        ? bench(editing, w, h)
        : picture(t, mode, orbit, w / h, pose.open, yard)
      const step = clamp((now - startTime) / 490, 0, 1)
      const lifted = !!carry && step < 1
      const moving = animateScene(movement, now) || lifted
      if (moving) stamp++
      const id = [
        view.mode,
        view.wallNear,
        view.frontVisible,
        view.dock,
        stamp,
        moving,
        pose.open,
        pose.mat,
        pose.carry?.id,
        pose.carry?.x,
        pose.carry?.z,
        pose.carry?.length,
        pose.carry?.width,
        pose.carry?.scale,
      ].join('/')
      const key =
        moving || editing || pose.carry
          ? ''
          : modelKey + JSON.stringify([width, height, view, aim, pose.mat, fast])
      const reuse = key && rendered?.key === key ? rendered : undefined
      if (reuse) {
        geometry = reuse.geometry
        frame = reuse.frame
        signature = id
      } else if (!geometry || !frame || signature !== id) {
        const stage = editing
          ? {
              ...t,
              bedding: editing.t === 'mat' ? null : t.bedding,
              fitout: putItem(
                t.fitout ?? { items: [], links: {}, pack: !!t.battery && t.battery !== 'none', serial: 0 },
                editing
              ),
            }
          : t
        const scene =
          editing && stage.fitout
            ? { ...(installed ??= cabinScene(t, view)), current: stage.fitout, editing }
            : cabinScene(t, view)
        if (moving) scene.moving = movement.moving
        const transition: Motion = lifted
          ? { ...pose, lift: [carry * (1 - step * step * (3 - 2 * step)), 0.16 * Math.sin(Math.PI * step), 0] }
          : pose
        geometry = assemble(stage, scene, view, transition, yard)
        const [a, b, c] = view.leaves ?? [0, 0, 0]
        const boots = scene.current.items.find((o) => o.t === 'boots')
        frame = {
          ...aim,
          length: t.length,
          width: t.width,
          left: clamp((a - 0.11) / 0.31, 0, 1),
          right: clamp((b - 0.11) / 0.31, 0, 1),
          hatch: c,
          grade: t.grade,
          hour: t.night ? 0 : 8,
          snow: t.snow,
          damp: t.dampness,
          lamp: lighting(scene, view.leaves),
          cup: drinkLight(scene),
          wet: boots ? [...xyz(pos(boots) as [number, number, number]), t.dampness] : [0, 0, 0, 0],
          seconds: 0,
          fan: 0,
        }
        signature = id
      }
      if (live) host.dataset.light = !t.night ? 'day' : frame.lamp[3] > 0 || frame.lamp[7] > 0 ? 'lit' : 'night'
      camera = aim
      if (!reuse) {
        rendered = undefined
        Object.assign(frame, aim)
        if (!still) frame.seconds = now * 0.001
        if (!pass.render(width, height, t, geometry, frame, fast)) {
          request()
          return
        }
        if (key) rendered = { key, geometry, frame }
      }
      if (mode === 'camp' && !moving) alignHeater(host, t, aim, geometry)
      host.dataset.ready = ''
      if (moving) {
        host.dataset.moving = ''
        request()
      } else if (!fast) delete host.dataset.moving
    }
    function request() {
      if (!raf && !signal.aborted) raf = requestAnimationFrame(render)
    }
    function interact() {
      fast = true
      host.dataset.moving = ''
      window.clearTimeout(refine)
      cancelAnimationFrame(resting)
      request()
      resting = requestAnimationFrame(() => {
        resting = requestAnimationFrame(() => {
          refine = window.setTimeout(() => {
            fast = false
            request()
          }, 145)
        })
      })
    }
    draw = () => {
      if (pose.carry) interact()
      else request()
    }
    if (live)
      control(
        host,
        canvas,
        orbit,
        interact,
        (x, y) => {
          if (editing) return cast(bench(editing, host.clientWidth, host.clientHeight).camera, [], x, y, editing)
          if (camera && geometry) return cast(camera, geometry.solids, x, y)
          return undefined
        },
        signal
      )
    if (live)
      host.addEventListener(
        'coachfind',
        (e) => {
          const target = (e as CustomEvent<Search>).detail
          if (camera && geometry) target.at = visibleGrip(camera, geometry.solids, target.handle)
        },
        { signal }
      )
    const observer = new ResizeObserver(request)
    observer.observe(host)
    request()
    return () => {
      session.abort()
      draw = undefined
      observer.disconnect()
      window.clearTimeout(refine)
      cancelAnimationFrame(resting)
      cancelAnimationFrame(raf)
      canvas.remove()
    }
  }
  return { mount, change, dispose: pass.dispose }
}

const source: EngineScript | null =
  document.currentScript instanceof HTMLScriptElement ? document.currentScript : null
if (source) source.buildVehicle = createVehicle
