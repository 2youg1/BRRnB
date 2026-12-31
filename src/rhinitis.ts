import { H, D, when, clock, hm, date, end } from './calendar.ts'
import { assertRule as assert } from './rejection.ts'
import type { WorldState, SeedApi } from './state'
import { Hydration, type HydrationState } from './hydration.ts'
import type { Weather } from './climate'
type State = WorldState & {
  rhinitis?: RhinitisState
  noseNote?: boolean
  hydration?: HydrationState
  parked?: boolean
  lodging?: string
  freezing?: boolean
  outfit?: { until?: Record<string, number> }
  metabolism?: { salt: number; protein: number; spice: number }
}
type Patient = State & { rhinitis: RhinitisState }
type Memory = { choice: 'wind' | 'wake' | 'ticket'; loc: number; at: number; value: number }
export type RhinitisState = ReturnType<typeof initial> & { memory?: Memory }
type Events = { note: (s: State, title: string, text: string) => void }
type Hour = Events & { weather(s: State): Weather }
type Actions = Events & { advance: (s: State, minutes: number) => void }
type Site = {
  loc: number
  name: string
  noseMin: number
  nose: number
  public: boolean
  open: number
  close: number
  noseIssue?: string
}
type Ui = {
  row: (cmd: string, name: string, value: string, price: string, icon: string) => string
  note: (text: string) => string
  label: (text: string) => string
  line: (name: string, value: string) => string
  fee(amount: number): string
}
type Dependencies = {
  seedAt: SeedApi['at']
  weather(s: State): Weather
  read(s: State, id: string): boolean
  indoors(s: State): string | undefined
  site(s: State, z: number): Site | null
  sites(s: State): Site[]
  visit(s: State, kind: 'nose', api: Actions): void
  reason(s: State): string
  photo(s: State, face: number | undefined, kind: 'nose'): string
  zone(z: number): string
  icon(id: string): string
}
const limit = (n: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n))
function initial(s: { noseNote?: boolean }, time: number, legacy: boolean) {
  return {
    at: time,
    scene: legacy ? 0 : 1,
    burden: legacy ? 14 : 37,
    consult: 0,
    plan: 0,
    learned: !!s.noseNote,
    visits: 0,
    since: time,
    notice: 0,
    record: [] as number[],
  }
}
export function createRhinitis(deps: Dependencies) {
  const onset = (s: State) => (6 + (deps.seedAt(s.seed, 91201, 'health.rhinitis') % 2)) * D + 6 * H
  const books = ['r01', 'r02', 'r03', 'r04', 'r05', 'r06']
  const known = (s: State) => s.rhinitis?.learned || s.noseNote || books.some((id) => deps.read(s, id))
  const strain = (s: State) => limit(((s.rhinitis?.burden || 0) - 21) / 62)
  const sleep = (s: State) => 1 - 0.2 * strain(s) ** 1.5
  const drag = (s: State) => Math.round(3 * strain(s) ** 1.8) * 5
  const pending = (s: State) =>
    s?.mode === 'city' &&
    !!s.rhinitis?.scene &&
    !s.vendor?.shift &&
    !s.journey &&
    !s.cooking &&
    !deps.indoors(s) &&
    !s.bench &&
    !s.shift &&
    !s.loaded &&
    !s.asleep
  const symptom = (p: RhinitisState) =>
    p.burden >= 70
      ? '鼻子堵得睡不安稳'
      : p.burden >= 51
        ? '透气费劲，夜里常醒'
        : p.burden >= 33
          ? '鼻尖发痒，时不时打喷嚏'
          : p.burden >= 20
            ? '有一点鼻塞'
            : '呼吸顺畅'
  const managed = (s: State, p = s.rhinitis) =>
    (p?.consult ?? 0) > s.t ? 'clinic' : (p?.plan ?? 0) > s.t ? 'plan' : ''
  function observe(s: State) {
    const p = s.rhinitis
    if (!p) return []
    const stage = managed(s)
    const suffix =
      stage === 'clinic'
        ? '上次复诊的安排到 ' + when(p.consult) + '。'
        : stage
          ? '避风、避尘的排班用到 ' + when(p.plan) + '。'
          : '冷风和灰尘容易让鼻子难受。'
    return [
      {
        name: '慢性鼻炎',
        level: p.burden < 20 ? 0 : p.burden < 33 ? 1 : p.burden < 51 ? 2 : p.burden < 70 ? 3 : 4,
        reading: symptom(p),
        score: p.burden,
        detail: symptom(p) + '。' + suffix,
        history: p.record.map((n) => Math.round(n)),
      },
    ]
  }
  function triggers(s: State, weather: Weather) {
    const cabin =
      s.labor === 'drive' ||
      s.parked ||
      (s.asleep && s.lodging !== 'hotel' && !['berth', 'quilt', 'refuge'].includes(s.lodging ?? ''))
    const inside = !!(s.inside || s.warming || s.labor === 'inside' || (s.asleep && !cabin))
    const outside = s.labor === 'outside' && !inside
    const dust = outside && [0, 5, 6, 13, 17, 18, 22].includes(s.loc)
    const air = limit((3 - weather.feel) / 34)
    const shelter = inside ? 0.075 : cabin ? (s.freezing ? 0.64 : 0.25) : outside ? 1 : 0.49
    const wind = limit(weather.gust / 17)
    const scarf = s.items.scarf || (s.outfit?.until?.d52 || 0) > s.t
    const exposure = shelter * (0.69 * air + 0.31 * wind) * (scarf ? 0.81 : 1)
    const fumes = (cabin && s.odor > 0 ? 0.16 : 0) + (dust ? 0.17 : 0)
    const spice = limit(s.metabolism?.spice || 0) * 0.24
    return { stress: limit(exposure + fumes + spice), wind, dust, cabin, fumes, spice, inside }
  }
  function tick(s: State, api: Hour) {
    if (s.mode !== 'city') return
    const time = onset(s)
    if (s.t < time) return
    if (!s.rhinitis) {
      const old = s.t > time + D
      s.rhinitis = initial(s, time, old)
      if (!old) api.note(s, '过期的挂号单', '去年冬天，白塔医院。那时医嘱最后一行是「按月复诊」。')
    }
    const p = s.rhinitis
    if (p.since >= s.t) return
    const h = Math.min(1, (s.t - p.since) / H)
    const { stress, inside } = triggers(s, api.weather(s))
    const plan = managed(s)
    const peak =
      plan === 'clinic'
        ? 8 + stress ** 3 * 18
        : plan === 'plan'
          ? 13 + stress ** 2 * 42
          : 20 + 26 * stress + 51 * stress ** 3
    const rest = inside || (s.asleep && s.lodging === 'hotel')
    const rate = peak > p.burden ? 0.135 : plan ? 0.21 : rest ? 0.135 : 0.053
    p.burden = limit(peak + (p.burden - peak) * Math.exp(-rate * h), 4, 100)
    p.since = s.t
    p.record.push(p.burden)
    if (p.record.length > 12) p.record.shift()
    if (p.burden > 50 && s.asleep) Hydration.addThirst(s, 0.86 * strain(s))
    if (p.burden >= 56 && !s.asleep && !p.scene && s.t - p.notice >= 48 * H) {
      p.notice = s.t
      api.note(s, '又抽了一张纸', '鼻子堵得慌，嘴里也发干。上一次检查是哪天来着。')
    }
  }
  function clinic(s: State, z = s.loc) {
    const c = deps.site(s, Number(z))
    if (!c) return null
    const min = c.noseMin
    const p = s.rhinitis
    const reason = !p ? '没带病历。' : c.noseIssue || (p.consult > s.t + 3 * D ? '复诊单还没用完。' : '')
    return { name: c.name + ' · 鼻科', cost: c.nose, public: c.public, open: c.open, close: c.close, min, reason }
  }
  function act(s: State, k: string, api: Actions) {
    const p = s.rhinitis
    const { note, advance } = api
    assert(p, '没有挂号单。')
    if (k === 'unfold' || k === 'pocket') {
      assert(pending(s) && p.scene === (k === 'unfold' ? 1 : 2), '已经收好了。')
      p.scene = k === 'unfold' ? 2 : 0
      if (!p.scene) note(s, '慢性鼻炎', '票根夹回了钱包。白塔和松岭能复诊，新湾也有家自费门诊。')
      return
    }
    assert(!s.job && !s.loaded && !s.bench && !s.shift && !s.vendor?.shift && !s.journey, '手上的工单还没交。')
    if (k === 'visit') return deps.visit(s, 'nose', api)
    assert(k === 'plan' && known(s), '先查一查鼻炎和工作环境。')
    assert(p.plan <= s.t + H * 12 && p.consult <= s.t, '还在按上一次的安排过。')
    const minutes = 28
    assert(s.t + minutes * 60 <= end, '来不及了。')
    advance(s, minutes)
    if (s.failure) return
    p.plan = s.t + 7 * D
    p.learned = true
    note(s, '七天的避风路线', '把等工点换到背风一面，记下粉尘重的工位，给自己留出绕路时间。')
  }
  function memory(s: Patient, choice: Memory['choice']) {
    return {
      choice,
      loc: s.loc,
      at: s.t,
      value:
        choice === 'wind'
          ? Math.round(deps.weather(s).gust)
          : choice === 'wake'
            ? s.lastRest
            : s.rhinitis.visits + 1,
    }
  }
  function caption(m: Memory) {
    return m.choice === 'wind'
      ? '阵风 ' + m.value + ' m/s'
      : m.choice === 'wake'
        ? '醒来 ' + clock(m.value)
        : '第 ' + m.value + ' 张票根'
  }
  function recorded(p: RhinitisState, t: number) {
    const m = p.memory
    if (m === undefined) return true
    return (
      !!m &&
      Object.keys(m).length === 4 &&
      p.visits > 0 &&
      [3, 9, 19].includes(m.loc) &&
      Number.isSafeInteger(m.at) &&
      m.at >= p.at &&
      m.at <= t &&
      Number.isSafeInteger(m.value) &&
      m.value >= 0 &&
      ((m.choice === 'wind' && m.value <= 120) ||
        (m.choice === 'wake' && m.value <= m.at) ||
        (m.choice === 'ticket' && m.value === p.visits))
    )
  }
  function finish(s: Patient, api: Events, memory: Memory) {
    const p = s.rhinitis
    const site = clinic(s)
    assert(site, '没有这家门诊。')
    p.consult = Math.max(s.t, p.consult) + 30 * D
    p.visits++
    p.memory = memory
    p.burden = Math.max(6, p.burden * 0.66)
    api.note(
      s,
      '鼻科复诊 · ' + site.name,
      '收好新的复诊单。下回 ' + date(p.consult).md + '。随手记下了「' + caption(memory) + '」。'
    )
  }
  function learn(s: State) {
    if (s.rhinitis) s.rhinitis.learned = true
    else s.noseNote = true
  }
  function valid(s: State) {
    const p = s.rhinitis
    if (s.noseNote !== undefined && s.noseNote !== true) return false
    if (p === undefined) return true
    const at = (t: number) => Number.isSafeInteger(t) && t >= 0 && t <= s.t
    const due = (t: number, cap: number) => Number.isSafeInteger(t) && t >= 0 && t <= s.t + cap * D
    const range = (x: number) => Number.isFinite(x) && x >= 4 && x <= 100
    return (
      !!p &&
      at(p.at) &&
      p.at === onset(s) &&
      at(p.since) &&
      p.since >= p.at &&
      at(p.notice) &&
      [0, 1, 2].includes(p.scene) &&
      range(p.burden) &&
      due(p.consult, 33) &&
      due(p.plan, 7) &&
      typeof p.learned === 'boolean' &&
      Number.isSafeInteger(p.visits) &&
      p.visits >= 0 &&
      p.visits < 6 &&
      recorded(p, s.t) &&
      Array.isArray(p.record) &&
      p.record.length <= 12 &&
      p.record.every(range)
    )
  }
  const link = (s: State, { row }: Pick<Ui, 'row'>) =>
    s.rhinitis ? row('nav:nose', '慢性鼻炎', symptom(s.rhinitis), managed(s) ? '查看安排' : '随诊', 'list') : ''
  const clip = (s: Patient, { act }: { act: (cmd: string, title: string, css: string) => string }) => {
    const first = s.rhinitis.scene === 1
    const step = first ? 'unfold' : 'pocket'
    const where = deps.zone(s.loc)
    const title = first ? '有一样东西，没被收回去。' : '有效期倒比工牌长。'
    const narrative = first ? '一个喷嚏，钱包里那张小票掉了出来。' : '去年冬天，医生叫我每个月回来一趟。'
    const today = date(s.t)
    const ticket =
      '<div class="rn-ticket"><b>上南泽市白塔医院</b><i>耳鼻喉科　·　门诊存根</i><div><small>姓名</small>享平</div><div><small>诊断</small>慢性鼻炎</div><div><small>医嘱</small>按月复诊</div><div class="rn-sig">2029.12.09</div><div class="rn-ink">已付</div></div>'
    return (
      '<div class="rn-film rn-frame' +
      s.rhinitis.scene +
      '"><div class="rn-air"><i></i><i></i><i></i></div>' +
      '<div class="rn-mark">' +
      today.md +
      '　' +
      clock(s.t) +
      '　╱　' +
      where +
      '</div>' +
      '<div class="rn-action">' +
      deps.photo(s, first ? 10 : 5, 'nose') +
      (first ? '<div class="rn-corner"></div>' : ticket) +
      '</div>' +
      '<div class="rn-words"><small>' +
      narrative +
      '</small><strong>' +
      title +
      '</strong></div>' +
      act('rhinitis:' + step, (first ? '展开票根' : '夹回钱包') + deps.icon('arrow'), 'rn-go') +
      '</div>'
    )
  }
  function view(s: State, ui: Ui) {
    const { note, row, line, label } = ui
    const p = s.rhinitis
    if (!p) return ''
    const status = managed(s)
    const knownPlan = known(s)
    const app = knownPlan ? '' : row('nav:assistant:nose', '问一问鼻炎', '问津 · 需要订阅', '', 'phone')
    const self = status
      ? line(status === 'clinic' ? '下次复诊' : '避风安排到', when(status === 'clinic' ? p.consult : p.plan))
      : knownPlan
        ? row('rhinitis:plan', '排一周避风路线', '绕开风口和灰尘 · 28 分钟', '7 天', 'list')
        : row('nav:hub:8:4', '西山图书馆', '冬日文库 · 鼻尖的冬天', '', 'list')
    return (
      '<section class="rn-follow"><div>' +
      deps.photo(s, undefined, 'nose') +
      '<div><small>鼻科 · 随诊卡 ' +
      String(p.visits).padStart(2, '0') +
      '</small><b>' +
      symptom(p) +
      '</b></div></div></section>' +
      self +
      (p.memory ? line('上回的字 · ' + date(p.memory.at).md, caption(p.memory)) : '') +
      app +
      label('耳鼻喉科') +
      deps
        .sites(s)
        .map(({ loc: k }) => {
          const c = clinic(s, k)
          if (!c) return ''
          const type = c.public ? '公立' : '民营自费'
          return k !== s.loc
            ? row(
                'nav:area:' + k,
                c.name,
                type + ' · ' + (c.public && deps.reason(s) ? '服务暂停' : hm(c.open) + ' — ' + hm(c.close)),
                ui.fee(c.cost),
                'pin'
              )
            : c.reason
              ? note(c.name + '　' + c.reason)
              : row('rhinitis:visit', c.name, type + ' · 复诊 ' + c.min + ' 分钟', ui.fee(c.cost), 'list')
        })
        .join('') +
      row('nav:checkup', '门诊与化验', '查看检查单和门诊费用', '', 'list') +
      note('上一次留下的票根　2029 年 12 月 9 日')
    )
  }
  return Object.freeze({
    valid,
    onset,
    observe,
    symptom,
    strain,
    sleep,
    drag,
    clip,
    tick,
    pending,
    act,
    finish,
    memory,
    caption,
    link,
    view,
    learn,
    known,
    clinic,
    triggers,
  })
}
export type RhinitisApi = ReturnType<typeof createRhinitis>
