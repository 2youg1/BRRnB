import * as time from './calendar.ts'
import { CampPixel, type Pixels } from './camp-pixel.ts'
import type { Box } from './room-elements'
import type { OutpatientApi, OutpatientShift } from './outpatient'
import type { LocalHeatApi, LocalHeatState } from './local-heat'
import type { ClinicApi } from './clinic'
import type { RhinitisApi } from './rhinitis'
import type { ConditioningApi } from './conditioning'
export type State = Parameters<OutpatientApi['options']>[0] & { localHeat?: LocalHeatState }
export type Sheet =
  OutpatientShift | ({ stage: 'form' } & Partial<Record<Exclude<keyof OutpatientShift, 'stage'>, never>>)
export type Point = { x: number; y: number }
type Dial = { key: 'length' | 'mark'; max: number; value?: string | number }
type Meta = {
  text?: string
  style?: string
  active?: boolean
  pressed?: boolean
  dial?: Dial
  drag?: string
  drop?: string
  value?: number
}
export type Target = Meta & Box & { label: string; go: string }
export type Drag = Point & { obj: Target; id: number; el: HTMLElement; start: Point; moved: boolean }
type Parcel = ReturnType<OutpatientApi['parcels']>[number] & { damaged?: boolean }
type Row = { key?: string; name: string; left?: string; right: string; selected?: boolean }
export type Frame = {
  s: State
  p: Sheet
  stage: Sheet['stage']
  base: HTMLCanvasElement
  site: NonNullable<ReturnType<ClinicApi['site']>>
  small: boolean
  w: number
  h: number
  d: number
  end: number
  chat: number
  held: string
  motion: string
  aim: Point | null
  worker: string
  targets: Target[]
  call?: ReturnType<OutpatientApi['call']>
  pal: string[]
  night: boolean
  prop?: Point & { k: number; prop: string }
  actor?: Point & { k: number }
  tab?: Box
  hit: (go: string, x: number, y: number, b: number, v: number, label: string, meta?: Meta) => void
  txt: (x: number, y: number, b: number, v: number, lines: string[], cls: string) => void
}
type Dependencies = {
  Outpatient: OutpatientApi
  Clinic: ClinicApi
  LocalHeat: LocalHeatApi
  Rhinitis: RhinitisApi
  Conditioning: ConditioningApi
  Purse: { chargeable(s: State): boolean; notes(s: State): number }
}
export function createOutpatientArt(deps: Dependencies) {
  const O = deps.Outpatient
  const ink = '#18213a',
    sand = '#ffdda4',
    rice = '#fff1c1',
    gold = '#f1ad51',
    red = '#b94738',
    mint = '#9ce7d3',
    sea = '#296361',
    deep = '#123541',
    paper = '#f4dbac',
    white = '#efefda'
  const round = Math.round
  const palettes: Record<number, string[]> = {
    19: ['#275773', '#4b858e', '#8cb4af', '#654041', '#af6844', '#6a4141'],
    9: ['#4b473b', '#5a7161', '#b4bb88', '#5a3432', '#ac683d', '#663434'],
    3: ['#373859', '#51748a', '#a3cfca', '#46283f', '#88504a', '#562836'],
  }
  function edge(
    c: Pixels,
    x: number,
    y: number,
    w: number,
    h: number,
    fill: string,
    top = '#ffeaab',
    shade = '#513742'
  ) {
    c.rect(x - 1, y - 1, w + 2, h + 3, ink)
    c.rect(x, y, w, h, fill)
    c.rect(x, y, w, 1, top)
    c.rect(x, y + 1, 1, h - 2, top)
    c.rect(x + w - 2, y + 1, 2, h - 1, shade)
    c.rect(x, y + h - 2, w, 2, shade)
  }
  function sprout(c: Pixels, x: number, y: number, l: number, tint = sea) {
    const a = l * 1.45
    c.shape(
      [x, y + 0.65 * a, x - a * 0.1, y - a * 0.58, x - a * 1.1, y - a * 0.85, x - a * 0.93, y - a * 0.03],
      tint
    )
    c.shape([x, y + 0.52 * a, x + 0.32 * a, y - a * 0.83, x + a * 1.2, y - a * 1.14, x + a, y - 0.2 * a], tint)
    c.line(x, y + 0.09 * a, x, y + 0.89 * a, tint, Math.max(1, round(l * 0.52)))
    c.line(x - a * 0.64, y + 0.86 * a, x + a * 0.64, y + 0.86 * a, tint, 2)
  }
  function shadow(c: Pixels, x: number, y: number, w: number, h: number) {
    c.rect(x + 1, y + 4, w + 2, h + 1, '#2015256c')
    c.rect(x + 4, y + 5, w + 3, h + 3, '#20152536')
  }
  function screw(c: Pixels, x: number, y: number) {
    c.ellipse(x, y, 2, 2, ink)
    c.ellipse(x, y, 1, 1, '#a8aea0')
    c.line(x - 1, y + 1, x + 1, y - 1, '#505666')
  }
  function clock(c: Pixels, x: number, y: number, s: State) {
    for (const [r, color] of [
      [25, ink],
      [23, '#b47754'],
      [21, '#ffcd7b'],
      [19, '#604034'],
      [18, '#ffdfa1'],
    ] as const)
      c.ellipse(x, y, r, r, color)
    for (let i = 0; i < 12; i++) {
      const a = (Math.PI * i) / 6
      c.line(x + Math.sin(a) * 14, y - Math.cos(a) * 14, x + Math.sin(a) * 16, y - Math.cos(a) * 16, ink)
    }
    for (const [i, len, k] of [
      [time.minute(s) / 720, 9, 2],
      [time.minute(s) / 60, 13, 1],
    ]) {
      c.line(x, y, x + Math.sin(i * 2 * Math.PI) * len, y - Math.cos(i * 2 * Math.PI) * len, ink, k)
    }
    c.ellipse(x, y, 2, 2, red)
  }
  function lamp(c: Pixels, x: number, y: number, k = 1) {
    c.line(x, 0, x, y, ink, 3)
    c.line(x - 1, 0, x - 1, y, '#987459')
    c.placed(x, y, k, () => {
      edge(c, -6, -2, 12, 9, '#91624e')
      c.shape([-8, 2, 8, 2, 22, 13, -22, 13], ink)
      c.shape([-7, 3, 7, 3, 18, 12, -18, 12], '#346467')
      c.shape([-7, 3, -3, 3, -9, 12, -17, 12], '#6c9690')
      c.rect(-23, 12, 46, 4, ink)
      c.rect(-21, 13, 42, 2, gold)
      c.ellipse(0, 16, 13, 3, '#fff6b1')
      c.halo(0, 20, 44, '#ffbf5799')
      c.halo(0, 18, 19, '#ffe379a1')
    })
  }
  function cabinet(c: Pixels, g: Frame, x: number, y: number, w: number, h: number) {
    const { rect, rand, patch, pick, fade } = c
    const { pal } = g
    edge(c, x, y, w, h, pal[3], '#c29568', '#352737')
    for (let a = x + 5; a < x + w - 20; a += 48) {
      for (let b = y + 6; b < y + h - 18; b += 30) {
        const length = Math.min(44, x + w - a - 3)
        edge(c, a, b, length, 26, pal[1], pal[2], pal[0])
        if (b > y + h * 0.52 && g.p.kind !== 'fill') {
          edge(c, a + length / 2 - 9, b + 5, 17, 8, '#ba8242')
          rect(a + length / 2 - 7, b + 7, 13, 3, '#f9d7a3')
          rect(a + length / 2 - 4, b + 8, 7, 1, '#8c6564')
          rect(a + length / 2 - 7, b + 15, 14, 4, ink)
          rect(a + length / 2 - 6, b + 15, 12, 2, '#c59866')
          patch(a + 2, b + 2, length - 6, 20, ['#182a3633', '#fff2e71b'], 18)
        } else {
          rect(a + 1, b + 1, length - 3, 22, deep)
          for (let i = a + 3; i < a + length - 8; i += 9) {
            const tint = pick(['#9a4e32', '#c48950', '#529586', '#995447', '#6a8bae'])
            const hi = rand(7) + 9
            edge(c, i, b + 22 - hi, 7, hi, tint, '#e8cc9f', '#322e3e')
            rect(i + 1, b + 19 - hi, 5, 3, '#ddd9b4')
            rect(i + 1, b + 25 - hi, 5, 4, '#f0dfbc')
            rect(i + 2, b + 26 - hi, 3, 1, tint)
          }
          fade(a + 1, b + 1, length - 3, 22, '#9bf0f522', '#cdc3bd26')
          c.line(a + 18, b + 1, a + 6, b + 21, '#ffe39b29', 4)
          c.line(a + 22, b + 1, a + 10, b + 21, '#ffde9a29')
        }
      }
    }
    fade(x, y, w, h, '#191c362a', '#2b17222f')
  }
  function sprig(c: Pixels, x: number, y: number, k = 1) {
    c.placed(x, y, k, () => {
      for (let i = 0; i < 13; i++) {
        const u = c.rand(44) - 22,
          v = -c.rand(29) - 29
        c.line(0, -15, u, v, '#27514a', 2)
        c.shape(
          [u, v, u + 8, v - 9, u + 5, v - 1, u, v + 3, u - 6, v - 3, u - 6, v - 7],
          c.pick(['#4f8e66', '#83a554', '#34765b'])
        )
        c.line(u, v, u + 4, v - 4, '#a8c064')
        if (i % 3 === 0) {
          c.ellipse(u, v + 1, 3, 3, '#913a3c')
          c.ellipse(u, v, 2, 2, '#ef6c3c')
          c.dot(u - 1, v - 1, '#ffd675')
        }
      }
      edge(c, -12, -21, 24, 20, '#b46541', sand, '#683334')
      c.rect(-9, -19, 4, 16, '#e39c5a')
      c.rect(-10, -12, 21, 2, '#d38d5d')
      edge(c, -15, -25, 30, 6, '#cf8153')
    })
  }

  function rafters(c: Pixels, g: Frame) {
    const { w, d, pal } = g
    for (let x = -8; x < w; x += 17) {
      const shade = c.pick(['#744031', '#6e3c37', '#854b32', '#754130'])
      c.rect(x, 0, 16, d, shade)
      c.rect(x + 1, 0, 1, d, '#b07543')
      for (let j = 0; j < 7; j++)
        c.rect(x + 3 + c.rand(12), c.rand(d), 1, c.rand(29) + 10, c.pick(['#49223688', '#f6ad5439']))
      c.patch(x + 2, 1, 13, d - 8, ['#42183334', '#ffcb7b46'], 40)
      if (c.rand(4) === 1) {
        const y = c.rand(d)
        c.ellipse(x + 7, y, 3, 6, '#8a462e')
        c.ellipse(x + 7, y - 1, 2, 5, '#542829')
      }
    }
    c.fade(0, 0, w, d, '#341c32bb', '#cb7d3931')
    edge(c, -2, d * 0.36, w + 4, 7, pal[3], '#dd9c55')
    for (let x = 2; x < w; x += 31) screw(c, x + 4, d * 0.36 + 3)
  }
  function curtain(c: Pixels, x: number, y: number, w: number, h: number) {
    const { line, shape, rect } = c
    shape([x, y, x + w, y, x + w * 0.5, y + h * 0.65, x + w, y + h, x, y + h], ink)
    for (let i = 0; i < 5; i++) {
      const z = x + w * (i / 5)
      const mid = x + w * (i / 10)
      const wc = w / 5
      shape(
        [z, y, z + wc, y, mid + wc * 0.5, y + h * 0.65, z + wc, y + h, z, y + h, mid, y + h * 0.65],
        i % 2 ? '#468e87' : '#78b9a1'
      )
      line(z + 2, y, mid + 1, y + h * 0.66, '#e7fcbd6d')
      line(mid + 1, y + h * 0.67, z + 2, y + h - 2, '#e7fcbd6d')
    }
    edge(c, x, y + h * 0.65, w * 0.56, 7, '#cfa354')
    rect(x, y + 2, 3, h - 5, '#205455')
  }
  function neon(c: Pixels, x: number, y: number) {
    c.line(x, 0, x, y, ink, 3)
    c.line(x, 2, x, y, '#e7a473')
    edge(c, x - 5, y, 11, 29, '#ad5276', '#ffdea9', '#683656')
    edge(c, x - 7, y + 5, 15, 20, '#ffc491', '#fff9da', '#d86775')
    c.rect(x - 3, y + 6, 6, 17, '#fff2be')
    c.halo(x, y + 18, 37, '#fba9657a')
    c.halo(x, y + 16, 17, '#ffea8f94')
  }
  function windows(c: Pixels, g: Frame) {
    const { w, d, pal, s, small, night } = g
    const pine = s.loc === 9,
      bay = s.loc === 3
    const { rect, line, patch, fade } = c
    const x = bay ? 0 : round(w * (small ? 0.21 : pine ? 0.47 : 0.282))
    const a = bay ? w : round(w * (small ? 0.63 : pine ? 0.48 : 0.405))
    const top = bay ? 0 : pine ? 23 : 14
    const bottom = bay ? d - 12 : d - 16
    const height = bottom - top
    edge(c, x - 5, top - 6, a + 10, height + 12, pal[3], '#b98f66', ink)
    rect(x, top, a, height, '#617d90')
    const winW = Math.max(a, height * (bay ? 2.72 : 2.09))
    const crop = pine ? 0.48 : bay ? 0.57 : 0.2
    c.clip([x, top, x + a, top, x + a, bottom, x, bottom], () => {
      CampPixel.district(c, s, x - (winW - a) * crop, top, winW, height, !night && !bay)
      if (bay) {
        fade(x, top, a, height, night ? '#20233a36' : '#a09dd445', '#2c588a26')
        rect(x, top + height * 0.77, a, height * 0.23, '#72adbc58')
        for (let j = 0; j < 3; j++) rect(x, top + height * 0.77 + j * 4, a, 2, '#90e8ea8c')
      } else fade(x, top, a, height, pine ? '#fed3951d' : '#d0d8e329', '#bdcfda29')
      fade(x, bottom - 22, a, 22, '#c7e9e300', '#ddf7f1ac')
      patch(x, bottom - 15, a, 15, ['#f5f6ff88', '#d6edf193'], a * 0.8, 3, 2)
      for (let j = 0; j < a + 42; j += bay ? 89 : 39) {
        const z = x + j
        line(z, top, z - 95, bottom, '#f9fbff1c', c.rand(6) + 3)
        line(z + 6, top, z - 89, bottom, '#f9fbff27', 1)
      }
    })
    const count = bay ? 5 : pine ? 4 : 3
    const trim = bay ? '#2c3550' : pine ? '#583632' : '#68463f'
    for (let i = 0; i <= count; i++)
      edge(c, x + (a * i) / count - 2, top - 1, bay ? 5 : 4, height + 4, trim, bay ? '#acced5' : '#dfa86b', ink)
    edge(c, x, top + d * (bay ? 0.28 : 0.23), a, bay ? 3 : 4, trim, bay ? '#9eb6c6' : '#e3ab73', ink)
    edge(c, x - 9, bottom - 3, a + 18, 7, bay ? '#32466a' : '#7e574c')
    if (pine) {
      for (let j = 0; j <= a - 15; j += 18) {
        c.shape(
          [x + j, top - 3, x + j + 16, top - 3, x + j + 15, top + 10, x + j + 7, top + 14, x + j + 1, top + 9],
          ink
        )
        c.shape(
          [x + j + 1, top - 2, x + j + 15, top - 2, x + j + 14, top + 9, x + j + 7, top + 12, x + j + 2, top + 8],
          j % 36 === 0 ? '#b35d43' : '#dcac5b'
        )
        c.line(x + j + 3, top + 2, x + j + 13, top + 2, rice)
      }
    } else if (!bay) curtain(c, x - 4, top, a * 0.114, height)
  }
  function walls(c: Pixels, g: Frame) {
    const { w, d, pal, s, small, night } = g
    const { rect, line, patch, fade } = c
    const pine = s.loc === 9,
      bay = s.loc === 3
    rect(0, 0, w, d, pal[0])
    if (pine) rafters(c, g)
    else if (!bay)
      for (let i = 0; i < w; i += 24)
        for (let j = 0; j < d; j += 16) {
          rect(i + 1, j + 1, 23, 15, pal[1])
          rect(i + 2, j + 1, 22, 1, pal[2])
          rect(i + 2, j + 2, 1, 10, '#edf9cd42')
          patch(i + 2, j + 2, 21, 13, ['#faefcb26', '#2024341b'], 7)
        }
    windows(c, g)
    if (bay) {
      const bar = d - 58
      edge(c, -2, bar, w + 4, 58, pal[3], '#ffc599', ink)
      for (let i = 0; i < w; i += 23) {
        edge(c, i, bar + 4, 21, 48, '#64405c', '#a16275', '#472644')
        rect(i + 3, bar + 7, 15, 41, '#523350')
        rect(i + 3, bar + 11, 15, 2, '#db927051')
      }
      rect(0, bar + 4, w, 2, '#ff947c')
      fade(0, bar - 8, w, 48, '#ff8a6111', '#38193066')
      neon(c, w * (small ? 0.79 : 0.66), small ? 44 : 13)
      neon(c, w * (small ? 0.89 : 0.72), small ? 52 : 26)
      if (!small) neon(c, w * 0.78, 8)
    } else if (pine) {
      if (!small) cabinet(c, g, 0, d * 0.38, w * 0.35, d * 0.65)
      sprig(c, w * (small ? 0.904 : 0.89), d - 11, small ? 1 : 1.48)
      lamp(c, w * (small ? 0.8 : 0.68), small ? 44 : 33)
    } else {
      const base = small ? 0.78 : 0.74
      cabinet(c, g, w * base, 14, w * (1 - base), d - 15)
      if (!small) sprig(c, w * 0.34, d - 9)
      lamp(c, w * (small ? 0.705 : 0.68), small ? 43 : 26, small ? 0.65 : 1)
    }
    fade(0, 0, w, d, night ? '#191e4e6b' : '#20273727', '#38314b0a')
    edge(c, -2, 0, w + 4, bay ? 5 : 13, pal[3], pal[4], ink)
    if (!bay) for (let i = 5; i < w; i += 15) rect(i, 3, 9, 2, '#e8af7330')
    edge(c, -3, d - 19, w + 6, 19, pal[3], bay ? '#ffc3bc' : '#f0a95c', '#291e30')
    rect(0, d - 15, w, 1, bay ? '#a9759e' : '#c77c50')
    for (let i = 4; i < w; i += 13) rect(i, d - 13, 2, 12, '#372438')
    if (!small) {
      const x = w * (bay ? 0.88 : pine ? 0.336 : 0.835)
      if (bay) line(x, 0, x, 74, ink, 4)
      clock(c, x, bay ? 61 : pine ? 59 : 65, s)
      if (!bay) lamp(c, w * 0.137, 22, 0.88)
      if (pine) c.halo(w * 0.59, 53, 145, '#ffa0473c')
    }
  }
  function planks(c: Pixels, g: Frame) {
    const { w, h, d, pal } = g
    const { rect, line, fade, patch, rand } = c
    rect(0, d - 2, w, h - d + 2, ink)
    const bay = g.s.loc === 3
    if (bay) {
      fade(0, d, w, h - d, '#92576a', '#4a405f')
      for (let i = -4; i < 6; i++) {
        const x = w * 0.5 + w * i * 0.14
        line(x, d, x * 1.33 - w * 0.165, h, '#401d3c69', 3)
        line(x + 2, d, x * 1.33 - w * 0.165 + 2, h, '#f7c9ae4a')
      }
      patch(0, d + 4, w, h - d, ['#fce9b04e', '#c4d8fa33', '#38203a80', '#ffcecd30'], w * (h - d) * 0.045, 3, 2)
      for (let i = 1; i <= 5; i++) {
        const x = (i * w) / 6
        fade(x - 3, d, 6, h - d, '#ffd7dd38', '#ffbbab03')
        line(x - 4, d, x - 4, h, '#fff6cd24', 1, 3)
      }
      rect(0, d + 4, w, 3, '#4e2139')
      rect(0, d + 7, w, 2, '#f0b796')
    } else
      for (let j = d + 2; j < h; j += 27) {
        rect(0, j, w, 26, pal[4])
        rect(0, j, w, 1, '#ffcf84aa')
        rect(0, j + 24, w, 2, pal[5])
        for (let i = 0; i < w / 6; i++)
          rect(rand(w), j + rand(24), rand(39) + 3, 1, c.pick(['#ffcd7d42', '#28153141', '#ffc37529']))
        patch(0, j + 1, w, 23, ['#ffdf8938', '#210d2b40'], w / 4, 3)
      }
    if (!bay)
      for (let i = -1; i <= 5; i++) {
        const a = (w * i) / 4
        line(a, d, a + (a - w * 0.5) * 0.18, h, '#42202b88')
        line(a + 1, d, a + 1 + (a - w * 0.5) * 0.18, h, '#cc89523d')
      }
    fade(0, d, w, h - d, '#f0aa5812', '#220f28c9')
    rect(0, d, w, 2, sand)
    if (!bay) for (let j = 0; j < w; j += 68) screw(c, j + 13, d + 6)
    c.halo(w * 0.55, d - 30, 184, '#ffdc732d')
  }
  function crane(c: Pixels, x: number, y: number, lift = 0) {
    c.placed(x, y, 1, () => {
      c.shape([-17, -11, -5, -4, 1, -6, 12, -20, 20, -14, 13, -15, 8, -2, 1, 1, -6, -1], ink)
      c.shape([-15, -9, -4, -3, 2, -5, 12, -18, 18, -15, 12, -16, 7, -3, 0, 0, -6, -2], rice)
      c.shape([0, -1, -12, -20 - lift, 4, -9], sand)
      c.shape([0, -1, -3, -7, 16, -4 + lift], white)
      c.line(-11, -19 - lift, -4, -7, '#fffad4')
      c.dot(13, -16, ink)
      c.line(1, -2, 7, -3, '#d58e5a')
    })
  }
  function sidePart(c: Pixels, top: string, doctor: boolean) {
    const { ellipse, path, line, shape } = c
    if (!doctor) {
      shape([-31, -84, -48, -89, -61, -69, -53, -48, -47, -31, -32, -25, -36, -50, -27, -64], ink)
      shape([-33, -82, -47, -86, -57, -69, -50, -48, -43, -31, -36, -30, -40, -50, -27, -64], top)
      line(-50, -70, -44, -45, '#b55843', 3)
      line(-32, -85, -44, -93, gold, 5)
      ellipse(-40, -87, 3, 3, rice)
    }
    shape(
      [
        -38, -69, -45, -91, -37, -112, -15, -124, 9, -119, 20, -121, 34, -110, 44, -87, 38, -67, 19, -91, 6, -86,
        9, -94, -8, -83, -3, -92, -26, -78, -22, -85,
      ],
      ink
    )
    shape(
      [
        -36, -73, -42, -91, -34, -110, -14, -121, 9, -116, 18, -118, 32, -108, 41, -87, 37, -71, 19, -94, 10, -90,
        13, -99, -5, -87, 1, -97, -23, -82, -17, -91,
      ],
      top
    )
    path([-37, -95, -30, -108, -12, -116, 5, -114, 15, -111], doctor ? '#69768a' : '#bc6547', 4)
    path([-26, -90, -12, -99, 4, -104], doctor ? '#616682' : '#d97e52', 2)
    if (!doctor) {
      line(20, -108, 34, -97, gold, 3)
      line(20, -102, 31, -92, rice, 2)
      ellipse(38, -60, 3, 4, ink)
      ellipse(38, -60, 2, 3, gold)
    }
  }
  function bob(c: Pixels, top: string) {
    const { shape, path, line } = c
    shape(
      [
        -37, -65, -46, -49, -33, -42, -22, -46, -33, -75, -26, -86, -27, -80, -17, -87, -3, -83, 7, -89, 25, -87,
        32, -71, 23, -44, 39, -40, 49, -48, 45, -67, 43, -99, 22, -119, 1, -124, -31, -116, -44, -94,
      ],
      ink
    )
    shape(
      [
        -36, -66, -43, -50, -33, -45, -26, -47, -36, -75, -23, -91, -25, -84, -16, -91, -4, -86, 9, -93, 29, -87,
        35, -70, 27, -46, 39, -43, 46, -48, 42, -67, 40, -97, 21, -117, 1, -121, -30, -113, -41, -92,
      ],
      top
    )
    path([-36, -91, -30, -105, -18, -112, 3, -115, 20, -110, 35, -94], '#75565a', 4)
    path([-37, -72, -37, -60, -40, -51], '#a58b75', 2)
    line(38, -83, 42, -56, '#75565a', 3)
    line(-16, -109, -26, -98, '#bea381', 2)
    line(-19, -110, -31, -98, '#967a67', 2)
    for (const j of [-1, 1]) {
      line(j * 27, -65, j * 32, -61, '#b65b4e')
      line(j * 29, -66, j * 35, -64, '#b65b4e')
    }
  }
  function documentInHand(c: Pixels, doctor: boolean, drug: boolean, e: number, k: string | undefined) {
    const { rect, line, ellipse, shape } = c
    const x = -34 + round(e * 4),
      y = round(-9 + e * 5)
    if (drug) {
      const tag = k === 'fill' ? '#538a80' : '#a95d54'
      shape([x, -12, x + 13, -24, x + 58, -24, x + 54, -1, x + 48, 5, x, 5], ink)
      rect(x + 1, -16, 49, 18, paper)
      rect(x + 2, -15, 6, 16, tag)
      shape([x + 1, -16, x + 14, -22, x + 56, -22, x + 50, -16], rice)
      shape([x + 50, -16, x + 56, -22, x + 54, -2, x + 50, 3], tag)
      sprout(c, x + 22, -7, 4)
      for (let j = 0; j < 3; j++) line(x + 32, -11 + j * 3, x + 44, -11 + j * 3, '#99524a')
    } else {
      rect(x - 2, y - 5, 64, 20, ink)
      rect(x - 1, y - 4, 62, 17, '#b57b50')
      rect(x + 1, y - 3, 57, 14, paper)
      line(x + 3, y, x + 56, y, '#b47850')
      for (let i = 0; i < 3; i++) rect(x + 13, y + 3 + i * 2, (i % 2) * 10 + 12, 1, '#915856')
      rect(x + 4, y - 5, 20, 3, '#9d8769')
      if (!doctor) {
        ellipse(x + 42, y + 5, 7, 4, '#b25142')
        ellipse(x + 42, y + 5, 4, 2, paper)
        rect(x + 39, y + 5, 6, 1, '#a24639')
      } else if (e > 0.52) c.path([x + 34, y + 5, x + 37, y + 8, x + 44, y + 2], sea, 2)
    }
  }
  function person(c: Pixels, g: Frame, t: number, delta: number) {
    const { actor, p, stage } = g
    if (!actor) return
    const { x, y, k } = actor
    const doctor = stage === 'desk' || stage === 'receipt'
    const drug = doctor && p.kind === 'fill'
    const pine = g.s.loc === 9,
      bay = g.s.loc === 3
    const gray = doctor && !drug && !bay
    const coat = doctor
      ? pine
        ? '#e9e5cb'
        : bay
          ? '#c2dfe5'
          : '#dce6d8'
      : bay
        ? '#9d4c61'
        : pine
          ? '#93ab74'
          : '#65b7b1'
    const seam = doctor ? (pine ? '#8d9d89' : '#809da1') : bay ? '#6c384d' : pine ? '#4e655a' : '#39737a'
    const top = gray
      ? pine
        ? '#78726b'
        : '#465765'
      : bay
        ? doctor
          ? '#352d48'
          : '#863f40'
        : pine
          ? '#49333b'
          : drug
            ? '#884646'
            : '#44313c'
    const react =
      [
        'mark',
        'memory',
        'unwrap',
        'pack',
        'length',
        'pin',
        'pay',
        'form',
        'paper',
        'money',
        'reverse',
        'talk',
        'give',
        'drop',
        'add',
        'printer',
        'tea',
        'bird',
      ].includes(g.motion) && delta < 550
    const progress = react ? Math.sin((Math.PI * delta) / 550) : 0
    const { rect, shape, ellipse, line, path } = c
    const glove = doctor ? '#9dd8cf' : '#f3ba84',
      gloveShade = doctor ? '#599fa6' : '#b46756'
    c.placed(x, y, k, () => {
      const breath = round(Math.sin(t * 0.0025) + progress * 4) + (pine ? 3 : 0)
      const reach = round(3 + Math.sin(t * 0.003) * 3 + progress * 7)
      ellipse(0, -1, 76, 6, '#1e1c3266')
      shape([-62, 0, -57, -28, -47, -43, -22, -54, 22, -54, 47, -43, 57, -28, 62, 0], ink)
      shape([-58, 0, -54, -29, -44, -41, -21, -51, 21, -51, 44, -41, 54, -29, 58, 0], coat)
      for (const j of [-1, 1]) {
        c.ctx.save()
        c.ctx.scale(j, 1)
        shape([24, -49, 45, -40, 54, -26, 57, -1, 35, 1, 38, -17], seam)
        shape([30, -37, 44, -37, 51, -25, 42, -24], coat)
        shape([4, -14, 24, -51, 32, -40, 21, -38, 24, -32], seam)
        shape([3, -16, 19, -51, 29, -41, 17, -40, 20, -33], white)
        c.ctx.restore()
      }
      shape([-19, -51, 19, -51, 0, -16], ink)
      shape([-10, -47, 10, -47, 0, -20], bay ? '#c98270' : drug ? '#9e503c' : '#1e6a70')
      if (pine) {
        shape([-19, -45, 19, -45, 10, -31, 0, -25, -11, -30], '#853d35')
        path([-16, -38, 0, -31, 15, -38], '#e3ae68', 3)
        path([-14, -35, 0, -28, 12, -35], '#5a3033', 2)
        for (let i = -13; i < 14; i += 4) line(i, -38, i, -33, '#b76c43', 1)
        ellipse(0, -28, 4, 4, ink)
        ellipse(0, -28, 2, 2, '#e2b65e')
      } else if (bay) {
        shape([-24, -45, -2, -31, 22, -45, 11, -30, 0, -21, -11, -30], '#66344d')
        path([-18, -42, 0, -28, 18, -42], '#e7a188', 3)
        line(0, -29, 0, -9, '#bd5863', 5)
        rect(-3, -31, 7, 7, gold)
        rect(-2, -30, 4, 4, '#fef9d7')
      }
      line(0, -16, 0, 0, seam, 2)
      for (let i = -13; i < 0; i += 7) rect(3, i, 2, 2, rice)
      edge(c, 11, -24, 20, 13, '#ddd8bc', '#fffcd7', '#879c9c')
      rect(13, -21, 5, 6, drug ? red : sea)
      for (let j = 0; j < 3; j++) rect(20, -21 + j * 3, 8 - j, 1, '#596774')
      if (gray) {
        path([-16, -51, -28, -45, -30, -23, -20, -16, -13, -23, -14, -37], ink, 3)
        path([18, -46, 29, -39, 32, -25], ink, 3)
        ellipse(32, -22, 5, 5, ink)
        ellipse(32, -22, 3, 3, '#bddbd8')
      }
      c.placed((pine ? 3 : bay ? -4 : 0) + round(progress * 2), breath, 1, () => {
        if (!gray && !bay && !pine) {
          ellipse(25, -102, 20, 20, ink)
          ellipse(25, -103, 17, 17, top)
          path([14, -111, 23, -117, 32, -114, 37, -108], '#b5654d', 2)
          line(28, -88, 41, -99, gold, 4)
        }
        ellipse(0, -81, 42, 39, ink)
        ellipse(0, -84, 39, 34, top)
        for (const j of [-1, 1]) {
          ellipse(j * 37, -68, 8, 10, ink)
          ellipse(j * 37, -68, 6, 7, '#ea956a')
          ellipse(j * 37, -68, 4, 4, '#ad544b')
        }
        shape(
          [-34, -80, -27, -97, 23, -98, 35, -84, 33, -59, 24, -49, 13, -42, -14, -42, -26, -50, -34, -61],
          ink
        )
        shape(
          [-32, -80, -24, -96, 23, -96, 32, -84, 30, -60, 22, -51, 12, -45, -12, -45, -24, -53, -31, -62],
          '#ef976c'
        )
        shape([-32, -80, -24, -96, 20, -96, 28, -83, 25, -61, 17, -53, -17, -53, -29, -64], '#ffc389')
        shape(
          [
            -35, -72, -37, -89, -29, -105, 20, -104, 31, -95, 33, -72, 21, -86, 13, -90, 19, -84, 9, -86, 0, -94,
            -15, -84, -11, -92, -25, -86,
          ],
          top
        )
        path([-36, -73, -33, -84, -25, -89, -13, -94], '#996154', 2)
        if (bay) sidePart(c, top, doctor && !drug)
        else if (pine && !gray) bob(c, top)
        else if (gray) {
          shape(
            [
              -39, -80, -35, -100, -21, -115, -4, -122, 15, -116, 34, -111, 39, -95, 29, -101, 16, -106, -3, -105,
              -25, -94, -35, -76,
            ],
            '#83928e'
          )
          path([-32, -100, -24, -111, -5, -118, 11, -113, 18, -112], '#d2d4ba', 3)
          line(-37, -85, -33, -94, '#f9d6a8', 2)
          line(28, -94, 35, -74, '#9ca39a', 3)
          if (pine) {
            shape([-34, -85, -20, -103, 6, -107, 30, -96, 20, -86, 11, -92, 7, -87, -3, -95, -25, -86], '#f6c798')
            path([-40, -90, -29, -109, -10, -119, 16, -116, 32, -106, 39, -94], '#d7c8aa', 5)
            line(-36, -77, -30, -92, '#c3b19b', 5)
            line(27, -96, 34, -73, '#d2c1a8', 5)
            for (let i = -92; i > -101; i -= 4) line(-13, i, 9, i, '#c77d66')
            for (let i = 0; i < 2; i++) line(-20, -80 - i, -8, -81 - i, '#6a5b56', 2)
          }
        } else if (!drug) {
          shape([-34, -101, -39, -121, -19, -128, 23, -128, 36, -120, 31, -99, 0, -103], ink)
          shape([-31, -103, -36, -119, -18, -126, 22, -126, 33, -119, 29, -102, 0, -106], white)
          path([-33, -113, -13, -118, 13, -118, 31, -113], '#89bbb9', 2)
          sprout(c, 0, -116, 5)
        } else {
          path([-30, -103, -4, -115, 23, -109, 34, -96], gold, 3)
          line(-33, -87, -18, -100, sand, 3)
        }
        const blink = t && (t % 4200 < 180 || (g.motion === 'talk' && progress > 0.42))
        for (const j of [-1, 1]) {
          const a = j * 15
          line(a - 7, -79, a + 7, -80, top, 3)
          if (!blink) {
            rect(a - 6, -74, 12, 8, '#ffe9bd')
            const look = progress > 0.3 ? 1 : 0
            rect(a - 3 + look, -75 + look, 6, 9, ink)
            rect(a - 1 + look, -74 + look, 2, 2, '#ebfafd')
          }
          line(a - 6, blink ? -70 : -75, a + 6, blink ? -70 : -75, ink, 2)
          rect(a - 8, -65, 14, 3, '#e88266')
          if ((gray || drug || pine) && !bay) {
            path(
              [a - 13, -77, a + 12, -77, a + 10, -65, a + 6, -63, a - 8, -63, a - 12, -67, a - 13, -77],
              ink,
              2
            )
            line(a - 10, -70, a - 6, -75, '#fff1c2', 2)
            line(j * 27, -76, j * 35, -75, ink, 2)
            line(-3, -74, 3, -74, ink, 2)
          }
        }
        if (doctor) {
          shape([-24, -64, 0, -70, 24, -64, 21, -47, 8, -42, -9, -42, -22, -50], ink)
          shape(
            [-23, -62, 0, -68, 22, -62, 19, -49, 7, -44, -9, -44, -20, -51],
            bay ? '#9eabcd' : pine ? '#93baa9' : '#a1d7d3'
          )
          for (const j of [-60, -55, -50]) line(-17, j, 17, j, '#def2d7', 2)
          for (const j of [-1, 1]) line(j * 21, -61, j * 35, -68, white, 2)
        } else {
          line(-1, -66, -3, -61, '#b4574f', 2)
          if (g.motion === 'talk' && progress > 0.2) {
            ellipse(0, -55, 6, 3, '#75343b')
            line(-3, -54, 4, -54, '#e97863', 2)
          } else path([-6, -55, -3, -53, 5, -53, 7, -55], '#813e3f', 2)
        }
      })
      documentInHand(c, doctor, drug, progress, p.kind)
      for (const j of [-1, 1]) {
        c.ctx.save()
        c.ctx.scale(j, 1)
        const u = j === 1 ? 26 + round(reach * 0.4) : (doctor ? 23 : 31) - reach
        const v =
          j === 1
            ? -4 + round(progress * 4)
            : doctor
              ? -8 + round(3 * Math.cos(t * 0.008)) + round(progress * 3)
              : -9 - (bay ? 5 : 0) + round(Math.cos(t * 0.005) * 4 + progress * 6)
        line(48, -24, u, v, ink, 22)
        line(48, -24, u, v, coat, 17)
        line(50, -18, u + 6, v + 4, seam, 5)
        line(43, -29, u - 3, v - 6, white, 2)
        line(u + 2, v - 9, u + 9, v + 3, seam, 4)
        line(u + 1, v - 9, u + 8, v + 3, white, 2)
        if (j < 0 && !doctor) {
          rect(u - 9, v - 5, 16, 12, ink)
          rect(u - 8, v - 4, 14, 9, red)
          rect(u - 8, v + 1, 14, 2, gold)
          rect(u - 10, v + 6, 18, 4, ink)
          rect(u - 9, v + 6, 16, 2, '#eb9658')
          ellipse(u, v - 11, 7, 9, ink)
          ellipse(u, v - 11, 6, 7, '#b5453a')
          rect(u - 3, v - 16, 5, 2, '#ffaf61')
        }
        ellipse(u, v, 13, 8, ink)
        ellipse(u, v - 1, 11, 7, gloveShade)
        ellipse(u - 1, v - 3, 10, 6, glove)
        for (let r = -6; r < 10; r += 5) line(u + r, v - 3, u + r - 2, v + 4, gloveShade)
        if (j < 0 && doctor && !drug) {
          line(u - 11, v + 12, u + 1, v - 13, ink, 4)
          line(u - 10, v + 9, u, v - 11, gold, 2)
          rect(u - 6, v - 4, 6, 4, glove)
        } else {
          ellipse(u - 7, v - 2, 6, 4, gloveShade)
          ellipse(u - 7, v - 3, 5, 3, glove)
        }
        c.ctx.restore()
      }
    })
  }
  function sheet(c: Pixels, x: number, y: number, w: number, h: number, tint = paper, band = '') {
    shadow(c, x, y, w, h)
    c.rect(x - 1, y - 1, w + 2, h + 3, '#66392f')
    c.rect(x, y, w, h, tint)
    c.rect(x, y, w, 2, '#fffdeaa1')
    c.rect(x, y, 2, h, '#fffad680')
    c.rect(x + w - 3, y, 3, h, '#c0896144')
    c.patch(x + 2, y + 2, w - 4, h - 4, ['#7f563919', '#fff5ce52'], w * h * 0.018, 2)
    if (band) c.rect(x + 1, y + 2, w - 2, 4, band)
    c.shape([x + w - 8, y + h, x + w, y + h - 8, x + w, y + h], '#956356')
    c.shape([x + w - 9, y + h, x + w - 9, y + h - 9, x + w, y + h - 9], '#ffedc2')
  }
  function ledger(c: Pixels, x: number, y: number, w: number, h: number) {
    shadow(c, x, y, w, h)
    edge(c, x, y + 3, w, h - 2, '#6a353c', sand, ink)
    c.rect(x + 2, y + 4, w - 6, h - 6, '#cf9866')
    for (let i = 2; i < 8; i += 2) c.rect(x + 2, y + h - i, w - 6, 1, rice)
    edge(c, x, y, w, h - 7, '#92463b', '#cd8157', '#522534')
    c.rect(x + 6, y + 1, 2, h - 10, '#e3a665')
    c.rect(x + 9, y + 1, 1, h - 10, '#522238')
    c.rect(x + 15, y + 6, w - 22, h - 19, '#f0cd91')
    c.line(x + 17, y + 8, x + w - 10, y + 8, '#cc7756')
    c.rect(x + w - 11, y - 4, 5, 10, gold)
  }
  function clipboard(c: Pixels, x: number, y: number, w: number, h: number) {
    shadow(c, x, y, w, h)
    edge(c, x, y, w, h, '#285158', '#86a69c', '#151f38')
    c.rect(x + 3, y + 4, w - 6, h - 9, '#498480')
    sheet(c, x + 9, y + 10, w - 16, h - 16, '#e2c28e')
    sheet(c, x + 6, y + 6, w - 15, h - 16, '#fae8bd')
    c.rect(x + 13, y + 9, 1, h - 23, '#f0c797')
    edge(c, x + w / 2 - 20, y - 3, 40, 13, '#ad8464', '#ffe1a3', '#5a4752')
    edge(c, x + w / 2 - 22, y + 5, 44, 5, '#d69a60', '#ffe8b0', '#6e4741')
    c.rect(x + w / 2 - 9, y, 18, 2, '#724956')
    for (const d of [-1, 1]) screw(c, x + w / 2 + d * 15, y + 2)
  }
  function code(c: Pixels, x: number, y: number, w: number, h: number) {
    for (let i = 0; i < w - 3; i += c.rand(3) + 2) c.rect(x + i, y, 1 + c.rand(2), h - c.rand(3), deep)
  }

  function tea(c: Pixels, x: number, y: number, k: number) {
    c.placed(x, y, k, () => {
      const { line, ellipse, rect, path, shape } = c
      ellipse(0, 0, 37, 4, '#26142d88')
      path([20, -53, 34, -51, 34, -29, 22, -22], ink, 7)
      path([20, -53, 34, -51, 34, -29, 22, -22], '#af6745', 3)
      shape([-8, 0, -8, -52, -1, -61, 16, -61, 23, -52, 23, 0], ink)
      shape([-5, -2, -5, -51, 1, -59, 14, -59, 20, -51, 20, -2], '#a33f38')
      rect(-3, -52, 5, 48, '#de6c49')
      rect(14, -52, 5, 48, '#7d302d')
      rect(-4, -47, 22, 2, '#ffc171')
      rect(-4, -7, 22, 2, '#ffcb75')
      ellipse(7, -28, 9, 11, '#f5c886')
      sprout(c, 7, -27, 4, '#8e3e34')
      edge(c, -3, -65, 22, 9, '#b2afa5')
      edge(c, -6, -71, 27, 9, '#e2b76e')
      path([-25, -22, -37, -21, -36, -9, -26, -7], ink, 6)
      path([-25, -22, -37, -21, -36, -9, -26, -7], '#fff1bd', 2)
      edge(c, -28, -25, 25, 25, '#b8dacf', white, sea)
      edge(c, -30, -26, 29, 5, '#507b81')
      rect(-24, -20, 4, 16, white)
      rect(-24, -7, 19, 2, '#51889b')
      line(-12, -28, -7, -40, ink, 4)
      line(-12, -28, -7, -40, paper, 2)
    })
  }
  function till(c: Pixels, x: number, y: number, k: number) {
    c.placed(x, y, k, () => {
      edge(c, -36, -47, 69, 41, '#455471', '#d8dfc7', '#2a2944')
      edge(c, -30, -59, 55, 23, '#858891', '#d3d1be', '#424254')
      edge(c, -30, -66, 55, 13, '#eabf97', rice, '#9c6a60')
      for (let i = -26; i <= 22; i += 4) c.line(i, -64, i, -60, '#fff2d287')
      edge(c, -38, -42, 75, 40, '#8b8191', '#d9d7c8', '#363147')
      edge(c, -35, -46, 69, 15, '#203348', '#ecd0aa', '#665671')
      c.rect(-30, -43, 41, 6, '#375567')
      for (let j = 0; j < 3; j++) c.rect(15 + j * 5, -42, 3, 4, [mint, gold, red][j])
      edge(c, -33, -27, 65, 14, '#633f54')
      c.rect(-30, -23, 59, 5, ink)
      c.rect(-33, -9, 60, 2, '#cca2a3')
      screw(c, 29, -9)
    })
  }
  function equipment(c: Pixels, g: Frame) {
    const { w, d, s, small, hit } = g
    const x = w * (small ? 0.889 : s.loc === 9 ? 0.724 : s.loc === 3 ? 0.862 : 0.72)
    const k = small ? 0.69 : 1
    const y = d - 4
    const prop = s.loc === 3 ? 'printer' : s.loc === 9 ? 'tea' : 'bird'
    if (prop === 'tea') tea(c, x, y, k)
    else if (prop === 'printer') till(c, x, y, k)
    else {
      edge(c, x - 18, y - 16, 34, 12, '#b1784f')
      c.rect(x - 11, y - 13, 20, 2, sand)
      if (!small) {
        for (let i = 0; i < 4; i++) c.rect(x + 22 + i * 5, y - 30 - c.rand(17), 2, 35, i % 2 ? ink : gold)
        edge(c, x + 18, y - 20, 21, 20, '#b17945')
        c.rect(x + 20, y - 18, 3, 14, sand)
      }
    }
    g.prop = { x, y, k, prop }
    const height = prop === 'bird' ? 40 : 72 * k
    hit(
      'outpatientview:' + prop,
      x - 32 * k,
      y - height,
      64 * k,
      height,
      { tea: '搪瓷缸', printer: '碰一碰打印机', bird: '折纸鸥' }[prop]
    )
    if (!small && prop !== 'printer') {
      for (let i = 0; i < 4; i++) {
        const ax = w * (prop === 'tea' ? 0.31 : 0.23) - i * 2
        edge(c, ax, d - 8 * i - 8, w * 0.093, 7, i % 2 ? '#39636e' : '#8c453b')
        c.rect(ax + 8, d - 8 * i - 7, w * 0.091 - 10, 3, '#ded5ad')
      }
    }
    if (!small && prop === 'printer') {
      const bx = w * 0.664
      edge(c, bx - 14, y - 29, 30, 28, '#ab6b63')
      edge(c, bx - 31, y - 73, 68, 62, '#384868', '#a8cbd6', '#302638')
      edge(c, bx - 27, y - 67, 59, 47, '#183448', '#365867', '#696376')
      c.rect(bx - 23, y - 64, 48, 7, '#7fb9b5')
      c.ellipse(bx - 15, y - 47, 6, 6, '#ffc5a2')
      c.rect(bx - 23, y - 40, 16, 9, '#b79892')
      for (let i = 0; i < 6; i++) c.rect(bx, y - 52 + i * 4, c.rand(13) + 13, 2, i === 2 ? gold : mint)
      c.rect(bx - 20, y - 16, 12, 2, '#7594a2')
      c.rect(bx + 24, y - 16, 4, 2, mint)
      edge(c, bx - 23, y - 7, 46, 6, '#536578')
    }
  }
  function props(c: Pixels, g: Frame, t: number, delta: number) {
    if (!g.prop) return
    const { x, y, k, prop } = g.prop
    if (prop === 'bird') crane(c, x, y - 17, g.chat % 2 ? round(5 * Math.sin(t * 0.01)) : 0)
    if (prop === 'printer') {
      const h =
        (g.chat % 3) * 4 +
        18 +
        (g.motion === 'printer' && delta < 480 ? round(5 * Math.sin((Math.PI * delta) / 480)) : 0)
      c.placed(x, y, k, () => {
        c.shape([-26, -20, 14, -20, -1, h - 20, -46, h - 20], ink)
        c.shape([-24, -20, 12, -20, -2, h - 22, -42, h - 22], paper)
        for (let j = 0; j < h - 9; j += 4) c.rect(-24 - j * 0.64, -17 + j, (j % 7) + 19, 2, '#905854')
        c.line(-40, h - 24, -3, h - 24, '#bb7554', 1, 2)
      })
    }
    if (prop === 'tea') {
      for (let i = 0; i < 3; i++) {
        const u = (t * 0.021 + i * 12) % 36
        const a = x - 15 * k + Math.cos(i * 12 + u * 0.32) * 4 * k
        const b = y - (u + 31) * k
        c.line(a - 2, b, a + 2, b - 4, u > 26 ? '#ffeabc55' : '#fff2cc91', 2)
        c.line(a + 2, b - 4, a, b - 7, '#ffe9cf66')
      }
      if (g.chat % 2) c.halo(x - 11 * k, y - 36 * k, 15, '#ffdb9555')
    }
  }
  function booth(c: Pixels, g: Frame) {
    const { w, d, pal, s, site, small, p, stage, hit, txt } = g
    walls(c, g)
    const pine = s.loc === 9,
      bay = s.loc === 3
    const x = small ? w * 0.558 : w * (bay ? 0.461 : pine ? 0.52 : 0.54)
    g.actor = { x, y: d - 3, k: Math.min((d - (small ? 52 : 28)) / 130, w / 318, 1) }
    const signX = w * 0.032,
      signW = small ? w * 0.31 : w * 0.25,
      signH = Math.min(d * 0.51, small ? 94 : 86)
    const signY = round(d * 0.33)
    const open = time.minute(s) >= site.open && time.minute(s) < site.close
    const lobby = stage === 'form'
    const head = lobby || !p.kind ? site.name : O.titles[p.kind]
    let board = lobby
      ? [head, O.hours(s), open ? (site.public ? '市民服务' : '民营自费') : '暂停挂号']
      : [
          head,
          (g.call?.code ?? '') + ' 号',
          stage === 'receipt'
            ? '已收 ¥' + p.price
            : stage === 'counter' && p.kind
              ? '应收 ¥' + O.quote(s, p.kind).price
              : '已缴 ¥' + p.price,
        ]
    if (stage === 'desk' && p.kind === 'nose') board = [head, '下回见', time.date(O.strip(s, p).due).md]
    if (stage === 'desk' && p.kind === 'fill')
      board = [head, (g.call?.code ?? '') + ' 号', deps.Clinic.order(s)?.kind === 'followup' ? '随诊' : '舒护']
    if (!bay) for (const a of [0.12, 0.88]) c.line(signX + signW * a, 11, signX + signW * a, signY, ink, 2)
    shadow(c, signX, signY, signW, signH)
    edge(c, signX, signY, signW, signH, pal[3], bay ? '#efcdcb' : '#cea273', '#422433')
    edge(
      c,
      signX + 4,
      signY + 4,
      signW - 8,
      signH - 8,
      pine ? '#284840' : bay ? '#2a2548' : deep,
      bay ? '#ffa18b' : '#896f58',
      bay ? '#9d576b' : '#613d38'
    )
    if (pine) {
      c.patch(signX + 7, signY + 7, signW - 15, signH - 15, ['#fceac926', '#fff6d911', '#0b2a2142'], signH * 2, 7)
      c.rect(signX + signW - 34, signY + signH - 7, 21, 3, rice)
      c.rect(signX + signW - 41, signY + signH - 7, 6, 3, '#bc8477')
    } else {
      c.fade(signX + 6, signY + 5, signW - 12, signH - 12, bay ? '#a85c8052' : '#3daea24a', '#12313b44')
      for (let j = signY + 8; j < signY + signH - 7; j += 3) c.rect(signX + 6, j, signW - 13, 1, '#0a18282a')
    }
    c.line(
      signX + 10,
      signY + signH * 0.42,
      signX + signW - 10,
      signY + signH * 0.42,
      bay ? '#ffae91' : '#e2c17c',
      1,
      pine ? 2 : 0
    )
    for (const u of [5, signW - 6]) for (const v of [6, signH - 5]) screw(c, signX + u, signY + v)
    txt(signX + 6, signY + 6, signW - 12, signH - 12, board, 'board')
    hit('outpatientview:sign', signX, signY, signW, signH, board.join(' '))
    equipment(c, g)
    hit(
      'outpatientview:talk',
      x - g.actor.k * 49,
      d - 124 * g.actor.k,
      98 * g.actor.k,
      116 * g.actor.k,
      '和' + g.worker + '说话'
    )
    planks(c, g)
    if (lobby && !p.kind) {
      const bx = small ? w * 0.053 : w * 0.077,
        bw = small ? w * 0.27 : w * 0.131
      const by = small ? d - 27 : d - 18
      ledger(c, bx, by, bw, 33)
      hit('nav:checkup', bx, by, bw, 31, '翻开随访夹', { text: '随访夹', style: 'book' })
    }
  }
  function press(c: Pixels, x: number, y: number, k: number, paid = false) {
    c.placed(x, y, k, () => {
      shadow(c, -49, -5, 97, 10)
      edge(c, -47, -14, 94, 19, '#576677', '#b7d8ce', '#283449')
      edge(c, -44, -94, 88, 87, '#6c928e', '#e6e9be', '#364c5d')
      edge(c, -40, -91, 80, 19, '#d4c699', '#fffac7', '#89593c')
      for (const u of [-35, 35]) screw(c, u, -81)
      edge(c, -33, -68, 66, 25, '#153644', '#3c665f', '#273242')
      for (let i = -29; i < 32; i += 4) c.rect(i, -65, 1, 19, '#6eedb714')
      c.rect(-39, -40, 77, 29, '#476065')
      edge(c, -40, -38, 80, 19, '#37525c', '#9cbdab', '#27324b')
      c.rect(-35, -35, 69, 12, ink)
      c.rect(-33, -33, 61, 4, '#486276')
      if (!paid) {
        c.path([38, -70, 53, -70, 53, -52], ink, 6)
        c.line(54, -70, 53, -52, '#c1baa0', 3)
        c.ellipse(53, -47, 7, 8, ink)
        c.ellipse(53, -48, 5, 6, red)
        c.rect(51, -52, 4, 2, '#ffa170')
        sheet(c, -23, -30, 46, 34, rice)
        code(c, -19, -20, 39, 8)
        c.line(-22, -6, 21, -6, '#c96837', 1, 2)
      } else {
        c.rect(-27, -32, 54, 5, '#9bd8c2')
        c.halo(0, -30, 29, '#58ffd351')
        c.rect(-26, -29, 52, 1, '#f0ffe2')
        for (let i = -31; i < 33; i += 7) c.rect(i, -16, 4, 3, i > 18 ? gold : ink)
      }
      for (const a of [-36, 35]) screw(c, a, -12)
    })
  }
  function emblem(c: Pixels, k: string, x: number, y: number, f: number) {
    c.placed(x, y, f, () => {
      if (k === 'visit' || k === 'burn') sprout(c, 0, 0, 7)
      else if (k === 'take' || k === 'lab') {
        c.path([-17, 0, -9, 0, -5, -9, 0, 8, 5, -6, 9, 0, 17, 0], sea, 2)
      } else if (k === 'nose') {
        c.line(-12, -8, 12, -8, red, 5)
        for (let i = -9; i < 13; i += 6) for (let j = -2; j < 9; j += 5) c.rect(i, j, 4, 3, i === 3 ? red : sea)
      } else {
        c.rect(-12, -7, 24, 17, sea)
        sprout(c, 0, 1, 4, rice)
      }
    })
  }
  function reminder(c: Pixels, g: Frame, k: string, x: number, y: number, w: number, h: number) {
    const { s, txt, hit } = g
    const o = deps.Clinic.order(s)
    const eligible = O.carried(s, k)
    const active = g.held === 'prior:' + k
    const y0 = y + (active ? 0 : 6)
    sheet(c, x + 2, y0 + 1, w, h - 9, '#84513b')
    sheet(c, x, y0, w, h - 10, '#e6ce9c', sea)
    const old = deps.Clinic.reports(s)[0]
    const title =
      k === 'lab'
        ? '检查单'
        : k === 'fill'
          ? '取药联'
          : k === 'review'
            ? '回诊联'
            : k === 'burn'
              ? '暖具记'
              : k === 'nose'
                ? '鼻科旧单'
                : old
                  ? '上次体检'
                  : '随访夹'
    const more =
      k === 'lab'
        ? o?.keys.length + ' 项'
        : k === 'fill'
          ? o?.drugs?.length + ' 件'
          : k === 'burn'
            ? deps.LocalHeat.wound(s)?.region
            : k === 'nose'
              ? s.rhinitis?.visits + ' 回'
              : old
                ? '有记录'
                : '无旧单'
    const at = ['fill', 'lab', 'review'].includes(k)
      ? o?.opened
      : k === 'burn'
        ? s.localHeat?.wound?.at
        : k === 'nose'
          ? s.rhinitis?.memory?.at
          : old?.t
    const date = at == null ? (k === 'nose' ? '去年冬天' : '享平') : time.date(at).md
    c.rect(x + 5, y0 + 8, w - 10, 1, '#b18b64')
    const fh = h - 30
    const row = (a: number, b: number, line: string, tint: string) => {
      c.rect(x + 7, y0 + b, w - 14, 1, tint)
      txt(x + 3, y0 + 9 + a, w - 6, fh / 3, [line], 'ink')
    }
    row(0, 9 + fh / 3, title, '#bd9666')
    row(fh / 3, 9 + (2 * fh) / 3, date, '#cbac72')
    row((2 * fh) / 3, 9 + fh, eligible ? '带单取号' : (more ?? ''), '#cbac72')
    edge(c, x + w * 0.55, y0 - 4, 15, 8, '#ba8e72')
    hit(
      'outpatientview:prior:' + k,
      x,
      y0,
      w,
      h - 10,
      [title, date, more, eligible ? '带单取号' : ''].join(' '),
      eligible ? { drag: 'prior:' + k, active } : {}
    )
  }
  function forms(c: Pixels, g: Frame) {
    const { w, d, end, small, hit, txt, s, p, held } = g
    const choices = p.kind ? [p.kind] : O.options(s)
    const picked = held || p.kind
    const companion =
      choices.length === 1 ? choices[0] : choices.length < 4 && choices.find((k) => O.carried(s, k))
    const slips = choices.length + Number(!!companion)
    const cols = small ? 2 : Math.max(2, slips)
    const rows = small ? Math.ceil(slips / 2) : 1
    const top = d + 23
    const space = end - top
    const rx = small ? 0.78 : 0.805,
      mid = rx * w
    const f = Math.min(1.22, small ? 0.83 : Math.min(w / 560, space / 117))
    const base = top + space * 0.55 + f * 39
    const px = small ? 0.033 * w : 0.067 * w,
      ax = small ? w * 0.565 : w * 0.545
    if (choices.length) {
      const u = ax / cols,
        ww = Math.min(124, u - 8)
      const slab = Math.min(space - 10, rows * (small ? 128 : 109))
      const h = slab / rows - 5,
        ty = top + (space - slab) * 0.5
      shadow(c, px, ty, ax, slab)
      edge(c, px, ty, ax, slab, '#914e30', '#efb86e', '#422530')
      c.rect(px + 3, ty + 3, ax - 8, slab - 7, '#4e2e35')
      for (const [i, k] of choices.entries()) {
        const q = O.quote(s, k)
        const x = px + u * ((i % cols) + 0.5) - ww / 2
        const y = ty + Math.floor(i / cols) * (h + 5) + (picked === k ? -6 : 1)
        const band = k === 'visit' || k === 'nose' ? red : sea
        const height = h - 4
        const colors: Record<string, string> = {
          take: '#c9e1ca',
          nose: '#f3c69d',
          burn: '#ffb792',
          fill: '#cce7da',
        }
        const tint = colors[k] || '#f7dfa8'
        for (let j = 2; j > 0; j--) sheet(c, x + j, y + 3 * j + 1, ww, height - 3, '#9a604e')
        sheet(c, x, y + 1, ww, height, tint, band)
        if (height > 67)
          emblem(c, k, x + ww / 2, y + (small ? 0.2 : 0.245) * height, Math.min(1.15, ww / 62, height / 88))
        c.line(x + 3, y + height - 9, x + ww - 4, y + height - 9, '#b97b48', 1, 2)
        if (i % cols > 0) c.rect(x - 5, ty + 4, 3, slab - 9, '#b86c44')
        const empty = k === 'fill' && !q.price
        const legend = empty ? ['取药联', '未勾选', '翻随访夹'] : [O.titles[k], '¥' + q.price, q.min + ' 分钟']
        txt(
          x + 2,
          y + height * (height > 67 ? (small ? 0.342 : 0.38) : 0.13),
          ww - 4,
          height * (height > 67 ? (small ? 0.564 : 0.51) : 0.71),
          legend,
          'slip'
        )
        if (empty) hit('nav:checkup', x, y, ww, h, '翻开随访夹勾选取药联')
        else
          hit('outpatientview:form:' + k, x, y, ww, h, O.titles[k] + '，¥' + q.price + '，' + q.min + ' 分钟', {
            drag: k,
            active: picked === k,
          })
      }
      if (companion) {
        const ww2 = Math.min(121, u - 10)
        const at = choices.length
        reminder(
          c,
          g,
          companion,
          px + u * ((at % cols) + 0.5) - ww2 / 2,
          ty + Math.floor(at / cols) * (h + 5),
          ww2,
          h
        )
      }
      if (slips < rows * cols) {
        const cx = px + u * 1.5,
          cy = ty + (h + 5) * 1.5
        edge(c, cx - u * 0.4, cy - h * 0.38, u * 0.8, h * 0.74, '#7e4d38', '#c98e50', '#3e292c')
        for (let i = -1; i <= 1; i++) {
          c.line(cx + 8 * i, cy - 23, cx + 8 * i - 7, cy + 18, ink, 6)
          c.line(cx + 8 * i, cy - 23, cx + 8 * i - 6, cy + 15, i === 1 ? red : gold, 4)
          c.line(cx + 8 * i, cy - 23, cx + 8 * i - 1, cy - 17, rice, 3)
        }
        edge(c, cx - u * 0.43, cy + 8, u * 0.86, 9, '#995e3d')
      }
      for (let j = 1; j <= rows; j++) {
        const y = ty + (h + 5) * j - 5
        edge(c, px - 2, y, ax + 4, 9, '#a65d39', '#edba75', '#703136')
        for (const u of [6, ax - 7]) screw(c, px + u, y + 4)
      }
    } else {
      ledger(c, px + 4, top + space * 0.4, ax - 8, 46)
      txt(px + 10, top + space * 0.4 + 4, ax - 20, 28, ['原窗口办理'], 'ink')
    }
    press(c, mid, base, f)
    txt(mid - 39 * f, base - 91 * f, 78 * f, 16 * f, ['挂号处'], 'ink')
    txt(mid - 34 * f, base - 68 * f, 68 * f, 25 * f, [picked ? '压号' : '取号'], 'lit')
    hit(
      picked
        ? picked.startsWith('prior:')
          ? 'outpatient:attach:' + picked.slice(6)
          : 'outpatient:ticket:' + picked
        : 'outpatientview:slot',
      mid - 50 * f,
      base - 96 * f,
      107 * f,
      106 * f,
      '插单取号',
      { drop: 'slot' }
    )
  }

  function orderly(c: Pixels, x: number, y: number, i: number) {
    c.placed(x, y - [0, 6, 2][i], 1, () => {
      const { rect, path, line, ellipse, shape } = c
      const hair = ['#4b3440', '#728083', '#754137'][i]
      const coat = ['#f9e6c7', '#69aaa9', '#c5d6d2'][i]
      if (i === 1) c.ctx.scale(-1, 1)
      ellipse(0, -45, 14, 14, ink)
      ellipse(-1, -46, 12, 12, hair)
      ellipse(3, -43, 10, 9, '#edae7c')
      if (i === 0) {
        shape([-13, -52, -15, -61, -4, -65, 8, -65, 14, -60, 12, -52], ink)
        shape([-11, -53, -13, -60, -4, -64, 7, -64, 12, -59, 10, -53], white)
        sprout(c, 0, -58, 2)
      } else if (i === 1) {
        path([-11, -49, -7, -56, -1, -54, 5, -55, 11, -50], '#c6c3ae', 3)
        path([2, -48, 9, -48, 9, -44, 4, -44, 2, -48], ink)
      } else {
        ellipse(-11, -56, 6, 6, ink)
        ellipse(-11, -56, 5, 5, hair)
        line(-10, -52, -6, -55, gold, 2)
        line(-6, -48, -1, -53, '#dea461', 2)
      }
      line(1, -42, -8, -46, white)
      rect(-1, -43, 14, 8, '#caeee2')
      rect(1, -41, 12, 2, '#f6f1d4')
      shape([-17, 0, -16, -27, -9, -35, 8, -35, 14, -27, 15, 0], ink)
      shape([-16, 0, -14, -26, -8, -34, 8, -34, 13, -27, 14, 0], coat)
      path([-8, -33, 2, -26, 7, -33], sea, 2)
      rect(6, -48, 2, 3, ink)
      if (i !== 1) {
        rect(i === 2 ? 1 : -10, -26, 15, 16, '#9e644b')
        sprout(c, i === 2 ? 8 : -3, -19, 3, rice)
      }
      line(-11, -22, -8, -13, '#477475', 7)
      line(-8, -13, 4, -18, '#477475', 7)
      line(-8, -14, 4, -19, coat, 5)
      ellipse(5, -20, 3, 3, '#f0c497')
      if (i === 1) {
        rect(5, -21, 10, 15, ink)
        rect(6, -20, 8, 12, '#bce2cb')
        line(8, -19, 11, -19, sea)
      }
    })
  }
  function waiting(c: Pixels, g: Frame, t: number, delta: number) {
    const { d, w, small } = g
    const { ellipse, rect, path, line, shape } = c
    const nod = round(Math.sin(t * 0.002) * 2)
    if (!small)
      for (const j of [-1, 1]) {
        const x = w * (j === 1 ? 0.945 : 0.055)
        c.placed(x, d - 4, 1, () => {
          edge(c, -32, -26, 64, 24, '#465e70')
          ellipse(0, -5, 28, 24, ink)
          ellipse(0, -5, 25, 22, j === 1 ? '#794745' : '#334d65')
          c.placed(j * nod, -2 + nod * j, 1, () => {
            if (j === 1) {
              ellipse(1, -40, 21, 20, ink)
              ellipse(1, -41, 20, 18, '#825150')
              ellipse(-2, -55, 21, 14, '#964e3c')
              edge(c, -23, -54, 46, 10, '#d67f55')
              for (let i = -21; i < 20; i += 4) rect(i, -53, 2, 7, '#2a29434a')
              ellipse(-3, -69, 7, 6, '#ecc27d')
              for (let a = 0; a < 3; a++) ellipse(16 - a * 2, -31 + a * 7, 5, 6, '#55353c')
              line(8, -15, 14, -16, gold, 2)
            } else {
              ellipse(0, -51, 24, 23, ink)
              ellipse(-1, -52, 22, 21, '#6f6560')
              path([-21, -52, -10, -66, 2, -70, 19, -64], '#b3a69a', 3)
              edge(c, -23, -62, 50, 13, '#184151')
              edge(c, -21, -50, 53, 6, '#316c72')
              ellipse(-11, -56, 6, 3, gold)
              for (let i = -14; i < 15; i += 7) line(i, -40, i - 2, -33, '#ac9a88', 2)
            }
            path([-20, -28, 0, -22, 20, -28], ink, 13)
            path([-20, -28, 0, -22, 20, -28], j === 1 ? '#ae5e4c' : '#cc9856', 10)
            path([-19, -29, 0, -23, 19, -29], j === 1 ? '#de8c5a' : '#f2c370', 3)
          })
          edge(c, -31, -13, 63, 16, '#5b7884', '#b3c4ac', '#274252')
          rect(-29, -10, 57, 2, '#416078')
          for (let a = -26; a < 28; a += 13) rect(a, -7, 7, 6, '#385064')
        })
      }
    if (!['pin', 'door', 'transfer', 'attach'].includes(g.motion) || delta >= 1160) return
    const u = delta / 1160
    const reverse = g.motion === 'door'
    const x = (w + 84) * (reverse ? 1 - u : u) - 42
    const step = round(Math.sin(u * 8 * Math.PI) * 7)
    c.placed(x, d - 6, 1, () => {
      if (reverse) c.ctx.scale(-1, 1)
      ellipse(0, 0, 24, 3, '#18334391')
      for (const j of [-1, 1]) {
        const foot = (5 + step) * j
        line(j * 5, -20, foot, -6, ink, 7)
        line(j * 5, -20, foot, -6, '#4f485f', 5)
        rect(foot - 4, -6, 13, 5, ink)
        rect(foot - 3, -2, 10, 1, sand)
      }
      c.placed(0, -Math.abs(round(step / 4)), 1, () => {
        shape([-14, -17, -13, -44, -6, -52, 10, -48, 17, -17], ink)
        shape([-12, -18, -11, -42, -5, -50, 8, -46, 15, -18], reverse ? '#865658' : '#386270')
        ellipse(3, -59, 15, 15, ink)
        ellipse(5, -59, 13, 13, '#f3b175')
        ellipse(0, -67, 17, 11, reverse ? '#47695c' : '#9b4939')
        edge(c, -16, -68, 35, 8, reverse ? '#93aa74' : '#e0784e')
        rect(10, -59, 2, 3, ink)
        path([-12, -51, -3, -46, 14, -48], ink, 7)
        path([-12, -51, -3, -46, 14, -48], gold, 5)
        edge(c, -22, -42, 15, 24, '#774036', '#e6a359', '#422439')
        line(-6, -40, 5 - step, -26, ink, 9)
        line(-6, -40, 5 - step, -26, reverse ? '#a96a69' : '#527d88', 6)
        rect(4 - step, -33, 13, 10, rice)
        rect(5 - step, -32, 10, 2, red)
        ellipse(4 - step, -25, 4, 3, '#f5ab74')
      })
    })
  }
  function hallway(c: Pixels, g: Frame) {
    if (!g.call) return
    const { w, d, small, p, hit, txt, call, pal } = g
    const { rect, line, patch } = c
    const ceiling = small ? 69 : 35,
      floor = round(d * 0.87),
      size = Math.min(w * 0.246, 130)
    const span = Math.min(w * 0.322, 190)
    rect(0, 0, w, d, pal[1])
    for (let i = 0; i < w; i += 16)
      for (let j = 0; j < floor; j += 14) {
        rect(i + 1, j, 15, 13, pal[2])
        rect(i + 2, j + 1, 14, 1, '#eefcd48e')
        patch(i + 1, j + 1, 14, 12, ['#fafbe322', '#26333e17'], 7)
      }
    c.fade(0, 0, w, d, '#132d47d9', '#d7c48724')
    rect(0, floor - 4, w, 5, pal[0])
    c.fade(0, floor, w, d - floor, pal[1], '#263349')
    for (let i = 0; i <= w / 32; i++)
      line(w * 0.5 + (i - w / 64) * 32, floor, w * 0.5 + (i - w / 64) * 47, d, '#292b3849')
    edge(c, -2, 0, w + 4, ceiling - 11, pal[0], pal[2], deep)
    edge(c, w * 0.4, ceiling - 16, w * 0.2, 4, '#fff4ba', rice, '#e9914f')
    c.halo(w * 0.5, ceiling, 100, '#fffdb143')
    for (const [i, board] of call.boards.entries()) {
      const x = w / 2 + (i - 1) * span
      const a = x - size / 2,
        by = ceiling,
        h = floor - ceiling
      const mark = small ? 32 : 26
      edge(c, a, by, size, h, pal[3], gold, ink)
      rect(a + 5, by + 5, size - 10, h - 5, deep)
      const dh = h - mark - 10,
        dy = by + mark + 8
      c.fade(a + 7, dy, size - 14, dh, '#9dc0ba', '#365762')
      c.clip([a + 6, dy, x + size * 0.5 - 5, dy, x + size * 0.5 - 5, floor, a + 6, floor], () => {
        orderly(c, x - size * 0.23, dy + dh, i)
        rect(a + 5, floor - 15, size, 16, pal[3])
        edge(c, x - size * 0.08, dy, size * 0.5, dh, pal[0], pal[2], ink)
        edge(c, x, dy + 6, size * 0.32, dh * 0.38, '#7db7b5', mint, ink)
        c.line(x + 2, dy + dh * 0.4, x + size * 0.16, dy + 8, '#ffffff42', 3)
        edge(c, x - size * 0.03, dy + dh * 0.58, 12, 4, gold)
      })
      edge(c, a + 3, by + 3, size - 6, mark, '#112234', '#778984', '#1e2631')
      for (let j = by + 5; j < by + mark; j += 3) rect(a + 5, j, size - 10, 1, '#a9eff507')
      const shown = p.paper ? board.tag : board.tag[0] + (+board.tag.slice(1) - 2)
      txt(a + 4, by + 3, size - 8, mark - 2, [board.depart + ' ' + shown], 'lit')
      hit('outpatient:door:' + i, a, by, size, h, board.depart + ' ' + shown, { drop: 'door', value: i })
      if (!small && i === 0) lamp(c, x + span * 0.5, ceiling + 5, 0.75)
      if (!small && i === 2) lamp(c, x - span * 0.5, ceiling + 5, 0.75)
    }
    planks(c, g)
  }
  function queue(c: Pixels, g: Frame) {
    if (!g.p.kind || !g.call) return
    const { w, d, end, p, s, small, hit, txt, held } = g
    hallway(c, g)
    const h = end - d - 9
    const slotY = small ? d + h * 0.28 : d + h * 0.51
    const fx = w * (small ? 0.32 : 0.28),
      fw = w * (small ? 0.54 : 0.33),
      fh = Math.min(108, h * (small ? 0.5 : 0.78))
    const x = fx - fw / 2,
      y = slotY - fh / 2
    const rx = w * (small ? 0.775 : 0.245)
    ledger(c, x, y, fw, fh)
    c.rect(x + 9, y + 5, fw - 14, fh - 15, '#e8bc7a')
    c.rect(x + 11, y + 7, fw - 18, fh - 19, '#673c33')
    if (p.paper) sheet(c, x + 23, y - 8, fw - 45, fh - 13, white, sea)
    c.shape(
      [
        x + 8,
        y + fh * 0.49,
        x + fw * 0.33,
        y + fh * 0.49,
        x + fw * 0.42,
        y + fh * 0.39,
        x + fw - 3,
        y + fh * 0.39,
        x + fw - 3,
        y + fh - 6,
        x + 8,
        y + fh - 6,
      ],
      '#bf7349'
    )
    c.line(x + 13, y + fh - 11, x + fw - 10, y + fh - 11, '#efb16c', 1, 2)
    const list = O.papers(s, p)
    const pinned = list.find((l) => l.key === p.paper)
    txt(x + 15, y + fh * 0.48, fw - 20, fh * 0.35, [pinned ? '带去窗口' : '病历夹'], 'lit')
    if (pinned) txt(x + 12, y, fw - 23, fh * 0.3, [pinned.name ?? ''], 'ink')
    const active = held || ''
    hit(paperAction(p, active), x, y - 6, fw, fh + 7, p.paper ? '带病历夹到叫号窗' : '把单据夹进去', {
      drag: p.paper ? 'folder' : '',
      drop: 'folder',
    })
    const tx = small ? rx - 42 : w * 0.034
    const ty = slotY - 39
    const tw = small ? 84 : w * 0.125
    sheet(c, tx, ty, tw, 80, rice, red)
    code(c, tx + 6, ty + 63, tw - 12, 10)
    txt(tx + 1, ty + 4, tw - 2, 59, ['我的号', g.call?.code ?? ''], 'number')
    const sy = small ? d + h * 0.598 : d + h * 0.19
    const start = small ? 0.04 * w : w * 0.492,
      bookW = small ? 0.926 * w : w * 0.475
    const bookH = Math.min(115, h * (small ? 0.413 : 0.76))
    edge(c, start - 3, sy - 6, bookW + 4, bookH + 9, '#542c2f', '#d88e59', '#341d27')
    for (const [i, item] of list.entries()) {
      const a = start + (bookW * i) / 3 + 2,
        bw = bookW / 3 - 7
      if (item.key === p.paper) continue
      const y = sy + (item.key === active ? -9 : 0)
      sheet(c, a, y, bw, bookH - 5, [paper, '#d2e4cc', '#eac19d'][i], i === 0 ? red : sea)
      code(c, a + 7, y + bookH - 21, bw - 16, 10)
      txt(a, y + 6, bw, bookH - 29, [item.name ?? '', item.detail ?? ''], 'slip')
      if (!p.paper)
        hit('outpatientview:paper:' + item.key, a, y, bw, bookH - 10, item.name + ' ' + item.detail, {
          drag: item.key,
          active: active === item.key,
        })
    }
    edge(c, start - 6, sy + bookH - 12, bookW + 9, 17, '#864033', '#dd8756', '#4d2633')
    c.line(start + 1, sy + bookH - 7, start + bookW - 1, sy + bookH - 7, '#f9b575', 1, 2)
  }
  const paperAction = (p: Sheet, key?: string) =>
    p.paper ? 'outpatientview:folder' : key ? 'outpatient:pin:' + key : 'outpatientview:clip'
  function payment(c: Pixels, g: Frame) {
    if (!g.p.kind || !g.call) return
    const { s, w, d, end, small, hit, txt, held, p } = g
    const y = d + 11,
      h = end - y
    const cx = w * (small ? 0.78 : 0.824),
      cy = small ? end - 9 : y + h * 0.5 + 44
    const f = small ? 0.83 : Math.min(1, w / 570)
    const q = O.quote(s, p.kind)
    const pressGo = held ? 'outpatient:pay:' + held : 'outpatientview:scanner'
    press(c, cx, cy, f, true)
    txt(cx - 32 * f, cy - 66 * f, 64 * f, 20 * f, ['¥' + q.price], 'lit')
    txt(cx - 35 * f, cy - 92 * f, 70 * f, 19 * f, ['缴费'], 'ink')
    hit(pressGo, cx - 47 * f, cy - 94 * f, 94 * f, 98 * f, '缴费 ¥' + q.price, { drop: 'pay' })
    for (let i = 0; i < 2; i++) {
      const key = i ? 'paper' : 'mobile'
      const x = small ? w * (i ? 0.446 : 0.165) : w * 0.632
      const by = (small ? end - 51 : y + h * (i ? 0.75 : 0.26)) - (held === key ? 5 : 0)
      const bw = small ? 80 : w * 0.13,
        bh = small ? 78 : h * 0.45
      if (i) {
        for (let j = 2; j >= 0; j--) {
          const xx = x - bw * 0.38 + j * 2,
            yy = by - 23 + j * 2
          edge(c, xx, yy, bw * 0.76, 33, '#b47063', sand, '#884340')
          c.rect(xx + 2, yy + 2, bw * 0.76 - 6, 26, '#edaf8e')
          c.ellipse(xx + 9, yy + 15, 6, 10, '#af5750')
          c.ellipse(xx + bw * 0.76 - 14, yy + 15, 8, 10, '#db896e')
          c.line(xx + 14, yy + 4, xx + bw * 0.76 - 24, yy + 4, '#d28161')
          c.patch(xx + 14, yy + 6, bw * 0.76 - 32, 15, ['#ffdf952e', '#c5765749'], 30, 1)
        }
        c.rect(x - 5, by - 24, 11, 41, paper)
      } else {
        const lit = deps.Purse.chargeable(s)
        edge(c, x - 23, by - 29, 46, 47, '#26354d', '#96a6a7', '#091932')
        c.rect(x - 19, by - 24, 37, 37, lit ? '#cee5d1' : '#0c1b30')
        if (lit) {
          code(c, x - 16, by - 21, 33, 11)
          for (let j = 0; j < 50; j++) c.rect(x - 8 + c.rand(15), by - 9 + c.rand(15), 2, 2, ink)
        }
      }
      const label = i ? '现钞' : '付款码'
      txt(x - bw / 2, by + bh * 0.19, bw, bh * 0.36, [label], 'dark')
      hit('outpatientview:money:' + key, x - bw / 2, by - bh * 0.5, bw, bh, label, {
        drag: key,
        active: held === key,
      })
    }
  }
  function stamp(c: Pixels, x: number, y: number, k: number) {
    c.placed(x, y, k, () => {
      c.ellipse(0, 0, 27, 7, '#321d29a9')
      edge(c, -21, -11, 42, 12, '#9e5036', sand, '#5c2732')
      c.rect(-21, -5, 42, 2, '#d98c49')
      c.ellipse(0, -11, 20, 5, ink)
      c.ellipse(0, -12, 18, 4, '#cd7544')
      edge(c, -8, -33, 16, 22, '#ae5a36')
      c.ellipse(0, -35, 15, 13, ink)
      c.ellipse(0, -36, 13, 11, '#7e3332')
      c.ellipse(-2, -39, 10, 7, '#c14f33')
      c.ellipse(-5, -42, 4, 2, '#ffb76e')
      c.rect(-11, -24, 22, 3, gold)
    })
  }
  function folio(c: Pixels, g: Frame) {
    if (!g.p.kind || !g.call) return
    const { w, d, end, p, small, s, stage, hit, txt } = g
    const x = small ? w * 0.032 : w * 0.065,
      y = d + 13
    const width = small ? w * 0.936 : w * 0.48
    const h = end - y - (small ? 97 : 1)
    clipboard(c, x, y, width, h)
    const bill = stage === 'counter'
    const amend =
      bill &&
      ['lab', 'review', 'fill'].includes(p.kind) &&
      ['fill', 'request'].includes(deps.Clinic.order(s)?.stage ?? '')
    const quote = bill ? O.quote(s, p.kind) : null
    let rows: Row[], head: string | string[]
    if (amend && quote) {
      rows = deps.Clinic.lines(s).map((l) => ({
        key: l.key,
        name: l.label,
        left:
          'group' in l && l.group
            ? l.group === '柜台日用品'
              ? '日用'
              : l.group.split(' · ')[1]
            : l.last == null
              ? '没旧单'
              : time.date(l.last).md,
        right: '¥' + l.price,
        selected: l.selected,
      }))
      head = (p.kind === 'fill' ? '取药联' : '申请单') + ' · ' + quote.min + ' 分钟'
    } else if (bill && quote) {
      head = O.titles[p.kind] + ' · 待缴'
      const times = [time.clock(s.t), time.clock(s.t + (quote.min ?? 0) * 60)]
      rows = [
        { name: g.site.name, right: '¥' + quote.price },
        { name: '预计 ' + quote.min + ' 分钟', right: times.join('—') },
        { name: '手头现钞', right: '¥' + deps.Purse.notes(s) / 100 },
      ]
    } else {
      rows = O.topics(s)
      head = p.paper === 'report' ? ['对照单', '旧单', '这次'] : ['近况', '记录', '近记']
    }
    const hh = Math.min(small ? 40 : 27, h * 0.17)
    const dy = (h - hh - 11) / rows.length
    if (typeof head === 'string') txt(x + 5, y + 5, width - 10, hh - 4, [head], 'ink')
    else txt(x + 31, y + 5, width - 45, hh - 4, head, 'item discuss')
    for (const [i, l] of rows.entries()) {
      const Y = y + hh + dy * i
      const selected = amend ? l.selected : p.mark === l.key
      const a = x + 15,
        b = width - 27
      const cmd = amend ? (selected ? 'drop' : 'add') : 'mark'
      c.line(a, Y, a + b, Y, '#98776275')
      if (amend || !bill) {
        const pen = selected ? red : '#92714d'
        const z = Math.min(10, dy * 0.55)
        c.rect(a + 2, Y + (dy - z) / 2, z, z, pen)
        c.rect(a + 3, Y + (dy - z) / 2 + 1, z - 2, z - 2, '#fbdfb0')
        if (selected) {
          const v = Y + dy * 0.5
          c.path([a + 4, v, a + z * 0.6, v + z * 0.28, a + z + 4, v - z * 0.68], red, 2)
        }
        if (!amend && selected) {
          c.rect(a - 2, Y + 1, b, dy - 1, '#eeb85668')
          c.rect(a - 3, Y + dy - 2, b, 2, '#cc602c')
        }
        hit(
          'outpatient:' + cmd + ':' + l.key,
          a - 4,
          Y,
          b + 4,
          dy,
          (amend ? (selected ? '划掉' : '加回') : '讨论') + l.name + ' ' + l.left + ' ' + l.right,
          { pressed: selected }
        )
      }
      const shrink = (v: string) => (v === '低密度脂蛋白胆固醇' && small ? '低密度脂蛋白' : v)
      txt(
        a + (bill && !amend ? 3 : 16),
        Y,
        b - (bill && !amend ? 5 : 18),
        dy,
        [shrink(l.name), l.left || '', l.right],
        bill && !amend ? 'item simple' : amend ? 'item' : 'item discuss'
      )
    }
    if (bill) payment(c, g)
    else {
      const x = small ? w * 0.67 : w * 0.81
      const sy = small ? end - 37 : y + h * 0.69
      const k = Math.min(1.35, w / 382)
      const xx = small ? w * 0.124 : w * 0.594,
        yy = small ? end - 51 : y + h * 0.42
      c.line(xx, yy + 11, xx + 51, yy - 13, ink, 6)
      c.line(xx + 5, yy + 9, xx + 50, yy - 12, gold, 4)
      c.line(xx + 45, yy - 9, xx + 50, yy - 12, red, 4)
      c.line(xx + 7, yy + 7, xx + 42, yy - 10, sand)
      txt(xx - 9, yy + 13, 78, 24, ['圈一行'], 'dark')
      hit('outpatientview:pencil', xx - 8, yy - 21, 76, 54, '指出想问的一行', { drag: 'pencil' })
      stamp(c, x, sy, k)
      hit('outpatient:give', x - 40, sy - 50 * k, 80, 50 * k + 29, '请医生签单')
      txt(x - 38, sy + 1, 76, 23, ['请签单'], 'dark')
    }
  }

  function memoryMarks(c: Pixels, g: Frame, x: number, y: number, w: number, h: number) {
    const { hit, txt, s, p } = g
    for (const [i, m] of O.memories(s).entries()) {
      const a = x + (w * i) / 3 + 3,
        b = w / 3 - 6
      const marked = p.memory === m.key
      const tint = marked ? red : i === 1 ? '#52486b' : sea
      const by = y + (marked ? -3 : 0)
      sheet(c, a, by, b, h, marked ? '#ffd696' : paper, tint)
      const tall = h >= 59
      const size = tall ? 1 : 0.8
      const cx = tall ? a + b / 2 : a + b * 0.24
      c.placed(cx, by + (tall ? h * 0.39 : h * 0.57), size, () => {
        if (i === 0) {
          c.path([-14, -6, 6, -6, 10, -8, 10, -11, 8, -13, 4, -13, 3, -11], tint, 2)
          c.path([-16, -1, 13, -1, 16, -4, 15, -7, 13, -7], tint, 2)
          c.path([-11, 5, 4, 5, 6, 8, 5, 11, 1, 11, 0, 9], tint, 2)
        } else if (i === 1) {
          c.rect(-14, -8, 3, 18, tint)
          c.rect(-13, 3, 26, 4, tint)
          c.rect(11, -2, 3, 12, tint)
          c.ellipse(-7, -1, 3, 3, tint)
          c.shape([-3, -4, 8, -4, 10, -2, 10, 2, -3, 2], tint)
          c.line(5, -10, 11, -10, tint, 2)
          c.line(1, -14, 7, -14, tint, 2)
        } else {
          edge(c, -14, -10, 29, 20, rice, tint, tint)
          c.line(-13, -7, 10, -7, tint, 2)
          c.line(2, -4, 2, 6, tint, 1, 2)
          c.rect(-11, -3, 10, 2, tint)
          c.rect(-11, 1, 8, 2, tint)
          c.rect(6, -4, 2, 9, tint)
        }
      })
      if (marked) c.path([a + b - 17, by + 12, a + b - 13, by + 16, a + b - 6, by + 8], red, 2)
      txt(
        tall ? a : a + b * 0.4,
        by + h * (tall ? 0.58 : 0.22),
        tall ? b : b * 0.53,
        h * (tall ? 0.34 : 0.65),
        [m.name],
        'ink'
      )
      hit('outpatient:memory:' + m.key, a, by, b, h, '记下' + m.name + '，' + m.value, { pressed: marked })
    }
  }
  function envelope(c: Pixels, g: Frame, x: number, y: number, w: number, h: number) {
    const { s, p, txt, hit } = g
    const sore = deps.LocalHeat.wound(s)
    if (!sore) {
      txt(x, y, w, h, ['红印退了 · 材料未拆'], 'light')
      return
    }
    const left = x + w * 0.42
    edge(c, x, y, w, h, '#788d96', '#e5dec5', '#39435a')
    edge(c, x + 4, y + 4, w - 10, h - 10, '#3a565e', '#455068', '#96aaaa')
    const height = h - 16
    if (p.unwrapped) {
      c.placed(x + w * 0.16, y + h * 0.45, h > 65 ? 1 : 0.7, () => {
        c.rect(-12, -13, 29, 29, '#d0cbb7')
        for (let i = -10; i < 18; i += 4) c.line(i, -12, i, 15, '#e7e0bc')
        for (const [r, tint] of [
          [15, ink],
          [13, paper],
          [10, white],
          [7, '#9da597'],
          [4, ink],
        ] as const)
          c.ellipse(-12, 1, r, r, tint)
        edge(c, 13, -11, 21, 29, '#b4ddc7', rice, sea)
        sprout(c, 23, 2, 4)
      })
      sheet(c, left, y + 6, w * 0.55, height, rice, sea)
      txt(left, y + 9, w * 0.55, height - 3, ['领用联 · ' + sore.region], 'ink')
    } else {
      sheet(c, x + 10, y + 6, w - 22, height, rice, sea)
      const tab = x + w * 0.76
      c.rect(tab, y + 6, w * 0.23 - 9, height, '#e7924c')
      c.line(tab, y + 6, tab, y + h - 10, red, 2, 2)
      c.path([tab + 10, y + h * 0.48, x + w - 20, y + h * 0.48, x + w - 27, y + h * 0.48 - 7], ink, 2)
      c.line(x + w - 20, y + h * 0.48, x + w - 27, y + h * 0.48 + 7, ink, 2)
      txt(x + 10, y + 9, w * 0.71, height - 3, [sore.region + ' · 拆纸封'], 'ink')
      hit('outpatient:unwrap', x + 4, y + 2, w - 8, h - 4, '拆开领用联', { drag: 'seal' })
      g.tab = { x: tab, y: y + 6, w: w * 0.23 - 9, h: height }
    }
  }
  function machine(c: Pixels, g: Frame) {
    if (!g.p.kind || !g.call) return
    const { w, d, end, hit, txt, p, s, small } = g
    const strip = O.strip(s, p)
    const nose = p.kind === 'nose',
      burn = p.kind === 'burn'
    const x = w * 0.055,
      y = d + 15
    const width = w * (small ? 0.89 : 0.626)
    const h = end - y - (small ? 92 : 6)
    const bezel = nose ? '#8c4b38' : '#397876'
    shadow(c, x, y, width, h)
    edge(c, x, y, width, h, bezel, sand, deep)
    c.patch(x + 2, y + 2, width - 5, h - 5, ['#ffffff18', '#0a213219'], width * h * 0.02, 3)
    for (const xx of [x + 5, x + width - 7]) for (const yy of [y + 5, y + h - 6]) screw(c, xx, yy)
    const a = x + 14,
      bw = width - 29
    const hasLength = p.length !== undefined
    const ry = y + h * (hasLength ? 0.383 : 0.35)
    const pitch = bw / 7
    const dy = Math.min(small ? 60 : 33, h * 0.28)
    edge(c, a - 3, ry - dy * 0.58, bw + 6, dy * 1.16, ink, '#223843', '#afbaa1')
    const headline = nose
      ? '下回 ' + time.date(strip.due).md
      : burn
        ? '处置室 · ' + strip.tag
        : '报告夹 · ' + strip.tag + '　' + O.count(s, p) + ' 项'
    txt(a, y + 3, bw, h * 0.19, [headline], 'light')
    if (nose) {
      for (let j = 0; j < 7; j++) {
        const x = a + pitch * (j + 0.5)
        c.ellipse(x, y + 2, 3, 4, ink)
        c.line(x, y + 1, x, y - 6, '#afaca1', 3)
        c.line(x - 1, y + 1, x - 1, y - 6, rice)
      }
    }
    for (const [i, tag] of strip.cells.entries()) {
      const xx = a + i * pitch
      c.rect(xx, ry - dy / 2, pitch - 1, dy, i === p.mark ? '#ffd788' : '#f5e3b9')
      if (nose) {
        c.rect(xx, ry - dy / 2, pitch - 1, dy * 0.22, red)
        for (const j of [0.22, 0.78]) c.ellipse(xx + pitch * j, ry - dy * 0.39, 2, 2, '#72303b')
      } else code(c, xx + 3, ry - dy * 0.42, pitch - 6, dy * 0.31)
      c.line(xx + pitch - 1, ry - dy * 0.49, xx + pitch - 1, ry + dy * 0.49, '#a4776b', 1, 2)
      txt(xx, ry - dy * 0.13, pitch - 1, dy * 0.5, [tag], 'ink cell')
    }
    const slot = a + pitch * (Number(p.mark) + 0.5)
    c.line(slot - pitch * 0.5, ry - dy * 0.54, slot - pitch * 0.5, ry + dy * 0.53, red, 3)
    c.line(slot + pitch * 0.5, ry - dy * 0.54, slot + pitch * 0.5, ry + dy * 0.53, red, 3)
    c.shape([slot - 7, ry - dy * 0.52, slot + 7, ry - dy * 0.52, slot, ry - dy * 0.2], red)
    edge(c, slot - 10, ry + dy * 0.41, 20, 7, '#d69b46', sand, '#643931')
    hit(
      'outpatientview:mark',
      a,
      ry - dy * 0.62,
      bw,
      dy * 1.26,
      '移动红框，当前 ' + strip.cells[Number(p.mark)],
      {
        dial: { key: 'mark', max: 6, value: p.mark },
      }
    )
    if (hasLength) {
      const cy = y + h * 0.786
      const sh = Math.min(24, h * 0.19)
      const left = a + bw * 0.255
      edge(c, a - 2, cy - sh * 0.5, bw * 0.23, sh, deep, mint, ink)
      txt(a, cy - sh * 0.5, bw * 0.21, sh, [p.length + ' 行'], 'lit')
      edge(c, left, cy - 4, a + bw - left, 9, deep, '#223341', '#8fb4a2')
      for (let j = 0; j < 6; j++) {
        const xx = left + ((a + bw - left) * (j + 0.5)) / 6
        c.rect(xx, cy - 9, 1, 6, sand)
        if (j > 0) txt(xx - 8, cy + 6, 16, sh * 0.6, [String(j)], 'light')
        if (j === p.length) {
          edge(c, xx - 8, cy - 8, 16, 17, '#ba603b', rice, '#753132')
          c.rect(xx - 1, cy - 7, 2, 13, sand)
        }
      }
      hit(
        'outpatientview:length',
        left,
        cy - sh * 0.85,
        a + bw - left,
        sh * 1.78,
        '拉开夹口，当前 ' + p.length + ' 行',
        { dial: { key: 'length', max: 5, value: p.length } }
      )
    } else {
      const rowY = y + h * 0.59,
        height = h * 0.33
      if (nose) memoryMarks(c, g, a, rowY, bw, height)
      else envelope(c, g, a, rowY, bw, height)
    }
    const hx = small ? w * 0.7 : w * 0.819,
      base = small ? end - 32 : y + h * 0.7
    stamp(c, hx, base, small ? 1.07 : 1.47)
    hit(
      'outpatient:give',
      hx - 58,
      base - (small ? 56 : 76),
      116,
      small ? 84 : 100,
      nose ? '盖复诊日期章' : burn ? '盖领用章' : '压印报告联'
    )
    txt(hx - 51, base + 3, 102, 19, [nose ? '圈到随诊卡' : burn ? '领材料' : '压印出单'], 'dark')
    const zx = small ? w * 0.213 : w * 0.73
    if (small) {
      ledger(c, zx - 41, end - 66, 91, 50)
      txt(zx - 26, end - 61, 69, 30, [strip.tag], 'ink')
    }
  }
  function parcel(c: Pixels, x: number, y: number, w: number, h: number, item: Parcel, flip: number) {
    const colors: Record<string, string> = { core: '#378882', other: '#5d618e', bag: '#a86b34' }
    const tint = colors[item.key]
    shadow(c, x, y, w, h)
    c.shape(
      [
        x - 1,
        y + 2,
        x + w - 6,
        y - 5,
        x + w + 6,
        y,
        x + w + 6,
        y + h - 4,
        x + w - 1,
        y + h + 1,
        x - 1,
        y + h + 1,
      ],
      ink
    )
    c.shape([x + w - 1, y + 3, x + w + 5, y, x + w + 5, y + h - 5, x + w - 1, y + h], tint)
    c.shape([x, y + 1, x + 6, y - 3, x + w + 4, y - 3, x + w - 1, y + 2], sand)
    c.rect(x, y + 1, w, h - 1, item.key === 'bag' ? '#e5b97e' : '#f2e5be')
    c.rect(x, y + 1, w, 5, tint)
    c.rect(x, y + h - 8, w, 8, tint)
    c.rect(x + 3, y + 7, 2, h - 17, '#ffffff66')
    c.patch(x + 2, y + 2, w - 5, h - 5, ['#7c452414', '#fffef527'], w * h * 0.03)
    if (flip) {
      code(c, x + w * 0.13, y + h * 0.12, w * 0.74, h * 0.21)
      c.rect(x + w * 0.12, y + h * 0.643, w * 0.76, h * 0.19, tint)
      if (item.damaged)
        c.path([x + w * 0.42, y - 3, x + w * 0.33, y + 5, x + w * 0.54, y + 9, x + w * 0.39, y + 14], red, 3)
      else edge(c, x + w * 0.34, y - 4, w * 0.28, 11, mint)
    } else
      c.placed(x + w * 0.5, y + h * 0.315, Math.min(w / 42, h / 90), () => {
        c.ellipse(0, 0, 14, 14, tint)
        if (item.key === 'bag') {
          c.path([-11, 2, -3, -5, 0, 0, 11, -6, 3, 3, 0, 8], rice, 2)
        } else if (item.label.includes('帆') || item.key === 'other') {
          c.shape([-2, -10, -2, 5, -10, 5], rice)
          c.shape([1, -6, 8, 4, 1, 4], rice)
          c.line(-8, 8, 6, 8, sand)
        } else {
          c.rect(-3, -6, 6, 13, rice)
          c.rect(-5, -8, 10, 3, sand)
          c.line(-10, 7, 9, 7, rice, 2)
          c.line(-9, -8, -7, -7, gold)
          c.line(7, -7, 9, -9, gold)
        }
      })
  }
  function pharmacy(c: Pixels, g: Frame) {
    if (!g.p.kind || !g.call) return
    const { p, s, call, w, d, end, small, hit, txt } = g
    const list: Parcel[] = O.parcels(s, p),
      packed = list.filter((_, i) => (p.packed ?? 0) & (1 << i))
    const area = w * (small ? 0.94 : 0.625),
      sx = w * 0.034,
      top = d + 12,
      h = end - top
    const ty = small ? top + 22 : top + 14
    const dy = Math.min(112, small ? h * 0.42 : h * 0.78)
    edge(c, sx - 6, ty - 7, area + 11, dy + 15, '#527e7a', '#dcf1c6', '#26384a')
    c.rect(sx - 3, ty - 4, area + 5, dy + 6, '#2a505a')
    c.patch(sx, ty, area, dy, ['#05273832', '#abf5c731'], 300)
    for (const [i, l] of list.entries()) {
      if ((p.packed ?? 0) & (1 << i)) continue
      const turned = (p.turned ?? 0) & (1 << i)
      const ww = Math.min(85, area / list.length - 14)
      const xx = sx + (area * (i + 0.5)) / list.length - ww / 2,
        yy = ty + (turned ? -4 : 4)
      parcel(c, xx, yy, ww, dy - 6, l, turned)
      if (turned) {
        txt(xx, yy + dy * 0.323, ww, dy * 0.226, [l.tag], 'ink')
        txt(xx, yy + dy * 0.584, ww, dy * 0.197, [l.damaged ? '裂封' : '封好'], 'light')
      } else txt(xx, yy + dy * 0.439, ww, dy * 0.4, l.label.split(' · '), 'ink')
      hit(
        'outpatient:' + (turned ? 'pack' : 'reverse') + ':' + i,
        xx - 3,
        yy,
        ww + 8,
        dy,
        turned ? '装入 ' + l.label + ' ' + l.tag + (l.damaged ? ' 裂封' : ' 封好') : '翻面 ' + l.label,
        { drag: turned ? 'box' + i : 'front' + i, active: !!turned && g.held === String(i) }
      )
    }
    const bx = w * (small ? 0.68 : 0.815),
      by = small ? top + h * 0.83 : top + h * 0.6
    c.placed(bx, by, Math.min(1.09, w / 350), () => {
      shadow(c, -59, -26, 117, 53)
      c.path([-25, -31, -25, -52, -16, -61, 14, -61, 23, -53, 23, -31], ink, 6)
      c.path([-25, -31, -25, -52, -16, -61, 14, -61, 23, -53, 23, -31], sand, 3)
      edge(c, -60, -32, 119, 66, '#ab663d', sand, '#6f4331')
      c.rect(-56, -29, 111, 16, '#472b33')
      for (let i = 0; i < packed.length; i++) edge(c, -46 + 31 * i, -41 + i * 3, 26, 30, '#a4d1af', rice, sea)
      edge(c, -61, -17, 122, 54, '#e6ad64', '#ffda86', '#956040')
      c.patch(-60, -16, 116, 46, ['#ad532627', '#ffe99961'], 70)
      c.rect(-56, -10, 109, 1, '#be774a')
      c.rect(-54, 26, 102, 1, '#ab6036')
      sprout(c, -42, 8, 6)
    })
    txt(bx - 29, by - 9, 74, 38, [call.code, packed.length + ' / ' + (list.length - 1) + ' 件'], 'ink')
    const ready = O.ready(s, p)
    const turned = list
      .map((_, i) => i)
      .filter((i) => (p.turned ?? 0) & (1 << i) && !((p.packed ?? 0) & (1 << i)))
    const last = turned.includes(+g.held) && g.held !== '' ? +g.held : turned.length === 1 ? turned[0] : -1
    hit(
      ready ? 'outpatient:give' : last >= 0 ? 'outpatient:pack:' + last : 'outpatientview:bag',
      bx - 60,
      by - 50,
      120,
      96,
      ready ? '系袋签收' : '药袋',
      { drop: 'bag' }
    )
    if (ready) txt(bx - 48, by - 59, 96, 25, ['系袋签收'], 'dark')
    if (small) {
      sheet(c, 12, by - 56, 118, 88, rice, sea)
      txt(
        14,
        by - 50,
        114,
        76,
        [
          call.code + ' 取药联',
          ...deps.Clinic.lines(s)
            .filter((l) => l.selected)
            .map((l) => l.label.split(' · ')[0]),
        ],
        'ink'
      )
    } else {
      const names = deps.Clinic.lines(s)
        .filter((l) => l.selected)
        .map((l) => l.label.split(' · ')[0])
      txt(sx, ty + dy + 9, area, 18, [call.code + '　' + names.join(' · ')], 'dark')
    }
  }
  function receipt(c: Pixels, g: Frame) {
    if (!g.p.kind || !g.call) return
    const { p, s, w, d, end, small, hit, txt } = g
    const x = w * (small ? 0.043 : 0.096),
      y = d + 12,
      width = w * (small ? 0.92 : 0.481),
      h = end - y - (small ? 87 : 0)
    const o = deps.Clinic.order(s)
    const check = p.kind === 'take' || p.kind === 'lab'
    const title =
      (check ? '体检随访单' : p.kind === 'fill' ? '药房收据' : p.kind === 'nose' ? '鼻科随诊卡' : '门诊回单') +
      '　¥' +
      p.price
    let rows
    if (check)
      rows = deps.Conditioning.items(deps.Clinic.reports(s)[0]).map((v) => [v.label, v.value + ' ' + v.unit])
    else if (p.kind === 'fill') rows = (deps.Clinic.receipt(s)?.lines ?? []).map((l) => [l.label, '¥' + l.price])
    else if (p.kind === 'nose' && s.rhinitis?.memory)
      rows = [
        ['下次复诊', time.date(s.rhinitis.consult).md],
        ['随诊卡', '第 ' + s.rhinitis?.visits + ' 回'],
        ['今天记了', deps.Rhinitis.caption(s.rhinitis.memory)],
        ['今天', deps.Rhinitis.symptom(s.rhinitis)],
      ]
    else if (p.kind === 'burn')
      rows = [
        ['处置室', '烫伤检查'],
        ['材料联', deps.LocalHeat.wound(s)?.dressed ? '已交接' : '原封退回'],
      ]
    else if (o)
      rows = [
        [
          o.stage === 'fill' ? '取药联' : '检查单',
          o.stage === 'fill' ? o?.drugs?.length + ' 件' : o?.keys.length + ' 项',
        ],
        ['到期', time.when(deps.Clinic.expires(o))],
      ]
    else rows = [['回诊结束', '未开药']]
    sheet(c, x + 3, y + 3, width, h - 2, '#c18a55')
    sheet(c, x, y, width, h - 3, '#f6e5bd', sea)
    const step = (h - 10) / (rows.length + 1)
    txt(x + 8, y + 6, width - 16, step, [title], 'ink')
    for (const [i, row] of rows.entries()) {
      const yy = y + 6 + step * (i + 1)
      c.line(x + 8, yy, x + width - 9, yy, '#d1b88e')
      txt(x + 11, yy, width - 23, step, row, 'item simple')
    }
    hit('outpatientview:reply', x, y, width, h, '拿起' + title, { drag: 'receipt' })
    const next = O.referral(s, p)
    const bx = small ? w * (next ? 0.063 : 0.25) : w * (next ? 0.615 : 0.675)
    const by = small ? end - 68 : y + h * (next ? 0.74 : 0.5) - 26
    const bw = small ? w * (next ? 0.422 : 0.5) : w * (next ? 0.24 : 0.2)
    if (next) {
      const mw = bw,
        mx = small ? w * 0.526 : bx
      const my = small ? by : y + h * 0.25 - 25
      const label = O.rooms[next] + ' ¥' + O.quote(s, next).price
      shadow(c, mx, my, mw, 54)
      edge(c, mx, my, mw, 55, '#51968f', '#dbefc3', '#29485b')
      edge(c, mx + 6, my + 5, mw - 12, 20, deep, '#6db6b0', '#21374e')
      for (const a of [10, mw - 12]) screw(c, mx + a, my + 13)
      c.rect(mx + 10, my + 29, mw - 22, 14, ink)
      c.rect(mx + 12, my + 33, mw - 26, 3, mint)
      c.rect(mx + mw * 0.17, my + 34, mw * 0.64, 18, paper)
      c.rect(mx + mw * 0.17, my + 34, mw * 0.64, 2, red)
      txt(mx, my + 6, mw, 16, [label], 'light')
      txt(mx, my + 36, mw, 15, ['递联取号'], 'ink')
      hit('outpatient:transfer:' + next, mx, my, mw, 57, '递联取号 ' + label, { drop: 'transfer' })
    }
    ledger(c, bx, by, bw, 59)
    hit('outpatient:collect', bx, by, bw, 59, '收进随访夹', { drop: 'receipt', text: '收回单', style: 'book' })
  }
  function draw(c: Pixels, g: Frame) {
    g.pal = palettes[g.s.loc]
    g.night = time.minute(g.s) > 17 * 60 || time.minute(g.s) < 8 * 60
    if (g.stage === 'queue') queue(c, g)
    else {
      booth(c, g)
      if (g.stage === 'form') forms(c, g)
      else if (g.stage === 'receipt') receipt(c, g)
      else if (g.stage === 'counter' || ((!g.p.kind || !O.numbered(g.p)) && g.p.kind !== 'fill')) folio(c, g)
      else if (g.p.kind === 'fill') pharmacy(c, g)
      else machine(c, g)
    }
  }
  function hand(c: Pixels, x: number, y: number, k: number, gloved = false) {
    const { ellipse, shape, rect, line } = c
    c.placed(x, y, k, () => {
      const base = gloved ? '#9ddacf' : '#efa673',
        light = gloved ? '#d2eee4' : '#ffc78a',
        shade = gloved ? '#6c979f' : '#a65a4c'
      shape([-9, 5, -4, 1, 3, -8, 17, -12, 22, -7, 23, 5, 27, 18, 20, 32, 1, 35, -5, 20, -11, 15], ink)
      shape([-7, 6, -2, 2, 5, -7, 16, -10, 20, -5, 21, 7, 25, 18, 19, 30, 3, 32, -4, 18, -9, 14], shade)
      shape([-7, 7, -1, 2, 6, -6, 16, -9, 18, -4, 17, 8, 21, 14, 13, 23, -2, 19, -9, 13], base)
      for (let i = 0; i < 3; i++) {
        line(7 + i * 5, -3, 10 + i * 4, 10, shade, 2)
        line(7 + i * 5, -6, 9 + i * 5, 0, light, 2)
      }
      ellipse(-3, 8, 6, 9, shade)
      ellipse(-5, 6, 5, 8, base)
      rect(-8, 0, 5, 5, light)
      const long = Math.max(90, (c.h - y) / k + 8)
      for (const [a, b] of [
        [0, ink],
        [3, gloved ? white : '#34405b'],
      ] as const)
        shape(
          [
            -11 + a,
            33,
            23,
            20 + a,
            59 - a,
            85,
            67 + (long - 85) * 0.25 - a,
            long,
            9 + (long - 85) * 0.2 + a,
            long,
            8 + a,
            84,
          ],
          b
        )
      line(32, 43, 52, 84, '#4d5c75', 2)
      line(-4, 51, 4, 83, '#242b45', 2)
      line(22, 54, 9, 66, '#2c344d', 3)
      line(-4, 37, 25, 26, gloved ? '#75afa9' : '#758095', 5)
      line(-2, 40, 26, 29, gloved ? '#416d70' : '#23283f', 3)
      for (let i = 0; i < 6; i++) line(-2 + i * 4, 33 - i, 1 + i * 4, 39 - i, '#4f5e75', 2)
    })
  }
  function animate(c: Pixels, g: Frame, t: number, delta: number, drag: Drag | null) {
    c.ctx.clearRect(0, 0, g.w, g.h)
    person(c, g, t, delta)
    props(c, g, t, delta)
    if (g.stage === 'queue') c.clip([0, 0, g.w, 0, g.w, g.d, 0, g.d], () => waiting(c, g, t, delta))
    if (g.stage === 'queue' && g.p.paper) {
      for (const z of g.targets.filter((v) => v.drop === 'door')) {
        const x = z.x + z.w / 2,
          y = z.y - 4
        c.ellipse(x, y, 5, 3, ink)
        c.ellipse(x, y, 3, 2, t && t % 1450 < 300 ? '#a77348' : gold)
        c.halo(x, y, 13, '#ffad544f')
      }
    }
    if (drag?.moved && drag.obj.dial) {
      hand(c, drag.x - 3, drag.obj.y + drag.obj.h + 3, 1)
    } else if (drag?.moved && drag.obj.drag === 'seal' && g.tab) {
      const { x, y, w, h } = g.tab
      const pull = Math.max(0, Math.min(w * 0.7, drag.x - drag.start.x))
      c.rect(x, y, w, h, '#3a565e')
      c.rect(x + pull, y - 4, w, h, '#eead5d')
      c.line(x + pull, y - 3, x + pull, y + h - 4, red, 2, 2)
      c.line(x + pull + 4, y, x + pull + w - 6, y, rice, 2)
      hand(c, x + pull + w - 6, y + h * 0.6, 0.94)
    } else if (drag?.moved && ['mobile', 'paper'].includes(drag.obj.drag ?? '')) {
      const { obj, x, y } = drag
      const cash = obj.drag === 'paper'
      const w = cash ? obj.w * 0.76 + 7 : 48,
        h = cash ? 40 : 50
      const a = obj.x + obj.w * 0.5 - (cash ? obj.w * 0.38 : 24) - 1
      const b = obj.y + obj.h * 0.5 - (cash ? 24 : 30)
      c.rect(a, b, w, h, '#22233d62')
      shadow(c, x - w * 0.5, y - h * 0.5, w, h)
      c.ctx.drawImage(
        g.base,
        round(a),
        round(b),
        round(w),
        round(h),
        round(x - w * 0.5),
        round(y - h * 0.5),
        round(w),
        round(h)
      )
      hand(c, x + w * 0.43, y + h * 0.33, 1)
    } else if (drag?.moved && drag.obj.drag) {
      const { obj, x, y } = drag
      const k = Math.min(1, 108 / obj.w, 96 / obj.h)
      const w = round(obj.w * k),
        h = round(obj.h * k)
      const ox = round(x - w * 0.56),
        oy = round(y - h * 0.58)
      const id = obj.drag ?? ''
      c.rect(obj.x, obj.y, obj.w, obj.h, '#2817294a')
      const label =
        id === 'folder'
          ? (g.call?.code ?? '')
          : id === 'receipt'
            ? '回单'
            : id.startsWith('box')
              ? (obj.label.split(' ').at(-2) ?? '')
              : id.startsWith('front')
                ? obj.label.split(' ')[1]
                : id === 'pencil'
                  ? ''
                  : obj.label.split(/[ ，]/)[0]
      if (id === 'pencil') {
        c.line(x, y, x + 51, y - 23, ink, 7)
        c.line(x + 4, y - 2, x + 50, y - 22, gold, 4)
        c.line(x + 37, y - 17, x + 50, y - 22, red, 4)
        hand(c, x + 19, y - 12, 1)
      } else {
        shadow(c, ox, oy, w, h)
        c.ctx.drawImage(g.base, round(obj.x), round(obj.y), round(obj.w), round(obj.h), ox, oy, w, h)
        const lw = Math.min(w - 2, 12 * label.length + 6)
        const yy = oy + h * (id === 'mobile' ? 0.84 : 0.59)
        c.rect(ox + (w - lw) / 2, yy - 8, lw, 16, rice)
        c.label(ox + w * 0.5, yy, label, Math.min(12, round((lw - 3) / label.length)), ink)
        hand(c, ox + w - 5, oy + h * 0.8, 1)
      }
    } else if (
      delta < 265 &&
      [
        'pay',
        'pin',
        'ticket',
        'transfer',
        'attach',
        'mark',
        'memory',
        'length',
        'pack',
        'give',
        'collect',
        'reverse',
        'form',
        'money',
        'paper',
        'drop',
        'add',
        'unwrap',
      ].includes(g.motion)
    ) {
      const phase = Math.sin((Math.PI * delta) / 265)
      const pt = g.aim || { x: 0.67, y: 0.75 }
      const xx = g.w * pt.x + round(13 * (1 - phase)),
        yy = g.h + 10 - (g.h * (1 - Math.max(0.44, pt.y)) + 7) * phase
      if (['mark', 'drop', 'add'].includes(g.motion) && (!g.p.kind || !O.numbered(g.p))) {
        c.line(xx - 9, yy + 7, xx + 39, yy - 17, ink, 6)
        c.line(xx - 6, yy + 5, xx + 38, yy - 16, gold, 4)
        c.line(xx + 29, yy - 12, xx + 38, yy - 16, red, 4)
      }
      if (['ticket', 'transfer', 'attach', 'pin', 'give', 'collect'].includes(g.motion)) {
        c.rect(xx - 47, yy - 48, 52, 54, paper)
        c.rect(xx - 43, yy - 45, 44, 4, red)
        c.rect(xx - 40, yy - 33, 36, 3, '#885454')
        c.rect(xx - 40, yy - 27, 20, 2, '#996655')
      }
      hand(c, xx, yy, 1)
    }
    if (delta < 208 && (['enter', 'ticket'].includes(g.motion) || (g.motion === 'door' && g.stage !== 'queue'))) {
      const n = round(g.w * 0.5 * (1 - delta / 208) ** 2)
      if (n > 2)
        for (let i = 0; i < 2; i++) {
          const x = i ? g.w - n : 0
          c.rect(x, 0, n, g.h, '#19313cec')
          c.rect(x + (i ? 0 : n - 4), 0, 4, g.h, sea)
          c.rect(x, round(g.h * 0.38), n, 13, '#91c5bb9c')
          c.rect(x, round(g.h * 0.44), n, 4, '#cb977ba1')
        }
    }
  }
  return Object.freeze({ draw, animate })
}
export type OutpatientArtApi = ReturnType<typeof createOutpatientArt>
