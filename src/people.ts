import { D, H, day, minute, hm, end } from './calendar.ts'
import { offices } from './opening.ts'
import { assertRule } from './rejection.ts'
import { People } from './residents/voices.ts'
import { ShortA } from './residents/short-a.ts'
import { ShortB } from './residents/short-b.ts'
import { DistrictPeople } from './residents/district-people.ts'
import { Errands } from './residents/errands.ts'
import type { Face, Choice } from './residents/dialogue'
import type { LedgerState, WorldState as State } from './state'

export type EncounterRecord = {
  at: number
  index: number
  reply: string
  status?: 'carrying' | 'declined' | 'done' | 'expired'
}
type Note = (s: State, title: string, text: string) => void
type Scene = { title: string; body: string; choices: Choice[] }
type Actions = {
  pay: (s: State, title: string, price: number) => void
  advance: (s: State, min: number) => void
  timed: (s: State, key: 'workMinutes', min: number) => void
  note: Note
  pleasant: (s: State) => void
  L: { earn(l: LedgerState, id: string, label: string, cents: number, at: number): boolean }
}
type Town = {
  streets: readonly (readonly string[])[]
  zoneName: (zone: number) => string
  door: (s: State, face: Face) => string
  gift: (s: State) => void
}

function index(n: unknown) {
  if (typeof n === 'string' && /^\d+$/.test(n)) n = Number(n)
  return typeof n === 'number' && Number.isSafeInteger(n) ? n : -1
}
const known = (s: State, p: Face) => s.faces?.[p.id] ?? []
const onShift = (s: State, p: Face) => minute(s) >= p.start * 60 && minute(s) < p.finish * 60

function holding(s: State, p?: Face) {
  if (p?.kind !== 'long' || s.sent?.[p.id] != null) return ''
  const past = known(s, p)
  if (past.length !== p.chapters.length) return ''
  const last = past.length - 1
  return p.chapters[last].choices[past[last].index].keepsake ?? ''
}

export function createFaces({ streets, zoneName, door, gift }: Town) {
  const commands = ['meet', 'pass', 'drop']
  const all: Face[] = People.map((p, zone) => ({
    ...p,
    kind: 'long',
    id: zone,
    zone,
    place: streets[zone][p.site],
  }))
  const shorts = [...ShortA, ...ShortB].sort((a, b) => a.zone - b.zone || a.site - b.site)
  for (const p of shorts) all.push({ ...p, kind: 'short', id: all.length })
  for (const p of Errands) all.push({ ...p, kind: 'errand', id: all.length })
  for (const p of DistrictPeople)
    all.push({ kind: 'short', ...p, place: streets[p.zone][p.site], id: all.length })
  const source = new Map<number, Face>()
  for (const p of all) if (p.kind === 'long') source.set(p.relay.to, p)

  function script(p: Face, past: EncounterRecord[]): Scene | null {
    if (p.kind === 'long') {
      const current = p.chapters[past.length]
      if (!current) return null
      const { title, body, choices } = current
      return { title, body: typeof body === 'string' ? body : body[past[past.length - 1].index], choices }
    }
    if (past.length) return null
    const { title, body } = p
    if (p.kind === 'short') return { title, body, choices: p.choices }
    const reply = '收下了' + p.parcel + '。三天内送到' + zoneName(p.to) + '的' + streets[p.to][p.stop] + '。'
    return {
      title,
      body,
      choices: [
        { label: p.accept, min: 10, reply, cost: 0 },
        { label: p.decline, min: 3, reply: p.bye, cost: 0 },
      ],
    }
  }

  function blocked(s: State, p: Face, open: boolean) {
    if (s.loc !== p.zone) return '先到' + zoneName(p.zone) + '的' + streets[p.zone][p.site] + '。'
    if (s.loaded) return '手里的货还没签收。'
    if (!open) return p.name + '在 ' + hm(p.start * 60) + '–' + hm(p.finish * 60) + ' 这段时间在。'
    return door(s, p)
  }
  function person(s: State, id: unknown) {
    const p = all[index(id)]
    if (!p) return null
    const past = known(s, p)
    const chapter = past.length
    const scene = script(p, past)
    const next = !scene
      ? null
      : !chapter || p.kind !== 'long'
        ? 1
        : Math.floor(past[chapter - 1].at / D) + 1 + p.chapters[chapter].days
    const open = onShift(s, p)
    const reason =
      next === null
        ? '这段故事已经讲完了。'
        : next > day(s)
          ? '最早第 ' + next + ' 天再来。'
          : blocked(s, p, open)
    const from = source.get(p.id)
    const relays = from && holding(s, from) ? [from.id] : []
    return { ...p, chapter, next, open, scene, reason, relays, keepsake: holding(s, p) }
  }
  type Visit = NonNullable<ReturnType<typeof person>>
  function identity(s: State, id: unknown) {
    const p = all[index(id)]
    if (!p) return null
    const owner = source.get(p.id)
    const met = !!known(s, p).length || (!!owner && s.sent?.[owner.id] != null)
    const introduced = !!holding(s, owner)
    const local = p.zone === s.loc
    const present = local && onShift(s, p) && !door(s, p)
    return {
      met,
      local,
      present,
      introduced,
      name: met || introduced ? p.name : '',
      role: p.role,
      zone: p.zone,
      site: p.site,
      id: p.id,
    }
  }
  function expire(s: State, note: Note) {
    const parcel = s.parcel
    if (!parcel || s.t < parcel.until) return
    const p = all[parcel.id]
    if (p.kind !== 'errand') return
    known(s, p)[0].status = 'expired'
    s.parcel = null
    note(s, '捎带到期 · ' + p.name, p.parcel + '没赶上交接，对方另找了人。')
  }

  function meet(s: State, p: Visit, b: unknown, api: Actions) {
    const { pay, advance, note, pleasant } = api
    assertRule(p.scene && !p.reason, p.reason)
    const i = index(b),
      choice = p.scene.choices[i]
    assertRule(choice, '没有这项回答。')
    const { cost, min, needs, effect, reply } = choice
    if (needs) assertRule(s.items[needs], '得先带上' + offices[needs][0] + '。')
    const take = p.kind === 'errand' && i === 0
    if (take) assertRule(!s.parcel, '一次只能帮一个人捎东西。')
    assertRule(s.t + min * 60 <= end, '来不及说完这段话了。')
    if (cost) pay(s, p.name + ' · ' + p.scene.title, cost)
    advance(s, min)
    if (s.failure) return
    const entry: EncounterRecord = { at: s.t, index: i, reply }
    if (p.kind === 'errand') {
      entry.status = take ? 'carrying' : 'declined'
      if (take) s.parcel = { id: p.id, until: s.t + 3 * D }
    }
    s.faces ??= {}
    s.faces[p.id] ??= []
    s.faces[p.id].push(entry)
    if (effect === 'meal') gift(s)
    if (effect === 'heat') s.heat++
    if (effect === 'work') s.effort = (s.effort || 0) + min
    if (effect === 'warm') s.warmUntil = Math.max(s.warmUntil, s.t + H)
    if (effect === 'rest') {
      s.relax = Math.max(s.relax, 30)
      pleasant(s)
    }
    note(s, p.name + ' · ' + p.scene.title, reply)
  }
  function pass(s: State, p: Visit, api: Actions) {
    const { advance, note } = api
    assertRule(p.kind === 'long' && p.keepsake, '手里没有这件东西。')
    const recipient = person(s, p.relay.to)
    assertRule(recipient, '没找到要见的人。')
    const reason = blocked(s, recipient, recipient.open)
    assertRule(!reason, reason)
    assertRule(s.t + 10 * 60 <= end, '来不及递交了。')
    advance(s, 10)
    if (s.failure) return
    s.sent ??= {}
    s.sent[p.id] = s.t
    note(s, recipient.name + ' · ' + p.keepsake, p.relay.reply)
  }
  function drop(s: State, p: Visit, api: Actions) {
    const { timed, L, advance, note } = api
    assertRule(s.parcel?.id === p.id && p.kind === 'errand', '没有接下这件托付。')
    assertRule(s.loc === p.to, '要送到' + zoneName(p.to) + '的' + streets[p.to][p.stop] + '。')
    assertRule(!s.loaded, '手里的货还没签收。')
    assertRule(s.t + p.min * 60 <= Math.min(s.parcel.until, end), '来不及在期限前交接了。')
    const entry = known(s, p)[0]
    s.parcel = null
    timed(s, 'workMinutes', p.min)
    if (s.failure) {
      entry.status = 'expired'
      return
    }
    entry.status = 'done'
    assertRule(L.earn(s.l, 'parcel' + p.id, p.parcel, p.pay * 100, s.t))
    advance(s, 0)
    note(s, p.name + ' · 捎到', p.reply)
  }
  function act(s: State, cmd: string, a: unknown, b: unknown, api: Actions) {
    const p = person(s, a)
    assertRule(p && commands.includes(cmd), '没找到要见的人。')
    if (cmd === 'meet') meet(s, p, b, api)
    if (cmd === 'pass') pass(s, p, api)
    if (cmd === 'drop') drop(s, p, api)
  }

  return { all, person, identity, act, expire, commands, portraitCount: People.length }
}
export type FacesApi = ReturnType<typeof createFaces>
