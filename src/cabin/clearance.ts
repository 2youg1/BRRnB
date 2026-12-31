type Rectangle = { x: number; y: number; w: number; h: number }
export const cellCm = 20
export const clearanceCm = 110
const longSide = 6
export const shortSide = 4
export const shortVan = Object.freeze([13, 8] as const)

export const cage = (x: number, y: number, turn: number | boolean) => ({
  x,
  y,
  w: turn ? shortSide : longSide,
  h: turn ? longSide : shortSide,
})

export function blocks(c: Rectangle, r?: Rectangle | null) {
  return !!r && r.x + r.w > c.x && r.y < c.y + c.h && c.y < r.y + r.h
}

export function arrange<T extends Rectangle>(
  length: number,
  width: number,
  obstacles: readonly T[],
  onBlock?: (r: T) => void
) {
  const candidates: Rectangle[] = []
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
  let best: Rectangle[] = []
  const placed: Rectangle[] = []
  const footprint = longSide * shortSide
  const choices = [candidates]
  function load(depth: number) {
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
