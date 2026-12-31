import type { Ink } from './camp-pixel.ts'
import { MotorsArt as Art } from './motors-art.ts'

const paper = '#ffedbf'
const red = '#a83928'
const outline =
  'M196 147 L202 125 Q189 98 213 78 C238 43 266 26 314 26 C382 26 407 60 432 122 C461 192 515 264 544 362 C583 460 605 518 590 615 Q580 690 510 747 C504 841 495 916 479 971 Q474 991 493 997 Q536 1021 465 1054 Q413 1089 388 1073 Q347 1077 339 1062 Q328 1040 368 1015 L435 989 Q443 985 433 969 C393 903 366 851 349 784 L338 784 Q317 889 312 946 Q311 960 331 967 Q349 976 344 997 Q341 1004 323 1004 L176 1019 Q124 1021 131 994 Q136 976 174 971 L268 950 Q277 948 265 932 C215 860 194 806 185 754 Q105 697 100 575 Q65 550 77 491 Q86 444 135 412 C177 340 232 283 232 230 C231 186 196 163 196 147Z'

function portrait(c: CanvasRenderingContext2D) {
  const paint = (path: string, color: Ink) => {
    c.fillStyle = color
    c.fill(new Path2D(path))
  }
  const stroke = (path: string, color: Ink, width: number) => {
    c.lineWidth = width
    c.strokeStyle = color
    c.stroke(new Path2D(path))
  }
  const light = (x: number, y: number, radius: number, ...colors: string[]) => {
    const g = c.createRadialGradient(x, y, 0, x, y, radius)
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color))
    return g
  }
  const wash = (x: number, y: number, u: number, v: number, ...colors: string[]) => {
    const g = c.createLinearGradient(x, y, u, v)
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color))
    return g
  }
  const disc = (x: number, y: number, w: number, h: number, color: Ink) => {
    c.fillStyle = color
    c.beginPath()
    c.ellipse(x, y, w, h, 0, 0, Math.PI * 2)
    c.fill()
  }
  c.save()
  c.translate(3, 10)
  stroke(outline, '#50301cb8', 57)
  c.restore()
  stroke(outline, paper, 54)
  c.save()
  c.clip(new Path2D(outline))
  paint(outline, wash(203, 694, 260, 997, '#96520a', '#e89111', '#be710a', '#5b3209'))
  paint('M346 747 L535 701 V1020 H421Z', light(498, 772, 221, '#ffda64', '#f7b428', '#be700a', '#673200'))
  paint(
    'M107 960 L257 955 Q301 951 315 941 L356 983 V1020 H114Z',
    wash(252, 953, 264, 1014, '#95540d', '#6a480c', '#251609')
  )
  paint(
    'M310 1044 L440 981 Q455 988 482 979 L530 1001 V1093 H320Z',
    wash(428, 992, 451, 1079, '#ac6c1b', '#83520d', '#39220b')
  )
  stroke(
    'M155 1001 Q141 1009 144 1021 M170 1000 Q163 1008 165 1021 M371 1040 Q358 1052 356 1071 M408 1044 Q406 1059 389 1075',
    '#201407',
    7
  )
  paint(
    'M60 35 L370 0 H600 V581 C600 692 510 796 331 784 C170 774 74 706 66 505Z',
    light(435, 325, 527, '#ffdd73', '#ffd24a', '#ffc235', '#efaa2c', '#cb7e0e')
  )
  paint('M186 11 H550 L585 577 H223Z', light(547, 189, 324, '#ffedac', '#ffdf6f', '#ffcd3900'))
  disc(206, 185, 172, 172, light(206, 185, 172, '#b96a07', '#df9e18', '#fbb42792', '#fcbd2b00'))
  disc(269, 38, 169, 169, light(269, 38, 169, '#fff497', '#ffdf4d', '#ffda419d', '#ffde4100'))
  paint('M191 113 L254 106 L276 162 Q224 146 193 150Z', wash(201, 140, 267, 136, '#f8d344', '#ffdb4900'))
  paint(
    'M105 496 Q136 400 212 328 C264 298 429 408 461 556 Q425 683 188 645 Q65 627 105 496Z',
    light(287, 434, 252, '#ffe5a2', '#efd18a', '#e5bf73', '#dfa948bc')
  )
  paint('M69 476 Q89 437 136 409 Q108 467 107 508Z', wash(84, 435, 110, 483, '#ffd342', '#95550d'))
  paint(
    'M67 507 Q87 466 112 469 Q131 471 111 491 Q104 500 117 514 Q122 524 113 534 Q121 547 113 556 Q120 570 108 578 L65 558Z',
    light(112, 476, 102, '#906222', '#574016', '#2b1909')
  )
  stroke('M86 518 Q96 533 114 534 M90 542 Q99 555 114 556', '#271907', 5)
  paint(
    'M141 531 Q175 503 285 495 L468 452 C451 570 349 565 255 590 Q155 621 141 531Z',
    wash(281, 522, 297, 602, '#ad6215b0', '#9b5a16a8', '#a4580e00')
  )
  paint(
    'M373 338 Q366 393 375 421 C331 434 290 458 242 489 L228 567 C379 553 462 545 501 439 Q527 362 485 280Z',
    wash(390, 358, 455, 518, '#ffdb5300', '#ffce3e', '#ffc236', '#e59914')
  )
  paint('M340 318 L476 307 L458 419 Q406 404 340 435Z', light(374, 419, 89, '#b5680c', '#ea991aac', '#ffb82700'))
  paint('M373 421 Q368 375 375 346 Q373 392 377 421Z', '#71390e')
  paint(
    'M148 524 C153 516 191 517 200 503 Q171 495 184 477 Q191 469 243 489 L293 554 Q234 571 184 587 Q163 592 166 568 Q141 572 150 548 L159 542 Q143 542 148 524Z',
    wash(157, 549, 242, 495, '#4b340a', '#654307', '#9a660e', '#edaa1c')
  )
  stroke('M154 543 Q167 543 183 535 M164 570 Q178 569 194 561', '#261805', 6)
  paint(
    'M201 481 Q224 481 242 489 Q304 438 378 421 L337 548 L230 569Z',
    wash(219, 537, 301, 495, '#eba52100', '#f5ae22', '#ffc63400')
  )
  disc(202, 104, 12, 23, '#91a350')
  disc(201, 106, 8, 17, '#141508')
  paint('M211 130 Q203 111 219 75 L244 130Z', wash(209, 96, 235, 97, '#ebaf2d', '#ffe05800'))
  disc(282, 96, 37, 30, light(273, 105, 35, '#997110aa', '#ba8d1900'))
  disc(284, 92, 31, 27, light(294, 94, 42, '#e3ffc5', '#b1d16e', '#679343', '#4f7833'))
  disc(292, 95, 15.8, 15.5, '#0b1006')
  paint('M193 144 Q213 143 255 146 C254 149 212 147 194 151Z', '#291c0c')
  c.restore()
  stroke(outline, '#85450f96', 4)
}

const width = 134
const height = 196

function print() {
  const label = Art.off(width * 3, height * 3)
  const { c, r, ink, grit } = Art.brush(label)
  c.scale(3, 3)
  c.lineJoin = 'round'
  c.lineCap = 'round'
  c.save()
  c.translate(-5, 4)
  c.scale(0.17, 0.17)
  portrait(c)
  c.restore()
  c.save()
  c.translate(106, 48)
  c.rotate(0.036)
  r(-1, 0, 21, 142, '#66432690')
  r(-1, -2, 20, 142, paper)
  r(0, 0, 18, 138, '#efd6a4')
  r(1, 1, 16, 136, red)
  r(2, 2, 14, 134, paper)
  for (const [i, ch] of [...'喝完请把空瓶放回原处'].entries()) ink(ch, 9, 11 + i * 12.9, 12, red)
  c.fillStyle = '#b18050'
  c.fill(new Path2D('M-1 132 L6 140 H-1Z'))
  c.restore()
  c.globalCompositeOperation = 'source-atop'
  grit(0, 2, width, height, 987, '#ffefd825', '#77341314', 2)
  c.strokeStyle = '#fff3c647'
  c.lineWidth = 0.64
  c.stroke(new Path2D('M14 111 L37 125 M14 114 L25 120 M85 127 L97 119 M21 30 L37 49 M112 107 L127 96'))
  return label
}

let label: HTMLCanvasElement | undefined
export function bottleLabel(c: CanvasRenderingContext2D) {
  c.save()
  c.imageSmoothingEnabled = true
  c.drawImage((label ??= print()), 67, 95, width, height)
  c.restore()
}

export const revealSeconds = 1.86
function ease(n: number) {
  const a = Math.max(0, Math.min(1, n))
  return a * a * (3 - 2 * a)
}

export function stickerLens(elapsed: number) {
  const release = 1 - ease((elapsed - 1.46) / (revealSeconds - 1.46))
  const lean = ease(elapsed / 0.61) * release
  const peek = ease((elapsed - 0.65) / 0.24)
  const zoom = 1 + lean * (1.25 + 0.9 * peek)
  return {
    edge: 132 - 23 * ease(elapsed / 0.48) - 42 * peek,
    x: 300 - 178 * lean,
    y: 165 + (13 - 48 * peek) * lean,
    zoom,
  }
}
