import { onLid } from './luggage'
import * as V from '../prototypes/cabin/layout.js'
import { fasteners, wiring } from '../prototypes/cabin/spans.js'
import { ownedFittings, currentPlan, type CabinOwner } from './fitout'
import { contactSize, type FitItem, type FitCircuit, type FitLink, type FitFace, type FitType } from './fit-space'
import type { FitCommand } from './fit-command'
import type { Survey } from './vehicle'
import { cast, bench, type Search } from './angles'
import type { CabinStage } from './coachwork'
import { miniature, handSymbol } from './cabin-instruments'

type Run = (cmd: FitCommand) => void
type Press = () => void
type Sheet = 'book' | 'tools'
type Aim = { o: FitItem; added: boolean }
type Pick = ReturnType<typeof cast>
const names = V.types
const label = (o: FitItem) => names[o.t].name + (o.fold ? ' · 已折起' : '')
const cables = Object.keys(V.circuits) as FitCircuit[]
const choices = Object.keys(fasteners).filter((k) => k !== 'screw') as FitLink['fix'][]
let lifetime: AbortController | undefined
let toolsOpen = false
export function cabinEditor(
  panels: HTMLElement,
  s: CabinOwner,
  read: () => Survey,
  run: Run,
  feedback: (value: string) => void
) {
  lifetime?.abort()
  lifetime = undefined
  const bay = panels.querySelector<HTMLElement>('.cg-bay')
  if (!bay) {
    toolsOpen = false
    return
  }
  lifetime = new AbortController()
  const { signal } = lifetime
  const find = (query: string) => bay.querySelector<HTMLElement>(query)!
  const stage: CabinStage = find('[data-vehicle]')
  const pick = find('.cg-pick')
  const work = find('.cg-work')
  const parts = find('.cg-parts')
  const fixed = find('.cg-fixed')
  const tabs = find('.cg-pocket-tabs')
  const moves = find('.cg-moves')
  const tools = find('[data-panel="tools"]')
  const book = find('[data-panel="book"]')
  const panelsByName = { tools, book }
  const p = currentPlan(s)
  const contents = ownedFittings(s)
  const own = (key: FitType) => p.items.find((o) => o.t === key)
  const actions = new Map<string, Press>()
  const canPlace = !s.loaded && (s.garage?.type ?? 'thin') === 'thin'
  const button = (k: string, t: string, act: Press, style = '') => {
    actions.set(k, act)
    return `<button type="button" data-cabin="${k}" class="${style}">${t}</button>`
  }
  let grip: Pick['at'] | undefined
  let held: Aim | undefined
  const draw = () => {
    stage.preview = held?.o
    if (held) stage.dataset.aim = held.o.f
    else delete stage.dataset.aim
    stage.dispatchEvent(new Event('coachaim'))
  }
  function clear() {
    if (held) {
      held = undefined
      draw()
    }
    grip = undefined
    pick.hidden = work.hidden = true
    work.replaceChildren()
    pick.replaceChildren()
    for (const id of ['tools', 'book'] as const) {
      panelsByName[id].hidden = true
      find('[data-open="' + id + '"]').setAttribute('aria-expanded', 'false')
    }
    toolsOpen = false
  }
  function open(id: Sheet) {
    const panel = panelsByName[id]
    const show = panel.hidden
    clear()
    if (!show) return
    toolsOpen = id === 'tools'
    panel.hidden = false
    find('[data-open="' + id + '"]').setAttribute('aria-expanded', 'true')
    if (toolsOpen) populate()
    panel
      .querySelector<HTMLElement>(
        '.cg-moves:not([hidden]) button,.cg-parts:not([hidden]) button,.cg-fixed:not([hidden]) button,.cg-details button'
      )
      ?.focus({ preventScroll: true })
  }
  const install = (t: FitType) => {
    const o: FitItem = V.create(p, t, 'L')
    if (t === 'mat') o.fold = s.bed === 'upright'
    aim({ o, added: true })
  }
  function locate(handle: string) {
    const target: Search = { handle }
    stage.dispatchEvent(new CustomEvent('coachfind', { detail: target }))
    return target.at
  }
  function populate() {
    const spare = (Object.keys(contents) as FitType[]).filter(
      (t) => canPlace && contents[t] && !own(t) && !p.boxed?.some((o) => o.t === t)
    )
    const item = (t: FitType, name: string) => miniature(t) + '<span>' + name + '</span>'
    const loose = spare.map((t) => button('add-' + t, item(t, names[t].name), () => install(t)))
    const mounted = p.items.map((o) =>
      button('select-' + o.id, item(o.t, label(o) + (o.t === 'bin' && p.boxed ? ' · 已扣' : '')), () =>
        select(o, locate('obj' + o.id))
      )
    )
    const tags = read().freight.map((v) =>
      button('freight-' + v.id, v.number + ' 号笼', () => crate(v.id, locate('cage' + v.id)), 'cg-tag')
    )
    const haveKit = moves.childElementCount > 0 || loose.length > 0
    const inUse = mounted.length + tags.length > 0
    parts.innerHTML = loose.join('') + (!inUse && !haveKit ? '<p>袋里空空的。</p>' : '')
    fixed.innerHTML = tags.join('') + mounted.join('')
    function unfold(installed: boolean) {
      fixed.hidden = !installed
      parts.hidden = moves.hidden = installed
      for (const key of tabs.querySelectorAll('button'))
        key.setAttribute('aria-pressed', String((key.dataset.cabin === 'fitted') === installed))
      find('.cg-pockets').scrollTop = 0
    }
    tabs.innerHTML =
      haveKit && inUse
        ? button('spare', '随车物件', () => unfold(false)) + button('fitted', '厢内', () => unfold(true))
        : ''
    unfold(!haveKit && inUse)
  }

  function align() {
    const w = stage.clientWidth,
      h = stage.clientHeight
    const at = grip ?? { x: 0.5, y: 0.5 }
    const x = w * at.x,
      y = h * at.y
    const right = x <= w * 0.52
    const gap = Math.min(68, Math.max(32, w * 0.048))
    const pad = 8
    const clamp = (value: number, extent: number, size: number) =>
      Math.max(pad, Math.min(extent - size - pad, value))
    const left = clamp(right ? x + gap : x - gap - pick.offsetWidth, w, pick.offsetWidth)
    const top = clamp(y - pick.offsetHeight * 0.42, h, pick.offsetHeight)
    pick.style.left = left + 'px'
    pick.style.top = top + 'px'
    pick.style.setProperty('--pivot-x', x - left + 'px')
    pick.style.setProperty('--pivot-y', y - top + 'px')
    pick.dataset.side = right ? 'right' : 'left'
  }
  function show(title: string, options: string, at?: Pick['at']) {
    clear()
    grip = at
    feedback('coach:hand')
    pick.setAttribute('aria-label', title)
    pick.innerHTML = `<div class="cg-menu"><b>${title}</b>${options}</div><button type="button" class="cg-grip" data-dismiss aria-label="松手"></button>`
    for (const key of pick.querySelectorAll('button[data-cabin]')) {
      const name = key.getAttribute('data-cabin')!
      key.insertAdjacentHTML('afterbegin', handSymbol(name))
    }
    pick.hidden = false
    align()
    pick.querySelector('button')?.focus({ preventScroll: true })
  }
  function crate(id: number, at?: Pick['at']) {
    const v = read().freight.find((f) => f.id === id)
    if (v) show(v.number + ' 号笼 · ' + v.tag, v.strapped ? '绑带已扣' : '绑带散着', at)
  }
  function select(o: FitItem, at?: Pick['at']) {
    const { t, id } = o
    const title = label(o)
    const where = V.faces[o.f]
    if (!canPlace) return show(title, where, at)
    const fold =
      t === 'mat' ? button('fold', o.fold ? '铺开' : '折起', () => run({ _tag: 'Fold', id }), 'cg-action') : ''
    const switcher =
      t === 'lamp' || t === 'strip'
        ? button('switch', V.setting(o) ? '关闭' : '接通', () => run({ _tag: 'Switch', id }))
        : ''
    const timer =
      t === 'heater'
        ? button(
            'heat',
            s.retrofit?.preheatUntil ? '关掉预热' : '拧到 15 分',
            () => run({ _tag: 'Heat', id }),
            'cg-action'
          )
        : ''
    const wires = cables.filter((c) => V.circuits[c][1] === t)
    const hook = wires.map((c) => {
      const name = c === 'duct' ? '风管' : c === 'heat' ? '专线' : '电线'
      return p.links[c]
        ? button('detach-' + c, '拔下' + name, () => run({ _tag: 'Unplug', circuit: c }))
        : button('wire-' + c, '接' + name, () => wire(c))
    })
    const bin = own('bin')
    const stow =
      bin && p.boxed && t === 'bin'
        ? button('unpack', '解扣取出', () => run({ _tag: 'Unpack', id }), 'cg-action')
        : bin && !p.boxed && (t === 'bin' ? p.items.some((i) => onLid(i, bin)) : onLid(o, bin))
          ? button('pack', '装箱扣带', () => run({ _tag: 'Pack', id: bin.id }), 'cg-action')
          : ''
    const put =
      t === 'mat' || t === 'bin'
        ? ''
        : button('put', t === 'cell' ? '搬到副驾' : t === 'heater' ? '装回原位' : '收回', () =>
            run({ _tag: 'PutAway', id })
          )
    show(
      title,
      fold +
        stow +
        timer +
        switcher +
        button('lift', '挪动', () => aim({ o: { ...o }, added: false })) +
        hook.join('') +
        put,
      at
    )
  }
  function wire(circuit: FitCircuit) {
    clear()
    const config = wiring(circuit) as FitLink
    const link = V.circuits[circuit]
    const source = (k: FitType) => names[k].name
    const toggleFeed = (circuit === 'light' || circuit === 'motor') && own('strip')
    const toggleFix = () => {
      config.fix = choices[(choices.indexOf(config.fix) + 1) % choices.length]
      refresh()
    }
    function refresh() {
      const current =
        config.feed === 'strip' ? source('strip') : link[0] === 'pack' ? '驻车电源座' : source(link[0] as FitType)
      const feed = toggleFeed
        ? button('feed', current, () => {
            config.feed = config.feed === 'cell' ? 'strip' : 'cell'
            refresh()
          })
        : current
      const gap = button('gap', config.gap ? config.gap * 5 + ' cm' : '散线', () => {
        config.gap = config.gap === 0 ? 6 : config.gap >= 18 ? 0 : config.gap + 2
        refresh()
      })
      const mount = config.gap ? button('fastener', fasteners[config.fix].name, toggleFix) : ''
      const ends = button('connect', '接上', () => run({ _tag: 'Wire', circuit, ...config }), 'cg-action')
      work.innerHTML = `<div class="cg-wiring"><b>${link[2]}</b><span>${feed}　→　${source(link[1] as FitType)}</span><span>固定间隔　${gap}${mount}</span>${ends}<button type="button" data-dismiss>松手</button></div>`
      work.hidden = false
    }
    refresh()
  }
  function commit() {
    if (!held) return
    const { id, t, u, v, f, z, turn } = held.o
    const cmd: FitCommand = held.added
      ? { _tag: 'Install', t, u, v, f, z, turn }
      : { _tag: 'Place', id, u, v, f, z, turn }
    run(cmd)
  }
  function adjust(x: number, y: number) {
    if (!held) return
    const { o } = held
    o.u += o.f === 'L' ? -x : x
    o.v += o.f === 'T' ? y : -y
    update()
  }
  function update() {
    if (!held) return
    const { o } = held
    V.bound(o)
    const measure = work.querySelector('output')
    if (measure)
      measure.textContent =
        V.faces[o.f] +
        '　距前壁 ' +
        o.u * 5 +
        '　' +
        (V.wall(o.f) ? '离地 ' : '距左壁 ') +
        o.v * 5 +
        (o.z ? '　离地 ' + o.z * 5 : '') +
        ' cm'
    draw()
  }
  function aim(next: Aim) {
    clear()
    held = next
    const { o } = held
    const faces = Array.from(V.types[o.t].faces) as FitFace[]
    const face =
      faces.length > 1
        ? button('face', '换面', () => {
            o.f = faces[(faces.indexOf(o.f) + 1) % faces.length]
            update()
          })
        : ''
    const twist =
      V.movable(o.t) || o.t === 'quilt'
        ? button('turn', '旋转', () => {
            o.turn = (o.turn + (o.t === 'mat' ? 2 : 1)) % 4
            update()
          })
        : ''
    const height =
      V.movable(o.t) && o.t !== 'mat'
        ? button('raise', '换层', () => {
            const levels = V.supports(p, o)
            o.z = levels[(levels.indexOf(o.z) + 1) % levels.length] ?? 0
            update()
          })
        : ''
    const arrows = (
      [
        ['←', -1, 0],
        ['↑', 0, -1],
        ['↓', 0, 1],
        ['→', 1, 0],
      ] as const
    )
      .map(([ch, x, y]) => button('nudge-' + ch, ch, () => adjust(x, y)))
      .join('')
    work.innerHTML = `<div class="cg-tape"><b>${label(o)}</b><output></output><button type="button" class="cg-dismiss" data-dismiss aria-label="松手">×</button></div><div class="cg-hands"><div>${arrows}</div><div>${face}${twist}${height}${button('place', '放下', commit, 'cg-action')}</div></div>`
    work.hidden = false
    update()
    stage.focus({ preventScroll: true })
  }
  function hit({ handle, u, v, at }: Pick) {
    if (held) {
      const o = held.o
      const [w, h] = contactSize(o)
      const before = [o.u, o.v]
      o.u = u - w / 2
      o.v = v - h / 2
      V.bound(o)
      if (o.u !== before[0] || o.v !== before[1]) update()
      return
    }
    if (handle.startsWith('cage')) return crate(Number(handle.slice(4)), at)
    const item = p.items.find((i) => 'obj' + i.id === handle)
    if (item) return select(item, at)
    if (handle === 'bed' || handle === 'locker') {
      const control = tools.querySelector('[data-go="move:' + handle + '"]')
      if (!control) return show(handle === 'bed' ? '寝具' : '工具箱', '', at)
      const detail = button(
        'old-move',
        control.querySelector('b')!.textContent,
        () => {
          if (control instanceof HTMLElement) control.click()
        },
        'cg-action'
      )
      const installMat =
        handle === 'bed' && canPlace && contents.mat && !own('mat')
          ? button('mat', '挪动', () => install('mat'))
          : ''
      return show(control.querySelector('span')!.textContent, detail + installMat, at)
    }
    clear()
  }
  type Pull = { id: number; x: number; y: number; button: string; active: boolean }
  let pull: Pull | undefined
  bay.addEventListener(
    'pointerdown',
    (e) => {
      if (e.button || !e.isPrimary || !(e.target instanceof Element)) return
      const button = e.target.closest<HTMLButtonElement>('.cg-parts button,.cg-grip')
      if (!button) return
      const key = button.dataset.cabin ?? 'lift'
      if (key === 'lift' && !pick.querySelector('[data-cabin="lift"]')) return
      pull = { id: e.pointerId, x: e.clientX, y: e.clientY, button: key, active: false }
      button.setPointerCapture(e.pointerId)
    },
    { signal }
  )
  function slide(e: PointerEvent) {
    if (!pull || pull.id !== e.pointerId) return
    if (!pull.active) {
      if (Math.hypot(pull.x - e.clientX, pull.y - e.clientY) < 9) return
      pull.active = true
      bay!.setPointerCapture(e.pointerId)
      feedback('coach:lift')
      actions.get(pull.button)?.()
    }
    if (!held) return
    const rect = stage.getBoundingClientRect()
    const { camera } = bench(held.o, rect.width, rect.height)
    hit(
      cast(
        camera,
        [],
        ((e.clientX - rect.left) * 2) / rect.width - 1,
        1 - ((e.clientY - rect.top) * 2) / rect.height,
        held.o
      )
    )
  }
  bay.addEventListener('pointermove', slide, { signal })
  bay.addEventListener(
    'pointerup',
    (e) => {
      if (pull?.id === e.pointerId) pull = undefined
    },
    { signal }
  )
  bay.addEventListener(
    'pointercancel',
    (e) => {
      if (pull?.id !== e.pointerId) return
      if (pull.active) clear()
      pull = undefined
    },
    { signal }
  )
  bay.addEventListener(
    'click',
    (e) => {
      if (!(e.target instanceof Element)) return
      const b = e.target.closest('button')
      if (!b) return
      const { open: id, cabin, dismiss, lens } = b.dataset
      if (!b.dataset.go) feedback('coach:' + (id ?? (lens ? 'keys' : (cabin?.split('-')[0] ?? 'hand'))))
      if (id === 'tools' || id === 'book') open(id)
      else if (cabin) actions.get(cabin)?.()
      else if (dismiss !== undefined || lens) clear()
    },
    { signal }
  )
  bay.addEventListener(
    'coachturn',
    () => {
      if (!pick.hidden || !tools.hidden || !book.hidden) clear()
    },
    { signal }
  )
  bay.addEventListener(
    'contextmenu',
    (e) => {
      e.preventDefault()
      clear()
      stage.focus({ preventScroll: true })
    },
    { signal }
  )
  window.addEventListener(
    'resize',
    () => {
      if (!pick.hidden) align()
    },
    { signal }
  )
  bay.addEventListener('coachpick', (e) => hit((e as CustomEvent<Pick>).detail), { signal })
  document.addEventListener(
    'keydown',
    (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || bay.closest('[inert]')) return
      if (e.key === 'Escape' && (held || !pick.hidden || !work.hidden || !tools.hidden || !book.hidden)) {
        e.preventDefault()
        clear()
        stage.focus({ preventScroll: true })
        return
      }
      if (!pick.hidden && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault()
        e.stopPropagation()
        const all = Array.from(pick.querySelectorAll('button'))
        const i = all.findIndex((b) => b === document.activeElement)
        all[(i + all.length + (e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 1)) % all.length]?.focus({
          preventScroll: true,
        })
        return
      }
      if (!held) return
      const steps: Record<string, [number, number]> = {
        ArrowLeft: [-1, 0],
        ArrowRight: [1, 0],
        ArrowDown: [0, 1],
        ArrowUp: [0, -1],
      }
      if (Object.hasOwn(steps, e.key)) {
        e.preventDefault()
        e.stopPropagation()
        adjust(...steps[e.key])
      } else if (e.key === 'Enter' && document.activeElement === stage) {
        e.preventDefault()
        commit()
      }
    },
    { signal, capture: true }
  )
  if (toolsOpen) open('tools')
}
