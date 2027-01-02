import type { YardView } from './dock-view'
import * as Data from 'effect/Data'
import * as Effect from 'effect/Effect'
import type { EngineScript, Motion, SceneView, VehicleRenderer } from './coachwork'
import type { Truck } from './vehicle'

class VehicleUnavailable extends Data.TaggedError('VehicleUnavailable')<{
  message: string
  cause?: unknown
}> {}

const load = Effect.callback<() => VehicleRenderer, VehicleUnavailable>((resume) => {
  const script: EngineScript = document.createElement('script')
  script.src = 'vehicle.js'
  const fail = () => resume(Effect.fail(new VehicleUnavailable({ message: '车厢文件未载入' })))
  const timeout = window.setTimeout(fail, 15000)
  script.onerror = fail
  script.onload = () => (script.buildVehicle ? resume(Effect.succeed(script.buildVehicle)) : fail())
  document.head.append(script)
  return Effect.sync(() => {
    window.clearTimeout(timeout)
    script.remove()
  })
})

type View = {
  host: HTMLElement
  read: () => Truck
  mode: SceneView
  still: boolean
  pose?: Motion
  yard?: YardView
}
let slot: View | undefined
let unmount: (() => void) | undefined
let renderer: VehicleRenderer | undefined
let lifetime: AbortController | undefined
let idle: number | undefined
let observe: ResizeObserver | undefined
let flat: VehicleRenderer | undefined
let usingFlat = false

function attach() {
  const active = usingFlat ? flat : renderer
  if (!slot?.host.isConnected || !active) return
  const { host, read, mode, still, pose } = slot
  try {
    unmount = active.mount(
      host,
      read(),
      mode,
      still || matchMedia('(prefers-reduced-motion: reduce)').matches,
      slot.yard,
      () => offline(new VehicleUnavailable({ message: '三维画面载入中断' }))
    )
    if (pose) active.change(pose)
  } catch (cause) {
    if (usingFlat) throw cause
    offline(new VehicleUnavailable({ message: '三维画面载入中断', cause }))
  }
}

function offline(_problem: VehicleUnavailable) {
  if (usingFlat) return
  usingFlat = true
  unmount?.()
  unmount = undefined
  release()
  renderer = undefined
  const host = slot?.host
  if (host) {
    host.querySelector('.van-canvas')?.remove()
    delete host.dataset.ready
    delete host.dataset.moving
    const label = host.querySelector('.van-status')
    if (label) label.textContent = '正在打开平面画面'
  }
  void import('./vehicle-flat.ts').then(({ createFlatVehicle }) => {
    flat = createFlatVehicle()
    attach()
  })
}

const service = Effect.scoped(
  Effect.gen(function* () {
    const create = yield* load
    renderer = yield* Effect.acquireRelease(
      Effect.try({
        try: create,
        catch: (cause) => new VehicleUnavailable({ message: '三维画面不可用，请检查硬件加速', cause }),
      }),
      (active) =>
        Effect.sync(() => {
          if (renderer === active) {
            unmount?.()
            unmount = undefined
            renderer = undefined
          }
          active.dispose()
        })
    )
    attach()
    yield* Effect.never
  })
).pipe(Effect.catchTag('VehicleUnavailable', (problem) => Effect.sync(() => offline(problem))))

function activate() {
  if (usingFlat || renderer) return attach()
  if (lifetime) return
  const controller = new AbortController()
  lifetime = controller
  void Effect.runPromiseExit(service, { signal: controller.signal }).then((exit) => {
    if (lifetime === controller) lifetime = undefined
    if (exit._tag === 'Failure' && !controller.signal.aborted) {
      console.error('Vehicle renderer', exit.cause)
      offline(new VehicleUnavailable({ message: '车辆画面载入中断' }))
    }
  })
}
function release() {
  lifetime?.abort()
  lifetime = undefined
}
function clear() {
  unmount?.()
  unmount = undefined
  slot = undefined
  if (lifetime && idle === undefined)
    idle = window.setTimeout(() => {
      idle = undefined
      release()
    }, 45000)
}

function display(view: View) {
  clear()
  window.clearTimeout(idle)
  idle = undefined
  slot = view
  activate()
}

export function vehiclePanel(panels: HTMLElement, read: () => Truck, still: boolean) {
  observe?.disconnect()
  observe = undefined
  const hosts = Array.from(panels.querySelectorAll<HTMLElement>('[data-vehicle]'))
  if (!hosts.length) return clear()
  function show() {
    const host = hosts.find((h) => h.isConnected && h.clientWidth && h.clientHeight)
    if (!host) return clear()
    if (host === slot?.host) return
    const mode = host.hasAttribute('data-street')
      ? 'street'
      : host.hasAttribute('data-camp')
        ? 'camp'
        : host.closest('.cg-bay')
          ? 'home'
          : 'passage'
    display({ host, read, mode, still })
  }
  show()
  if (hosts.length > 1 || !slot) {
    observe = new ResizeObserver(show)
    for (const host of hosts) observe.observe(host)
  }
}

export function vehicleDock(
  host: HTMLElement,
  read: () => Truck,
  mode: 'gate' | 'deck' | 'shed',
  still: boolean,
  yard: YardView
) {
  const view: View = { host, read, mode, still, yard }
  display(view)
  return (pose: Motion) => {
    if (slot !== view) return
    const prior = view.pose
    if (
      prior &&
      prior.open === pose.open &&
      prior.mat === pose.mat &&
      prior.latch === pose.latch &&
      !prior.carry &&
      !pose.carry
    )
      return
    view.pose = pose
    const active = usingFlat ? flat : renderer
    active?.change(pose)
  }
}

export function bindVehicleLifecycle() {
  window.addEventListener('pagehide', () => {
    flat?.dispose()
    release()
  })
  window.addEventListener('pageshow', (e) => {
    if (e.persisted && slot?.host.isConnected && slot.host.clientWidth) activate()
  })
}
