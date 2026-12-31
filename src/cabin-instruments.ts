import { timerSeconds } from './fit-energy.ts'
import type { FitType } from './fit-space'
import type { Move } from './handling'

const digits = ['abcdef', 'bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'acdefg', 'abc', 'abcdefg', 'abcdfg']
const bars = {
  a: '2 1 4 0H14L16 1 14 3H4Z',
  b: '16 2 17 3V12L15.5 14 14 12V4Z',
  c: '15.5 15 17 17V26L16 27 14 25V17Z',
  d: '2 28 4 26H14L16 28 14 29H4Z',
  e: '2.5 15 4 17V25L2 27 1 26V17Z',
  f: '2 2 4 4V12L2.5 14 1 12V3Z',
  g: '2.8 14.5 4.5 13H13.5L15.2 14.5 13.5 16H4.5Z',
}
function clockFace(time: string) {
  const leds = Array.from(time, (ch, i) => {
    if (ch === ':') return '<path d="M44 8h3v3h-3zM44 19h3v3h-3z"/>'
    const paths = Object.entries(bars).map(
      ([key, d]) => '<path d="M' + d + '" opacity="' + (digits[Number(ch)]?.includes(key) ? 1 : 0.073) + '"/>'
    )
    return '<g transform="translate(' + (i * 21 + (i > 2 ? -9 : 0)) + ' 0)">' + paths.join('') + '</g>'
  })
  return (
    '<svg viewBox="0 0 94 34" fill="currentColor" aria-label="' +
    time +
    '" role="img"><g transform="translate(4 2) skewX(-5)">' +
    leds.join('') +
    '</g></svg>'
  )
}

export function meter(time: string, label: string) {
  const size = Math.min(5.6, 25 / Math.max(1, label.length))
  return `<div class="cg-meter">
    <time class="cg-clock" datetime="${time}">${clockFace(time)}</time>
    <div class="cg-station" style="--letters:${size}cqw">${label}</div>
  </div>`
}

const views = [
  ['berth', '铺位', 'M3 7v15m0-4h28v4M3 13h10V9H7v4m7 0h17v5m-17-5V8h12l5 3v2'],
  ['rear', '尾门', 'M6 21v-18h22v18H6zm11-18v18m-3-10v4m6-4v4M9 21v2h3v-2m10 0v2h3v-2M3 7v5m28-5v5'],
  ['home', '全厢', 'M2 9 21 2l11 5v10l-19 6-11-5zm0 0 11 5 19-7M13 14v9M21 2v10L2 18m19-6 11 5'],
  ['top', '俯看', 'M2 5h30v15H2zm5 1v13M2 9h5M2 16h5M30 12.5H19m5-4-5 4 5 4'],
  [
    'street',
    '绕车',
    'M3 18v-6L7 6h6v12h13m-19 0H3m10-13V4h18v14h-2M5 12h5V8M7 18a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0m17 0a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0',
  ],
] as const
export function switchBank() {
  const keys = views
    .map(
      ([lens, name, path]) => `<button type="button" data-lens="${lens}" aria-label="${name}">
    <span><i></i><svg viewBox="0 0 34 25" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${path}"/></svg>${name}</span>
  </button>`
    )
    .join('')
  return `<div class="cg-switches" role="group" aria-label="看向">
    <div>${keys}</div>
  </div>`
}

const atlas = {
  quilt: 0,
  mat: 1,
  deck: 2,
  bin: 3,
  cell: 4,
  strip: 5,
  lamp: 6,
  fan: 7,
  vent: 8,
  inlet: 9,
  flask: 10,
  mug: 11,
  boots: 12,
  heater: 13,
  bed: 14,
  locker: 15,
} as const satisfies Record<FitType | Move, number>
export function miniature(name: FitType | Move) {
  const i = atlas[name]
  return `<i class="cg-prop" aria-hidden="true" style="background-position:${((i % 4) * 100) / 3}% ${(Math.floor(i / 4) * 100) / 3}%"></i>`
}

const heatTicks = Array.from(
  { length: 16 },
  (_, i) => `<path transform="rotate(${16 * i - 120} 40 40)" d="M40 11v${i % 5 ? 3 : 6}"/>`
).join('')

export function dial(remaining: number) {
  const degrees = Math.round(240 * Math.min(1, Math.max(0, remaining / timerSeconds)) - 120)
  return `<span class="cg-dial" aria-hidden="true" style="--angle:${degrees}deg">
    <svg viewBox="0 0 80 68" fill="currentColor"><g stroke="currentColor" stroke-width="1.5">${heatTicks}</g>
    <text x="8" y="61">0</text><text x="18" y="16">5</text><text x="55" y="16">10</text><text x="64" y="61">15</text></svg>
    <i></i></span>`
}

export const vanMark =
  '<svg aria-hidden="true" viewBox="0 0 68 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M0 13h14m40 0h14M17 17V9l5-5h6v13h12m5 0h5V2H28M17 17h4m3-10v4h-6M32 6h14m-14 4h14"/><circle cx="23" cy="18" r="3"/><circle cx="43" cy="18" r="3"/></svg>'

const glyphs: Record<string, string> = {
  fold: 'M3 16h22v6H3zM6 15 16 5l4 4-7 6M6 6v5H1M6 11Q9 2 16 3',
  lift: 'M14 2v24m-5-19 5-5 5 5M9 21l5 5 5-5M2 14h24M7 9l-5 5 5 5M21 9l5 5-5 5',
  pack: 'M3 10h22v14H3zM1 10l5-5h16l5 5M10 9v15m8-15v15m-7-9h6',
  unpack: 'M4 12v12h20V12M9 6 4 12H1l4-6h4M19 6l5 6h3l-4-6h-4M14 17V2m-5 5 5-5 5 5',
  put: 'M3 12v12h22V12M1 11h7l3 4h6l3-4h7M14 1v10m-4-5 4 5 4-5',
  switch: 'M14 2v12M8 6A10 10 0 1 0 20 6',
  wire: 'M9 2v8m10-8v8M5 10h18v2a9 9 0 0 1-18 0zM14 21v5',
  detach: 'M9 2v7m10-7v7M6 9h16v1a8 8 0 0 1-16 0zM14 23v4M7 22h14',
  move: 'M3 14h22M19 8l6 6-6 6M9 8l-6 6 6 6',
}
export function handSymbol(key: string) {
  const path = glyphs[key.split('-')[0]] ?? glyphs.move
  return `<svg aria-hidden="true" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`
}
