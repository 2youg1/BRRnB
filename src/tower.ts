import type { WorldState as State } from './state'
import { minute } from './calendar.ts'
import type { BlocksApi } from './blocks'
import { closest } from './room-elements.ts'
type Passage = {
  z: number
  id: number
  seed: State['seed']
  from: number
  mode: 'entry' | 'stairs' | 'goods' | 'lift'
  at: number
}
type Floor = ReturnType<BlocksApi['plan']>
type Dependencies = {
  Blocks: BlocksApi
  W: {
    zones: readonly (readonly [string, ...unknown[]])[]
    temperature(s: State): number
    daylight(s: State): boolean
    forecast(s: State): { sky: string }
    winter(s: State, z: number): { stage: string }
  }
}

export function createTowerArt(deps: Dependencies) {
  const ink = '#0b172a',
    deep = '#192842',
    steel = '#637e92',
    pale = '#aac3ce',
    snow = '#deebed',
    wood = '#97614d',
    gold = '#ffbc63',
    light = '#ffe8b0',
    aqua = '#77e0cd',
    red = '#ec775b'
  const themes: Record<number, string[]> = {
    1: ['#316471', '#65949c', '#abe5dc', '#ef9847'],
    3: ['#653f5e', '#ab7284', '#ffbfad', '#68c3df'],
    4: ['#284268', '#5d83a4', '#aadbed', '#d67b3f'],
    5: ['#60463c', '#916454', '#ebb580', '#a8c8d1'],
    7: ['#633442', '#996252', '#e3b178', '#7dd8ba'],
    8: ['#37494e', '#667561', '#e0c78b', '#f29551'],
    10: ['#225a7b', '#4e87aa', '#99deed', '#e8984a'],
    11: ['#47386e', '#7e729c', '#b994e7', '#f0b44b'],
  }
  const r = (x: number, y: number, w: number, h: number, c: string) =>
    '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + c + '"/>'
  const p = (d: string, c: string) => '<path fill="' + c + '" d="' + d + '"/>'
  const g = (x: number, y: number, body: string, cls = '') =>
    '<g transform="translate(' + x + ' ' + y + ')"' + (cls ? ' class="' + cls + '"' : '') + '>' + body + '</g>'
  const wrap = (cls: string, body: string, style = '') =>
    '<g class="' + cls + '"' + (style ? ' style="' + style + '"' : '') + '>' + body + '</g>'
  const repeat = (n: number, f: (i: number) => string) => Array.from({ length: n }, (_, i) => f(i)).join('')
  const clockY = (id: number) => 20 + (4 - id) * 44
  const entry = (z: number) => deps.Blocks.hubs[z].floors.findIndex((f) => f.level === '1F')
  let passage: Passage | null = null

  function depart(s: State, id: number, method: string) {
    const z = s.loc,
      now = deps.Blocks.here(s, z),
      plan = deps.Blocks.plan(s, z, id, method === 'stairs')
    if (plan.reason || !plan.travel) {
      passage = null
      return
    }
    const token: Passage = {
      z,
      id,
      seed: s.seed,
      from: now,
      mode: plan.travel === 2 ? 'entry' : method === 'stairs' ? 'stairs' : plan.service ? 'goods' : 'lift',
      at: s.t + plan.travel * 60,
    }
    passage = token
    queueMicrotask(() => {
      if (passage === token) passage = null
    })
  }

  function person(n: number, hero = false) {
    const coat = hero ? gold : ['#86ade2', '#ba735f', '#a77091', '#7baf95', '#e5ad77', '#ac9fcd'][n % 6]
    const face = ['#f7c39b', '#ce986f', '#dfad88', '#ffce9f'][n % 4]
    const boot = (x: number) => g(x, -5, r(0, 0, 3, 5, ink) + r(0, 4, 4, 1, steel), 'ta-boot')
    return (
      r(-6, 0, 13, 1, ink) +
      boot(-3) +
      boot(1) +
      r(-5, -13, 10, 9, ink) +
      r(-4, -12, 8, 7, coat) +
      r(-4, -7, 8, 1, hero ? '#be6937' : deep) +
      r(-3, -20, 7, 8, ink) +
      r(-4, -18, 9, 4, ink) +
      r(-2, -18, 6, 5, face) +
      r(2, -16, 1, 1, ink) +
      r(-4, -20, 7, 3, deep) +
      r(-3, -21, 5, 1, hero ? aqua : steel) +
      r(-5, -18, 10, 1, hero ? '#528ec1' : ink) +
      r(-4, -13, 8, 2, hero ? '#27619f' : light) +
      r(-4, -12, 2, 5, hero ? '#3879ae' : wood) +
      r(-1, -6, 2, 2, face) +
      (hero ? r(-6, -11, 3, 6, '#3b5884') + r(-5, -10, 2, 1, pale) + p('M-4 -26h9l-4 4z', aqua) : '')
    )
  }

  const table = (x: number, y: number, w: number) =>
    g(x, y, r(1, 1, 2, 10, deep) + r(w - 3, 1, 2, 10, deep) + r(0, 0, w, 3, wood) + r(0, 0, w, 1, light))
  const crate = (x: number, y: number, c: string = wood) =>
    g(x, y, r(0, 0, 15, 9, ink) + r(1, 1, 13, 7, c) + r(6, 1, 3, 7, '#ddae79') + r(1, 4, 13, 1, deep))
  const plant = (x: number) =>
    g(
      x,
      21,
      r(-4, 9, 8, 7, wood) +
        r(-5, 9, 10, 2, '#d5a078') +
        r(-1, -2, 2, 11, '#528e76') +
        r(-6, 1, 5, 5, '#80a578') +
        r(1, -1, 6, 4, '#75b38e') +
        r(-3, -5, 4, 4, '#add19f')
    )
  const paper = (x: number, y: number) =>
    g(x, y, r(0, 0, 8, 7, snow) + r(1, 1, 4, 1, red) + r(1, 3, 6, 1, steel) + r(1, 5, 4, 1, steel))
  const steam = (x: number, y: number) =>
    g(
      x,
      y,
      wrap('ta-vapor', r(0, 0, 2, 4, '#fff7df99') + r(2, -2, 2, 2, '#fff7df66') + r(6, 1, 1, 4, '#fff7dfbb'))
    )
  const bulb = (x: number, length: number) =>
    g(
      x,
      2,
      r(0, 0, 1, length, ink) +
        r(-4, length, 9, 2, wood) +
        r(-3, length + 2, 7, 2, light) +
        g(0, length + 4, p('M-3 0h7l10 24h-26z', '#fff2b128'), 'ta-glow')
    )
  const shelf = (x: number, y: number, col: string) =>
    g(
      x,
      y,
      r(0, 0, 29, 23, wood) +
        repeat(3, (k) =>
          g(
            1,
            1 + k * 7,
            r(0, 0, 27, 6, deep) +
              repeat(9, (i) =>
                r(1 + i * 3, (k + i) % 2, 2, 6 - ((k + i) % 2), [pale, col, '#aa6857', '#e2b273'][(i + k) % 4])
              )
          )
        )
    )
  const sign = (x: number, y: number, w: number) =>
    g(
      x,
      y,
      r(-1, -1, w + 2, 9, ink) +
        r(0, 0, w, 7, deep) +
        repeat(Math.floor(w / 5), (i) => r(i * 5 + 1, 2, 3, 3, i % 3 ? gold : aqua))
    )
  const baggage = (x: number, y: number, color: string) =>
    g(
      x,
      y,
      r(2, -4, 5, 6, deep) +
        r(3, -3, 3, 5, pale) +
        r(0, 0, 9, 10, ink) +
        r(1, 1, 7, 8, color) +
        r(2, 2, 1, 6, light) +
        r(1, 10, 2, 1, ink) +
        r(6, 10, 2, 1, ink)
    )
  const desk = (x: number, y: number) =>
    g(
      x,
      y,
      r(0, 0, 17, 10, ink) +
        r(1, 1, 15, 8, '#7bcdda') +
        r(2, 2, 8, 1, deep) +
        r(2, 4, 11, 1, steel) +
        r(6, 10, 4, 2, deep) +
        r(3, 12, 10, 1, ink)
    )
  const meal = (x: number, y: number) =>
    g(x, y, r(0, 0, 11, 2, snow) + r(1, 2, 9, 3, pale) + r(2, -1, 7, 1, '#e3a441') + steam(2, -7))
  const timeBoard = (x: number) =>
    g(
      x,
      6,
      r(0, 0, 47, 12, ink) +
        repeat(3, (k) => repeat(6, (j) => r(2 + j * 7, 1 + k * 4, 5, 2, j === 5 ? red : k % 2 ? gold : aqua)))
    )
  const couch = (x: number, c: string) =>
    g(
      x,
      25,
      r(-1, 0, 38, 11, deep) +
        r(0, 0, 36, 8, c) +
        r(0, 7, 36, 2, pale) +
        repeat(3, (i) => r(i * 12, 1, 1, 6, steel)) +
        r(2, 10, 3, 3, ink) +
        r(30, 10, 3, 3, ink)
    )

  function room(z: number, f: Floor, open: boolean) {
    const [, tone, accent, trim] = themes[z]
    const id = f.id
    let art = ''
    if (f.kind === 'job') {
      art += r(192, 6, 55, 28, deep) + r(195, 7, 49, 26, ink) + repeat(6, (j) => r(195, 7 + j * 3, 49, 2, steel))
      art += repeat(11, (i) => r(194 + i * 5, 25, 3, 2, i % 2 ? ink : gold))
      art +=
        z === 8
          ? shelf(249, 13, trim) + crate(216, 28)
          : crate(220, 27) + crate(234, 27, tone) + crate(228, 18, trim)
      if (z === 1)
        art +=
          table(253, 26, 35) +
          repeat(3, (i) =>
            g(254 + i * 11, 22, r(0, 0, 9, 4, '#c9eef2') + r(0, 2, 6, 1, '#4285a0') + r(7, -1, 2, 5, pale))
          )
      else if (z === 7)
        art +=
          table(250, 26, 43) +
          repeat(4, (i) => r(252 + i * 9, 24, 8, 2, snow) + r(254 + i * 9, 22, 4, 2, '#ffae6b')) +
          steam(257, 15)
      else if (z !== 8) art += sign(267, 8, 24) + paper(276, 18) + baggage(263, 26, trim) + crate(280, 28, accent)
      art += bulb(215, 3)
    } else if (f.kind === 'bench') {
      art += couch(206, tone) + couch(249, tone)
      if (z === 8) art += shelf(269, 14, trim) + paper(223, 10)
      else if ([4, 10].includes(z)) art += timeBoard(226) + baggage(239, 27, trim) + baggage(278, 27, red)
      else if (z === 5) art += paper(238, 10) + paper(245, 12) + desk(269, 12)
      else if (z === 1) art += sign(220, 9, 35) + crate(253, 28, trim)
      else art += plant(252) + bulb(217, 4) + bulb(274, 5)
    } else if (f.food) {
      art +=
        r(209, 8, 45, 17, wood) +
        r(210, 9, 43, 15, '#703d34') +
        repeat(5, (k) => r(211 + k * 8, 10, 5, 7, k % 2 ? light : accent)) +
        r(205, 21, 50, 16, tone) +
        r(204, 20, 53, 3, accent)
      art += meal(211, 15) + table(253, 27, 38) + meal(269, 22) + meal(256, 22) + bulb(272, 3)
      if (z === 5) art += r(232, 13, 12, 7, steel) + steam(233, 8)
      if (z === 11) art += r(202, 23, 50, 10, trim) + r(207, 32, 6, 6, ink) + r(244, 32, 6, 6, ink)
    } else if (f.kind === 'dry') {
      art +=
        r(205, 10, 83, 2, ink) +
        repeat(5, (i) =>
          g(
            207 + i * 16,
            10,
            r(0, 1, 14, 22, i % 2 ? trim : accent) +
              r(3, 1, 2, 22, tone) +
              r(0, 20, 14, 1, pale) +
              r(11, 0, 2, 4, wood)
          )
        )
      art += z === 5 ? steam(251, 32) + r(203, 35, 90, 2, '#b98b57') : crate(275, 29)
    } else if (f.kind === 'desk') {
      art += table(205, 27, 70) + desk(222, 14) + paper(260, 20)
      art +=
        z === 10
          ? repeat(3, (i) =>
              g(
                219 + i * 23,
                10,
                r(0, 0, 21, 26, deep) +
                  r(1, 1, 19, 16, tone) +
                  r(1, 18, 19, 5, pale) +
                  r(1, 18, 6, 2, snow) +
                  r(16, 3, 2, 2, aqua)
              )
            )
          : z === 8
            ? shelf(267, 13, trim) + bulb(235, 3)
            : z === 7
              ? meal(254, 22) + plant(289)
              : desk(263, 14)
    } else if (z === 8) {
      art += shelf(208, 13, trim) + shelf(240, 13, tone) + table(258, 27, 35) + paper(269, 20) + bulb(266, 4)
    } else if (z === 4) {
      art += timeBoard(210) + timeBoard(256) + baggage(265, 26, trim)
    } else {
      art += r(197, 27, 100, 2, steel) + repeat(9, (j) => r(201 + j * 12, 28, 1, 9, pale)) + plant(215)
      art +=
        z === 3
          ? plant(260) + bulb(254, 4)
          : z === 11
            ? sign(252, 10, 31)
            : r(260, 16, 3, 20, deep) + r(254, 13, 16, 5, tone) + r(254, 13, 3, 5, aqua)
    }
    if (!open)
      return (
        art +
        r(171, 3, 134, 35, '#0e1c36a5') +
        r(177, 5, 16, 3, red) +
        repeat(7, (i) => r(177, 8 + 4 * i, 16, 2, '#637181'))
      )
    const staff = (f.kind === 'staff' && !f.access) || f.gate?.blocked
    if (f.gate.publicDesk) {
      const busy = 4 - (f.seats ?? 0)
      art += repeat(4, (i) => {
        const chair = r(-7, -9, 10, 8, ink) + r(-6, -8, 8, 6, tone) + r(-6, -1, 2, 2, ink) + r(3, -1, 2, 2, ink)
        const reader = i < busy ? g(0, -2, wrap('ta-wait', person(i + z + id))) : ''
        const book = i < busy ? r(-2, -11, 9, 2, snow) + r(2, -11, 1, 2, steel) : ''
        return g(
          211 + i * 20,
          36,
          chair + reader + table(-9, -10, 19) + book + r(5, -9, 3, 2, i < busy ? red : aqua)
        )
      })
    } else if (!staff) {
      const visitors = f.peak ? 3 : 1 + ((z + f.id) % 2)
      art += repeat(visitors, (i) =>
        g(229 + i * 23, 37, wrap(i === 0 ? 'ta-guest' : 'ta-wait', person(i + z + id)))
      )
    }
    art += r(177, 29, 4, 9, ink) + r(186, 29, 4, 9, ink) + r(177, 27, 4, 2, staff ? red : aqua)
    if (staff) art += r(180, 30, 9, 2, red) + r(180, 22, 8, 5, ink) + r(182, 20, 4, 2, light)
    return art
  }

  function steps() {
    const flight = repeat(6, (i) => r(i * 5, -4 * i, 6, 2, pale) + r(i * 5, -4 * i + 2, 5, 3, deep))
    return (
      g(104, 0, flight) +
      g(134, -22, '<g transform="scale(-1 1)">' + flight + '</g>') +
      r(101, -23, 39, 2, steel) +
      r(102, -20, 3, 20, steel) +
      r(138, -42, 2, 19, steel)
    )
  }

  function skyline(z: number, s: State, ground: number) {
    const evening = !deps.W.daylight(s),
      rain = deps.W.forecast(s).sky === '冻雨'
    const flakes = rain || deps.W.forecast(s).sky === '小雪' || deps.W.winter(s, z).stage === 'lock'
    const sky = evening ? '#132740' : flakes ? '#50749b' : '#568cb2'
    let art = r(0, 0, 352, 246, sky) + r(0, 42, 352, 206, evening ? '#293957' : '#8fb5c9')
    art += repeat(16, (i) => {
      const x = 165 + i * 12,
        y = 23 + ((i * 73 + z * 7) % 45)
      return g(
        x,
        y,
        r(0, 0, 12, 188, i % 2 ? '#304c6d' : '#3a5774') +
          r(0, -1, 13, 2, snow) +
          repeat(17, (j) => r(2 + (j % 2) * 5, j * 5 + 4, 4, 2, (i + j) % 4 ? steel : evening ? light : gold))
      )
    })
    if ([1, 7, 11].includes(z)) {
      art +=
        r(210, ground - 66, 145, 69, '#376585') +
        repeat(47, (i) =>
          r(209 + ((i * 83) % 138), ground - 60 + ((i * 37) % 62), 8, 1, i % 3 ? '#5d84a8' : pale)
        )
      art += g(
        329,
        ground - 45,
        r(-3, -27, 7, 27, snow) +
          r(-3, -25, 7, 6, red) +
          r(-3, -12, 7, 6, red) +
          r(-5, -30, 11, 5, ink) +
          r(-3, -29, 7, 3, light) +
          p('M-6 -30l6 -6 7 6z', red)
      )
    }
    if (z === 4)
      art +=
        r(278, ground - 64, 74, 4, deep) +
        g(
          295,
          ground - 77,
          wrap(
            'ta-rail',
            r(0, 0, 60, 13, pale) + r(0, 9, 60, 2, red) + repeat(7, (i) => r(4 + 8 * i, 2, 5, 4, deep))
          )
        )
    if (z === 10) art += g(289, 26, wrap('ta-plane', p('M0 3h13l-9 -5h7l11 5h9v3h-10l-9 6h-6l8 -6h-12z', snow)))
    art +=
      r(0, ground, 352, 246 - ground, deep) +
      r(0, ground - 2, 352, 2, pale) +
      r(333, ground - 32, 2, 32, ink) +
      r(332, ground - 33, 9, 1, ink) +
      r(337, ground - 32, 5, 2, light)
    art +=
      r(0, 13, 300, 5, ink) +
      r(12, 11, 272, 3, snow) +
      r(209, 5, 20, 6, steel) +
      r(240, 1, 2, 11, ink) +
      r(238, 0, 6, 2, red)
    if (flakes)
      art += repeat(44, (i) =>
        g(
          302 + ((i * 13) % 51),
          ((i * 47) % ground) - 14,
          wrap(
            'ta-weather',
            r(0, 0, i % 4 ? 1 : 2, rain ? 5 : 2, snow),
            'animation-delay:-' + (i % 9) * 0.27 + 's'
          )
        )
      )
    return art
  }

  function plate(z: number, f: Floor, s: State, pick: number) {
    const [shade, tone, accent] = themes[z]
    const hour = minute(s) / 60
    const open = hour >= f.start && hour < f.finish
    const entryLevel = entry(z),
      below = f.id < entryLevel
    const basement = below || f.kind === 'job'
    const glazing =
      r(183, 4, 117, 28, basement ? shade : '#81abbe55') + repeat(6, (j) => r(184 + 22 * j, 4, 2, 29, tone))
    const deck = r(0, 38, 310, 6, ink) + r(0, 38, 310, 2, open ? accent : steel) + r(109, 40, 191, 1, steel)
    const cabin =
      r(145, 0, 29, 39, deep) +
      r(144, 0, 2, 39, pale) +
      r(171, 0, 2, 39, pale) +
      r(150, 0, 1, 39, steel) +
      r(166, 0, 1, 39, steel)
    const door =
      r(302, 0, 4, 39, ink) +
      r(298, 3, 4, 34, tone) +
      r(298, 5, 4, 27, below ? steel : '#afd8e3') +
      r(297, 19, 7, 2, deep)
    const cutaway =
      r(172, 0, 128, 38, open ? shade + '8f' : '#122333e3') + glazing + r(175, 3, 125, 2, open ? accent : deep)
    const gate =
      f.id === entryLevel
        ? r(300, 8, 6, 29, open ? '#b5e7ec89' : steel) + r(297, 4, 21, 4, accent) + r(307, 36, 16, 2, pale)
        : ''
    const arrow = pick === f.id ? p('M98 15l6 5 -6 5z', gold) + r(173, 37, 132, 1, gold) : ''
    return g(0, clockY(f.id), cutaway + door + gate + cabin + deck + room(z, f, open) + arrow)
  }

  function route(s: State, z: number, here: number, trip: Passage | null) {
    const now = here < 0 ? entry(z) : here
    const prior = trip?.from ?? here
    const from = prior < 0 ? entry(z) : prior
    const dy = (now - from) * 44
    const mode = trip?.mode || 'idle'
    const stair = mode === 'stairs',
      lift = mode === 'lift' || mode === 'goods'
    const cabin = lift ? now : entry(z)
    const frame =
      r(146, -30, 25, 31, ink) +
      r(148, -28, 21, 28, '#32677b') +
      r(149, -27, 19, 3, light) +
      r(149, -23, 19, 21, deep) +
      r(148, -1, 21, 2, aqua) +
      r(149, -20, 2, 13, steel) +
      r(166, -20, 2, 13, steel)
    const levels = Math.abs(now - from) || 1
    const dur = mode === 'entry' ? 590 : Math.min(1900, 990 + levels * 185)
    const waitingX = here < 0 ? 321 : 201
    const lane = stair ? 107 : lift ? 158 : waitingX
    const startX = prior < 0 ? 321 : 201
    const style =
      '--distance:' +
      dy +
      'px;--begin:' +
      (startX - lane) +
      'px;--stop:' +
      (waitingX - lane) +
      'px;--duration:' +
      dur +
      'ms;--half:' +
      Math.round((dur * 0.56) / (levels * 2)) +
      'ms;--loops:' +
      levels * 2 +
      ';--treads:' +
      levels * 12
    const booth = g(0, clockY(cabin) + 37, wrap(lift ? 'ta-lift' : 'ta-still', frame))
    const rider =
      s.loc !== z
        ? ''
        : g(lane, clockY(now) + 37, wrap('ta-rider', wrap('ta-walk', wrap('ta-person', person(0, true)))))
    return wrap('ta-pass ta-' + mode, booth + rider, style)
  }

  function view(s: State, z: number, pick: number) {
    const here = deps.Blocks.here(s, z)
    const match =
      passage && passage.z === z && passage.seed === s.seed && passage.id === here && passage.at === s.t
    const trip = match ? passage : null
    if (match) passage = null
    const street = clockY(entry(z)) + 39
    const floors = deps.Blocks.hubs[z].floors.map((f) => plate(z, deps.Blocks.plan(s, z, f.id), s, pick)).join('')
    const stairs = repeat(4, (n) => g(0, clockY(n) + 37, steps()))
    const label = s.loc === z ? deps.W.temperature(s) + '°C　' + deps.W.forecast(s).sky : deps.W.zones[z][0]
    return (
      '<div class="ta-cutaway" data-house="' +
      z +
      '"><svg viewBox="0 0 352 246" preserveAspectRatio="none" shape-rendering="crispEdges" aria-hidden="true">' +
      skyline(z, s, street) +
      r(0, 17, 173, 224, deep) +
      r(100, 19, 43, 219, ink) +
      floors +
      stairs +
      route(s, z, here, trip) +
      '</svg><div class="ta-caption">' +
      label +
      '</div></div>'
    )
  }

  function windowView(s: State, z: number, id: number) {
    const f = deps.Blocks.plan(s, z, id)
    const y = clockY(id)
    const warm = deps.W.daylight(s) ? '#fff1c223' : '#7624472b'
    const close = plate(z, f, s, -1) + r(160, y, 177, 40, warm)
    const panes = repeat(7, (i) => r(188 + 19 * i, y + 35, 8, 1, light))
    const aside =
      skyline(z, s, clockY(entry(z)) + 39) +
      close +
      panes +
      g(149, y + 1, r(0, 0, 23, 36, ink) + r(21, 0, 2, 36, steel))
    return (
      '<div class="ta-window" aria-hidden="true"><svg viewBox="176 ' +
      (y - 5) +
      ' 142 54" shape-rendering="crispEdges" preserveAspectRatio="xMidYMid slice">' +
      aside +
      '</svg></div>'
    )
  }

  if (globalThis.document) {
    document.addEventListener('keydown', (e) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return
      const item = closest(e.target, '.hub .floorline')
      if (!item || item.closest('[inert]')) return
      const down = e.key === 'ArrowDown',
        up = e.key === 'ArrowUp'
      if (!down && !up) return
      e.preventDefault()
      const list = item.parentElement
      if (!list) return
      const next = down
        ? item.nextElementSibling || list.firstElementChild
        : item.previousElementSibling || list.lastElementChild
      if (next instanceof HTMLElement) next.focus()
    })
    document.addEventListener(
      'click',
      (e) => {
        const item = closest(e.target, '.hub .floorline')
        if (!item || item.closest('[inert]')) return
        const cmd = item.dataset.go ?? ''
        if (!/^chooseFloor:\d+:\d+$/.test(cmd)) return
        queueMicrotask(() => {
          const next = document.querySelector<HTMLElement>('.hub:not([inert]) .floorline[data-go="' + cmd + '"]')
          if (!next || next === item) return
          if (!e.detail) {
            next.focus({ preventScroll: true })
            return
          }
          const scroll = next.closest('.scroll')
          if (!scroll || !matchMedia('(max-width: 890px)').matches) return
          const target = scroll.querySelector('.ta-actions')?.getBoundingClientRect()
          if (target && target.top > scroll.getBoundingClientRect().bottom - 110) {
            scroll.scrollTop += target.top - scroll.getBoundingClientRect().top - 75
          }
        })
      },
      true
    )
  }
  return { view, depart, windowView }
}
export type TowerArtApi = ReturnType<typeof createTowerArt>
