import { clock, D, day, end, H, when } from './calendar.ts'
import {
  capacity,
  dockMinutes,
  docks,
  exitIssue,
  handedOver,
  hasNewHeater,
  issue,
  orderOf,
  packOf,
  pickupMinutes,
  plans,
  powerStatus,
  preheat,
  shops,
  vehicleLot,
  workshopOpen,
  type BatteryInvoice,
  type BatteryOrder,
  type BatteryPack,
  type OrderKind,
  type PowerEntry,
  type VehicleLedger,
  type VehiclePowerState as State,
} from './vehicle-power.ts'

type Grid = { power: number; demand: number; industry: number; rail: number; road: number }
type Tender = 'mobile' | 'paper' | 'mix'
type Dependencies = {
  windows(s: State): { first: number; last: number }
  grid(s: State, zone: number, day: number): Grid
  freight(s: State, zone: number, day: number): { level: number }
  links(zone: number): { depot: number; rail: number }
  roads(zone: number): readonly { min: number }[]
  roadMinutes(s: State, zone: number): number
  stationDelay(s: State, zone: number): number
  zoneName(zone: number): string | undefined
  seedAt(seed: State['seed'], index: number, name: string): number
  low(s: State, day: number): number
  model(s: State): string
  owned(s: State): string
  reset(s: State): void
  post(
    ledger: VehicleLedger,
    id: string,
    label: string,
    amount: number,
    at: number,
    notes: number,
    channel: Tender
  ): boolean
}
type Transactions = {
  assert(condition: unknown, reason: string): asserts condition
  pay(s: State, name: string, fee: number): void
  advance(s: State, minutes: number): void
  note(s: State, title: string, detail: string): void
}
type Rotation = { day: number; zone: number; start: number; until: number; issued: number; alternate: number }
const codes = { 'order-new': 'new', 'order-used': 'used', 'order-rent': 'rent', upgrade: 'upgrade' } as const
type Reservation = keyof typeof codes
type BatteryAction = Reservation | 'collect' | 'cancel' | 'return'
type Quote = { name: string; fee: number; min: number; reason: string; detail: string }
type OrderQuote = Quote & {
  a: Reservation
  kind: OrderKind
  zone: number
  ready: number
  depot: number
  delay: number
  total: number
  deposit: number
}
export type BatteryOffer =
  | OrderQuote
  | (Quote & { a: 'collect'; total: number; deposit: number })
  | (Quote & { a: 'cancel'; refund: number })
  | (Quote & { a: 'return'; refund: number; desk: boolean })

const handles = (a: string): a is BatteryAction =>
  Object.hasOwn(codes, a) || a === 'collect' || a === 'cancel' || a === 'return'
const local = (s: Pick<State, 'loc' | 't'>) => shops.includes(s.loc) && workshopOpen(s)
const actions = { order: '预订', collect: '领取', cancel: '撤单', return: '退押' }
const label = ({ action, kind }: BatteryInvoice) => '驻车电源 · ' + actions[action] + plans[kind].name
const orderMinutes = 15
const cancelMinutes = 5
const returnMinutes = (desk: boolean) => (desk ? 35 : 110)
const refundDeposit = (desk: boolean) => plans.rent.deposit - (desk ? 0 : 90)
const cancellation = (order: BatteryOrder, t: number) => order.paid - (t < order.ready ? 20 : 60)
const channelOf = (notes: number, amount: number): Tender =>
  notes === 0 ? 'mobile' : notes === amount ? 'paper' : 'mix'
function tender(r: PowerEntry, amount: number) {
  const notes = Math.min(amount, -(r.notes || 0)) || 0
  return { notes, channel: channelOf(notes, amount) }
}

function invoice(s: State, q: BatteryOffer): BatteryInvoice {
  const lot = vehicleLot(s)
  if ('kind' in q) return { action: 'order', lot, kind: q.kind, zone: q.zone, ready: q.ready }
  const { pack, order } = powerStatus(s)
  if (q.a === 'return') {
    if (pack?.kind !== 'rent') throw new Error('缺少租用电池的交付凭据。')
    return { action: q.a, lot, kind: pack.kind, zone: s.loc, desk: q.desk, source: pack.id }
  }
  if (!order) throw new Error('缺少电池预订单。')
  return { action: q.a, lot, kind: order.kind, zone: s.loc, source: order.id }
}

function attach(s: State, meta: BatteryInvoice) {
  const row = s.l.entries.at(-1)
  if (!row) throw new Error('缺少驻车电源收支凭据。')
  row.housePower = meta
}

export function createHousePower(deps: Dependencies) {
  const workshop = (z: number) => deps.zoneName(z) + '工坊'
  function rotation(s: State, date = day(s)): Rotation | null {
    const { first, last } = deps.windows(s)
    if (date < first || date > last) return null
    const serviced = new Set<number>()
    let zone: number | undefined
    for (let d = first; d <= date; d++) {
      let strain = 0
      zone = undefined
      for (const z of docks) {
        if (serviced.has(z)) continue
        const { power, demand } = deps.grid(s, z, d)
        if (power >= 0.55 || demand < 0.78 || demand - power <= strain) continue
        strain = demand - power
        zone = z
      }
      if (zone !== undefined) serviced.add(zone)
    }
    if (zone === undefined) return null
    const midnight = (date - 1) * D
    const start = midnight + 11 * H
    const until = start + 4 * H
    const issued = midnight - D + 6 * H
    const road = deps.roads(zone)
    const alternate = docks.filter((z) => z !== zone).sort((a, b) => road[a].min - road[b].min || a - b)[0]
    return { day: date, zone, start, until, issued, alternate }
  }
  function rotationText(q: Rotation) {
    return (
      deps.zoneName(q.zone) +
      '驻车桩检修公告 · ' +
      when(q.start) +
      ' 至 ' +
      clock(q.until) +
      ' 暂停补电。临时接待点 · ' +
      deps.zoneName(q.alternate) +
      '。'
    )
  }
  function posted(s: State) {
    return [day(s), day(s) + 1]
      .map((date) => rotation(s, date))
      .filter((q): q is Rotation => q !== null && q.issued <= s.t && s.t < q.until)
  }
  function chargeIssue(s: State, min: number) {
    const q = rotation(s)
    if (!q || q.zone !== s.loc || s.t >= q.until || s.t + min * 60 <= q.start) return ''
    return rotationText(q)
  }
  function openDocks(s: State) {
    const q = rotation(s)
    if (!q || s.t >= q.until) return docks
    const arrival = s.t + deps.roadMinutes(s, q.zone) * 60
    const missing = Math.max(0, capacity(s) - (s.retrofit?.power || 0))
    const duration = dockMinutes(missing, deps.stationDelay(s, q.zone), preheat(s).min)
    return arrival >= q.until || arrival + duration * 60 <= q.start ? docks : docks.filter((z) => z !== q.zone)
  }
  function shipment(s: State, z: number) {
    const { depot, rail } = deps.links(z)
    const road = deps.roads(depot)[z]
    const stages =
      2 +
      Number(road.min > 30) +
      Number(deps.seedAt(s.seed, 51933 + z, 'cell.delivery') % 3 === 2 || road.min > 45)
    const start = day(s)
    let left = stages * 100
    let d = start
    while (left > 0 && d < end / D) {
      d++
      const stop = Math.max(deps.freight(s, depot, d).level, deps.freight(s, z, d).level)
      if (stop === 2) continue
      const origin = deps.grid(s, depot, d)
      const line = deps.grid(s, rail, d)
      const shop = deps.grid(s, z, d)
      const flow = Math.min(
        1,
        origin.industry / 0.82,
        line.rail / 0.77,
        origin.road / 0.8,
        shop.road / 0.8,
        shop.power / 0.78
      )
      const low = deps.low(s, d)
      const share = low <= -36 ? 0.58 : low <= -30 ? 0.78 : 1
      left -= Math.floor(flow * share * (stop === 1 ? 65 : 100))
    }
    const ready = left > 0 ? end : (d - 1) * D + 8 * H
    return { depot, ready, delay: d - start - stages }
  }
  function offer(s: State, a: Reservation): OrderQuote
  function offer(s: State, a: string): BatteryOffer | null
  function offer(s: State, a: string): BatteryOffer | null {
    if (!handles(a)) return null
    const { order, pack, deposit } = powerStatus(s)
    const busy = s.loaded || s.shift || s.bench || s.journey || s.cooking || s.vendor?.shift
    const blocked = busy ? '先把手里的工作交了。' : ''
    const deadline = (min: number) => (s.t + min * 60 >= end ? '入春前办不完了。' : '')
    if (a === 'cancel') {
      if (!order) return null
      const refund = cancellation(order, s.t)
      return {
        a,
        name: '撤销预订',
        fee: 0,
        refund,
        min: cancelMinutes,
        reason: blocked || deadline(cancelMinutes),
        detail: '退回 ¥' + refund + '，扣除备货费 ¥' + (order.paid - refund) + '。',
      }
    }
    if (a === 'return') {
      if (!deposit) return null
      const desk = local(s) && deps.model(s) !== 'none'
      const min = returnMinutes(desk)
      return {
        a,
        name: desk ? '交回租用电池' : '预约上门回收',
        fee: 0,
        refund: refundDeposit(desk),
        desk,
        min,
        reason: blocked || deadline(min),
        detail: desk ? '押金原路退回，未用租期不折现。' : '押金扣 ¥90 取件。四处工坊 08:00 至 18:00 到店全退。',
      }
    }
    const noCar = deps.model(s) === 'none' ? '手头没有车。' : ''
    if (a === 'collect') {
      if (!order) return null
      const { kind, zone, ready, until, total, paid, deposit } = order
      const reason =
        blocked ||
        noCar ||
        deadline(pickupMinutes(kind)) ||
        (s.t >= until
          ? '留货期已过，先撤单。'
          : s.t < ready
            ? '还在运送。'
            : s.loc !== zone
              ? '请去' + workshop(zone) + '。'
              : !workshopOpen(s)
                ? '工坊 08:00 至 18:00 接件。'
                : !s.retrofit?.installed.cell
                  ? '先装好驻车电源座。'
                  : '')
      return {
        a,
        name: '领取' + plans[kind].name,
        fee: total - paid,
        total,
        deposit,
        min: pickupMinutes(kind),
        reason,
        detail:
          workshop(zone) +
          ' · 交付七成电。' +
          (deposit ? '租期从交付时算 30 天，含可退押金 ¥' + deposit + '。' : ''),
      }
    }
    const kind = codes[a]
    const plan = plans[kind]
    const zone = shops.includes(s.loc)
      ? s.loc
      : shops.slice().sort((x, y) => deps.roadMinutes(s, x) - deps.roadMinutes(s, y))[0]
    const { ready: delivery, depot, delay } = shipment(s, zone)
    const reason =
      blocked ||
      noCar ||
      (order
        ? '先处理已有预订单。'
        : kind === 'upgrade'
          ? pack?.kind === 'used'
            ? ''
            : '只收本车的翻新包。'
          : pack
            ? '车上已经装有电池。'
            : '') ||
      (delivery + pickupMinutes(kind) * 60 >= end ? '这批货入春前到不了。' : '')
    const terms = plan.deposit
      ? '租 30 天 ¥760，押金 ¥1200。'
      : kind === 'upgrade'
        ? '原包抵 ¥1000，交旧取新。'
        : ''
    return {
      a,
      kind,
      zone,
      ready: delivery,
      depot,
      delay,
      name: '预订' + plan.name,
      fee: plan.paid,
      total: plan.total,
      deposit: plan.deposit,
      min: orderMinutes,
      reason,
      detail:
        plan.capacity / 200 +
        ' kWh · ' +
        terms +
        '总计 ¥' +
        plan.total +
        '，预付 ¥' +
        plan.paid +
        '。经' +
        deps.zoneName(depot) +
        '转运，' +
        (delay > 0 ? '排期顺延 ' + delay + ' 天，' : '') +
        when(delivery) +
        ' 到' +
        workshop(zone) +
        '，保留 5 天。',
    }
  }
  function delivery(s: State) {
    if (deps.model(s) === 'none') return ''
    const { order, pack, live } = powerStatus(s)
    if (order) {
      if (s.t >= order.until) return workshop(order.zone) + '已撤下留货牌，凭单办退款。'
      return (
        workshop(order.zone) +
        (s.t >= order.ready ? '已到货' : '预计 ' + when(order.ready) + ' 到货') +
        '，留到 ' +
        when(order.until) +
        '。尾款 ¥' +
        (order.total - order.paid) +
        '。'
      )
    }
    if (pack)
      return pack.until ? (live ? '租期到 ' + when(pack.until) + '。' : '租期已过，可办退押。') : '已装车。'
    const q = offer(s, 'order-rent')
    return '今天预订，' + workshop(q.zone) + '预计 ' + when(q.ready) + ' 到货，留五天。'
  }
  function receive(s: State) {
    const { pack } = powerStatus(s)
    if (!pack || pack.kind === 'legacy' || !s.retrofit) throw new Error('缺少电池交付凭据或电源座。')
    deps.reset(s)
    s.retrofit.power = (plans[pack.kind].capacity * 7) / 10
  }

  function settle(s: State, q: BatteryOffer, meta: BatteryInvoice, api: Transactions) {
    if (q.a === 'return' && q.desk) s.warming = true
    api.advance(s, q.min)
    delete s.warming
    if (s.mode === 'end') return
    const name = label(meta)
    if ('refund' in q && 'source' in meta) {
      const paid = s.l.entries.find((row) => row.id === meta.source)
      if (!paid) throw new Error('缺少电池付款凭据。')
      const amount = q.refund * 100
      const { notes, channel } = tender(paid, amount)
      api.assert(deps.post(s.l, 'refund/' + meta.source, name, amount, s.t, notes, channel), '这笔款已退回。')
      attach(s, meta)
    }
    if (meta.action === 'return') {
      deps.reset(s)
      if (s.retrofit) {
        s.retrofit.power = 0
        s.retrofit.mode = 'off'
      }
    }
    api.note(s, name, q.detail + ('refund' in q ? ' 已退 ¥' + q.refund + '。' : ''))
  }

  function act(s: State, a: string, api: Transactions) {
    const q = offer(s, a)
    api.assert(q && s.mode === 'city' && !q.reason, q?.reason || '没有这张电池工单。')
    const meta = invoice(s, q)
    if (q.fee) {
      api.pay(s, label(meta), q.fee)
      attach(s, meta)
    }
    if (meta.action !== 'collect') settle(s, q, meta, api)
  }

  function valid(s: State): boolean {
    let order: BatteryOrder | null = null
    let pack: BatteryPack | null = null
    let serial = 0
    let paid: PowerEntry | null = null
    for (const r of s.l.entries) {
      const e = r.housePower
      if (e === undefined) {
        const sale = handedOver(r)
        if (sale) {
          if (order || pack?.kind === 'rent') return false
          pack = null
          if (sale.to !== 'none') serial++
        }
        if (r.label?.startsWith('驻车电源 · ')) return false
        continue
      }
      if (
        !e ||
        typeof e.kind !== 'string' ||
        !Object.hasOwn(plans, e.kind) ||
        typeof e.action !== 'string' ||
        !Object.hasOwn(actions, e.action) ||
        r.kind !== 'cash' ||
        e.lot !== serial ||
        e.lot > vehicleLot(s) ||
        !Number.isInteger(e.zone) ||
        !deps.zoneName(e.zone) ||
        r.label !== label(e)
      )
        return false
      const { action, kind, zone } = e
      const model = plans[kind]
      if (action === 'cancel' || action === 'return') {
        if (!paid || r.amount <= 0) return false
        const { notes, channel } = tender(paid, r.amount)
        if (r.notes !== notes || r.channel !== channel) return false
      } else if (
        !/^pay[0-9]+$/.test(r.id) ||
        typeof r.notes !== 'number' ||
        !(r.notes <= 0 && r.notes >= r.amount) ||
        r.channel !== channelOf(r.notes, r.amount)
      )
        return false
      if (action === 'order') {
        if (
          order ||
          r.amount !== -model.paid * 100 ||
          !shops.includes(zone) ||
          e.ready !== shipment({ ...s, t: r.at }, zone).ready
        )
          return false
        if (kind === 'upgrade' ? pack?.kind !== 'used' : !!pack) return false
        order = orderOf(r, e)
        paid = r
      } else if (action === 'collect') {
        if (
          !order ||
          order.id !== e.source ||
          kind !== order.kind ||
          zone !== order.zone ||
          !workshopOpen({ t: r.at }) ||
          r.at < order.ready ||
          r.at >= order.until ||
          r.amount !== -(model.total - model.paid) * 100
        )
          return false
        pack = packOf(r, e)
        if (pack.at > s.t && !s.failure && !(s.retrofitShift?.a === 'collect' && s.retrofitShift.paid === r.id))
          return false
        paid = r
        order = null
      } else if (action === 'cancel') {
        if (
          !order ||
          order.id !== e.source ||
          kind !== order.kind ||
          r.at < order.at + (orderMinutes + cancelMinutes) * 60 ||
          r.amount !== 100 * cancellation(order, r.at - cancelMinutes * 60) ||
          r.id !== 'refund/' + order.id
        )
          return false
        order = null
      } else {
        if (
          kind !== 'rent' ||
          pack?.kind !== 'rent' ||
          pack.id !== e.source ||
          r.id !== 'refund/' + pack.id ||
          typeof e.desk !== 'boolean'
        )
          return false
        const at = r.at - returnMinutes(e.desk) * 60
        if (at < pack.at || (e.desk && !local({ t: at, loc: zone })) || r.amount !== refundDeposit(e.desk) * 100)
          return false
        pack = null
      }
    }
    if ((order || pack?.kind === 'rent') && serial !== vehicleLot(s)) return false
    if (pack && serial === vehicleLot(s) && deps.owned(s) !== 'none' && !s.retrofit?.installed?.cell) return false
    return true
  }

  return Object.freeze({
    shops,
    docks,
    rotation,
    rotationText,
    openDocks,
    chargeIssue,
    posted,
    delivery,
    offer,
    status: powerStatus,
    preheat,
    capacity,
    handles,
    act,
    issue,
    exitIssue,
    hasNewHeater,
    valid,
    receive,
  })
}

export type HousePowerApi = ReturnType<typeof createHousePower>
