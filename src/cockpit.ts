import { required } from './garage-state.ts'
import type { DrivingApi } from './driving'
import type { MotorpoolApi } from './motorpool'
import type { GarageApi } from './garage'
import type { AirwaveApi } from './airwave'
import type { JourneyApi } from './journey'
import type { DriveArtApi } from './drive-art'
import type { FrostApi } from './frost'
import type { ExposureApi } from './exposure'
import type { createBench } from './bench'
type BenchApi = ReturnType<typeof createBench>
import type { RoadFrame } from './drive-pixels'
import { clock } from './calendar.ts'
import type { WorldState as State } from './state'
import type { DrivingState } from './driving'
import { element } from './room-elements.ts'
type Dependencies = {
  Driving: DrivingApi
  Motorpool: MotorpoolApi
  Garage: GarageApi
  Airwave: AirwaveApi
  DriveArt: DriveArtApi
  Frost: FrostApi
  Exposure: ExposureApi
  Bench: BenchApi
  W: { zones: readonly (readonly [string, ...unknown[]])[] }
  Radio: { tunnel(inTunnel: boolean): void }
  htmlText: (v: string) => string
}
type Drag = {
  id: number
  origin: Element
  wheel: Element | null
  x: number
  y: number
  box: DOMRect
  started?: boolean
  reject?: boolean
  action?: string
}
type Session = {
  root: HTMLElement
  drawer: HTMLDetailsElement
  s: State
  q: RoadFrame
  events: AbortController
  denied: Set<number>
  timer?: number
  held?: { pointer: number | null; id: string } | null
  drag?: Drag | null
  suppress?: number | null
  art?: ReturnType<DriveArtApi['mount']>
}

export function createCockpit(deps: Dependencies) {
  const keys: Record<string, string> = {
    arrowleft: 'left',
    arrowright: 'right',
    ' ': 'center',
    arrowup: 'gas',
    arrowdown: 'brake',
    a: 'slightLeft',
    d: 'demist',
    s: 'coast',
    z: 'slightRight',
    x: 'center',
    r: 'reverse',
    q: 'lmirror',
    e: 'rmirror',
    w: 'blade',
    c: 'cloth',
    f: 'beam',
    h: 'warm',
  }
  const pedals = ['gas', 'coast', 'brake']
  const turns = ['left', 'slightLeft', 'center', 'slightRight', 'right']
  const incidents = ['panic', 'fence', 'kerb', 'red', 'skid', 'bend', 'missed', 'knock']
  const button = (id: string, cls: string, label: string, body: string, disabled = false) =>
    '<button type="button" class="dc-' +
    cls +
    '" data-go="drive:' +
    id +
    '" aria-label="' +
    label +
    '" title="' +
    label +
    '"' +
    (disabled ? ' disabled' : '') +
    '>' +
    body +
    '</button>'
  const key = (text: string) => '<kbd>' + text + '</kbd>'
  const tag = (s: State) => deps.Motorpool.current(s).toUpperCase() || deps.Garage.name(s)
  function message(q: RoadFrame) {
    if (q.fog) return '内侧起雾。前窗蒙了一层白。'
    if (q.spray) return '雪水糊在玻璃外侧。'
    if (q.a.bay)
      return q.a.z === q.gate - 1
        ? '过线了 · 挂倒挡退回'
        : q.a.z >= 2180
          ? '黄线前 · 刹车停稳'
          : q.goal + ' · 黄线前缓行'
    if (q.kind === 'sign' && q.a.z === q.gate - 1 && !q.a.v) return '停在挡杆前 · 倒车换道'
    if (q.unlit) return '近光照不到坑沿。远处没有来车。'
    const mirror = q.c.mirror ? q.side + '镜' + (q.passing ? ' · ' + q.passing + '贴车超越' : ' · 盲区空了') : ''
    if (q.kind === 'cross')
      return q.red ? (q.a.z < 1540 ? '红灯 · 缓行至停止线' : '斑马线上还有人 · 刹车') : '绿灯 · 直行道'
    if (q.kind === 'sign')
      return (
        (q.c.missed ? '回线' : '前方') +
        ' · 往' +
        q.goal +
        (q.joining ? ' · 支路来车' : mirror ? '　' + mirror : '')
      )
    const part = q.kind === 'merge' ? '并道' : '中间有坑'
    if (mirror) return part + '　' + mirror
    return part + (q.blocked ? ' · ' + (q.blocked === 'left' ? '左' : '右') + '道有锥桶' : ' · 两旁可借道')
  }
  function signs(q: RoadFrame) {
    if (!q.signs.length) return ''
    return (
      '<div class="dc-signs">' +
      q.signs
        .map((name, i) => '<span><b>' + ['←', '↑', '→'][i] + '</b>' + deps.htmlText(name) + '</span>')
        .join('') +
      '</div>'
    )
  }
  function mirror(q: RoadFrame, left: boolean) {
    const id = left ? 'lmirror' : 'rmirror'
    const name = left ? '左镜' : '右镜'
    const seen = q.c.mirror === (left ? 'left' : 'right')
    return button(
      id,
      'mirror ' + (left ? 'dc-port' : 'dc-starboard') + (seen ? ' dc-seen' : ''),
      '查看' + name,
      '<canvas></canvas><span>' + key(left ? 'Q' : 'E') + (seen ? q.passing || '盲区空了' : name) + '</span>'
    )
  }
  function wheel() {
    return (
      '<div class="dc-wheel" role="group" aria-label="拖动方向盘，点中央回正"><canvas></canvas>' +
      turns
        .map((k, i) =>
          button(
            k,
            'turn dc-turn' + i,
            ['向左打轮', '向左微调 A', '回正 X', '向右微调 Z', '向右打轮'][i],
            ['<b>←</b>', '<b>‹</b>' + key('A'), '回正', key('Z') + '<b>›</b>', '<b>→</b>'][i]
          )
        )
        .join('') +
      '</div>'
    )
  }
  function foot(q: RoadFrame) {
    return (
      '<div class="dc-foot">' +
      button(
        'reverse',
        'reverse',
        '挂倒挡退回虚线 · 1 分钟',
        key('R') + '退回',
        q.a.v > 0 || !q.a.z || (!!q.a.bay && q.a.z <= 1720)
      ) +
      button('coast', 'coast dc-pedal', '松油门，缓行', key('S') + '缓行') +
      button('brake', 'brake dc-pedal', '刹车让行', '<canvas></canvas><span>' + key('↓') + '刹车</span>') +
      button('gas', 'gas dc-pedal', '给油，按住向前开', '<canvas></canvas><span>' + key('↑') + '油门</span>') +
      '</div>'
    )
  }
  function tools(s: State, q: RoadFrame) {
    const c = q.c
    const tilt = (
      id: string,
      k: string,
      label: string,
      on: boolean,
      blocked = false,
      cost: RoadFrame['fan'] | null = null
    ) => {
      const text = cost ? (on ? '送风中' : cost.available ? cost.text : '余量不足') : ''
      return button(
        id,
        'switch' + (on ? ' dc-lit' : ''),
        label + (text ? ' · ' + text : ''),
        '<canvas></canvas><span>' + key(k) + label + '</span>' + (cost ? '<small>' + text + '</small>' : ''),
        blocked
      )
    }
    return (
      '<div class="dc-switches">' +
      tilt('beam', 'F', '闪灯', c.beam, !q.unlit || q.fog || q.spray) +
      tilt('blade', 'W', c.blade ? '间歇' : '雨刷', c.blade, c.blade) +
      tilt('cloth', 'C', '擦窗', false, !q.fog) +
      tilt('demist', 'D', '除雾', c.demist > s.t, c.demist > s.t || !q.fan.available, q.fan) +
      tilt('warm', 'H', '暖风', c.warm > s.t, c.warm > s.t || !q.warm.available, q.warm) +
      '</div>'
    )
  }
  function view(s: State, q: RoadFrame, depart: boolean | undefined) {
    const stuck = s.bench ? deps.Exposure.warning(s) : deps.Frost.impaired(s)
    const condition = q.ice
      ? '薄冰'
      : q.gust
        ? '横风 ' + (q.wind < 0 ? '←' : '→')
        : q.kind === 'sign'
          ? '弯 ' + q.bend
          : ''
    const notice = message(q)
    const warn = incidents.includes(q.c.report) || q.c.report === 'late'
    const road = q.a.bay
      ? '街口'
      : q.kind === 'merge'
        ? '并线'
        : q.kind === 'cross'
          ? '人行横道'
          : q.kind === 'sign'
            ? '分道'
            : '路面破损'
    const feedback =
      q.c.report === 'late'
        ? '街口急停 · 2 分钟'
        : q.c.report === 'missed'
          ? '绕行 1 公里 · ' + q.loop.text + ' · 5 分钟'
          : q.c.report === 'knock'
            ? '停车看胎 · 6 分钟'
            : warn
              ? '急刹 · 3 分钟'
              : ''
    return (
      '<div class="dc-cab' +
      (q.tipsy ? ' dc-tipsy' : '') +
      (q.w.storm ? ' dc-rain' : '') +
      (depart ? ' dc-pullout' : '') +
      '">' +
      '<div class="dc-screen"><div class="dc-pane" role="img" aria-label="' +
      deps.htmlText(road + '，' + notice) +
      '">' +
      '<canvas></canvas>' +
      signs(q) +
      '</div>' +
      (stuck ? '' : mirror(q, true) + mirror(q, false)) +
      (deps.Motorpool.current(s) ? '<span class="dc-plate">' + tag(s) + '</span>' : '') +
      '<div class="dc-instrument"><div class="dc-look" aria-live="polite">' +
      deps.htmlText(notice) +
      '</div>' +
      '<div class="dc-log' +
      (warn ? ' dc-alarm' : '') +
      '" role="status">' +
      deps.htmlText(
        (feedback ? feedback + '　' : '') +
          (q.report ||
            (q.a.x * q.a.angle > 265
              ? '车头进道了，方向盘还偏着。'
              : q.c.step === 0 && !q.c.mirror
                ? q.short
                  ? '看镜，轻打轮，按住油门。'
                  : '看镜再并线，入道后回正。'
                : ''))
      ) +
      '</div></div></div><div class="dc-console"><canvas class="dc-dash"></canvas>' +
      (stuck ? '' : wheel() + foot(q) + tools(s, q)) +
      '<div class="dc-meter"><canvas></canvas><b>' +
      q.a.v +
      ' <small>km/h</small></b><span>' +
      q.available +
      '</span><em>' +
      tag(s) +
      '</em></div>' +
      '<div class="dc-lanes"><canvas></canvas><div><span>' +
      Math.ceil((q.gate - q.a.z) / 100) +
      ' m</span><strong>' +
      condition +
      '</strong></div></div>' +
      '</div></div>'
    )
  }
  function logbook(s: DrivingState, film: string, body: string, open: boolean | undefined = undefined) {
    const q = deps.Driving.observe(s)
    const name = s.journey
      ? deps.W.zones[s.journey.cab?.back ? s.journey.from : s.journey.to][0]
      : deps.W.zones[required(s.job).to][0] + ' · ' + required(s.job).count + ' 笼'
    const time = s.t + (s.journey?.left ?? required(s.bench).duration - deps.Bench.worked(s)) * 60
    return (
      '<div class="dc-field">' +
      film +
      '<div class="dc-route"><b>' +
      deps.htmlText(q.road) +
      (deps.Airwave.tunnel(q) ? ' · FM 弱' : '') +
      '</b> ' +
      clock(s.t) +
      ' <span>' +
      q.w.sky +
      ' ' +
      Math.round(q.w.temp) +
      '°</span>' +
      '<div>往 ' +
      name +
      '　约 ' +
      clock(time) +
      ' 到</div>' +
      (!open && !deps.Frost.impaired(s) && deps.Driving.steady(s)
        ? button('steady', 'steady', '熟路 · 沿当前车道缓行至下一路况', '熟路 · 缓行这一段')
        : '') +
      '</div>' +
      '<details class="dc-shoulder"' +
      (open ? ' open' : '') +
      '><summary aria-label="靠边、折返与行车单">停靠</summary>' +
      '<aside>' +
      body +
      '<div class="dc-legend">小箭头轻带方向。大箭头打满，入道后回正。<br>按住踏板连续行驶，松手就停在这一刻。<br>方向键 ↑ 给油　↓ 刹车　S 缓行　R 退回<br>← → 打轮　A Z 微调　X 回正<br>Q E 看镜　F 闪灯　W 雨刷<br>C 擦窗　D 除雾　H 暖风</div>' +
      '</aside></details></div>'
    )
  }
  let session: Session | null
  const here = () =>
    session?.root?.offsetWidth &&
    !session.root.closest('[inert]') &&
    !document.querySelector('.dc-shoulder[open]') &&
    !document.hidden
  const press = (id: string) =>
    session?.root.querySelector<HTMLButtonElement>('[data-go="drive:' + id + '"]:enabled')
  function release() {
    if (!session) return
    clearTimeout(session.timer)
    session.held = null
    session.drag = null
    for (const b of session.root.querySelectorAll('.dc-choice,.dc-down'))
      b.classList.remove('dc-choice', 'dc-down')
    session.art?.preview()
  }
  function pause() {
    if (!session) return
    release()
    session.events.abort()
    session.art?.stop()
    session = null
  }
  function hold(id: string, pointer: number | null, instant: boolean) {
    release()
    const state = required(session)
    const held = (state.held = { id, pointer })
    function pump() {
      if (!here() || session !== state || state.held !== held) return
      const b = press(id)
      if (!b) return release()
      const prior = state.s
      if (pointer) state.suppress = pointer
      b.click()
      if (session !== state || state.held !== held) return
      if (prior === state.s || state.q.a.z === 0 || (id === 'brake' && state.q.a.v === 0)) return release()
      state.timer = window.setTimeout(pump, deps.DriveArt.pace(state.q).interval)
    }
    press(id)?.classList.add('dc-down')
    if (instant) pump()
    else state.timer = window.setTimeout(pump, deps.DriveArt.pace(state.q).press)
  }
  function bind(state: Session) {
    const signal = state.events.signal
    function listen<K extends keyof HTMLElementEventMap>(
      el: HTMLElement | Document,
      key: K,
      fn: (e: HTMLElementEventMap[K]) => void,
      capture?: boolean
    ): void
    function listen(el: Window | Document, key: string, fn: () => void, capture?: boolean): void
    function listen(el: EventTarget, key: string, fn: EventListener, capture = false) {
      el.addEventListener(key, fn, { signal: signal, capture })
    }
    listen(document, 'keydown', (ev) => {
      if (
        !here() ||
        ev.ctrlKey ||
        ev.altKey ||
        ev.metaKey ||
        ev.shiftKey ||
        ev.defaultPrevented ||
        ev.isComposing
      )
        return
      const id = keys[ev.key.toLowerCase()]
      if (
        !id ||
        (ev.key === ' ' &&
          ev.target instanceof Element &&
          ev.target.matches('button:focus-visible,summary:focus-visible') &&
          ev.target.closest('.dc-field'))
      )
        return
      ev.preventDefault()
      if (ev.repeat) return
      if (pedals.includes(id)) hold(id, null, true)
      else press(id)?.click()
    })
    listen(document, 'keyup', (e) => {
      if (state.held && !state.held.pointer && state.held.id === keys[e.key.toLowerCase()]) release()
    })
    listen(document, 'pointerdown', (e) => {
      if (e.button || !here() || !(e.target instanceof Element) || !e.target.closest('.dc-cab')) return
      const wheel = e.target.closest('.dc-wheel')
      const glass = e.target.closest('.dc-pane')
      const pad = e.target.closest<HTMLElement>('.dc-pedal')
      if (!e.isPrimary) return
      if (pad) return hold(required(pad.dataset.go).slice(6), e.pointerId, false)
      if (!wheel && !glass) return
      release()
      const box = required(wheel || glass).getBoundingClientRect()
      state.drag = { id: e.pointerId, origin: e.target, wheel, x: e.clientX, y: e.clientY, box }
      e.target.setPointerCapture(e.pointerId)
    })
    listen(document, 'pointermove', (e) => {
      if (state.held?.pointer === e.pointerId) {
        const b = press(state.held.id)?.getBoundingClientRect()
        if (
          !b ||
          e.clientX < b.left - 8 ||
          e.clientX > b.right + 8 ||
          e.clientY < b.top - 8 ||
          e.clientY > b.bottom + 8
        ) {
          state.suppress = e.pointerId
          release()
        }
      }
      const d = state.drag
      if (!d || d.id !== e.pointerId || !here()) return
      const dx = (e.clientX - d.x) / d.box.width
      const dy = e.clientY - d.y
      if (!d.started && Math.abs(dx) < 0.05 && Math.abs(dy) < 10) return
      d.started = true
      d.reject = Math.abs(dx) > 0.9 || Math.abs(dy) > d.box.height
      const n = Math.max(-2, Math.min(2, Math.round(dx * 5)))
      d.action = d.reject
        ? ''
        : d.wheel
          ? turns[n + 2]
          : Math.abs(dx) > 0.16
            ? press('cloth')
              ? 'cloth'
              : 'blade'
            : ''
      if (d.wheel) state.art?.preview(n)
      else state.art?.wipe(dx)
      for (const btn of state.root.querySelectorAll('.dc-choice')) btn.classList.remove('dc-choice')
      if (d.action) press(d.action)?.classList.add('dc-choice')
    })
    listen(
      document,
      'pointerup',
      (e) => {
        if (state.held?.pointer === e.pointerId) release()
        const d = state.drag
        if (!d || d.id !== e.pointerId) return
        release()
        if (!d.started) return
        e.preventDefault()
        state.suppress = e.pointerId
        if (here() && d.action) press(d.action)?.click()
      },
      true
    )
    listen(
      document,
      'pointercancel',
      (e) => {
        if (e.pointerId === state.drag?.id || e.pointerId === state.held?.pointer) release()
        state.denied.delete(e.pointerId)
      },
      true
    )
    listen(
      document,
      'click',
      (e) => {
        if (e.detail && (state.suppress === e.pointerId || state.denied.has(e.pointerId))) {
          state.denied.delete(e.pointerId)
          if (state.suppress === e.pointerId) state.suppress = null
          e.preventDefault()
          e.stopImmediatePropagation()
          return
        }
        if (e.target instanceof Element && e.target.closest('[data-ra-mode],summary')) {
          release()
          if (e.target.closest('.ra-replay')) state.art?.replay()
        }
      },
      true
    )
    listen(
      document,
      'pointerdown',
      (e) => {
        if (!e.isPrimary && e.target instanceof Element && e.target.closest('.dc-cab')) {
          if (state.denied.size > 12) state.denied.clear()
          state.denied.add(e.pointerId)
          e.preventDefault()
          return
        }
        state.denied.delete(e.pointerId)
        state.suppress = null
      },
      true
    )
    const freeze = () => {
      state.suppress = state.drag?.id ?? state.held?.pointer ?? state.suppress
      release()
      state.art?.stop()
    }
    listen(window, 'blur', freeze)
    listen(window, 'pagehide', freeze)
    listen(document, 'freeze', freeze, true)
    listen(document, 'visibilitychange', () => (document.hidden ? freeze() : state.art?.resume()))
    listen(window, 'focus', () => state.art?.resume())
    listen(window, 'pageshow', () => state.art?.resume())
  }
  function mount(s: DrivingState, still: boolean, motion: ReturnType<JourneyApi['motion']>) {
    const root = document.querySelector<HTMLElement>('.dc-cab')
    if (!root) return pause()
    const drawer = required(document.querySelector<HTMLDetailsElement>('.dc-shoulder'))
    const film = element(document, '.dc-field .ra-film')
    if (
      session?.drawer &&
      !session.drawer.open &&
      session.q.tipsy &&
      s.journey?.cab?.report !== 'stop' &&
      root.querySelector('.dc-wheel')
    )
      drawer.open = false
    drawer.ontoggle = () => {
      film.inert = drawer.open
    }
    film.inert = drawer.open
    const q = deps.Driving.observe(s)
    const prior = session?.s
    if (!session) {
      session = { root, s, q, drawer, events: new AbortController(), denied: new Set() }
      bind(session)
    }
    deps.Radio.tunnel(deps.Airwave.tunnel(q))
    if (
      session.drag ||
      (session.held && (prior === s || !motion || motion.moved || q.a.bay || incidents.includes(q.c.report)))
    )
      release()
    session.art?.stop()
    Object.assign(session, { s, q, root, drawer })
    if (session.held) press(session.held.id)?.classList.add('dc-down')
    session.art = deps.DriveArt.mount(
      root,
      s,
      q,
      prior && prior !== s ? motion : null,
      still || matchMedia('(prefers-reduced-motion: reduce)').matches
    )
  }
  return Object.freeze({ view, logbook, mount, pause })
}
export type CockpitApi = ReturnType<typeof createCockpit>
