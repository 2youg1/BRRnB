import { D, H, day, end, officeStart, officeClosing, openingMinutes } from './calendar.ts'
import type { LedgerState, SeedApi, TrailEntry, WorldState } from './state'

type LegacySave = Omit<WorldState, 'prologue'> & {
  prologue?: string | true
  photos?: unknown
  photoDay?: number
  metabolism?: { waterAt?: number; dose: number; drinkAt: number; ban: number }
  hydration?: { urge?: number }
  airwave?: unknown
  airwaveShift?: unknown
  claimed?: unknown
}
type Shift = NonNullable<WorldState['shift']>
type BenchState = NonNullable<WorldState['bench']>
type Migration = { restore(s: LegacySave): void }
type Probe = (s: WorldState) => unknown
type SaveRules = {
  zones: readonly unknown[]
  plans: Record<string, readonly unknown[]>
  terms: readonly { days: number }[]
  offices: object
  stories: Record<string, readonly unknown[]>
  power: (s: WorldState) => { usable: number }
  issues: Probe
  orders: Probe
  feelings: Probe
  validators: readonly { valid(s: WorldState): boolean }[]
  WorldSeed: SeedApi
  Places: { get(id: string): unknown }
  Ledger: { restore(ledger: LedgerState, at: number): void }
  Benefits: Migration
  Garage: Migration & { model(s: WorldState): string }
  Parking: { impounded(s: LegacySave): boolean }
  Bench: Migration & {
    segments(duration: number): number
    current(s: WorldState, bench: BenchState): unknown
  }
  Hawker: Migration
  Winter: { restore(s: LegacySave): unknown }
  Cargo: { plan(bed: string, locker: string, count: number, model: string): unknown }
  Blocks: { hubs: Record<number, { floors: readonly unknown[] }> }
  Academy: { plan(s: WorldState): { zone: number }; valid(shift: Shift): boolean }
  Faces: { all: Record<string, { kind?: string; chapters?: { choices: unknown[] }[] }> }
}

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function versionOne(raw: unknown): raw is { schema_version: 1 } {
  return record(raw) && raw.schema_version === 1
}

const safeInteger = (value: unknown): value is number => Number.isSafeInteger(value)
const jobId = /^[0-9]+:[a-z]+:(all|[0-9]|1[0-9]|2[0-3])$/

function validFields(s: WorldState) {
  if (![s.items, s.p, s.l, s.subs].every(record)) return false
  if (![s.gear, s.faces, s.sent].every((v) => v === undefined || record(v))) return false
  if (![s.first, s.liner].every((v) => v === undefined || typeof v === 'boolean')) return false
  if (s.scenario !== undefined && !['start', 'easy', 'ice'].includes(s.scenario)) return false
  return [
    s.odor,
    s.door,
    s.warmUntil,
    s.story,
    s.played,
    s.relax,
    s.lastMeal,
    s.started,
    s.walked,
    s.brightAt,
    s.blue,
    s.workMinutes,
    s.travelMinutes,
    s.effort,
    s.strain,
    s.nights,
    s.lastRest,
    s.rest,
    s.cold,
    s.empty,
    s.chill,
    s.exposureAt,
  ].every((v) => v === undefined || (Number.isFinite(v) && Math.abs(v) <= Number.MAX_SAFE_INTEGER))
}

export function createSaveRules(rules: SaveRules) {
  const { zones, plans, terms, offices, stories, Garage, Bench, Blocks, Faces, Academy } = rules

  function validSubscriptions(s: WorldState) {
    return Object.entries(s.subs).every(
      ([k, v]) =>
        v &&
        Object.hasOwn(plans, k) &&
        Number.isSafeInteger(v.tier) &&
        !!plans[k][v.tier - 1] &&
        terms.some(
          (it) =>
            it.days === (v.days === undefined ? 7 : v.days) &&
            Number.isSafeInteger(v.until) &&
            v.until >= 0 &&
            v.until <= s.t + it.days * D
        )
    )
  }
  function restore(raw: unknown): unknown {
    if (!versionOne(raw)) return raw
    const s = raw as LegacySave
    if (s.items?.photo) {
      delete s.items.photo
      if (s.mode === 'office' && !s.prologue) s.packingCarry = 4
    }
    if (s.photos && Array.isArray(s.history)) s.history = s.history.filter((e) => e.title !== '合照背面')
    if (s.photos && Array.isArray(s.trail))
      s.trail = s.trail.map((row: TrailEntry) =>
        row.label === '合照背面' ? { ...row, label: '歇了一会儿' } : row
      )
    delete s.photos
    delete s.photoDay
    const p = s.metabolism
    if (
      s.hydration?.urge === undefined &&
      p?.waterAt === undefined &&
      p !== undefined &&
      Number.isFinite(p.dose) &&
      p.dose > 0 &&
      p.dose < 1 &&
      p.drinkAt > 0 &&
      p.ban <= s.t &&
      s.lastRest > p.drinkAt
    )
      p.dose = 0
    if (s.sleep === undefined) s.sleep = []
    rules.Ledger.restore(s.l, s.t)
    rules.Benefits.restore(s)
    Garage.restore(s)
    if (s.airwave && s.airwaveShift && rules.Parking.impounded(s)) delete s.airwaveShift
    Bench.restore(s)
    rules.Hawker.restore(s)
    if (
      s.mode === 'office' &&
      s.started === 9.5 * H &&
      (!s.prologue || s.prologue === true) &&
      s.legacyPacked === undefined
    ) {
      s.legacyPacked = Object.keys(s.items || {}).length
      s.firstMorning = true
    }
    if (s.prologue === true) {
      delete s.prologue
      delete s.claimed
      s.firstMorning = true
    }
    if (Array.isArray(s.history))
      for (let i = 0; i < s.history.length; i++) {
        const event = s.history[i]
        if (event?.title === '夜航来信') s.history[i] = { ...event, title: '林檎来信' }
      }
    return rules.Winter.restore(s)
  }
  function journalValid(s: WorldState) {
    const time = (at: number) => Number.isSafeInteger(at) && at >= 0 && at <= s.t
    const location = (z: number) => Number.isInteger(z) && !!zones[z]
    const dated = (d: number) => Number.isInteger(d) && d >= 1 && d <= day(s)
    const meal = (e: { at: number; label: string }) => e && time(e.at) && typeof e.label === 'string'
    return (
      Array.isArray(s.sleep) &&
      s.sleep.every((r) => r && time(r.at) && dated(r.d) && typeof r.text === 'string') &&
      Array.isArray(s.workDays) &&
      s.workDays.every(dated) &&
      Array.isArray(s.eaten) &&
      s.eaten.every(meal) &&
      Array.isArray(s.readings) &&
      s.readings.every(meal) &&
      Array.isArray(s.done) &&
      s.done.every((id) => typeof id === 'string') &&
      (s.punches === undefined ||
        (Array.isArray(s.punches) &&
          s.punches.every(
            (r) => r && time(r.at) && dated(r.day) && location(r.zone) && Number.isFinite(r.gross)
          ))) &&
      Array.isArray(s.history) &&
      s.history.every((e) => e && time(e.at) && typeof e.title === 'string' && typeof e.text === 'string') &&
      (s.trail === undefined ||
        (Array.isArray(s.trail) &&
          s.trail.every(
            (r: TrailEntry) =>
              r &&
              time(r.start) &&
              time(r.end) &&
              r.start < r.end &&
              location(r.from) &&
              location(r.to) &&
              typeof r.label === 'string' &&
              ['meet', 'work', 'drive', 'rest', 'life'].includes(r.kind)
          ))) &&
      Array.isArray(s.schedule) &&
      s.schedule.every(
        (e) =>
          e &&
          Object.hasOwn(stories, e.type) &&
          Number.isInteger(e.variant ?? 0) &&
          !!stories[e.type][e.variant ?? 0] &&
          typeof e.major === 'boolean' &&
          Number.isInteger(e.at) &&
          e.at >= 0 &&
          e.at < end &&
          Number.isInteger(e.until) &&
          e.until > e.at &&
          e.until <= end + D &&
          typeof e.key === 'string' &&
          /^[0-9]+-[a-z]+$/.test(e.key)
      ) &&
      Array.isArray(s.cleared) &&
      s.cleared.every((k) => typeof k === 'string')
    )
  }
  function validHeader(state: WorldState) {
    if (
      !validFields(state) ||
      Object.hasOwn(state, 'workZone') ||
      /[<>]/.test(JSON.stringify(state)) ||
      !Number.isInteger(state.t) ||
      state.t < 0 ||
      state.t > end ||
      !rules.WorldSeed.valid(state.seed) ||
      !Number.isSafeInteger(state.seq) ||
      state.seq < 0 ||
      state.seq === Number.MAX_SAFE_INTEGER ||
      !Number.isInteger(state.loc) ||
      !zones[state.loc] ||
      (state.waypoint !== undefined && !rules.Places.get(state.waypoint)) ||
      !['office', 'city', 'end'].includes(state.mode) ||
      !Number.isSafeInteger(state.l?.cash) ||
      !journalValid(state) ||
      (state.mode === 'end') !== (state.t === end || !!state.failure) ||
      (state.failure !== undefined && typeof state.failure !== 'string') ||
      typeof state.loaded !== 'boolean' ||
      (state.loaded && !state.job) ||
      !Array.isArray(state.l.entries) ||
      !Array.isArray(state.l.pending) ||
      !Object.keys(state.items).every((k) => Object.hasOwn(offices, k) || k === 'curtain') ||
      !Number.isFinite(rules.power(state).usable) ||
      (state.missedJobs !== undefined &&
        (!Array.isArray(state.missedJobs) ||
          state.missedJobs.length > 64 ||
          !state.missedJobs.every((id) => typeof id === 'string' && jobId.test(id)))) ||
      (state.missedCall !== undefined &&
        (!Number.isSafeInteger(state.missedCall) || state.missedCall < 0 || state.missedCall > state.t)) ||
      ((state.job?.callAt !== undefined || state.job?.replyBy !== undefined) &&
        (state.loaded ||
          !safeInteger(state.job.callAt) ||
          !safeInteger(state.job.replyBy) ||
          state.job.callAt < 0 ||
          state.job.callAt >= state.job.replyBy ||
          state.job.replyBy > state.job.deadline ||
          state.job.replyBy <= state.t ||
          state.job.replyBy - state.job.callAt > 1800)) ||
      (state.job && (!zones[state.job.from] || !zones[state.job.to] || !jobId.test(state.job.id)))
    )
      return false
    if ((state.hero !== undefined && state.hero !== '享平') || (state.prologue && state.mode !== 'office'))
      return false
    return true
  }

  function validOpening(state: WorldState) {
    if (
      state.prologue !== undefined &&
      (!Object.hasOwn(openingMinutes, state.prologue) ||
        !state.firstMorning ||
        state.t !== openingMinutes[state.prologue] * 60)
    )
      return false
    if (state.firstMorning !== undefined && (state.firstMorning !== true || state.mode !== 'office')) return false
    if (
      (state.prologue === 'call' || state.prologue === 'reply') &&
      (!state.aiAccount?.c?.carried || !state.aiAccount?.m?.carried)
    )
      return false
    if (
      state.mode === 'office' &&
      !state.prologue &&
      (state.t < officeStart * 60 || state.t > officeClosing * 60)
    )
      return false
    if (!Object.values(state.items).every((v) => v === true)) return false
    if (state.flask && state.flask.apple !== undefined && state.flask.apple !== true) return false
    if (
      state.flask &&
      (!state.items.flask ||
        !Number.isInteger(state.flask.sips) ||
        state.flask.sips < 0 ||
        state.flask.sips > 2 ||
        !Number.isSafeInteger(state.flask.filled) ||
        state.flask.filled < 0 ||
        state.flask.filled > state.t)
    )
      return false
    return true
  }

  function validActivity(state: WorldState) {
    const { curtain, shift, bench, inside } = state
    if (
      curtain &&
      (!state.items.curtain ||
        typeof curtain.hung !== 'boolean' ||
        !Number.isInteger(curtain.damp) ||
        curtain.damp < 0 ||
        curtain.damp > 4)
    )
      return false
    if (inside && (inside.zone !== state.loc || !Blocks.hubs[inside.zone]?.floors[inside.floor])) return false
    if (
      shift &&
      (state.loaded ||
        shift.zone !== state.loc ||
        !Number.isInteger(shift.day) ||
        shift.day > day(state) ||
        (shift.academy && shift.zone !== Academy.plan(state).zone))
    )
      return false
    if (shift?.academy && !Academy.valid(shift)) return false
    if (bench && state.mode !== 'end') {
      if (
        !Number.isInteger(bench.step) ||
        bench.step < 0 ||
        bench.step >= bench.segments ||
        !Number.isInteger(bench.duration) ||
        bench.duration <= 0 ||
        bench.segments !== Bench.segments(bench.duration)
      )
        return false
      if (
        !['clockin', 'clockout', 'academy', 'patrol', 'deliver'].includes(bench.command) ||
        bench.job.zone !== state.loc
      )
        return false
      if (bench.command === 'deliver' ? !state.job || !state.loaded : !shift) return false
      if (!Number.isInteger(bench.started) || bench.started > state.t) return false
      if (JSON.stringify(bench.task) !== JSON.stringify(Bench.current(state, bench))) return false
    }
    return true
  }

  function validContacts(state: WorldState) {
    const { parcel } = state
    if (
      parcel &&
      (Faces.all[parcel.id]?.kind !== 'errand' ||
        !Number.isInteger(parcel.until) ||
        state.faces?.[parcel.id]?.[0]?.status !== 'carrying')
    )
      return false
    const known = (id: string) => /^\d+$/.test(id) && Object.hasOwn(Faces.all, id)
    const recorded = (at: number) => Number.isSafeInteger(at) && at >= 0 && at <= state.t
    for (const [id, at] of Object.entries(state.sent || {})) {
      if (!known(id) || !recorded(at)) return false
    }
    for (const [id, actions] of Object.entries(state.faces || {})) {
      if (!known(id)) return false
      const p = Faces.all[id]
      if (!Array.isArray(actions) || actions.length > (p.chapters?.length || 1)) return false
      if (
        actions.some(
          (entry, j) =>
            !recorded(entry.at) ||
            !Number.isInteger(entry.index) ||
            entry.index < 0 ||
            entry.index >= (p.chapters?.[j].choices.length || 2) ||
            typeof entry.reply !== 'string'
        )
      )
        return false
    }
    return true
  }

  function validSave(raw: unknown): boolean {
    try {
      if (!versionOne(raw)) return false
      const state = raw as WorldState
      if (!validHeader(state) || !validOpening(state) || !validSubscriptions(state)) return false
      if (!rules.validators.every((system) => system.valid(state))) return false
      if (
        state.thermalReserve !== undefined &&
        !(Number.isFinite(state.thermalReserve) && state.thermalReserve >= 0 && state.thermalReserve <= 1)
      )
        return false
      rules.Cargo.plan(state.bed, state.locker, 0, Garage.model(state))
      rules.issues(state)
      rules.orders(state)
      rules.feelings(state)
      return validActivity(state) && validContacts(state)
    } catch {
      return false
    }
  }
  return { restore, validSave }
}
