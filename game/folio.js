;(() => {
  'use strict'
  if (!globalThis.htmlText) require('./plain-text.js')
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
  const handles = (k) => typeof k === 'string' && Object.hasOwn(books, k.split(':')[0])
  const number = (n) => String(n).padStart(2, '0')
  const dayOf = (t) => Math.floor(t / W.D) + 1
  const stamp = (n, caption) =>
    '<span class="fo-stamp"><small>' + caption + '</small><b>' + number(n) + '</b></span>'
  const search = (name, title) =>
    '<div class="fo-search"><input type="search" aria-label="' +
    title +
    '" placeholder="' +
    title +
    '" autocomplete="off" data-fo-query="' +
    name +
    '"><output aria-live="polite"></output></div>'
  const clear = (v) =>
    String(v)
      .replace(/[\s¥,，]/g, '')
      .toLowerCase()
  const contactResult = (q, p) => {
    const zone = W.zones[p.zone][0],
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
      Icon('arrow') +
      '</button>'
    )
  }
  let directory = []
  function filter(input) {
    const name = input.dataset.foQuery,
      q = clear(input.value),
      root = input.closest('.folio')
    const out = input.nextElementSibling
    let count = 0
    if (name === 'contacts') {
      const results = root.querySelector('.fo-results')
      const links = root.querySelector('.fo-contacts')
      links.hidden = !!q
      results.hidden = !q
      results.innerHTML = q ? directory.map((p) => contactResult(q, p)).join('') : ''
      count = results.childElementCount
    } else if (name === 'history') {
      for (const group of root.querySelectorAll('.fo-day')) {
        if (q && !group.hasAttribute('data-saved')) group.dataset.saved = String(group.open)
        let matches = 0
        const date = clear(group.querySelector('summary b.fo-date').textContent)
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
        group.querySelector('em').textContent = matches + ' 则'
        count += matches
      }
    } else {
      const type = root.querySelector('.fo-tools select')?.value || ''
      for (const item of root.querySelectorAll('.fo-entry')) {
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
      if (e.target.matches('.folio [data-fo-query]')) filter(e.target)
    })
    document.addEventListener('change', (e) => {
      if (e.target.matches('.folio .fo-tools select'))
        filter(e.target.closest('.fo-tools').querySelector('input'))
    })
  }
  function history(s, ui) {
    const days = new Map()
    for (const r of s.history.slice().reverse()) {
      const n = dayOf(r.at)
      if (!days.has(n)) days.set(n, [])
      days.get(n).push(r)
    }
    const current = W.day(s),
      count = Object.keys(s.pages || {}).length
    const slips = (s.studyNotes || []).filter((n) => n.stage !== 'bound' || Study.local(n.id)).length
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
            W.pressures(s).length ? '生效 ' + W.pressures(s).length + ' 条' : '今日街头',
            '',
            'warn'
          ) +
          ui.row(
            'nav:contacts:' + s.loc + ':zone',
            '街坊名簿',
            '已见 ' + Faces.all.filter((p) => s.faces?.[p.id]?.length).length + ' 人',
            '',
            'pin'
          ) +
          ui.row('nav:jobs', '全城招工纸', '岗位与报到', '', 'factory') +
          Winter.link(s, ui)
        : '')
    const feeling =
      s.rhinitis?.burden >= 33 && Frost.sensation(s) < 3 ? Rhinitis.symptom(s.rhinitis) : Exposure.status(s)
    const card = ui.act(
      'nav:vitals',
      ui.heroPhoto() +
        '<span><b>享平 · ' +
        W.clock(s.t) +
        '<em>身体观察</em></b><small>' +
        feeling +
        '</small></span>',
      'mood',
      'aria-label="身体观察，' + feeling + '"'
    )
    const entries = Array.from(days, ([n, items]) => {
      const date = W.date(items[0].at)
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
        htmlText(W.holidays[n] || items[0].title) +
        '</small></span><em>' +
        items.length +
        ' 则</em></summary>' +
        items
          .map(
            (r) =>
              '<article><time>' +
              W.clock(r.at) +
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
  function contacts(s, z, filter, ui) {
    directory = Faces.all.map((p) => Faces.identity(s, p.id))
    const wrap = (section) =>
      '<details class="fo-zones"><summary>' +
      stamp(z + 1, '街区') +
      '<b>' +
      W.zones[z][0] +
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
  function scene(s, id, cmd, ui) {
    const p = Faces.all[id],
      person = cmd === 'pass' ? Faces.all[p.relay.to] : p
    const photo =
      '<i class="likeness fo-scene" aria-hidden="true" style="' +
      Avenue.snapshot(person.zone, person.site) +
      '"></i>'
    const result = cmd ? ui.town.reply(id, cmd) : ui.town.person(id)
    const face = Faces.identity(s, person.id)
    if (person.kind === 'long' || (!cmd && !face.met && !face.present)) return result
    return cmd ? photo + result : result.replace('<div class="portrait">', '<div class="portrait">' + photo)
  }
  function receipt(s, ui) {
    const { cash, money, line, row, ribbonLink, timeLeft, label } = ui
    const head =
      '<div class="receipt">' +
      line('上南泽市', s.hero || '享平') +
      line('可用余额', cash(s.l.cash)) +
      line('待结算', cash(W.bills(s))) +
      line('周转欠款', cash(s.l.debt)) +
      (Garage.debt(s) ? line('车款余欠', cash(Garage.debt(s))) : '') +
      line('出工 ' + s.workDays.length + ' 天', timeLeft(s.workMinutes)) +
      line('空驶', timeLeft(s.travelMinutes)) +
      '</div>'
    const links =
      (s.mode === 'city'
        ? row(
            'nav:wallet',
            '钱包',
            '现金 ' + cash(Purse.notes(s)) + ' · 电子 ' + cash(W.digital(s)),
            '',
            'wallet'
          )
        : '') +
      Solvency.link(s, ui) +
      ribbonLink()
    const pending = s.l.pending.length
      ? label('未入账') +
        s.l.pending.map((r) => line(htmlText(r.label) + ' · ' + W.when(r.due), cash(r.amount))).join('')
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
          W.when(r.at) +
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
  const dateline = (s) =>
    '<div class="fo-now"><b>' + W.zones[s.loc][0] + '</b><time>' + W.when(s.t) + '</time></div>'
  function bulletin(s, ui) {
    const row = (go, name, detail, amount) =>
      ui.act(
        go,
        '<span><b>' + name + '</b><small>' + detail + '</small></span><strong>' + amount + '</strong>',
        'row fo-quote'
      )
    return (
      dateline(s) +
      Stalls.link(s, ui) +
      ui.supplyLink() +
      '<div class="fo-board">' +
      Market.bulletin(s, { ...ui, row }) +
      '</div>'
    )
  }
  function issues(s, ui) {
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
  function page(s, key, a, b, ui) {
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
        return Library.page(s, a, ui)
      case 'supply':
        return '<div class="fo-waybill"><time>' + W.when(s.t) + '</time>' + Supply.view(s, ui) + '</div>'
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
  function view(s, key, a, b, ui) {
    const face = key === 'person' && Faces.identity(s, a)
    return [face ? face.name || '街坊' : books[key], page(s, key, a, b, ui)]
  }
  globalThis.Folio = { view, handles }
})()
