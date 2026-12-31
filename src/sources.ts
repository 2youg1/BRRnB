import { day, H } from './calendar.ts'
import { catalog, related, type Source } from './catalogue.ts'
import { htmlText } from './markup.ts'
import type { SeedApi, WorldState } from './state'
import type { Weather } from './climate'

type Reader = WorldState & { rhinitis?: { burden: number }; physio?: { wet: number } }
export interface Counter {
  weather(s: Reader): Pick<Weather, 'feel' | 'uv'>
  tired(s: Reader): boolean
  canCharge(s: Reader): boolean
  seedAt: SeedApi['at']
}

export function row(r: Source) {
  return (
    '<div class="paper"><p>' +
    htmlText(r.text) +
    '</p><a href="' +
    htmlText(r.url) +
    '" rel="noopener noreferrer" target="_blank">' +
    htmlText(r.title) +
    '　↗</a></div>'
  )
}
export function notes(id: string) {
  const entries = related(id)
  if (!entries.length) return ''
  return (
    '<details class="research"><summary>馆员旁注　' +
    entries.length +
    ' 则</summary><p>研究摘要 · 题名为中文短题。点开原文需要联网。</p>' +
    entries.map(row).join('') +
    '</details>'
  )
}

function subjects(s: Reader, body: boolean, counter: Counter) {
  if (body) {
    if ((s.rhinitis?.burden ?? 0) >= 42) return ['鼻炎']
    if (counter.tired(s)) return ['节律', '睡眠', '积欠']
    if ((s.thirst ?? 0) >= 50 || s.t - s.lastMeal > 12 * H) return ['饮食']
    if ((s.physio?.wet ?? 0) >= 25) return ['衣物', '湿气']
    return s.blue >= 3 ? ['情绪'] : ['节律', '劳动', '饮食', '情绪']
  }
  if (!counter.canCharge(s)) return ['接口', '手机']
  if ((s.cabin?.bedding ?? 0) >= 15) return ['寝具', '晾晒', '湿气']
  if ((s.cabin?.water ?? 0) > 20) return ['结露']
  const w = counter.weather(s)
  if (w.feel <= -12) return ['风寒', '衣物']
  return w.uv > 2 ? ['日照'] : ['天气', '城市', '结露']
}
export function createSources(counter: Counter) {
  function choose(s: Reader, k: string) {
    const body = k === 'body'
    const tags = subjects(s, body, counter)
    const rows = catalog.filter(
      (x) => x.tags.some((t) => tags.includes(t)) && (!body || !x.ids[0].startsWith('e'))
    )
    const index = counter.seedAt(s.seed, day(s) * 100 + s.loc * 2 + Number(body), 'library.counter')
    const candidates = rows.length ? rows : catalog
    return candidates[index % candidates.length]
  }
  return { catalog, related, row, notes, choose }
}
