import type { WorldState as State } from './state'
import type { GarageApi } from './garage'
import type { MotorpoolApi } from './motorpool'
import { day as dayOf, clock, minute, end, date, pad } from './calendar.ts'
import { AtlasArt } from './atlas-art.ts'
import { required } from './garage-state.ts'
type Save = State | null | undefined
type Current = { sky: string; wind: number; temp?: number; storm?: boolean }
type Dependencies = {
  Garage: GarageApi
  Motorpool: MotorpoolApi
  W: { weather(s: State, t: number, z: number): Current; zones: readonly (readonly [string, ...unknown[]])[] }
}
type Ui = { act: (...args: string[]) => string; I: (name: string) => string }

export function createMasthead(deps: Dependencies) {
  const blocks = [
    'arrival',
    'port',
    'alley',
    'neon',
    'rail',
    'rail',
    'port',
    'port',
    'school',
    'alley',
    'rail',
    'neon',
    'rail',
    'port',
    'alley',
    'neon',
    'rail',
    'rail',
    'port',
    'port',
    'school',
    'school',
    'rail',
    'neon',
  ]
  const anchor: Record<string, number> = {
    arrival: 68,
    built: 84,
    freeze: 75,
    empty: 69,
    electric: 68,
    school: 64,
    neon: 69,
  }

  const source = (key: string) => 'art/title' + (key === 'title' ? '' : '-' + key) + '.png'
  function select(s: Save, current: Current, night: boolean, z: number) {
    if (!s) return 'title'
    if (s.mode === 'office') return 'arrival'
    if (deps.Garage.model(s) === 'none') return 'empty'
    if ((current.temp ?? 0) <= -30 || (current.storm && (current.temp ?? 0) <= -14)) return 'freeze'
    if (deps.Motorpool.profile(s)?.drive === 'electric') return 'electric'
    const gear = s.retrofit?.installed
    if (gear && (gear.unit || gear.floor || gear.pane || gear.liner)) return 'built'
    if (night && z === 0) return 'title'
    if (night && [9, 10, 22].includes(z)) return 'neon'
    if (!night && z === 23) return 'alley'
    return blocks[z] || 'title'
  }
  function scene(s: Save) {
    const z = s?.mode === 'office' ? 0 : (s?.workZone ?? s?.loc ?? 0)
    const t = s ? Math.min(s.t, end - 60) : 0
    const current = s ? deps.W.weather(s, t, z) : { sky: '小雪', wind: 2 }
    const night = s ? minute({ t }) < 360 || minute({ t }) >= 1080 : false
    const key = select(s, current, night, z)
    const coords = AtlasArt.places[z]
    return {
      key,
      src: source(key),
      focus: anchor[key] || 67,
      loc: z,
      name: deps.W.zones[z][0],
      coords: coords?.map((n) => String(n).padStart(4, '0')),
      night,
      day: s ? dayOf({ t }) : 0,
      date: date(t),
      time: clock(t),
      temp: current.temp,
      sky: current.sky,
      wind: current.wind,
    }
  }
  const print = (() => {
    const ink = '#061327'
    const deep = '#142437'
    const sea = '#36627a'
    const ice = '#f3fdff'
    const frost = '#b1dfeb'
    const shade = '#6399b7'
    const path = (d: string, color: string) => '<path fill="' + color + '" d="' + d + '"/>'
    const bar = (color: string, ...segments: number[][]) =>
      path(segments.map(([x, y, w, h]) => 'M' + x + ' ' + y + 'h' + w + 'v' + h + 'h-' + w + 'Z').join(''), color)
    const translate = (x: number, y: number, art: string) =>
      '<g transform="translate(' + x + ' ' + y + ')">' + art + '</g>'
    const group = (name: string, art: string) => '<g class="mh-' + name + '">' + art + '</g>'
    const symbol = (name: string, art: string) => '<g id="brr-' + name + '">' + art + '</g>'
    const use = (name: string, fill = '', edge = '', w = 0, offset = 0) =>
      '<use href="#brr-' +
      name +
      '"' +
      (fill ? ' fill="' + fill + '"' : '') +
      (edge ? ' stroke="' + edge + '" stroke-width="' + w + '" stroke-linejoin="round"' : '') +
      (offset ? ' y="' + offset + '"' : '') +
      '/>'
    const both = (x: number, y: number, art: string) => translate(x, y, art) + translate(300 - x, y, art)
    const cut = (x: number, y: number, w: number, h: number, r: number, c: string) =>
      path(
        'M' +
          (x + r) +
          ' ' +
          y +
          'h' +
          (w - r * 2) +
          'v' +
          r / 2 +
          'h' +
          r / 2 +
          'v' +
          r / 2 +
          'h' +
          r / 2 +
          'v' +
          (h - r * 2) +
          'h-' +
          r / 2 +
          'v' +
          r / 2 +
          'h-' +
          r / 2 +
          'v' +
          r / 2 +
          'h-' +
          (w - r * 2) +
          'v-' +
          r / 2 +
          'h-' +
          r / 2 +
          'v-' +
          r / 2 +
          'h-' +
          r / 2 +
          'v-' +
          (h - r * 2) +
          'h' +
          r / 2 +
          'v-' +
          r / 2 +
          'h' +
          r / 2 +
          'Z',
        c
      )
    const screw =
      cut(-4, -3, 8, 8, 2, ink) +
      cut(-3, -3, 6, 6, 2, '#a78964') +
      bar('#ffdeb0', [-2, -3, 4, 1], [-3, -2, 1, 2]) +
      bar('#473f45', [-2, 1, 2, 1], [-1, 0, 2, 1], [0, -1, 2, 1])
    const anchor =
      bar(ink, [-5, 3, 10, 38], [-9, 0, 18, 9], [-7, 11, 14, 6], [-7, 24, 14, 6], [-10, 29, 20, 12]) +
      bar('#36516a', [-3, 6, 6, 27], [-7, 1, 14, 6], [-5, 11, 10, 4], [-5, 24, 10, 4]) +
      bar('#8eb8c5', [-2, 9, 2, 14], [-7, 1, 9, 2], [-5, 11, 7, 1], [-5, 24, 7, 1], [-2, 28, 2, 4]) +
      bar('#253b56', [0, 12, 2, 12], [-7, 32, 14, 5]) +
      bar('#bc956a', [-6, 13, 12, 2], [-5, 26, 10, 2]) +
      bar('#dff5ff', [-5, 1, 6, 1], [-3, 11, 4, 1], [-2, 17, 1, 3]) +
      translate(0, 4, screw)
    const pin =
      bar(ink, [-9, 0, 18, 17], [-12, 4, 24, 11]) +
      bar('#374355', [-7, 1, 14, 15], [-10, 5, 20, 8]) +
      bar('#a98062', [-7, 1, 14, 2], [-10, 5, 3, 8]) +
      bar('#8baabb', [4, 1, 3, 2], [-5, 4, 4, 2]) +
      translate(0, 8, screw)
    const steel =
      cut(2, 43, 296, 128, 16, ink) +
      cut(5, 44, 290, 124, 16, '#142635') +
      cut(8, 50, 284, 115, 12, '#573d36') +
      bar('#8e5d40', [14, 145, 272, 15], [23, 163, 245, 2]) +
      bar('#271f29', [26, 164, 18, 3], [145, 161, 8, 4], [231, 163, 4, 2], [243, 163, 10, 2]) +
      bar('#bd8652', [44, 164, 20, 2], [150, 163, 56, 2], [12, 153, 2, 3]) +
      cut(2, 37, 296, 127, 16, ink) +
      cut(5, 39, 290, 122, 14, '#688994') +
      cut(6, 40, 288, 119, 14, '#d1995f') +
      cut(7, 41, 286, 117, 14, '#ffda92') +
      cut(9, 43, 282, 113, 12, '#80492f') +
      cut(10, 45, 280, 110, 12, deep) +
      cut(12, 46, 276, 107, 10, '#316071') +
      cut(14, 48, 272, 103, 10, ink) +
      cut(16, 50, 268, 99, 8, '#15354b') +
      path('M16 58h4v-5h5v-3h106v3H80v2H42v2H26v12H16ZM251 50h25v4h5v6h3v29h-3V65h-2V55h-28Z', sea) +
      path('M17 94h4v43h7v7h61v2h91v-2h70v-2h26v-16h8v16h-4v4h-5v3H25v-3h-4v-5h-4Z', '#0e2336') +
      bar(
        '#21445a',
        [27, 51, 28, 2],
        [135, 52, 29, 1],
        [16, 74, 5, 3],
        [16, 88, 5, 2],
        [278, 97, 6, 1],
        [222, 141, 44, 2],
        [119, 145, 29, 1]
      ) +
      bar('#132e45', [26, 58, 243, 2], [64, 54, 31, 1], [21, 123, 251, 3], [21, 140, 8, 1], [238, 138, 38, 1]) +
      bar(
        '#864631',
        [9, 61, 2, 26],
        [8, 87, 2, 6],
        [289, 131, 3, 7],
        [182, 157, 31, 2],
        [82, 157, 5, 2],
        [34, 157, 14, 2]
      ) +
      bar(
        '#fffad3',
        [14, 46, 5, 2],
        [8, 87, 1, 16],
        [292, 61, 2, 18],
        [12, 147, 3, 3],
        [251, 156, 20, 1],
        [83, 156, 32, 1]
      ) +
      both(17, 52, screw) +
      both(17, 147, screw)
    const bowl = 'M0 0H34V3H39V8H43V29H40V34H36V38'
    const counter = 'M14 13H26V16H29V28H26V31H14Z'
    const letter = (d: string) => '<path fill-rule="evenodd" d="' + d + '"/>'
    const B = letter(bowl + 'H40V42H44V65H40V70H35V74H0Z' + counter + 'M14 43H27V46H30V58H27V61H14Z')
    const R = letter(
      'M0 0H34V3H39V8H43V33H40V38H36V42H31V45H34V50H37V56H40V62H43V68H45V74H29V68H26V62H23V56H20V50H17V45H14V74H0Z' +
        counter
    )
    const amp = letter(
      'M10 0H31V3H35V7H39V25H35V29H31V33H27V37H23V41H27V45H31V40H35V35H47V43H43V49H39V54H35V57H39V61H43V65H47V74H37V71H33V67H30V70H26V74H8V70H4V66H0V45H4V40H8V35H12V32H8V28H4V22H2V10H5V5H10ZM15 11H26V14H29V22H26V25H22V29H18V25H15V21H13V14H15ZM15 46H18V50H22V54H26V58H22V62H13V59H11V50H15Z'
    )
    const brr = (b: string, r: string) =>
      translate(23, 60, b) + translate(75, 60, r) + translate(126, 60, r) + translate(233, 60, b)
    const face = brr(B, R)
    const knot = translate(178, 60, amp)
    const rim = brr(
      path('M0 0h34v2H2v70H0ZM14 31h12v2H14ZM14 61h13v2H14ZM36 38h4v2h-4ZM39 8h4v2h-4Z', ice),
      path('M0 0h34v2H2v70H0ZM14 31h12v2H14ZM31 45h3v2h-3ZM39 8h4v2h-4Z', ice)
    )
    const points = (n: number, x: number, y: number, dx: number, dy: number) =>
      Array.from({ length: n }, (_, i) => [x + i * dx, y + i * dy])
    const bulbs = (xy: number[][], socket: string, glass: string, heart: string) =>
      bar(socket, ...xy.map(([x, y]) => [x - 3, y - 3, 6, 7])) +
      bar(glass, ...xy.map(([x, y]) => [x - 2, y - 2, 4, 4])) +
      bar(heart, ...xy.map(([x, y]) => [x - 1, y - 2, 2, 3]))
    const p = [...points(7, 7, 7, 0, 10), [17, 7], [27, 7], [36, 13], [36, 23], [32, 32], [24, 37], [15, 37]]
    const bp = [...p, [35, 42], [37, 52], [35, 62], [26, 67], [16, 67]]
    const rp = [...p, [24, 46], [28, 54], [32, 62], [36, 69]]
    const ap = [
      [11, 11],
      [19, 6],
      [28, 6],
      [34, 13],
      [33, 22],
      [26, 30],
      [12, 22],
      [16, 31],
      [20, 40],
      [27, 49],
      [33, 58],
      [41, 67],
      [10, 41],
      [6, 50],
      [6, 59],
      [12, 67],
      [21, 68],
      [37, 47],
      [42, 39],
    ]
    const clearLights = brr(
      bulbs(bp, '#f8ad54', '#fffbd1', '#fffffb'),
      bulbs(rp, '#f8ad54', '#fffbd1', '#fffffb')
    )
    const redLights = translate(178, 60, bulbs(ap, '#f54425', '#ffb735', '#fff7c1'))
    const housing =
      use('case', ink, ink, 6, 4) +
      use('case', '#73351e', '#3e2228', 4, 3) +
      use('case', '#b97542', '#a25734', 3, 1) +
      use('case', '#928c79', '#e5bf91', 1) +
      use('knot', '#8a3b2c', '#d67342', 1)
    const letters = group(
      'lamps',
      use('face', '#ffe8a6', '#ffb741', 1) + use('knot', '#ff7541', '#ff4d23', 1) + rim + clearLights + redLights
    )
    const flare = (name: string, x: number, y: number, color: string) =>
      '<radialGradient id="brr-' +
      name +
      '" cx="' +
      x +
      '%" cy="' +
      y +
      '%" r="50%"><stop stop-color="' +
      color +
      '" stop-opacity=".7"/><stop offset=".53" stop-color="' +
      color +
      '" stop-opacity=".28"/><stop offset="1" stop-color="' +
      color +
      '" stop-opacity="0"/></radialGradient>'
    const aura = group(
      'aura',
      bar('url(#brr-aureole)', [-25, 4, 350, 194]) + bar('url(#brr-rose)', [134, 24, 134, 169])
    )
    const defs =
      '<defs>' +
      symbol('face', face) +
      symbol('knot', knot) +
      symbol('case', use('face') + use('knot')) +
      flare('aureole', 50, 50, '#ff9937') +
      flare('rose', 50, 50, '#fc4d1a') +
      flare('cerulean', 50, 50, '#33d4fc') +
      '</defs>'
    const bed =
      bar(
        '#bff7ed',
        [-21, -10, 4, 22],
        [-18, 2, 39, 4],
        [17, 4, 4, 8],
        [-14, -5, 7, 6],
        [-5, -6, 22, 7],
        [17, -4, 4, 5]
      ) +
      bar('#51b7bc', [-21, 6, 4, 3], [17, 6, 4, 3], [-16, 5, 33, 1], [17, -2, 4, 3]) +
      bar('#f6fff4', [-14, -5, 6, 3], [-5, -6, 19, 2], [-21, -10, 3, 2])
    const crown =
      cut(102, 9, 96, 39, 10, ink) +
      cut(105, 10, 90, 36, 10, '#548296') +
      cut(107, 11, 86, 34, 8, '#cbe5e2') +
      cut(109, 13, 82, 31, 8, '#142e42') +
      cut(111, 14, 78, 28, 6, '#305467') +
      cut(112, 15, 76, 26, 6, '#092537') +
      both(119, 27, screw) +
      translate(150, 28, bed) +
      group('aura', bar('url(#brr-cerulean)', [91, -10, 118, 75])) +
      bar('#ae8062', [109, 44, 82, 2], [114, 46, 72, 2]) +
      bar('#fff1bd', [110, 44, 30, 1], [168, 44, 14, 1])
    const rail =
      bar(ink, [112, 163, 6, 9], [182, 163, 6, 9]) +
      bar('#dc9454', [113, 164, 2, 8], [183, 164, 2, 8]) +
      bar('#ffe0aa', [113, 166, 2, 4], [183, 166, 2, 4])
    const sign =
      bar(ink, [-38, -8, 6, 11], [32, -8, 6, 11]) +
      bar('#bf835a', [-37, -7, 2, 7], [33, -7, 2, 7]) +
      cut(-46, -2, 92, 36, 8, ink) +
      cut(-44, 0, 88, 31, 6, '#e2a46a') +
      cut(-42, 2, 84, 27, 6, '#692f2c') +
      cut(-41, 3, 82, 25, 4, '#241c28') +
      translate(-34, 15, screw) +
      translate(34, 15, screw)
    const guest = bar(
      '#ffb17f',
      [9, 0, 4, 2],
      [1, 2, 20, 2],
      [1, 4, 2, 3],
      [19, 4, 2, 3],
      [7, 5, 3, 2],
      [6, 7, 11, 2],
      [4, 9, 3, 2],
      [8, 9, 3, 2],
      [13, 9, 3, 2],
      [10, 11, 4, 2],
      [6, 12, 4, 2],
      [14, 12, 4, 2],
      [1, 14, 5, 2],
      [18, 14, 3, 2],
      [5, 15, 13, 2],
      [5, 17, 2, 4],
      [16, 17, 2, 4],
      [5, 21, 13, 2]
    )
    const full = bar(
      '#ffb17f',
      [0, 1, 3, 2],
      [2, 3, 2, 2],
      [0, 8, 3, 2],
      [2, 10, 2, 2],
      [0, 19, 2, 3],
      [2, 16, 2, 3],
      [3, 14, 2, 2],
      [5, 2, 17, 2],
      [8, 0, 2, 6],
      [17, 0, 2, 6],
      [5, 7, 17, 2],
      [5, 11, 17, 2],
      [5, 13, 2, 10],
      [20, 13, 2, 10],
      [18, 21, 2, 2],
      [10, 9, 2, 8],
      [15, 9, 2, 8],
      [8, 17, 2, 2],
      [12, 17, 3, 2],
      [17, 17, 2, 2]
    )
    const vacancy = group(
      'vacancy',
      translate(
        150,
        175,
        sign +
          group(
            'red',
            bar('url(#brr-rose)', [-53, -20, 106, 66]) + translate(-24, 3, guest) + translate(2, 3, full)
          )
      )
    )
    const bulbsOuter = [
      ...points(19, 33, 52, 13, 0),
      ...points(19, 33, 146, 13, 0),
      ...points(5, 13, 67, 0, 16),
      ...points(5, 287, 67, 0, 16),
    ]
    const sockets = bar(ink, ...bulbsOuter.map(([x, y]) => [x - 3, y - 3, 6, 7]))
    const border = group('trim', bulbs(bulbsOuter, '#ab612a', '#ffe599', '#fffad2'))
    const snow =
      path(
        'M5 49V39H9V35H22V33H32V29H46V28H53V30H64V34H82V33H94V36H109V41H96V43H81V40H51V42H33V41H29V44H17V46H12V49Z',
        shade
      ) +
      path(
        'M5 45V39H9V35H22V33H32V29H46V28H53V30H64V34H82V33H94V36H108V39H98V40H83V38H52V40H35V39H26V42H15V44Z',
        ice
      ) +
      path(
        'M181 39H193V35H214V32H227V31H241V32H246V29H255V31H264V34H276V37H289V39H294V42H296V52H291V47H285V43H271V44H253V41H219V43H206V41H194V42H181Z',
        shade
      ) +
      path(
        'M184 39H193V35H214V32H227V31H241V32H246V29H255V31H264V34H276V37H289V39H294V45H290V42H271V41H253V39H219V41H208V39Z',
        ice
      ) +
      bar(
        frost,
        [7, 40, 9, 3],
        [15, 37, 10, 4],
        [29, 38, 22, 3],
        [47, 34, 22, 3],
        [75, 37, 9, 3],
        [87, 35, 6, 2],
        [197, 37, 22, 3],
        [231, 37, 19, 2],
        [272, 38, 9, 3],
        [293, 45, 3, 4]
      ) +
      bar(
        shade,
        [10, 45, 3, 16],
        [11, 57, 1, 8],
        [24, 41, 3, 8],
        [56, 40, 3, 7],
        [57, 46, 1, 4],
        [85, 39, 2, 6],
        [272, 41, 3, 7],
        [283, 41, 3, 12],
        [284, 52, 1, 5],
        [291, 42, 3, 13]
      ) +
      bar(frost, [9, 44, 2, 13], [24, 43, 1, 4], [56, 41, 2, 4], [283, 42, 2, 8], [291, 45, 1, 7]) +
      bar(ice, [26, 32, 6, 2], [32, 31, 8, 1], [232, 31, 3, 2], [7, 44, 3, 3], [9, 47, 1, 6], [282, 41, 2, 5]) +
      path(
        'M103 18V12H107V9H113V6H124V5H130V7H142V8H154V5H166V3H178V6H188V8H194V12H198V22H193V16H180V14H167V16H151V13H133V15H117V13H110V18Z',
        shade
      ) +
      path(
        'M103 16V12H107V9H113V6H124V5H130V7H142V8H154V5H166V3H178V6H188V8H194V12H197V16H193V13H180V11H169V13H155V11H133V12H114V11H109V16Z',
        ice
      ) +
      bar(
        frost,
        [106, 13, 5, 3],
        [116, 10, 11, 2],
        [140, 10, 13, 3],
        [151, 10, 8, 4],
        [172, 7, 10, 3],
        [185, 10, 7, 3],
        [194, 14, 3, 5]
      ) +
      bar('#f5ffff', [117, 5, 7, 1], [155, 5, 11, 2], [168, 2, 5, 2], [166, 8, 6, 2])
    const drift =
      group(
        'snow-left',
        bar(ice, [5, 44, 3, 3], [1, 54, 2, 2], [11, 47, 3, 2], [17, 44, 2, 2], [29, 42, 3, 2], [8, 61, 1, 1])
      ) +
      group(
        'snow-right',
        bar(
          frost,
          [288, 45, 3, 2],
          [295, 47, 4, 3],
          [298, 40, 1, 1],
          [295, 53, 1, 2],
          [291, 51, 2, 2],
          [277, 44, 2, 2]
        )
      )
    const board =
      steel +
      crown +
      sockets +
      border +
      housing +
      aura +
      letters +
      both(53, 24, pin) +
      snow +
      drift +
      rail +
      vacancy
    return (
      '<svg class="logo" role="img" aria-label="BRR&amp;B" viewBox="0 0 300 211" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg">' +
      defs +
      both(53, 0, anchor) +
      group('brr', board) +
      '</svg>'
    )
  })()
  const arrow =
    '<svg class="mh-arrow" viewBox="0 0 13 16" aria-hidden="true"><path fill="currentColor" d="M0 0h5v2h3v2h2v2h2v4h-2v2H8v2H5v2H0v-3h3v-2h2V9h2V7H5V5H3V3H0Z"/></svg>'
  const project = 'href="https://github.com/2youg1/BRRnB" target="_blank" rel="noopener noreferrer"'
  let active: { data: ReturnType<typeof scene>; save: Save } | null = null
  function view(saved: Save, { act, I }: Ui) {
    const m = active && active.save === saved ? active.data : scene(saved)
    const ended = saved?.mode === 'end'
    const button = (id: string, icon: string, label: string, slot = '') =>
      act(
        id,
        '<span class="mh-switch">' +
          I(icon) +
          '</span><b>' +
          label +
          '</b>' +
          (slot ? '<span class="mh-day">' + slot + '</span>' : '') +
          arrow,
        'mh-key' + (id === 'continue' || (id === 'start' && !saved) ? ' mh-primary' : '')
      )
    const keys =
      (saved
        ? button('continue', ended ? 'list' : 'play', ended ? '查看结局' : '继续游戏', '第 ' + pad(m.day) + ' 天')
        : '') +
      button('start', saved ? 'plus' : 'play', saved ? '新的冬天' : '开始游戏') +
      button('ice', 'snow', '深冬开局') +
      (saved ? '' : button('nav:settings', 'gear', '游戏设置'))
    const settings = saved
      ? act('nav:settings', I('gear'), 'icon-btn mh-settings', 'aria-label="游戏设置" title="游戏设置"')
      : ''
    const marks = m.coords ? '<span class="mh-coords">X ' + m.coords[0] + '　Y ' + m.coords[1] + '</span>' : ''
    const sky = m.sky === '晴' ? 'sun' : m.sky === '多云' ? 'cloud' : 'snow'
    const readout = saved
      ? '<div class="mh-data"><span>' +
        m.date.year +
        ' · ' +
        m.date.md +
        '　' +
        m.time +
        '</span><span>' +
        I(sky) +
        m.sky +
        ' ' +
        Math.round(m.temp ?? 0)
          .toString()
          .replace('-', '−') +
        '°C</span></div>'
      : ''
    return (
      '<div class="titlebox" data-plate="' +
      m.key +
      '"><h1 class="titlemark">' +
      print +
      '</h1>' +
      '<nav class="menu" aria-label="主菜单">' +
      keys +
      '</nav></div>' +
      settings +
      '<nav class="mh-project" aria-label="GitHub 仓库">' +
      '<a class="mh-star" ' +
      project +
      '><span aria-hidden="true">★</span> 给项目点点 Star</a>' +
      '<a class="mh-latest" ' +
      project +
      '>获取最新版 <span aria-hidden="true">↗</span></a></nav>' +
      '<footer class="mh-stamp"><div class="mh-footer"><div class="mh-position">' +
      I('pin') +
      '<b>上南泽市</b><i></i><span>' +
      (saved ? m.name : '2030 年冬') +
      '</span>' +
      marks +
      '</div>' +
      readout +
      '</div><small class="mh-notice">本游戏全部原创源码按 MPL-2.0 开源，在 GitHub 免费分发</small></footer>'
    )
  }
  function mount(save: Save, still: boolean) {
    const art = required(document.getElementById('art'))
    const data = scene(save)
    const same = data.key === active?.data.key
    if (!active || !same) active = { data, save }
    active.data = data
    active.save = save
    art.dataset.plate = data.key
    art.style.setProperty('--mh-focus', data.focus + '%')
    art.style.setProperty('--mh-image', 'url("' + data.src + '")')
    art.toggleAttribute('data-night', data.night)
    if (same) return
    const token = active
    const image = new Image()
    image.fetchPriority = 'high'
    image.src = data.src
    const ready = () => {
      if (token === active) art.removeAttribute('data-printing')
    }
    const fallback = () => {
      if (token !== active) return
      art.style.removeProperty('--mh-image')
      ready()
    }
    if (image.decode) {
      if (!still) art.setAttribute('data-printing', '')
      image.decode().then(ready, fallback)
    } else image.onerror = fallback
  }
  function clear() {
    if (!active) return
    active = null
    const art = required(document.getElementById('art'))
    art.style.removeProperty('--mh-image')
    art.style.removeProperty('--mh-focus')
    for (const name of ['plate', 'printing', 'night']) art.removeAttribute('data-' + name)
  }
  return Object.freeze({ scene, view, mount, clear, current: () => active?.data })
}
export type MastheadApi = ReturnType<typeof createMasthead>
