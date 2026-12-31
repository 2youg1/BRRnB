import { required } from './garage-state.ts'
import type { ChargingApi } from './charging'
import type { Pixels } from './camp-pixel'
import type { MobileApi, MobileShift } from './mobile'
import type { MobileArtApi, Rect } from './mobile-art'
export type ServiceState = Parameters<MobileApi['fixture']>[0] & { mobileShift: MobileShift }
type State = ServiceState
type Dependencies = {
  MobileArt: MobileArtApi
  Mobile: MobileApi
  Moisture: { canCharge(s: State): boolean }
  Charging: ChargingApi
}
type Point = { x: number; y: number }
export type Lead = Point & { color: string; bend?: number }
export type Parts = Point & { index: number }
export type Layers = {
  from: Parts | null
  w: number
  h: number
  px: number
  minutes: number
  hand: Pixels
  layer: Pixels
  objects: Map<string, (p: Pixels, x?: number, y?: number) => void>
  tips: Map<string, { origin: Lead; tip: string; hh: number }>
  track?: Rect
  port?: Point
  bench?: Point & {
    clerkX: number
    split: number
    phoneH: number
    portrait: boolean
    screen: Rect
    component?: { y: number; h: number }
  }
  cabinet?: Point & { bx: number; by: number; bw: number; bh: number; area: Rect }
}

export function createMobileMotion(deps: Dependencies) {
  const A = deps.MobileArt
  const ink = '#0d1624',
    mint = '#81f5ce',
    ice = '#addecf',
    yellow = '#ffc665',
    red = '#eb6937'
  const mix = (a: number, b: number, t: number) => a + (b - a) * t
  const clamp = (v: number) => Math.max(0, Math.min(1, v))
  const smooth = (v: number) => v * v * (3 - 2 * v)
  function hand(p: Pixels, elbow: number[], x: number, y: number, k: number, flip: number, tool: boolean) {
    const [u, v] = elbow
    const length = Math.max(1, Math.hypot(x - u, y - v))
    const size = Math.max(10, Math.round(k * 20))
    const b = size * 0.57
    p.line(u + 2, v + 6, x + 2, y + 6, '#040e1f50', size + 6)
    const nx = -(y - v) / length,
      ny = (x - u) / length
    function point(t: number, d: number): [number, number] {
      return [mix(u, x, t) + nx * d * b, mix(v, y, t) + ny * d * b]
    }
    function seam(t: number, d: number, m: number, g: number, c: string, thick = 1) {
      p.line(...point(t, d), ...point(m, g), c, thick)
    }
    p.shape([...point(0, 1.27), ...point(0, -1.25), ...point(1, -0.85), ...point(1, 0.9)], ink)
    p.shape([...point(0.02, 1.07), ...point(0.02, -1.08), ...point(0.97, -0.75), ...point(0.94, 0.77)], '#285866')
    p.shape([...point(0.06, 0.98), ...point(0.05, 0.46), ...point(0.8, 0.71), ...point(0.71, 0.86)], '#62a19a')
    p.shape(
      [...point(0.07, -0.96), ...point(0.14, -0.48), ...point(0.93, -0.27), ...point(0.83, -0.82)],
      '#193646'
    )
    seam(0.08, 0.91, 0.63, 0.8, ice, 2)
    seam(0.21, 0.97, 0.3, -0.5, ink, 2)
    seam(0.22, 0.97, 0.31, -0.5, '#488383', 1)
    seam(0.58, 0.77, 0.46, -0.29, ink, 1)
    seam(0.57, 0.72, 0.43, 0.25, ice)
    seam(0.65, 0.91, 0.66, -0.94, ink, Math.round(8 * k))
    seam(0.66, 0.83, 0.67, -0.83, '#aa5136', Math.round(5 * k))
    seam(0.62, 0.78, 0.63, -0.81, yellow)
    seam(0.72, 0.82, 0.73, -0.8, ink, 2)
    seam(0.78, 0.8, 0.79, -0.73, ice, 2)
    p.ellipse(x, y, size * 0.59, size * 0.49, ink)
    p.ellipse(x, y - 1, size * 0.49, size * 0.416, '#58898e')
    p.ellipse(x, y - 3, size * 0.39, size * 0.3, ice)
    for (let i = 0; i < 3; i++) {
      const xx = x + flip * (i - 1) * size * 0.32,
        yy = y + size * (0.24 - 0.056 * i)
      p.line(xx, yy, xx + flip * 1, yy + size * 0.28, ink, Math.round(size * 0.32))
      p.line(xx, yy, xx + flip, yy + size * 0.21, '#91b8af', Math.max(2, Math.round(size * 0.22)))
      p.line(xx - 1, yy - 2, xx, yy + 1, '#d6ead8', 2)
    }
    if (tool) {
      const dx = x - size * 0.68,
        dy = y + size * 0.55
      p.line(x + size * 0.5, y - size * 0.76, dx, dy, ink, 6)
      p.line(x + size * 0.5, y - size * 0.76, dx, dy, red, 3)
      p.line(x + size * 0.5, y - size * 0.76, x + size * 0.32, y - size * 0.58, yellow, 3)
      p.line(dx, dy, dx - 4, dy + 5, ice, 2)
      p.line(dx, dy, dx - 4, dy + 5, '#eee7c9')
    }
    p.ellipse(x - flip * size * 0.47, y + 1, size * 0.24, size * 0.27, ink)
    p.ellipse(x - flip * size * 0.47, y, size * 0.179, size * 0.185, '#aad2c5')
  }
  function back(p: Pixels, cx: number, cy: number, h: number) {
    const w = h * 0.56
    const x = cx - w / 2,
      y = cy - h / 2
    p.rect(x + 4, y + 7, w, h, '#0214224a')
    A.plate(p, x, y, w, h, '#467181', '#1c374c', '#89c7cf')
    A.plate(p, x + 4, y + 5, w * 0.32, w * 0.32, '#1d2f49', '#263f50')
    const q = x + 4 + w * 0.159,
      dy = y + 5 + w * 0.159
    p.ellipse(q, dy, Math.max(3, w * 0.13), Math.max(3, w * 0.13), ink)
    p.ellipse(q, dy, w * 0.083, w * 0.083, '#265582')
    p.rect(q - 2, dy - 2, 2, 2, ice)
    p.rect(x + w * 0.48, y + 8, w * 0.11, 3, '#ffe8ae')
    p.line(x + w * 0.085, y + h - 11, x + w * 0.91, y + h - 11, '#a2d4c88e')
    p.line(x + w * 0.085, y + h - 8, x + w * 0.73, y + h - 8, '#a2d4c868')
    p.path(
      [x + 6, y + h * 0.54, x + w * 0.32, y + h * 0.59, x + w * 0.43, y + h * 0.53, x + w * 0.8, y + h * 0.55],
      '#b2e3e438'
    )
  }
  function work(p: Pixels, fx: Layers, s: State, action: string, t: number) {
    const { clerkX, split, phoneH: H, x, y, portrait, screen } = required(fx.bench)
    const stage = s.mobileShift.phase
    const width = H * 0.58
    const size = Math.min(1.45, H / 109)
    const active = !['intake', 'done'].includes(stage)
    const span = Math.min(split * 0.87, p.w * 0.47) * 0.297
    const startA = [clerkX - span, split - size * 13]
    const startB = [clerkX + span, split - size * 14]
    const reading = stage === 'read'
    const readingBack = stage === 'done' && t < 1
    if (!active && !readingBack) return
    const moving = action === 'sign'
    const armY = y - H * (portrait ? 0.43 : 0.28)
    const arc = Math.sin(t * Math.PI)
    const k = stage === 'bench' || stage === 'read' ? 0 : 1
    let leftX = x - width * 0.63,
      leftY = armY
    let rightX = x + width * (portrait ? 0.62 : 0.78),
      rightY = armY + size * 5
    let useTool = k > 0
    if (action === 'hand' && t < 1) {
      leftX = mix(startA[0], leftX, t)
      leftY = mix(split, armY, t)
      rightX = mix(startB[0], rightX, t)
      rightY = mix(split, armY, t)
    }
    if (stage === 'open' || stage === 'fit' || stage === 'verify' || readingBack) {
      const coverX = x + H * (portrait ? 0.58 : 0.632)
      const coverY = y + H * 0.078
      const pos = moving ? t : readingBack ? 1 - clamp(t * 1.62) : 1
      if (!readingBack || t < 0.59) {
        const cx = mix(x, coverX, pos),
          cy = mix(y, coverY, pos) - Math.sin(pos * Math.PI) * H * 0.12
        back(p, cx, cy, H * 0.924)
        if ((moving && t < 1) || readingBack) {
          rightX = cx + width * 0.16
          rightY = cy - H * 0.326
          useTool = false
        }
      }
      if (stage === 'verify' && action === 'part' && t < 1) {
        const fx0 = fx.from
        const f = deps.Mobile.fixture(s)
        const cx = mix(fx0?.x ?? x - width, x, t)
        const cy = mix(fx0?.y ?? y, required(fx.bench?.component).y, t) - arc * H * 0.133
        A.cell(
          p,
          cx,
          cy,
          width * 0.57,
          mix(H * 0.49, required(fx.bench?.component).h, t),
          f.side,
          true,
          s.mobileShift.plan === 'port'
        )
        leftX = cx - width * 0.19
        leftY = cy - H * 0.26
      }
      if (stage === 'fit' && action === 'recover' && t < 0.68) {
        const u = t / 0.68
        const cx = mix(x, p.w * 0.77, u)
        const cy = mix(required(fx.bench?.component).y, y, u) - Math.sin(u * Math.PI) * H * 0.16
        A.cell(
          p,
          cx,
          cy,
          width * 0.55,
          mix(required(fx.bench?.component).h, H * 0.13, u),
          deps.Mobile.fixture(s).side,
          false,
          s.mobileShift.plan === 'port'
        )
        rightX = cx + width * 0.22
        rightY = cy - H * 0.21
        useTool = false
      }
    }
    if (reading || readingBack) {
      const a = screen[0] + screen[2] * (portrait ? 0.619 : 0.81),
        b = screen[1] + screen[3] - 2
      const dy = y + H * 0.489
      if (reading || t < 0.4) {
        A.wire(p, a, b, x, dy + 7, '#af5b43', 3, 7)
        A.tip(p, x, dy + 5, 12, 17, '圆口')
        A.bulb(p, x + width * 0.22, dy - 1, deps.Moisture.canCharge(s) ? mint : red, 5)
        if (t < 1) p.halo(x, dy, 19, mint + '88')
      }
      if (reading) {
        leftX = x - width * 0.68
        rightX = x + width * (portrait ? 0.53 : 0.74)
        rightY = armY - 7
      } else {
        leftX = mix(leftX, startA[0], t)
        leftY = mix(leftY, startA[1], t)
        rightX = mix(rightX, startB[0], t)
        rightY = mix(rightY, startB[1], t)
        useTool = false
      }
    }
    if (useTool) {
      rightX -= arc * 7
      rightY += arc * 9
    }
    hand(p, startA, leftX, leftY, size, -1, false)
    hand(p, startB, rightX, rightY, size, 1, useTool)
  }
  function current(p: Pixels, fx: Layers, s: State, action: string, t: number) {
    const c = required(fx.cabinet)
    const { x, y, bx, by, bw, bh, area } = c
    const phase = s.mobileShift.phase
    const i = action === 'pull' ? (fx.from?.index ?? -1) : s.mobileShift.slot
    const w = area[2] / 6
    if (phase === 'timing' || phase === 'offer' || (phase === 'done' && deps.Charging.connected(s))) {
      const on = phase === 'offer' ? yellow : mint
      A.bulb(p, x + 10, y - 4, on, 5)
      p.halo(x + 10, y - 4, 12 + Math.sin(Math.PI * t) * 8, on + '5d')
      if (phase === 'timing') {
        p.line(x + 6, y - 3, x + 8, y - 6, on)
        p.line(x + 8, y - 6, x + 7, y - 6, on)
      }
    }
    if (t < 1 && i >= 0 && (action === 'pull' || action === 'seat' || action === 'slot')) {
      const x0 = area[0] + w * (i + 0.5)
      const y0 = area[1] + area[3] * 0.55
      if (action === 'pull' || action === 'slot') {
        const d = action === 'pull' ? t : 1 - t
        const dx = mix(x0, bx, d)
        const dy = mix(y0, by, d) + Math.sin(Math.PI * t) * 14
        A.bank(p, dx, dy, bw, bh)
      }
      if (action === 'seat') {
        const good = t > 0.28
        A.bulb(p, x0 - w * 0.149, area[1] + 5, good ? mint : yellow, Math.round(w * 0.33))
        p.halo(x0, area[1] + 6, w * 0.82, good ? mint + '92' : yellow + '76')
      }
    }
  }
  function render(fx: Layers, s: State, action: string, still: boolean) {
    const stage = s.mobileShift.phase
    const length =
      still || !action
        ? 0
        : {
            sign: 790,
            part: 625,
            hand: 400,
            probe: stage === 'done' ? 730 : 325,
            recover: 485,
            wire: 315,
            slot: 334,
            pull: 371,
            seat: 520,
            pay: 396,
          }[action] || 0
    const p = fx.layer
    let running = 0,
      picked = ''
    const start = performance.now()
    function frame(t: number) {
      p.ctx.clearRect(0, 0, p.w, p.h)
      for (const [key, draw] of fx.objects) {
        if (
          key === picked ||
          (t < 1 && ((action === 'pull' && key === 'bank') || (action === 'part' && key === 'installed')))
        )
          continue
        draw(p)
      }
      if (fx.bench) work(p, fx, s, action, t)
      else if (fx.cabinet) current(p, fx, s, action, t)
    }
    function move(now: number) {
      if (!p.ctx.canvas.isConnected) return
      const t = clamp((now - start) / length)
      frame(smooth(Math.round(t * 18) / 18))
      running = t < 1 ? requestAnimationFrame(move) : 0
    }
    frame(length ? 0 : 1)
    if (length) running = requestAnimationFrame(move)
    return (hold = '') => {
      if (!running && hold === picked) return
      picked = hold
      cancelAnimationFrame(running)
      running = 0
      frame(1)
    }
  }
  function thumb(fx: Layers, ratio: number) {
    const p = fx.hand
    const [lx, ly, ww, hh] = required(fx.track)
    const x = lx + 18 + ratio * (ww - 36)
    p.ctx.clearRect(0, 0, fx.w, fx.h)
    p.rect(lx + 7, ly + hh * 0.29, x - lx - 7, 6, mint)
    A.plate(p, x - 14, ly - 4, 28, hh + 1, '#ffb257', '#c4472d', '#ffefb4')
    for (let i = 0; i < 3; i++) p.rect(x - 6 + i * 5, ly + 3, 2, hh * 0.61, '#843223')
  }
  function push(fx: Layers, s: State, i: number, delta: number, sign: number, latched: boolean) {
    const p = fx.hand
    const { area } = required(fx.cabinet)
    const slot = deps.Mobile.rack(s)[i]
    const [left, top, width, h] = area
    const w = width / 6
    const x = left + w * i
    const cx = x + w * 0.5
    const start = sign < 0 ? 0.71 : 0.603
    const free = slot.kind === 'out' || slot.kind === 'half'
    const step =
      (free ? Math.min(Math.max(-0.134, delta), sign < 0 ? 0.215 : 0.39) : Math.atan(delta * 4) * 0.034) *
      h *
      sign
    if (free || !['empty', 'jam'].includes(slot.kind)) {
      A.bay(p, [x, top, w, h], 'empty')
      A.bank(p, cx - 1, top + start * h + step, w * 0.8, h * 0.78, slot.kind === 'low' ? 1 : 4, true)
    }
    const color = free ? (latched ? mint : yellow) : red
    A.bulb(p, cx - w * 0.18, top + 5, color, Math.round(w * 0.36))
    p.halo(cx, top + h * 0.23, w * 0.7, color + '45')
    return step
  }
  function carry(fx: Layers, id: string, x: number, y: number, target: string | undefined) {
    const p = fx.hand
    const wire = fx.tips.get(id)
    if (wire) {
      const { origin, tip } = wire
      const hh = target === 'phone' ? Math.min(21, wire.hh) : wire.hh
      if (target === 'phone') {
        x = required(fx.port).x
        y = required(fx.port).y + hh * 0.29
      }
      const length = Math.hypot(origin.x - x, origin.y - y)
      const bend = target === 'phone' ? 6 : Math.min(34, 6 + length * 0.093)
      A.wire(p, origin.x, origin.y, x, y + hh * 0.36, origin.color, 3, bend)
      if (target) p.halo(x, y - hh * 0.36, 19, tip === '圆口' ? mint + '96' : red + '77')
      A.tip(p, x, y, Math.max(12, hh * 0.67), hh, tip)
    } else {
      fx.objects.get(id)?.(p, x, y)
      if (id === 'pen' && target) {
        const w = fx.w * 0.154
        p.path(
          [
            x - w * 0.42,
            y + w * 0.24,
            x - w * 0.29,
            y + w * 0.13,
            x - w * 0.27,
            y + w * 0.23,
            x - w * 0.11,
            y + w * 0.194,
          ],
          '#923829',
          2
        )
      }
    }
  }
  return Object.freeze({ render, thumb, push, carry })
}
export type MobileMotionApi = ReturnType<typeof createMobileMotion>
