import { CampPixel, type Pixels } from './camp-pixel.ts'
import { required } from './garage-state.ts'
import type { WorkshopArtApi } from './workshop-art'
import type { MotorpoolApi } from './motorpool'
import type { GarageApi } from './garage'
import type { Box } from './room-elements'
import type { GarageState } from './garage-state'
import type { createPowerBay } from './power-bay'
import type { BayState, WorkOrder, Stage, Site } from './power-bay-order'
import { shops, type PowerStatus } from './vehicle-power.ts'
export type BayApi = ReturnType<typeof createPowerBay>
import type { EnergyState } from './energy'
export type State = GarageState & BayState & EnergyState
export type Quote = NonNullable<ReturnType<BayApi['quote']>>
export type Item = { kind: string; label: string; sub: string; title: string; go: string; reason?: string }
export type Model = {
  s: State
  r?: WorkOrder
  q: Quote | null
  stage: Stage
  own: ReturnType<MotorpoolApi['paintwork']>
  bin: string
  shop: boolean
  level: number
  status: PowerStatus
  notice: string
  spec: string
  rating: string[]
  name: string
  open: boolean
  day: boolean
  weather: { precip: number; temp: number; sky: string }
  loc: string
  plate: string
  items: Item[]
  text?: string[]
  receipt?: string[]
}
export type Slide = { a: number; b: number; max: number; vertical?: boolean }
export type Props = {
  stock?: string
  reason?: string
  slide?: Slide
  handle?: 'tape' | 'ratchet' | 'jack'
  spot?: Site
  mount?: boolean
  press?: number
  dirty?: boolean
  finish?: boolean
  pad?: number
  brush?: boolean
  clip?: number
  row?: number
  bad?: boolean
  plug?: boolean
  gear?: number
  knob?: boolean
  feed?: boolean
}
export type Hit = Box & Props & { go: string; label: string; button?: HTMLButtonElement }
type Point = { x: number; y: number }
export type Drag = Point & {
  item: Hit
  id: number
  start: Point
  wire: string
  stroke: string
  at: number
  feed?: boolean
  minutes: number
  value?: number
  plug?: boolean
  moved?: boolean
  error?: string
  brush?: boolean
  stock?: string
}
type Config = { width: number; height: number; top: number; bottom: number; large: boolean }
type Geometry = {
  tape: Point & { x2: number; length: number; U: number; V: number; cy: number }
  stock: { dropY: number }
  lift: Point & { span: number; ww: number }
  wrench: Point & { d: number; w: number; b: number }
  probe: { base: number; pad: number }
  wire: { rows: Point[][]; start: number; end: number; mid: number; limit: number; tip: Point; columns: number }
  dial: Point & { r: number; meter: Box }
  flow: { y: number; w: number; from: number; to: number }
  vent: Point & { mode: string; k: number }
}
export type Frame = Pixels & {
  m: Model
  scale: number
  f: number
  narrow: boolean
  top: number
  edge: number
  ledge: number
  hits: Hit[]
  hit: (go: string, label: string, x: number, y: number, w: number, h: number, properties?: Props) => void
  tick: number
  g: Partial<Geometry>
  car?: {
    x: number
    base: number
    k: number
    start: number
    end: number
    roof: number
    mid: number
    bottom: number
  }
  man?: Point & { k: number }
  cup?: Point
  form?: Box
  screenWidth: number
  screenHeight: number
}
type Dependencies = {
  WorkshopArt: WorkshopArtApi
  Garage: GarageApi
  CabinAir: { reserve(s: State): number }
  PowerBayTools: { draw(p: Frame): void }
}

export function createPowerBayArt(deps: Dependencies) {
  const A = deps.WorkshopArt
  const ink = '#0b1425',
    black = '#070e1b',
    blue = '#21334b',
    iron = '#4c6380',
    silver = '#99b5c6',
    light = '#def4f0',
    paper = '#ffdf9c',
    white = '#fff0c9',
    gold = '#ffb84e',
    orange = '#d45e28',
    red = '#9a382b',
    mint = '#8ef3cb',
    teal = '#25706f'
  const grain = ['#08132d44', '#ffc48639', '#b7e6fc1a', '#111d324e']
  const accent = ['#a54b36', '#21837c', '#466890', '#b97432']
  const colors = { ink, black, blue, iron, silver, light, paper, white, gold, orange, red, mint, teal, grain }
  function metal(p: Frame, x: number, y: number, w: number, h: number, c: string, d = 3) {
    const { rect, patch } = p
    rect(x - 1, y - 1, w + 2, h + d + 2, ink)
    rect(x, y, w, h + d, '#2d384b')
    rect(x, y, w, h, c)
    rect(x, y, w, 1, '#f9edca8c')
    rect(x, y, 1, h, '#ddebf350')
    rect(x + w - 2, y + 1, 2, h - 1, '#06132969')
    rect(x + 2, y + h - 2, w - 3, 2, '#06142957')
    patch(x, y, w, h, grain, (w * h) / 54, 3)
  }
  function studs(p: Frame, x: number, y: number, w: number, h: number) {
    for (const i of [x + 4, x + w - 5])
      for (const j of [y + 4, y + h - 5]) {
        p.ellipse(i, j, 2, 2, ink)
        p.ellipse(i, j - 1, 1, 1, silver)
        p.rect(i, j - 1, 1, 1, white)
      }
  }
  function tag(p: Frame, x: number, y: number, label: string, tint: string = white, bg: string = ink, scale = 1) {
    let size = Math.round(p.f * scale)
    while (size > 11 && measure(p, label, size) > p.w - 17) size--
    const w = measure(p, label, size) + 10
    const left = Math.max(2, Math.min(p.w - w - 2, x - w / 2))
    p.rect(left, y - size / 2 - 2, w, size + 6, bg)
    p.rect(left, y + size / 2 + 3, w, 1, '#050e21bd')
    p.label(left + w / 2, y + 1, label, size, tint)
  }
  function measure(p: Frame, text: string, size = p.f) {
    p.ctx.font = size + 'px "Fusion Pixel SC", monospace'
    return Math.ceil(p.ctx.measureText(text).width)
  }
  function cable(
    p: Frame,
    x: number,
    y: number,
    x2: number,
    y2: number,
    slack: number,
    c: string = orange,
    width = 5
  ) {
    for (const [k, tone] of [
      [width + 2, ink],
      [width, c],
      [1, '#fff4b865'],
    ] as const) {
      const points = []
      for (let i = 0; i <= 20; i++) {
        const f = i / 20
        points.push(x + (x2 - x) * f, y + (y2 - y) * f + 4 * f * (1 - f) * slack - (k === 1 ? width * 0.33 : 0))
      }
      p.path(points, tone, k)
    }
  }
  function timber(p: Frame, y: number) {
    const { w, h, rect, fade, patch, line } = p
    rect(0, y - 5, w, h - y + 5, black)
    for (let i = 0; y + i * 32 < h; i++) {
      const b = y + i * 32
      fade(0, b, w, 30, ['#aa704a', '#945937', '#935d44'][i % 3], ['#7b483a', '#6d4037', '#623636'][i % 3])
      rect(0, b, w, 1, '#f2c38f')
      rect(0, b + 30, w, 1, '#271f2b')
      for (let j = 0; j < w / 10; j++)
        rect(p.rand(w), b + p.rand(30), 4 + p.rand(27), 1, p.pick(['#ffc08926', '#36192438']))
      patch(0, b, w, 30, grain, w * 0.8, 3)
      for (const x of [10, w - 11]) {
        p.ellipse(x, b + 8, 3, 3, '#2b1722')
        p.ellipse(x, b + 7, 2, 2, '#7e7167')
        line(x - 1, b + 8, x + 1, b + 6, '#190e19')
      }
    }
    fade(0, y, w, h - y, '#09102400', '#111329ab')
    rect(0, y - 4, w, 4, iron)
    rect(0, y - 4, w, 1, silver)
    patch(0, y - 4, w, 4, grain, w * 0.25, 3)
    for (let i = 0; i < 12; i++) line(w * 0.23 + i * 2, y + 5, w * 0.25 + i * 2, y + 18, '#fce2a631')
  }
  function roof(p: Frame) {
    const { w, h, ledge, m, rect, line, path, shape, patch, fade, ellipse, halo } = p
    const { s, day, shop, open, loc } = m
    const floor = ledge - 31
    const x = Math.max(16, w * 0.046),
      r = w * (p.narrow ? 0.92 : 0.72)
    const y = Math.max(23, p.top - 4)
    const wall = m.shop ? accent[Math.max(0, shops.indexOf(s.loc))] : iron
    fade(0, 0, w, h, day ? '#506779' : '#202c42', '#131a2a')
    for (let j = 0; j < floor; j += 10) {
      rect(0, j, w, 1, '#121c31')
      rect(0, j + 1, w, 1, '#fcd6a423')
      for (let c = j % 20 ? 10 : 0; c < w; c += 21) {
        rect(c, j, 1, 10, '#192433')
        rect(c + 1, j + 2, 20, 8, p.pick(['#1a0c1314', '#cf774d1c', '#0b20341f']))
      }
    }
    const width = r - x,
      skyHeight = floor - y
    rect(x - 7, y - 4, width + 14, skyHeight + 6, black)
    p.clip([x, y, r, y, r, floor, x, floor], () => {
      const vw = Math.max(width, skyHeight * 1.95)
      CampPixel.district(p, s, x - (vw - width) / 2, y, vw, skyHeight, day)
      fade(x, y, width, skyHeight, day ? '#b6d2ec25' : '#1c3d6c29', day ? '#9baac048' : '#09163069')
      for (let i = 0; i < 5; i++) {
        const u = x + (width * (i + 1)) / 6
        rect(u, y, 3, skyHeight, '#13233b')
        rect(u + 3, y, 2, skyHeight, '#6b7f90')
      }
      for (const b of [y + skyHeight * 0.42, floor - 17]) {
        rect(x, b, width, 3, blue)
        rect(x, b + 3, width, 1, silver)
      }
      for (let i = 0; i < 47; i++) {
        const u = x + p.rand(width)
        line(u, y, u - 32, floor, '#c8eaff13', 1 + p.rand(5))
      }
      if (!open && shop)
        for (let j = y; j < floor - 5; j += 9) {
          rect(x, j, width, 8, '#17263c98')
          rect(x, j, width, 1, '#96a4bd66')
          rect(x, j + 7, width, 2, '#051124bf')
        }
    })
    for (const u of [x - 8, r]) {
      metal(p, u, y - 10, 11, skyHeight + 14, wall)
      rect(u + 3, y, 2, skyHeight, ink)
      rect(u + 5, y, 2, skyHeight, iron)
      for (let i = 0; i < 7; i++) line(u, floor - 5 - i * 8, u + 9, floor - 14 - i * 8, i % 2 ? gold : ink, 4)
    }
    if (!p.narrow) {
      const u = r + 21
      metal(p, u, y + 7, w - u + 6, floor - y - 10, '#354450')
      for (let c = u + 4; c < w; c += 6) for (let j = y + 10; j < floor; j += 6) rect(c, j, 1, 1, '#091726')
      A.rack(p, u + 4, floor - 4, w - u - 5, s.loc === 6)
      for (let i = 0; i < 8; i++) {
        const xx = u + 15 + i * 19,
          yy = y + 17 + p.rand(10)
        ellipse(xx, yy, 5, 5, ink)
        ellipse(xx, yy, 4, 4, silver)
        ellipse(xx, yy, 2, 2, blue)
        rect(xx - 2, yy + 4, 5, 22, ink)
        rect(xx - 1, yy + 4, 3, 20, i % 2 ? orange : silver)
        rect(xx, yy + 4, 1, 18, light)
        ellipse(xx, yy + 25, 4, 5, ink)
        ellipse(xx, yy + 25, 3, 4, silver)
        rect(xx - 1, yy + 25, 3, 5, ink)
      }
      rect(u + 3, y + 10, w - u, 2, '#dcad76')
      for (const d of [0, 4, 8]) cable(p, w - 30, 3, w - 10, 111 - d, 53 + d, ink, 2)
    }
    const beam = y - 6
    fade(0, -2, w, beam + 2, '#192333', '#101929')
    for (let j = -16; j < w; j += 47) {
      path([j, beam - 15, j + 24, beam, j + 46, beam - 15], '#35445a', 4)
      line(j, beam - 16, j + 24, beam - 1, '#6f7d87')
    }
    metal(p, 0, beam, w, 7, iron)
    rect(0, beam + 3, w, 2, ink)
    for (let j = 12; j < w; j += 83) {
      metal(p, j, beam - 7, 10, 14, '#354257')
      rect(j + 3, beam - 3, 3, 3, silver)
      cable(p, j + 8, beam + 7, j + 83, beam + 7, 6 + p.rand(9), ink, 1)
    }
    fade(0, floor, w, ledge - floor + 3, '#777888', '#252f45')
    for (let j = 0; j < w; j += 64) line(j, floor, j + (j - w / 2) * 0.43, ledge, '#12213b98')
    patch(0, floor, w, ledge - floor, grain, w * 1.3, 3, 1)
    for (const u of [w * 0.09, w * 0.66]) {
      A.lamp(p, u, y + 17, Math.max(11, w * 0.021))
      shape([u - 15, y + 18, u + 15, y + 18, u + 57, floor, u - 58, floor], '#ffce7b0b')
      halo(u, y + 24, 60, day ? '#fbbd6b52' : '#e8902771')
      for (let j = 0; j < 25; j++) rect(u - 20 + p.rand(40), floor + p.rand(23), p.rand(17), 1, '#ffcd7940')
    }
    if (m.stage === 'door' || m.stage === 'sample') {
      const tw = p.narrow ? 166 : 223,
        sx = p.narrow ? w * 0.45 : w * 0.374,
        sy = y + 16
      metal(p, sx - tw / 2, sy - 10, tw, 23, open ? wall : '#33465c')
      studs(p, sx - tw / 2, sy - 10, tw, 23)
      const page = m.bin.startsWith('grid') ? +m.bin.slice(4) : -1
      const name =
        m.bin === 'road'
          ? '工坊  ·  翻到桩位'
          : page >= 0
            ? '桩位 ' + (page + 1) + ' / 4  翻页'
            : shop
              ? (open ? '暖风工坊' : '今日歇工') + '  08—18  ▸'
              : loc + ' · 看网点'
      p.label(sx, sy + 1, name, Math.min(p.f + 2, 16), white)
      const next = m.bin === 'road' ? 'grid0' : page >= 0 && page < 3 ? 'grid' + (page + 1) : 'road'
      p.hit('retrofitview:bin:' + next, '工坊和驻车桩名录 · 翻页', sx, sy, tw, 24)
    }
  }
  function truck(p: Frame, mid: number, base: number, maxWidth: number, maxHeight: number) {
    const rig = p.m.own
    if (!rig) {
      tag(p, mid, base - 40, p.m.s.parking?.hold ? '车辆暂扣' : '空工位')
      return
    }
    const { right: r, height: h } = A.dims(rig)
    const k = Math.max(0.36, Math.min(maxWidth / r, maxHeight / (h + 10)))
    const x = mid - (r * k) / 2,
      y = base
    p.ellipse(mid, y + 2, r * k * 0.53, 9, '#080f26b0')
    const raised = p.m.stage === 'mount'
    if (raised) {
      for (const dx of [x + r * k * 0.37, x + r * k * 0.62]) {
        metal(p, dx - 10, y - 18, 21, 47, orange)
        p.rect(dx - 6, y - 16, 13, 19, '#9fb6c0')
        p.rect(dx - 13, y - 22, 28, 7, ink)
        p.rect(dx - 14, y + 24, 31, 6, iron)
      }
    }
    A.car(p, x - (334 - r) * k * 0.5, y, k, 16, true)
    p.placed(x, y, k, () => {
      const { rect } = p
      const q = p.m.s.retrofit,
        i = q?.installed || {}
      if (i.floor) {
        rect(112, -48, r - 120, 3, '#eaad5a')
        rect(112, -47, r - 120, 1, white)
      }
      if (i.liner) {
        rect(110, -h + 5, 3, h - 56, silver)
        rect(112, -h + 4, r - 118, 2, '#ededc8')
      }
      if (i.seal) {
        rect(r - 8, -h + 7, 3, h - 57, ink)
        rect(r - 6, -h + 7, 1, h - 57, light)
      }
      if (i.pane) {
        rect(44, -101, 38, 26, '#75d6f644')
        rect(42, -103, 41, 2, light)
      }
      if (i.cell) {
        const u = q?.rail === 'tail' ? r - 39 : 113
        metal(p, u, -70, 25, 16, '#286565', 2)
        rect(u + 3, -67, 19, 9, ink)
        for (let j = 0; j < 4; j++) rect(u + 5 + j * 4, -65, 3, 5, j < 4 * p.m.level ? mint : iron)
      }
      if (i.unit || (p.m.s.cabinAir?.fan && p.m.s.cabinAir.fan !== 'none')) {
        metal(p, 121, -h + 14, 16, 13, iron, 2)
        for (let j = 0; j < 4; j++) rect(123, -h + 16 + j * 2, 12, 1, black)
        rect(123, -h + 24, 3, 2, i.unit && q?.mode !== 'off' ? gold : silver)
      }
    })
    const result = {
      x,
      base,
      k,
      start: x + 109 * k,
      end: x + (r - 6) * k,
      roof: y - h * k,
      mid: y - ((h + 45) * k) / 2,
      bottom: y - 45 * k,
    }
    p.car = result
    return result
  }
  function mechanic(p: Frame, x: number, y: number, k: number) {
    const { rect, path, ellipse, shape, line, patch } = p
    p.placed(x, y, k, () => {
      shape([-50, 0, -43, -49, -32, -64, -14, -71, 16, -71, 36, -60, 49, -42, 55, 0], ink)
      shape([-46, 0, -40, -44, -30, -58, -13, -65, 10, -66, 35, -55, 44, -43, 51, 0], '#263d4c')
      shape([-27, -54, -16, -70, 16, -70, 27, -49, 15, -15, -13, -19], '#203046')
      for (const side of [-1, 1]) {
        const u = side * 27
        shape([u - 9, -56, u + 6, -56, u + 8, -5, u - 6, -5], '#2f646b')
        rect(u - 7, -44, 15, 11, '#cc7929')
        rect(u - 7, -40, 15, 4, '#f6d890')
        rect(u - 7, -26, 15, 16, '#18364a')
        rect(u - 7, -26, 15, 2, '#689494')
        rect(u + 1, -22, 3, 3, '#9bafab')
      }
      line(0, -54, 0, 0, ink, 3)
      for (let i = 0; i < 12; i++) rect(i % 2, -50 + i * 4, 2, 2, silver)
      path([-28, -64, -8, -46, 11, -48, 27, -63], ink, 14)
      path([-28, -64, -8, -48, 11, -50, 27, -63], '#974730', 11)
      path([-27, -66, -8, -51, 11, -53, 26, -66], '#f48446', 3)
      rect(7, -52, 9, 26, '#a95535')
      for (let j = 0; j < 4; j++) rect(7, -48 + j * 6, 9, 2, '#602d2e')
      for (const side of [-1, 1]) {
        ellipse(side * 29, -90, 8, 11, ink)
        ellipse(side * 29, -89, 6, 8, '#b46644')
      }
      const head = [
        -32, -108, -26, -126, 13, -127, 30, -113, 29, -83, 20, -68, 8, -62, -13, -62, -25, -71, -32, -88,
      ]
      shape(head, ink)
      shape(
        [-29, -105, -21, -116, 16, -119, 26, -108, 25, -85, 17, -70, 6, -65, -12, -66, -23, -76, -29, -90],
        '#c27a51'
      )
      shape([-28, -101, -13, -112, 7, -111, 19, -102, 17, -87, 7, -82, -13, -86, -20, -78, -27, -89], '#eda665')
      rect(-24, -100, 42, 12, '#ffbe7e')
      rect(-29, -109, 50, 8, '#9c523e')
      rect(-29, -97, 4, 10, '#fff3ac')
      rect(20, -105, 7, 17, '#54403e')
      for (let j = 0; j < 12; j++)
        rect(21 + p.rand(7), -108 + p.rand(21), 2, 4, p.pick(['#29232e', '#705856', '#a28979']))
      for (const u of [-17, 7]) {
        line(u - 8, -101, u + 7, -102, ink, 3)
        rect(u - 10, -98, 21, 14, ink)
        rect(u - 9, -96, 18, 10, '#fec688')
        rect(u - 4, -95, 4, 7, ink)
        rect(u - 4, -95, 2, 2, light)
        rect(u - 9, -97, 17, 2, '#d5ded5')
        line(u + 4, -96, u - 2, -87, '#feefd17c', 2)
      }
      rect(-9, -94, 8, 3, ink)
      rect(15, -96, 12, 3, ink)
      shape([-8, -93, -3, -89, -3, -82, -10, -81, -12, -85], '#d67949')
      path([-10, -88, -12, -84, -9, -83], paper, 2)
      rect(-23, -82, 9, 3, '#e68756')
      rect(5, -82, 10, 3, '#ed9663')
      path([-23, -76, -15, -69, 2, -66, 17, -76], '#54343b', 5)
      path([-17, -78, -8, -80, 0, -80, 10, -75], '#402733', 4)
      line(-9, -75, 1, -75, '#ffdeb4', 2)
      patch(-16, -73, 28, 6, ['#2e2434', '#c58965'], 19)
      shape([-35, -107, -34, -124, -29, -135, -13, -143, 12, -144, 28, -136, 35, -123, 35, -108], ink)
      shape([-32, -111, -31, -125, -25, -135, -12, -140, 12, -141, 25, -134, 32, -121, 31, -111], '#ba4b29')
      shape([-31, -122, -23, -134, -11, -139, 4, -139, 20, -135, 25, -126, 13, -122], '#f28b39')
      for (let j = -26; j < 24; j += 5) line(j, -122, j + 2, -132, '#73333873', 2)
      metal(p, -36, -121, 71, 14, '#db642f')
      rect(-35, -119, 69, 2, '#ffc162')
      for (let j = -34; j < 34; j += 4) rect(j, -116, 1, 8, '#833528')
      metal(p, -14, -120, 21, 12, '#703d30', 1)
      path([-10, -112, -6, -117, -2, -112, 2, -117, 4, -112], paper, 1)
      path([-35, -42, -48, -21, -36, -15, -22, -19], ink, 19)
      path([-35, -42, -46, -21, -34, -15, -22, -19], '#335760', 14)
      rect(-43, -27, 12, 7, '#d5a566')
      ellipse(-26, -18, 11, 9, ink)
      ellipse(-25, -19, 10, 7, '#e6af62')
      for (let i = 0; i < 3; i++) rect(-32, -23 + i * 4, 16, 1, '#904836')
      path([26, -46, 37, -21, 32, -17, 23, -24], ink, 15)
      path([26, -46, 37, -21, 32, -17, 23, -24], '#345562', 11)
      rect(23, -29, 15, 12, '#cb833e')
      rect(24, -30, 14, 4, '#edb968')
      patch(-16, -44, 28, 30, grain, 23)
    })
    p.man = { x, y, k }
  }
  function part(p: Frame, x: number, y: number, k: number, kind: string) {
    const { rect, line, ellipse, path, shape, patch, halo } = p
    p.placed(x, y, k, () => {
      ellipse(0, 19, 37, 5, '#100f21af')
      switch (kind) {
        case 'rocker-night':
        case 'rocker-off':
        case 'rocker-auto': {
          const mode = kind.slice(7),
            active = p.m.s.retrofit?.mode === mode
          metal(p, -30, -23, 60, 41, iron)
          rect(-26, -19, 52, 33, blue)
          rect(-17, -15, 26, 27, ink)
          const y = active ? 0 : -13
          metal(p, -14, y, 20, 12, active ? teal : '#767e89', 1)
          rect(-12, y + 2, 16, 2, active ? mint : silver)
          ellipse(17, -8, 6, 6, ink)
          ellipse(17, -8, 4, 4, active ? (mode === 'off' ? orange : mint) : iron)
          if (active) halo(17, -8, 14, mode === 'off' ? '#ff9a6175' : '#8efdba90')
          studs(p, -30, -23, 60, 41)
          break
        }
        case 'map': {
          for (let i = 0; i < 3; i++) {
            const u = -31 + i * 21,
              b = i % 2 ? -25 : -20
            const f = i % 2 ? 5 : -5
            shape([u, b, u + 21, b + f, u + 21, b + 38 + f, u, b + 38], ink)
            shape(
              [u + 1, b + 2, u + 20, b + f + 2, u + 20, b + 35 + f, u + 1, b + 36],
              i % 2 ? '#b4c7aa' : '#dddab2'
            )
            for (let j = 0; j < 4; j++)
              rect(u + 3, b + 7 + j * 7, 3 + p.rand(12), 4, p.pick([iron, '#be945f', '#86a28d']))
            line(u + 1, b + 28, u + 19, b + 20, light, 2)
          }
          path([-27, 9, -15, 5, -12, -6, 4, -9, 19, 4, 28, -3], blue, 3)
          line(13, -19, 16, 4, ink, 2)
          ellipse(13, -18, 7, 7, red)
          ellipse(11, -20, 3, 2, paper)
          break
        }
        case 'measure':
          ellipse(0, -1, 22, 21, ink)
          ellipse(0, -3, 20, 19, '#e18a25')
          rect(-23, -4, 45, 22, ink)
          rect(-20, -7, 40, 22, '#eb9d29')
          rect(-18, 11, 36, 4, '#a54521')
          ellipse(0, -3, 14, 14, ink)
          ellipse(0, -4, 10, 10, '#574843')
          ellipse(0, -4, 8, 8, '#bb552f')
          p.label(0, -4, '5m', 10, white)
          rect(16, -5, 4, 9, gold)
          rect(-36, 11, 17, 5, paper)
          rect(-38, 7, 3, 10, silver)
          for (let i = -34; i < -19; i += 3) rect(i, 11, 1, 2, ink)
          break
        case 'floor':
        case 'trim':
        case 'pane':
        case 'liner':
          for (let i = 0; i < 3; i++) {
            const c =
              kind === 'pane' ? '#81abbb' : kind === 'liner' ? silver : ['#bd8244', '#dfab68', '#e6bb82'][i]
            const b = 9 - i * 9
            shape([-27, b, -18, b - 15, 33, b - 15, 28, b + 2, 28, b + 7, -27, b + 7], ink)
            shape([-27, b, -18, b - 14, 31, b - 14, 26, b], c)
            rect(-26, b + 1, 53, 5, kind === 'pane' ? blue : '#89553e')
            rect(-26, b + 1, 52, 1, white)
            for (let j = -25; j < 25; j += 3) rect(j, b + 2, 1, 3, '#2519258e')
            patch(-21, b - 8, 44, 7, grain, 19)
          }
          if (kind === 'pane') for (let i = 0; i < 3; i++) line(-11 + i * 4, -10, -2 + i * 4, -22, '#e6ffff9a', 2)
          if (kind === 'trim' || kind === 'liner')
            for (const u of [-18, 12]) path([u + 8, -23, u, -9, u, 14], kind === 'trim' ? red : teal, 5)
          break
        case 'seal':
        case 'charge':
        case 'power':
        case 'cabin':
          for (let j = 0; j < 4; j++) {
            ellipse(-4, 7 - j * 5, 27, 11, ink)
            ellipse(-4, 5 - j * 5, 26, 9, kind === 'seal' ? '#46505c' : '#ca552a')
            ellipse(-4, 4 - j * 5, 24, 8, kind === 'seal' ? '#8b9192' : '#ffa951')
            ellipse(-4, 6 - j * 5, 22, 7, kind === 'seal' ? '#263043' : '#a43a24')
          }
          ellipse(-4, -8, 12, 4, ink)
          path([-23, -2, -29, 16, -14, 20, 12, 16, 23, 7], ink, 5)
          if (kind !== 'seal') {
            path([13, 15, 26, 2, 23, -5], silver, 7)
            path([25, 2, 23, -12], blue, 12)
            path([24, 1, 21, -14], kind === 'cabin' ? teal : gold, 8)
            rect(16, -21, 12, 9, ink)
            for (let j = 0; j < 3; j++) rect(18 + j * 3, -24, 2, 6, white)
          }
          break
        case 'service':
        case 'fan':
          metal(p, -23, -24, 46, 42, kind === 'fan' ? iron : '#cc913c')
          if (kind === 'fan') {
            ellipse(0, -3, 19, 19, ink)
            for (let j = 0; j < 6; j++) {
              const a = (j * Math.PI) / 3
              ellipse(11 * Math.cos(a), -3 + 11 * Math.sin(a), 5, 5, '#7495a0')
            }
            ellipse(0, -3, 6, 6, teal)
            ellipse(0, -4, 3, 3, paper)
          } else {
            rect(-19, -20, 38, 34, ink)
            for (let j = -17; j < 19; j += 5) {
              rect(j, -19, 3, 31, '#e6d0a1')
              rect(j, -19, 1, 30, '#fff6d4')
            }
          }
          break
        case 'heat':
        case 'unit-new':
        case 'unit':
          metal(p, -32, -22, 63, 41, kind === 'unit-new' ? '#ede4bd' : '#b96645')
          metal(p, -17, -29, 29, 5, iron)
          rect(-27, -17, 40, 31, ink)
          for (let i = -14; i < 14; i += 5) {
            rect(-25, i, 36, 2, '#536074')
            rect(-22, i + 2, 31, 1, '#e99234')
          }
          ellipse(21, -10, 6, 6, ink)
          ellipse(21, -11, 4, 4, silver)
          rect(19, 4, 5, 6, mint)
          halo(-7, 2, 20, '#ffa73744')
          break
        case 'cell':
        case 'remount':
          metal(p, -32, -15, 65, 30, '#536883')
          rect(-27, -11, 54, 22, ink)
          for (const u of [-20, 0, 20]) {
            ellipse(u, 0, 7, 8, '#bc8656')
            ellipse(u, -1, 6, 6, ink)
            ellipse(u, 0, 3, 3, '#d6963f')
            ellipse(u, -1, 2, 2, paper)
          }
          studs(p, -32, -15, 65, 30)
          break
        default: {
          const used = kind === 'order-used',
            rent = kind === 'order-rent'
          const c = used ? '#9e765a' : rent ? '#b37729' : '#2a8180'
          metal(p, -31, -16, 63, 33, c)
          for (const u of [-22, 21]) {
            metal(p, u - 4, -26, 10, 8, u > 0 ? red : iron)
            rect(u - 2, -29, 6, 4, silver)
          }
          metal(p, -33, -20, 67, 7, blue)
          path([-10, -19, -10, -27, 10, -27, 10, -19], ink, 5)
          rect(-9, -28, 18, 2, silver)
          for (let j = -26; j < 28; j += 6) rect(j, -9, 3, 22, '#07132143')
          metal(p, -11, -10, 22, 20, blue, 1)
          shape([-1, -8, 5, -8, 1, -2, 6, -2, -3, 9, 0, 2, -6, 2], gold)
          if (used) patch(-27, -10, 50, 20, grain, 72, 3, 2)
        }
      }
    })
  }
  function catalogue(p: Frame, y: number) {
    const { m, w, edge } = p
    const items = m.items,
      n = items.length
    if (!n) return
    const rows = p.narrow && n > 2 ? 2 : 1,
      cols = Math.ceil(n / rows)
    const stride = w / cols,
      dy = (edge - y) / rows
    const k = Math.min(1.65, (dy - p.f * 2.5) / 58, stride / 94)
    for (let j = 0; j < rows; j++) {
      const top = y + dy * j
      const count = Math.min(cols, n - cols * j)
      p.rect(0, top + dy * 0.5, w, dy * 0.1, '#2516265d')
      for (let i = 0; i < count; i++) {
        const item = items[j * cols + i],
          x = w / 2 + (i - (count - 1) / 2) * stride
        const line = top + dy - p.f * 1.5 - 6
        const center = (top + line - p.f * 0.65) / 2
        part(p, x, center + 1, Math.max(0.58, k), item.kind)
        if (item.kind === 'order-rent' || item.kind === 'order-used' || item.kind === 'order-new') {
          const text = item.kind === 'order-used' ? '7.2' : '9.0'
          tag(p, x + 23, center - 18, text + ' kWh', white, blue, 0.78)
        }
        const ww = Math.min(
          stride - 8,
          Math.max(measure(p, item.label) + 16, measure(p, item.sub, p.f - 1) + 12, Math.min(113, stride * 0.79))
        )
        const start = line - p.f * 0.65
        metal(p, x - ww / 2, start, ww, p.f * 2.25 + 4, item.reason ? '#c5b8a0' : '#eed099', 1)
        p.rect(
          x - ww / 2 + 2,
          start + 1,
          3,
          p.f * 2.25 + 2,
          item.reason ? '#5e5860' : item.kind === 'cell' ? teal : '#a7472c'
        )
        p.label(x, line, item.label, p.f, ink)
        p.label(x, line + p.f + 2, item.sub, p.f - 1, item.reason ? '#6a3940' : '#823721')
        p.hit(item.go, item.title, x, top + dy * 0.5, stride - 6, dy - 1, {
          stock: item.kind,
          reason: item.reason,
        })
      }
    }
  }
  function lobby(p: Frame) {
    const { w, m, ledge, narrow, edge, top, rect, line, halo } = p
    const { s } = m
    const avail = ledge - top - 31
    const mid = narrow ? w * 0.399 : w * 0.366,
      base = ledge - 27
    const car = truck(p, mid, base, w * (narrow ? 0.73 : 0.62), avail - 10)
    const manX = w * (narrow ? 0.871 : 0.833),
      manY = ledge - 1
    if (m.open) {
      const k = Math.min(w * (narrow ? 0.00264 : 0.00186), avail / 145, 1.7)
      mechanic(p, manX, manY, k)
      p.hit('retrofitview:chat', '问问师傅', manX, manY - 64 * k, 80 * k, 125 * k)
    } else {
      const u = manX
      metal(p, u - 31, ledge - 110, 64, 102, blue)
      metal(p, u - 25, ledge - 102, 52, 37, '#102e38')
      p.label(u, ledge - 84, '自 助', 14, mint)
      for (let i = 0; i < 3; i++) metal(p, u - 22 + i * 16, ledge - 54, 13, 10, i === 1 ? orange : iron)
      cable(p, u + 26, ledge - 43, u - 25, ledge - 35, 31, ink, 5)
      p.hit('retrofitview:chat', '自助预约须知', u, ledge - 55, 64, 108)
    }
    if (car) {
      const x = Math.max(40, car.x + 31),
        py = base - 9
      part(p, x, py - 7, narrow ? 0.67 : 0.96, 'measure')
      tag(p, x, py + 15, '量厢', ink, gold)
      p.hit('retrofit:pick:measure', '拿卷尺量车', x, py, 72, 57, { stock: 'measure' })
      const label = m.plate + ' · ' + deps.Garage.name(s)
      const cx = mid + 26
      tag(p, cx, base + 10, label, required(m.own).drive === 'electric' ? mint : white)
      p.hit(
        'retrofitview:bin:state',
        '查看随车铭牌与开关',
        cx,
        base - 19,
        Math.min(w * 0.43, car.end - car.start + 30),
        72
      )
    }
    if (m.bin !== 'main') {
      tag(p, manX, ledge - 14, '收货架', ink, paper)
      p.hit('retrofitview:bin:main', '收回样件', manX, ledge - 15, Math.max(76, p.f * 4), 29)
    } else {
      metal(p, manX - 18, ledge - 15, 35, 12, red)
      p.label(manX, ledge - 8, m.open ? '阿岚' : '自助', 10, paper)
    }
    if (!narrow) {
      const x = w * 0.948
      rect(x, ledge - 21, 12, 11, silver)
      rect(x + 1, ledge - 19, 8, 7, blue)
      metal(p, x - 13, ledge - 27, 17, 25, '#9a3a2f')
      rect(x - 11, ledge - 29, 15, 4, light)
      line(x - 10, ledge - 23, x + 1, ledge - 23, ink)
      line(x - 10, ledge - 8, x + 1, ledge - 8, white)
      halo(x, ledge - 17, 25, '#ffae5518')
      p.cup = { x, y: ledge - 26 }
      p.hit('retrofitview:tea', '搪瓷杯', x, ledge - 20, 33, 32)
    }
    if (m.bin === 'state') {
      const v = s.retrofit,
        temperature = Math.round(s.cabinAir?.cell ?? 20)
      const pack = m.status
      const item = pack.pack
        ? pack.live
          ? '电芯 ' + temperature + '℃ · 可用 ' + (deps.CabinAir.reserve(s) / 3600000).toFixed(2) + ' kWh'
          : '租期已过 · 已停供'
        : '电池未装车'
      tag(p, w * 0.41, ledge + 14, item, mint)
      const mode = v?.installed.unit
        ? ['关机', '仅睡时', '昼夜随用'][['off', 'night', 'auto'].indexOf(v.mode)]
        : '未安装'
      tag(
        p,
        w * 0.5,
        ledge + p.f + 22,
        '暖器 ' +
          mode +
          ' · ' +
          (v?.ice ? '格栅结霜' : '格栅无霜') +
          (v?.installed.unit ? ' · 滤芯 ' + Math.ceil((2880 - v.lint) / 28.8) + '%' : ''),
        paper
      )
      catalogue(p, ledge + 2 * p.f + 29)
    } else catalogue(p, ledge + 2)
    if (edge > ledge) rect(0, edge + 3, w, 2, ink)
  }
  function paint(canvas: HTMLCanvasElement, m: Model, config: Config) {
    const { width, height, top, bottom, large } = config
    const scale = Math.max(0.72, Math.min(width / (width < 560 ? 316 : 578), height / 430, 2.55))
    const pixels = CampPixel.create(canvas, 3107 + m.s.loc, Math.round(width / scale), Math.round(height / scale))
    const hits: Hit[] = []
    const p: Frame = {
      ...pixels,
      m,
      scale,
      f: Math.max(12, Math.round((large ? 18 : 15) / scale)),
      narrow: pixels.w < 535,
      top: Math.ceil(top / scale) + 4,
      edge: pixels.h - Math.ceil(bottom / scale) - 4,
      ledge: 0,
      hits,
      hit: (go, label, x, y, w, h, properties = {}) => hits.push({ go, label, x, y, w, h, ...properties }),
      g: {},
      tick: 0,
      screenWidth: width,
      screenHeight: height,
    }
    const lobbyView = ['door', 'sample'].includes(m.stage)
    const rows = lobbyView && p.narrow && m.items.length > 2 ? 2 : 1
    const state = lobbyView && m.bin === 'state'
    const used =
      (state ? 2 * p.f + 29 : 0) +
      Math.min((p.edge - p.top) * 0.52, Math.max(p.f * 2.5 + 53, Math.min(135, p.h * 0.28)) * rows)
    p.ledge = lobbyView ? p.edge - used : p.edge - (p.narrow ? 145 : 103)
    if (m.stage === 'receipt') p.ledge = p.edge - (p.narrow ? 162 : 118)
    if (m.stage === 'slip') p.ledge = Math.max(p.top + 60, p.edge * 0.3)
    roof(p)
    timber(p, p.ledge)
    if (lobbyView) lobby(p)
    else deps.PowerBayTools.draw(p)
    return p
  }
  return Object.freeze({
    paint,
    colors,
    part,
    metal,
    tag,
    cable,
    studs,
    truck,
    timber,
    mechanic,
    measure,
  })
}
export type PowerBayArtApi = ReturnType<typeof createPowerBayArt>
