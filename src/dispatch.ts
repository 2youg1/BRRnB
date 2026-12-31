import type { WorldState, SeedApi } from './state'
import { day as dayOf, minute, D, H, end, date, clock, hm } from './calendar.ts'
import * as Schema from 'effect/Schema'
const passSchema = Schema.Struct({ day: Schema.Int, fee: Schema.Int, zone: Schema.Int })
const validPass = Schema.is(passSchema)
export type Access = {
  soil: number
  addressUntil?: number
  cleanUntil?: number
  cuff?: string
  calls?: Record<number, number>
  placement?: typeof passSchema.Type
}
export type DispatchReport = { day: number; until: number; strikes: number; checked: boolean }
type Punch = WorldState['punches'][number] & { academy?: boolean; job?: string }
interface State extends WorldState {
  access?: Access
  reports?: Record<number, DispatchReport>
  warming?: boolean
  lodging?: string
  physio?: { wet: number; grit: number }
  punches: Punch[]
  journey?: { ticket?: unknown; left?: number }
}
type Html = (...parts: string[]) => string
export type DispatchUi = { label: Html; note: Html; line: Html; row: Html }
type Actions = {
  assert(condition: unknown, message: string): asserts condition
  advance(s: State, min: number): void
  index(v: unknown): number
  energy(s: State, value: number, kind: string): void
  note(s: State, title: string, text: string): void
}
export type Trade = {
  name: string
  zone: number
  pay: number
  start: number
  finish: number
  site: number
  delay: number
  need?: string
  requirement: string
}
type Dependencies = {
  W: {
    zones: readonly (readonly [string, ...unknown[]])[]
    instrument(s: State, key: string): number
    level(s: State, key: string): number
    power(s: State): { usable: number }
    road(s: State, a: number, b: number): { min: number }
    seedAt: SeedApi['at']
  }
  Trades: {
    all: readonly Trade[]
    record(s: State, z: number): { bonusPay: number; supplies: number }
    amount(q: { pay: number; bonusPay: number; supplies: number }): number
  }
  Benefits: { eligible(s: State): boolean }
  Post: { link(s: State, ui: DispatchUi): string; address(s: State): string }
  Pressures: { has(s: State, id: string): boolean }
  Workload: { permitted(s: State, kind: string | number): string }
  Market: {
    signal(s: State, z: number, d: number): { rate: number; capacity: number; title: string }
    quote(s: State, z: number, pay: number, d?: number): { price: number }
  }
  Ledger: { network(s: State): { extra: number } }
  Commute?: { until(s: State): number; counter(s: State, ui: DispatchUi): string }
  Metabolism?: { sweat?(s: State): number }
}

export function createDispatch(deps: Dependencies) {
  const brokers: Record<number, [string, string, number, number, number, number[]]> = {
    0: [
      '北岸人力',
      '铁皮墙上钉着六张旧工牌。背面垫的那张，是你上星期的照片。',
      0.18,
      6,
      17,
      [6, 13, 18, 21, 0, 14],
    ],
    4: [
      '行李桥劳务',
      '玻璃窗里有两张叫号纸。临时工那张贴得很低，排队的人蹲着看。',
      0.23,
      5,
      18,
      [4, 10, 12, 16, 17, 22],
    ],
    5: [
      '南环派班处',
      '柜员在空格里填上「可联系」。你的电话一直放在台面上，没人拨。',
      0.16,
      6,
      17,
      [5, 0, 11, 9, 17, 1],
    ],
    8: ['西山夜勤社', '墙上的黑板像一张借书卡。区别是，借出去的是人。', 0.14, 7, 18, [8, 3, 7, 14, 19, 20]],
    15: [
      '冰江临时席',
      '墙纸上印着一排小树。坐下来才发现每棵树下都有一个插座，全部锁着。',
      0.21,
      7,
      19,
      [3, 11, 15, 22, 23, 16],
    ],
    17: [
      '联运短班房',
      '喇叭上贴着「已取消语音叫号」。白板每隔一阵就有人擦。',
      0.19,
      5,
      16,
      [17, 21, 14, 18, 13, 23],
    ],
  }
  const kinds: Record<string, string> = { local: '现场理货', drive: '货运驾驶', academy: '校园夜巡' }
  const crew = (p: Punch) => (p.academy ? 'academy' : p.job || 'trade')
  const trade = (p: Punch) => crew(p) === 'trade'
  const key = (p: Punch) => (trade(p) ? 'trade' + p.zone : crew(p))
  const title = (p: Punch) => (trade(p) ? deps.Trades.all[p.zone].name : kinds[crew(p)])
  const stamps = (s: State) => s.punches || []
  const titles = (s: State) => [...new Set(stamps(s).map(title))]
  const desk = (s: State) => brokers[s.loc]
  const clean = (s: State) => (s.access?.cleanUntil ?? 0) > s.t
  const hasAddress = (s: State, d = dayOf(s)) => (s.access?.addressUntil ?? 14) >= d
  const licensed = (s: State, z: number, d: number) =>
    s.access?.placement?.zone === z && s.access.placement.day === d
  const needsMail = (z: number) => [3, 5, 7, 10, 11, 14, 15, 17, 19, 22, 23].includes(z)
  const needsUniform = (z: number) => [2, 3, 7, 8, 10, 15, 19, 20, 23].includes(z)
  const dirty = (s: State) => (s.access?.soil || 0) >= 62 && !clean(s)
  const dayStamp = (d: number) => date((d - 1) * D).md
  const known = (s: State, z: number) => z === s.loc || !!published(s, z)
  const block = (s: State, z: number, d = dayOf(s)) => (s.reports?.[z]?.until ?? 0) > d
  const clearance = (s: State, z: number, d = dayOf(s)) => {
    const card = s.reports?.[z]
    return card && block(s, z, d)
      ? deps.W.zones[+z][0] + '的退件还没销。' + dayStamp(card.until) + ' 起重新登记，或去劳务窗口复核。'
      : ''
  }
  function staffing(s: State, z: number, d: number) {
    const daily = deps.W.seedAt(s.seed, d * 107 + 324000 + z + z * 128, 'work.demand')
    const cycle = deps.Market.signal(s, z, d)
    if (d >= 6 && daily % 100 < Math.min(48, Math.max(7, 22 - cycle.rate * 0.6)))
      return cycle.title + '，今天不加人。'
    if (cycle.capacity < 0.56 && daily % 100 < Math.round((0.56 - cycle.capacity) * 155))
      return '供电吃紧，今天少开一班。明天再来问。'
    return ''
  }
  function edition(s: State) {
    const today = s.t - (s.t % D)
    return today + (minute(s) < 540 ? -D : 0) + 9 * H
  }
  function published(s: State, z: number) {
    const j = deps.Trades.all[+z]
    const tier = deps.W.instrument(s, 'jobs')
    const call = s.access?.calls?.[z]
    const answered =
      tier >= 1 && call !== undefined && Number.isSafeInteger(call) && call <= s.t && s.t - call < D
    const at = tier >= 2 ? edition(s) : -1
    const phone = answered && (call >= at || dayOf({ t: call }) === dayOf(s))
    if (!phone && at < 0) return null
    const stamp = phone ? call : at
    const past = { ...s, t: stamp }
    const day = dayOf(past)
    const stale = day !== dayOf(s)
    const reason = staffing(past, z, day)
    const closed = minute(past) >= j.finish * 60
    const open = !reason && !closed
    const market = deps.Market.quote(past, z, j.pay)
    const source = phone ? '回电' : '晨报'
    const mark = (stale ? '昨' : '') + clock(stamp) + ' ' + source
    const label = closed ? '已收摊' : reason ? '不加人' : minute(past) < j.start * 60 ? '预招' : '招人'
    return { at: stamp, day, phone, stale, open, mark, label, market, reason: closed ? '登记簿已收。' : reason }
  }
  function phone(s: State, z: number) {
    const extra = deps.Ledger.network(s).extra
    const min = 4,
      energy = 24 + extra
    const reason =
      !Number.isInteger(z) || !deps.Trades.all[+z]
        ? '找不到这个招工点。'
        : s.loc === z
          ? '已经到了，去登记处问问。'
          : s.job || s.shift || s.bench
            ? '先把手上的活交清。'
            : deps.W.level(s, 'jobs') < 1
              ? '先开通跑一趟。'
              : s.l.bill?.arrears
                ? '通信账单欠费，先到钱包补扣。'
                : deps.W.power(s).usable < energy
                  ? '电量不够，先充电。'
                  : s.t + min * 60 >= end
                    ? '招工处已经撤号。'
                    : ''
    return { min, energy, reason }
  }
  function clue(s: State, z: number) {
    if (!deps.Trades.all[+z]) return ''
    const j = deps.Trades.all[+z]
    const q = published(s, z)
    if (!q || !q.phone) return ''
    if (q.stale) return j.name + '。纸角写的还是昨天的电话记录。'
    if (!q.open) return '想起电话那头那句「' + q.reason + '」'
    const left = j.finish * 60 - minute(s)
    if (left <= 0) return '路牌下贴着招工钟点。' + hm(j.finish * 60) + '，已经过了。'
    if (left <= (s.journey?.left || 0) + 10) return '表针离收簿还差 ' + left + ' 分钟，过了下一个路口才到。'
    return '那边 ' + clock(q.at) + ' 回的电话。「人还收。名字？到场再写。」'
  }
  function batch(s: State, z: number, kind = 'trade', d = dayOf(s)) {
    const k = kind === 'trade' ? 'trade' + z : kind
    const shared = ['drive', 'local'].includes(kind)
    const term = kind === 'academy' ? 30 : shared ? 25 : 28
    const salt = kind === 'drive' ? 46 : kind === 'local' ? 51 : kind === 'academy' ? 54 : z
    const start = 1 + Math.floor((d - 1) / term) * term
    const end = Math.min(start + term - 1, 100)
    const seed = deps.W.seedAt(s.seed, 231250 + salt * 73 + start, 'work.hours')
    const per = kind === 'academy' ? 3 : shared ? 3 : seed % 3 ? 2 : 3
    const capacity = Math.max(
      1,
      Math.round((per * (end - start + 1)) / term) -
        (kind === 'trade' && [1, 6, 18].includes(z) && deps.Pressures.has(s, 'docks') ? 1 : 0)
    )
    const filled = stamps(s).filter((p) => p.day >= start && p.day <= d && key(p) === k).length
    const remaining = Math.max(0, capacity - filled)
    const recent = stamps(s).filter((p) => p.day > d - 5 && p.day <= d && key(p) === k && p.zone === z)
    const cooldown = recent.length >= 3 ? Math.min(...recent.map((p) => p.day)) + 5 : 0
    const barred = block(s, z, d)
    const title = kind === 'trade' ? deps.Trades.all[+z].name : kinds[kind]
    const duty = d === dayOf(s) && !s.shift && !(shared && s.job)
    const tests: [string, string | false, string][] = [
      ['退件记录', clearance(s, z, d), 'nav:dispatch'],
      ['工种劳损', duty && deps.Workload.permitted(s, kind === 'trade' ? z : kind), 'nav:care'],
      [
        '本批工票',
        !remaining &&
          (shared ? '联运结算处' : '工头') +
            '这批工票已结清。' +
            (end === 100 ? '冬季停招。' : dayStamp(end + 1) + ' 到下一批。'),
        'nav:jobs',
      ],
      [
        '五日轮班',
        cooldown
          ? '最近五天在这里领过三班，余下工牌先发给别人。' +
            (cooldown <= 100 ? dayStamp(cooldown) + ' 起再来。' : '本季不再加班。')
          : '',
        'nav:jobs',
      ],
    ]
    if (kind === 'trade') tests.push(['当日排班', staffing(s, z, d), 'nav:jobs'])
    const reason = tests.find((t) => t[1])?.[1] || ''
    return {
      name: title,
      open: !reason,
      remaining,
      capacity,
      notice: reason,
      barred,
      agency: !!brokers[z],
      end,
      tests,
    }
  }
  const canApply = (s: State, z: number, d: number) =>
    !block(s, z, d) && (!needsMail(z) || hasAddress(s, d) || licensed(s, z, d))
  function status(s: State, z: number, d = dayOf(s)) {
    const work = batch(s, z, 'trade', d)
    const assigned = licensed(s, z, d)
    const mail = needsMail(z) && !hasAddress(s, d) && !assigned
    const uniform = needsUniform(z) || deps.Pressures.has(s, 'reroute')
    const clothes = uniform && dirty(s) && !(d === dayOf(s) && (deps.Commute?.until(s) ?? 0) > s.t)
    if (needsMail(z))
      work.tests.push([
        assigned ? '派工联代收' : '回执地址',
        mail && '工资退信箱已停用。补寄存地址，或拿本班的派工联。',
        'nav:dispatch',
      ])
    if (uniform) work.tests.push(['工装换洗', clothes && '领班在查袖口，先去劳务窗口换洗。', 'nav:dispatch'])
    const notice = work.tests.find((t) => t[1])?.[1] || ''
    return { ...work, notice, open: !notice, mail, clothes, assigned }
  }
  const explain = (v: Pick<ReturnType<typeof batch>, 'end' | 'remaining' | 'notice'>) =>
    v.notice || '本批余 ' + v.remaining + ' 班 · ' + dayStamp(v.end) + ' 截止'
  const freight = (s: State, j: { from: number; count: number }) => batch(s, j.from, j.count ? 'drive' : 'local')
  const loss = (s: State, z: number) => (licensed(s, z, dayOf(s)) ? (s.access?.placement?.fee ?? 0) : 0)
  function mark(s: State, note: Actions['note'], quit = false) {
    const z = s.shift?.zone ?? s.job?.from
    if (z === undefined || !deps.W.zones[z]) return
    const d = dayOf(s)
    s.reports ??= {}
    const before = s.reports[z]
    const strikes = (before && d - before.day < 24 ? before.strikes : 0) + 1
    const until = d + Math.min(21, (quit ? 7 : 4) + 3 * (strikes - 1))
    s.reports[z] = { day: d, until, strikes, checked: false }
    const name = deps.W.zones[+z][0]
    note(
      s,
      name + ' · ' + (quit ? '空班记录' : '退件记录'),
      (quit ? '临时交班没找到接手人。' : '返工单抄送了本区的派班人。') +
        dayStamp(until) +
        ' 前，本区工牌、装货单一起停发。劳务窗口可复核。'
    )
    return '　' + name + '停派至 ' + dayStamp(until) + '。'
  }
  function age(s: State, api: Actions) {
    if (s.t % H) return
    const book = (s.access ??= { soil: 0 })
    const dirtyBefore = dirty(s)
    const amount = s.asleep
      ? s.lodging === 'hotel'
        ? -2
        : 0.28
      : s.labor === 'outside'
        ? 2
        : s.labor === 'inside'
          ? 0.95
          : s.labor === 'drive'
            ? 0.65
            : 0.25
    book.soil = Math.min(
      100,
      Math.max(
        0,
        book.soil +
          amount +
          (deps.Metabolism?.sweat?.(s) || 0) +
          (s.odor && !s.inside && !s.warming && !s.asleep ? 0.45 : 0)
      )
    )
    if (!dirtyBefore && dirty(s))
      api.note(s, '洗衣标签', '袖边摸上去已经有点硬。前台、客房和展厅要查衣着，街边可以送洗。')
    if (s.t % D !== 6 * H) return
    const d = dayOf(s)
    if (book.placement && book.placement.day < d) delete book.placement
    const until = book.addressUntil ?? 14
    if (until === d + 2) api.note(s, '退信预告', dayStamp(until) + ' 是最后一个转寄日。有些工单要留回执地址。')
    if (until === d - 1) api.note(s, '查无此人', '写着「享平收」的信回到了发件处。几个单位不再接受宿舍地址。')
    if (book.placement?.day === d)
      api.note(s, '派工联', deps.Trades.all[book.placement.zone].name + ' · 今天按票面时间到场。')
    for (const [z, r] of Object.entries(s.reports || {}))
      if (r.until === d && !r.checked)
        api.note(s, deps.W.zones[+z][0] + ' · 复岗', '退件销号。今天开始可以重新领工牌。')
  }
  function launder(s: State) {
    const a = (s.access ??= { soil: 0 })
    a.soil = 0
    a.cleanUntil = s.t + 48 * H
    if (s.physio) {
      s.physio.wet *= 0.16
      s.physio.grit *= 0.22
    }
  }
  function offers(s: State) {
    const office = desk(s)
    const d = dayOf(s) + 1
    if (!office || d > 100) return []
    return office[5]
      .map((z) => {
        const j = deps.Trades.all[+z]
        const gross = deps.Market.quote(s, z, j.pay, d).price
        const fee = Math.ceil(gross * office[2])
        const rank = deps.W.seedAt(s.seed, 478000 + d * 53 + s.loc * 1009 + z, 'work.nearby', d, s.loc, z)
        const pay = gross - fee
        const { bonusPay, supplies } = deps.Trades.record(s, z)
        return {
          j,
          zone: z,
          gross,
          fee,
          rank,
          day: d,
          bonusPay,
          supplies,
          net: deps.Trades.amount({ pay, bonusPay, supplies }),
        }
      })
      .filter((v) => batch(s, v.zone, 'trade', d).open)
      .sort((a, b) => a.rank - b.rank)
      .slice(0, 3)
  }
  const benefit = (s: State, k: string) => {
    const near = desk(s)
    const terms: Record<string, [string, number, number]> = {
      wash: [
        s.items?.towel ? '送洗外套 · 兑券' : '送洗外套',
        s.items?.towel ? 0 : near ? 14 : 18,
        (near ? 55 : 65) + (deps.Pressures.has(s, 'linen') ? 50 : 0),
      ],
      mail: [
        '代收信箱 · 21 天',
        35 + (deps.Pressures.has(s, 'lease') || !deps.Benefits.eligible(s) ? 22 : 0),
        35,
      ],
      audit: ['复核退件', 12, 85],
    }
    return terms[k]
  }
  function act(s: State, k: string, b: unknown, api: Actions) {
    api.assert(!s.loaded && !s.job, '先交清手上的单子。')
    api.assert(k !== 'quick', '袖口请去南湾的洗护窗口。')
    if (k === 'call') {
      const z = api.index(b)
      const q = phone(s, z)
      api.assert(!q.reason, q.reason)
      api.energy(s, q.energy, 'jobs')
      api.advance(s, q.min)
      if (s.mode === 'end') return
      const book = (s.access ??= { soil: 0 })
      const calls = (book.calls ??= {})
      calls[z] = s.t
      const j = deps.Trades.all[+z]
      const closed = minute(s) >= j.finish * 60
      const reply = closed
        ? '登记簿已经收了。'
        : staffing(s, z, dayOf(s)) || '这班收人。' + hm(j.finish * 60) + ' 前到，点名不留位。'
      api.note(s, j.name + ' · ' + clock(s.t) + ' 回电', reply)
      return
    }
    api.assert(k !== 'wash', '外套请去合作店送洗。')
    api.assert(false, '请到劳务窗口亲手递联。')
  }
  function valid(s: State) {
    const a = s.access
    const whole = (v: number) => Number.isSafeInteger(v) && v >= 0
    if (
      a !== undefined &&
      (!a ||
        !(a.soil >= 0 && a.soil <= 100 && Number.isFinite(a.soil)) ||
        (a.addressUntil !== undefined && !whole(a.addressUntil)) ||
        (a.cleanUntil !== undefined && !whole(a.cleanUntil)))
    )
      return false
    const calls = a?.calls
    if (
      calls !== undefined &&
      (!calls ||
        typeof calls !== 'object' ||
        Array.isArray(calls) ||
        Object.entries(calls).some(
          ([z, t]) => !whole(+z) || String(+z) !== z || !deps.Trades.all[+z] || !whole(t) || t > s.t
        ))
    )
      return false
    const t = a?.placement
    if (
      t &&
      (!validPass(t) ||
        t.day < 0 ||
        t.day > 100 ||
        t.fee < 0 ||
        t.fee > 200 ||
        t.zone < 0 ||
        !deps.Trades.all[t.zone])
    )
      return false
    return Object.entries(s.reports || {}).every(
      ([z, v]) =>
        deps.Trades.all[+z] &&
        whole(v.day) &&
        whole(v.until) &&
        whole(v.strikes) &&
        typeof v.checked === 'boolean'
    )
  }
  function view(s: State, ui: DispatchUi) {
    const { label, note, line, row } = ui
    const d = dayOf(s),
      a = s.access
    const office = desk(s)
    const receipt = a?.placement && a.placement.day >= d ? a.placement : null
    const until = a?.addressUntil ?? 14
    const cards = Object.entries(s.reports || {})
      .filter(([z]) => block(s, +z))
      .map(([z, r]) => line(deps.W.zones[+z][0] + ' · 暂停派班', dayStamp(r.until) + ' 恢复'))
      .join('')
    const staff = office
      ? '<div class="dispatch-board"><small>上南泽　／　劳务代办</small><h2>' +
        office[0] +
        '</h2><b>' +
        office[3] +
        ':00 – ' +
        office[4] +
        ':00</b><p>' +
        office[1] +
        '</p></div>'
      : ''
    const list = Object.keys(brokers)
      .map(Number)
      .filter((z) => z !== s.loc)
      .sort((x, y) => deps.W.road(s, s.loc, x).min - deps.W.road(s, s.loc, y).min)
    const paper = receipt
      ? row(
          'nav:trade:' + receipt.zone,
          '派工联 · ' + deps.Trades.all[receipt.zone].name,
          dayStamp(receipt.day) + ' 报到 · 代收本单回执',
          '扣 ¥' + receipt.fee
        )
      : ''
    return (
      deps.Post.link(s, ui) +
      staff +
      paper +
      cards +
      line('收信地址', hasAddress(s) ? deps.Post.address(s) + ' · 至 ' + dayStamp(until) : '已退回') +
      line('衣着', clean(s) ? '刚洗过' : dirty(s) ? '袖口起垢' : '还算整洁') +
      (deps.Commute?.counter(s, ui) || '') +
      (!clean(s) ? row('nav:laundry', '去劳务合作店', benefit(s, 'wash')[0], '送洗', 'jacket') : '') +
      label('附近的劳务窗口') +
      list
        .map((z) =>
          row(
            'nav:area:' + z,
            brokers[z][0],
            deps.W.zones[+z][0] + ' · ' + brokers[z][3] + '–' + brokers[z][4] + ' 时',
            deps.W.road(s, s.loc, z).min + ' 分'
          )
        )
        .join('') +
      '<details><summary>工牌条款 · 轮班与休息</summary>' +
      note('同一处的同种工牌，五天内最多三张。理货和货运按提货地轮班。') +
      note(
        '现场班可歇 120 分钟，货车 135 分钟，夜巡 165 分钟。只按城里走过的时间算。紧急避寒、排互助餐、返工和卸货都不占休息时间。'
      ) +
      note(
        '休息超时，每满 4 分钟少计 1% 件钱。超出 280 分钟就错过交班，替班人接手，收尾后领三成。运费垫款照还。'
      ) +
      '</details>' +
      label('出工回执 · ' + titles(s).length + ' 种') +
      stamps(s)
        .slice(-8)
        .reverse()
        .map((p) => line(dayStamp(p.day) + '　' + title(p), deps.W.zones[p.zone][0]))
        .join('')
    )
  }
  return Object.freeze({
    titles,
    trade,
    known,
    phone,
    clue,
    published,
    canApply,
    desk,
    block,
    status,
    batch,
    explain,
    freight,
    loss,
    mark,
    age,
    launder,
    act,
    valid,
    view,
    offers,
    hasAddress,
    dirty,
    benefit,
  })
}
export type DispatchApi = ReturnType<typeof createDispatch>
