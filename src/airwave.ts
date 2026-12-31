import type { WorldState, SeedApi } from './state'
import type { NightmailApi } from './nightmail'
import { day as dayOf, when, clock, D, H, end as season } from './calendar.ts'
import { assertRule } from './rejection.ts'
export type RadioTicket = {
  at: number
  zone: number
  paper: number
  back: boolean
  clips: number
  marks: number[]
  sent?: number
  read?: number
}
export type Radio = { dial: number; rev: number; tickets: RadioTicket[] }
export type AirwaveShift = { from: 'radio' | 'cabin' }
interface State extends WorldState {
  airwave?: Radio
  airwaveShift?: AirwaveShift
  lottery?: { tickets: unknown[]; open?: unknown }
}
type Zones = readonly (readonly [string, ...unknown[]])[]
type Dependencies = {
  W: {
    forecast(s: State): { storm: boolean }
    weather(s: State, t: number, z: number): { sky: string; storm: boolean; gust: number }
    instrument(s: State, key: string): number
    power(s: State): { usable: number }
    daylight(s: State): boolean
    zones: Zones
  }
  WorldSeed: SeedApi
  Nightmail: NightmailApi
  Haven: { report(s: State, z: number, d: number): { alert: string; water: string; heat: string } }
  Parking: { impounded(s: State): boolean; hours(s: State): number }
  Garage: { model(s: State): string }
  Energy: { status(s: State): { ev: boolean; usable: number } | null }
  Disruption: { grid(s: State): { power: number; signal: number; road: number } }
  Ledger: { network(s: State): { extra: number } }
  Shangnanze: { network(zones: Zones, storm: boolean): { via: string; bridge?: boolean; km: number }[][] }
  Lottery: { serial(n: number): string }
}
type Actions = {
  assert: (ok: unknown, msg: string) => asserts ok
  advance: (s: State, min: number) => void
  note: (s: State, title: string, text: string) => void
  energy: (s: State, value: number, kind: string) => void
}

export function createAirwave(deps: Dependencies) {
  const stations = (
    [
      ['早港', 886, '码头早班'],
      ['环线', 924, '沿江干线'],
      ['暮城', 968, '万家灯火'],
      ['雪线', 1013, '深冬信号'],
      ['夜泊', 1061, '过夜车场'],
      ['夜巡', 901, '交班以前'],
      ['背风', 942, '车窗内侧'],
      ['候车', 987, '中途休息'],
      ['过磅', 1035, '货场钟声'],
      ['近岸', 1078, '季末回声'],
    ] as const
  ).map(([name, fm, program]) => ({ name, fm, dial: (fm / 10).toFixed(1), program }))
  const night = stations[4]
  const integer = (n: number, lo: number, hi: number) => Number.isSafeInteger(n) && lo <= n && n <= hi
  const ticket = (s: State) => s?.airwave?.tickets.at(-1)
  const late = (t: number) => t % D >= 22 * H || t % D < 5 * H
  const day = (t: number) => Math.floor(t / D)
  const ready = (s: State) => !!ticket(s)?.sent && !ticket(s)?.read && late(s.t)
  const waiting = (s: State) => ready(s) && !issue(s, true)
  const label = (s: State) =>
    waiting(s)
      ? '夜泊 · 有回信'
      : ticket(s)?.read
        ? '旧票与回信'
        : ticket(s)?.sent
          ? '夜泊回信　22:00–05:00'
          : '手拧调频 · 旧票记路况'
  const next = (s: State) => !!ticket(s)?.read && day(ticket(s)?.read ?? 0) < day(s.t)
  const parked = (s: State) =>
    s.mode === 'city' &&
    !s.journey &&
    !s.bench &&
    !s.shift &&
    !s.loaded &&
    !s.vendor?.shift &&
    !s.parking?.hold &&
    !deps.Parking.impounded(s) &&
    deps.Garage.model(s) !== 'none'
  const tunnel = (q: { a: { bay?: unknown }; road: string }) => !q.a.bay && /隧道/.test(q.road)
  function reception(s: State) {
    const vehicle = deps.Energy.status(s)
    const grid = deps.Disruption.grid(s)
    const off = vehicle?.ev && !vehicle.usable ? '车载电源已断' : grid.power < 0.38 ? '转播站停电' : ''
    const weak = grid.signal < 0.75
    return { off, weak, gain: off ? 0 : weak ? 0.45 : 1 }
  }
  function notice(s: State) {
    const here = deps.Haven.report(s, s.loc, 0)
    const tomorrow = dayOf(s) < 100 && deps.Haven.report(s, s.loc, 1)
    const present = here.alert ? '今日 · ' + here.alert.split(' · ')[0] : ''
    const outlook =
      tomorrow &&
      (tomorrow.alert.split(' · ')[0] ||
        (deps.W.instrument(s, 'info') ? tomorrow.water : tomorrow.water + '，' + tomorrow.heat))
    return [present, outlook && '明日 · ' + outlook].filter(Boolean).join('　')
  }
  function stub(s: State, index: number, at: number) {
    if (index === -1) return { name: '北岸精工', type: '换班车票', stamp: '已检' }
    const bill = s.l.entries[index]
    if (!bill || bill.at > at || bill.amount >= 0) return null
    if (bill.label.startsWith('临停车票 · ') && bill.at + deps.Parking.hours({ ...s, t: bill.at }) * H <= at)
      return {
        name: bill.label.slice(7, 22),
        type: '停车日票',
        stamp: '过期',
        until: bill.at + deps.Parking.hours({ ...s, t: bill.at }) * H,
      }
    if (bill.label.startsWith('旧市票款 · ') && s.lottery) {
      const n = Number(bill.label.slice(-5))
      const serial = deps.Lottery.serial(n)
      if (
        n > 0 &&
        n <= s.lottery.tickets.length - Number(!!s.lottery.open) &&
        s.history.some((e) => e.at <= at && e.title.startsWith(serial + ' · '))
      )
        return { name: serial, type: '旧市刮票', stamp: '核销' }
    }
    return null
  }
  function fresh(s: State, tickets: RadioTicket[]) {
    const used = new Set(tickets.map((q) => q.paper))
    let paper = s.l.entries.length - 1
    while (paper >= 0 && (used.has(paper) || !stub(s, paper, s.t))) paper--
    return { at: s.t, zone: s.loc, paper, back: false, clips: 0, marks: [-1, -1] }
  }
  function options(draw: (n: number) => number, list: string[], value: string) {
    const pool = list.filter((v) => v !== value)
    const choices = Array.from({ length: 2 }, () => pool.splice(draw(pool.length), 1)[0])
    choices.splice(draw(3), 0, value)
    return choices
  }
  function report(s: State, q = ticket(s)) {
    assertRule(q)
    const { at, zone } = q
    const then = { ...s, t: at, loc: zone }
    const draw = deps.WorldSeed.stream(s.seed, 'airwave.report', day(at), zone)
    const band = stations.filter((v) => v !== night)
    const first = band.splice(draw(band.length), 1)[0]
    const second = band[draw(band.length)]
    const weather = deps.W.weather(then, at, zone)
    const roads = deps.Shangnanze.network(deps.W.zones, deps.W.forecast(then).storm)
    const links = roads[zone].flatMap((r, i) => (r.via && !r.via.includes(' › ') ? [i] : []))
    const to = links[draw(links.length)]
    const edge = roads[zone][to]
    const road = edge.via
    const condition = edge.bridge
      ? '桥线绕行'
      : deps.Disruption.grid(then).road < 0.38
        ? '支路限行'
        : weather.storm
          ? '冻雨'
          : weather.sky === '小雪'
            ? '飘雪'
            : weather.gust >= 12 && /桥|江|湾|岭/.test(road)
              ? '横风'
              : /隧道/.test(road)
                ? '隧道弱讯'
                : deps.W.daylight(then)
                  ? '日间行车'
                  : '夜间行车'
    const names = [...new Set(roads.flatMap((r) => r.map((e) => e.via.split(' › ')[0]).filter(Boolean)))]
    const choices = [
      options(draw, names, road),
      options(
        draw,
        ['桥线绕行', '支路限行', '冻雨', '飘雪', '横风', '隧道弱讯', '日间行车', '夜间行车'],
        condition
      ),
    ]
    const target = deps.W.zones[to][0]
    const clips = [
      '……往' + target + '，走' + road + '。续报转 ' + second.dial + '……',
      '……' +
        condition +
        '。' +
        (condition === '桥线绕行' ? '绕行线还在用。' : '往' + target + '方向，全段 ' + edge.km + ' 公里。'),
    ]
    return { first, second, road, condition, target, choices, clips }
  }
  const desired = (q: RadioTicket, r: ReturnType<typeof report>) =>
    q.sent ? night : q.clips ? r.second : r.first
  const match = (q: RadioTicket, r: ReturnType<typeof report>, i: number) =>
    r.choices[i][q.marks[i]] === (i ? r.condition : r.road)
  const message = (q: RadioTicket, r: ReturnType<typeof report>) =>
    when(q.at) + ' · ' + r.road + '往' + r.target + '，' + r.condition + '。' + clock(q.sent ?? 0) + ' 发往夜泊。'
  function issue(s: State, reading: boolean) {
    if (s.phoneOff) return '手机关着，先开机。'
    if (deps.W.power(s).usable < cost(s, reading)) return '手机快没电了，充好再来。'
    if (reception(s).off) return reception(s).off + '，换个地方再试。'
    return ''
  }
  const cost = (s: State, reading: boolean) => (reading ? 6 : 8) + deps.Ledger.network(s).extra
  function act(s: State, action: string, value: string, api: Actions) {
    const { advance, note, energy } = api
    if (action === 'enter') {
      api.assert(parked(s) && !s.airwaveShift && (value === 'radio' || value === 'cabin'), '先回到自己的车里。')
      s.airwaveShift = { from: value }
      s.airwave ??= { dial: 880, rev: 0, tickets: [fresh(s, [])] }
      return
    }
    const p = s.airwave
    api.assert(p && s.airwaveShift && parked(s), '先把车停稳。')
    api.assert(typeof value === 'string', '手上的票已经换过了。')
    const [rev, arg, ...extra] = value.split('.')
    api.assert(
      rev === String(p.rev) && !extra.length && (arg !== undefined) === ['dial', 'write'].includes(action),
      '手上的票已经换过了。'
    )
    p.rev++
    if (action === 'leave') {
      delete s.airwaveShift
      return
    }
    const q = ticket(s)
    assertRule(q)
    if (action === 'next') {
      api.assert(next(s), '今天的回信已经夹好了。')
      p.tickets.push(fresh(s, p.tickets))
      return
    }
    const receptionNow = reception(s)
    if (action === 'dial') {
      api.assert(integer(+arg, 880, 1080) && arg === String(+arg) && p.dial !== +arg, '调谐针没动。')
      p.dial = +arg
      return
    }
    const r = report(s, q)
    const spend = (seconds: number) => {
      const end = s.t + seconds
      const midnight = (day(s.t) + 1) * D
      const close = action === 'read' && s.t % D < 5 * H ? midnight - 19 * H : season
      const until = Math.min(end, close)
      while (s.t < until) {
        const hour = (Math.floor(s.t / H) + 1) * H
        const stop = Math.min(until, hour)
        advance(s, (stop - s.t) / 60)
        if (!parked(s)) {
          delete s.airwaveShift
          return false
        }
        if (s.t !== stop || (action !== 'write' && reception(s).off)) return false
      }
      return s.t === end
    }
    if (action === 'record') {
      api.assert(q.clips < 2 && !receptionNow.off, receptionNow.off || '两段都录下来了。')
      const target = desired(q, r)
      api.assert(p.dial === target.fm, '只有沙沙声。刻度要对准 ' + target.dial + '。')
      if (spend(receptionNow.weak ? 24 : 12) && !reception(s).off) q.clips++
      return
    }
    if (action === 'flip') {
      api.assert(!q.sent, '票根已经钉上去了。')
      q.back = !q.back
      return
    }
    if (action === 'write') {
      api.assert(q.back && !q.sent && /^[01][0-2]$/.test(arg), '把票翻到背面。')
      const i = +arg[0],
        choice = +arg[1]
      api.assert(i < q.clips && q.marks[i] !== choice, '先听听这一段。')
      if (spend(6)) q.marks[i] = choice
      return
    }
    const reading = action === 'read'
    if (reading) {
      api.assert(ready(s), '夜泊回信只在 22:00–05:00 转发。')
      api.assert(p.dial === night.fm, '回信在夜泊台，调到 ' + night.dial + '。')
    } else {
      api.assert(action === 'send' && !q.sent && q.back && q.clips === 2, '两段路报要写在同一面。')
      api.assert(match(q, r, 0), '路名跟头一段对不上。再听一遍录音。')
      api.assert(match(q, r, 1), '路况记岔了。再听一遍续报。')
    }
    const why = issue(s, reading)
    api.assert(!why, why)
    const start = s.t
    const transfer = cost(s, reading)
    const seconds = receptionNow.weak ? 40 : 20
    const complete = spend(seconds)
    const used = Math.min(transfer, (transfer * (s.t - start)) / seconds, deps.W.power(s).usable)
    if (used > 0) energy(s, used, 'call')
    if (!s.airwaveShift) return
    if (!complete || !deps.W.power(s).usable || reception(s).off || (reading && !late(s.t))) {
      note(s, '电台断讯', !deps.W.power(s).usable ? '手机黑了屏，票还在。' : '信号断了，票还在。')
      return
    }
    if (reading) {
      q.read = s.t
      note(s, '夜泊回信', deps.Nightmail.reply(s, q, r))
    } else {
      q.sent = s.t
      note(s, '废票背面', message(q, r))
    }
  }
  const fields = (obj: unknown, keys: string[]) =>
    obj && typeof obj === 'object' && !Array.isArray(obj) && Object.keys(obj).every((k) => keys.includes(k))
  function valid(s: State) {
    const p = s.airwave,
      u = s.airwaveShift
    if (p === undefined)
      return u === undefined && !s.history.some((e) => e.title === '废票背面' || e.title === '夜泊回信')
    if (
      !fields(p, ['dial', 'rev', 'tickets']) ||
      !integer(p.dial, 880, 1080) ||
      !integer(p.rev, 0, Number.MAX_SAFE_INTEGER - 1) ||
      !Array.isArray(p.tickets) ||
      !integer(p.tickets.length, 1, 100) ||
      s.mode === 'office'
    )
      return false
    if (u !== undefined && (!fields(u, ['from']) || !['radio', 'cabin'].includes(u.from) || !parked(s)))
      return false
    const papers = new Set()
    const receipts = s.history.filter((e) => e.title === '废票背面' || e.title === '夜泊回信')
    const recorded = (at: number, title: string, text: string) => {
      const row = receipts.shift()
      return row?.at === at && row.title === title && row.text === text
    }
    let last = -1
    for (const q of p.tickets) {
      if (
        !fields(q, ['at', 'zone', 'paper', 'back', 'clips', 'marks', 'sent', 'read']) ||
        !integer(q.at, 0, s.t) ||
        day(q.at) <= last ||
        !integer(q.zone, 0, deps.W.zones.length - 1) ||
        !integer(q.paper, -1, s.l.entries.length - 1) ||
        !stub(s, q.paper, q.at) ||
        papers.has(q.paper) ||
        typeof q.back !== 'boolean' ||
        !integer(q.clips, 0, 2) ||
        !Array.isArray(q.marks) ||
        q.marks.length !== 2 ||
        q.marks.some((m, i) => !integer(m, -1, i < q.clips ? 2 : -1))
      )
        return false
      if (q.paper >= 0) papers.add(q.paper)
      if (q.sent !== undefined) {
        const r = report(s, q)
        if (
          !q.back ||
          q.clips !== 2 ||
          !match(q, r, 0) ||
          !match(q, r, 1) ||
          !integer(q.sent, q.at + 56, s.t) ||
          !recorded(q.sent, '废票背面', message(q, r))
        )
          return false
        if (q.read !== undefined && !recorded(q.read, '夜泊回信', deps.Nightmail.reply(s, q, r))) return false
      }
      if (q.read !== undefined) {
        if (!q.sent || !integer(q.read, q.sent + 20, s.t) || !late(q.read)) return false
        last = day(q.read)
      } else if (q !== ticket(s)) return false
    }
    return !receipts.length
  }
  return Object.freeze({
    stations,
    ticket,
    ready,
    waiting,
    label,
    next,
    parked,
    tunnel,
    reception,
    notice,
    stub,
    report,
    desired,
    issue,
    act,
    valid,
  })
}
export type AirwaveApi = ReturnType<typeof createAirwave>
