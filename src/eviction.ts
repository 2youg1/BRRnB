import type { WorldState as State } from './state'
import { WorldSeed } from './seeds.ts'
type Keyframe = [number, number?, number?, number?, number?, number?, number?]
type Timed = ReturnType<typeof clip>['timed']

const ink = '#10182d',
  coal = '#17243b',
  blue = '#2b435f',
  slate = '#455d77',
  ice = '#92bace',
  snow = '#f2f4e7'
const gold = '#ffbf55',
  cream = '#ffe5a6',
  rust = '#a74c30',
  red = '#de4638',
  white = '#fff7e5'
const skin = '#ffc089',
  jaw = '#bd715c',
  hair = '#211e30'
const r = (x: number, y: number, w: number, h: number, c: string) =>
  '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + c + '"/>'
const path = (d: string, c: string) => '<path d="' + d + '" fill="' + c + '"/>'
const g = (x: number, y: number, data: string, more = '') =>
  '<g transform="translate(' + x + ' ' + y + ')" ' + more + '>' + data + '</g>'
const label = (x: number, y: number, size: number, str: string, c: string) =>
  '<text x="' +
  x +
  '" y="' +
  y +
  '" font-size="' +
  size +
  '" fill="' +
  c +
  '" text-anchor="middle">' +
  str +
  '</text>'
const many = (n: number, fn: (i: number) => string) => Array.from({ length: n }, (_, i) => fn(i)).join('')
const silhouette = WorldSeed.parse('北岸精工')
const mod = (i: number, n: number) => WorldSeed.at(silhouette, i, 'art.office') % n
const duration = 4320

function industry() {
  const far = many(19, (i) => {
    const h = 33 + mod(i + 3, 57)
    return g(
      i * 26 - 12,
      -45 - h,
      r(0, 0, 25, h, '#7794a9') +
        r(3, -6, 12, 6, '#7794a9') +
        r(4, 0, 21, 2, '#a9bfc5') +
        many(Math.floor(h / 7), (j) => r(2, 4 + j * 7, 16, 2, j % 4 ? '#67879f' : '#afbbc1'))
    )
  })
  const crane = (x: number, y: number) =>
    g(
      x,
      y,
      r(0, -24, 6, 139, '#945e50') +
        r(2, -23, 2, 135, '#c9805e') +
        r(-56, -7, 87, 5, rust) +
        r(-56, -8, 87, 1, snow) +
        r(-7, -5, 9, 10, '#a97960') +
        r(-6, -4, 6, 5, blue) +
        r(20, -2, 10, 10, slate) +
        r(-47, -2, 1, 34, slate) +
        r(-49, 31, 5, 3, rust) +
        path('M0-24L-51-7h4L1-21L23-7h3Z', '#885e50')
    )
  const stacks = many(3, (i) =>
    g(
      176 + i * 14,
      -122 + (i % 2) * 18,
      r(0, 0, 7, 107, slate) +
        r(1, 0, 4, 65, '#a66b5d') +
        many(3, (n) => r(0, 7 + n * 16, 7, 6, '#b5cdd5')) +
        r(-1, 0, 9, 2, coal) +
        r(2, -4, 8, 4, '#ffffff77') +
        r(6, -8, 19, 4, '#ffffff77') +
        r(14, -12, 26, 5, '#ffffff66')
    )
  )
  const pole = g(
    149,
    -172,
    r(-2, -22, 6, 200, blue) +
      r(-18, -5, 39, 3, blue) +
      r(-14, 6, 32, 2, blue) +
      many(4, (j) => r(-16 + j * 11, -10, 4, 5, coal) + r(-16 + j * 11, -11, 4, 1, snow)) +
      r(-2, 60, 7, 7, gold) +
      r(-2, 70, 7, 3, gold)
  )
  return (
    r(-520, -550, 1040, 800, 'url(#ev-sky)') +
    r(75, -233, 56, 56, '#ffffdb66') +
    r(79, -229, 48, 48, '#ffffdf70') +
    r(20, -195, 186, 4, '#fff3d2a1') +
    r(47, -190, 230, 2, '#fff5daa3') +
    many(16, (i) =>
      r(20 + mod(i + 9, 382), -162 - mod(i * 97 + 4, 192), 19 + mod(i, 35), 1 + (i % 4), '#ffffff60')
    ) +
    far +
    crane(83, -104) +
    crane(256, -123) +
    stacks +
    r(0, -61, 506, 88, '#526f86') +
    many(32, (i) => r(i * 16, -55, 13, 7, i % 3 ? '#344f6a' : '#ddb381')) +
    r(0, -64, 500, 3, snow) +
    r(0, -44, 500, 2, ink) +
    r(0, -40, 500, 7, '#708da1') +
    '<path d="M-40-244Q60-166 150-181Q300-154 470-213M-40-243Q33-136 151-170Q344-119 477-165M12-172Q62-147 155-164" stroke="#364d66" stroke-width="1.1" fill="none"/>' +
    pole +
    r(-520, -28, 1040, 278, 'url(#ev-road)') +
    many(86, (i) =>
      r(
        -260 + mod(i, 518),
        -21 + mod(i * 117, 130),
        1 + mod(i * 43, 35),
        1 + (i % 2),
        i % 6 ? '#56799855' : '#ebf7eb88'
      )
    ) +
    path('M-490-20H-16L31 48H-490Z', '#34475f77') +
    r(-520, 28, 1040, 3, '#637e96') +
    r(-520, 32, 1040, 2, '#cedfea') +
    many(26, (i) => r(-281 + i * 23, 38, 17, 2, '#e3c994')) +
    path('M-430 78L-193 47H330L501 113V250H-430Z', '#26375155')
  )
}

function truck() {
  const wheel = (x: number) =>
    g(
      x,
      -4,
      path('M-11-7h4v-4H7v4h4V7H7v4H-7V7h-4Z', ink) +
        r(-7, -7, 14, 14, coal) +
        r(-6, -5, 11, 10, '#617580') +
        r(-4, -5, 8, 6, '#a4bbc1') +
        r(-2, -2, 4, 5, blue) +
        r(-9, 6, 17, 2, '#0b152a')
    )
  return g(
    86,
    -7,
    r(-10, 7, 178, 4, '#41587677') +
      r(3, -17, 147, 15, coal) +
      r(1, -21, 6, 15, ink) +
      path('M-1-12V-32H5V-38H9V-44H13V-50H17V-56H57V-73H151V-13H53V-9H37V-15H18V-10Z', ink) +
      path('M2-14V-31H8V-37H12V-43H16V-49H20V-54H52V-14Z', '#b1c3c8') +
      path('M9-30L23-52H47V-30Z', blue) +
      path('M13-32L25-50H43L29-32Z', '#788fa3') +
      path('M19-32L30-50H35L24-32Z', '#b7d2d7') +
      r(26, -52, 2, 25, coal) +
      r(40, -42, 4, 12, coal) +
      r(37, -41, 4, 7, jaw) +
      r(52, -70, 97, 56, '#95a7af') +
      r(55, -67, 93, 45, '#ccdad6') +
      many(16, (i) => r(58 + i * 5, -65, 1, 40, '#98b1ba')) +
      r(56, -69, 92, 2, white) +
      r(51, -74, 99, 4, snow) +
      r(17, -57, 37, 4, snow) +
      r(12, -53, 9, 3, snow) +
      r(2, -24, 145, 6, '#a74f32') +
      r(2, -24, 145, 3, '#ef9b46') +
      r(50, -52, 2, 39, slate) +
      r(39, -28, 7, 2, coal) +
      r(15, -33, 6, 6, ink) +
      r(-2, -17, 13, 6, coal) +
      r(-3, -21, 10, 5, cream) +
      r(0, -20, 6, 2, white) +
      r(3, -10, 4, 2, ice) +
      r(7, -30, 12, 2, snow) +
      r(43, -16, 8, 2, '#876351') +
      r(31, -13, 3, 2, '#876351') +
      r(49, -26, 5, 2, '#876351') +
      r(84, -48, 34, 11, '#aebfbe') +
      r(86, -46, 28, 2, '#91aaaa') +
      r(148, -26, 3, 12, red) +
      wheel(25) +
      wheel(125) +
      r(-30, 4, 58, 2, '#f2f6e6') +
      r(-15, 2, 32, 2, snow) +
      r(39, 2, 78, 3, snow) +
      r(46, -1, 47, 3, snow)
  )
}

function factory() {
  const bays = many(7, (k) =>
    g(
      -345 + k * 53,
      -154,
      r(0, -401, 50, 423, blue) +
        many(9, (i) =>
          g(
            1,
            17 - i * 49,
            r(0, -44, 47, 33, '#142842') +
              r(2, -41, 43, 27, (i + k) % 3 === 0 ? '#bf8963' : '#46657e') +
              r(2, -39, 43, 4, (i + k) % 3 === 0 ? cream : '#78959f') +
              r(2, -19, 43, 5, '#20334955') +
              r(13, -41, 2, 27, coal) +
              r(32, -41, 2, 27, coal) +
              r(0, -11, 48, 2, slate) +
              r(0, -12, 47, 1, '#c7d8de')
          )
        )
    )
  )
  const blinds = many(9, (k) => r(-185, -90 + 8 * k, 63, 2, '#57738b'))
  const pipes =
    path('M-109-12V-111H-97V-177H-101V-115H-113V-12Z', '#70879a') +
    many(5, (k) => r(-115, -16 - k * 19, 9, 3, ink) + r(-114, -16 - k * 19, 6, 1, ice))
  const fascia = g(
    -53,
    -116,
    r(-62, -19, 126, 37, ink) +
      r(-60, -16, 122, 30, slate) +
      r(-59, -14, 120, 27, coal) +
      r(-55, 10, 112, 1, blue) +
      path('M-47-8H-43V-2H-38V-8H-34V8H-38V2H-43V8H-47ZM-52-1H-48V2H-52ZM-33-1H-29V2H-33Z', gold) +
      label(13, 6, 19, '北岸精工', white) +
      r(-34, 16, 69, 2, '#f1a758') +
      r(-65, -21, 130, 3, snow) +
      r(-47, -23, 47, 2, snow)
  )
  const pillar = (x: number) =>
    g(
      x,
      0,
      r(0, -95, 17, 91, '#486074') +
        many(8, (i) => r(0, -13 - i * 11, 17, 2, blue)) +
        r(0, -93, 2, 87, '#7292a6') +
        r(0, -13, 17, 12, coal) +
        r(0, -11, 16, 4, slate) +
        r(0, -7, 17, 4, blue)
    )
  return (
    r(-520, -550, 530, 544, coal) +
    bays +
    r(10, -550, 6, 547, blue) +
    r(14, -550, 2, 534, ice) +
    r(-340, -148, 353, 143, blue) +
    many(9, (i) => r(-332 + i * 41, -147, 2, 145, coal)) +
    r(-182, -238, 13, 231, coal) +
    r(-180, -226, 2, 208, ice) +
    r(-183, -157, 15, 4, ink) +
    r(-340, -143, 352, 4, slate) +
    r(-337, -92, 229, 79, coal) +
    r(-188, -91, 67, 76, '#263855') +
    blinds +
    r(-177, -74, 31, 41, '#859696') +
    r(-175, -71, 27, 34, '#ccc6a6') +
    many(6, (i) => r(-173, -66 + i * 4, 16 + (i % 2) * 6, 1, '#827d79')) +
    r(-520, -11, 537, 6, ink) +
    pillar(-117) +
    pillar(-3) +
    pipes +
    r(-285, -101, 311, 9, ink) +
    r(-283, -100, 308, 4, slate) +
    r(-295, -104, 323, 5, snow) +
    r(-109, -106, 39, 3, snow) +
    r(-340, -92, 365, 3, coal) +
    r(-86, -94, 62, 2, cream) +
    r(-149, -95, 18, 1, cream) +
    r(12, -99, 13, 2, ice) +
    r(14, -97, 1, 9, ice) +
    r(18, -97, 2, 6, ice) +
    r(21, -97, 1, 12, ice) +
    fascia +
    r(-2, -76, 15, 31, ink) +
    r(0, -74, 11, 26, '#f6bd52') +
    label(5, -63, 9, '出', ink) +
    label(5, -53, 9, '口', ink) +
    r(1, -37, 7, 13, coal) +
    r(2, -36, 4, 4, '#8be4ca') +
    r(2, -28, 5, 2, slate) +
    r(-289, -4, 306, 4, blue) +
    r(-236, -3, 246, 1, '#b8c6cb') +
    r(-243, 0, 255, 2, '#29384d') +
    path('M-98-7H-6L32 24H-182Z', '#ffca6f44') +
    r(-119, 2, 128, 1, '#e2eff0') +
    r(-96, 6, 86, 1, '#ffe0a09e') +
    r(-76, 10, 61, 2, '#efbb8549') +
    r(-90, 15, 75, 1, '#f2c78d70')
  )
}

function hall() {
  return (
    r(-101, -90, 99, 86, ink) +
    r(-99, -88, 95, 83, 'url(#ev-lamp)') +
    r(-98, -82, 93, 5, '#ffe4a4') +
    r(-80, -83, 52, 3, white) +
    r(-99, -61, 96, 3, '#a46c47') +
    r(-99, -26, 96, 21, '#955836') +
    many(6, (i) =>
      g(
        -98 + i * 16,
        -60,
        r(0, 0, 15, 53, '#b98354') + r(1, 3, 10, 2, '#f5be76') + r(9, 6, 3, 2, rust) + r(0, 12, 13, 1, rust)
      )
    ) +
    r(-27, -82, 19, 29, '#945937') +
    r(-25, -80, 15, 25, '#ffe8b0') +
    label(-17, -69, 12, '总', rust) +
    label(-17, -57, 12, '务', rust) +
    r(-99, -11, 96, 7, '#986143') +
    r(-99, -5, 96, 1, cream) +
    r(-99, -3, 96, 2, ink)
  )
}

function head(boss: boolean) {
  const cap = boss
    ? path('M-11-17H-8V-21H6V-20H10V-15H3V-13H-3V-7H-9V-9H-11Z', ink) +
      r(-7, -20, 13, 2, slate) +
      r(-9, -14, 3, 6, '#909299')
    : path(
        'M-13-14H-15V-17H-11V-22H-8V-20H-5V-24H-2V-22H5V-24H8V-20H11V-18H14V-15H11V-11H8V-16H5V-12H2V-14H0V-10H-4V-6H-9V-8H-12Z',
        ink
      ) +
      path('M-10-17H-7V-19H3V-20H8V-18H4V-17H-1V-15H-6V-13H-9Z', '#403248') +
      r(-9, -16, 4, 1, '#5a4c55')
  const eyes = boss
    ? r(-2, -13, 5, 2, hair) +
      r(5, -13, 5, 2, hair) +
      r(-3, -11, 14, 5, ink) +
      r(-2, -10, 5, 3, '#bdc3bd') +
      r(6, -10, 4, 3, ice) +
      r(1, -10, 2, 2, hair) +
      r(7, -10, 2, 2, hair) +
      r(5, -4, 5, 1, coal)
    : r(1, -11, 5, 1, hair) +
      r(8, -11, 2, 1, hair) +
      r(4, -9, 2, 3, ink) +
      r(9, -9, 1, 2, ink) +
      r(6, -4, 3, 1, rust)
  return (
    path('M-9-16H11V-8H13V-5H11V-2H8V0H-3V-3H-8V-7H-10Z', ink) +
    path('M-6-16H10V-8H11V-6H9V-3H7V-1H-2V-3H-5Z', boss ? '#e3a372' : skin) +
    r(-5, -9, 4, 5, jaw) +
    r(-1, -5, 4, 3, '#ed906a') +
    r(-2, -3, 7, 2, jaw) +
    cap +
    eyes
  )
}
function coat(boss: boolean) {
  const dark = boss ? '#403c49' : '#1b2a48',
    mid = boss ? '#64606a' : '#314c7d',
    edge = boss ? '#92818a' : '#5374a2'
  return (
    path('M-11-2V-18H-8V-22H5V-20H9V-16H11V3H3V4H-12V-2Z', ink) +
    r(-9, -17, 18, 18, dark) +
    r(-3, -23, 7, 5, jaw) +
    r(-8, -19, 12, 13, mid) +
    r(-7, -20, 9, 3, edge) +
    r(6, -16, 3, 15, mid) +
    path('M-3-19H7V-15H5V-8H2V-13H0V-16H-3Z', white) +
    r(1, -19, 4, 2, skin) +
    r(3, -17, 2, boss ? 8 : 3, boss ? red : slate) +
    r(1, -9, 2, 2, ink) +
    r(3, -5, 1, 2, ice) +
    (boss ? r(-6, -12, 5, 4, white) + r(-5, -11, 3, 1, red) : r(-9, -3, 7, 1, slate) + r(-10, 1, 19, 1, ink))
  )
}
function leg(back: boolean) {
  return (
    path('M-5-1H5V14H8V16H11V20H-5Z', ink) +
    r(-3, 1, 7, 13, back ? '#202c46' : '#364260') +
    r(-3, 2, 2, 11, back ? coal : '#46587a') +
    r(2, 14, 4, 2, '#704d47') +
    r(-2, 16, 10, 2, back ? '#483241' : '#94624d') +
    r(4, 16, 4, 1, '#bb7a53')
  )
}
function arm(boss = false) {
  return (
    path('M-4-1H4V12H13V14H16V19H-4Z', ink) +
    r(-2, 0, 5, 14, boss ? '#726577' : '#364e7a') +
    r(-2, 2, 2, 10, boss ? '#99878a' : '#526fa1') +
    r(-2, 13, 12, 4, boss ? '#514c59' : '#274267') +
    r(8, 13, 3, 5, white) +
    r(11, 14, 4, 4, jaw) +
    r(11, 14, 4, 3, skin)
  )
}
function carton() {
  return (
    r(-14, -10, 29, 21, ink) +
    r(-13, -9, 27, 18, '#c67f42') +
    r(-8, -9, 21, 18, '#e5ae65') +
    r(-8, -6, 21, 1, '#bf7d48') +
    r(-13, -9, 27, 2, cream) +
    r(-12, 6, 26, 3, '#c68950') +
    r(0, -9, 5, 8, '#b97b49') +
    r(1, -9, 3, 6, '#f3d296') +
    r(4, 0, 7, 6, white) +
    r(5, 1, 5, 1, slate) +
    r(5, 3, 2, 1, slate) +
    r(8, 3, 1, 1, slate) +
    r(-6, 0, 2, 5, rust) +
    r(-7, 1, 4, 1, rust)
  )
}

function clip() {
  const styles: string[] = []
  function timed(name: string, body: string, frames: Keyframe[]) {
    const key = 'ev-' + name
    const value = ([, x = 0, y = 0, a = 0, b = 1, c = b]: Keyframe) =>
      'translate(' + x + 'px,' + y + 'px) rotate(' + a + 'deg) scale(' + b + ',' + c + ')'
    const rules = frames
      .map(
        (row) =>
          ((100 * row[0]) / duration).toFixed(3) + '%{transform:' + value(row) + ';opacity:' + (row[6] ?? 1) + '}'
      )
      .join('')
    const end = frames[frames.length - 1]
    styles.push('@keyframes ' + key + '{' + rules + '}')
    return (
      '<g class="ev-time ' +
      key +
      '" style="--ev-name:' +
      key +
      ';--ev-end:' +
      value(end) +
      ';--ev-alpha:' +
      (end[6] ?? 1) +
      '">' +
      body +
      '</g>'
    )
  }
  return { timed, styles }
}

function manager(t: Timed) {
  const stamp = r(-4, -7, 8, 4, ink) + r(-2, -4, 4, 4, rust) + r(-6, 0, 12, 3, red) + r(-4, -6, 7, 2, '#d67740')
  const pad = r(6, -28, 16, 2, coal) + r(7, -30, 14, 2, white) + r(7, -29, 6, 1, ice)
  return g(
    -72,
    -4,
    g(-5, -20, leg(true)) +
      g(
        3,
        -20,
        t('kick', leg(false), [
          [0],
          [1010],
          [1160, 0, 0, 38],
          [1220, 1, -1, 23],
          [1320, 1, 0, -78, 1.03, 1.15],
          [1400, 1, 0, -87, 1.04, 1.13],
          [1490, 1, 0, -78],
          [1710],
          [1790, 0, 0, 4],
          [1880],
        ])
      ) +
      g(
        0,
        -20,
        t('office', coat(true) + g(1, -21, head(true)), [
          [0],
          [540, 0, 0, -4],
          [660, 1, 2, 6],
          [740],
          [1130, 0, 0, 6],
          [1320, -1, 0, -10],
          [1480, -1, 0, -9],
          [1720],
        ])
      ) +
      pad +
      t('seal', stamp, [
        [0, 15, -34],
        [380, 15, -34],
        [520, 12, -47, -8],
        [594, 14, -42],
        [660, 13, -32],
        [738, 13, -33],
        [850, 14, -38],
        [1010, 14, -36],
      ]) +
      g(
        -6,
        -38,
        t('stamp-arm', arm(true), [
          [0, 0, 0, -34],
          [390, 0, 0, -34],
          [540, 0, 0, -75],
          [660, 0, 0, -24],
          [810, 0, 0, -41],
          [1010, 0, 0, -39],
        ])
      )
  )
}

function actor(t: Timed) {
  const face =
    head(false) +
    t('surprise', r(3, -10, 4, 5, white) + r(5, -9, 2, 3, ink) + r(6, -5, 3, 3, ink), [
      [0, 0, 0, 0, 0],
      [1320, 0, 0, 0, 0],
      [1340],
      [2190],
      [2320, 0, 0, 0, 0],
    ])
  const legs =
    g(
      -4,
      -20,
      t('rear', leg(true), [
        [0],
        [980],
        [1190, 0, 0, 12],
        [1320],
        [1490, 0, 0, 52],
        [1710, 0, 0, 73],
        [1870, 0, 0, 42],
        [1970, 0, 0, -12],
        [2050, 0, 0, -38],
        [2110],
        [2200, 0, 0, 35],
        [2300, 0, 0, 15],
        [2450, 0, 0, 8],
      ])
    ) +
    g(
      4,
      -20,
      t('fore', leg(false), [
        [0],
        [950],
        [1170, 0, 0, -18],
        [1320],
        [1550, 0, 0, 17],
        [1740, 0, 0, -56],
        [1870, 0, 0, -12],
        [1940, 0, 0, 26],
        [2060, 0, 0, 49],
        [2140, 0, 0, -24],
        [2260, 0, 0, -8],
        [2450],
      ])
    )
  const body = g(
    0,
    -20,
    t(
      'torso',
      coat(false) +
        g(
          1,
          -21,
          t('head', face, [
            [0, 0, 0, 8],
            [380],
            [720, 0, -1, -8],
            [1040],
            [1350, 0, 0, 8],
            [1510, 0, 0, -21],
            [1820, 0, 0, -23],
            [2190, 0, 0, -12],
            [2300, 0, 1, 7],
            [2480, 0, 0, -4],
            [2970],
            [3050, -2, 0, -2],
            [3051, -5, 0, -4, -1, 1],
            [3130, -6, 0, -5, -1, 1],
            [3900, -6, 0, -5, -1, 1],
            [3980, -4, 0, -8, -1, 1],
            [3981, 0, 0, -5],
            [4000, 0, 0, 1],
            [4070, 0, 2, 6],
            [4180],
          ])
        ),
      [
        [0],
        [1010],
        [1320],
        [1390, 1, 0, 24],
        [1610, 0, 0, 33],
        [1850, 0, 0, 19],
        [2050, 0, 0, 12],
        [2230, 0, 0, -2],
        [2310, 0, 3, 9],
        [2420, 0, 0, -2],
        [2580],
        [4050],
        [4110, 0, 1, 2],
        [4240],
      ]
    )
  )
  const jacket = legs + body
  const sleeve = g(
    -6,
    -36,
    t('sleeve', arm(), [
      [0, 0, 0, -17],
      [240, 0, 0, -44],
      [300, 0, 0, -23],
      [360],
      [1250],
      [1400, 2, 0, -35],
      [1530, 6, -1, -66],
      [1710, 7, 0, -61],
      [1950, 5, 0, -65],
      [2150, 2, 0, -43],
      [2260, 0, 0, -20],
      [2330, 0, 3, -2],
      [2430],
      [4010],
      [4100, 0, 2, 2],
      [4190],
    ])
  )
  const track: Keyframe[] = [
    [0, -39, -4],
    [970, -39, -4],
    [1180, -36, -5],
    [1320, -36, -5],
    [1410, -30, -10],
    [1510, -22, -17],
    [1600, -12, -20],
    [1680, -4, -19],
    [1790, 6, -12],
    [1870, 11, 0],
    [1960, 20, -5],
    [2070, 28, 0],
    [2150, 36, -4],
    [2260, 43, 0],
    [2310, 45, 2],
    [2420, 43, 0],
  ]
  return [t('hero', jacket, track), t('reach', sleeve, track)]
}

function doors(t: Timed) {
  const panel = (x: number, sign: number) =>
    g(
      x,
      0,
      t(
        'panel' + (sign < 0 ? 'l' : 'r'),
        r(0, -87, 49, 84, '#5299bd47') +
          r(1, -87, 2, 84, coal) +
          r(47, -87, 2, 84, blue) +
          r(45, -87, 2, 84, ice) +
          r(0, -10, 49, 7, slate) +
          r(1, -9, 46, 1, ice) +
          r(0, -24, 49, 5, '#9ae8ea85') +
          many(8, (i) => r(1 + i * 6, -22, 4, 1, snow)) +
          r(0, -85, 49, 3, ice) +
          path('M4-79H19L4-53ZM28-79H33L4-39V-46ZM45-43V-28H31Z', '#f4ffff42'),
        [
          [0],
          [960],
          [1110, sign * 40],
          [1190, sign * 48],
          [2580, sign * 48],
          [2770, sign * 17],
          [2890],
          [2940, sign * 2],
          [2990],
          [3660],
          [3740, sign * 12],
          [4060, sign * 12],
          [4130],
        ]
      )
    )
  const sign =
    r(-34, -11, 68, 22, ink) +
    r(-33, -10, 66, 20, '#ac3431') +
    r(-31, -8, 62, 16, '#ce4037') +
    r(-31, -8, 62, 1, '#ff8562') +
    label(0, 5, 12, '谢绝入内', white)
  return (
    '<g clip-path="url(#ev-track)">' +
    panel(-100, -1) +
    panel(-52, 1) +
    '</g>' +
    t('notice', sign, [
      [0, -52, -85, 0, 1, 0],
      [3060, -52, -85, 0, 1, 0],
      [3180, -52, -67, 0, 1, 1.1],
      [3250, -52, -73, 0, 1, 0.97],
      [3330, -52, -71],
    ]) +
    r(-62, -92, 20, 4, ink) +
    t('signal', r(-58, -91, 12, 2, red), [[0], [970, 0, 0, 0, 0], [2850, 0, 0, 0, 0], [2890]])
  )
}

function baggage(t: Timed, items: State['items']) {
  const cup =
    r(-5, -5, 10, 10, ink) +
    r(-4, -4, 8, 8, white) +
    r(-4, -3, 8, 2, '#4f85ad') +
    r(5, -3, 3, 2, ink) +
    r(7, -1, 2, 3, ink) +
    r(5, 2, 3, 2, ink) +
    r(-2, 1, 4, 2, red)
  const tape =
    r(-5, -3, 10, 6, rust) +
    r(-3, -5, 6, 10, rust) +
    r(-4, -3, 8, 6, gold) +
    r(-3, -4, 6, 8, gold) +
    r(-2, -2, 4, 4, '#565163') +
    r(3, 3, 6, 1, cream)
  const paper =
    r(-5, -7, 11, 15, coal) +
    r(-4, -6, 9, 13, white) +
    r(-3, -4, 6, 1, red) +
    r(-3, -1, 7, 1, slate) +
    r(-3, 1, 5, 1, slate) +
    r(1, 3, 3, 3, red)
  const glove =
    path('M-4 7V1H-7V-4H-4V-2H-3V-8H0V-5H1V-9H3V-5H4V-7H6V2H4V7Z', ink) +
    path('M-3 6V0H-6V-3H-5V-1H-2V-7H-1V-4H2V-8H2V-4H5V1H3V6Z', gold) +
    r(-3, 4, 7, 2, rust)
  const box = t('parcel', carton(), [
    [0, -19, -31],
    [970, -19, -31],
    [1190, -16, -32],
    [1320, -16, -32],
    [1380, -3, -41, 14],
    [1490, 14, -56, 16],
    [1600, 30, -65, 10],
    [1690, 38, -69, 3],
    [1760, 44, -70, -4],
    [1840, 49, -69, -8],
    [1960, 54, -64, -12],
    [2060, 58, -57, -10],
    [2170, 61, -46, -8],
    [2300, 63, -25, 3],
    [2350, 64, -23],
    [2440, 62, -28],
    [2580, 62, -27],
  ])
  const bounce = t(items.cup ? 'cup' : 'tape', items.cup ? cup : tape, [
    [0, -19, -36, 0, 0],
    [1380, -5, -50, 0, 0.1],
    [1450, 8, -66, 64, 1],
    [1560, 26, -82, 119],
    [1660, 40, -91, 172],
    [1760, 49, -95, 227],
    [1850, 55, -94, 278],
    [1970, 59, -88, 303],
    [2070, 61, -82, 340],
    [2190, 62, -71, 383],
    [2320, 62, -58, 405],
    [2430, 64, -41, 398],
    [2500, 66, -48, 373],
    [2540, 67, -49, 361],
    [2590, 68, -46, 350],
    [2630, 68, -41, 357],
    [2680, 68, -43, 360],
    [2730, 68, -37, 360, 0.8],
    [2770, 68, -33, 360, 0],
  ])
  const second = t(items.gloves ? 'glove' : 'form', items.gloves ? glove : paper, [
    [0, -52, -30, 0, 0],
    [3780, -52, -30, 0, 0],
    [3800, -50, -30, -5, 0.88],
    [3860, -27, -48, 28],
    [3920, -1, -56, 65],
    [3980, 19, -53, 107],
    [4070, 42, -26, 176],
    [4140, 45, -26, 180, 0.2],
    [4170, 45, -24, 180, 0],
  ])
  const tapeEnd = t('ribbon', r(0, -1, 8, 2, cream) + r(7, -3, 2, 2, gold), [
    [0, -20, -40, 0, 0],
    [230, -19, -40, 0, 1],
    [260, -19, -43, -20],
    [350, -18, -44, 12],
    [420, -18, -40, 0, 0],
  ])
  return box + bounce + second + tapeEnd
}

function view(s: State) {
  const { timed: t, styles } = clip()
  const items = s.items || {}
  const [body, sleeve] = actor(t)
  const flake = (n: number, a: number) =>
    path(
      many(
        n,
        (i) =>
          'M' + (mod(3 * i + 1, 706) - 353) + ' ' + (mod(i * 53, 601) - 598) + 'h' + a + 'v' + a + 'h-' + a + 'Z'
      ),
      '#fffffbbb'
    )
  const spray = [1870, 2070, 2260]
    .map((ms, i) =>
      g(
        [16, 25, 48][i],
        0,
        t(
          'snow' + i,
          r(0, 0, 10, 2, white) + r(-3, -3, 3, 2, snow) + r(2, -6, 2, 2, snow) + r(-7, -5, 2, 1, white),
          [
            [0, 0, 0, 0, 0],
            [ms, 0, 0, 0, 0.1],
            [ms + 70, -4, -2, -10, 1],
            [ms + 200, -12, 0, 0, 1.4, 1, 0],
          ]
        )
      )
    )
    .join('')
  const shadow = t('shadow', r(-15, -1, 30, 3, '#1c2c4077'), [
    [0, -39, -2],
    [1320, -36, -2],
    [1600, -12, 1, 0, 0.56],
    [1870, 11, 1],
    [2070, 28, 1],
    [2260, 43, 1],
  ])
  const flash = t('pop', path('M-8-6H-1V-16H3V-7H5V-1H-8ZM-6 3H2V9H-1V6H-6Z', cream), [
    [0, -45, -24, 0, 0],
    [1310, -45, -24, 0, 0],
    [1350, -45, -24, -36, 1],
    [1440, -45, -24, -48, 0],
  ])
  const dash = t('speed', r(-19, -4, 15, 1, cream) + r(-13, 0, 11, 1, cream) + r(-10, 5, 11, 1, cream), [
    [0, 0, -49, 0, 0],
    [1420, 4, -49, -25, 0],
    [1550, 12, -57, -18, 1],
    [1670, 18, -64, -8, 0.1],
    [1730, 18, -64, 0, 0],
  ])
  const cast = shadow + manager(t) + doors(t) + dash + body + flash + baggage(t, items) + sleeve + spray
  const painting =
    industry() +
    flake(340, 1) +
    truck() +
    factory() +
    hall() +
    r(-242, 15, 103, 5, '#dce8e4') +
    r(-207, 11, 61, 5, snow) +
    r(73, 7, 39, 2, snow) +
    r(81, 5, 22, 2, snow)
  const defs =
    '<defs><clipPath id="ev-track">' +
    r(-100, -87, 97, 84, ink) +
    '</clipPath>' +
    [
      ['sky', '#456994', '#ffc59a'],
      ['road', '#c0d3d8', '#57788f'],
      ['lamp', '#ffe197', '#bf8058'],
    ]
      .map(
        ([id, a, b]) =>
          '<linearGradient id="ev-' +
          id +
          '" x2="0" y2="1"><stop stop-color="' +
          a +
          '"/><stop offset="1" stop-color="' +
          b +
          '"/></linearGradient>'
      )
      .join('') +
    '</defs>'
  const story =
    '总务盖章，抬腿把享平送出办公楼。享平踉跄着接住箱子，' +
    (items.cup ? '搪瓷杯' : '胶带卷') +
    '弹了两下。门上亮出谢绝入内，又从门缝递出' +
    (items.gloves ? '手套' : '离职单') +
    '。'
  const scene = (cls: string, content: string, size = '1040 800') =>
    '<svg class="' +
    cls +
    '" viewBox="0 0 ' +
    size +
    '" shape-rendering="crispEdges" aria-hidden="true">' +
    content +
    '</svg>'
  return (
    '<div class="eviction" role="img" aria-label="' +
    story +
    '"><style>' +
    styles.join('') +
    '</style><div class="ev-frame">' +
    scene('ev-background', defs + g(520, 550, painting)) +
    scene('ev-cast', g(130, 150, cast), '260 180') +
    scene('ev-flake', g(520, 550, flake(145, 1) + flake(86, 2))) +
    '</div></div>'
  )
}

export const Eviction = Object.freeze({ view, duration })

export type EvictionApi = typeof Eviction
