import * as Schema from 'effect/Schema'
import { day, end, H, minute, when } from './calendar.ts'
import { articles, find, groups } from './catalogue.ts'
import { assertRule } from './rejection.ts'
import type { createSources } from './sources'
import type { WorldState } from './state'

type PageUI = {
  row(action: string, title: string, detail: string, value?: string, icon?: string): string
  note(text: string): string
}
type LibraryDesk = {
  here(s: WorldState, z: number): number
  plan(
    s: WorldState,
    z: number,
    floor: number
  ): { reason: string; reading: string; finish: number; peak: boolean }
  draft(s: WorldState, id: string): number
  margin(s: WorldState, id: string, row: PageUI['row']): string
}
type Read = { advance(s: WorldState, minutes: number): void; pleasant(s: WorldState): void }
const isPages = Schema.is(Schema.Record(Schema.String, Schema.Int.check(Schema.isGreaterThanOrEqualTo(0))))
export function createLibrary(deps: LibraryDesk, sources: ReturnType<typeof createSources>) {
  function opening(s: WorldState) {
    const z = 8,
      f = deps.here(s, z)
    if (s.mode !== 'city' || ![2, 4].includes(f) || s.bench || s.shift || s.loaded)
      return '先到西山图书馆二楼或五楼。'
    const plan = deps.plan(s, z, f)
    if (plan.reason) return plan.reason
    if (plan.reading) return plan.reading
    if (minute(s) + 60 > plan.finish * 60) return '离闭馆不足一小时。'
    if (f === 2 && plan.peak) return '二楼满座。五楼地方志阅览室也有这套书。'
    if (s.t + H > end) return '冬天就要结束了。'
    return ''
  }
  const has = (s: WorldState, id: string) => Object.hasOwn(s.pages || {}, id)
  function reference(s: WorldState, id: string) {
    const article = find(id)
    if (!article) return null
    const name = '《' + article.title + '》'
    return has(s, id)
      ? { title: '重读' + name, go: 'nav:leaf:' + id }
      : { title: '西山馆 · ' + id.toUpperCase() + name, go: 'nav:hub:8:4' }
  }
  function valid(s: WorldState) {
    const p = s.pages
    return p === undefined || (isPages(p) && Object.entries(p).every(([id, t]) => find(id) && t <= s.t))
  }
  function read(s: WorldState, id: string, { advance, pleasant }: Read) {
    assertRule(find(id), '索引上没有这个号码。')
    assertRule(!has(s, id), '这篇已经抄在随车本上了。')
    const reason = opening(s)
    assertRule(!reason, reason)
    s.reading = true
    advance(s, 60)
    delete s.reading
    if (s.mode === 'end' || s.failure) return
    pleasant(s)
    s.relax = Math.max(s.relax, 30)
  }
  function model(s: WorldState, notes: boolean) {
    const keys = s.pages || {}
    const items = notes ? articles.filter((a) => has(s, a.id)).sort((a, b) => keys[b.id] - keys[a.id]) : articles
    const reason = notes ? '' : opening(s)
    return {
      notes,
      reason,
      count: Object.keys(keys).length,
      total: articles.length,
      groups,
      rows: items.map((a) => ({ ...a, read: has(s, a.id), draft: deps.draft(s, a.id) })),
    }
  }
  function page(s: WorldState, id: string, { row, note }: PageUI) {
    const a = find(id),
      time = s.pages?.[id]
    if (!a || time === undefined) return note('先借到这本书。')
    const paragraphs = a.text.split(/(?<=。|！|？)(?!”|」)/u).reduce<string[]>((out, part) => {
      if (out.length && out[out.length - 1].length < 65) out[out.length - 1] += part
      else if (part) out.push(part)
      return out
    }, [])
    return (
      '<section class="leaf"><small>' +
      a.section +
      '　／　' +
      a.series +
      '</small><h3>' +
      a.title +
      '</h3>' +
      paragraphs.map((p) => '<p>' + p + '</p>').join('') +
      '<footer>上南泽・西山图书馆　' +
      when(time) +
      '</footer></section>' +
      deps.margin(s, id, row) +
      sources.notes(id) +
      (opening(s) ? row('nav:pages', '随车本', '重读抄下来的篇目') : row('nav:shelf', '回到书架', '再借一本'))
    )
  }
  function excerpt(s: WorldState, k: string) {
    const r = sources.choose(s, k)
    const a = find(r.ids[day(s) % r.ids.length])
    if (!a) return ''
    const first = a.text.search(/(?<=.{58})[。？！]/u)
    const text = first === -1 ? a.text.slice(0, 88) + '…' : a.text.slice(0, first + 1)
    return (
      '<aside class="excerpt"><small>西山馆选读　／　' +
      a.id.toUpperCase() +
      '</small><h3>' +
      a.title +
      '</h3><p>' +
      text +
      '</p>' +
      '<details class="research"><summary>研究摘记 · 原文需联网</summary>' +
      sources.row(r) +
      '</details></aside>'
    )
  }
  return { read, articles, find, has, reference, valid, model, opening, page, excerpt }
}
