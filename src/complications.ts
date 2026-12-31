import { H, D } from './calendar.ts'
import { Hydration, type HydrationState } from './hydration.ts'
import type { WorldState } from './state'
import type { PhysiologyState } from './physiology'
import type { FrostState } from './frost'
import type { MetabolismState } from './metabolism'
import type { WorkloadState } from './workload'
import type { ConditioningApi } from './conditioning'
import type { LocalHeatApi } from './local-heat'
type State = WorldState & {
  complications?: ComplicationsState
  hydration?: HydrationState
  physio?: PhysiologyState
  workload?: WorkloadState
  metabolism?: MetabolismState
  frost?: FrostState
  warming?: boolean
  reading?: boolean
  freezing?: boolean
  sleepQuality?: number
  thirst?: number
}
type Events = { note?(s: State, title: string, text: string): void }
type Dependencies = {
  Conditioning: Pick<ConditioningApi, 'deterioration' | 'symptoms' | 'spans'>
  LocalHeat?: Pick<LocalHeatApi, 'wound'>
}
type Ui = { row: (cmd: string, title: string, text: string, value: string, icon: string) => string }
export type ComplicationsState = {
  at: number
  first: number
  risk: number
  alarm: number
  visit: number
  noted: number
}
const names = ['', '老是缓不过来', '歇完仍然发虚', '走几步就得停下', '快要撑不住了']
const grade = (n: number) => (n >= 72 ? 4 : n >= 47 ? 3 : n >= 29 ? 2 : n >= 14 ? 1 : 0)
const level = (s: State) => grade(s.complications?.risk || 0)
const helping = new WeakSet<State>()
const begin = (s: State, a: string) => {
  if (
    ['meal', 'snack', 'aid', 'bread', 'clinic', 'shelter', 'warm'].includes(a) ||
    ((s.thirst ?? 0) >= 60 && ['water', 'sip'].includes(a))
  )
    helping.add(s)
}
const age = (s: State, t: number) => Math.max(0, (s.t - (t ?? s.t)) / H)
const weak = (s: State) => Math.max(s.workload?.back || 0, s.workload?.hand || 0)
const sick = (s: State) =>
  s.schedule?.some(
    (e) => e.type === 'spill' && !(e.variant ?? 0) && e.at <= s.t && s.t < e.until && !s.cleared?.includes(e.key)
  )
export function createComplications(deps: Dependencies) {
  function factors(s: State) {
    const f = s.frost,
      p = s.metabolism
    const hungry = (s.empty || 0) >= 6 || age(s, s.lastMeal) >= 15 || (!!p && p.bank < 200 && p.kcalTrend < 1380)
    const thirsty = (s.thirst || 0) >= 65 || Hydration.strain(s) > 0.72
    const cold = (f?.load ?? 0) >= 22 || (s.chill ?? 0) >= 52 || (s.thermalReserve ?? 1) < 0.38
    const tired = (s.physio?.debt ?? 0) >= 35 || age(s, s.lastRest) >= 21
    const sore = weak(s) >= 44
    const wound = deps.LocalHeat?.wound(s)
    const burn = !!wound?.blister && !wound.dressed
    const skin = (!!f && f.bite > 0 && !f.seen) || (f?.pernio ?? 0) >= 38 || burn
    const ill = !!sick(s) || (!!p && p.crampAt <= s.t && s.t < p.crampEnd)
    const burden = sore || skin || ill
    const active = +!!(hungry || thirsty) + Number(cold) + Number(tired) + Number(burden)
    return { hungry, thirsty, cold, tired, sore, skin, burn, ill, burden, active }
  }
  const indoor = (s: State) => s.warming || s.inside || s.reading || s.labor === 'inside'
  const exposed = (s: State) => !s.asleep && !indoor(s) && !helping.has(s)
  const danger = (s: State, r: ReturnType<typeof factors>) => r.active === 4 && exposed(s)
  const careTime = (p: ComplicationsState) => (p.visit >= 0 ? p.visit + D : 0)
  function episode(s: State) {
    return { at: s.t, first: -1, risk: 0, alarm: -1, visit: -1, noted: 0 }
  }
  function ease(s: State, p: ComplicationsState, n: number) {
    p.risk = Math.max(0, p.risk - n)
    if (p.risk < 72) p.alarm = -1
    if (p.risk < 10) {
      p.first = -1
      p.noted = 0
    } else if (p.risk < 38) p.noted = Math.min(p.noted, 2)
    else if (p.risk < 60) p.noted = Math.min(p.noted, 3)
    if (p.risk === 0 && careTime(p) <= s.t) delete s.complications
  }
  function message(s: State, r: ReturnType<typeof factors>) {
    if (deps.Conditioning.deterioration(s) > 0) {
      const why = deps.Conditioning.symptoms(s)[0] || '歇了好几天，还是哪儿都使不上劲。'
      return why + (level(s) >= 3 ? '连走到门口都难。该去门诊看看了。' : '')
    }
    const needs = [
      r.thirsty && ((s.thirst || 0) >= 65 ? '嘴里发干' : '喝了水还是发乏'),
      r.hungry && (age(s, s.lastMeal) >= 15 ? '肚子空落落的' : '走路没劲'),
      r.cold && '身上发冷',
      r.skin && (r.burn ? '水疱蹭着疼' : '手上带伤'),
      r.ill && (sick(s) ? '嗓子发紧' : '肚子不舒服'),
      r.sore && '干活时腰手发酸',
      r.tired && '没睡够',
    ].filter(Boolean)
    const today = needs.length ? needs.join('、') + '。' : '这阵子总算松动了一点。'
    return today + (level(s) >= 3 ? '站着也得找地方扶一把。' : '')
  }
  function tick(s: State, api: Events = {}) {
    if (s.mode !== 'city' || s.failure || s.t % H || (s.complications?.at ?? -1) >= s.t) return
    const r = factors(s)
    const overlap = danger(s, r)
    const strained = exposed(s) && r.burden && r.active >= 3
    const decline = deps.Conditioning.deterioration(s)
    const chronic = decline > 0
    if (!strained && !s.complications && !chronic) return
    const p = (s.complications ??= episode(s))
    p.at = s.t
    if (overlap) {
      if (p.first < 0) p.first = s.t
      const pressure =
        Number(r.hungry && r.thirsty) +
        Number(r.skin || r.ill) +
        Number(!!s.labor) +
        Number((s.physio?.debt ?? 0) >= 65)
      p.risk = Math.min(100, p.risk + 1.55 + 0.23 * pressure)
    } else if (chronic) {
      if (p.first < 0) p.first = s.t
      p.risk = Math.min(100, p.risk + decline * (strained ? 1.42 : 1))
    } else if (strained && p.risk <= 28) {
      p.risk = Math.min(28, p.risk + 0.57)
    } else {
      const sleep = s.asleep && !s.freezing ? (s.physio?.sleep?.at(-1) ?? s.sleepQuality ?? 1) : 0
      const fed = !r.hungry && !r.thirsty
      const warm = !r.cold || !!indoor(s)
      const help = p.visit >= 0 && s.t - p.visit <= 12 * H
      const base = strained
        ? 0.1
        : 0.23 + 0.55 * Number(fed) + 0.34 * Number(warm) + 0.33 * Number(!s.labor) + 1.55 * sleep
      ease(s, p, base * (help ? 1.35 : 1))
    }
    const rank = grade(p.risk)
    if (rank === 4 && p.alarm < 0) p.alarm = s.t
    if (rank > p.noted) {
      p.noted = rank
      api.note?.(s, names[rank], message(s, r))
    }
    if (
      (!overlap && !chronic) ||
      p.risk < 100 ||
      p.first < 0 ||
      s.t - p.first < 2 * D ||
      p.alarm < 0 ||
      s.t - p.alarm < 12 * H
    )
      return
    if (chronic && !overlap) {
      const a = deps.Conditioning.spans(s)
      const why =
        a.dry > 0.55 && Hydration.strain(s) > 0.7
          ? '杯子里一滴水也没有。'
          : a.fresh > 0.44
            ? '又一次漱完口，杯沿留着一道暗红。'
            : '两条腿越来越使不上力。'
      s.failure = why + '享平想扶着门框站起来。这回，手先松开了。'
      s.ending = 'health'
      api.note?.(s, '病倒', s.failure)
      return
    }
    const strain = r.burn
      ? '烫伤的地方一直没好'
      : r.skin
        ? '手上的伤一直没缓过来'
        : r.ill
          ? '带着病又熬了一阵'
          : '腰手的酸痛总没能歇过来'
    const food = r.hungry && r.thirsty ? '吃喝跟不上' : r.hungry ? '饭没吃够' : '一直顾不上喝水'
    s.failure = strain + '。连日受寒、缺觉，' + food + '。享平在街边坐下，没能再站起来。'
    s.ending = 'health'
    api.note?.(s, '病伤交叠', s.failure)
  }
  function attended(s: State, a: string, api: Events = {}) {
    helping.delete(s)
    const p = s.complications
    if (!p || s.failure || !p.risk) return
    if (a === 'rest') {
      if (!danger(s, factors(s)) && !deps.Conditioning.deterioration(s)) ease(s, p, 1.1)
      return
    }
    if (a !== 'clinic' && a !== 'shelter') return
    const rank = level(s)
    ease(s, p, a === 'clinic' ? 29 : 16)
    if (rank >= 2) api.note?.(s, '有人接手', '缓过来一阵。欠下的饭和觉，还得慢慢补。')
  }
  function treat(s: State, api: Events) {
    const p = s.complications
    if (!p || !p.risk || s.failure || careTime(p) > s.t) return
    p.visit = s.t
    const rank = level(s)
    ease(s, p, 22)
    if (rank >= 2) api?.note?.(s, '门诊留条', '腿脚缓过来一点。昨晚写的采购单还在衣兜里。')
  }
  function alert(s: State) {
    const rank = level(s)
    if (!rank || !s.complications) return ''
    if (deps.Conditioning.deterioration(s) > 0)
      return names[rank] + (rank >= 3 ? '，门诊的地址记在哪儿来着？' : '。')
    return names[rank] + (rank >= 3 ? '，得找人帮忙了。' : '。')
  }
  function observe(s: State) {
    const rank = level(s)
    if (!rank) return []
    return [
      {
        name: '病伤恢复',
        level: rank,
        reading: names[rank],
        detail: message(s, factors(s)),
        history: [],
      },
    ]
  }
  function panel(s: State, { row }: Ui) {
    const rank = level(s)
    if (!rank || !s.complications) return ''
    const slip = row(
      'nav:checkup',
      '门诊与化验',
      careTime(s.complications) > s.t ? '刚拿过一份护理单' : '翻看门诊单和地址',
      '',
      'list'
    )
    return (
      '<section class="cp-slip' +
      (rank >= 3 ? ' cp-urgent' : '') +
      '"><h3>' +
      names[rank] +
      '</h3><p>' +
      message(s, factors(s)) +
      '</p>' +
      slip +
      '</section>'
    )
  }
  function valid(s: State) {
    const p = s.complications
    if (p === undefined) return true
    if (!p || typeof p !== 'object' || Array.isArray(p)) return false
    const stamp = (v: number, hour = false) =>
      Number.isSafeInteger(v) && v >= 0 && v <= s.t && (!hour || v % H === 0)
    return (
      stamp(p.at, true) &&
      Number.isFinite(p.risk) &&
      p.risk >= 0 &&
      p.risk <= 100 &&
      Number.isInteger(p.noted) &&
      p.noted >= grade(p.risk) &&
      p.noted <= 4 &&
      (p.risk <= 28 || p.first >= 0) &&
      (p.first === -1 || (stamp(p.first, true) && p.first <= p.at)) &&
      (p.visit === -1 || stamp(p.visit)) &&
      (p.alarm === -1 || (p.first >= 0 && stamp(p.alarm, true) && p.alarm >= p.first && p.alarm <= p.at)) &&
      (p.risk < 72 || p.alarm >= 0)
    )
  }
  return Object.freeze({
    tick,
    valid,
    alert,
    observe,
    panel,
    begin,
    treat,
    attended,
    factors,
  })
}
export type ComplicationsApi = ReturnType<typeof createComplications>
