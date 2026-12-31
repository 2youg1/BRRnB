import type { VenuePage, Confirmation, VenueClock } from './venue-views'
import type { WorldCommand } from './commands'
import * as time from './calendar.ts'
import { canRearrange, moveLabel } from './handling.ts'
import { canvas as getCanvas, closest, element, type Send } from './room-elements.ts'
import { CampPixel } from './camp-pixel.ts'
import type { createDock } from './dock'
import type { DockWork as State, DockArtApi, DockScene, DockFrame, DockGrip, Dispatch } from './dock-art'
import type { DockPlan, DockBoard, DockBox } from './dock-state'
import type { Paint, Truck } from './vehicle'
import type { Weather } from './climate'
import type { WorldEvent } from './state'
import type { ExposureApi } from './exposure'
type Ui = { act: DockScene['act']; note(text: string): string; row(cmd: string, title: string): string }
type Grip = DockGrip & {
  el: HTMLElement
  id: number
  from: { x: number; y: number }
  active: boolean
  drop?: HTMLElement | null
}
type Dependencies = {
  htmlText: (v: string) => string
  Dock: ReturnType<typeof createDock>
  DockArt: DockArtApi
  W: {
    weather(s: State, at: number, z: number): Weather
    road(s: State, from: number, to: number, truck: boolean): { fee: number }
    zones: readonly (readonly [string, ...unknown[]])[]
  }
  Admission: { freight(s: State, job: Dispatch): NonNullable<DockScene['review']> }
  Exposure: { choices(s: State): ReturnType<ExposureApi['choices']> }
  Motorpool: { paintwork(s: State): Paint | null }
  Bench: { pay(s: State, gross: number, cost: number): { gross: number } }
  Cargo: { rig(s: State, p: DockBoard | null, w: Weather): Truck }
}
const talks = [
  '头一笼留在外头。上回有人把猫的晚饭也压在最里头了。',
  '白漆是我拿修正液点的。钩子认环，棘爪认齿。',
  '交清前我都在。登记一过点，可就不给后头那车放行了。',
  '码头夜班有两个人。我点货，黄师傅数鱼。',
]
const cats = [
  '尾巴轻轻扫过手背。木箱上留下四朵梅花。',
  '送仪器也要闻一闻。黄师傅对自己的鼻子很有把握。',
  '夜班点名时，它总睡在签到簿上。',
]
export function createDockRoom(deps: Dependencies) {
  const { htmlText } = deps
  let turn: 0 | 1 = 0,
    chosen = -1,
    lid = -1,
    cursor: DockBox | null = null,
    speech = '',
    chat = 0,
    cat = 0,
    adjust = false,
    motion = '',
    target = -1,
    scene: DockScene,
    stop: (() => void) | null = null
  function reset() {
    turn = 0
    chosen = lid = -1
    cursor = null
    speech = ''
    adjust = false
    motion = ''
    target = -1
  }
  function enter() {
    reset()
    chat = cat = 0
  }
  function pause() {
    stop?.()
    stop = null
  }
  function wording(m: DockScene) {
    const { s, p, q, what } = m
    const j = s.job
    if (!p) return m.review?.reason || q.kit[3]
    if (what === 'gate') return p.drop ? '收货人亮了第一张签。提起黄把手。' : '车轮抵住木楔了。提起黄把手。'
    if (what === 'jam')
      return (
        (j.route?.bridge ? '一下桥' : '转进货台') + '，厢里咚了一声。' + q.load[p.jam].number + ' 号抵着锁舌。'
      )
    if (what === 'mat')
      return p.damp
        ? '钢轨边有水。垫布压久了会粘在底下。'
        : s.liner
          ? '内衬上再铺一层。拉住黄把手，往车头走。'
          : '防潮布从尾门拉到车头，别盖住钢轨。'
    if (what === 'scrape') return '压在底下的水粘住了布角。拿刮板撬开。'
    if (what === 'roll')
      return q.kit[2] === 'fish' && !s.liner ? '垫布吸了冰水，有点沉。卷回门边。' : '地板空了，把垫布卷到门边。'
    if (p.shut) return p.drop ? '把锁舌推到右边。收货人正等着交回单。' : '把红把手推到右边，咬住锁扣再走。'
    if (['shut', 'close'].includes(what) && p.drop) return '货已点清。拉下门把，扣好尾门收回单。'
    if (['shut', 'close'].includes(what) && !adjust) {
      const i = deps.Dock.snag(p)
      return i < 0
        ? '带子绷紧了。门把拉到底，带上运单。'
        : q.load[i].number + ' 号的织带还有余量。拐弯时当心箱角。'
    }
    if (what === 'stack') {
      if (lid >= 0) return '手里是 ' + q.load[q.load[lid].lid].number + ' 号的' + q.kit[1] + '。'
      return '把' + q.kit[1] + '放到同号的' + q.kit[0] + '上。'
    }
    if (what === 'push') {
      if (chosen < 0) return '推车上是整笼的货。刻线间隔 20 厘米。'
      if (p.boxes[chosen]) return '这笼已在厢里，车轮还没锁。'
      return '拖动或用方向键对位，R 转向，按下回车推入。'
    }
    const item = q.load[chosen]
    const band = p.bands[chosen]
    if (what === 'land') {
      if (!p.boxes[chosen]) {
        const due = q.load.find((b) => b.rank === p.landed)
        return !due || item === due
          ? '轮到 ' + item.number + ' 号了。从黄线拉上滚筒。'
          : '这笼先放着。师傅还等着 ' + due.number + ' 号。'
      }
      const i = deps.Dock.blocked(p, chosen)
      if (i >= 0) return q.load[i].number + ' 号挡在门口，能先挪到黄线里。'
      if (band !== -1) return item.number + ' 号带子还在。拉下收货台前的棘轮。'
      return '整笼拉上滚筒。还没叫到号，先搁黄线里。'
    }
    if (band === -1) return item.number + ' 号带钩从下往上拉。找环上的白漆。'
    if (band !== item.ring) return item.number + ' 号挂偏了。重新挂到白漆环。'
    if (p.ratchet && p.teeth[chosen] === -1) return '扳动橙色手柄，压到白线那道齿。'
    return deps.Dock.slack(p, chosen)
      ? item.number + ' 号带子还有余量。手柄再压一齿。'
      : '织带贴住笼面，棘爪咬住了。'
  }
  function choose(p: DockBoard, what: DockScene['what']) {
    if (chosen >= 0) return
    if (what === 'land') chosen = p.plan.load.findIndex((b) => b.rank === p.landed)
    if (what === 'tie') {
      const pending = p.teeth.findIndex((t, i) => t < 0 && p.bands[i] !== -1)
      chosen = p.ratchet && pending >= 0 ? pending : p.bands.indexOf(-1)
    }
    if (['shut', 'close'].includes(what) && adjust) chosen = Math.max(0, deps.Dock.snag(p))
  }
  function onDock(s: State): s is DockScene['s'] {
    return !!s.job?.count && s.loc === s.job.from && (!s.loaded || !!s.dockShift)
  }
  function view(s: State, ui: Ui): VenuePage {
    if (!onDock(s)) return ['交接台', ui.note('这里按运单进场。') + ui.row('nav:area:' + s.loc, '回到街上')]
    const j = s.job
    const p = s.dockShift ? deps.Dock.board(s) : null
    const q = p?.plan || deps.Dock.plan(s)
    const what = p ? deps.Dock.stage(p) : 'order'
    const zone = p?.drop ? j.to : j.from
    const weather = deps.W.weather(s, s.t, zone)
    if (p) choose(p, what)
    if (what === 'push' && !cursor) cursor = deps.Dock.shape(q.length - (turn ? 4 : 6), 0, turn)
    const moves: DockScene['moves'] = []
    if (p && canRearrange(p, what) && chosen < 0) {
      if (q.bed) moves.push({ item: 'bed', label: moveLabel(s, 'bed') })
      if (q.locker) moves.push({ item: 'locker', label: moveLabel(s, 'locker') })
    }
    const review = p ? null : deps.Admission.freight(s, j)
    const water = deps.Exposure.choices(p?.drop ? { ...s, workZone: zone } : s).find((v) => v[0] === 'water')?.[2]
    if (water === undefined) throw new Error('码头取水时间未设置')
    const m: DockScene = {
      hint: '',
      s,
      zone,
      weather,
      what,
      p,
      q,
      review,
      moves,
      water,
      act: ui.act,
      chosen,
      turn,
      lid,
      cursor,
      adjust,
      motion,
      target,
      chat: motion === 'clerk',
      pet: motion === 'cat',
    }
    scene = m
    const name = p?.drop ? '卸货台' : '装货台'
    const heading =
      '<div class="dk-clock"><b>' +
      deps.W.zones[zone][0] +
      '<i> · ' +
      name +
      '</i></b><time>' +
      time.clock(s.t) +
      '</time><span>' +
      weather.sky +
      ' ' +
      weather.temp +
      '°C</span></div>'
    const slip = q.load
      .slice()
      .sort((a, b) => a.rank - b.rank)
      .map(
        (b) =>
          '<span' +
          (p && b.rank < p.landed ? ' class="dk-checked"' : '') +
          '>' +
          b.tag +
          ' ' +
          b.number +
          '</span>'
      )
      .join('')
    const ticket = p ? '<div class="dk-ticket"><b>' + htmlText(j.name) + '</b>' + slip + '</div>' : ''
    const quit = p ? ui.act('dock:quit', '交班', 'dk-quit', 'aria-label="提前交班"') : ''
    m.hint = speech || wording(m)
    return [
      name,
      '<div class="dk-room dk-' +
        what +
        '"><canvas class="dk-yard" aria-hidden="true"></canvas><div class="dk-van"><span class="van-status" role="status"></span></div><canvas class="dk-hands" aria-hidden="true"></canvas><div class="dk-field"></div>' +
        heading +
        ticket +
        quit +
        '<div class="dk-talk" role="status">' +
        htmlText(m.hint) +
        '</div><span class="dk-note" hidden></span></div>',
    ]
  }
  function select(s: State, key: string, v: string) {
    speech = ''
    motion = key
    if (key === 'lid') lid = +v === lid ? -1 : +v
    if (key === 'select') {
      chosen = scene.what === 'push' && chosen === +v && !scene.p?.boxes[chosen] ? -1 : +v
      cursor = null
    }
    if (key === 'rotate') {
      turn = turn === 0 ? 1 : 0
      if (cursor) {
        const r = deps.Dock.shape(cursor.x + cursor.w / 2, cursor.y + cursor.h / 2, turn)
        cursor = bounded(scene.q, r.x - r.w / 2, r.y - r.h / 2)
      }
    }
    if (key === 'clerk') {
      const p = scene.p
      const advice =
        scene.what === 'push'
          ? '这批笼子的轮子不拐弯，从厢口一直推到底。'
          : scene.what === 'mat' && p?.damp
            ? '刮板就在地上。趁没压住，用板子往外赶水。'
            : talks[0]
      speech = chat++ % 2 ? talks[chat % talks.length] : advice
    }
    if (key === 'cat')
      speech =
        scene.q.kit[2] === 'fish' && cat++ === 0
          ? '黄师傅伸长脖子，朝封死的鱼筐打了个喷嚏。'
          : cats[cat++ % cats.length]
    if (key === 'blade') speech = scene.p?.drop ? '刮板塞进鼓起来的布角下面。' : '刮板贴着水印走，别碰床脚。'
    if (key === 'handle') speech = '压到白线为止。再往前一齿，箱沿就吃不住了。'
    if (key === 'belt')
      speech = scene.q.load[chosen].number + ' 号白漆在' + deps.Dock.marks[scene.q.load[chosen].ring] + '环。'
    if (key === 'adjust' && scene.p) {
      adjust = true
      chosen = Math.max(0, deps.Dock.snag(scene.p))
    }
    if (key === 'gate') adjust = false
  }
  function value(s: State, key: string, v: string) {
    if (key === 'push' && cursor) return [chosen, cursor.x, cursor.y, turn].join('.')
    if (key === 'stack') return v + '.' + lid
    if (key === 'park' || key === 'land') return String(chosen)
    return v
  }
  function confirm(s: State, key: string): Confirmation {
    if (key !== 'quit' || !s.job || !s.dockShift) return null
    const j = s.job
    const arrived = s.dockShift.trip
    return [
      '把货交给替班人？',
      htmlText(j.name) +
        '不再结算。已垫货款 ¥' +
        j.cost +
        ' 和出车费 ¥' +
        (j.route?.fee || 0) +
        ' 不退。车停在' +
        htmlText(deps.W.zones[arrived ? j.to : j.from][0]) +
        (arrived ? '，里程和车损照计。' : '。'),
      '交班离场',
    ]
  }
  function after(old: State, s: State, args: WorldCommand, events: readonly WorldEvent[]) {
    const [cmd, key, v] = args
    if (cmd !== 'dock' && cmd !== 'load') return
    reset()
    motion = cmd === 'load' ? 'load' : key
    target = v == null ? NaN : Number(String(v).split('.')[0])
    if (!s.dockShift || cmd === 'load') return
    if (key === 'move' || key === 'push') {
      const current = deps.Dock.board(s)
      if (key === 'move' || !current.boxes[target]) speech = current.reply
      return
    }
    if (key === 'water') {
      speech = events.at(-1)?.text || ''
      return
    }
    if (['tie', 'cinch', 'free'].includes(key)) {
      const p = deps.Dock.board(s)
      if (key === 'free' || deps.Dock.slack(p, target)) chosen = target
    }
  }
  function bounded(q: DockPlan, x: number, y: number) {
    const r = deps.Dock.shape(0, 0, turn)
    return {
      ...r,
      x: Math.max(0, Math.min(q.length - r.w, Math.round(x))),
      y: Math.max(0, Math.min(q.width - r.h, Math.round(y))),
    }
  }
  const style = (m: DockFrame, r: DockBox) =>
    'left:' +
    (r.x * 100) / m.w +
    '%;top:' +
    (r.y * 100) / m.h +
    '%;width:' +
    (r.w * 100) / m.w +
    '%;height:' +
    (r.h * 100) / m.h +
    '%'
  function controls(m: DockFrame) {
    const j = m.s.job
    const deck = m.grid?.deck
    let html = deck ? '<div class="dk-deck" style="' + style(m, deck) + '"></div>' : ''
    if (m.paper) {
      const cost = m.paint && m.order ? deps.W.road(m.s, j.from, j.to, true).fee : 0
      const title = htmlText(j.name)
      const when = j.delay ? j.delay + ' 天后到账' : '现结'
      const items = m.order
        ? [
            '<b>' + title + ' · ' + m.q.kit[0] + ' × ' + j.count + '</b>',
            time.hm(j.open * 60) + '–' + time.hm(j.close * 60) + '　' + deps.W.zones[j.to][0] + ' 收',
            '运费 ¥' + j.gross + ' · ' + when,
            '垫款 ¥' + j.cost + ' · 出车 ¥' + cost,
          ]
        : ['<b>签收 ' + j.count + ' 笼</b>', '¥' + deps.Bench.pay(m.s, j.gross, j.cost).gross + ' · ' + when]
      html +=
        '<div class="dk-paper" style="' +
        style(m, m.paper) +
        '">' +
        items.map((v) => '<span>' + v + '</span>').join('') +
        '</div>'
    }
    for (const { go, title, r, cls, text } of m.hits) {
      const disabled = go === 'load' && !m.review?.open
      const picked = go === 'dockview:select:' + chosen || go === 'dockview:lid:' + lid
      const label = 'aria-label="' + htmlText(title) + '"'
      const marker = picked ? ' aria-pressed="true"' : ''
      html += m.act(
        go,
        text ? '<span>' + text + '</span>' : '',
        'dk-item ' + cls,
        'style="' + style(m, r) + '" ' + label + marker + (disabled ? ' disabled' : '')
      )
    }
    return html
  }
  function kind(el: HTMLElement | null, m: DockFrame) {
    if (!m.p) return ''
    const code = el?.dataset.go
    if (!code)
      return el?.classList.contains('dk-deck') && m.what === 'push' && chosen >= 0 && !m.p.boxes[chosen]
        ? 'position'
        : ''
    const [, key] = code.split(':')
    if (['open', 'shut', 'close', 'reopen', 'mat', 'roll', 'nudge', 'free'].includes(key)) return 'swipe'
    if (key === 'lid') return 'lid'
    if (key === 'blade') return 'blade'
    if (key === 'belt' || (key === 'tie' && code === 'dock:tie:' + m.chosen + '.' + m.p.bands[m.chosen]))
      return 'hook'
    if (key === 'handle' || key === 'cinch') return 'lever'
    if (key === 'push') return 'fork'
    if (key === 'select' && m.what === 'land') return 'box'
    if (key === 'select' && (m.what === 'push' || m.what === 'tie')) {
      const i = Number(code.split(':')[2])
      return m.p.boxes[i] ? 'pull' : 'fork'
    }
    return ''
  }
  function mount(same: boolean, still: boolean, clock: VenueClock, play: Send) {
    pause()
    const parent = document.querySelector<HTMLElement>('.dk-room')
    if (!parent || !scene) return
    const root = parent
    const setup = {
      ...scene,
      still,
      model: deps.Motorpool.paintwork(scene.s) ? deps.Cargo.rig(scene.s, scene.p, scene.weather) : null,
    }
    let m: DockFrame
    const get = (q: string) => root.querySelector<HTMLElement>(q)
    const field = element(root, '.dk-field'),
      canvas = getCanvas(root, '.dk-yard'),
      talk = element(root, '.dk-talk'),
      note = element(root, '.dk-note')
    const controller = new AbortController()
    const { signal } = controller
    const on = <K extends keyof HTMLElementEventMap>(
      obj: HTMLElement,
      type: K,
      fn: (ev: HTMLElementEventMap[K]) => void,
      capture = false
    ) => obj.addEventListener(type, fn, { capture, signal })
    const active = () => root.isConnected && !root.closest('[inert]') && !document.hidden
    const animate = !still && !matchMedia('(prefers-reduced-motion: reduce)').matches && !root.closest('[inert]')
    const started = performance.now()
    let draw: ReturnType<DockArtApi['ready']> | undefined,
      frame = 0,
      tick = 0,
      drag: Grip | null = null,
      blocked = false
    const over = (e: PointerEvent) => document.elementFromPoint(e.clientX, e.clientY)
    const render = () => {
      const progress = animate ? Math.min(1, (performance.now() - started) / 340) : 1
      draw?.(tick, drag?.active ? drag : undefined, 1 - Math.pow(1 - progress, 3))
    }
    const cancel = () => {
      if (drag) {
        blocked = true
        const { el, id } = drag
        drag = null
        if (el.hasPointerCapture(id)) el.releasePointerCapture(id)
        root.classList.remove('dk-held')
        root.querySelectorAll('.dk-hover').forEach((v) => v.classList.remove('dk-hover'))
        talk.textContent = m.hint
        render()
      }
      note.hidden = true
    }
    const resize = () => {
      if (controller.signal.aborted || !root.isConnected) return
      const { clientWidth: w, clientHeight: h } = root
      if (!w || !h) return
      cancel()
      const focus =
        document.activeElement instanceof HTMLElement && field.contains(document.activeElement)
          ? document.activeElement.dataset.go
          : null
      draw = deps.DockArt.ready(canvas, { ...setup, chosen, lid, cursor }, w, h)
      m = draw.view
      field.innerHTML = controls(m)
      root.classList.toggle('dk-front', m.front)
      root.classList.toggle('dk-portrait', m.portrait)
      if (focus) get('[data-go="' + focus + '"]')?.focus({ preventScroll: true })
      render()
    }
    const report = (r: DockBox) => {
      talk.textContent = '车头起第 ' + (r.x + 1) + ' 格，上沿起第 ' + (r.y + 1) + ' 格。'
    }
    const aim = (r: DockBox) => {
      cursor = m.cursor = r
      const shadow = get('.dk-ghost')
      if (shadow && m.grid) shadow.style.cssText = style(m, m.grid.area(r))
      report(r)
      render()
    }
    const point = (e: PointerEvent) => {
      const b = root.getBoundingClientRect()
      return { x: ((e.clientX - b.left) * m.w) / b.width, y: ((e.clientY - b.top) * m.h) / b.height }
    }
    const location = (x: number, y: number) => {
      const r = deps.Dock.shape(0, 0, turn)
      if (!m.grid) throw new Error('货厢未就绪')
      return bounded(m.q, ...m.grid.location(x, y, r))
    }
    const inside = (r: DockBox | undefined, x: number, y: number) =>
      !!r && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h

    function move(e: PointerEvent) {
      if (!drag || e.pointerId !== drag.id || !active()) return
      const a = drag
      const { x, y } = point(e)
      const dx = x - a.from.x,
        dy = y - a.from.y
      if (!a.active && Math.hypot(dx, dy) * m.unit < 6) return
      a.active = true
      root.classList.add('dk-held')
      note.hidden = true
      const factor = ['box', 'fork', 'lid', 'blade'].includes(a.kind) && animate ? 0.81 : 1
      a.x = x * factor + a.x * (1 - factor)
      a.y = y * factor + a.y * (1 - factor)
      const target = over(e)?.closest<HTMLElement>('.dk-item')
      const dest = target && field.contains(target) ? target : null
      if (a.drop !== dest) {
        a.drop?.classList.remove('dk-hover')
        a.drop = dest
        a.over = dest?.dataset.go || ''
        if (dest && dest !== a.el) dest.classList.add('dk-hover')
      }
      if (a.kind === 'swipe') {
        const distances: Record<string, number> = {
          open: -dy,
          reopen: -dy,
          shut: dy,
          close: m.p?.shut ? dx : dy,
          mat: -dx,
          roll: dx,
          nudge: -dx,
          free: dy,
        }
        const v = distances[a.key]
        const range =
          m.grid && ['roll', 'mat'].includes(a.key)
            ? m.grid.deck.w - 12
            : a.key === 'nudge' || a.key === 'free' || (a.key === 'close' && m.p?.shut)
              ? 40
              : (m.door?.h ?? 0) * 0.85
        a.amount = Math.min(1, Math.max(0, v / range))
      }
      if (a.kind === 'fork' || a.kind === 'position') {
        a.onDeck = inside(m.grid?.deck, x, y)
        a.cursor = location(x, y)
        if (a.onDeck) report(a.cursor)
        else talk.textContent = m.hint
      }
      const gauge = m.gauge
      if (a.kind === 'lever' && gauge) {
        a.swing = Math.max(-1.85, Math.min(1.09, Math.atan2(x - gauge.x, gauge.y - y)))
        a.aim = gauge.stops.findIndex((t) => Math.hypot(t.x - x, t.y - y) < gauge.r * 0.56)
      }
      render()
    }
    function finish(e: PointerEvent) {
      if (!drag || e.pointerId !== drag.id) return
      if (!active()) return cancel()
      move(e)
      const a = drag
      const { x, y } = point(e)
      drag = null
      a.drop?.classList.remove('dk-hover')
      root.classList.remove('dk-held')
      note.hidden = true
      if (!a.active) {
        if (a.kind === 'position') aim(location(x, y))
        return
      }
      blocked = true
      let command = ''
      const step = a.over
      const valid = inside({ x: 0, y: 0, w: m.w, h: m.h }, x, y)
      if (valid) {
        if (a.kind === 'swipe' && a.amount >= (['mat', 'roll'].includes(a.key) ? 0.47 : 0.38))
          command = a.el.dataset.go ?? ''
        if (a.kind === 'position' && a.onDeck && a.cursor) aim(a.cursor)
        if (a.kind === 'fork' && a.onDeck && a.cursor) {
          chosen = m.chosen = a.index
          cursor = m.cursor = a.cursor
          command = 'dock:push'
        }
        if (a.kind === 'lid' && step.startsWith('dock:stack:')) {
          lid = m.lid = a.index
          command = step
        }
        if (a.kind === 'hook' && step.startsWith('dock:tie:')) command = step
        if (a.kind === 'lever' && a.aim >= 0) command = 'dock:cinch:' + chosen + '.' + a.aim
        if (a.kind === 'box' && (inside(m.land, x, y) || inside(m.park, x, y))) {
          chosen = m.chosen = a.index
          command = inside(m.land, x, y) ? 'dock:land' : 'dock:park'
        }
        if (a.kind === 'pull' && inside(m.apron, x, y)) command = 'dock:pull:' + a.index
        if (a.kind === 'blade' && (step.startsWith('dock:wipe:') || step.startsWith('dock:scrape:')))
          command = step
      }
      if (command) play(command)
      else {
        if (a.kind !== 'position')
          talk.textContent = a.kind === 'swipe' && a.amount > 0 ? '手松早了，还差一截。' : m.hint
        render()
      }
    }
    const keydown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing || !active()) return
      if (drag) {
        cancel()
        if (e.key !== 'Escape') e.preventDefault()
        return
      }
      if (e.repeat && ['Enter', ' '].includes(e.key)) e.preventDefault()
      const ghost = get('.dk-ghost')
      const directions: Record<string, number[]> = {
        ArrowLeft: [-1, 0],
        ArrowUp: [0, -1],
        ArrowRight: [1, 0],
        ArrowDown: [0, 1],
      }
      const dir = directions[e.key]
      if (e.key.toLowerCase() === 'r' && get('.dk-turn[data-go="dockview:rotate"]')) {
        e.preventDefault()
        if (!e.repeat) play('dockview:rotate')
      } else if (cursor && ghost && e.target === ghost && (dir || e.key === 'Home' || e.key === 'End')) {
        e.preventDefault()
        aim(
          dir
            ? bounded(m.q, cursor.x + dir[0], cursor.y + dir[1])
            : bounded(m.q, e.key === 'Home' ? 0 : m.q.length, 0)
        )
      } else if (dir) {
        const focus = e.target
        if (!(focus instanceof HTMLElement)) return
        const names = ['dk-ring', 'dk-tooth', 'dk-box', 'dk-fork', 'dk-crate', 'dk-lid']
        const group = names.find((n) => focus.classList.contains(n))
        if (!group) return
        const choices = [...field.querySelectorAll<HTMLElement>('.' + group)]
        e.preventDefault()
        choices[(choices.indexOf(focus) + dir[0] + dir[1] + choices.length) % choices.length]?.focus()
      }
    }
    function down(e: PointerEvent) {
      if (e.button !== 0 || !e.isPrimary || !active() || drag) return
      blocked = false
      const el = closest(e.target, '.dk-item,.dk-deck')
      if (!el || el.matches(':disabled')) return
      const method = kind(el, m)
      if (!method) return
      const [, key = '', n] = el.dataset.go?.split(':') || []
      const from = point(e)
      drag = {
        el,
        key,
        index: n === undefined ? chosen : +n,
        kind: method,
        id: e.pointerId,
        from,
        ...from,
        active: false,
        aim: -1,
        over: '',
        amount: 0,
      }
      el.setPointerCapture(e.pointerId)
    }
    function hover(e: Event) {
      if (drag || !active()) return
      const el = closest(e.target, '.dk-item')
      if (!el || el.matches(':disabled') || el.firstElementChild) {
        note.hidden = true
        return
      }
      note.hidden = false
      note.textContent = el.getAttribute('aria-label')
      const b = el.getBoundingClientRect()
      note.style.left =
        Math.max(
          4,
          Math.min(root.clientWidth - note.offsetWidth - 4, b.left + (b.width - note.offsetWidth) / 2)
        ) + 'px'
      note.style.top = Math.max(52, b.top - note.offsetHeight - 4) + 'px'
    }
    on(root, 'pointerdown', down)
    on(root, 'pointermove', move)
    on(root, 'pointerup', finish)
    on(root, 'pointercancel', cancel)
    on(root, 'lostpointercapture', cancel)
    on(root, 'pointerover', (e) => {
      if (e.pointerType === 'mouse') hover(e)
    })
    on(root, 'pointerleave', () => {
      note.hidden = true
    })
    on(root, 'keydown', keydown)
    on(root, 'focusin', (e) => {
      if (e.target instanceof Element && e.target.matches(':focus-visible')) hover(e)
    })
    on(root, 'focusout', () => {
      note.hidden = true
    })
    on(
      root,
      'click',
      (e) => {
        if (blocked && e.detail && e.isTrusted) {
          blocked = false
          e.preventDefault()
          e.stopImmediatePropagation()
          return
        }
        if (closest(e.target, '.dk-crate') && lid < 0) {
          e.stopImmediatePropagation()
          talk.textContent = '先从架上取一件' + m.q.kit[1] + '。'
        }
      },
      true
    )
    for (const name of ['blur', 'pagehide']) window.addEventListener(name, cancel, { signal })
    for (const name of ['visibilitychange', 'freeze']) document.addEventListener(name, cancel, { signal })
    const observer = new ResizeObserver(() => {
      if (
        !draw ||
        Math.abs(root.clientWidth - m.w * m.unit) > 1 ||
        Math.abs(root.clientHeight - m.h * m.unit) > 1
      )
        resize()
    })
    resize()
    observer.observe(root)
    const district = CampPixel.image(setup.zone)
    if (!district.complete) district.addEventListener('load', resize, { signal })
    if (!document.fonts.check('12px "Fusion Pixel SC"'))
      void document.fonts.load('12px "Fusion Pixel SC"').then(resize)
    if (animate) {
      root.classList.add('dk-live')
      if (!same || ['open', 'roll', 'mat', 'load'].includes(motion)) root.classList.add('dk-enter')
      let last = 0
      const update = (now: number) => {
        if (!root.isConnected || controller.signal.aborted) return
        if (active() && now - last > (now - started < 380 ? 39 : 92)) {
          last = now
          tick++
          if (!drag?.active) render()
        }
        frame = requestAnimationFrame(update)
      }
      frame = requestAnimationFrame(update)
    }
    stop = () => {
      controller.abort()
      observer.disconnect()
      cancelAnimationFrame(frame)
    }
    if (motion)
      queueMicrotask(() => {
        if (!active() || !document.activeElement?.matches(':focus-visible')) return
        const selector =
          m.what === 'push'
            ? '.dk-ghost, .dk-fork'
            : m.what === 'stack'
              ? lid >= 0
                ? '.dk-crate'
                : '.dk-lid'
              : m.what === 'land'
                ? '.dk-free, .dk-deliver'
                : m.gauge
                  ? '.dk-tooth'
                  : '.dk-handle, .dk-spool, .dk-ring'
        const item = get(selector)
        if (item && (document.activeElement.closest('header') || get('.dk-ghost') || m.motion === 'lid'))
          (get('.dk-ghost') || item).focus({ preventScroll: true })
      })
    motion = ''
  }
  return Object.freeze({ enter, view, select, value, confirm, after, mount, pause })
}
