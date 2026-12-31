import type { BeddingItem } from './bedding'
import { quiltCut, printStyle, liningShare } from './quilt-profile.ts'

function print(item: BeddingItem): string {
  switch (printStyle(item)) {
    case 'stripe':
      return '<path d="M0 10H24" stroke-width="4"/><path d="M0 4H24M0 16H24M0 18H24" stroke-width=".9"/>'
    case 'check':
      return '<path d="M12 0V24M0 12H24" stroke-width="6" opacity=".52"/><path d="M6 0V24M18 0V24M0 6H24M0 18H24" stroke-width="1.3"/>'
    case 'snow':
      return '<path d="M12 2v20M2 12h20M5 5l14 14M5 19L19 5" stroke-width="1.6"/><path d="M9 4l3 2 3-2M9 20l3-2 3 2M4 9l2 3-2 3M20 9l-2 3 2 3" fill="none"/><circle cx="2" cy="2" r=".8"/>'
    case 'leaf':
      return '<path d="M-2 11Q6 17 12 12T26 13" fill="none" stroke-width="1.2"/><path d="M6 14Q-1 8 4 3Q11 7 6 14M14 11Q14 1 22 4Q22 10 14 11M18 10Q25 14 20 21Q13 20 18 10M11 13Q13 22 4 21Q6 15 11 13" stroke="none"/>'
    case 'wave':
      return '<path d="M-6 6Q0 0 6 6T18 6T30 6M-6 12Q0 6 6 12T18 12T30 12" fill="none" stroke-width="2.3"/>'
    case 'diamond':
      return '<path d="M0 12L12 0 24 12 12 24Z" fill="none" stroke-width="1.8"/><path d="M9 12L12 9 15 12 12 15Z" stroke="none"/>'
    case 'twill':
      return '<path d="M-5 5L5-5M-5 17L17-5M-5 29L29-5M7 29L29 7M19 29L29 19" stroke-width="3"/>'
    case 'window':
      return '<path d="M0 12H24M12 0V24" stroke-width="1.8"/><path d="M0 8H24M8 0V24M0 16H24M16 0V24" stroke-width=".65"/>'
    case 'star':
      return '<path d="M12 2Q13 11 22 12Q13 13 12 22Q11 13 2 12Q11 11 12 2Z"/><circle cx="3.5" cy="3.5" r="1"/><circle cx="20.5" cy="20.5" r="1"/>'
    case 'vine':
      return '<path d="M-6 4Q0 3 6 12T18 12T30 4M7 14Q11 11 12 4M19 11Q20 15 16 21" fill="none" stroke-width="1.35"/><path d="M9 10Q3 11 5 3Q10 3 9 10M6 13Q8 21 1 20Q1 15 6 13M17 14Q14 6 21 4Q24 10 17 14" stroke="none"/><circle cx="12" cy="4" r="1.4"/><circle cx="16" cy="21" r="1.3"/>'
    case 'damask':
      return '<path d="M0 12L12 0 24 12 12 24Z" fill="none" stroke-width="1.4"/><path d="M12 5Q14 10 19 12Q14 14 12 19Q10 14 5 12Q10 10 12 5Z" fill="none" stroke-width="2"/><circle cx="12" cy="12" r="1.4"/>'
    case 'cable':
      return '<g fill="none" stroke-width="2.2"><path d="M12 0C5 5 5 7 12 12S19 19 12 24M12 0C19 5 19 7 12 12S5 19 12 24"/><path d="M2 0V24M22 0V24" stroke-width=".8"/></g>'
    case 'nordic':
      return '<path stroke="none" fill-rule="evenodd" d="M12 1L15 6L20 4L18 9L23 12L18 15L20 20L15 18L12 23L9 18L4 20L6 15L1 12L6 9L4 4L9 6ZM12 8L8 12L12 16L16 12Z"/><circle cx="2" cy="2" r="1"/>'
    case 'pine':
      return '<g stroke="none"><path d="M12 23L17 16H15L19 10H16L21 4H13V1H11V4H3L8 10H5L9 16H7Z"/><circle cx="4" cy="20" r="1.5"/><circle cx="21" cy="14" r="1.2"/></g>'
    case 'scales':
      return '<g stroke-width="1.7" fill="none"><path d="M0 12A12 12 0 0 1 24 12M4 12A8 8 0 0 1 20 12M8 12A4 4 0 0 1 16 12M-12 24A12 12 0 0 1 12 24A12 12 0 0 1 36 24M-8 24A8 8 0 0 1 8 24M16 24A8 8 0 0 1 32 24M-4 24A4 4 0 0 1 4 24M20 24A4 4 0 0 1 28 24"/></g>'
    case 'wheat':
      return '<path d="M12 2V21" stroke-width="1.4"/><path stroke="none" d="M11 4Q6 4 5 10Q11 10 11 4M13 4Q18 4 19 10Q13 10 13 4M11 10Q6 10 5 16Q11 16 11 10M13 10Q18 10 19 16Q13 16 13 10M12 16Q8 20 12 24Q16 20 12 16"/>'
    case 'hydrangea':
      return (
        '<g stroke="none">' +
        [
          [-5, -5],
          [-5, 5],
          [5, -5],
          [5, 5],
        ]
          .map(
            ([x, y]) =>
              '<path transform="translate(' +
              x +
              ' ' +
              y +
              ')" d="M12 12Q8 14 8 10Q10 8 12 12Q10 8 14 8Q16 10 12 12Q16 10 16 14Q14 16 12 12Q14 16 10 16Q8 14 12 12"/>'
          )
          .join('') +
        '<circle cx="12" cy="12" r="2"/></g>'
      )
    case 'rings':
      return '<path fill="none" stroke-width="1.8" d="M0 12A12 12 0 1 0 24 12A12 12 0 1 0 0 12 M0 12A12 12 0 0 0 12 0A12 12 0 0 0 24 12A12 12 0 0 0 12 24A12 12 0 0 0 0 12"/>'
    case 'chrysanthemum':
      return (
        '<g stroke="none">' +
        Array.from(
          { length: 12 },
          (_, i) => '<ellipse transform="rotate(' + i * 30 + ' 12 12)" cx="12" cy="5" rx="1.2" ry="4"/>'
        ).join('') +
        '<circle cx="12" cy="12" r="2"/></g>'
      )
    case 'basket':
      return '<path stroke-width="2.8" d="M2 1V11M6 1V11M10 1V11 M14 13V23M18 13V23M22 13V23 M13 2H23M13 6H23M13 10H23 M1 14H11M1 18H11M1 22H11"/>'
    case 'houndstooth':
      return '<path stroke="none" d="M0 0H12V12H0ZM12 0H18L12 6ZM24 0V6L18 12H12ZM0 12H6L0 18ZM12 12V18L6 24H0Z"/>'
    case 'rosette':
    case 'flower': {
      const n = item.id === 'qWinter' ? 8 : 5
      const petals = Array.from(
        { length: n },
        (_, i) => '<path transform="rotate(' + (i * 360) / n + ' 12 12)" d="M12 9Q6 4 12 2Q18 4 12 9"/>'
      ).join('')
      return (
        '<g stroke="none">' +
        petals +
        '<circle cx="12" cy="12" r="1.7"/><path d="M1 6Q1 1 6 1Q6 5 1 6M18 23Q19 18 23 18Q23 22 18 23"/></g>'
      )
    }
    case 'herring':
      return '<path d="M-2 0L12 7 26 0M-2 12L12 19 26 12M-2 24L12 31 26 24M-2-12L12-5 26-12" stroke-width="3.7" fill="none"/>'
    case 'band':
      return '<path d="M12 0V24" stroke-width="7"/><path d="M6 0V24M18 0V24" stroke-width="1.5"/>'
    case 'dot':
      return '<circle cx="12" cy="12" r="3"/>'
  }
}
export function quiltArt(item: BeddingItem): string {
  const [rows, cols, loft, repeat] = quiltCut(item)
  const key = 'fold-' + item.id + '-'
  const url = (name: string) => 'url(#' + key + name + ')'
  const face = '#' + item.main,
    trim = '#' + item.second
  const twin = liningShare(item)
  const folds = twin ? 4 : 3
  const pitch = Math.min(Math.floor(56 / folds), Math.round(5.5 + Math.sqrt(item.cm) * (twin ? 2.26 : 2.96)))
  const y = 119 - pitch * folds
  const tile = Math.round(111 / repeat)
  const stitch =
    rows < 0
      ? 'M-8 8L8-8 M0 24L24 0 M16 32L32 16 M-8 16L8 32 M0 0L24 24 M16-8L32 8'
      : (rows ? 'M0 0V24M24 0V24' : '') + (cols ? 'M0 0H24M0 24H24' : '')
  const wd = rows < 0 ? 40 : Math.round(146 / (rows || 6))
  const ht = rows < 0 ? 40 : Math.round(92 / (cols || 4))
  const defs = `<defs>
    <radialGradient id="${key}pad" cx=".38" cy=".64" r=".64">
      <stop stop-color="#fff9d2" stop-opacity="${0.09 + loft * 0.19}"/><stop offset=".55" stop-color="#fff6d4" stop-opacity=".026"/><stop offset=".98" stop-color="#2c1734" stop-opacity="${0.04 + loft * 0.23}"/>
    </radialGradient>
    <pattern id="${key}print" patternTransform="skewX(31.6)" patternUnits="userSpaceOnUse" width="${tile}" height="${tile}" viewBox="0 0 24 24"><g fill="${trim}" stroke="${trim}" opacity=".89">${print(item)}</g></pattern>
    <pattern id="${key}stitches" patternTransform="skewX(31.6)" patternUnits="userSpaceOnUse" width="${wd}" height="${ht}" viewBox="0 0 24 24" preserveAspectRatio="none">
      ${rows > 0 && cols ? '<rect width="24" height="24" fill="' + url('pad') + '"/>' : ''}
      <g fill="none"><path d="${stitch}" stroke="#281c35" opacity="${0.07 + 0.13 * loft}" stroke-width="3.2"/><path d="${stitch}" stroke="#28182b" stroke-width=".8" opacity=".34"/><path d="${stitch}" transform="translate(.6 .6)" stroke="#fff1d6" stroke-width=".74" stroke-dasharray="1.45 .6" opacity=".7"/></g></pattern>
    <linearGradient id="${key}face" x2="0" y2="1">
      <stop stop-color="#fff8dc" stop-opacity=".35"/><stop offset=".27" stop-color="#fff" stop-opacity=".03"/><stop offset=".62" stop-color="#281b2d" stop-opacity=".17"/><stop offset="1" stop-color="#1b1630" stop-opacity=".61"/>
    </linearGradient>
    <linearGradient id="${key}gleam" x1="0" y1=".2" x2=".96" y2=".8">
      <stop stop-color="#fff5d6" stop-opacity=".25"/><stop offset=".32" stop-color="#fff" stop-opacity=".06"/><stop offset=".45" stop-color="#fff" stop-opacity="${item.gloss * 0.66}"/><stop offset=".58" stop-color="#fff" stop-opacity=".03"/><stop offset="1" stop-color="#251e39" stop-opacity=".26"/>
    </linearGradient></defs>`
  const layers = []
  let level = 119
  for (let i = folds - 1; i >= 0; i--) {
    const lined = twin && i >= 2
    const color = lined ? trim : face
    const inside = Math.round(2 * pitch * twin)
    const h = twin ? (lined ? inside : 2 * pitch - inside) : pitch
    const radius = Math.round(h * 0.45)
    level -= h
    const body = `M${radius} 0 Q-2 0 0 ${radius} Q-1 ${h + 1} ${radius} ${h + 1} Q38 ${h + 3} 71 ${h} Q90 ${h - 1} 112 ${h + 1} Q123 ${h + 1} 124 ${radius} Q124 0 117 0Z`
    const roll = `M119 0 L155 -59 Q163 -65 162 ${radius - 58} Q163 ${h - 58} 156 ${h - 52} L124 ${h - 1} Q120 ${h + 1} 112 ${h + 1} Q124 ${radius} 119 0Z`
    layers.push(`<g transform="translate(${7 + (i % 2) * 2} ${level}) skewY(6)">
      <path d="${body}" fill="${color}" stroke="#312239" stroke-width="1.7"/>
      <path d="${body}" fill="${url('print')}" opacity=".72"/>
      <path d="${body}" fill="${url('face')}"/>
      <path d="${roll}" stroke="#342437" stroke-width="1.7" fill="${color}"/>
      <path d="${roll}" fill="#281729" opacity=".32"/>
      <path d="M3 ${radius} Q32 ${radius + 2} 64 ${radius} T114 ${radius} Q121 ${radius + 1} 125 ${radius - 4} L158 ${radius - 56}" stroke="${trim}" stroke-width="1.5" fill="none"/>
      <path d="M132 ${radius - 15}L156 ${radius - 50}" stroke="#24182b" stroke-opacity=".7" stroke-width="2.2"/>
      <path d="M132 ${radius - 14}L156 ${radius - 49}" stroke="#ffeecb" stroke-opacity=".46"/>
    </g>`)
  }
  const top =
    'M5 -2 Q-2 -1 2 6 L37 61 Q39 65 47 64 Q58 67 72 64 Q88 67 101 64 Q113 67 127 64 Q140 67 150 64 Q166 64 160 57 Q155 43 147 39 Q144 28 136 22 Q132 9 125 3 Q122 -2 112 -1 Q96 -4 82 -1 Q71 -4 62 -1 Q53 -4 44 -1 Q35 -4 24 -1 T5 -2Z'
  const close = 'M9 2Q55 4 111 2Q118 1 121 7L155 58Q159 61 150 61'
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 144" aria-hidden="true" stroke-linejoin="round">
    ${defs}<path d="M5 122L44 70L178 85L131 139Z" fill="#211627" opacity=".35"/>
    ${layers.join('')}
    <g transform="translate(7 ${y}) skewY(6) scale(1 -1)">
      <path d="${top}" fill="${face}" stroke="#32283d" stroke-width="1.8"/>
      <path d="${top}" fill="${url('print')}"/>
      <path d="${top}" fill="${url('stitches')}"/>
      <path d="${top}" fill="${url('gleam')}"/>
      <path d="${close}" fill="none" stroke="${trim}" stroke-width="2.7"/>
      <path d="${close}" fill="none" stroke="#2a192e" stroke-width=".6" stroke-dasharray="1.5 1.1" opacity=".55"/>
      <path d="M31 -2L72 65L48 65Q39 65 36 60L2 7Q-2 -1 5 -2Z" fill="${trim}" stroke="#39263d" stroke-opacity=".55" stroke-width="1"/>
      <path d="M31 -2L72 65L48 65Q39 65 36 60L2 7Q-2 -1 5 -2Z" fill="${url('gleam')}"/>
      <path d="M25 0L64 63" fill="none" stroke="${face}" stroke-width="2.8"/>
      <path d="M21 0L60 63M29 0L68 63" stroke="${face}" stroke-width=".9" stroke-dasharray="1.5 .8"/>
      <path d="M9 0L48 63" stroke="#fff4cd" opacity=".65" stroke-width="1.6"/>
    </g>
    <g transform="translate(93 ${y + 9}) skewY(6)"><path d="M0 0H18L17 16H1Z" fill="#f7e7bf" stroke="#3d2834" stroke-width=".8"/><path d="M3 4H15M3 11H12M3 13H9" stroke="#623c3c" stroke-width="1"/><path d="M3 7H15" stroke="${face}" stroke-width="2.4"/></g>
   </svg>`
}
