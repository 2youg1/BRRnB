;(() => {
  'use strict'

  const clip = (n, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n))
  const liquidLimit = 1000
  const buffer = 450
  const limit = 3500
  const toilet = Object.freeze({ name: '街边公厕', fee: 2, minutes: 5 })
  const initial = (s) => ({ gap: clip((s.thirst || 0) * 9, 0, 900), pending: 0, recent: 0, load: 0, urge: 0 })
  const ensure = (s) => (s.hydration ??= initial(s))
  const urge = (s) => s.hydration?.urge ?? 0
  const day = (s) => Math.floor((s.t || 0) / 86400)
  const intake = (s) => (s.hydration?.drinks?.day === day(s) ? s.hydration.drinks.ml : 0)
  function volume(ml) {
    return 0.094 * Math.min(ml, 3200) + 25 * (1 - Math.exp(-Math.max(0, ml - 3200) / 750))
  }
  const parched = (s) =>
    (s.thirst || 0) >= 60 &&
    (s.hydration?.gap || 0) - (s.hydration?.pending || 0) > 850 &&
    (s.t % 86400 < 6 * 3600 || intake(s) < 65 * ((s.t % 86400) / 3600 - 6))
  function fill(s, amount) {
    ensure(s).urge = clip(urge(s) + amount, 0, 100)
  }
  function addThirst(s, amount) {
    const before = s.thirst || 0
    const after = clip(before + amount, 0, 100)
    if (after > before) fill(s, (after - before) * 0.1)
    s.thirst = after
  }
  function relieve(s) {
    ensure(s).urge = 0
  }
  function sensation(s) {
    const n = urge(s)
    return n >= 90 ? '快憋不住了' : n >= 75 ? '尿急，想找厕所' : n >= 50 ? '有些尿意' : ''
  }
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
    if (liquid > 0) {
      const before = intake(s)
      p.drinks = { day: day(s), ml: before + liquid }
      const extra = volume(p.drinks.ml) - volume(before)
      p.filtering = (p.filtering || 0) + extra
    }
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
      if (p.filtering) {
        const filtered = p.filtering * (1 - Math.exp(-dt / 0.75))
        p.filtering -= filtered
        if (p.filtering < 0.001) delete p.filtering
        fill(s, filtered)
      }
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
    addThirst(s, Math.max(base, floor - (s.thirst || 0)))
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
      (p.urge === undefined || inRange(p.urge, 0, 100)) &&
      (p.filtering === undefined || inRange(p.filtering, 0, 700)) &&
      (p.drinks === undefined ||
        (!!p.drinks &&
          Number.isInteger(p.drinks.day) &&
          p.drinks.day >= 0 &&
          p.drinks.day <= day(s) &&
          inRange(p.drinks.ml, 0, 30000))) &&
      inRange(p.load, 0, 1)
    )
  }
  const api = Object.freeze({
    advance,
    take,
    gate,
    strain,
    valid,
    loss,
    fullness,
    tick,
    intake,
    parched,
    addThirst,
    urge,
    fill,
    relieve,
    sensation,
    toilet,
  })
  globalThis.Hydration = api
  if (typeof module !== 'undefined' && module.exports) module.exports = api
})()
