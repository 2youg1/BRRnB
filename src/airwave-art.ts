import type { WorldState as State, SeedApi } from './state'
type Dependencies = {
  W: { weather(s: State): { storm: boolean; sky: string }; daylight(s: State): boolean }
  WorldSeed: SeedApi
  Expressions: { photo(s: State, look?: number): string }
}
export function createAirwaveArt(deps: Dependencies) {
  const times = (n: number, f: (i: number) => string) => Array.from({ length: n }, (_, i) => f(i)).join('')
  const svg = (name: string, w: number, h: number, body: string) =>
    '<svg class="aw-' +
    name +
    '" aria-hidden="true" shape-rendering="crispEdges" preserveAspectRatio="none" viewBox="0 0 ' +
    w +
    ' ' +
    h +
    '">' +
    body +
    '</svg>'
  const path = (d: string, c: string) => '<path fill="#' + c + '" d="' + d + '"/>'
  const box = (x: number, y: number, w: number, h: number, c: string) =>
    path('M' + x + ' ' + y + 'h' + w + 'v' + h + 'h-' + w + 'z', c)
  const ink = '0a1525',
    blue = '496173',
    steel = '87a0a0',
    gold = 'f6b963',
    paper = 'ffedc4'
  function glass(s: State, q: { read?: boolean; back?: boolean }) {
    const z = s.loc
    const ice = deps.W.weather(s)
    const draw = deps.WorldSeed.stream(s.seed, 'airwave.glass', z)
    const wet = ice.storm || ice.sky === '小雪'
    const specks = times(
      wet ? 48 : 12,
      (i) =>
        '<i style="left:' +
        draw(100) +
        '%;top:' +
        draw(90) +
        '%;--lag:-' +
        draw(8000) +
        'ms;--size:' +
        (1 + (i % 3)) +
        'px"></i>'
    )
    const rim = svg(
      'rim',
      480,
      120,
      path('M0 0H480V5H444V9H36V5H0ZM0 1H44L10 120H0ZM480 1H436L470 120H480Z', ink) +
        path('M0 6H34L0 118ZM480 6H446L480 118Z', '263548') +
        path('M0 5H25L0 92ZM480 5H455L480 92Z', blue) +
        path('M44 9H436V11H266V16H218V11H44Z', '131f2f') +
        path('M49 11H94L61 96H29ZM97 11H105L76 96H68ZM344 11H400L370 90H315Z', 'ceede716') +
        path('M13 100L68 93H404L468 100V120H13Z', ink) +
        path('M14 100L71 95H404L466 100V119H14Z', '303d4d') +
        path('M22 99H459V101H22Z', '738293') +
        path('M53 98L151 65H158L63 100ZM287 98L386 65H393L296 100Z', '112337') +
        path('M107 81L167 60L168 61L108 83ZM342 81L402 60L403 61L343 83Z', '0c1322') +
        times(28, (i) => box(36 + i * 15, 103, 9, 2, '131f2f')) +
        path('M0 107H480V120H0Z', '172438') +
        box(0, 108, 480, 2, '2e4356')
    )
    const charm = svg(
      'charm',
      42,
      74,
      box(21, 0, 1, 33, '67382b') +
        box(22, 0, 1, 33, gold) +
        box(18, 27, 8, 6, ink) +
        box(19, 28, 6, 4, 'c95539') +
        path('M5 35H12V38H16V35H22V32H30V35H35V39H39V46H34V49H31V53H27V58H19V50H15V47H11V51H5Z', ink) +
        path('M7 38H11V41H16V38H22V35H29V38H33V41H36V45H32V47H24V51H21V48H17V46H11V48H7Z', 'd4683c') +
        path('M16 43H21V45H34V46H31V48H19V46H16Z', paper) +
        box(28, 39, 3, 3, ink) +
        box(16, 40, 5, 2, gold) +
        box(23, 36, 4, 3, paper) +
        box(7, 39, 2, 8, gold) +
        box(22, 53, 2, 10, '933a2f') +
        box(19, 61, 8, 8, 'ab3724') +
        box(20, 61, 4, 8, 'ee7f36') +
        box(20, 63, 1, 8, paper)
    )
    const street =
      'background-image:url(art/streets' +
      Math.floor(z / 4) +
      '.png);background-position:' +
      (z % 2 ? '99.8%' : '.2%') +
      ' ' +
      (z % 4 >= 2 ? '99.5%' : '.5%')
    return (
      '<div class="aw-glass' +
      (deps.W.daylight(s) ? '' : ' aw-night') +
      '">' +
      '<div class="aw-street" style="' +
      street +
      '"></div><div class="aw-snow' +
      (wet ? ' aw-wet' : '') +
      '">' +
      specks +
      '</div>' +
      rim +
      '<div class="aw-mirror">' +
      deps.Expressions.photo(s, q.read ? 13 : q.back ? 8 : undefined) +
      '</div>' +
      charm +
      '</div>'
    )
  }
  function knob() {
    const marks = times(34, (i) => {
      const angle = ((-150 + (i * 300) / 33) * Math.PI) / 180
      const x = Math.round(48 + 43 * Math.sin(angle))
      const y = Math.round(48 - 43 * Math.cos(angle))
      return box(x, y, i % 3 ? 1 : 2, i % 3 ? 2 : 3, i % 3 ? '76989e' : paper)
    })
    const disk = (r: number, cy: number, c: string) =>
      times(r * 2, (i) => {
        const d = Math.round(Math.sqrt(Math.max(0, r * r - (i - r) ** 2)))
        return box(48 - d, cy - r + i, 2 * d, 1, c)
      })
    return svg(
      'knob',
      96,
      96,
      marks +
        disk(39, 51, '0b1220') +
        disk(38, 47, '020912') +
        disk(36, 47, '40536a') +
        disk(36, 45, '899fa2') +
        disk(35, 46, '203449') +
        times(48, (i) => {
          const t = (i * Math.PI) / 24
          return box(
            47 + Math.round(32 * Math.sin(t)),
            45 - Math.round(32 * Math.cos(t)),
            2,
            2,
            i < 30 ? blue : steel
          )
        }) +
        disk(29, 46, ink) +
        disk(27, 46, 'b1c5be') +
        disk(27, 48, '526778') +
        disk(25, 46, '304255') +
        disk(23, 46, '40556a') +
        disk(21, 46, '344658') +
        '<g class="aw-pointer">' +
        box(45, 17, 6, 17, ink) +
        box(46, 18, 4, 15, gold) +
        box(47, 18, 2, 12, paper) +
        box(45, 26, 1, 6, '957550') +
        '</g>' +
        disk(4, 46, ink) +
        disk(3, 45, steel)
    )
  }
  const bus = svg(
    'bus',
    112,
    38,
    box(0, 32, 112, 2, '937954') +
      box(0, 35, 58, 1, 'b69567') +
      box(69, 35, 43, 1, 'b69567') +
      times(4, (i) => path('M' + (4 + i * 25) + ' 30v-13h3v-3h3v-5h2v5h3v3h3v13Z', 'bfa273')) +
      path('M17 30V7H20V4H78V6H87V10H90V19H94V29H87V32H82V35H75V32H72V29H40V32H37V35H29V32H26V29Z', '493f38') +
      box(19, 8, 64, 17, '935137') +
      box(19, 18, 70, 5, 'ecd09d') +
      box(19, 23, 72, 3, 'c46942') +
      box(21, 6, 57, 2, 'e3bc83') +
      times(
        5,
        (i) =>
          box(21 + i * 9, 10, 7, 7, '413c37') +
          box(22 + i * 9, 11, 5, 5, '67817c') +
          box(23 + i * 9, 11, 2, 2, paper)
      ) +
      box(67, 10, 10, 16, ink) +
      box(68, 11, 3, 14, '798883') +
      box(73, 11, 3, 14, '798883') +
      box(79, 10, 8, 8, '3c595b') +
      box(80, 11, 6, 5, '88a197') +
      box(86, 20, 5, 3, 'ffe6a5') +
      times(2, (i) => box(31 + i * 46, 28, 5, 5, 'f0d096') + box(32 + i * 46, 29, 3, 3, '966448'))
  )
  const parking = svg(
    'stamp',
    112,
    38,
    box(2, 33, 107, 2, '917550') +
      box(80, 1, 23, 22, '45676d') +
      box(90, 23, 3, 10, '715b45') +
      path('M86 5h9v2h2v7h-2v1h-6v4h-3ZM89 8v4h5V8Z', paper) +
      path('M10 30V18H17V16H24V11H27V8H54V11H58V15H62V19H71V22H74V30Z', '513e34') +
      box(12, 20, 59, 8, 'b35b35') +
      box(13, 22, 58, 2, 'ecbd77') +
      box(28, 11, 10, 8, blue) +
      box(41, 11, 13, 8, blue) +
      box(28, 11, 8, 2, steel) +
      box(41, 11, 9, 2, steel) +
      box(65, 22, 7, 4, paper) +
      times(2, (i) => box(20 + i * 35, 25, 10, 9, '493f38') + box(23 + i * 35, 27, 4, 5, paper))
  )
  const scratch = svg(
    'stamp',
    112,
    38,
    box(4, 2, 104, 34, '955240') +
      box(6, 4, 100, 30, 'cb8554') +
      times(
        3,
        (i) =>
          box(10 + i * 32, 7, 28, 24, paper) +
          box(13 + i * 32, 9, 22, 19, 'd4b585') +
          path('M' + (21 + 32 * i) + ' 12h5v3h6v4h-4v6h-3v-2h-4v2h-3v-6h-3v-4h6Z', '9e543c')
      ) +
      times(11, (i) => box(12 + i * 7, 8 + ((i * 11) % 21), 7 + (i % 5), 2, '929b92')) +
      box(87, 23, 14, 7, '929b92') +
      box(83, 26, 16, 3, 'b8beb4')
  )
  const print = (paper: { type: string }) =>
    paper.type === '旧市刮票' ? scratch : paper.type === '停车日票' ? parking : bus
  const envelope = svg(
    'envelope',
    52,
    35,
    box(0, 0, 52, 35, '684e37') +
      box(1, 1, 50, 33, paper) +
      path('M2 31L25 13L50 31H2Z', 'd9b77e') +
      path('M1 3L26 25L51 3Z', 'af8858') +
      path('M1 2L26 22L51 2Z', 'f4dbad') +
      box(22, 17, 9, 8, 'b34f39') +
      box(23, 18, 6, 5, 'dd6641')
  )
  const pencil = svg(
    'pencil',
    158,
    11,
    box(12, 1, 143, 9, ink) +
      box(12, 1, 139, 7, '994137') +
      box(12, 2, 139, 4, 'e99230') +
      box(12, 2, 139, 1, paper) +
      path('M1 5L13 1V8Z', 'eab881') +
      box(0, 4, 5, 2, ink) +
      box(136, 1, 7, 8, '728885') +
      box(137, 2, 5, 3, 'b6cccc') +
      box(143, 1, 10, 7, 'bb604a')
  )
  const scale = svg(
    'ticks',
    404,
    24,
    times(201, (i) => {
      const h = i % 20 === 0 ? 20 : i % 10 === 0 ? 14 : i % 5 === 0 ? 9 : 4
      return box(2 + i * 2, 22 - h, 1, h, i % 20 ? '8bb7a9' : paper)
    })
  )
  return Object.freeze({ glass, knob: knob(), print, envelope, pencil, scale })
}
export type AirwaveArtApi = ReturnType<typeof createAirwaveArt>
