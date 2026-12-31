import { day as dayOf, D, minute, hm, date as calendarDate } from './calendar.ts'
import { assertRule } from './rejection.ts'
import type { WorldState, SeedApi } from './state'
import type { Access, DispatchApi, DispatchReport } from './dispatch'
export type Mailbox = { loc: number; payment: string; until: number }
export type PostShift = {
  key: string
  loc: number
  stage: 'read' | 'bench' | 'closed' | 'signed' | 'stub'
  choice: number
  day: number
  lift: boolean
  misses: number
  at: number
  until: number
  payment?: string
}
interface State extends WorldState {
  access?: Access & { mailbox?: Mailbox }
  reports?: Record<number, DispatchReport>
  postShift?: PostShift
}
type Dependencies = {
  Dispatch: DispatchApi
  W: {
    seedAt: SeedApi['at']
    weather(s: State): { storm: boolean }
    zones: readonly (readonly [string, ...unknown[]])[]
  }
}
type Actions = {
  assert(ok: unknown, message: string): asserts ok
  advance: (s: State, min: number) => void
  indoors: (s: State, min: number) => void
  counter(s: State, title: string, amount: number): void
  note(s: State, title: string, text: string): void
  index(value: unknown): number
}

export function createPost(deps: Dependencies) {
  const min = 60
  const integer = (n: number, lo: number, hi: number) => Number.isSafeInteger(n) && lo <= n && n <= hi
  const district = (n: number) => deps.W.zones[n][0]
  const date = (d: number) => calendarDate((d - 1) * D).md
  const short = (d: number) => date(d).replace('月', '/').slice(0, -1)
  const name = (loc: number) => deps.Dispatch.desk({ loc })?.[0]
  const open = (s: State) => {
    const desk = deps.Dispatch.desk(s)
    return desk && minute(s) >= desk[3] * 60 && minute(s) < desk[4] * 60
  }
  function hours(loc: number) {
    const desk = deps.Dispatch.desk({ loc })
    return desk ? hm(60 * desk[3]) + '–' + hm(60 * desk[4]) : ''
  }
  const link = (s: State, ui: { row(...parts: string[]): string }) =>
    name(s.loc)
      ? ui.row(
          'nav:post',
          name(s.loc) + ' · 邮局代收席',
          hours(s.loc) + '　派工、改收信地址、复核退件',
          open(s) ? '进门' : '看告示',
          'list'
        )
      : ''
  const ticket = (s: State) => (s.access?.placement?.day ?? 0) >= dayOf(s) && s.access?.placement
  const reports = (s: State) =>
    Object.keys(s.reports || {})
      .map(Number)
      .filter((z) => deps.Dispatch.block(s, z) && !s.reports?.[z].checked)
  const box = (s: State, z: number) => 101 + (deps.W.seedAt(s.seed, 481144 + z, 'work.nearby', 'box', z) % 870)
  const address = (s: State) => {
    const a = s.access
    if (a?.mailbox) return name(a.mailbox.loc) + ' ' + box(s, a.mailbox.loc) + ' 箱'
    return a?.addressUntil ? '邮局寄存' : '三号公寓转信'
  }
  const first = (s: State) => Math.max(dayOf(s), (s.access?.addressUntil ?? 14) + 1)
  function choices(s: State) {
    const list = ticket(s) ? [] : deps.Dispatch.offers(s).map((o) => 'book-' + o.zone)
    return list.concat(
      'mail',
      reports(s).map((z) => 'audit-' + z)
    )
  }
  const closed = (s: State) =>
    !deps.Dispatch.desk(s) ? '本区没有代办席。' : !open(s) ? '卷帘还锁着。受理 ' + hours(s.loc) + '。' : ''
  function reason(s: State, key: string) {
    if (s.loaded || s.job || s.shift || s.bench || s.journey || s.vendor?.shift) return '先交清手上的单子。'
    if (closed(s)) return closed(s)
    if (key === 'mail' && (s.access?.addressUntil ?? 14) - dayOf(s) >= 5)
      return '转寄还有五天以上，先用完这一期。'
    if (!choices(s).includes(key)) return '查不到这张单子。'
    return ''
  }
  function line(s: State, key: string) {
    const [kind, n] = key.split('-')
    const z = n === undefined ? s.loc : Number(n)
    const offer = kind === 'book' ? deps.Dispatch.offers(s).find((o) => o.zone === z) : null
    const [title, cost, minutes] = kind === 'book' ? ['明日派工', 0, 25] : deps.Dispatch.benefit(s, kind)
    const d = dayOf(s)
    const seed = deps.W.seedAt(
      s.seed,
      480039 + d * 113 + z + s.loc * 31 + (kind === 'mail' ? 7000 : kind === 'audit' ? 5500 : 0),
      'work.nearby',
      'paper',
      s.loc,
      key
    )
    const ahead = 2 + (seed % 3) + Number(deps.W.weather(s).storm)
    const check = 7 + ahead + ((seed >>> 8) % 4)
    const noon = (d - 1) * D + 720 * min
    const lunch =
      s.t < noon + 20 * min && s.t + check * min >= noon
        ? Math.ceil((noon + 20 * min - Math.max(noon, s.t)) / min)
        : 0
    const serial = 100 + ((seed >>> 10) % 890)
    const number = 10 + (((minute(s) >> 2) + s.loc * 21) % 86)
    const stamp = kind === 'book' ? d + 1 : kind === 'audit' ? (s.reports?.[z].day ?? 0) : first(s) + 20
    return { kind, z, offer, title, cost, minutes, seed, ahead, check, lunch, serial, number, stamp }
  }
  const start = (s: State, p: PostShift) => ({ ...s, t: p.at })
  function pieces(s: State, q: ReturnType<typeof line>) {
    const { kind, z, serial, stamp, seed } = q
    const options = []
    const count = kind === 'audit' ? 6 : kind === 'book' ? 5 : 4
    const right = (seed >>> 5) % count
    const other = deps.Dispatch.desk(s)[5].find((n) => n !== z) ?? z
    for (let i = 0; i < count; i++) {
      const j = (i - right + count) % count
      if (kind === 'book') {
        const n = j === 2 || j === 4 ? other : z
        const id = serial + [0, -1, 0, 1, 1][j]
        options.push([district(n), '№' + id])
      } else if (kind === 'mail') {
        const n = j === 2 || j === 3 ? ([0, 4, 5, 8, 15, 17].find((v) => v !== z) ?? z) : z
        const id = box(s, z) + (j % 2 ? 1 : 0)
        options.push([name(n), id + ' 箱'])
      } else {
        const n = j % 2 ? other : z
        const day = stamp + Math.floor(j / 2)
        options.push([district(n), short(day)])
      }
    }
    return options
  }
  function match(s: State, q: ReturnType<typeof line>, i: number) {
    const v = pieces(s, q)[i]
    if (!v) return false
    if (q.kind === 'mail') return v[0] === name(q.z) && v[1] === box(s, q.z) + ' 箱'
    return v[0] === district(q.z) && v[1] === (q.kind === 'book' ? '№' + q.serial : short(q.stamp))
  }
  const wheel = (q: ReturnType<typeof line>) =>
    Array.from({ length: 5 }, (_, i) => q.stamp + i - ((q.seed >>> 13) % 5))
  const spot = (q: ReturnType<typeof line>) => [50, 56 + ((q.seed >>> 19) % 22)]
  const times = (q: ReturnType<typeof line>, p: PostShift) => {
    const placed = p.choice >= 0
    const dialed = p.day >= 0
    if (p.stage === 'read') return 0
    const elapsed =
      p.stage === 'stub'
        ? q.minutes
        : p.stage === 'signed'
          ? q.minutes - 3
          : placed && dialed
            ? q.check
            : placed || dialed
              ? 6
              : p.lift
                ? 4
                : 2
    return elapsed + (elapsed >= q.check ? q.lunch : 0) + p.misses * 4
  }
  const clock = (s: State, p: PostShift, q: ReturnType<typeof line>, api: Actions) => {
    const delta = (p.at + times(q, p) * min - s.t) / min
    api.assert(integer(delta, 0, 110), '号纸上的钟点不对。')
    if (delta) (q.kind === 'book' ? api.advance : api.indoors)(s, delta)
  }
  function settle(s: State, p: PostShift, q: ReturnType<typeof line>, api: Actions) {
    const d = dayOf(s)
    const { kind, z, cost, offer, stamp } = q
    api.assert(!reason(start(s, p), p.key) && d === dayOf(start(s, p)), '号纸已经作废。')
    if (cost) {
      api.counter(s, q.title, cost)
      p.payment = s.l.entries[s.l.entries.length - 1].id
    }
    p.stage = 'stub'
    clock(s, p, q, api)
    if (s.mode !== 'city') return
    const a = (s.access ??= { soil: 0 })
    if (kind === 'book') {
      assertRule(offer)
      a.placement = { zone: z, day: stamp, fee: offer.fee }
      api.note(
        s,
        name(s.loc),
        date(stamp) + ' 去' + district(z) + '领工牌。派遣费 ¥' + offer.fee + ' 从件钱扣，迟到作废。'
      )
    } else if (kind === 'mail') {
      a.addressUntil = stamp
      assertRule(p.payment)
      a.mailbox = { loc: s.loc, payment: p.payment, until: stamp }
      api.note(s, q.title, address(s) + '。只收信件，不收包裹。使用到 ' + date(stamp) + '。')
    } else {
      assertRule(s.reports)
      s.reports[z].until = d
      s.reports[z].checked = true
      api.note(s, q.title, district(z) + '的退件已销。多出来的那联留在了柜台。')
    }
  }
  function form(s: State, p = s.postShift) {
    assertRule(p)
    const past = start(s, p)
    if (p.stage === 'stub' && p.key === 'mail') past.access = { soil: 0, ...past.access, addressUntil: p.until }
    return line(past, p.key)
  }
  function act(s: State, a: string, b: string, api: Actions) {
    const p = s.postShift
    if (a === 'leave' || a === 'back') {
      api.assert(p, '柜台上没有留单。')
      delete s.postShift
      return
    }
    api.assert(
      deps.Dispatch.desk(s) && !(s.job || s.loaded || s.journey || s.shift || s.bench || s.vendor?.shift),
      '先到空着的劳务窗口。'
    )
    if (a === 'pick') {
      api.assert(!p || p.stage === 'read', '先退掉手里的号。')
      api.assert(!closed(s) && choices(s).includes(b), closed(s) || '工牌已经取走。')
      s.postShift = {
        loc: s.loc,
        key: b,
        at: s.t,
        stage: 'read',
        choice: -1,
        day: -1,
        lift: false,
        misses: 0,
        until: s.access?.addressUntil ?? 14,
      }
      return
    }
    api.assert(p && p.stage !== 'stub', '先翻出你要办的联单。')
    const q = form(s)
    if (a === 'queue') {
      api.assert(p.stage === 'read', '已经拿了号。')
      const issue = reason(s, p.key)
      api.assert(!issue, issue)
      p.stage = 'bench'
    } else if (a === 'tear') {
      api.assert(p.stage === 'signed', '这单还没验印。')
      return settle(s, p, q, api)
    } else {
      api.assert(p.stage === 'bench', '窗口没收这张号纸。')
      if (a === 'lift') {
        api.assert(q.kind === 'mail' && !p.lift, '旧签已经揭下。')
        p.lift = true
      } else if (a === 'wheel') {
        const n = api.index(b)
        api.assert(integer(n, 0, 4), '日期轮没卡进槽。')
        p.day = n
      } else if (a === 'piece') {
        api.assert(q.kind !== 'mail' || p.lift, '信封上还贴着旧签。')
        const n = api.index(b)
        api.assert(integer(n, 0, pieces(s, q).length - 1), '纸角滑掉了。')
        p.choice = n
      } else if (a === 'stamp') {
        api.assert(p.choice >= 0 && p.day >= 0, '还没叫到你。纸和日期都核好了再盖。')
        const [x, y] = spot(q)
        const point = typeof b === 'string' && /^(\d\d?),(\d\d?)$/.exec(b)
        api.assert(point && integer(+point[1], 30, 70) && integer(+point[2], 20, 92), '章落在了纸外，没沾上。')
        if (
          !match(s, q, p.choice) ||
          wheel(q)[p.day] !== q.stamp ||
          Math.abs(+point[1] - x) > 5 ||
          Math.abs(+point[2] - y) > 13
        ) {
          p.misses++
          if (!open({ ...s, t: s.t + 4 * min })) p.stage = 'closed'
        } else p.stage = 'signed'
      } else api.assert(false, '先把手里的纸看清楚。')
    }
    clock(s, p, q, api)
  }
  function payment(s: State, id: string | undefined, kind: string) {
    return (
      typeof id === 'string' &&
      s.l.entries.find(
        (r) =>
          r.id === id &&
          /^pay\d+$/.test(id) &&
          r.label === deps.Dispatch.benefit(s, kind)[0] &&
          (kind === 'mail' ? [-3500, -5700] : [-1200]).includes(r.amount)
      )
    )
  }
  function valid(s: State) {
    const m = s.access?.mailbox
    if (
      m !== undefined &&
      (!m ||
        !integer(m.loc, 0, 23) ||
        !name(m.loc) ||
        m.until !== s.access?.addressUntil ||
        !integer(m.until, 21, 125) ||
        !payment(s, m.payment, 'mail'))
    )
      return false
    const p = s.postShift
    if (p === undefined) return true
    if (
      !p ||
      s.mode !== 'city' ||
      s.loaded ||
      s.job ||
      s.bench ||
      s.shift ||
      s.journey ||
      s.vendor?.shift ||
      s.inside ||
      !deps.Dispatch.desk(s) ||
      p.loc !== s.loc ||
      !integer(p.at, 0, s.t) ||
      !open(start(s, p)) ||
      dayOf(start(s, p)) !== dayOf(s) ||
      !['read', 'bench', 'signed', 'closed', 'stub'].includes(p.stage) ||
      !integer(p.misses, 0, 250) ||
      !integer(p.until, 0, 125) ||
      !integer(p.day, -1, 4) ||
      typeof p.lift !== 'boolean' ||
      typeof p.key !== 'string' ||
      !/^(mail|(?:book|audit)-(?:[1-9]?\d))$/.test(p.key)
    )
      return false
    if (p.key.startsWith('audit-') && !s.reports?.[+p.key.split('-')[1]]) return false
    const q = form(s, p)
    if (
      (q.kind === 'book' && !q.offer) ||
      (q.kind === 'audit' && (!integer(q.stamp, 1, dayOf(s)) || !deps.W.zones[q.z])) ||
      !integer(p.choice, -1, pieces(s, q).length - 1) ||
      (p.lift && q.kind !== 'mail') ||
      (!p.lift && q.kind === 'mail' && p.choice >= 0) ||
      s.t !== p.at + times(q, p) * min ||
      (p.misses && (p.choice < 0 || p.day < 0))
    )
      return false
    if (p.stage === 'read' && (p.misses || p.choice >= 0 || p.day >= 0 || p.lift)) return false
    if ((p.stage === 'closed') !== (!!p.misses && !open(s) && p.stage !== 'signed' && p.stage !== 'stub'))
      return false
    if (['signed', 'stub'].includes(p.stage) && (!match(s, q, p.choice) || wheel(q)[p.day] !== q.stamp))
      return false
    if (p.stage !== 'stub')
      return (
        p.payment === undefined &&
        p.until === (s.access?.addressUntil ?? 14) &&
        (p.stage === 'read' ? choices(s).includes(p.key) : !reason(start(s, p), p.key))
      )
    if (q.kind === 'book') {
      const o = s.access?.placement
      return p.payment === undefined && o?.zone === q.z && o.day === q.stamp && o.fee === q.offer?.fee
    }
    const bill = payment(s, p.payment, q.kind)
    if (!bill || bill.at !== s.t - 180 || bill.amount !== -q.cost * 100) return false
    if (q.kind === 'mail')
      return !!m && m.payment === p.payment && m.loc === p.loc && q.stamp === m.until && p.until - dayOf(s) < 5
    return !!s.reports?.[q.z].checked && s.reports[q.z].until === dayOf(s)
  }
  return Object.freeze({
    act,
    valid,
    name,
    address,
    link,
    hours,
    open,
    closed,
    line,
    reason,
    choices,
    reports,
    ticket,
    date,
    short,
    box,
    first,
    form,
    pieces,
    match,
    wheel,
    spot,
    times,
  })
}
export type PostApi = ReturnType<typeof createPost>
