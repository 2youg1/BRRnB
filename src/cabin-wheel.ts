import { dial, handSymbol, miniature } from './cabin-instruments'
import type { FitCircuit, FitType } from './fit-space'
import type { CabinStage, ContactPoint } from './coachwork'

type Key =
  | 'old-move'
  | 'mat'
  | 'lift'
  | 'put'
  | 'pack'
  | 'unpack'
  | 'fold'
  | 'switch'
  | `wire-${FitCircuit}`
  | `detach-${FitCircuit}`
export type HandAction = { run: () => void } & ({ key: Key; label: string } | { key: 'heat'; remaining: number })
export type Selection = {
  handle: string
  title: string
  item?: FitType
  note?: string
  at?: ContactPoint
  actions: readonly HandAction[]
}
const positions = [[0], [-53, 53], [0, 120, -120], [0, 90, 180, -90]]
function keycap(action: HandAction, angle: number) {
  const icon = action.key === 'heat' ? dial(action.remaining) : handSymbol(action.key)
  const label = action.key === 'heat' ? (action.remaining > 0 ? '回零' : '拧到 15 分') : action.label
  return `<button type="button" data-cabin="${action.key}" style="--az:${angle}deg">${icon}<span class="cg-verb">${label}</span></button>`
}
export function actionWheel(stage: CabinStage, root: HTMLElement, signal: AbortSignal) {
  let selected: Selection | undefined
  let held: { id: number; x: number; y: number } | undefined
  let marked: HTMLButtonElement | undefined
  const mark = (current?: HTMLButtonElement) => {
    if (current === marked) return
    marked?.removeAttribute('data-hover')
    marked = current
    marked?.setAttribute('data-hover', '')
  }
  function place() {
    if (!selected) return
    const w = stage.clientWidth,
      h = stage.clientHeight
    const r = root.offsetWidth / 2
    const at = selected.at ?? { x: 0.5, y: 0.5 }
    const x = Math.round(w * at.x),
      y = Math.round(h * at.y)
    const count = selected.actions.length
    const compact = count === 1 || count === 2
    const below = compact && y < r * 0.81
    root.toggleAttribute('data-below', below)
    const horizontal = count === 0 ? 0.83 : count === 1 ? 0.45 : count === 2 ? 0.86 : 0.97
    const vertical = count === 0 ? 0.62 : count === 2 ? 0.74 : 0.97
    const cx = Math.max(r * horizontal + 4, Math.min(w - r * horizontal - 4, x))
    const cy = Math.max(
      r * (below ? 0.36 : vertical) + 4,
      Math.min(h - r * (compact && !below ? 0.4 : vertical) - 4, y)
    )
    root.style.left = cx + 'px'
    root.style.top = cy + 'px'
    const line = root.querySelector<SVGLineElement>('line')
    if (line) {
      line.setAttribute('x2', String(x - cx))
      line.setAttribute('y2', String(y - cy))
      line.style.visibility = Math.hypot(x - cx, y - cy) > 12 ? 'visible' : 'hidden'
    }
  }
  function hide() {
    held = undefined
    delete root.dataset.sliding
    mark()
    selected = undefined
    root.hidden = true
    root.replaceChildren()
  }
  function show(next: Selection) {
    selected = next
    const { title, actions, at, item, note } = next
    root.setAttribute('aria-label', title)
    root.toggleAttribute('data-look', !actions.length)
    root.dataset.count = String(actions.length)
    const angles = positions[actions.length - 1]
    const spokes = actions.map((action, i) => keycap(action, angles?.[i] ?? (i * 360) / actions.length)).join('')
    const sample = item ? miniature(item) : ''
    root.toggleAttribute('data-sample', !at && !!item)
    root.innerHTML = `<div class="cg-wheel">${spokes}</div>
      <svg class="cg-ray" aria-hidden="true"><line/></svg>
      <button type="button" data-dismiss class="cg-grip" aria-label="松手">${sample}<b>${title}</b>${note ? '<small>' + note + '</small>' : ''}</button>`
    root.hidden = false
    place()
    root.querySelector('button')?.focus({ preventScroll: true })
  }
  function start(e: PointerEvent) {
    if (!selected) return false
    if (!selected.actions.length) return true
    held = { id: e.pointerId, x: e.clientX, y: e.clientY }
    root.dataset.sliding = ''
    return true
  }
  function target(e: PointerEvent) {
    if (!held || Math.hypot(e.clientX - held.x, e.clientY - held.y) < 20) return
    const button = document
      .elementFromPoint(e.clientX, e.clientY)
      ?.closest<HTMLButtonElement>('button[data-cabin]')
    if (button && root.contains(button)) return button
  }
  function slide(e: PointerEvent) {
    if (e.pointerId === held?.id) mark(target(e))
  }
  function finish(e: PointerEvent) {
    if (e.pointerId !== held?.id) return
    const button = e.type === 'pointerup' ? target(e) : undefined
    held = undefined
    mark()
    delete root.dataset.sliding
    button?.click()
  }
  function key(e: KeyboardEvent) {
    if (!selected || !root.contains(document.activeElement)) return false
    const buttons = Array.from(root.querySelectorAll<HTMLButtonElement>('button[data-cabin]'))
    if (buttons.length === 0) return false
    if (['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown'].includes(e.key)) {
      const i = buttons.findIndex((b) => b === document.activeElement)
      const delta = e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1
      buttons[(i + delta + buttons.length) % buttons.length]?.focus({ preventScroll: true })
      return true
    }
    return false
  }
  function project() {
    if (!selected || !stage.view) return
    selected.at = stage.view.find(selected.handle)
    root.toggleAttribute('data-sample', !selected.at && !!selected.item)
    place()
  }
  window.addEventListener('resize', place, { signal })
  stage.addEventListener('pointermove', slide, { signal })
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
    stage.addEventListener(event, finish, { signal })
  return {
    show,
    hide,
    start,
    key,
    project,
    action: (key: string) => selected?.actions.find((a) => a.key === key)?.run,
  }
}
