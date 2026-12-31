import type { WallItem } from './bedding.ts'

const ink = '#1a1c2b',
  ivory = '#fff8dd'
const path = (d: string, fill: string, alpha = 1) => `<path d="${d}" fill="${fill}" opacity="${alpha}"/>`
const line = (d: string, stroke: string, width = 1, alpha = 1) =>
  `<path d="${d}" stroke="${stroke}" stroke-width="${width}" opacity="${alpha}" fill="none"/>`
const repeat = (n: number, fn: (i: number) => string) => Array.from({ length: n }, (_, i) => fn(i)).join('')

function fibers(dense: boolean) {
  const fur = (factor: number) =>
    repeat(dense ? 92 : 50, (i) => {
      const x = 4 + ((i * 37 + factor * 19) % 92),
        y = 4 + ((i * 71 + Math.floor(i / 5) * 3 + factor * 43) % 92)
      return `M${x} ${y}l${1 + (i % 3)} ${(i % 5) - 2}`
    })
  return line(fur(1), ink, 0.9, 0.29) + line(fur(2), ivory, 0.85, 0.5)
}
function diamonds(spacing: number) {
  const d = repeat(100 / spacing, (i) => {
    const a = i * spacing,
      b = 100 - a
    return `M${a} 0l${b} ${b}M0 ${a}l${b} ${b}M${b} 0l-${b} ${b}M100 ${a}l-${b} ${b}`
  })
  return line(d, ink, 3, 0.18) + line(d, ivory, 0.85, 0.66)
}
function surface({ id, second }: WallItem) {
  const trim = '#' + second
  switch (id) {
    case 'aWave':
      return repeat(8, (i) => {
        const x = i * 12.5
        return (
          path(`M${x} 0l2 -9v100l-2 9Z`, '#8b9fb8') +
          path(`M${x + 2} -9l10.5 9v100l-10.5 -9Z`, '#475571') +
          path(`M${x + 7} -4.8l5.5 4.8v100l-5.5 -4.8Z`, '#242b42', 0.87) +
          line(`M${x + 2} -9v100`, '#bbc5d3', 1) +
          path(`M${x} 100l2 -9l10.5 9Z`, '#3c465d')
        )
      })
    case 'aButyl': {
      const stud = (edge: boolean) =>
        repeat(10, (j) =>
          repeat(9, (i) => {
            const x = i * 10 + 4 + (j % 2) * 4,
              y = j * 10 + 5
            return edge ? `M${x} ${y + 1}q3 5 6 0` : `M${x} ${y}a3 3 0 1 1 6 0a3 3 0 1 1 -6 0`
          })
        )
      return (
        path(stud(false), ink, 0.7) + line(stud(true), trim, 1.1) + path('M83 0h2v100h-2zM88 0h5v100h-5z', trim)
      )
    }
    case 'aRubber':
      return (
        fibers(true) +
        repeat(6, (i) => line('M0 ' + (10 + i * 16) + 'h100', trim, 1.5, 0.25)) +
        repeat(5, (j) =>
          repeat(4, (i) => path(`M${8 + i * 23 + (j % 2) * 11} ${8 + j * 20}l3 -2l3 2v4l-3 2l-3 -2Z`, trim, 0.55))
        )
      )
    case 'aLight':
      return diamonds(25) + fibers(false) + path('M7 0h2v100H7zM11 0h3v100h-3z', trim, 0.8)
    case 'wIvory':
      return (
        diamonds(50) +
        repeat(3, (j) =>
          repeat(3, (i) => {
            const x = 25 + i * 25,
              y = 25 + j * 25
            return (i + j) % 2 === 0
              ? path(`M${x - 15} ${y}q2 -9 15 -14q12 5 13 12q-17 -8 -28 2Z`, ivory, 0.7)
              : path(`M${x - 3} ${y}l3 -2l3 2l-3 3Z`, trim, 0.77)
          })
        ) +
        line('M2 2h96v96H2Z', trim, 2, 0.7)
      )
    case 'wFoil':
      return (
        path('M0 15L9 0h33L0 66ZM5 100L79 0h7L16 100ZM61 100l39 -58v27l-22 31Z', '#f2fbff') +
        path('M0 85L60 0h15L0 97ZM31 100L100 2v17l-57 81ZM91 100l9 -16v16Z', trim, 0.64) +
        line(
          repeat(24, (j) => `M0 ${j * 4 + 2}l15 1l20 -2l23 1l17 1l25 -1`),
          '#f2fbff',
          1,
          0.74
        ) +
        diamonds(20)
      )
    case 'wBubble': {
      const foam = (stamp: string) =>
        repeat(7, (j) => repeat(7 - (j % 2), (i) => `M${8 + 14 * i + (j % 2) * 7} ${8 + 14 * j}` + stamp))
      return (
        path('M0 0h100v100H0Z', trim, 0.68) +
        path(foam('m-6 0a6 6 0 1 0 12 0a6 6 0 1 0 -12 0Z'), '#a8ceda') +
        line(foam('m-4 1q0 -5 6 -5'), '#f3ffff', 2.4) +
        line(foam('m1 4q3 0 4 -4'), trim, 1.8) +
        path('M0 45L42 0h16L0 65ZM23 100L100 13v9l-69 78Z', '#f8ffff', 0.38)
      )
    }
    case 'wCell': {
      const grooves = repeat(4, (j) => repeat(3, (i) => `M${3 + i * 33} ${2 + j * 25}h28v21h-28Z`))
      return (
        line(grooves, ink, 3, 0.83) +
        line(grooves, trim, 1.3) +
        line(
          repeat(4, (j) => repeat(3, (i) => `M${5 + i * 33} ${10 + j * 25}v-6h18`)),
          ivory,
          1.5,
          0.23
        )
      )
    }
    case 'wWool': {
      const edge = 'M0 7H100M0 50H100M0 93H100'
      return (
        fibers(true) +
        line(edge, ink, 6, 0.23) +
        line(edge, trim, 3) +
        line('M0 12H100M0 45H100M0 55H100M0 88H100', trim, 1.1) +
        line(
          repeat(3, (j) => repeat(20, (i) => `M${1 + 5 * i} ${6 + 43 * j}l2 2`)),
          ink,
          1.1,
          0.55
        )
      )
    }
    case 'wCork': {
      const grains = (start: number) =>
        repeat(67, (i) => {
          const index = i + start
          const x = 3 + ((index * 71 + Math.floor(index / 5) * 17) % 91)
          const y = 4 + ((index * 43 + Math.floor(index / 9) * 11) % 92)
          const a = 1 + (i % 5)
          return `M${x} ${y}l${a} -2l1 ${1 + (i % 3)}l-${a + 1} 1Z`
        })
      return (
        path(grains(0), trim, 0.66) +
        path(grains(67), ivory, 0.5) +
        path(grains(134), '#6d341b', 0.46) +
        fibers(false)
      )
    }
    case 'wGray':
      return (
        repeat(10, (j) => line('M1 ' + (j * 10 + 5) + 'l7 -3.5l7 3.5'.repeat(7), '#d2d1c4', 1.7, 0.54)) +
        fibers(true)
      )
    default:
      return (
        repeat(
          10,
          (i) =>
            line('M0 ' + (i * 10 + 5) + 'h100', ink, 4, 0.8) +
            line('M0 ' + (i * 10 + 6.5) + 'h100', '#838088', 1.25, 0.78)
        ) + line('M3 3h94v94H3Z', trim, 2)
      )
  }
}

export function wallpaperArt(item: WallItem) {
  const h = item.id === 'aWave' ? 8 : 4 + Math.round(item.mm * 0.4)
  const tint = '#' + item.main,
    trim = '#' + item.second
  const binding =
    item.id === 'wFoil' || item.id === 'wBubble' ? '#edf3ec' : item.id === 'aRubber' ? '#222731' : '#d6a25b'
  const edge = 'M14 43l50 75l100 -32'
  const under = (z: number) => `M14 ${43 + z}l50 75l100 -32`
  const left = `M14 43l50 75v${h}l-50 -75Z`
  const right = `M64 118l100 -32v${h}l-100 32Z`
  const peel = `M111 ${105 + h}l53 -17q3 11 11 18l-49 17q-9 -5 -15 -18Z`
  const top =
    path('M0 0h100v100H0Z', tint) +
    surface(item) +
    path('M0 0h100L0 42Z', ivory, 0.12) +
    path('M100 55v45H0Z', ink, 0.09)
  const drawing =
    path(`M8 ${54 + h}L105 20L171 ${91 + h}L66 ${124 + h}Z`, ink, 0.37) +
    path(peel, '#edc47f') +
    line(peel, ink, 1.8) +
    line(`M114 ${111 + h}l51 -16m-48 20l52 -16M129 ${101 + h}l10 16m6 -21l10 16`, '#ac6330', 0.9) +
    path(left, tint) +
    path(left, ink, 0.59) +
    path(right, trim) +
    path(right, ink, 0.33) +
    line(under(h - 1), binding, item.id === 'aRubber' ? 5 : 2) +
    line(under(h + 1), ink, 2.5) +
    line(`M14 ${43 + h}v-${h}M164 ${86 + h}v-${h}`, ink, 2.4) +
    line('M14 43L114 11L164 86L64 118Z', ink, 3.8) +
    `<g transform="matrix(1 -.32 .5 .75 14 43)">${top}</g>` +
    line(edge, ink, 1.6, 0.85) +
    line('M64 118l100 -32', ivory, 0.85, 0.77) +
    line(`M64 118v${h}`, ink, 1.5)
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 144" aria-hidden="true" stroke-linejoin="round" stroke-linecap="round">${drawing}</svg>`
}
