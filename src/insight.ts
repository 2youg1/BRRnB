import { date, D, H, day as dayOf, when } from './calendar.ts'
import type { WorldState } from './state'
import type { Access, DispatchApi, Trade } from './dispatch'
import type { Interval, WeatherReport } from './weather-report'
import type { LedgerApi } from './ledger'
import type { NightmailApi } from './nightmail'
interface State extends WorldState {
  access?: Access
  nightmail?: number[]
}
type Forecast = Pick<WorldState, 't' | 'l' | 'garage'>
type Notice = { title: string; detail: string; value?: string; go?: string; series?: Reading[]; unit?: string }
type Reading = { label: string; value: number; range?: Interval }
type ForecastActions = { L: LedgerApi; assert(ok: unknown): void; note(): void }
type Dependencies = {
  W: {
    instrument(s: State, k: string): number
    labor(s: State, z: number): { name: string; end: number; remaining: number; notice: string }
    zones: readonly (readonly [string, ...unknown[]])[]
    weather(s: State, t: number): { temp: number; feel: number }
    road(s: State, a: number, b: number): { energy?: { total: number }; min: number; fee: number }
  }
  Climate: { report(s: State): { issued: number; estimate(t: number): Pick<WeatherReport, 'ranges'> } }
  Winter: { windows(s: State): { first: number } }
  Dispatch: DispatchApi
  Trades: {
    all: Trade[]
    amount(q: { pay: number; bonusPay: number; supplies: number }): number
    record(s: State, z: number): { bonusPay: number; supplies: number }
  }
  Supply: {
    keys: string[]
    local(
      s: State,
      key: string,
      z: number
    ): {
      stock: number
      soldHere: boolean
      name: string
      price: number
      next?: { due: number; qty: number }
      origin?: string
    }
  }
  Garage: {
    arrears(s: State): number
    due(s: Forecast): number
    withhold(s: Forecast, api: ForecastActions, at: number, id: string, net: number): void
    collect(s: Forecast, api: ForecastActions): void
  }
  Ledger: LedgerApi
  Solvency: { freeze(s: State): string }
  Pantry: { nutrition(s: State): { message: string; days: number } }
  Frost: { summary(s: State): string }
  Nightmail: NightmailApi
}

export function createInsight(deps: Dependencies) {
  const cost = (n: number) => '¥' + (n / 100).toFixed(n % 100 ? 2 : 0)
  const ago = (t: number) => date(Math.max(0, t)).md
  const series = (s: State, length: number, read: (d: number, i: number) => number) =>
    Array.from({ length: Math.min(length, 101 - dayOf(s)) }, (_, i) => ({
      label: ago(s.t + i * D),
      value: read(dayOf(s) + i, i),
    }))
  function weather(s: State, tier: number) {
    const result: Notice[] = []
    if (tier < 2) return result
    const ultra = tier === 3
    const count = ultra ? 14 : 7
    const report = deps.Climate.report(s)
    function hours(length: number, hour: number, field: 'temp' | 'feel') {
      return Array.from({ length: Math.min(length, 101 - dayOf(s)) }, (_, i) => {
        const at = (dayOf(s) - 1 + i) * D + hour * H
        const label = ago(at)
        if (at <= s.t) return { label, value: deps.W.weather(s, at)[field] }
        const range = report.estimate(at).ranges[field]
        return { label, range, value: Math.round((range[0] + range[1]) / 2) }
      })
    }
    function trend(title: string, rows: Reading[], go?: string) {
      const upcoming = rows.filter((r) => r.range)
      const low = upcoming.length ? upcoming.reduce((a, b) => (b.value < a.value ? b : a)) : null
      const detail = low ? when(report.issued) + ' 发布。' + low.label + ' 预计偏冷。' : '本站实测'
      const value = low?.range ? low.range.join('～') + '°' : rows[0].value + '°'
      result.push({ title, detail, value, series: rows, unit: '°C', go })
    }
    const temps = hours(count, 3, 'temp')
    trend('本区凌晨三点 · ' + temps.length + ' 天', temps, 'nav:weather:info')
    if (ultra) {
      const { first } = deps.Winter.windows(s)
      const date = dayOf(s)
      if (first <= date + 13 && date <= first + 8) {
        const ready = s.berth ? when(s.berth.ready) + ' 生效' : '办理需八天'
        result.push({
          title: '供热切换 · ' + ago((first - 1) * D) + ' 凌晨',
          detail: ready + '。' + (s.berth ? '回执只限登记点。' : '散客登记预计暂停九晚。'),
          value: s.berth ? deps.W.zones[s.berth.zone][0] : '查看留位',
          go: 'nav:winter',
        })
      }
      trend('本区早八点 · 风寒体感', hours(7, 8, 'feel'))
    }
    return result
  }
  function wages(s: State, tier: number) {
    const v = deps.W.labor(s, s.loc)
    const list: Notice[] = [
      {
        title: deps.W.zones[s.loc][0] + ' · ' + v.name,
        detail: tier > 1 ? deps.Dispatch.explain(v) : '现场核验工牌和回执',
        go: 'nav:trade:' + s.loc,
      },
    ]
    if (tier === 1) return list
    const horizon = tier === 3 ? 7 : 2
    const posts = deps.Trades.all.map((j) => ({ j, post: deps.Dispatch.published(s, j.zone) }))
    const relevant = ({ j, post }: (typeof posts)[number], d: number) =>
      post?.open && deps.Dispatch.canApply(s, j.zone, d)
    const slots = series(s, horizon, (d) => posts.filter((p) => relevant(p, d)).length)
    const best = slots.reduce((a, b) => (b.value > a.value ? b : a))
    list.push({
      title: '工期参考 · ' + slots.length + ' 天',
      detail: '沿用最近的招工告示，按回执和退件日期估算。临时轮班、查衣、点名到场再问。',
      value: '最多 ' + best.value + ' 处',
      series: slots,
      unit: ' 处',
      go: 'nav:market',
    })
    if (tier === 3 && dayOf(s) < 100) {
      const tomorrow = dayOf(s) + 1
      const fits = posts
        .filter((p): p is typeof p & { post: NonNullable<typeof p.post> } => !!relevant(p, tomorrow))
        .map(({ j, post }) => {
          const z = j.zone
          const route = deps.W.road(s, s.loc, z)
          const ticket = s.access?.placement
          const fee = ticket?.zone === z && ticket.day === tomorrow ? ticket.fee : 0
          const pay = post.market.price - fee
          const expected = deps.Trades.amount({ pay, ...deps.Trades.record(s, z) })
          return { z, j, post, net: expected - (route.energy?.total ?? route.fee), minutes: route.min }
        })
        .sort((a, b) => b.net - a.net)
      for (const { z, j, post, net, minutes } of fits.slice(0, 2)) {
        list.push({
          title: ago((tomorrow - 1) * D) + ' 参考 · ' + j.name,
          detail:
            deps.W.zones[z][0] +
            ' · 单程 ' +
            minutes +
            ' 分 · ' +
            (j.delay ? j.delay + ' 天后收款' : '现结') +
            '。沿用' +
            post.mark +
            '，已扣路耗、派工联与耗材，明日未核。',
          value: '约 ¥' + net,
          go: 'nav:trade:' + z,
        })
      }
      const paper = s.access?.addressUntil ?? 14
      if (paper - tomorrow < 5)
        list.push({
          title: paper < tomorrow ? '回信退回' : '投递临近到期',
          detail: '招工方要核实收件处。可办代收或领明日派工联。',
          go: 'nav:dispatch',
        })
    }
    return list
  }
  function food(s: State, tier: number) {
    if (tier < 2) return []
    const result: Notice[] = []
    for (const k of deps.Supply.keys.slice(0, tier === 3 ? 5 : 2)) {
      const local = deps.Supply.local(s, k, s.loc)
      const next = local.next
      const pick =
        tier === 3
          ? deps.W.zones
              .flatMap((_, z) => {
                const q = deps.Supply.local(s, k, z)
                const r = deps.W.road(s, s.loc, z)
                return q.stock && q.soldHere
                  ? [{ ...q, z, total: q.price + (r.energy?.total ?? r.fee), min: r.min }]
                  : []
              })
              .sort((a, b) => a.total - b.total || a.min - b.min)[0]
          : null
      const entry = {
        title: local.name + ' · ' + (local.soldHere ? '本区余 ' + local.stock + ' 组' : '本区无门店'),
        detail: next ? '第 ' + next.due + ' 天到货 ' + next.qty + ' 组。' : local.origin + '。',
        value: local.soldHere && local.stock ? '¥' + local.price : '—',
        go: 'nav:supply',
      }
      if (pick) {
        entry.detail += '含单程路耗最低 ' + deps.W.zones[pick.z][0] + ' ¥' + pick.total + '。'
        entry.go = 'nav:area:' + pick.z
      }
      result.push(entry)
    }
    return result
  }
  function account(s: State, tier: number) {
    if (tier < 2) return []
    const q = deps.Ledger.quote(s.l, s.t)
    const list: Notice[] = []
    if (!s.l.debt && !deps.Garage.arrears(s) && !deps.Solvency.freeze(s) && q.available)
      list.push({
        title: '可借 · 28 天',
        detail: '总息 ' + ((q.rate ?? 0) / 100).toFixed(2) + '% · 额度每天重算',
        value: cost(q.available),
      })
    if (tier === 3) {
      const copy = { t: s.t, l: structuredClone(s.l), garage: structuredClone(s.garage) }
      const api = {
        L: deps.Ledger,
        assert: (ok: unknown) => {
          if (!ok) throw Error('预估账目冲突。')
        },
        note: () => {},
      }
      const from = copy.l.entries.length
      const balance = series(s, 7, (d) => {
        const end = d * D - 1
        while (deps.Garage.due(copy) <= end) {
          copy.t = deps.Garage.due(copy)
          deps.Ledger.settle(copy.l, copy.t, (at, id, net) => deps.Garage.withhold(copy, api, at, id, net))
          deps.Garage.collect(copy, api)
        }
        copy.t = end
        deps.Ledger.settle(copy.l, copy.t, (at, id, net) => deps.Garage.withhold(copy, api, at, id, net))
        return Math.round(deps.Ledger.mobile(copy.l) / 100)
      })
      const charges = copy.l.entries
        .slice(from)
        .filter((v) => v.amount < 0)
        .reduce((n, v) => n - v.amount, 0)
      const future = balance[balance.length - 1]
      list.push({
        title: '逐日电子余额 · ' + balance.length + ' 天',
        detail: '已计待结工资、手机账单和车款分期。预扣 ' + cost(charges) + '，不含新增消费。',
        value: '¥' + future.value,
        series: balance,
        unit: ' 元',
        go: 'nav:wallet',
      })
      const gross = s.l.pending.reduce((n, v) => n + v.amount, 0)
      if (gross)
        list.push({
          title: '最早收款',
          detail: when(s.l.pending[0].due) + ' · ' + s.l.pending[0].label,
          value: cost(s.l.pending[0].amount),
        })
    }
    return list
  }
  function intel(s: State, k: string) {
    const tier = deps.W.instrument(s, k)
    if (!tier) return []
    if (k === 'info') return weather(s, tier)
    if (k === 'bank') return account(s, tier)
    if (k === 'jobs') return wages(s, tier)
    if (k === 'shop') return food(s, tier)
    if (k === 'body' && tier >= 2) {
      const diet = deps.Pantry.nutrition(s)
      const cold = deps.Frost.summary(s)
      return [
        { title: '五日餐盘', detail: diet.message, value: diet.days + ' 天', go: 'nav:pantry' },
        ...(tier === 3 ? [{ title: '复温记录', detail: cold, value: '观察', go: 'nav:vitals:body' }] : []),
      ]
    }
    if (k === 'fun' && tier === 3 && s.nightmail?.length)
      return [
        {
          title: '留声柜 · 私人收件',
          detail: '从《' + deps.Nightmail.edition(s.nightmail[0])?.title + '》开始。',
          value: s.nightmail.length + ' 期',
        },
      ]
    return []
  }
  return Object.freeze({ intel })
}
export type InsightApi = ReturnType<typeof createInsight>
