import * as Schema from 'effect/Schema'
import type { Mutable } from 'effect/Types'
import { WorldSeed } from './seeds.ts'
import { Shangnanze } from './city.ts'
import { day, minute, hm, when, end, D, H } from './calendar.ts'
import { articles, find } from './catalogue.ts'
import { assertRule as assert } from './rejection.ts'
import { street, featured, type Passage } from './study-notes.ts'
import type { WorldState as State, Seed } from './state'
import type { LibraryApi, PageUI, Read } from './library'
import type { BlocksApi } from './blocks'

const stamp = {
  at: Schema.Int.check(Schema.isGreaterThanOrEqualTo(0)),
  zone: Schema.Int.check(Schema.isBetween({ minimum: 0, maximum: 23 })),
}
const slip = Schema.Struct({
  ...stamp,
  id: Schema.String,
  floor: Schema.Int,
  stage: Schema.Literals(['slip', 'face', 'compare', 'pencil', 'bound']),
})
const isNotes = Schema.is(Schema.Array(slip).check(Schema.isMaxLength(articles.length + 100)))
const shift = Schema.Union([
  Schema.Struct({
    ...stamp,
    id: Schema.String,
    stage: Schema.mutableKey(Schema.Literals(['stack', 'pull', 'cover'])),
    slot: Schema.optional(Schema.Never),
  }),
  Schema.Struct({
    ...stamp,
    slot: Schema.Int.check(Schema.isGreaterThanOrEqualTo(0)),
    stage: Schema.optional(Schema.Never),
    id: Schema.optional(Schema.Never),
  }),
])
const isShift = Schema.is(shift)
export type StudyNote = Mutable<typeof slip.Type>
export type StudyShift = typeof shift.Type
export type Visit = {
  name: string
  title: string
  fee: number
  min: number
  rest: number
  start: number
  finish: number
  text: string
  meal: boolean
  reason: string
  open: boolean
}
type Actions = Read & {
  note(s: State, title: string, text: string): void
  index: (input: unknown) => number
  visit(s: State, plan: Visit): void
}
type Dependencies = {
  Blocks: Pick<BlocksApi, 'hubs' | 'here'>
  Library: Pick<LibraryApi, 'has' | 'opening' | 'read'>
  visitPlan(s: State, z: number, site: number): Visit | undefined
  zoneName(zone: number): string
}
export function createStudy(deps: Dependencies) {
  const ids = street.map((_, i) => 'j' + String(i + 1).padStart(2, '0'))
  const locations = [0, 2, 3, 4, 6, 8, 12, 13, 14, 18, 20]
  const sign = (z: number) =>
    z === 0
      ? '旁听 · 测量班'
      : z === 8
        ? '一楼报刊区'
        : z === 2
          ? '街坊旧地图'
          : z === 6
            ? '看旧海图'
            : '借阅街坊剪报'
  const hours = (q: Visit) =>
    q.reason ||
    hm(q.start * 60) + '–' + hm(q.finish * 60) + ' · ' + (q.fee ? '¥' + q.fee : '免费') + ' · ' + q.min + ' 分钟'
  const site = (z: number) => Shangnanze.roles[z]?.indexOf('read') ?? -1
  const plan = (s: State) => (site(s.loc) < 0 ? null : deps.visitPlan(s, s.loc, site(s.loc)))
  const local = (id: string) => ids.includes(id)
  const title = (id: string) => (local(id) ? street[ids.indexOf(id)][0] : find(id)?.title)
  function record(s: State) {
    const slot = s.studyShift?.slot
    return slot === undefined ? undefined : s.studyNotes?.[slot]
  }
  const draft = (s: State, id: string) =>
    (s.studyNotes || []).findIndex((n) => n.id === id && n.stage !== 'bound')
  const number = (s: State, key: string, ...extra: Seed[]) =>
    WorldSeed.stream(s.seed, 'study.' + key, day(s), s.loc, ...extra)
  function picks(s: State) {
    const main = locations.indexOf(s.loc)
    if (main < 0) return []
    const pool = ids.filter((_, i) => i !== main)
    const start = number(s, 'board')(pool.length)
    return [ids[main], pool[start], pool[(start + 3) % pool.length]]
  }
  function issue(s: State, id: string) {
    if (!local(id)) {
      if (!find(id)) return '索引上没有这个号码。'
      if (deps.Library.has(s, id)) return '这篇已经抄在随车本上了。'
      return deps.Library.opening(s)
    }
    const q = plan(s)
    if (!q || s.loaded) return '先到街边的阅览台。'
    if (!q.open) return q.reason || '门上写着 ' + hours(q) + '。'
    if (!picks(s).includes(id)) return '今天换过报了。'
    if (s.breakDay === day(s)) return '今天的空当已经用掉了。'
    if (s.t + q.min * 60 > end) return '冬天就要结束了。'
    return ''
  }
  function racks(id: string) {
    const books = local(id) ? ids : articles.filter((v) => v.code === id[0]).map((v) => v.id)
    const count = Math.min(4, Math.floor(books.length / 3))
    const i = books.indexOf(id)
    const first = Math.min(Math.floor(i / (count * 3)) * count * 3, books.length - count * 3)
    return [0, 1, 2].map((j) => books.slice(first + j * count, first + (j + 1) * count))
  }
  const range = (row: readonly string[]) => row[0].toUpperCase() + '–' + row[row.length - 1].toUpperCase()
  function passages(id: string): Passage {
    if (local(id)) return street[ids.indexOf(id)]
    if (Object.hasOwn(featured, id)) return featured[id]
    const a = find(id)
    assert(a, '索引上没有这个号码。')
    const parts = a.text.split(/(?<=。|！|？)(?!”|」)/u).filter(Boolean)
    const sentences = parts.filter((t) => t.length > 7 && t.length <= 36)
    const middle = Math.floor((parts.length - 3) / 2)
    const choices = sentences.length >= 3 ? sentences : parts
    const k = Math.min(choices.length - 1, Math.max(1, Math.floor(choices.length * 0.65)))
    const key = choices[k]
    const j = parts.indexOf(key)
    const others = choices.filter((t) => t !== key && t !== parts[j - 1] && t !== parts[j - 2])
    const wrong = [
      ...new Set([...others, ...parts.filter((t) => t !== key && t !== parts[j - 1] && t !== parts[j - 2])]),
    ]
    return [
      a.title,
      parts[j - 2] || parts[middle],
      parts[j - 1],
      '接着是哪一句？',
      key,
      wrong[0],
      wrong[wrong.length - 1],
    ]
  }
  function puzzle(s: State, n = record(s)) {
    assert(n, '先取一张纸条。')
    const [name, first, second, question, ...options] = passages(n.id)
    const answer = number({ ...s, t: n.at, loc: n.zone }, 'strip', n.id)(3)
    return { name, first, second, question, answer, options: [0, 1, 2].map((i) => options[(i + 3 - answer) % 3]) }
  }
  function route(n: StudyNote) {
    const z = n.zone === 0 ? 2 : n.zone === 2 ? 8 : n.zone === 8 ? 0 : [0, 2, 8][n.zone % 3]
    const i = site(z)
    const text = {
      0: '精工厂那排房，过了热力站，抬头找挂着铜尺的窗。',
      2: '沿河那头，挨着里巷澡堂。玻璃上还留着旧价目。',
      8: '到大学城，学生餐厅隔壁。门口那辆还书车有件毛衣。',
    }[z]
    return { z, i, text, place: deps.zoneName(z) + ' · ' + Shangnanze.streets[z][i] }
  }
  function link(n: StudyNote, row: PageUI['row']) {
    const q = route(n)
    return row('nav:building:' + q.z + ':' + q.i, q.place, '旧停车票背面 · ' + q.text, '看街区', 'pin')
  }
  function margin(s: State, id: string, row: PageUI['row']) {
    const n = s.studyNotes?.find((n) => n.id === id && n.stage === 'bound')
    return !n || s.mode !== 'city' ? '' : link(n, row)
  }
  function notes(s: State, { row, note }: PageUI) {
    const drafts = [],
      finished = []
    for (const [i, n] of (s.studyNotes || []).entries()) {
      if (n.stage !== 'bound') {
        if (s.mode === 'city')
          drafts.unshift(
            row(
              'study:resume:' + i,
              '续抄 · ' + title(n.id),
              when(n.at) + ' · 纸条还夹在随车本里',
              '翻开',
              'list'
            )
          )
      } else if (local(n.id)) {
        const [name, a, b, q, answer] = passages(n.id)
        finished.unshift(
          '<details class="su-scrap"><summary>' +
            when(n.at) +
            ' · ' +
            name +
            '</summary>' +
            note(a + b) +
            note(q + '　' + answer) +
            (s.mode === 'city' ? link(n, row) : '') +
            '</details>'
        )
      }
    }
    return (
      drafts.join('') +
      finished.slice(0, 3).join('') +
      (finished.length > 3
        ? '<details class="su-scrap"><summary>往日剪报 · ' +
          (finished.length - 3) +
          ' 张</summary>' +
          finished.slice(3).join('') +
          '</details>'
        : '')
    )
  }
  function exit(s: State, where: unknown) {
    const n = record(s)
    if (where === 'leaf' && n?.stage === 'bound' && !local(n.id)) return ['leaf:' + n.id]
    if (where === 'map' && n?.stage === 'bound') {
      const { z, i } = route(n)
      return ['area:' + z, 'building:' + z + ':' + i]
    }
    if (where === 'pages') return ['pages']
    if (where === 'index' && s.inside && [2, 4].includes(deps.Blocks.here(s, 8)))
      return ['hub:8:' + s.inside.floor, 'shelf']
    return ['area:' + s.loc]
  }
  const reading = (n: StudyNote) => '读完《' + title(n.id) + '》'
  function act(s: State, a: unknown, b: unknown, api: Actions) {
    const { index } = api
    const p = s.studyShift
    const n = record(s)
    if (a === 'leave') {
      assert(p, '纸笔已经收好了。')
      delete s.studyShift
      return
    }
    assert(!s.loaded && !s.journey && !s.shift && !s.bench && !s.vendor?.shift, '先把手上的活交清。')
    if (a === 'resume') {
      const slot = index(b)
      const d = s.studyNotes?.[slot]
      assert(!p && d && d.stage !== 'bound', '这张纸条已经收好了。')
      s.studyShift = { zone: s.loc, at: s.t, slot }
      return
    }
    if (a === 'index') {
      assert(!p, '手里的索引还没放回去。')
      assert(typeof b === 'string', '索引上没有这个号码。')
      const why = issue(s, b)
      assert(!why, why)
      assert(local(b) || draft(s, b) < 0, '这篇有张纸条，夹在随车本里。')
      if (local(b)) s.inside = null
      s.studyShift = { zone: s.loc, at: s.t, id: b, stage: 'stack' }
      return
    }
    assert(p, '先取一张索引。')
    if (a === 'stack') {
      assert(p.stage === 'stack', '架上已经找到书了。')
      const row = racks(p.id)[index(b)]
      assert(row?.includes(p.id), '架头两端的号码没夹住 ' + p.id.toUpperCase() + '。再看看邻架。')
      p.stage = 'pull'
    } else if (a === 'pull') {
      assert(p.stage === 'pull', '还没站到书架前。')
      assert(b === p.id, '书脊上的号和索引不同。推回原位了。')
      p.stage = 'cover'
    } else if (a === 'turn') {
      assert(p.stage === 'cover', '书页已经翻过去了。')
      const why = issue(s, p.id)
      assert(!why, why)
      const floor = local(p.id) ? -1 : deps.Blocks.here(s, 8)
      const q = local(p.id) ? plan(s) : null
      if (q) api.visit(s, q)
      else deps.Library.read(s, p.id, api)
      if (s.mode === 'end' || s.failure) return
      const slip: StudyNote = { id: p.id, zone: s.loc, at: s.t, floor, stage: 'slip' }
      const slot = (s.studyNotes ??= []).push(slip) - 1
      s.studyShift = { zone: s.loc, at: s.t, slot }
      api.note(s, reading(slip), '两行字压在折角下，旁边夹着一张剪过角的旧停车票。')
    } else if (a === 'clip' && n?.stage === 'slip') n.stage = 'face'
    else if (a === 'reverse' && n?.stage === 'face') n.stage = 'compare'
    else if (a === 'choose' && n?.stage === 'compare') {
      assert(index(b) === puzzle(s, n).answer, '两处的字对不上。把纸条抽回来，再读一遍。')
      n.stage = 'pencil'
    } else if (a === 'write' && n?.stage === 'pencil') {
      if (!local(n.id)) {
        assert(!deps.Library.has(s, n.id), '这篇已经抄好了。')
        ;(s.pages ??= {})[n.id] = s.t
      }
      n.stage = 'bound'
      api.note(s, '随车本 · ' + title(n.id), route(n).place + '。' + route(n).text)
    } else assert(false, '这张纸条已经翻过去了。')
  }
  function valid(s: State) {
    const p = s.studyShift
    if (s.studyNotes !== undefined) {
      if (!isNotes(s.studyNotes)) return false
      const seen = new Set<string>()
      let prior = 0
      for (const n of s.studyNotes) {
        if (n.at > s.t || !title(n.id)) return false
        const t = n.at - (local(n.id) ? 65 : 60) * 60
        if (t < prior) return false
        prior = n.at
        if (local(n.id)) {
          const past = { ...s, loc: n.zone, t }
          const q = plan(past)
          const key = 'day' + day(past)
          if (
            !q ||
            !picks(past).includes(n.id) ||
            n.floor !== -1 ||
            seen.has(key) ||
            minute(past) < q.start * 60 ||
            minute(past) >= q.finish * 60
          )
            return false
          if (
            q.fee &&
            !s.l.entries.some(
              (e) => e.label === q.name && e.at === t && e.amount === -q.fee * 100 && /^pay\d+$/.test(e.id)
            )
          )
            return false
          seen.add(key)
        } else {
          if (
            n.zone !== 8 ||
            ![2, 4].includes(n.floor) ||
            seen.has(n.id) ||
            deps.Library.has(s, n.id) !== (n.stage === 'bound') ||
            (s.pages?.[n.id] ?? n.at) < n.at
          )
            return false
          const f = deps.Blocks.hubs[8].floors[n.floor]
          if (t % D < f.start * H || n.at % D > f.finish * H) return false
          seen.add(n.id)
        }
        if (!s.history.some((e) => e.at === n.at && e.title === reading(n))) return false
      }
    }
    if (p === undefined) return true
    if (
      !isShift(p) ||
      s.mode !== 'city' ||
      s.loaded ||
      s.journey ||
      s.shift ||
      s.bench ||
      s.vendor?.shift ||
      p.zone !== s.loc ||
      p.at !== s.t
    )
      return false
    if (p.slot !== undefined)
      return Number.isSafeInteger(p.slot) && !!record(s) && p.stage === undefined && p.id === undefined
    return !issue(s, p.id) && (local(p.id) ? !s.inside : draft(s, p.id) < 0)
  }
  return Object.freeze({
    sign,
    hours,
    site,
    plan,
    picks,
    local,
    title,
    issue,
    draft,
    record,
    racks,
    range,
    puzzle,
    route,
    notes,
    margin,
    exit,
    act,
    valid,
  })
}
export type StudyApi = ReturnType<typeof createStudy>
