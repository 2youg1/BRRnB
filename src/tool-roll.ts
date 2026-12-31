import { miniature } from './cabin-instruments'
import type { CabinStage } from './coachwork'
import type { FitType } from './fit-space'

export type Pocket = {
  key: `add-${FitType}` | `select-${number}` | `freight-${number}`
  name: string
  icon?: FitType
  handle?: string
  inspect: () => void
  lift?: () => void
}
type Leaf = 'spare' | 'fitted'
type Sheet = 'book' | 'tools'
const count = (size: number) => String(size).padStart(2, '0')

export function toolRoll(bay: HTMLElement, stage: CabinStage, signal: AbortSignal) {
  const find = (selector: string) => bay.querySelector<HTMLElement>(selector)!
  const tools = find('.cg-pouch')
  const drum = find('.cg-pockets')
  const moves = find('.cg-moves')
  const parts = find('.cg-parts')
  const fixed = find('.cg-fixed')
  const tabs = find('.cg-pocket-tabs')
  const pin = find('.cg-match')
  const items = new Map<string, Pocket>()
  let page: Leaf | undefined
  let picked: HTMLButtonElement | undefined
  function mark(button?: HTMLButtonElement) {
    if (picked === button) return
    picked?.removeAttribute('data-held')
    picked = button
    picked?.setAttribute('data-held', '')
    project()
  }
  function project() {
    const handle = items.get(picked?.dataset.cabin ?? '')?.handle
    const at = handle && stage.view?.find(handle)
    pin.hidden = !at
    if (!at) return
    pin.style.left = at.x * 100 + '%'
    pin.style.top = at.y * 100 + '%'
  }
  function leaf(next: Leaf) {
    mark()
    page = next
    fixed.hidden = next === 'spare'
    parts.hidden = moves.hidden = !fixed.hidden
    for (const key of tabs.querySelectorAll('button'))
      key.setAttribute('aria-pressed', String(key.dataset.cabin === page))
    drum.scrollTop = 0
  }
  function populate(loose: readonly Pocket[], mounted: readonly Pocket[]) {
    const render = (pocket: Pocket) => {
      const { key, name, icon, lift } = pocket
      items.set(key, pocket)
      const face = icon ? miniature(icon) + '<span>' + name + '</span>' : name
      return `<button type="button" data-cabin="${key}"${lift ? ' data-lift' : ''}${icon ? '' : ' class="cg-tag"'}>${face}</button>`
    }
    items.clear()
    const kit = moves.childElementCount + loose.length
    const fitted = mounted.length
    parts.innerHTML = loose.map(render).join('') + (!kit && !fitted ? '<p>袋里空空的。</p>' : '')
    fixed.innerHTML = mounted.map(render).join('')
    const tab = (id: Leaf, title: string, n: number) =>
      `<button type="button" data-cabin="${id}">${title}<i>${count(n)}</i></button>`
    tabs.innerHTML = kit && fitted ? tab('spare', '随车', kit) + tab('fitted', '厢内', fitted) : ''
    leaf(
      !fitted
        ? 'spare'
        : !kit
          ? 'fitted'
          : (page ?? (moves.childElementCount || kit >= fitted ? 'spare' : 'fitted'))
    )
  }
  function action(key: string) {
    if (key === 'fitted' || key === 'spare') return () => leaf(key)
    return items.get(key)?.inspect
  }
  function point(target: EventTarget | null) {
    const button = target instanceof Element ? target.closest('button') : undefined
    return button && drum.contains(button) && button.dataset.cabin ? button : undefined
  }
  drum.addEventListener('pointerover', (e) => mark(point(e.target)), { signal })
  drum.addEventListener('pointerleave', () => mark(), { signal })
  drum.addEventListener(
    'focusin',
    (e) => {
      const item = point(e.target)
      if (item?.matches(':focus-visible')) mark(item)
    },
    { signal }
  )
  drum.addEventListener('focusout', () => mark(), { signal })
  tools.addEventListener(
    'keydown',
    (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey || !(e.target instanceof HTMLButtonElement)) return
      const grid = e.target.parentElement
      if (!grid || (grid !== tabs && !drum.contains(grid))) return
      const buttons = [...(grid === tabs ? tabs : drum).querySelectorAll('button')].filter((b) => b.offsetWidth)
      const cols = grid === tabs ? 1 : getComputedStyle(grid).gridTemplateColumns.split(' ').length
      const steps: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols, ArrowDown: cols }
      if (!Object.hasOwn(steps, e.key)) return
      e.preventDefault()
      e.stopPropagation()
      if (grid === tabs && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
        Array.from(drum.querySelectorAll('button'))
          .find((b) => b.offsetWidth)
          ?.focus()
        return
      }
      const next = buttons[buttons.indexOf(e.target) + steps[e.key]]
      next?.focus()
      if (grid === tabs) next?.click()
    },
    { signal }
  )
  return { action, populate, mark, project, point, lift: (key: string) => items.get(key)?.lift }
}

type Pull = { id: number; y: number; sheet: Sheet; open: boolean; moved: boolean }
export function pullTab(
  bay: HTMLElement,
  roll: ReturnType<typeof toolRoll>,
  toggle: (id: Sheet) => void,
  signal: AbortSignal
) {
  let pull: Pull | undefined
  function cancel() {
    if (pull) roll.mark()
    pull = undefined
    delete bay.dataset.pulling
  }
  bay.addEventListener(
    'pointerdown',
    (e) => {
      if (e.button !== 0 || !e.isPrimary || !(e.target instanceof Element)) return
      const knob = e.target.closest('.cg-bag,.cg-journal,.cg-seam,.cg-paper > .cg-dismiss')
      if (!knob) return
      const sheet = knob.matches('.cg-bag,.cg-seam') ? 'tools' : 'book'
      pull = { id: e.pointerId, y: e.clientY, sheet, open: knob.hasAttribute('data-open'), moved: false }
      const target = e.target.closest('button') ?? knob
      target.setPointerCapture(e.pointerId)
    },
    { signal }
  )
  bay.addEventListener(
    'pointermove',
    (e) => {
      const drag = pull
      if (drag?.id !== e.pointerId) return
      if (!drag.moved) {
        if ((e.clientY - drag.y) * (drag.open ? -1 : 1) < 15) return
        bay.setPointerCapture(drag.id)
        drag.moved = true
        toggle(drag.sheet)
        pull = drag
        bay.dataset.pulling = ''
      }
      if (drag.open && drag.sheet === 'tools')
        roll.mark(roll.point(document.elementFromPoint(e.clientX, e.clientY)))
    },
    { signal }
  )
  bay.addEventListener(
    'pointerup',
    (e) => {
      if (pull?.id !== e.pointerId) return
      const button =
        pull.open && pull.moved && pull.sheet === 'tools'
          ? roll.point(document.elementFromPoint(e.clientX, e.clientY))
          : undefined
      cancel()
      button?.click()
    },
    { signal }
  )
  bay.addEventListener(
    'pointercancel',
    (e) => {
      if (pull?.id === e.pointerId) cancel()
    },
    { signal }
  )
  return cancel
}
