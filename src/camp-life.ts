import { CampPixel } from './camp-pixel.ts'
import type { CampApi } from './camp'
import type { CampArtApi, Parked as State } from './camp-art'
import type { Weather } from './climate'
import type { Paint } from './vehicle'
import type { CampCabApi } from './camp-cab'
import type { CampSteerApi } from './camp-steer'
import { canvas } from './room-elements.ts'
type Pose = ReturnType<CampApi['track']>['car']
type Dependencies = {
  Camp: CampApi
  CampArt: CampArtApi
  CampCab: CampCabApi
  CampSteer: CampSteerApi
  W: { weather(s: State): Weather }
  Motorpool: { paintwork(s: State): Paint | null }
}
const clip = (n: number) => Math.max(0, Math.min(1, n))
export function createCampLife(deps: Dependencies) {
  function play(scene: HTMLElement, s: State, tab: string, from: Pose | null, moving: boolean) {
    const screen = canvas(scene, 'canvas')
    const cached = document.createElement('canvas')
    const c = s.campShift
    const exterior = c.stage === 'choose'
    const drive = c.stage === 'drive'
    const windowView = c.stage === 'cabin' && tab === 'glass'
    const q = drive ? deps.Camp.track(s) : null
    const paint = drive ? deps.Motorpool.paintwork(s) : null
    const weather = deps.W.weather(s)
    const surface = CampPixel.create(screen, s.loc + 3)
    const l = deps.Camp.layout(s)
    const bus = l.bays.find((b) => b.type === 'bus')
    const broad = bus && deps.CampArt.bayX(bus.id)
    const image = CampPixel.image(s.loc)
    const before = performance.now()
    let ended = false,
      frame = 0,
      last = -200,
      grip: number | null = null
    const current = (target: Element) => !ended && scene.isConnected && target.isConnected
    function bake() {
      const p = CampPixel.create(cached, (Number(s.seed) | 0) + s.loc * 359)
      if (exterior) deps.CampArt.lot(p, s)
      else if (q) deps.CampSteer.base(p, s, q)
      else deps.CampCab.paint(p, s, c.stage === 'slip' ? 'slip' : tab)
    }
    function draw(now: number) {
      if (!current(screen)) return
      const t = moving ? now / 1000 : 0
      const position = from && moving ? 1 - (1 - clip((now - before) / 184)) ** 2 : 1
      const { ctx, rect, line, halo, ellipse } = surface
      ctx.drawImage(cached, 0, 0)
      if (q && paint) {
        const at =
          from && position < 1
            ? {
                x: from.x + (q.car.x - from.x) * position,
                y: from.y + (q.car.y - from.y) * position,
                a: from.a + (q.car.a - from.a) * position,
              }
            : q.car
        deps.CampSteer.van(surface, q, c, at, paint)
        if (grip != null) deps.CampSteer.rim(surface, grip)
      }
      if (exterior) {
        const roadside = deps.Camp.curb(c.kind)
        if (!roadside && t % 4.9 > 4.7) rect(64, 145, 11, 2, '#ecad67')
        if (broad && !l.gone) {
          for (let j = 0; j < 9; j++) {
            const a = (t * 0.5 + j / 9) % 1
            const x = broad + 26 + (12 + weather.wind) * a + Math.sin(a * 11 + j) * 3
            ellipse(x, 203 - a * 28, 1 + Math.round(a * 6), 1 + Math.round(a * 4), '#dbe6f421')
          }
        }
        if (!roadside) {
          const wave = 2 + Math.sin(t * 3) * 1.4
          for (let i = 0; i < 20; i++)
            rect(
              708 + i,
              101 + Math.round(Math.sin(i * 0.4 + t * 5) * wave * (i / 20)),
              1,
              7 - Math.floor(i / 3),
              i < 7 ? '#efb047' : '#d34f27'
            )
          halo(61, 145, 47, '#ffe19113')
        }
      }
      if ((exterior || drive || windowView) && weather.precip) {
        const h = drive ? 432 : 303
        const n = weather.temp > 1 ? 80 : 160
        for (let i = 0; i < n; i++) {
          const speed = 13 + ((i * 31) % 54)
          const x = ((792 + i * 883 + t * (5 + weather.wind) * ((i % 5) + 1)) % 792) - 12
          const y = (i * 281 + t * speed * (weather.temp > 1 ? 3 : 1)) % h
          if (drive && (x < 180 || x > 583)) continue
          if (windowView && !(c.wiped & (1 << Math.floor(x / 259))) && (s.cabin?.water ?? 0) > 18) continue
          if (weather.temp > 1) line(x, y, x + 1, y + 5, '#cddff944')
          else rect(x, y, i % 4 ? 1 : 2, i % 5 ? 1 : 2, i % 2 ? '#e9f4ff9a' : '#ceddf970')
        }
      }
      if (c.stage === 'cabin' && !windowView) {
        for (let i = 0; i < 4; i++) {
          const n = (t * 0.37 + i * 0.24) % 1
          const x = 676 + i * 4 + Math.sin(t * 1.2 + i) * 4 * n
          ellipse(x, 251 - n * 43, 1 + Math.round(n * 2), 4, '#ffdb9638')
        }
      }
    }
    function tick(now: number) {
      if (!current(screen)) return
      if (document.hidden || scene.closest('[inert]')) return
      if (now - last > (from && now - before < 205 ? 15 : 85)) {
        draw(now)
        last = now
      }
      frame = requestAnimationFrame(tick)
    }
    const start = () => {
      cancelAnimationFrame(frame)
      if (!current(screen)) return
      bake()
      draw(performance.now())
      if (moving && !document.hidden && !scene.closest('[inert]')) frame = requestAnimationFrame(tick)
    }
    const gripChange = (e: Event) => {
      if (!(e instanceof CustomEvent)) return
      const angle: unknown = e.detail
      if (angle !== null && typeof angle !== 'number') return
      grip = angle
      draw(performance.now())
    }
    const ready = () => {
      if (!current(screen)) return
      start()
    }
    start()
    if (!image.complete) image.addEventListener('load', ready, { once: true })
    if (!document.fonts.check('12px "Fusion Pixel SC"'))
      void document.fonts.load('12px "Fusion Pixel SC"').then(ready)
    document.addEventListener('visibilitychange', ready)
    scene.addEventListener('turn', gripChange)
    return () => {
      ended = true
      cancelAnimationFrame(frame)
      document.removeEventListener('visibilitychange', ready)
      image.removeEventListener('load', ready)
      scene.removeEventListener('turn', gripChange)
    }
  }
  return Object.freeze({ play })
}
export type CampLifeApi = ReturnType<typeof createCampLife>
