import { D, H, date, day, end, minute, period } from './calendar.ts'
import type { Incident, LedgerEntry, LedgerState, WorldState } from './state'

type Job = NonNullable<WorldState['job']>
type Motion = readonly [back: number, hand: number, focus: number]
type Minutes = 'workMinutes' | 'travelMinutes'
type Note = (s: WorldState, title: string, text: string) => void
type Reading = (s: WorldState) => number
type Update = (s: WorldState) => void
type Withhold = (at: number, id: string, net: number) => void

type ClockBase = {
  note: Note
  temperature: Reading
  soreness: Reading
  L: {
    settle(ledger: LedgerState, at: number, withhold: Withhold): LedgerEntry[]
    nextBill(ledger: LedgerState): { due: number } | null
  }
}

type Tick<P> = (s: WorldState, physical: P) => void
type Integrate<P> = (s: WorldState, elapsed: number, physical: P) => void
type Hourly = 'Benefits' | 'Rhinitis' | 'Habits' | 'Moisture' | 'Retrofit' | 'Pressures' | 'Complications'
type Completion = 'Parking' | 'Platform' | 'Resale' | 'Kitchen'

type ClockRules<P> = Record<Hourly | Completion, { tick: Tick<P> }> & {
  issues: (s: WorldState) => (Incident & { title: string; body: string })[]
  story: (event: Incident) => readonly [string, ...unknown[]]
  extra: (s: WorldState, type: string) => number
  power: (s: WorldState) => { usable: number }
  Garage: {
    due: Reading
    withhold(s: WorldState, physical: P, at: number, id: string, net: number): void
    collect: Tick<P>
    tick: Tick<P>
  }
  Streetside: { closing: Reading; leave(s: WorldState, closing: number, note: Note): void }
  Solvency: { deadline: Reading; assess: Tick<P> }
  StreetCat: { deadline: Reading; check: Tick<P>; tick: Tick<P> }
  Power: { advance(s: WorldState, seconds: number, temperature: Reading, drain: number): number }
  Inn: { charge: Integrate<P>; settle: Tick<P> }
  Metabolism: {
    advance(s: WorldState, elapsed: number, activity: string | undefined, physical: P): void
    hunger: Update
  }
  Physiology: {
    integrate(s: WorldState, elapsed: number, load?: Motion): void
    tick(s: WorldState, physical: P, load?: Motion): void
    exhausted(s: WorldState): boolean
    sleepHours: Reading
  }
  Workload: { log(s: WorldState, minutes: number, activity: string, load?: Motion): void; tick: Tick<P> }
  CabinAir: { advance: Integrate<P> }
  Exposure: { integrate(s: WorldState, physical: P, elapsed: number): void; tick: Tick<P> }
  LocalHeat: { advance: Integrate<P> }
  Charging: { check: Update }
  Conditioning: { signs: Tick<P> }
  Pantry: { tick: Tick<P>; expire: Tick<P> }
  Dispatch: { age: Tick<P> }
  Winter: { age: Tick<P> }
  Supply: { tick: Update }
  Fabrics: { airing: Update }
  Faces: { expire(s: WorldState, note: Note): void }
  AIAccount: { night(s: WorldState, at: number, physical: P): void }
}

const future = (value: number | undefined, now: number) => (value !== undefined && value > now ? value : Infinity)

export function createClock<P extends ClockBase>(base: P, rules: ClockRules<P>) {
  const { L, note, soreness, temperature } = base
  const physical = { ...base, advance, settle }
  const { issues, story, extra, power } = rules

  function settle(s: WorldState) {
    const rows = L.settle(s.l, s.t, (at, id, net) => rules.Garage.withhold(s, physical, at, id, net))
    for (const r of rows)
      if (r.label !== '车款分期' || r.id.startsWith('garage/late/'))
        s.history.push({
          at: r.at,
          title: r.label,
          text:
            r.kind === 'missed'
              ? '仍欠 ¥' + (r.arrears / 100).toFixed(2) + '，明早重扣。'
              : (r.amount >= 0 ? '+' : '−') + '¥' + (Math.abs(r.amount) / 100).toFixed(2),
        })
    if (rules.Garage.due(s) <= s.t) rules.Garage.collect(s, physical)
  }
  function confirmJob(j: Job) {
    delete j.callAt
    delete j.replyBy
  }
  function contact(s: WorldState) {
    const j = s.job
    if (!j?.replyBy || s.loaded) return
    if (s.t === j.callAt && power(s).usable) {
      confirmJob(j)
      note(s, '货主来电', j.name + ' · 接了电话，说好按时到场。')
    } else if (s.t >= j.replyBy) {
      s.missedCall = j.callAt
      s.missedJobs = [...(s.missedJobs || []).filter((id) => id.startsWith(day(s) + ':')), j.id]
      s.job = null
    }
  }

  function moneyDeadline(s: WorldState) {
    return Math.min(
      s.l.pending[0]?.due ?? Infinity,
      L.nextBill(s.l)?.due ?? Infinity,
      rules.Garage.due(s),
      s.l.debt ? future(s.l.maturity, s.t) : Infinity,
      rules.Solvency.deadline(s)
    )
  }

  function nextBoundary(s: WorldState, to: number, moneyDue: number, closing: number) {
    return Math.min(
      to,
      rules.StreetCat.deadline(s),
      s.innRoom?.until ?? Infinity,
      future(moneyDue, s.t),
      future(s.job?.callAt, s.t),
      future(s.job?.replyBy, s.t),
      s.inside ? future(closing, s.t) : Infinity,
      (Math.floor(s.t / H) + 1) * H,
      future(s.warmUntil, s.t)
    )
  }

  function hourly(s: WorldState, load?: Motion) {
    rules.Benefits.tick(s, physical)
    rules.Exposure.tick(s, physical)
    rules.Rhinitis.tick(s, physical)
    rules.Conditioning.signs(s, physical)
    rules.Habits.tick(s, physical)
    rules.Physiology.tick(s, physical, load)
    rules.Workload.tick(s, physical)
    rules.Moisture.tick(s, physical)
    rules.StreetCat.tick(s, physical)
    rules.Charging.check(s)
    rules.Retrofit.tick(s, physical)
    rules.Pantry.tick(s, physical)
    rules.Dispatch.age(s, physical)
    rules.Winter.age(s, physical)
    rules.Pressures.tick(s, physical)
    rules.Parking.tick(s, physical)
    rules.Supply.tick(s)
    rules.Fabrics.airing(s)
    const previousEmpty = s.empty
    rules.Metabolism.hunger(s)
    if (previousEmpty < 12 && s.empty >= 12)
      note(s, '皮带松了一格', '旧扣眼留着一道白印。扶着车门站起来，腿又软了一下。')
    if (previousEmpty < 32 && s.empty >= 32)
      note(s, '饿得发慌', '站起身，四周暗了一圈。趁还能走动，得把这几天落下的饭补回来。')
    if (s.empty >= 48) {
      s.ending = 'hunger'
      s.failure = '连日没能吃饱，眼前一阵发黑，你在路边失去了意识。'
    }
    if (rules.Physiology.exhausted(s)) {
      s.ending = 'fatigue'
      s.failure = '连日欠下的睡眠再也补不回来，天旋地转间，你倒在了路边。'
    }
    if (!s.asleep && s.t - s.lastRest >= 64 * H && rules.Physiology.sleepHours(s) < 0.6) {
      s.ending = 'fatigue'
      s.failure = '在连续两夜没合眼之后，你倒在了路边。'
    }
    if (!s.failure) rules.Complications.tick(s, physical)
  }

  function close(s: WorldState, begin: number, dawn: number) {
    for (const e of issues(s)) {
      if (e.at > begin) note(s, e.title, e.body + (e.major ? ' 估计要到' + date(e.until).md + '。' : ''))
    }
    for (const e of s.schedule) {
      if (
        e.major &&
        e.until > begin &&
        e.until <= s.t &&
        !s.cleared.includes(e.key) &&
        s.workshopShift?.key !== e.key
      )
        note(s, story(e)[0], '这几天的不便总算过去了。')
    }
    rules.Pantry.expire(s, physical)
    rules.Parking.tick(s, physical)
    rules.Supply.tick(s)
    rules.Faces.expire(s, note)
    settle(s)
    rules.Garage.tick(s, physical)
    rules.Platform.tick(s, physical)
    rules.Resale.tick(s, physical)
    rules.Kitchen.tick(s, physical)
    if (s.t >= dawn) {
      rules.AIAccount.night(s, dawn - 60, physical)
      if (soreness(s) >= 2) s.blue = Math.min(8, (s.blue || 0) + 1)
      if ((s.brightAt ?? -D) < dawn - D) s.blue = Math.min(8, (s.blue || 0) + 1)
    }
    if (s.odor === 1 && s.t >= dawn) {
      s.odor = 2
      note(s, '货厢', '垫布闷了一夜，尾门一开，鱼腥味就冒了出来。')
    }
    if (s.job && !s.loaded && s.job.deadline <= s.t && s.forecourtShift?.service !== 'load') {
      note(s, '留单到期', s.job.name + ' · 货主已另找司机。')
      s.job = null
    }
    if (s.t >= end || s.failure) s.mode = 'end'
  }

  function advance(s: WorldState, min: number, activity?: string, load?: Motion) {
    const begin = s.t
    const closing = rules.Streetside.closing(s)
    rules.Streetside.leave(s, closing, note)
    const to = Math.min(end, s.t + Math.round(min * 60))
    const dawn = period(s) + (minute(s) < 360 ? 0 : D) + 6 * H
    if (rules.Garage.due(s) <= s.t) settle(s)
    if (min > 0) rules.Solvency.assess(s, physical)
    while (s.t < to && !s.failure) {
      const moneyDue = moneyDeadline(s)
      const boundary = nextBoundary(s, to, moneyDue, closing)
      const elapsed = rules.Power.advance(s, boundary - s.t, temperature, extra(s, 'screen') || 1)
      s.t += elapsed
      contact(s)
      rules.StreetCat.check(s, physical)
      if (s.innRoom) {
        rules.Inn.charge(s, elapsed, physical)
        rules.Inn.settle(s, physical)
      }
      if (moneyDue <= s.t) settle(s)
      rules.Metabolism.advance(s, elapsed, activity, physical)
      rules.Physiology.integrate(s, elapsed, load)
      if (activity && activity !== 'exercise' && activity !== 'errand')
        rules.Workload.log(s, elapsed / 60, activity, load)
      rules.CabinAir.advance(s, elapsed, physical)
      if (!s.failure) rules.Exposure.integrate(s, physical, elapsed)
      rules.LocalHeat.advance(s, elapsed, physical)
      if (s.failure) break
      if (s.t % H === 0) hourly(s, load)
      rules.Streetside.leave(s, closing, note)
      if (s.streaming && !power(s).usable) break
      if (!s.failure && s.t < to) rules.Solvency.assess(s, physical)
      if (s.failure) break
    }
    close(s, begin, dawn)
  }

  function timed(s: WorldState, key: Minutes, min: number, load?: Motion) {
    const start = s.t
    advance(s, min, key, load)
    s[key] = (s[key] || 0) + (s.t - start) / 60
  }

  return { physical, advance, timed, confirmJob }
}
