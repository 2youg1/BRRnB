import type { GarageState as State, GarageData, Body, Ui, Actions } from './garage-state'
import type { MotorpoolApi } from './motorpool'
import type { SeedApi, LedgerState } from './state'
import type { Cabin } from './cabin-air-state'
import { required, recentPurchase } from './garage-state.ts'
import { interior } from './cargo-space.ts'
import { assertRule } from './rejection.ts'
import { D } from './calendar.ts'

type Payment = Pick<Actions, 'assert' | 'L' | 'note' | 'pay'>
type Collection = Omit<Payment, 'pay'>
type Dependencies = {
  M: MotorpoolApi
  WorldSeed: SeedApi
  W: {
    forecast: Actions['forecast']
    zones: readonly (readonly [string, ...unknown[]])[]
    road(s: State, a: number, b: number): { energy?: { drive: string; value: number } }
  }
  Parking: { claim(s: State, ui: Ui): string }
  Ledger: { network(s: State): { extra: number }; mobile(l: LedgerState): number }
  Resale: { restore(s: State): void; settlement(n: number): { fee: number } }
  Moisture: { ensure(s: State, api: Actions): Cabin }
  Motors: {
    service(s: State, title: string, api: Actions): void
    ready(s: State, action: string, id?: string): boolean
    discount(s: State, id: string, cap: number): number
    handoff(s: State, id: string): GarageData['seep'] | null
    tick(s: State, api: Payment): void
  }
  Energy?: { arrived(s: State): void; link(s: State, ui: Ui): string }
  Retrofit?: { swap(s: State): void }
  Solvency?: { freeze(s: State): string }
  HousePower?: { exitIssue(s: State): string }
}

export function createGarage(deps: Dependencies) {
  const { M } = deps
  const fleet = {
    thin: {
      name: '薄壁短厢',
      price: 2000,
      km: 164000,
      tag: '货厢里还有面包架的螺孔。',
      seller: '面包房余师傅说，最后半年只跑早班。',
      use: '车身轻，薄铁皮挡不住夜里的冷。',
    },
    long: {
      name: '长轴高顶',
      price: 3100,
      km: 121000,
      tag: '尾门边贴着褪色的戏台编号。',
      seller: '剧团的朱姐说，幕布和灯架以前能一起装下。',
      use: '多留一块地铺床，油费和过夜取暖的负担也重。',
    },
    insulated: {
      name: '保温厢车',
      price: 3400,
      km: 136000,
      tag: '白色夹板上留着一圈胶痕。',
      seller: '冷库小魏说，去年换过一回门边的胶条。',
      use: '夹层能留住暖气，也吃掉了车厢的净宽。',
    },
  }
  const types = Object.keys(fleet).filter((k): k is Body => Object.hasOwn(fleet, k))
  const body = (key: string): key is Body => Object.hasOwn(fleet, key)
  function shell(key: string) {
    assertRule(body(key))
    return key
  }
  const buyers = ['开花店的何姐', '送布景的钟师傅', '收旧书的姜老板', '卖果子的邹大哥']
  const initial = (): GarageData => ({
    type: 'thin',
    start: 184620,
    driven: 0,
    distance: 0,
    lot: 0,
    sales: { thin: 0, long: 0, insulated: 0 },
    checked: [],
    ad: null,
    loan: null,
    review: null,
  })
  const state = (s: State) => s.garage || initial()
  const model = (s: State) => s.garage?.type ?? 'thin'
  const name = (s: State) =>
    M.card(s, M.current(s))?.name || (model(s) === 'none' ? '' : fleet[shell(model(s))].name) || '无车'
  const debt = (s: State) => s.garage?.loan?.balance || 0
  function capital(s: State) {
    if (s.garage?.loan?.count) return schedule(s).reduce((n, item) => n + Math.min(item.left, item.principal), 0)
    return Math.min(debt(s), s.garage?.loan?.principal || 0)
  }
  function sync(s: State) {
    if (capital(s)) s.l.vehiclePrincipal = capital(s)
    else delete s.l.vehiclePrincipal
  }
  const mileage = (g: GarageData) => g.start + Math.floor(g.distance ?? g.driven / 2)
  const dealer = (s: State) => s.loc === 0 || s.loc === 4
  const open = (s: State) => dealer(s) && s.t % D >= 8 * 3600 && s.t % D < 18 * 3600
  const amount = (n: number) => '¥' + (n / 100).toFixed(n % 100 ? 2 : 0)
  const stamp = (t: number) =>
    '第 ' +
    (1 + Math.floor(t / D)) +
    ' 天 ' +
    String(Math.floor(t / 3600) % 24).padStart(2, '0') +
    ':' +
    String(Math.floor(t / 60) % 60).padStart(2, '0')
  const ready = (s: State) => s.garage?.ad && s.t >= s.garage.ad.at && s.t < s.garage.ad.until

  const draw = (s: State, salt: number) => deps.WorldSeed.at(s.seed, salt, 'garage.vehicle')

  function stock(s: State, type: Body) {
    const salt = (state(s).sales?.[type] || 0) * 43 + types.indexOf(type) * 9 + 131
    const variation = (draw(s, salt + 7) % 64001) - 32000
    const km = fleet[type].km + variation + (draw(s, salt) % 24000)
    const receipt = km - 1350 - (draw(s, salt + 1) % 15700)
    const door = draw(s, salt + 2) % 5
    const odor = draw(s, salt + 3) % 5 === 0 ? 2 : 0
    const trim = (draw(s, salt + 4) % 46) + (door === 4 ? 36 : 0)
    const health = Math.min(96, Math.max(49, 63 + (draw(s, salt + 5) % 34) - Math.round(variation / 3600)))
    const wear = Math.max(8, Math.min(70, 12 + (draw(s, salt + 6) % 44) + Math.round(variation / 2900)))
    const asking = 1000 * ({ thin: 525, long: 622, insulated: 656 }[type] + (draw(s, salt + 8) % 149))
    const issues = Number(door >= 4) + Number(odor > 0) + Number(trim >= 52) + Number(health < 69 || wear >= 48)
    const cap = state(s).checked?.includes(type) ? Math.min(asking - 500000, issues * 11500) : 0
    const concession = deps.Motors?.discount(s, type, cap) ?? cap
    return {
      km,
      receipt,
      door,
      odor,
      trim,
      health: health / 100,
      wear: wear / 100,
      asking,
      concession,
      price: asking - concession,
    }
  }

  function fleetPower(s: State) {
    const g = state(s)
    if (g.type === 'none' || M.current(s) || !g.lot) return null
    const sale = recentPurchase(s.l.entries)?.handover
    if (sale?.market !== 2 || sale.lot) return null
    const v = stock({ ...s, garage: { ...g, sales: { ...g.sales, [g.type]: g.sales[g.type] - 1 } } }, g.type)
    return { health: v.health, wear: v.wear }
  }

  const odometer = (s: State) => mileage(state(s))
  const appointment = (s: State) => {
    const x = s.garage?.appointment
    return x && x.until > s.t ? x : null
  }
  function site(s: State, id: string, from: number) {
    const n = body(id) ? types.indexOf(id) : -1
    const base = M.is(id) ? Number(id.slice(1)) : 20 + n + ((body(id) ? state(s).sales?.[id] : 0) || 0) * 3
    const where = n >= 0 ? (draw(s, 19001 + base) % 2) * 4 : draw(s, 19001 + base) % 24
    if (where !== from) return where
    const side = [6, 12, 18].map((i) => (from + i) % 24)
    return side[draw(s, 18716 + base) % 3]
  }
  const windowOpen = (s: State) => s.t % D >= 8 * 3600 && s.t % D < 18 * 3600
  function reason(s: State, id: string) {
    const x = appointment(s)
    if (!x || x.id !== id) return '先联系卖家，约好当面看车。'
    if (x.where !== s.loc) return '这台车约在' + deps.W.zones[x.where][0] + '，请到现场。'
    if (!windowOpen(s)) return '卖家在 08:00–18:00 接待。'
    return ''
  }
  const here = (s: State, id: string) => !reason(s, id)
  const visitName = (s: State, id: string) => M.card(s, id)?.name || (body(id) ? fleet[id]?.name : undefined)
  function visit(s: State, ui: Pick<Ui, 'row'>) {
    const x = appointment(s)
    return x
      ? ui.row(
          here(s, x.id) ? 'nav:motors' : M.is(x.id) ? 'nav:motorpool:' + Number(x.id.slice(1)) : 'nav:garage',
          (x.where === s.loc ? '已到 · ' : '看车 · ') + visitName(s, x.id),
          deps.W.zones[x.where][0] + ' · ' + stamp(x.until) + ' 前',
          here(s, x.id) ? '见卖家' : '看约定'
        )
      : ''
  }
  const callCost = (s: State, id: string) => {
    const extra = deps.Ledger.network(s).extra
    const key = M.is(id) ? Number(id.slice(1)) : 20 + (body(id) ? types.indexOf(id) : -1)
    return { min: 8 + (draw(s, 35910 + key) % 7) + extra, energy: 5 + extra }
  }
  function request(s: State, id: string, ui: Ui) {
    const x = appointment(s),
      { row, note, travel } = ui
    if (!x || x.id !== id) {
      const cost = callCost(s, id)
      if (s.l.bill?.arrears) return note('通信费欠付。补扣后可联系卖家。')
      return row(
        'garage:contact:' + id,
        '联系卖家',
        '约异地看车 · ' + cost.min + ' 分钟' + (x ? '。改约后，取消与' + visitName(s, x.id) + '的会面。' : ''),
        x ? '改约' : '约三天'
      )
    }
    const z = x.where
    const text =
      '<div class="gr-ticket"><b>' +
      deps.W.zones[z][0] +
      ' · ' +
      (s.loc === z ? '已到' : '看车点') +
      '</b><small>08:00–18:00 接待　' +
      stamp(x.until) +
      ' 前</small></div>'
    if (s.loc === z)
      return (
        text +
        (windowOpen(s)
          ? row('nav:motors', '去停车棚见卖家', '核对铭牌 · 看车 · 谈价', '进场')
          : note('卖家还没到。约定时段内再来。'))
      )
    const route = deps.W.road(s, s.loc, z)
    const cost = route.energy?.value
    const detail = Number.isFinite(cost)
      ? note(
          '这趟预计用掉约 ¥' +
            cost +
            ' 的' +
            (route.energy?.drive === 'electric' ? '电' : '能源') +
            '。出发时另结补能和路桥。'
        )
      : ''
    return text + detail + travel(z)
  }
  function contact(s: State, id: string, api: Actions) {
    const p = M.card(s, id)
    api.assert((p && !p.sold) || (body(id) && model(s) !== id), '没有这台待售车。')
    api.assert(!s.l.bill?.arrears, '通信费欠付，先补缴。')
    api.assert(appointment(s)?.id !== id, '这台车已经约好了。')
    const { energy, min } = callCost(s, id)
    api.energy(s, energy, 'call')
    api.advance(s, min)
    const where = site(s, id, s.loc),
      at = s.t
    required(s.garage).appointment = { id, from: s.loc, where, at, until: at + 3 * D }
    api.note(
      s,
      '约好看车 · ' + visitName(s, id),
      deps.W.zones[where][0] + '。早八点到下午六点。' + stamp(at + 3 * D) + ' 前有效。'
    )
  }

  function drive(s: State, minutes: number, km = minutes / 2) {
    if (model(s) === 'none' || !Number.isSafeInteger(minutes) || minutes <= 0) return
    const g = (s.garage ||= initial())
    g.distance = (g.distance ?? g.driven / 2) + km
    g.driven += minutes
    deps.Energy?.arrived(s)
    g.review = null
  }

  function bid(s: State, privateSale: boolean) {
    const g = state(s)
    if (g.type === 'none') return 0
    const sale = g.lot ? recentPurchase(s.l.entries)?.handover : null
    const valuation = M.value(s) || (sale?.price ? Math.floor(sale.price / 100) : fleet[g.type].price)
    const percent = privateSale ? required(g.ad).percent : 74
    const wear = Math.floor(Math.max(0, mileage(g) - (M.current(s) ? g.start : 185000)) / 250) * 10
    const loss = (s.door >= 4 ? 150 : s.door * 10) + s.odor * 75 + wear + ((s.cabin?.trim || 0) >= 52 ? 50 : 0)
    return Math.max(350, Math.floor((valuation * percent) / 100) - loss) * 100
  }

  function position(s: State) {
    const gross = bid(s, false)
    const transfer = gross ? 8000 : 0
    const vehicle = gross - transfer
    const { cash, notes = 0, debt: turnover } = s.l
    const pending = s.l.pending.reduce((total, p) => total + p.amount, 0)
    const car = debt(s)
    return {
      gross,
      transfer,
      vehicle,
      cash,
      notes,
      mobile: deps.Ledger.mobile(s.l),
      pending,
      turnover,
      car,
      net: cash + pending + vehicle - turnover - car,
    }
  }

  const cycle = 30 * D
  const periods = [2, 3, 4]
  const isCredit = (a: string) => typeof a === 'string' && /^finance[234]?$/.test(a)
  const countOf = (a: string) => (a === 'finance' ? 2 : isCredit(a) ? Number(a.slice(-1)) : 0)
  function installments(at: number, base: number, count: number, remaining?: number) {
    if (!periods.includes(count) || !Number.isSafeInteger(base) || base < 0) return []
    const fees = Math.round((base * 7 * (count - 1)) / 100)
    const part = (value: number, i: number) =>
      i === count - 1 ? value - Math.floor(value / count) * i : Math.floor(value / count)
    let paid = remaining === undefined ? 0 : base + fees - remaining
    return Array.from({ length: count }, (_, i) => {
      const principal = part(base, i),
        fee = part(fees, i),
        total = principal + fee
      const left = Math.min(total, Math.max(0, total - paid))
      paid -= total
      return { number: i + 1, at: at + i * cycle, principal, fee, total, left }
    })
  }
  function schedule(s: State) {
    const p = s.garage?.loan
    return p?.count ? installments(p.at, p.base, p.count, p.balance) : []
  }
  function arrears(s: State) {
    return schedule(s).reduce((n, item) => n + (item.at <= s.t ? item.left : 0), 0)
  }
  function due(s: State) {
    const p = s.garage?.loan
    if (!p?.count) return Infinity
    const debt = schedule(s).filter((r) => r.left)
    if (!debt.length) return Infinity
    return p.retry ? Math.min(p.retry, debt.find((r) => r.at > p.retry - D)?.at ?? Infinity) : debt[0].at
  }
  function creditPayment(s: State, api: Collection, money: number, manual?: Payment['pay']) {
    const loan = s.garage?.loan
    assertRule(s.garage && loan?.count)
    if (money) {
      if (manual) manual(s, '车款分期', money / 100)
      else
        api.assert(
          api.L.post(s.l, 'garage/month/' + s.garage.lot + '/' + s.t, '车款分期', -money, s.t),
          '本次代扣未能入账。'
        )
      loan.balance -= money
    }
    const rest = arrears(s)
    const delayed = !!loan.retry
    if (!loan.balance) s.garage.loan = null
    else loan.retry = rest ? (manual && loan.retry ? loan.retry : s.t + D) : 0
    sync(s)
    if (money || !delayed)
      api.note(
        s,
        manual ? '补缴车款' : rest ? '车款未扣足' : '车款代扣',
        (money ? '已付 ' + amount(money) + '。' : '') +
          (rest
            ? '尚欠 ' + amount(rest) + '，' + stamp(loan.retry) + ' 再扣。'
            : !loan.balance
              ? '全部结清。'
              : delayed
                ? '已补齐，恢复接货。'
                : '下期 ' + stamp(due(s)) + '。')
      )
  }
  function collect(s: State, api: Collection) {
    if (due(s) > s.t) return
    creditPayment(s, api, Math.min(arrears(s), deps.Ledger.mobile(s.l)))
  }
  function financing(s: State) {
    const limit = periods.filter((n) => s.t + (n - 1) * cycle < 100 * D).at(-1) || 0
    const reason = arrears(s)
      ? '有到期车款，补齐后再分期。'
      : deps.Solvency?.freeze(s)
        ? deps.Solvency.freeze(s)
        : !limit
          ? '距离冬季结账不足一个完整账期。'
          : ''
    return {
      limit: reason ? 0 : limit,
      reason,
      note:
        reason || '可分至 ' + limit + ' 期。首期今天付，往后每隔 30 天同一时刻扣款。每多一期，另收差额的 7%。',
    }
  }

  function quote(s: State, action: string, type?: string) {
    const selling = model(s) !== 'none'
    const p = M.card(s, type)
    if (p?.sold) return null
    const buying = !!p || (!!type && body(type))
    if (action === 'repay' && !type && debt(s)) return { action, cash: -debt(s), minutes: 5 }
    if (
      buying
        ? !(action === 'buy' || isCredit(action)) || type === model(s)
        : type || !selling || !(action === 'sell' || (action === 'offer' && ready(s)))
    )
      return null
    const price = p?.price || (buying ? stock(s, shell(required(type))).price : 0)
    const gross = bid(s, action === 'offer')
    const transfer = selling ? 8000 : 0
    const old = debt(s)
    const commission = action === 'offer' ? deps.Resale.settlement(gross).fee : 0
    const net = gross - commission - transfer - old
    const gap = Math.max(0, price - Math.max(0, net))
    const count = countOf(action)
    if (count && (count > financing(s).limit || gap < count)) return null
    const rows = count ? installments(s.t, gap, count) : []
    const principal = count ? gap - rows[0].principal : 0
    const fee = rows.slice(1).reduce((n, r) => n + r.fee, 0)
    const upfront = rows[0]?.fee || 0
    const cash = net - price + principal - upfront
    return {
      action,
      type,
      gross,
      commission,
      transfer,
      old,
      net,
      price,
      principal,
      fee,
      cash,
      count,
      rows,
      gap,
      upfront,
      minutes: buying ? (selling ? 75 : 50) : 40,
    }
  }

  function reviewQuote(s: State, id: string) {
    const [action, type] = id.split('-')
    return quote(s, action, type)
  }
  function tradeQuote(s: State, action: string, id?: Body) {
    const q = quote(s, action, id)
    assertRule(q && q.gross !== undefined)
    return q
  }
  function tick(s: State, api: Payment) {
    const g = s.garage
    if (!g) return
    if (g.review && g.review.at !== s.t) g.review = null
    if (g.appointment && g.appointment.until <= s.t) delete g.appointment
    const ad = g.ad
    if (ad && s.t >= ad.until) {
      if (!s.phoneOff) api.note(s, '挂牌已撤下', buyers[ad.who] + '已经看了别家的车。中介把卡片收回去了。')
      g.ad = null
    } else if (ad && !ad.seen && ready(s) && !s.phoneOff) {
      ad.seen = true
      api.note(
        s,
        '有人要看车',
        buyers[ad.who] +
          '出了 ' +
          amount(bid(s, true)) +
          '，交车时复核。' +
          stamp(ad.until) +
          ' 前去北岸或东站办手续。'
      )
    }
    withhold(s, api, s.t)
    collect(s, api)
    deps.Motors?.tick(s, api)
  }

  function withhold(s: State, api: Collection, at: number, id = '', net = 0) {
    const g = s.garage
    const loan = g?.loan
    if (!g || !loan) return
    if (loan.count !== undefined) {
      if (!id || !loan.retry || at >= due(s)) return
      const late = schedule(s).reduce((n, r) => n + (r.at + 7 * D <= at ? r.left : 0), 0)
      const paid = Math.min(late, Math.floor(net / 2))
      if (!paid) return
      api.assert(api.L.post(s.l, 'garage/late/' + g.lot + '/' + id, '车款分期', -paid, at), '未能补扣到期车款。')
      loan.balance -= paid
      if (!loan.balance) g.loan = null
      else if (!schedule(s).some((r) => r.left && r.at <= at)) loan.retry = 0
      sync(s)
      return
    }
    if (loan.cursor === s.l.entries.length) return
    let payBase = loan.remainder + 5 * (loan.unpaid || 0)
    let wage = ''
    for (let j = loan.cursor; j < s.l.entries.length; j++) {
      const row = s.l.entries[j]
      if (row.kind === 'wage') {
        wage = row.id
        payBase += row.amount
      }
    }
    const legacyDue = Math.min(loan.balance, Math.floor(payBase / 5))
    const paid = wage ? Math.min(legacyDue, deps.Ledger.mobile(s.l)) : 0
    if (paid) {
      api.assert(
        api.L.post(s.l, 'garage/part/' + g.lot + '/wage/' + wage, '车款分期', -paid, at),
        '分期划扣失败，请核对本次工资。'
      )
      loan.balance -= paid
      api.note(
        s,
        '车款分期',
        '本次划扣 ' +
          amount(paid) +
          '。' +
          (loan.balance ? '车款还差 ' + amount(loan.balance) + '。' : '车款已还清。')
      )
    }
    if (paid < legacyDue) loan.unpaid = legacyDue - paid
    else delete loan.unpaid
    loan.remainder = payBase % 5
    loan.cursor = s.l.entries.length
    if (!loan.balance) g.loan = null
    sync(s)
  }

  function swap(
    s: State,
    g: GarageData,
    type: Body | undefined,
    api: Actions,
    lot: ReturnType<MotorpoolApi['card']>
  ) {
    deps.Retrofit?.swap(s)
    delete s.fitout
    delete s.wallPad
    delete s.tank
    delete g.seep
    const seep = type && deps.Motors.handoff(s, lot?.id || type)
    if (seep) g.seep = seep
    M.moved(s, lot?.id)
    const next = lot || (type && stock(s, type))
    const previous = s.cabin
    delete s.cabin
    const c = deps.Moisture.ensure(s, api)
    if (previous) {
      const { bedding, port, blocked, fault } = previous
      Object.assign(c, { bedding, port, blocked, fault })
    }
    c.trim = next?.trim || 0
    s.door = next?.door || 0
    s.odor = next?.odor || 0
    if (s.curtain) s.curtain.hung = false
    if (s.bed === 'flat') s.bed = 'folded'
    else if (s.bed === 'bag') s.bed = 'roll'
    else if (s.bed === 'mat') s.bed = 'upright'
    g.type = type || 'none'
    g.start = next?.km || 0
    g.driven = 0
    g.distance = 0
    g.ad = null
    delete g.appointment
    if (next && type) {
      g.lot++
      if (g.checks) delete g.checks[type]
      g.sales[type]++
      g.checked = g.checked.filter((k) => k !== type)
    }
  }

  function key(action: string, type?: string) {
    return action + (type ? '-' + type : '')
  }

  function arrival(s: State, api: Pick<Actions, 'forecast'>) {
    const g = state(s)
    const n = draw(s, Math.floor(s.t / D) + 937 + 113 * g.lot)
    const days = 1 + (n % 2) + Number(s.door >= 4 || s.odor > 0) + Number(!!api.forecast(s).storm)
    const at = s.t + days * D
    return { at, until: at + 2 * D, who: (n >>> 4) % buyers.length, percent: 84 + ((n >>> 8) % 5), seen: false }
  }

  function act(s: State, cmd: string, a: string, b: string | undefined, api: Actions) {
    api.assert(cmd === 'garage' && s.mode === 'city' && !s.bench && !s.shift, '下班后再来办手续。')
    const g = (s.garage ||= initial())
    if (a === 'back') {
      g.review = null
      return
    }
    if (a === 'arrears') {
      const value = Math.min(s.l.cash, arrears(s))
      api.assert(value > 0, '没有待补车款或可用余额。')
      creditPayment(s, api, value, (state, title, amount) => api.pay(state, title, amount))
      g.review = null
      api.advance(s, 5)
      return
    }
    if (a === 'contact') return contact(s, required(b), api)
    if (a === 'papers' || a === 'check') {
      api.assert(false, '请到车场核对车架号、领钥匙试车。')
    }
    const review = a === 'review'
    const id = review ? b : key(a, b)
    api.assert(
      typeof id === 'string' &&
        /^(sell|offer|repay|list|cancel|inspect-(thin|long|insulated)|(buy|finance[234]?)-(thin|long|insulated|m[01]\d))$/.test(
          id
        ),
      '没有这项业务。'
    )
    const [action, type] = id.split('-')
    if (review)
      api.assert(['buy', 'sell', 'offer', 'repay'].includes(action) || isCredit(action), '这项业务无需签单。')
    if (type) api.assert(here(s, type), reason(s, type))
    else api.assert(action === 'repay' || open(s), '北岸、东站两处车行每天 08:00–18:00 受理。')
    if (!review && action === 'inspect') {
      api.assert(body(type) && type !== model(s) && !g.checked.includes(type), '这辆车已经看过了。')
      api.assert(s.motorsShift?.id === type && s.motorsShift.trial?.road === 4, '车还没试完。')
      deps.Motors.service(s, '验车 · ' + fleet[shell(type)].name, api)
      g.checked.push(type)
      api.note(s, '验车单 · ' + fleet[shell(type)].name, report(stock(s, shell(type))))
      return
    }
    if (!review && action === 'list') {
      api.assert(g.type !== 'none' && !g.ad, '车已挂牌，或手上没有车。')
      const listing = arrival(s, api)
      api.assert(listing.at < 100 * D, '买家最早也要冬季收市后才来。仍可直接交给车行。')
      api.assert(deps.Motors.ready(s, action), '挂牌要附照片。')
      const target = required(s.motorsShift).target
      listing.who = (listing.who % 2) * 2 + Number(target === 'latch')
      if ((target === 'latch' && s.door < 2) || (target === 'dash' && mileage(g) < 150000))
        listing.percent = Math.min(88, listing.percent + 1)
      g.ad = listing
      delete s.motorsShift
      api.advance(s, 10)
      api.note(s, '车窗上多了一张小卡片', '号码留给了中介。这几天照常用车，有人询价会来信。')
      return
    }
    if (!review && action === 'cancel') {
      api.assert(g.ad, '没有在售的车。')
      api.assert(deps.Motors.ready(s, action), '先把卡片撕下来。')
      delete s.motorsShift
      g.ad = null
      api.advance(s, 5)
      api.note(s, '撤下挂牌', '卡片收回来了。')
      return
    }
    const stop = deps.HousePower?.exitIssue(s)
    if (action !== 'repay' && stop) api.assert(false, stop)
    const q = quote(s, action, type)
    if (!q && isCredit(action))
      api.assert(
        false,
        financing(s).reason ||
          (countOf(action) > financing(s).limit ? '末期超过结账日，改短期或全款。' : '这辆车不需要追加分期。')
      )
    api.assert(q, '车或买家的情况有变，请重新看价。')
    api.assert(action === 'repay' || (!s.loaded && !s.job), '先交付或退掉手里这张单，才能交接钥匙。')
    if (review) {
      g.review = { id, at: s.t, loc: s.loc, cash: q.cash, funds: s.l.cash }
      return
    }
    const r = g.review
    api.assert(
      r &&
        r.at === s.t &&
        r.loc === s.loc &&
        r.id === id &&
        r.cash === q.cash &&
        (r.funds === undefined || r.funds === s.l.cash),
      '请先核对最新报价。'
    )
    api.assert(s.l.cash + q.cash >= 0, '钱还不够，钥匙和原来的合同都没动。')
    if (action !== 'repay') {
      api.assert(deps.Motors.ready(s, action, type), '到车场核对钥匙和寄存清单。')
      delete s.motorsShift
    }
    const lot = M.card(s, type)
    const title =
      action === 'repay'
        ? '结清车款'
        : type
          ? (g.type === 'none' ? '购入' : '换购') + (lot?.name || fleet[shell(type)].name)
          : '出售' + name(s)
    if (q.cash < 0) api.pay(s, title, -q.cash / 100)
    else
      api.assert(api.L.post(s.l, 'garage/sign/' + s.l.entries.length, title, q.cash, s.t), '车款未结，交易取消。')
    required(s.l.entries.at(-1)).handover = {
      from: g.type,
      to: action === 'repay' ? g.type : lot?.type || type || 'none',
      ...(type ? { market: 2, bay: true } : {}),
      ...(q.count ? { count: q.count, upfront: q.upfront } : {}),
      ...(lot ? { lot: lot.id, sellerFee: deps.Resale.settlement(lot.price).fee } : {}),
      ...(q.commission ? { commission: q.commission } : {}),
      old: debt(s),
      gross: q.gross || 0,
      transfer: q.transfer || 0,
      price: q.price || 0,
      principal: q.principal || 0,
      fee: q.fee || 0,
    }
    g.review = null
    g.loan = q.count
      ? {
          at: s.t,
          count: q.count,
          base: q.gap,
          principal: q.principal,
          fee: q.fee,
          balance: q.principal + q.fee,
          retry: 0,
        }
      : null
    sync(s)
    if (action !== 'repay') {
      const handover = q.gross
        ? '旧车收价 ' +
          amount(q.gross) +
          (q.commission ? '，平台扣 ' + amount(q.commission) : '') +
          '，搬运寄存 ' +
          amount(q.transfer) +
          '，还清旧账 ' +
          amount(q.old) +
          '。'
        : ''
      const delivery = type
        ? '新接车价 ' +
          amount(required(q.price)) +
          '。' +
          (q.principal
            ? q.count + ' 期，手续费共 ' + amount(q.fee + q.upfront) + '，下次 ' + stamp(q.rows[1].at) + ' 扣款。'
            : '')
        : ''
      api.note(s, lot ? '寄售场 · 成交联' : '车行交割联', (lot ? lot.name + '。' : '') + handover + delivery)
      swap(s, g, lot?.type || (type ? shell(type) : undefined), api, lot)
    }
    const result =
      action === 'repay'
        ? '车款已清。'
        : type
          ? '钥匙到手，车上物品按原清单移交。' +
            (s.door >= 4 ? '尾门得摔两次才关得上。' : '') +
            (s.odor ? '车厢里有积味。' : '')
          : '钥匙已交。' + ticket(s) + '今晚得另找住处。'
    api.note(
      s,
      title,
      (q.cash < 0 ? '支出 ' : '到账 ') +
        amount(Math.abs(q.cash)) +
        '。' +
        result +
        (g.loan ? '签后余欠 ' + amount(debt(s)) + '。' : '')
    )
    if (type) s.transit = true
    api.advance(s, q.minutes)
    if (type) delete s.transit
  }

  function report(v: ReturnType<typeof stock>) {
    return (
      '上次保养单 ' +
      v.receipt +
      ' 公里。' +
      '动力余况 ' +
      Math.round(v.health * 100) +
      '%，磨耗 ' +
      Math.round(v.wear * 100) +
      '%。' +
      (v.door >= 4 ? '试关两次，门扣回弹，漏风。' : v.door >= 2 ? '门扣有磨痕，下几趟得留心。' : '门扣咬合稳。') +
      (v.odor ? '有鱼腥味，洁净货会退单。' : '没闻到积味。') +
      (v.trim >= 52 ? '侧板软包洇湿。' : '侧板没有大片水印。')
    )
  }

  const oldTerms =
    '每次工资到账按原额划走 20%，与周转借款分别扣。没有工资就不扣。一次收取分期本金的 8%，计入余款，不再加息。卖车时结清。'
  function ticket(s: State) {
    const items = [s.bed !== 'removed' && '铺盖', s.liner && '防水内衬', s.items?.curtain && '保温帘'].filter(
      Boolean
    )
    return items.length ? '寄存联印着“' + items.join('、') + '”，购车时凭单装回。' : '寄存联上空着。'
  }
  const terms =
    '间隔 30 天，从电子余额扣。余额不足，次日同一时刻再扣。逾期暂停货运、新借款和新分期。满 7 天，从每笔工钱扣除周转款后余下的一半补缴。可在车行补缴。卖车或提前结清时，剩余手续费一并付清。'
  function table(items: ReturnType<typeof installments>, active = false) {
    return (
      '<div class="gr-calendar">' +
      items
        .map(
          (r) =>
            '<div class="gr-date' +
            (active && !r.left ? ' gr-paid' : '') +
            '"><div><b>第 ' +
            r.number +
            ' 期</b><span>' +
            (r.number === 1 && !active ? '今天' : stamp(r.at)) +
            '</span></div>' +
            '<div><small>' +
            amount(r.principal) +
            ' ＋ ' +
            amount(r.fee) +
            '</small><b>' +
            (active ? (r.left ? '欠 ' + amount(r.left) : '已付') : amount(r.total)) +
            '</b></div></div>'
        )
        .join('') +
      '</div>'
    )
  }
  function plans(s: State, type: string, ui: Ui) {
    const desc = financing(s)
    const options = periods
      .map((n) => quote(s, 'finance' + n, type))
      .filter((q) => q !== null && q.gross !== undefined)
    if (!options.length) return desc.reason ? ui.note(desc.reason) : ''
    return (
      '<div class="gr-plans"><small>每隔 30 天　首期含手续费</small>' +
      options
        .map((q) => {
          const charge = amount(q.upfront + q.fee)
          const label = q.count + ' 期 · 费 ' + (q.count - 1) * 7 + '%'
          return here(s, type) && !s.job && !s.loaded
            ? ui.row('nav:motors', label, '加收 ' + charge + '，看每期明细', '首付 ' + amount(-q.cash))
            : ui.line(label, '首付 ' + amount(-q.cash))
        })
        .join('') +
      '</div>'
    )
  }
  function account(s: State, ui: Ui) {
    const loan = s.garage?.loan
    if (!loan) return ''
    const money = arrears(s)
    return (
      ui.label('车款 · 还剩 ' + amount(debt(s))) +
      (loan.count ? table(schedule(s), true) + ui.note(terms) : ui.note(oldTerms)) +
      (money
        ? ui.note('已逾期 ' + amount(money) + '。' + stamp(due(s)) + ' 再扣。补足即可恢复。') +
          (s.l.cash
            ? ui.row('garage:arrears', '现在补缴', '电子余额或现钞 · 5 分', amount(Math.min(s.l.cash, money)))
            : '')
        : '') +
      ui.row('garage:review:repay', '一次结清', '含余下的约定费用 · 5 分钟', amount(debt(s)))
    )
  }
  const storage = (s: State) => ticket(s) + '工具和补给随身带走，食物照常过期。'
  const flow = (n: number) => (n < 0 ? '付 ' : '收 ') + amount(Math.abs(n))

  function confirm(s: State, q: NonNullable<ReturnType<typeof quote>>, ui: Ui, room = false) {
    const { line, note, row, primary } = ui
    const { action, type, cash, minutes } = q
    const repay = action === 'repay'
    const lot = M.card(s, type)
    const title = repay
      ? '提前结清车款'
      : type
        ? '接手' + (lot?.name || fleet[shell(type)].name)
        : '交出' + name(s)
    let html = '<div class="gr-contract">'
    if (!room && q.gross && deps.Energy?.link) html += deps.Energy.link(s, ui)
    html += '<div class="gr-slip"><div class="gr-counter"><b>' + title + '</b><small>交割联</small></div>'
    if (q.gross) {
      html +=
        line(action === 'offer' ? buyers[required(s.garage?.ad).who] : '车行收车', amount(q.gross)) +
        (q.commission ? line('平台手续费 · 10%', '−' + amount(q.commission)) : '') +
        line('搬运与寄存', '−' + amount(q.transfer)) +
        (q.old ? line('结清原车分期', '−' + amount(q.old)) : '') +
        line(q.net < 0 ? '先补欠款' : '交车净得', amount(Math.abs(q.net)))
    }
    if (type) {
      html += line('车价', amount(q.price))
      if (q.principal) {
        html +=
          line('分期差额', amount(q.gap)) +
          line(q.count + ' 期手续费 · ' + (q.count - 1) * 7 + '%', amount(q.upfront + q.fee)) +
          line('应付总额', amount(q.gap + q.fee + q.upfront + Math.max(0, -q.net))) +
          note('每期本金 ＋ 手续费') +
          table(q.rows) +
          line('首期后余欠', amount(q.principal + q.fee)) +
          note(terms)
      }
      html += lot
        ? M.confirm(s, lot, { line, note })
        : note(
            body(type) && state(s).checked.includes(type)
              ? report(stock(s, shell(type)))
              : '这辆车还没查验。交车后，修门和除味都要自己负担。'
          )
    }
    html += '</div>'
    if (!repay)
      html += note(
        type ? '随车物品移交，铺盖和窗帘收起。' : storage(s) + '交车后不能在车里睡或接货运单，旅馆可能客满。'
      )
    if (!repay && q.gross && !lot) html += note('余油或余电随车交割，不另折现。')
    if (!repay && s.retrofit)
      html += note(
        '改造件和驻车余电随旧车交割，收车价不另加。' +
          (s.retrofit.rail === 'tail' ? '尾架留在旧车，新车货位按空架计算。' : '')
      )
    const left = s.l.cash + cash
    return (
      html +
      '<div class="gr-match"><div><small>交割 · ' +
      minutes +
      ' 分钟</small><strong>' +
      flow(cash) +
      '</strong></div>' +
      '<div><small>' +
      (left < 0 ? '还差' : '交割后可用') +
      '</small><strong>' +
      amount(Math.abs(left)) +
      '</strong></div></div>' +
      (room
        ? ''
        : (left >= 0
            ? repay
              ? primary('garage:repay', '签字 · ' + flow(cash))
              : row('nav:motors', '去车场核钥匙', '带着清单到场再签字')
            : '') + row('garage:back', '先不签', '回到车行')) +
      '</div>'
    )
  }

  function view(s: State, ui: Ui) {
    const { row, label, line, note, travel } = ui
    const g = state(s)
    const has = g.type !== 'none'
    if (g.review?.at === s.t && g.review.loc === s.loc) {
      const q = reviewQuote(s, g.review.id)
      if (q && q.cash === g.review.cash) return confirm(s, q, ui)
    }
    if (s.parking?.hold) return deps.Parking.claim(s, ui) + account(s, ui)
    const onSite = open(s)
    const preview = (title: string, desc: string, val: string) => row('nav:motors', title, desc, val)
    const x = appointment(s)
    let html =
      (has ? M.identity(s) + (deps.Energy?.link ? deps.Energy.link(s, ui) : '') : line(name(s), '行李寄存中')) +
      M.banner(s, ui)
    const issue = deps.HousePower?.exitIssue(s)
    if (issue) html += row('nav:retrofit', '驻车电源', issue, '', 'battery')
    if (x) html += M.is(x.id) ? visit(s, ui) : label('看车 · ' + visitName(s, x.id)) + request(s, x.id, ui)
    html += account(s, ui)
    if (has) {
      const q = tradeQuote(s, 'sell')
      html +=
        line('车行收购 · 含车况折价', amount(q.gross)) +
        note(
          '搬运寄存扣 ¥80。' +
            (s.door >= 4 ? '锁扣松了。' : '') +
            (s.odor ? '车里有潮气或积味。' : '') +
            '交割时核对里程、尾门和内饰。'
        )
      if (onSite) html += preview('交给车行', '随到随收 · 40 分钟', flow(q.cash))
      else html += line('交车净额', flow(q.cash))
      if (g.ad) {
        if (ready(s)) {
          const offer = tradeQuote(s, 'offer')
          html +=
            line(buyers[g.ad.who] + ' 出价', amount(offer.gross)) +
            line('平台收一成', '−' + amount(offer.commission)) +
            note(stamp(g.ad.until) + ' 前有效，按交车时的车况复核。')
          if (onSite) html += preview('接受买家报价', '收款后交钥匙 · 40 分钟', flow(offer.cash))
        } else html += note('已挂牌，暂时没人问。等消息的时候可以继续开。')
        if (onSite) html += row('nav:motors', '撤下挂牌', '也会撤销收到的出价', '5 分钟')
      } else if (onSite)
        html +=
          arrival(s, deps.W).at < 100 * D
            ? row(
                'nav:motors',
                '挂到二手平台',
                '平台扣成交价一成。等一到四天，报价保留两天。期间车照开。',
                '20 分钟'
              )
            : note('中介排到冬季收市以后了，车行仍可快收。')
    } else html += note(storage(s) + '西山、半岛、老城和机场有旅馆，赶上风雪先看空房。')
    html +=
      label('线下车行 · 北岸与东站') +
      note(
        '08:00–18:00 受理。' +
          (has ? '换购按车行快收价抵扣，另有买家报价要先单独交车。' : '') +
          '' +
          financing(s).note
      )
    if (!dealer(s)) html += travel(0) + travel(4)
    if (s.job || s.loaded) html += note('手里有单，交付或退单后再办交割。')
    for (const type of types.slice().sort((a, b) => Number(x?.id === b) - Number(x?.id === a))) {
      if (g.type === type) continue
      const v = fleet[type]
      const sample = stock(s, type)
      const layout = interior(s.bed, s.locker, type)
      const checked = g.checked.includes(type)
      html +=
        '<div class="gr-inventory">' +
        M.legacy(s, type) +
        '<div><strong>' +
        v.name +
        '</strong><b>' +
        amount(sample.price) +
        '</b></div></div>' +
        line('净长 × 宽', layout.length * 20 + ' × ' + layout.width * 20 + ' 厘米') +
        note(v.use) +
        (x?.id === type ? '' : request(s, type, ui))
      if (checked)
        html +=
          line('表显里程', sample.km + ' 公里') +
          note(v.tag + v.seller) +
          note('验车单 · ' + report(sample)) +
          (sample.concession ? line('当面复核，压价', '−' + amount(sample.concession)) : '')
      else if (here(s, type)) html += row('nav:motors', '核票、试门、看内饰', '约 35 分钟 · 试车另押 ¥100', '¥32')
      const cash = tradeQuote(s, 'buy', type)
      if (here(s, type)) {
        html += preview(has ? '现款换购' : '现款买车', '核对交割单 · ' + cash.minutes + ' 分钟', flow(cash.cash))
      } else html += line('现款交割', flow(cash.cash))
      html += plans(s, type, ui)
    }
    return html
  }

  function restore(s: State) {
    if (Array.isArray(s?.history)) {
      deps.Resale.restore(s)
      for (const [i, line] of s.history.entries())
        if (line?.title === '寄售场 · 成交联' && typeof line.text === 'string') {
          s.history[i] = { ...line, text: line.text.replace(/，平台收 ¥[\d.]+，原车主实收 ¥[\d.]+。$/, '。') }
        }
    }
    const g = s?.garage
    if (!g || !s.l || !Array.isArray(s.l.entries)) return s
    if (g.loan && s.l.vehiclePrincipal === undefined) sync(s)
    if (typeof g.review?.id === 'string') {
      const [action, type] = g.review.id.split('-')
      if (
        (g.review.funds !== undefined && g.review.funds !== s.l.cash) ||
        (type && !here(s, type)) ||
        quote(s, action, type)?.cash !== g.review.cash
      )
        g.review = null
    }
    return s
  }

  function reconciled(s: State) {
    const rows = s.l.entries
    let i = rows.length - 1
    while (i >= 0 && !rows[i].handover) i--
    if (i < 0) return true
    const bill = required(rows[i].handover)
    if (
      bill.to !== model(s) ||
      bill.gross -
        (bill.commission || 0) -
        bill.transfer -
        bill.old -
        bill.price +
        bill.principal -
        (bill.upfront || 0) !==
        rows[i].amount
    )
      return false
    let balance = bill.principal + bill.fee
    for (let j = i + 1; j < rows.length; j++) {
      if (rows[j].label === '车款分期') balance += rows[j].amount
    }
    if (balance !== debt(s)) return false
    if (bill.market !== undefined && (bill.market !== 2 || bill.price < 500000)) return false
    const loan = s.garage?.loan
    if (bill.count !== undefined) {
      const base = Math.max(0, bill.price - Math.max(0, bill.gross - bill.transfer - bill.old))
      const all = installments(rows[i].at, base, bill.count)
      if (
        !all.length ||
        base < bill.count ||
        all[all.length - 1].at >= 100 * D ||
        bill.upfront !== all[0].fee ||
        base - all[0].principal !== bill.principal ||
        bill.fee !== all.slice(1).reduce((v, r) => v + r.fee, 0)
      )
        return false
      if (!loan) return balance === 0
      if (
        loan.count !== bill.count ||
        loan.at !== rows[i].at ||
        loan.base !== base ||
        loan.principal !== bill.principal ||
        loan.fee !== bill.fee ||
        !Number.isSafeInteger(loan.retry) ||
        loan.retry < 0 ||
        loan.retry > s.t + D ||
        (loan.retry > 0 && (loan.retry - loan.at) % D !== 0)
      )
        return false
      const late = arrears(s)
      return !!late === !!loan.retry && due(s) > s.t
    }
    if (loan?.count !== undefined || bill.upfront !== undefined) return false
    if (
      bill.market === 2 &&
      bill.principal >
        Math.floor(Math.max(0, bill.price - Math.max(0, bill.gross - bill.transfer - bill.old)) * 0.4)
    )
      return false
    return (
      !loan ||
      (loan.at === rows[i].at &&
        loan.principal === bill.principal &&
        loan.fee === bill.fee &&
        loan.cursor > i &&
        !rows.slice(loan.cursor).some((row) => row.kind === 'wage'))
    )
  }

  function valid(s: State) {
    const g = s.garage
    if ((s.l?.vehiclePrincipal ?? 0) !== capital(s) || !reconciled(s) || !M.valid(s)) return false
    if (g === undefined) return true
    const int = (n: number, lo: number, hi: number) => Number.isSafeInteger(n) && n >= lo && n <= hi
    if (
      !g ||
      ![...types, 'none'].includes(g.type) ||
      !int(g.lot, 0, 10000) ||
      !int(g.driven, 0, 144000) ||
      (g.distance !== undefined && !int(2 * g.distance, 0, 2 * g.driven)) ||
      !int(g.start, 0, 300000) ||
      !Array.isArray(g.checked) ||
      g.checked.some((k) => !types.includes(k)) ||
      g.checked.length !== new Set(g.checked).size
    )
      return false
    if (
      !g.sales ||
      types.some((k) => !int(g.sales[k], 0, g.lot)) ||
      types.reduce((n, k) => n + g.sales[k], 0) !== g.lot
    )
      return false
    if (
      g.type === 'none'
        ? g.loan ||
          g.ad ||
          g.driven ||
          g.distance ||
          g.start ||
          s.job?.count ||
          s.door ||
          s.odor ||
          s.curtain?.hung
        : !g.start
    )
      return false
    const { ad, loan, review, appointment: x } = g
    if (
      x !== undefined &&
      (!x ||
        !int(x.at, 0, s.t) ||
        x.until !== x.at + 3 * D ||
        x.until <= s.t ||
        !int(x.from, 0, 23) ||
        !((body(x.id) && x.id !== g.type) || (M.is(x.id) && !M.card(s, x.id)?.sold)) ||
        x.where !== site(s, x.id, x.from))
    )
      return false
    if (
      ad !== null &&
      (!ad ||
        !int(ad.at, 0, s.t + 4 * D) ||
        ad.until !== ad.at + 2 * D ||
        ad.until <= s.t ||
        !int(ad.who, 0, buyers.length - 1) ||
        !int(ad.percent, 82, 88) ||
        typeof ad.seen !== 'boolean')
    )
      return false
    if (
      loan?.count &&
      (!periods.includes(loan.count) || !int(loan.at, 0, s.t) || !int(loan.balance, 1, loan.principal + loan.fee))
    )
      return false
    if (
      loan !== null &&
      loan?.count === undefined &&
      (!loan ||
        !int(loan.at, 0, s.t) ||
        !int(
          loan.principal,
          1000,
          Math.floor(
            ((recentPurchase(s.l.entries)?.handover?.price || fleet[shell(g.type)].price * 100) * 7) / 10
          )
        ) ||
        loan.principal % 1000 ||
        loan.fee !== (loan.principal * 8) / 100 ||
        !int(loan.balance, 1, loan.principal + loan.fee) ||
        !int(loan.cursor, 1, s.l.entries.length) ||
        !int(loan.remainder, 0, 4) ||
        !int(loan.unpaid ?? 0, 0, loan.balance))
    )
      return false
    if (
      review !== null &&
      (!review ||
        review.at !== s.t ||
        review.loc !== s.loc ||
        (review.funds !== undefined && review.funds !== s.l.cash) ||
        typeof review.id !== 'string' ||
        !/^(sell|offer|repay|(buy|finance[234]?)-(thin|long|insulated|m[01]\d))$/.test(review.id) ||
        (review.id.includes('-') && !here(s, review.id.split('-')[1])) ||
        reviewQuote(s, review.id)?.cash !== review.cash)
    )
      return false
    return true
  }

  const api = Object.freeze({
    ensure: (s: State) => (s.garage ||= initial()),
    stock,
    fleet,
    buyers,
    confirm,
    model: (s: State) => (s.parking?.hold ? 'none' : model(s)),
    owned: model,
    name,
    debt,
    quote,
    drive,
    tick,
    withhold,
    act,
    view,
    valid,
    position,
    financing,
    plans,
    account,
    schedule,
    collect,
    due,
    arrears,
    restore,
    here,
    reason,
    appointment,
    visit,
    request,
    odometer,
    fleetPower,
  })
  return api
}
export type GarageApi = ReturnType<typeof createGarage>
