import type { ForecourtApi } from './forecourt'
import type { EnergyApi } from './energy'
import type { SeedApi } from './state'
import { required } from './garage-state.ts'
import { canvas as findCanvas, element } from './room-elements.ts'
import { ForecourtPixels } from './forecourt-pixels.ts'
import { context2d } from './camp-pixel.ts'
import type { Scene } from './forecourt-room'
import type { ForecourtArtApi } from './forecourt-art'
type Dependencies = {
  Forecourt: ForecourtApi
  ForecourtArt: ForecourtArtApi
  Energy: EnergyApi
  WorldSeed: SeedApi
}
type Point = { x: number; y: number }
type Head = Point & { angle: number }
type Press = {
  pointer: number | 'keyboard'
  y: number
  start: number
  amount: number
  ticks: number
  parts: string[]
  used: number
}
type Drag = Point & {
  id: number
  tap: boolean
  item: HTMLButtonElement
  start: number
  gun: boolean
  swipe?: string
  drive: boolean
  pedal: number
  dial: boolean
  active?: boolean
  ok?: boolean
  turn?: string
  gear?: number
  distance?: number
  copy?: HTMLElement
  over?: HTMLElement | null
}
export type Input = {
  gear(): number
  stroke(v: string): void
  pressure(v: number): void
  credit(v: number): [string, number]
}

export function createForecourtControl(deps: Dependencies) {
  const F = deps.Forecourt,
    A = deps.ForecourtArt
  const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n))
  const paper = (w: number, h: number, draw: (canvas: HTMLCanvasElement) => void) => {
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    draw(c)
    return c
  }
  const sprite = new Map<string, HTMLCanvasElement>()
  function cached(k: string, w: number, h: number, draw: (canvas: HTMLCanvasElement) => void) {
    if (!sprite.has(k)) {
      if (sprite.size >= 60) sprite.delete(required(sprite.keys().next().value))
      sprite.set(k, paper(w, h, draw))
    }
    return required(sprite.get(k))
  }
  function at(root: HTMLElement, node: Element) {
    const a = root.getBoundingClientRect(),
      b = node.getBoundingClientRect()
    return { x: b.x - a.x + b.width / 2, y: b.y - a.y + b.height / 2, w: b.width, h: b.height }
  }
  function suppressTap() {
    const controller = new AbortController()
    const opts = { signal: controller.signal, capture: true }
    const clear = () => {
      controller.abort()
      clearTimeout(timeout)
    }
    const timeout = setTimeout(clear, 1000)
    window.addEventListener(
      'click',
      (e) => {
        if (!e.isTrusted) return
        if (e.detail) {
          e.stopImmediatePropagation()
          e.preventDefault()
        }
        clear()
      },
      opts
    )
    for (const name of ['pointerdown', 'pointercancel', 'keydown']) window.addEventListener(name, clear, opts)
  }
  function send(item: HTMLElement | null, id: string = '') {
    if (!item || !item.isConnected) return
    const old = item.dataset.go
    if (id) item.dataset.go = id
    item.click()
    item.dataset.go = old
  }
  function draw(root: HTMLElement, p: Scene) {
    const { type, style, cab, box, stripe } = p.paint
    const finish = [type, style, cab, box, stripe].join('.')
    for (const c of root.querySelectorAll<HTMLCanvasElement>('canvas[data-paper]')) {
      const part = required(c.dataset.paper)
      if (['landscape', 'rig', 'weather'].includes(part)) continue
      if (part === 'cabinet' || part === 'panel') {
        const key =
          part === 'cabinet'
            ? [part, p.v.ev, p.serial, p.held, ['hang', 'aim'].includes(p.phase), ...p.guns]
            : [part, finish, p.v.ev, ['frozen', 'flap', 'exit'].includes(p.phase)]
        context2d(c).drawImage(
          cached(key.join(':'), c.width, c.height, (img) => A[part](img, p)),
          0,
          0
        )
      } else {
        const waving = !root.classList.contains('fc-do-chat')
        const lane = p.bays[Number(c.dataset.lane)]
        const paint = (canvas: HTMLCanvasElement) => {
          switch (part) {
            case 'clerk':
              return A.clerk(canvas, waving)
            case 'pistol':
              return A.pistol(canvas, required(c.dataset.id))
            case 'bay':
              return A.bay(canvas, lane)
            case 'bundle':
              return A.bundle(canvas, p.picked || 0)
            case 'cart':
              return A.cart(canvas, Number(c.dataset.cart))
            case 'van':
            case 'rear':
              return A[part](canvas, p)
            case 'marker':
            case 'cat':
            case 'chute':
            case 'dial':
              return A[part](canvas)
            default:
              throw new Error('未知补给站图案 ' + part)
          }
        }
        const id = [
          part,
          c.width,
          c.height,
          c.dataset.id,
          c.dataset.cart,
          p.picked,
          p.v.ev,
          c.dataset.lane,
          part === 'van' || part === 'rear' ? finish : '',
          part === 'bay' ? lane.side + lane.ev : part === 'clerk' ? waving : '',
        ].join(':')
        const img = cached(id, c.width, c.height, paint)
        context2d(c).drawImage(img, 0, 0)
      }
    }
  }
  let background: HTMLCanvasElement, skyKey: string
  function backdrop(root: HTMLElement, p: Scene) {
    const c = findCanvas(root, '[data-paper="landscape"]')
    const w = root.clientWidth,
      h = root.clientHeight
    const size = w <= 540 ? 1.16 : Math.max(1.45, w / 842, h / 515)
    c.width = Math.round(w / size)
    c.height = Math.round(h / size)
    const yard = ['entrance', 'yard', 'wrong'].includes(p.phase)
    const seed = Number(root.dataset.seed)
    const night = root.dataset.night === 'true'
    const k = [c.width, c.height, seed, night, yard].join('-')
    if (k !== skyKey) {
      background = paper(c.width, c.height, (s) => ForecourtPixels.landscape(s, seed, night, yard))
      skyKey = k
    }
    context2d(c).drawImage(background, 0, 0)
    const sign = element(root, '.fc-logo')
    const span = Math.min(c.width * 0.42, 176)
    const front = Math.round(c.height * 0.145),
      height = Math.min(38, Math.round(c.height * 0.084))
    Object.assign(sign.style, {
      width: (span / c.width) * 100 + '%',
      height: ((height + 10) / c.height) * 100 + '%',
      top: ((front - 6) / c.height) * 100 + '%',
    })
  }
  function weather(root: HTMLElement, p: Scene, still: boolean) {
    const canvas = findCanvas(root, '[data-paper="weather"]')
    const ctx = context2d(canvas)
    let time = 0,
      frame = 0,
      face: (Point & { w: number }) | undefined,
      step = still ? 0 : performance.now() / 84
    const frost = p.v.temp < 0
    function tick(t: number) {
      if (!canvas.isConnected) return
      if (document.hidden) {
        time = 0
        return
      }
      if (!still) frame = requestAnimationFrame(tick)
      if (time && t - time < 68) return
      if (time) step += Math.min(140, t - time) / 84
      time = t || 1
      const w = canvas.width,
        h = canvas.height
      ctx.clearRect(0, 0, w, h)
      const r = deps.WorldSeed.stream(Number(root.dataset.seed), 'forecourt.weather', Number(root.dataset.loc))
      for (let i = 0; i < (frost ? 136 : 28); i++) {
        const scale = 0.4 + r(19) / 10
        const x = (r(w) + step * scale * 0.7 + 6 * Math.sin(r(21) + step / 11)) % w
        const y = (r(h) + step * scale * 1.3) % (h * 0.86)
        ctx.fillStyle = y > h * 0.52 ? '#d6efff42' : '#e9f5ffad'
        ctx.fillRect(Math.round(x), Math.round(y), scale > 1.84 ? 2 : 1, 1)
      }
      for (let i = 0; i < 23; i++) {
        const x = w * 0.018 + r(6),
          y = h * 0.025 - r(4)
        ctx.fillStyle = i % 3 ? '#c3d9ff1c' : '#bdd4ff13'
        const f = (step / 3 + i) % 24
        ctx.fillRect(Math.round(x + w * 0.07 + f), Math.round(y + 14 - f * 0.64), 3 + f * 0.36, 1 + f * 0.18)
      }
      if (frost && face && !still) {
        const tick = step % 32
        if (tick < 19) {
          const k = face.w / 48
          const x = face.x - 2 * k + tick * k * 1.12
          const y = face.y - 11 * k - tick * k * 0.74
          for (let i = 0; i < 12; i++) {
            const v = 0.36 + 0.08 * tick
            ctx.fillStyle = 'rgba(226,243,255,' + (0.15 * (19 - tick)) / 19 + ')'
            ctx.fillRect(
              Math.round(x + (r(8) - 4) * v),
              Math.round(y + (r(6) - 3) * v),
              Math.ceil(v * 3),
              Math.ceil(v * 2)
            )
          }
        }
      }
      if (still) return
      for (let i = 0; i < 49; i++) {
        const alpha = 0.06 * (Math.sin(i + step * 0.38) + 1)
        ctx.fillStyle = 'rgba(250,209,120,' + alpha + ')'
        ctx.fillRect(r(w), h * 0.53 + r(h * 0.4), 2 + r(9), 1)
      }
    }
    function start() {
      cancelAnimationFrame(frame)
      canvas.width = Math.round(root.clientWidth / 2)
      canvas.height = Math.round(root.clientHeight / 2)
      const keeper = root.querySelector('.fc-keeper')
      if (keeper) {
        const { x, y, w } = at(root, keeper)
        face = { x: x / 2, y: y / 2, w: w / 2 }
      }
      time = 0
      tick(0)
    }
    return { start, stop: () => cancelAnimationFrame(frame) }
  }

  function cable(root: HTMLElement, p: Scene, still: boolean) {
    const rigCanvas = root.querySelector<HTMLCanvasElement>('[data-paper="rig"]')
    if (!rigCanvas) return null
    const canvas = rigCanvas
    const ctx = context2d(canvas)
    const port = element(root, '.fc-portmark')
    const grip = root.querySelector<HTMLElement>('.fc-grip')
    const fixed = ['terminal', 'latch', 'flow', 'trip', 'unlock', 'slip'].includes(p.phase)
    let w: number,
      h: number,
      k: number,
      d: number,
      source: Point,
      socket: ReturnType<typeof at>,
      frame = 0,
      base: string,
      head: Head | undefined,
      rest: Head,
      dragged: boolean
    const nodes: (Point & { X: number; Y: number })[] = []
    let pressure = 0
    const count = 26
    function size() {
      w = root.clientWidth
      h = root.clientHeight
      d = w < 500 ? 1.1 : 1.75
      canvas.width = Math.round(w / d)
      canvas.height = Math.round(h / d)
      k = Math.min(w * (w / h < 0.8 ? 0.0033 : 0.00205), h * 0.0032)
      socket = at(root, port)
      const collar = root.querySelector<HTMLElement>('.fc-collar')
      if (collar) {
        collar.style.left = socket.x + 'px'
        collar.style.top = socket.y + 'px'
        collar.style.width = Math.max(socket.w * 1.42, Math.min(h * 0.16, 106)) + 'px'
      }
      rest = fixed
        ? { x: socket.x, y: socket.y, angle: 0 }
        : {
            x: socket.x + k * 34,
            y: socket.y + k * (w / h < 0.8 ? 8 : 47),
            angle: p.phase === 'aim' ? 0.25 : -0.11,
          }
      reset()
    }
    function anchor(id: string) {
      const holder = root.querySelector('[data-fc-rack="' + id + '"]')
      const a = at(root, required(holder))
      source = { x: a.x, y: a.y + a.h * 0.65 }
      base = id
    }
    function reset() {
      cancelAnimationFrame(frame)
      nodes.length = 0
      dragged = false
      head = undefined
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      root.classList.remove('fc-snap', 'fc-blocked')
      root.querySelectorAll('.fc-empty').forEach((el) => el.classList.remove('fc-empty'))
      if (!p.held) return
      anchor(p.held)
      pose(rest)
      if (grip) {
        Object.assign(grip.style, {
          left: rest.x + k * 64 + 'px',
          top: rest.y + k * 19 + 'px',
          width: Math.max(48, k * 67) + 'px',
          height: Math.max(46, k * 46) + 'px',
        })
      }
    }
    function rope(end: Point) {
      const n = nodes
      if (!n.length) {
        const sag = Math.max(0, 0.86 * h - Math.max(source.y, end.y))
        for (let i = 0; i <= count; i++) {
          const f = i / count
          const x = source.x + (end.x - source.x) * f
          const y = source.y + (end.y - source.y) * f + 4 * f * (1 - f) * (sag + h * 0.105)
          n.push({ x, y, X: x, Y: y })
        }
      }
      n[0] = { ...source, X: source.x, Y: source.y }
      n[count] = { ...end, X: end.x, Y: end.y }
      const chord = Math.hypot(end.x - source.x, end.y - source.y)
      const length = Math.max(chord * 1.04, Math.min(chord + k * 68, w * 0.82)) / count
      const floor = 0.897 * h
      for (let i = 1; i < count; i++) {
        const pt = n[i]
        const dx = clamp((pt.x - pt.X) * 0.76, -22, 22)
        const dy = clamp((pt.y - pt.Y) * 0.76, -22, 22)
        pt.X = pt.x
        pt.Y = pt.y
        const u = i / count
        const x = source.x + u * (end.x - source.x)
        pt.x = clamp(pt.x + dx + 0.035 * (x - pt.x), 3, w - 4)
        pt.y = Math.min(floor, pt.y + dy + 1.04)
      }
      for (let it = 0; it < 14; it++)
        for (let i = 0; i < count; i++) {
          const j = it % 2 ? count - 1 - i : i,
            a = n[j],
            b = n[j + 1]
          const dx = b.x - a.x,
            dy = b.y - a.y
          if (Math.hypot(dx, dy) < length) continue
          const adjust =
            (1 - length / Math.max(0.001, Math.hypot(dx, dy))) * (j === 0 || j === count - 1 ? 1 : 0.5)
          if (j > 0) {
            a.x += dx * adjust
            a.y = Math.min(floor, a.y + dy * adjust)
          }
          if (j < count - 1) {
            b.x -= dx * adjust
            b.y = Math.min(floor, b.y - dy * adjust)
          }
        }
      for (let it = 0; it < 4; it++)
        for (let i = 1; i < count; i++) {
          const e = n[i],
            left = n[i - 1],
            right = n[i + 1]
          e.x += (left.x + right.x - 2 * e.x) * 0.16
          e.y += (left.y + right.y - 2 * e.y) * 0.16
        }
    }
    function paint() {
      if (!head) return
      const { x, y, angle } = head
      const a = Math.cos(angle),
        b = Math.sin(angle)
      const end = { x: x + k * (67 * a - 45 * b), y: y + k * (67 * b + 45 * a) }
      rope(end)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.save()
      ctx.scale(1 / d, 1 / d)
      ctx.imageSmoothingEnabled = false
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      for (const [width, c, offset] of [
        [11, '#07132679', 6],
        [10, '#091221', 0],
        [7, '#354763', -1],
        [5, '#142138', 0],
        [1, '#8193ae', -3],
      ] as const) {
        ctx.beginPath()
        ctx.lineWidth = width * k * 0.9
        ctx.strokeStyle = c
        ctx.moveTo(source.x, source.y)
        for (let i = 1; i < nodes.length - 1; i++) {
          const n = nodes[i],
            next = nodes[i + 1]
          ctx.quadraticCurveTo(n.x, n.y + k * offset, (n.x + next.x) / 2, (n.y + next.y) / 2 + k * offset)
        }
        ctx.lineTo(end.x, end.y + k * offset)
        ctx.stroke()
      }
      ctx.translate(x, y)
      ctx.rotate(angle)
      const pic = cached('gun:' + base + pressure, 136, 95, (c) => A.gun(c, base, true, pressure))
      ctx.drawImage(pic, 0, -30 * k, k * 136, k * 95)
      ctx.restore()
    }
    function pose(to: Head) {
      head = to
      cancelAnimationFrame(frame)
      let left = still ? 0 : dragged ? 13 : 26
      for (let i = 0; i < (still ? 30 : !nodes.length ? 9 : 1); i++) rope({ x: to.x + 67 * k, y: to.y + 45 * k })
      function follow() {
        paint()
        if (left-- > 0) frame = requestAnimationFrame(follow)
      }
      follow()
    }
    function move(id: string, x: number, y: number) {
      if (!dragged) {
        dragged = true
        anchor(id)
        root.querySelector('[data-fc-rack="' + id + '"]')?.classList.add('fc-empty')
      }
      const attach = p.phase !== 'hang'
      const dist = Math.hypot(x - socket.x, y - socket.y)
      const mag = Math.max(30, socket.w * 0.58)
      let near = attach && dist < mag
      const t = clamp((dist - mag) / (145 * k), 0, 1)
      let X = x - 56 * k * t,
        Y = y - 23 * k * t
      if (attach && Math.hypot(X - socket.x, Y - socket.y) < mag * 0.78) near = true
      const hit = near && id !== p.nozzle
      if (near) {
        X = socket.x + (hit ? 13 * k : 0)
        Y = socket.y
      } else if (attach && X < socket.x + 24 * k && Math.abs(Y - socket.y) <= 51 * k) X = socket.x + 24 * k
      root.classList.toggle('fc-snap', near && !hit)
      root.classList.toggle('fc-blocked', hit)
      pose({ x: X, y: Y, angle: near ? (hit ? -0.17 : 0) : clamp((Y - socket.y) / h, -0.46, 0.46) })
      return near
    }
    return {
      size,
      move,
      reset,
      squeeze: (g: number) => {
        pressure = g
        paint()
      },
      stop: () => cancelAnimationFrame(frame),
    }
  }

  function mount(root: HTMLElement, p: Scene, input: Input, still: boolean) {
    const get = (s: string) => root.querySelector<HTMLElement>(s)
    const controller = new AbortController(),
      { signal } = controller
    function bind<K extends keyof HTMLElementEventMap>(
      el: HTMLElement | null,
      ev: K,
      fn: (e: HTMLElementEventMap[K]) => void
    ): void
    function bind(el: Window | Document, ev: string, fn: () => void): void
    function bind(el: EventTarget | null, ev: string, fn: EventListener) {
      el?.addEventListener(ev, fn, { signal })
    }
    root.classList.toggle('fc-wide-right', p.bays[1].side === '右')
    draw(root, p)
    const rig = cable(root, p, still)
    const air = weather(root, p, still)
    const profile = get('.fc-profile')
    const trigger = root.querySelector<HTMLButtonElement>('.fc-trigger')
    let drag: Drag | null,
      press: Press | null,
      frame = 0,
      hidden = false,
      width: number,
      height: number
    function size() {
      if (width === root.clientWidth && height === root.clientHeight) return
      if (press || drag) suspend()
      width = root.clientWidth
      height = root.clientHeight
      backdrop(root, p)
      rig?.size()
      air.start()
    }
    size()
    const observer = new ResizeObserver(size)
    observer.observe(root)
    function display(n: number) {
      const count = get('.fc-count')
      if (!count || p.phase !== 'flow') return
      count.textContent = (n / 1000).toFixed(3) + ' ' + p.v.unit
      element(root, '.fc-spent').textContent = '¥' + (p.swap ? 0 : deps.Energy.priceOf(p.v, n))
      const percent = F.level({ ...p, amount: n }) / p.v.full
      element(root, '.fc-fuel b').textContent = Math.floor(100 * percent) + '%'
      element(root, '.fc-fuel i').style.setProperty('--needle', -126 + percent * 252 + 'deg')
      root.classList.toggle('fc-hot', percent > 0.89 && !p.v.ev)
      if (get('.fc-quota')) {
        const ratio = (n - p.first) / (p.end - p.first)
        element(root, '.fc-track i').style.width = 100 * ratio + '%'
        element(root, '.fc-delivered').textContent = '余 ' + F.volume(p.end - n, p.v)
        element(root, '.fc-loadline').textContent = press
          ? p.v.ev
            ? F.pressure(p, input.gear())
            : percent > 0.89
              ? '快满 · 轻扣'
              : F.pressure(p, input.gear())
          : p.swap
            ? '抵工券'
            : '锁 ¥' + p.cap
      }
    }
    function clear() {
      cancelAnimationFrame(frame)
      drag?.copy?.remove()
      drag?.item.classList.remove('fc-pulling')
      if (press) rig?.squeeze(0)
      drag?.over?.classList.remove('fc-over')
      drag?.item.style.removeProperty('translate')
      drag?.item.style.removeProperty('rotate')
      drag?.item.closest<HTMLElement>('.fc-collar')?.style.removeProperty('--angle')
      if (profile) profile.style.setProperty('--offset', String(p.offset))
      if (drag?.gun) rig?.reset()
      root.classList.remove('fc-squeezing', 'fc-creep', 'fc-perfect', 'fc-soft')
      press = drag = null
      input.stroke('')
      display(p.amount)
    }
    function suspend() {
      if ((press && press.pointer !== 'keyboard') || drag) guardRelease = true
      clear()
    }
    function end() {
      if (!press) return
      if (press.pointer !== 'keyboard') suppressTap()
      const parts = press.parts
      let qty = press.ticks
      if (!parts.length && qty < 6) qty = 25
      if (qty > 0) parts.push(input.gear() + '.' + qty)
      press = null
      cancelAnimationFrame(frame)
      root.classList.remove('fc-squeezing')
      input.stroke(parts.join(','))
      send(trigger)
    }
    function pour() {
      if (!press || p.phase === 'entrance') return
      const gear = input.gear()
      const ms = ((p.v.ev ? 1740 : 1720) * F.limit(p)) / gear
      press.ticks = clamp(Math.floor(((performance.now() - press.start) * 100) / ms), 1, 100 - press.used)
      const r = F.flow({ ...p, amount: press.amount }, gear, press.ticks)
      display(r.amount)
      if (r.trip || r.amount === p.end || press.ticks + press.used >= 100) end()
      else frame = requestAnimationFrame(pour)
    }
    function start(pointer: number | 'keyboard', y: number) {
      if (press || !trigger || trigger.disabled || !input.gear()) return
      press = { pointer, y, start: performance.now(), amount: p.amount, ticks: 0, parts: [], used: 0 }
      rig?.squeeze(input.gear())
      root.classList.add('fc-squeezing')
      root.classList.toggle('fc-soft', input.gear() === 1)
      frame = requestAnimationFrame(pour)
    }
    function adjust(g: number) {
      if (
        !press ||
        p.phase === 'entrance' ||
        p.v.ev ||
        input.gear() === g ||
        g > F.limit(p) ||
        press.parts.length >= 12
      )
        return
      const t = press.ticks
      if (t) {
        const r = F.flow({ ...p, amount: press.amount }, input.gear(), t)
        if (r.trip || r.amount === p.end || press.used + t >= 100) return
        press.parts.push(input.gear() + '.' + t)
        press.used += t
        press.amount = r.amount
      }
      press.start = performance.now()
      press.ticks = 0
      input.pressure(g)
      rig?.squeeze(g)
      root.classList.toggle('fc-soft', g === 1)
      for (const b of root.querySelectorAll<HTMLElement>('.fc-gear'))
        b.setAttribute('aria-pressed', String(b.dataset.go?.endsWith(':' + g)))
    }
    function moveVan(n: number) {
      if (!drag) return
      const x = clamp(Math.round(p.offset + n), -320, 280)
      drag.distance = x - p.offset
      profile?.style.setProperty('--offset', String(x))
      root.classList.add('fc-creep')
      root.classList.toggle('fc-perfect', Math.abs(x) <= 31)
    }
    function creep() {
      if (!drag) return
      const dt = performance.now() - drag.start
      if (dt > 140) {
        drag.active = true
        moveVan(Math.sign(drag.pedal) * (dt - 140) * 0.22)
      }
      frame = requestAnimationFrame(creep)
    }
    function shift(e: PointerEvent) {
      if (press?.pointer === e.pointerId) {
        const dy = e.clientY - press.y
        if (Math.abs(dy) > 16) adjust(dy > 0 ? 1 : 2)
        return
      }
      if (!drag || e.pointerId !== drag.id) return
      const dx = e.clientX - drag.x,
        dy = e.clientY - drag.y
      if (!drag.active && Math.hypot(dx, dy) < 6) return
      drag.active = true
      if (drag.tap) return
      const { item, swipe } = drag
      if (swipe) {
        if (item.closest<HTMLElement>('.fc-collar')) {
          const v = clamp(dx / 43, -1, 1)
          item.closest<HTMLElement>('.fc-collar')?.style.setProperty('--angle', v * 84 + 'deg')
          drag.turn = v < 0 ? 'left' : 'right'
          drag.ok = Math.abs(dx) > 19
          return
        }
        const delta = swipe === 'left' ? -dx : swipe === 'down' ? dy : dx
        const n = clamp(delta, 0, 26)
        item.style.translate = swipe === 'down' ? '0 ' + n + 'px' : (swipe === 'left' ? -n : n) + 'px'
        drag.ok = delta > 14
        return
      }
      if (drag.drive) {
        moveVan((dx * 1000) / root.clientWidth)
        return
      }
      if (drag.pedal) return
      if (drag.dial) {
        drag.gear = clamp(Math.round((input.gear() || 2) + dx / 36), 1, 3)
        element(root, '.fc-rotor i').style.setProperty('--turn', (drag.gear - 2) * 67 + 'deg')
        return
      }
      const type = item.dataset.fcMove
      let over = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-fc-' + type + ']')
      const bounds = root.getBoundingClientRect()
      const x = e.clientX - bounds.left,
        y = e.clientY - bounds.top
      if (drag.gun) {
        const close = required(rig).move(item.dataset.fcRack || p.held, x, y)
        if (type === 'port') over = close ? get('.fc-port') : null
      } else {
        if (!drag.copy) {
          drag.copy = document.createElement('div')
          drag.copy.className = 'fc-copy'
          const src = findCanvas(item, 'canvas')
          const pic = paper(src.width, src.height, (c) => context2d(c).drawImage(src, 0, 0))
          drag.copy.append(pic)
          root.append(drag.copy)
          item.classList.add('fc-pulling')
        }
        const depth = clamp(y / bounds.height, 0.35, 0.87)
        drag.copy.style.left = x + 'px'
        drag.copy.style.top = y + 'px'
        drag.copy.style.transform =
          'translate(-50%,-55%) rotate(' + clamp(dx * 0.04, -20, 20) + 'deg) scale(' + (0.42 + depth) + ')'
        if (!over && y > bounds.height * 0.22 && y < bounds.height * 0.7 && x >= 0 && x <= bounds.width) {
          const idx = clamp(Math.floor((3 * x) / bounds.width), 0, 2)
          over = get('[data-fc-' + type + '="' + idx + '"]')
        }
      }
      drag.over?.classList.remove('fc-over')
      drag.over = over
      over?.classList.add('fc-over')
    }
    let guardRelease = false
    bind(root, 'click', (e) => {
      if (guardRelease && e.isTrusted && e.detail) {
        e.stopPropagation()
        e.preventDefault()
      }
      guardRelease = false
    })
    bind(root, 'pointerdown', (e) => {
      guardRelease = false
      if (!e.isPrimary || e.button !== 0 || drag || press) return
      const item = e.target instanceof Element ? e.target.closest('button') : null
      if (!item || item.disabled) return
      if (item === trigger) {
        item.setPointerCapture(e.pointerId)
        start(e.pointerId, e.clientY)
        return
      }
      const m = item.dataset
      const tap = !m.fcMove && !m.fcSwipe && !item.matches('[data-fc-drive],[data-fc-pedal],[data-fc-dial]')
      if (tap && e.pointerType !== 'touch') return
      item.setPointerCapture(e.pointerId)
      drag = {
        id: e.pointerId,
        tap,
        item,
        x: e.clientX,
        y: e.clientY,
        start: performance.now(),
        gun: ['rack', 'port'].includes(m.fcMove ?? ''),
        swipe: m.fcSwipe,
        drive: item.hasAttribute('data-fc-drive'),
        pedal: Number(m.fcPedal),
        dial: item.hasAttribute('data-fc-dial'),
      }
      if (drag.pedal) frame = requestAnimationFrame(creep)
    })
    bind(root, 'pointermove', shift)
    bind(root, 'pointerup', (e) => {
      if (press?.pointer === e.pointerId) return end()
      if (!drag || drag.id !== e.pointerId) return
      const { item, over, swipe, active, ok, drive, pedal, distance, dial, gear, turn, tap } = drag
      item.classList.remove('fc-pulling')
      clear()
      if (!active && e.pointerType !== 'touch') return
      suppressTap()
      if (!active) return send(item)
      if (tap) return
      if (swipe) {
        if (ok) send(item, turn ? 'forecourt:latch:' + turn : '')
        return
      }
      if (drive || pedal) {
        if (distance) send(item, 'forecourt:roll:' + distance)
        return
      }
      if (dial) {
        if (gear) send(item, 'forecourtview:gear:' + gear)
        return
      }
      if (!over) return
      if (item.dataset.fcMove === 'port')
        send(item, item.dataset.fcRack ? 'forecourt:connect:' + item.dataset.fcRack : 'forecourt:insert')
      else send(over)
    })
    bind(root, 'pointercancel', suspend)
    bind(window, 'blur', suspend)
    bind(window, 'pagehide', suspend)
    bind(document, 'freeze', suspend)
    bind(document, 'visibilitychange', () => {
      suspend()
      if (document.hidden) {
        hidden = true
        air.stop()
      } else if (hidden) {
        hidden = false
        air.start()
      }
    })
    bind(root, 'keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return
      if (e.target === trigger && [' ', 'Enter'].includes(e.key)) {
        e.preventDefault()
        if (!e.repeat) start('keyboard', 0)
        return
      }
      if (press?.pointer === 'keyboard' && ['ArrowDown', 'ArrowUp'].includes(e.key)) {
        e.preventDefault()
        adjust(e.key === 'ArrowDown' ? 1 : 2)
        return
      }
      if (profile && ['ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault()
        send(profile, 'forecourt:roll:' + (e.key === 'ArrowLeft' ? -46 : 46))
        return
      }
      const dir = ['ArrowLeft', 'ArrowUp'].includes(e.key)
        ? -1
        : ['ArrowDown', 'ArrowRight'].includes(e.key)
          ? 1
          : 0
      if (!dir) return
      if (!(e.target instanceof HTMLElement)) return
      if (e.target.matches('.fc-rotor')) {
        e.preventDefault()
        send(e.target, 'forecourtview:gear:' + clamp((input.gear() || 1) + dir, 1, 3))
        return
      }
      const strip = e.target.closest('.fc-knob,.fc-selector,.fc-yard,.fc-cabinet,.fc-sortline,.fc-tickets')
      if (strip && !e.target.matches('input')) {
        const keys = Array.from(strip.querySelectorAll<HTMLElement>('button:enabled'))
        keys[keys.indexOf(e.target) + dir]?.focus()
        e.preventDefault()
      }
    })
    bind(root, 'keyup', (e) => {
      if (press?.pointer === 'keyboard' && [' ', 'Enter'].includes(e.key)) {
        e.preventDefault()
        end()
      }
    })
    const slider = root.querySelector<HTMLInputElement>('.fc-scale input')
    if (slider)
      bind(slider, 'input', () => {
        const v = +slider.value
        const [qty, cap] = input.credit(v)
        element(root, '.fc-count').textContent = qty
        element(root, '.fc-spent').textContent = '¥' + v
        const pay = required(root.querySelector<HTMLButtonElement>('.fc-card'))
        element(pay, 'b').textContent = '¥' + v
        const cash = Number(slider.dataset.cash)
        pay.disabled = v * 100 > cash
        element(root, '.fc-cash').textContent = pay.disabled
          ? '差 ¥' + ((v * 100 - cash) / 100).toFixed(2)
          : '余额 ¥' + (cash / 100).toFixed(2)
        required(root.querySelector<HTMLButtonElement>('.fc-scale button')).disabled = v <= 1
        required(root.querySelector<HTMLButtonElement>('.fc-scale input + button')).disabled = v === cap
      })
    return () => {
      clear()
      controller.abort()
      air.stop()
      observer.disconnect()
      rig?.stop()
    }
  }
  return Object.freeze({ mount })
}
export type ForecourtControlApi = ReturnType<typeof createForecourtControl>
