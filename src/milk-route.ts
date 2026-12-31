import type { WorldState } from './state'
import { day, H, period } from './calendar.ts'
import { WorldSeed } from './seeds.ts'

type Street = Pick<WorldState, 'seed' | 't' | 'garage'>

export function onMilkRoute(s: Street, district: number, count: number) {
  if (s.garage?.milkSticker) return false
  const draw = WorldSeed.stream(s.seed, 'view.milk-route', day(s))
  const stop = draw(count)
  const start = period(s) + draw(12) * 2 * H
  return district === stop && s.t >= start && s.t < start + 2 * H
}

const colors: Record<string, string> = {
  x: '#29202a',
  a: '#9d5d1b',
  o: '#dd8d18',
  y: '#ffbd28',
  l: '#ffd440',
  h: '#ffe479',
  v: '#ffe4a0',
  m: '#edc57e',
  t: '#d5a256',
  b: '#64410d',
  g: '#66934a',
  w: '#b3db7b',
  k: '#0c100b',
}

const cells = [
  '.........xxxxx',
  '.......xxlhhhhx',
  '......xlggwllhlx',
  '......klygkwllhlx',
  '......klygglllhhx',
  '......xyyyyllllhlx',
  '......xkkkyllyllhx',
  '.......xaooyyylllhx',
  '.......xoyyyyllllhx',
  '.......xoyyyylllllhx',
  '.......xoyyyylllllhx',
  '......xoyyyyllllllhlx',
  '......xyyyyllllllllhx',
  '.....xoyyyyylllllllhx',
  '.....xymmmmylllllllhlx',
  '....xymvvvmmyllyllllhx',
  '....xymvvvvvmaoylllyhx',
  '...xymvvvvvvmaoylllyhlx',
  '..xoymvvvvvvmboyyllyylx',
  '.xoymvvvvvvmyylllllyylx',
  '.xomvvvvvvmyllllllyyyylx',
  'xbamvbbvmylllllllyyyyylx',
  'xbmvvbaoyyyyyyyyyoyyyylx',
  'xkbvbbayyyyyyyyyooyyyylx',
  'xbmvkbbooooooootmyyyyylx',
  '.xbmvbbaaaatmmmmyyyyyylx',
  '.xommmttmmmmmmmmmyyyyylx',
  '.xoymmmmmmmmmmmmyyyyyylx',
  '..xoyymmmmmmttmyyyyyyylx',
  '..xoyyyyyyyyyyyyyyyyyyx',
  '...xoyyyyyyyyyyyyyyyyox',
  '....xoyyyyyyyyyyyyyyox',
  '....xxoyyyyyyyyyyyyox',
  '.....xaooooooooooooyx',
  '.....xyaaaaaxayylllyx',
  '......xoyyyoxoyylllx',
  '......xoyyyoxxoyyllyx',
  '.......xoyoax.xoyyyx',
  '.......xaoyx..xoyyyx',
  '........xaox...xoyox',
  '........xaax...xaox',
  '.......xbabx....xbax',
  '....xxxbbaabx...xbbx',
  '...xbbbbbbbbx.xxbaabx',
  '...xxxkxxxxxxxbbbaabx',
  '............xbbbbbbx',
  '............xxkxkxx',
  '..............xxx',
]

function cutout() {
  const paths = new Map<string, string>()
  for (const [y, line] of cells.entries()) {
    for (const run of line.matchAll(/([a-z])\1*/g)) {
      const color = run[1]
      const w = run[0].length
      paths.set(color, (paths.get(color) ?? '') + 'M' + run.index + ' ' + y + 'h' + w + 'v1h-' + w + 'Z')
    }
  }
  return [...paths].map(([tone, d]) => '<path fill="' + colors[tone] + '" d="' + d + '"/>').join('')
}

let figure: string | undefined
export function milkVisitor(night: number) {
  figure ??= cutout()
  return (
    '<g transform="translate(101 67)"><path fill="#20345385" d="M2 44H22V46H2Z"/><path fill="#25375566" d="M10 46H31V48H10Z"/><g opacity="' +
    (1 - night * 0.12) +
    '">' +
    figure +
    '</g></g>'
  )
}
