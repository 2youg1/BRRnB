import { preset, type Lens, type Orbit } from './angles'
import type { CabinStage, Contact } from './coachwork'

const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))
type Finger = { x: number; y: number; mode: 'point' | 'grip' | 'pan' | 'hold' }
const reachable = (target?: Contact) => !!target && /^(obj\d+|cage\d+|bed|locker)$/.test(target.handle)
const isLens = (key: string | undefined): key is Lens =>
  key === 'berth' || key === 'rear' || key === 'top' || key === 'home' || key === 'street'

export function control(
  host: CabinStage,
  canvas: HTMLCanvasElement,
  orbit: Orbit,
  request: () => void,
  pick: (x: number, y: number) => Contact | undefined,
  signal: AbortSignal
) {
  const bay = host.closest<HTMLElement>('.cg-bay')
  const buttons = bay?.querySelectorAll<HTMLButtonElement>('[data-lens]') ?? []
  const contacts = new Map<number, Finger>()
  let holdTimer: number | undefined
  const release = () => {
    window.clearTimeout(holdTimer)
    holdTimer = undefined
  }
  signal.addEventListener('abort', release, { once: true })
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
  const turn = () => host.hand?.turn()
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
  bay?.addEventListener(
    'pointerdown',
    (e) => {
      if (e.isPrimary || !contacts.size || e.target === canvas) return
      release()
      for (const hand of contacts.values()) hand.mode = 'pan'
      bay.setPointerCapture(e.pointerId)
      e.preventDefault()
      e.stopPropagation()
      turn()
    },
    { signal, capture: true }
  )
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      if (e.button !== 0 || contacts.size >= 2) return
      canvas.setPointerCapture(e.pointerId)
      release()
      const target = !host.dataset.aim && !contacts.size ? hit(e) : undefined
      const lift = !!host.dataset.grasp && target?.handle === host.dataset.grasp
      const finger: Finger = { x: e.clientX, y: e.clientY, mode: lift ? 'grip' : 'point' }
      contacts.set(e.pointerId, finger)
      if (contacts.size === 2) {
        for (const hand of contacts.values()) hand.mode = 'pan'
        turn()
      } else if (target && !lift && reachable(target)) {
        holdTimer = window.setTimeout(() => {
          if (!host.isConnected || host.closest('[inert]') || finger.mode !== 'point') return
          if (host.hand?.hold(target, e)) finger.mode = 'hold'
        }, 240)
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
      if (hand.mode === 'hold') return
      const dx = e.clientX - hand.x,
        dy = e.clientY - hand.y
      if (hand.mode !== 'pan' && Math.hypot(dx, dy) < 6) return
      release()
      const before = contacts.size === 2 ? gap() : 0
      if (hand.mode === 'grip' && host.dataset.grasp) host.hand?.lift()
      hand.mode = 'pan'
      hand.x = e.clientX
      hand.y = e.clientY
      if (host.dataset.aim) {
        if (!before) tap(e)
        return
      }
      if (before) zoom(gap() / before)
      else rotate(-dx * 0.007, -dy * 0.007)
    },
    { signal }
  )
  const cancel = (e: PointerEvent) => {
    if (contacts.delete(e.pointerId)) release()
  }
  canvas.addEventListener('lostpointercapture', cancel, { signal })
  canvas.addEventListener('pointercancel', cancel, { signal })
  let pointer = 0
  function hover(e: PointerEvent) {
    if (pointer) return
    pointer = requestAnimationFrame(() => {
      pointer = 0
      if (signal.aborted || contacts.size || host.dataset.aim) return
      const target = hit(e)
      const active = reachable(target)
      host.toggleAttribute('data-pull', active && target?.handle === host.dataset.grasp)
      host.toggleAttribute('data-reach', active)
    })
  }
  signal.addEventListener('abort', () => cancelAnimationFrame(pointer), { once: true })
  function hit(e: PointerEvent) {
    const b = canvas.getBoundingClientRect()
    return pick(((e.clientX - b.left) * 2) / b.width - 1, 1 - ((e.clientY - b.top) * 2) / b.height)
  }
  function tap(e: PointerEvent) {
    const target = hit(e)
    if (target) host.hand?.point(target)
  }
  canvas.addEventListener(
    'pointerup',
    (e) => {
      const hand = contacts.get(e.pointerId)
      cancel(e)
      if (hand?.mode === 'point' || hand?.mode === 'grip') tap(e)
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
