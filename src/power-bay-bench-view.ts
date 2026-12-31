import { required } from './garage-state.ts'
import type { PowerBayArtApi, Frame } from './power-bay-art'
import type { Box } from './room-elements'
type Dependencies = { PowerBayArt: PowerBayArtApi }

export function createPowerBayBench(deps: Dependencies) {
  const { metal, cable, colors, part, tag } = deps.PowerBayArt
  const { ink, black, blue, iron, silver, light, paper, white, gold, orange, red, mint, teal, grain } = colors
  function screw(p: Frame, x: number, y: number, r = 4) {
    const { ellipse, line } = p
    ellipse(x, y + 2, r + 2, r + 1, black)
    ellipse(x, y, r + 1, r + 1, iron)
    ellipse(x, y, r, r, silver)
    line(x - r * 0.48, y - r * 0.57, x + r * 0.48, y + r * 0.57, white, 2)
    line(x - r * 0.5, y - r * 0.5 + 1, x + r * 0.5, y + r * 0.5 + 1, ink)
    line(x - r * 0.5, y + r * 0.5 + 1, x + r * 0.5, y - r * 0.5 + 1, ink)
  }
  function latch(p: Frame, x: number, y: number, k = 1) {
    p.placed(x, y, k, () => {
      metal(p, -12, -10, 24, 20, blue)
      for (const j of [-7, 1]) {
        p.rect(-10, j, 20, 6, ink)
        for (let i = -9; i <= 7; i += 4) p.rect(i, j, 2, 5, iron)
      }
      metal(p, -5, -11, 10, 22, silver, 1)
      screw(p, 0, 0, 3)
    })
  }
  function shelf(p: Frame, start: number, base: number, span: number) {
    const { w, rect, line, patch, ellipse } = p
    const x = w / 2 - span * 1.5,
      y = start,
      h = base - start + 20
    metal(p, x - 4, start, 3 * span + 8, h + 4, '#364650')
    for (let u = x + 3; u < x + span * 3; u += 7)
      for (let v = start + 4; v < base - 4; v += 7) {
        rect(u, v, 2, 1, '#050f1e')
        rect(u, v + 1, 2, 1, '#a1bcc546')
      }
    for (let i = 0; i < 4; i++) {
      const u = x + i * span
      metal(p, u - 4, y - 3, 8, h + 8, '#9a5138')
      for (let j = y + 5; j < base; j += 16) {
        rect(u - 2, j, 4, 7, ink)
        rect(u - 2, j, 3, 2, silver)
      }
      screw(p, u, y + 5, 2)
    }
    for (let i = 0; i < 3; i++) {
      const center = x + span * (i + 0.5),
        cy = y + 8
      metal(p, center - span * 0.43, cy, span * 0.86, 10, iron)
      rect(center - span * 0.41, cy + 3, span * 0.82, 3, ink)
      for (let j = -2; j <= 2; j++) {
        const u = center + span * j * 0.17
        const len = Math.min(34, Math.max(12, h * 0.19)) + p.rand(7)
        p.path([u, cy + 3, u, cy + len, u + 5, cy + len + 3, u + 7, cy + len - 4], ink, 4)
        p.path([u, cy + 4, u, cy + len, u + 4, cy + len + 2, u + 6, cy + len - 3], silver, 2)
        rect(u, cy + 5, 2, 4, light)
        if (Math.abs(j) === 2) {
          const c = [teal, orange, '#567da1'][i]
          for (let k = 0; k <= 2; k++) {
            const b = cy + len + 4 - k * 3
            ellipse(u + 3, b, 6, 6, ink)
            ellipse(u + 3, b - 1, 5, 5, c)
            ellipse(u + 3, b - 1, 3, 3, ink)
          }
          line(u + 3, cy + len - 6, u + 1, cy + len - 13, silver, 2)
        }
      }
      if (i === 1) tag(p, center, cy + 22, '照钢印取件', white, red, 0.94)
      else if (h >= 117) {
        const ww = Math.min(span * 0.49, 68)
        const left = center - ww / 2
        const v = cy + 16
        rect(left, v, ww, 22, i ? paper : '#b4d1c3')
        rect(left + 2, v + 2, 2, 18, red)
        for (let j = 0; j < 4; j++) rect(left + 7, v + 5 + j * 4, ww * 0.6 - p.rand(7), 1, iron)
        rect(center - 3, v - 3, 11, 6, '#a1815a')
        if (ww >= 56) {
          ellipse(left + ww - 11, v + 13, 6, 6, red)
          ellipse(left + ww - 11, v + 13, 5, 5, paper)
          line(left + ww - 14, v + 16, left + ww - 8, v + 10, red, 2)
        }
        patch(left, v, ww, 21, grain, 15)
      }
    }
    metal(p, x - 6, base - 11, 3 * span + 12, 32, '#404e5e')
    rect(x - 5, base - 9, 3 * span + 10, 3, silver)
    for (let i = 0; i < 4; i++) screw(p, x + i * span, base + 6, 3)
    if (x > 45) {
      for (const side of [x * 0.5, w - x * 0.5]) {
        const k = Math.min(0.99, x / 76, h / 125)
        part(p, side, y + 42 * k, k, side < w / 2 ? 'seal' : 'measure')
        part(p, side, y + 98 * k, k, side < w / 2 ? 'service' : 'charge')
      }
    }
  }
  function bracket(p: Frame, x: number, y: number, w: number, i: number) {
    const { rect, ellipse, line } = p
    const width = w * [0.65, 0.79, 0.94][i]
    const u = x - width * 0.5
    metal(p, u, y - 5, width, 16, iron)
    rect(u + 4, y - 2, width - 8, 2, silver)
    rect(u + 4, y + 3, width - 8, 3, blue)
    for (const b of [u + 6, u + width - 6]) {
      ellipse(b, y + 2, 5, 6, silver)
      ellipse(b, y + 3, 3, 4, black)
      line(b, y - 20, b, y - 4, gold, 1, 3)
      rect(b - 4, y - 22, 9, 2, gold)
      line(b - 2, y + 4, b + 2, y + 6, iron)
    }
    line(u + 5, y - 21, u + width - 5, y - 21, '#e89c4e')
    rect(x - width * 0.22, y + 2, width * 0.44, 5, [orange, teal, gold][i])
  }
  function harness(p: Frame, x: number, y: number, w: number, h: number, model: string) {
    const { rect, line, patch } = p
    const l = x + 15,
      r = x + w - 15,
      t = y + 20,
      b = y + h - 32
    for (let j = 0; j < 4; j++) {
      const u = l + 8 + j * 4,
        v = r - 8 - j * 4
      const c = [black, '#834436', teal, iron][j]
      cable(p, u, b - 5, u, t + 4, 14, c, 4)
      cable(p, v, b - 5, v, t + 3, 7, c, 4)
      cable(p, u, t + 3 + j * 3, v, t + 3 + j * 3, 5 + j, c, 3)
    }
    for (const u of [l + 13, r - 13]) {
      latch(p, u, t + 14, 0.91)
      latch(p, u, b - 23, 0.91)
    }
    for (const u of [l + 3, r - 3]) for (const v of [t + 2, b - 2]) screw(p, u, v)
    rect(l + 22, b - 12, w - 74, 10, '#10202f')
    for (let j = 0; j < 3; j++)
      cable(p, l + 17, b - 8 - j * 5, r - 17, b - 15 + j * 4, 5 - j, [iron, '#365d66', '#9d4e31'][j], 3)
    for (let j = l + 38; j < r - 24; j += 54) {
      metal(p, j, b - 16, 12, 15, '#556978', 1)
      rect(j + 2, b - 11, 8, 4, ink)
      rect(j + 4, b - 11, 2, 4, silver)
    }
    if (model === 'wire' || model === 'probe') {
      const cy = (t + b) * 0.5
      for (const j of [-1, 1]) {
        const v = cy + j * Math.min(64, h * 0.16)
        rect(l + 32, v - 16, w - 94, 27, '#182335')
        for (let u = l + 36; u < r - 34; u += 16) {
          rect(u, v - 13, 9, 19, '#354757')
          rect(u + 2, v - 12, 6, 15, '#223341')
          line(u, v - 12, u + 8, v - 12, '#58727c')
        }
        patch(l + 32, v - 14, w - 97, 25, grain, Math.floor(w / 3))
      }
    }
  }
  function terminal(p: Frame, x: number, y: number, d: number, channel: number) {
    const c = [orange, teal, '#697fb4'][channel]
    const { line, rect, ellipse } = p
    const j = y - d - 24,
      tail = y + d + 8
    const top = Math.max(j - 26, p.top + 51)
    for (let i = -1; i <= 1; i++) cable(p, x + i * 7, top, x + i * 5, j + 11, 9, c, 7)
    const body = d * 0.94
    metal(p, x - body, j, body * 2, tail - j, '#48536a')
    rect(x - body + 4, j + 3, body * 2 - 8, 13, '#212e40')
    metal(p, x - 19, j - 9, 38, 25, '#7d573f')
    for (let i = 0; i < 4; i++) {
      rect(x - 15 + i * 8, j - 6, 5, 13, '#dd9c60')
      rect(x - 15 + i * 8, j - 6, 2, 13, '#ffc685')
    }
    line(x - 17, j - 3, x + 15, j - 3, ink, 2)
    line(x - 17, j + 2, x + 15, j + 2, ink, 2)
    for (const u of [x - body + 4, x + body - 4]) screw(p, u, j + 11, 3)
    ellipse(x, y, d + 3, d + 3, ink)
    for (let t = 0; t < 8; t++) {
      const a = (t * Math.PI) / 4
      const u = Math.cos(a),
        v = Math.sin(a)
      line(x + u * d * 0.95, y + v * d * 0.95, x + u * d * 1.13, y + v * d * 1.13, iron, 7)
    }
    const capTop = y + d + 26,
      capBottom = required(p.g.probe).base - 55
    if (capBottom - capTop > 12) {
      const k = Math.min(body, 32)
      metal(p, x - k, capTop, k * 2, capBottom - capTop, channel === 0 ? red : blue)
      for (let i = capTop + 4; i < capBottom - 2; i += 5)
        rect(x - k + 4, i, k * 2 - 8, 2, channel === 0 ? '#c76849' : '#678799')
      rect(x - k + 4, capBottom - 4, k * 2 - 8, 4, ink)
      for (const u of [x - k + 5, x + k - 8]) metal(p, u, capTop - 5, 7, 8, silver)
    }
  }
  function toolBox(p: Frame, x: number, y: number, w: number, h: number) {
    const { rect, ellipse, line } = p
    const b = y + h
    metal(p, x, y, w, h, '#c47628')
    metal(p, x + 4, y + 3, w - 8, h - 7, '#29364a')
    for (let j = 0; j < 3; j++) rect(x + 2, y + 7 + j * 7, 3, 4, gold)
    rect(x + 8, y + 7, w - 16, h * 0.54, '#060f16')
    rect(x + 10, y + 9, w - 20, h * 0.54 - 4, '#153135')
    const cy = b - Math.max(8, h * 0.16)
    for (const u of [x + 11, x + w - 12]) {
      const redLead = u < x + 12
      ellipse(u, cy, 6, 6, ink)
      ellipse(u, cy, 4, 4, redLead ? orange : iron)
      ellipse(u, cy, 2, 2, ink)
      const dir = redLead ? -1 : 1
      cable(p, u, cy, u + dir * 18, b + 7, 15, redLead ? red : black, 4)
      line(u + dir * 18, b + 10, u + dir * 28, b + 16, silver, 2)
    }
    const cx = x + w * 0.5
    ellipse(cx, cy, 8, 8, black)
    line(cx - 2, cy + 5, cx + 3, cy - 5, silver, 4)
    rect(cx + 1, cy - 5, 3, 3, paper)
    return { x: cx, y: y + 6 + h * 0.27, w: w - 24, h: h * 0.48 }
  }
  function reading(p: Frame, screen: Box, signal: boolean, message: string, tick: number, blocked = false) {
    const { x, y, w, h } = screen
    const tint = blocked ? gold : mint
    p.rect(x - w / 2, y - h * 0.43, w, h * 0.93, '#153135')
    p.label(x, y - h * 0.16, message, Math.min(p.f + 1, Math.max(10, h * 0.42)), tint)
    const points = []
    for (let j = 0; j <= w; j++) {
      const peak = signal ? Math.max(-1, Math.min(1, Math.sin((j + tick * 3) * 0.35) * 1.66)) : 0
      points.push(x - w / 2 + j, y + h * 0.25 - peak * h * 0.108)
    }
    p.path(points, tint)
  }
  function vent(p: Frame, x: number, y: number, k: number, mode: string, age: number) {
    const { rect, line, ellipse, shape } = p
    const warm = mode === 'warm',
      cold = mode === 'defrost'
    p.placed(x, y, k, () => {
      rect(-40, -29, 76, 62, ink)
      rect(-38, -27, 72, 55, blue)
      rect(-36, -25, 68, 49, warm ? '#8e482d' : '#1c4453')
      ellipse(-7, 0, 22, 22, black)
      for (let i = 0; i < 5; i++) {
        const a = age * 0.38 + i * 1.2566
        ellipse(-7 + Math.cos(a) * 13, Math.sin(a) * 13, 7, 7, warm ? orange : teal)
        line(-7, 0, -7 + Math.cos(a) * 13, Math.sin(a) * 13, iron, 5)
      }
      ellipse(-7, 0, 6, 6, iron)
      ellipse(-7, 0, 3, 3, light)
      for (let v = -18; v <= 18; v += 6) {
        rect(-34, v, 54, 3, silver)
        rect(-34, v, 54, 1, light)
        rect(24, v, 5, 3, warm ? gold : mint)
      }
      if (cold) {
        for (let i = 0; i < 6; i++) {
          const d = Math.max(0, 18 - (i % 3) * 4 - age * 0.8)
          if (!d) continue
          const u = -29 + i * 8
          shape([u - 3, -20, u + 4, -20, u, -20 + d], light)
          rect(u, -20 + d + (((age + i) * 2) % 24), 2, 5, '#88cce4')
        }
      }
      for (let j = 0; j < 3; j++) {
        const points = []
        for (let i = 0; i <= 37; i++) points.push(36 + i, -12 + 10 * j + Math.sin((i - age * 3) * 0.16) * 2.5)
        p.path(points, warm ? gold : mint, 2)
      }
      const points = [52, -24]
      for (let j = 0; j < 8; j++)
        points.push(52 + j * 5.8, -20 + j * 2.9 + Math.sin(j * 0.84 - age * 0.49) * j * 0.9)
      p.path(points, ink, 8)
      p.path(points, white, 6)
      rect(45, -28, 15, 6, red)
      rect(45, -28, 15, 2, orange)
      if (warm) p.halo(1, 0, 36, '#fc923750')
    })
  }
  function drive(p: Frame, x: number, y: number, ev: boolean, scale: number) {
    const { rect, ellipse, line } = p
    p.placed(x, y, scale, () => {
      if (ev) {
        metal(p, -31, -15, 62, 30, teal)
        metal(p, 31, -6, 5, 12, silver)
        rect(-27, -11, 54, 22, ink)
        for (let j = 0; j < 6; j++) rect(-25 + 9 * j, -9, 7, 17, j < 4 ? mint : '#213c4a')
        line(-36, 18, 36, 18, orange, 3)
        for (const xx of [-30, 22]) metal(p, xx, 13, 8, 10, silver)
      } else {
        metal(p, -23, -8, 46, 21, iron)
        metal(p, -29, -14, 30, 8, blue)
        metal(p, -19, -18, 10, 6, silver)
        for (let j = -14; j <= 9; j += 5) rect(j, -4, 3, 14, ink)
        ellipse(-24, 5, 10, 11, ink)
        ellipse(-24, 4, 8, 9, silver)
        ellipse(-24, 4, 5, 5, blue)
        p.path([14, -7, 19, -15, 29, -15, 33, -6, 33, 10], ink, 7)
        p.path([14, -7, 19, -15, 29, -15, 33, -6, 33, 10], silver, 4)
        line(-34, 19, 36, -21, red, 6)
        line(-34, 17, 36, -23, orange, 2)
      }
    })
  }
  function surface(p: Frame, x: number, y: number, w: number, h: number, kind: string) {
    const { rect, line, patch, ellipse } = p
    const t = y + 36,
      b = y + h - 34
    const l = x + 18,
      r = x + w - 18
    rect(l, t, w - 36, b - t, ink)
    if (kind === 'pane') {
      p.fade(l + 3, t + 3, w - 42, b - t - 6, '#7fa9bf', '#274961')
      for (let u = l + 38; u < r - 5; u += 36) {
        rect(u, t + 5, 6, b - t - 9, '#2a4355')
        rect(u, t + 5, 2, b - t - 11, '#c3dfeb')
        line(u, t + 9, u - 24, b - 8, '#c9f6ff55', 4)
        line(u + 4, t + 8, u - 20, b - 9, '#c9f6ff44')
      }
      for (let i = 0; i < w * 0.12; i++) {
        const u = l + 3 + p.rand(w - 44),
          v = t + 1 + p.rand(22)
        rect(u, v, 3, 6, '#567486')
        rect(u, v, 2, 3, light)
      }
      patch(l + 3, b - 15, w - 42, 10, [silver, light, '#a1c4dd'], w, 3)
    } else if (kind === 'floor') {
      for (let u = l + 2; u < r - 12; u += 24) {
        const width = Math.min(23, r - u - 2)
        rect(u, t + 3, width, b - t - 6, p.pick(['#92613c', '#ab7850', '#81513a']))
        rect(u, t + 4, 2, b - t - 8, '#d8a86d')
        for (let j = 0; j < 9; j++)
          rect(u + 3 + p.rand(width - 5), t + 4 + p.rand(b - t - 19), 1, 3 + p.rand(12), '#31222e7a')
        for (const v of [t + 11, b - 8]) screw(p, u + width * 0.5, v, 2)
      }
      for (let u = l + 4; u < r - 7; u += 5) line(u, b - 14, u + 4, b - 23, '#ffdc9570', 2)
    } else if (kind === 'liner') {
      rect(l + 3, t + 3, w - 42, b - t - 6, '#668393')
      for (let u = l + 5; u < r - 12; u += 15) {
        rect(u, t + 4, 7, b - t - 8, '#b8c4bb')
        rect(u, t + 5, 2, b - t - 10, white)
        rect(u + 8, t + 4, 2, b - t - 8, blue)
      }
      patch(l + 3, t + 4, w - 42, b - t - 8, grain, w, 4)
    } else if (kind === 'service') {
      for (let u = l + 4; u < r - 8; u += 9) {
        rect(u, t + 4, 4, b - t - 8, silver)
        rect(u, t + 4, 2, b - t - 8, '#334052')
      }
      for (let v = t + 5; v < b - 7; v += 8) rect(l + 4, v, w - 44, 3, '#496576')
      for (let i = 0; i < 2; i++) {
        const u = l + (r - l) * (i ? 0.75 : 0.25)
        ellipse(u, t + 16, 15, 14, ink)
        for (let j = 0; j < 5; j++)
          ellipse(u + 9 * Math.cos(j * 1.26), t + 16 + 8 * Math.sin(j * 1.26), 4, 4, iron)
      }
    } else {
      const paint = p.m.own ? '#' + p.m.own.box : iron
      metal(p, l + 3, t + 3, w - 42, b - t - 8, paint)
      for (const u of [l + 14, r - 31]) {
        metal(p, u, t + 4, 17, b - t - 9, iron)
        rect(u + 2, t + 4, 4, b - t - 10, silver)
        latch(p, u + 8, t + 16)
        latch(p, u + 8, b - 17)
      }
      for (let i = l + 39; i < r - 49; i += 25) rect(i, t + 6, 21, 6, i % 2 ? red : white)
    }
    const middle = y + h * 0.5
    for (const v of [middle - 34, middle + 30]) {
      rect(l - 2, v, w - 32, 5, ink)
      rect(l - 2, v, w - 32, 1, silver)
    }
    for (const u of [l + 6, r - 6]) for (const v of [t + 8, b - 8]) screw(p, u, v, 3)
  }
  function roller(p: Frame, x: number, y: number, k: number) {
    p.placed(x, y, k, () => {
      const { line, rect, ellipse } = p
      line(5, -3, 29, -25, ink, 13)
      line(5, -3, 29, -25, '#cf5d29', 10)
      line(3, -5, 26, -26, gold, 4)
      line(-3, 1, 15, -13, ink, 9)
      line(-3, 1, 15, -13, silver, 5)
      rect(-21, -9, 32, 18, ink)
      rect(-21, -7, 28, 14, '#23847a')
      rect(-20, -5, 27, 4, mint)
      for (let i = -17; i < 4; i += 5) rect(i, -6, 2, 13, '#1235418d')
      ellipse(-20, 0, 5, 9, ink)
      ellipse(-20, 0, 4, 7, iron)
      screw(p, -20, 0, 2)
      ellipse(7, 0, 6, 9, blue)
      ellipse(7, 0, 5, 8, silver)
      screw(p, 7, 0, 3)
    })
  }
  return Object.freeze({
    surface,
    roller,
    shelf,
    bracket,
    harness,
    terminal,
    screw,
    toolBox,
    reading,
    vent,
    drive,
  })
}
export type PowerBayBenchApi = ReturnType<typeof createPowerBayBench>
