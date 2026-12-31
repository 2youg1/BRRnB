import { path, rect, dot, ink, shine, ice, repeat, parts, gold, beats } from '../src/bar-art.ts'
type Shot = [x: number, y: number, tilt: number, tinX: number, tinY: number, angle: number]
const shots: Shot[] = [
  [0, 0, 0, 13, 38, 0],
  [0, 6, -2, 11, 32, -4],
  [-3, -9, 2, 8, -6, 1],
  [4, 8, -4, 7, 37, 2],
  [-3, -12, 4, 7, -11, 0],
  [5, 5, -7, 0, 34, 6],
  [-8, -3, 12, 0, 38, 71],
  [6, 3, 23, 31, 17, 65],
  [22, -3, -28, 36, -23, 46],
  [-2, -10, -8, -8, 2, -14],
  [16, -3, 21, -33, 17, -37],
  [-8, 3, 17, 2, 27, 63],
  [-19, -4, -19, 32, 11, 39],
  [-14, 4, -12, 26, -22, -16],
  [-21, 2, 23, 27, -7, -33],
  [-12, -6, -14, 36, 12, 39],
  [8, 4, 0, 0, 30, 86],
  [24, -3, 31, -32, 13, -45],
  [0, 5, 2, 3, -2, -8],
  [-16, -6, -27, 22, -20, -27],
  [-9, 6, 21, 28, 11, 6],
  [6, 12, 8, 1, 43, 89],
  [0, 8, -4, 0, 40, 90],
  [0, 0, 0, 0, 0, 0],
]
if (shots.length !== beats.length) throw new Error('bar frames out of sync')
const use = (id: string) => '<use href="#br-' + id + '"/>'
const pose = (id: string, x: number, y: number, a: number, scale = 1) =>
  '<use href="#br-' + id + '" transform="translate(' + x + ' ' + y + ') rotate(' + a + ') scale(' + scale + ')"/>'
const line = (d: string, c: string, w: number) =>
  '<path fill="none" stroke="' + c + '" stroke-width="' + w + '" stroke-linecap="round" d="' + d + '"/>'
function atlas(roof: boolean) {
  const { face, uniform, paw, blue, light } = parts(roof)
  const fur =
    path(
      'M-22 -19Q1 -15 17 -31L14 -27L36 -39L30 -32L51 -37L44 -30L63 -33L54 -26L72 -27L59 -18L62 -15L42 -11Q9 -6 -22 -19Z',
      ink
    ) +
    path('M-17 -18Q0 -16 29 -33L24 -27L45 -33L37 -26L57 -30L47 -23L64 -24Q36 -7 -17 -18Z', blue) +
    path('M-5 -17L40 -29L28 -23L49 -27Q22 -17 -5 -17Z', light)
  const defs =
    '<defs>' +
    ['4.5 0.45', '2.8 0.38']
      .map(
        (sigma, i) =>
          '<filter id="br-blur-' +
          i +
          '" x="-35%" y="-35%" width="170%" height="170%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="' +
          sigma +
          '"/></filter>'
      )
      .join('') +
    Object.entries({ mask: face, suit: uniform, grip: paw, tin: gold, tuft: fur })
      .map(([id, shape]) => '<g id="br-' + id + '">' + shape + '</g>')
      .join('') +
    '</defs>'
  function frame([x, y, a, tx, ty, angle]: Shot, i: number) {
    const [px, py, pa, u, v, b] = shots[Math.max(0, i - 1)]
    const landing = i === shots.length - 1
    const fast = i >= 2 && i < shots.length - 2
    const scale = fast ? 1.09 : 1
    const turn = (angle * Math.PI) / 180
    const dx = Math.round(Math.sin(turn) * 20)
    const dy = Math.round(Math.cos(turn) * 20)
    function arm(side: -1 | 1) {
      const grab = angle < -20 ? -side : side
      const hx = tx + grab * dx + side * 4
      const hy = ty - grab * dy
      const sx = side * 18 + Math.round(x * 0.45)
      const sy = 41 + Math.round(y * 0.43 + a * side * 0.12)
      const elbow = Math.round((sx + hx) * 0.5) + side * (hy < 0 ? 22 : 14)
      const bend = hy < 0 ? 12 : 52
      const d = 'M' + sx + ' ' + sy + 'Q' + elbow + ' ' + bend + ' ' + hx + ' ' + hy
      return line(d, ink, 15) + line(d, '#e2c4b2', 11) + line(d, '#fff4db', 8)
    }
    const sweep = fast
      ? '<g opacity=".25">' +
        pose('mask', px, py, pa, scale) +
        pose('tin', u, v, b) +
        '</g>' +
        '<g opacity=".34">' +
        pose('mask', Math.round((x + px) / 2), Math.round((y + py) / 2), Math.round((a + pa) / 2), scale) +
        '</g>'
      : ''
    const fx = fast
      ? repeat(7, (j) => {
          const n = (j - 3) * 6
          const end = (angle * Math.PI) / 180,
            start = (b * Math.PI) / 180
          const x1 = Math.round(u + n * Math.sin(start))
          const y1 = Math.round(v - n * Math.cos(start))
          const x2 = Math.round(tx + n * Math.sin(end))
          const y2 = Math.round(ty - n * Math.cos(end))
          const arc = angle > b ? 13 : -13
          const d =
            'M' +
            x1 +
            ' ' +
            y1 +
            'Q' +
            Math.round((x1 + x2) / 2 + arc) +
            ' ' +
            Math.round((y1 + y2) / 2 + 6) +
            ' ' +
            x2 +
            ' ' +
            y2
          return line(d, j % 2 ? '#fff2bf9c' : '#f69f4a68', j % 2 ? 2 : 5)
        })
      : ''
    const speed = fast
      ? repeat(4, (j) => {
          const side = j % 2 === 0 ? -1 : 1
          const ex = side * (48 + (j >= 2 ? 10 : 0)) + x
          const ey = ((i * 13 + j * 27) % 51) - 18
          const length = 9 + ((i * 11 + j * 17) % 15)
          const dir = ty > v ? 1 : -1
          return line(
            'M' + ex + ' ' + ey + 'q' + side * 8 + ' ' + dir * 5 + ' ' + side * length + ' ' + dir * (9 + j * 2),
            j > 1 ? shine : ice,
            j < 2 ? 2 : 1
          )
        })
      : ''
    const faceNow = pose('mask', x, y, a, scale)
    const fuzz = landing
      ? use('tuft')
      : fast && i > 6
        ? '<g transform="translate(' +
          x +
          ' ' +
          y +
          ') rotate(' +
          a +
          ') scale(' +
          (x > px ? -0.86 : 0.86) +
          ' .9)">' +
          use('tuft') +
          '</g>'
        : ''
    const straight =
      '<g transform="rotate(-16 0 35)">' +
      path('M-12 30L0 32L11 31V40L0 36L-12 39Z', '#8b2b40', ink) +
      rect(-3, 32, 6, 6, '#ff8258') +
      '</g>' +
      rect(-17, -8, 4, 1, ink) +
      rect(13, -8, 4, 1, ink) +
      rect(-7, 10, 14, 7, '#fff4db') +
      dot(0, 15, 2.3, ink) +
      dot(0, 16, 1, '#ffb097')
    const held =
      arm(-1) +
      arm(1) +
      pose('tin', tx, ty, angle) +
      pose('grip', tx + dx + (angle < -20 ? -4 : 4), ty - dy, angle, 1.14) +
      pose('grip', tx - dx + (angle < -20 ? 4 : -4), ty + dy, angle, 1.14)
    const body =
      '<g transform="translate(' +
      Math.round(x * 0.38) +
      ' 0) rotate(' +
      Math.round(a * 0.42) +
      ' 0 51)">' +
      use('suit') +
      '</g>'
    const drawing = body + faceNow + fuzz + (landing ? straight : i ? fx + held : '')
    const slant = Math.round((Math.atan2(ty - v, tx - u) * 180) / Math.PI)
    const flick =
      '<g transform="rotate(' +
      slant +
      ')"><g filter="url(#br-blur-' +
      ([6, 8, 10, 12, 14, 17, 19, 21].includes(i) ? 1 : 0) +
      ')"><g transform="rotate(' +
      -slant +
      ')">' +
      drawing +
      '</g></g></g>'
    const figure = fast ? sweep + flick + speed : drawing
    return (
      '<svg x="' +
      (i % 6) * 200 +
      '" y="' +
      Math.floor(i / 6) * 126 +
      '" width="200" height="126" viewBox="-100 -66 200 126" overflow="hidden">' +
      figure +
      '</svg>'
    )
  }
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges" width="2400" height="1008" viewBox="0 0 1200 504">' +
    defs +
    shots.map(frame).join('') +
    '</svg>'
  )
}
process.stdout.write(atlas(process.argv[2] === 'roof'))
