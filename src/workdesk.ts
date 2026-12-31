import { missedCall } from './freight-call.ts'
import { day as dayOf, minute, date, clock, hm } from './calendar.ts'
import type { WorldState } from './state'
import type { DispatchApi, DispatchUi, Trade } from './dispatch'
import type { TripEnergy } from './energy'
import { assertRule } from './rejection.ts'
type Bench = NonNullable<WorldState['bench']> & { feedback?: string; job: { name: string } }
interface State extends WorldState {
  badge?: boolean
  bench?: Bench
  vendor?: { shift?: { q?: { k?: string } } }
}
type Ui = DispatchUi & {
  act: (...parts: string[]) => string
  travel: (z: number) => string
  primary: (...parts: string[]) => string
  timeLeft: (n: number) => string
  feedback?: (key: string) => void
}
type Job = NonNullable<WorldState['job']> & {
  pro?: boolean
  open: number
  close: number
  cost: number
  desc: string
  delay: number
}
type Road = {
  via?: string
  min: number
  fee: number
  walk?: boolean
  bus?: boolean
  km: number
  energy?: TripEnergy
}
type Cost = { net: number; advance: number; road: Road; wait: number; minutes: number; payday: string }
type Trip = Cost & {
  pay: number
  local: boolean
  notice: string
  hiring: boolean
  locked: boolean
  upstairs: number
  shift: number
  stamp: string
  post: ReturnType<DispatchApi['published']>
  j: Trade & {
    review: { open: boolean }
    listing: { remaining: number; capacity: number }
    reason: string
    agency: number
    supplies: number
    bonusPay: number
    done: number
    extraTime: number
    inside?: boolean
    first: number
  }
}
type Delivery = Cost & { haul: Road; loaded: boolean; drive: number; load: number; gross: number }
type Venue = { id: string; zone: number; site: number; job?: string }
type Dependencies = {
  W: {
    zones: readonly (readonly [string, ...unknown[]])[]
    instrument(s: State, key: string): number
    level(s: State, key: string): number
    power(s: State): { usable: number }
    weather(s: State): { sky: string }
    orders(s: State): Job[]
  }
  Shangnanze: { streets: readonly (readonly string[])[] }
  Garage: { arrears(s: State): number }
  Trades: { all: readonly Trade[]; trip(s: State, z: number): Trip; freight(s: State, j: Job): Delivery }
  Dispatch: DispatchApi
  Admission: { card(info: unknown): string; freight(s: State, j: Job, mode: string): unknown }
  Exposure: { warning(s: State): string }
  Bench: { reviewing(bench?: Bench): boolean; notice(s: State): string }
  Blocks: { hubs: Record<number, { floors: { level: string }[] }> }
  Journey: { loaded?(s: State): string; freight(s: State): string }
  Academy: { plan(s: State): { name: string; pay: number }; view(s: State, ui: Ui): string }
  Vendor: { view(s: State, ui: Ui, role: string): string }
  Grocer: { channels(s: State): { id: string; name: string; hours: string; open: boolean; min: number }[] }
  Venues: { locations: Venue[]; hours(s: State, r: Venue): string }
  Habits: { bars: Record<number, string> }
  Commute?: { view(s: State, ui: Ui): string; counter(s: State, ui: Ui): string }
  htmlText(text: string): string
}

export function createWorkdesk(deps: Dependencies) {
  const street = (n: number) => deps.W.zones[n][0]
  const building = (j: Trade) => deps.Shangnanze.streets[j.zone][j.site]
  const two = (n: number) => String(n).padStart(2, '0')
  const yen = (n: number) => (n < 0 ? '−' : '') + '¥' + Math.abs(n)
  const join = (n: number, line: (i: number) => string) => Array.from({ length: n }, (_, i) => line(i)).join('')
  const rect = (x: number, y: number, w: number, h: number, c: string) =>
    '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + c + '"/>'
  const path = (d: string, c: string) => '<path fill="' + c + '" d="' + d + '"/>'
  const group = (x: number, y: number, html: string, css = '') =>
    '<g transform="translate(' + x + ' ' + y + ')" class="' + css + '">' + html + '</g>'
  const svg = (w: number, h: number, html: string, cls = '') =>
    '<svg class="wd-art ' +
    cls +
    '" aria-hidden="true" shape-rendering="crispEdges" viewBox="0 0 ' +
    w +
    ' ' +
    h +
    '">' +
    html +
    '</svg>'
  const ink = '#14212d',
    amber = '#ffbf63',
    signal = '#f08150',
    foam = '#ebebd5',
    teal = '#87deb7'
  const crate = (x: number, y: number, w: number, h: number) =>
    group(
      x,
      y,
      rect(0, 0, w, h, ink) +
        rect(1, 1, w - 2, h - 2, '#ad7048') +
        rect(1, 1, w - 4, h - 3, '#dda565') +
        rect(3, 1, 2, Math.ceil(h * 0.5), '#f8db99') +
        rect(w - 5, h - 4, 3, 2, foam)
    )
  function van(x: number, y: number, c: string) {
    return group(
      x,
      y,
      rect(0, 0, 19, 12, ink) +
        rect(1, 1, 17, 9, c) +
        rect(1, 2, 17, 1, foam) +
        rect(3, 5, 10, 2, '#6b98a7') +
        path('M19 3h6v2h2v3h2v4H19Z', ink) +
        path('M20 4h4v2h2v3h2v2h-8Z', signal) +
        rect(20, 5, 4, 3, '#385876') +
        rect(27, 9, 2, 1, '#fff594') +
        join(2, (i) => group(3 + 18 * i, 10, rect(0, 0, 5, 4, ink) + rect(1, 1, 3, 2, '#778d9e')))
    )
  }
  function person(x: number, y: number, c: string, flip = false) {
    return group(
      x,
      y,
      '<g' +
        (flip ? ' transform="translate(9 0) scale(-1 1)"' : '') +
        '>' +
        path('M2 0h5v1h1v5H7v2h2v6H7v4H4v-4H3v4H0V8h2V6H1V1h1Z', ink) +
        rect(4, 2, 4, 4, '#d69368') +
        rect(6, 3, 1, 1, ink) +
        rect(2, 1, 5, 1, c) +
        rect(7, 2, 2, 1, c) +
        rect(1, 7, 5, 6, c) +
        rect(1, 9, 5, 1, amber) +
        rect(6, 9, 2, 2, '#c57449') +
        rect(0, 13, 3, 3, '#385877') +
        rect(4, 13, 2, 3, '#52657b') +
        '</g>'
    )
  }
  function skyline(x: number, y: number, c: string, w = 228) {
    let blocks = ''
    for (let i = 0; i < w; i += 11) {
      const h = ((i * 37) % 15) + 6
      blocks += rect(i, 22 - h, 12, h, c) + rect(i + 2, 18 - h, 3, 4, c)
      if (i % 3 === 0) blocks += rect(i + 7, 15 - h, 1, 7, c)
      for (let j = 0; j < Math.floor(h / 5); j++) blocks += rect(i + 3, 24 - h + j * 4, 3, 1, '#d2c9a2')
    }
    return group(x, y, blocks)
  }
  function clocktower(c: string) {
    return (
      path('M1 29h2V11h2V7h2V4h3V0h1v4h3v3h2v4h2v18h2v3H1Z', c) +
      rect(0, 10, 21, 2, c) +
      rect(0, 21, 21, 2, c) +
      rect(7, 13, 7, 7, foam) +
      rect(6, 14, 9, 5, foam) +
      rect(10, 14, 1, 3, c) +
      rect(11, 16, 2, 1, c) +
      join(3, (i) => rect(5 + i * 4, 24, 2, 5, foam))
    )
  }
  function bazaar(s: State) {
    const late = minute(s) < 480 || minute(s) >= 1080
    const oak = '#8d5038',
      grain = '#cca271',
      black = '#251f28',
      light = late ? '#aeb498' : '#ffdda0'
    const wall =
      rect(0, 0, 224, 66, black) +
      rect(4, 5, 216, 59, '#4d3432') +
      join(7, (i) =>
        join(16, (k) => rect(k * 15 - (i % 2) * 8, i * 6 + 7, 14, 5, (i + k) % 4 ? '#6f4031' : '#784839'))
      ) +
      rect(84, 3, 54, 43, black) +
      rect(87, 5, 48, 39, late ? '#344766' : '#a2bdd2') +
      group(87, 11, skyline(0, 0, '#465769', 42)) +
      rect(87, 33, 48, 11, '#7892a2') +
      rect(87, 34, 48, 2, foam) +
      rect(87, 14, 48, 2, black) +
      rect(110, 6, 2, 34, black) +
      '<g class="wd-flurry">' +
      join(19, (i) => rect(89 + ((i * 17) % 44), 5 + ((i * 13) % 27), 1, 1, foam)) +
      '</g>'
    const shelf = (x: number, w: number) =>
      group(
        x,
        12,
        rect(0, 0, w, 36, black) +
          rect(3, 1, w - 6, 32, '#432e32') +
          join(
            2,
            (i) =>
              rect(1, 14 + i * 15, w - 2, 3, oak) +
              rect(2, 14 + i * 15, w - 3, 1, grain) +
              rect(4, 15 + i * 15, 6, 2, foam)
          )
      )
    const rack =
      shelf(5, 74) +
      shelf(143, 75) +
      rect(0, 48, 224, 18, '#422e2e') +
      join(6, (i) => rect(i * 39, 48, 38, 18, '#784333') + rect(i * 39 + 1, 48, 36, 13, '#8d533e')) +
      rect(0, 47, 224, 4, black) +
      rect(1, 47, 222, 2, grain) +
      rect(0, 53, 224, 2, oak)
    const coat = (x: number, c: string) =>
      group(
        x,
        12,
        path('M3 1h5v2h3v2h2v7h-3v1H1V6h1V3h1Z', black) +
          path('M4 2h3v2h3v2h1v5H9v1H2V6h1V4h1Z', c) +
          rect(5, 4, 1, 8, '#512c31') +
          rect(4, 5, 1, 1, amber)
      )
    const radio = (x: number, y: number, c: string) =>
      group(
        x,
        y,
        rect(3, 0, 12, 3, black) +
          rect(4, 1, 10, 1, grain) +
          rect(0, 2, 18, 10, black) +
          rect(1, 3, 16, 8, c) +
          join(4, (i) => rect(2 + i * 2, 4, 1, 6, black)) +
          rect(10, 4, 6, 2, light) +
          rect(11, 7, 2, 2, black) +
          rect(14, 7, 2, 2, black)
      )
    const pan = (x: number, y: number, c: string) =>
      group(
        x,
        y,
        rect(0, 0, 15, 2, black) +
          rect(2, 2, 12, 5, c) +
          rect(1, 2, 1, 4, ink) +
          rect(14, 1, 8, 2, black) +
          rect(3, 7, 11, 1, black) +
          rect(3, 2, 8, 1, light)
      )
    const stuff =
      join(5, (i) => coat(7 + i * 13, ['#c4875c', '#b1553a', '#427778', '#b5ab8e', '#4d617c'][i])) +
      crate(12, 31, 13, 10) +
      crate(26, 30, 13, 11) +
      radio(42, 29, '#669394') +
      crate(63, 30, 10, 11) +
      radio(147, 14, '#db875a') +
      radio(170, 14, '#ba7f52') +
      crate(191, 16, 16, 10) +
      pan(149, 33, '#b77848') +
      pan(173, 33, '#859aa8') +
      radio(195, 29, '#ad6b44') +
      rect(110, 35, 18, 12, black) +
      rect(112, 36, 14, 9, '#d9ae75') +
      rect(113, 37, 12, 6, ink) +
      rect(114, 38, 10, 3, teal) +
      person(97, 29, '#df9761') +
      person(81, 34, '#7ca5a1') +
      crate(131, 37, 15, 10) +
      pan(159, 39, '#888f8b') +
      crate(11, 45, 27, 19) +
      crate(45, 49, 19, 15) +
      crate(21, 36, 18, 10) +
      radio(175, 48, '#b35e45') +
      '<g class="wd-bargain">' +
      rect(90, 39, 6, 2, grain) +
      rect(92, 37, 6, 2, foam) +
      '</g>'
    const canopy =
      rect(0, 0, 224, 10, black) +
      join(
        28,
        (i) =>
          rect(i * 8, 0, 8, i % 2 ? 11 : 9, i % 2 ? '#a24c39' : '#ebcf98') +
          rect(i * 8, 6, 8, 2, i % 2 ? '#8d3a2b' : '#d7995e')
      ) +
      join(3, (i) =>
        group(
          26 + i * 81,
          7,
          rect(1, 0, 1, 7, black) +
            rect(-2, 6, 8, 3, black) +
            rect(-4, 8, 12, 2, oak) +
            rect(-2, 10, 8, 1, light) +
            '<g class="wd-gleam">' +
            rect(0, 10, 4, 2, amber) +
            rect(-5, 10, 14, 1, foam) +
            '</g>'
        )
      ) +
      rect(0, 63, 224, 3, black) +
      rect(74, 55, 49, 8, '#dcbb86') +
      join(8, (i) => rect(78 + i * 5, 57, 3, 1 + (i % 3), oak))
    return svg(224, 66, wall + rack + stuff + canopy + (late ? rect(0, 0, 224, 66, '#18244535') : ''), 'wd-depot')
  }
  function depot(s: State, kind = 'vendor') {
    if (kind === 'resale') return bazaar(s)
    const clock = minute(s)
    const late = clock < 420 || clock >= 1020
    const sky = late ? '#263859' : '#83a9b3'
    const main = '#356972',
      trim = '#d2e7d7',
      light = '#4db3a4'
    const frame =
      rect(0, 0, 224, 66, sky) +
      rect(0, 10, 224, 7, late ? '#404560' : '#9dbbc0') +
      rect(0, 17, 224, 13, late ? '#645164' : '#dbc5af') +
      rect(11, 5, 12, 10, late ? foam : '#ffe697') +
      rect(13, 4, 8, 12, late ? foam : '#ffe697') +
      skyline(0, 8, late ? '#39445b' : '#688596') +
      group(184, 0, clocktower('#30475b')) +
      path('M0 7h5v1h9v1h12v1h9V9h8V8h8V7h8V6h6v1h-5v1h-8v1h-8v1h-8v1H25v-1H13V9H4V8H0Z', ink) +
      rect(4, 4, 2, 45, ink) +
      rect(1, 5, 9, 1, ink)
    const platform =
      rect(0, 31, 224, 35, '#637887') +
      rect(0, 43, 224, 23, '#375063') +
      rect(0, 48, 224, 2, '#c2d2d1') +
      rect(0, 52, 224, 14, '#243c50') +
      join(9, (i) => rect(i * 27, 59, 13, 1, '#afa580')) +
      rect(25, 17, 145, 31, ink) +
      rect(28, 21, 139, 26, main) +
      rect(28, 24, 139, 2, '#803f39') +
      join(4, (i) =>
        group(
          31 + i * 34,
          26,
          rect(0, 0, 31, 19, ink) +
            rect(1, 1, 29, 16, '#273949') +
            join(5, (j) => rect(2 + j * 6, 1, 5, 5, (i + j) % 4 === 0 ? '#ae6a43' : amber)) +
            rect(2, 7, 27, 1, '#40707c') +
            rect(3, 10, 5, 5, i % 2 ? trim : '#c69759') +
            rect(10, 9, 16, 2, '#575857') +
            rect(19, 11, 6, 4, light)
        )
      ) +
      rect(22, 15, 151, 3, ink) +
      rect(23, 14, 149, 2, foam) +
      join(29, (i) => rect(25 + i * 5, 18, 5, i % 2 ? 6 : 5, i % 2 ? light : trim)) +
      rect(27, 46, 144, 3, ink) +
      rect(31, 46, 137, 1, '#f3d3a2') +
      rect(27, 42, 144, 3, '#8c573e') +
      rect(27, 42, 144, 1, '#e7bd8e') +
      join(9, (i) => rect(33 + i * 16, 44, 2, 4, '#6b3d36')) +
      join(3, (i) => rect(45 + i * 41, 20, 9, 1, amber)) +
      rect(176, 15, 2, 31, ink) +
      rect(174, 15, 6, 3, amber) +
      rect(176, 18, 2, 2, '#f8e7ab') +
      join(3, (i) => rect(196 + i * 8, 27, 7, 16, '#384a58')) +
      rect(195, 25, 25, 2, foam)
    const activity =
      person(58, 26, signal) +
      person(127, 26, teal, true) +
      person(148, 26, '#d89d4a') +
      crate(33, 35, 11, 7) +
      crate(46, 34, 10, 8) +
      crate(156, 36, 12, 6) +
      group(60, 30, '<g class="wd-sort">' + crate(12, 4, 12, 8) + crate(36, 6, 9, 6) + '</g>') +
      person(40, 35, '#bd7553') +
      person(137, 35, '#758cbd', true) +
      group(31, 47, '<g class="wd-walk">' + person(0, -11, '#8fa790') + crate(5, -4, 9, 7) + '</g>') +
      van(186, 35, trim) +
      crate(5, 42, 14, 10) +
      crate(10, 35, 11, 7) +
      crate(161, 44, 11, 8) +
      crate(172, 46, 8, 6) +
      '<g class="wd-lorry">' +
      van(61, 49, '#c7c8b2') +
      '</g>' +
      '<g class="wd-gleam">' +
      join(4, (i) => rect(37 + i * 34, 27, 12, 1, '#fffbd9')) +
      rect(208, 41, 2, 1, '#ffae4f') +
      '</g>'
    const flakes = deps.W.weather(s).sky.includes('雪')
    return svg(
      224,
      66,
      frame +
        platform +
        activity +
        (flakes
          ? '<g class="wd-flurry">' +
            join(76, (i) => rect((i * 37) % 224, ((i * 29) % 76) - 10, 1, 1, foam)) +
            '</g>'
          : ''),
      'wd-depot'
    )
  }
  function skylineInk() {
    const c = '#2e4645'
    return svg(
      130,
      32,
      skyline(0, 10, '#829084', 130) +
        group(92, 0, clocktower(c)) +
        path(
          'M0 29h130v3H0ZM14 29l8-24h2l8 24h-3L23 9l-6 20ZM6 5h55v2H6ZM22 0h2v6h-2ZM9 5l12-5h3l30 5h-5L23 1L12 5Z',
          c
        ) +
        rect(47, 5, 1, 11, c) +
        rect(41, 16, 13, 6, c) +
        rect(31, 23, 29, 3, c) +
        rect(58, 16, 10, 13, c) +
        rect(60, 17, 2, 3, foam) +
        path('M24 25h54l-5 5H28ZM80 29V13h4v16h2V9h3v20Z', c),
      'wd-print'
    )
  }
  const strip = (s: State, section: string, side: string) =>
    '<div class="wd-strip"><b>' + section + '</b><span>' + side + '</span><i aria-hidden="true"></i></div>'
  const pair = (title: string, value: string) =>
    '<div class="wd-pair"><span>' + title + '</span><b>' + value + '</b></div>'
  const ledger = (html: string, cls = '') => '<div class="wd-paper ' + cls + '">' + html + '</div>'
  const badge = (text: string, cls = '') => '<b class="wd-seal ' + cls + '">' + text + '</b>'
  const wrap = (role: string, body: string) => '<section class="wd wd-' + role + '">' + body + '</section>'
  const short = (n: number) =>
    Math.floor(n / 60) ? Math.floor(n / 60) + ' 时' + (n % 60 ? ' ' + (n % 60) + ' 分' : '') : n + ' 分'
  const payday = (d: number) => (d ? d + ' 天后' : '现结')
  const mark = (paid: number, number: number) =>
    '<div class="wd-punch" aria-hidden="true">' +
    join(number, (i) => '<i class="' + (i < paid ? 'filled' : '') + '"></i>') +
    '</div>'
  const goTrade = (z: number) => 'nav:trade:' + z
  const schedule = (j: Trade) => two(j.start) + '–' + two(j.finish) + ' 时'
  const levels = ['全城', '现结', '可赶到', '免工具']
  let sound: Ui['feedback']
  function filters() {
    return (
      '<div class="wd-controls" role="group" aria-label="招聘条件">' +
      levels
        .map((k, i) => '<button data-wd-filter="' + i + '" aria-pressed="' + (i === 0) + '">' + k + '</button>')
        .join('') +
      '</div>'
    )
  }
  if (typeof document !== 'undefined')
    document.addEventListener('click', (e) => {
      if (!(e.target instanceof Element)) return
      const btn = e.target.closest<HTMLElement>('[data-wd-filter]')
      if (!btn || btn.closest('[inert]') || btn.getAttribute('aria-pressed') === 'true') return
      const rack = btn.closest('.wd-jobs')
      const key = btn.dataset.wdFilter
      if (!rack || !key) return
      let n = 0
      for (const b of rack.querySelectorAll('[data-wd-filter]')) b.setAttribute('aria-pressed', String(b === btn))
      for (const row of rack.querySelectorAll<HTMLElement>('[data-wd-match]')) {
        row.hidden = key !== '0' && !row.dataset.wdMatch?.includes(key)
        if (!row.hidden) n++
      }
      const output = rack.querySelector('output')
      if (output) output.textContent = n ? '符合 ' + n + ' 处' : '没有符合的街区'
      sound?.('filter:jobs')
    })
  function jobs(s: State, ui: Ui) {
    sound = ui.feedback
    const shifts = deps.Trades.all
      .map((j) => {
        const z = j.zone
        const q = deps.Trades.trip(s, z)
        const trip = q.road.min
        const status = q.local ? '应计' : q.post?.stale ? '昨价' : q.post ? '约计' : '挂牌'
        const accessible = q.local && q.j.review.open
        const money = yen(q.pay)
        const label = (q.local ? '本区' : trip + ' 分') + ' · ' + street(z)
        const match = (j.delay ? '' : '1') + (!q.notice && q.hiring ? '2' : '') + (j.need === 'tool' ? '' : '3')
        const tags = (j.need ? j.requirement + ' · ' : '') + payday(j.delay)
        const flag = q.local
          ? accessible
            ? '可签到'
            : '到场核验'
          : q.post
            ? q.post.mark + ' · ' + q.post.label
            : '到场点名'
        const el = ui.act(
          goTrade(z),
          '<span class="wd-num">' +
            two(z + 1) +
            '</span><span class="wd-role"><small>' +
            label +
            '</small><b>' +
            j.name +
            '</b><small>' +
            schedule(j) +
            ' · ' +
            tags +
            '</small><small class="wd-stamp">' +
            (q.notice || flag) +
            '</small></span><span class="wd-wage"><small>' +
            status +
            '</small>' +
            money +
            '</span>',
          'wd-line' + (accessible ? ' wd-hire' : '') + (z === s.loc ? ' wd-local' : ''),
          'data-wd-match="' + match + '"'
        )
        return { z, trip, el }
      })
      .sort((a, b) => a.trip - b.trip || a.z - b.z)
    const mast =
      '<div class="wd-mast"><div><small>第 ' +
      dayOf(s) +
      ' 期　' +
      date(s.t).md +
      '</small><b>上南泽招工纸</b></div>' +
      skylineInk() +
      '</div>'
    const school = deps.Academy.plan(s)
    const shortcuts =
      '<div class="wd-fast">' +
      ui.act('nav:vendor', '接活台<small>平台短单</small>', 'wd-quick') +
      ui.act('nav:dispatch', '劳务窗口<small>代办与派遣</small>', 'wd-quick') +
      ui.act('nav:market', '比工钱<small>出工成本</small>', 'wd-quick') +
      '</div>'
    const night = ui.act(
      'nav:academy',
      '<b>夜班</b><span>' +
        school.name +
        '<small>20–22 时 · 高中部</small></span><strong>' +
        yen(school.pay) +
        '</strong>',
      'wd-night'
    )
    const shops = deps.Venues.locations
      .filter((r) => r.job)
      .map((r) =>
        ui.act(
          s.loc === r.zone ? 'nav:' + r.id : 'nav:area:' + r.zone,
          '<b>短工</b><span>' +
            deps.Shangnanze.streets[r.zone][r.site] +
            ' · ' +
            r.job +
            '<small>' +
            street(r.zone) +
            ' · ' +
            deps.Venues.hours(s, r) +
            '</small></span><strong>按件结</strong>',
          'wd-night'
        )
      )
      .join('')
    const bar = Object.entries(deps.Habits.bars)
      .map(([zone, name]) =>
        ui.act(
          +zone === s.loc ? 'nav:bar' : 'nav:area:' + zone,
          '<b>短工</b><span>' +
            name.split(' · ')[1] +
            '调酒<small>' +
            street(+zone) +
            ' · 18:00 起</small></span><strong>按杯结</strong>',
          'wd-night'
        )
      )
      .join('')
    const board =
      '<div class="wd-census">' +
      filters() +
      '<div class="wd-count"><output aria-live="polite">附近起排 · ' +
      shifts.length +
      ' 处</output><span>现场点名，不留位</span></div>' +
      shifts.map((r) => r.el).join('') +
      '</div>'
    return wrap(
      'jobs',
      (deps.Commute?.view(s, ui) || '') + ledger(mast + shortcuts + night + bar + shops + board, 'wd-news')
    )
  }
  function receive(s: State, ui: Ui, z: number, q: Trip) {
    if (q.local) return ''
    const offer = deps.Dispatch.phone(s, z)
    const header = q.post?.phone ? '再问一次' : '打给工头'
    if (offer.reason) {
      if (!deps.W.level(s, 'jobs')) return ui.row('app:jobs', '用跑一趟问工', '开通后可电话核实用工', '', 'phone')
      return ui.note(offer.reason)
    }
    return ui.row('dispatch:call:' + z, header, '只问这班还收不收人 · 不占位', offer.min + ' 分钟', 'phone')
  }
  const netLine = (q: Cost & { haul?: Road; goods?: number }, loaded = false) =>
    '<div class="wd-net">' +
    pair('预计净增', yen(q.net)) +
    pair(
      loaded ? '已垫 · 含出车' : '出发至开工需付',
      yen(loaded && q.haul && q.goods !== undefined ? q.haul.fee + q.goods : q.advance)
    ) +
    '</div>'
  const deductions = (s: State) => (s.l.debt || deps.Garage.arrears(s) ? '到账时另按约还款。' : '')
  function roadLine(q: Cost) {
    const r = q.road
    if (!r.min) return ''
    const source = r.walk ? '步行' : r.bus ? '公交' : '赶到现场'
    const fee = r.energy?.total ?? r.fee
    return (
      pair(source + ' ' + short(r.min), '路耗 ' + yen(fee)) +
      (r.energy?.add ? pair('含补给 ' + short(r.energy.delay), '临时补给 ' + yen(r.energy.purchase)) : '')
    )
  }
  const duties = [
    '在检验台逐筐复测螺帽，交回量规。',
    '冰台过秤，冻虾连筐搬上搬下。',
    '站在熨平机尾接布草，折好装车。',
    '挪模特、装灯箱，按图布置橱窗。',
    '核对失物袋，按件登记颜色和件数。',
    '坐调度台，逐车核对回单与去向。',
    '靠着船壳拓编号，纸样交到工棚。',
    '端盘走两厅，照席号上菜。',
    '旧刊拆线、补页，按期号装订。',
    '沿校车坡道铲雪，清出车轮走的两道。',
    '在转盘旁核行李条码，逐件翻签。',
    '登梯装展灯，逐台对焦。',
    '站在扶梯口核车票，带队换乘。',
    '粮仓收空袋，扛到磅房按捆交清。',
    '蹲在老楼门洞配砖，照花样补齐。',
    '逐层收票据，回柜台分抬头装袋。',
    '在客运场叫号，按候补单补座。',
    '沿编组线抄车号，回来对两份表。',
    '搬木样板，按船号清点舷窗。',
    '推书车走两栋楼，逐册登记借还。',
    '迎着灯一张张看幻灯片，按课目装盒。',
    '抬果筐、挑碰伤果，按级别重新装筐。',
    '在收货口抄温度表，核对箱号签回单。',
    '隔着门玻璃核字样，按正反面分包。',
  ]
  function trade(s: State, ui: Ui, z: number) {
    const q = deps.Trades.trip(s, z)
    const { j, local, post } = q
    const card = local ? deps.Admission.card(j.review) : ''
    const head = strip(s, '到岗登记', street(z) + ' · ' + two(z + 1))
    const office = deps.Blocks.hubs[z]?.floors[0]
    const price = q.locked ? '已签' : local ? '应计' : post?.stale ? '昨价' : post ? '约计' : '挂牌'
    const body =
      '<div class="wd-copy"><b>' +
      j.name +
      '</b><span>' +
      building(j) +
      (office ? ' · ' + office.level : '') +
      '</span></div>' +
      '<div class="wd-invoice"><small>' +
      schedule(j) +
      ' 登记</small><b>' +
      yen(q.pay) +
      '</b><span>' +
      price +
      '</span></div>'
    const notice = local
      ? ''
      : post
        ? post.label + ' · ' + (post.stale ? '隔夜旧报，今天还得问。' : post.reason || '工票和工装到场核。')
        : '工票、工价和余岗到场核。'
    const report = local
      ? '<span>工票余 ' +
        j.listing.remaining +
        ' / ' +
        j.listing.capacity +
        '</span>' +
        mark(j.listing.remaining, j.listing.capacity) +
        badge(q.locked ? '已签' : j.reason ? '待办' : '可签到', q.locked || !j.reason ? 'ok' : '')
      : '<span>' + q.stamp + '</span>' + badge(post?.stale ? '旧讯' : post?.phone ? '电话' : '待核')
    const status =
      '<div class="wd-stub">' +
      report +
      '</div>' +
      (notice ? '<p>' + notice + '</p>' : '') +
      (q.notice ? '<p class="wd-due">' + q.notice + '</p>' : '') +
      pair('资格', j.requirement) +
      (j.agency ? pair('已抵派遣费', '−¥' + j.agency) : '') +
      (j.need === 'tool' ? pair('每五班一套耗材', j.supplies ? '已扣 ¥' + j.supplies : '还有余量') : '') +
      (j.bonusPay ? pair('做过 ' + j.done + ' 班', '含熟手加价 ¥' + j.bonusPay) : '')
    const timetable =
      roadLine(q) +
      (q.wait ? pair('等开门', short(q.wait)) : '') +
      (q.upstairs ? pair('登记楼层', short(q.upstairs)) : '') +
      pair('常规班 ' + short(q.shift), '合计 ' + short(q.minutes)) +
      (j.extraTime ? pair('含前班等候', short(j.extraTime)) : '') +
      pair('预计到账', q.payday) +
      netLine(q) +
      '<p>按单程路耗估算，返工和返程另计。' +
      deductions(s) +
      '</p>'
    const form = ledger(head + body + status + timetable, 'wd-form')
    const note = ui.note(duties[z] + (local ? '返工扣件钱，做完再交班。' : '到场点名才认人。'))
    const pass =
      z === 10 && !s.badge && !j.inside && local
        ? ui.row('badge', '办场内临时证', '实操培训 · 55 分钟', '¥28')
        : ''
    const apply = s.shift
      ? ui.primary('nav:shift', '回到当班')
      : !local
        ? receive(s, ui, z, q) + ui.travel(z)
        : j.reason
          ? pass
          : ui.primary('clockin:' + z, '签到 · 前半班 ' + ui.timeLeft(j.first))
    return wrap(
      'trade',
      form +
        card +
        apply +
        note +
        ui.row('nav:dispatch', '劳务窗口', '工牌、退件和派工联') +
        ui.row('nav:jobs', '别处的招工纸', '全城 ' + (deps.Trades.all.length + 1) + ' 个岗位')
    )
  }
  function truck(j: Job) {
    const interior = join(j.count, (i) => crate(7 + i * 12, 9, 11, 11))
    return svg(
      72,
      28,
      rect(0, 24, 72, 1, '#8f9b86') +
        rect(2, 3, 44, 18, ink) +
        rect(3, 4, 42, 16, '#7b9989') +
        rect(4, 5, 40, 15, '#bfceb5') +
        interior +
        path('M46 8V3h10v3h3v3h2v3h6v9H46Z', ink) +
        path('M47 4h8v3h3v3h2v3h6v6H47Z', signal) +
        rect(49, 6, 6, 6, ink) +
        rect(55, 9, 2, 3, ink) +
        rect(63, 14, 3, 2, amber) +
        rect(2, 19, 64, 2, ink) +
        join(3, (i) =>
          group([9, 29, 52][i], 18, rect(0, 1, 8, 5, ink) + rect(1, 0, 6, 7, ink) + rect(2, 2, 4, 3, '#a9b4a0'))
        ),
      'wd-van'
    )
  }
  function job(s: State, ui: Ui, j: Job, reserved: boolean, remote: string) {
    if (!j) return ui.note('本班已结束。')
    const { note, row, primary, timeLeft } = ui
    if (
      !reserved &&
      (remote === 'remote' || j.pro || j.from !== s.loc) &&
      deps.W.instrument(s, 'jobs') < (j.pro ? 2 : 1)
    )
      return note('招工单要在开通的跑一趟里查看。') + row('app:jobs', '查看套餐')
    const q = deps.Trades.freight(s, j)
    const { loaded, haul: road } = q
    const haul = timeLeft(q.drive)
    const advice = deps.Exposure.warning(s)
    const ready = loaded ? '已装车' : reserved ? '已留单' : j.pro ? '专线' : '待留单'
    const stamp = loaded ? '剩余 ' + haul : hm(j.close * 60) + ' 前到场'
    const stage = loaded && j.count ? deps.Journey.loaded?.(s) || '' : ''
    const fields = j.count
      ? '<div class="wd-route"><b>' +
        street(j.from) +
        '</b>' +
        truck(j) +
        '<b>' +
        street(j.to) +
        '</b></div>' +
        pair('经由', road.via || '本区') +
        pair(j.count + ' 笼 · ' + (loaded ? '已装车' : '装 ' + q.load + ' 分'), '卸 ' + 12 * j.count + ' 分') +
        roadLine(q) +
        (road.energy
          ? pair(
              road.km + ' 公里 · ' + road.energy.usage + ' ' + road.energy.unit,
              '路耗约 ¥' + road.energy.total
            )
          : '') +
        (road.fee
          ? pair(
              (loaded ? '已付' : '出车时付') + (road.energy?.delay ? ' · 补给 ' + short(road.energy.delay) : ''),
              yen(road.fee)
            )
          : '')
      : ''
    const ticket =
      strip(s, j.count ? '货运联' : '现场理货', date(s.t).md + ' · ' + two(j.from + 1)) +
      '<div class="wd-copy"><b>' +
      j.name +
      '</b>' +
      badge(loaded && !j.count ? '已登记' : ready, reserved ? 'ok' : '') +
      '</div>' +
      pair(stamp, loaded ? '交到收货处' : hm(j.open * 60) + ' 起') +
      fields +
      (q.wait ? pair('等登记', short(q.wait)) : '') +
      (!loaded ? pair('含赶路、等候和开工', timeLeft(q.minutes)) : '') +
      (s.loc === j.from ? pair('工票', deps.Dispatch.explain(deps.Dispatch.freight(s, j))) : '') +
      '<div class="wd-settlement">' +
      pair('应结', yen(q.gross)) +
      pair('预计到账', q.payday) +
      (j.cost ? pair(loaded ? '已垫货款' : '需垫货款', '−' + yen(j.cost)) : '') +
      (j.count ? netLine({ ...q, goods: j.cost }, loaded) : '') +
      '</div><p>' +
      j.desc +
      deductions(s) +
      '</p>'
    const checks = loaded
      ? ''
      : s.loc === j.from
        ? deps.Admission.card(deps.Admission.freight(s, j, reserved ? 'load' : 'reserve'))
        : note('工票和车厢到场核。')
    const missed = reserved && missedCall(s, deps.W.power(s).usable)
    const phone = missed
      ? note('未接来电 · ' + clock(missed.time) + '　' + deps.htmlText(missed.name)) +
        primary('replyJob', '给货主回电 · 2 分钟')
      : ''
    const options = !reserved
      ? s.job
        ? row('nav:job', '已有运单', s.job.name)
        : primary('reserve:' + j.id.replaceAll(':', '-') + ':' + remote, '留单')
      : loaded
        ? primary('deliver', j.count ? '出发 · ' + haul : '开工 · ' + haul)
        : (s.loc === j.from
            ? missed
              ? ''
              : j.count
                ? primary('nav:dock', '到装货台 · 看货验厢')
                : primary('load', '到场登记')
            : row('nav:area:' + j.from, '前往' + street(j.from), stamp, '', 'pin')) +
          (j.count ? row('nav:cargo', '查看货厢', '', '', 'truck') : '') +
          row('cancel', '退单', '免费')
    return wrap(
      'job',
      (loaded ? note(deps.Bench.notice(s)) : '') +
        stage +
        (advice ? row('nav:care', '补给与休息', advice, '', 'cup') : '') +
        phone +
        ledger(ticket, 'wd-manifest') +
        checks +
        options
    )
  }
  function board(s: State, ui: Ui, n: number, freight = false) {
    if (s.loc !== n) return ui.note('现场工单要到窗口看。')
    const list = deps.W.orders(s).filter((j) => !j.pro && j.from === n && (!freight || j.count))
    const batch = deps.Dispatch.batch(s, n, freight ? 'drive' : 'local')
    const slots = list
      .map((j) => {
        const q = deps.Trades.freight(s, j)
        return ui.act(
          'nav:order:' + j.id.replaceAll(':', '-') + ':local',
          '<span class="wd-cage">' +
            (j.count ? j.count + ' 笼' : '现场') +
            '</span><span><b>' +
            j.name +
            '</b><small>' +
            (j.count ? street(j.to) + ' · ' : '') +
            two(j.open) +
            '–' +
            two(j.close) +
            ' 时</small></span><strong>约 ' +
            yen(q.net) +
            '<small>' +
            payday(j.delay) +
            '</small></strong>',
          'wd-order'
        )
      })
      .join('')
    const slip = s.job
      ? ui.row('nav:job', s.job.name, '查看手上的运单', '', 'box')
      : slots || ui.note(batch.notice || '今天的班都收了。')
    return wrap(
      'board',
      strip(s, freight ? '货运登记' : '今日工单', street(n) + ' · 预计净增') +
        '<div class="wd-slots">' +
        slip +
        '</div>' +
        (s.job
          ? ''
          : ui.row(
              'nav:dispatch',
              deps.Dispatch.desk(s)?.[0] || '劳务窗口',
              batch.notice || deps.Dispatch.explain(batch),
              '',
              'list'
            ))
    )
  }
  function dispatch(s: State, ui: Ui) {
    const desk = deps.Dispatch.desk(s)
    const pins = '<div class="wd-clamps" aria-hidden="true"><i></i><i></i></div>'
    const content = deps.Dispatch.view(s, ui)
    return wrap(
      'dispatch',
      ledger(pins + (desk ? '' : strip(s, '工牌代办', street(s.loc))) + content, 'wd-directory')
    )
  }
  const clip = () =>
    svg(
      91,
      16,
      path('M0 7H4V4H28V2H31V0H60V2H63V4H87V7H91V16H0Z', '#102030') +
        rect(2, 7, 87, 7, '#495969') +
        rect(4, 5, 83, 6, '#9daaa5') +
        rect(31, 2, 29, 6, '#909d99') +
        rect(33, 2, 25, 1, '#f5ecd0') +
        rect(5, 6, 81, 1, '#eee7cc') +
        rect(5, 10, 81, 2, '#637486') +
        rect(8, 12, 75, 1, '#303e4f') +
        rect(40, 4, 11, 2, '#3c5064') +
        [7, 79]
          .map((x) => rect(x, 7, 5, 4, ink) + rect(x + 1, 7, 3, 3, '#d9dccb') + rect(x + 1, 8, 3, 1, '#697989'))
          .join(''),
      'wd-clamp'
    )
  function handoff(s: State, work: string, log: string, warning: string) {
    const b = s.bench,
      j = s.job
    assertRule(b && j)
    return (
      '<section class="wd-haul" data-leg="' +
      b.step +
      '">' +
      '<div class="wd-fascia"><b>' +
      deps.htmlText(b.job.name) +
      '</b><span>' +
      street(j.from) +
      '　→　' +
      street(j.to) +
      '</span><time>' +
      clock(s.t) +
      '</time></div>' +
      '<div class="wd-trip"><div class="wd-clipboard">' +
      clip() +
      '<div class="wd-next" role="status"><b>' +
      (warning ? '先歇一歇' : '等你交接') +
      '</b><span>第 ' +
      (b.step + 1) +
      ' 段 · 共 ' +
      b.segments +
      ' 段</span></div>' +
      work +
      (b.feedback ? '<p class="wd-result">' + deps.htmlText(b.feedback) + '</p>' : '') +
      '</div><div class="wd-windscreen">' +
      deps.Journey.freight(s) +
      '<div class="wd-freight-tag"><span>' +
      date(s.t).md +
      '</span><b>' +
      street(j.to) +
      '　' +
      j.count +
      ' 笼</b>' +
      mark(b.step + 1, b.segments) +
      '</div>' +
      '</div></div><div class="wd-haul-log">' +
      log +
      '</div></section>'
    )
  }
  function shift(s: State, ui: Ui, content: string) {
    const bench = s.bench
    const stage = bench ? bench.step + 1 : 0
    const n = bench ? bench.segments : 2
    return wrap(
      'shift',
      '<div class="wd-strap">' +
        strip(s, bench ? '出工凭证' : '交接班', date(s.t).md) +
        (deps.Bench.reviewing(bench) ? '' : mark(stage, n)) +
        '</div>' +
        content
    )
  }
  const academy = (s: State, ui: Ui) => wrap('academy', deps.Academy.view(s, ui))
  function vendor(s: State, ui: Ui, role: string) {
    const current = s.vendor?.shift?.q?.k || role
    const owner = current && ['courier', 'taxi', 'noodles', 'freight'].includes(current)
    const menu = deps.Vendor.view(s, ui, role)
    if (owner) return wrap('service', '<div class="wd-service-' + current + '">' + menu + '</div>')
    return wrap(
      'vendor',
      (deps.Commute?.counter(s, ui) || '') + '<div class="wd-terminal">' + depot(s) + menu + '</div>'
    )
  }
  function markets(s: State, ui: Ui) {
    const rack = deps.Grocer.channels(s).filter((v) => v.id !== 'online')
    const title: Record<string, string> = { shop: '小卖部', market: '菜　市', mart: '大卖场' }
    const signs = rack
      .map((c) =>
        ui.act(
          'nav:aisle:' + c.id,
          '<b>' +
            title[c.id] +
            '</b><span>' +
            c.name +
            '<small>' +
            c.hours +
            '</small></span><em>' +
            (c.open ? c.min + ' 分' : '打烊') +
            '</em>',
          'wd-store wd-store-' + c.id + (c.open ? '' : ' closed')
        )
      )
      .join('')
    return wrap('markets', strip(s, '街坊采买', street(s.loc)) + signs)
  }
  const resaleLink = (s: State, ui: Ui) =>
    ui.act(
      'nav:resale',
      '<span><b>旧货市场</b><small>约见 · 验货 · 寄卖</small></span><strong>' + street(s.loc) + ' ›</strong>',
      'wd-secondhand'
    )
  return Object.freeze({
    jobs,
    trade,
    shift,
    handoff,
    dispatch,
    academy,
    vendor,
    markets,
    resaleLink,
    job,
    board,
    depot,
  })
}
export type WorkdeskApi = ReturnType<typeof createWorkdesk>
