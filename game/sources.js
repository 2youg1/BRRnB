;(() => {
  'use strict'

  if (!globalThis.CityEvidence) require('./evidence-city.js')
  if (!globalThis.BodyEvidence) require('./evidence-body.js')
  if (!globalThis.TextileEvidence) require('./evidence-textile.js')
  if (!globalThis.UrbanEvidence) require('./evidence-urban.js')

  if (!globalThis.LivingEvidence) require('./evidence-living.js')
  if (!globalThis.SupplyEvidence) require('./evidence-supply.js')
  if (!globalThis.CivicEvidence) require('./evidence-civic.js')
  if (!globalThis.LaborEvidence) require('./evidence-labor.js')
  if (!globalThis.WinterEvidence) require('./evidence-winter.js')
  if (!globalThis.CreditEvidence) require('./evidence-credit.js')
  if (!globalThis.EffortEvidence) require('./evidence-effort.js')
  if (!globalThis.UtilityEvidence) require('./evidence-utilities.js')
  if (!globalThis.HandsetEvidence) require('./evidence-handset.js')
  if (!globalThis.NoseEvidence) require('./evidence-rhinitis.js')
  if (!globalThis.MealEvidence) require('./evidence-meals.js')
  const daily = new Map([
    ['夜间车能停在哪里', 'd01'],
    ['停车场里还有什么', 'd02'],
    ['休息点和工作安排', 'd03'],
    ['车位紧张时的决定', 'd04'],
    ['旅馆房间装得下多少饭', 'd05'],
    ['起雾之前的三个读数', 'd06'],
    ['连用数夜的睡袋', 'd07'],
    ['低温造成的暂时关机', 'd08'],
    ['接口液体检测', 'd09'],
    ['找工作的车费', 'd10'],
    ['车主知道得多一点', 'd11'],
    ['街景能记录哪些摊位', 'd12'],
  ])
  const catalog = [
    SupplyEvidence,
    LivingEvidence,
    BodyEvidence,
    CityEvidence,
    TextileEvidence,
    UrbanEvidence,
    NoseEvidence,
    HandsetEvidence,
    UtilityEvidence,
    EffortEvidence,
    CreditEvidence,
    WinterEvidence,
    LaborEvidence,
    CivicEvidence,
    MealEvidence,
  ]
    .flat()
    .map(([title, url, text, tags, ids], index) => ({
      title,
      url,
      text,
      tags: tags.split(' '),
      ids: daily.has(title) ? ids.split(' ').concat(daily.get(title)) : ids.split(' '),
      index,
    }))
  const related = (id) => catalog.filter((x) => x.ids.includes(id))
  const escape = (text) =>
    text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  function row(r) {
    return (
      '<div class="paper"><p>' +
      escape(r.text) +
      '</p><a href="' +
      escape(r.url) +
      '" rel="noopener noreferrer" target="_blank">' +
      escape(r.title) +
      '　↗</a></div>'
    )
  }
  function notes(id) {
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
  function choose(s, k) {
    const w = W.weather(s)
    const body = k === 'body'
    const tags =
      body && s.rhinitis?.burden >= 42
        ? ['鼻炎']
        : body
          ? Physiology.tired(s)
            ? ['节律', '睡眠', '积欠']
            : s.thirst >= 50 || s.t - s.lastMeal > 12 * W.H
              ? ['饮食']
              : s.physio?.wet >= 25
                ? ['衣物', '湿气']
                : s.blue >= 3
                  ? ['情绪']
                  : ['节律', '劳动', '饮食', '情绪']
          : !Moisture.canCharge(s)
            ? ['接口', '手机']
            : s.cabin?.bedding >= 15
              ? ['寝具', '晾晒', '湿气']
              : s.cabin?.water > 20
                ? ['结露']
                : w.feel <= -12
                  ? ['风寒', '衣物']
                  : w.uv > 2
                    ? ['日照']
                    : ['天气', '城市', '结露']
    const rows = catalog.filter(
      (x) => x.tags.some((t) => tags.includes(t)) && (!body || !x.ids[0].startsWith('e'))
    )
    const index = W.seedAt(s.seed, W.day(s) * 100 + s.loc * 2 + Number(body), 'library.counter')
    return rows[index % rows.length] || catalog[index % catalog.length]
  }
  globalThis.Sources = { catalog, related, row, notes, choose }
})()
