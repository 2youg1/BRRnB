;(() => {
  'use strict'
  if (!globalThis.Sources) require('./sources.js')
  if (!globalThis.UrbanReading) require('./reading-urban.js')
  if (!globalThis.ShiftReading) require('./reading-shifts.js')
  if (!globalThis.TextileReading) require('./reading-textile.js')
  if (!globalThis.CityReading) require('./reading-city.js')
  if (!globalThis.SupplyReading) require('./reading-supply.js')
  if (!globalThis.CivicReading) require('./reading-civic.js')
  if (!globalThis.LaborReading) require('./reading-labor.js')
  if (!globalThis.WinterReading) require('./reading-winter.js')
  if (!globalThis.CreditReading) require('./reading-credit.js')
  if (!globalThis.EffortReading) require('./reading-effort.js')
  if (!globalThis.UtilityReading) require('./reading-utilities.js')
  if (!globalThis.HandsetReading) require('./reading-handset.js')
  if (!globalThis.NoseReading) require('./reading-rhinitis.js')
  if (!globalThis.DailyReading) require('./reading-daily.js')
  if (!globalThis.MealReading) require('./reading-meals.js')
  const writers = {
    m: ['货架与路程', SupplyReading],
    t: ['衣物与床铺', TextileReading],
    c: ['天气与车居', CityReading],
    s: ['人和班次', ShiftReading],
    e: ['城市账本', UrbanReading],
    r: ['鼻尖的冬天', NoseReading],
    h: ['剩余一格', HandsetReading],
    u: ['停电以后的街坊', UtilityReading],
    q: ['歇工以后', EffortReading],
    f: ['欠条背面', CreditReading],
    k: ['寒气从哪儿来', WinterReading],
    l: ['工伤与轮班', LaborReading],
    v: ['谁能留下来', CivicReading],
    d: ['行李放哪儿', globalThis.DailyReading],
    n: ['饭盒里的冬天', MealReading],
  }
  const articles = Object.entries(writers).flatMap(([code, [section, list]]) =>
    list.map(([series, title, text], i) => ({
      code,
      section,
      series,
      title,
      text,
      id: code + String(i + 1).padStart(2, '0'),
    }))
  )
  const index = new Map(articles.map((a) => [a.id, a]))
  function opening(s) {
    const z = 8,
      f = Blocks.here(s, z)
    if (s.mode !== 'city' || ![2, 4].includes(f) || s.bench || s.shift || s.loaded)
      return '先到西山图书馆二楼或五楼。'
    const plan = Blocks.plan(s, z, f)
    if (plan.reason) return plan.reason
    if (plan.reading) return plan.reading
    if (W.minute(s) + 60 > plan.finish * 60) return '离闭馆不足一小时。'
    if (f === 2 && plan.peak) return '二楼满座。五楼地方志阅览室也有这套书。'
    if (s.t + 3600 > W.end) return '冬天就要结束了。'
    return ''
  }
  const has = (s, id) => Object.hasOwn(s.pages || {}, id)
  function reference(s, id) {
    const article = index.get(id)
    if (!article) return null
    const name = '《' + article.title + '》'
    return has(s, id)
      ? { title: '重读' + name, go: 'nav:leaf:' + id }
      : { title: '西山馆 · ' + id.toUpperCase() + name, go: 'nav:hub:8:4' }
  }
  const valid = (s) =>
    s.pages === undefined ||
    (s.pages &&
      !Array.isArray(s.pages) &&
      typeof s.pages === 'object' &&
      Object.entries(s.pages).every(([id, t]) => index.has(id) && Number.isInteger(t) && t >= 0 && t <= s.t))
  function read(s, id, { advance, assert, pleasant }) {
    const article = index.get(id)
    assert(article && !has(s, id), '这篇已经抄在随车本上了。')
    const reason = opening(s)
    assert(!reason, reason)
    s.reading = true
    advance(s, 60)
    delete s.reading
    if (s.mode === 'end' || s.failure) return
    pleasant(s)
    s.relax = Math.max(s.relax, 30)
  }
  function model(s, notes) {
    const keys = s.pages || {}
    const items = notes ? articles.filter((a) => has(s, a.id)).sort((a, b) => keys[b.id] - keys[a.id]) : articles
    const reason = notes ? '' : opening(s)
    return {
      notes,
      reason,
      count: Object.keys(keys).length,
      total: articles.length,
      groups: Object.values(writers).map(([name]) => name),
      rows: items.map((a) => ({ ...a, read: has(s, a.id), draft: Study.draft(s, a.id) })),
    }
  }
  function page(s, id, { row, note }) {
    if (!has(s, id)) return note('先借到这本书。')
    const a = index.get(id)
    const paragraphs = a.text.split(/(?<=。|！|？)(?!”|」)/u).reduce((out, part) => {
      if (out.at(-1)?.length < 65) out[out.length - 1] += part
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
      W.when(s.pages[id]) +
      '</footer></section>' +
      Study.margin(s, id, row) +
      Sources.notes(id) +
      (opening(s) ? row('nav:pages', '随车本', '重读抄下来的篇目') : row('nav:shelf', '回到书架', '再借一本'))
    )
  }
  function excerpt(s, k) {
    const r = Sources.choose(s, k)
    const a = index.get(r.ids[W.day(s) % r.ids.length])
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
      Sources.row(r) +
      '</details></aside>'
    )
  }
  globalThis.Library = {
    read,
    articles,
    find: (id) => index.get(id),
    has,
    reference,
    valid,
    model,
    opening,
    page,
    excerpt,
  }
})()
