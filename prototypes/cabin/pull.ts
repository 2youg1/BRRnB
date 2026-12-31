import type { route } from '../../src/cabin/layout.ts'
const dist = (a: readonly number[], b: readonly number[]) => Math.hypot(...a.map((x, i) => x - b[i]))
const plus = (a: readonly number[], b: readonly number[], t: number) => a.map((x, i) => x + b[i] * t)
export function stretch(
  line: Required<Pick<ReturnType<typeof route>, 'pts' | 'length' | 'short' | 'clamps'>>,
  time = -1
) {
  const chain = line.pts.slice().reverse()
  const points = [chain[0]]
  const goal = chain.at(-1)
  if (!goal) throw new Error('没有线缆端点')
  let remaining = line.length - line.short
  for (let i = 1; i < chain.length; i++) {
    const a = chain[i - 1],
      b = chain[i],
      length = dist(a, b)
    if (length < remaining - 1e-6) {
      points.push(b)
      remaining -= length
      continue
    }
    const direction = b.map((x, j) => (x - a[j]) / length)
    const arm = Math.min(16, remaining)
    const pivot = plus(a, direction, remaining - arm)
    if (remaining > arm) points.push(pivot)
    const vert = Math.hypot(direction[0], direction[1])
    const side =
      vert > 0.001
        ? [(direction[0] * direction[2]) / vert, (direction[1] * direction[2]) / vert, -vert]
        : [pivot[0] > 26 ? -1 : 1, 0, 0]
    const rest = Math.min(0.63, Math.acos(-direction[2]) * 0.77)
    const t = Math.max(0, time - 0.14)
    const angle =
      time < 0
        ? 0
        : time < 0.14
          ? rest * (1 - time / 0.14) ** 3
          : rest * (1 - Math.exp(-t * 3.2) * Math.cos(16 * t))
    let tip = pivot
    for (let j = 1; j <= 16; j++) {
      const a = angle * Math.pow(j / 16, 1.25) * 1.8
      const vector = plus(
        direction.map((x) => x * Math.cos(a)),
        side,
        Math.sin(a)
      )
      tip = plus(tip, vector, arm / 16)
      for (let k = 0; k < 3; k++) tip[k] = Math.max(0, Math.min([52, 32, 34][k], tip[k]))
      points.push(tip)
    }
    const mounts = line.clamps.filter((c) => points.some((p) => dist(p, c.at) < 0.001))
    return { points, tip, mounts, goal }
  }
  return { points: chain, tip: goal, mounts: line.clamps, goal }
}
