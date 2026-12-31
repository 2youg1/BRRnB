import { required } from './garage-state.ts'
import type { WorkshopArtApi } from './workshop-art'
import type { GarageApi } from './garage'
import type { PowerBayArtApi, Frame, Model, Drag, Props, BayApi } from './power-bay-art'
import type { PowerBayBenchApi } from './power-bay-bench-view'
import type { Box } from './room-elements'
import type { WorkOrder } from './power-bay-order'
import { interior } from './cargo-space.ts'
import { assertRule } from './rejection.ts'
type Work = Frame & { m: Model & { r: WorkOrder } }
function active(p: Frame): p is Work {
  return !!p.m.r
}
type Dependencies = {
  PowerBay: BayApi
  PowerBayArt: PowerBayArtApi
  PowerBayBench: PowerBayBenchApi
  WorkshopArt: WorkshopArtApi
  Garage: GarageApi
}

export function createPowerBayTools(deps: Dependencies) {
  const P = deps.PowerBay,
    B = deps.PowerBayBench
  const { metal, part, tag, truck, mechanic, studs, cable, timber, colors } = deps.PowerBayArt
  const { ink, black, blue, iron, silver, light, paper, white, gold, orange, red, mint, teal, grain } = colors
  const A = deps.WorkshopArt
  const names = { wall: '前壁轨', tail: '尾架', floor: '地板', glass: '窗槽', roof: '顶梁' }
  function button(
    p: Frame,
    x: number,
    y: number,
    w: number,
    text: string,
    go: string,
    tone: string = teal,
    props: Props = {}
  ) {
    const h = Math.max(Math.ceil(44 / p.scale), p.f + 14)
    metal(p, x - w / 2, y - h / 2, w, h, tone)
    p.label(x, y, text, p.f, white)
    p.hit(go, text, x, y, w, h, props)
  }
  function boltHead(p: Frame, x: number, y: number, r: number, c?: string) {
    p.ellipse(x, y + 2, r + 3, r + 3, ink)
    p.ellipse(x, y, r + 2, r + 2, c || iron)
    p.ellipse(x, y, r, r, silver)
    p.ellipse(x, y, r - 2, r - 2, ink)
    A.hex(p, x, y, r - 4, c || iron)
    A.hex(p, x, y, r - 7, blue)
    p.line(x - r * 0.4, y - r * 0.5, x + r * 0.4, y - r * 0.5, light, 2)
  }
  function plate(p: Frame, x: number, y: number, w: number, h: number) {
    const { s, own } = p.m
    const { rect, patch, fade } = p
    const c = own ? '#' + own.box : iron
    metal(p, x - 4, y - 4, w + 8, h + 9, c)
    fade(x, y, w, h, '#effafb21', '#0009265e')
    rect(x, y + h - 16, w, 8, own ? '#' + own.stripe : teal)
    rect(x, y + h - 16, w, 2, '#ffffc55c')
    for (let i = x + 7; i < x + w - 8; i += 18) {
      rect(i, y + 1, 4, 3, ink)
      rect(i, y + 1, 2, 2, light)
      rect(i, y + h - 7, 4, 3, ink)
      rect(i, y + h - 7, 2, 1, silver)
    }
    patch(x, y, w, h, grain, (w * h) / 62, 4)
    metal(p, x + 6, y + 10, w - 12, h - 30, blue)
    rect(x + 11, y + 14, w - 22, h - 41, black)
    fade(x + 13, y + 17, w - 26, h - 46, '#364454', '#122235')
    const style = p.m.stage
    if (['wire', 'probe', 'dial', 'flow'].includes(style)) B.harness(p, x, y, w, h, style)
    if (!p.narrow && s.retrofit?.installed.cell) {
      const id = p.m.plate + ' · ' + (own?.drive === 'electric' ? '纯电' : '汽油')
      tag(p, x + w - 60, y + h - 10, id, light)
    }
  }
  function scene(p: Work) {
    const { m, w, ledge, top } = p
    return truck(p, w / 2, ledge - 21, w * 0.91, ledge - top - 17 - (m.stage === 'mount' ? 31 : 0))
  }
  function ruler(p: Work) {
    const { m, w, ledge, edge, rect, line, path } = p
    const car = required(scene(p))
    const length = P.length(m.s)
    const x = car.start,
      x2 = car.end,
      y = car.mid + 3
    for (const u of [x, x2]) {
      line(u, car.roof - 4, u, car.bottom + 8, ink, 3)
      line(u, car.roof - 4, u, car.bottom + 8, gold, 1)
      path([u - 6, y - 33, u, y - 24, u + 6, y - 33], ink, 5)
      path([u - 6, y - 34, u, y - 25, u + 6, y - 34], gold, 3)
    }
    tag(p, (x + x2) / 2, car.roof - 5, '量到尾门内沿', white, blue)
    const U = w * 0.1,
      V = w * 0.9
    metal(p, U - 14, ledge + 10, V - U + 28, 36, ink)
    rect(U - 2, ledge + 15, V - U + 4, 26, '#cfab68')
    rect(U - 2, ledge + 15, V - U + 4, 5, '#f9d77c')
    for (let i = 0; i <= 360; i += 5) {
      const px = U + ((V - U) * i) / 360
      rect(px, ledge + 15, 1, i % 20 ? 5 : 11, ink)
      if (i % 60 === 0) p.label(px - (i === 360 ? 7 : 0), ledge + 33, String(i), 11, ink)
    }
    for (const [a, b, Y, max] of [
      [x, x2, y, length],
      [U, V, ledge + 28, 360],
    ]) {
      p.hit(
        'retrofitview:tape:' + max,
        '拉卷尺，方向键移尺',
        a + (b - a) / 2,
        Y,
        b - a + 39,
        Math.max(45, 58 / p.scale),
        { slide: { a, b, max }, handle: 'tape' }
      )
    }
    const cy = edge - 24
    button(p, w * 0.16, cy, Math.min(w * 0.27, 95), '− 1 cm', 'retrofitview:shift:left', iron)
    button(p, w * 0.84, cy, Math.min(w * 0.27, 95), '＋ 1 cm', 'retrofitview:shift:right', iron)
    p.g.tape = { x, x2, y, length, U, V, cy }
  }
  function tape(p: Work, n: number) {
    const { x, x2, y, length, U, V, cy } = required(p.g.tape)
    const X = Math.min(p.w - 19, x + ((x2 - x) * n) / length)
    const { rect, ledge, line, w } = p
    rect(x, y - 8, X - x, 17, ink)
    rect(x, y - 6, X - x, 12, '#f7d35f')
    for (let i = 0; i < n; i += 5) {
      const u = x + ((x2 - x) * i) / length
      if (u < X) rect(u, y - 6, 1, i % 20 ? 4 : 8, i % 50 ? ink : red)
    }
    metal(p, x - 4, y - 11, 7, 24, silver)
    part(p, X + 4, y, 0.84, 'measure')
    line(X, y - 22, X, y + 20, red, 2)
    const u = U + ((V - U) * n) / 360
    line(u, ledge + 11, u, ledge + 42, red, 2)
    p.shape([u - 6, ledge + 8, u + 6, ledge + 8, u, ledge + 16], red)
    tag(p, w / 2, cy, n + ' cm', Math.abs(length - n) <= 2 ? mint : gold, ink, 1.25)
  }
  function stock(p: Work) {
    const { w, m, edge, top, rect, ledge, f, narrow } = p
    const { s, q, r } = m
    assertRule(q)
    const t = P.stock(s, r)
    const middle = narrow ? Math.min(ledge - 9, top + 115) : top + 86
    const ww = Math.min(w - 26, 430)
    const sheet = w * 0.5 - ww * 0.5
    metal(p, sheet, top + 4, ww, middle - top - 2, '#e0c28c')
    p.patch(sheet + 3, top + 6, ww - 6, middle - top - 10, ['#9e59354a', '#fff1b947'], 120)
    rect(sheet + 7, top + 8, 2, middle - top - 11, '#a34434')
    for (let y = top + 20; y < middle; y += 21) rect(sheet + 11, y, ww - 15, 1, '#aa7d5063')
    p.label(w / 2, top + f + 6, q.name + '  ¥' + (q.fee || ('refund' in q ? q.refund : 0) || 0), f + 1, ink)
    p.label(w / 2, top + 2.25 * f + 10, t.title + '  ' + t.value, f + 2, '#8f3024')
    const spec = narrow && m.spec.length > 17 ? m.spec.slice(0, 17) : m.spec
    p.label(w / 2, top + 3.55 * f + 11, spec, f, '#324358')
    metal(p, w * 0.5 - 27, top - 1, 54, 8, iron)
    const start = middle + 14
    const base = edge - f * 0.72 - 23
    const trayWidth = Math.min(w * 0.92, 582)
    const span = trayWidth / 3
    const k = Math.max(0.54, Math.min(span / 94, (base - start - 44) / 70, 1.85))
    timber(p, start)
    B.shelf(p, start, base, span)
    for (let i = 0; i < 3; i++) {
      const x = w * 0.5 + (i - 1) * span
      const v = base - 26 * k - 13
      const key = r.a === 'service' && t.options[i] === '风机网' ? 'fan' : r.a
      if (t.title === '厢长适配') {
        const ratio = [0.73, 0.86, 1.01][i]
        B.bracket(p, x, v - k * 28, span, i)
        p.placed(x, v, 1, () => {
          p.ctx.scale(ratio, 1)
          part(p, 0, 0, k, key)
        })
      } else {
        part(p, x, v, k, key)
        const xx = x + 18 * k,
          yy = v - 20 * k
        p.line(xx - 11, yy - 6, xx, yy, white, 2)
        metal(p, xx - 5, yy, 13, 17, [teal, red, iron][i])
        p.rect(xx - 2, yy + 3, 6, 3, paper)
        p.rect(xx - 2, yy + 8, 6, 1, ink)
      }
      tag(p, x, base + 6, t.options[i], ink, paper, 1.02)
      const height = Math.max(62, k * 58 + 43)
      p.hit('retrofit:take:' + i, '取件 · ' + t.options[i], x, base - height / 2 + 18, span - 5, height, {
        stock: key,
      })
    }
    p.g.stock = { dropY: start }
  }
  function birdsEye(p: Work, x: number, y: number, maxW: number, maxH: number, rail: 'wall' | 'tail') {
    const s = p.m.s
    const q = interior(s.bed, s.locker, deps.Garage.model(s), rail)
    const k = Math.min(maxW / q.length, maxH / q.width)
    const dx = x - k * q.length * 0.5,
      dy = y - k * q.width * 0.5
    metal(p, dx - 2, dy - 2, q.length * k + 4, q.width * k + 4, '#245261')
    for (let i = 1; i < q.length; i++) p.rect(dx + i * k, dy, 1, k * q.width, '#a8efe34f')
    for (let i = 1; i < q.width; i++) p.rect(dx, dy + i * k, q.length * k, 1, '#a8efe34f')
    const block = (v: Box | null | undefined, c: string, edge: string) => {
      if (!v) return
      const u = dx + v.x * k,
        b = dy + v.y * k,
        ww = v.w * k,
        hh = v.h * k
      p.rect(u, b, ww, hh, edge)
      p.rect(u + 1, b + 1, ww - 2, hh - 2, c)
    }
    block(q.bed, '#976c4b', paper)
    block(q.locker, '#ad5538', '#f29360')
    block(q.rack, '#bb8435', gold)
    if (!q.rack) p.rect(dx - 3, dy, 3, q.width * k, mint)
  }
  function mounting(p: Work) {
    const { m, w, edge, narrow, f, ledge } = p
    const { s, r } = m
    const car = required(scene(p))
    const sites = P.site(s, r)
    const end = car.end
    const points = {
      wall: [car.start + 22, car.mid],
      tail: [end - 12, car.mid],
      roof: [(car.start + end) * 0.5, car.roof + 6],
      glass: [car.x + 63 * car.k, car.base - 89 * car.k],
      floor: [(car.start + end) * 0.5, car.bottom - 3],
    }
    for (const side of sites) {
      const [x, y] = points[side]
      p.rect(x - 12, y - 9, 24, 18, '#07121db0')
      for (const d of [-1, 1]) {
        p.path([x - 14, y + 4 * d, x - 14, y + 11 * d, x - 6, y + 11 * d], gold, 2)
        p.path([x + 14, y + 4 * d, x + 14, y + 11 * d, x + 6, y + 11 * d], gold, 2)
      }
      tag(p, x, y - 24, side === 'tail' && r.a === 'seal' ? '门框' : names[side], paper)
      p.hit('retrofit:place:' + side, '装到' + names[side], x, y - 7, Math.max(55, f * 3 + 10), 54, {
        spot: side,
      })
    }
    const cy = ledge + (edge - ledge) * 0.45
    if (P.mounts(r.a)) {
      for (const [u, rail] of [
        [0.18, 'wall'],
        [0.82, 'tail'],
      ] as const) {
        birdsEye(p, w * u, cy, w * 0.27, 49, rail)
        const txt = rail === 'wall' ? '贴墙壁轨' : '落地尾架'
        tag(p, w * u, cy + 35, txt, rail === 'wall' ? mint : gold)
        if (sites.includes(rail)) p.hit('retrofit:place:' + rail, txt, w * u, cy + 5, w * 0.3, 77, { spot: rail })
      }
    }
    part(p, w / 2, cy, Math.min(1.35, w / 295), r.a)
    tag(p, w / 2, cy + 35, '试装', white, blue)
    p.hit('retrofitview:ask', '拿起样件', w / 2, cy, w * 0.26, 62, { stock: r.a, mount: true })
    if (!narrow && sites.length === 1 && !P.mounts(r.a)) {
      tag(p, w * 0.22, cy, required(m.q).name)
      tag(p, w * 0.78, cy, '厢长 ' + r.cm + ' cm', mint)
    }
  }
  function slip(p: Work) {
    const { top, w, edge, ledge, narrow } = p
    const count = required(p.m.text).length
    const width = Math.min(w - 18, narrow ? w - 18 : 480),
      x = (w - width) / 2
    const b = Math.min(edge - 205, Math.max(top + 14, ledge + 6))
    const y = Math.max(top + 9, Math.min(b, edge - count * (p.f + 4) - 104))
    timber(p, y - 14)
    if (!narrow) mechanic(p, w * 0.91, y + 82, 0.92)
    const h = edge - y
    metal(p, x - 5, y - 4, width + 10, h + 7, '#513031')
    p.rect(x, y, width, h, '#f4daa1')
    p.fade(x, y, width, h, '#fff1c365', '#d8aa6b29')
    p.patch(x, y, width, h, ['#8c654d24', '#ffffce70'], (width * h) / 48, 3)
    p.rect(x + 8, y + 6, 2, h - 11, '#bc5641')
    p.rect(x + 11, y + 6, 1, h - 11, '#be654b67')
    for (let j = 0; j < width - 5; j += 5) p.rect(x + j, y + h - 3, 1, 2, '#ad7862')
    metal(p, w / 2 - 46, y - 7, 92, 12, '#526079')
    studs(p, w / 2 - 45, y - 8, 90, 13)
    p.form = { x: x + 16, y: y + 8, w: width - 24, h: h - 10 }
    if (!narrow) {
      for (let i = 0; i < 3; i++) part(p, w * 0.075, edge - i * 69 - 41, 1.17, ['service', 'seal', 'measure'][i])
      A.tool(p, w * 0.91, edge - 58, 'spanner', 1.26)
    }
  }
  function rail(p: Work, x: number, y: number, w: number, target: number, n: number, unit: string) {
    const { rect, line, label } = p
    const tol = P.tol(p.m.r)
    metal(p, x - 8, y - 17, w + 16, 35, '#31404f')
    rect(x, y - 10, w, 22, ink)
    rect(x, y - 6, w, 12, '#f0d28e')
    rect(x + (w * (target - tol)) / 100, y - 9, w * tol * 0.02, 18, '#258a76')
    for (let i = 0; i <= 100; i += 2) rect(x + (w * i) / 100, y - 6, 1, i % 10 ? 3 : 7, blue)
    line(x + (w * n) / 100, y - 13, x + (w * n) / 100, y + 10, red, 3)
    label(x + w / 2, y + 30, n + unit, p.f + 2, white)
  }
  function lever(p: Work, jack: boolean) {
    const { w, m, top, edge, rect, ledge, f } = p
    const { s, r } = m
    const v = P.span(s, r)
    const label = jack ? '托盘对齐' : '扭力扳手'
    const unit = jack ? ' cm' : ' N·m'
    const name = jack ? (r.a === 'return' ? '回收托盘' : '吊装电池') : m.q?.name || '驻车电池'
    const ww = Math.min(w - 34, 484),
      x = (w - ww) / 2
    plate(p, x, top + 5, ww, ledge - top + 2)
    tag(p, w * 0.5, top + 24, name + ' · ' + label, light)
    const target = '刻线 ' + v + unit + '  ±' + P.tol(r)
    tag(p, w * 0.5, top + 31 + f, target, gold, ink)
    if (jack) {
      const u = w * 0.28
      metal(p, u - 9, top + 49, 18, edge - top - 65, iron)
      rect(u - 4, top + 51, 8, edge - top - 70, ink)
      for (let j = top + 52; j < edge - 26; j += 8) rect(u - 8, j, 3, 5, silver)
      p.g.lift = { x: u, y: edge - 34, span: edge - top - 114, ww }
      const h = p.g.lift.span,
        b = p.g.lift.y
      const guide = b - (h * v) / 100
      metal(p, u - 40, guide - 7, 47, 14, orange)
      p.line(u - 26, guide, w * 0.86, guide, gold, 2, 4)
      p.hit('retrofitview:jack', '升降托盘，方向键调高度', w * 0.5, b - h / 2, w * 0.82, h + 50, {
        handle: 'jack',
        slide: { a: b, b: b - h, max: 100, vertical: true },
      })
    } else {
      const d = Math.min(64, ww * 0.15, (ledge - top - 67) * 0.47),
        cy = top + (ledge - top) * 0.57
      const b = edge - 49
      const stuck = r.bolt > v + P.tol(r)
      boltHead(p, w / 2, cy, d, stuck ? red : iron)
      part(p, w / 2 - d * 1.68, cy, 0.85, r.a)
      const width = Math.min(w * 0.74, 395)
      p.g.wrench = { x: w / 2, y: cy, d, w: width, b }
      if (stuck)
        button(
          p,
          w * 0.5,
          edge - 25,
          Math.min(w * 0.75, 212),
          r.a === 'collect' ? '棘轮回零' : '棘轮回零 · 返工 2 分',
          'retrofit:ratchet:0',
          red
        )
      else
        p.hit('retrofitview:ratchet', '扳动棘轮，方向键调扭力', w / 2, (cy + b) / 2, w * 0.87, b - cy + 64, {
          handle: 'ratchet',
          slide: { a: w / 2 - width / 2, b: w / 2 + width / 2, max: 100 },
        })
    }
  }
  function lift(p: Work, n: number) {
    const { x, y, span } = required(p.g.lift)
    const { rect, edge, w } = p
    const b = y - (span * n) / 100
    const px = w * 0.55
    metal(p, x - 15, b - 9, 32, 21, orange)
    metal(p, x, b, w * 0.51, 10, silver)
    rect(x + 12, b + 1, w * 0.39, 3, iron)
    part(p, px, b - Math.min(40, w * 0.074), Math.min(2.03, w / 290), 'battery')
    for (const u of [px - 26, px + 26]) {
      p.line(u, b - 44, px, Math.min(b - 60, p.top + 55), ink, 4)
      p.line(u, b - 44, px, Math.min(b - 60, p.top + 55), paper)
    }
    tag(p, w * 0.84, edge - 16, n + ' cm', paper)
  }
  function wrench(p: Work, n: number) {
    const { x, y, w, d, b } = required(p.g.wrench)
    const { s, r } = p.m
    const u = x + w * 0.5 * (n / 50 - 1),
      z = Math.min(b - 17, y + d + 63)
    const stroke = (c: string, k: number) => p.path([x, y, (x + u) / 2, (y + z) / 2, u, z], c, k)
    stroke(ink, 15)
    stroke(iron, 12)
    stroke(silver, 8)
    stroke(light, 3)
    p.line(x * 0.3 + u * 0.7, y * 0.3 + z * 0.7, u, z, ink, 19)
    p.line(x * 0.3 + u * 0.7, y * 0.3 + z * 0.7, u, z, orange, 14)
    p.line(x * 0.3 + u * 0.7, y * 0.3 + z * 0.7, u, z, gold, 5)
    boltHead(p, x, y, Math.min(25, d * 0.65))
    const a = (n - 50) / 24
    p.line(x, y, x + 11 * Math.sin(a), y - 11 * Math.cos(a), gold, 3)
    if (r.bolt <= P.span(s, r) + P.tol(r)) rail(p, x - w / 2, b, w, P.span(s, r), n, ' N·m')
    else tag(p, x, b - 22, '过紧 · 锁止', paper, red)
  }
  function insulate(p: Work) {
    const { w, m, edge, top, rect, f, label } = p
    const { s, r } = m
    const filter = r.a === 'service'
    const wid = Math.min(w - 38, 500),
      body = Math.min(edge - top - 83, 233)
    const x = (w - wid) / 2,
      y = top + 14
    plate(p, x, y, wid, body)
    B.surface(p, x, y, wid, body, r.a)
    const c = y + body * 0.5
    const step = (wid - 47) / 4
    const marks = P.marks(s, r)
    const item = filter ? '滤芯槽' : required(m.q).name
    tag(p, w * 0.5, y + 22, item + ' · ' + (filter ? '扫掉冰渣毛絮' : '找透光处压实'), white)
    for (let i = 0; i < 4; i++) {
      const u = x + 23 + step * i
      const dirty = marks.includes(i) && !r.marks.includes(String(i))
      metal(p, u, c - 27, step - 4, 54, filter ? iron : blue)
      if (filter) {
        rect(u + 3, c - 23, step - 10, 46, ink)
        for (let j = u + 5; j < u + step - 8; j += 5) rect(j, c - 20, 2, 41, silver)
        if (dirty) {
          p.patch(u + 4, c - 15, step - 11, 31, ['#985b34', '#d8ae79', '#917456', '#c9f4fa'], 112, 6, 3)
          for (let j = u + 10; j < u + step - 12; j += 7)
            p.shape([j - 6, c - 21, j + 6, c - 21, j, c - 1 + p.rand(26)], light)
        }
      } else {
        rect(u + 2, c - 13, step - 7, 27, ink)
        rect(u + 2, c + 3, step - 7, 7, '#518688')
        rect(u + 5, c - 14, step - 12, 5, silver)
        if (dirty) {
          p.halo(u + step / 2, c, step * 0.58, '#ffc95fba')
          rect(u + 6, c - 1, step - 15, 3, '#fffbea')
          p.line(u + 12, c + 2, u + 21, c + 16, '#fff7b7')
          p.line(u + 33, c - 2, u + 39, c - 20, '#fff7b7')
        }
      }
      p.rect(u + step * 0.5 - f - 3, c + 35, 2 * f + 6, f + 4, ink)
      label(
        u + step * 0.5,
        c + 37 + f * 0.5,
        r.marks.includes(String(i)) ? '已合' : String(i + 1),
        f,
        r.marks.includes(String(i)) ? mint : light
      )
      p.hit(
        'retrofit:press:' + i,
        (filter ? '清理' : '压实') + (i + 1) + ' 段',
        u + step * 0.5,
        c,
        step - 1,
        68,
        { press: i, dirty }
      )
    }
    const cy = (edge + y + body) / 2
    if (filter) {
      if (r.marks.length < 2) brush(p, w * 0.23, cy + 3, 0.95)
      else part(p, w * 0.23, cy, 1, 'service')
    } else B.roller(p, w * 0.23, cy + 6, 1.23)
    button(p, w * 0.66, cy, Math.min(160, w * 0.51), filter ? '推进新滤芯' : '闭合检漏', 'retrofit:roll', teal)
    p.hit(
      'retrofitview:ask',
      filter ? (r.marks.length < 2 ? '扫滤槽' : '取干滤芯') : '拿压辊',
      w * 0.23,
      cy,
      78,
      55,
      { finish: true }
    )
  }
  function brush(p: Frame, x: number, y: number, k: number) {
    p.placed(x, y, k, () => {
      const { line } = p
      line(1, 0, 32, -33, ink, 11)
      line(0, 0, 32, -33, orange, 8)
      line(0, -1, 31, -33, gold, 3)
      line(-18, -9, 12, 14, ink, 10)
      for (let i = 0; i < 16; i++)
        line(-18 + i * 2, -9 + i * 1.5, -27 + i * 2, 2 + i * 1.5, i % 3 ? paper : '#9f734a', 2)
      line(-18, -11, 12, 12, silver, 7)
      line(-18, -13, 12, 10, light, 2)
    })
  }
  function probe(p: Work) {
    const { m, w, edge, top, rect, ellipse, path } = p
    const { pad } = P.wiring(m.s, m.r)
    const width = Math.min(w - 27, 514),
      x = (w - width) / 2,
      base = edge - 86
    const y = top + 4,
      h = base - y
    plate(p, x, y, width, h)
    const middle = y + h * 0.51
    p.g.probe = { base, pad }
    const d = Math.min((width - 24) * 0.107, h * 0.179)
    tag(p, w / 2, y + 28, '检修窗 · 已断电', mint)
    for (let i = 0; i < 3; i++) {
      const u = w / 2 + (i - 1) * width * 0.28
      B.terminal(p, u, middle, d, i)
      const ring = (n: number, c: string) => ellipse(u, middle, d * n, d * n, c)
      ring(1.07, ink)
      ring(1, '#867566')
      ring(0.97, '#d3a45f')
      ring(0.86, blue)
      ring(0.75, black)
      ring(0.67, '#ca7745')
      ring(0.56, '#f8ba6d')
      ring(0.45, '#583e39')
      ring(0.34, '#ef9b44')
      ring(0.26, paper)
      rect(u - d * 0.45, middle - 2, d * 0.9, 5, ink)
      path(
        [u - d * 0.72, middle - d * 0.72, u - d * 0.32, middle - d * 0.92, u + d * 0.14, middle - d * 0.95],
        paper,
        2
      )
      if (i === pad) {
        for (let j = 0; j < 250; j++) {
          const a = p.rand(628) * 0.01,
            r = (d * 0.95 * p.rand(100)) / 100
          rect(
            u + Math.cos(a) * r,
            middle + Math.sin(a) * r,
            p.rand(5) + 1,
            p.rand(5) + 1,
            p.pick(['#985827', '#5e3b30', '#295650', '#6ba383', '#c3cec0'])
          )
        }
      } else {
        p.halo(u - 7, middle - 7, d * 0.7, '#fff6ae77')
        ellipse(u - d * 0.32, middle - d * 0.36, 4, 2, '#fffadb')
      }
      tag(p, u, middle + d + 16, ['A', 'B', 'C'][i], white)
      p.hit(
        'retrofit:brush:' + i,
        '清理端子 ' + ['A', 'B', 'C'][i] + (i === pad ? ' · 绿锈' : ' · 光亮'),
        u,
        middle,
        2 * d + 10,
        2 * d + 10,
        { pad: i }
      )
    }
    brush(p, w * 0.335, edge - 32, 1.04)
    p.hit('retrofitview:ask', '拿起铜丝刷', w * 0.335, edge - 38, 83, 64, { brush: true })
    tag(p, w * 0.53, edge - 36, '铜丝刷', paper)
    const device = B.toolBox(p, w * 0.76 - 43, edge - 72, 86, 55)
    B.reading(p, device, false, '0.00 V', 0)
    if (!p.narrow) {
      part(p, w * 0.127, edge - 42, 1.01, m.r.a)
      B.drive(p, w * 0.89, edge - 41, m.own?.drive === 'electric', 0.83)
    }
  }
  function wiring(p: Work) {
    const { w, m, edge, top, ellipse, rect } = p
    const { columns, broken, limit } = P.wiring(m.s, m.r)
    const width = Math.min(w - 17, 635),
      height = edge - top - 66
    const x = (w - width) / 2,
      y = top + 1
    const dx = (width - 60) / (columns + 1)
    const dy = Math.max(44 / p.scale, Math.min(76, (height - 98) / 2.73))
    const mid = y + height * 0.5
    const start = x + 30,
      end = x + width - 30
    plate(p, x, y, width, height)
    const rows = []
    const routeY = mid + dy + 20
    const trayY = mid - dy - 18
    for (const b of [trayY, routeY]) {
      metal(p, start + 15, b - 5, end - start - 30, 10, blue)
      for (let i = start + 21; i < end - 20; i += 8) rect(i, b - 3, 3, 4, '#5c6d7e')
    }
    for (let i = 0; i < columns; i++) {
      const u = start + (i + 1) * dx,
        row = []
      cable(p, u - 7, trayY, u - 13, routeY, 7, teal, 5)
      cable(p, u + 9, trayY, u + 13, routeY, 4, red, 5)
      metal(p, u - 9, trayY, 18, routeY - trayY, iron)
      rect(u - 5, trayY + 6, 10, routeY - trayY - 10, blue)
      for (let j = trayY + 8; j < routeY - 3; j += 7) rect(u - 3, j, 6, 3, '#546978')
      B.screw(p, u, trayY, 3)
      B.screw(p, u, routeY, 3)
      for (let j = 0; j < 3; j++) {
        const cy = mid + (j - 1) * dy
        const bad = broken[i] === j
        ellipse(u, cy, 15, 15, black)
        ellipse(u, cy - 2, 13, 13, bad ? '#983f32' : silver)
        ellipse(u, cy - 2, 10, 10, bad ? '#532736' : blue)
        if (bad) {
          const span = 8
          p.line(u - span, cy - span - 2, u + span, cy + span - 2, paper, 3)
          p.line(u - span, cy + span - 2, u + span, cy - span - 2, paper, 3)
        } else {
          rect(u - 10, cy - 3, 20, 6, ink)
          rect(u - 7, cy - 10, 4, 13, '#b7d5d1')
          rect(u + 4, cy - 10, 4, 13, '#b7d5d1')
          rect(u - 5, cy + 5, 11, 2, mint)
        }
        row.push({ x: u, y: cy })
        p.hit(
          'retrofit:clip:' + j,
          '第 ' + (i + 1) + ' 列 · ' + ['上', '中', '下'][j] + (bad ? ' · 封闭' : '扣'),
          u,
          cy,
          Math.min(dx * 0.92, 60),
          Math.min(dy * 0.93, 57),
          { clip: i, row: j, bad }
        )
      }
      rows.push(row)
    }
    for (const u of [start, end]) {
      metal(p, u - 17, mid - 23, 34, 48, iron)
      boltHead(p, u, mid, 13, u === start ? orange : teal)
    }
    const instruction =
      m.r.a === 'charge' ? '驻车桩 · 送电前检查' : m.r.a === 'cabin' ? '外放线 · 送电前检查' : '工位断电 · 查线槽'
    tag(p, w / 2, y + 35, instruction, mint)
    const label = m.r.a === 'charge' ? '电桩' : m.r.a === 'cabin' ? '动力' : '电源'
    tag(p, start, mid - dy, label, white)
    tag(p, end, mid - dy, m.r.a === 'fan' ? '风机' : m.r.a.startsWith('unit') ? '暖器' : '电座', mint)
    const last = m.r.cable.length
    const tip = last ? rows[last - 1][+m.r.cable[last - 1]] : { x: start, y: mid }
    p.hit('retrofitview:ask', '拉出线头', tip.x, tip.y, Math.max(38, 44 / p.scale), Math.max(36, 44 / p.scale), {
      plug: true,
    })
    p.g.wire = { rows, start, end, mid, limit, tip, columns }
    const cy = edge - 26
    button(p, w * 0.8, cy, Math.min(w * 0.33, 111), '退一扣', 'retrofit:undo', iron)
  }
  function lead(p: Work, drag: Drag | null) {
    const { rows, start, mid, columns, end, limit } = required(p.g.wire)
    let last = { x: start, y: mid }
    const value = p.m.r.cable + (drag?.wire || '')
    for (let i = 0; i < value.length; i++) {
      const pt = rows[i][+value[i]]
      cable(p, last.x, last.y, pt.x, pt.y, 7, gold, 5)
      p.rect(pt.x - 4, pt.y - 9, 8, 17, iron)
      p.rect(pt.x - 3, pt.y - 9, 3, 16, silver)
      last = pt
    }
    const x = value.length === columns ? end : drag?.plug ? drag.x : last.x
    const y = value.length === columns ? mid : drag?.plug ? drag.y : last.y
    if (x !== last.x || y !== last.y) cable(p, last.x, last.y, x, y, 10, drag?.error ? red : gold, 5)
    metal(p, x - 9, y - 7, 19, 14, orange)
    p.rect(x - 3, y - 5, 2, 11, gold)
    p.rect(x + 8, y - 4, 8, 9, black)
    p.rect(x + 10, y - 3, 9, 3, paper)
    p.rect(x + 10, y + 2, 9, 3, paper)
    const nodes = [1, ...Array.from(value, Number), 1]
    const spare = limit - columns - nodes.slice(1).reduce((n, row, j) => n + Math.abs(row - nodes[j]), 0)
    const message = value.length + '/' + columns + ' 扣 · ' + (spare ? '余线 ' + spare + ' 折' : '线已拉紧')
    tag(p, p.w * 0.305, p.edge - 26, message, spare ? paper : gold)
    if (value.length < columns) {
      const xx = rows[value.length][0].x
      for (let j = 0; j < 3; j++) {
        const reason = P.route(p.m.s, { ...p.m.r, cable: value }, j)
        if (reason) continue
        const cy = rows[value.length][j].y - 2
        p.line(xx - 31, cy - 5, xx - 24, cy, gold, 2)
        p.line(xx - 31, cy + 5, xx - 24, cy, gold, 2)
      }
    }
  }
  function dial(p: Work) {
    const { w, m, edge, top, ellipse, narrow, f } = p
    const { r, s } = m
    const { set } = P.wiring(s, r)
    const width = Math.min(w - 22, 536),
      y = top + 4,
      base = edge - 66
    const left = (w - width) / 2,
      h = base - y
    plate(p, left, y, width, h)
    const u = left + width * 0.32,
      v = y + h * 0.57
    const radius = Math.min(width * 0.137, h * 0.206)
    const x = left + width * 0.735
    const unit = m.rating
    const headline = r.a === 'charge' ? '驻车桩' : r.a === 'cabin' ? '外放座' : '工位试电'
    tag(p, w / 2, y + 27, headline + ' · 铭牌 ' + unit[set], paper)
    ellipse(u, v, radius + 6, radius + 6, ink)
    ellipse(u, v, radius + 5, radius + 5, silver)
    ellipse(u, v, radius + 1, radius + 1, blue)
    for (let j = 0; j < 4; j++) {
      const a = (j - 1.5) * 0.93
      const sin = Math.sin(a),
        cos = Math.cos(a)
      const d = radius + 19
      const cx = u + sin * d,
        cy = v - cos * d
      tag(p, cx, cy, String(j), r.dial === j ? ink : light, r.dial === j ? gold : ink)
      p.hit(
        'retrofit:turn:' + j,
        j + ' 档 · ' + unit[j],
        cx,
        cy,
        Math.min(44, d * 0.81),
        Math.min(44, d * 0.81),
        { gear: j }
      )
      p.line(u + sin * (radius - 6), v - cos * (radius - 6), u + sin * radius, v - cos * radius, paper, 2)
    }
    p.hit('retrofitview:rotate', '旋钮 · 左右转动', u, v, radius * 2, radius * 2, { knob: true })
    const wide = width > 397 && h > 245
    const screenWidth = Math.min(122, width * 0.29)
    const screenHeight = Math.max(52, Math.min(76, h * 0.24))
    const screenY = Math.min(y + h * 0.21, v - 64 - screenHeight * 0.55)
    const sx = left + width * 0.7
    const meter = B.toolBox(p, sx - screenWidth / 2, screenY, screenWidth, screenHeight)
    p.g.dial = { x: u, y: v, r: radius, meter }
    const source = m.own?.drive === 'electric'
    const by = y + h - 69
    const driveX = left + width * 0.59
    if (wide || h > 253) {
      B.drive(p, driveX, by, source, 0.73)
      tag(
        p,
        driveX,
        by + 21,
        source ? (r.a === 'cabin' ? '外放回路' : '动力隔离') : '汽油机停机',
        source ? mint : silver,
        ink,
        0.86
      )
      part(p, left + width * 0.79, by, 0.9, r.a)
    }
    for (let a = 0; a <= 24; a++) {
      const theta = (a - 12) * 0.125
      const thick = a % 8 ? 2 : 4
      p.line(
        u + Math.sin(theta) * (radius - 11),
        v - Math.cos(theta) * (radius - 11),
        u + Math.sin(theta) * (radius - 11 + thick),
        v - Math.cos(theta) * (radius - 11 + thick),
        silver
      )
    }
    const bad = r.trip
    const leverX = x + width * 0.042
    if (bad) tag(p, leverX, v - 27, '保护跳开', paper, red)
    const size = Math.max(45, Math.min(width * 0.156, 77))
    const hinge = x - size * 0.5 - 15
    metal(p, hinge, v - 11, 11, 50, iron)
    for (let j = 0; j < 3; j++) p.rect(hinge + 1, v - 6 + j * 15, 8, 5, silver)
    if (bad) {
      metal(p, hinge - 20, v - 7, 21, 44, red)
      for (let j = 0; j < 5; j++) p.line(hinge - 19, v + 1 + j * 8, hinge - 5, v - 4 + j * 8, gold, 3)
    } else {
      p.path([hinge, v - 9, hinge - 11, v - 21, hinge - 11, v + 25, hinge, v + 39], silver, 2)
    }
    metal(p, x - size * 0.5, v - 9, size, 45, iron)
    p.rect(x - size * 0.45, v - 6, size * 0.9, 38, black)
    p.rect(x - size * 0.35, v - 3, size * 0.7, 32, bad ? red : teal)
    p.rect(x - size * 0.32, v - 1, size * 0.64, 14, bad ? orange : '#42ad88')
    p.label(x, v + 13, bad ? '复位' : '试电', f, white)
    p.hit(bad ? 'retrofit:reset' : 'retrofit:test', bad ? '断电复位' : '合闸试电', x, v + 14, size + 5, 50)
    if (r.a === 'cabin') {
      for (const [j, n] of [10, 20, 30].entries()) {
        const center = w * 0.5 + (j - 1) * Math.min(w * 0.31, 127)
        button(
          p,
          center,
          edge - 26,
          Math.min(117, w * 0.295),
          '留' + n + 'km',
          'retrofit:reserve:' + n,
          r.distance === n ? teal : iron
        )
      }
    } else {
      const desc = narrow ? '退线' : '拆回上一个扣'
      button(p, w * 0.8, edge - 26, Math.min(w * 0.32, 136), desc, 'retrofit:undo', iron)
      tag(p, w * 0.314, edge - 26, '1 ' + unit[1] + '  2 ' + unit[2] + '  3 ' + unit[3], white)
    }
  }
  function turn(p: Work, n: number) {
    const { x, y, r, meter } = required(p.g.dial)
    const a = (n - 1.5) * 0.93
    p.ellipse(x, y + 2, r * 0.75, r * 0.75, black)
    p.ellipse(x, y, r * 0.73, r * 0.73, '#526774')
    p.ellipse(x, y - 3, r * 0.64, r * 0.64, iron)
    p.line(x, y, x + Math.sin(a) * r * 0.83, y - Math.cos(a) * r * 0.83, ink, 10)
    p.line(x, y, x + Math.sin(a) * r * 0.83, y - Math.cos(a) * r * 0.83, gold, 5)
    p.ellipse(x, y, 5, 5, light)
    const { trip } = p.m.r
    const label = trip ? '0.0 V' : n ? p.m.rating[n] : '断开'
    B.reading(p, meter, !!n && !trip, label, p.tick, trip)
    const color = trip ? red : n ? mint : silver
    p.ellipse(x, y + r - 10, 4, 4, ink)
    p.ellipse(x, y + r - 11, 3, 3, color)
    if (n) p.halo(x, y + r - 10, 12, trip ? '#ea452488' : '#79ffd860')
  }
  function flow(p: Work) {
    const { m, w, top, edge, narrow, rect } = p
    const { r } = m
    const width = Math.min(w - 27, 545),
      x = (w - width) / 2,
      y = top + 6,
      h = edge - top - 90
    plate(p, x, y, width, h)
    const cy = y + h * 0.48
    const ev = r.a === 'cabin'
    if (ev) B.drive(p, x + width * 0.26, cy + 82, true, 0.86)
    else part(p, x + width * 0.26, cy + 82, 0.89, 'charge')
    part(p, x + width * 0.74, cy + 82, 0.89, 'battery')
    const from = x + width * 0.26 + 23,
      to = x + width * 0.74 - 25
    cable(p, from, cy + 78, to, cy + 78, 16, orange, 5)
    for (const u of [from, to]) {
      metal(p, u - 3, cy + 73, 8, 10, iron, 1)
      rect(u - 2, cy + 74, 3, 8, silver)
    }
    metal(p, x + 30, cy - 54, width - 60, 106, '#636971')
    rect(x + 35, cy - 49, width - 70, 96, '#0b282f')
    const text = r.a === 'cabin' ? '动力电  →  驻车电' : '驻车桩  →  驻车电'
    tag(p, w / 2, y + 26, text, mint)
    tag(
      p,
      w / 2,
      y + 31 + p.f,
      (ev ? '留 ' + r.distance + ' km' : '回温后送电') + ' · ' + Math.round(m.s.cabinAir?.cell ?? 20) + '℃',
      paper
    )
    const xx = w * (r.a === 'cabin' ? 0.36 : 0.5)
    const b = edge - 35,
      bw = Math.min(199, w * 0.59)
    cable(p, x + 11, cy + 44, xx - bw * 0.42, b, 19, orange, 7)
    button(p, xx, b, bw, narrow ? '按住送电' : '按住电闸送电', 'retrofitview:feed', teal, { feed: true })
    if (r.a === 'cabin') button(p, w * 0.825, b, Math.min(w * 0.27, 106), '停机', 'retrofit:stop', red)
    p.g.flow = { y: cy, w: width, from, to }
  }
  function meter(p: Work, n = 0) {
    const { y, w, from, to } = required(p.g.flow)
    const r = p.m.r
    assertRule(r.due)
    const v = Math.min(r.due, r.sent + P.spacing(r.a) * n)
    const text = v * 5 + ' / ' + r.due * 5 + ' Wh'
    p.label(p.w / 2, y - 23, text, p.f + 3, mint)
    for (let i = 0; i < 28; i++)
      p.rect(p.w / 2 - w * 0.35 + i * w * 0.025, y - 3, w * 0.021, 18, i / 28 < v / r.due ? mint : '#275059')
    const time = Math.ceil((r.due - v) / P.spacing(r.a))
    p.label(p.w / 2, y + 31, '余 ' + time + ' 分钟', p.f, white)
    const t = (p.tick % 22) / 22
    tag(p, p.w / 2, y + 69, n ? '合闸' : '断开', n ? mint : silver)
    if (n) {
      const x = from + (to - from) * t,
        b = y + 78 + 64 * t * (1 - t)
      p.rect(x - 4, b - 3, 8, 6, mint)
      p.halo(x, b, 17, '#9dffcd88')
    }
  }
  function receipt(p: Work) {
    const { m, ledge, w, narrow, edge, top, rect } = p
    if (m.own) truck(p, w * 0.4, ledge - 9, w * 0.68, ledge - top - 19)
    if (m.open) mechanic(p, w * 0.856, ledge, Math.min(1.37, (ledge - top - 9) / 150, w / 343))
    else part(p, w * 0.83, ledge - 30, 1.3, m.r.a)
    const mode =
      m.r.a === 'fan' ? 'fan' : m.r.a === 'service' ? 'defrost' : m.r.a.startsWith('unit') ? 'warm' : ''
    if (mode && p.car)
      p.g.vent = {
        mode,
        x: p.car.start + 18 * p.car.k,
        y: p.car.roof + 36 * p.car.k,
        k: Math.min(1.2, p.car.k * 0.98),
      }
    const width = Math.min(narrow ? w - 24 : w * 0.62, 450)
    const x = narrow ? (w - width) / 2 : w * 0.085
    const y = ledge + 7,
      h = edge - y - (narrow ? 54 : 4)
    metal(p, x, y, width, h, '#efcf9b')
    rect(x + 4, y + 4, 2, h - 9, '#d67c52')
    for (let i = 0; i < 3; i++)
      p.label(x + width * 0.5, y + h * (0.2 + 0.29 * i), required(m.receipt)[i], p.f, i ? ink : '#8e342b')
    const end = narrow ? w * 0.5 : w * 0.824
    const center = narrow ? edge - 25 : ledge + 61
    button(p, end, center, narrow ? 178 : 139, P.mobile(m.r.a) ? '收线取票' : '收好工单', 'retrofit:leave', teal)
    if (!narrow) A.keys(p, end, center - 28, 1.12)
  }
  function draw(p: Frame) {
    assertRule(active(p))
    switch (p.m.stage) {
      case 'measure':
        return ruler(p)
      case 'stock':
        return stock(p)
      case 'mount':
        return mounting(p)
      case 'slip':
        return slip(p)
      case 'lift':
        return lever(p, true)
      case 'bolt':
        return lever(p, false)
      case 'seal':
        return insulate(p)
      case 'probe':
        return probe(p)
      case 'wire':
        return wiring(p)
      case 'dial':
        return dial(p)
      case 'flow':
        return flow(p)
      case 'receipt':
        return receipt(p)
    }
  }
  function live(p: Frame, drag: Drag | null, preview: number | null) {
    const { r, stage } = p.m
    if (stage === 'receipt' && p.g.vent) {
      const { x, y, k, mode } = required(p.g.vent)
      B.vent(p, x, y, k, mode, p.tick)
    }
    if (active(p)) {
      if (stage === 'measure') tape(p, drag?.value ?? preview ?? p.m.r.cm)
      if (stage === 'lift') lift(p, drag?.value ?? preview ?? 0)
      if (stage === 'bolt') wrench(p, drag?.value ?? preview ?? p.m.r.bolt)
      if (stage === 'wire') lead(p, drag)
      if (stage === 'dial') turn(p, drag?.value ?? p.m.r.dial)
      if (stage === 'flow') meter(p, drag?.minutes)
    }
    if (drag?.moved) {
      if (drag.item.finish) {
        for (const h of p.hits)
          if (h.dirty && drag.stroke.includes(String(h.press))) {
            const width = h.w - 10
            p.rect(h.x - width / 2, h.y - 13, width, 26, ink)
            p.rect(h.x - width / 2, h.y - 6, width, 14, teal)
            p.rect(h.x - width / 2, h.y - 5, width, 3, mint)
            p.label(h.x, h.y + 9, '✓', p.f, white)
          }
        if (r?.a !== 'service') B.roller(p, drag.x - 2, drag.y, 1.12)
        else if (r.marks.length === 2) part(p, drag.x, drag.y, 1, 'service')
        else brush(p, drag.x + 14, drag.y - 3, 1.09)
      }
      if (drag.brush) brush(p, drag.x + 14, drag.y - 3, 1.09)
      if (drag.stock) part(p, drag.x, drag.y - 6, 1.01, drag.stock)
    }
  }
  return Object.freeze({ draw, live })
}
export type PowerBayToolsApi = ReturnType<typeof createPowerBayTools>
