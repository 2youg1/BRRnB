import * as Result from 'effect/Result'
import { end } from './calendar.ts'
import { notifyRelease } from './freight-call.ts'
import type { WorldCommand } from './commands'
import { assertRule, RuleRejection } from './rejection.ts'
import type { StepResult, TrailEntry, WorldState } from './state'

type Note = (s: WorldState, title: string, text: string) => void
type Update = (s: WorldState) => void
type StepRules<P, Delay> = {
  physical: P
  action(s: WorldState, args: WorldCommand): void
  delayFor: (s: WorldState, cmd: string, a?: unknown, b?: unknown) => Delay
  afterAction(s: WorldState, delay: Delay): void
  note: Note
  power: (s: WorldState) => { usable: number }
  AIAccount: {
    appeal(s: WorldState, at: number, physical: P): void
    deliver(s: WorldState, physical: P): void
  }
  Venues: { active(s: WorldState): string | undefined; clear: Update }
  Places: { available(s: WorldState, id: string): boolean }
  Frost: { turn: Update }
  StreetCat: { notice: Update }
  Haven: { tidy: Update }
  Camp: { finish: Update }
  Hydration: { relieve: Update }
  Forecourt: { interrupt(s: WorldState, physical: P): void }
  Linqin: { echo(s: WorldState, at: number, command: string, note: Note): void }
  Solvency: { assess(s: WorldState, physical: P, final: boolean): void }
  Inn: { settle(s: WorldState, physical: P): void }
  Vendor: { finishNoodles(s: WorldState, physical: P, final: boolean): void }
  Garage: { restore: Update }
}

function fork(state: WorldState): WorldState {
  const empty: never[] = []
  const draft: WorldState = structuredClone({
    ...state,
    l: { ...state.l, entries: empty },
    trail: empty,
    history: empty,
    eaten: empty,
    readings: empty,
    schedule: empty,
    pressureTable: empty,
    punches: empty,
    sleep: empty,
    ...(state.palate && { palate: empty }),
  })
  draft.l.entries = state.l.entries.slice()
  draft.trail = state.trail || []
  draft.history = state.history.slice()
  draft.eaten = state.eaten?.slice()
  draft.readings = state.readings?.slice()
  draft.schedule = state.schedule?.slice()
  draft.pressureTable = state.pressureTable?.slice()
  draft.punches = state.punches?.slice()
  draft.sleep = state.sleep?.slice()
  if (state.palate) draft.palate = state.palate
  return draft
}

function kindOf(previous: WorldState, next: WorldState, [cmd, a]: WorldCommand): TrailEntry['kind'] {
  if (['meet', 'pass', 'drop'].includes(cmd)) return 'meet'
  if (next.workMinutes > previous.workMinutes) return 'work'
  if (next.travelMinutes > previous.travelMinutes && !previous.parking?.hold) return 'drive'
  if (['rest', 'sleep', 'nap', 'walk', 'hike', 'sit', 'read', 'study'].includes(cmd)) return 'rest'
  if ((cmd === 'inn' || cmd === 'haven') && (a === 'lights' || a === 'sit')) return 'rest'
  return 'life'
}

function commit(previous: WorldState, s: WorldState, args: WorldCommand): StepResult {
  const events = s.history.slice(previous.history.length)
  if (s.t > previous.t) {
    const kind = kindOf(previous, s, args)
    const label = events.find((e) => !e.text.includes('¥'))?.title || s.history.at(-1)?.title || args[0]
    const entry = { start: previous.t, end: s.t, kind, from: previous.loc, to: s.loc, label }
    s.trail = [...s.trail, entry]
  }
  return { s, events }
}

export function createStep<P, Delay>(rules: StepRules<P, Delay>) {
  const { physical, note, power, delayFor, AIAccount, Venues, Forecourt } = rules

  function mark(s: WorldState, id: string) {
    assertRule(
      s.mode === 'city' && !s.prologue && !s.journey && !s.cooking && !Venues.active(s) && !s.vendor?.shift,
      '等回到街上再看地图。'
    )
    if (id === '' && s.waypoint) delete s.waypoint
    else {
      assertRule(rules.Places.available(s, id), '找不到这个地址。')
      s.waypoint = id
    }
  }

  function finish(s: WorldState) {
    if (s.forecourtShift) Forecourt.interrupt(s, physical)
    rules.Inn.settle(s, physical)
    if (s.journey?.ticket) delete s.journey
    if (s.hawkerShift?.kind === 'wok') rules.Vendor.finishNoodles(s, physical, true)
    Venues.clear(s)
  }

  function turn(previous: WorldState, s: WorldState, args: WorldCommand) {
    const [cmd, a] = args
    if (cmd === 'aiAppeal') return AIAccount.appeal(s, a, physical)
    if (cmd === 'mark') return mark(s, a)

    rules.Frost.turn(s)
    rules.StreetCat.notice(s)
    const leaving = cmd === 'forecourt' && a === 'leave' && s.forecourtShift?.route ? s.forecourtShift : null
    const minor = leaving
      ? delayFor({ ...s, t: leaving.at }, leaving.service)
      : cmd === 'mobile' && a === 'pay' && s.mobileShift?.plan !== 'boost'
        ? delayFor(s, 'charge', s.mobileShift?.plan)
        : delayFor(s, cmd, a, args[2])
    rules.action(s, args)
    rules.Haven.tidy(s)
    if (previous.campShift && cmd !== 'camp') rules.Camp.finish(s)
    if (s.mode === 'city' && s.workMinutes > previous.workMinutes && a !== 'take' && a !== 'quit')
      rules.Hydration.relieve(s)
    if (!s.forecourtShift && (!leaving || s.journey || s.loaded) && !(cmd === 'travel' && s.transitShift))
      rules.afterAction(s, minor)
    if (s.mode === 'end' && s.forecourtShift) Forecourt.interrupt(s, physical)
    rules.Linqin.echo(s, previous.t, cmd, note)
    AIAccount.deliver(s, physical)
    if (s.missedCall !== undefined && s.mode === 'city' && power(s).usable) notifyRelease(s, note)
    rules.Solvency.assess(s, physical, s.t >= end)
    if (s.mode === 'end') finish(s)
    rules.StreetCat.notice(s)
    if (s.garage?.review) rules.Garage.restore(s)
  }

  return function step(state: WorldState, ...args: WorldCommand): StepResult {
    const next = Result.try({
      try: () => {
        const draft = fork(state)
        turn(state, draft, args)
        return draft
      },
      catch: RuleRejection.from,
    })
    return Result.isSuccess(next)
      ? commit(state, next.success, args)
      : { s: state, error: next.failure.message, events: [] }
  }
}
