;(() => {
  'use strict'
  if (!globalThis.Ingredients) require('./ingredients.js')
  const H = 3600,
    D = 24 * H,
    span = 9 * D
  const bound = (n) => Math.max(0, Math.min(1, n))
  const sharp = new Set([
    '咖喱',
    '火鸡辣酱',
    '豚骨汤',
    '辣椒',
    '豆瓣酱',
    '螺蛳汤',
    '酸汤',
    '沙茶酱',
    '肉桂',
    '芝麻酱',
  ])
  const mild = new Set(['油', '盐', '糖', '酱油', '葱', '蒜', '姜', '醋', '胡椒', '香菜'])
  const seasoning = (key) => Ingredients.seasoning(key) || mild.has(key)
  const weight = (key, g) =>
    Ingredients.staple(key)
      ? Math.min(g * 0.05, 13)
      : mild.has(key)
        ? Math.min(g * 1.3, 7)
        : sharp.has(key)
          ? Math.min(185, g * 11)
          : seasoning(key)
            ? Math.min(76, g * 4)
            : Math.pow(g, 0.94)
  function recipe(parts, kcal) {
    const ingredients = []
    let dominant = 0,
      staples = 0,
      topping = 0
    for (const [key, v] of Object.entries(parts)) {
      if (v <= 0) continue
      const g = weight(key, v)
      if (Ingredients.staple(key)) staples += v
      else topping += g
      dominant += g
      ingredients.push([key, g])
    }
    const starch = staples ? Math.max(staples, Math.min(400, kcal * 0.54)) : 0
    return {
      shares: ingredients.map(([name, grams]) => [name, grams / Math.max(42, dominant)]),
      bare: bound((starch - 90) / 110) * bound(1 - topping / Math.max(45, starch * 0.28)),
    }
  }
  const histories = new WeakMap(),
    recipes = new WeakMap()
  function memory(s, t = s.t) {
    const cached = s.palate && histories.get(s.palate)
    if (cached?.at === t) return cached.reading
    const freq = new Map()
    let depth = 0,
      bare = 0
    for (const box of s.palate || []) {
      const age = t - box.at
      if (age < 0 || age >= span) continue
      const fade = Math.exp(-age / (3.2 * D)) * Math.min(1, (span - age) / D)
      let meal = recipes.get(box)
      if (!meal) {
        meal = recipe(box.parts, box.kcal)
        recipes.set(box, meal)
      }
      const mass = Math.min(1, box.kcal / 360)
      depth += mass * fade
      bare += meal.bare * mass * fade
      for (const [key, share] of meal.shares) {
        if (Ingredients.staple(key) || mild.has(key)) continue
        const dose = Math.min(1, share * 1.65) * (0.35 + 0.65 * mass)
        freq.set(key, (freq.get(key) || 0) + dose * fade)
      }
    }
    let peak = 0,
      main = ''
    for (const [k, v] of freq) {
      const stress = bound((v - 1.5) / 5.5) * bound(v / Math.max(2, depth * 0.77))
      if (peak < stress) {
        peak = stress
        main = k
      }
    }
    const lonely = bound((bare - 1.5) / 4) * bound(bare / Math.max(1, depth))
    const reading = { freq, main, peak, lonely }
    if (s.palate) histories.set(s.palate, { at: t, reading })
    return reading
  }
  const level = (s) => Math.round(memory(s).peak * 100)
  function taste(s, label, entry, n) {
    const parts = Ingredients.of(label, entry)
    if (!Object.keys(parts).length || n.kcal < 8) return { loss: 0, bare: 0, used: false }
    const food = recipe(parts, n.kcal)
    const current = memory(s)
    let loss = 0
    for (const [key, share] of food.shares) {
      const prior = current.freq.get(key) || 0
      if (!Ingredients.staple(key) && !mild.has(key)) loss += share * bound((prior - 0.6) / 5.6)
    }
    const recent = (s.palate || []).filter((row) => s.t - row.at < span)
    let box = recent.at(-1)
    if (!box || s.t - box.at >= 2 * H) {
      box = { at: s.t, parts: {}, kcal: 0 }
      recent.push(box)
    } else {
      box = { ...box, parts: { ...box.parts } }
      recent[recent.length - 1] = box
    }
    for (const [key, v] of Object.entries(parts)) box.parts[key] = (box.parts[key] || 0) + v
    box.kcal += n.kcal
    s.palate = recent
    return { loss: Math.min(50, 55 * loss + 6 * food.bare * current.lonely), bare: food.bare, used: true }
  }
  function suggestion(s) {
    const { main, peak, lonely } = memory(s)
    if (peak > 0.47 && ['牛奶', '奶茶', '咖啡', '汽水', '燕麦奶', '红茶', '绿茶', '豆浆'].includes(main))
      return '这几杯总有' + main + '的味道。换杯清淡的，也许更顺口。'
    if (peak > 0.47)
      return main === '咖喱'
        ? '换了肉，盒底还是那层咖喱。下回试试清汤。'
        : '这几顿总带着' + main + '的味道。换样配菜，也许还吃得下。'
    if (lonely > 0.45) return '只剩主食，越嚼越干。加个蛋、拌点脆菜，能好入口些。'
    return ''
  }
  function valid(s) {
    if (s.palate === undefined) return true
    return (
      Array.isArray(s.palate) &&
      s.palate.length <= 109 &&
      s.palate.every(
        (row, i, rows) =>
          row &&
          Number.isSafeInteger(row.at) &&
          row.at >= 0 &&
          row.at <= s.t &&
          (!i || row.at - rows[i - 1].at >= 2 * H) &&
          Number.isFinite(row.kcal) &&
          row.kcal >= 0 &&
          row.kcal <= 20000 &&
          row.parts &&
          typeof row.parts === 'object' &&
          !Array.isArray(row.parts) &&
          Object.keys(row.parts).length > 0 &&
          Object.keys(row.parts).length <= 100 &&
          Object.entries(row.parts).every(
            ([key, v]) => /^[\p{Script=Han}]{1,18}$/u.test(key) && Number.isFinite(v) && v > 0 && v < 30000
          )
      )
    )
  }
  globalThis.Palate = Object.freeze({ taste, level, suggestion, valid })
})()
