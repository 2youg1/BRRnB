import { defaults as freshAir } from './cabin-air-state.ts'
import { end } from './calendar.ts'
import { capacity, powerStatus, vehicleLot } from './vehicle-power.ts'
import { columns, site, type Bench } from './power-bay-bench.ts'
import {
  available,
  clamped,
  counter,
  delivers,
  fits,
  hoisted,
  installationMinutes,
  isOrder,
  isRail,
  matchesQuote,
  mobile,
  mounts,
  part,
  powered,
  preparation,
  seals,
  spacing,
  spareCharge,
  type BayState as State,
  type Services,
  type WorkOrder,
} from './power-bay-order.ts'

function validFitting(s: State, p: WorkOrder, bench: Bench) {
  const { a } = p
  if (fits(a)) {
    if (p.match && !bench.measured(s, p)) return false
    if (p.side) {
      const placed = p.done && a === 'remount' ? isRail(p.side) : site(s, p).includes(p.side)
      if (!p.match || !placed) return false
    }
    if (p.done && mounts(a) && p.side !== s.retrofit?.rail) return false
  } else if (p.side || (p.cm && a !== 'measure')) return false
  if (p.lifted && (!hoisted(a) || !p.match)) return false
  if ((!clamped(a) && (p.bolt || p.delay)) || p.delay % 2) return false
  if (clamped(a) && (p.clean || p.marks || p.done) && !bench.tight(s, p)) return false
  if (p.marks) {
    if (!seals(a) || new Set(p.marks).size !== p.marks.length) return false
    const marks = bench.marks(s, p)
    if (!Array.from(p.marks, Number).every((i) => marks.includes(i))) return false
  }
  if (a === 'measure' && (p.checked || p.match)) return false
  if (mobile(a)) return !p.match && (!p.checked || p.test)
  return !p.checked || (p.match && (!fits(a) || !!p.side) && (!hoisted(a) || p.lifted))
}

function validCircuit(s: State, p: WorkOrder, bench: Bench) {
  if (p.clean && (!powered(p.a) || (!mobile(p.a) && !p.paid))) return false
  if (p.cable && (!p.clean || bench.cableIssue(s, p, p.cable))) return false
  if ((p.dial || p.trip || p.test) && p.cable.length !== columns(s, p)) return false
  if (p.test && (!p.dial || (p.trip && !(p.done && p.a === 'cabin')))) return false
  if (mobile(p.a) && p.paid) return p.test
  if (p.test && !mobile(p.a) && !p.done) return false
  if (p.trip && (!p.dial || p.dial === bench.rating(s, p))) return false
  return !p.test || p.dial === bench.rating(s, p)
}

function signed(s: State, p: WorkOrder, bench: Bench) {
  if (!p.fee && !counter(p.a)) return p.paid === 'free' && (p.a === 'remount' || p.a === 'cabin')
  const row = s.l.entries.find((x) => x.id === p.paid)
  if (!row || row.kind !== 'cash') return false
  if (p.fee ? row.at !== p.at || row.amount !== -100 * p.fee : row.at !== s.t || row.amount <= 0) return false
  if (delivers(p.a)) {
    const bill = row.housePower
    if (!bill) return false
    if (bill.action !== 'order') return p.a === bill.action
    return p.a === (bill.kind === 'upgrade' ? 'upgrade' : 'order-' + bill.kind)
  }
  const name = p.a === 'fan' ? '排风与双探头' : bench.quote(s, p.a)?.name
  return row.label === '车厢 · ' + name
}

function validTransfer(s: State, p: WorkOrder, bench: Bench, deps: Services) {
  const { due, sent, initial, raw } = p
  if (due === undefined || p.base === undefined || initial === undefined || sent > due) return false
  if (!s.retrofit || p.base + sent !== s.retrofit.power) return false
  const base: State = {
    ...s,
    t: p.at,
    retrofit: { ...s.retrofit, power: p.base },
    cabinAir: { ...(s.cabinAir ?? freshAir(p.at)), cell: initial },
  }
  if (p.a === 'cabin') {
    if (p.fee || raw === undefined || s.tank?.raw !== raw - sent * 5 || preparation(p, due) !== 5 || initial < 5)
      return false
    base.tank = { ...s.tank, raw }
    const v = deps.energy.status(base)
    if (!v?.ev || due > spareCharge(v, p.distance)) return false
  } else if (raw || (p.done && sent !== due) || due !== capacity(base) - p.base) return false
  const q = bench.quote(base, p.a, p.distance)
  if (!q || q.reason || !matchesQuote(p, q) || (p.a === 'cabin' && (!('n' in q) || q.n !== due))) return false
  if (p.dial !== bench.rating(base, p)) return false
  if (!p.done && (p.trip || due === sent || sent % spacing(p.a))) return false
  const elapsed = preparation(p, due) + Math.ceil(sent / spacing(p.a))
  return p.done && p.trip ? s.t <= p.at + p.min * 60 : s.t === p.at + elapsed * 60
}

function validWork(s: State, p: WorkOrder, bench: Bench) {
  const { a } = p
  if (counter(a)) return p.done && s.t === p.at + p.min * 60
  if (a === 'collect') {
    const pack = powerStatus(s).pack
    if (pack?.id !== p.paid || pack.at !== p.at + p.min * 60 || p.delay) return false
  } else if (a === 'fan') {
    if (p.fee !== 158 || p.min !== 45 || p.done !== (s.cabinAir?.fan !== 'none')) return false
  } else {
    if (!matchesQuote(p, bench.quote(s, a))) return false
    const item = fits(a) && part(a)
    if (item && !!s.retrofit?.installed[item] !== p.done) return false
  }
  if (p.done && (seals(a) ? p.marks.length !== 2 : !p.test)) return false
  return s.t === p.at + (p.delay + (p.done ? p.min : installationMinutes(p))) * 60
}

export function validOrder(s: State, bench: Bench, deps: Services) {
  const p = s.retrofitShift
  if (p === undefined) return true
  if (!isOrder(p) || !available(s) || s.inside || s.parking?.hold) return false
  if (p.loc !== s.loc || p.lot !== vehicleLot(s) || p.at > s.t || s.t >= end) return false
  const { a } = p
  if ((a === 'remount' || mobile(a)) && !s.retrofit?.installed?.cell) return false
  if ((p.from === 'air' && a !== 'fan') || (p.from === 'energy' && a !== 'cabin')) return false
  if (a !== 'cabin' && p.distance !== 10) return false
  if (!validFitting(s, p, bench) || !validCircuit(s, p, bench)) return false
  if (!(mobile(a) && p.paid) && [p.due, p.base, p.initial, p.raw].some((v) => v !== undefined)) return false
  if (!p.paid) {
    if (s.t !== p.at || p.done || p.bolt || p.marks || p.sent || p.delay) return false
    const q = bench.quote(s, a, p.distance)
    return !!q && !q.reason && matchesQuote(p, q)
  }
  if (!p.checked || !signed(s, p, bench)) return false
  if (mobile(a)) return validTransfer(s, p, bench, deps)
  return !p.sent && !(p.done && p.trip) && validWork(s, p, bench)
}
