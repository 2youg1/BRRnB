import { D, date, minute as minuteOf, clock } from './calendar.ts'
import { assertRule } from './rejection.ts'
import type { LedgerEntry, WorldState } from './state'
import type { DisruptionApi } from './disruption'
interface State extends WorldState {
  access?: NonNullable<WorldState['access']> & { cuff?: string }
}
type Actions = { note(s: State, title: string, message: string): void }
type Display = {
  row(go: string, name: string, detail: string, price: string): string
  note(text: string): string
  line(name: string, value: string): string
}
type Dependencies = {
  Garage: { model(s: State): string }
  Pressures: { has(s: State, key: string): boolean }
  Dispatch: { dirty(s: State): boolean }
  Disruption: Pick<DisruptionApi, 'grid'>
  street(zone: number): string
}

export function createCommute(deps: Dependencies) {
  const lines: Partial<Record<number, [number, string]>> = {
    10: [4, '智港南门班车牌'],
    15: [16, '冰江停车楼西口'],
    23: [18, '会展后街卸货口'],
  }
  const shifts = [425, 485]
  const walk = 5
  const fare = 5
  const washName = '南湾早班 · 袖口快洗'
  const washCharge = '南湾早班 · 袖口快洗投币'
  const cleaning = 10
  const depositMinute = 2
  const fee = 9
  const eligible = (s: State) =>
    deps.Garage.model(s) === 'none' &&
    !s.job &&
    !s.loaded &&
    !s.shift &&
    !s.bench &&
    !s.journey &&
    !s.vendor?.shift
  function board(s: State, z = s.loc) {
    const line = lines[z]
    if (!line || !eligible(s)) return null
    const [to, stop] = line
    const sign = deps.street(to) + '早班线'
    const minute = minuteOf(s)
    const left = shifts.find((m) => m >= minute + walk)
    const off = deps.Pressures.has(s, 'ferries') && Number(date(s.t).md.slice(3, 5)) % 2 === 0
    const depart = left && !off ? Math.floor(s.t / D) * D + left * 60 : 0
    const wait = depart && left ? left - minute - walk : 0
    const available = !!depart && wait + walk < 20
    const text =
      stop +
      ' · 07:05、08:05 发车，单程 ¥' +
      fare +
      '。' +
      (off
        ? '今天直达车停班，改乘普通公交。'
        : !depart
          ? '已收班，改乘普通公交。'
          : available
            ? '走到站牌 ' + walk + ' 分钟' + (wait ? '，再候车 ' + wait + ' 分钟' : '，到站就发车') + '。'
            : '发车前 5 至 19 分钟可走接驳，当前走普通公交。')
    return { from: z, to, stop, sign, depart, walk, wait, available, text }
  }
  function route<Route extends { bus?: boolean; min: number; notice?: string }>(
    s: State,
    from: number,
    to: number,
    regular: Route,
    loaded = false
  ) {
    if (!regular.bus || loaded || lines[from]?.[0] !== to) return regular
    const trip = board(s, from)
    if (!trip?.available) return regular
    const { stop, sign, depart, walk, wait } = trip
    const ride = regular.min - 20
    if (ride < 1) return regular
    const min = walk + wait + ride
    const shuttle = { from, to, stop, sign, depart, walk, wait, ride, min, fee: fare }
    const notice = [trip.text, '车上 ' + ride + ' 分钟。', regular.notice].filter(Boolean).join(' ')
    return { ...regular, fee: fare, min, shuttle, notice }
  }
  const payment = (r: LedgerEntry) => r.kind === 'cash' && r.amount === -fee * 100
  const issued = (r: LedgerEntry) => r.at + (cleaning - depositMinute) * 60
  function valid(s: State) {
    const code = s.access?.cuff
    return (
      code === undefined ||
      (typeof code === 'string' &&
        s.l.entries.some(
          (r) =>
            r.id === code &&
            r.label === washCharge &&
            payment(r) &&
            issued(r) <= s.t &&
            s.history.some((event) => event.at === issued(r) && event.title === washName)
        ))
    )
  }
  function until(s: State) {
    const rows = s.l?.entries || []
    for (let i = rows.length - 1; i >= 0; i--) {
      const r = rows[i]
      const end = r.at + (cleaning + 120) * 60
      if (end <= s.t) break
      if (!payment(r)) continue
      if (r.label === washName && s.t >= r.at + cleaning * 60) return end
      if (r.label === washCharge && r.id === s.access?.cuff && issued(r) <= s.t)
        return s.t < issued(r) + 120 * 60 ? issued(r) + 120 * 60 : 0
    }
    return 0
  }
  function quick(s: State) {
    const close = until(s)
    const outage = s.loc === 11 && (deps.Pressures.has(s, 'linen') || deps.Disruption.grid(s, 11).water < 0.55)
    const hours = s.t % D >= 390 * 60 && (s.t % D) + cleaning * 60 <= 500 * 60
    const reason =
      s.loc !== 11
        ? '只在南湾科创园受理。'
        : s.mode !== 'city' || s.loaded || s.job || s.shift || s.bench || s.journey
          ? '先把手上的工作交清。'
          : close
            ? '快洗小票还有效。'
            : !deps.Dispatch.dirty(s)
              ? '袖口还算干净。'
              : outage
                ? '今天减供，快洗机停用。'
                : !hours
                  ? '06:30 开机，08:10 收最后一件。'
                  : ''
    return {
      name: washName,
      label: washCharge,
      running:
        s.loc === 11 && !outage && (hours || (s.laundryShift?.job === 'self' && s.laundryShift.key === 'cuff')),
      fee,
      min: cleaning,
      until: s.t + (cleaning + 120) * 60,
      reason,
      detail: '只洗袖口，工地签到认小票两小时。整件送洗另办。',
    }
  }
  function stamp(s: State, api: Actions) {
    const row = s.l.entries.find((r) => r.label === washCharge && payment(r) && issued(r) === s.t)
    assertRule(row && s.access && row.id !== s.access.cuff, '对不上这张投币回单。')
    s.access.cuff = row.id
    api.note(s, washName, '小票贴在袖口。' + clock(until(s)) + ' 前签到有效，跑平台仍得换洗整件。')
  }
  function counter(s: State, ui: Display) {
    const end = until(s)
    if (end) return ui.line('袖口快洗 · 现场签到', clock(end) + ' 到期')
    if (s.loc !== 11) return ''
    const q = quick(s)
    if (!deps.Dispatch.dirty(s)) return ''
    return q.reason
      ? ui.note(q.name + ' · ' + q.reason)
      : ui.row('nav:laundry', q.name, q.min + ' 分钟 · ' + q.detail, '进店 ¥' + q.fee)
  }
  function view(s: State, ui: Pick<Display, 'row'>) {
    const q = board(s)
    if (!q) return ''
    return ui.row('nav:area:' + q.to, q.sign, q.text, q.available ? '¥' + fare : '看站牌')
  }
  return Object.freeze({ board, route, view, quick, stamp, valid, counter, until })
}
export type CommuteApi = ReturnType<typeof createCommute>
