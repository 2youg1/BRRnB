import { H as hour, when } from './calendar.ts'
import { reachableFlask } from './luggage.ts'
import { assertRule } from './rejection.ts'
import type { WorldState } from './state'
import type { Weather } from './climate'
import type { PhysiologyState } from './physiology'
import { Hydration, type HydrationState } from './hydration.ts'
export type HeatFrame = {
  debt: number
  wet: number
  thirst: number
  intake: number
  load: number
  t: number
  z: number
  place: string
  temp: number
  feel: number
}
type State = WorldState & {
  heatAt?: number
  heatLog?: HeatFrame[]
  workZone?: number
  pauseUntil?: number
  thirst?: number
  hydration?: HydrationState
  physio?: PhysiologyState
  frost?: { load: number; bite: number }
  bedComfort?: number
  lodging?: string
  sleepQuality?: number
  freezing?: boolean
  walking?: string
  parked?: boolean
  reading?: boolean
  dockShift?: unknown
  flask?: { pulp?: number }
}
type Environment = {
  temperature(s: State): number
  weather?(s: State, t?: number): Weather
  forecast?(s: State): { storm: boolean }
  note?(s: State, title: string, text: string): void
}
export type ExposureActions = Environment & {
  note: (s: State, title: string, text: string) => void
  pay(s: State, title: string, cost: number): void
  advance(s: State, minutes: number): void
  eat(s: State, title: string): void
  pleasant(s: State): void
}
type Choice = [id: string, title: string, min: number, fee: number, icon: string, detail: string, text: string]
type Link = { row: (id: string, title: string, value: string, price: string, icon: string) => string }
type Ui = Link & { label: (text: string) => string; note?: (text: string) => string }
type Dependencies = {
  weather(s: State): Weather
  zoneCount(): number
  zone(z: number): string
  Winter?: { utility(s: State, z: number): { delay: number; cold: number; tap: string; lobby: string } }
  Physiology?: { fatigue(s: State): { debt: number; fatigue: number } }
  Moisture?: { coat(s: State): number }
  Fabrics?: { coat(s: State): { wind: number } }
  Metabolism: {
    flaskWater: number
    thermal(s: State): number
    appetite(s: State): number
    sip(s: State, ml: number): void
    ingest(s: State, title: string, opts: { side: boolean; pulp?: number }): boolean
  }
  Frost: {
    impaired(s: State): boolean
    alert(s: State): string
    hand(s: State): number
    environment(s: State): string
    advance(s: State, api: Environment, seconds: number): number | undefined
    canShelter(s: State): boolean
    shelter(s: State): void
    shelterTime: number
  }
  Waterpost?: { handles(s: State, cmd: string): boolean }
  Admission?: {
    breakPlan(s: State): { open: boolean; fee: number; where: string; text?: string; reason: string }
    rest(s: State, title: string, api: ExposureActions): void
  }
  Benefits?: { reason(s: State): string; link(s: State, ui: Link): string }
  Purse?: {
    chargeable(s: State): boolean
    digital(s: State): number
    boostLink(row: Link['row'], s: State): string
    cellLink(row: Link['row'], s: State): string
  }
  Supply?: {
    quote(s: State, key: string, amount: number): { stock: number; price: number }
    remove(s: State, key: string, zone: number, count: number, cause: 'sold'): void
  }
  Pantry: { consume(s: State): boolean }
}
export function createExposure(deps: Dependencies) {
  const limit = 90
  const cup = 330
  const drinkGate = (s: State, a: string) =>
    a === 'water' ? Hydration.gate(s, cup) : a === 'sip' ? Hydration.gate(s, deps.Metabolism.flaskWater) : ''
  const utility = (s: State) =>
    deps.Winter && Number.isInteger(s.loc)
      ? deps.Winter.utility(s, s.workZone ?? s.loc)
      : { delay: 0, cold: 0, tap: '', lobby: '' }
  const clamp = (n: number) => Math.min(100, Math.max(0, n))
  const hungry = (s: State) => s.t - (s.lastMeal ?? s.t) >= 24 * hour
  const weary = (s: State) =>
    (s.t - (s.lastRest ?? s.t) >= 30 * hour || (deps.Physiology?.fatigue(s).debt ?? 0) >= 72) &&
    !((s.pauseUntil ?? 0) > s.t)
  const thirsty = (s: State) => (s.thirst || 0) >= limit
  const chilled = (s: State) => (s.chill || 0) >= limit
  const needsAid = (s: State) => hungry(s) && !s.meals && !s.items?.food && s.l?.cash < 900

  function warning(s: State) {
    const needs = []
    if (hungry(s)) needs.push('肚子饿得发疼')
    if (chilled(s) || deps.Frost.impaired(s)) needs.push('手指冷得不听使唤')
    if (thirsty(s)) needs.push('嗓子干得说不出话')
    return needs.length ? needs.join('。') + '。' : ''
  }

  function status(s: State) {
    const frost = deps.Frost.alert(s)
    const stop = warning(s) + (weary(s) ? '眼皮直打架。' : '')
    if (stop || frost)
      return frost && deps.Frost.impaired(s) ? frost + stop.replace('手指冷得不听使唤。', '') : frost + stop
    const words = []
    const urge = Hydration.sensation(s)
    if (urge) words.push(urge)
    if (Hydration.parched(s)) words.push('水喝少了，嗓子干得发疼')
    else if (Hydration.strain(s) > 0.46)
      words.push((s.thirst || 0) >= 60 ? '总是口渴，腿脚也发沉' : '嘴里润了些，身上还是发乏')
    else if ((s.thirst ?? 0) >= 60) words.push('嘴里发干，想喝水')
    else if ((s.thirst ?? 0) >= 35) words.push('抿了抿发干的嘴唇')
    if ((s.chill ?? 0) >= 60) words.push('手冷得直往袖子里缩')
    else if ((s.chill ?? 0) >= 35) words.push('袖口还留着一股凉意')
    if (s.thermalReserve < 0.35) words.push('刚暖过手，出门没几步又开始打颤')
    if (s.t - s.lastMeal >= 15 * hour || (deps.Metabolism?.appetite(s) || 0) > 0.58) words.push('胃里空荡荡的')
    if (s.t - s.lastRest >= 20 * hour) words.push('打了个长长的哈欠')
    return words.length ? words.join('，') + '。' : '不怎么渴，手指活动自如。'
  }

  function heatBudget(s: State, api: Environment, w: Weather | undefined, hours: number, local = 0) {
    const temp = w?.feel ?? api.temperature(s)
    const coat = deps.Moisture?.coat(s) ?? (s.items?.jacket ? 5 : 0)
    const mode = deps.Frost.environment(s)
    const protectedSpace = mode === 'bed' || mode === 'inside'
    const u = mode === 'inside' && s.mode === 'city' && s.warming !== 'shelter' ? utility(s).cold : 0
    const comfort = s.bedComfort ?? (s.cabin?.temp ?? temp) + coat
    let rate =
      mode === 'bed'
        ? s.lodging === 'hotel'
          ? -16 * (s.sleepQuality ?? 1)
          : -16
        : mode === 'inside'
          ? -14 + u * 3
          : mode === 'drive'
            ? temp <= -18 && !coat
              ? 1
              : -3
            : mode === 'vehicle' || mode === 'coldBed'
              ? comfort >= -6
                ? -9
                : Math.min(16, 0.47 * (-comfort - 6))
              : outsideRate(s, temp, coat, w, api) * (mode === 'porch' ? 0.45 : 1)
    if (rate > 0 && local > 0) rate *= 1 - 0.028 * local
    const prior = s.thermalReserve ?? 1
    const fatigue = deps.Physiology?.fatigue(s)
    const underfed = Math.min(1, (s.empty || 0) / 30 + Number(hungry(s)) * 0.6)
    const strain = underfed * 0.7 + 0.64 * (deps.Metabolism?.thermal?.(s) || 0) + (fatigue?.fatigue || 0) * 0.005
    if (rate <= 0) {
      const recovery = s.asleep && s.freezing ? 0.012 : protectedSpace ? 0.24 : 0.065
      s.thermalReserve = 1 - (1 - prior) * Math.exp((-recovery * hours) / (1 + strain))
      return rate * hours
    }
    const stimulus = (rate / 16) ** 1.45
    const compensation = 1 - Math.exp(-stimulus * 2.2)
    s.thermalReserve = prior * Math.exp(-0.21 * compensation * (1 + strain) * hours)
    return (
      hours *
      rate *
      deps.Frost.hand(s) *
      (1 + compensation * (0.84 * (1 - prior) ** 2 - 0.12 * prior + 0.23 * strain))
    )
  }

  function outsideRate(s: State, temp: number, coat: number, w: Weather | undefined, api: Environment) {
    if (temp > 3) return -5
    const wet = (s.physio?.wet || 0) / 100
    const extra = w ? Math.min(3, (w.precip || 0) * 1.6) + wet * 3 : api.forecast?.(s)?.storm ? 2 : 0
    const cold = 1 + Math.min(3, (3 - temp) / 7) - (s.items?.scarf ? 0.38 * (1 - wet) : 0)
    const shell =
      w && coat ? Math.max(0, (w.gust || w.wind || 0) - 4) * (deps.Fabrics?.coat(s).wind || 0) * 0.45 : 0
    if (s.labor === 'outside') return Math.max(1, cold * 4 + extra - coat - shell)
    if (temp < -24 && !s.walking)
      return Math.max(0, cold + extra - coat * 0.45 - shell * 0.2) + Math.min(10, (-24 - temp) * 0.36)
    return Math.max(-1, cold + extra - coat * 0.4 - shell * 0.18)
  }

  const thermalScores = ['debt', 'wet', 'thirst', 'intake', 'load'] as const
  const exposurePlace = (s: State) =>
    s.asleep
      ? '睡眠'
      : s.parked
        ? '车内'
        : s.warming || s.mode === 'office' || s.reading || s.labor === 'inside' || (!s.labor && s.inside)
          ? '室内'
          : s.labor === 'drive'
            ? '行车'
            : s.labor === 'outside'
              ? '露天班'
              : '街头'
  function indicators(s: State) {
    return {
      debt: Math.round(clamp((1 - (s.thermalReserve ?? 1)) * 100)),
      wet: Math.round(clamp(s.physio?.wet || 0)),
      thirst: Math.round(clamp(s.thirst || 0)),
      intake: Math.round(clamp(100 * (deps.Metabolism?.thermal?.(s) || 0))),
      load: Math.round(clamp(s.frost?.load || 0)),
    }
  }
  function frame(s: State, w: Weather) {
    return {
      ...indicators(s),
      t: s.t,
      z: s.workZone ?? s.loc,
      place: exposurePlace(s),
      temp: w.temp,
      feel: w.feel ?? w.temp,
    }
  }
  function record(s: State, w: Weather | undefined) {
    if (!Number.isInteger(s.loc) || !w || !Number.isFinite(w.temp)) return
    const keep = (s.heatLog || []).filter((p) => p.t < s.t && s.t - p.t <= 6 * hour)
    s.heatLog = keep.concat(frame(s, w))
  }
  function valid(s: State) {
    const log = s.heatLog
    if (s.heatAt !== undefined && (!Number.isSafeInteger(s.heatAt) || s.heatAt < 0 || s.heatAt > s.t))
      return false
    if (log === undefined) return true
    return (
      Array.isArray(log) &&
      log.length <= 7 &&
      log.every(
        (p, i) =>
          p &&
          typeof p === 'object' &&
          Number.isInteger(p.t) &&
          p.t >= 0 &&
          p.t % hour === 0 &&
          p.t <= s.t &&
          (!i || log[i - 1].t < p.t) &&
          Number.isInteger(p.z) &&
          p.z >= 0 &&
          p.z < deps.zoneCount() &&
          ['睡眠', '室内', '行车', '露天班', '车内', '街头'].includes(p.place) &&
          [p.temp, p.feel].every((v) => Number.isFinite(v) && v >= -150 && v <= 100) &&
          thermalScores.every((k) => Number.isInteger(p[k]) && p[k] >= 0 && p[k] <= 100)
      )
    )
  }
  function series(s: State) {
    const kept = (s.heatLog || []).filter((p) => s.t >= p.t && s.t - p.t <= 6 * hour)
    const now = frame(s, deps.weather(s))
    const rows = kept
      .filter((p) => p.t < now.t)
      .concat(now)
      .map((p) => ({ ...p, at: when(p.t), zone: deps.zone(p.z) }))
    return { rows, last: kept.length ? when(kept[kept.length - 1].t) : null }
  }

  function integrate(s: State, api: Environment, seconds: number) {
    if (seconds <= 0 || s.heatAt === s.t) return
    const start = Math.max(s.t - seconds, s.heatAt ?? 0)
    if (start >= s.t) return
    const cold = s.chill || 0
    const local = deps.Frost.advance(s, api, s.t - start)
    const w = api.weather?.(s, Math.floor((start + s.t) / 2))
    s.chill = clamp(cold + heatBudget(s, api, w, (s.t - start) / hour, local))
    s.heatAt = s.t
    if (s.asleep || !api.note || s.failure) return
    if (cold < limit && chilled(s)) api.note(s, '手指发僵', '钥匙差点从手里滑下去。')
    else if (cold < 60 && (s.chill ?? 0) >= 60) api.note(s, '起了寒意', '手指缩进袖口，只有指尖还露在外面。')
  }
  function tick(s: State, api: Environment) {
    if (s.exposureAt === s.t || s.t % hour !== 0) return
    s.exposureAt = s.t
    integrate(s, api, hour)
    const dry = s.thirst || 0
    Hydration.tick(s)
    record(s, api.weather?.(s))
    if (s.asleep || !api.note) return
    if (dry < limit && thirsty(s)) api.note(s, '口渴', '嗓子发涩，得喝水才能接着干。')
    else if (dry < 60 && (s.thirst ?? 0) >= 60) api.note(s, '口渴', '嘴里发干，想喝水。')
  }

  const canUseToilet = (s: State) => !s.journey && !s.loaded && !s.shift && !s.bench
  function toiletLink(s: State, { row }: Link) {
    const { name, minutes, fee } = Hydration.toilet
    if (!canUseToilet(s)) return ''
    return row(
      'care:toilet',
      name,
      (Hydration.sensation(s) || '全天开放') + ' · ' + minutes + ' 分钟',
      '¥' + fee,
      'pin'
    )
  }
  function waterLink(s: State, { row }: Link) {
    if (!canUseToilet(s)) return ''
    const water = choices(s).find((v) => v[0] === 'water')
    if (!water) return ''
    const [, , minutes, , , detail] = water
    return row('care:water', '公共饮水点', detail + ' · ' + minutes + ' 分钟', '免费', 'cup')
  }
  function choices(s: State) {
    const q = utility(s)
    const water = (s.items?.cup ? 5 : 10) + q.delay
    const gate = deps.Admission?.breakPlan(s)
    const street = deps.Waterpost?.handles(s, 'water') && !s.dockShift
    const list: Choice[] = [
      [
        'water',
        '接杯水',
        water,
        0,
        'cup',
        (street ? Hydration.gate(s, 5) : drinkGate(s, 'water')) ||
          (street ? '最多 ' : '') +
            cup +
            ' mL · ' +
            (q.tap || (s.items?.cup ? '用自己的杯子' : '借只杯子，用完洗净')),
        '咕咚几口喝完，洗净杯子扣回架上。',
      ],
      [
        'warm',
        '进' + (gate?.where || '门厅') + '暖一暖',
        35,
        gate?.fee || 0,
        'jacket',
        q.lobby || gate?.text || '挡风，缓一缓手冷',
        '掌心慢慢回暖，拉链也好捏了。',
      ],
      [
        'rest',
        '找长凳歇会儿',
        45,
        0,
        'bag',
        '暂缓困意，仍要找时间睡觉',
        '靠着椅背闭了会儿眼。还得找个能躺下的地方好好睡一觉。',
      ],
    ]
    if (canUseToilet(s)) {
      const { name, minutes, fee } = Hydration.toilet
      list.push([
        'toilet',
        name,
        minutes,
        fee,
        'pin',
        Hydration.sensation(s) || '全天开放',
        '洗过手，走出来时小腹轻松了。',
      ])
    }
    if (s.flask && reachableFlask(s)?.sips) {
      const hot = s.t - s.flask.filled < 6 * hour
      const desc =
        drinkGate(s, 'sip') ||
        deps.Metabolism.flaskWater +
          ' mL · ' +
          (hot ? '温的' : '凉了') +
          (s.flask.apple ? ' · ' + (s.flask.pulp ? (s.flask.pulp < 2 ? '淡' : '浓') : '') + '苹果水' : '') +
          ' · 剩 ' +
          s.flask.sips +
          ' 杯'
      list.unshift([
        'sip',
        '拧开保温壶',
        2,
        0,
        'cup',
        desc,
        hot ? '握住杯盖，掌心也暖和了一点。' : '壶里的水早就凉透了。',
      ])
    }
    if (gate?.open === false)
      list.splice(
        list.findIndex((item) => item[0] === 'warm'),
        1
      )
    if (s.flask && reachableFlask(s) && !s.flask.sips)
      list.push([
        'refill',
        '续满保温壶',
        8 + q.delay,
        2,
        'cup',
        q.tap || '开水炉 · 两杯',
        '热气在不锈钢壶口聚成了一滴水。',
      ])
    if (deps.Frost.canShelter(s) && deps.Benefits?.reason(s))
      list.unshift([
        'clinic',
        '去私营急诊站',
        105,
        186,
        'jacket',
        '自费 · 回暖与冻伤处置',
        '门诊费单独结算。手上多了张写着换药日期的贴纸。',
      ])
    else if (deps.Frost.canShelter(s))
      list.unshift([
        'shelter',
        '去避寒点求助',
        deps.Frost.shelterTime,
        0,
        'jacket',
        '值守员接应，避风回暖，照看冻伤',
        '值守员把椅子往里挪了挪，窗上结的冰把路灯分成好多小点。',
      ])
    if (s.meals > 0)
      list.push([
        'meal',
        '吃随车便当',
        15,
        0,
        'food',
        '车上还有 ' + s.meals + ' 份',
        '把饭盒底最后几粒米也刮干净了。',
      ])
    if (s.items?.food)
      list.push(['bread', '拆开红豆面包', 15, 0, 'food', '吃掉随身带的那一只', '最后一点豆沙粘在袋子上。'])
    if (needsAid(s) && !deps.Benefits?.reason(s)) {
      list.push([
        'aid',
        '等一份互助餐',
        60,
        0,
        'food',
        '值班台留了一只小面包',
        '面包和水领到了。分量不多，下一顿还得想办法。',
      ])
    } else {
      const bin = Number.isInteger(s.loc) && deps.Supply ? deps.Supply.quote(s, 'meals', 9) : null
      if (!bin || bin.stock)
        list.push([
          'snack',
          '买只红豆面包',
          20,
          bin?.price ?? 9,
          'food',
          '柜台留的小面包',
          '纸袋口留下一点干面包屑。',
        ])
    }
    return list
  }

  function act(s: State, cmd: string, a: string, _b: unknown, api: ExposureActions) {
    if (cmd !== 'care') return false
    if (a === 'warm' && deps.Admission) {
      const gate = deps.Admission.breakPlan(s)
      assertRule(gate.open, gate.reason)
    }
    const option = choices(s).find((item) => item[0] === a)
    assertRule(option, '现在没有这项选择。')
    const reason = drinkGate(s, a)
    assertRule(!reason, reason)
    const [, title, min, fee, , , text] = option
    assertRule(a !== 'toilet', '先到公厕门口。')
    if (a === 'warm') deps.Admission?.rest(s, title, api)
    else if (fee) api.pay(s, title, fee)
    const food = ['meal', 'bread', 'snack', 'aid'].includes(a)
    if (a === 'meal') assertRule(deps.Pantry.consume(s), '找不到可吃的便当了。')
    if (a === 'bread') delete s.items.food
    if (a === 'snack' && Number.isInteger(s.loc)) deps.Supply?.remove(s, 'meals', s.loc, 1, 'sold')
    if (food) api.eat(s, a === 'meal' ? '便当' : '红豆面包')
    const labor = s.labor
    if (labor) delete s.labor
    const warming = s.warming
    if (a === 'warm') s.warming = 'lobby'
    if (a === 'shelter' || a === 'clinic') s.warming = 'shelter'
    try {
      api.advance(s, min)
      if (s.warming) integrate(s, api, min * 60)
    } finally {
      if (warming === undefined) delete s.warming
      else s.warming = warming
      if (labor) s.labor = labor
    }
    if (s.failure) return true
    const skipWater = a === 'aid' && !!Hydration.gate(s, cup)
    if (a === 'water' || (a === 'aid' && !skipWater)) deps.Metabolism.sip(s, cup)
    if (a === 'sip') {
      assertRule(s.flask, '现在没有这项选择。')
      s.flask.sips--
      if (s.t - s.flask.filled < 6 * hour) s.chill = clamp((s.chill || 0) - 9)
      if (s.flask.apple) {
        deps.Metabolism?.ingest(s, '热苹果水', { side: true, pulp: s.flask.pulp })
        api.pleasant(s)
      } else deps.Metabolism.sip(s, deps.Metabolism.flaskWater)
    }
    if (a === 'refill') s.flask = { sips: 2, filled: s.t }
    if (a === 'shelter' || a === 'clinic') {
      deps.Frost.shelter(s)
      s.chill = 0
      if (a === 'shelter' && s.frost?.bite)
        api.note(s, '避寒点 · 冻伤', '值守员联络了巡诊队。手指还使不上劲，接下来几天尽量留在室内。')
    } else if (a === 'warm') {
      s.chill = clamp((s.chill || 0) * (0.28 + utility(s).cold * 0.15))
      if (s.thermalReserve < 0.45) api.note(s, '还没暖透', '手指能动了，后背的寒意还没退。')
    }
    if (a === 'rest') s.pauseUntil = s.t + 6 * hour
    const eased = skipWater
      ? '接过小面包。实在喝不下，水留在了值班台。'
      : a === 'warm' && s.frost?.bite
        ? '手背慢慢回暖，指尖还使不上力。'
        : a === 'warm' && utility(s).cold
          ? utility(s).lobby + '。'
          : text
    api.note(s, title, a === 'water' && s.items?.cup ? '捧着杯子，喝到杯底露出来。' : eased)
    return true
  }

  function view(s: State, { row, label, note }: Ui) {
    const alert = s.bench || s.shift ? status(s) : ''
    const buttons = choices(s).map(([id, title, min, fee, icon, detail]) =>
      row('care:' + id, title, detail + ' · ' + min + ' 分钟', '¥' + fee, icon)
    )
    const boost =
      (s.bench || s.shift) && s.p && deps.Purse && !deps.Purse.chargeable(s) && deps.Purse.digital(s) >= 300
        ? deps.Purse.boostLink(row, s)
        : ''
    const bank = (s.bench || s.shift) && s.items?.bank && deps.Purse ? deps.Purse.cellLink(row, s) : ''
    const blocked =
      deps.Benefits?.reason(s) && (deps.Frost.canShelter(s) || needsAid(s)) ? deps.Benefits.link(s, { row }) : ''
    return label('照顾自己') + blocked + (alert && note ? note(alert) : '') + boost + bank + buttons.join('')
  }

  return Object.freeze({
    integrate,
    tick,
    warning,
    weary,
    status,
    cup,
    choices,
    toiletLink,
    waterLink,
    act,
    view,
    valid,
    series,
    indicators,
  })
}
export type ExposureApi = ReturnType<typeof createExposure>
