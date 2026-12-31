import type { WorldState as State } from './state'
import type { StreetCatApi } from './street-cat'
import type { createLottery } from './lottery'
type LotteryApi = ReturnType<typeof createLottery>
import { closest } from './room-elements.ts'
type Dependencies = {
  W?: { forecast(s: State): { sky: string } }
  StreetCat?: StreetCatApi
  Lottery?: LotteryApi
  htmlText: (v: unknown) => string
}

export function createAvenue(deps: Dependencies) {
  const streets = [
    [
      [96, 176],
      [244, 185],
      [384, 181],
      [518, 200],
      [643, 194],
      [763, 96],
    ],
    [
      [121, 165],
      [273, 216],
      [376, 201],
      [508, 170],
      [626, 222],
      [756, 232],
    ],
    [
      [85, 172],
      [216, 208],
      [345, 174],
      [457, 208],
      [606, 188],
      [753, 182],
    ],
    [
      [87, 144],
      [230, 138],
      [358, 178],
      [487, 146],
      [629, 149],
      [770, 140],
    ],
    [
      [132, 79],
      [322, 169],
      [413, 227],
      [501, 201],
      [597, 153],
      [749, 202],
    ],
    [
      [48, 84],
      [129, 217],
      [274, 166],
      [459, 212],
      [609, 193],
      [753, 212],
    ],
    [
      [84, 165],
      [244, 134],
      [411, 197],
      [531, 217],
      [656, 165],
      [770, 144],
    ],
    [
      [95, 169],
      [260, 212],
      [378, 183],
      [516, 205],
      [645, 180],
      [785, 132],
    ],
    [
      [113, 80],
      [305, 236],
      [433, 249],
      [570, 275],
      [684, 138],
      [786, 92],
    ],
    [
      [95, 248],
      [222, 234],
      [337, 176],
      [488, 227],
      [630, 214],
      [750, 232],
    ],
    [
      [72, 216],
      [224, 218],
      [357, 233],
      [470, 208],
      [605, 107],
      [772, 161],
    ],
    [
      [61, 179],
      [189, 214],
      [300, 212],
      [408, 193],
      [548, 148],
      [740, 213],
    ],
    [
      [88, 185],
      [202, 165],
      [301, 116],
      [469, 210],
      [574, 207],
      [690, 136],
    ],
    [
      [83, 212],
      [237, 226],
      [373, 212],
      [515, 222],
      [649, 221],
      [774, 215],
    ],
    [
      [87, 99],
      [218, 94],
      [380, 179],
      [505, 130],
      [610, 128],
      [755, 102],
    ],
    [
      [72, 93],
      [204, 127],
      [352, 113],
      [545, 166],
      [688, 108],
      [785, 103],
    ],
    [
      [69, 183],
      [198, 143],
      [305, 169],
      [464, 169],
      [630, 166],
      [763, 167],
    ],
    [
      [66, 193],
      [198, 169],
      [378, 191],
      [543, 206],
      [639, 170],
      [768, 209],
    ],
    [
      [67, 202],
      [217, 207],
      [333, 222],
      [450, 220],
      [635, 212],
      [765, 213],
    ],
    [
      [75, 213],
      [205, 211],
      [329, 282],
      [418, 196],
      [527, 161],
      [738, 205],
    ],
    [
      [82, 159],
      [227, 116],
      [373, 115],
      [515, 149],
      [641, 149],
      [781, 155],
    ],
    [
      [69, 219],
      [204, 214],
      [360, 187],
      [515, 208],
      [652, 191],
      [779, 211],
    ],
    [
      [87, 166],
      [247, 195],
      [408, 189],
      [540, 204],
      [644, 185],
      [774, 185],
    ],
    [
      [107, 163],
      [237, 136],
      [379, 135],
      [525, 177],
      [648, 165],
      [770, 147],
    ],
  ]
  const footpaths = [
    375, 374, 377, 376, 382, 382, 374, 374, 406, 405, 391, 392, 394, 396, 373, 373, 394, 395, 402, 401, 386, 385,
    385, 384,
  ]
  const smoke = [
    [
      [240, 42],
      [399, 44],
      [524, 39],
      [618, 159],
    ],
    [],
    [
      [602, 203],
      [310, 68],
    ],
    [],
    [],
    [
      [58, 238],
      [481, 56],
    ],
    [[552, 212]],
    [],
    [],
    [
      [219, 210],
      [678, 210],
    ],
    [],
    [[207, 200]],
    [[786, 106]],
    [[373, 198]],
    [
      [274, 65],
      [543, 97],
      [807, 75],
    ],
    [],
    [
      [162, 103],
      [254, 124],
    ],
    [[192, 189]],
    [[263, 60]],
    [[194, 196]],
    [],
    [],
    [
      [373, 162],
      [439, 162],
    ],
    [],
  ]
  const lamps = [
    [
      [28, 188],
      [467, 286],
      [565, 286],
    ],
    [
      [26, 187],
      [751, 69],
      [800, 274],
    ],
    [
      [38, 152],
      [506, 159],
      [799, 163],
    ],
    [
      [35, 120],
      [254, 44],
      [485, 237],
      [710, 154],
    ],
    [
      [40, 257],
      [232, 257],
      [744, 273],
    ],
    [
      [89, 26],
      [324, 26],
      [410, 116],
    ],
    [
      [16, 244],
      [165, 243],
      [617, 65],
    ],
    [
      [250, 167],
      [731, 43],
      [804, 166],
    ],
    [
      [57, 310],
      [492, 55],
      [178, 310],
    ],
    [
      [625, 95],
      [781, 301],
      [441, 326],
    ],
    [
      [134, 102],
      [326, 51],
      [264, 194],
    ],
    [
      [121, 162],
      [702, 285],
      [775, 296],
    ],
    [
      [20, 302],
      [202, 323],
      [391, 321],
      [474, 276],
      [570, 276],
      [603, 302],
      [717, 330],
    ],
    [
      [130, 303],
      [425, 303],
      [741, 303],
      [195, 104],
      [286, 104],
      [377, 104],
      [466, 104],
    ],
    [
      [311, 270],
      [325, 287],
      [463, 279],
      [690, 270],
    ],
    [
      [140, 264],
      [273, 292],
      [432, 293],
      [605, 303],
      [800, 264],
    ],
    [
      [21, 315],
      [165, 330],
      [265, 285],
      [403, 285],
      [513, 285],
      [571, 313],
      [824, 305],
    ],
    [
      [18, 320],
      [152, 330],
      [335, 255],
      [431, 255],
      [513, 314],
      [681, 322],
      [824, 311],
    ],
    [
      [18, 333],
      [159, 328],
      [281, 326],
      [442, 282],
      [574, 324],
      [821, 321],
    ],
    [
      [20, 333],
      [164, 321],
      [294, 73],
      [485, 332],
      [566, 332],
      [690, 322],
      [821, 320],
    ],
    [
      [46, 314],
      [120, 314],
      [309, 302],
      [633, 301],
      [692, 60],
    ],
    [
      [71, 288],
      [284, 315],
      [301, 308],
      [419, 308],
      [715, 287],
    ],
    [
      [16, 296],
      [247, 254],
      [333, 296],
      [406, 253],
      [486, 296],
      [710, 296],
    ],
    [
      [26, 266],
      [317, 290],
      [440, 290],
      [727, 280],
      [696, 68],
    ],
  ]
  const palette: Record<string, string> = {
    k: '#0b1224',
    n: '#17253e',
    b: '#243e83',
    l: '#4266bd',
    i: '#788ca2',
    r: '#211e29',
    a: '#3c3442',
    y: '#695769',
    s: '#ffc28a',
    m: '#cf7d54',
    f: '#f8daa5',
    v: '#755345',
    t: '#ac7856',
    d: '#433445',
    w: '#c9dbdc',
  }
  function pixels(rows: string[], x = 0, y = 0) {
    const paths: Record<string, string> = {}
    rows.forEach((line, j) => {
      for (let i = 0; i < line.length;) {
        const key = line[i]
        let end = i + 1
        while (line[end] === key) end++
        if (palette[key])
          paths[key] =
            (paths[key] || '') + 'M' + (x + i) + ' ' + (y + j) + 'h' + (end - i) + 'v1h-' + (end - i) + 'Z'
        i = end
      }
    })
    return Object.entries(paths)
      .map(([key, d]) => '<path fill="' + palette[key] + '" d="' + d + '"/>')
      .join('')
  }
  const cat = pixels([
    '.......kkkkkkk.......',
    '.....kkfmsmsmfkk.....',
    '....kfssmsmsmssmk....',
    '...kmsssssssssssmk...',
    '...kskkysssssykksk...',
    '..kmsskkssssskkssmk..',
    '..kmfffffmmmfffffmk..',
    '...ksfffmfkfmfffsk...',
    '...kmsfwwwwwwwfsmk...',
    '....kmssffffffsmk....',
    'kkkkkwffwkmmkkmmkkkkk',
    'kffftkwwkffftkssktffk',
    'kvtttvkktttttvkktttvk',
    '.ktttttttttttttttttk.',
    '.ktttttttffffftttttk.',
    '.kvtttttttttttttttvk.',
    '..kkkkkkkkkkkkkkkkk..',
  ])
  const catBox =
    '<button type="button" class="av-cat" data-go="nav:cat" aria-label="看看纸箱里的橘猫"><svg viewBox="0 0 21 17" shape-rendering="crispEdges" aria-hidden="true">' +
    cat +
    '</svg></button>'
  const jacket = pixels([
    '.......k..kk.....',
    '.....kkakkrrkk...',
    '....kyaarrrrark..',
    '...karrraarrrrkk.',
    '...krarrskmrrrk..',
    '...krrmsssssrrk..',
    '...kkkmsssssrk...',
    '...kkkmskkssk....',
    '...kmssmssksk....',
    '...knkkmsmsssk...',
    '..kkkikmsssssk...',
    '.klblbknymsfk....',
    '.kbbnbkkiimmk....',
    '..knnbllkkibk....',
    '..kknnbbbklbnk...',
    '..kbnnbbbklbnk...',
    '..kbnnbbnknbnk...',
    '..klnnbnnknbnk...',
    '..knnnnnnkbbbk...',
    '..kbbbbbbknbnk...',
    '..knnnnnnknnnk...',
    '..kkkkkkkkkkkk...',
  ])
  const sleeve = pixels(
    [
      '.kkkk..',
      'kllbik.',
      'kbbblk.',
      'kbbbnk.',
      'knbbnk.',
      'knnnnk.',
      '.kbbbk.',
      '.kknnk.',
      '..kssk.',
      '..kkkk.',
    ],
    4,
    13
  )
  const rearLeg = pixels(
    ['.kkkkk.', '.knnnk.', '.knnnk.', '.knbnk.', '.knnnk.', '.kvvtk.', '.kddvvk', '.kkkkkk'],
    3,
    21
  )
  const foreLeg = pixels(
    ['.kkkkk.', '.kbbnk.', '.knbnk.', '.knbnk.', '.knnnk.', '.kvttk.', '.kvvtvk', '.kkkkkk'],
    8,
    21
  )
  const walker =
    '<svg viewBox="0 0 17 30" shape-rendering="crispEdges" aria-hidden="true">' +
    '<g class="av-rear">' +
    rearLeg +
    '</g><g class="av-front">' +
    foreLeg +
    '</g>' +
    '<g class="av-coat">' +
    jacket +
    '<g class="av-arm">' +
    sleeve +
    '</g></g></svg>'
  const pct = (value: number, total = 836) => ((100 * value) / total).toFixed(3) + '%'
  function pawn(n: number, target: number) {
    const old = globalThis.document?.querySelector('.av-road[data-zone="' + n + '"] .av-pawn')
    const road = old?.parentElement?.getBoundingClientRect()
    const pos = old?.getBoundingClientRect()
    const start = road?.width && pos ? ((pos.left + pos.width / 2 - road.left) * 836) / road.width : -20
    const end = target < 0 ? (start < 0 ? streets[n][0][0] : start) : streets[n][target][0]
    const delta = end - start
    const frames = Math.max(1, Math.round(Math.abs(delta) / 40))
    const ms = Math.min(1550, 190 + frames * 94)
    const cycles = Math.max(1, Math.round(ms / 275))
    const style =
      '--av-start:' +
      pct(start) +
      ';--av-end:' +
      pct(end) +
      ';--av-dir:' +
      (delta < 0 ? -1 : 1) +
      ';--av-time:' +
      ms +
      'ms;--av-steps:' +
      cycles +
      ';--av-step:' +
      ms / cycles +
      'ms'
    return (
      '<div class="av-pawn' +
      (Math.abs(delta) > 2 ? ' av-walking' : '') +
      '" style="' +
      style +
      '" aria-hidden="true">' +
      '<div class="av-face">' +
      walker +
      '<i></i></div></div>'
    )
  }
  function atmosphere(n: number, s: State | undefined) {
    const weather = s?.t != null && deps.W?.forecast ? deps.W.forecast(s).sky : ''
    const wet = weather === '冻雨'
    const points = (list: number[][]) =>
      list
        .map(
          ([x, y], i) =>
            '<i style="left:' + pct(x) + ';top:' + pct(y, 470) + ';--av-shift:' + -i * 1.37 + 's"></i>'
        )
        .join('')
    const dots =
      weather === '小雪' || wet
        ? Array.from(
            { length: 48 },
            (_, i) =>
              '<i style="left:' +
              ((17 * i + 23) % 108) +
              '%;top:' +
              ((47 * i + 38) % 100) +
              '%;--av-shift:' +
              -i * 0.73 +
              's"></i>'
          ).join('')
        : ''
    return (
      '<div class="av-lamps">' +
      points(lamps[n]) +
      '</div><div class="av-smoke">' +
      points(smoke[n]) +
      '</div>' +
      (dots ? '<div class="av-flakes' + (wet ? ' av-ice' : '') + '">' + dots + '</div>' : '') +
      '<div class="av-glint"></div>'
    )
  }
  function lot(n: number, i: number, site: string, chosen: boolean) {
    const row = streets[n],
      [x, y] = row[i]
    const left = n === 4 && i === 4 ? 575 : i ? (row[i - 1][0] + x) / 2 : 0
    const right = n === 4 && i === 3 ? 575 : i === 5 ? 836 : (row[i + 1][0] + x) / 2
    const label = deps.htmlText(site)
    const style =
      'left:' +
      pct(left) +
      ';width:' +
      pct(right - left) +
      ';--av-center:' +
      pct(x - left, right - left) +
      ';--av-roof:' +
      pct(y, footpaths[n])
    return (
      '<button type="button" class="ds-lot" data-go="site:' +
      i +
      '" title="' +
      label +
      '" aria-label="' +
      (i + 1) +
      ' ' +
      label +
      '" aria-pressed="' +
      chosen +
      '" style="' +
      style +
      '"><b>' +
      (i + 1) +
      '</b><i></i><em>' +
      label +
      '</em></button>'
    )
  }
  function view(n: number, sites: readonly string[], selected = -1, s: State | undefined = undefined) {
    const index = +n
    const choice = Number.isInteger(+selected) && +selected >= 0 && +selected < 6 ? +selected : -1
    const style =
      '--av-img:url(art/streets' +
      Math.floor(index / 4) +
      '.png);--av-x:' +
      (index % 2 ? '99.8%' : '.2%') +
      ';--av-y:' +
      (index % 4 >= 2 ? '99.5%' : '.5%') +
      ';--av-base:' +
      pct(footpaths[index], 470)
    const row = sites.map((name, i) => lot(index, i, name, choice === i)).join('')
    return (
      '<div class="av-road ds-street" data-zone="' +
      index +
      '" style="' +
      style +
      '" role="group" aria-label="沿街建筑">' +
      '<div class="av-back"></div>' +
      (index === deps.Lottery?.zone && s ? deps.Lottery.sign(s) : '') +
      atmosphere(index, s) +
      row +
      (!s || s.loc === index ? pawn(index, choice) : '') +
      (s && choice < 0 && index === s.loc && deps.StreetCat?.street(s) === index ? catBox : '') +
      '</div>'
    )
  }
  function directions(e: KeyboardEvent) {
    if (!['ArrowRight', 'ArrowLeft'].includes(e.key) || e.altKey || e.metaKey || e.ctrlKey || e.defaultPrevented)
      return
    const button = closest(e.target, '.av-road .ds-lot, .av-road + .site-grid button')
    if (!button || button.closest('[inert]')) return
    const index = Number(button.dataset.go?.split(':')[1])
    const next = button.parentElement?.querySelector<HTMLElement>(
      '[data-go="site:' + ((index + (e.key === 'ArrowRight' ? 1 : 5)) % 6) + '"]'
    )
    if (next) {
      e.preventDefault()
      next.click()
    }
  }
  globalThis.document?.addEventListener('keydown', directions)
  function snapshot(n: number, i: number) {
    const [x, y] = streets[n][i]
    const w = 220
    const cx = Math.max(w / 2, Math.min(836 - w / 2, x)) + 836 * (n % 2)
    const cy = Math.max(w / 2, Math.min(470 - w / 2, y)) + 470 * Number(n % 4 >= 2)
    return (
      'background-image:url(art/streets' +
      Math.floor(n / 4) +
      '.png);background-size:' +
      pct(1672, w) +
      ' ' +
      pct(940, w) +
      ';--x:' +
      pct(cx - w / 2, 1672 - w) +
      ';--y:' +
      pct(cy - w / 2, 940 - w)
    )
  }
  return Object.freeze({ view, snapshot, cat })
}
export type AvenueApi = ReturnType<typeof createAvenue>
