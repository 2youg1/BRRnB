import { D } from './calendar.ts'
import type { MetabolismState } from './metabolism'
import type { Nutrients } from './nutrition'

const clip = (x: number) => Math.min(1, Math.max(0, x))
const initial = (at: number) => ({
  since: at,
  potassium: 3000,
  iron: 10,
  reserve: 110,
  heme: 0,
  nonHeme: 0,
  vitamin: 0,
  fatigue: 0,
  sodiumNotice: false,
  potassiumNotice: false,
  ironNotice: false,
  tiredNotice: false,
})
export type MineralState = ReturnType<typeof initial>
const ensure = (p: MetabolismState) => (p.minerals ??= initial(p.at))
const potassium = (p: MetabolismState) => p.minerals?.potassium ?? 3000
const iron = (p: MetabolismState) => p.minerals?.iron ?? 10
const fatigue = (p: MetabolismState) => p.minerals?.fatigue ?? 0
const lowK = (p: MetabolismState) => clip((2800 - potassium(p)) / 1750)
const lowIron = (p: MetabolismState) => clip((8 - iron(p)) / 5)
function ingest(p: MetabolismState, n: Nutrients) {
  const m = ensure(p)
  m.potassium += n.potassium / 4
  m.iron += n.iron / 4
  m.heme += n.heme
  m.nonHeme += n.iron - n.heme
  m.vitamin += n.vitamin
}
function advance(p: MetabolismState, h: number) {
  const m = ensure(p)
  const fade = Math.exp(-h / 96)
  m.potassium *= fade
  m.iron *= fade
  const portion = -Math.expm1(-h / 2)
  const uptake = 0.08 + 0.07 * clip(m.vitamin / 40) + 0.05 * clip((110 - m.reserve) / 75)
  const absorbed = portion * (0.25 * m.heme + uptake * m.nonHeme)
  m.heme *= 1 - portion
  m.nonHeme *= 1 - portion
  m.vitamin *= Math.exp(-h / 1.25)
  m.reserve = Math.max(0, Math.min(180, m.reserve + absorbed - h / 24))
  const target = clip((65 - m.reserve) / 40)
  m.fatigue += (target - m.fatigue) * -Math.expm1(-h / (target > m.fatigue ? 168 : 240))
}
function notice(p: MetabolismState, t: number) {
  const m = p.minerals
  if (!m || t - m.since < 4 * D) return
  if (!m.tiredNotice && m.fatigue > 0.32) {
    m.tiredNotice = true
    return ['楼梯转角', '才走了半层就想靠着扶手歇一会儿。最近总这么累，找个时间去门诊问问。']
  }
  if (m.tiredNotice && m.fatigue < 0.1 && m.reserve > 65) {
    m.tiredNotice = false
    return ['旧楼梯', '拎着同一只袋子上来，走到转角才发觉，这阵子没再停下歇脚。']
  }
  if (!m.ironNotice && t - m.since >= 14 * D && m.iron < 5 && m.reserve < 101) {
    m.ironNotice = true
    return ['翻过两周餐单', '手指在这两周的餐单上停了一会儿。下顿想换个吃法，煮块老豆腐，配半只脆甜椒。']
  }
  if (m.ironNotice && m.iron > 9 && m.reserve > 103) m.ironNotice = false
  if (!m.sodiumNotice && p.salt > 4150) {
    m.sodiumNotice = true
    return ['杯底', '这几天吃得咸，没走几步又想拧开水壶。下回那碗面，汤底留一点。']
  }
  if (p.salt < 2700) m.sodiumNotice = false
  if (!m.potassiumNotice && m.potassium < 1650 && p.kcalTrend > 1250) {
    m.potassiumNotice = true
    return ['菜摊前', '想起菜摊前那股热乎乎的甜味。下回想买根蒸红薯，再揣根香蕉路上吃。']
  }
  if (m.potassium > 2550) m.potassiumNotice = false
}
const limits = {
  potassium: 1000000,
  iron: 10000,
  reserve: 180,
  heme: 10000,
  nonHeme: 10000,
  vitamin: 100000,
  fatigue: 1,
}
function valid(m: MineralState | undefined, at: number) {
  if (m === undefined) return true
  if (!m || !Number.isSafeInteger(m.since) || m.since < 0 || m.since > at) return false
  return (
    [m.ironNotice, m.sodiumNotice, m.potassiumNotice, m.tiredNotice].every((x) => typeof x === 'boolean') &&
    (Object.keys(limits) as (keyof typeof limits)[]).every(
      (k) => Number.isFinite(m[k]) && m[k] >= 0 && m[k] <= limits[k]
    )
  )
}
export const Minerals = Object.freeze({ ingest, advance, notice, potassium, iron, lowK, lowIron, fatigue, valid })
