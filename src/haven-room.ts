import { roomText, type VenuePage, type VenueClock } from './venue-views.ts'
import type { WorldCommand } from './commands'
import * as time from './calendar.ts'
import { CampPixel, type Pixels } from './camp-pixel.ts'
import type { HavenApi } from './haven'
import type { HavenArtApi, Frame, State, Target, Drag, Options, Point } from './haven-art'
import type { Weather } from './climate'
import { reachableFlask } from './luggage.ts'
import type { WorldEvent } from './state'
type Dependencies = {
  Haven: HavenApi
  HavenArt: HavenArtApi
  W: { weather(s: State): Weather; zones: readonly (readonly [string, ...unknown[]])[] }
  Winter: {
    advisory(s: State): { forecast: string } | null
    status(s: State): { alert: string }
    notice(s: State): string
    utility(s: State): { tap: string; lobby: string; heat: { reason: string; lead: string } }
  }
  LocalHeat: { options(s: State): { notice: string; label: string } }
  Hydration: { sensation(s: State): string }
  Frost: { summary(s: State): string }
  htmlText: (v: string) => string
}
export function createHavenRoom(deps: Dependencies) {
  const { htmlText } = deps
  let state: State,
    dispose: (() => void) | null,
    held = '',
    word = '',
    motion = '',
    saying = 0
  function pause() {
    dispose?.()
    dispose = null
  }
  function enter() {
    pause()
    held = word = motion = ''
    saying = 0
  }
  const tales = [
    '棉门帘别撩得太高。上回把别人的帽子也带进来了。',
    '窗边那双鞋是空的。老黄让它替他排一会儿队。',
    '小史拿热水袋暖面包。面包还没热，号纸先糊了。',
    '有人把暖瓶也盖了章。那天它在西山有个上铺。',
    '水管响三下，楼上就敲三下。刚搬来以为这是门铃。',
    '昨晚有人把袜子排成一行。早上多了一只。',
  ]
  function select(s: State, a: string, b: string) {
    word = ''
    if (a === 'hold') held = held === b ? '' : b
    else if (a === 'talk') {
      const i = (s.loc + time.day(s) + saying++) % tales.length
      word = tales[i]
    } else if (a === 'bottle')
      word =
        s.flask && reachableFlask(s)?.sips
          ? '保温壶里剩 ' +
            s.flask.sips +
            ' 杯。' +
            (s.t - s.flask.filled < 6 * time.H ? '摸着还有点热。' : '水凉透了。')
          : '杯底空了。站厅的行囊旁有水台。'
    else if (a === 'body') {
      const w = deps.W.weather(s)
      word =
        w.dir +
        ' ' +
        w.wind +
        '米/秒，体感 ' +
        w.feel +
        '℃。' +
        deps.Frost.summary(s) +
        (deps.Hydration.sensation(s) || '')
    } else if (a === 'read')
      word =
        deps.Winter.advisory(s)?.forecast ||
        deps.W.weather(s).shelter +
          '。' +
          (deps.Winter.status(s).alert || deps.Winter.notice(s) || '供热处还没有贴出寒潮公告。')
    else if (a === 'pipes') {
      const q = deps.Winter.utility(s)
      word =
        (q.heat.reason || q.lobby || '暖气管子里有流水声。') +
        '　' +
        (q.tap || '供水正常') +
        '。' +
        (q.heat.lead || '')
    } else if (a === 'gear') word = deps.LocalHeat.options(s).notice || deps.LocalHeat.options(s).label
  }
  function view(s: State): VenuePage {
    state = s
    return [
      '避寒站',
      '<div class="hv-world"><canvas aria-hidden="true"></canvas><canvas aria-hidden="true"></canvas><div class="hv-items"></div><div class="hv-head"></div><div class="hv-caption" role="status"></div></div>',
    ]
  }
  function after(before: State, s: State, [, key, val]: WorldCommand, events: readonly WorldEvent[]) {
    motion = roomText(key)
    held = word = ''
    const p = s.havenShift
    if (!p) return
    if (key === 'pin') word = '红线拴在了' + deps.W.zones[Number(val)][0] + '。带上这张图，到站再核实。'
    if (key === 'pack') {
      const status = deps.LocalHeat.options(s)
      word =
        val === 'save'
          ? s.bedPatch
            ? '没撕这片。收进床袋，留到夜里。'
            : '把暖贴拿回手边。'
          : val === 'drink'
            ? (events.at(-1)?.text ?? '')
            : status.notice || status.label
    }
    if (key === 'pay' && p.stage === 'cot')
      word =
        '实付 ¥' +
        roomText(val) +
        '。房卡到 ' +
        time.when(deps.Haven.own(s)?.until ?? s.t) +
        (deps.Haven.cot(s)?.plugged ? '，把被卷拉到枕头。' : '，把帘子拉到飘起的纸条。')
    if (key === 'lights' || key === 'sit') {
      const wake = events.find((e) => e.title.includes('醒来') || e.title === '没睡着' || e.title === '交还房卡')
      word = wake ? wake.title + '。' + wake.text : (events.at(-1)?.text ?? '')
    }
    if (key === 'blind' && !deps.Haven.cot(s)?.plugged) word = '还有风。看哪一根窗缝的纸条翘起来了。'
    if (key === 'rescue')
      word = deps.Frost.summary(s) + (s.frost?.bite ? '值守员把巡诊队的字条折进了袖口。' : '窗上的冰花化成了水。')
    if (key === 'day' || key === 'spot') word = deps.Haven.report(s, p.focus, p.offset).alert
  }
  function reject(error: string) {
    const el = document.querySelector<HTMLElement>('.hv-caption')
    if (!el) return false
    el.classList.add('hv-error')
    el.textContent = error
    return true
  }
  function mount(same: boolean, still: boolean, _tick: VenueClock, send: (cmd: string) => void) {
    pause()
    const container = document.querySelector<HTMLElement>('.hv-world')
    if (!container) return
    const root = container
    const s = state,
      shift = s.havenShift
    if (!shift) return
    const p = shift
    const [base, fx] = root.querySelectorAll('canvas')
    const itemsEl = root.querySelector<HTMLElement>('.hv-items')
    if (!itemsEl) return
    const items = itemsEl
    const headEl = root.querySelector<HTMLElement>('.hv-head')
    if (!headEl) return
    const head = headEl
    const captionEl = root.querySelector<HTMLElement>('.hv-caption')
    if (!captionEl) return
    const caption = captionEl
    const calm = still || matchMedia('(prefers-reduced-motion:reduce)').matches
    const img = CampPixel.image(s.loc),
      controller = new AbortController(),
      opts = { signal: controller.signal }
    let g: Frame,
      front: Pixels,
      size = '',
      frame = 0,
      drag: Drag | null = null,
      ignore = false,
      last = 0
    const began = performance.now()
    const action = same ? motion : 'enter'
    motion = ''
    const draw = (t = performance.now()) =>
      deps.HavenArt.animate(front, g, calm ? 0 : t, calm ? 2000 : t - began, drag)
    const box = () => root.clientWidth + 'x' + root.clientHeight
    function render() {
      const ratio = root.clientWidth / root.clientHeight
      const small = ratio < 1.18
      const h = small ? Math.min(860, Math.max(560, Math.round(340 / ratio))) : 390
      const w = small ? Math.max(320, Math.round(h * ratio)) : Math.round(h * ratio)
      const safe = small ? 68 : Math.max(34, Math.ceil((58 * h) / root.clientHeight))
      const tail = small ? 73 : Math.max(32, Math.ceil((43 * h) / root.clientHeight))
      const targets: Target[] = [],
        markup: string[] = []
      const style = (x: number, y: number, b: number, d: number) =>
        'left:' +
        (100 * (x - b / 2)) / w +
        '%;top:' +
        (100 * (y - d / 2)) / h +
        '%;width:' +
        (100 * b) / w +
        '%;height:' +
        (100 * d) / h +
        '%'
      function write(x: number, y: number, b: number, d: number, text: string | string[], cl = '') {
        if (!text) return
        const lines = Array.isArray(text) ? text : [text]
        markup.push(
          '<span class="hv-words ' +
            cl +
            '" style="' +
            style(x, y, b, d) +
            '">' +
            lines.map((l) => '<i>' + htmlText(String(l)) + '</i>').join('') +
            '</span>'
        )
      }
      function hit(
        id: string,
        x: number,
        y: number,
        b: number,
        d: number,
        go: string,
        label: string,
        opt: Options = {}
      ) {
        const i = targets.length
        const key = go.startsWith('@') ? 'havenview:' + go.slice(1) : 'haven:' + go
        targets.push({ id, x, y, b, d, key, label, ...opt })
        markup.push(
          '<button type="button" class="hv-hit ' +
            (opt.drag && held === opt.drag ? 'hv-selected' : '') +
            '" aria-label="' +
            htmlText(label) +
            '" data-go="' +
            key +
            '" data-obj="' +
            id +
            '" data-hit="' +
            i +
            '" style="' +
            style(x, y, b, d) +
            '"></button>'
        )
      }
      g = {
        s,
        p,
        w,
        h,
        small,
        safe,
        end: h - tail,
        hit,
        write,
        targets,
        held,
        action,
        calm,
        hint: '',
        steam: [],
        twitch: [],
        glass: [],
        flutter: [],
      }
      deps.HavenArt.draw(CampPixel.create(base, 171 + s.loc, w, h), g)
      front = CampPixel.create(fx, 541, w, h)
      const wx = deps.W.weather(s)
      const rescue = deps.Haven.signal(s)
      const name = small ? deps.W.zones[s.loc][0] : deps.W.zones[s.loc][0] + ' · 避寒站'
      const out = p.stage === 'hall' ? 'leave' : 'page:hall'
      const place = small ? '' : wx.sky + ' '
      head.innerHTML =
        '<button class="hv-weather" data-go="havenview:body"><b>' +
        name +
        '　' +
        time.clock(s.t) +
        '</b><span>' +
        place +
        Math.round(wx.temp) +
        '℃ · 体感 ' +
        Math.round(wx.feel) +
        '℃　¥' +
        Math.floor(s.l.cash / 100) +
        '</span></button>' +
        (rescue
          ? '<button class="hv-sos" data-go="haven:rescue:' +
            rescue +
            '">' +
            (rescue === 'clinic' ? '急诊 ¥186 · 105分' : '求助 ¥0 · 120分') +
            '</button>'
          : '') +
        '<button class="hv-out" data-go="haven:' +
        out +
        '">' +
        (p.stage === 'hall' ? '离站' : '站厅') +
        '</button>'
      size = box()
      root.classList.toggle('hv-slim', small)
      const unit = Math.min(root.clientWidth / w, root.clientHeight / h)
      root.style.setProperty(
        '--hv-font',
        Math.max(small ? 13 : 11, Math.min(24, Math.round(unit * (small ? 14 : 10)))) + 'px'
      )
      items.innerHTML = markup.join('')
      caption.classList.remove('hv-error')
      caption.textContent = word || g.hint
      draw()
    }
    const item = (e: Event) =>
      g.targets[
        Number((e.target instanceof Element ? e.target : null)?.closest<HTMLElement>('[data-hit]')?.dataset?.hit)
      ]
    function point(e: PointerEvent) {
      const r = root.getBoundingClientRect()
      return { x: ((e.clientX - r.left) / r.width) * g.w, y: ((e.clientY - r.top) / r.height) * g.h }
    }
    function over(point: Point) {
      return g.targets
        .slice()
        .reverse()
        .find((v) => Math.abs(point.x - v.x) <= v.b / 2 + 2 && Math.abs(point.y - v.y) <= v.d / 2 + 2)
    }
    const dialIndex = (target: Target & { values: readonly number[] }, x: number) => {
      const n = target.values.length
      return Math.max(0, Math.min(n - 1, Math.round(((x - target.x) / target.b + 0.5) * (n - 1))))
    }
    function cancel() {
      if (!drag) return
      const { node, id } = drag
      drag = null
      ignore = true
      if (node.hasPointerCapture(id)) node.releasePointerCapture(id)
      root.classList.remove('hv-moving')
      items.querySelector('.hv-near')?.classList.remove('hv-near')
      caption.textContent = word || g.hint
      draw()
    }
    function down(e: PointerEvent) {
      ignore = false
      const t = item(e)
      if (!t || e.button !== 0 || !e.isPrimary || drag) return
      const pt = point(e),
        node = (e.target instanceof Element ? e.target : null)?.closest<HTMLElement>('[data-hit]')
      if (!node) return
      drag = { node, id: e.pointerId, t, start: pt, ...pt, moved: false }
      node.setPointerCapture(e.pointerId)
      draw()
    }
    function move(e: PointerEvent) {
      if (e.pointerId !== drag?.id) return
      const pt = point(e)
      if (!drag.moved && Math.hypot(pt.x - drag.start.x, pt.y - drag.start.y) < 3) return
      Object.assign(drag, pt, { moved: true })
      const t = drag.t
      const drop = over(pt)
      items.querySelector('.hv-near')?.classList.remove('hv-near')
      if (t.drag || t.values) {
        root.classList.add('hv-moving')
        if (t.values) {
          drag.value = t.values[dialIndex(t, pt.x)]
          caption.textContent = t.format(drag.value)
        } else if (drop && drop !== t) {
          items.querySelector('[data-obj="' + drop.id + '"]')?.classList.add('hv-near')
          caption.textContent = drop.label
        }
      }
      draw()
    }
    function up(e: PointerEvent) {
      if (e.pointerId !== drag?.id) return
      const { t, moved, node, id } = drag,
        pt = point(e)
      const drop = over(pt)
      drag = null
      root.classList.remove('hv-moving')
      items.querySelector('.hv-near')?.classList.remove('hv-near')
      if (node.hasPointerCapture(id)) node.releasePointerCapture(id)
      caption.textContent = word || g.hint
      draw()
      if (!moved) return
      ignore = true
      if (pt.x < 0 || pt.y < 0 || pt.x > g.w || pt.y > g.h) return
      if (t.values && Math.abs(t.y - pt.y) < t.d * 1.6)
        return send('haven:' + t.dial + ':' + t.values[dialIndex(t, pt.x)])
      if (!t.drag) return
      const code = drop?.accept?.[t.drag]
      if (code) send('haven:' + code)
      else reject('没对上，东西还在手边。')
    }
    function click(e: MouseEvent) {
      if (!e.detail || !ignore) return
      ignore = false
      e.preventDefault()
      e.stopPropagation()
    }
    function key(e: KeyboardEvent) {
      if (e.key === 'Escape' && (drag || held)) {
        e.preventDefault()
        e.stopPropagation()
        if (drag) cancel()
        else send('havenview:hold:' + held)
        return
      }
      if (e.repeat && ['Enter', ' '].includes(e.key)) e.preventDefault()
      const t = item(e)
      if (!t?.values || !['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key))
        return
      e.preventDefault()
      const step = ['ArrowLeft', 'ArrowDown'].includes(e.key) ? -1 : 1
      const n = t.values.length
      const i =
        e.key === 'Home'
          ? 0
          : e.key === 'End'
            ? n - 1
            : Math.max(0, Math.min(n - 1, t.values.indexOf(t.value) + step))
      send('haven:' + t.dial + ':' + t.values[i])
    }
    function loop(t: number) {
      if (!root.isConnected) return
      if (!document.hidden && document.hasFocus() && t - last > (t - began < 650 ? 32 : 94)) {
        draw(t)
        last = t
      }
      frame = requestAnimationFrame(loop)
    }
    render()
    if (!calm) frame = requestAnimationFrame(loop)
    if (!img.naturalWidth)
      img.addEventListener(
        'load',
        () => {
          if (root.isConnected && !drag) render()
        },
        { ...opts, once: true }
      )
    const ro = new ResizeObserver(() => {
      if (root.isConnected && box() !== size) {
        cancel()
        render()
      }
    })
    ro.observe(root)
    root.addEventListener('pointerdown', down, opts)
    root.addEventListener('pointermove', move, opts)
    root.addEventListener('pointerup', up, opts)
    root.addEventListener('pointercancel', cancel, opts)
    root.addEventListener('lostpointercapture', cancel, opts)
    root.addEventListener('keydown', key, opts)
    root.addEventListener('click', click, { ...opts, capture: true })
    for (const evt of ['blur', 'pagehide']) window.addEventListener(evt, cancel, opts)
    for (const evt of ['freeze', 'visibilitychange']) document.addEventListener(evt, cancel, opts)
    dispose = () => {
      controller.abort()
      ro.disconnect()
      cancelAnimationFrame(frame)
      drag = null
    }
  }
  return Object.freeze({ view, enter, mount, select, after, pause, reject, confirm: () => null })
}
