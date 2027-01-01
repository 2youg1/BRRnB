import { boxed, reachableFlask } from './luggage.ts'
import { assertRule as assert } from './rejection.ts'
import { H, minute, end } from './calendar.ts'
import { pack, type Nutrients } from './nutrition.ts'
import {
  names,
  isMode,
  isCooking,
  isKitchen,
  type Mode,
  type KitchenState,
  type CookMeal,
  type State,
  type Facilities,
  type CookingApi as Api,
} from './kitchen-state.ts'
import type { Good, FoodBox } from './grocer-state'
import type { createPantry } from './pantry'
import type { createGrocer } from './grocer'
import type { createStove, Pot } from './stove'
type Services = Facilities & {
  W: {
    weather(s: State): { temp: number; gust: number; precip: number }
    forecast(s: State): { storm: boolean }
    temperature(s: State): number
  }
  Metabolism: {
    filling(kcal: number, carbs: number): boolean
    gate(s: State, entry: Dish): string
    aftertaste(s: State, entry: Dish): string | undefined
  }
  Purse: { notes(s: State): number; chargeable(s: State): boolean }
  Ledger: { network(s: State): { delay: number } }
  CabinAir: { cookIssue(s: State): string }
  Pantry: Pick<
    ReturnType<typeof createPantry>,
    'take' | 'trace' | 'condition' | 'season' | 'validBox' | 'validTrace'
  >
  Grocer: Pick<ReturnType<typeof createGrocer>, 'water' | 'draw' | 'channels'>
  Stove: Pick<
    ReturnType<typeof createStove>,
    'deadline' | 'errors' | 'cooling' | 'saved' | 'taste' | 'work' | 'open' | 'valid'
  >
}
type Dish = {
  id: string
  ingredients: string[]
  kind: 'drink' | 'meal' | 'food'
  name: string
  grams: number
  nutrients: Nutrients
  taste: number
  water: number
  hot: boolean
  spicy: number
  caffeine: number
  group: string
}
type Ingredient = Good & { nutrients: Nutrients }
export function createKitchen(services: Services) {
  const outdoor = [0, 1, 5, 6, 9, 12, 13, 17, 18, 21, 22]
  const publicStoves = [0, 2, 4, 5, 7, 8, 9, 14, 16, 17, 19, 20]
  const current = (s: State): KitchenState => s.kitchen || { serial: 0, boxes: [], soil: 0, warm: 0 }
  const ensure = (s: State) => (s.kitchen ??= current(s))
  const has = (s: State, id: string) => !(id === 'd32' && boxed(s, 'mug')) && services.Provisions.has(s, id)
  const get = (id: string) => services.Provisions.item(id)
  const int = (n: number, min: number, max: number) => Number.isSafeInteger(n) && n >= min && n <= max
  const plain = (x: unknown) => x && typeof x === 'object' && !Array.isArray(x)
  const sum = <T>(rows: readonly T[], fn: (row: T) => number) => rows.reduce((n, r) => n + fn(r), 0)
  const one = (s: State, ids: string[]) => ids.find((id) => has(s, id))
  const ingredients = (entry: Good | null): entry is Ingredient =>
    !!entry?.nutrients &&
    (entry.kind === 'noodle' ||
      (entry.steep && entry.kind !== 'daily') ||
      (entry.kind === 'food' && entry.id !== 'f32') ||
      entry.group === '罐头')
  const flavor = (e: Good) => ['调味', '香辛料'].includes(e.group)
  const dry = (e: Good) => ['干面', '干粮'].includes(e.group) || e.id === 'f48'
  const warm = (e: Good) => e.kind === 'noodle' || e.steep
  const cup = (e: Good) => e.group === '杯面' || e.name.includes('杯面')
  const isDairy = (e: Good) => ['f29', 'f30', 'f181', 'f182', 'f184', 'f185'].includes(e.id)
  const canned = (e: Good) => e.group === '罐头' || e.name.includes('罐头')
  const vegetable = (e: Good) => ['叶菜瓜果', '佐餐'].includes(e.group)
  const recipe = (ids: string[], mode: Mode) => {
    if (!isMode(mode) || !Array.isArray(ids) || !ids.length || ids.length > 4) return '每份选一到四样食材。'
    const parts = ids.map(get).filter(ingredients)
    if (parts.length !== ids.length || ids.some((id) => typeof id !== 'string')) return '选食材或冲泡食品。'
    if (new Set(ids).size !== ids.length) return '每样限一份，锅里还要留点空。'
    if (parts.every(flavor)) return '只有调味品，添点主料。'
    if (parts.filter(flavor).length > 2) return '调味料太多，先留两种。'
    if (parts.filter((e) => e.kind === 'noodle').length > 1) return '一次只装得下一包面。'
    if (parts.some((e) => e.group === '冲泡') && parts.length !== 1) return '冲饮粉单独冲开。'
    if (sum(parts, (e) => e.grams) > 1100) return '超过一人锅容量。'
    if (mode === 'tap' && (!parts.some(warm) || parts.some((e) => e.kitchen)))
      return '热水只泡速食，生料和干挂面要下锅。'
    if (mode === 'pan' && parts.some((e) => warm(e) || dry(e))) return '干粮和面饼要换炖煮。'
    if (mode === 'pan' && parts.filter((e) => !flavor(e)).length < 2) return '再搭一样食材，拼一份小炒。'
    if (mode !== 'tap' && parts.some((e) => e.group === '冲泡')) return '冲饮粉要接店里的热水。'
    return ''
  }
  function title(parts: Good[], mode: Mode) {
    if (parts.length === 1) return parts[0].name
    const main =
      parts.find((e) => warm(e) || dry(e) || e.group === '谷薯') ||
      parts.find((e) => !flavor(e) && !vegetable(e)) ||
      parts.find((e) => !flavor(e)) ||
      parts[0]
    const other = parts.find((e) => e !== main && !flavor(e)) || parts.find((e) => e !== main) || parts[0]
    const spice = parts.find((e) => e !== other && e !== main && flavor(e))
    const prefix = spice?.id === 'f88' ? '咖喱' : spice?.spicy ? '香辣' : ''
    const join = mode === 'pan' ? '炒' : mode === 'tap' || warm(main) ? '配' : dry(main) ? '焖' : '烩'
    return prefix + other.name + join + main.name
  }
  const retention = { tap: 1, pan: 0.9, van: 0.8, pot: 0.72, bench: 0.8 }
  function ingredient(id: string) {
    const product = get(id)
    if (!product?.nutrients) throw new Error('配料没有营养信息 ' + id)
    return { ...product, nutrients: product.nutrients }
  }
  function blend(ids: string[], mode: Mode, score = 0): Dish {
    const ingredients = ids.slice().sort()
    const parts = ingredients.map(ingredient)
    const drink = parts[0].kind === 'drink'
    const dairy = parts.find(isDairy)
    const water = drink
      ? 260
      : mode === 'pan'
        ? 0
        : mode === 'tap' && parts.some((e) => e.group === '干拌')
          ? 145
          : mode === 'tap'
            ? 250
            : 190
    const grams = sum(parts, (e) => e.grams) + water
    const groups = parts.reduce((g, e) => g | e.nutrients.groups, 0)
    const each = (key: keyof Nutrients) => sum(parts, (e) => e.nutrients[key])
    const speed = sum(parts, (e) => e.grams * e.nutrients.speed) / sum(parts, (e) => e.grams)
    const nutrients = pack(
      groups,
      each('carbs'),
      each('protein'),
      each('fat'),
      each('fiber'),
      Math.round(each('vitamin') * retention[mode]),
      each('salt'),
      speed,
      each('drink'),
      each('water'),
      0,
      each('freeSugar'),
      each('saturatedFat'),
      each('potassium'),
      Math.round(each('iron') * 10) / 10,
      Math.round(each('heme') * 10) / 10
    )
    const spicy = Math.min(
      5,
      sum(parts, (e) => e.spicy || 0)
    )
    const caffeine = sum(parts, (e) => e.caffeine || 0)
    const taste = Math.max(
      15,
      Math.min(
        96,
        Math.round(sum(parts, (e) => e.taste) / parts.length + 10 + Number(parts.some(flavor)) * 3 - score * 7)
      )
    )
    const kind = drink ? 'drink' : services.Metabolism.filling(nutrients.kcal, nutrients.carbs) ? 'meal' : 'food'
    return {
      id: dairy?.id || ingredients[0],
      ingredients,
      kind,
      name: title(parts, mode),
      grams,
      nutrients,
      taste,
      water,
      hot: true,
      spicy,
      caffeine,
      group: drink ? '冲泡' : '现做',
    }
  }
  const payload = (s: State) =>
    sum(
      current(s).boxes.filter((v) => v.expires > s.t),
      (v) => blend(v.ids, v.mode).grams
    )
  const payment = (s: State, fee: number) =>
    s.l.cash < fee * 100
      ? '钱不够。'
      : fee * 100 > services.Purse.notes(s) && !services.Purse.chargeable(s)
        ? '现钞不够，手机电量也不足。'
        : ''
  const issue = (s: State, mode: Mode, minutes: number) => {
    if (s.bench || s.shift || s.labor || s.journey || s.asleep || s.vendor?.shift) return '忙完手上的事情再开伙。'
    const t = minute(s)
    if (s.t + minutes * 60 > end) return '冬末前来不及收锅。'
    if (mode === 'tap') {
      const ticket = services.Grocer.water(s)
      if (ticket.reason) return ticket.reason
      if (
        !services.Grocer.channels(s).find((row) => row.id === 'shop' && row.finish === 24) &&
        t + minutes > 1380
      )
        return '店要关门了，来不及泡好。'
      return ''
    }
    const grid = services.Disruption.grid(s)
    if (mode === 'bench') {
      if (!publicStoves.includes(s.loc)) return '本区没有共享灶。东站、里巷、大学城等处可借。'
      if (t < 360 || t + minutes > 1260) return '借灶时段 06:00–21:00，收摊前要交锅。'
      if (grid.power < 0.42 || grid.water < 0.48) return '灶房水电不稳，暂停出租。'
      const kitchen = services.Winter.kitchen(s)
      if (kitchen.locked) return '管线封冻，共享灶停用。'
    } else {
      if (current(s).soil >= 3) return '锅底的油垢结硬了，先洗锅。'
      if (mode === 'van') {
        if (s.parking?.hold) return '车还在停车场，先补缴取车。'
        if (services.Garage.model(s) === 'none' || s.loaded) return '要有空车，卸完货再停车做饭。'
        if (!has(s, 'd13') || !has(s, 'd17')) return '车内只用随车电煮锅和独立储能箱，禁用明火与怠速。'
        const danger = services.CabinAir.cookIssue(s)
        if (danger) return danger
        if (services.Moisture.liquid(s.cabin) >= 85) return '车窗在淌水，先收拾湿气。'
        if ((s.cabin?.trim ?? 0) >= 70) return '内衬湿透了，先收拾湿气。'
        if ((s.provisions?.cells || 0) < 30) return '独立储能不足 30 格，先到补电站续电。'
      } else {
        if (!outdoor.includes(s.loc)) return '仅限露天灶位，北岸、城南、松岭等处有。'
        if (t < 360 || t + minutes > 1200) return '露天灶位 06:00–20:00 开放，需留出收锅时间。'
        if (!has(s, 'd14') || !has(s, 'd15')) return '带便携炒锅和户外炉具到露天灶位。'
        if ((s.provisions?.fuel || 0) < 30 && !has(s, 'd16')) return '炉具用完了，还缺一罐燃料。'
        if (closure(s)) return '露天灶位因风雪或低温封闭。'
      }
      if (mode !== 'pan' && grid.water < 0.5 && !has(s, 'v01') && !reachableFlask(s)?.sips)
        return '水压不足，另带一瓶小瓶水或一杯壶水。'
    }
    return ''
  }
  function closure(s: State) {
    const w = services.W.weather(s)
    return services.W.forecast(s).storm || w.temp <= -26 || w.gust >= 11 || w.precip >= 1.8
  }
  const stageTime = (q: CookMeal) => [q.prep, Math.ceil((q.min - q.prep) / 2), Math.floor((q.min - q.prep) / 2)]
  function plan(s: State, mode: Mode, ids: string[], batches?: number[]) {
    const invalid = recipe(ids, mode)
    if (invalid) return { reason: invalid, min: 0, fee: 0, entry: null }
    const first = ids
      .map((id, i) =>
        s.pantry?.lots.find((l) => l.key === id && l.until > s.t && (!batches || batches[i] === l.id))
      )
      .filter((row) => row !== undefined)
    if (batches && (first.length !== ids.length || ids.length !== batches.length))
      return { reason: '这批料已经不在袋里了。', min: 0, fee: 0, entry: null }
    const stored = services.Pantry.trace(first)
    const entry = services.Pantry.season(blend(ids, mode), stored)
    const parts = ids.map(ingredient)
    const tap = mode === 'tap',
      van = mode === 'van',
      outside = mode === 'pan' || mode === 'pot',
      bench = mode === 'bench'
    const tools: string[] = [],
      spend: string[] = []
    const use = (id?: string) => {
      if (id) tools.push(id)
    }
    if (van) tools.push('d13', 'd17')
    if (outside) tools.push('d14', 'd15')
    const board = !tap && parts.length >= 2 && has(s, 'd19')
    const opener = parts.some(canned) && has(s, 'd88')
    const residual = current(s).warm > s.t && van
    if (board) use('d19')
    if (opener) use('d88')
    if (outside && has(s, 'd18')) use('d18')
    if (!tap && parts.some((e) => flavor(e) || dry(e)) && has(s, 'd20')) use('d20')
    const selfPacked = tap && parts.some(cup)
    const holders = tap ? ['d11', 'd32', 'd02'] : ['d11', 'd32']
    const bowl = selfPacked
      ? ''
      : one(
          s,
          holders.filter((id) => !current(s).boxes.some((v) => v.bowl === id))
        ) || ''
    const forks = one(s, ['d87', 'd33'])
    if (!selfPacked) use(bowl)
    if (entry.kind !== 'drink') use(forks)
    if (!bowl && !selfPacked && has(s, 'd37')) spend.push('d37')
    if (!forks && bench && has(s, 'd31')) spend.push('d31')
    const packageFee = (tap || bench) && !selfPacked && !bowl && !spend.includes('d37') ? 2 : 0
    const vessel = !bowl && !spend.includes('d37') && !tap && !bench
    const rental = bench ? 8 : 0
    const fee = rental + packageFee + Number(bench && !forks && !spend.includes('d31'))
    const prep = tap
      ? 2
      : Math.max(4, 6 + 2 * (parts.length - 1) - Number(board) * 4 + Number(!opener && parts.some(canned)) * 4)
    const min = tap
      ? 12
      : prep +
        (mode === 'pan' ? 20 : 24) +
        Number(parts.some(dry)) * 6 +
        Number(outside && !has(s, 'd18')) * 4 -
        Number(residual) * 4
    const water = !tap && !bench && mode !== 'pan' && services.Disruption.grid(s).water < 0.5
    if (water && !reachableFlask(s)?.sips) spend.push('v01')
    if (outside && (s.provisions?.fuel || 0) < 30) spend.push('d16')
    const missing = parts.find((e) => !has(s, e.id))
    let reason = s.cooking ? '这一锅还没收。' : missing ? '缺 ' + missing.name + '。' : issue(s, mode, min)
    if ((van || outside) && current(s).boxes.some((v) => v.vessel && (v.mode === 'van') === van))
      reason ||= '上一份还留在锅里，先吃完再做。'
    if (current(s).boxes.length >= 5) reason ||= '已经有五份了，先吃完一盒。'
    if (
      services.Provisions.payload(s) + entry.grams - sum(parts, (e) => e.grams) >
      services.Provisions.capacity(s)
    )
      reason ||= '煮完装不进食袋，先腾点位置。'
    reason ||= payment(s, fee)
    const limit = Math.min(...first.map((l) => l.until), s.t + (min + 360) * 60)
    if (!reason && limit <= s.t + min * 60) reason = '这批食材临期，灶台不能接。'
    return {
      mode,
      ids: [...ids],
      min,
      fee,
      prep,
      entry,
      reason,
      stored,
      limit,
      tools,
      spend,
      vessel,
      bowl,
      water: water && !!reachableFlask(s)?.sips,
      packageFee,
      rental,
      residual,
      cell: van ? 30 : 0,
      fuel: outside ? 30 : 0,
    }
  }
  function suggest(s: State, entry: string | Good) {
    const q = typeof entry === 'string' ? get(entry) : entry
    if (!ingredients(q)) return '从行李里选一份食材。'
    const modes: Mode[] = q.steep ? ['tap', 'van', 'bench', 'pot'] : ['van', 'bench', 'pot']
    const plans = modes.map((mode) => plan(s, mode, [q.id]))
    const chosen = plans.find((a) => !a.reason)
    if (chosen && chosen.entry)
      return (
        names[chosen.mode] +
        ' · ' +
        chosen.min +
        ' 分 · ¥' +
        chosen.fee +
        (chosen.cell ? ' · 储能 30 格' : chosen.fuel ? ' · 燃料 30 格' : '')
      )
    if (flavor(q)) return '需另配主料。'
    return q.steep ? plans[0].reason : plans[1].reason
  }
  function tick(s: State, api: Pick<Api, 'note'>) {
    if (!s.kitchen) return
    const p = s.kitchen
    const old = p.boxes.filter((x) => x.expires <= s.t)
    if (old.length) {
      p.boxes = p.boxes.filter((x) => x.expires > s.t)
      api.note(s, '饭盒过期', old.map((x) => blend(x.ids, x.mode).name).join('、') + '，清出食袋。')
    }
    if (s.cooking && (s.cooking.zone !== s.loc || s.t > services.Stove.deadline(s.cooking) || s.failure)) {
      delete s.cooking
      api.note(s, '灶台断开', '食材已下锅，不能再收回。')
    }
  }
  function reheatPlan(s: State, row: FoodBox & { qty?: number }) {
    if (!row || row.reheated != null || row.hotUntil > s.t || row.expires <= s.t) return null
    const count = row.qty || 1
    const fee = 2 * count
    const min = 7 + 3 * (count - 1)
    const next = s.t + min * 60
    const hourly = Math.floor(next / H) > Math.floor(s.t / H)
    const margin = hourly
      ? Math.round((Math.min(H, Math.floor(next / H) * H - (row.arrived ?? row.at ?? 0)) * 0.8) / 60) * 60
      : 0
    const problem = s.cooking ? '还有一锅没收。' : issue(s, 'bench', min)
    const reason =
      problem ||
      (services.Disruption.grid(s).fuel < 0.42
        ? '共享灶燃料不足。'
        : next + margin >= row.expires
          ? '这份放了有一阵，灶台不收了。'
          : payment(s, fee))
    const name = count === 1 ? '借灶回热' : '整批回热 ' + count + ' 份'
    return { fee, min, reason, name }
  }
  function boxes(s: State) {
    return current(s)
      .boxes.filter((q) => q.expires > s.t)
      .map((q) => {
        const entry = services.Pantry.season(blend(q.ids, q.mode, q.score), q)
        const hot = q.hotUntil > s.t
        entry.hot = hot
        if (!hot || q.reheated != null) entry.taste = Math.max(10, entry.taste - (hot ? 8 : 19))
        const min = entry.kind === 'drink' ? 4 : entry.grams > 500 ? 17 : 12
        const reason = s.cooking
          ? '先把这一锅收好。'
          : s.t + min * 60 > end
            ? '来不及吃完。'
            : services.Metabolism.gate(s, entry)
        return {
          ...q,
          entry,
          name: entry.name,
          reason,
          hot,
          min,
          heat: hot ? '热乎' : '凉了',
          condition: services.Pantry.condition(q),
          reheat: entry.kind === 'drink' ? null : reheatPlan(s, q),
        }
      })
  }
  function elapsed(s: State, minutes: number, mode: Mode, api: Api) {
    const warm = s.warming,
      parked = s.parked
    if (mode === 'tap' || mode === 'bench') s.warming = true
    if (mode === 'van') s.parked = true
    try {
      api.advance(s, minutes)
      if (mode === 'van' && s.cooking && (s.airWake || services.CabinAir.cookIssue(s))) {
        delete s.cooking
        if (!s.failure) api.note(s, '电煮锅已断电', s.airWake || services.CabinAir.cookIssue(s))
      }
    } finally {
      if (warm === undefined) delete s.warming
      else s.warming = warm
      if (parked === undefined) {
        delete s.parked
        if (mode === 'van') delete s.airWake
      } else s.parked = parked
    }
  }
  function start(s: State, mode: Mode, batches: number[], api: Api) {
    const ids = batches.map((id) => s.pantry?.lots.find((l) => l.id === id)?.key ?? '')
    const q = plan(s, mode, ids, batches)
    assert(q.entry && !q.reason && s.pantry, q.reason)
    const p = ensure(s),
      stash = services.Provisions.ensure(s)
    const { limit, stored } = q
    assert(limit > s.t + q.min * 60, '这批食材临期，灶台不能接。')
    if (q.fee) api.counter(s, names[mode] + ' · 配餐', q.fee)
    if (mode === 'tap') assert(services.Grocer.draw(s), '这杯热水的小票过期了。')
    if (q.water) {
      const flask = reachableFlask(s)
      assert(flask?.sips, '水壶里没水了。')
      flask.sips--
    }
    for (const [i, id] of ids.entries())
      assert(services.Pantry.take(s.pantry, id, s.t, batches[i]) === batches[i], '食材已用完。')
    for (const id of q.spend) assert(services.Provisions.take(s, id), '耗材已用完。')
    if (q.spend.includes('d16')) stash.fuel += 120
    stash.fuel -= q.fuel
    stash.cells -= q.cell
    const row = (s.cooking = {
      ...stored,
      id: ++p.serial,
      mode,
      ids,
      vessel: q.vessel,
      bowl: q.bowl,
      stage: 0,
      batches,
      turns: [],
      clock: 0,
      sheltered: q.tools.includes('d18'),
      score: 0,
      zone: s.loc,
      start: s.t,
      min: q.min,
      prep: q.prep,
      limit,
      last: 0,
      cold: services.W.temperature(s) < -8,
      residual: q.residual,
    })
    if (['van', 'pan', 'pot'].includes(mode))
      p.soil = Math.min(3, p.soil + 1 + Number(mode === 'pan' && !q.tools.includes('d18')))
    for (const id of q.tools) services.Resale.use(s, id, api)
    elapsed(s, row.prep, mode, api)
    if (s.cooking) api.note(s, names[mode], q.entry.name + ' · 已拆封。停手不能取回。')
  }
  function finish(s: State, state: Pot, api: Api) {
    const q = s.cooking
    assert(q && !q.kind, '这锅已经收了。')
    const p = ensure(s),
      van = q.mode === 'van'
    q.score = Math.min(5, q.score + services.Stove.errors(state))
    const expires = Math.min(q.limit, s.t + 6 * H)
    const warm = Math.max(
      12,
      38 +
        Number(s.pantry?.bag) * 14 +
        Number(van) * 6 +
        Math.min(0, services.W.temperature(s)) * 0.55 -
        q.score * 2
    )
    const hotUntil = Math.min(expires, s.t + Math.max(2, Math.round(warm) - services.Stove.cooling(state)) * 60)
    p.boxes.push({
      ...services.Pantry.trace([q]),
      id: q.id,
      mode: q.mode,
      ids: q.ids,
      vessel: q.vessel,
      bowl: q.bowl || '',
      score: q.score,
      at: s.t,
      hotUntil,
      expires,
    })
    delete s.cooking
    const saved = services.Stove.saved(state)
    api.note(
      s,
      blend(q.ids, q.mode, q.score).name,
      services.Stove.taste(state) + (saved ? ' 趁焖煮腾出手，省了 ' + saved + ' 分钟。' : '')
    )
  }
  function wash(s: State) {
    const soap = has(s, 'd35'),
      scrub = has(s, 'd34'),
      paper = has(s, 'd36')
    const fee = soap ? 0 : 3
    const min = 19 - Number(scrub) * 6 - Number(paper) * 3
    const reason = current(s).boxes.some((v) => v.vessel)
      ? '锅里还留着一份饭。'
      : !current(s).soil
        ? '锅还是干净的。'
        : services.Disruption.grid(s).water < 0.45
          ? '水压太低，换区洗锅。'
          : s.t + min * 60 > end
            ? '冬末前来不及。'
            : ''
    return { fee, min, reason: reason || payment(s, fee), soap, scrub, paper }
  }
  function charge(s: State) {
    const network = services.Ledger.network(s)
    const cells = s.provisions?.cells || 0
    const min = 35 + network.delay
    const reason = !has(s, 'd17')
      ? '没有独立储能箱。'
      : cells >= 360
        ? '已经充满。'
        : s.t + min * 60 > end
          ? '冬末前来不及。'
          : ''
    return { fee: 9, min, reason: reason || payment(s, 9), qty: Math.min(180, 360 - cells) }
  }
  function act(s: State, cmd: string, a: string, value: string | number | null | undefined, api: Api): boolean {
    const b = String(value ?? '')
    if (cmd !== 'kitchen') return false
    const { note, advance } = api
    if (s.cooking) return services.Stove.work(s, a, b, api)
    if (a === 'eat' || a === 'discard') {
      const q = boxes(s).find((r) => String(r.id) === String(b))
      assert(q && s.kitchen, '饭盒不在手里了。')
      const p = s.kitchen
      p.boxes = p.boxes.filter((r) => r.id !== q.id)
      if (a === 'discard') {
        advance(s, 1)
        note(s, '清空饭盒', q.name + '，没有留下。')
      } else {
        assert(!q.reason, q.reason)
        api.eat(s, q.name, { entry: q.entry })
        advance(s, q.min)
        if (!s.failure) {
          note(
            s,
            q.name,
            services.Metabolism.aftertaste(s, q.entry) || (q.hot ? '合上饭盒，手里还暖着。' : '凉了，味道还在。')
          )
        }
      }
    } else {
      assert(!s.shift && !s.bench && !s.journey && !s.vendor?.shift, '交班后再开灶。')
      return services.Stove.open(s, a, b, api)
    }
    return true
  }
  function valid(s: State) {
    const p = s.kitchen
    if (p === undefined) return !s.cooking
    if (
      !isKitchen(p) ||
      !int(p.serial, 0, 100000) ||
      !Array.isArray(p.boxes) ||
      p.boxes.length > 5 ||
      !int(p.soil, 0, 4) ||
      !int(p.warm, 0, s.t + 45 * 60)
    )
      return false
    const seen = new Set<number>()
    const validRow = (v: CookMeal | KitchenState['boxes'][number]) =>
      plain(v) &&
      services.Pantry.validTrace(v) &&
      (v.bowl === undefined || ['', 'd11', 'd32', 'd02'].includes(v.bowl)) &&
      (v.vessel === undefined || typeof v.vessel === 'boolean') &&
      int(v.id, 1, p.serial) &&
      !seen.has(v.id) &&
      seen.add(v.id) &&
      !recipe(v.ids, v.mode) &&
      int(v.score, 0, 5)
    for (const v of p.boxes) {
      if (
        !validRow(v) ||
        !services.Pantry.validBox(v, s.t) ||
        !int(v.at, 0, s.t) ||
        !int(v.expires, s.t + 1, v.at + 6 * H) ||
        !int(v.hotUntil, v.at, v.expires)
      )
        return false
    }
    const q = s.cooking
    if (!q) return true
    if (!isCooking(q)) return false
    if (s.mode !== 'city' || s.bench || s.shift || s.journey || s.asleep || s.vendor?.shift) return false
    if (q.kind !== undefined) return services.Stove.valid(s)
    if (
      !validRow(q) ||
      q.id !== p.serial ||
      p.boxes.length > 4 ||
      q.zone !== s.loc ||
      !int(q.stage, 0, 1) ||
      !int(q.last, -10, 10) ||
      typeof q.cold !== 'boolean' ||
      typeof q.residual !== 'boolean'
    )
      return false
    if (
      !int(q.min, 12, 64) ||
      !int(q.prep, 2, 20) ||
      q.min <= q.prep ||
      !int(q.start, 0, s.t) ||
      !int(q.limit, q.start + q.min * 60 + 1, q.start + q.min * 60 + 6 * H)
    )
      return false
    if (q.turns !== undefined) return services.Stove.valid(s)
    if (q.batches !== undefined || q.clock !== undefined || q.sheltered !== undefined) return false
    return s.t === q.start + sum(stageTime(q).slice(0, q.stage + 1), (v) => v * 60)
  }
  return Object.freeze({
    plan,
    blend,
    reheatPlan,
    charge,
    names,
    outdoor,
    publicStoves,
    ingredients,
    dry,
    flavor,
    canned,
    issue,
    closure,
    payment,
    elapsed,
    ensure,
    wash,
    start,
    finish,
    boxes,
    payload,
    suggest,
    act,
    tick,
    valid,
  })
}
