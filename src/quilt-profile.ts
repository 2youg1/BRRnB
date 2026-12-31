import type { BeddingItem } from './bedding'

type Cut = [rows: number, columns: number, loft: number, repeat: number]
const patterns: Record<string, Cut> = {
  qSand: [0, 6, 0.13, 8],
  qLoft: [6, 4, 0.42, 5.6],
  qFluff: [5, 3, 0.61, 6],
  qPrint: [-5, 3, 0.2, 5.4],
  qCool: [7, 0, 0.1, 6.8],
  qIce: [-6, 4, 0.16, 6.4],
  qLyocell: [7, 4, 0.32, 4.8],
  qFeather: [5, 3, 0.66, 4.2],
  qCotton: [-4, 3, 0.28, 6.6],
  qWool: [6, 0, 0.28, 4.6],
  qBlend: [6, 3, 0.73, 5.4],
  qSilk: [-4, 2, 0.12, 4.3],
  qDown: [5, 3, 0.81, 4.8],
  qTwin: [6, 4, 0.64, 3.5],
  qWinter: [-3, 2, 0.41, 4.9],
  qBat: [-3, 3, 0.42, 5.6],
  qWarm: [5, 4, 0.54, 5.1],
  qLush: [6, 3, 0.46, 5.2],
  qPlume: [4, 3, 0.66, 4.6],
  qFleece: [0, 5, 0.34, 6.1],
  qPair: [-4, 3, 0.42, 5.2],
  qJacquard: [-6, 3, 0.38, 6.3],
  qDeep: [-4, 2, 0.49, 4.6],
  qCloud: [6, 3, 0.74, 5.2],
  qArctic: [4, 3, 0.66, 10.8],
}
export function quiltCut(item: BeddingItem): Cut {
  return patterns[item.id] ?? [6, 4, 0.28, 6]
}

export function printStyle(item: BeddingItem) {
  switch (item.id) {
    case 'qFeather':
      return 'window'
    case 'qBlend':
      return 'star'
    case 'qSilk':
      return 'vine'
    case 'qDown':
      return 'damask'
    case 'qWinter':
      return 'rosette'
    case 'qBat':
      return 'cable'
    case 'qWarm':
      return 'nordic'
    case 'qLush':
      return 'pine'
    case 'qPlume':
      return 'scales'
    case 'qFleece':
      return 'wheat'
    case 'qPair':
      return 'hydrangea'
    case 'qJacquard':
      return 'rings'
    case 'qDeep':
      return 'chrysanthemum'
    case 'qCloud':
      return 'basket'
    case 'qArctic':
      return 'houndstooth'
    default:
      return item.pattern
  }
}

export function liningShare({ fill }: BeddingItem) {
  if (!fill.includes('+')) return 0
  const [lower, upper] = fill.split('+').map(Number)
  return lower > 0 && upper > 0 ? lower / (lower + upper) : 0
}
