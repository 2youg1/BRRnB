import * as Schema from 'effect/Schema'
import type { DeepMutable } from 'effect/Types'
import { natural, positive, type Good } from './grocer-state.ts'
import { H, end } from './calendar.ts'
import { reachableFlask } from './luggage.ts'
import { assertRule as assert } from './rejection.ts'
import { createCatalog, type CatalogServices } from './provisions-catalog.ts'
import type { Nutrients } from './nutrition'
import type { createPantry } from './pantry'
const supplies = Schema.Struct({
  goods: Schema.Record(Schema.String, Schema.Struct({ qty: positive })),
  timers: Schema.Record(Schema.String, natural),
  cells: natural.check(Schema.isLessThanOrEqualTo(360)),
  fuel: natural.check(Schema.isLessThanOrEqualTo(150)),
})
const isSupplies = Schema.is(supplies)
const isManifest = Schema.is(Schema.Array(Schema.Struct({ id: Schema.String, qty: positive })))
export type ProvisionsState = DeepMutable<typeof supplies.Type>
type Pantry = ReturnType<typeof createPantry>
type State = Parameters<Pantry['ensure']>[0] & {
  provisions?: ProvisionsState
  physio?: { wet: number; grit: number }
}
type Food = Good & { nutrients: Nutrients }
const edible = (entry: Good): entry is Food => entry.nutrients !== null
type Action = { go: string; title: string; minutes: number; reason: string; cost: number }
type Batch = {
  qty: number
  until: number
  printed?: number
  batch?: number
  condition?: string
  left?: number
  opened?: number
}
type Api = {
  weather(s: State): { feel: number }
  note(this: void, s: State, title: string, text: string): void
  advance(this: void, s: State, min: number, kind?: 'handling'): void
  eat(s: State, name: string, meal: { entry: Good & { water?: number; nutrients: Nutrients } }): void
  pay(s: State, name: string, cost: number): void
  counter(s: State, title: string, cost: number): void
}
type Services = CatalogServices & {
  W: { instrument(s: State, app: string): number }
  Garage: { model(s: State): string }
  Outfit: {
    unique(id: string): boolean
    effects(s: State): { capacity: number }
    remove(s: State, id: string): void
    includes(id: string): boolean
    actions(s: State, id: string): Action[]
    act(s: State, id: string, key: string, api: Api): void
  }
  Pantry: Pick<Pantry, 'season' | 'condition' | 'openBottle' | 'take' | 'ensure' | 'receive' | 'stock'>
  Platform: { payload(s: State): number }
  Kitchen: { payload(s: State): number }
  Resale: { tip(s: State, id: string): string }
  Library: { has(s: State, id: string): boolean }
  Habits: { degree(item: Good): number; aftermath(s: State, api: Api): void }
  Disruption: { grid(s: State): { water: number } }
  Hydration: { toilet: { fee: number; name: string }; relieve(s: State): void }
  Charging: { connected(s: State): boolean }
  Moisture: { canCharge(s: State): boolean; wipe(c: NonNullable<State['cabin']>, amount: number): void }
  Metabolism: {
    gate(s: State, entry: Food): string
    milliliters(entry: Good): number
    aftertaste(s: State, entry: Food): string | undefined
    relieve(s: State): void
  }
  Power: { transfer(p: State['p'], n: number, min: number, amount: number): void }
  Sections: { section: (entry: string | { id: string }) => { department: string; aisle: string } | undefined }
}
export function createProvisions(services: Services) {
  const { all, item, find } = createCatalog(services)
  const product = (id: string) => {
    const entry = item(id)
    if (!entry) throw new Error('未知商品 ' + id)
    return entry
  }

  const unique = new Set(
    'd02 d03 d04 d07 d08 d10 d11 d12 d13 d14 d15 d17 d18 d19 d20 d24 d27 d32 d33 d34 d38 d39 d40'.split(' ')
  )
  const vehicle = (s: State) => services.Garage.model(s) !== 'none'
  for (const { id } of all) if (services.Outfit.unique(id)) unique.add(id)
  const builtIn: Partial<Record<string, (s: State) => number | boolean | undefined>> = {
    d02: (s) => s.items.cup,
    d03: (s) => s.pantry?.bag,
    d04: (s) => s.pantry?.box,
    d06: (s) => s.heat,
    d10: (s) => s.items.flask,
  }
  function qty(s: State, id: string) {
    if (!item(id)) return 0
    if (builtIn[id]) return Number(builtIn[id](s) || 0)
    if (item(id)?.days) return s.pantry ? services.Pantry.stock(s.pantry, id, s.t) : 0
    return s.provisions?.goods[id]?.qty || 0
  }
  const has = (s: State, id: string) => qty(s, id) > 0
  const initial = (): ProvisionsState => ({ goods: {}, timers: {}, cells: 0, fuel: 0 })
  const ensure = (s: State) => (s.provisions ||= initial())
  const masses: Record<string, number> = { egg: 65, fruit: 176, veg: 135, meal: 417 }
  const mass = (key: string) => item(key)?.grams || masses[key] || 0
  const powderWater = (entry: { kind?: string; id?: string; nutrients?: Nutrients | null }) =>
    (entry.kind === 'daily' && entry.nutrients) || entry.id === 'f32' ? 240 : 0
  const bottle = (s: State) => s.pantry?.lots.find((l) => l.key === 'v03' && l.until > s.t)
  function packageFacts(entry: Good) {
    const n = entry.nutrients
    if (
      !n ||
      entry.kind === 'daily' ||
      ['水果', '生鲜', '叶菜瓜果', '冲饮铺', '关东煮'].includes(entry.group) ||
      (entry.kind === 'food' && entry.days <= 3 && entry.group !== '乳品冲调')
    )
      return null
    const rows = [
      ['能量', Math.round(n.kcal * 4.184) + ' kJ'],
      ['蛋白质', n.protein + ' g'],
      ['脂肪', n.fat + ' g'],
      ['饱和脂肪', n.saturatedFat + ' g'],
      ['碳水化合物', n.carbs + ' g'],
      ['钠', n.salt + ' mg'],
    ]
    return { grams: entry.grams, rows }
  }
  const plainWater = (item: { group?: string; name?: string }) => item.group === '白水' || item.name === '瓶装水'
  function portion<T extends Good>(s: State, entry: T) {
    if (entry.id !== 'v03' || !entry.nutrients)
      return services.Pantry.season(
        entry,
        s.pantry?.lots.find((l) => l.key === entry.id && l.until > s.t)
      )
    const grams = Math.min(bottle(s)?.left ?? entry.grams, 500)
    return {
      ...entry,
      grams,
      nutrients: {
        ...entry.nutrients,
        water: grams,
        salt: (entry.nutrients.salt * grams) / entry.grams,
        potassium: (entry.nutrients.potassium * grams) / entry.grams,
        iron: (entry.nutrients.iron * grams) / entry.grams,
        drink: (entry.nutrients.drink * grams) / entry.grams,
      },
    }
  }
  const payload = (s: State) =>
    (services.Platform?.payload(s) || 0) +
    (services.Kitchen?.payload(s) || 0) +
    (s.pantry
      ? s.pantry.lots.reduce(
          (n, l) => n + (l.until > s.t ? mass(l.key) * l.qty - (l.left ? mass(l.key) - l.left : 0) : 0),
          0
        )
      : s.meals * mass('meal'))
  const capacity = (s: State) =>
    services.Outfit.effects(s).capacity +
    (vehicle(s) ? 22000 : 8250) +
    (s.pantry?.bag ? 1200 : 0) +
    (vehicle(s) && s.pantry?.box ? 2400 : 0)
  function canReceive(s: State, lines: readonly { id: string; qty: number }[]) {
    let weight = payload(s),
      extra = 0
    const counts = new Map<string, number>()
    if (!isManifest(lines)) return '清单上有一项对不上。'
    for (const line of lines) {
      if (!item(line.id)) return '清单上有一项对不上。'
      counts.set(line.id, (counts.get(line.id) || 0) + line.qty)
    }
    for (const [id, n] of counts) {
      const entry = product(id)
      if (unique.has(id) && (has(s, id) || n > 1))
        return has(s, id) ? entry.name + '已经备好了。' : entry.name + '只要一件。'
      if (!vehicle(s) && ['d04', 'd13', 'd17', 'd39'].includes(id))
        return '车不在身边，放不下' + entry.name + '。'
      if (id === 'd03') extra += 1200
      if (id === 'd04') extra += 2400
      if (entry.days) weight += entry.grams * n
      if (!unique.has(id) && entry.kind === 'daily' && qty(s, id) + n > 12) return entry.name + '最多放 12 份。'
    }
    return weight > capacity(s) + extra && weight > payload(s)
      ? '食袋装不下，还要减 ' + Math.ceil((weight - capacity(s) - extra) / 100) / 10 + ' kg。'
      : ''
  }
  function receive(s: State, entry: { id: string; days?: number }, n: number) {
    const { id, days } = entry
    if (days) services.Pantry.receive(services.Pantry.ensure(s), s.t, id, n, days)
    else if (id === 'd02') s.items.cup = true
    else if (id === 'd03') services.Pantry.ensure(s).bag = true
    else if (id === 'd04') services.Pantry.ensure(s).box = true
    else if (id === 'd06') s.heat += n
    else if (id === 'd10') {
      s.items.flask = true
      s.flask = { sips: 0, filled: s.t }
    } else {
      const p = ensure(s)
      p.goods[id] = { qty: qty(s, id) + n }
      if (id === 'd17') p.cells = 180
    }
  }
  function remove(s: State, id: string) {
    if (!unique.has(id) || !s.provisions?.goods[id]) return false
    services.Outfit.remove(s, id)
    delete s.provisions.goods[id]
    delete s.provisions.timers[id]
    if (id === 'd17') {
      s.provisions.cells = 0
      delete s.portableRemainder
    }
    return true
  }
  function take(s: State, id: string) {
    if (!has(s, id)) return false
    if (item(id)?.days && s.pantry) return services.Pantry.take(s.pantry, id, s.t) !== null
    if (unique.has(id)) return false
    if (id === 'd06') {
      s.heat--
      return true
    }
    const p = ensure(s)
    if (--p.goods[id].qty === 0) delete p.goods[id]
    return true
  }
  function bag(s: State) {
    const batches = new Map<string, Batch>()
    for (const lot of s.pantry?.lots || []) {
      if (lot.until <= s.t || !item(lot.key)) continue
      const x: Batch = batches.get(lot.key) || {
        qty: 0,
        until: lot.until,
        printed: lot.printed,
        batch: lot.id,
        condition: services.Pantry.condition(lot),
      }
      x.qty += lot.qty
      if (lot.left) {
        x.left = lot.left
        x.opened = lot.opened
      }
      x.until = Math.min(x.until, lot.until)
      batches.set(lot.key, x)
    }
    for (const key of Object.keys(s.provisions?.goods || {})) batches.set(key, { qty: qty(s, key), until: 0 })
    return Array.from(batches, ([id, data]) => {
      const entry = product(id)
      return {
        ...entry,
        ...data,
        ...(data.left ? { detail: '已开瓶 · 余 ' + data.left + ' mL' } : {}),
        actions: actions(s, entry),
      }
    }).sort((a, b) => (a.until || Infinity) - (b.until || Infinity) || a.id.localeCompare(b.id))
  }
  const summary = (s: State) => {
    const n = (s.pantry?.lots || []).reduce((sum, l) => sum + (item(l.key) ? l.qty : 0), 0)
    return n
      ? '另有 ' + n + ' 份 · ' + (payload(s) / 1000).toFixed(1) + ' / ' + (capacity(s) / 1000).toFixed(1) + ' kg'
      : ''
  }
  const tip = (s: State, entry: Good) => {
    const n = entry.nutrients
    if (!n) return services.Resale?.tip(s, entry.id) || ''
    const ultra = services.W.instrument(s, 'body') === 3 || services.W.instrument(s, 'shop') === 3
    const knows = (id: string) => ultra || services.Library.has(s, id)
    if (entry.alcohol) return knows('n09') ? '瓶签上印着 ' + services.Habits.degree(entry) + '°。' : ''
    if (entry.spicy >= 2 && knows('n07')) return '一杯奶能压住口腔里的辣。汤底的盐不会少。'
    if (entry.caffeine >= 55 && knows('n10')) return '提得起一阵精神，也可能熬过了睡点。'
    if (n.fiber >= 6 && knows('n05')) return '纤维密，记得留点水。'
    if (n.salt >= 1200 && knows('n06')) return '这份吃完，夜里可能得再找水。'
    if (n.vitamin >= 20 && knows('n04')) return '有一份维生素 C。久煮会损失一部分。'
    if (n.protein >= 20 && n.fiber < 2 && knows('n02')) return '蛋白多，蔬菜少，拌点菜会好受些。'
    if (n.speed >= 0.8 && n.carbs > 36 && knows('n03')) return '糖和淀粉来得急。配点蛋和蔬菜，撑得久。'
    return ''
  }
  const cleanups: Record<string, [string, number, number, number, number?]> = {
    d01: ['擦脸和领口', 5, 8, 0],
    d07: ['擦干外套', 7, 3, 20, 8],
    d09: ['手洗工装', 43, 34, 0],
    d12: ['换干袜', 6, 6, 18, 10],
    d21: ['带纸去公厕', 11, 3, 0],
    d22: ['擦一擦手', 3, 3, 0],
    d23: ['洗手', 5, 8, 0],
    d24: ['擦干外套', 6, 3, 18, 4],
    d25: ['更换鞋垫', 5, 0, 11],
    d26: ['手洗外套', 28, 24, 0],
    d27: ['刷掉浮泥', 10, 9, 0, 6],
    d28: ['点洗油渍', 4, 10, 0],
    d36: ['擦窗缝', 5, 0, 0],
    d38: ['吸掉积水', 8, 0, 0, 3],
    d39: ['刮净车窗', 7, 0, 0, 0],
    d40: ['换手套内衬', 4, 3, 10, 6],
  }
  const packing: Record<string, [string, number, number]> = {
    d05: ['给被子套袋', 5, 20],
    d29: ['食袋放干燥剂', 3, 32],
    d30: ['包装干衣', 4, 26],
  }
  const appliance = (id: string) =>
    [
      'd11',
      'd13',
      'd14',
      'd15',
      'd16',
      'd17',
      'd18',
      'd19',
      'd20',
      'd31',
      'd32',
      'd33',
      'd34',
      'd35',
      'd37',
    ].includes(id)
  const packed = (s: State, id: string) => (s.provisions?.timers[id] || 0) > s.t
  const inUse: Record<string, string> = {
    d05: '被子外面还套着袋子。',
    d07: '毛巾摸着还潮。',
    d12: '换下来的袜子还在晾。',
    d24: '浴巾还在晾。',
    d27: '衣物刷上还沾着泥。',
    d29: '食袋外层已经放了干燥剂。',
    d30: '干衣服还封在袋子里。',
    d38: '海绵里还有水。',
    d40: '换下来的内衬还在晾。',
  }
  const tooSoon = (s: State, id: string) => (packed(s, id) ? inUse[id] || '这件还在用。' : '')
  const fluid = (s: State) => services.Disruption?.grid?.(s)?.water ?? 1
  const carOnly = (s: State, ids: string[], id: string) => (ids.includes(id) && !vehicle(s) ? '车还在车行。' : '')
  function actions(s: State, entry: Good) {
    if (entry.group === '宠物口粮')
      return [
        {
          go: 'nav:cat',
          title: s.cat?.phase === 'home' ? '看看小黄毛' : '猫用口粮',
          minutes: 0,
          reason: s.cat?.phase === 'home' ? '' : '猫用口粮。',
          cost: 0,
        },
      ]
    if (services.Outfit.includes(entry.id)) return services.Outfit.actions(s, entry.id)
    const out: Action[] = [],
      id = entry.id
    const onDuty = s.bench || s.shift
    const busy = onDuty ? '手上还有活。' : ''
    const option = (key: string, title: string, minutes: number, reason = '', cost = 0) =>
      out.push({ go: 'ration:' + id + ':' + key, title, minutes, reason, cost })
    const cook = () =>
      out.push({
        go: 'nav:kitchen:' + id,
        title: entry.kind === 'daily' ? '去灶台' : entry.steep ? '冲泡或加料' : '下锅',
        minutes: 0,
        reason: busy,
        cost: 0,
      })
    if (cleanups[id]) {
      const [title, min] = cleanups[id]
      const washes = ['d09', 'd26'].includes(id)
      const reason =
        busy ||
        (id === 'd21' && s.loaded ? '还在送货。' : '') ||
        tooSoon(s, id) ||
        carOnly(s, ['d36', 'd38', 'd39'], id) ||
        (washes && fluid(s) < 0.5 ? '水压不够洗衣。' : '') ||
        (['d36', 'd38', 'd39'].includes(id) && !((s.cabin?.water ?? 0) > 0 || (s.cabin?.trim ?? 0) >= 1)
          ? '窗沿干着。'
          : '')
      option(
        'care',
        title,
        min + (washes && fluid(s) < 0.66 ? 15 : 0),
        reason,
        id === 'd21' ? services.Hydration.toilet.fee : 0
      )
    } else if (packing[id]) {
      const [title, min] = packing[id]
      option(
        'pack',
        title,
        min,
        busy ||
          tooSoon(s, id) ||
          carOnly(s, ['d05'], id) ||
          (id === 'd05' && (!s.bed || s.bed === 'removed') ? '车里没寝具。' : '')
      )
    } else if (id === 'd08') {
      option(
        'wind',
        '手摇充电',
        20,
        busy ||
          (services.Charging.connected(s)
            ? '先拔掉共享充电宝。'
            : !services.Moisture.canCharge(s)
              ? '充电口还潮。'
              : s.p.charge >= s.p.capacity
                ? '电池已满。'
                : '')
      )
    } else if (appliance(id)) cook()
    else if (edible(entry)) {
      if (!entry.kitchen && !entry.steep) {
        const sip = entry.kind === 'drink',
          powder = powderWater(entry) > 0
        const reason =
          (entry.alcohol && (onDuty || s.job || s.loaded) ? '还要上工或出车。' : '') ||
          (powder && fluid(s) < 0.55 && !reachableFlask(s)?.sips ? '水龙头没水。' : '') ||
          services.Metabolism.gate(s, portion(s, entry))
        option(
          'eat',
          powder
            ? '兑水服用'
            : id === 'v03'
              ? '喝 ' + portion(s, entry).grams + ' mL · 瓶里还有 ' + (bottle(s)?.left || entry.grams) + ' mL'
              : plainWater(entry)
                ? '喝 ' + services.Metabolism.milliliters(entry) + ' mL'
                : sip
                  ? '喝掉'
                  : entry.kind === 'meal'
                    ? '打开便当'
                    : '吃掉',
          (sip ? 4 : powder ? 6 : entry.kind === 'meal' ? 15 : entry.grams > 150 ? 10 : 6) +
            (entry.group === '罐头' && !has(s, 'd88') ? 4 : 0),
          reason
        )
      }
      if (entry.kitchen || entry.steep || (entry.kind === 'food' && id !== 'f32')) cook()
    }
    return out
  }
  function act(s: State, id: string, key: string, api: Api) {
    if (services.Outfit.includes(id)) return services.Outfit.act(s, id, key, api)
    const { note, advance } = api
    const entry = item(id)
    assert(entry && has(s, id), '手上没这件东西。')
    const op = actions(s, entry).find((x) => x.go === 'ration:' + id + ':' + key)
    assert(op && !op.reason, op?.reason || '现在用不了。')
    const wipe = cleanups[id]
    if (id === 'd21') {
      assert(s.t + op.minutes * 60 <= end, '来不及去公厕了。')
      api.pay(s, services.Hydration.toilet.name, op.cost)
    }
    const set = (hours?: number) => {
      if (hours) ensure(s).timers[id] = s.t + hours * H
    }
    const food = key === 'eat' && edible(entry) ? entry : null
    assert(key !== 'eat' || food, '餐牌对不上，请再确认一遍。')
    const serve = food ? portion(s, food) : null
    if (serve?.id === 'v03' && (bottle(s)?.left ?? entry.grams) > serve.grams) {
      const lot = bottle(s)
      assert(lot, '这瓶水已经不在食袋里了。')
      const left = (lot.left ?? entry.grams) - serve.grams
      if (left !== 500 && left !== 1000) throw new Error('瓶装水余量不符')
      services.Pantry.openBottle(s, lot, left)
    } else if (!unique.has(id)) assert(take(s, id), '已经用完了。')
    if (serve) {
      const water = powderWater(serve)
      if (water && fluid(s) < 0.55) {
        const flask = reachableFlask(s)
        assert(flask?.sips, '水龙头没水。')
        flask.sips--
      }
      api.eat(s, entry.name, { entry: { ...serve, ...(water && { water }) } })
    }
    advance(s, op.minutes, key === 'wind' ? 'handling' : undefined)
    if (s.failure) return
    if (food) {
      note(s, op.title + ' · ' + entry.name, services.Metabolism.aftertaste(s, food) || entry.detail)
      if (entry.alcohol && s.mode === 'city') services.Habits.aftermath(s, api)
    } else if (key === 'wind') {
      if (!services.Moisture.canCharge(s)) return note(s, '手摇充电', '水滴灯亮了，充电线已经断开。')
      services.Power.transfer(s.p, 1, op.minutes, 63)
      note(s, '手摇充电', '手腕发酸，手机总算又多了一格。')
    } else if (key === 'pack') {
      set(packing[id][2])
      note(s, op.title, '封口压紧了。')
    } else {
      set(wipe[4])
      const access = (s.access ??= { soil: 0 })
      access.soil = Math.max(0, access.soil - wipe[2])
      if (s.physio) {
        s.physio.wet = Math.max(0, s.physio.wet - wipe[3])
        s.physio.grit = Math.max(0, s.physio.grit - wipe[2] * 0.7)
        if (['d09', 'd26'].includes(id)) s.physio.wet = Math.min(100, s.physio.wet + 23)
      }
      if (id === 'd21') {
        services.Hydration.relieve(s)
        services.Metabolism.relieve(s)
      }
      if (s.cabin && (id === 'd36' || id === 'd38' || id === 'd39')) {
        services.Moisture.wipe(s.cabin, { d36: 35, d38: 66, d39: 120 }[id])
        s.cabin.trim = Math.max(0, s.cabin.trim - { d36: 12, d38: 8, d39: 0 }[id])
        if (id === 'd39' && s.retrofit) s.retrofit.ice = Math.max(0, s.retrofit.ice - 1)
      }
      note(
        s,
        entry.name,
        op.title +
          '。' +
          (packed(s, id) ? '换下来的挂在一旁晾着。' : ['d09', 'd26'].includes(id) ? '衣服还没干。' : '')
      )
    }
  }
  function valid(s: State) {
    const p = s.provisions
    if (p === undefined) return true
    if (!isSupplies(p) || (p.cells > 0 && !has(s, 'd17'))) return false
    for (const [id, { qty }] of Object.entries(p.goods)) {
      if (item(id)?.kind !== 'daily' || builtIn[id] || qty > (unique.has(id) ? 1 : 12)) return false
    }
    for (const [id, t] of Object.entries(p.timers))
      if (!item(id) || !(packing[id] || cleanups[id]?.[4]) || t > s.t + 32 * H) return false
    return true
  }
  return Object.freeze({
    actions,
    packageFacts,
    portion,
    plainWater,
    powderWater,
    section: services.Sections.section,
    mass,
    all,
    item,
    find,
    bag,
    tip,
    summary,
    has,
    qty,
    take,
    remove,
    ensure,
    receive,
    canReceive,
    capacity,
    payload,
    packed,
    act,
    valid,
  })
}
