import { D, day, clock, date as dateAt, when, holidays } from './calendar.ts'
import { zones } from './zones.ts'
import { htmlText } from './markup.ts'
import { Shangnanze } from './city.ts'
import { element } from './room-elements.ts'
import type { WorldState as State, WorldEvent } from './state'
import type { World } from './world'
import type { SimulationServices } from './services'
import type { AvenueApi } from './avenue'
type Ui = {
  row: (id: string, title: string, detail?: string, amount?: string, icon?: string, cls?: string) => string
  act: (id: string, title: string, cls?: string, attrs?: string) => string
  heroPhoto(): string
  note: (text: string) => string
  line: (key: string, value: string) => string
  label: (name: string) => string
  cash: (n: number) => string
  money: (n: number) => string
  fee: (n: number) => string
  timeLeft: (n: number) => string
  ribbonLink: () => string
  supplyLink(): string
  incidents(): string
  town: {
    contacts(z: number, filter: string, wrap: (section: string) => string): string
    reply(id: number, cmd: string): string
    person(id: number): string
  }
}
type Services = Pick<
  SimulationServices,
  | 'Faces'
  | 'Study'
  | 'Exposure'
  | 'Frost'
  | 'Garage'
  | 'Rhinitis'
  | 'Solvency'
  | 'Winter'
  | 'Purse'
  | 'Stalls'
  | 'Market'
  | 'Supply'
  | 'Library'
> & { W: Pick<World, 'pressures' | 'digital' | 'bills'>; Icon(key: string): string; Avenue: AvenueApi }
type Person = NonNullable<ReturnType<Services['Faces']['identity']>>
const holiday: Readonly<Record<number, string>> = holidays
export function createFolio(services: Services) {
  const books = {
    history: '享平的随车日记',
    contacts: '街坊名簿',
    person: '',
    reply: '后来',
    shelf: '西山图书馆',
    pages: '随车本',
    leaf: '冬日文库',
    supply: '进货簿',
    market: '街区工价',
    issues: '街头消息',
    receipts: '收支凭证',
  }
  const known = (k: string): k is keyof typeof books => Object.hasOwn(books, k)
  const handles = (k: unknown) => typeof k === 'string' && known(k.split(':')[0])
  const number = (n: number) => String(n).padStart(2, '0')
  const dayOf = (t: number) => Math.floor(t / D) + 1
  const stamp = (n: number, caption: string) =>
    '<span class="fo-stamp"><small>' + caption + '</small><b>' + number(n) + '</b></span>'
  const search = (name: string, title: string) =>
    '<div class="fo-search"><input type="search" aria-label="' +
    title +
    '" placeholder="' +
    title +
    '" autocomplete="off" data-fo-query="' +
    name +
    '"><output aria-live="polite"></output></div>'
  const clear = (v: string | null) =>
    String(v)
      .replace(/[\s¥,，]/g, '')
      .toLowerCase()
  const contactResult = (q: string, p: Person) => {
    const zone = zones[p.zone][0],
      place = Shangnanze.streets[p.zone][p.site]
    if (!clear(p.name + p.role + zone + place).includes(q)) return ''
    return (
      '<button data-go="nav:person:' +
      p.id +
      '" class="row nameplate"><span><b>' +
      (p.name ? p.name + ' · ' : '') +
      p.role +
      '</b><small>' +
      zone +
      ' · ' +
      place +
      '</small></span>' +
      services.Icon('arrow') +
      '</button>'
    )
  }
  let directory: Person[] = []
  function filter(input: HTMLInputElement) {
    const name = input.dataset.foQuery,
      q = clear(input.value),
      root = input.closest('.folio')
    const out = input.nextElementSibling
    if (!root || !name || !out) return
    let count = 0
    if (name === 'contacts') {
      const results = element(root, '.fo-results')
      const links = element(root, '.fo-contacts')
      links.hidden = !!q
      results.hidden = !q
      results.innerHTML = q ? directory.map((p) => contactResult(q, p)).join('') : ''
      count = results.childElementCount
    } else if (name === 'history') {
      for (const group of root.querySelectorAll<HTMLDetailsElement>('.fo-day')) {
        if (q && !group.hasAttribute('data-saved')) group.dataset.saved = String(group.open)
        let matches = 0
        const date = clear(element(group, 'summary b.fo-date').textContent)
        for (const item of group.querySelectorAll('article')) {
          item.hidden = !!q && !date.includes(q) && !clear(item.textContent).includes(q)
          if (!item.hidden) matches++
        }
        group.hidden = !matches
        if (q) group.open = !!matches
        else if (group.hasAttribute('data-saved')) {
          group.open = group.dataset.saved === 'true'
          delete group.dataset.saved
        }
        element(group, 'em').textContent = matches + ' 则'
        count += matches
      }
    } else {
      const type = root.querySelector<HTMLSelectElement>('.fo-tools select')?.value || ''
      for (const item of root.querySelectorAll<HTMLElement>('.fo-entry')) {
        item.hidden = !!(type && item.dataset.side !== type) || !!(q && !clear(item.textContent).includes(q))
        if (!item.hidden) count++
      }
      if (type && !q) {
        out.textContent = count + ' 笔'
        return
      }
    }
    out.textContent = q
      ? count
        ? count + ' ' + { history: '则', contacts: '人', receipts: '笔' }[name]
        : '无结果'
      : ''
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('input', (e) => {
      if (e.target instanceof HTMLInputElement && e.target.matches('.folio [data-fo-query]')) filter(e.target)
    })
    document.addEventListener('change', (e) => {
      if (e.target instanceof HTMLSelectElement && e.target.matches('.folio .fo-tools select')) {
        const input = e.target.closest('.fo-tools')?.querySelector('input')
        if (input) filter(input)
      }
    })
  }
  function history(s: State, ui: Ui) {
    const days = new Map<number, WorldEvent[]>()
    for (const r of s.history.slice().reverse()) {
      const n = dayOf(r.at)
      const page = days.get(n)
      if (page) page.push(r)
      else days.set(n, [r])
    }
    const current = day(s),
      count = Object.keys(s.pages || {}).length
    const slips = (s.studyNotes || []).filter((n) => n.stage !== 'bound' || services.Study.local(n.id)).length
    const links =
      ui.row('nav:ribbon', '行车纸带', '逐日收支', '', 'list') +
      ui.row(
        'nav:pages',
        '随车本',
        '馆藏 ' + count + ' 篇' + (slips ? ' · 夹页 ' + slips + ' 张' : ''),
        '',
        'list'
      ) +
      (s.mode === 'city'
        ? ui.row(
            'nav:issues',
            '街头消息',
            services.W.pressures(s).length ? '生效 ' + services.W.pressures(s).length + ' 条' : '今日街头',
            '',
            'warn'
          ) +
          ui.row(
            'nav:contacts:' + s.loc + ':zone',
            '街坊名簿',
            '已见 ' + services.Faces.all.filter((p) => s.faces?.[p.id]?.length).length + ' 人',
            '',
            'pin'
          ) +
          ui.row('nav:jobs', '全城招工纸', '岗位与报到', '', 'factory') +
          services.Winter.link(s, ui)
        : '')
    const feeling =
      s.rhinitis && s.rhinitis.burden >= 33 && services.Frost.sensation(s) < 3
        ? services.Rhinitis.symptom(s.rhinitis)
        : services.Exposure.status(s)
    const card = ui.act(
      'nav:vitals',
      ui.heroPhoto() +
        '<span><b>享平 · ' +
        clock(s.t) +
        '<em>身体观察</em></b><small>' +
        feeling +
        '</small></span>',
      'mood',
      'aria-label="身体观察，' + feeling + '"'
    )
    const entries = Array.from(days, ([n, items]) => {
      const date = dateAt(items[0].at)
      return (
        '<details class="fo-day"' +
        (n === current ? ' open' : '') +
        '><summary>' +
        stamp(n, '冬日') +
        '<span><b class="fo-date">' +
        date.md +
        '　' +
        date.week +
        '</b><small>' +
        htmlText(holiday[n] || items[0].title) +
        '</small></span><em>' +
        items.length +
        ' 则</em></summary>' +
        items
          .map(
            (r) =>
              '<article><time>' +
              clock(r.at) +
              '</time><div><b>' +
              htmlText(r.title) +
              '</b>' +
              ui.note(htmlText(r.text)) +
              '</div></article>'
          )
          .join('') +
        '</details>'
      )
    }).join('')
    return (
      '<div class="fo-holder">' +
      card +
      '</div><div class="fo-tabs">' +
      links +
      '</div>' +
      search('history', '搜日期、标题或日记') +
      '<div class="fo-write">' +
      entries +
      '</div>'
    )
  }
  function contacts(s: State, z: number, filter: string, ui: Ui) {
    directory = services.Faces.all.map((p) => services.Faces.identity(s, p.id)).filter((p) => p !== null)
    const wrap = (section: string) =>
      '<details class="fo-zones"><summary>' +
      stamp(z + 1, '街区') +
      '<b>' +
      zones[z][0] +
      '</b><em>换区</em></summary>' +
      section +
      '</details>'
    return (
      search('contacts', '查职业、地点或见过的人') +
      '<div class="fo-results" hidden></div><div class="fo-contacts">' +
      ui.town.contacts(z, filter, wrap) +
      '</div>'
    )
  }
  function scene(s: State, id: number, cmd: string | null, ui: Ui) {
    const p = services.Faces.all[id],
      person = cmd === 'pass' && p.kind === 'long' ? services.Faces.all[p.relay.to] : p
    const photo =
      '<i class="likeness fo-scene" aria-hidden="true" style="' +
      services.Avenue.snapshot(person.zone, person.site) +
      '"></i>'
    const result = cmd ? ui.town.reply(id, cmd) : ui.town.person(id)
    const face = services.Faces.identity(s, person.id)
    if (person.kind === 'long' || (!cmd && !face?.met && !face?.present)) return result
    return cmd ? photo + result : result.replace('<div class="portrait">', '<div class="portrait">' + photo)
  }
  function receipt(s: State, ui: Ui) {
    const { cash, money, line, row, ribbonLink, timeLeft, label } = ui
    const head =
      '<div class="receipt">' +
      line('上南泽市', s.hero || '享平') +
      line('可用余额', cash(s.l.cash)) +
      line('待结算', cash(services.W.bills(s))) +
      line('周转欠款', cash(s.l.debt)) +
      (services.Garage.debt(s) ? line('车款余欠', cash(services.Garage.debt(s))) : '') +
      line('出工 ' + s.workDays.length + ' 天', timeLeft(s.workMinutes)) +
      line('空驶', timeLeft(s.travelMinutes)) +
      '</div>'
    const links =
      (s.mode === 'city'
        ? row(
            'nav:wallet',
            '钱包',
            '现金 ' + cash(services.Purse.notes(s)) + ' · 电子 ' + cash(services.W.digital(s)),
            '',
            'wallet'
          )
        : '') +
      services.Solvency.link(s, ui) +
      ribbonLink()
    const pending = s.l.pending.length
      ? label('未入账') +
        s.l.pending.map((r) => line(htmlText(r.label) + ' · ' + when(r.due), cash(r.amount))).join('')
      : ''
    const tools =
      '<div class="fo-tools">' +
      search('receipts', '日期、摘要、金额') +
      '<select aria-label="收支类型"><option value="">全部</option><option value="in">进账</option><option value="out">支出</option><option value="zero">零元</option></select></div>'
    const carry = s.l.entries.filter((e) => e.id === 'savings' || e.id === 'carry')
    const opening = carry.length ? line('期初存款', cash(carry.reduce((n, e) => n + e.amount, 0))) : ''
    const tape = s.l.entries
      .slice()
      .reverse()
      .filter((e) => !carry.includes(e))
      .map(
        (r) =>
          '<div class="line fo-entry" data-side="' +
          (r.amount > 0 ? 'in' : r.amount < 0 ? 'out' : 'zero') +
          '"><span>' +
          htmlText(r.label) +
          '<small>' +
          when(r.at) +
          '</small></span><b>' +
          money(r.amount) +
          '</b></div>'
      )
      .join('')
    return (
      '<div class="fo-slip">' +
      dateline(s) +
      head +
      opening +
      links +
      pending +
      label('随车票夹') +
      tools +
      tape +
      '</div>'
    )
  }
  const dateline = (s: State) =>
    '<div class="fo-now"><b>' + zones[s.loc][0] + '</b><time>' + when(s.t) + '</time></div>'
  function bulletin(s: State, ui: Ui) {
    const row = (go: string, name: string, detail = '', amount = '') =>
      ui.act(
        go,
        '<span><b>' + name + '</b><small>' + detail + '</small></span><strong>' + amount + '</strong>',
        'row fo-quote'
      )
    return (
      dateline(s) +
      services.Stalls.link(s, ui) +
      ui.supplyLink() +
      '<div class="fo-board">' +
      services.Market.bulletin(s, { ...ui, row }) +
      '</div>'
    )
  }
  function issues(s: State, ui: Ui) {
    const content = ui.incidents()
    const empty = !content.includes('<article>') && !content.includes('class="line"')
    return (
      dateline(s) +
      (empty
        ? '<div class="fo-calm"><i aria-hidden="true"></i><b>布告栏还空着。</b><small>今天暂无需要处理的街头消息。</small></div>'
        : '') +
      content
    )
  }
  function page(s: State, key: string, a: string, b: string, ui: Ui) {
    switch (key) {
      case 'history':
        return history(s, ui)
      case 'contacts':
        return contacts(s, +a, b, ui)
      case 'person':
        return scene(s, +a, null, ui)
      case 'reply':
        return scene(s, +a, b, ui)
      case 'pages':
        return s.mode === 'city'
          ? ui.row('nav:hub:8:4', '西山图书馆', '二楼 · 公共自习区　五楼 · 地方志阅览室', '', 'pin')
          : ''
      case 'leaf':
        return services.Library.page(s, a, ui)
      case 'supply':
        return '<div class="fo-waybill"><time>' + when(s.t) + '</time>' + services.Supply.view(s, ui) + '</div>'
      case 'market':
        return bulletin(s, ui)
      case 'issues':
        return issues(s, ui)
      case 'receipts':
        return receipt(s, ui)
      default:
        return ''
    }
  }
  function view(s: State, key: string, a: string, b: string, ui: Ui) {
    if (!known(key)) return ['', '']
    const face = key === 'person' && services.Faces.identity(s, a)
    return [face ? face.name || '街坊' : books[key], page(s, key, a, b, ui)]
  }
  return { view, handles }
}
