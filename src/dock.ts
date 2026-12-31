import { end } from './calendar.ts'
import { createDockRules, guard, handling, marks, nat, slack, snag, stage, tension } from './dock-rules.ts'
import type { DockApi, DockJob, DockServices, DockStamp, DockState } from './dock-state'
import { fitStamp } from './fit-space.ts'
import type { Gear } from './handling'

const unloading = (count: number) => 12 * count
function matches<T extends object>(expected: T, actual: T) {
  for (const key in expected) if (actual[key] !== expected[key]) return false
  return true
}

export function createDock(services: DockServices) {
  const { shape, makePlan, fresh, blocked, fit, positions, apply, play } = createDockRules(services)

  function plan(s: DockState, gear: Gear = s) {
    return makePlan(s, gear, services.vehicle(s))
  }

  function manifest(s: DockState) {
    const j = s.job
    guard(j)
    const p = fresh(s)
    if (j.stow !== undefined && j.stow !== 'sealed') {
      play(p, j.stow)
      guard(p.done && nat(j.loadSpent) && p.spent <= j.loadSpent)
      if (j.rig) guard(j.loadSpent === j.rig.budget + p.spent - handling(j.count))
    } else {
      guard(!p.ratchet && p.plan.fits)
      p.plan.cages.forEach((r, i) => {
        const index = p.plan.load.findIndex((b) => b.rank === p.boxes.length - 1 - i)
        p.boxes[index] = r
        p.bands[index] = p.plan.load[index].ring
        p.tops[index] = true
      })
    }
    guard(p.plan.fits && matches(p.gear, s))
    return p
  }

  function board(s: DockState) {
    const q = s.dockShift
    guard(q)
    const drop = q.trip > 0
    const p = drop ? manifest(s) : fresh(s)
    if (drop) {
      p.drop = true
      p.jam = snag(p)
      p.open = p.done = p.shut = false
      p.mat = true
      p.spent = 0
      p.reply = ''
    }
    play(p, q.steps)
    guard(matches(p.gear, s))
    return p
  }

  function dispatch(s: DockState) {
    const j = s.job
    guard(j)
    if (!j.count || j.from === j.to) return
    guard(s.loaded && !s.bench && !s.dockShift && s.loc === j.from && j.route, '运单上找不到出车联。')
    if (j.stow === undefined) {
      guard(j.rig === undefined)
      j.stow = 'sealed'
    }
    manifest(s)
  }

  function stamp(s: DockState, j: DockJob, initial: Gear = s): DockStamp {
    guard(j.attendance)
    const w = services.weather(s, j.attendance.start, j.from)
    return {
      id: j.id,
      count: j.count,
      plate: services.plate(s) || services.vehicle(s),
      bed: initial.bed,
      locker: initial.locker,
      ...(s.fitout && services.vehicle(s) === 'thin' ? { fitout: fitStamp(s.fitout) } : {}),
      ...(s.retrofit?.rail === 'tail' ? { rack: true } : {}),
      wet: !s.liner && (w.storm || w.precip > 0 || w.sky === '小雪'),
      to: j.to,
      cost: j.cost,
      gross: j.gross,
      duration: j.duration,
      liner: !!s.liner,
      km: j.route?.km ?? 0,
      min: j.route?.min ?? 0,
      fee: j.route?.fee ?? 0,
    }
  }

  function inspect(s: DockState) {
    const { job: j, dockShift: q } = s
    guard(s.mode === 'end' || j?.bay === q?.trip)
    if (s.loaded && j?.count && j.from !== j.to) guard(j.route)
    if (q === undefined && j?.stow === undefined && j?.rig === undefined) return
    guard(j)
    if (j.rig !== undefined) {
      const { rig, attendance } = j
      guard(
        rig &&
          !!rig.rack === (s.retrofit?.rail === 'tail') &&
          nat(rig.budget) &&
          rig.budget >= handling(j.count) &&
          s.loaded &&
          attendance
      )
      const expected = stamp(s, j, rig)
      guard((j.from === j.to || j.route) && expected.fitout === rig.fitout && matches(expected, rig))
      if (q?.trip === 0) {
        guard(q.work === attendance.work + rig.budget - handling(j.count) && j.loadSpent === rig.budget)
      } else if (s.mode !== 'end') {
        guard(j.stow !== undefined && nat(j.loadSpent))
        const travel = q ? q.trip - unloading(j.count) : 0
        guard((q?.work ?? s.workMinutes) >= attendance.work + j.loadSpent + travel)
        if (q) {
          const delay = j.pumpTicket ? j.route?.energy?.delay : 0
          guard(delay !== undefined && q.trip >= j.duration + rig.min - delay)
        }
      } else if (!q && j.stow === undefined) return
    }
    guard(s.loaded && j.from === s.loc && !s.journey && !s.shift && !s.vendor?.shift)
    if (q === undefined) {
      manifest(s)
      return
    }
    guard(
      q &&
        s.mode === 'city' &&
        !s.bench &&
        !s.cooking &&
        !s.inside &&
        q.id === j.id &&
        nat(q.trip) &&
        q.trip < end / 60
    )
    guard(q.trip >= unloading(j.count) || (!q.trip && j.stow === undefined))
    const p = board(s)
    guard(
      !p.done &&
        nat(q.start) &&
        nat(q.work) &&
        q.work + p.spent === s.workMinutes &&
        q.start + p.spent * 60 <= s.t
    )
    return p
  }

  function valid(s: DockState) {
    try {
      inspect(s)
      return true
    } catch {
      return false
    }
  }

  function start(s: DockState, trip = 0) {
    const j = s.job
    guard(j)
    if (!trip) {
      guard(nat(j.loadSpent))
      j.rig = { ...stamp(s, j), budget: j.loadSpent }
    }
    j.bay = trip
    s.dockShift = { id: j.id, trip, start: s.t, work: s.workMinutes, steps: [] }
    inspect(s)
  }

  function act(s: DockState, key: unknown, value: unknown = '', api: DockApi) {
    const { dockShift: q, job: j } = s
    guard(typeof key === 'string' && typeof value === 'string' && q && j, '没有待交接的货。')
    const p = inspect(s)
    guard(p, '没有待交接的货。')
    if (key === 'quit') {
      guard(!value)
      if (q.trip) {
        const spill = api.arriveTrip(s)
        api.note(s, '卸货台交班', '车留在' + services.zone(s.loc) + '的收货台边。' + spill)
      }
      delete s.dockShift
      return services.retire(s, (...entry) => api.note(...entry))
    }
    if (key === 'water') {
      guard(!value)
      if (p.drop) s.workZone = j.to
      try {
        return services.water(s, api)
      } finally {
        delete s.workZone
      }
    }

    const row = key === 'move' ? [key, value, services.delay(s)] : [key, value]
    const before = p.spent
    q.steps.push(apply(p, row))
    const span = p.spent - before
    if (key === 'move') Object.assign(s, p.gear)
    const until = s.t + span * 60
    s.labor = 'outside'
    if (p.drop) s.workZone = j.to
    try {
      if (key === 'push' || key === 'pull' || key === 'park' || key === 'land') services.lift(s)
      api.timed(s, 'workMinutes', span)
    } finally {
      delete s.labor
      delete s.workZone
    }
    if (s.failure || s.t < until) return
    api.note(s, p.drop ? '卸货台' : '装货台', p.reply)
    if (!p.done) return
    delete s.dockShift
    delete j.bay
    if (p.drop) {
      const extra = p.spent - unloading(j.count)
      api.note(s, '卸车', j.count + ' 笼交清，露天忙了 ' + p.spent + ' 分钟。')
      api.sign(s, q.trip + extra)
    } else {
      guard(nat(j.loadSpent))
      j.stow = q.steps
      j.loadSpent += p.spent - handling(j.count)
      api.note(s, '装好 · ' + j.name, j.count + ' 笼，' + services.zone(j.to) + '收。')
    }
  }

  return Object.freeze({
    start,
    dispatch,
    slack,
    tension,
    handling,
    act,
    valid,
    stage,
    board,
    manifest,
    plan,
    marks,
    shape,
    fit,
    positions,
    blocked,
    snag,
  })
}
