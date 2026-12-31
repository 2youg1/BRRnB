import { CampPixel, type Pixels } from './camp-pixel.ts'
import { required } from './garage-state.ts'
import type { WorkshopApi } from './workshop'
import type { WorkshopArtApi } from './workshop-art'
import { assertRule } from './rejection.ts'
import { clock } from './calendar.ts'
import type { WorkshopShift } from './workshop'
import type { GarageState } from './garage-state'
type Dependencies = {
  Workshop: WorkshopApi
  WorkshopArt: WorkshopArtApi
  W: { zones: readonly (readonly [string, ...unknown[]])[] }
}
export type State = Parameters<WorkshopApi['open']>[0] & Omit<GarageState, 'workshopShift'>
export type Ticket = NonNullable<ReturnType<WorkshopApi['ticket']>>
export type Progress = NonNullable<ReturnType<WorkshopApi['replay']>>
export type Order = ReturnType<WorkshopApi['order']>
type Shift = WorkshopShift & {
  phase?: Extract<WorkshopShift, { phase: string }>['phase']
  steps?: [string, string][]
}
export type End = { title: string; text: string; skin: number; road: boolean }
export type Weather = { precip: number; temp: number; sky: string }
export type Desk = {
  s: State
  own: ReturnType<WorkshopArtApi['fleet']>
  p?: Shift
  q?: Ticket | null
  u?: Progress | null
  road: boolean
  order: Order | null
  incident?: ReturnType<WorkshopApi['roadside']> | null
  call?: {
    trade: string
    start: string
    tool: string
    inspect: string
    quote: string
    work: string[]
    fixed: string
    verify: string
    checked: string
    reading: string
  } | null
  chosen?: Ticket | null
  active: boolean
  shop: ReturnType<WorkshopApi['garage']>
  harbor: boolean
  brass: boolean
  bills: ReturnType<WorkshopApi['receipts']>
  weather: Weather
  final: End | null
  kit: boolean
  tool: string
  topic: string
  last: string | null
}
export type Model = Desk & { text: string; name: string }
type Opt = {
  ticket?: string
  object?: boolean
  selected?: boolean
  pick?: string
  source?: string
  part?: number
  notch?: number
}
export type Hit = Opt & {
  go: string
  label: string
  x: number
  y: number
  w: number
  h: number
  button?: HTMLButtonElement
}
type Point = { x: number; y: number }
export type Frame = Pixels & {
  m: Model
  small: boolean
  top: number
  edge: number
  ledge: number
  floor: number
  hits: Hit[]
  hit: (go: string, label: string, x: number, y: number, b: number, d: number, opt?: Opt) => void
  arm?: Point & { side: number; k: number; kind: 'driver' | 'socket' | 'spanner' }
  spin?: Point & { r: number }
  steam?: Point
  figure?: Point & { size: number }
  bead?: Point & { d: number }
}
type Live = Frame & { m: Model & { q: Ticket; u: Progress } }
type Rack = { name: string; go: string; paint: (x: number, y: number, k: number) => void; opt?: Opt }

export function createWorkshopBay(deps: Dependencies) {
  const A = deps.WorkshopArt,
    M = deps.Workshop
  const tools: Record<string, string> = M.tools
  const {
    ink,
    shadow,
    steel,
    ice,
    sun,
    gold,
    fire,
    mint,
    white,
    grime,
    bright,
    sheet,
    bolt,
    tag,
    wire,
    lamp,
    hoist,
    tread,
    car,
    rear,
    worktop,
    keys,
    slip,
    tool,
  } = A
  function focus(p: Frame, x: number, y: number, r = 13, c: string = sun) {
    const { path } = p
    for (const i of [-1, 1])
      for (const j of [-1, 1]) {
        const u = x + i * r,
          v = y + j * r
        path([u - i * 6, v + 1, u, v + 1, u, v - j * 6 + 1], ink, 2)
        path([u - i * 6, v, u, v, u, v - j * 6], c)
      }
  }
  function target(
    p: Frame,
    a: string,
    i: number | null,
    label: string,
    x: number,
    y: number,
    w: number,
    h: number,
    extra: Opt = {}
  ) {
    const b = i === null ? '' : ':' + i
    p.hit(a + b, label, x, y, w, h, { object: true, ...extra })
    if (p.m.u?.mark?.[0] === a && p.m.u.mark[1] === i) {
      const { ellipse, line } = p
      const r = Math.min(w, h) / 2
      focus(p, x, y, r, white)
      ellipse(x + r - 1, y - r, 7, 7, white)
      line(x + r - 4, y - r, x + r + 2, y - r, ink, 2)
      line(x + r - 1, y - r - 3, x + r - 1, y - r + 3, ink, 2)
    }
  }
  function foreman(p: Frame, x: number, y: number, size: number) {
    p.halo(x, y - size * 0.7, size * 0.92, '#e9954321')
    const base = y - size * 0.083
    const x0 = x - size * 0.5,
      x1 = x + size * 0.5
    p.figure = { x: x0, y: base - size * 0.96, size }
    const { shape, line, patch } = p
    shape(
      [
        x0 + size * 0.15,
        base - size * 0.19,
        x0 - size * 0.048,
        y,
        x1 + size * 0.05,
        y,
        x1 - size * 0.025,
        base - size * 0.16,
        x1 - size * 0.17,
        base - size * 0.24,
      ],
      ink
    )
    shape(
      [
        x0 + size * 0.14,
        base - size * 0.17,
        x0 - size * 0.026,
        y,
        x1 + size * 0.04,
        y,
        x1 - size * 0.03,
        base - size * 0.12,
        x1 - size * 0.16,
        base - size * 0.215,
      ],
      '#202539'
    )
    line(x0 + size * 0.15, base - size * 0.18, x0 - size * 0.03, y, '#485164', (size / 38) | 0)
    line(x1 - size * 0.07, base - size * 0.17, x1 + size * 0.03, y, '#384763', (size / 42) | 0)
    line(x - size * 0.087, base, x - size * 0.096, y, '#bb8955', 2)
    line(x1 - size * 0.116, base - 2, x1 - size * 0.107, y, '#10192c', 3)
    patch(x0, base, size, y - base, ['#819ac333', '#05081545'], size / 4, 4, 2)
  }
  function compressor(p: Frame, x: number, y: number) {
    const { ellipse, rect, patch, line } = p
    ellipse(x, y, 33, 4, '#0b162ac4')
    for (const i of [-1, 1]) ellipse(x + i * 19, y - 4, 5, 5, ink)
    ellipse(x, y - 16, 33, 13, '#6a332b')
    rect(x - 24, y - 28, 47, 24, '#b35134')
    rect(x - 28, y - 24, 56, 16, '#b95433')
    rect(x - 24, y - 25, 45, 3, '#db8752')
    patch(x - 23, y - 22, 45, 15, grime, 50)
    sheet(p, x - 18, y - 43, 29, 14, '#48566b')
    for (let j = 0; j < 7; j++) rect(x + j * 3 - 15, y - 41, 2, 11, ink)
    ellipse(x + 18, y - 39, 9, 9, ink)
    ellipse(x + 18, y - 39, 7, 7, '#dbcda9')
    line(x + 18, y - 39, x + (p.m.topic === 'pump' ? 22 : 15), y - 43, fire, 2)
    wire(p, [
      x - 16,
      y - 36,
      x - 34,
      y - 39,
      x - 38,
      y - 29,
      x - 39,
      y - 9,
      x - 34,
      y + 4,
      x - 12,
      y + 9,
      x + 21,
      y + 11,
      x + 27,
      y + 6,
    ])
    p.hit('@pump', '脚踏气泵', x, y - 20, 61, 47)
  }
  function bucket(p: Frame, x: number, y: number) {
    const { ellipse, rect, line, shape } = p
    ellipse(x, y, 21, 4, '#141c30ab')
    shape([x - 15, y - 30, x + 15, y - 30, x + 11, y, x - 11, y], '#792933')
    shape([x - 13, y - 29, x + 12, y - 29, x + 9, y - 2, x - 10, y - 1], '#c6432e')
    rect(x - 9, y - 25, 3, 21, '#ff8b4c')
    rect(x - 12, y - 12, 23, 2, '#7d332a')
    ellipse(x, y - 30, 16, 4, '#f47649')
    ellipse(x, y - 30, 13, 3, '#411e2b')
    line(x - 14, y - 25, x - 7, y - 42, steel)
    line(x - 7, y - 42, x + 9, y - 42, ice)
    line(x + 9, y - 42, x + 14, y - 25, steel)
    p.hit('@bucket', '晃晃红桶', x, y - 19, 34, 41)
  }
  function chess(p: Frame, x: number, y: number) {
    sheet(p, x - 23, y - 13, 46, 27, '#ba8151')
    for (let i = 0; i < 5; i++) p.rect(x - 20, y - 10 + i * 5, 41, 1, '#6d3929')
    for (let i = 0; i < 9; i++) p.rect(x - 20 + i * 5, y - 10, 1, 21, '#6d3929')
    for (let i = 0; i < 3; i++) p.ellipse(x - 10 + i * 10, y - 5, 4, 3, i === 1 ? fire : '#d0b679')
    p.ellipse(x + (p.m.topic === 'chess' ? -10 : 5), y + 5, 4, 3, p.m.brass ? sun : ink)
    p.hit('@chess', '碰碰棋子', x, y, 48, 34)
  }
  function lobby(p: Frame) {
    const { m, w, ledge: y, floor, hit, rect, label, ellipse, patch, small } = p
    const { s, harbor, shop, active, bills, chosen, final } = m
    const bayW = Math.min(w * (small ? 0.84 : 0.61), 490)
    const x = small ? w * 0.45 : w * 0.356,
      scale = bayW / 385
    const carY = small ? floor + 13 : y - 22
    const face = small ? Math.min(168, w * 0.51) : Math.min(221, y - 26, w * 0.31)
    const cx = small ? w - face * 0.39 : w * 0.797
    lamp(p, x, small ? 67 : 62, 17)
    if (!small) lamp(p, cx - 90, 49, 14)
    const skin =
      m.q?.skin ??
      final?.skin ??
      chosen?.skin ??
      (m.own || harbor
        ? 16
        : (M.ids.map((id) => required(M.ticket(s, id))).find((q) => !bills.some((r) => r.id === q.stamp))?.skin ??
          16))
    const raised = m.topic === 'lift' ? 24 : 0
    if (!m.road) {
      hoist(p, x - bayW * 0.42, carY - 9, raised, harbor ? '#15636a' : '#943b36')
      hoist(p, x + bayW * 0.42, carY - 9, raised, harbor ? '#15636a' : '#943b36')
    }
    ellipse(x, carY, bayW * 0.46, 11, '#0d1326b5')
    if (skin !== 16 || m.own) car(p, x - 167 * scale, carY - 4 - raised, scale, skin, true)
    const ours = skin === 16 && m.own
    const client =
      m.q?.guest ||
      chosen?.guest ||
      M.ids.map((id) => required(M.ticket(s, id))).find((v) => v.skin === skin)?.guest

    if (!m.road) {
      hit('@lift', '看举升架', x, carY - 41, bayW * 0.6, 64)
      const signWidth = harbor ? 127 : 104
      const sx = x - bayW * 0.39
      sheet(p, sx, small ? 89 : 78, signWidth, 27, harbor ? '#205365' : '#783632')
      label(sx + signWidth / 2, small ? 102 : 91, shop.name, 17, white)
      if (!small) {
        sheet(p, x + bayW * 0.4 - 66, 89, 71, 22, '#243b45')
        label(x + bayW * 0.4 - 30, 100, shop.hours, 11, white)
      }
    }
    if (!active && !m.road) {
      p.hits = []
      for (let j = 0; j < y; j += 10) sheet(p, 0, j, w, 9, j % 40 ? '#414959' : '#384758', 0)
      sheet(p, w * 0.5 - 91, y * 0.52, 182, 44, '#772f32')
      label(w * 0.5, y * 0.52 + 21, '停业　' + shop.hours, 16, white)
      worktop(p, y, true)
      return
    }
    if (!m.road) {
      if (!small) compressor(p, 43, y - 9)
      bucket(p, small ? 25 : w * 0.594, y - 6)
      if (small) compressor(p, 67, y + 2)
      foreman(p, cx, y + 2, face)
      hit('@chat', '跟' + shop.shop + '聊几句', cx, y - face * 0.5, face * 0.61, face * 0.89)
    }
    if (ours || client)
      tag(
        p,
        small ? w * 0.43 : x,
        carY + 7,
        ours ? '我的车 · ' + required(m.own).name : '客户 · ' + client,
        ink,
        ours ? mint : white,
        small ? 12 : 11
      )
    worktop(p, y, true)
    if (m.road) {
      const y0 = (y + p.edge) / 2
      slip(p, w / 2 - 87, y0 - 29, 174, 62)
      label(w / 2, y0 - 11, required(m.final).title, 14, ink)
      label(w / 2, y0 + 10, clock(s.t) + ' · ' + deps.W.zones[s.loc][0], 13, fire)
      return
    }
    const deskY = y + (p.edge - y) * 0.5
    if (!harbor) {
      const left = small ? 9 : Math.max(18, w * 0.062)
      const width = small ? w - 17 : Math.min(w * 0.573, 510)
      const stride = width / 4
      const ticketsY = small ? y + 13 : y + 19
      const h = small ? 56 : Math.min(74, p.edge - y - 17)
      sheet(p, left - 4, ticketsY - 7, width + 9, 8, '#354154')
      for (const [i, id] of M.ids.entries()) {
        const q = required(M.ticket(s, id)),
          paid = bills.find((r) => r.id === q.stamp)
        const n = left + i * stride + 2,
          d = ticketsY + [0, 5, -2, 3][i] - (chosen?.id === id ? 8 : 0)
        const tw = Math.min(stride - (small ? 6 : 10), 104)
        slip(p, n, d, tw, h, !!paid)
        rect(n, d + 2, small ? 5 : 9, small ? 11 : 15, A.color(q.skin)[1])
        if (!small) {
          label(n + tw - 10, d + 8, '0' + (i + 1), 9, '#713c38')
          rect(n + 3, d + h - 9, tw - 6, 1, '#9d65486b')
          for (let j = 0; j < 5; j++) rect(n + 7 + j * 3, d + h - 6, 1, 3, '#795044')
          rect(n + tw - 17, d + h - 6, 11, 2, '#c14d34')
        }
        label(n + tw / 2, d + 15, q.title, small ? 13 : 14, '#382a2c')
        label(n + tw / 2, d + 32, paid ? '已交车' : '¥' + q.wage, small ? 13 : 14, '#922e24')
        if (h >= 52) label(n + tw / 2, d + 45, paid ? '¥' + paid.amount / 100 : q.car, small ? 10 : 11, '#654332')
        if (h >= 66 && !paid) label(n + tw / 2, d + 56, q.guest, 9, '#624533')
        if (chosen?.id === id) {
          rect(n, d + h - 4, tw, 4, fire)
          rect(n + tw / 2 - 4, d - 6, 8, 5, sun)
        }
        hit(
          paid ? '@log' : '@ticket:' + id,
          q.title + ' · ' + q.guest + '的' + q.car + ' · ' + (paid ? '已交车' : '¥' + q.wage),
          n + tw / 2,
          d + h / 2,
          tw,
          h,
          { ticket: id }
        )
      }
    }
    const ownerX = small ? w * 0.75 : w * 0.818
    const ownerY = small ? y + 102 : deskY + 2
    if (!small || harbor) {
      chess(p, small ? 43 : w - 47, small ? y + 31 : y + 25)
      const cupX = small ? 131 : w - 48,
        cupY = small ? y + 32 : y + 76
      rect(cupX + 9, cupY - 5, 9, 14, '#e2d8bd')
      rect(cupX + 10, cupY - 3, 6, 10, '#453331')
      sheet(p, cupX - 11, cupY - 10, 22, 24, '#c9c6a5')
      ellipse(cupX, cupY - 10, 12, 3, '#ece2af')
      ellipse(cupX, cupY - 10, 10, 2, '#6a3429')
      label(cupX, cupY + 3, '茶', 10, fire)
      hit('@tea', '挪开搪瓷杯', cupX, cupY, 33, 33)
      p.steam = { x: cupX, y: cupY - 13 }
    }
    if (small && !harbor) chess(p, w * 0.09, ownerY)
    if (!harbor) {
      const logX = small ? w * 0.33 : w * 0.691
      sheet(p, logX - 27, ownerY - 21, 55, 47, '#2c4b57')
      rect(logX - 21, ownerY - 20, 3, 45, '#a8824e')
      label(logX + 3, ownerY, '旧单夹', 12, white)
      hit('@log', '翻看最近回单', logX, ownerY, 53, 45)
    }
    if (harbor) {
      const u = small ? 78 : w * 0.29
      slip(p, u - 66, ownerY - 28, 133, 63)
      label(u, ownerY - 13, '尾门 · 工料 ¥' + shop.price, 13, '#57332e')
      label(u, ownerY + 4, shop.hours, 13, fire)
      label(u, ownerY + 21, '检修含验车 ' + shop.total + ' 分', 11, '#5c3f37')
    }
    keys(p, ownerX, ownerY - 8, 1.15)
    const title = chosen ? '拿钥匙开工' : !m.own ? '没带车' : '修我的车 ¥' + shop.price
    tag(p, ownerX, ownerY + 17, title, '#4f2b24', white, small ? 13 : 12)
    if (chosen || m.own)
      hit(chosen ? 'take:' + chosen.id : 'inspect', title, ownerX, ownerY, small ? 122 : 98, 51)
    if (chosen) {
      tag(p, x, carY - 15, '放回工单', ink, white)
      hit('@back', '放回工单', x, carY - 15, 74, 24)
    }
    patch(0, p.edge + 6, w, 3, grime, w / 3)
  }
  function tray(p: Frame, items: (string | Rack)[]) {
    const { m, w, ledge: y, edge, small, hit } = p
    worktop(p, y)
    const width = Math.min(w - 7, items.length * 100),
      l = (w - width) / 2,
      d = width / items.length
    const v = y + (edge - y) * 0.46
    const k = Math.min(1.48, d / 49, (edge - y) / 54)
    for (const [j, id] of items.entries()) {
      const x = l + d * (j + 0.5)
      const isTool = typeof id === 'string'
      const selected = isTool && id === m.tool
      if (isTool) tool(p, x, v - (selected ? 9 : 4), id, k, id === 'vibe' || id === 'meter' ? 0 : -0.29)
      else id.paint(x, v - 5, k)
      const text = isTool ? tools[id] : id.name
      const font = small ? Math.min(14, (d - 2) / text.length) : 12
      const fg = selected ? mint : white
      tag(p, x, edge - 8, text, selected ? '#0a382e' : '#111c2ad9', fg, font)
      if (selected) p.rect(x - d * 0.32, edge, d * 0.64, 2, mint)
      hit(
        isTool ? '@tool:' + id : id.go,
        text,
        x,
        v + 3,
        d - 3,
        edge - y - 1,
        isTool ? { pick: id, selected } : { ...id.opt }
      )
    }
  }
  function rackItem(p: Live, name: string, go: string, key: string, opt: Opt = {}) {
    const paint = (x: number, y: number, k: number) => {
      if (key === 'keys') keys(p, x, y, k * 0.85)
      if (key === 'chalk') {
        sheet(p, x - 16 * k, y - 8 * k, 31 * k, 17 * k, '#395a5a')
        p.line(x - 10 * k, y + 5 * k, x + 9 * k, y - 5 * k, white, 5)
        p.patch(x - 13 * k, y - 7 * k, 25 * k, 14 * k, bright, 19)
      }
      if (key === 'bin') {
        sheet(p, x - 18 * k, y - 8 * k, 36 * k, 16 * k, '#af5532')
        sheet(p, x - 16 * k, y - 7 * k, 32 * k, 9 * k, '#452c32', 1)
        for (let i = -1; i <= 1; i++) bolt(p, x + i * 9 * k, y - 2 * k, 3)
      }
      if (key === 'seat') {
        if (p.m.q.id === 'wheel') tread(p, x, y, 18 * k)
        else if (p.m.q.id === 'lamp') {
          sheet(p, x - 17 * k, y - 10 * k, 35 * k, 20 * k, '#246052')
          for (let j = -1; j <= 1; j++) bolt(p, x + j * 10 * k, y, 3)
        } else {
          sheet(p, x - 19 * k, y - 9 * k, 38 * k, 18 * k, '#9ca9aa')
          bolt(p, x - 13 * k, y, 3)
          bolt(p, x + 13 * k, y, 3)
          p.rect(x - 7 * k, y - 2 * k, 14 * k, 5, ink)
        }
      }
    }
    return { paint, name, go, opt }
  }
  function lift(p: Live) {
    const { m, w, hit, rect, label, line, shape, ellipse, small, ledge } = p
    const { q, u } = m
    const x = w * 0.46,
      y = ledge - 35 - u.height * 11
    const rig = A.freight(q.skin)
    const k = Math.min((w - 48) / 340, 1.61, (y - 42) / (rig ? A.dims(rig).height + 15 : 125))
    const left = x - 167 * k
    lamp(p, x - 50, 52)
    for (const i of [-1, 1]) hoist(p, x + i * 154 * k, ledge - 9, 12 + u.height * 11)
    ellipse(x, ledge - 6, k * 173, 11, '#13162996')
    car(p, left, y, k, q.skin, true)
    const ty = y + 8,
      dx = 65 * k
    for (let i = 0; i < 3; i++) {
      const xx = x + dx * (i - 1)
      if (i === q.slot) {
        for (const v of [-1, 1]) shape([xx + v * 18, ty - 16, xx + v * 10, ty - 16, xx + v * 14, ty - 9], sun)
      }
      sheet(p, xx - 15, ty, 31, 10, u.pad === i ? '#bd7327' : '#415773')
      if (u.pad === i) {
        rect(xx - 14, ty - 8, 28, 9, ink)
        rect(xx - 13, ty - 8, 26, 2, gold)
        line(xx, ty + 6, x + 156 * k, ty + 18, '#895532', 5)
      } else if (u.pad !== q.slot) focus(p, xx, ty + 5, 14, ice)
      if (u.pad !== q.slot && u.pad !== i)
        target(
          p,
          'pad',
          i,
          ['前', '中', '后'][i] + '托点' + (i === q.slot ? ' · 双三角印' : ''),
          xx,
          ty + 2,
          Math.min(dx, 49),
          41
        )
    }
    const post = w - (small ? 23 : 45)
    sheet(p, post - 19, ledge - 183, 38, 181, '#7d3534')
    sheet(p, post - 15, ledge - 163, 30, 145, '#243445')
    for (let i = 1; i <= 3; i++) {
      const v = ledge - 33 - i * 34
      if (i === q.height) {
        line(post - 19, v - 5, post - 16, v + 4, white, 2)
        line(post - 15, v - 6, post - 13, v + 4, white, 2)
      }
      sheet(p, post - 10, v - 10, 20, 20, u.height === i ? '#dd8732' : '#425565')
      label(post, v, String(i), 15, white)
      if (u.pad === q.slot && u.height !== i)
        target(p, 'lift', i, '举升至 ' + i + ' 挡' + (i === q.height ? ' · 粉笔印' : ''), post, v, 39, 34)
    }
    const bar = ledge - 33 - u.height * 34
    rect(post - 21, bar - 2, 9, 5, sun)
    ellipse(post, ledge - 30, 8, 8, fire)
    if (u.pad === q.slot) {
      tag(p, x, ledge - 14, '机械锁 · 看粉笔线', ink, white)
      hit('@handle', '推举升杆', post, ledge - 30, 35, 31, { source: 'lift' })
    } else {
      rect(x - 36, ledge - 2, 72, 2, '#536273')
    }
    const pad = {
      name: '橡胶垫',
      go: '@handle',
      opt: { source: 'pad' },
      paint: (a: number, b: number) => {
        sheet(p, a - 19, b - 6, 38, 12, '#222c38')
        rect(a - 16, b - 3, 33, 3, '#b26935')
        for (let i = -2; i < 3; i++) rect(a + i * 6, b - 6, 2, 4, steel)
      },
    }
    tray(p, [u.pad === q.slot ? rackItem(p, '螺母盘', '@tray', 'bin') : pad, 'torch', q.tester, q.opener])
  }
  function meter(p: Frame, x: number, y: number, error: boolean, name: string, r = 21) {
    const { ellipse, line, label } = p
    ellipse(x, y + 2, r + 2, r + 2, ink)
    ellipse(x, y, r + 1, r + 1, '#697a80')
    ellipse(x, y, r - 2, r - 2, '#f1dfbf')
    for (let j = 0; j < 11; j++) {
      const a = (j - 5) * 0.27
      line(
        x + Math.sin(a) * (r - 5),
        y - Math.cos(a) * (r - 5),
        x + Math.sin(a) * (r - 9),
        y - Math.cos(a) * (r - 9),
        j > 7 ? fire : ink
      )
    }
    line(x, y, x + (error ? 0.71 : 0.02) * r, y - (error ? 0.32 : 0.78) * r, fire, 2)
    ellipse(x, y, 3, 3, ink)
    label(x, y + r * 0.45, name, Math.max(9, r * 0.38), '#392c2c')
  }
  function vehicle(p: Live, testing = false) {
    const { w, m, ledge, ellipse } = p
    const { q, u } = m
    const side = ['wheel', 'panel'].includes(q.id)
    const zoom = testing && side && p.small
    const y = ledge - 40 - u.height * 11 - (zoom ? 10 : 0)
    const r = A.freight(q.skin),
      dim = A.dims(r)
    const front = r ? dim.right / 2 - 55 : 106,
      rearAxle = r ? dim.right / 2 - (dim.tall ? 51 : 44) : 103
    const k = side
      ? Math.min((w - 15) / (zoom ? 163 : 340), (y - 48) / (r ? dim.height + 17 : 116), 1.87)
      : Math.min((w - 38) / (r ? 258 : 223), (y - 48) / (r ? dim.rear : 183), 1.36)
    const x = zoom ? (q.fault ? w * 0.67 - rearAxle * k : w * 0.33 + front * k) : w * 0.5
    lamp(p, w * 0.25, 51, 18)
    lamp(p, w * 0.75, 51, 18)
    const reach = side ? 146 : 116
    const base = ledge - 5
    const span = (reach + 10) * k
    const jack = zoom ? w * 0.5 : x
    ellipse(x, base, span + 13, 7, '#0d1b3280')
    for (const j of [-1, 1]) {
      const post = x + j * span
      hoist(p, post, base, base - y - 23)
      const foot = jack + j * k * 42,
        head = jack - j * k * 42
      p.line(foot, base - 2, head, y + 11, ink, 10)
      p.line(foot, base - 3, head, y + 10, j === 1 ? '#814535' : '#c48039', 7)
      p.line(foot, base - 6, head, y + 7, j === 1 ? '#b77053' : '#efc574', 2)
      sheet(p, foot - 14, base - 7, 28, 7, '#5a6374')
      bolt(p, foot, base - 5, 3)
    }
    bolt(p, jack, (base + y + 7) * 0.5, 6)
    sheet(p, x - span, y + 3, span * 2, 10, '#95522d')
    p.rect(x - span + 1, y + 4, span * 2 - 2, 2, '#ebb656')
    for (let j = 9; j < span * 2 - 7; j += 19) {
      p.line(x - span + j, y + 12, x - span + j + 5, y + 5, '#352e35', 5)
      p.rect(x - span + j + 8, y + 7, 2, 2, '#ffdfa5')
    }
    if (side) car(p, x - k * 167, y, k, q.skin)
    else
      rear(
        p,
        x,
        y,
        k,
        q.skin,
        testing && !u.passed && q.id === 'latch' ? 14 : 0,
        testing && u.passed && q.id === 'lamp'
      )
    const spots = side
      ? [
          [x - k * front, y - k * (q.id === 'panel' ? 47 : 21)],
          [x + k * rearAxle, y - k * (q.id === 'panel' ? 63 : 21)],
        ]
      : q.id === 'lamp'
        ? [
            [x - k * 99, y - k * 63],
            [x + k * 99, y - k * 63],
          ]
        : [
            [x, y - k * 129],
            [x, y - k * 56],
          ]
    return { x, y, k, spots }
  }
  function recheck(p: Live) {
    const { w, m, small, ledge, edge, line, ellipse, label, rect, halo, shape, hit } = p
    const { q, u } = m
    const pass = u.passed
    const { x, y, k, spots } = vehicle(p, true)
    const [a, b] = spots[q.fault]
    const test = (cx: number, cy: number, key: string, reach = 23) => {
      if (pass) return
      focus(p, cx, cy, reach)
      hit('test', q.test + ' · ' + q.spots[q.fault], cx, cy, reach * 2 + 8, reach * 2 + 8, { source: key })
    }
    const shelf = (ledge + edge) / 2
    worktop(p, ledge, pass)
    if (q.id === 'wheel') {
      const radius = 22 * k
      for (const dx of [-1, 1]) {
        const rx = a + dx * radius * 0.61
        ellipse(rx, y + 5, 9, 8, ink)
        ellipse(rx, y + 4, 8, 7, '#868e90')
        ellipse(rx, y + 4, 6, 5, '#353e53')
        ellipse(rx, y + 4, 3, 3, '#acb8af')
      }
      const ox = a + (q.fault ? -1 : 1) * (radius + 9)
      const top = b - radius - (pass ? 7 : 38)
      wire(p, [ox, y + 10, ox, top + 11, a, top + 2], 5, '#68717b')
      bolt(p, ox, y + 9, 6)
      const cover = radius + 9
      const arc = [
        a - cover,
        top + 18,
        a - cover + 7,
        top + 3,
        a - 8,
        top - 2,
        a + 8,
        top - 2,
        a + cover - 9,
        top + 2,
        a + cover,
        top + 15,
      ]
      p.path(arc, ink, 8)
      p.path(arc, '#b8743d', 5)
      p.path(arc, '#f7ce88', 2)
      shape([...arc, a + cover, top + 24, a - cover, top + 24], '#81afb965')
      rect(a - cover, top + 23, cover * 2, 2, steel)
      sheet(p, a - 13, top - 9, 27, 9, '#aa482b')
      rect(a - 10, top - 5, 20, 3, ink)
      const mx = a + (q.fault ? -1 : 1) * (radius + 52)
      wire(p, [ox, y + 10, mx - 4, y + 10, mx, b - 5], 3, '#293544')
      meter(p, mx, b - 17, false, pass ? '稳' : '待转', 23)
      if (pass) p.spin = { x: a, y: b, r: radius }
      else {
        for (let j = 0; j < 3; j++)
          shape([a - 6, top + 13 + j * 7, a + 6, top + 13 + j * 7, a, top + 17 + j * 7], sun)
        test(a, top, 'hood', 24)
      }
    } else if (q.id === 'lamp') {
      const cx = x,
        cy = y - 39 * k
      wire(p, [a, b, a + (q.fault ? -15 : 15), y - 32, cx, cy + 18, cx, cy], 3, '#922e25')
      sheet(p, cx - 21, cy - 18, 42, 35, '#435364')
      sheet(p, cx - 14, cy - 15, 28, 27, ink)
      rect(cx - 12, cy - 12, 24, 20, '#8f4127')
      sheet(p, cx - 12, cy + (pass ? 4 : -11), 24, 10, pass ? '#eea842' : '#c2532c', 1)
      line(cx - 10, cy + (pass ? 7 : -8), cx + 9, cy + (pass ? 7 : -8), white)
      for (const [sx, sy] of spots) {
        if (pass) {
          halo(sx, sy - 5, 39, '#ff6344bf')
          rect(sx - 4, sy - 11, 8, 6, '#fff5b5')
          halo(sx, y + 9, 30, '#ff3b194f')
        }
      }
      test(cx, cy, 'switch')
      tag(p, cx, cy - 33, pass ? '12 V' : '合闸', ink, pass ? mint : sun)
    } else if (q.id === 'latch') {
      const cx = x + (pass ? 21 : 31) * k,
        cy = y - 86 * k
      for (const [sx, sy] of spots) {
        rect(sx - 19, sy - 6, 35, 12, white)
        rect(sx - 6, sy - 6, 6, 12, pass ? '#2d477f' : '#9dabb4')
        line(sx - 15, sy - 2, sx - 10, sy - 2, ink)
        if (pass) tag(p, sx - 44, sy, '夹紧', ink, mint)
      }
      if (!pass) {
        line(cx - 40, cy, cx - 15, cy, sun, 3)
        shape([cx - 41, cy - 6, cx - 50, cy, cx - 41, cy + 6], sun)
        test(cx, cy, 'push')
      }
    } else {
      const cx = Math.max(29, Math.min(w - 29, a + (pass ? 26 : -27))),
        cy = b - 15
      sheet(p, cx - 8, cy - 42, 16, 85, steel)
      rect(cx - 6, cy - 37, 10, 64, pass ? white : '#a8b8ba')
      rect(cx - 6, cy + 27, 11, 17, '#77372d')
      rect(cx - 4, cy + 30, 7, 2, sun)
      wire(p, [cx + 2, cy + 40, cx + 13, cy + 51, cx + 11, ledge], 3)
      if (pass) {
        halo(cx, cy, 55, '#fffcc685')
        for (let j = -2; j <= 2; j++) line(a + j * 8, b - 17, a + j * 8, b + 15, white, 3)
      } else {
        line(cx + 12, cy, cx + 34, cy, sun, 3)
        shape([cx + 32, cy + 6, cx + 32, cy - 6, cx + 40, cy], sun)
        test(cx, cy, 'scan')
      }
    }
    if (pass) {
      const slipX = w * (small ? 0.31 : 0.43)
      slip(p, slipX - 68, shelf - 30, 137, 59)
      label(slipX, shelf - 12, q.car, 14, shadow)
      label(slipX, shelf + 10, '复检通过 · ' + q.title, 12, fire)
      const kx = w * (small ? 0.76 : 0.63)
      keys(p, kx, shelf - 9, 1.35)
      tag(p, kx, shelf + 18, '交还钥匙', ink, white, 14)
      hit('deliver', '交还钥匙给' + q.guest + ' · 领工钱', kx, shelf, 105, 71)
    } else {
      const side = w * (small ? 0.19 : 0.31)
      rackItem(p, '拆回台上', 'unfit', 'bin').paint(side, shelf - 8, 1.37)
      tag(p, side, shelf + 18, '拆回台上', ink, white)
      hit('unfit', '拆回台上', side, shelf, 77, 61)
      const cx = w * (small ? 0.67 : 0.61),
        width = small ? 160 : 199
      slip(p, cx - width / 2, shelf - 27, width, 58)
      label(cx, shelf - 9, q.spots[q.fault] + ' · ' + q.test, 14, '#482d2b')
      label(
        cx,
        shelf + 11,
        { wheel: '压下护罩把手', lamp: '拨动尾灯试验开关', latch: '把右门往左推合', panel: '向右拖过检修灯' }[
          q.id
        ],
        13,
        '#922f28'
      )
    }
  }
  function inspect(p: Live) {
    const { w, m, ledge, small, rect, patch, line, halo } = p
    const { q, u } = m
    const { x, y, k, spots } = vehicle(p)
    if (!u.light) {
      rect(0, 44, w, ledge - 44, '#0613278a')
      wire(p, [x, 0, x, 64, x - 12, 80, x - 12, 95], 3)
      sheet(p, x - 22, 86, 43, 15, '#40495a')
      rect(x - 17, 91, 34, 4, '#7c929f')
      focus(p, x, 94, 24)
      target(p, 'light', 0, '工灯夹座', x, 94, 75, 57)
    } else {
      lamp(p, x, 79, 26)
      halo(x, 127, 126, '#ffe28538')
    }
    if (!u.dry) {
      patch(x - 122 * k, y - 60 * k, 230 * k, 46 * k, ['#e6edf6b0', '#a3b5cda2', '#59729175'], 650, 4, 3)
      if (u.light) target(p, 'wipe', 0, '抹掉泥雪', x, y - 45 * k, 228 * k, 69 * k)
    }
    const diagnose = u.examined.length === 2
    for (const [i, [a, b]] of spots.entries()) {
      const read = u.examined.includes(i)
      const fault = q.fault === i
      const yy = q.id === 'latch' ? b - 19 : b - 38 * k
      const xx = q.id === 'lamp' ? x + (i === 0 ? -43 : 43) * k : q.id === 'latch' ? a + 54 : a
      if (read) {
        if (q.id === 'wheel') {
          meter(p, xx, yy, fault, fault ? '跳' : '稳', 20)
          wire(p, [xx + 6, yy + 17, a + 30, b - 7, a + 10, b])
        } else if (q.id === 'lamp') {
          sheet(p, xx - 22, b - 13, 45, 27, '#d29545')
          tag(p, xx, b, fault ? '0 V' : '12 V', shadow, mint, 15)
          wire(p, [xx, b + 13, xx, b + 22, a, b + 12, a, b - 5], 2, '#b74536')
          if (!fault) halo(a, b, 29, '#ff591dd3')
        } else if (q.id === 'latch') {
          rect(a - 15, b - 5, 41, 10, '#f9e6bc')
          rect(a - 5, b - 5, 7, 10, fault ? '#92b3c3' : '#275996')
          tag(p, xx, b, fault ? '一抽就开' : '夹紧', ink, white)
        } else {
          for (let j = -2; j <= 2; j++)
            for (let n = -15; n <= 15; n++) {
              const f = fault ? Math.round(Math.cos(n / 10) * (j > 0 ? -4 : 5)) : 0
              rect(a + j * 9 + f, b + n, 3, 1, white)
            }
        }
      }
      if (!u.light || !u.dry) continue
      focus(p, a, b, small ? 19 : 24, read ? mint : sun)
      tag(
        p,
        q.id === 'latch' ? a - 50 : a,
        q.id === 'lamp' ? b + 39 : q.id === 'latch' ? b : b + (q.id === 'wheel' ? 29 : 28),
        q.spots[i],
        ink,
        white
      )
      if (!read || diagnose)
        target(
          p,
          diagnose ? 'diagnose' : 'probe',
          i,
          q.spots[i] + ' · ' + (read ? (fault ? q.faulty : q.normal) : q.instrument),
          a,
          b,
          Math.max(49, k * 49),
          55
        )
    }
    const items = [
      'torch',
      q.tester,
      q.opener,
      ...(!u.dry ? ['rag'] : []),
      ['meter', 'vibe'].includes(q.tester) ? 'paper' : 'meter',
    ]
    tray(p, items)
    if (u.light && u.dry && diagnose) line(x - 13, ledge - 3, x + 13, ledge - 3, sun)
  }
  function fixture(p: Live) {
    const { rect, w, ledge, patch, m, small } = p
    const x = w * 0.5,
      h = ledge - p.top - 13
    const size = Math.min(248, w * (small ? 0.7 : 0.48), h)
    const y = ledge - size / 2 - 7
    const k = size / 223
    const wide = w > 540
    const side = wide ? x - size / 2 - 83 : x
    const sy = wide ? y - 67 : y - size / 2 - 15
    rect(0, 0, w, ledge, '#0b192d81')
    lamp(p, w * 0.19, 61)
    lamp(p, w * 0.79, 61)
    const rig = A.freight(m.q.skin)
    const c = rig
      ? [shadow, steel, '#' + (m.q.id === 'wheel' && !m.q.fault ? rig.cab : rig.box), '#' + rig.stripe, ice]
      : A.color(m.q.skin)
    const left = x - size / 2 - 10
    if (m.u.removed.length < m.q.strip.length || m.u.seated) {
      const width = Math.min(w + 22, 655)
      sheet(p, x - width / 2, y - size / 2 - 4, width, size + 20, c[1])
      rect(x - width / 2 + 6, y - size / 2, width - 12, size + 12, c[2])
      rect(x - width / 2 + 6, y - size / 2 + 7, width - 12, 3, c[3])
      rect(x - width / 2 + 6, y + size * 0.34, width - 12, 12, c[0])
      rect(x - width / 2 + 6, y + size * 0.34 + 2, width - 12, 3, shadow)
      p.fade(x - width / 2 + 6, y - size / 2 + 10, width - 12, size, '#fff7c021', '#171b3b5c')
      patch(x - width / 2 + 7, y - size / 2, width - 14, size, grime, (width * size) / 81)
      patch(
        x - width / 2 + 7,
        y + size * 0.33,
        width - 14,
        size * 0.12,
        ['#261d2945', '#ffe8a452', '#6152627d'],
        (width * size) / 145,
        3,
        2
      )
      for (let j = -2; j <= 2; j++) {
        p.line(
          x - width * 0.45 + j * 3,
          y + size * 0.25 + j * 6,
          x - width * 0.32 + j * 4,
          y + size * 0.21 + j * 6,
          '#f6e7ca4a'
        )
        p.line(
          x + width * 0.27 + j * 3,
          y - size * 0.27 - j * 4,
          x + width * 0.44 - j * 5,
          y - size * 0.21 - j * 5,
          '#54403430'
        )
      }
      if (m.q.id === 'wheel') {
        for (const [r, c] of [
          [0.6, '#7a473a'],
          [0.594, '#d49955'],
          [0.583, '#efd18a'],
          [0.574, '#85543d'],
          [0.566, '#543735'],
          [0.551, '#192637'],
        ] as const) {
          const clipped = [
            x - width / 2,
            y - size / 2,
            x + width / 2,
            y - size / 2,
            x + width / 2,
            ledge,
            x - width / 2,
            ledge,
          ]
          p.clip(clipped, () => {
            p.ellipse(x, y + 27, size * r, size * r, c)
            rect(x - size * r, y + 27, size * r * 2, ledge - y - 27, c)
          })
        }
        for (let a = 0.38; a < 2.78; a += 0.19) {
          const dx = Math.cos(a) * size * 0.556,
            dy = Math.sin(a) * size * 0.556
          if (y + 27 - dy > y - size / 2 + 3) bolt(p, x + dx, y + 27 - dy, 2)
        }
        for (let i = -1; i <= 1; i += 2) {
          rect(x + i * size * 0.57 - 8, y + 21, 17, ledge - y - 21, '#212630')
          patch(x + i * size * 0.57 - 8, y + 21, 15, ledge - y - 21, grime, 137, 4, 4)
          rect(x + i * size * 0.62 - 8, y + size * 0.27, 13, 5, c[4])
        }
      }
      for (let i = -1; i <= 1; i += 2) rect(x + i * (size * 0.5 + 32), y - size / 2, 3, size, c[0])
    } else {
      sheet(p, left - 5, y - size / 2 - 4, size + 30, size + 14, '#324458')
      sheet(p, left, y - size / 2 + 2, size + 20, size + 2, '#16263a')
      for (const a of [-1, 1]) for (const b of [-1, 1]) bolt(p, x + a * (size / 2 + 6), y + b * (size / 2 - 4), 3)
      rect(left + 10, y + size * 0.5 + 4, size, 2, '#93a3aa')
    }
    return { x, y, size, k, side, sy, wide }
  }
  function board(p: Live) {
    const { m, small, rect, line, ellipse, patch, label, hit, shape, halo } = p
    const { q, u } = m
    const strip = u.removed.length < q.strip.length
    const choose = !strip && u.part !== q.match
    const build = u.seated
    const { x, y, size, k, side, sy, wide } = fixture(p)
    const pt = (a: number, b: number): [number, number] => [x + a * k, y + b * k]
    const act = (a: string, i: number, name: string, dx: number, dy: number, r = 44) =>
      target(p, a, i, name, ...pt(dx, dy), Math.max(37, r * k), Math.max(37, r * k))
    const isDone = (i: number) => (strip ? u.removed.includes(i) : u.fitted.includes(i))
    const set = (i: number, a: number, b: number, name?: string, r = 39) => {
      const [v, t] = pt(a, b)
      if (!isDone(i)) {
        focus(p, v, t, Math.min(22, 14 * k), sun)
        act(strip ? 'remove' : 'fit', i, name ?? (strip ? q.strip[i] : q.parts[i]), a, b, r)
      }
    }
    const working = !strip && !choose && !build
    if ('weights' in u) {
      if (strip || build) {
        ellipse(x, y + 14, size * 0.54, size * 0.54, ink)
        ellipse(x, y + 6, size * 0.51, size * 0.51, '#21293a')
        tread(p, x, y, size * 0.47)
        ellipse(x, y, size * 0.23, size * 0.23, '#3c4656')
        ellipse(x, y, size * 0.22, size * 0.22, '#92725c')
        ellipse(x, y, size * 0.207, size * 0.207, '#b1a69b')
        for (let j = 0; j < 20; j++) {
          const a = (j * Math.PI) / 10
          ellipse(x + Math.cos(a) * size * 0.196, y + Math.sin(a) * size * 0.196, 1, 2, shadow)
        }
        ellipse(x, y, k * 42, k * 42, '#334352')
        ellipse(x, y, k * 39, k * 39, '#849199')
        ellipse(x, y, k * 15, k * 15, '#263a4c')
        for (const [i, [a, b]] of [
          [-22, -22],
          [22, -22],
          [22, 22],
          [-22, 22],
        ].entries()) {
          bolt(p, ...pt(a, b), Math.max(7, k * 10), build && isDone(i), strip && isDone(i))
          set(i, a, b, '轮毂 · ' + q.parts[i], 39)
          if (build && u.error && m.last === 'fit' + i) {
            const [v, t] = pt(a, b)
            if (u.error.includes('对角')) line(v - 15, t + 10, v + 18, t + 4, fire, 3)
            else if ((u.dial ?? 0) < q.gauge.set) {
              line(v - 14, t + 9, v - 3, t + 13, '#ffda88', 2)
              tag(p, v - 33, t + 15, '松', fire, white, 11)
            } else {
              p.path([v + 8, t - 13, v + 14, t - 5, v + 10, t + 1, v + 16, t + 14], '#f76d38', 2)
              tag(p, v + 34, t - 13, '咬边', fire, white, 11)
            }
          }
        }
        if (build)
          for (let i = 0; i < 6; i++) {
            const [a, b] = pt(71 * Math.cos((i * Math.PI) / 3), 71 * Math.sin((i * Math.PI) / 3))
            if (u.weights[i]) sheet(p, a - 7, b - 4, 14, 8, '#a99b75', 1)
          }
      } else {
        tread(p, x, y, size * 0.47)
        const r = 44 * k
        ellipse(x, y, r + 3, r + 3, shadow)
        ellipse(x, y, r + 1, r + 1, '#8ab1aa')
        ellipse(x, y, r, r, '#0b2831')
        for (let j = -4; j <= 4; j++) {
          const x1 = x + j * k * 7,
            y1 = y + j * k * 7
          line(x1, y - r * 0.68, x1, y + r * 0.68, j ? '#184348' : '#66c5ac')
          line(x - r * 0.68, y1, x + r * 0.68, y1, j ? '#184348' : '#66c5ac')
        }
        for (let i = 0; i < 6; i++) {
          const alpha = (i * Math.PI) / 3
          const a = 83 * Math.cos(alpha),
            b = 83 * Math.sin(alpha)
          const [v, t] = pt(a, b)
          const count = u.weights[i]
          if (count) sheet(p, v - 15, t - 9, 30, 18, '#c6aa73', 2)
          else {
            ellipse(v, t, 11, 11, ink)
            ellipse(v, t, 9, 9, '#3e4f61')
            rect(v - 6, t - 7, 11, 2, '#a1a9af')
            rect(v - 2, t - 3, 5, 5, '#141d2e')
          }
          if (count) for (let j = 0; j < count; j++) rect(v - 11 + j * 5, t - 7, 3, 12, '#79674a')
          label(v, t, count ? count * 5 + 'g' : '·', 12, count ? ink : white)
          if (working) {
            const op = m.tool === 'pluck' ? 'pluck' : 'clip'
            act(op, i, M.directions[i] + '轮缘 · ' + count * 5 + ' 克', a, b)
          }
        }
        const d = (34 * k) / Math.max(5, M.radius(u.x, u.y))
        const v = x + d * (u.x + u.y / 2),
          t = y + d * u.y * 0.866
        ellipse(v, t, 5, 5, '#e44432')
        ellipse(v - 1, t - 1, 2, 2, '#ffc870')
        p.bead = { x: v, y: t, d }
      }
    } else if ('tiles' in u) {
      sheet(p, x - size * 0.47, y - size * 0.45, size * 0.94, size * 0.9, '#162a3b')
      for (const j of [-1, 1]) {
        wire(
          p,
          [
            x + j * size * 0.4,
            y - 14,
            x + j * size * 0.43,
            y + size * 0.26,
            x + j * size * 0.53,
            y + size * 0.38,
            x + j * size * 0.48,
            y + size * 0.44,
          ],
          6,
          j === 1 ? '#ad443a' : '#a9964e'
        )
      }
      if (strip) {
        const [a, b] = pt(-44, 0)
        sheet(p, a - 31, b - 58, 62, 117, '#472a37')
        for (let i = 0; i < 9; i++) {
          rect(a - 25, b - 53 + i * 12, 50, 10, i < 3 ? '#c36c26' : i < 6 ? '#b33730' : '#a98a67')
          rect(a - 20, b - 52 + i * 12, 42, 2, '#f4d78077')
          for (let j = -3; j <= 3; j++) rect(a + 6 * j, b - 53 + i * 12, 2, 9, '#54143144')
        }
        if (!isDone(2)) sheet(p, x + 21 * k, y - 89 * k, 51 * k, 175 * k, '#314550')
        for (let i = 0; i < 3; i++) {
          const [v, t] = pt(46, (i - 1) * 57)
          if (!i) {
            sheet(p, v - 12, t - 13, 24, 26, ink)
            if (!isDone(0)) {
              rect(v - 8, t - 10, 16, 22, '#ed6531')
              rect(v - 4, t - 7, 9, 12, '#56282c')
              label(v, t, '10', 10, white)
            }
          } else bolt(p, v, t, 9, false, isDone(i))
          tag(p, v + 44, t, ['保险', '地线', '压板'][i], ink, white, 11)
          set(i, 46, (i - 1) * 57)
        }
      } else {
        const iy = y + (((u.input / 3) | 0) - 1) * 52 * k,
          oy = y + (((u.output / 3) | 0) - 1) * 52 * k
        sheet(p, x - 84 * k, y - 85 * k, 168 * k, 171 * k, '#215151')
        patch(x - 80 * k, y - 78 * k, 160 * k, 156 * k, grime, 500)
        for (let i = 0; i < 9; i++) {
          const a = ((i % 3) - 1) * 52,
            b = (((i / 3) | 0) - 1) * 52
          const [v, t] = pt(a, b)
          const live = u.live[i]
          const c = live ? sun : '#bf8152'
          ellipse(v, t + 2, 22 * k, 22 * k, '#0e2934')
          ellipse(v, t, 21 * k, 21 * k, '#a6b0a5')
          ellipse(v, t - 1, 20 * k, 19 * k, '#e9d9b5')
          ellipse(v, t, 15 * k, 15 * k, '#524a42')
          for (let bit = 0; bit < 4; bit++)
            if (u.tiles[i] & (1 << bit)) {
              const u1 = v + Math.sin((bit * Math.PI) / 2) * 26 * k,
                v1 = t - Math.cos((bit * Math.PI) / 2) * 26 * k
              line(v, t, u1, v1, '#51332c', 8)
              line(v, t, u1, v1, c, 5)
              if (live) line(v, t, u1, v1, '#ffeb9b', 2)
            }
          ellipse(v, t, 6, 6, c)
          ellipse(v, t, 3, 3, live ? white : '#644c3a')
          if (working)
            act(
              'turn',
              i,
              M.cells[i] +
                '瓷座 · ' +
                ['上', '右', '下', '左'].filter((_, j) => u.tiles[i] & (1 << j)).join('接') +
                (live ? ' · 通电' : ''),
              a,
              b,
              50
            )
        }
        for (const [i, j] of [
          [0, 1],
          [1, -1],
        ]) {
          const v = x + j * 95 * k,
            t = i === 0 ? oy : iy
          line(v, t, x + j * 78 * k, t, j === 1 && !u.lit ? '#cd7749' : sun, 4)
          if (!i) {
            ellipse(v, t, 11, 11, u.lit ? '#fffeb4' : '#8c959c')
            if (u.lit) halo(v, t, 33, '#ffce4199')
          } else tag(p, v, t, '+', fire, white, 13)
          if (build && !isDone(i)) {
            rect(v - 11, t + 4, 22, 9, steel)
            set(i, j * 95, (t - y) / k)
          }
        }
      }
    } else if ('rails' in u) {
      const [a, b] = pt(10 * (u.rails[0] - u.rails[1]), 10 * (u.rails[0] + u.rails[1]))
      sheet(p, x - 91 * k, y - 92 * k, 182 * k, 184 * k, '#637388')
      sheet(p, x - 78 * k, y - 80 * k, 156 * k, 161 * k, '#394b5d')
      for (let j = -7; j <= 7; j++) {
        line(x + j * 10 * k, y - 73 * k, x + j * 10 * k, y + 73 * k, '#64788a75')
        line(x - 74 * k, y + j * 10 * k, x + 74 * k, y + j * 10 * k, '#919eaf4a')
      }
      for (const j of [-1, 1]) {
        line(...pt(-67, -67 * j), ...pt(67, 67 * j), ink, 14)
        line(...pt(-67, -67 * j), ...pt(67, 67 * j), '#647687', 10)
        line(...pt(-67, -67 * j), ...pt(67, 67 * j), '#1b2a40', 6)
      }
      rect(x - 15, y - 15, 30, 30, sun)
      rect(x - 12, y - 12, 24, 24, shadow)
      line(x - 10, y, x + 10, y, gold)
      line(x, y - 10, x, y + 10, gold)
      for (let i = 0; i < 2; i++) {
        const j = i * 2 - 1
        const [v, t] = pt(j * 86, 0)
        if (strip || build) {
          if (!(strip && isDone(i))) sheet(p, v - 13, t - 61, 26, 123, '#abb2b1')
          bolt(p, v, t, 8, build && isDone(i), strip && isDone(i))
          set(i, j * 86, 0)
        } else {
          bolt(p, v, t, u.loose[i] ? 7 : 10, !u.loose[i])
          if (u.loose[i]) tag(p, v, t + 22, '松', ink, sun)
          if (working) act('nut', i, (i ? '右' : '左') + '轨 · ' + (u.loose[i] ? '松动' : '拧紧'), j * 86, 0, 42)
        }
      }
      if (working) {
        for (let i = 0; i < 4; i++) {
          const j = [-1, 1, 1, -1][i],
            n = i % 2 ? 1 : -1
          const [v, t] = pt(j * 72, n * 72)
          const c = u.loose[i >> 1] ? sun : ice
          shape([v + 9 * j, t + n * 9, v - 7 * j, t + n * 9, v + 9 * j, t - n * 7], c)
          act('rail', i, M.slides[i], j * 72, n * 72)
        }
        if (u.loose.some(Boolean)) hit('@handle', '沿斜轨拖动锁舌', a, b, 37, 37, { source: 'rail' })
      }
      ellipse(a, b, 13, 13, '#082335')
      ellipse(a, b, 11, 11, '#558eb7')
      ellipse(a - 1, b - 1, 8, 8, '#9dcee7')
      rect(a - 6, b - 3, 12, 6, '#0e354f')
      rect(a - 5, b - 2, 10, 2, '#6b9dc0')
    } else {
      const [c1, c2, c3, c4] = A.color(q.skin)
      sheet(p, x - 94 * k, y - 93 * k, 188 * k, 186 * k, c2)
      p.fade(x - 90 * k, y - 87 * k, 180 * k, 174 * k, c3, c1)
      if (!strip && !u.fitted.length) {
        for (const j of [-1, 1]) {
          rect(x + j * 82 * k - 4, y - 81 * k, 8, 162 * k, '#65adbd')
          rect(x - 85 * k, y + j * 81 * k - 4, 170 * k, 8, '#76bdc9')
        }
      }
      for (let i = 0; i < 9; i++) {
        const a = ((i % 3) - 1) * 51,
          b = (((i / 3) | 0) - 1) * 51
        const [v, t] = pt(a, b)
        if (u.dents[i]) {
          ellipse(v, t + 1, 22 * k, 21 * k, c1)
          ellipse(v, t + 5, 20 * k, 16 * k, c2)
          ellipse(v, t + 10, 15 * k, 8 * k, c3)
        }
        for (let col = -2; col < 3; col++) {
          for (let j = -26; j < 26; j++) {
            const curve = u.dents[i] ? Math.cos(j / 16.6) ** 2 : 0
            const dx = (col * 10 + Math.sin(col * 2 + 1) * curve * 5) * k
            rect(v + dx, t + j * k, 3, Math.ceil(k), u.dents[i] && Math.abs(j) < 8 ? c4 : '#f9e1ae')
          }
        }
        if (working) {
          act('press', i, M.cells[i] + ' · ' + (u.dents[i] ? '灯纹弯曲' : '灯纹直'), a, b, 50)
          if (u.jig[i] === false && p.m.last === 'press' + i) focus(p, v, t, 18, mint)
        }
      }
      if (strip) {
        for (let i = 0; i < 2; i++) {
          const j = i * 2 - 1,
            v = x + j * 82 * k
          if (!isDone(i)) {
            sheet(p, v - 9, y - 86 * k, 18, 172 * k, '#313b47')
            rect(v - 5, y - 84 * k, 3, 164 * k, '#859093')
          }
          set(i, j * 82, 0)
        }
      } else if (build) {
        if (!isDone(0)) {
          shape([...pt(-93, -92), ...pt(-62, -92), ...pt(-93, -61)], white)
          set(0, -74, -74)
        }
        if (!isDone(1)) set(1, 0, 0, '羊毛轮试抛', 70)
        else halo(x, y, 80, '#fff4d74d')
      }
    }
    if (strip) {
      tray(p, [
        q.opener,
        ...(q.id === 'lamp' ? ['pliers'] : ['spanner']),
        rackItem(p, '螺母盘', '@tray', 'bin'),
        'hand',
      ])
    } else if (choose) {
      tag(
        p,
        side,
        wide ? sy : Math.max(p.top - 2, sy),
        '旧' + q.spare + ' · ' + q.stock[q.match],
        '#522e26',
        white,
        small ? 13 : 12
      )
      tray(
        p,
        q.stock.map((name, i) => ({
          name,
          go: 'part:' + i,
          opt: { source: 'part', part: i },
          paint: (xx, yy, z) => {
            const n = 9 * z + i * 2
            if (q.id === 'lamp') {
              p.ellipse(xx, yy, 15, 15, '#e1d2a9')
              p.ellipse(xx, yy, 9, 9, '#433737')
              for (let j = 0; j <= i; j++) rect(xx - 9 + j * 7, yy - 8, 4, 15, '#c18340')
            } else if (q.id === 'wheel') {
              sheet(p, xx - 15, yy - 6, 32, 14, '#988e7c')
              rect(xx - 7, yy - 11, 13, 6 + i * 3, '#c1b6a0')
              rect(xx - 5, yy - 11, 9, 4, '#354255')
            } else {
              ellipse(xx, yy + 3, n, n, shadow)
              ellipse(xx, yy, n, n, '#a4b0af')
              ellipse(xx, yy, n * 0.63, n * 0.63, ink)
              if (q.id === 'panel') rect(xx - 4, yy - n, 9, n * 1.3, '#bf6939')
            }
          },
        }))
      )
    } else if (build) {
      const { gauge: g } = q
      const spec = g.ticks[g.set] + ' ' + g.unit
      if (wide) {
        sheet(p, side - 58, sy - 13, 116, 48, '#23384b')
        label(side, sy, g.label, 12, ice)
        label(side, sy + 19, spec, 15, white)
      } else tag(p, side, Math.max(p.top - 2, sy), g.label + ' · ' + spec, ink, white, small ? 13 : 12)
      if (!u.fitted.length) {
        const ticks = g.ticks.map((n, i) => ({
          name: String(n),
          go: u.dial === i ? '@scale' : 'dial:' + i,
          opt: { notch: i },
          paint: (v: number, t: number) => {
            for (let j = -2; j < 3; j++) rect(v + j * 6, t - 7, 2, j === 0 ? 18 : 8, '#c7d2d4')
            if (u.dial === i) shape([v - 7, t - 13, v + 7, t - 13, v, t - 4], sun)
          },
        }))
        tray(p, [q.finisher, ...ticks, ...(q.id === 'panel' ? ['hand'] : [])])
      } else tray(p, [q.finisher, rackItem(p, '拆回台上', 'unfit', 'bin')])
      if (!u.fitted.length) {
        const v = wide ? x + size * 0.5 + 73 : x + size * 0.42,
          t = wide ? y + 50 : y + size * 0.42
        tag(p, v, t, '退回', ink, white)
        hit('unfit', '拆回台上', v, t, 41, 28)
      }
    } else {
      const items: (Rack | string)[] = [q.adjust]
      if (q.id === 'wheel') items.push('pluck')
      if (q.id === 'latch') items.push('hand')
      items.push(
        rackItem(p, '问师傅', 'chalk', 'chalk'),
        rackItem(p, '复原', 'reset', 'bin'),
        rackItem(p, q.id === 'panel' ? '贴膜收尾' : '装回', 'seat', 'seat', { source: 'seat' })
      )
      tray(p, items)
      if ('weights' in u) {
        const remaining = 5 - u.weights.reduce((n, v) => n + v, 0)
        const ty = wide ? sy : Math.max(p.top - 2, sy)
        if (wide) {
          sheet(p, side - 53, ty - 19, 106, 49, '#334458')
          label(side, ty - 7, '5 g / 枚', 13, white)
          for (let i = 0; i < 5; i++) {
            const xx = side - 44 + i * 19
            sheet(p, xx, ty + 4, 14, 15, i < remaining ? '#bfb89b' : shadow, 1)
            if (i < remaining) {
              rect(xx + 4, ty + 1, 6, 7, '#6b6963')
              rect(xx + 3, ty + 10, 8, 1, '#776951')
            }
          }
        } else tag(p, side, ty, '余 ' + remaining + ' 块 · 5g', ink, white)
      }
    }
  }
  function curb(p: Frame, x: number, y: number, k: number) {
    const { m, placed, rect, line, ellipse, patch, label, halo } = p
    const { order: o, p: order } = m
    assertRule(o && order?.phase)
    const { phase } = order
    const removed = phase === 'opened',
      fixed = ['repaired', 'checked'].includes(phase)
    placed(x, y, k, () => {
      if (o.kind === 0) {
        ellipse(0, -81, 94, 94, ink)
        tread(p, 0, -89, 81)
        if (!removed) {
          line(37, -54, 48, -43, '#889ca9', 7)
          line(45, -46, 51, -39, '#342532', 4)
          if (!fixed && m.kit) {
            for (let j = 0; j < 5; j++) ellipse(51 + (j % 2) * 4, -40 - j * 5, 4, 4, '#99deff8f')
          }
        }
        if (['quote', 'checked'].includes(phase) || m.kit) {
          wire(p, [50, -42, 66, -32, 85, -39, 91, -91], 4, '#c16e38')
          meter(p, 92, -109, !fixed, fixed ? '230' : '156', 25)
        }
      } else if (o.kind === 1) {
        for (let j = 0; j < 7; j++) {
          sheet(p, -99 + j * 29, -155, 28, 134, j % 2 ? '#835642' : '#905d41')
          patch(-96 + j * 29, -150, 19, 123, grime, 42, 2, 13)
        }
        rect(-100, -80, 205, 9, ink)
        if (!removed) {
          const sh = fixed ? 0 : 14
          p.path([-95, -74, 0, -74 - sh, 94, -74], '#1a2836', 19)
          p.path([-95, -76, 0, -76 - sh, 94, -76], '#b8b4a6', 15)
          p.path([-95, -82, 0, -82 - sh, 94, -82], ice)
          for (const u of [-76, 76]) bolt(p, u, -76, 6, fixed)
          if (m.kit || phase === 'checked') {
            sheet(p, -48, -71, 98, 14, '#d4caa4')
            for (let j = 0; j < 21; j++) rect(-44 + j * 4, -70, 1, j % 5 ? 3 : 7, ink)
          }
        }
      } else {
        sheet(p, -101, -162, 205, 144, '#345268')
        sheet(p, -47, -153, 94, 30, '#111e30')
        label(0, -137, (phase === 'checked' ? '0' : fixed ? '10' : '18') + ' kg', 19, fixed ? mint : sun)
        for (let j = 0; j < 4; j++)
          wire(
            p,
            [-95, -99 + j * 6, -73, -98 + j * 6, -41, -89 + j * 6, -22, -90 + j * 6],
            4,
            ['#bb5737', '#b79c46', '#171d2c', '#2a8885'][j]
          )
        sheet(p, 10, -104, 75, 40, '#233041')
        for (let j = 0; j < 4; j++) rect(16 + j * 16, -98, 7, 22, gold)
        if (!removed) {
          sheet(p, -42, -105, 91, 43, '#465361')
          for (let j = 0; j < 5; j++) rect(-39 + j * 6, -100, 3, 33, ink)
          rect(6, -104, 12, 40, fixed ? '#26877b' : '#75523c')
          if (!fixed && m.kit) patch(-22, -90, 34, 19, ['#6ca386', '#91b793'], 31, 3, 3)
          if (fixed) halo(21, -81, 27, '#9ef9b53f')
        }
        if (phase === 'repaired') {
          sheet(p, -17, -57, 34, 23, ink)
          sheet(p, -37, -52, 74, 47, '#4c535e')
          label(0, -28, '10 kg', 14, white)
        }
      }
    })
  }
  function service(p: Frame) {
    const { m, w, h, small, ledge, edge, hit, label, line, rect, ellipse, halo, patch } = p
    const { s, p: job, order: o, incident, shop, call } = m
    assertRule(o && job?.phase)
    const { phase } = job
    const owner = o.owner
    const dims = A.dims(m.own)
    const k = Math.min(
      (w * (small ? 0.89 : 0.52)) / (owner ? 249 : 223),
      (ledge - p.top - 11) / (owner ? dims.rear : 181),
      1.38
    )
    const xx = small ? w * 0.5 : w * 0.643,
      y = ledge - 10
    if (!m.road) {
      lamp(p, w * 0.27, 58)
      lamp(p, w * 0.68, 60)
      hoist(p, xx - 102 * k, y, 11, m.harbor ? '#176a71' : '#993731')
      hoist(p, xx + 102 * k, y, 11, m.harbor ? '#176a71' : '#993731')
    } else {
      if (m.own) {
        const zoom = small
          ? Math.min(0.71, (ledge - p.top - 122) / (dims.height + 10))
          : Math.min((w * 0.457) / 334, (ledge - p.top - 39) / (dims.height + 10))
        car(p, small ? 8 : 0, small ? ledge - 131 : ledge - 23, Math.max(0.45, zoom), 16, true)
      }
      for (let i = 0; i < 2; i++) {
        const x = small ? 21 + i * 34 : 70 + i * 75
        p.shape([x - 13, y, x - 3, y - 38, x + 3, y - 38, x + 13, y], '#dc522f')
        rect(x - 6, y - 19, 13, 6, white)
        rect(x - 16, y - 3, 32, 5, ink)
      }
      rect(0, 0, w, h, '#0b1c322c')
    }
    const near = phase === 'review' || phase === 'quote' || phase === 'sight' || phase === 'checked'
    const bossWidth = Math.min((small ? 0.33 : 0.355) * w, 222, Math.max(120, ledge - p.top - 22))
    const bossX = small ? w * 0.105 : w * 0.196
    if (owner && near && !small) foreman(p, bossX, ledge + 4, bossWidth)
    const door = phase === 'pushed' || phase === 'checked' ? 0 : phase === 'snag' ? 6 : 15
    const points = owner
      ? [
          [xx - 86 * k, y - 134 * k],
          [xx + 102 * k, y - 57 * k],
        ]
      : o.kind === 0
        ? [
            [xx - 40 * k, y - 93 * k],
            [xx + 52 * k, y - 43 * k],
          ]
        : o.kind === 1
          ? [
              [xx - 74 * k, y - 75 * k],
              [xx + 74 * k, y - 75 * k],
            ]
          : [
              [xx - 31 * k, y - 83 * k],
              [xx + 38 * k, y - 82 * k],
            ]
    ellipse(xx, y + 1, 113 * k, 10, '#0817268f')
    if (owner) rear(p, xx, y, k, 16, door, phase === 'checked')
    else curb(p, xx, y, k)
    if (m.own)
      tag(
        p,
        small ? w * 0.5 : w * 0.205,
        small ? p.top - 12 : p.top + 8,
        '我的车 · ' + required(m.own).name,
        ink,
        mint,
        small ? 12 : 13
      )
    if (owner && !['sight', 'review', 'quote'].includes(phase)) {
      const [u, v] = points[o.slot]
      if (phase === 'opened') {
        ellipse(u, v, 8, 8, '#121a25')
        rect(u - 5, v - 3, 8, 5, '#393e45')
        patch(u - 11, v - 9, 21, 17, ['#875437ad', '#7f5241cd', '#e9daac69'], 20, 3)
      } else {
        sheet(p, u - 11, v - 5, 22, 10, '#a9b8af', 1)
        if (phase !== 'installed') {
          bolt(p, u, v, 7, true)
          const rod = xx + (21 + door * 0.79) * k
          rect(rod + 6, y - 84 * k, 6, 2, '#f8e8c5')
          patch(rod + 5, y - 84 * k, 6, 4, ['#fff5bd94', '#bd895684'], 5, 3)
        }
      }
    }
    if (phase === 'sight' || phase === 'snag') {
      const op = phase === 'sight' ? 'trace' : 'correct'
      const i0 = phase === 'sight' ? o.slot : 1 - o.slot
      for (const [i, [x, t]] of points.entries()) {
        const a = x + (i ? -18 : 18)
        rect(a - 16, t - 8, 32, 17, '#e7dcc7')
        rect(a - 15, t - 7, 30, 14, '#f8f1d3')
        if (i0 === i) {
          patch(a - 12, t - 6, 24, 11, ['#6d96b6', '#7fa3b7'], 16, 3, 1)
          if (op === 'correct') {
            p.path([a - 13, t - 7, a - 4, t - 2, a - 4, t + 9, a + 10, t + 9], ink, 5)
            line(a - 4, t - 5, a + 8, t + 6, '#444b4d', 2)
          }
        } else rect(a - 11, t - 5, 22, 10, '#355886')
        focus(p, a, t, 22)
        target(p, op, i, (i ? '下' : '上') + '端试纸 · ' + (i === i0 ? '浅印' : '深印'), a, t, 54, 52)
      }
    } else if (phase === 'installed') {
      for (const [i, [x, t]] of points.entries()) {
        bolt(p, x, t, 9, i !== o.slot)
        if (i === o.slot) {
          rect(x - 12, t + 15, 8, 2, fire)
          rect(x + 3, t + 11, 10, 2, sun)
          halo(x, t, 29, '#ffe78c40')
        }
        focus(p, x, t, 17)
        target(
          p,
          'secure',
          i,
          (i ? '右端' : '左端') + (i === o.slot ? ' · 漆线断开' : ' · 划线对齐'),
          x,
          t,
          44,
          44
        )
      }
    } else if (phase === 'repaired' || phase === 'pushed' || phase === 'arrived') {
      const a = owner ? xx + (21 + door * 0.79) * k : xx + k * [52, -74, 0][o.kind],
        b = owner ? y - 86 * k : y - k * [43, 75, phase === 'arrived' ? 83 : 29][o.kind]
      const operation = phase === 'arrived' ? 'inspect' : phase === 'pushed' || !owner ? 'verify' : 'push'
      const name =
        phase === 'arrived'
          ? required(call).inspect
          : owner
            ? operation === 'push'
              ? '推合尾门'
              : '回拉把手'
            : required(call).verify
      focus(p, a, b, 24)
      target(p, operation, null, name, a, b, 66, 56, { source: operation })
      tag(p, a, b + 38, name, ink, white)
    }
    if (['opened', 'installed', 'repaired'].includes(phase) || m.topic === 'watch') {
      const [x, t] = points[o.slot]
      p.arm = {
        x,
        y: t,
        side: o.slot ? 1 : -1,
        k: small ? 0.84 : 1.24,
        kind: phase === 'opened' ? 'driver' : phase === 'installed' ? 'socket' : 'spanner',
      }
    }
    if (phase === 'opened') {
      const v = small ? xx : w * 0.205,
        t = small ? y - 13 : p.top + 40
      tag(p, v, t, '旧件 · ' + o.parts[o.size], '#603930', white, 13)
      tray(
        p,
        o.parts.map((name, i) => ({
          name,
          go: 'install:' + i,
          opt: { source: 'part', part: i },
          paint: (a: number, b: number) => {
            if (owner) {
              for (let j = 0; j <= i; j++) sheet(p, a - 18, b + 2 - j * 4, 36, 8, '#939792', 1)
              ellipse(a, b + 2 - i * 4, 6, 3, ink)
            } else if (o.kind === 0) {
              line(a - 8, b + 6, a - 6, b - 5 - i * 4, ink, 8)
              line(a - 7, b - 5 - i * 4, a + (i === 2 ? 12 : -7), b - 11 - i * 4, gold, 4)
              ellipse(a - 8, b + 7, 13, 4, ink)
            } else if (o.kind === 1) sheet(p, a - 26 - i * 3, b - 5, 50 + i * 6, 10, '#abbbb8')
            else {
              sheet(p, a - 19, b - 8, 39, 16, '#263e4e')
              for (let j = 0; j < i + 2; j++) rect(a - 15 + j * 8, b - 5, 4, 9, sun)
            }
          },
        }))
      )
    } else if (phase === 'review') {
      worktop(p, ledge, true)
      const x = small ? w * 0.5 : w * 0.582
      const width = small ? w * 0.89 : 346
      const xx = x - width / 2
      slip(p, xx + 6, ledge + 13, width, edge - ledge - 9, true)
      slip(p, xx, ledge + 5, width, edge - ledge - 9)
      label(xx + 13, ledge + 22, '检修 · 存根联', 13, shadow, 'left')
      if (!small) {
        slip(p, bossX - 49, ledge + 35, 98, 43)
        label(bossX, ledge + 57, '请师傅复核', 14, fire)
      } else tag(p, xx + width - 50, ledge - 11, '请师傅复核', ink, mint, 13)
      hit(
        'strike:shop',
        '请师傅复核工单',
        small ? xx + width - 50 : bossX,
        small ? ledge - 11 : ledge + 40 - bossWidth * 0.45,
        small ? 96 : bossWidth * 0.7,
        small ? 39 : bossWidth * 0.92 + 80
      )
      label(x + width / 2 - 57, ledge + 22, '¥' + o.invoice.reduce((n, item) => n + item[1], 0), 15, fire)
      for (const [i, [name, cost]] of o.invoice.entries()) {
        const y = ledge + 44 + i * 31
        const ghost = i === o.extra
        const pen = ghost ? '#8d7261' : '#43302a'
        if (ghost) {
          label(xx + 19, y - 2, name, 14, '#7e645332', 'left')
          patch(xx + 16, y - 7, 117, 14, ['#7f50394a', '#915c293a'], 26, 3, 1)
        }
        label(xx + 18, y, name, 14, pen, 'left')
        label(xx + width * 0.55, y, ghost ? (m.harbor ? '船台' : '出租') : '尾门', 11, pen)
        label(x + width / 2 - 57, y, '¥' + cost, 14, ghost ? pen : fire)
        line(xx + 8, y + 13, x + width / 2 - 8, y + 13, '#96331d59')
        hit('strike:' + i, '核对' + name + ' ¥' + cost, x, y, width - 16, 31)
      }
    } else if (phase === 'quote') {
      worktop(p, ledge, true)
      const x = small ? w * 0.53 : w * 0.61,
        b = (ledge + edge) / 2
      const width = small ? w * 0.86 : 311
      const cost = owner ? shop.price : required(incident).price,
        headline = owner ? '尾门检修' : required(incident).remedy
      slip(p, x - width / 2, b - 39, width, 77)
      label(x - width / 2 + 12, b - 24, headline, small ? 13 : 15, shadow, 'left')
      label(x - width / 2 + 12, b - 4, '工料合计 ¥' + cost, small ? 15 : 16, '#932f29', 'left')
      label(x - width / 2 + 12, b + 18, '含复验 · 共 ' + o.total + ' 分钟', small ? 12 : 13, '#5c362b', 'left')
      const sx = x + width / 2 - 43
      sheet(p, sx - 30, b - 17, 61, 34, '#983529')
      label(sx, b, '签单', 16, white)
      line(sx - 31, b + 24, sx + 29, b + 21, '#412e25', 2)
      hit('authorize', '签单 · 支付 ¥' + cost, sx, b, 73, 60)
      if (!small) keys(p, bossX, b, 1.15)
    } else if (phase === 'checked') {
      worktop(p, ledge, true)
      const x = small ? w * 0.29 : w * 0.43,
        t = (ledge + edge) * 0.5
      slip(p, x - 71, t - 26, 142, 53)
      label(x, t - 10, owner ? '尾门试锁通过' : required(call).reading, 14, '#253547')
      label(x, t + 9, '已收 ¥' + (owner ? shop.price : required(incident).price), 14, fire)
      const a = small ? w * 0.8 : w * 0.68
      keys(p, a, t - 6, 1.25)
      tag(p, a, t + 17, '签收取车', ink, white, 13)
      hit('collect', '签收取车 · 5 分', a, t, 82, 54)
    } else {
      const stage = ['opened', 'installed', 'repaired', 'snag', 'pushed'].indexOf(phase)
      worktop(p, ledge, true)
      const t = (ledge + edge) * 0.5
      if (phase === 'arrived') {
        if (s.items.tool) {
          const a = w * 0.23
          tool(p, a, t - 9, ['rag', 'blade', 'torch'][o.kind], 1.2)
          tag(p, a, t + 15, '自带工具', ink, white)
          hit('@kit', required(call).tool, a, t, 77, 54, { selected: m.kit })
        }
        const x = w * 0.68
        slip(p, x - 59, t - 24, 118, 51)
        label(x, t - 7, '到场 · 流动检修', 13, ink)
        label(x, t + 10, '验车 5 分钟', 12, fire)
      } else if (stage >= 0) {
        const x = small ? w * 0.3 : w * 0.48
        slip(p, x - 71, t - 27, 143, 56)
        label(x, t - 10, '已收 ¥' + (owner ? shop.price : required(incident).price), 13, '#8e362b')
        label(
          x,
          t + 10,
          owner ? ['拆隔垫', '调合页', '紧固上脂', '试锁返修', '锁舌入槽'][stage] : required(call).work[stage],
          13,
          shadow
        )
        const a = small ? w * 0.76 : w * 0.68
        if (phase === 'installed') {
          tool(p, a, t - 10, 'torch', 1.1)
          hit('@handle', '照向漆线断开的螺丝', a, t, 87, 52, { source: 'secure' })
          tag(p, a, t + 13, '工灯', ink, white)
        } else {
          tool(p, a, t - 9, 'spanner', 1.26)
          hit('@watch', '再看师傅操作', a, t, 87, 55)
          tag(p, a, t + 14, '回看整修', ink, white)
        }
      } else {
        const x = w * 0.48
        slip(p, x - 78, t - 25, 156, 53)
        label(x, t - 7, '尾门 · 试纸验车', 13, shadow)
        label(x, t + 10, '比一比蓝油印', 13, fire)
      }
    }
  }
  function paint(canvas: HTMLCanvasElement, m: Model, sub: HTMLElement) {
    const { clientWidth: width, clientHeight: height } = canvas
    const scale = Math.min(height / 432, width / 316)
    const pixels = CampPixel.create(canvas, 72 + m.s.loc, Math.ceil(width / scale), Math.ceil(height / scale))
    const { w, h } = pixels
    const hits: Hit[] = []
    const p: Frame = {
      ...pixels,
      m,
      small: w < 540,
      top: 0,
      edge: 0,
      ledge: 0,
      floor: 0,
      hits,
      hit: (go, label, x, y, b, d, opt = {}) => hits.push({ go, label, x, y, w: b, h: d, ...opt }),
    }
    p.top = Math.ceil((width <= 560 ? 70 : 57) / scale) + 16
    p.edge = h - Math.max(42, Math.ceil((sub.offsetHeight + 18) / scale))
    p.ledge = p.edge - (p.small ? 78 : 83)
    if (!m.p) p.ledge = p.edge - (p.small ? 135 : 96)
    if (m.p?.phase === 'review') p.ledge -= 51
    if (m.p?.phase === 'quote') p.ledge -= 6
    p.floor = Math.round(p.ledge - (p.small ? 67 : 66))

    A.workshop(p, m)
    if (!m.p) lobby(p)
    else if (m.order) service(p)
    else {
      assertRule(m.u && m.q)
      const live = Object.assign(p, { m: { ...m, u: m.u, q: m.q } })
      if (m.u.fitted.length === m.q.parts.length) recheck(live)
      else if (!m.u.diagnosed) {
        if (m.u.height !== m.q.height) lift(live)
        else inspect(live)
      } else board(live)
    }
    return p
  }
  return Object.freeze({ paint })
}
export type WorkshopBayApi = ReturnType<typeof createWorkshopBay>
