export const cellCm = 20
export const clearanceCm = 110
const longSide = 6
export const shortSide = 4

export const cage = (x, y, turn) => ({
  x,
  y,
  w: turn ? shortSide : longSide,
  h: turn ? longSide : shortSide,
})

export function blocks(c, r) {
  return r && r.x + r.w > c.x && r.y < c.y + c.h && c.y < r.y + r.h
}

export function arrange(length, width, obstacles, onBlock) {
  const candidates = []
  for (let x = 0; x <= length - shortSide; x++) {
    for (let y = 0; y <= width - shortSide; y++) {
      for (let turn = 0; turn <= 1; turn++) {
        const c = cage(x, y, turn)
        if (x + c.w > length || y + c.h > width) continue
        let clear = true
        for (const r of obstacles) {
          if (!blocks(c, r)) continue
          clear = false
          if (!onBlock) break
          onBlock(r)
        }
        if (clear) candidates.push(c)
      }
    }
  }
  let best = []
  const placed = []
  const footprint = longSide * shortSide
  const choices = [candidates]
  function load(depth) {
    if (depth > best.length) best = placed.slice(0, depth)
    const options = choices[depth]
    const remaining = (choices[depth + 1] ??= [])
    for (let i = 0; i < options.length; i++) {
      const c = options[i]
      const needed = best.length - depth + 1
      if (options.length - i < needed || (length - c.x) * width < needed * footprint) break
      remaining.length = 0
      for (let j = i + 1; j < options.length; j++) {
        if (!blocks(options[j], c)) remaining.push(options[j])
      }
      placed[depth] = c
      load(depth + 1)
    }
  }
  load(0)
  return best
}

const layouts = new Map()
const fitted = new WeakMap()
const area = (r) => (r ? r.w * r.h : 0)
export const shortVan = Object.freeze([13, 8])
const vehicles = { thin: shortVan, insulated: [14, 7], long: [16, 9], none: [0, 0] }
const beds = {
  flat: [9, 3],
  folded: [9, 1],
  removed: [0, 0],
  mat: [9, 4],
  upright: [9, 2],
  bag: [10, 3],
  roll: [2, 2],
}
export function interior(mode, position, vehicle = 'thin', rail) {
  if (
    !Object.hasOwn(vehicles, vehicle) ||
    !Object.hasOwn(beds, mode) ||
    !['front', 'rear', 'none'].includes(position)
  )
    throw new RangeError('货厢配置无效')
  const [length, width] = vehicles[vehicle]
  if (vehicle === 'none') return { length, width, bed: null, locker: null }
  const [w, h] = beds[mode]
  const bed = w ? { x: 0, y: 0, w, h } : null
  const locker =
    position === 'none' ? null : { x: position === 'front' ? 0 : length - 2, y: width - 2, w: 2, h: 2 }
  const rack = rail === 'tail' ? { x: length - 2, y: 0, w: 2, h: 2 } : null
  return { length, width, bed, locker, ...(rack ? { rack } : {}) }
}

function occupied(length, width, obstacles) {
  const swept = obstacles.slice().sort((a, b) => a.y - b.y)
  const edges = new Set()
  for (const r of swept) {
    edges.add(Math.max(0, r.x))
    edges.add(Math.min(length, r.x + r.w))
  }
  let previous = 0
  let total = 0
  for (const x of [...edges].sort((a, b) => a - b)) {
    let end = 0
    for (const r of swept) {
      if (r.x >= x || r.x + r.w <= previous) continue
      const start = Math.max(end, r.y)
      const stop = Math.min(width, r.y + r.h)
      if (stop <= start) continue
      total += (stop - start) * (x - previous)
      end = stop
      if (end === width) break
    }
    previous = x
  }
  return total
}

function plansFor(obstacles) {
  if (!obstacles?.length) return layouts
  if (!Object.isFrozen(obstacles)) return new Map()
  if (!fitted.has(obstacles)) fitted.set(obstacles, new Map())
  return fitted.get(obstacles)
}

export function plan(mode, position, count = 0, vehicle = 'thin', rail, obstacles) {
  if (!Number.isSafeInteger(count) || count < 0) throw new RangeError('货笼数量无效')
  const deck = interior(mode, position, vehicle, rail)
  const { length, width, bed, locker, rack } = deck
  const key = [vehicle, mode, position, !!rack].join('/')
  const cache = plansFor(obstacles)
  if (!cache.has(key)) {
    const stops = [bed, locker, rack].filter(Boolean)
    if (obstacles?.length) stops.push(...obstacles)
    const used = obstacles?.length ? occupied(length, width, stops) : area(bed) + area(locker) + area(rack)
    cache.set(key, { layout: arrange(length, width, stops), used })
  }
  const { layout, used } = cache.get(key)
  const capacity = layout.length
  const cages = layout.slice(0, count).map((cage) => ({ ...cage }))
  const free = length * width - used - cages.reduce((sum, cage) => sum + area(cage), 0)
  return {
    ...deck,
    cages,
    free,
    capacity,
    fits: count <= capacity,
  }
}
