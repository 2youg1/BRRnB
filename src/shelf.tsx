import { createSignal } from 'solid-js'

type Book = {
  id: string
  section: string
  series: string
  title: string
  text: string
  read: boolean
  draft: number
}
export type Catalog = {
  clippings?: string
  notes: boolean
  reason: string
  count: number
  total: number
  groups: string[]
  rows: Book[]
}
const clean = (s: string) => s.toLowerCase().replace(/\s/g, '')
const topics = ['蛋白质', '停车', '夜班', '保暖']
export function Shelf(props: { model: Catalog }) {
  const m = props.model
  const [key, filter] = createSignal('')
  const [group, select] = createSignal('')
  const source = m.rows.map((row) => ({
    row,
    index: clean([row.id, row.title, row.series, row.section, row.text].join(' ')),
    heading: clean(row.title),
  }))
  const choices = m.notes ? [] : topics.filter((t) => source.some((x) => x.index.includes(t)))
  const rows = () => {
    const q = clean(key())
    const subset = source.filter((x) => (!group() || x.row.section === group()) && (!q || x.index.includes(q)))
    if (q) {
      const rank = (x: (typeof source)[number]) => Number(x.row.id === q) * 2 + Number(x.heading.includes(q))
      subset.sort((a, b) => rank(b) - rank(a))
    }
    return subset.map((x) => x.row)
  }
  const topic = (name: string) => {
    const next = key() === name ? '' : name
    select('')
    filter(next)
  }
  const department = (btn: HTMLButtonElement, name: string) => {
    select(name)
    const list = btn.closest('details')
    if (list) {
      list.open = false
      list.querySelector('summary')?.focus({ preventScroll: true })
      list.scrollIntoView({ block: 'nearest' })
    }
  }
  const entry = (r: Book) => (
    <button
      class={'spine ' + r.id[0]}
      data-go={r.read ? 'nav:leaf:' + r.id : r.draft >= 0 ? 'study:resume:' + r.draft : 'study:index:' + r.id}
      disabled={!r.read && r.draft < 0 && !!m.reason}
    >
      <i>{r.id.toUpperCase()}</i>
      <span>
        <small>{r.series}</small>
        <b>{r.title}</b>
      </span>
      <strong>{r.read ? '重读' : r.draft >= 0 ? '续抄' : '取索引'}</strong>
    </button>
  )
  const quantity = (k: string) => (k ? source.filter((x) => x.row.section === k).length : source.length)
  return (
    <section class="shelf">
      <div class="bookplate">
        <div>
          <b>{m.notes ? '享平的随车本' : '上南泽冬日文库'}</b>
          <small>
            抄录　{m.count} / {m.total} 篇
          </small>
        </div>
        <div aria-hidden="true" class="books">
          {Array.from({ length: 9 }, () => (
            <i />
          ))}
        </div>
      </div>
      {m.clippings && <div class="su-clippings" innerHTML={m.clippings} />}
      <p>
        {m.notes
          ? '夹在日记里的篇目，随时可以重读。'
          : m.reason || '索引首字母是部类，数字是书号。翻开折角，每篇借阅一小时。'}
      </p>
      <div class="fo-search">
        <input
          type="search"
          aria-label="搜馆藏"
          placeholder="书名、关键词或索书号"
          value={key()}
          onInput={(e) => filter(e.currentTarget.value)}
        />
        <output aria-live="polite">{rows().length} 篇</output>
      </div>
      {choices.length > 0 && (
        <div class="fo-topics" aria-label="常用关键词">
          {choices.map((t) => (
            <button type="button" aria-pressed={key() === t ? 'true' : 'false'} onClick={() => topic(t)}>
              {t}
            </button>
          ))}
        </div>
      )}
      <details class="fo-catalog">
        <summary>
          <b>按主题</b>
          <em>{group() || '全部'}</em>
        </summary>
        <div class="catalogTabs">
          {['', ...m.groups].map((name) => (
            <button
              type="button"
              aria-pressed={name === group() ? 'true' : 'false'}
              disabled={!!name && !quantity(name)}
              onClick={(e) => department(e.currentTarget, name)}
            >
              {name || '全部'}
              <small>{quantity(name)}</small>
            </button>
          ))}
        </div>
      </details>
      <div class="libraryList">
        {rows().length ? (
          rows().map(entry)
        ) : (
          <p>{m.notes && !m.count ? '西山图书馆二楼或五楼可以抄录馆藏。' : '没找到，试试别的词。'}</p>
        )}
      </div>
    </section>
  )
}
