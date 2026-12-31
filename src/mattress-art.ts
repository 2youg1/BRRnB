import type { BeddingItem } from './bedding'
import { mattressCore } from './cabin/mattress.ts'

const ink = '#222335',
  bone = '#fff8dd'
const repeat = (n: number, make: (i: number) => string) => Array.from({ length: n }, (_, i) => make(i)).join('')
const line = (d: string, color: string, width: number, opacity = 1) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" opacity="${opacity}"/>`
const fill = (d: string, color: string, opacity = 1) => `<path d="${d}" fill="${color}" opacity="${opacity}"/>`
const group = (transform: string, body: string) => `<g transform="${transform}">${body}</g>`
function ticking({ pattern, second }: BeddingItem) {
  const trim = '#' + second
  const rows = (n: number, path: string) => repeat(n, (i) => `M6 ${7 + (i * 46) / (n - 1)}${path}`)
  const cols = (n: number) => repeat(n, (i) => `M${6 + (i * 108) / (n - 1)} 6v48`)
  const grid = (path: string) => repeat(4, (j) => repeat(9, (i) => `M${12 + i * 12} ${12 + j * 12}${path}`))
  switch (pattern) {
    case 'dot':
      return fill(grid('a2.6 2.6 0 1 0 .1 0Z'), trim, 0.86)
    case 'herring':
      return line(rows(9, 'l' + '6 -4 6 4 '.repeat(9)), trim, 2.3, 0.83)
    case 'wave':
      return line(rows(6, 'q4.5 -5 9 0' + 't9 0'.repeat(11)), trim, 2.6, 0.83)
    case 'diamond':
      return line(grid('m0 6l6 -6 -6 -6 -6 6 6 6'), trim, 1.6, 0.95)
    case 'check':
      return line(cols(10) + rows(5, 'h108'), trim, 2, 0.68)
    case 'band':
      return line(cols(7), trim, 6) + line(cols(13), trim, 1.4, 0.8)
    case 'stripe':
      return line(rows(7, 'h108'), trim, 2.1) + line(rows(7, 'm0 2.4h108'), trim, 0.65)
    default:
      return line(grid('m-5 5l10 -10m-10 4l4 -4m2 10l4 -4'), trim, 1.8, 0.75)
  }
}
function cutaway(item: BeddingItem, h: number) {
  const core = mattressCore(item.id)
  const row = (top: number, height: number, color: string) => fill(`M0 ${top}h72v${height}H0Z`, color)
  const latex = (top: number, height: number) =>
    row(top, height, '#e2bd77') +
    line(
      repeat(14, (i) => `M${3 + i * 5} ${top + height * 0.5}v.2`),
      '#765138',
      Math.min(height * 0.44, 3.4)
    ) +
    line(`M0 ${top + height}h72`, '#785b39', 1.2)
  const coils = (y: number, depth: number, pocket: boolean) => {
    const spring = pocket ? 'M1.1 1Q4.5 -1 7.9 1V11Q4.5 13 1.1 11Z' : 'M1 .6H8Q4.5 6 8 11.4H1Q4.5 6 1 .6Z'
    return repeat(8, (i) =>
      group(
        `translate(${i * 9} ${y})scale(1 ${depth / 12})`,
        fill(spring, pocket ? (i % 2 ? '#b5c6cd' : '#e1e5de') : '#455168') +
          line(spring, pocket ? '#5b6572' : '#cdd6d0', 0.92) +
          line('M2 2L7 3.5 2 5 7 6.5 2 8 7 9.5', pocket ? '#607482' : '#f9dfad', 0.95, pocket ? 0.58 : 1)
      )
    )
  }
  const pores = repeat(3, (j) => repeat(13, (i) => `M${3 + i * 5 + (j % 2) * 2} ${((j + 1) * h) / 4}h.1`))
  let art: string
  if (core === 'latex') art = latex(0, h)
  else if (core === 'gel')
    art = row(0, h, '#c6e2dc') + row(0, h * 0.35, '#209eb8') + line('M0 1h72', '#94fcf3', 1.6)
  else if (core === 'coir')
    art =
      row(0, h, '#f1d4a5') +
      row(h * 0.16, h * 0.68, '#996541') +
      line(
        repeat(3, (j) => `M1 ${h * 0.3 + j * 3}l${'3 -1.8 4 2 '.repeat(10)}`),
        '#f5c97a',
        1.15
      )
  else if (core === 'foam') art = row(0, h, '#f0d6a9') + line(pores, '#bf8a54', 1.45, 0.73)
  else {
    const cap = core === 'hybrid' ? (h * 3) / item.cm : h * 0.205
    const foot = h * 0.915
    art =
      row(0, h, '#323a4c') +
      (core === 'hybrid' ? latex(0, cap) : row(0, cap, '#ecc88c')) +
      row(foot, h - foot, '#e7ce9b')
    art +=
      core === 'double'
        ? coils(cap, h * 0.33, true) +
          row(h * 0.535, h * 0.055, '#cc965a') +
          coils(h * 0.59, foot - h * 0.59, true)
        : coils(cap, foot - cap, core !== 'coil')
  }
  return art + line(`M0 0h72v${h}H0Z`, ink, 1.6)
}
export function mattressArt(item: BeddingItem): string {
  const h = 6 + Math.round(item.cm * 1.5),
    trim = '#' + item.second,
    face = '#' + item.main
  const top = 'M6 0H114Q120 0 120 6V54Q120 60 114 60H6Q0 60 0 54V6Q0 0 6 0Z'
  const bed = 'matrix(.93333 -.35 .93333 .5 0 0)'
  const band = (w: number) => `M0 0h${w}v${h}H0Z`
  const side = (w: number) =>
    fill(band(w), trim) +
    line(band(w), ink, 1.8) +
    line(`M1 3H${w - 1}M1 ${h - 3}H${w - 1}`, face, 1.4) +
    line(`M1 ${h - 1}H${w - 1}`, ink, 2.1, 0.48)
  const pocket = group(
    'matrix(1 -.375 0 1 56 30)',
    side(112) +
      group(`translate(4 3)`, cutaway(item, h - 6)) +
      (h > 26 ? line(`M79 ${h / 2}h29`, ink, 6, 0.36) + line(`M80 ${h / 2 - 1}h27`, face, 4.5) : '')
  )
  const toe = group(
    'matrix(1 .53571 0 1 0 0)',
    side(56) +
      fill(band(56), ink, 0.22) +
      group(
        `translate(9 ${h / 2 - 4})`,
        fill('M0 0h21v8H0Z', bone) + fill('M2 1h5v6H2Z', trim) + line('M9 3h10m-10 2h7', ink, 1)
      ) +
      (item.id === 'mDouble' ? line(`M1 ${h * 0.6}h54`, face, 1.6) : '')
  )
  const crown = group(
    bed,
    fill(top, face) +
      ticking(item) +
      fill('M6 4H54L29 56H6ZM60 4H73L48 56H35Z', '#fff', 0.19) +
      line('M4 5H116V55H4Z', trim, 0.9, 0.84) +
      line('M4 57H114Q117 57 117 53V6', ink, 3, 0.18) +
      line('M3 54V7Q3 3 8 3H114', bone, 2.8, 0.88) +
      line(top, ink, 2.4)
  )
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 144" aria-hidden="true" stroke-linejoin="round" stroke-linecap="round">${group(
    `translate(6 ${74 - h * 0.5})`,
    group(`translate(0 ${h + 4})` + bed, fill(top, ink, 0.5) + line(top, ink, 7, 0.22)) + pocket + toe + crown
  )}</svg>`
}
