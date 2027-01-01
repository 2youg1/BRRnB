import { closest, element } from './room-elements.ts'
import { day, D, date as dateAt, when, clock } from './calendar.ts'
import type { WorldState as State } from './state'
import type { MetabolismApi } from './metabolism'
import type { createProvisions } from './provisions'
import type { createAisle } from './aisle'
type Services = {
  W: {
    instrument(s: State, kind: string): number
    measurements(s: State, tier: number): { name: string; reading: string }[]
  }
  Metabolism: MetabolismApi
  Provisions: ReturnType<typeof createProvisions>
  Aisle: ReturnType<typeof createAisle>
  htmlText(value: string): string
}
type Row = ReturnType<MetabolismApi['chart']>[number]
type Model = {
  s: State
  tier: number
  ultra: boolean
  rows: Row[]
  index: number
  key: Key
  checks: ReturnType<Services['W']['measurements']>
}
type Point = [number, number]
const measures = {
  kcal: ['摄入', '千卡', '#ffae66', '能量储备'],
  carbs: ['碳水', 'g', '#ffd879', '可用糖原'],
  protein: ['蛋白质', 'g', '#ff928d', '蛋白平衡'],
  fat: ['脂肪', 'g', '#ffbef0', '脂肪摄入'],
  fiber: ['纤维', 'g', '#a5df81', '膳食纤维'],
  vitamin: ['维 C', 'mg', '#fdd75e', '维生素 C'],
  salt: ['钠', 'mg', '#c3b2ff', '钠负荷'],
  potassium: ['钾', 'mg', '#b5d36f', '钾摄入'],
  iron: ['铁', 'mg', '#ff9476', '铁摄入'],
  water: ['总水分', 'mL', '#86dbff', '口渴'],
  taste: ['满意度', '', '#77e0c9', '心情'],
  freeSugar: ['游离糖', 'g', '#ffb490', '游离糖'],
  saturatedFat: ['饱和脂肪', 'g', '#d4baff', '饱和脂肪'],
} as const
type Key = keyof typeof measures
const isKey = (v: string): v is Key => Object.hasOwn(measures, v)
const context: Partial<Record<Key, string>> = {
  water: '包括饮水、冲调和烹饪后留下的水，还有食物本身的水分。',
  carbs: '碳水包括淀粉和糖，游离糖只占其中一部分。',
  freeSugar: '计入添加的糖和蜂蜜、糖浆、果汁中的糖。整果和原味奶里天然的糖不计。',
  fat: '饱和脂肪已计入脂肪总量。',
  saturatedFat: '这是脂肪总量中的一部分，像黄油、肥肉里就有。',
  salt: '这里记的是钠，食盐、酱料和食材本身都可能带来钠。',
  potassium: '估算食物里的钾，土豆、豆类、蔬果和牛奶都含钾。这里看不出血钾。',
  iron: '记录吃进去的铁。肉类和豆类里的铁吸收有差别，同餐的维 C 也有影响。',
}
const keys = Object.keys(measures).filter(isKey)
const expected = new Set(['餐后波动', '胃肠反应', '体重趋势', ...keys.map((k) => measures[k][3])])
const tasteBand = (n: number) => (n < 30 ? 0 : n < 50 ? 1 : n < 65 ? 2 : n < 84 ? 3 : 4)
const format = (k: Key, n: number) =>
  k === 'taste'
    ? ['难吃', '不合口', '一般', '合口', '很喜欢'][tasteBand(n)]
    : Number(Number(n).toFixed(['kcal', 'water', 'salt', 'potassium'].includes(k) ? 0 : 1)).toLocaleString(
        'zh-CN'
      )
const date = (day: number) => dateAt((day - 1) * D)
const tasted = (r: Row) => (r.tasted ?? r.portions) > 0
const has = (r: Row, k: Key) => Number.isFinite(r[k]) && (k !== 'taste' || tasted(r))
const number = (k: Key, r: Row) => (has(r, k) ? format(k, r[k]) : '—')
const spoken = (k: Key, r: Row) =>
  measures[k][0] + ' ' + (has(r, k) ? (number(k, r) + ' ' + measures[k][1]).trim() : '暂无记录')
const arrow =
  '<svg class="mc-arrow" viewBox="0 0 18 18" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="m6 3 6 6-6 6"/></svg>'
const bowl =
  '<svg viewBox="0 0 130 110" class="mc-bowl" fill="none" aria-hidden="true">' +
  '<ellipse cx="64" cy="98" rx="40" ry="7" fill="#132533" opacity=".35"/>' +
  '<g stroke-linecap="round" stroke-width="4"><path stroke="#ffb784" d="m77 60 34-50m-22 52 32-44"/><path stroke="#ff7561" d="m103 22 8-12m1 20 9-12"/></g>' +
  '<path d="M46 88h34v9q-19 7-34 0z" fill="#517886"/><path d="M12 53q9 41 51 43 41-3 51-43Z" fill="#c6eee7"/>' +
  '<path d="M83 94q25-9 31-41H88q0 24-29 42Z" fill="#74b4bc"/>' +
  '<ellipse cx="63" cy="53" rx="51" ry="20" fill="#effbf2"/><ellipse cx="63" cy="53" rx="47" ry="16" fill="#d96a37"/>' +
  '<path d="M19 56q-2-12 12-13 3-10 15-5 8-10 19-2 12-3 13 8 3 15-12 24-35 0-47-12Z" fill="#fff0cc"/>' +
  '<path d="M33 43l5-2m-13 9 5 2m4 2 3-1m8-8 4 1m6-9 3 3m-15 8-2 4m6 10-4-2m-9-2 3 1" stroke="#e3b492" stroke-width="2" stroke-linecap="round"/>' +
  '<path d="M70 57q1-24 19-14-2-10 9-8 14 4 7 18 4 9-17 12Z" fill="#51a56a"/>' +
  '<path d="m84 52 12-11 1 9 8-3m-29 7 8-8" stroke="#cced85" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>' +
  '<path d="M51 57q-5-15 13-18 9-9 18-1 13 2 10 14-2 13-20 11-14 6-21-6Z" fill="#fffdf0"/>' +
  '<ellipse cx="72" cy="48" rx="12" ry="10" fill="#f78c1c"/><ellipse cx="70" cy="46" rx="10" ry="8" fill="#ffc33f"/><ellipse cx="67" cy="44" rx="4" ry="2" fill="#ffefb7"/>' +
  '<path d="M36 67q27 10 54 0M28 69q32 15 70-1" stroke="#286277" stroke-width="2.5" stroke-linecap="round"/>' +
  '<g stroke="#fff6cb" stroke-width="4" stroke-linecap="round"><path class="mc-wisp" d="M40 29q4-5 0-9t0-9"/><path class="mc-wisp" d="M55 24q4-5 0-10t0-9"/><path class="mc-wisp" d="M70 27q4-5 0-9t0-9"/></g></svg>'
export function createMealChart(services: Services) {
  function morsel(label: string) {
    const it = services.Provisions.find(label)
    return it ? services.Aisle.art(it) : bowl
  }
  function link(s: State, tier: number) {
    const recent = s.readings.at(-1)
    const hint =
      tier === 3
        ? '七日对照 · 配餐建议'
        : tier === 2
          ? '每日读数 · 能量变化'
          : recent
            ? recent.label
            : '还没有记下菜名'
    return (
      '<button data-go="nav:diet:body" class="mc-link">' +
      bowl +
      '<span><b>饮食记录</b><small>' +
      services.htmlText(hint) +
      '</small></span>' +
      arrow +
      '</button>'
    )
  }
  function journal(s: State) {
    const pages = s.readings
      .slice(-12)
      .reverse()
      .map((r) => '<li><time>' + when(r.at) + '</time><b>' + services.htmlText(r.label) + '</b></li>')
      .join('')
    const list = pages
      ? '<ol class="mc-list">' + pages + '</ol>'
      : '<p class="mc-blank">餐后 3 小时内，回知身记下菜名。</p>'
    return (
      '<div class="mc-journal"><div><span>手记 · 最近录入</span><strong>' +
      services.htmlText(s.readings.at(-1)?.label || '等一顿饭') +
      '</strong>' +
      bowl +
      '</div>' +
      list +
      '<button data-go="nav:plan:body">Pro 可同步每日饮食读数' +
      arrow +
      '</button></div>'
    )
  }
  const point = (length: number, i: number) => 60 * (7 - length + i) + 30
  const dayTitle = (m: Model, r: Row) => (r.day === day(m.s) ? '今天' : date(r.day).md)
  function title(m: Model) {
    const r = m.rows[m.index]
    const [name, unit] = measures[m.key]
    const caption = dayTitle(m, r) + ' · ' + (r.day === day(m.s) ? clock(m.s.t) : date(r.day).week)
    const baseline = m.key === 'kcal'
    const past = m.rows.slice(0, m.index).filter((d) => has(d, m.key))
    const average = past.length ? past.reduce((sum, d) => sum + d[m.key], 0) / past.length : null
    const info = baseline
      ? '<span class="mc-burn">消耗 <b>' + format('kcal', r.burn) + '</b></span>'
      : average === null || m.key === 'taste'
        ? ''
        : '<span>此前 ' + past.length + ' 日均值 <b>' + format(m.key, average) + '</b></span>'
    return (
      '<div class="mc-eyebrow"><time>' +
      caption +
      '</time><span>' +
      r.meals +
      ' 顿正餐 · 共 ' +
      r.portions +
      ' 份</span></div>' +
      '<div class="mc-numeric"><span>' +
      name +
      '<strong>' +
      number(m.key, r) +
      '</strong>' +
      unit +
      '</span>' +
      info +
      '</div>' +
      (context[m.key] ? '<p class="mc-note">' + context[m.key] + '</p>' : '')
    )
  }
  function path(points: Point[]) {
    let d = ''
    for (let i = 0; i < points.length; i++) {
      const [x, y] = points[i]
      if (!i) d = 'M' + x + ' ' + y
      else d += 'C' + (x - 30) + ' ' + points[i - 1][1] + ' ' + (x - 30) + ' ' + y + ' ' + x + ' ' + y
    }
    return d
  }
  function firstDay(m: Model) {
    const r = m.rows[0]
    const gap = Math.round(r.kcal - r.burn)
    const text =
      gap === 0
        ? '持平'
        : gap < 0
          ? '少 ' + format('kcal', -gap) + ' 千卡'
          : '多 ' + format('kcal', gap) + ' 千卡'
    const ruler = (label: string, n: number, shade: string) => {
      const amount = format('kcal', n)
      const percent = (100 * n) / Math.max(1, r.kcal, r.burn)
      return (
        '<div class="mc-single-row" style="--tint:' +
        shade +
        '"><span>' +
        label +
        '</span><i><em style="width:' +
        percent +
        '%"></em></i><b>' +
        amount +
        '</b></div>'
      )
    }
    if (m.key === 'kcal')
      return (
        '<div class="mc-single">' +
        ruler('摄入', r.kcal, '#ffad72') +
        ruler('消耗', r.burn, '#94f2df') +
        '<small>当日记录 · 摄入' +
        (gap ? '比' : '与') +
        '消耗' +
        text +
        '。</small></div>'
      )
    const hint = m.key === 'taste' && !tasted(r) ? '还没有能记下味道的一餐。' : '只有一天记录，暂无日间对照。'
    return '<div class="mc-first">' + bowl + '<span>' + hint + '</span></div>'
  }
  function drawing(m: Model) {
    const { rows, key, ultra } = m
    if (rows.length === 1) return firstDay(m)
    const values = rows.map((r) => (has(r, key) ? (key === 'taste' ? tasteBand(r[key]) : r[key]) : 0))
    const burn = key === 'kcal'
    const yMax = key === 'taste' ? 4 : Math.max(...values, ...(burn ? rows.map((r) => r.burn) : []), 1)
    const y = (n: number) => +(136 - (118 * n) / yMax).toFixed(1)
    const dots: Point[] = values.map((n, i) => [point(rows.length, i), y(n)])
    const segments: Point[][] = [[]]
    for (const [i, p] of dots.entries()) {
      if (has(rows[i], key)) segments[segments.length - 1].push(p)
      else segments.push([])
    }
    const front = ultra
      ? segments
          .filter((a) => a.length)
          .map((points) => {
            const area = path(points)
            return (
              '<path d="' +
              area +
              'L' +
              points[points.length - 1][0] +
              ' 136H' +
              points[0][0] +
              'Z" fill="url(#mcWash)"/><path class="mc-draw" d="' +
              area +
              '" pathLength="1" fill="none" stroke="var(--mc-hue)" stroke-width="3"/>' +
              points
                .map(
                  ([x, h]) =>
                    '<circle cx="' +
                    x +
                    '" cy="' +
                    h +
                    '" r="4.6" fill="var(--mc-hue)" stroke="#162632" stroke-width="2"/>'
                )
                .join('')
            )
          })
          .join('')
      : dots
          .map(([x, h], i) =>
            has(rows[i], key)
              ? '<rect x="' +
                (x - 12) +
                '" y="' +
                (h === 136 ? 134 : h) +
                '" width="24" height="' +
                Math.max(2, 136 - h) +
                '" rx="4" fill="var(--mc-hue)"/>'
              : ''
          )
          .join('')
    const other: Point[] = rows.map((r, i) => [point(rows.length, i), y(r.burn)])
    const reference = burn
      ? '<path d="' +
        path(other) +
        '" fill="none" stroke="#9cecdf" stroke-width="2.7" stroke-dasharray="6 5"/>' +
        other
          .map(
            ([x, h]) =>
              '<rect x="' +
              (x - 3.5) +
              '" y="' +
              (h - 3.5) +
              '" width="7" height="7" rx="1.5" fill="#9cecdf" stroke="#122d39"/>'
          )
          .join('')
      : ''
    const svg =
      '<svg class="mc-slope" viewBox="0 0 420 148" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="mcWash" x1="0" x2="0" y2="1"><stop stop-color="var(--mc-hue)" stop-opacity=".4"/><stop offset="1" stop-color="var(--mc-hue)" stop-opacity=".015"/></linearGradient></defs>' +
      '<path d="M0 18h420M0 77h420M0 136h420" fill="none" stroke="#a9c1d92c" stroke-width="1.5" stroke-dasharray="2.5 5"/>' +
      front +
      reference +
      '</svg>'
    const choose = rows
      .map((r, i) => {
        const label =
          dayTitle(m, r) + ' ' + spoken(key, r) + (burn ? '，消耗 ' + format('kcal', r.burn) + ' 千卡' : '')
        const col = r.day === day(m.s) ? '今天' : date(r.day).week
        return ultra
          ? '<button class="mc-day" data-mc="day:' +
              i +
              '" aria-label="' +
              label +
              '" aria-pressed="' +
              (m.index === i) +
              '" style="--y:' +
              (dots[i][1] / 148) * 100 +
              '%">' +
              (has(r, key) ? '<i></i>' : '') +
              '<span>' +
              col +
              '</span></button>'
          : '<span class="mc-day" aria-label="' +
              label +
              '" title="' +
              label +
              '"><span>' +
              col +
              '</span></span>'
      })
      .join('')
    return svg + '<div class="mc-days" style="--n:' + rows.length + '">' + choose + '</div>'
  }
  function meals(m: Model) {
    const r = m.rows[m.index]
    const labels = m.ultra ? r.labels : m.s.readings.filter((e) => day({ t: e.at }) === r.day).map((e) => e.label)
    const dishes = labels.map((label) => '<span>' + morsel(label) + services.htmlText(label) + '</span>').join('')
    const hint = m.ultra ? '这天还没有餐食记录。' : '餐后 3 小时内可回知身记下菜名。'
    const heading = m.ultra ? '' : '<small>手记</small>'
    return '<div class="mc-meals">' + heading + (dishes || '<small>' + hint + '</small>') + '</div>'
  }
  function nutrients(m: Model) {
    const r = m.rows[m.index]
    const tag = m.ultra ? 'button' : 'div'
    return keys
      .map((k) => {
        const [label, unit, hue] = measures[k]
        const key = m.ultra ? ' data-mc="key:' + k + '" aria-pressed="' + (m.key === k) + '"' : ''
        return (
          '<' +
          tag +
          ' class="mc-key" style="--tone:' +
          hue +
          '"' +
          key +
          ' aria-label="' +
          spoken(k, r) +
          '"><span>' +
          label +
          '</span><b>' +
          number(k, r) +
          '</b><small>' +
          unit +
          '</small></' +
          tag +
          '>'
        )
      })
      .join('')
  }
  function readings(m: Model) {
    const order = measures[m.key][3]
    const filtered = m.checks.filter((r) => expected.has(r.name))
    const target = filtered.find((r) => r.name === order)
    const thirst = m.checks.find((r) => r.name === '口渴')
    const record = m.rows[m.index]
    const water =
      m.key !== 'water' && thirst
        ? '<div class="mc-hydration"><span>' +
          dayTitle(m, record) +
          '总水分</span><b>' +
          number('water', record) +
          ' mL</b><span>含食物水分</span></div>'
        : ''
    return (
      water +
      (target
        ? '<button class="mc-state" data-go="nav:vitals:body"><span><small>此刻身体</small><b>' +
          target.name +
          '　' +
          target.reading +
          '</b></span>' +
          arrow +
          '</button>'
        : '')
    )
  }
  function premium(m: Model) {
    const advice = m.ultra
      ? [...new Set([services.Metabolism.advice(m.s), services.Metabolism.guidance(m.s)].filter(Boolean))]
      : []
    const next = advice.length
      ? '<div class="mc-advice">' +
        bowl +
        '<div><b>下一餐</b>' +
        advice.map((t) => '<span>' + t + '</span>').join('') +
        '</div></div>'
      : ''
    return (
      '<div class="mc-panel" style="--mc-hue:' +
      measures[m.key][2] +
      '"><div class="mc-table"><div class="mc-title" aria-live="polite">' +
      title(m) +
      '</div>' +
      '<div class="mc-plot">' +
      drawing(m) +
      '</div><div class="mc-food">' +
      meals(m) +
      '</div></div>' +
      '<aside class="mc-choice"><div class="mc-eyebrow"><span>' +
      (m.ultra ? '切换曲线' : '今日摄入') +
      '</span><time>' +
      dayTitle(m, m.rows[m.index]) +
      ' · 营养估算</time></div>' +
      '<div class="mc-keys">' +
      nutrients(m) +
      '</div><div class="mc-now">' +
      readings(m) +
      '</div></aside></div>' +
      next
    )
  }
  let current: Model | undefined
  function view(s: State, ui: { row(cmd: string, label: string, hint: string): string }, tier: number) {
    const access = Math.min(services.W.instrument(s, 'body'), tier)
    if (!access) return ui.row('nav:plan:body', '知身', '腕带未连接')
    const ultr = access === 3
    const section = '<section class="mc mc-' + access + '" aria-label="知身饮食记录">'
    if (access === 1) return section + journal(s) + '</section>'
    const rows = services.Metabolism.chart(s)
    const titlebar =
      '<div class="mc-top"><b>知身<span>饮食周记</span></b><small>' +
      (ultr ? 'Ultra' : 'Pro') +
      ' · 最近 ' +
      Math.max(1, rows.length) +
      ' 天</small></div>'
    if (!rows.length) return section + titlebar + journal(s) + '</section>'
    if (!current || current.s !== s || current.tier !== access) {
      current = {
        s,
        rows,
        tier: access,
        ultra: ultr,
        index: rows.length - 1,
        key: 'kcal',
        checks: services.W.measurements(s, access),
      }
    }
    return section + titlebar + premium(current) + '</section>'
  }
  function update(root: Element | null, m: Model, target?: string) {
    if (!root || !target) return
    const [action, v] = target.split(':')
    const panel = element(root, '.mc-panel')
    const keyChange = action === 'key'
    if (keyChange) {
      if (m.key === v || !isKey(v)) return
      m.key = v
      panel.style.setProperty('--mc-hue', measures[v][2])
      element(root, '.mc-plot').innerHTML = drawing(m)
      element(root, '.mc-now').innerHTML = readings(m)
      for (const button of root.querySelectorAll<HTMLElement>('.mc-key'))
        button.setAttribute('aria-pressed', String(button.dataset.mc === target))
    } else {
      if (+v === m.index || !m.rows[+v]) return
      m.index = +v
      element(root, '.mc-food').innerHTML = meals(m)
      element(root, '.mc-now').innerHTML = readings(m)
      element(root, '.mc-choice time').textContent = dayTitle(m, m.rows[m.index]) + ' · 营养估算'
      element(root, '.mc-keys').innerHTML = nutrients(m)
      for (const button of root.querySelectorAll<HTMLElement>('.mc-day'))
        button.setAttribute('aria-pressed', String(button.dataset.mc === target))
    }
    element(root, '.mc-title').innerHTML = title(m)
  }
  if (typeof document !== 'undefined') {
    const hit = (e: Event) => closest(e.target, '.mc-3 [data-mc]')
    document.addEventListener('click', (e) => {
      const b = hit(e)
      if (!b || !current?.ultra || b.closest('[inert]')) return
      update(b.closest('.mc'), current, b.dataset.mc)
    })
    document.addEventListener('keydown', (e) => {
      const b = hit(e)
      if (!b || !current?.ultra || b.closest('[inert]') || !e.key.startsWith('Arrow')) return
      const key = b.classList.contains('mc-key')
      const list = [...(b.parentElement ?? b).querySelectorAll<HTMLElement>('[data-mc]')]
      const offset = { ArrowUp: key ? -3 : -1, ArrowDown: key ? 3 : 1, ArrowLeft: -1, ArrowRight: 1 }[e.key]
      if (!offset) return
      const index = list.indexOf(b)
      const lastRow = list.length - (list.length % 3)
      const next = list[index + offset] || (offset === 3 && index < lastRow ? list.at(-1) : null)
      if (!next) return
      e.preventDefault()
      next.focus({ preventScroll: true })
      update(b.closest('.mc'), current, next.dataset.mc)
    })
  }
  return Object.freeze({ view, link })
}
