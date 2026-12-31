import { end } from './calendar.ts'
import { assertRule, reject } from './rejection.ts'
import { heaterModes } from './retrofit.ts'
import { capacity, vehicleLot, type HeaterMode } from './vehicle-power.ts'
import { createBench, site, tol } from './power-bay-bench.ts'
import {
  accepts,
  available,
  counter,
  delivers,
  fits,
  installationMinutes,
  isDistance,
  isJob,
  isRail,
  isSite,
  matchesQuote,
  mobile,
  mountName,
  mounts,
  preparation,
  spacing,
  spareCharge,
  type BayState as State,
  type Services,
  type Transactions,
  type WorkOrder,
} from './power-bay-order.ts'
import { validOrder } from './power-bay-save.ts'

const held = '车还在停车场，先回去补缴取车。'
const isMode = (cmd: string): cmd is HeaterMode => Object.hasOwn(heaterModes, cmd)
function check(condition: unknown, reason = '这道工序对不上工单。'): asserts condition {
  assertRule(condition, reason)
}
function integer(value: unknown, max: number) {
  const n = typeof value === 'string' && /^(0|[1-9]\d{0,3})$/.test(value) ? +value : value
  check(typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 && n <= max, '再看一眼刻度。')
  return n
}
function elapse(s: State, p: WorkOrder, api: Transactions, min: number) {
  if (min <= 0) return
  if (p.a === 'cabin') s.refueling = true
  else s.warming = true
  if (mobile(p.a)) s.airCharging = true
  try {
    api.advance(s, min)
  } finally {
    delete s.warming
    delete s.refueling
    delete s.airCharging
  }
}
function receipt(s: State, battery: boolean) {
  const rows = s.l.entries
  for (let i = rows.length - 1; i >= 0; i--) if (!battery || rows[i].housePower) return rows[i].id
  throw new Error('缺少工坊付款凭据。')
}

export function createPowerBay(deps: Services) {
  const bench = createBench(deps)
  const { quote, stage, stock, length, wiring, route, span, marks } = bench
  const valid = (s: State) => validOrder(s, bench, deps)
  function start(s: State, a: unknown, _api: Transactions, from: WorkOrder['from'] = 'retrofit', cm = 0) {
    check(isJob(a), '先到柜台选件。')
    check(available(s), '手上的活还没交。')
    check(!s.parking?.hold, held)
    const q = quote(s, a)
    check(q && !q.reason, q?.reason || '这里没有这项服务。')
    check(s.t + q.min * 60 < end, '入春前来不及交车。')
    s.inside = null
    s.retrofitShift = {
      a,
      from,
      at: s.t,
      loc: s.loc,
      lot: vehicleLot(s),
      cm,
      fee: q.fee,
      min: q.min,
      distance: 10,
      match: false,
      side: '',
      lifted: false,
      checked: false,
      paid: '',
      bolt: 0,
      marks: '',
      clean: false,
      cable: '',
      dial: 0,
      trip: false,
      test: false,
      done: false,
      sent: 0,
      delay: 0,
    }
  }
  function finish(s: State, p: WorkOrder, api: Transactions) {
    const { a, side } = p
    if (!mobile(a)) elapse(s, p, api, p.min - installationMinutes(p))
    if (s.mode === 'end') return
    if (a === 'fan') deps.air.fit(s, p.paid)
    else if (a === 'collect') deps.power.receive(s)
    else if (a !== 'cabin') {
      check(a !== 'measure' && !delivers(a))
      deps.retrofit.complete(s, a, isRail(side) ? side : undefined)
    }
    const name = a === 'fan' ? '排风与双探头' : a === 'collect' ? '驻车电池交付' : quote(s, a)?.name || '驻车电源'
    let message = '工单已交，试验合格。'
    if (mobile(a)) message = (a === 'cabin' ? '动力电转出 ' : '驻车桩补入 ') + p.sent * 5 + ' Wh。'
    else if (a === 'collect') message = '试机通过，交付七成电。'
    else if (mounts(a) && isRail(side)) message = mountName(side) + '。'
    api.note(s, name, message)
    p.done = true
  }
  const canWithdraw = (s: State, p: WorkOrder) =>
    !p.paid || (!p.done && mounts(p.a) && isRail(p.side) && !!deps.retrofit.mountIssue(s, p.side))

  function sign(s: State, p: WorkOrder, api: Transactions) {
    check(p.checked, '还没勾选施工项目。')
    const a = p.a
    const q = quote(s, a, p.distance)
    check(q && !q.reason && matchesQuote(p, q), q?.reason || '报价已变，请重开单。')
    if (mounts(a)) {
      check(isRail(p.side))
      const problem = deps.retrofit.mountIssue(s, p.side)
      check(!problem, problem)
    }
    if (delivers(a)) {
      deps.power.act(s, a, api)
      if (counter(a)) {
        if (s.mode === 'end') return
        p.done = true
        p.paid = receipt(s, true)
        return
      }
    } else if (q.fee) api.counter(s, '车厢 · ' + q.name, q.fee)
    p.paid = q.fee ? receipt(s, false) : 'free'
    if (!mobile(a)) return elapse(s, p, api, installationMinutes(p))
    check(s.retrofit)
    p.base = s.retrofit.power
    if (a === 'cabin') {
      check('n' in q)
      p.due = q.n
      p.raw = deps.energy.write(s).raw
    } else {
      p.due = capacity(s) - p.base
      p.raw = 0
    }
    p.initial = s.cabinAir?.cell ?? 20
    elapse(s, p, api, preparation(p, p.due))
    if (s.mode === 'end') return
    if (a === 'charge' && p.initial < 15 && s.cabinAir) s.cabinAir.cell = 20
    if (!p.due) finish(s, p, api)
  }
  function feed(s: State, p: WorkOrder, value: unknown, api: Transactions) {
    const n = integer(value, 300)
    check(n > 0, '没有送电。')
    check(p.due !== undefined && s.retrofit)
    const rate = spacing(p.a)
    const left = p.due - p.sent
    const t = s.t
    elapse(s, p, api, Math.min(Math.ceil(left / rate), n))
    let added = Math.min(left, Math.floor(((s.t - t) * rate) / 60))
    if (p.a === 'cabin') {
      const car = deps.energy.status(s)
      if (!car) throw new Error('外放工单缺少车辆。')
      const spare = spareCharge(car, p.distance)
      const cold = (s.cabinAir?.cell ?? 20) < 5
      if (added > spare || cold) {
        added = cold ? 0 : Math.max(0, spare)
        p.trip = true
      }
      deps.energy.write(s).raw -= added * 5
    }
    p.sent += added
    s.retrofit.power += added
    if (s.cabinAir && s.retrofit.power === capacity(s)) s.cabinAir.credit = 0
    if (s.mode === 'end') return
    if (p.trip || p.sent === p.due) finish(s, p, api)
  }

  function act(s: State, cmd: string, value: unknown, api: Transactions) {
    check(typeof cmd === 'string' && !s.parking?.hold, held)
    const p = s.retrofitShift
    const empty = value == null || value === ''
    if (!p) {
      if (isMode(cmd) && empty) {
        const q = quote(s, cmd)
        check(q && !q.reason, q?.reason || '没有装暖器。')
        return deps.retrofit.complete(s, cmd)
      }
      if (cmd === 'pick') return start(s, value, api)
      reject(quote(s, cmd)?.reason || '先量车、核对铭牌和工单。')
    }
    if (cmd === 'leave' && empty) {
      check(p.done || canWithdraw(s, p), '师傅还没交车。')
      delete s.retrofitShift
      return
    }
    const a = p.a
    const step = stage(s)
    if (step === 'dial' && p.trip) check(cmd === 'reset' && empty, '保护已跳开，先断电复位。')
    check(accepts(step, cmd))
    switch (cmd) {
      case 'pick':
        check(fits(value))
        return start(s, value, api, p.from, p.cm)
      case 'tape':
        p.cm = integer(value, 360)
        return
      case 'take': {
        const q = stock(s, p)
        check(
          q.options[integer(value, 2)] === q.value,
          fits(a) ? '孔位错开了。再核一下厢长。' : '印字对不上，先放回去。'
        )
        p.match = true
        return
      }
      case 'place':
        check(
          isSite(value) && site(s, p).includes(value),
          a === 'remount' ? '这是原来的孔位。' : '这里没有配套安装孔。'
        )
        p.side = value
        return
      case 'jack':
        check(Math.abs(integer(value, 100) - span(s, p)) <= tol(p), '托盘没对平，先别松开吊带。')
        p.lifted = true
        return
      case 'check':
        check(empty)
        p.checked = !p.checked
        return
      case 'sign':
        check(empty)
        return sign(s, p, api)
      case 'revise':
        check(empty && (mounts(a) || mobile(a)))
        if (mounts(a)) p.side = ''
        else p.test = false
        p.checked = false
        return
      case 'ratchet': {
        const n = integer(value, 100)
        if (p.bolt > span(s, p) + tol(p)) {
          check(n === 0, '棘轮卡死，先拨回零位。')
          if (a !== 'collect') {
            p.delay += 2
            elapse(s, p, api, 2)
          }
        }
        p.bolt = n
        return
      }
      case 'press':
      case 'stroke': {
        const segments = cmd === 'press' ? String(integer(value, 3)) : value
        check(typeof segments === 'string' && /^[0-3]{1,2}$/.test(segments))
        const allowed = marks(s, p)
        for (const j of segments) {
          check(
            allowed.includes(+j) && !p.marks.includes(j),
            a === 'service' ? '这一段已经干净了。' : '这一段已经压平了。'
          )
          p.marks += j
        }
        return
      }
      case 'roll':
        check(empty)
        check(p.marks.length === 2, a === 'service' ? '滤芯槽里还有冰渣和毛絮。' : '压条下还能透光。')
        return finish(s, p, api)
      case 'brush':
        check(wiring(s, p).pad === integer(value, 2), '这枚触点很亮。')
        p.clean = true
        return
      case 'clip': {
        check(typeof value === 'string' && /^[012]{1,3}$/.test(value))
        const cable = p.cable + value
        const reason = bench.cableIssue(s, p, cable)
        check(!reason, reason)
        p.cable = cable
        return
      }
      case 'undo':
        check(empty)
        check(p.cable, '线还在架上。')
        p.cable = p.cable.slice(0, -1)
        p.dial = 0
        return
      case 'reset':
        check(p.trip && empty)
        p.trip = false
        p.dial = 0
        return
      case 'reserve': {
        check(a === 'cabin')
        const distance = integer(value, 30)
        check(isDistance(distance))
        const q = quote(s, a, distance)
        check(q && !q.reason, q?.reason)
        p.distance = distance
        p.min = q.min
        return
      }
      case 'turn':
        p.dial = integer(value, 3)
        return
      case 'test':
        check(empty)
        check(p.dial > 0, '旋钮还在断开位。')
        if (p.dial !== bench.rating(s, p)) {
          p.trip = true
          return
        }
        p.test = true
        if (!mobile(a)) finish(s, p, api)
        return
      case 'feed':
        return feed(s, p, value, api)
      case 'stop':
        check(a === 'cabin' && empty)
        return finish(s, p, api)
    }
    cmd satisfies never
  }
  return Object.freeze({
    act,
    valid,
    quote,
    stage,
    start,
    stock,
    site,
    mountName,
    length,
    wiring,
    route,
    mobile,
    mounts,
    canWithdraw,
    span,
    tol,
    marks,
    spacing,
  })
}
