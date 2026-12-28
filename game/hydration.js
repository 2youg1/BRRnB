;(() => {
  'use strict'

  const clip = (n, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n))
  const liquidLimit = 1000
  const buffer = 450
  const limit = 3500
  const initial = (s) => ({ gap: clip((s.thirst || 0) * 9, 0, 900), pending: 0, recent: 0, load: 0 })
  const ensure = (s) => (s.hydration ??= initial(s))
  function pressure(gap) {
    const x = clip((gap - 850) / 1600)
    return x * x * (3 - 2 * x)
  }
  const strain = (s) =>
    s.hydration?.load === undefined ? 0 : 0.4 * pressure(s.hydration.gap) + 0.6 * s.hydration.load
  const fullness = (s) => Math.min(420, (s.hydration?.recent || 0) * 0.42)
  function gate(s, ml) {
    if (!Number.isFinite(ml) || ml <= 0) return '杯子里的分量不对。'
    return (s.hydration?.recent || 0) + ml > liquidLimit ? '肚子里还晃着水，缓一阵再喝。' : ''
  }
  function take(s, ml, alcohol = false, liquid = ml) {
    if (!ml) return
    const p = ensure(s)
    const net = ml * (alcohol ? 0.54 : 1)
    p.pending = clip(p.pending + net, 0, 5000)
    p.recent = clip(p.recent + liquid, 0, liquidLimit)
    s.thirst = clip((s.thirst || 0) - net * 0.086, 0, 100)
  }
  function loss(s, ml) {
    const p = ensure(s)
    p.gap = clip(p.gap + ml, -buffer, limit)
  }
  function advance(s, h, cost) {
    if (h <= 0) return
    const p = ensure(s)
    const salt = clip(((s.metabolism?.salt || 0) - 2150) / 3400)
    const protein = clip(((s.metabolism?.protein || 0) - 75) / 80)
    const rate = 46 + Math.max(0, cost.base - 95) * 0.65 + cost.cold * 0.3 + salt * 14 + protein * 10
    while (h > 0) {
      const dt = Math.min(h, 0.25)
      const absorbed = p.pending * (1 - Math.exp(-dt / 0.55))
      p.pending -= absorbed
      p.recent *= Math.exp(-dt / 1.35)
      const clearance = 35 * Math.exp(-Math.max(0, p.gap) / 760) + Math.max(0, -p.gap) / 1.1
      p.gap = clip(p.gap + (rate + clearance) * dt - absorbed, -buffer, limit)
      const target = pressure(p.gap)
      p.load += (target - p.load) * (1 - Math.exp(-dt / (target > p.load ? 12 : 5)))
      h -= dt
    }
  }
  function tick(s) {
    const base = s.asleep
      ? 1
      : s.labor === 'outside'
        ? 11
        : s.labor === 'inside'
          ? 8
          : s.labor === 'drive'
            ? 6
            : 5
    const p = s.hydration
    const signal = p ? clip((p.gap - p.pending - 450) * 0.07, 0, 94) * clip(1 - p.recent / 990) : 0
    const floor = signal * (s.asleep && p ? 0.65 + 0.35 * pressure(p.gap) : 1)
    s.thirst = clip(Math.max((s.thirst || 0) + base, floor), 0, 100)
  }
  function valid(s) {
    const p = s.hydration
    const inRange = (n, min, max) => Number.isFinite(n) && n >= min && n <= max
    if (s.thirst !== undefined && !inRange(s.thirst, 0, 100)) return false
    if (p === undefined) return true
    return (
      !!p &&
      typeof p === 'object' &&
      !Array.isArray(p) &&
      inRange(p.gap, -buffer, limit) &&
      inRange(p.pending, 0, 5000) &&
      inRange(p.recent, 0, liquidLimit) &&
      inRange(p.load, 0, 1)
    )
  }
  const api = Object.freeze({ advance, take, gate, strain, valid, loss, fullness, tick })
  globalThis.Hydration = api
  if (typeof module !== 'undefined' && module.exports) module.exports = api
})()
