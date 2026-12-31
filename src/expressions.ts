import { H, minute, type OpeningScene } from './calendar.ts'
import { issues } from './incidents.ts'
import type { WorldState as State } from './state'
import type { FrostApi } from './frost'
import type { PhysiologyApi } from './physiology'
type Dependencies = {
  Frost: Pick<FrostApi, 'sensation'>
  Physiology: Pick<PhysiologyApi, 'tired'>
  W: { power(s: State): { percent: number }; weather(s: State): { sky: string } }
}
const looks = [
  '平静',
  '侧目',
  '迟疑',
  '抬头',
  '错愕',
  '抿嘴',
  '皱眉',
  '咬牙',
  '垂眼',
  '闭目',
  '难受',
  '哈欠',
  '呼气',
  '微笑',
  '释然',
  '笑出声',
]
const wardrobes = {
  office: '工位',
  street: '街头',
  frost: '结霜',
  ill: '病中',
  blue: '低落',
  wet: '淋湿',
  work: '出工',
  nose: '鼻塞',
  night: '刚醒',
}
type Wardrobe = keyof typeof wardrobes
type Portrait = { wardrobe: Wardrobe; look: number }
const opening: Partial<Record<OpeningScene, number>> = {
  morning: 14,
  commute: 0,
  meeting: 1,
  agenda: 3,
  roster: 6,
  result: 4,
  kick: 7,
  return: 8,
  door: 2,
  locked: 5,
  call: 7,
}
const packing: Record<string, number> = {
  bag: 1,
  tool: 6,
  cup: 13,
  gloves: 8,
  food: 5,
  jacket: 2,
  scarf: 14,
  liner: 6,
  cloth: 15,
  mesh: 5,
  meals: 3,
  heat: 1,
  pouch: 8,
  bank: 2,
  coin: 13,
  slip: 5,
  curtain: 14,
  book: 3,
  towel: 1,
  flask: 4,
}
export function createExpressions(deps: Dependencies) {
  function portrait(s: State): Portrait {
    if (s.prologue)
      return {
        look: opening[s.prologue] ?? 0,
        wardrobe: ['morning', 'agenda', 'roster', 'meeting', 'result'].includes(s.prologue ?? '')
          ? 'office'
          : 'street',
      }
    if (s.mode === 'office') return { look: packing[Object.keys(s.items).at(-1) ?? ''] ?? 0, wardrobe: 'office' }
    const cold = deps.Frost.sensation(s)
    const p = s.metabolism
    const events = issues(s)
    const sick = events.some((r) => r.type === 'spill' && !r.variant)
    const night = s.nights > 0 && s.t - s.lastRest < 1800
    const work = !!(s.bench || s.shift || s.labor || s.vendor?.shift)
    const nose = (s.rhinitis?.burden ?? 0) >= 32
    const wardrobe: Wardrobe =
      cold >= 3 || (s.chill ?? 0) >= 65
        ? 'frost'
        : sick
          ? 'ill'
          : nose
            ? 'nose'
            : (s.physio?.wet ?? 0) >= 35
              ? 'wet'
              : s.blue >= 6 || (s.physio?.debt ?? 0) >= 70
                ? 'blue'
                : work
                  ? 'work'
                  : night
                    ? 'night'
                    : 'street'
    const choose = (look: number) => ({ wardrobe, look })
    if ((p && s.t >= p.crampAt && s.t < p.crampEnd) || cold >= 4 || (s.rhinitis?.burden ?? 0) >= 73)
      return choose(10)
    if (wardrobe === 'frost') return choose(cold === 3 ? 7 : 12)
    if (sick) return choose(s.t % 7200 < 3600 ? 9 : 8)
    if (nose) return choose([2, 9, 12][Math.floor(s.t / 1800) % 3])
    if ((p?.spice || 0) > 0.55 || (s.thirst ?? 0) >= 68) return choose(12)
    if (s.t - s.lastMeal >= 20 * H || (s.thirst ?? 0) >= 57) return choose(5)
    if (s.t - s.lastRest >= 20 * H || s.rest < 0 || deps.Physiology.tired(s)) return choose(11)
    if (wardrobe === 'blue') return choose(s.t % 7200 < 3600 ? 8 : 6)
    if (wardrobe === 'wet') return choose(cold > 1 ? 7 : 2)
    if (night) return choose(s.rest > 0 ? 14 : 11)
    if (work) return choose(s.bench?.misses ? 6 : s.bench?.step || s.vendor?.shift?.picks.length ? 5 : 0)
    if (s.journey) return choose(s.journey.bus ? 1 : 2)
    if (s.t - s.brightAt < 90 * 60) return choose(s.relax > 27 ? 15 : 13)
    if ((p?.spiceHeat ?? 0) > 0.32 || (s.warmUntil > s.t && cold < 2)) return choose(14)
    if (s.history.at(-1)?.at === s.t && events.some((v) => v.at > s.t - H)) return choose(4)
    if (s.t - s.lastMeal >= 13 * H || s.strain > 50 || cold >= 2) return choose(6)
    if (s.t - s.brightAt < 4 * H) return choose(13)
    if (deps.W.power(s).percent < 7) return choose(2)
    if (s.loaded || s.job) return choose(1)
    if (deps.W.weather(s).sky.includes('雪')) return choose(3)
    return choose([0, 1, 3, 0, 2, 0][Math.floor(s.t / (H * 3)) % 6])
  }
  function photo(s: State, id?: number, override?: Wardrobe) {
    const state = portrait(s)
    const role = override && Object.hasOwn(wardrobes, override) ? override : state.wardrobe
    const look = id !== undefined && Number.isInteger(id) && looks[id] ? id : state.look
    const z = s.loc
    const street = 'streets' + Math.floor(z / 4)
    const place =
      role === 'office'
        ? s.prologue === 'morning'
          ? 'morning'
          : s.prologue
            ? 'meeting'
            : 'office'
        : ['locked', 'door', 'call', 'reply'].includes(s.prologue ?? '')
          ? 'home'
          : street
    const pos = place === street ? (z % 2 ? '88%' : '12%') + ' ' + (z % 4 >= 2 ? '88%' : '12%') : '50% 45%'
    const hour = minute(s) / 60
    const time = hour < 6 || hour >= 19 ? 'night' : hour >= 16 || hour < 8 ? 'dusk' : 'day'
    const style =
      '--px:' +
      ((look % 4) * 100) / 3 +
      '%;--py:' +
      (Math.floor(look / 4) * 100) / 3 +
      '%;--xp-bg:url(art/' +
      place +
      '.png);--xp-pos:' +
      pos +
      ';--xp-size:' +
      (place === street ? 'auto 230%' : 'cover')
    return (
      '<i class="xp xp-' +
      role +
      ' xp-at-' +
      time +
      '" role="img" aria-label="享平 · ' +
      wardrobes[role] +
      ' · ' +
      looks[look] +
      '" data-look="' +
      look +
      '" style="' +
      style +
      '"><i class="xp-figure"></i></i>'
    )
  }
  return Object.freeze({ looks, wardrobes, portrait, photo })
}
