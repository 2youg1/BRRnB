import type { WorldState as State } from './state'
import { required } from './garage-state.ts'
import type { CockpitApi } from './cockpit'
import type { MotorpoolApi } from './motorpool'
import type { GarageApi } from './garage'
import { milkVisitor, onMilkRoute } from './milk-route.ts'
import { Film } from './film.ts'
import { WorldSeed } from './seeds.ts'
import { AtlasArt } from './atlas-art.ts'
import { minute } from './calendar.ts'
import { element, closest } from './room-elements.ts'
import type { RoadViews } from './journey'
import type { RoadWeather } from './driving'
type Scene = Parameters<RoadViews['RoadArt']['film']>[1]
type Location = string | number | readonly unknown[]
type Options = {
  from?: Location
  to?: Location
  high?: boolean
  bridge?: boolean
  bus?: boolean
  arrival?: boolean
  weather?: Partial<RoadWeather>
}
type Paint = NonNullable<ReturnType<MotorpoolApi['paintwork']>>
type Dependencies = {
  Cockpit: CockpitApi
  Motorpool: MotorpoolApi
  Garage: GarageApi
  W: {
    zones: readonly (readonly [string, ...unknown[]])[]
    weather(s: State): RoadWeather
    bedName(s: State): string
  }
  Cargo: { own(s: State): string }
  htmlText: (v: unknown) => string
}

export function createRoadArt(deps: Dependencies) {
  const ink = 'oklch(19.04% 0.0429 264.4)'
  const dusk = 'oklch(30.12% 0.0575 265.4)'
  const steel = 'oklch(49.24% 0.0552 263.9)'
  const snow = 'oklch(91.97% 0.0346 256.3)'
  const ice = 'oklch(73.11% 0.0711 257.4)'
  const light = 'oklch(96.4% 0.0629 96.6)'
  const amber = 'oklch(82.71% 0.1321 67.6)'
  const lamps = 'oklch(69.46% 0.1597 40.2)'
  const many = (n: number, draw: (i: number) => string) => Array.from({ length: n }, (_, i) => draw(i)).join('')
  const path = (color: string, d: string) => '<path fill="' + color + '" d="' + d + '"/>'
  const r = (x: number, y: number, w: number, h: number, c: string) =>
    path(c, 'M' + x + ' ' + y + 'h' + w + 'v' + h + 'H' + x + 'Z')
  const circle = (x: number, y: number, rad: number, color: string) =>
    '<circle cx="' + x + '" cy="' + y + '" r="' + rad + '" fill="' + color + '"/>'
  const g = (attrs: string, body: string) => '<g ' + attrs + '>' + body + '</g>'
  const at = (x: number, y: number, body: string, sc = 1) =>
    g('transform="translate(' + x + ' ' + y + ') scale(' + sc + ')"', body)
  const cls = (key: string, body: string) => g('class="ra-' + key + '"', body)
  const text = (x: number, y: number, c: string, size: number, str: string | number) =>
    '<text x="' +
    x +
    '" y="' +
    y +
    '" fill="' +
    c +
    '" font-size="' +
    size +
    '" text-anchor="middle">' +
    deps.htmlText(str) +
    '</text>'
  const mirror = (body: string) => g('transform="translate(400 0) scale(-1 1)"', body)
  const both = (body: string) => body + mirror(body)
  const gradient = (id: string, stops: [number, string, number?][], round = false) => {
    const tag = round ? 'radialGradient' : 'linearGradient'
    return (
      '<' +
      tag +
      ' id="' +
      id +
      '" ' +
      (round ? '' : 'x1="0" y1="0" x2="0" y2="1"') +
      '>' +
      stops
        .map(
          ([pct, color, alpha = 1]) =>
            '<stop offset="' + pct + '%" stop-color="' + color + '" stop-opacity="' + alpha + '"/>'
        )
        .join('') +
      '</' +
      tag +
      '>'
    )
  }

  function skyline(
    rand: (n: number) => number,
    night: number,
    port: boolean,
    bridge: boolean | undefined,
    glow: string
  ) {
    let scene = ''
    for (let i = 0; i < 16; i++) {
      const x = rand(400),
        y = 5 + rand(46)
      scene += r(x, y, rand(40) + 6, 1, '#f6d3df40') + r(x + 4, y - 1, rand(30) + 4, 1, '#e6cee725')
    }
    for (let layer = 0; layer < 3; layer++) {
      let blocks = '',
        windows = '',
        shades = ''
      for (let x = -5; x < 400;) {
        const w = 7 + rand(17)
        const top = Math.round(47 + layer * 8 - rand(12) - (Math.abs(x - 197) * rand(23)) / 100)
        const y = Math.max(7, top)
        const side = Math.floor(w / 3)
        blocks += 'M' + x + ' 84V' + y + 'h' + w + 'V84Z'
        shades += 'M' + x + ' 84V' + y + 'h' + side + 'V84Z'
        if (rand(3) === 0) {
          blocks += 'M' + (x + 3) + ' ' + y + 'v-3h5v3Z'
          if (rand(2)) {
            blocks += 'M' + (x + 4) + ' ' + y + 'v-9h1v9Z'
            windows += 'M' + (x + 4) + ' ' + (y - 10) + 'h1v1h-1Z'
          }
        }
        for (let row = y + 3; row < 77; row += 4) {
          for (let col = x + side + 1; col < x + w - 2; col += 4) {
            if (rand(5) !== 0) continue
            windows += 'M' + col + ' ' + row + 'h2v2h-2Z'
          }
          if (rand(3) === 0)
            shades += 'M' + (x + side + 1) + ' ' + row + 'h' + (w - side - 2) + 'v1h-' + (w - side - 2) + 'Z'
        }
        x += w + rand(4)
      }
      scene +=
        path(
          Film.between(
            ['oklch(63.88% 0.0757 259)', 'oklch(52.56% 0.0678 260.7)', 'oklch(40.72% 0.0746 262.1)'][layer],
            ['oklch(46.19% 0.0828 265.4)', 'oklch(39.53% 0.085 266.3)', 'oklch(30.9% 0.0676 262.5)'][layer],
            night
          ),
          blocks
        ) +
        path('#19264550', shades) +
        path(['#f3ceb28f', '#ffe2a6cf', '#ffbf7d'][layer], windows)
    }
    const chimney =
      r(0, 0, 7, 46, dusk) +
      r(1, 0, 4, 46, '#a25a63') +
      r(-1, -1, 9, 2, ink) +
      many(3, (i) => r(0, 6 + 12 * i, 6, 5, ice)) +
      r(2, -2, 2, 1, '#ff8466') +
      cls('smoke', path('#e4e4f459', 'M1 -2v-4h4v-3h4v-2h6v-3h9v-2h8v5h-8v2h-8v3h-6v2H6v2Z'))
    if (port) scene += at(35, 26, chimney, 1.1) + at(60, 34, chimney) + at(79, 19, chimney, 1.25)
    const crane =
      path(dusk, 'M0 0V-24H8L15 -40H17L26 -24H54V-21H21L25 0H20L16 -21H8L5 0ZM10 -24H23L16 -36Z') +
      r(42, -24, 1, 16, dusk) +
      r(41, -9, 3, 2, dusk) +
      r(12, -28, 9, 5, dusk) +
      r(13, -27, 5, 2, amber) +
      r(15, -41, 2, 1, lamps)
    if (bridge || port) scene += at(99, 78, crane, 0.77) + at(7, 77, crane, 1.1)
    const line =
      path(ink, 'M0 64L158 77L190 81H178L0 71Z') +
      path(ice, 'M0 63L166 77L160 78L0 65Z') +
      many(9, (i) => r(i * 18, 67 + Math.floor(i * 1.35), 5, 22, dusk)) +
      many(13, (i) => r(4 + i * 12, 66 + Math.floor(i * 0.96), 8, 1, i % 4 === 1 ? amber : steel))
    scene += both(line)
    if (bridge) {
      const frame =
        path('#273956', 'M99 78L105 9H111L120 78H115L108 27L104 78Z') +
        path(ice, 'M99 78L104 9H106L101 78ZM108 9L196 78L108 11Z') +
        r(105, 7, 6, 2, amber) +
        circle(108, 7, 6, glow) +
        many(7, (i) => path('#a7b8d6', 'M108 14L' + (126 + 9 * i) + ' 78h1ZM106 14L' + (7 + 13 * i) + ' 73h-2Z'))
      scene += both(frame)
    }
    return scene
  }

  function expressway(rand: (n: number) => number, asphalt: string, glow: string) {
    const pavement = path(asphalt, 'M0 82H400V174H0Z')
    const shoulder =
      path('#889cca', 'M0 76L194 82L0 129Z') +
      path('#d2def7', 'M0 79L193 82L0 115Z') +
      path('#202e4c', 'M0 100L199 82L0 111Z') +
      path('#627ba1', 'M0 101L196 82L0 105Z') +
      path(ink, 'M0 109L194 82L0 112Z') +
      path('#f0f3fe', 'M0 111L193 82L0 116Z') +
      path('#5b739b', 'M0 116L193 82L0 120Z') +
      path('#dcdff3', 'M0 122L194 82L0 125Z') +
      path('#1b2945', 'M0 131L196 82L0 139Z')
    let road = pavement + both(shoulder)
    const lane = path('#9daac5', 'M0 129L198 82L0 133Z') + path('#3b4a6e', 'M8 146L196 82L17 146Z')
    road += both(lane) + path('#eeb273', 'M194 82L84 156H89L196 82ZM197 82L95 156H99L198 82Z')
    let drops = ''
    for (let i = 0; i < 460; i++) {
      const y = 83 + rand(67),
        x = rand(400)
      drops += 'M' + x + ' ' + y + 'h' + (1 + rand(Math.floor((y - 80) / 9) + 1)) + 'v1H' + x + 'Z'
    }
    road += path('#c7ddeb30', drops)
    function smear(x: number, y: number, width: number, len: number, tint: string) {
      let streak = ''
      for (let i = 0; i < len; i++) {
        const a = Math.floor(x + (x - 200) * i * 0.009 + rand(width) - width * 0.55)
        streak += 'M' + a + ' ' + (y + i) + 'h' + (1 + rand(width)) + 'v1H' + a + 'Z'
      }
      return path(tint, streak)
    }
    for (const x of [67, 333, 105, 295, 152, 248])
      road += smear(x, Math.round(80 + Math.abs(x - 200) * 0.22), 6, 29, '#ffb45e61')
    road += smear(218, 94, 4, 35, '#ff83666a') + smear(231, 94, 4, 36, '#ff836676')
    const rail =
      path('#273449', 'M0 74L195 82L0 100Z') +
      path(ice, 'M0 74L195 82L0 77Z') +
      path('#546789', 'M0 82L195 82L0 89Z') +
      path('#111c31', 'M0 94L195 82L0 98Z') +
      path('#f5f5fb', 'M0 72L195 82L0 75Z')
    road += both(rail)
    const bulb =
      path('#283551', 'M0 0V-64H3V-68H7V-70H23V-66H8V-63H4V0Z') +
      r(0, -61, 1, 61, '#8ea1b9') +
      r(14, -67, 10, 3, amber) +
      r(14, -66, 9, 2, light) +
      circle(18, -65, 19, glow) +
      circle(18, -65, 7, glow)
    const streetlight = at(-177, 7, bulb)
    const pair = streetlight + g('transform="scale(-1 1)"', streetlight)
    const sizes = [0.09, 0.16, 0.26, 0.4, 0.58, 0.87]
    road += at(
      200,
      82,
      many(6, (i) =>
        g('class="ra-lamp" style="--ra-size:' + sizes[i] + ';--ra-offset:-' + (0.6 + 1.14 * i) + 's"', pair)
      )
    )
    return road
  }

  function markers() {
    const movement = (scale: number, offset: number, body: string) =>
      g('class="ra-flow" style="--ra-size:' + scale + ';--ra-offset:-' + offset + 's"', body)
    const lane = path('#e1e3d8', 'M48 52L61 66H67L52 52Z') + path('#bdc9d8', 'M-185 53L-224 64H-208L-173 53Z')
    const rail =
      path(ink, 'M-180 -6H-174V15H-180Z') +
      r(-179, -6, 4, 16, steel) +
      r(-179, -6, 4, 4, amber) +
      r(-179, -6, 2, 3, light)
    const pair = rail + g('transform="scale(-1 1)"', rail)
    return at(
      200,
      82,
      many(7, (i) => movement([0.085, 0.15, 0.21, 0.29, 0.43, 0.64, 0.98][i], i * 0.49, lane + pair))
    )
  }

  function sedan(front: boolean, glow: string) {
    const lamps = front ? light : '#ff6447'
    return (
      path(ink, 'M-15 0V-10H-12L-9 -16H9L12 -10H15V0H10V-2H-10V0Z') +
      path(front ? '#708db1' : '#a45953', 'M-14 -4V-9H-11L-8 -15H8L11 -9H14V-4Z') +
      path('#1d304b', 'M-9 -10L-7 -14H7L9 -10Z') +
      r(-8, -15, 15, 1, snow) +
      r(-13, -9, 26, 1, ice) +
      r(-13, -7, 6, 3, lamps) +
      r(7, -7, 6, 3, lamps) +
      r(-5, -7, 10, 3, ink) +
      r(-3, -5, 6, 2, snow) +
      circle(-10, -6, front ? 16 : 9, glow) +
      circle(10, -6, front ? 16 : 9, glow)
    )
  }

  function police(red: string, blue: string) {
    const paint =
      path(ink, 'M-36 -4V-16H-33V-20H-27L-20 -31H15L25 -19H32V-16H36V0H26V-4H-20V0H-32V-4Z') +
      path('#e2eafb', 'M-34 -7V-15L-29 -18H-25L-19 -29H14L24 -18H30V-15H33V-7Z') +
      path('#253b61', 'M-23 -19L-17 -28H12L18 -19ZM17 -26L22 -19H21Z') +
      path('#4a668b', 'M-18 -20L-15 -27H-6L-10 -20ZM-6 -20L-2 -27H4L0 -20Z') +
      r(-18, -29, 31, 1, '#f4feff') +
      r(-34, -14, 67, 6, '#1c4387') +
      r(-21, -14, 35, 6, ice) +
      r(-33, -8, 63, 3, '#7a90ad') +
      r(-30, -7, 54, 2, ink) +
      r(-6, -8, 11, 3, '#82bfe1') +
      r(-32, -15, 10, 4, '#ac383e') +
      r(-31, -14, 7, 2, '#ff997b') +
      r(18, -15, 10, 4, '#ac383e') +
      r(19, -14, 7, 2, '#ff997b') +
      r(-31, -22, 6, 3, steel) +
      r(22, -22, 6, 3, steel) +
      r(-14, -34, 22, 4, ink) +
      text(-2, -9, ink, 8, '警 察')
    const lights =
      cls(
        'red',
        r(-13, -34, 9, 4, '#f95147') +
          r(-12, -33, 6, 1, '#ffebe2') +
          circle(-9, -32, 24, red) +
          path('#ff5c5d61', 'M-30 0H-23L-10 14H-18ZM-21 18H-4V20H-18Z')
      ) +
      cls(
        'blue',
        r(-2, -34, 9, 4, '#298bfb') +
          r(-1, -33, 6, 1, snow) +
          circle(2, -32, 24, blue) +
          path('#409dff85', 'M20 0H26L45 14H33ZM38 18H55V20H41Z')
      )
    const cone = path('#e66c39', 'M0 0L4 -12H5L9 0Z') + r(2, -6, 5, 3, light) + r(-1, 0, 11, 2, ink)
    return cls(
      'police',
      at(305, 111, paint + lights) + at(264, 104, cone, 0.78) + at(273, 116, cone) + at(289, 135, cone, 1.4)
    )
  }

  function boards(place: string, route: string, arrival: boolean | undefined) {
    const green = arrival ? '#006b71' : '#146251'
    return (
      r(346, 16, 4, 67, ink) +
      r(348, 16, 1, 67, steel) +
      r(242, 18, 109, 3, ink) +
      r(242, 40, 109, 3, ink) +
      r(220, 13, 120, 32, ink) +
      r(221, 14, 118, 29, snow) +
      r(222, 15, 116, 27, green) +
      r(220, 12, 119, 2, '#ebf4ff') +
      many(9, (i) => r(227 + i * 12, 14, 2, 1, snow)) +
      r(228, 19, 17, 18, '#b25045') +
      r(229, 24, 15, 12, '#174f75') +
      text(237, 33, light, 9, route) +
      text(281, 33, '#f9fff9', 12, place) +
      path('#eefff8', 'M320 22H331V33H328V27L320 35L318 33L326 25H320Z')
    )
  }

  function interior(bus: boolean | undefined, arrival: boolean | undefined) {
    const panel =
      both(
        path('#121b32', 'M0 0H29L5 134L21 152H0Z') +
          path('#253758', 'M5 0H24L4 103H0Z') +
          path('#53668d', 'M25 0H28L13 78Z')
      ) +
      path(ink, 'M0 0H400V11L365 6H27L0 17ZM0 135L66 139L83 143H342L400 134V174H0Z') +
      path('#3d5376', 'M0 136L66 140L86 144H342L400 136V139L340 147H82L66 143L0 139Z') +
      r(0, 148, 400, 26, '#1b2b48') +
      r(0, 149, 400, 1, '#53647a') +
      r(0, 150, 400, 2, dusk)
    if (bus) {
      const strap =
        r(0, 0, 4, 19, '#8d6246') +
        r(0, 2, 2, 16, '#f3c172') +
        path(ink, 'M-4 17H8L15 30V35H-11V30Z') +
        path(amber, 'M-3 18H7L14 30V34H-10V30Z') +
        path('#243f60', 'M0 22H4L9 30H-5Z')
      return (
        panel +
        at(44, 3, strap) +
        at(85, 3, strap, 0.78) +
        r(15, 151, 370, 6, ink) +
        r(15, 152, 370, 3, '#eca648') +
        r(15, 152, 370, 1, '#f9d6a3') +
        r(358, 7, 4, 153, ink) +
        r(359, 7, 1, 153, amber)
      )
    }
    const mirror =
      r(80, 0, 6, 17, ink) +
      r(46, 13, 72, 19, ink) +
      r(44, 15, 76, 15, ink) +
      r(47, 15, 70, 15, '#475d83') +
      r(47, 19, 70, 6, '#798db3') +
      path(dusk, 'M47 18L64 21H94L117 16V29H47Z') +
      path(ice, 'M47 27L84 21L69 27ZM107 28L86 22L117 27Z') +
      r(87, 22, 3, 2, light) +
      r(94, 22, 3, 2, light) +
      r(49, 16, 21, 1, '#b5c9e7') +
      r(83, 30, 6, 1, '#63c1af')
    const cluster =
      path('#0b1529', 'M87 174L93 157L110 148H191L212 162L216 174Z') +
      path('#44577b', 'M91 174L97 158L111 150H188L208 162L211 174Z') +
      path(ink, 'M93 174L98 160L112 152H187L206 163L209 174Z') +
      many(2, (i) =>
        at(
          123 + i * 57,
          176,
          circle(0, 0, 20, steel) +
            circle(0, 0, 18, '#15253d') +
            many(12, (j) =>
              r(
                Math.round(-15 * Math.cos(j * 0.27)),
                -Math.round(15 * Math.sin(j * 0.27)) - 1,
                1,
                3,
                j > 9 ? amber : ice
              )
            ) +
            path(lamps, arrival ? 'M-15 -4L-1 0H2Z' : 'M-9 -12L-2 0H1Z')
        )
      ) +
      r(141, 157, 18, 13, '#29485d') +
      text(150, 167, '#7cebcf', 9, arrival ? 'P' : 'D')
    const wheel =
      path(
        '#080f21',
        'M62 174L66 161L88 144L112 137L132 135H174L197 139L215 146L232 161L237 174H224L218 163L203 152L171 146H128L104 149L80 162L75 174Z'
      ) +
      path(
        '#3e4a60',
        'M69 161L89 145L114 138L128 137H174L194 140L213 147L222 155L207 147L174 141H128L105 143L84 152Z'
      )
    const vent =
      r(255, 154, 90, 16, ink) +
      r(257, 156, 86, 12, steel) +
      many(4, (i) => r(258, 157 + i * 3, 84, 2, ink)) +
      r(298, 155, 4, 14, '#2b3952') +
      r(271, 161, 7, 2, '#789aba') +
      r(318, 161, 7, 2, '#789aba')
    return panel + mirror + cluster + vent + wheel
  }

  function weather(rand: (n: number) => number, sky: string, amount = 1) {
    if (!/雪|雨/.test(sky)) return ''
    const rain = sky.includes('雨')
    const n = 20 + Math.min(55, Math.round(amount * 31))
    return cls(
      rain ? 'rain' : 'flakes',
      many(3, (k) => {
        const flakes = many(n, (i) => {
          const x = rand(430),
            y = rand(178)
          return rain
            ? 'M' + x + ' ' + y + 'l-2 6h1l2 -6Z'
            : 'M' + x + ' ' + y + 'h' + (k === 2 && i % 3 === 0 ? 2 : 1) + 'v1H' + x + 'Z'
        })
        return cls(
          'fall',
          path(['#e2f0ff55', '#f7fbff99', '#edf6ffde'][k], flakes) + at(30, -178, path('#ebf7ffac', flakes))
        )
      })
    )
  }

  function view(
    s: State & { weather?: Partial<RoadWeather> },
    { from, to, high, bridge, bus, arrival, weather: local }: Options = {}
  ) {
    const night = Film.profile((s.t || 0) / 60).night
    const weatherNow = local || deps.W?.weather?.(s) || s.weather || {}
    const sky = weatherNow.sky || ''
    const zones = (deps.W?.zones || []).map((zone) => zone[0])
    const street = (n: Location | undefined) =>
      Array.isArray(n)
        ? String(n[0]).slice(0, 6)
        : (typeof n === 'number' && zones[n]) || String(n ?? '上南泽').slice(0, 6)
    const source = street(from)
    const target = street(to)
    const route = Math.max(1, zones.indexOf(target) + 1)
      .toString()
      .padStart(2, '0')
    const seed = WorldSeed.at(s.seed || 0, 301 * Number(route) + 11 * (1 + zones.indexOf(source)), 'view.id')
    const rand = WorldSeed.stream(s.seed, 'view.road', source, target)
    const prefix = 'ra' + seed + '-' + [high, bridge, bus, arrival].map((x) => Number(!!x)).join('') + '-'
    const ref = (k: string) => 'url(#' + prefix + k + ')'
    const aura = (k: string, c: string) =>
      gradient(
        prefix + k,
        [
          [0, c, 0.92],
          [23, c, 0.47],
          [65, c, 0.09],
          [100, c, 0],
        ],
        true
      )
    const defs =
      gradient(prefix + 'sky', [
        [0, Film.between('oklch(44.94% 0.1057 259.8)', 'oklch(23.24% 0.0702 264.2)', night)],
        [68 - 4 * night, Film.between('oklch(69.8% 0.0835 259.5)', 'oklch(42.92% 0.1016 266.7)', night)],
        [100, Film.between('oklch(84.69% 0.0413 45)', 'oklch(61.95% 0.0619 348.9)', night)],
      ]) +
      gradient(prefix + 'road', [
        [0, '#7687a9'],
        [28, '#36476c'],
        [75, '#1c2a48'],
        [100, '#111d35'],
      ]) +
      aura('gold', '#ffad4d') +
      aura('white', '#fff0be') +
      aura('tail', '#ff5939') +
      (high ? aura('red', '#ff4259') + aura('blue', '#3995ff') : '')
    const car = sedan(true, ref('white'))
    const back = sedan(false, ref('tail'))
    const industrial = [0, 1, 5, 6, 13, 17, 18, 22].some((x) => x === Number(from) || x === Number(to))
    const skyArt = r(0, 0, 400, 84, ref('sky')) + skyline(rand, night, industrial, bridge, ref('gold'))
    const foreground = expressway(rand, ref('road'), ref('gold')) + markers() + boards(target, route, arrival)
    const traffic =
      at(179, 86, car, 0.26) +
      at(207, 86, back, 0.28) +
      at(163, 90, car, 0.39) +
      at(226, 96, cls('cruise', back), 0.78) +
      at(200, 82, cls('oncoming', at(-109, 29, car, 1.3))) +
      (high ? police(ref('red'), ref('blue')) : at(259, 91, back, 0.4))
    const dim =
      weatherNow.visibility !== undefined && weatherNow.visibility < 3
        ? Math.min(0.52, (3 - weatherNow.visibility) * 0.2)
        : 0
    const haze = dim
      ? g(
          'opacity="' + dim + '"',
          r(0, 0, 400, 140, Film.between('oklch(86.95% 0.0383 260.7)', 'oklch(66.45% 0.0604 258.3)', night))
        )
      : ''
    const glaze = cls('wet', path('#a2b9d232', 'M21 75L33 7H386L381 17H38V55ZM360 22H378L384 100L373 69Z'))
    const blade = path(ink, 'M0 0L-22 -4H-53L-93 -9V-11L-51 -7H-21L0 -3Z') + r(-94, -10, 1, 3, steel)
    const wipers = bus ? '' : at(177, 143, cls('wiper', blade)) + at(335, 143, cls('wiper', blade))
    const label =
      (bus ? '公交前窗' : '驾驶室前窗') +
      '，' +
      source +
      '往' +
      target +
      (bridge ? '，桥面' : '') +
      (high ? '，右前方有警车' : '') +
      (arrival ? '，即将到达' : '')
    return (
      '<div class="ra-scene' +
      (arrival ? ' ra-arrival' : '') +
      '">' +
      '<svg viewBox="0 0 400 174" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="' +
      deps.htmlText(label) +
      '" shape-rendering="crispEdges"><defs>' +
      defs +
      '</defs>' +
      skyArt +
      foreground +
      traffic +
      haze +
      weather(rand, sky, weatherNow.precip) +
      (dim || sky.includes('雨') ? glaze : '') +
      wipers +
      interior(bus, arrival) +
      '</svg></div>'
    )
  }

  function wheel(x: number, y: number) {
    return at(
      x,
      y,
      circle(0, 0, 11, ink) +
        circle(0, 0, 8, '#32405a') +
        circle(0, 0, 6, '#93abc9') +
        cls(
          'rim',
          many(6, (i) => g('transform="rotate(' + i * 60 + ')"', r(-1, -6, 2, 3, dusk)))
        ) +
        circle(0, 0, 3, steel) +
        r(-1, -1, 2, 2, snow)
    )
  }

  function coachBody(shine: string, parked: boolean) {
    const tone = '#1c988d'
    const driver =
      r(0, 0, 8, 8, '#efab77') +
      r(-1, -2, 9, 5, ink) +
      r(1, -2, 9, 2, lamps) +
      r(1, 1, 6, 2, '#863f3d') +
      r(6, 4, 1, 1, ink) +
      r(-1, 7, 8, 11, dusk) +
      r(-2, 7, 10, 3, tone) +
      path(ink, 'M4 9L9 13L14 10L16 12L11 16L5 15Z')
    const coach =
      path(ink, 'M-39 -6V-54H-37V-58H130L141 -45V-6Z') +
      path('#94c3d4', 'M-37 -11V-53H-34V-56H129L139 -44V-11Z') +
      r(-36, -49, 164, 34, '#16526a') +
      r(-37, -53, 165, 4, snow) +
      r(-36, -27, 164, 11, '#1c988d') +
      r(-36, -25, 164, 3, '#ffcf77') +
      r(-35, -16, 164, 3, steel) +
      many(7, (i) =>
        at(
          -33 + i * 19,
          -47,
          r(0, 0, 17, 19, dusk) +
            r(1, 1, 15, 16, '#496885') +
            r(2, 1, 13, 2, '#e7c790') +
            r(4, 8, 6, 6, ink) +
            r(4, 7, 5, 2, ice) +
            r(2, 13, 11, 5, ink) +
            path('#c1ddff30', 'M10 1H15L9 16H3Z')
        )
      ) +
      r(7, -50, 25, 39, ink) +
      r(101, -50, 19, 39, ink) +
      many(2, (i) => r(9 + i * 11, -47, 9, 33, '#426179') + r(104 + i * 8, -47, 6, 33, '#426179')) +
      r(121, -43, 17, 16, dusk) +
      at(122, -41, driver) +
      r(126, -51, 12, 8, ink) +
      r(129, -49, 6, 4, amber) +
      r(47, -60, 46, 5, steel) +
      r(50, -62, 39, 3, snow) +
      r(106, -60, 20, 4, ice) +
      text(61, -16, light, 9, '沧城公交')
    const rear = -39
    const lights =
      path('#ffdf9923', 'M141 -20L236 -30L246 -3L141 -15Z') +
      path('#ffe3a72b', 'M141 -19L213 -14L220 -9L141 -16Z') +
      r(138, -21, 5, 7, amber) +
      r(140, -20, 3, 4, light) +
      circle(142, -18, 21, shine) +
      cls(
        'blinker',
        r(rear, -19, 4, 8, '#fd553c') +
          r(rear, -19, 5, 3, light) +
          path('#ff783555', 'M' + rear + ' -16l-26 5h26Z') +
          r(rear - 14, 5, 23, 1, '#ff947666')
      )
    return at(
      0,
      0,
      r(rear - 4, 1, 159 - rear, 6, '#07142ab0') +
        r(rear + 4, 0, 138 - rear, 2, ink) +
        r(rear - 2, -13, 147 - rear, 8, ink) +
        r(46, -11, 38, 7, dusk) +
        r(48, -9, 35, 2, steel) +
        r(134, -11, 9, 3, ice) +
        r(rear - 1, -10, 9, 2, steel) +
        coach +
        wheel(-11, -9) +
        wheel(90, -9) +
        lights +
        (parked
          ? ''
          : many(3, (i) =>
              g('class="ra-vapor" style="--v:' + -i * 0.41 + 's"', r(rear - i * 6, -5 - i, 8, 3, '#d7ebfc62'))
            ))
    )
  }

  function streetTruck(paint: Paint, shine: string, parked: boolean) {
    const span = paint.type === 'long' ? 184 : paint.type === 'insulated' ? 168 : 161
    const glow = circle(span - 14, -29, 27, shine) + path('#ffe3a72b', 'M' + (span - 15) + ' -29l89 14 -91 -3Z')
    const exhaust =
      paint.drive === 'electric' || parked
        ? ''
        : many(3, (i) =>
            g('class="ra-vapor" style="--v:' + -i * 0.41 + 's"', r(8 - i * 6, -7 - i, 8, 3, '#d7ebfc62'))
          )
    return (
      glow +
      '<foreignObject width="' +
      span +
      '" height="107" y="-101">' +
      '<div xmlns="http://www.w3.org/1999/xhtml" data-vehicle data-street class="ra-truck"></div></foreignObject>' +
      exhaust
    )
  }

  function worker() {
    const shoes = r(-3, 8, 6, 8, dusk) + r(-4, 15, 9, 3, ink) + r(-2, 15, 5, 1, steel)
    return (
      r(-7, -27, 13, 11, '#6f4246') +
      r(-6, -26, 12, 8, '#f1ae83') +
      r(-7, -28, 5, 9, dusk) +
      r(-6, -32, 11, 4, lamps) +
      r(-8, -30, 14, 3, '#fb9551') +
      r(-9, -28, 17, 3, '#b84f34') +
      r(3, -24, 2, 2, ink) +
      cls('leg-a', at(-3, -18, shoes)) +
      cls('leg-b', at(3, -18, shoes)) +
      path(ink, 'M-5 -19H5L8 -6L-7 -6Z') +
      r(-6, -18, 11, 10, lamps) +
      r(-6, -12, 12, 3, light) +
      r(-6, -20, 11, 3, '#3d6884') +
      path(dusk, 'M0 -17H5L8 -13H14V-9H5L0 -12Z') +
      r(2, -16, 4, 3, amber) +
      r(11, -14, 5, 5, '#bb7752') +
      r(12, -14, 4, 2, light)
    )
  }

  function pallet() {
    const crate =
      r(1, -29, 22, 24, ink) +
      r(2, -28, 20, 23, '#c8783d') +
      many(
        2,
        (i) =>
          r(3, -27 + i * 11, 18, 9, '#e7a45c') +
          r(10, -27 + i * 11, 4, 9, '#a64e35') +
          r(16, -23 + i * 11, 4, 3, light)
      )
    return (
      crate +
      many(4, (i) => r(4 + i * 5, -30, 1, 26, steel)) +
      r(0, -31, 24, 2, snow) +
      many(4, (i) => r(0, -29 + i * 7, 24, 1, ice)) +
      r(0, -31, 2, 26, snow) +
      r(22, -31, 2, 26, snow) +
      r(-2, -5, 28, 2, ink) +
      circle(3, -2, 2, steel) +
      circle(22, -2, 2, steel)
    )
  }

  function bay(unload: boolean) {
    const stripe = many(11, (i) => at(i * 14, 0, path('#d39d52', 'M4 0H10L6 7H0Z')))
    return (
      r(0, 0, 65, 125, '#13223b') +
      r(0, 18, 53, 76, steel) +
      many(16, (i) => r(0, 18 + i * 4, 53, 2, dusk)) +
      r(0, 2, 110, 12, ink) +
      r(0, 0, 110, 3, snow) +
      r(0, 10, 110, 2, steel) +
      r(24, 12, 63, 5, steel) +
      r(26, 14, 59, 2, light) +
      path('#ffde912b', 'M26 16H85L123 116H0V58Z') +
      r(51, 17, 13, 103, dusk) +
      r(52, 20, 2, 98, ice) +
      r(63, 15, 5, 105, ink) +
      r(49, 41, 25, 22, ink) +
      r(50, 42, 23, 20, unload ? '#0d7b79' : '#92452e') +
      text(61, 57, light, 13, unload ? '卸' : '装') +
      at(7, 121, pallet()) +
      at(7, 89, pallet()) +
      r(0, 121, 140, 32, ink) +
      r(0, 121, 140, 2, snow) +
      r(0, 124, 138, 12, steel) +
      r(0, 128, 138, 7, ink) +
      at(0, 128, stripe) +
      r(0, 138, 131, 10, dusk) +
      many(9, (i) => r(7 + i * 15, 141, 3, 2, steel)) +
      r(128, 120, 45, 4, steel) +
      r(128, 120, 45, 1, snow) +
      at(76, 121, cls('crate', pallet())) +
      at(62, 121, cls('porter', worker()))
    )
  }

  function resthouse() {
    return (
      r(5, 42, 139, 76, dusk) +
      r(8, 45, 130, 66, '#764d41') +
      r(0, 31, 148, 18, ink) +
      r(0, 30, 150, 5, snow) +
      r(2, 36, 144, 10, '#296b79') +
      r(2, 46, 144, 2, light) +
      text(70, 45, light, 10, '服 务 区　热 水') +
      many(3, (i) =>
        at(
          12 + i * 28,
          56,
          r(0, 0, 26, 37, ink) +
            r(2, 2, 22, 33, amber) +
            r(2, 2, 22, 18, '#f8d387') +
            r(2, 7, 22, 2, '#a4573c') +
            r(2, 26, 22, 9, '#9b5444') +
            r(12, 2, 2, 34, '#75453c')
        )
      ) +
      r(8, 95, 88, 2, snow) +
      r(101, 55, 33, 59, dusk) +
      r(104, 57, 27, 36, '#ffc475') +
      r(106, 60, 23, 24, '#ab7549') +
      r(107, 96, 8, 3, light) +
      r(97, 111, 42, 5, ice) +
      r(89, 116, 54, 3, snow) +
      r(41, 106, 37, 14, '#624848') +
      r(39, 104, 41, 3, light) +
      r(54, 92, 9, 12, ice) +
      r(56, 90, 5, 2, steel) +
      at(27, 120, worker(), 1.3) +
      cls('smoke', path('#ffebc17b', 'M56 90H60V84H64V77H61V82H56Z')) +
      path('#ffc56030', 'M102 111H134L157 136H88Z')
    )
  }

  function street(s: State, p: Scene, depart = false) {
    const { stage, bus, high, back } = p
    const z = depart ? p.from : back ? p.from : p.to
    const load = stage === 'load',
      unload = stage === 'unload',
      rest = stage === 'rest'
    const dock = load || unload
    const paint = bus ? null : deps.Motorpool.paintwork(s)
    const tag = paint ? deps.Motorpool.badgeNumber(s) : ''
    const time = depart ? p.started : s.t
    const night = Film.profile(minute({ t: time })).night
    const local = depart ? p.wasWeather : p.weather
    const rand = WorldSeed.stream(s.seed, 'view.street', z)
    const id = 'ra-lamp-' + z + (depart ? 'd' : 'x')
    const shine = 'url(#' + id + ')'
    const actual = load ? p.from : z
    const signs = rest ? '暖房' : dock ? '交接台' : deps.W.zones[actual][0]
    const backdrop = rest
      ? skyline(rand, night, false, false, shine) + r(0, 83, 400, 38, dusk)
      : '<image href="art/streets' +
        Math.floor(actual / 4) +
        '.png" x="' +
        -400 * (actual % 2) +
        '" y="' +
        (-76 - 225 * ((actual % 4) >> 1)) +
        '" width="800" height="450" preserveAspectRatio="none"/>'
    const ground =
      r(0, 114, 400, 60, steel) +
      r(0, 112, 400, 5, ice) +
      r(0, 111, 400, 2, snow) +
      r(0, 118, 400, 56, '#233956') +
      r(0, 119, 400, 1, dusk) +
      r(0, 129, 400, 1, '#566783') +
      r(0, 164, 400, 1, '#293d5f') +
      many(6, (i) => r(i * 82 - 22, 152, 49, 3, '#91a2bb')) +
      many(110, () => r(rand(400), 121 + rand(51), 2 + rand(14), 1, rand(2) ? '#a6c4e630' : '#0f1d3750')) +
      many(10, (i) => r(318 + rand(12), 122 + 3 * i, 2 + rand(16), 1, '#ffb2615e'))
    const lamp = at(
      349,
      0,
      r(0, 18, 5, 106, ink) +
        r(1, 19, 1, 102, steel) +
        r(-25, 16, 30, 4, dusk) +
        r(-28, 16, 15, 5, steel) +
        r(-27, 19, 14, 3, light) +
        circle(-20, 19, 27, shine) +
        path('#ffe19c2b', 'M-27 22H-13L19 134H-61Z') +
        r(-33, 43, 68, 20, ink) +
        r(-32, 44, 66, 18, snow) +
        r(-31, 45, 64, 16, high && !bus ? '#993e3b' : '#176967') +
        text(1, 57, light, 11, signs) +
        r(-4, 116, 14, 8, dusk)
    )
    const vehicle = at(
      bus ? 169 : dock ? 129 : 124,
      137,
      cls('motor', bus ? coachBody(shine, dock || rest) : streetTruck(required(paint), shine, dock || rest))
    )
    const taxi =
      path(ink, 'M0 -3V-13L14 -15L23 -24H46L56 -15L72 -10V-3Z') +
      path('#568b9b', 'M1 -6V-12L16 -14L24 -23H45L54 -14L69 -10V-6Z') +
      path(dusk, 'M18 -14L25 -22H44L52 -14Z') +
      r(31, -22, 2, 8, ice) +
      r(2, -12, 62, 3, '#f0ad56') +
      r(33, -26, 8, 3, amber) +
      r(0, -12, 4, 4, '#ff4d3d') +
      r(67, -10, 4, 3, light) +
      circle(69, -8, 13, shine) +
      circle(14, -5, 6, ink) +
      circle(14, -5, 3, ice) +
      circle(57, -5, 6, ink) +
      circle(57, -5, 3, ice)
    const patrol =
      high && !rest && !depart && !bus
        ? at(
            336,
            136,
            path(lamps, 'M0 0L6 -19H9L15 0Z') +
              r(4, -10, 7, 4, light) +
              r(-2, 0, 19, 3, ink) +
              cls('red', r(6, -18, 3, 4, '#ff4830') + circle(7, -17, 9, '#ff574744'))
          )
        : ''
    const visitor = !depart && (stage === 'arrive' || unload) && onMilkRoute(s, actual, deps.W.zones.length)
    const label =
      (depart ? '出发' : load ? '装车' : unload ? '卸车' : rest ? '服务区停靠' : back ? '折返' : '抵达') +
      '，' +
      (bus ? '公交车' : deps.Garage.name(s) + '，' + tag) +
      (rest ? '' : '，' + deps.W.zones[actual][0]) +
      (visitor ? '，雪沿上有个捧着肚子的黄色小家伙。' : '')
    const road =
      r(0, 0, 400, 174, Film.between('oklch(76.63% 0.0685 257.6)', 'oklch(26.65% 0.0735 265.5)', night)) +
      backdrop +
      r(
        0,
        0,
        400,
        115,
        Film.between('oklch(39.99% 0.0901 269.2 / 0.1882)', 'oklch(25.54% 0.0802 267.5 / 0.4902)', night)
      ) +
      ground +
      r(0, 168, 400, 6, ink) +
      r(0, 165, 400, 3, ice) +
      r(0, 165, 400, 1, snow)
    const span = !depart && (stage === 'arrive' || unload)
    const tile = id + '-street'
    const repeat = span
      ? '<svg id="' +
        tile +
        '" width="400" height="174" overflow="hidden">' +
        road +
        '</svg>' +
        '<use href="#' +
        tile +
        '" transform="scale(-1 1)"/>' +
        '<use href="#' +
        tile +
        '" transform="translate(800 0) scale(-1 1)"/>'
      : road
    return (
      '<div class="ra-scene ra-side ra-' +
      (depart ? 'depart' : stage) +
      '"><svg viewBox="0 0 400 174" role="img" aria-label="' +
      deps.htmlText(label) +
      '" shape-rendering="crispEdges"><defs>' +
      gradient(
        id,
        [
          [0, light, 0.85],
          [37, amber, 0.35],
          [100, amber, 0],
        ],
        true
      ) +
      '</defs>' +
      repeat +
      (visitor ? milkVisitor(night) : '') +
      cls('pass', at(-62, 128, taxi, 0.83)) +
      lamp +
      (rest ? resthouse() : dock ? bay(unload) : '') +
      vehicle +
      patrol +
      weather(rand, local.sky, local.precip) +
      '</svg></div>'
    )
  }

  const name = (n: number) => deps.W.zones[n][0]
  function chart(p: Scene, portrait: boolean) {
    const { points, part, stops, was = 0, from, to, back } = p
    const bounds = (i: number) => {
      const list = points.map((a) => a[i])
      const lo = Math.min(...list),
        hi = Math.max(...list)
      return [(lo + hi) / 2, Math.max(hi - lo, 1)]
    }
    const [cx, w] = bounds(0),
      [cy, h] = bounds(1)
    const width = portrait ? 216 : 400
    const k = portrait ? Math.min(1.6, 136 / w, 166 / h) : Math.min(1.25, 302 / w, 112 / h)
    const height = portrait ? Math.max(158, Math.round((h * k + 92) / 2) * 2) : 174
    const origin = [width / 2 - cx * k, height / 2 - cy * k]
    const xy = ([x, y]: readonly number[]) => [
      Math.round(width / 2 + (x - cx) * k),
      Math.round(height / 2 + (y - cy) * k),
    ]
    const route = points.map(xy)
    const d = 'M' + route.join('L')
    const current = back ? from : to
    const north = portrait ? [width - 17, 16] : [383, 80]
    const signs = [[north[0] - 10, north[1] - 14, north[0] + 14, north[1] + 23]]
    function crosses(l: number, t: number, r: number, b: number) {
      return route.some(([x, y], i) => {
        if (!i || i === route.length - 1) {
          if (x >= l - 5 && x <= r + 5 && y >= t - 5 && y <= b + 5) return true
        }
        if (!i) return false
        const [ox, oy] = route[i - 1]
        if (Math.max(x, ox) < l || Math.max(y, oy) < t || Math.min(x, ox) > r || Math.min(y, oy) > b) return false
        const dx = x - ox,
          dy = y - oy
        const distance = Math.abs(dx * ((t + b) / 2 - y) - dy * ((l + r) / 2 - x))
        const radius = (Math.abs(dx) * (b - t) + Math.abs(dy) * (r - l)) / 2
        return distance <= radius
      })
    }
    function* offsets(y: number, half: number) {
      for (const dy of y < height / 2 ? [-27, 12] : [12, -27]) {
        for (const dx of [0, 10, -10, half - 5, 5 - half]) yield [dx, dy]
      }
      for (let gap = 12; gap <= 57; gap += 3) {
        for (const side of [1, -1]) {
          for (const dy of [-8, 0, -16, 7, -23]) yield [side * (half + gap), dy]
          for (const dx of [0, 14, 26, half, half + 5, half + 10, half + 15]) {
            yield [side * dx, gap]
            yield [side * dx, -gap - 15]
          }
        }
      }
    }
    function label(x: number, y: number, half: number) {
      for (const [dx, dy] of offsets(y, half)) {
        const left = x + dx - half - 1,
          right = x + dx + half + 1
        const top = y + dy - 1,
          bottom = top + 17
        if (left < 2 || right > width - 2 || top < 2 || bottom > height - 2) continue
        if (signs.some(([l, t, r, b]) => left <= r + 2 && right >= l - 2 && top <= b + 2 && bottom >= t - 2))
          continue
        if (crosses(left - 5, top - 5, right + 5, bottom + 5)) continue
        signs.push([left, top, right, bottom])
        return [dx, dy]
      }
      return [0, y < height / 2 ? -27 : 12]
    }
    const nodes = stops
      .map((z) => {
        const [x, y] = xy(AtlasArt.places[z])
        if (z !== from && z !== to) return at(x, y, circle(0, 0, 4, ink) + circle(0, 0, 2, snow))
        const color = z === current ? amber : '#63e6d5'
        const tag = name(z)
        const half = tag.length * 6 + 6
        const [dx, dy] = label(x, y, half)
        const link = Math.abs(dx) > half + 12 || dy > 15 || dy < -30
        const stem = link
          ? '<path d="M0 0L' + dx + ' ' + (dy + 7) + '" stroke="' + color + '" stroke-width="1.5"/>'
          : ''
        return at(
          x,
          y,
          stem +
            circle(0, 0, 7, ink) +
            circle(0, 0, 5, color) +
            r(dx - half - 1, dy - 1, 2 * half + 2, 17, ink) +
            r(dx - half, dy, half * 2, 15, color) +
            text(dx, dy + 12, ink, 11, tag)
        )
      })
      .join('')
    const style =
      '--ra-prev:' + was + ';--ra-part:' + part + ';--ra-start:' + was * 100 + '%;--ra-end:' + part * 100 + '%'
    const line = '<path d="' + d + '" fill="none" stroke-linecap="round" stroke-linejoin="round" '
    const chip =
      '<g class="ra-lead" style="offset-path:path(\'' +
      d +
      '\')">' +
      circle(0, 0, 9, ink) +
      circle(0, 0, 7, '#ffd15f') +
      r(-4, -3, 8, 6, ink) +
      r(-3, -2, 6, 2, snow) +
      r(-3, 2, 2, 2, ink) +
      r(1, 2, 2, 2, ink) +
      '</g>'
    const map =
      '<image href="art/atlas.png" x="' +
      origin[0] +
      '" y="' +
      origin[1] +
      '" width="' +
      AtlasArt.width * k +
      '" height="' +
      AtlasArt.height * k +
      '"/>'
    return (
      '<svg viewBox="0 0 ' +
      width +
      ' ' +
      height +
      '" style="' +
      style +
      '" role="img" aria-label="' +
      deps.htmlText(stops.map(name).join('到') + (back ? '，折返' : '')) +
      '">' +
      r(0, 0, width, height, '#173752') +
      map +
      r(0, 0, width, height, '#0819359c') +
      many(Math.ceil(width / 36), (i) => r(i * 36, 0, 1, height, '#aadfff12')) +
      many(Math.ceil(height / 36), (i) => r(0, i * 36, width, 1, '#aadfff12')) +
      line +
      'stroke="#08182a" stroke-width="9"/>' +
      line +
      'stroke="#ddeefe" stroke-width="4" stroke-dasharray="3 6"/>' +
      line +
      'stroke="#6beacc" stroke-width="4" pathLength="1" class="ra-trace"/>' +
      nodes +
      chip +
      at(
        north[0],
        north[1],
        path(snow, 'M-5 8L0 -7L5 8L0 5Z') + path(ice, 'M0 -7L5 8L0 5Z') + text(0, 19, snow, 10, '北')
      ) +
      '</svg>'
    )
  }

  function navigator(p: Scene) {
    const extra = p.stage === 'arrive' ? '<template>' + chart(p, true) + '</template>' : ''
    return '<div class="ra-scene ra-chart">' + chart(p, false) + extra + '</div>'
  }

  function buttons(views: string[][]) {
    const icons = [
      'M2 14L6 4H11L15 14M8.5 4V7M8.5 10V13',
      'M2 4L6 2L11 4L15 2V13L11 15L6 13L2 15ZM6 2V13M11 4V15',
      'M2 5L8.5 2L15 5V12L8.5 15L2 12ZM2 5L8.5 8L15 5M8.5 8V15M5 3.5L11.5 6.5',
      'M2 2V7H7M2 7A6 6 0 1 1 3 12',
    ]
    const btn = (label: string, i: number | 'replay', extra: string) =>
      '<button type="button" data-ra-mode="' +
      i +
      '" ' +
      extra +
      '>' +
      '<svg aria-hidden="true" viewBox="0 0 17 17"><path d="' +
      (i === 3 ? 'M1 9L8 2L16 9M3 8V15H14V8' : icons[i === 'replay' ? 3 : i]) +
      '"/></svg><span>' +
      label +
      '</span></button>'
    return (
      '<div class="ra-modes" role="group" aria-label="行程视角">' +
      views.map(([label], i) => (label ? btn(label, i, 'aria-pressed="' + (i === 0) + '"') : '')).join('') +
      btn('重播', 'replay', 'class="ra-replay" aria-label="重播当前镜头"') +
      '</div>'
    )
  }
  const reading = (main: string, sub: string) =>
    '<div class="ra-reading"><strong>' +
    deps.htmlText(main) +
    '</strong><span>' +
    deps.htmlText(sub) +
    '</span></div>'
  function freight(s: State, p: Scene) {
    const count = s.loaded ? required(s.job).count : 0
    const cut = deps.Cargo.own(s)
    const main = p.unload ? '已卸 ' + required(p.unload).count + ' 笼' : count ? '在厢 ' + count + ' 笼' : '空厢'
    const cabin = s.cabin?.temp
    const temp = Number.isFinite(cabin) ? '厢内 ' + Math.round(required(cabin)) + '°C' : ''
    const floor = s.odor >= 2 ? '垫布有腥味' : s.odor ? '垫布沾水' : s.liner ? '防水内衬' : deps.W.bedName(s)
    const door = s.door >= 4 ? '锁扣发涩' : ''
    return (
      '<div class="ra-scene ra-cut">' +
      cut +
      '</div>' +
      reading(main, [temp, door || floor].filter(Boolean).join(' · '))
    )
  }
  function film(s: State, p: Scene) {
    const { part, stage, weather: w, wasWeather, depart, back, bus, stops } = p
    const driving = stage === 'road' || stage === 'haul'
    const cab = p.cockpit
    const hero = cab
      ? deps.Cockpit.view(s, cab, depart)
      : driving
        ? view(s, p) + (depart ? street(s, p, true) : '')
        : street(s, p)
    const cause =
      stage === 'rest'
        ? '服务区暖房'
        : stage === 'load'
          ? required(s.job).count + ' 笼已装好'
          : stage === 'unload'
            ? required(p.unload).count + ' 笼已卸下'
            : stage === 'arrive'
              ? (p.arrivalTurn ? p.arrivalTurn + ' · ' : '') + (back ? '折返' : '抵达') + name(s.loc)
              : stage === 'haul' && !cab
                ? '行车记录' + (p.condition ? ' · ' + p.condition : '')
                : p.condition || (bus ? '公交' : '行车') + '途中'
    const wind =
      w.gust >= 12
        ? '阵风 ' + Math.round(w.gust) + ' m/s'
        : w.visibility < 3
          ? '视距 ' + w.visibility + ' km'
          : Math.round(w.temp) + '°C'
    const sky = (wasWeather.sky === w.sky ? '' : wasWeather.sky + '转') + w.sky
    const wipe =
      driving && !bus && !cab
        ? '<button type="button" data-ra-mode="4" class="ra-wipe" aria-label="拨动雨刷">' +
          '<svg viewBox="0 0 24 18" aria-hidden="true"><path d="M2 5Q12 0 22 5L18 13Q12 10 6 13ZM12 14L19 6M14 5L21 8"/></svg></button>'
        : ''
    const modes = [
      [
        cab || driving
          ? '前窗'
          : stage === 'load' || stage === 'unload'
            ? '月台'
            : stage === 'rest'
              ? '暖房'
              : '街口',
        '<div class="ra-shot">' + hero + wipe + '</div>' + (cab ? '' : reading(cause, sky + ' · ' + wind)),
      ],
    ]
    if (stops.length > 1) {
      const label =
        cab && cab.reverse
          ? '回程中'
          : back
            ? '已折返'
            : stage === 'load'
              ? '待出发'
              : stage === 'haul'
                ? '工时 ' + Math.floor(part * 100) + '%'
                : part === 1
                  ? '已抵达'
                  : '已行 ' + Math.round(part * 100) + '%'
      modes.push(['导航', navigator(p) + reading(label, stops.map(name).join(' › '))])
    } else modes.push(['', ''])
    if (!bus) modes.push(['货厢', freight(s, p)])
    if (cab && stage === 'rest') modes.push(['暖房', street(s, p)])
    return (
      '<section class="ra-film" aria-label="沿途画面">' +
      buttons(modes) +
      modes
        .map(([label, body], i) =>
          label ? '<div data-ra-shot="' + i + '" ' + (i ? 'hidden' : '') + '>' + body + '</div>' : ''
        )
        .join('') +
      '</section>'
    )
  }

  globalThis.document?.addEventListener('click', (e) => {
    const btn = closest(e.target, '[data-ra-mode]')
    const film = btn?.closest('.ra-film')
    if (!btn || !film || film.closest('[inert]')) return
    const mode = btn.dataset.raMode
    if (mode === '4') {
      for (const blade of film.querySelectorAll('.ra-wiper')) {
        blade
          .getAnimations()
          .filter((a) => a.id === 'manual')
          .forEach((a) => a.cancel())
        blade.animate(
          [{ transform: 'rotate(-1deg)' }, { transform: 'rotate(48deg)' }, { transform: 'rotate(-1deg)' }],
          { duration: 820, easing: 'steps(24)', id: 'manual' }
        )
      }
      return
    }
    if (mode === 'replay') {
      const shot = element(film, '[data-ra-shot]:not([hidden])')
      for (const animation of shot.getAnimations({ subtree: true })) animation.currentTime = 0
      return
    }
    select(film, btn)
  })
  function select(film: Element, btn: HTMLElement) {
    const mode = btn.dataset.raMode
    for (const b of film.querySelectorAll('.ra-modes [aria-pressed]'))
      b.setAttribute('aria-pressed', String(b === btn))
    for (const el of film.querySelectorAll<HTMLElement>('[data-ra-shot]')) el.hidden = el.dataset.raShot !== mode
  }
  return Object.freeze({ view, film, select })
}
export type RoadArtApi = ReturnType<typeof createRoadArt>
