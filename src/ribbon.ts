import * as Schema from 'effect/Schema'
import { D, date as calendarDate, day as todayAt, clock, pad, when } from './calendar.ts'
import { zones } from './zones.ts'
import { htmlText } from './markup.ts'
import { Stories } from './stories.ts'
import type { SimulationServices } from './services'
import type { WorldState as State, WorldEvent, LedgerEntry, TrailEntry } from './state'
type Slip = LedgerEntry | State['l']['pending'][number]
const at = (slip: Slip) => ('at' in slip ? slip.at : slip.due)
type Row = {
  day: number
  entries: LedgerEntry[]
  trail: (TrailEntry & { continued: boolean; extends: boolean })[]
  income: number
  expense: number
  net: number
  work: number
  worked: boolean
  jobs: { label: string; gross: number; slip?: Slip }[]
  events: WorldEvent[]
  due: number
  balance: number
}
const isReadings = Schema.is(Schema.Array(Schema.Tuple([Schema.Number, Schema.Number, Schema.Number])))
export function createRibbon(services: Pick<SimulationServices, 'Dispatch' | 'Pressures' | 'Trades'>) {
  type Journal = ReturnType<typeof journal>
  type Season = ReturnType<typeof winter>
  const kinds = {
    work: ['出工', '#ffbc5e'],
    drive: ['空驶', '#73e3cd'],
    rest: ['休息', '#8aafff'],
    meet: ['见面', '#f498a4'],
    life: ['日常', '#efe8d5'],
  }
  const money = (value: number) =>
    '¥' + (Math.abs(value) / 100).toLocaleString('zh-CN', { minimumFractionDigits: value % 100 ? 2 : 0 })
  const signed = (value: number) => (value < 0 ? '−' : value > 0 ? '+' : '') + money(value)
  const ink = (value: number) => (value < 0 ? 'rb-amber' : value > 0 ? 'rb-jade' : '')
  const dayAt = (t: number) => Math.max(1, Math.min(100, Math.floor(t / D) + 1))
  const midnight = (day: number) => (day - 1) * D
  const date = (day: number) => calendarDate(midnight(day))
  const stamp = (day: number) => date(day).md.replace('月', '/').replace('日', '')
  const time = (t: number, day: number) => (t === midnight(day + 1) ? '24:00' : clock(t))
  const duration = (seconds: number) => {
    const min = Math.ceil(seconds / 60)
    const days = Math.floor(min / 1440)
    const hr = Math.floor(min / 60) % 24
    return (days ? days + '天' : '') + (hr ? hr + '时' : '') + (!min || min % 60 ? (min % 60) + '分' : '')
  }
  const sum = <K extends string>(list: readonly Record<K, number>[], key: K) =>
    list.reduce((total, row) => total + row[key], 0)
  const go = (days: number, day: number, key = '') =>
    'data-go="ribbon:' + days + ':' + day + (key ? ':' + key : '') + '"'
  const svg = (box: string, body: string, attr = '') =>
    '<svg aria-hidden="true" viewBox="0 0 ' + box + '" ' + attr + '>' + body + '</svg>'
  const repeat = (n: number, fn: (i: number) => string) => Array.from({ length: n }, (_, i) => fn(i)).join('')
  const rect = (x: number, y: number, w: number, h: number, c: string) =>
    '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + c + '"/>'
  const path = (d: string, fill: string) => '<path d="' + d + '" fill="' + fill + '"/>'
  const group = (x: number, y: number, body: string) =>
    '<g transform="translate(' + x + ' ' + y + ')">' + body + '</g>'

  function harbor() {
    const dark = '#0d1930',
      gold = '#ffbd65',
      white = '#fff1c9',
      red = '#c56145'
    const crane = (x: number, y: number, c: string) =>
      group(
        x,
        y,
        path('M0 0L5 -29H8L5 0ZM18 0L13 -29H10L13 0Z', c) +
          rect(-13, -29, 57, 3, c) +
          rect(2, -34, 8, 7, c) +
          rect(4, -33, 4, 2, gold) +
          '<path d="M-8 -28L7 -39L40 -28M7 -28V-39M35 -28V-16" stroke="' +
          c +
          '" fill="none"/>' +
          rect(33, -17, 4, 2, c) +
          rect(6, -40, 2, 2, '#ff9d7d')
      )
    let g =
      '<defs><linearGradient id="rb-horizon" x2="0" y2="1"><stop stop-color="#1e3259"/><stop offset=".48" stop-color="#715575"/><stop offset=".73" stop-color="#dc8b6a"/><stop offset="1" stop-color="#efb474"/></linearGradient></defs>'
    g += rect(0, 0, 312, 78, 'url(#rb-horizon)')
    g += repeat(33, (i) => rect((i * 67) % 309, (i * i * 23) % 36, 1, 1, i % 4 ? '#9a96b1' : white))
    g +=
      '<circle cx="194" cy="40" r="24" fill="#ffb476" opacity=".18"/><circle cx="194" cy="40" r="18" fill="#ffce88"/>'
    g +=
      '<g opacity=".64">' +
      repeat(19, (i) =>
        rect((i * 97) % 300, 32 + ((i * i * 11) % 23), 8 + ((i * 7) % 31), i % 3 ? 1 : 2, '#e7997a')
      ) +
      '</g>'
    g += path(
      'M0 44L34 39L70 54L84 47L104 53L113 49L127 60L180 54L200 61L213 56L243 66L275 48L312 51V80H0Z',
      '#755574'
    )
    g += repeat(21, (i) => {
      const x = i * 16 - 1,
        y = 47 + ((i * i * 17 + i * 3) % 19)
      return (
        rect(x, y, 13, 78 - y, '#484564') +
        rect(x + 2, y - 3, 7, 4, '#484564') +
        repeat(5, (j) =>
          rect(x + 1 + ((j * 3) % 11), y + 2 + ((i * j) % 9), 2, 1, (i + j) % 4 ? '#a58084' : gold)
        )
      )
    })
    g += crane(93, 78, '#343654') + crane(230, 77, '#33304c') + crane(279, 78, '#29314b')
    g += rect(0, 75, 312, 17, '#3a506c') + rect(0, 75, 312, 2, '#252f4a')
    g += repeat(72, (i) =>
      rect((i * 73) % 308, 77 + ((i * 3) % 13), 2 + ((i * 5) % 12), 1, i % 5 ? '#6b7186' : '#deb782')
    )
    g +=
      '<g class="rb-ship">' +
      path('M116 73H192L184 82H129Z', '#232643') +
      rect(132, 68, 12, 6, '#d4cfb7') +
      rect(135, 64, 6, 5, '#e6dbbb') +
      rect(138, 61, 1, 5, dark) +
      repeat(7, (i) => rect(146 + i * 5, 69 - (i % 2) * 2, 4, 4 + (i % 2) * 2, i % 3 ? red : gold)) +
      rect(126, 79, 60, 2, red) +
      '</g>'
    g += rect(0, 91, 312, 17, dark) + rect(0, 90, 312, 2, '#b0c4cc') + rect(0, 93, 312, 1, '#415574')
    g += repeat(21, (i) => rect(i * 15, 99, 10, 1, '#495471'))
    g += repeat(3, (i) =>
      group(
        119 + i * 87,
        92,
        rect(0, -29, 2, 29, dark) +
          rect(1, -29, 12, 2, dark) +
          rect(5, -27, 8, 2, white) +
          path('M5 -25H13L25 0H-5Z', '#ffbd561c') +
          rect(1, -25, 3, 3, red)
      )
    )
    const wheel = (x: number) =>
      rect(x, 0, 7, 6, '#071024') + rect(x + 1, -1, 5, 8, '#071024') + rect(x + 2, 1, 3, 4, '#9fb4b9')
    const truck =
      rect(0, -16, 28, 19, dark) +
      rect(1, -15, 26, 16, '#b1c2c7') +
      rect(1, -16, 26, 2, white) +
      rect(3, -13, 22, 10, '#e7dbc1') +
      repeat(5, (i) => rect(5 + 4 * i, -13, 1, 9, '#cdbfaf')) +
      rect(1, -5, 26, 2, red) +
      path('M29 -11H39L43 -5H46V3H29Z', red) +
      rect(29, -11, 10, 2, gold) +
      rect(30, -8, 10, 5, dark) +
      rect(36, -8, 4, 4, '#79b0bc') +
      rect(31, -2, 4, 1, dark) +
      rect(42, -2, 4, 3, white) +
      path('M46 -2L78 -1V4H46Z', '#ffd16c48') +
      wheel(5) +
      wheel(32) +
      rect(0, 0, 2, 2, '#ff584c')
    g += group(226, 94, '<g class="rb-van">' + truck + '</g>')
    return svg('312 108', g, 'class="rb-harbor" shape-rendering="crispEdges"')
  }
  const panorama = harbor()

  const initial = (e: LedgerEntry) => e.id === 'savings' || e.id === 'carry'
  function journal(s: State, days: number, selectedDay: number | string) {
    const today = todayAt(s)
    const first = Math.min(today, dayAt(s.started ?? (s.scenario === 'ice' ? 64 * D : 0)))
    const left = Math.max(first, today - days + 1)
    const selected = Math.max(left, Math.min(today, Math.floor(+selectedDay) || today))
    const rows: Row[] = Array.from({ length: today - left + 1 }, (_, i) => ({
      day: left + i,
      entries: [],
      trail: [],
      worked: false,
      jobs: [],
      events: [],
      due: 0,
      balance: 0,
      income: 0,
      expense: 0,
      net: 0,
      work: 0,
    }))
    let prior = 0,
      priorWork = 0,
      traced = false
    for (const entry of s.l.entries) {
      if (entry.at > s.t || initial(entry)) continue
      const day = dayAt(entry.at)
      if (day === selected - 1) prior += entry.amount
      const row = rows[day - left]
      if (!row) continue
      row.entries.push(entry)
      row.net += entry.amount
      if (entry.amount > 0) row.income += entry.amount
      else row.expense -= entry.amount
    }
    for (const activity of s.trail || []) {
      const yesterday =
        Math.min(activity.end, midnight(selected)) - Math.max(activity.start, midnight(selected - 1))
      if (yesterday > 0 && selected > first) {
        traced = true
        if (activity.kind === 'work') priorWork += yesterday
      }
      if (activity.end <= midnight(left) || activity.start >= s.t || activity.end <= activity.start) continue
      const limit = Math.min(s.t, activity.end)
      for (let day = Math.max(left, dayAt(activity.start)); day <= dayAt(limit - 1); day++) {
        const start = Math.max(activity.start, midnight(day))
        const end = Math.min(limit, midnight(day + 1))
        const kind = Object.hasOwn(kinds, activity.kind) ? activity.kind : 'life'
        const row = rows[day - left]
        row.trail.push({
          ...activity,
          kind,
          start,
          end,
          continued: activity.start < start,
          extends: activity.end > end,
        })
        if (kind === 'work') row.work += end - start
      }
    }
    const opening = s.l.cash - sum(rows, 'net')
    const deposited = left === first && s.l.entries.some(initial)
    return {
      today,
      first,
      left,
      selected,
      rows,
      opening,
      deposited,
      row: rows[selected - left],
      prior,
      priorWork: traced ? priorWork : null,
      days,
    }
  }

  function header(data: Journal) {
    const { today, left, selected, days, rows } = data
    const net = sum(rows, 'net')
    const tabs = [7, 30, 100]
      .map(
        (k) =>
          '<button type="button" ' +
          go(k, Math.max(today - k + 1, selected), k === days ? 'period' : '') +
          ' aria-pressed="' +
          (days === k) +
          '">' +
          (k === 100 ? '百日' : k + ' 天') +
          '</button>'
      )
      .join('')
    return (
      '<div class="rb-hero">' +
      panorama +
      '<div class="rb-tools">' +
      '<time>' +
      date(left).year +
      (date(today).year !== date(left).year ? '–' + date(today).year : '') +
      '<span> · </span><b>' +
      stamp(left) +
      (left === today ? '' : ' — ' + stamp(today)) +
      '</b></time><div>' +
      tabs +
      '</div></div>' +
      '<div class="rb-hero-amount"><span>本期净额</span><strong>' +
      signed(net) +
      '</strong><small>' +
      (data.deposited ? '期初存款' : '期初余额') +
      '　' +
      signed(data.opening).replace(/^\+/, '') +
      '</small></div></div>'
    )
  }

  function graph({ rows, selected, days }: Journal) {
    const peak = Math.max(1, ...rows.map((r) => Math.max(r.income, r.expense)))
    const count = Math.max(7, rows.length)
    const bar = (value: number, positive: boolean) => {
      if (!value) return ''
      const length = Math.max(1.65, (value / peak) * 44)
      const top = positive ? 47 - length : 53
      const c = positive ? '#71e4c7' : '#ffb667'
      return (
        '<g class="rb-bar">' +
        rect(31, top, 38, length, c) +
        rect(31, positive ? top : top + length - 1, 38, 1, '#fff6da') +
        '</g>'
      )
    }
    const cells = rows
      .map((r, i) => {
        const label =
          date(r.day).md +
          '，进账 ' +
          money(r.income) +
          '，支出 ' +
          money(r.expense) +
          '，' +
          (r.trail.length ? '出工 ' + duration(r.work) : '暂无行程')
        const bars = bar(r.income, true) + bar(r.expense, false)
        const trail = r.trail
          .map((a) =>
            rect((100 * (a.start - midnight(r.day))) / D, 0, (100 * (a.end - a.start)) / D, 6, kinds[a.kind][1])
          )
          .join('')
        const preview =
          '<em aria-hidden="true">' +
          date(r.day).md +
          ' ' +
          date(r.day).week +
          '<br><b class="rb-jade">' +
          signed(r.income) +
          '</b>　<b class="rb-amber">' +
          signed(-r.expense) +
          '</b></em>'
        return (
          '<button type="button" class="rb-day" ' +
          go(days, r.day) +
          ' aria-label="' +
          label +
          '" aria-pressed="' +
          (selected === r.day) +
          '" style="--rb-idx:' +
          i +
          '">' +
          svg(
            '100 100',
            bars + rect(0, 49.5, 100, 1, '#66829e') + rect(45, 48.5, 10, 3, '#d3e6f4'),
            'preserveAspectRatio="none"'
          ) +
          '<span>' +
          stamp(r.day).slice(3) +
          '</span>' +
          svg('100 6', trail, 'preserveAspectRatio="none"') +
          preview +
          '</button>'
        )
      })
      .join('')
    const blanks = repeat(
      count - rows.length,
      () => '<div class="rb-day rb-blank" aria-hidden="true"><i></i><span>·</span><i></i></div>'
    )
    const leads =
      '<div class="rb-scale"><span>进账 <b>' +
      money(sum(rows, 'income')) +
      '</b></span><span>支出 <b>' +
      money(sum(rows, 'expense')) +
      '</b></span></div>'
    return (
      '<div class="rb-graph">' +
      leads +
      '<div role="group" aria-label="逐日收支与行程" class="rb-days' +
      (count > 10 ? ' rb-long' : '') +
      '" style="--rb-count:' +
      count +
      '">' +
      cells +
      blanks +
      '</div></div>'
    )
  }

  function winter(s: State, data: Journal) {
    const { rows, left, today } = data
    const worked = new Set(s.workDays || [])
    const byDay = (day: number) => rows[day - left]
    const events = new Set([
      '十点整',
      '换班的人',
      '集体宿舍公告',
      '排队的人',
      '食堂贴告示',
      '旅店联合通告',
      '燃气表结冰',
      '市气象台 · 寒潮',
      '充电口受潮',
      ...Object.values(services.Pressures?.types || {}).map((v) => v[2]),
      ...Object.values(Stories).flatMap((v) => v.map((t) => t[0])),
    ])
    for (const row of rows) row.worked = worked.has(row.day)
    for (const e of s.history || []) {
      if (e.at > s.t || !(events.has(e.title) || /回执生效|回执上有|供热期结束/.test(e.text))) continue
      byDay(dayAt(e.at))?.events.push(e)
    }
    const slips = new Map([...s.l.entries, ...s.l.pending].map((e) => [e.id, e]))
    function accrued(first: number, slip: Slip) {
      const paid = at(slip)
      for (let day = first; day <= today && (paid >= midnight(day + 1) || paid > s.t); day++)
        if (byDay(day)) byDay(day).due += slip.amount
    }
    const delayed = slips.get('delayed')
    if (delayed) accrued(left, delayed)
    const papers = s.punches || []
    const known = papers.filter((p) => p.job).length === s.done?.length
    let index = 0
    for (const p of papers) {
      const slip = p.job && !known ? undefined : slips.get(p.job ? 'work' + s.done[index++] : 'shift-' + p.day)
      const row = byDay(p.day)
      if (!row || p.at > s.t) continue
      const label =
        services.Dispatch && (p.job || p.academy || services.Trades?.all[p.zone])
          ? services.Dispatch.titles({ ...s, punches: [p] })[0]
          : slip?.label

      row.jobs.push({ label: label || '临工', gross: p.gross, slip })
      if (slip && at(slip) > p.at && slip.amount === p.gross * 100) accrued(dayAt(p.at), slip)
    }
    let balance = data.opening
    let longest = 0,
      run = 0
    for (const row of rows) {
      row.balance = balance += row.net
      if (row.worked) run = 0
      else if (midnight(row.day + 1) <= s.t) longest = Math.max(longest, ++run)
    }
    rows[rows.length - 1].due = sum(s.l.pending, 'amount')
    const weeks = Array.from({ length: 15 }, (_, i) => {
      const members = rows.filter((r) => Math.floor((r.day - 1) / 7) === i)
      const n = members.filter((r) => r.worked).length
      return { number: i + 1, rows: members, n, jobs: members.flatMap((r) => r.jobs) }
    })
    return { ...data, weeks, week: weeks[Math.floor((data.selected - 1) / 7)], longest }
  }

  function trace({ row, rows, weeks, week, today }: Season) {
    const peak = Math.max(100, ...rows.map((r) => r.balance + r.due))
    const x = (day: number) => (day - 0.5) * 10
    const y = (v: number) => +(112 - (100 * v) / peak).toFixed(2)
    const positions = (key: boolean) => rows.map((r) => x(r.day) + ' ' + y(r.balance + (key ? r.due : 0)))
    const points = positions(false)
    const first = x(rows[0].day)
    const last = x(today)
    const guide = repeat(15, (i) => rect(i * 70, 4, 1, 112, '#7290b442'))
    const sea =
      '<defs><linearGradient id="rb-sea" x2="0" y2="1"><stop stop-color="#67e9d1" stop-opacity=".45"/><stop offset="1" stop-color="#67e9d1" stop-opacity="0"/></linearGradient></defs>'
    const hull = path('M' + first + ' 114L' + points.join(' ') + 'L' + last + ' 114Z', 'url(#rb-sea)')
    const floating = path(
      'M' + positions(true).join(' ') + 'L' + points.slice().reverse().join(' ') + 'Z',
      '#ffc47a99'
    )
    const color = '#80ecd3'
    const focus = row.day
    const curve =
      '<path d="M' +
      points.join(' ') +
      '" fill="none" stroke="' +
      color +
      '" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>'
    const flag =
      '<g class="rb-flags">' +
      rows
        .filter((r) => r.events.length)
        .map((r) => rect(x(r.day) - 3, 120, 6, 6, '#ffaeae'))
        .join('') +
      '</g>'
    const highlight =
      '<g class="rb-guide">' +
      rect((week.number - 1) * 70, 0, 70, 116, '#d5e7ff0c') +
      rect(x(focus) - 1, 0, 2, 116, '#fff8e3a8') +
      rect(x(focus) - 5, y(row.balance) - 4, 10, 8, '#fff7d4') +
      '</g>'
    const plot = svg(
      '1000 128',
      sea + guide + hull + floating + curve + flag + highlight,
      'preserveAspectRatio="none"'
    )
    const selection =
      '<div class="rb-readout"><time>' +
      stamp(focus) +
      '</time><span>余额 <b>' +
      money(row.balance) +
      '</b></span><span>待结 <b>' +
      money(row.due) +
      '</b></span></div>'
    const keys = weeks
      .map((w) => {
        const active = w.number === week.number
        const disabled = !w.rows.length
        const d = w.rows.find((r) => r.events.length) || w.rows[0]
        const name =
          '第 ' + w.number + ' 周' + (disabled ? '，无记录' : '，出勤 ' + w.n + ' 天，' + w.jobs.length + ' 班')
        const bars = repeat(7, (j) => {
          const day = (w.number - 1) * 7 + j + 1
          const r = w.rows.find((v) => v.day === day)
          return '<i class="' + (!r ? 'rb-void' : r.worked ? 'rb-on' : 'rb-off') + '"></i>'
        })
        return (
          '<button type="button" ' +
          (disabled ? 'disabled' : go(100, d.day, 'week')) +
          ' aria-pressed="' +
          active +
          '" aria-label="' +
          name +
          '" title="' +
          name +
          '">' +
          '<b>' +
          pad(w.number) +
          '</b><span>' +
          bars +
          '</span></button>'
        )
      })
      .join('')
    const labels =
      '<div class="rb-horizon"><span>第 1 天</span><span>25</span><span>50</span><span>75</span><span>100 天</span></div>'
    const left = rows[0].day
    const readings = rows.map((r) => [r.balance, r.due, y(r.balance)])
    const scrub =
      rows.length === 1
        ? ''
        : '<input class="rb-scrub" type="range" aria-label="滑动回看每日余额和待结款" aria-valuetext="' +
          readout(row.day, row.balance, row.due) +
          '" min="' +
          left +
          '" max="' +
          today +
          '" value="' +
          row.day +
          '" data-readings="' +
          JSON.stringify(readings) +
          '" style="--rb-from:' +
          (left - 1) +
          '%;--rb-size:' +
          rows.length +
          '%"><button type="button" hidden tabindex="-1" class="rb-seek">跳到这天</button>'
    const legend =
      '<div class="rb-index"><span>选周</span><span>出勤</span><span>未出勤</span><span>记事</span></div>'
    return (
      selection +
      '<div class="rb-trace">' +
      plot +
      scrub +
      '</div>' +
      labels +
      legend +
      '<div role="group" aria-label="逐周出勤" class="rb-weeks">' +
      keys +
      '</div>'
    )
  }

  const readout = (day: number, balance: number, due: number) =>
    '第 ' + day + ' 天，余额 ' + money(balance) + '，待结 ' + money(due)
  if (typeof document !== 'undefined') {
    document.addEventListener('input', (event) => {
      const slider = event.target
      if (!(slider instanceof HTMLInputElement) || !slider.matches('.rb-scrub')) return
      const trace = slider.closest('.rb-trace')
      const day = +slider.value
      if (!trace?.previousElementSibling || !slider.dataset.readings) return
      const readings: unknown = JSON.parse(slider.dataset.readings)
      const i = day - Number(slider.min)
      if (!isReadings(readings) || !readings[i]) return
      const [balance, due, height] = readings[i]
      const guide = trace.querySelector('.rb-guide')
      if (!guide) return
      const [week, bar, marker] = guide.children
      week.setAttribute('x', String(Math.floor((day - 1) / 7) * 70))
      bar.setAttribute('x', String(day * 10 - 6))
      marker.setAttribute('x', String(day * 10 - 10))
      marker.setAttribute('y', String(height - 4))
      const [date, amount, wages] = trace.previousElementSibling.querySelectorAll('time,b')
      date.textContent = stamp(day)
      amount.textContent = money(balance)
      wages.textContent = money(due)
      slider.setAttribute('aria-valuetext', readout(day, balance, due))
    })
    document.addEventListener('change', (event) => {
      const slider = event.target
      if (!(slider instanceof HTMLInputElement) || !slider.matches('.rb-scrub')) return
      const button = slider.nextElementSibling
      if (!(button instanceof HTMLButtonElement)) return
      button.dataset.go = 'ribbon:100:' + slider.value
      button.click()
      document.querySelector<HTMLInputElement>('.rb-scrub')?.focus({ preventScroll: true })
    })
  }

  function weekPage({ week, row, today, first }: Season) {
    const title =
      '<div class="rb-weekline"><strong>第 ' +
      week.number +
      ' 周</strong><span>出勤 ' +
      week.n +
      ' / ' +
      week.rows.length +
      ' 天</span><span>' +
      week.jobs.length +
      ' 班</span>' +
      '<b class="' +
      ink(sum(week.rows, 'net')) +
      '">' +
      signed(sum(week.rows, 'net')) +
      '</b></div>'
    const jobs = [...new Set(week.jobs.map((j) => j.label))]
    const work = jobs.length ? jobs.map(htmlText).join('　') : week.n ? '旧工种未记名' : '这几天没有出勤记录'
    const days = repeat(7, (i) => {
      const d = (week.number - 1) * 7 + i + 1
      if (d < first || d > today) return '<i aria-hidden="true"></i>'
      const r = week.rows.find((v) => v.day === d)
      if (!r) return '<i aria-hidden="true"></i>'
      const hint =
        date(d).md +
        '，' +
        (r.worked ? '已出勤' : '未出勤') +
        (r.events.length ? '，' + r.events.map((e) => e.title).join('、') : '')
      const signal = r.events.length ? '<em></em>' : ''
      return (
        '<button type="button" ' +
        go(100, d) +
        ' aria-label="' +
        htmlText(hint) +
        '" aria-pressed="' +
        (d === row.day) +
        '" class="' +
        (r.worked ? 'rb-atwork' : '') +
        '">' +
        '<span>' +
        date(d).week +
        '</span><b>' +
        date(d).md.slice(3, 5) +
        '</b>' +
        signal +
        '</button>'
      )
    })
    const roles = row.jobs
      .map((j) => {
        const status = !j.slip
          ? ''
          : 'due' in j.slip
            ? stamp(Math.floor(at(j.slip) / D) + 1) + ' 待结'
            : dayAt(at(j.slip)) === row.day
              ? '当日到账'
              : stamp(dayAt(at(j.slip))) + ' 到账'
        return (
          '<div class="rb-shift"><span>' +
          htmlText(j.label) +
          '</span><b>' +
          money(j.gross * 100) +
          '</b><span>' +
          status +
          '</span></div>'
        )
      })
      .join('')
    const news = row.events
      .map(
        (e) =>
          '<details><summary><time>' +
          time(e.at, row.day) +
          '</time> ' +
          htmlText(e.title) +
          '</summary><div>' +
          htmlText(e.text) +
          '</div></details>'
      )
      .join('')
    return (
      '<div class="rb-weekpage">' +
      title +
      '<div class="rb-roles">' +
      work +
      '</div><div class="rb-weekdays" role="group" aria-label="选择日期">' +
      days +
      '</div>' +
      (roles || news ? '<div class="rb-extra rb-unroll">' + roles + news + '</div>' : '') +
      '</div>'
    )
  }
  function rewind(s: State, data: Journal) {
    const account = winter(s, data)
    const { rows, longest } = account
    const jobs = new Set(rows.flatMap((r) => r.jobs.map((j) => j.label)))
    const tally =
      '<div class="rb-tally"><span>出勤 <b>' +
      rows.filter((r) => r.worked).length +
      '</b> 天</span><span>工种 <b>' +
      jobs.size +
      '</b> 种</span><span>最长间歇 <b>' +
      longest +
      '</b> 天</span></div>'
    const flow =
      '<div class="rb-scale"><span>进账 <b>' +
      money(sum(rows, 'income')) +
      '</b></span><span>支出 <b>' +
      money(sum(rows, 'expense')) +
      '</b></span></div>'
    return (
      '<div class="rb-graph rb-winter"><div class="rb-counts">' +
      flow +
      tally +
      '</div>' +
      trace(account) +
      weekPage(account) +
      '</div>'
    )
  }

  function settlement(s: State) {
    const pending = s.l.pending.slice().sort((a, b) => a.due - b.due)
    const head =
      '<span class="rb-checksum">当前待结 <strong>' + money(sum(pending, 'amount')) + '</strong></span>'
    if (!pending.length) return '<div class="rb-await rb-clear">' + head + '<span>没有未结工钱</span></div>'
    const next = pending[0]
    const remaining = Math.max(0, next.due - s.t)
    const tick = '<span>下一笔还要 ' + duration(remaining) + '</span>'
    const details = pending
      .map(
        (e) =>
          '<div><time>' +
          when(e.due) +
          '</time><span>' +
          htmlText(e.label) +
          '</span><b>' +
          money(e.amount) +
          '</b></div>'
      )
      .join('')
    return '<details class="rb-await"><summary>' + head + tick + '<i></i></summary>' + details + '</details>'
  }

  function navigator({ row, prior, first, left, today, days }: Journal) {
    const d = row.day
    const arrow = (step: number) =>
      '<button type="button" ' +
      go(days, Math.max(left, Math.min(today, d + step))) +
      ' aria-label="' +
      (step < 0 ? '前一天' : '后一天') +
      '"' +
      (d + step > today || d + step < left ? ' disabled' : '') +
      '>' +
      svg(
        '16 16',
        '<path d="' +
          (step < 0 ? 'M11 2L5 8L11 14' : 'M5 2L11 8L5 14') +
          '" fill="none" stroke="currentColor" stroke-width="2.25"/>'
      ) +
      '</button>'
    return (
      '<div class="rb-nav"><div>' +
      arrow(-1) +
      '<strong aria-live="polite">' +
      date(d).md +
      ' <span>' +
      date(d).week +
      '</span></strong>' +
      arrow(1) +
      '</div>' +
      '<div><span>当日净额 <b class="' +
      ink(row.net) +
      '">' +
      signed(row.net) +
      '</b></span>' +
      (d > first ? '<span>比前日 ' + signed(row.net - prior) + '</span>' : '') +
      '</div></div>'
    )
  }

  function receipt(row: Row) {
    const list = row.entries
      .map(
        (e) =>
          '<div><time>' +
          time(e.at, row.day) +
          '</time><span>' +
          htmlText(e.label) +
          '</span><b class="' +
          ink(e.amount) +
          '">' +
          signed(e.amount) +
          '</b></div>'
      )
      .join('')
    const empty = '<div class="rb-nothing">这一天没有收支。</div>'
    return (
      '<div class="rb-paper rb-unroll"><div class="rb-receipt-title"><strong>收支底单</strong><span>第 ' +
      row.day +
      ' 天 · ' +
      row.entries.length +
      ' 笔</span></div>' +
      '<div class="rb-entries">' +
      (list || empty) +
      '</div><div class="rb-sums"><span>进账 ' +
      money(row.income) +
      '</span><span>支出 ' +
      money(row.expense) +
      '</span></div>' +
      '<div class="rb-barcode" aria-hidden="true"></div></div>'
    )
  }

  function timeline({ row, priorWork }: Journal) {
    const start = midnight(row.day)
    const track = row.trail
      .map((a) => rect((a.start - start) / 60, 0, (a.end - a.start) / 60, 18, kinds[a.kind][1]))
      .join('')
    const ticks = repeat(25, (i) => rect(i * 60, 0, 1.5, i % 6 ? 4 : 18, '#20314a'))
    const scale = svg('1440 18', track + ticks, 'preserveAspectRatio="none"')
    const hours = '<div class="rb-hours">' + repeat(5, (i) => '<span>' + pad(i * 6) + '</span>') + '</div>'
    const totals = Object.entries(kinds)
      .map(([key, [title, c]]) => {
        const elapsed = row.trail.reduce((total, a) => total + (a.kind === key ? a.end - a.start : 0), 0)
        return elapsed ? '<span style="--rb-tone:' + c + '">' + title + ' ' + duration(elapsed) + '</span>' : ''
      })
      .join('')
    const place = (n: number) => htmlText(zones[n]?.[0] || '')
    const entries = row.trail
      .map((a) => {
        const route = place(a.from) + (a.from === a.to ? '' : ' → ' + place(a.to))
        const label = htmlText(a.label || kinds[a.kind][0])
        return (
          '<li style="--rb-tone:' +
          kinds[a.kind][1] +
          '"><time>' +
          time(a.start, row.day) +
          '–' +
          time(a.end, row.day) +
          '</time><div><b>' +
          (a.continued ? '接上日 · ' : '') +
          label +
          (a.extends ? ' · 跨夜' : '') +
          '</b><span>' +
          route +
          '</span></div></li>'
        )
      })
      .join('')
    const empty =
      '<div class="rb-silence">' +
      svg(
        '64 25',
        path(
          'M0 21H64V22H0ZM9 20V12H15V20ZM17 20V7H25V20ZM27 20V15H35V20ZM45 20V4H47V20ZM42 4V2H50V4Z',
          '#648096'
        ) +
          rect(19, 10, 2, 2, '#ffc974') +
          rect(44, 4, 4, 2, '#ffa956')
      ) +
      '这一天还没有留下行程。</div>'
    const diff = row.work - (priorWork ?? 0)
    const workChange =
      priorWork === null || !row.trail.length
        ? ''
        : '<span>出工' +
          (diff ? '比前日' + (diff > 0 ? '多' : '少') + duration(Math.abs(diff)) : '与前日相同') +
          '</span>'
    return (
      '<div class="rb-route rb-unroll"><div class="rb-title">一天的去向' +
      workChange +
      '</div><div class="rb-clock">' +
      scale +
      hours +
      '</div><div class="rb-kinds">' +
      totals +
      '</div>' +
      (entries ? '<ol>' + entries + '</ol>' : empty) +
      '</div>'
    )
  }

  function view(s: State, days: number | string = 7, selectedDay: number | string = todayAt(s)) {
    const data = journal(s, [30, 100].includes(+days) ? +days : 7, selectedDay)
    return (
      '<div class="rb-strip">' +
      header(data) +
      (data.days === 100 ? rewind(s, data) : graph(data)) +
      settlement(s) +
      navigator(data) +
      '<div class="rb-record">' +
      receipt(data.row) +
      timeline(data) +
      '</div></div>'
    )
  }
  return Object.freeze({ view })
}
