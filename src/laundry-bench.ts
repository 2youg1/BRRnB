import { context2d, type Pixels } from './camp-pixel.ts'
import type { LaundryApi } from './laundry'
import { LaundryArt as A } from './laundry-art.ts'
import type { Frame, Grid, Drag, Scene } from './laundry-room'
type Dependencies = { Laundry: LaundryApi }
export function createLaundryBench(deps: Dependencies) {
  const L = deps.Laundry
  const { ink, navy, sun, white, mint, red, paints, metal, circle } = A
  const local = 'laundryview:',
    cmd = 'laundry:'
  const program = ['fine', 'plain', 'heavy']
  const edges: Readonly<Record<string, string>> = L.edges
  const rpm = [600, 800, 1000]
  const center = (p: Pixels, x: number, y: number, r: number, color: string) => {
    circle(p, x + 1, y + 2, r + 1, ink)
    circle(p, x, y, r + 1, ink)
    circle(p, x, y, r, metal[2])
    circle(p, x, y - 1, r - 2, metal[4])
    circle(p, x, y, r - 3, color)
  }
  const first = (v: Scene) => ({ ...v.s, t: v.order?.at ?? v.s.t })
  const ticket = (
    v: Frame,
    x: number,
    y: number,
    w: number,
    h: number,
    title: string,
    body: string,
    detail = ''
  ) => {
    A.paper(v.p, x - w / 2, y - h / 2, w, h)
    v.note(
      x,
      y,
      w * 0.95,
      '<b>' + title + '</b><span>' + body + '</span>' + (detail ? '<span>' + detail + '</span>' : ''),
      'lw-writing lw-copy'
    )
  }
  const clip = (p: Pixels, x: number, y: number, k = 1, lit = false) => {
    const a = lit ? paints[4] : paints[2]
    A.board(p, x - 4 * k, y - 7 * k, 8 * k, 15 * k, a[2], 1)
    p.rect(x - 3 * k, y - 6 * k, 2 * k, 14 * k, a[3])
    p.line(x - 3 * k, y, x + 3 * k, y, a[1], 2)
    p.line(x - 3 * k, y - 1, x + 3 * k, y - 1, a[4])
    p.rect(x - 2 * k, y + 5 * k, k, 3 * k, a[1])
  }
  const label = (x: number, y: number) => '第' + (y + 1) + '行第' + (x + 1) + '列'
  const pos = (g: Grid, n: number): [number, number] => [
    g.x + ((n % 4) + 0.5) * g.cell,
    g.y + (Math.floor(n / 4) + 0.5) * g.cell,
  ]
  const ratio = (a: number, b: number, c: number) => Math.max(b, Math.min(a, c))
  const tip = (v: Frame, msg: string) => {
    const error = v.job?.error || (v.m?.tags && v.m.warning)
    const late = L.shops[v.s.loc] && L.closing(v.s) - v.s.t <= 20 * 60
    const clock = late ? '离打烊 ' + Math.ceil((L.closing(v.s) - v.s.t) / 60) + ' 分　' : ''
    v.tell(clock + (error || msg), error ? 'lw-error' : '')
  }
  function slip(v: Frame) {
    const { compact: c, p, w, top, dh, q, job: f } = v
    if (!q || !f) return
    const x = w * 0.143
    if (!c) {
      ticket(
        v,
        x,
        top + dh * 0.31,
        w * 0.24,
        dh * 0.465,
        q.guest,
        q.request,
        (f.rework ? '返工　' : '') + '工钱 ¥' + q.wage
      )
      if (q.job === 'fold') {
        const size = Math.min(w * 0.154, dh * 0.35)
        A.quilt(p, x, top + dh * 0.762, size, size * 0.83, q.number)
        v.note(x, top + dh * 0.966, w * 0.22, L.motifs[q.number] + ' · 样张', 'lw-plain')
      }
    } else if (q.job === 'fold') {
      A.quilt(p, x + 0.01 * w, top * 0.703, w * 0.205, w * 0.17, q.number)
      v.note(w * 0.85, top * 0.69, w * 0.26, '对花<br>看左样', 'lw-tag')
    } else v.note(w * 0.222, top * 0.7, w * 0.39, q.name + ' ¥' + q.wage, 'lw-tag')
  }
  function socks(v: Frame) {
    const { p, w, job: f, q, top, dh, compact: c, pad, hot, note, live } = v
    if (!q || q.job !== 'sock' || !f || !('top' in f)) return
    slip(v)
    const count = f.top.length
    const x = c ? w * 0.5 : w * 0.62
    const span = w * (c ? 0.974 : 0.694)
    const width = Math.min(span / count, c ? span * 0.3 : dh * 0.39)
    const shallow = !c && dh < pad * 5.8
    const size = Math.min(width * 0.79, dh * (shallow ? 0.182 : 0.227))
    const y1 = top + dh * 0.095,
      y2 = top + dh * (shallow ? 0.493 : 0.54)
    const left = x - width * count * 0.5
    const rope = (y: number, low = false) => {
      p.line(x - span / 2, y + 1, x + span / 2, y + 1, ink, 4)
      p.line(x - span / 2, y, x + span / 2, y, low ? '#e69457' : '#c6ab8b', 2)
      p.line(x - span / 2, y - 1, x + span / 2, y - 1, low ? sun : white, 1, 4)
      for (const j of [-1, 1]) A.bolt(p, x + (j * span) / 2, y)
    }
    rope(y1, false)
    rope(y2, true)
    v.socks = { width, count }
    for (let i = 0; i < count; i++) {
      const cx = left + width * (i + 0.5)
      const title = '第' + (i + 1) + '夹，上排' + L.patterns[f.top[i]] + '，下排' + L.patterns[f.bottom[i]]
      const at = y1 + size * 0.59
      A.sock(p, cx, at, size, f.top[i])
      clip(p, cx + size * 0.12, y1, 1.15)
      note(cx, y1 + size * 1.28 + 7, width, L.patterns[f.top[i]], 'lw-plain')
      hot(cmd + 'clip:' + i, cx, at, width * 0.96, size * 1.37, '', title, 'lw-pair')
      hot(
        cmd + 'clip:' + i,
        cx,
        y2 + size * 0.58,
        width * 0.965,
        size * 1.36,
        '',
        title + '，横拉下绳',
        'lw-lower'
      )
      if (f.error && v.last?.value === String(i)) note(cx, y2 - 8, width * 0.8, '×', 'lw-tag lw-bad')
    }
    const dockY = top + dh * 0.931
    const offset = c ? Math.max(26, pad * 0.59) : Math.max(20, pad * 0.71)
    for (const d of [-1, 1])
      hot(
        cmd + 'turn:' + (d < 0 ? 'l' : 'r'),
        x + d * (span * 0.45 - offset * 0.5),
        dockY,
        offset * 1.69,
        pad * 0.91,
        d < 0 ? '◀' : '▶',
        d < 0 ? '左拉下绳' : '右拉下绳',
        'lw-brass',
        count < 2
      )
    const basketX = c ? x : w * 0.14
    const basketY = c ? dockY : top + dh * 0.801
    const basketW = c ? span * 0.56 : w * 0.204
    if (!c) {
      A.basket(p, basketX, basketY + basketW * 0.226, basketW, false, 0)
      note(basketX, basketY + basketW * 0.125, basketW * 0.886, '已夹 ' + f.clips.length + ' 双', 'lw-tag')
    }
    for (const [i, pair] of f.clips.entries()) {
      const cx = basketX + (i - (f.clips.length - 1) * 0.5) * basketW * 0.18
      const k = basketW * 0.174
      const y = basketY - (c ? 0 : basketW * 0.206)
      live((a, t, dt) => {
        const progress =
          i === f.clips.length - 1 && v.motion === 'clip' && !f.error ? Math.max(0, 1 - dt / 0.45) : 0
        const dx = progress ? (left + width * (Number(v.last?.value) + 0.5) - cx) * progress : 0
        const dy = (y2 - y) * progress - 39 * Math.sin(progress * Math.PI)
        const size = k + (width * 0.52 - k) * progress
        A.sock(a, cx + dx - 3, y + dy, size, pair[0])
        A.sock(a, cx + dx + 3, y + dy, size, pair[1])
        clip(a, cx + dx, y + dy - size * 0.476, 0.651, true)
      })
    }
    if (!c || !f.clips.length) note(x, dockY, span * 0.54, '绳上 ' + count + ' 双', 'lw-plain')
    live((a, t, dt) => {
      if (v.motion === 'clip' && !f.error && dt < 0.48) {
        const gap = left + width * (Number(v.last?.value) + 0.5) - width * 0.5
        for (const y of [y1, y2]) clip(a, gap, y, 1.05, true)
      }
      const d = v.drag
      const turn = d?.el.classList.contains('lw-lower') && d.moved
      const on =
        turn && d
          ? d.dx
          : !f.error && v.motion === 'turn'
            ? (v.last?.value[0] === 'r' ? -1 : 1) *
              Number(v.last?.value[1] || 1) *
              width *
              Math.max(0, 1 - dt * 5) ** 2
            : 0
      for (let i = 0; i < count; i++) {
        const shift = (((width * (i + 0.5) + on) % (width * count)) + width * count) % (width * count)
        const cx = left + shift
        const wiggle = t ? Math.sin(t * 3 + i) * 1.2 : 0
        A.sock(a, cx + wiggle, y2 + size * 0.59, size, f.bottom[i])
        clip(a, cx + size * 0.12, y2, 1.12, true)
        if (!turn) a.label(cx, y2 + size * 1.32 + 6, L.patterns[f.bottom[i]], c ? 13 : 11, white)
      }
    })
    const odd = q.swap.map((n) => L.patterns[n]).join('配')
    tip(v, '横拉下绳，对齐点夹。' + (odd ? '客人要' + odd + '，其余同花。' : '同花成双。每挪一格用 1 分钟。'))
  }
  function table(v: Frame, fold = false, clean = false) {
    const { p, w, top, dh, compact: c, pad, base, hot, job: f } = v
    const b = fold ? pad * (!c && dh < pad * 5.8 ? 0.546 : 0.93) : 0
    const max = c
      ? Math.min(w * 0.904 - b * 2, dh - pad * 1.24 - b * 2)
      : Math.min(w * 0.415, dh * (clean ? 0.92 : 0.857) - b * 2)
    const shirt = !fold && !clean && (v.q?.number === 3 || v.q?.number === 4)
    const size = Math.floor((max * (shirt ? (c ? 0.854 : 0.893) : 1)) / 4) * 4
    const x = Math.round((c ? 0.5 : clean ? 0.36 : 0.511) * w - size / 2)
    const y = Math.round(top + (dh - size - (c ? pad * 1.14 : 0)) * 0.5)
    const cell = size / 4
    const mid = x + size / 2
    const cy = y + size / 2
    if (clean) {
      A.board(p, x - 7, y - 7, size + 14, size + 14, '#688794')
      p.rect(x - 5, y - 5, size + 10, size + 10, metal[1])
    } else {
      const bw = size * (c ? 1.07 : 1.137),
        bh = size * 1.073
      if (!fold) {
        p.ellipse(mid + 2, cy + 4, bw * 0.553, bh * 0.536, '#130f218a')
        A.board(p, mid - bw * 0.5, cy - bh * 0.5, bw, bh, '#262e3b')
        A.fabric(p, mid - bw * 0.5 + 2, cy - bh * 0.5 + 2, bw - 4, bh - 5, 3)
      } else p.rect(x + 6, y + 8, size, size, '#0d12252e')
      const can = f && (('folds' in f && f.folds.length) || ('runs' in f && f.runs.length > 1))
      const keys = [
        ['undo', fold ? '松一折' : '喷水退熨', !can],
        ['lift', v.tools.lift ? '放回' : fold ? '透光看底' : '提起看路', false],
        ['ask:reset', '抖开重铺', !can],
      ]
      for (const [i, [a, text, off]] of keys.entries()) {
        const xx = c ? w * (0.18 + i * 0.32) : w * [0.813, 0.923, 0.859][i]
        const yy = c ? base - pad * 0.604 : top + dh * [0.251, 0.417, 0.801][i]
        const k = c ? pad * 0.635 : Math.min(w * 0.085, dh * 0.236)
        const py = c ? yy - k * 0.38 : yy - k * 0.166
        if (i === 0) {
          if (!fold) A.brush(p, xx, py, k, 1)
          else {
            A.fabric(p, xx - k * 0.426, py - k * 0.271, k * 0.864, k * 0.568, 2)
            clip(p, xx, py - k * 0.279, k * 0.018, true)
          }
        }
        if (i === 1) {
          const r = k * 0.33
          p.line(xx - r * 0.17, py + r * 0.71, xx - r * 0.17, py + r, ink, 4)
          p.line(xx - r * 0.67, py + r, xx + r * 0.41, py + r, ink, 5)
          circle(p, xx, py - r * 0.123, Math.floor(r), ink)
          circle(p, xx, py - r * 0.123, Math.floor(r) - 2, metal[2])
          circle(p, xx - 1, py - r * 0.18, Math.floor(r) - 4, v.tools.lift ? white : '#83b2ae')
          p.line(xx - r * 0.68, py - r * 0.23, xx - r * 0.22, py - r * 0.716, white, 2)
          if (v.tools.lift) p.halo(xx, py, k * 0.773, '#ffcb635c')
        }
        if (i === 2) {
          A.linen(p, xx, py + k * 0.235, k * 0.829, 4, 3)
          p.line(xx - k * 0.13, py - k * 0.171, xx + k * 0.12, py - k * 0.314, ink, 2)
        }
        hot(
          (i === 0 ? cmd : local) + a,
          xx,
          yy,
          c ? w * 0.3 : Math.min(w * 0.111, k * 1.47),
          c ? pad * 1.168 : k * 1.441,
          String(text),
          '',
          'lw-anchor lw-repair' + (i === 0 && !fold ? ' lw-mist' : ''),
          !!off
        )
      }
      if (!c)
        v.note(
          w * 0.868,
          top + dh * 0.061,
          w * 0.21,
          fold && f && 'folds' in f ? '已折 ' + f.folds.length + ' 道' : '从熨斗往尾签走',
          'lw-tag'
        )
    }
    v.grid = { x, y, size, cell, mid, cy }
    return v.grid
  }
  function wrinkles(p: Pixels, x: number, y: number, w: number, c: string[], i: number) {
    const { line, shape, path } = p
    const flip = (i * 379) % 11 > 5 ? -1 : 1
    const angle = [0.41, -0.63, 1.31, -0.06, -1.01, 0.155][(i * 233) % 6]
    const u = w * Math.cos(angle),
      v = w * Math.sin(angle)
    const at = (a: number, b: number): [number, number] => [x + u * a - v * b * flip, y + v * a + u * b * flip]
    const z = 0.076 + 0.011 * ((i * 7) % 12)
    shape(
      [
        ...at(-0.415, 0.05),
        ...at(-0.215, -0.228),
        ...at(0.027, -z),
        ...at(0.407, -0.125),
        ...at(0.043, 0.014),
        ...at(-0.168, -0.054),
      ],
      '#11233987'
    )
    path([...at(-0.414, 0.076), ...at(-0.207, -0.208), ...at(0.01, -z + 0.012), ...at(0.397, -0.13)], c[1], 2)
    path([...at(-0.411, 0.039), ...at(-0.22, -0.247), ...at(0.03, -z - 0.017), ...at(0.426, -0.176)], c[3], 2)
    line(...at(-0.212, -0.231), ...at(-0.02, -z), c[4])
    path([...at(-0.315, 0.201), ...at(-0.129, 0.008), ...at(0.029, 0.065), ...at(0.312, 0.034)], c[3], 2)
    line(...at(-0.126, 0.027), ...at(0.086, 0.08), c[4])
    shape(
      [...at(-0.37, 0.269), ...at(-0.09, 0.048), ...at(0.234, 0.079), ...at(0.096, 0.183), ...at(-0.066, 0.114)],
      c[1]
    )
    shape([...at(0.026, 0.324), ...at(0.144, 0.167), ...at(0.344, 0.118), ...at(0.076, 0.26)], '#0e173c6b')
    line(...at(0.058, 0.264), ...at(0.336, 0.093), c[3], 2)
    path([...at(-0.082, -0.366), ...at(0.068, -0.273), ...at(0.242, -0.294)], c[3])
  }
  function pressedEdge(p: Pixels, g: Grid, c: string[], n: number) {
    const { x, y, size: k, mid } = g
    const { line, shape, path, rect } = p
    const a = x + k,
      b = y + k
    const shirt = n === 3 || n === 4
    if (!shirt) {
      for (const j of [2, 4, 7]) {
        const edge = j === 2 ? c[1] : j === 7 ? c[4] : '#fff1cc99'
        const gap = j === 7 ? 2 : 0
        line(x + j, y + j, x + j, b - j, edge, 1, gap)
        line(a - j, y + j, a - j, b - j, edge, 1, gap)
        line(x + j, y + j, a - j, y + j, edge, 1, gap)
        line(x + j, b - j, a - j, b - j, edge, 1, gap)
      }
      if (n === 2)
        for (let i = x + 5; i < a - 4; i += 7) {
          p.ellipse(i, b + 1, 4, 5, '#bcab88')
          p.ellipse(i, b + 1, 4, 3, '#fff4cd')
          p.ellipse(i, b + 1, 1, 1, '#764d41')
          p.ellipse(i, y + 1, 4, 3, '#f5e7bf')
          p.ellipse(i, y + 1, 1, 1, '#635942')
        }
      return
    }
    rect(mid - 3, y, k * 0.024, k, c[2])
    line(mid - 4, y, mid - 4, b - 1, c[1], 2)
    line(mid + 3, y, mid + 3, b - 1, c[4], 1, 2)
    rect(mid - k * 0.104, y - k * 0.048, k * 0.208, k * 0.091, c[1])
    for (const d of [-1, 1]) {
      const amp = d * k
      const x0 = d < 0 ? x : a
      const pt = (u: number, v: number): [number, number] => [x0 + amp * u, y + k * v]
      const collar = (u: number, v: number): [number, number] => [mid + amp * u, y + k * v]
      const sleeve = [
        ...pt(-0.156, 0),
        ...pt(0.034, 0.026),
        ...pt(0.099, 0.126),
        ...pt(0.126, 0.326),
        ...pt(0.041, 0.391),
        ...pt(-0.02, 0.356),
        ...pt(-0.041, 0.08),
      ]
      shape(sleeve, c[2])
      path(sleeve.slice(0, 12), c[0], 2)
      shape(
        [
          ...pt(0.033, 0.314),
          ...pt(0.081, 0.191),
          ...pt(0.008, 0.15),
          ...pt(-0.02, 0.368),
          ...pt(0.046, 0.39),
          ...pt(0.121, 0.331),
        ],
        c[1]
      )
      path([...pt(0.037, 0.063), ...pt(0.063, 0.137), ...pt(0.099, 0.15)], c[3], 3)
      line(...pt(0.075, 0.168), ...pt(0.081, 0.223), c[4])
      line(...pt(0.027, 0.362), ...pt(0.121, 0.301), c[4], 2)
      line(...pt(0.024, 0.348), ...pt(0.119, 0.288), c[3], 1, 2)
      path([...pt(-0.134, 0), ...pt(-0.061, 0.062), ...pt(-0.028, 0.247), ...pt(0, 0.353)], c[1], 2)
      line(...pt(-0.055, 0.068), ...pt(-0.02, 0.251), c[4], 1, 2)
      line(...pt(-0.025, 0.326), ...pt(-0.014, 0.982), c[1], 2)
      line(...pt(-0.036, 0.338), ...pt(-0.024, 0.981), c[4], 1, 2)
      shape(
        [...collar(0, 0.066), ...collar(0.088, -0.075), ...collar(0.187, 0.023), ...collar(0.085, 0.132)],
        c[0]
      )
      shape(
        [...collar(0, 0.047), ...collar(0.088, -0.064), ...collar(0.171, 0.018), ...collar(0.079, 0.109)],
        c[4]
      )
      shape(
        [...collar(0.013, 0.045), ...collar(0.068, -0.037), ...collar(0.148, 0.018), ...collar(0.077, 0.093)],
        c[3]
      )
      line(...collar(0.169, 0.019), ...collar(0.08, 0.108), white, 1, 2)
    }
    line(x + 3, b - 5, a - 3, b - 5, c[1])
    line(x + 3, b - 8, a - 3, b - 8, c[4], 1, 2)
    for (let j = 1; j <= 4; j++) line(mid - 2, y + j * k * 0.213, mid + 1, y + j * k * 0.213, ink, 2)
  }
  function foliage(p: Pixels, x: number, y: number, w: number, i: number) {
    const { line, shape } = p
    const flip = i % 2 ? -1 : 1
    const at = (a: number, b: number): [number, number] => [x + w * a * flip, y + w * b]
    const leaf = (u: number, v: number) => {
      const pt = (a: number, b: number) => at(a * u - b * v, b * u + a * v)
      shape(
        [
          ...pt(0, 0),
          ...pt(0.29, -0.33),
          ...pt(0.39, -0.14),
          ...pt(0.71, -0.27),
          ...pt(0.73, -0.117),
          ...pt(1, 0),
          ...pt(0.57, 0.139),
          ...pt(0.49, 0.07),
          ...pt(0.25, 0.31),
        ],
        '#203c3e'
      )
      line(...pt(0.074, 0), ...pt(0.84, 0), '#bbcd73')
      line(...pt(0.33, 0), ...pt(0.511, -0.116), '#829355')
    }
    leaf(0.311, -0.1)
    leaf(0.18, 0.238)
    leaf(-0.082, 0.282)
    const r = Math.max(2, Math.floor(w * 0.041))
    for (const [dx, dy] of [
      [-0.038, 0.005],
      [0.018, -0.061],
      [0.059, 0.041],
    ] as const) {
      const [u, v] = at(dx, dy)
      circle(p, u + 1, v + 1, r + 1, '#512235')
      circle(p, u, v, r, '#ce5945')
      p.rect(u - 1, v - 1, 1, 1, '#f9b278')
    }
  }
  function printed(
    p: Pixels,
    x: number,
    y: number,
    w: number,
    c: string[],
    n: number,
    i: number,
    pressed: boolean
  ) {
    const { rect, line } = p
    const x0 = x - w / 2,
      y0 = y - w / 2
    if (n === 1) {
      for (const j of [0.045, 0.827]) {
        rect(x0 + j * w, y0, w * 0.08, w, '#061b384d')
        rect(x0, y0 + j * w, w, w * 0.08, '#f6bb6a59')
        line(x0 + j * w - 2, y0, x0 + j * w - 2, y0 + w - 1, '#d4d59273')
        line(x0, y0 + j * w + 1, x0 + w - 1, y0 + j * w + 1, c[1])
      }
    }
    if (n === 2) {
      if (i < 4 || i > 11 || i % 4 === 0 || i % 4 === 3)
        foliage(p, x + (i % 2 ? 1 : -1) * w * 0.338, y - w * 0.274, w, i)
      else if (pressed) foliage(p, x - w * 0.067, y - w * 0.071, w * 1.2, i)
    }
    if (n === 5) {
      for (let j = 1; j < 5; j++) {
        const k = 0.103 + ((i * 53 + 93 * j) % 12) * 0.026
        rect(x0 + w * 0.174 * j, y0 + w * (0.94 - k), w * 0.158, w * k, '#633b467a')
        rect(x0 + w * 0.174 * j + 1, y0 + w * (0.94 - k) + 3, 2, 3, '#e2bc7e93')
      }
    }
    if (pressed) {
      for (let j = 1; j < w; j += 4) {
        const sweep = Math.cos((y + x * 0.41 + j) * 0.086)
        if (sweep > 0.37) rect(x0 + 2, y0 + j, w - 4, 1, '#f9ffda23')
      }
    }
  }
  function stud(p: Pixels, x: number, y: number, w: number) {
    const r = Math.max(6, Math.round(w * 0.234))
    circle(p, x + 2, y + 3, r + 1, '#11122d8b')
    circle(p, x, y + 1, r + 1, '#112031')
    circle(p, x, y + 1, r, '#716b76')
    circle(p, x, y - 1, r, '#d9eadb')
    circle(p, x, y - 1, r - 2, '#839495')
    circle(p, x, y, r - 3, '#c8d2b9')
    p.line(x - r * 0.61, y - r * 0.65, x + r * 0.14, y - r * 0.812, white, 2)
    const length = Math.round(r * 0.336),
      hole = Math.max(2, Math.round(r * 0.214))
    for (const i of [-1, 1]) for (const j of [-1, 1]) circle(p, x + i * length, y + j * length, hole, ink)
    for (const j of [-1, 1]) {
      p.line(x - length, y + j * length, x + length, y + j * length, '#96344a', 2)
      p.line(x - length + 1, y + j * length - 1, x + length - 1, y + j * length - 1, '#ed7657')
    }
    p.path(
      [
        x - length,
        y + length,
        x - r * 0.679,
        y + r * 0.67,
        x - r * 1.16,
        y + r * 0.82,
        x - r * 1.29,
        y + r * 0.51,
      ],
      '#bb4b41'
    )
    p.line(x - r * 1.18, y + r * 0.81, x - r * 0.661, y + r * 0.67, '#f99370')
  }
  function iron(v: Frame) {
    const { p, w, job: f, q, live, note, hot, tools } = v
    if (!q || q.job !== 'iron' || !f || !('runs' in f)) return
    slip(v)
    const g = table(v)
    const c = paints[[0, 6, 7, 4, 3, 1][q.number]]
    const run = f.runs.flat(),
      origin = run[run.length - 1]
    const len = g.cell
    for (const i of L.cells) {
      const [x, y] = pos(g, i)
      const studded = q.studs.includes(i),
        pressed = run.includes(i)
      const x0 = x - len / 2,
        y0 = y - len / 2
      p.rect(x0, y0, len, len, pressed ? c[3] : c[2])
      for (let j = 1; j < len; j += 5) {
        p.line(x0 + j, y0, x0 + j, y0 + len - 1, '#18204017')
        p.line(x0, y0 + j, x0 + len - 1, y0 + j, '#fef7cf17')
      }
      printed(p, x, y, len, c, q.number, i, pressed)
      p.patch(x0, y0, len, len, A.scratches, (len * len) / 10, 3)
      if (!pressed && !studded) wrinkles(p, x, y, len, c, i)
      if (studded) stud(p, x, y, len)
      p.line(x0, y0, x0 + len - 1, y0, '#18253e24', 1, 2)
      p.line(x0, y0, x0, y0 + len - 1, '#fff9df35', 1, 2)
      const mark = i === origin ? '熨斗' : studded ? '绣扣' : pressed ? '已熨' : i === q.end ? '尾签' : '褶子'
      if (i === q.end) note(x, y, len * 0.78, '尾', 'lw-tag')
      hot(
        i === origin ? local + 'lift' : cmd + 'press:' + i,
        x,
        y,
        len,
        len,
        '',
        label(i % 4, Math.floor(i / 4)) + '，' + mark,
        'lw-tile' + (i === origin ? ' lw-here' : pressed ? ' lw-smooth' : studded ? ' lw-stud' : ''),
        false,
        'data-tile="' + i + '"'
      )
    }
    pressedEdge(p, g, c, q.number)
    v.origin = origin
    live((a, t, dt) => {
      const hover = v.over?.dataset.tile
      const from = pos(g, origin)
      const to = pos(g, Number(hover))
      const drag = v.drag?.moved && v.drag.el.classList.contains('lw-here')
      if (hover !== undefined && +hover !== origin && (to[0] === from[0] || to[1] === from[1])) {
        const stride = Math.sign(+hover - origin) * (to[0] === from[0] ? 4 : 1)
        for (let i = origin + stride; ; i += stride) {
          const bad = q.studs.includes(i) || run.includes(i)
          const [x, y] = pos(g, i)
          a.rect(x - len / 2, y - len / 2, len, len, bad ? '#ff623979' : '#f8e66675')
          if (bad) {
            a.line(x - 8, y - 8, x + 8, y + 8, white, 3)
            a.line(x - 8, y + 8, x + 8, y - 8, white, 3)
          }
          if (i === +hover) break
        }
      }
      if (tools.lift) {
        a.path(
          run.flatMap((i) => pos(g, i)),
          ink,
          4
        )
        a.path(
          run.flatMap((i) => pos(g, i)),
          sun,
          2
        )
      }
      let [x, y] = from
      if (drag && v.drag) {
        const d = v.drag
        if (Math.abs(d.dx) > Math.abs(d.dy)) x = ratio(x + d.dx, g.x, g.x + g.size)
        else y = ratio(y + d.dy, g.y, g.y + g.size)
      } else if (v.motion === 'press' && v.last?.job && 'runs' in v.last.job && !f.error) {
        const [ax, ay] = pos(g, v.last.job.runs.flat().at(-1) ?? origin)
        x += (ax - x) * Math.max(0, 1 - dt * 4) ** 2
        y += (ay - y) * Math.max(0, 1 - dt * 4) ** 2
      }
      if (f.error && dt < 0.4) x += Math.sin(dt * 46) * 3
      if (v.last?.action === 'undo' && dt < 0.55 && v.last.job && 'runs' in v.last.job) {
        for (const i of v.last.job.runs.at(-1) ?? []) {
          const [xx, yy] = pos(g, i)
          for (let j = 0; j < 16; j++)
            a.rect(
              xx + Math.cos(j * 711) * len * 0.337,
              yy + Math.sin(j * 43) * len * 0.346 + dt * 7,
              2,
              2,
              '#b2f5ebae'
            )
        }
      }
      a.path([Math.min(w - 1, g.x + g.size + 7), g.y - 7, x + len * 0.49, y - len * 0.28], ink, 2)
      if (!tools.lift) A.iron(a, x, y, len * 0.997, t)
      else circle(a, x, y, 4, white)
    })
    tip(v, '横竖推熨斗。绕扣，每块只熨一遍，尾签最后压。')
  }
  function fold(v: Frame) {
    const { p, job: f, q, hot, note, tools, pad, live } = v
    if (!q || q.job !== 'fold' || !f || !('folds' in f)) return
    slip(v)
    const g = table(v, true)
    const wood = document.createElement('canvas')
    wood.width = g.size + 8
    wood.height = g.size + 8
    context2d(wood).drawImage(p.ctx.canvas, -g.x + 4, -g.y + 4)
    const cloth = L.quilt(f.folds),
      len = g.cell
    const n = tools.lift ? ' lw-through' : ''
    for (const [i, layers] of cloth.layers.entries()) {
      if (!layers.length) continue
      const [x, y] = pos(g, i)
      const faces = tools.lift ? [...layers].reverse() : layers
      const tile = faces[faces.length - 1]
      const part = (code: number) => q.print.findIndex((k) => k % 16 === code % 16)
      const j = part(tile),
        flip = tile ^ q.print[j]
      const hidden = faces
        .slice(0, -1)
        .map((k) => part(k) + 1)
        .filter(Boolean)
      const a = x - len / 2,
        b = y - len / 2
      for (let k = layers.length - 1; k >= 1; k--)
        p.rect(a + Math.min(4, k), b + Math.min(5, k), len, len, k % 2 ? ink : '#ddb17d')
      const color = paints[[6, 2, 1, 0, 6, 2][q.number]]
      p.rect(a, b, len, len, color[2])
      p.patch(a, b, len, len, A.scratches, (len * len) / 11, 2)
      p.rect(a, b, len, 3, '#f2ecbf43')
      p.rect(a, b, 3, len, '#f2ecbf2f')
      p.line(a + 2, b + 2, a + len - 1, b + 2, color[4], 1, 3)
      p.line(a + 2, b + 2, a + 2, b + len - 1, color[4], 1, 3)
      p.rect(a + len - 2, b, 2, len, '#23122249')
      p.rect(a, b + len - 2, len, 2, '#23122239')
      if (j >= 0) {
        A.quilt(p, x, y, len - 2, len - 2, q.number, j, flip)
        note(a + 9, b + 9, 16, String(j + 1), 'lw-tiny lw-corner')
      } else {
        for (const j of [-1, 1]) {
          p.line(x + j * len * 0.079, b, x + j * len * 0.079, b + len - 1, '#ffe5bb35', 3)
          p.line(a, y + j * len * 0.079, a + len - 1, y + j * len * 0.079, '#ffe5bb35', 3)
        }
        const v0 = len * 0.29
        p.path([x - v0, y, x, y - v0, x + v0, y, x, y + v0, x - v0, y], '#fff1ca63', 1)
      }
      if (hidden.length) note(x, y + len * 0.289, len * 0.963, '夹' + hidden.join('·'), 'lw-tiny lw-corner')
      const left = i % 4 === 0 || !cloth.layers[i - 1].length
      const right = i % 4 === 3 || !cloth.layers[i + 1]?.length
      const above = !cloth.layers[i - 4]?.length
      const under = !cloth.layers[i + 4]?.length
      if (left) p.rect(a - 2, b, 3, len, color[1])
      if (right) p.rect(a + len - 1, b, 3, len, color[1])
      if (above) p.rect(a, b - 2, len, 3, color[1])
      if (under) p.rect(a, b + len - 1, len, 3, color[1])
      const desc =
        label(i % 4, Math.floor(i / 4)) +
        (j < 0 ? '，素面' : '，角花' + (j + 1) + (flip & 16 ? '左右反向' : '') + (flip & 32 ? '上下反向' : '')) +
        (hidden.length ? '，夹着角花' + hidden.join('和') : '')
      hot(local + 'lift', x, y, len, len, '', desc, 'lw-fabric' + n, false, 'tabindex="-1" data-tile="' + i + '"')
    }
    for (const [key, icon, dx, dy] of [
      ['l', '→', -1, 0],
      ['r', '←', 1, 0],
      ['u', '↓', 0, -1],
      ['d', '↑', 0, 1],
    ] as const) {
      const offset = g.size / 2 + pad * 0.59
      hot(
        cmd + 'fold:' + key,
        g.mid + dx * offset,
        g.cy + dy * offset,
        pad * 0.88,
        pad * 0.88,
        icon,
        edges[key] + '边往里折',
        'lw-brass lw-fold-' + key,
        tools.lift || !(dx ? cloth.across : cloth.down)
      )
    }
    const previous = v.motion === 'fold' && v.last?.job && 'folds' in v.last.job && L.quilt(v.last.job.folds)
    live((a, t, dt) => {
      const d = v.drag
      const drag = d?.moved && d.el.classList.contains('lw-fabric') && !tools.lift
      if (!drag && (!previous || dt >= 0.37)) return
      const key = drag ? direction(d.dx, d.dy) : (v.last?.value ?? '')
      const src = drag ? cloth : previous
      if (!src) return
      const h = key === 'l' || key === 'r'
      if (h ? !src.across : !src.down) return
      const sign = key === 'l' || key === 'u' ? 1 : -1
      const pick = (i: number) => (h ? i % 4 : Math.floor(i / 4))
      const indices = L.cells.filter((i) => src.layers[i].length)
      const edge = (sign > 0 ? Math.min : Math.max)(...indices.map(pick))
      const phase = drag ? ratio(Math.abs(h ? d.dx : d.dy) / (len * 1.29), 0.035, 0.93) : dt / 0.37
      const rise = Math.sin(phase * Math.PI)
      const amount = (1 - Math.cos(phase * Math.PI)) * 0.5
      const shrink = Math.max(0.071, Math.abs(1 - 2 * amount))
      const width = h ? len * shrink : len,
        height = h ? len : len * shrink
      const dye = [6, 2, 1, 0, 6, 2][q.number]
      for (const i of indices.filter((i) => pick(i) === edge)) {
        const [x, y] = pos(g, i)
        const left = x - len / 2 - 2,
          top = y - len / 2 - 2
        if (drag)
          a.ctx.drawImage(wood, left - g.x + 4, top - g.y + 4, len + 4, len + 4, left, top, len + 4, len + 4)
        const ax = x + (h ? 1 : 0) * amount * len * sign
        const ay = y + (h ? 0 : 1) * amount * len * sign
        const yy = ay - rise * len * 0.138
        const layers = src.layers[i]
        const code = phase > 0.5 ? layers[0] ^ (h ? 16 : 32) : layers[layers.length - 1]
        const j = q.print.findIndex((k) => k % 16 === code % 16)
        a.rect(ax - width * 0.5 + rise * 9, ay - height * 0.5 + rise * 5, width + 3, height + 3, '#1011208d')
        A.fabric(a, ax - width * 0.5, yy - height * 0.5, width, height, dye, false)
        if (j >= 0) A.quilt(a, ax, yy, width, height, q.number, j, q.print[j] ^ code)
        const bevel = Math.min(Math.ceil(rise * 8), Math.floor((h ? width : height) * 0.45))
        if (h) a.rect(ax + width * 0.5 - bevel, yy - height * 0.5, bevel, height, '#381c338c')
        else a.rect(ax - width * 0.5, yy + height * 0.5 - bevel, width, bevel, '#381c338c')
        const offset = sign * (phase > 0.5 ? 1 : -1)
        if (h)
          a.line(
            ax + offset * width * 0.5,
            yy - height * 0.5,
            ax + offset * width * 0.5,
            yy + height * 0.5,
            white,
            2
          )
        else
          a.line(
            ax - width * 0.5,
            yy + offset * height * 0.5,
            ax + width * 0.5,
            yy + offset * height * 0.5,
            white,
            2
          )
      }
    })
    tip(v, tools.lift ? '透光看底层。放回桌上才能折。' : '从布边往里划或点箭头。叠成两行两列，对齐样张。')
  }
  function finish(v: Frame) {
    const { p, w, top, dh, compact: c, q, job: f, note, hot } = v
    if (!q || !f) return
    const size = Math.min(w * 0.58, dh * 0.915)
    const x = w * 0.5,
      y = top + dh * 0.714
    A.parcel(p, x, y, size, q.number)
    note(x, y - size * 0.278, size * 0.41, '¥' + (q.wage + (f.rework ? 0 : 2)), 'lw-writing lw-title')
    hot(cmd + 'finish', x, y - size * 0.31, size, size * 0.632, '', '提包交件 · 4 分钟', 'lw-bundle')
    note(x, top + dh * 0.859, w * (c ? 0.95 : 0.45), '系绳交件　4 分钟', 'lw-tag')
    tip(v, L.closing(v.s) - v.s.t < 240 ? '来不及交件了，打烊前收不了钱。' : q.guest + '　“拿过来吧，我掂掂。”')
  }
  function bag(v: Frame) {
    const { p, w, top, dh, pad, compact: c, m, tools, hot, note, live } = v
    if (!m) return
    const dark = L.dark(first(v), m.key)
    const pair = tools.picks.join('')
    const x = w * 0.5,
      y = top + dh * 0.275
    const span = Math.min(w * 0.9, dh * 2.35)
    const size = Math.min(span * 0.215, dh * 0.381)
    const netY = top + dh * 0.756
    const nw = Math.min(w * 0.596, dh * 0.64)
    const netX = x - nw * (c ? 0.295 : 0.344)
    A.basket(p, netX, netY + nw * 0.2, nw, false, 6)
    v.net = [netX, netY, nw]
    for (let i = 0; i < 4; i++) {
      const px = x + (i - 1.5) * span * 0.25
      const deep = dark.includes(String(i))
      const a = deep ? [6, 1][dark.indexOf(String(i))] : [5, 2][i - [...dark].filter((n) => +n < i).length]
      const picked = tools.picks.indexOf(i)
      const name = ['', '', '浅杏', '', '', '米白', '靛蓝'][a] || '赤褐'
      p.ellipse(px, y + size * 0.435, size * 0.493, 4, '#25133158')
      p.line(px - size * 0.415, y - size * 0.37, px + size * 0.425, y - size * 0.37, '#efb67f59')
      hot(
        local + 'sort:' + i,
        px,
        y,
        size * 1.08,
        size * 0.99,
        name + ' · ' + (deep ? '深' : '浅'),
        name + (deep ? '深纹' : '浅纹'),
        'lw-swatch lw-anchor' + (picked !== -1 ? ' lw-packed' : ''),
        false,
        'aria-pressed="' + (picked !== -1) + '"'
      )
      live((b) => {
        const held = v.drag?.el.dataset.go === local + 'sort:' + i && v.drag.moved
        const xx = held && v.drag && v.drag ? v.drag.x : picked < 0 ? px : netX + (picked - 0.5) * nw * 0.398
        const yy = held && v.drag && v.drag ? v.drag.y : picked < 0 ? y - size * 0.129 : netY - nw * 0.143
        const s = held ? size * 0.88 : picked < 0 ? size : nw * 0.355
        if (picked !== -1) {
          b.line(px - size * 0.22, y - size * 0.12, px - size * 0.07, y + size * 0.04, mint, 3)
          b.line(px - size * 0.07, y + size * 0.04, px + size * 0.24, y - size * 0.24, mint, 3)
        }
        A.fabric(b, xx - s * 0.47, yy - s * 0.39, s * 0.94, s * 0.774, a)
        for (let j = 0; j < 3; j++)
          b.line(
            xx - s * 0.43,
            yy + s * (0.085 + j * 0.087),
            xx + s * 0.39,
            yy + s * (0.085 + j * 0.087),
            deep ? ink : white,
            2
          )
      })
    }
    note(netX, netY + nw * 0.087, nw * 0.91, '深色网　' + pair.length + ' / 2', 'lw-tag')
    hot(
      cmd + 'bag:' + pair,
      w * (c ? 0.813 : 0.72),
      netY,
      w * (c ? 0.301 : 0.2),
      pad * 1.01,
      '扎口',
      '分袋 · 2 分钟',
      'lw-key',
      pair !== dark
    )
    tip(
      v,
      pair.length === 2 && pair !== dark
        ? '浅纹混进深色网了。再点原位取出。'
        : '选两块深纹护布放进深色网，余下的归浅网。'
    )
  }
  function stain(p: Pixels, x: number, y: number, w: number, n: number) {
    const { ellipse, rect, line } = p
    for (let j = 0; j < 26; j++) {
      const a = x + Math.sin(j * 113) * w * 0.37,
        b = y + Math.cos(j * 263) * w * 0.108
      const k = Math.max(1, Math.round(w * 0.04))
      if (n === 0) {
        ellipse(a, b, k + 1, k, ink)
        ellipse(a - 1, b, k, k, '#adced4')
        line(a - 1, b - k + 1, a + 2, b - k + 1, white)
      } else if (n === 1) {
        rect(a, b, k + 1, k, '#fff3d2c7')
        rect(a + k, b + k, 2, 2, '#d7e9e980')
      } else {
        ellipse(a, b, k * 2, k, '#493738ca')
        rect(a, b, k + 1, k, '#62412f')
        line(a - 1, b, a + 2, b - 1, '#c28c47a7')
      }
    }
  }
  function tray(v: Frame) {
    const { w, dh, top, compact: c, hot, tools, p, base } = v
    const size = Math.min(w * (c ? 0.198 : 0.123), dh * (c ? 0.175 : 0.219))
    for (let i = 0; i < 3; i++) {
      const x = w * (c ? 0.182 + i * 0.318 : 0.808),
        y = c ? base - size * 0.7 : top + dh * (0.19 + i * 0.32)
      const selected = i === tools.brush
      if (selected) p.halo(x, y, size * 0.93, '#ffe69f99')
      A.brush(p, x, y - size * 0.14, size, i)
      hot(
        local + 'brush:' + i,
        x,
        y,
        c ? w * 0.277 : w * 0.175,
        size * 1.31,
        L.tools[i][1],
        '取' + L.tools[i][1],
        'lw-brush lw-anchor',
        false,
        'aria-pressed="' + selected + '"'
      )
    }
  }
  function rub(v: Frame) {
    const { p, w, top, dh, compact: c, m, tools, hot, note, live } = v
    if (!m?.tags) return
    const rw = w * (c ? 0.927 : 0.59),
      rh = dh * (c ? 0.669 : 0.89)
    const x = w * (c ? 0.5 : 0.363),
      y = top + dh * (c ? 0.395 : 0.515)
    const a = x - rw / 2,
      b = y - rh / 2
    A.board(p, a - 8, b - 6, rw + 16, rh + 12, '#668994')
    A.fabric(p, a, b, rw, rh, 0)
    for (let i = 0; i < 21; i++) {
      const xx = a + rw * (0.025 + i * 0.047)
      p.line(xx, b + 4, xx, b + rh - 5, '#234155b8', 3)
      p.line(xx - 1, b + 4, xx - 1, b + rh - 5, '#a0dcc567')
    }
    for (const dx of [-1, 1])
      for (const dy of [-1, 1]) {
        const xx = x + dx * (rw * 0.5 - 9),
          yy = y + dy * (rh * 0.5 - 10)
        circle(p, xx, yy, 6, ink)
        circle(p, xx, yy, 5, metal[3])
        circle(p, xx, yy, 3, navy)
      }
    tray(v)
    const names = [v.s.odor === 1 ? '纸屑' : '鳞片', '盐霜', '油泥']
    v.mat = { x, y, rw, rh }
    for (const [j, r] of m.grit.entries()) {
      const yy = y + (j - 1) * rh * 0.299
      const tx = x - rw * 0.352
      const dx = r.dir === 'l' ? -1 : 1
      const amount = rw * (r.tool === 2 ? 0.32 + 0.052 * r.left : 0.36)
      if (r.left) {
        stain(p, x, yy, amount, r.tool)
        note(tx, yy, rw * 0.225, names[r.tool], 'lw-tag')
        const path = dx < 0 ? '←→←' : '→←→'
        note(x + rw * 0.35, yy, rw * 0.216, path.slice(0, r.left), 'lw-tag')
        const action = tools.brush < 0 ? local + 'touch:' + j : cmd + 'rub:' + tools.brush + j + r.dir
        hot(
          action,
          x,
          yy,
          rw * 0.91,
          rh * 0.274,
          '',
          names[r.tool] + ' 往' + edges[r.dir] + '搓，剩 ' + r.left + ' 道',
          'lw-streak',
          false,
          'data-streak="' + j + '"'
        )
      } else {
        p.rect(a + 14, yy - rh * 0.09, rw - 28, rh * 0.18, '#32798595')
        p.line(a + rw * 0.27, yy, x + rw * 0.22, yy, '#aff4e276', 2, 4)
        note(tx, yy, rw * 0.2, '净', 'lw-tiny')
      }
      live((q, t, dt) => {
        const d = v.drag
        if (d?.moved && d.el.dataset.streak === String(j) && tools.brush >= 0) {
          const brush = ratio(d.x, x - rw * 0.358, x + rw * 0.358)
          if (tools.brush === r.tool) {
            q.rect(x - rw * 0.216, yy - rh * 0.101, rw * 0.432, rh * 0.202, '#4c9095' + (d.rubs ? 'cc' : '74'))
            for (let i = 0; i < 14; i++)
              circle(
                q,
                brush + Math.cos(11 * i + t) * 19,
                yy + Math.sin(37 * i + t) * 12,
                2 + (i % 4),
                '#ecffebb5'
              )
          }
          A.brush(q, brush, yy - rh * 0.055, rh * 0.3, tools.brush)
        } else if (v.motion === 'rub' && v.last?.value[1] === String(j) && dt < 0.42) {
          const sign = v.last?.value.at(-1) === 'r' ? 1 : -1
          const cx = x + rw * (dt / 0.42 - 0.5) * sign * 0.39
          A.brush(q, cx, yy - 6, rh * 0.27, r.tool)
          for (let i = 0; i < 13; i++)
            circle(q, cx + Math.cos(i * 13) * 27, yy + Math.sin(i * 37) * 11, 2 + (i % 3), '#ecffebb4')
        }
      })
    }
    const explanation =
      tools.touch !== undefined
        ? names[m.grit[tools.touch].tool] + '　' + L.tools[m.grit[tools.touch].tool][1] + '顺纹来回搓。'
        : m.grit.some((k) => k.tool === 0 && k.left)
          ? '先用胶辊干粘' + names[0] + '。取工具，顺箭头划过污迹。'
          : '清水化盐霜，皂刷搓油泥。箭头几支就来回几趟。'
    tip(v, explanation)
  }
  function tape(v: Frame) {
    const { p, w, dh, top, compact: c, tools, hot, note, pad, base } = v
    const cm = +L.length(first(v))
    const span = Math.min(w * 0.84, dh * 1.62)
    const x = w * 0.5,
      y = top + dh * 0.622
    const h = Math.min(dh * 0.484, span * 0.44)
    const at = (i: number) => x + span * (i / 12 - 0.417)
    const edge = at(cm - 64)
    const left = x - span * 0.591
    const extent = edge - left
    const seam = y - h * 0.245
    A.fabric(p, left, y - h, extent, h, 6)
    p.rect(edge - 9, y - h, 9, h, '#192d46')
    for (let i = 0; i < 4; i++)
      p.line(left + 3, y - h * (0.177 + i * 0.21), edge - 6, y - h * (0.177 + i * 0.21), metal[3], 1, 2)
    p.rect(left, y - h * 0.7, extent, 7, '#edc979')
    p.line(edge - 4, y - h * 0.9, edge - 4, y, white, 1, 2)
    p.line(left, seam, edge - 11, seam, ink, 3)
    p.line(left, seam + 2, edge - 11, seam + 2, metal[4])
    for (let i = 0; i < extent - 22; i += 37) {
      const back = left + i + 8
      p.rect(back - 2, seam - 6, 10, 16, ink)
      p.rect(back - 1, seam - 7, 8, 15, metal[2])
      p.line(back, seam - 6, back, seam + 4, white, 1, 2)
    }
    if (!tools.measure) {
      const clipX = edge + span * (cm > 70 ? -0.121 : 0.124)
      const clipY = y - h * 0.419
      p.ellipse(clipX + 3, clipY + 13, 17, 7, '#0a132645')
      clip(p, clipX, clipY, 2.18, true)
      hot(local + 'grab', clipX, clipY, pad, pad, '', '沿软尺拖动取件夹', 'lw-tape')
    }
    A.board(p, x - span * 0.5, y + 4, span, dh * 0.134, '#e1bb76')
    for (let i = 0; i <= 10; i++) {
      const xx = at(i)
      p.rect(xx, y + 4, 1, i % 2 ? 5 : 10, ink)
      if (i % 2) continue
      const n = String(64 + i)
      note(xx, y + dh * 0.094, span * 0.14, n, 'lw-writing')
      if (tools.measure === n) clip(p, xx, y - 10, 1.7, true)
      hot(
        local + 'tape:' + n,
        xx,
        y + 10,
        span * 0.166,
        Math.max(42 * v.u, dh * 0.19),
        '',
        n + ' 厘米',
        'lw-tape'
      )
    }
    note(w * 0.5, top + dh * 0.078, w * 0.733, '从领口量到衣摆 · 厘米')
    hot(
      cmd + 'load:' + tools.measure,
      x,
      base - pad * 0.785,
      c ? w * 0.6 : w * 0.238,
      pad,
      '夹住衣摆　' + (tools.measure || '—') + ' cm',
      '',
      'lw-key',
      !tools.measure
    )
    tip(
      v,
      tools.measure && +tools.measure !== cm
        ? '夹偏了。夹子应当抵着衣摆尽头。'
        : '找衣摆压住的长刻线，沿尺挪夹子。'
    )
  }
  function spray(v: Frame) {
    const { p, w, dh, top, m, base, tools, hot, note, pad, compact: c, live } = v
    if (!m) return
    const g = table(v, false, true)
    const { left, marks, spray: wet } = L.prewash(first(v), m.key, tools.picks)
    for (const i of L.cells) {
      const [x, y] = pos(g, i)
      const k = g.cell
      A.fabric(p, x - k / 2, y - k / 2, k, k, wet.includes(i) ? 0 : 6, false)
      if (left.includes(i)) stain(p, x, y, k * 0.85, 2)
      if (wet.includes(i)) {
        p.rect(x - k * 0.473, y - k * 0.465, k * 0.95, k * 0.945, '#47e7e258')
        if (marks.includes(i)) p.line(x - k * 0.28, y, x + k * 0.29, y - 2, white, 2, 3)
      }
      if (tools.picks.includes(i)) {
        center(p, x, y, Math.floor(k * 0.22), '#be6334')
        circle(p, x, y, 4, ink)
        live((a, t) => {
          for (let j = 0; j < 8; j++) {
            const angle = j * 0.75
            a.line(
              ...A.xy(x, y, k * 0.244, angle),
              ...A.xy(x, y, k * (0.39 + Math.sin(t * 5) * 0.075), angle),
              mint,
              2
            )
          }
        })
      }
      const status = tools.picks.includes(i)
        ? '喷头'
        : left.includes(i)
          ? '污点'
          : wet.includes(i)
            ? '湿布'
            : '无污点'
      hot(
        local + 'spray:' + i,
        x,
        y,
        k,
        k,
        '',
        label(i % 4, Math.floor(i / 4)) + status,
        'lw-tile',
        false,
        'data-tile="' + i + '"'
      )
    }
    const amount = tools.picks.map((i) => i.toString(16)).join('')
    const can = (v.order?.at ?? v.s.t) + (m.min + 4) * 60 <= L.closing(v.s)
    const xx = w * 0.774
    if (!c) {
      A.brush(p, xx, top + dh * 0.247, dh * 0.367, 1)
      note(xx, top + dh * 0.515, w * 0.304, '喷头 ' + tools.picks.length + ' / 3　污点 ' + left.length + ' 处')
    }
    hot(
      cmd + 'load',
      c ? w * 0.254 : xx,
      c ? base - pad * 0.55 : top + dh * 0.744,
      w * (c ? 0.43 : 0.287),
      pad,
      '直接装 ¥' + m.fee,
      '直接装筒',
      'lw-key',
      v.s.l.cash < m.fee * 100
    )
    hot(
      cmd + 'load:' + amount,
      c ? w * 0.741 : xx,
      c ? base - pad * 0.55 : top + dh * 0.91,
      w * (c ? 0.466 : 0.287),
      pad,
      '先喷净 ¥' + (m.fee - 4),
      '先喷再装',
      'lw-key',
      !!left.length || !can
    )
    tip(v, can ? '点布放喷头，覆盖十字。三个喷头洗净，慢 4 分钟省 ¥4。' : '打烊前只够直接入筒。')
  }
  function casing(v: Frame, wide = false) {
    const { p, w, top, base, dh, compact: c, east, shop } = v
    const trim = east ? paints[1] : shop ? paints[0] : paints[6]
    const left = w * (c ? 0.025 : 0.065),
      y = top + dh * 0.041
    A.board(p, left, y, w - 2 * left, base - y - 3, trim[2])
    p.fade(left + 2, y + 1, w - 2 * left - 4, base - y - 5, '#d3fcf43a', '#0d213d84')
    p.patch(
      left + 2,
      y + 1,
      w - 2 * left - 5,
      base - y - 5,
      ['#fff4d42b', '#0528422b', '#332d3935'],
      (w * dh) / 72,
      4
    )
    for (const a of [left + 6, w - left - 6]) for (const b of [y + 6, base - 10]) A.bolt(p, a, b)
    const r = Math.floor(c ? Math.min(w * 0.349, dh * (wide ? 0.209 : 0.292)) : Math.min(w * 0.196, dh * 0.42))
    const cx = Math.round(c ? w * 0.5 : w * 0.278),
      cy = Math.round(c ? y + r + dh * 0.026 : top + dh * 0.517)
    const x = c ? w * 0.5 : w * 0.695,
      yy = c ? (cy + r + base) / 2 : cy
    const width = c ? w * 0.846 : w * 0.398,
      height = c ? base - cy - r - dh * 0.05 : dh * 0.791
    const a = x - width / 2,
      b = yy - height / 2
    p.rect(a - 4, b - 4, width + 8, height + 8, trim[1])
    A.board(p, a, b, width, height, '#2a3d4e', 2)
    p.rect(a + 3, b + 4, width - 7, height - 7, '#132334')
    p.patch(a + 3, b + 3, width - 7, height - 6, A.scratches, (width * height) / 70, 6)
    if (!c) {
      for (const xx of [left + 11, w - left - 16])
        for (let j = -6; j <= 6; j++) p.rect(xx, cy + j * 6, 6, 2, navy)
      if (east) {
        for (let j = 0; j < 8; j++) p.line(a + 10 + j * 13, b - 12, a + 17 + j * 13, b - 20, '#e8a54d', 4)
      } else {
        p.rect(a + 10, b - 16, 59, 5, ink)
        p.rect(a + 12, b - 15, 46, 1, metal[3])
      }
    }
    return { cx, cy, r, x, y: yy, width, height, a, b }
  }
  function gauge(p: Pixels, x: number, y: number, r: number, dx: number, dy: number) {
    circle(p, x, y, r, ink)
    circle(p, x, y, r - 1, metal[2])
    circle(p, x, y, r - 4, '#f0d3a1')
    for (let j = 0; j < 24; j++) p.line(...A.xy(x, y, r - 6, j / 4), ...A.xy(x, y, r - 9, j / 4), navy)
    circle(p, x, y, Math.round(r * 0.23), '#73b29e')
    circle(p, x, y, 3, ink)
    const stretch = r / (Math.hypot(dx, dy) + 2)
    p.line(x, y, x + dx * stretch, y + dy * stretch, red, 3)
    p.rect(x - 1, y - 1, 2, 2, sun)
  }
  function drum(v: Frame, spinning: boolean) {
    const { p, m, hot, note, pad, tools, live, compact: c } = v
    if (!m?.tags) return
    const { cx, cy, r, x, y, width: width, height: h } = casing(v)
    const { heavy, knock, limit } = m.spin
    const picks = tools.picks
    const test = L.balance(first(v), m.key, picks)
    const hole = spinning ? heavy : test.fixed
    const label = spinning ? '重边' : test.weight + ' 份'
    const all = picks.length === test.count
    const hit = !spinning && all && (test.dx !== 0 || test.dy !== 0)
    const weight = spinning ? 2 : test.weight
    const radius = r * 0.643,
      sz = Math.floor(r * 0.428)
    const shake = hit || (spinning && knock)
    const vector: [number, number] = spinning ? A.xy(0, 0, 4, heavy) : [test.dx * 1.732, test.dy]
    const mag = Math.hypot(...vector) || 1
    const vx = vector[0] / mag,
      vy = vector[1] / mag
    v.drum = { cx, cy, r, hole }
    for (let i = 0; i < 6; i++) {
      const [a, b] = A.xy(cx, cy, radius, i)
      const heavySide = i === hole
      const text = heavySide ? label : spinning ? '' : picks.includes(i) ? '1' : ''
      hot(
        heavySide ? local + 'held' : spinning ? cmd + 'spin:' + i + '.' + tools.speed : local + 'slot:' + i,
        a,
        b,
        sz * 1.125,
        sz * 1.125,
        text,
        heavySide ? label : '第 ' + (i + 1) + ' 槽',
        'lw-slot' + (heavySide ? ' lw-heavy' : ''),
        false,
        'data-slot="' + i + '"'
      )
    }
    live((a, t, dt) => {
      const wobble = shake ? (dt < 0.72 ? Math.cos(dt * 40) * 5 : Math.sin(t * 11) * 2) : 0
      const px = cx + vx * wobble,
        py = cy + vy * wobble
      A.ring(a, px, py, r)
      for (let i = 0; i < 6; i++) {
        const [xx, yy] = A.xy(px, py, radius, i)
        const dragging = v.drag?.moved && v.drag.el.dataset.slot === String(i)
        const chosen = spinning ? i === heavy : picks.includes(i) && !dragging
        const thick = i === hole
        for (const j of [-1, 1])
          a.line(...A.xy(px, py, r * 0.35, i + j * 0.415), ...A.xy(px, py, r - 15, i + j * 0.415), metal[1])
        if (chosen || thick) {
          const width = sz * (thick ? 1.01 : 0.9)
          for (let k = thick ? weight - 1 : 0; k >= 0; k--) {
            const y0 = yy - width * 0.352 + 4 * k
            A.fabric(a, xx - width / 2, y0, width, width * 0.694, thick ? 1 : 0)
          }
          if (spinning)
            for (let j = 0; j < 4; j++)
              a.rect(xx - width * 0.4 + j * width * 0.23, yy + width * 0.35 + ((t * 14 + 3 * j) % 7), 2, 3, mint)
        } else {
          circle(a, xx, yy, Math.floor(sz * 0.411), metal[0])
          circle(a, xx, yy, Math.floor(sz * 0.411) - 1, navy)
          a.line(xx - 4, yy, xx + 4, yy, metal[3])
          a.line(xx, yy - 4, xx, yy + 4, metal[3])
        }
      }
      gauge(a, px, py, Math.floor(r * 0.26), ...vector)
      if (shake) {
        for (let j = -1; j <= 1; j++) {
          const on = (k: number, d: number): [number, number] => [
            px + vx * k - vy * d * j,
            py + vy * k + vx * d * j,
          ]
          a.line(...on(r - 8, 13), ...on(r + 7, 19), ink, 5)
          a.line(...on(r - 8, 13), ...on(r + 7, 19), j ? sun : white, 3)
        }
      }
    })
    if (spinning) {
      const bx = c ? x - width * 0.284 : x
      const by = c ? y : y - h * 0.093
      const k = Math.min(width * (c ? 0.164 : 0.152), h * (c ? 0.287 : 0.18))
      knob(p, bx, by, k, rpm.indexOf(tools.speed), 3)
      hot(local + 'speed', bx, by, k * 2.41, k * 2.45, '', '脱水转速 ' + tools.speed, 'lw-knob')
      note(
        c ? x + width * 0.155 : x,
        y + h * (c ? -0.212 : 0.18),
        width * (c ? 0.529 : 0.76),
        tools.speed + ' 转 / 分',
        'lw-led'
      )
      note(
        c ? x + width * 0.155 : x,
        y + h * (c ? 0.154 : -0.374),
        width * (c ? 0.529 : 0.83),
        '限速 ' + limit + ' 转',
        'lw-plain'
      )
      if (!c)
        note(x, y + h * 0.375, width * 0.894, '重边在 ' + (heavy === 0 ? 12 : 2 * heavy) + ' 点', 'lw-plain')
      tip(v, '拧转速，拖湿布到对面分重。也能点空槽。')
      return
    }
    if (!c) {
      const r0 = width * 0.396,
        yy = y - h * 0.137
      const lo = x - r0
      A.board(p, lo, yy - h * 0.255, 2 * r0, h * 0.254, metal[1])
      p.fade(lo + 4, yy - h * 0.241, r0 * 2 - 8, h * 0.224, '#101729', '#34495c')
      for (let j = 0; j < test.count; j++) {
        const step = (r0 * 1.78) / test.count
        const xx = x + (j - test.count * 0.5 + 0.5) * step
        p.rect(xx - step * 0.44, yy - h * 0.232, step * 0.88, h * 0.23, ink)
        for (let i = 0; i < 6; i++)
          p.rect(xx - step * 0.4, yy - h * 0.208 + i * h * 0.031, step * 0.8, 2, metal[0])
        p.rect(xx - step * 0.417, yy - h * 0.056, step * 0.833, h * 0.041, metal[2])
        if (j >= picks.length) {
          A.linen(p, xx, yy - h * 0.02, Math.min(step * 0.721, h * 0.331), 0, 2)
        } else {
          p.line(xx - step * 0.254, yy - h * 0.171, xx + step * 0.247, yy - h * 0.171, metal[1], 4)
          p.line(xx - step * 0.254, yy - h * 0.142, xx + step * 0.247, yy - h * 0.142, metal[1], 4)
        }
        const led = j >= picks.length ? sun : mint
        p.rect(xx - 6, yy + 4, 12, 3, led)
        p.halo(xx, yy + 5, 17, j >= picks.length ? '#febe545a' : '#61f2c459')
      }
      p.rect(lo - 4, yy - 2, r0 * 2 + 8, 4, metal[3])
      for (const j of [-1, 1]) A.bolt(p, x + j * (r0 - 5), yy + 4)
      const gy = y + h * 0.119
      for (let j = -9; j <= 9; j++) {
        const xx = x + j * r0 * 0.093
        const color = Math.abs(j) < 2 ? mint : Math.abs(j) > 6 ? '#c35332' : sun
        p.rect(xx - 2, gy - 3, 5, 6, color)
        p.rect(xx - 1, gy - 3, 3, 1, white)
      }
      const pos = x + r0 * Math.min(0.84, Math.hypot(...vector) * 0.213) * (vx < 0 ? -1 : 1)
      p.shape([pos - 4, gy + 10, pos, gy + 2, pos + 4, gy + 10], white)
      if (!all) hot(local + 'held', x, y - h * 0.24, width * 0.763, h * 0.29, '', '拿湿布', 'lw-hold')
    }
    note(
      x,
      y + h * (c ? -0.254 : 0.019),
      width * 0.83,
      hit ? '咚！重边撞桶' : all ? '表针居中' : '待放 ' + (test.count - picks.length) + ' 份',
      hit ? 'lw-bad' : 'lw-led'
    )
    hot(
      cmd + 'load:' + picks.join(''),
      x,
      y + h * (c ? 0.163 : 0.316),
      width * 0.771,
      Math.min(pad, h * 0.38),
      '合门锁筒',
      '',
      'lw-key',
      !all || hit
    )
    tip(v, hit ? '撞到重的一边。点已放的布拿出，挪去轻边。' : '点空槽放布，红布固定。针尖留在表盘中央才平。')
  }
  function coin(p: Pixels, x: number, y: number, r: number, isCoin: boolean) {
    if (!isCoin) {
      A.paper(p, x - r * 1.51, y - r * 0.74, r * 3, r * 1.5)
      circle(p, x, y, r * 0.53, red)
      p.label(x, y, '券', Math.floor(r * 0.83), white)
      return
    }
    circle(p, x + 1, y + 3, r + 1, ink)
    circle(p, x, y, r, '#9a4d30')
    circle(p, x, y - 2, r - 1, '#d68c40')
    circle(p, x, y - 3, r - 3, '#ffde85')
    circle(p, x, y - 2, r - 5, '#be7436')
    circle(p, x, y - 2, r - 7, '#f6bd58')
    p.label(x, y - 1, '¥', Math.round(r * 1.3), '#975131')
    p.label(x - 1, y - 3, '¥', Math.round(r * 1.3), '#fff1a0')
    for (let j = 0; j < 24; j++)
      p.line(...A.xy(x, y - 2, r - 6, j / 4), ...A.xy(x, y - 2, r - 5, j / 4), '#ffe89a')
  }
  function payment(v: Frame) {
    const { p, w, top, dh, m, hot, note, tools, live, compact: c, ui } = v
    if (!m) return
    const x = c ? w * 0.5 : w * 0.278
    const y = top + dh * (c ? 0.231 : 0.477)
    const number = m.sleeve ? m.sleeve.number : m.tags ? m.number : ''
    const title = m.name + '　' + (m.fee ? '¥' + m.fee : '兑券')
    ticket(
      v,
      x,
      y,
      w * (c ? 0.841 : 0.359),
      dh * (c ? 0.402 : 0.657),
      title,
      '取件 ' + number + ' 号　最快 ' + m.min + ' 分钟',
      (m.queue ? '含排队 ' + m.queue + ' 分　' : '') + '已用 ' + m.elapsed + ' 分　中止不退'
    )
    const width = w * (c ? 0.869 : 0.446),
      a = w * (c ? 0.5 : 0.708),
      b = top + dh * (c ? 0.699 : 0.494)
    const height = dh * (c ? 0.424 : 0.682)
    A.board(p, a - width / 2, b - height / 2, width, height, metal[2])
    const sx = a + width * 0.211,
      sy = b - height * 0.061
    const ns = width * 0.361
    A.board(p, sx - ns / 2, sy - height * 0.225, ns, height * 0.45, metal[1])
    A.bolt(p, sx - ns * 0.407, sy + height * 0.161)
    A.bolt(p, sx + ns * 0.41, sy - height * 0.172)
    p.rect(sx - ns * 0.379, sy - 7, ns * 0.76, 17, ink)
    p.rect(sx - ns * 0.32, sy - 5, ns * 0.64, 3, metal[3])
    p.rect(sx - ns * 0.343, sy + 5, ns * 0.696, 2, metal[0])
    p.rect(sx + ns * 0.286, sy + height * 0.13, 8, 4, tools.held ? mint : red)
    const cx = a - width * 0.239,
      cy = b - height * 0.095,
      r = Math.round(Math.min(width * 0.091, height * 0.22))
    const action = m.fee ? '投币' : '交券'
    hot(local + 'pay', cx, cy, width * 0.34, height * 0.643, '', m.fee ? '拿起代币' : '拿起洗衣券', 'lw-coin')
    hot(tools.held ? cmd + 'coin' : local + 'slotpay', sx, sy, ns, height * 0.617, '', action, 'lw-chute')
    note(cx, b + height * 0.316, width * 0.494, m.fee ? '¥' + m.fee : '洗衣券', 'lw-led')
    note(sx, b + height * 0.316, width * 0.366, action + '口', 'lw-plain')
    live((q, t, dt) => {
      const drag = v.drag?.moved && v.drag.el.classList.contains('lw-coin')
      const x0 = drag && v.drag ? v.drag.x : cx
      const y0 = drag && v.drag ? v.drag.y : cy - (tools.held ? 6 : 0)
      if (tools.held) q.halo(x0, y0, r * 2.13, '#fff28a8a')
      coin(q, x0, y0, r, !!m.fee)
      if (tools.held && dt < 0.3) q.line(x0 + r, y0, x0 + r + 10, y0, sun, 2)
    })
    tip(
      v,
      tools.held
        ? '按右边的' + action + '口确认。投入后中止不退。'
        : '手头 ' + ui.cash(v.s.l.cash) + '。拖入右槽或先拿再投。'
    )
  }
  function knob(p: Pixels, x: number, y: number, r: number, index: number, count: number) {
    const angle = (i: number) => (i / (count - 1) - 0.5) * 3.5
    for (let i = 0; i < count; i++)
      p.line(...A.xy(x, y, r + 2, angle(i)), ...A.xy(x, y, r + 6, angle(i)), i === index ? sun : metal[3], 2)
    center(p, x, y, Math.floor(r), metal[1])
    circle(p, x, y - 1, Math.floor(r * 0.75), metal[2])
    circle(p, x - 1, y - 2, Math.floor(r * 0.587), metal[3])
    p.line(...A.xy(x, y, r * 0.36, angle(index)), ...A.xy(x, y, r * 0.91, angle(index)), ink, 5)
    p.line(...A.xy(x, y, r * 0.36, angle(index)), ...A.xy(x, y, r * 0.91, angle(index)), sun, 2)
  }
  function slider(v: Frame, key: 'heat' | 'soap', x: number, y: number, w: number, max: number) {
    const { hot, p, pad, tools, live } = v
    const machine = v.m
    if (!machine?.tags) return ''
    const min = key === 'heat' ? 20 : 0
    const get = (value: number) => x + w * ((value - min) / (max - min) - 0.5)
    const set = (pos: number) => 5 * Math.round((min + (max - min) * ratio((pos - x) / w + 0.5, 0, 1)) / 5)
    const handle = Math.max(8, pad * 0.237)
    const degree = key === 'heat'
    const unit = degree ? '°C' : ' ml'
    const name = degree ? '水温' : '洗剂'
    v[key] = set
    p.rect(x - w * 0.5 - 2, y - 6, w + 4, 13, ink)
    p.rect(x - w * 0.5, y - 4, w, 9, '#3c4d60')
    for (let j = min; j <= max; j += 5) {
      const xx = get(j)
      p.rect(xx, y - 11, 1, 5, metal[3])
      p.rect(xx, y + 6, 1, 3, metal[3])
    }
    hot(
      local + key,
      x,
      y,
      w + handle * 2,
      pad,
      '',
      name + ' ' + tools[key] + unit,
      'lw-slider',
      false,
      'data-slide="' + key + '"'
    )
    live((a, t) => {
      const val = v.drag?.el.dataset.slide === key && v.drag.moved ? set(v.drag.x) : tools[key]
      const xx = get(val)
      const heat =
        v.drag?.el.dataset.slide === 'heat' && v.drag.moved ? (v.heat?.(v.drag.x) ?? tools.heat) : tools.heat
      const target = degree ? machine.temp : L.dose(machine, ratio(heat, machine.temp - 5, machine.temp + 5))
      const b = get(degree ? target - 5 : target),
        e = get(degree ? target + 5 : target)
      a.rect(x - w * 0.5, y - 3, xx - x + w * 0.5, 8, degree ? '#ce6946' : '#308f9c')
      a.rect(b - 2, y - 13, e - b + 5, 4, sun)
      a.rect(b - 2, y + 9, e - b + 5, 3, sun)
      if (!degree) a.line(b, y - 9, b, y + 8, sun, 2)
      a.rect(xx - handle * 0.71 - 1, y - handle - 1, handle * 1.41 + 2, handle * 2 + 3, ink)
      a.rect(xx - handle * 0.71, y - handle, handle * 1.41, handle * 2, degree ? '#dc784d' : '#65b6b3')
      a.rect(xx - handle * 0.51, y - handle * 0.85, handle, 3, white)
      a.line(xx, y - handle * 0.45, xx, y + handle * 0.714, ink, 2)
      if (!degree && t && v.drag?.el.dataset.slide === key) a.halo(xx, y, 23, '#5ed7d748')
    })
    return name + ' ' + tools[key] + unit
  }
  function wash(v: Frame) {
    const { p, m, tools, hot, live, note, pad, compact: c } = v
    if (!m?.tags || !m.wash) return
    const { cx, cy, r, x, y, width: w, height: h } = casing(v, true)
    const mid = x + w * 0.126
    const sy = y + h * 0.279
    const k = Math.floor(Math.min(r * 0.24, h * 0.117, w * 0.128))
    const current = program[tools.dial]
    A.ring(p, cx, cy, r)
    live((a, t, dt) => {
      A.tumble(a, cx, cy, r - 11, t * 0.86, true, false, m.key)
      if (m.soap !== undefined && m.heat !== undefined && m.soap > L.dose(m, m.heat)) {
        for (let j = 0; j < 67; j++)
          circle(
            a,
            cx + Math.sin(j * 67 + t) * (r - 26),
            cy + Math.cos(j * 9 + t * 2) * (r - 23) * 0.453,
            2 + (j % 6),
            '#bbe8ecb0'
          )
      }
      if (v.motion === 'coin' && dt < 0.6)
        for (let j = -3; j <= 3; j++) a.rect(cx + j * 2, cy - r * 0.71, 1, r * 0.73, '#a4e6efaa')
    })
    const target = L.dose(m, ratio(tools.heat, m.temp - 5, m.temp + 5))
    if (!c) {
      note(cx, cy - r * 0.323, r * 1.34, L.programs[m.wash] + '　' + m.kg + ' kg')
      note(cx, cy + r * 0.36, r * 1.33, m.temp - 5 + '–' + (m.temp + 5) + '°C　' + target + ' ml')
    } else {
      note(cx, cy - r * 0.182, 2 * r * 0.86, L.programs[m.wash] + ' ' + m.kg + ' kg')
      note(cx, cy + r * 0.222, 2 * r * 0.89, m.temp - 5 + '–' + (m.temp + 5) + '°C')
    }
    for (const [key, yy, max] of [
      ['heat', y - h * 0.266, 45],
      ['soap', y + h * 0.018, 45],
    ] as const) {
      const text = slider(v, key, mid, yy, w * 0.592, max)
      note(x - w * 0.339, yy, w * 0.302, text, 'lw-led')
    }
    const sx = x - w * 0.348
    knob(p, sx, sy, k, tools.dial, 3)
    hot(
      local + 'dial',
      x - w * 0.236,
      sy,
      w * 0.461,
      Math.max(k * 2.28, pad),
      L.programs[current],
      '转程序盘 · ' + L.programs[current],
      'lw-knob lw-program'
    )
    hot(
      cmd + 'wash:' + current + '.' + tools.heat + '.' + tools.soap,
      x + w * 0.227,
      sy,
      w * 0.369,
      pad,
      '开洗',
      '',
      'lw-key',
      !tools.soap
    )
    tip(v, '旋程序盘，拖水温和洗剂到黄线。' + (m.cold ? '冷水补一格。' : '水温升一格，洗剂减一格。'))
  }
  function dry(v: Frame) {
    const { p, m, tools, hot, note, compact: c, pad, live } = v
    if (!m?.tags || !m.dry) return
    const { cx, cy, r, x, y, width: w, height: h } = casing(v)
    A.ring(p, cx, cy, r)
    const rate = m.dry === 'low' ? '低温滚干' : '托网平晾'
    const buttonX = x + w * (c ? -0.3 : 0)
    const k = Math.min(w * 0.08, h * 0.145)
    const buttonY = y - h * (c ? 0.18 : 0.318)
    knob(p, buttonX, buttonY, k, tools.dryer === 'flat' ? 1 : 0, 2)
    hot(local + 'dryer', buttonX, buttonY, k * 2 + pad * 0.56, k * 2 + pad * 0.42, '', '切换干衣档', 'lw-knob')
    note(c ? x + w * 0.132 : x, y - h * (c ? 0.187 : 0.079), w * 0.558, L.programs[tools.dryer], 'lw-led')
    const fanY = y + h * (c ? 0.228 : 0.249)
    for (let j = -1; j <= 1; j++) {
      const dx = j * w * 0.306
      const width = w * 0.287
      const symbol = j < 0 ? 'l' : j > 0 ? 'r' : 'm'
      const words = j < 0 ? '左吹' : j > 0 ? '右吹' : '均风'
      const cy0 = fanY - (c ? 5 : 11)
      p.rect(x + dx - width * 0.465, cy0 - 9, width * 0.93, 19, ink)
      for (let n = -2; n < 3; n++) {
        const a = x + dx + n * width * 0.168
        p.line(a, cy0 - 7, a - j * 6, cy0 + 6, metal[2], 3)
        p.line(a, cy0 - 7, a - j * 6, cy0 + 6, metal[4])
      }
      hot(
        cmd + 'dry:' + tools.dryer + '.' + symbol,
        x + dx,
        fanY,
        width,
        Math.max(pad, h * 0.314),
        words,
        '偏风门 · ' + words,
        'lw-anchor lw-air'
      )
    }
    note(cx, cy - r * 0.422, r * 1.356, rate)
    const label = (side: number) => (m.wet[side] ? '水珠 ' + m.wet[side] : '干爽')
    for (const side of [0, 1])
      note(cx + (side ? 1 : -1) * r * 0.462, cy + r * 0.424, r * 0.843, label(side), 'lw-wet')
    live((a, t, dt) => {
      const blowing = ['dry', 'spin', 'lint'].includes(v.motion) && dt < 0.97
      const drag = v.drag?.moved && v.drag.el.classList.contains('lw-air')
      const index =
        drag && v.drag
          ? ratio(Math.round((v.drag.x - x) / (w * 0.306)), -1, 1)
          : ['l', 'm', 'r'].indexOf(v.last?.value?.at(-1) ?? '') - 1
      if (!blowing && !drag && m.dry === 'low') A.tumble(a, cx, cy, r - 12, t * 0.434, false, true, m.key)
      for (let j = 0; j < 2; j++) {
        const xx = cx + r * (j ? 1 : -1) * 0.387
        const yy = cy + r * 0.071 + (blowing ? Math.sin(dt * 27 + j * 3) * 3 : 0)
        const count = m.wet[j]
        A.fabric(a, xx - r * 0.37, yy - r * 0.364, r * 0.723, r * 0.622, count ? 6 : 2)
        if (!count) a.halo(xx, yy, r * 0.38, '#ffbf526a')
        for (let i = 0; i < count; i++) {
          const cols = count > 9 ? 4 : 3
          const X = xx + r * ((i % cols) - (cols - 1) / 2) * (cols === 3 ? 0.211 : 0.161),
            Y = yy + r * (Math.floor(i / cols) - 1) * 0.196
          const k = Math.round(r * 0.054)
          a.ellipse(X, Y, k, k + 1, ink)
          a.ellipse(X, Y, k - 1, k, '#62dfed')
          a.line(X, Y - k * 1.58, X - 2, Y, '#bdf8ed', 2)
          a.rect(X + 1, Y, 1, 2, white)
        }
      }
      if (blowing || drag) {
        for (let i = 0; i < 18; i++) {
          const a0 = cx + Math.sin(i * 37) * r * 0.442
          const yy = cy - r * 0.438 + ((i * 0.241 + t * 1.62) % 1) * r * 0.943
          a.line(a0, yy, a0 + (index < -1 ? 0 : index) * 10, yy + 8, '#ffda859c', 1 + (i % 2))
        }
      }
    })
    tip(v, '转干衣档，点风口。偏吹两边去水珠 3 / 1，均风各 2。')
  }
  function lint(v: Frame) {
    const { m, p, live, hot, note, compact: c, pad } = v
    if (!m?.tags) return
    const { cx, cy, r, x, y, width: w, height: h } = casing(v)
    A.ring(p, cx, cy, r)
    A.tumble(p, cx, cy, r - 12, 1.3, false, true, m.key)
    const span = w * 0.59
    const k = h * (c ? 0.205 : 0.27)
    note(cx, cy, r * 1.299, '风道不通', 'lw-tag lw-error')
    live((a) => {
      const d = v.drag
      const px = x + (d?.moved && d.el.classList.contains('lw-filter') ? ratio(d.dx, -span * 0.5, span * 0.5) : 0)
      const x0 = px - span * 0.5
      a.rect(x0 - 4, y - k - 4, span + 8, k * 2 + 8, ink)
      a.rect(x0, y - k, span, k * 2, metal[2])
      for (let j = 3; j < span; j += 4) a.line(x0 + j, y - k, x0 + j, y + k, navy)
      for (let j = 3; j < 2 * k; j += 4) a.line(x0, y - k + j, x0 + span, y - k + j, navy)
      for (let i = 0; i < 76; i++) {
        const dx = x0 + span * (0.53 + 0.414 * Math.sin(i * 29))
        const dy = y + k * 0.72 * Math.cos(i * 317)
        a.ellipse(dx, dy, 3 + (i % 6), 2 + (i % 3), i % 3 ? '#baa397b0' : '#f4e4c391')
      }
      const handle = px + span * (m.lint === 'r' ? 0.5 : -0.5)
      a.rect(handle - 5, y - k, 10, k * 2, red)
      a.rect(handle - 3, y - k, 3, k * 2, sun)
    })
    hot(local + 'clear', x, y, span, k * 2, '', '拉毛絮网', 'lw-filter')
    for (const j of [-1, 1])
      hot(
        cmd + 'lint:' + (j < 0 ? 'l' : 'r'),
        x + w * 0.418 * j,
        y,
        pad,
        pad,
        j < 0 ? '←' : '→',
        j < 0 ? '往左抽' : '往右抽',
        'lw-brass'
      )
    tip(v, '摸到红把手了？往把手那边抽出毛絮网。')
  }
  function collect(v: Frame) {
    const { p, w, m, top, dh, live, hot, note } = v
    if (!m) return
    const sleeve = m.sleeve
    const stock = sleeve || m
    if (!stock.tags) return
    const size = Math.min(dh * 0.528, w * 0.275)
    const span = Math.min(w * 0.948, size * 3.6)
    const y = top + dh * 0.713
    A.wood(p, w * 0.023, y, w * 0.953, 14)
    for (let j = 0; j < 3; j++) {
      const x = w * 0.5 + ((j - 1) * span) / 3
      const tag = stock.tags[j]
      if (sleeve) {
        A.paper(p, x - size * 0.41, y - size * 0.709, size * 0.816, size * 0.672)
        p.rect(x - size * 0.361, y - size * 0.664, size * 0.722, 3, red)
      } else A.parcel(p, x, y, size, [5, 2, 0][j])
      note(x, y - size * (sleeve ? 0.373 : 0.284), size * 0.67, tag, 'lw-writing lw-title')
      hot(
        cmd + (sleeve ? 'stamp:' : 'collect:') + tag,
        x,
        y - size * 0.331,
        size,
        size * 0.746,
        '',
        tag + ' 号 ' + (sleeve ? '贴票' : '取件'),
        'lw-tagged'
      )
    }
    const ww = Math.min(w * 0.573, 181)
    A.paper(p, w * 0.5 - ww / 2, top + dh * 0.077, ww, dh * 0.186)
    note(
      w * 0.5,
      top + dh * 0.168,
      ww * 0.95,
      (sleeve ? '袖夹' : '取件联') + '　' + stock.number + ' 号',
      'lw-writing'
    )
    if (sleeve) {
      A.fabric(p, w * 0.34, top + dh * 0.816, w * 0.32, dh * 0.167, 6)
      clip(p, w * 0.394, top + dh * 0.826, 1.41, true)
    } else
      live((a, t) => {
        for (let j = -1; j <= 1; j++) A.steam(a, w * 0.5 + (j * span) / 3, y - size * 0.52, t + 0.321 * j, 0.784)
      })
    note(w * 0.5, top + dh * 0.906, w * 0.667, sleeve ? '袖口贴票' : '凭联取回 · 两分钟', 'lw-tag')
    tip(v, sleeve ? '挑同号小票贴到袖口，工地签到认两小时。' : '摸摸热气，拿到自己的那包再走。')
  }
  function probe(v: Frame) {
    const { p, w, top, dh, m, hot } = v
    if (!m?.sleeve) return
    const size = Math.min(w * 0.376, dh * 0.472)
    for (const [i, k] of ['l', 'r'].entries()) {
      const x = w * (i ? 0.736 : 0.264),
        y = top + dh * 0.509
      A.fabric(p, x - size * 0.431, y - size * 0.657, size * 0.861, size * 1.243, 6)
      A.fabric(p, x - size * 0.481, y + size * 0.198, size * 0.962, size * 0.427, 0)
      stud(p, x + size * 0.31, y + size * 0.375, size * 0.393)
      if (m.sleeve.side === k) stain(p, x - size * 0.147, y + size * 0.314, size * 0.613, 2)
      hot(
        cmd + 'probe:' + k,
        x,
        y,
        size,
        size * 1.32,
        (i ? '右' : '左') + '袖',
        '翻' + edges[k] + '袖',
        'lw-anchor'
      )
    }
    tip(v, '哪只袖子蹭了油？翻到水槽上来。')
  }
  function scrub(v: Frame) {
    const { p, w, top, dh, compact: c, tools, m, hot, live } = v
    if (!m?.sleeve) return
    const k = w * (c ? 0.278 : 0.178),
      height = dh * (c ? 0.253 : 0.328)
    const x = w * (c ? 0.5 : 0.377),
      y = top + dh * (c ? 0.373 : 0.531)
    A.board(p, x - 1.59 * k, y - height * 1.144, k * 3.18, height * 2.288, metal[3])
    A.fabric(p, x - 1.49 * k, y - height * 1.02, k * 2.98, height * 2.04, 6)
    tray(v)
    for (let i = 0; i < 6; i++) {
      const a = x + ((i % 3) - 1) * k,
        b = y + (Math.floor(i / 3) - 0.5) * height
      const n = m.sleeve.marks.indexOf(i)
      p.rect(a - k * 0.494, b - height * 0.477, k * 0.973, height * 0.933, '#e2ddc81d')
      if (n < 0) continue
      if (m.sleeve.wiped.includes(n)) {
        p.ellipse(a, b, k * 0.34, 8, '#a9e7e555')
        if (v.motion === 'scrub' && v.last?.value[1] === String(i))
          live((q, t, dt) => {
            if (dt < 0.411) A.brush(q, a + Math.sin(dt * 20) * 17, b - height * 0.139, height * 0.81, n)
          })
      } else {
        stain(p, a, b, k * 0.822, n)
        hot(
          tools.brush < 0 ? local + 'touch:' + n : cmd + 'scrub:' + tools.brush + i,
          a,
          b,
          k * 0.968,
          height * 0.947,
          L.tools[n][0],
          '擦' + L.tools[n][0],
          'lw-anchor lw-patch',
          false,
          'data-stain="' + i + '"'
        )
      }
    }
    tip(
      v,
      tools.touch !== undefined
        ? L.tools[tools.touch][0] + '用' + L.tools[tools.touch][1] + '。'
        : m.sleeve.wiped.length
          ? '盐霜用清水，油泥用皂刷。'
          : '先用胶辊粘纸屑。拖过去，或点工具再点污印。'
    )
  }
  function hang(v: Frame) {
    const { p, w, top, dh, m, tools, hot, note, base, pad, compact: c } = v
    if (!m?.sleeve) return
    const at = (i: number) => w * (0.15 + i * 0.175),
      width = m.sleeve.width
    const cy = top + dh * 0.287
    const clips = tools.picks
    const k = clips.length === 2 ? clips[1] - clips[0] : 0
    const origin = clips[0] ?? 0
    const left = at(k || origin + width <= 4 ? origin : Math.max(0, origin - width))
    p.line(w * 0.037, cy, w * 0.962, cy, ink, 4)
    p.line(w * 0.037, cy, w * 0.962, cy, metal[3], 2)
    v.live((a, t) => {
      const d = v.drag
      const drag = d?.moved && d.el.classList.contains('lw-peg')
      const cx = drag ? at(Number(d.key.at(-1))) : left
      const end = drag ? ratio(d.x, at(0), at(4)) : cx + w * 0.175 * (k || width)
      const x0 = Math.min(cx, end)
      const span = Math.max(27, Math.abs(cx - end))
      const h = dh * 0.372
      A.fabric(a, x0, cy + 6, span, h, 6)
      const thread = cy + h * 0.684
      a.line(x0 + 3, thread, x0 + span - 3, thread, metal[3], 1, 2)
      A.fabric(a, x0 - 3, thread + 3, span + 6, h * 0.335, 0)
      const r = Math.min(span * 0.115, h * 0.112)
      stud(a, x0 + span * 0.78, thread + h * 0.19, r * 2.71)
      for (let i = 1; i <= 3; i++) {
        const progress = (t * 0.87 + 0.283 * i) % 1
        const xx = x0 + span * (0.188 * i + 0.064)
        const yy = cy + h + 6 + h * 0.151 * progress
        a.ellipse(xx, yy, 1, 2, '#7bd6dd')
        a.rect(xx, yy - 2, 1, 2, white)
      }
      for (let i = 0; i < 5; i++) {
        if (m.sleeve?.blocked === i) A.sock(a, at(i), cy + w * 0.073, w * 0.121, 3)
        const on = drag ? at(i) === cx || Math.abs(end - at(i)) < w * 0.071 : clips.includes(i)
        clip(a, at(i), cy, 1.6, on)
      }
    })
    for (let i = 0; i < 5; i++) {
      const x = at(i)
      const blocked = m.sleeve.blocked === i
      hot(
        local + 'peg:' + i,
        x,
        cy,
        w * 0.144,
        pad * 1.46,
        '',
        blocked ? '袜子占位' : i + 1 + ' 号夹',
        'lw-peg',
        blocked
      )
      if (i < 4) p.line(x, cy - 22, at(i + 1), cy - 22, white, 1, 2)
    }
    note(w * 0.5, top + dh * 0.085, w * 0.78, '袖宽 ' + width + ' 格 · 避开袜子')
    hot(
      cmd + 'hang:' + clips.join(''),
      w * 0.5,
      base - pad * 0.959,
      w * (c ? 0.58 : 0.291),
      pad,
      '挂好开风',
      '',
      'lw-key',
      k !== width
    )
    tip(v, k && k !== width ? '只拉开 ' + k + ' 格。换另一对夹子。' : '挑两只空木夹，按尺上的格数展开袖口。')
  }
  const direction = (x: number, y: number) =>
    Math.abs(x) > Math.abs(y) ? (x > 0 ? 'l' : 'r') : y > 0 ? 'u' : 'd'
  function choose(v: Scene, key: string, value: string) {
    const { m, tools: u } = v
    if (m && ['sort', 'slot', 'spray', 'peg'].includes(key)) {
      const cap = key === 'slot' ? L.balance(first(v), m.key).count : key === 'spray' ? 3 : 2
      const ix = u.picks.indexOf(+value)
      if (ix < 0) {
        if (u.picks.length === cap) u.picks.shift()
        u.picks.push(+value)
      } else u.picks.splice(ix, 1)
      if (key !== 'spray') u.picks.sort()
    }
    if (m && key === 'move' && /^[0-5]{2}$/.test(value)) {
      const from = u.picks.indexOf(+value[0])
      const to = +value[1]
      if (from >= 0 && !u.picks.includes(to) && to !== L.balance(first(v), m.key).fixed) {
        u.picks[from] = to
        u.picks.sort()
      }
    }
    if (key === 'brush') {
      u.brush = +value
      delete u.touch
    }
    if (key === 'ask') u.ask = value || ''
    if (key === 'touch') u.touch = +value
    if (key === 'lift') u.lift = !u.lift
    if (key === 'grab') u.measure = '64'
    if (key === 'tape') u.measure = value
    if (key === 'span') u.picks = [+value[0], +value[1]].sort()
    if (key === 'pay') u.held = !u.held
    if (key === 'dial') u.dial = (u.dial + (value === 'l' ? 2 : 1)) % 3
    if (key === 'speed') u.speed = rpm[(rpm.indexOf(u.speed) + (value === 'l' ? 2 : 1)) % 3]
    if (key === 'dryer') u.dryer = u.dryer === 'low' ? 'flat' : 'low'
    if (key === 'heat' || key === 'soap') {
      const lo = key === 'heat' ? 20 : 0
      const next = value === undefined ? (u[key] >= 45 ? lo : u[key] + 5) : +value
      u[key] = ratio(next, lo, 45)
    }
  }
  function move(v: Frame, d: Drag) {
    const row = d.el.dataset.streak
    if (!v.mat || !v.m?.tags || row === undefined || v.tools.brush < 0) return
    const { rw, x } = v.mat,
      r = v.m.grit[+row]
    if (Math.abs(d.dy) > v.mat.rh * 0.174) return
    if (!d.rubs) d.rubs = ''
    if (d.rubs.length >= r.left) return
    const dir = d.rubs.length % 2 ? (r.dir === 'l' ? 'r' : 'l') : r.dir
    const side = dir === 'l' ? -1 : 1
    if (d.rubs.length === 0 && d.x0 * side > x * side + rw * 0.074) return
    if ((d.x - x) * side > rw * 0.157) d.rubs += dir
  }
  function drop(v: Frame, d: Drag, target: HTMLElement | null | undefined) {
    const to = target?.dataset.go
    const cls = (name: string) => d.el.classList.contains('lw-' + name)
    const slot = target?.dataset.slot
    if (d.el.dataset.slide) {
      const name = d.el.dataset.slide
      if ((name === 'heat' || name === 'soap') && v[name]) return local + name + ':' + v[name](d.x)
    }
    if (
      cls('swatch') &&
      v.net &&
      Math.abs(d.x - v.net[0]) < v.net[2] * 0.61 &&
      Math.abs(d.y - v.net[1]) < v.net[2] * 0.43
    )
      return d.key
    if (v.socks && cls('lower')) {
      const { width, count } = v.socks
      const steps = ratio(Math.round(Math.abs(d.dx) / width), 1, count - 1)
      if (count > 1 && Math.abs(d.dx) > Math.max(Math.abs(d.dy), width * 0.21) && steps > 0)
        return cmd + 'turn:' + (d.dx > 0 ? 'r' : 'l') + (steps > 1 ? steps : '')
    }
    if (cls('here') && to?.startsWith(cmd + 'press:')) return to
    if (cls('mist') && target?.dataset.tile !== undefined) return cmd + 'undo'
    if (
      v.grid &&
      v.job &&
      'folds' in v.job &&
      cls('fabric') &&
      !v.tools.lift &&
      Math.max(Math.abs(d.dx), Math.abs(d.dy)) > v.grid.cell * 0.243
    ) {
      const edge = direction(d.dx, d.dy)
      if ('lr'.includes(edge) ? L.quilt(v.job.folds).across : L.quilt(v.job.folds).down)
        return cmd + 'fold:' + edge
    }
    if (cls('tape') && to?.startsWith(local + 'tape:')) return to
    if (cls('peg') && to?.startsWith(local + 'peg:') && to !== d.key)
      return local + 'span:' + d.key.at(-1) + to.at(-1)
    if (cls('coin') && target?.classList.contains('lw-chute')) return cmd + 'coin'
    if (cls('brush')) {
      const n = d.key.at(-1)
      if (target?.dataset.stain !== undefined) return cmd + 'scrub:' + n + target.dataset.stain
      if (v.m?.tags && target?.dataset.streak !== undefined) {
        const j = target.dataset.streak
        return cmd + 'rub:' + n + j + v.m.grit[+j].dir
      }
    }
    if (cls('streak') && d.rubs) return cmd + 'rub:' + v.tools.brush + d.el.dataset.streak + d.rubs
    if ((cls('slot') || cls('hold')) && slot !== undefined && +slot !== v.drum?.hole) {
      if (v.m?.tags && v.m.stage === 'spin') return Number(d.el.dataset.slot) === v.m.spin.heavy ? to : null
      if (v.tools.picks.includes(+slot)) return null
      if (cls('hold')) return local + 'slot:' + slot
      const from = d.el.dataset.slot
      if (v.tools.picks.includes(Number(from))) return local + 'move:' + from + slot
    }
    if (cls('filter') && Math.abs(d.dx) > v.w * 0.067) return cmd + 'lint:' + (d.dx < 0 ? 'l' : 'r')
    if (cls('air') && to?.startsWith(cmd + 'dry:')) return to
    if (cls('knob')) return d.key + ':' + (d.dx < 0 ? 'l' : 'r')
    if (cls('bundle') && d.dy < -v.dh * 0.13) return cmd + 'finish'
    if (cls('tagged') && d.dy > v.dh * 0.095) return d.key
    return null
  }
  function pointer(v: Frame, p: Pixels) {
    const d = v.drag
    if (!d?.moved) return
    const cls = (name: string) => d.el.classList.contains('lw-' + name)
    if (cls('brush')) A.brush(p, d.x, d.y, 54, Number(d.key.at(-1)))
    else if (cls('slot') || cls('hold')) {
      const from = Number(d.el.dataset.slot)
      if (v.m?.tags && v.m.stage === 'spin') {
        if (from !== v.m.spin.heavy) return
        A.fabric(p, d.x - 22, d.y - 14, 43, 28, 1)
      } else if (cls('hold') || v.tools.picks.includes(from)) A.fabric(p, d.x - 22, d.y - 14, 43, 28, 0)
      else return
    } else if (cls('mist')) {
      A.brush(p, d.x, d.y, 52, 1)
      for (let j = 0; j < 14; j++) p.rect(d.x - 17 - j * 1.8, d.y - 14 + Math.sin(j * 117) * j, 2, 2, '#b6fff5ad')
    } else if (cls('bundle') || cls('tagged')) A.parcel(p, d.x, d.y + 18, 75, 2)
    else if (cls('tape') || cls('peg')) clip(p, d.x, d.y, 1.86, true)
    else if (!['filter', 'streak', 'here', 'coin', 'fabric', 'swatch', 'lower', 'slider', 'knob'].some(cls))
      return
    A.hand(p, d.x, d.y, v.compact ? 0.927 : 1.2)
  }
  function keys(v: Frame, el: HTMLElement, x: number, y: number) {
    if (
      (el.classList.contains('lw-pair') || el.classList.contains('lw-lower')) &&
      x &&
      v.socks &&
      v.socks.count > 1
    )
      return cmd + 'turn:' + (x < 0 ? 'l' : 'r')
    if (el.dataset.slide) {
      const name = el.dataset.slide
      if (name === 'heat' || name === 'soap') return local + name + ':' + (v.tools[name] + 5 * (x - y))
    }
    if (el.classList.contains('lw-knob')) return el.dataset.go + ':' + (x - y < 0 ? 'l' : 'r')
    if (el.classList.contains('lw-filter') && x) return cmd + 'lint:' + (x < 0 ? 'l' : 'r')
    return ''
  }
  function focus(v: Frame) {
    if (v.motion === 'press') return '.lw-here'
    if (v.motion === 'grab') return '.lw-tape'
    if (v.motion === 'brush') return '.lw-patch,.lw-streak'
    if (v.motion === 'scrub') return '.lw-brush,.lw-peg:not(:disabled)'
    if (['heat', 'soap'].includes(v.motion)) return '[data-slide="' + v.motion + '"]'
    if (v.motion === 'use') return '.lw-swatch'
    if (v.motion === 'take' && v.q?.job === 'iron') return '.lw-here'
    return null
  }
  function draw(v: Frame) {
    if (v.job && v.q) return v.job.done ? finish(v) : { iron, sock: socks, fold }[v.q.job](v)
    const m = v.m
    if (!m) return
    if (m.stage === 'load') return m.balance ? drum(v, false) : m.key === 'uniform' ? tape(v) : spray(v)
    if (m.stage === 'spin') return drum(v, true)
    const stages: Record<string, (v: Frame) => void> = {
      bag,
      rub,
      probe,
      coin: payment,
      scrub,
      hang,
      stamp: collect,
      wash,
      dry,
      lint,
      collect,
    }
    stages[m.stage](v)
  }
  return Object.freeze({ draw, pointer, move, drop, keys, focus, choose })
}
export type BenchApi = ReturnType<typeof createLaundryBench>
