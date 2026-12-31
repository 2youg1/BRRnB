import { H, D, clock, end } from './calendar.ts'
import { assertRule } from './rejection.ts'
import { reachableFlask } from './luggage.ts'
import type { WorldState } from './state'
type Burn = { at: number; site: 'hand' | 'body'; seen: number | null }
export type LocalHeatState = {
  at: number
  cell: number | null
  mode: number
  hand: number | null
  bottle: boolean
  filled: number | null
  liner: boolean
  body: number
  fingers: number
  warned: boolean
  wound: Burn | null
  residue: { at: number; bonus: number } | null
}
type State = WorldState & {
  localHeat?: LocalHeatState
  packUntil?: number
  physio?: { wet: number }
  recline?: boolean
  sleepStart?: number
}
type Events = { note(s: State, title: string, text: string): void }
type Actions = Events & {
  counter(s: State, title: string, fee: number): void
  advance(s: State, minutes: number): void
}
type Option = { title: string; detail: string; value: string; reason: string } & (
  { go: 'nav:checkup' } | { go: `heatkit:${string}`; fee: number; min: number }
)
type Dependencies = {
  Grocer: { channels(s: State): { id: string; reason?: string; finish: number }[] }
  Disruption: { grid(s: State): { power: number; water: number } }
  Moisture: { canCharge(s: State): boolean }
  Purse: { notes(s: State): number; chargeable(s: State): boolean }
  Clinic?: { site(s: State): unknown }
  Provisions: { has(s: State, id: string): boolean }
  Garage: { model(s: State): string }
}
const minute = 60
const patchLife = 6 * H,
  bottleLife = 4 * H,
  palmLife = 25 * minute,
  capacity = 4 * H,
  tail = 90 * minute
const alert = 54000,
  injury = 118000
const int = (n: number | null | undefined, a = 0, b = Infinity) =>
  n != null && Number.isSafeInteger(n) && n >= a && n <= b
const clip = (n: number) => Math.max(0, Math.min(1, n))
const smooth = (n: number) => {
  const x = clip(n)
  return x * x * (3 - 2 * x)
}
const blank = (at: number): LocalHeatState => ({
  at,
  cell: null,
  mode: 0,
  hand: null,
  bottle: false,
  filled: null,
  liner: false,
  body: 0,
  fingers: 0,
  warned: false,
  wound: null,
  residue: null,
})
const ensure = (s: State, at = s.t) => (s.localHeat ??= blank(at))
const cellEnd = (h?: LocalHeatState) =>
  h?.mode ? (h.hand ?? 0) + Math.min(palmLife, Math.floor((h.cell ?? 0) / h.mode)) : 0
function charge(h: LocalHeatState | undefined, at: number) {
  if (h?.cell == null) return 0
  const elapsed = h.mode ? Math.max(0, Math.min(at, cellEnd(h)) - (h.hand ?? 0)) : 0
  return h.cell - elapsed * h.mode
}
const filledUntil = (h?: LocalHeatState) => (h?.filled == null ? 0 : h.filled + bottleLife)
const active = (s: State, at = s.t) =>
  (s.packUntil ?? 0) > at || cellEnd(s.localHeat) > at || filledUntil(s.localHeat) > at
function curve(s: State, at: number, pack = s.packUntil ?? 0) {
  const h = s.localHeat
  const end = cellEnd(h)
  const water = filledUntil(h)
  const u = pack > at ? at - pack + patchLife : -1
  const b = water > at ? at - (h?.filled ?? 0) : -1
  const j = end > at ? at - (h?.hand ?? 0) : -1
  const patch = u < 0 ? 0 : smooth(u / (20 * minute)) * smooth((pack - at) / (150 * minute))
  const bottle =
    b < 0 ? 0 : smooth(b / (8 * minute)) * Math.exp(-b / (105 * minute)) * smooth((water - at) / (50 * minute))
  const palm =
    j < 0 ? 0 : clip(j / 30) * (0.72 + 0.28 * clip(charge(h, at) / (20 * minute))) * (h?.mode === 2 ? 1 : 0.65)
  let until = Infinity
  if (u >= 0) until = Math.min(until, pack)
  if (b >= 0) until = Math.min(until, water)
  if (j >= 0) until = Math.min(until, end)
  return { patch, bottle, palm, until: Number.isFinite(until) ? until : 0 }
}
function availability(s: State) {
  return s.labor || s.shift || s.bench || s.journey || s.vendor?.shift ? 0.44 : 1
}
function strength(s: State, at: number, c = curve(s, at)) {
  const hands = availability(s)
  const damp = clip((s.physio?.wet || 0) / 100)
  const transfer = (s.localHeat?.liner ? 0.82 : 1) * (1 - 0.25 * damp)
  const raw = c.patch * 3.25 + (c.bottle * 3.8 + c.palm * 2.65) * hands
  return { bonus: 4.75 * (1 - Math.exp((-transfer * raw) / 3.6)), palm: c.palm * hands * transfer }
}
const sleeping = (s: State) => s.asleep || (s.recline && Number.isFinite(s.sleepStart))
function effect(s: State, at = s.t) {
  const held = s.localHeat?.residue
  const start = s.sleepStart ?? held?.at ?? s.t
  if (!sleeping(s) || at < start) {
    const c = curve(s, at)
    return { bonus: strength(s, at, c).bonus, until: c.until }
  }
  const first = held?.at === start ? held.bonus : strength(s, start).bonus
  const elapsed = at - start
  if (!first || elapsed >= tail) return { bonus: 0, until: 0 }
  return { bonus: first * Math.exp(-elapsed / (25 * minute)) * clip(1 - elapsed / tail), until: start + tail }
}
function powerOff(h: LocalHeatState, at: number) {
  if (h.hand === null) return
  h.cell = charge(h, at)
  h.hand = null
  h.mode = 0
}
function release(s: State, h: LocalHeatState, at: number) {
  if ((s.packUntil ?? 0) > at) s.packUntil = 0
  powerOff(h, at)
  h.filled = null
}
const ends = (q: Burn) => Math.min(q.at + 8 * D, q.seen == null ? Infinity : q.seen + 3 * D)
function wound(s: State, at = s.t) {
  const q = s.localHeat?.wound
  if (!q || q.at > at || at >= ends(q)) return null
  const dressed = q.seen !== null && at >= q.seen
  const blister =
    at >= q.at + 90 * minute && (!dressed || (q.seen !== null && q.seen >= q.at + 90 * minute && at < q.seen + D))
  const region = q.site === 'hand' ? '手掌' : '腰侧'
  const note = dressed
    ? region + '的烫伤做过处理，仍有些牵扯。'
    : blister
      ? region + '起了水疱，碰到衣料就疼。'
      : region + '有一块红印，挪开热源后仍有刺痛。'
  return { dressed, blister, region, note }
}
function pain(s: State, at = s.t) {
  const v = wound(s, at)
  if (!v) return 0
  const q = s.localHeat?.wound
  if (!q) return 0
  const factor = v.dressed ? 0.55 : v.blister ? 2.2 : 1
  return factor * clip((ends(q) - at) / (36 * H))
}
function treat(s: State, api: Events) {
  const q = wound(s)
  if (!q || q.dressed || !s.localHeat?.wound) return false
  s.localHeat.wound.seen = s.t
  api.note(s, '烫伤处置', q.region + '的伤处做了检查和包扎。恢复还要一段时间。')
  return true
}
function rate(s: State, c: ReturnType<typeof curve>) {
  const h = s.localHeat
  const { patch, bottle, palm } = c
  const hands = availability(s)
  const wrap = h?.liner ? 0.38 + 0.2 * clip((s.physio?.wet || 0) / 100) : 1
  return [
    Math.round((11 * patch ** 2 + 17 * (bottle * hands) ** 2 + 5 * patch * bottle * hands) * wrap) - 3,
    Math.round(26 * (palm * hands) ** 2 * wrap) - 3,
  ]
}
function stage(s: State, h: LocalHeatState, at: number, until: number, api: Events) {
  const q = h.wound
  if (!q) return
  const onset = q.at + 90 * minute
  if (at < onset && onset <= until && q.seen == null)
    api.note(s, '红印没有退', '挪开热源后还是起了水疱，活动时有些疼。医院可以处理烫伤。')
  if (until >= ends(q)) {
    h.wound = null
    api.note(s, '伤处恢复', '动作不再牵扯，局部暖具可以重新使用。')
  }
}
function advance(s: State, elapsed: number, api: Events, protection?: ReturnType<typeof strength>) {
  if (!(elapsed > 0) || (!s.localHeat && !((s.packUntil ?? 0) > s.t - elapsed))) return
  const h = ensure(s, s.t - elapsed)
  let t = Math.max(s.t - elapsed, h.at)
  if (t >= s.t) return
  h.at = s.t
  const rest = sleeping(s) ? Math.max(t, s.sleepStart ?? t) : Infinity
  if (!sleeping(s)) h.residue = null
  while (t < s.t) {
    if (t >= rest && active(s, t)) {
      const peak = strength(s, t).bonus
      if (peak > 0) h.residue = { at: t, bonus: peak }
      release(s, h, t)
    }
    if (h.mode && cellEnd(h) <= t) powerOff(h, t)
    if (h.filled != null && filledUntil(h) <= t) h.filled = null
    let end = Math.min(s.t, rest > t ? rest : Infinity)
    let rates = [-3, -3],
      current = null
    if (active(s, t)) {
      const k = Math.floor(t / minute) * minute
      end = Math.min(
        end,
        k + minute,
        s.packUntil && s.packUntil > t ? s.packUntil : Infinity,
        cellEnd(h) > t ? cellEnd(h) : Infinity,
        filledUntil(h) > t ? filledUntil(h) : Infinity
      )
      current = curve(s, k + 30)
      rates = rate(s, current)
    }
    const [body, hand] = rates
    const crossing = (n: number, r: number) => (r > 0 ? t + Math.ceil((injury - n) / r) : Infinity)
    const a = crossing(h.body, body),
      b = crossing(h.fingers, hand)
    end = Math.min(end, a, b)
    if (protection && current) {
      const v = strength(s, t, current)
      protection.bonus += (v.bonus * (end - t)) / elapsed
      protection.palm += (v.palm * (end - t)) / elapsed
    }
    h.body = Math.max(0, h.body + body * (end - t))
    h.fingers = Math.max(0, h.fingers + hand * (end - t))
    const high = Math.max(h.body, h.fingers)
    if (high >= alert && !h.warned) {
      h.warned = true
      api.note(s, '一处暖得太久', '隔着衣服，有一块皮肤也开始发烫了。')
    } else if (high < alert / 2) h.warned = false
    stage(s, h, t, end, api)
    if (end === a || end === b) {
      h.wound = { at: end, site: a <= b ? 'body' : 'hand', seen: null }
      h.body = Math.min(injury, h.body)
      h.fingers = Math.min(injury, h.fingers)
      release(s, h, end)
      api.note(s, '暖具已收起', (wound(s, end)?.note ?? '') + '门诊可以检查伤处。')
    }
    t = end
  }
  if (h.mode && cellEnd(h) <= s.t) powerOff(h, s.t)
  if (h.filled !== null && filledUntil(h) <= s.t) h.filled = null
  if (h.residue && s.t >= h.residue.at + tail) h.residue = null
}

function relief(s: State, from = s.t) {
  const benefit = { bonus: 0, palm: 0 }
  if (!active(s, from)) return benefit
  if (from >= s.t) return strength(s, s.t)
  const h = s.localHeat
  const temp = { ...s, localHeat: h ? { ...h } : blank(from) }
  advance(temp, s.t - from, { note() {} }, benefit)
  return benefit
}
function valid(s: State) {
  if (s.heat !== undefined && !int(s.heat)) return false
  if (s.packUntil !== undefined && !int(s.packUntil, 0, s.t + patchLife)) return false
  const h = s.localHeat
  if (h === undefined) return true
  if (
    !h ||
    Array.isArray(h) ||
    typeof h !== 'object' ||
    !int(h.at, 0, s.t) ||
    typeof h.bottle !== 'boolean' ||
    typeof h.liner !== 'boolean' ||
    typeof h.warned !== 'boolean'
  )
    return false
  if (h.cell !== null && !int(h.cell, 0, capacity)) return false
  if (!int(h.mode, 0, 2) || !int(h.body, 0, injury) || !int(h.fingers, 0, injury)) return false
  if (h.mode ? !int(h.hand, 0, h.at) || h.cell === null || cellEnd(h) <= s.t : h.hand !== null) return false
  if (h.filled !== null && (!h.bottle || !int(h.filled, 0, h.at) || filledUntil(h) <= s.t)) return false
  const q = h.wound
  if (
    q !== null &&
    (!q ||
      !int(q.at, 0, h.at) ||
      !['body', 'hand'].includes(q.site) ||
      (q.seen !== null && !int(q.seen, q.at, h.at)) ||
      ends(q) <= s.t ||
      active(s))
  )
    return false
  if (!q && Math.max(h.body, h.fingers) >= injury) return false
  const r = h.residue
  if (
    r !== null &&
    (!r ||
      active(s) ||
      q ||
      !int(r.at, 0, h.at) ||
      !(r.bonus > 0 && r.bonus <= 4.75) ||
      !Number.isFinite(r.bonus) ||
      r.at + tail <= s.t)
  )
    return false
  return true
}
function patchIssue(s: State) {
  if (wound(s)) return '先让伤处恢复。'
  if ((s.packUntil ?? 0) > s.t) return '这一片还在发热。'
  if (!int(s.heat, 1)) return '没有未拆封的暖贴。'
  if (s.asleep) return '睡着后不能再拆暖贴。'
  return ''
}
function open(s: State, _api?: unknown) {
  const issue = patchIssue(s)
  assertRule(!issue, issue)
  ensure(s).residue = null
  s.heat--
  s.packUntil = s.t + patchLife
  return effect(s)
}
const cost = (h: LocalHeatState) => Math.ceil(Math.min(capacity / 2, capacity - (h.cell ?? 0)) / 600)
export function createLocalHeat(deps: Dependencies) {
  function supply(s: State) {
    const places = deps.Grocer.channels(s)
    const stores = places.filter((v) => (v.id === 'shop' || v.id === 'mart') && !v.reason)
    const grid = deps.Disruption.grid(s)
    const counter = (min: number) =>
      !stores.length
        ? '附近没有营业中的便利店或超市。'
        : stores.some((v) => v.finish === 24 || (s.t % D) + min * minute <= v.finish * H)
          ? ''
          : '打烊前来不及办完。'
    const power = grid.power < 0.5 ? '附近供电不稳。' : ''
    const dry = deps.Moisture.canCharge(s) ? '' : '接口潮着，暂时不能充电。'
    const kettle = grid.water < 0.55 ? '热水暂停供应。' : ''
    return { counter, power, dry, kettle }
  }
  function quote(s: State) {
    const h = s.localHeat ?? blank(s.t)
    const sore = wound(s)
    const load = Math.max(h.body, h.fingers)
    const awake = s.recline || s.asleep ? '起身再调整。' : ''
    const busy =
      s.cooking || s.shift || s.bench || s.labor || s.journey || s.vendor?.shift ? '先忙完手上的事。' : awake
    const issue = sore ? '伤处还没恢复。' : busy
    const rows: Option[] = []
    const add = (go: string, title: string, detail: string, min: number, fee = 0, reason = '') => {
      const value = [fee ? '¥' + fee : '', min + ' 分'].filter(Boolean).join(' · ')
      const funds =
        fee && s.l.cash < fee * 100
          ? '余额不足。'
          : fee && deps.Purse.notes(s) < fee * 100 && !deps.Purse.chargeable(s)
            ? '手机无法付款，现金不够。'
            : ''
      rows.push({
        go: `heatkit:${go}`,
        title,
        detail,
        value,
        min,
        fee,
        reason: reason || funds || (s.t + min * minute > end ? '来不及完成。' : ''),
      })
    }
    const device = active(s)
    const hasPatch = (s.packUntil ?? 0) > s.t
    const bottle = filledUntil(h) > s.t
    const hand = cellEnd(h) > s.t
    const own = h.cell !== null
    const numbers = []
    const pct = Math.round((charge(h, s.t) / capacity) * 100)
    const felt = curve(s, s.t)
    if (hasPatch)
      numbers.push(
        s.t < (s.packUntil ?? 0) - patchLife + 20 * minute
          ? '暖贴正升温'
          : felt.patch > 0.7
            ? '暖贴还热着'
            : '暖贴渐凉'
      )
    else if (s.heat) numbers.push('暖贴 ' + s.heat + ' 片')
    if (h.bottle)
      numbers.push(
        !bottle
          ? '空水袋'
          : s.t < (h.filled ?? 0) + 8 * minute
            ? '水袋外套渐暖'
            : felt.bottle > 0.45
              ? '水袋还热着'
              : '水袋渐凉'
      )
    if (own) {
      const timer = (h.cell ?? 0) >= palmLife * h.mode ? '定时 ' + clock(cellEnd(h)) : '低电量'
      numbers.push((hand ? (h.mode === 1 ? '省电档' : '强档') + ' · ' + timer + ' · ' : '暖手宝 ') + pct + '%')
    }
    if (h.liner && numbers.length) numbers.push('已加隔层')
    let notice = ''
    if (sore) notice = sore.note + (sore.dressed ? '' : '担心是烫伤，可以去门诊检查。')
    else if (load >= alert) notice = device ? '隔着衣物，皮肤也有些发烫。' : '拿开暖具，原来那一块皮肤还热着。'
    else if (hasPatch && bottle) notice = '腰侧两处暖意叠在一起。护套上写着“当心低温烫伤”。'
    else if (hand && h.mode === 2) notice = '强档的指示灯亮着。护套上写着“当心低温烫伤”。'
    if (sore && !sore.dressed)
      rows.push({
        go: 'nav:checkup',
        title: '找门诊',
        detail: '创面可以单独处理，无需先做化验。',
        reason: '',
        value: deps.Clinic?.site(s) ? '办理' : '地址',
      })
    if (device) add('stop:all', '收起全部暖具', '先离开热源。已拆暖贴不能再用。', 1, 0, awake)
    if (!sore && (s.heat || h.bottle || own || device))
      add(
        h.liner ? 'liner:off' : 'liner:on',
        h.liner ? '收起额外隔层' : '加一层干布',
        h.liner ? '仍保留衣物或护套。' : '暖意柔和些，减少同一处积热。',
        2,
        0,
        busy
      )
    if (hasPatch) {
      if (hand || bottle) add('stop:patch', '取下暖贴', '不用等到发热结束。', 1, 0, awake)
    } else if (s.heat) add('patch:wear', '拆一片暖贴', '贴在衣物外，慢慢发热。入睡前取下。', 1, 0, issue)
    const site = supply(s)
    if (h.bottle) {
      if (bottle) {
        if (hand || hasPatch) add('stop:bottle', '收好热水袋', '倒空后再装。', 1, 0, awake)
      } else {
        if (s.flask && reachableFlask(s) && deps.Provisions.has(s, 'd10')) {
          const unable = s.flask.apple
            ? '壶里是苹果水。'
            : s.flask.sips < 2
              ? '还缺一壶热水。'
              : s.t + 4 * minute - s.flask.filled >= 6 * H
                ? '壶里只剩一点温乎气。'
                : ''
          add('fill:flask', '用壶里的热水', '用去两杯，套好外袋。', 4, 0, issue || unable)
        }
        add(
          'fill:shop',
          '柜台装热水',
          '套好外袋，入睡前收起。',
          6,
          2,
          issue || site.counter(6) || site.power || site.kettle
        )
      }
    } else add('buy:bottle', '买带套热水袋', '可重复装水，热度随时间下降。', 4, 22, busy || site.counter(4))
    if (own) {
      if (hand) {
        if (hasPatch || bottle) add('stop:palm', '关掉暖手宝', '余电下次还能用。', 1, 0, awake)
      } else {
        const low = charge(h, s.t)
        for (const [key, mode, name] of [
          ['eco', 1, '省电档'],
          ['high', 2, '强档'],
        ] as const) {
          const left = Math.min(25, Math.floor(low / (minute * mode)))
          add(
            'palm:' + key,
            '暖手宝 · ' + name,
            left ? '隔着护套使用，约 ' + left + ' 分钟后自动关。' : '电量不足。',
            1,
            0,
            issue || (left ? '' : '先去充电。')
          )
        }
        const room = capacity - low
        if (room > 0) {
          const min = Math.min(60, Math.ceil(room / 120))
          add(
            'power:shop',
            '柜台补电',
            '最多补进一半电量。',
            min,
            2,
            busy || site.counter(min) || site.power || site.dry
          )
          if (deps.Provisions.has(s, 'd17') && deps.Garage.model(s) !== 'none') {
            const units = cost(h)
            add(
              'power:cell',
              '储能箱补电',
              '用掉 ' + units + ' 格，最多补进一半电量。',
              min,
              0,
              busy || site.dry || (!int(s.provisions?.cells, units, 360) ? '储能箱余电不足。' : '')
            )
          }
        }
      }
    } else add('buy:palm', '买充电暖手宝', '附护套，电量五成，使用时自动计时。', 4, 68, busy || site.counter(4))
    const label = numbers.join(' · ') || '便利店和超市有局部暖具'
    return { label, notice, level: sore ? 2 : notice ? 1 : 0, actions: rows }
  }
  function options(s: State) {
    const q = quote(s)
    return {
      ...q,
      actions: q.actions.map(({ go, title, detail, value, reason }) => ({ go, title, detail, value, reason })),
    }
  }
  function act(s: State, a: string, b: string, api: Actions) {
    assertRule(typeof a === 'string' && typeof b === 'string', '这件暖具用不了。')
    const action = quote(s).actions.find((v) => v.go === 'heatkit:' + a + ':' + b)
    assertRule(action && action.go !== 'nav:checkup' && !action.reason, action?.reason || '现在不能这样用。')
    if (action.fee) api.counter(s, action.title, action.fee)
    const h = ensure(s)
    if (a === 'stop') {
      if (b === 'all') release(s, h, s.t)
      if (b === 'patch') s.packUntil = 0
      if (b === 'palm') powerOff(h, s.t)
      if (b === 'bottle') h.filled = null
    }
    if (a === 'liner') h.liner = b === 'on'
    if (a === 'patch') open(s, api)
    if (a === 'fill' && b === 'flask' && s.flask) s.flask.sips -= 2
    if (a === 'power' && b === 'cell' && s.provisions) s.provisions.cells -= cost(h)
    if (a === 'palm') {
      h.hand = s.t
      h.mode = b === 'eco' ? 1 : 2
    }
    api.advance(s, action.min)
    if (s.failure) return true
    if (a === 'buy' && b === 'bottle') h.bottle = true
    if (a === 'buy' && b === 'palm') h.cell = capacity / 2
    if (a === 'fill') {
      if (wound(s)) {
        api.note(s, '热水袋已收起', '伤处还没恢复，装好的水倒掉了。')
        return true
      }
      h.filled = s.t
    }
    if (a === 'power') h.cell = Math.min(capacity, (h.cell ?? 0) + capacity / 2)
    api.note(s, action.title, action.detail)
    return true
  }
  function guidance(s: State, q = '') {
    const v = wound(s)
    if (v)
      return (
        v.note +
        (v.dressed ? '恢复时暖具先收起来。' : '低温烫伤有时会晚些显出来。松岭、白塔和新湾门诊能单独处理伤处。')
      )
    if (/烫伤|起泡|水疱|烫红/.test(q))
      return '同一处持续受热，隔着衣物也可能烫伤。先移开热源，疑似受伤可让门诊检查。'
    const label = quote(s).label
    const detail = /热水袋/.test(q)
      ? '带套热水袋可在便利店、超市买，柜台能装水。壶里要有两杯还热的清水。'
      : /暖手宝/.test(q)
        ? '暖手宝会定时关，强档费电。柜台和独立储能箱能补电，接口潮了得先等干。'
        : '暖贴慢慢发热，包装标称约六小时。多件叠着用，同一处反而容易烫伤。'
    return label + '。' + detail + '睡前收起暖具，躺下只有一阵余温。'
  }
  return Object.freeze({
    effect,
    relief,
    patchIssue,
    open,
    advance,
    valid,
    options,
    act,
    wound,
    treat,
    pain,
    guidance,
  })
}
export type LocalHeatApi = ReturnType<typeof createLocalHeat>
