import { H, D } from './calendar.ts'
import type { createIngredients, RecipeEntry } from './ingredients'
import type { WorldState } from './state'
type State = Pick<WorldState, 't' | 'palate'>
type History = NonNullable<State['palate']>
type Reading = { freq: Map<string, number>; main: string; peak: number; lonely: number }
export function createPalate({ Ingredients }: { Ingredients: ReturnType<typeof createIngredients> }) {
  const span = 9 * D
  const bound = (n: number) => Math.max(0, Math.min(1, n))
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
  const seasoning = (key: string) => Ingredients.seasoning(key) || mild.has(key)
  const weight = (key: string, g: number) =>
    Ingredients.staple(key)
      ? Math.min(g * 0.05, 13)
      : mild.has(key)
        ? Math.min(g * 1.3, 7)
        : sharp.has(key)
          ? Math.min(185, g * 11)
          : seasoning(key)
            ? Math.min(76, g * 4)
            : Math.pow(g, 0.94)
  function recipe(parts: Readonly<Record<string, number>>, kcal: number) {
    const ingredients: [string, number][] = []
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
      shares: ingredients.map(([name, grams]): [string, number] => [name, grams / Math.max(42, dominant)]),
      bare: bound((starch - 90) / 110) * bound(1 - topping / Math.max(45, starch * 0.28)),
    }
  }
  const histories = new WeakMap<History, { at: number; reading: Reading }>(),
    recipes = new WeakMap<History[number], ReturnType<typeof recipe>>()
  function memory(s: State, t = s.t) {
    const cached = s.palate && histories.get(s.palate)
    if (cached?.at === t) return cached.reading
    const freq = new Map<string, number>()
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
  const level = (s: State) => Math.round(memory(s).peak * 100)
  function taste(s: State, label: string, entry: RecipeEntry | undefined, n: { kcal: number }) {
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
    const last = recent.at(-1)
    const combine = last && s.t - last.at < 2 * H
    const box: { at: number; parts: Record<string, number>; kcal: number } = {
      at: combine ? last.at : s.t,
      parts: combine ? { ...last.parts } : {},
      kcal: combine ? last.kcal : 0,
    }
    if (combine) recent.pop()
    recent.push(box)
    for (const [key, v] of Object.entries(parts)) box.parts[key] = (box.parts[key] || 0) + v
    box.kcal += n.kcal
    s.palate = recent
    return { loss: Math.min(50, 55 * loss + 6 * food.bare * current.lonely), bare: food.bare, used: true }
  }
  function suggestion(s: State) {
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
  const isList = (value: unknown): boolean => Array.isArray(value)
  function valid(s: State) {
    if (s.palate === undefined) return true
    return (
      isList(s.palate) &&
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
  return Object.freeze({ taste, level, suggestion, valid })
}
