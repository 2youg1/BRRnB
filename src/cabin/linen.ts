import { liningShare } from '../quilt-profile.ts'
import { bedding, piece, type Linen, type BeddingItem } from '../bedding.ts'

function tint(color: string, wet: number) {
  const rgb = Number.parseInt(color, 16)
  const channel = (shift: number) =>
    Math.round(((rgb >> shift) & 255) * (1 - wet * 0.0048))
      .toString(16)
      .padStart(2, '0')
  return channel(16) + channel(8) + channel(0)
}

function finish(item: BeddingItem | undefined, wet: number) {
  if (!item) return
  return {
    id: item.id,
    tag: (item.slot === 'quilt' ? 100 : 200) + bedding.indexOf(item),
    face: tint(item.main, wet),
    trim: tint(item.second, wet),
    depth: (item.cm / 100) * (item.slot === 'quilt' ? 1 - wet * item.loss * 0.0045 : 1),
    lining: liningShare(item),
  }
}

export function linenView(v: Linen) {
  const top = finish(piece(v.quilt), v.top)
  const base = finish(piece(v.mattress), v.base)
  return { top, base, height: base?.depth ?? 0.008, pillow: top?.trim ?? base?.face ?? 'ede6d9' }
}

export function quiltLayers(
  top: NonNullable<ReturnType<typeof finish>>,
  loft: number,
  width: number,
  liningWidth = width + 0.013
) {
  if (!top.lining) return [{ offset: 0.32 * loft, depth: loft, width, color: top.face }]
  const lower = loft * top.lining
  const upper = loft - lower
  return [
    { offset: 0.34 * lower, depth: lower, width: liningWidth, color: top.trim },
    { offset: 0.86 * lower + 0.34 * upper, depth: upper, width, color: top.face },
  ]
}
