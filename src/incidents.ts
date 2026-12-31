import * as Schema from 'effect/Schema'
import { D, end } from './calendar.ts'
import { assertRule as assert } from './rejection.ts'
import { WorldSeed } from './seeds.ts'
import { Stories, majorTypes, minorTypes } from './stories.ts'
import type { MajorType, MinorType } from './stories'
import type { Seed, WorldState as State } from './state'

const timing = {
  key: Schema.String.check(Schema.isPattern(/^[0-9]+-[a-z]+$/)),
  at: Schema.Int.check(Schema.isBetween({ minimum: 0, maximum: end - 1 })),
  until: Schema.Int.check(Schema.isBetween({ minimum: 1, maximum: end + D })),
  variant: Schema.optional(Schema.Int.check(Schema.isGreaterThanOrEqualTo(0))),
}
const incident = Schema.Union([
  Schema.Struct({ ...timing, major: Schema.Literal(true), type: Schema.Literals(majorTypes) }),
  Schema.Struct({ ...timing, major: Schema.Literal(false), type: Schema.Literals(minorTypes) }),
]).check(Schema.makeFilter((e) => e.at < e.until && (e.variant ?? 0) < Stories[e.type].length))
export type Incident = typeof incident.Type
export const isIncident = Schema.is(incident)

const monthStarts = [1, 20, 51, 82]

function picker(seed: Seed, channel: 'incidents.major' | 'incidents.minor') {
  const draw = WorldSeed.stream(seed, channel)
  return (low: number, high: number) => low + draw(high - low + 1)
}

function schedule(seed: Seed) {
  const pick = picker(seed, 'incidents.major')
  const deck = [...majorTypes]
  const count = pick(8, 9)
  let day = pick(4, 12)
  const targetEnd = pick(Math.max(82, day + (count - 1) * 10), 98)
  const result: { day: number; type: MajorType }[] = []
  for (let i = 0; i < count; i++) {
    if (i) {
      const left = count - i - 1
      const nextMonth = monthStarts.find((d) => d > (result[i - 3]?.day ?? 0))
      const low = Math.max(day + 7, targetEnd - 17 * left, nextMonth ?? 1)
      const high = Math.min(day + 17, targetEnd - 7 * left)
      day = pick(low, Math.max(low, high))
    }
    const [type] = deck.splice(pick(0, deck.length - 1), 1)
    result.push({ day, type })
  }
  return result
}

function weekly(seed: Seed) {
  const pick = picker(seed, 'incidents.minor')
  const count = 14
  let day = pick(2, 7)
  const end = pick(94, 100)
  const result: { day: number; type: MinorType }[] = []
  const deck: MinorType[] = []
  for (let i = 0; i < count; i++) {
    if (i) {
      const left = count - i - 1
      day = pick(Math.max(day + 6, end - 9 * left), Math.min(day + 9, end - 6 * left))
    }
    if (!deck.length) deck.push(...minorTypes)
    const options = deck.filter((type) => type !== result.at(-1)?.type)
    const type = options[pick(0, options.length - 1)]
    deck.splice(deck.indexOf(type), 1)
    result.push({ day, type })
  }
  return result
}

export function drawIncidents(seed: Seed): Incident[] {
  const events = [
    ...schedule(seed).map((e) => ({ ...e, major: true as const })),
    ...weekly(seed).map((e) => ({ ...e, major: false as const })),
  ]
  const decks: Partial<Record<Incident['type'], number[]>> = {}
  return events
    .map((e, i): Incident => {
      const at = (e.day - 1) * D
      const span = e.major ? 2 + (WorldSeed.at(seed, e.day + 209, 'incidents.duration') % 2) : 1
      const deck = (decks[e.type] ??= Stories[e.type].map((_, i) => i))
      const [variant] = deck.splice(WorldSeed.at(seed, i + 500, 'incidents.variant') % deck.length, 1)
      const timing = { key: e.day + '-' + e.type, variant, at, until: at + span * D }
      return e.major ? { ...timing, major: true, type: e.type } : { ...timing, major: false, type: e.type }
    })
    .sort((a, b) => a.at - b.at)
}

const roadOnly = new Set<Incident['type']>([
  'plow',
  'tire',
  'check',
  'detour',
  'ramp',
  'van',
  'lot',
  'drawer',
  'road',
])
const applies = (s: State, e: Pick<Incident, 'type'>) => s.garage?.type !== 'none' || !roadOnly.has(e.type)
const active = (s: State, e: Incident) =>
  e.at <= s.t && s.t < e.until && !s.cleared.includes(e.key) && applies(s, e)

function describe(s: State, e: Incident) {
  const id = e.variant ?? 0
  if (e.major) {
    const [title, body, remedy, price, min, result, extra, repairable] = Stories[e.type][id]
    return {
      ...e,
      title,
      body,
      remedy,
      price,
      min,
      result,
      extra,
      tool: repairable && e.type !== 'tire' && !!s.items.tool,
    }
  }
  return interruption(e)
}
function interruption(e: Extract<Incident, { major: false }>) {
  const [title, cmd, delay, body, remedy, price] = Stories[e.type][e.variant ?? 0]
  return { ...e, title, cmd, delay, body, remedy, price, min: 15, result: '已经安排妥当，今天不用再等这一趟。' }
}
export type Issue = ReturnType<typeof describe>
type Interruption = ReturnType<typeof interruption>
type CheckIn = Omit<Interruption, 'cmd'> & { cmd: 'clockin' }
type Delay = Interruption | CheckIn | null | undefined
export const issues = (s: State) => s.schedule.filter((e) => active(s, e)).map((e) => describe(s, e))
const current = (s: State, type: string) => s.schedule?.find((e) => e.type === type && active(s, e))
export const affected = (s: State, type: string) => !!current(s, type)
export function extra(s: State, type: string) {
  const e = current(s, type)
  if (!e) return 0
  return e.major ? Stories[e.type][e.variant ?? 0][6] : Stories[e.type][e.variant ?? 0][2]
}
function paper(s: State): CheckIn | null {
  const e = current(s, 'paper')
  if (!e || e.major) return null
  const issue = interruption(e)
  return { ...issue, cmd: 'clockin', delay: Math.ceil(issue.delay / 15) * 5 }
}
export function createIncidents(shiftLoad: (zone: number) => number) {
  function shift(s: State, z: number) {
    const queue = paper(s)?.delay || 0
    const spill = current(s, 'spill')
    if (!spill?.major || (spill.variant && shiftLoad(z) < 240)) return queue
    return queue + Math.ceil(Stories[spill.type][spill.variant ?? 0][6] / 15) * 5
  }
  return Object.freeze({ schedule, weekly, applies, paper, shift })
}

export function delayFor(s: State, cmd: string, a?: unknown, b?: unknown): Delay {
  if (cmd === 'galley' && a === 'order' && b === 'soup') return delayFor(s, 'eat', 'hot')
  if (cmd === 'charge' && a === 'return') return null
  if (cmd === 'dock' && a === 'move') return delayFor(s, 'move', b)
  if (cmd === 'camp' && a === 'bed' && b === 'lay') return delayFor(s, 'move', 'bed')
  if (cmd === 'clockin') return paper(s)
  if ((cmd === 'eat' && a !== 'hot') || (cmd === 'sleep' && a !== 'park') || (cmd === 'deliver' && !s.job?.count))
    return null
  for (const e of s.schedule) {
    if (!e.major && Stories[e.type][e.variant ?? 0][1] === cmd && active(s, e)) {
      return interruption(e)
    }
  }
}
export const delay = (s: State, cmd: string, a?: unknown) => delayFor(s, cmd, a)?.delay || 0
type Actions = {
  pay(this: void, s: State, remedy: string, price: number): void
  advance(this: void, s: State, minutes: number): void
  note(this: void, s: State, title: string, body: string): void
}
export function createResolution({ pay, advance, note }: Actions) {
  function resolve(s: State, key: string, how?: string) {
    const e = issues(s).find((v) => v.key === key)
    assert(e, '这件事已经过去了。')
    assert(e.type !== 'tire', '联系流动师傅，核对维修单。')
    const self = how === 'self'
    if (self) assert(e.major && e.tool)
    else pay(s, e.remedy, e.price)
    s.cleared.push(e.key)
    advance(s, self ? 155 : e.min)
    note(s, e.title, self ? '工具箱里的旧零件刚好用上了。手上沾了一层油。' : e.result)
  }
  function afterAction(s: State, e: Delay) {
    if (!e || s.mode === 'end') return
    s.cleared.push(e.key)
    note(
      s,
      e.title,
      e.cmd === 'clockin'
        ? '工牌上的核验时间算进前半班，多留 ' + e.delay + ' 分钟。'
        : '忙了 ' + e.delay + ' 分钟，事情总算过去了。'
    )
  }
  return { resolve, afterAction }
}
