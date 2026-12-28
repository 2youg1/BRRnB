;(() => {
  'use strict'
  if (!globalThis.htmlText) require('./plain-text.js')
  const providers = ['c', 'm']
  const party = (k) => providers.includes(k)
  const member = (v) =>
    v !== null && typeof v === 'object' && !Array.isArray(v) && Object.getPrototypeOf(v) === Object.prototype
  const rows = (s, k) => s.chats?.[k] || []
  const subject = (id) =>
    typeof id === 'string' &&
    (id === '' || id === 'nose' || (/^[bfdnsv]\d{2,3}$/.test(id) && !!Provisions.item(id)))
  const unsafe =
    /[<>\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}]|(?:https?|javascript|vbscript|file|blob|data|mailto|tel|intent|about|ftp)\s*:|(?:\/|\\){2}|(?:^|[^a-z0-9])[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}(?:\b|\/)/iu
  const plain = (v, n) =>
    typeof v === 'string' && v.length <= n && !!v.trim() && !unsafe.test(v.normalize('NFKC'))
  const clean = (b) =>
    member(b) &&
    Object.hasOwn(b, 'text') &&
    Object.keys(b).every((k) => k === 'id' || k === 'text') &&
    (!Object.hasOwn(b, 'id') || subject(b.id)) &&
    plain(b.text, 320)
  const blocked = '只收文字，别带网址、标签或控制字符。'
  const busy = (s) =>
    s.journey
      ? '先到站、停好车再发消息。'
      : s.bench || s.shift
        ? '还在当班，交班后再问。'
        : s.cooking
          ? '先照看锅里的饭。'
          : s.vendor?.shift
            ? '收摊后再问。'
            : s.mode !== 'city' || s.prologue
              ? '等走到街上再发消息。'
              : ''
  const reply = (s, k, b) => Answers.answer(s, k, b.id || '', b.text.trim(), rows(s, k))
  function preview(s, k, b) {
    if (!party(k) || !clean(b)) return { reason: blocked }
    if (busy(s)) return { reason: busy(s) }
    const answer = reply(s, k, b)
    return AIAccount.quote(s, k, answer.chat)
  }
  function act(s, k, b, api) {
    api.assert(party(k) && s.mode === 'city', '还不能在这里提问。')
    api.assert(!busy(s), busy(s))
    api.assert(clean(b), blocked)
    const at = s.t
    const text = b.text.trim()
    const a = reply(s, k, b)
    api.assert(plain(a.text, 640) && subject(a.id) && typeof a.chat === 'boolean', '这条答复没能送达。')
    const charge = AIAccount.use(s, k, a.chat, api)
    if (s.mode !== 'end') {
      if (a.learn === 'nose') Rhinitis.learn(s)
      api.note(s, '问津 · ' + AIAccount.status(s, k).name, charge.reply)
    }
    const item = { at, end: s.t, question: text, answer: a.text, id: a.id, chat: a.chat }
    if (a.places) item.places = a.places
    const log = (s.chats ??= {})
    log[k] = rows(s, k).slice(-21).concat(item)
    return charge
  }
  function valid(s) {
    if (s.chats === undefined) return true
    if (!member(s.chats) || !Object.keys(s.chats).length) return false
    return Object.entries(s.chats).every(([k, list]) => {
      if (!party(k) || !s.aiAccount?.[k] || !Array.isArray(list) || !list.length || list.length > 22) return false
      for (const [i, p] of list.entries()) {
        if (
          !member(p) ||
          Object.keys(p).length !== (Object.hasOwn(p, 'places') ? 7 : 6) ||
          (Object.hasOwn(p, 'places') &&
            (p.id ||
              p.chat ||
              !Array.isArray(p.places) ||
              p.places.length < 1 ||
              p.places.length > 3 ||
              !p.places.every(Places.get))) ||
          !['at', 'end', 'question', 'answer', 'id', 'chat'].every((x) => Object.hasOwn(p, x))
        )
          return false
        if (
          !Number.isSafeInteger(p.at) ||
          !Number.isSafeInteger(p.end) ||
          p.at < 0 ||
          p.at > p.end ||
          p.end > s.t ||
          (i > 0 && p.at < list[i - 1].end)
        )
          return false
        if (!subject(p.id) || typeof p.chat !== 'boolean' || !plain(p.question, 320) || !plain(p.answer, 640))
          return false
      }
      return true
    })
  }

  const svg = (box, body, cls = '') =>
    '<svg viewBox="0 0 ' + box + '" class="' + cls + '" aria-hidden="true" fill="none">' + body + '</svg>'
  const stroke = (d) =>
    svg(
      '24 24',
      '<path d="' +
        d +
        '" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round"/>',
      'qd-line'
    )
  const enter = stroke('M5 12 12 5l7 7M12 19V5')
  const cross = stroke('M7 7l10 10M17 7 7 17')
  const sendAgain = stroke('M4 10h11a5 5 0 1 1 0 10h-2M9 5l-5 5 5 5')
  const caret = stroke('m9 6 6 6-6 6')
  const list = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('')
  const logo = (k) =>
    svg(
      '48 48',
      k === 'c'
        ? list(
            6,
            (i) =>
              '<path d="M24 24C-2 10 21 -7 24 9C25 14 24 20 24 24Z" transform="rotate(' +
              i * 60 +
              ' 24 24)" stroke="' +
              ['#ecfffd', '#bff9fc', '#8ee1ff', '#98adfc', '#bcbefa', '#fff'][i] +
              '" stroke-width="2.3"/>'
          ) + '<circle cx="24" cy="24" r="4" fill="#fbffff"/>'
        : '<path d="M5 33V19L14 9L23 21L31 9L42 19V33L31 40H16Z" fill="#ffb484"/><path d="M5 33 17 40V28L5 19M30 40L42 33V19L30 28Z" fill="#fa7a57"/><path d="M13 22 22 25 22 29 15 27ZM35 22 26 25 26 29 33 27Z" fill="#321d20"/><path d="M21 33H27" stroke="#502633" stroke-width="2"/>',
      'qd-seal'
    )
  function sphere(k) {
    const ribbons =
      k === 'c'
        ? list(
            13,
            (i) =>
              '<ellipse cx="80" cy="80" rx="62" ry="' +
              (14 + i * 1.2) +
              '" transform="rotate(' +
              i * 13.846 +
              ' 80 80)" stroke="' +
              ['#c1faf3', '#a3beff', '#e9f4fc'][i % 3] +
              '" stroke-width="1.5" opacity="' +
              (0.46 + i * 0.037) +
              '"/>'
          )
        : list(
            18,
            (i) =>
              '<g transform="rotate(' +
              i * 20 +
              ' 80 80)"><path d="M80 38l-2 -23h7l7 25Z" fill="' +
              ['#ffdaab', '#ffa785', '#f07860'][i % 3] +
              '"/><path d="M80 11V6" stroke="#fcb782" stroke-width="1.2"/></g>'
          )
    return svg(
      '160 160',
      '<circle cx="80" cy="80" r="74" stroke="currentColor" stroke-width=".7" stroke-dasharray="1 7"/><g class="qd-spin">' +
        ribbons +
        '</g><circle cx="80" cy="80" r="32" fill="' +
        (k === 'c' ? '#15243d' : '#401f28') +
        '" stroke="currentColor"/><g transform="translate(56 56)">' +
        logo(k).replace('<svg ', '<svg width="48" height="48" ') +
        '</g>',
      'qd-orbit'
    )
  }
  const traits = {
    c: ['慢慢说，我在。', '查一袋食材，也能把一段故事接着讲下去。'],
    m: ['问吧。还没下班。', '会算小票，偶尔也替人吐槽这座城。'],
  }
  const label = (id) => (id === 'nose' ? '鼻炎随诊' : Provisions.item(id)?.name || '')
  const btn = (what, css, value, attrs = '') =>
    '<button type="button" class="qd-' + css + '" data-q="' + what + '" ' + attrs + '>' + value + '</button>'
  const risk = AIAccount.terms
  const season = (q) => (q.overhang ? '本季结束后，余下 ' + Math.ceil(q.overhang / W.H) + ' 小时不能结转。' : '')
  const terms = (s, k, q) =>
    '<div class="qd-terms">' +
    '<span>电子余额 <b>¥' +
    (Ledger.mobile(s.l) / 100).toLocaleString('zh-CN', { maximumFractionDigits: 2 }) +
    '</b></span>' +
    '<span>扣款及开通 <b>' +
    q.purchaseEnergy +
    ' mAh</b></span>' +
    '<span>服务至 <b>' +
    W.when(s.t + 30 * W.D) +
    '</b></span>' +
    '<p>一次付清，到期停用。每次发送另计时间与电量。</p>' +
    (risk(k) || season(q) ? '<p class="qd-risk">' + risk(k) + season(q) + '</p>' : '') +
    '</div>'
  function contract(s, k) {
    if (!party(k)) return ''
    const q = AIAccount.status(s, k)
    return (
      '<section class="qd-contract qd-' +
      k +
      '"><div>' +
      logo(k) +
      '<b>30 天</b><strong>¥' +
      q.price +
      '</strong></div>' +
      terms(s, k, q) +
      '</section>'
    )
  }
  function tabs(s, k) {
    return (
      '<div class="qd-tabs" role="group" aria-label="切换对话">' +
      providers
        .map((p) => {
          const q = AIAccount.status(s, p)
          const state = q.active ? '已开通' : q.banned ? '已封号' : q.until ? '已到期' : '¥' + q.price + ' / 30天'
          return btn(
            'provider:' + p,
            'tab qd-' + p,
            logo(p) + '<span>' + q.name + '<small>' + state + '</small></span>',
            'aria-pressed="' + (k === p) + '"'
          )
        })
        .join('') +
      '</div>'
    )
  }
  const chip = (x) =>
    x
      ? '<span class="qd-subject">' +
        (x !== 'nose' && globalThis.Aisle ? Aisle.art(Provisions.item(x)) : '') +
        htmlText(label(x)) +
        '</span>'
      : ''
  function pass(s, k, q, x) {
    const reason = busy(s) || q.reason
    const end = q.until ? (q.banned ? '上期账号已封。' : '上期订阅已到期。') : ''
    return (
      '<div class="qd-pass">' +
      sphere(k) +
      '<div class="qd-intro"><small>' +
      htmlText(W.zones[s.loc][0]) +
      '　' +
      W.clock(s.t) +
      '</small><h3>' +
      traits[k][0] +
      '</h3><p>' +
      traits[k][1] +
      '</p></div></div>' +
      (x
        ? '<div class="qd-about">准备询问 ' + chip(x) + '</div>'
        : current.prompt
          ? '<div class="qd-about">' + htmlText(current.prompt) + '</div>'
          : '') +
      '<section class="qd-order"><div><b>' +
      q.name +
      '</b><span>30 天</span><strong>¥' +
      q.price +
      '</strong></div>' +
      (end ? '<p>' + end + '原有对话可以回看。</p>' : '') +
      terms(s, k, q) +
      '<button type="button" data-go="aiPlan:' +
      k +
      '" ' +
      (reason ? 'disabled' : '') +
      '>' +
      (q.banned ? '重新开通' : '开通服务') +
      caret +
      '</button>' +
      (reason ? '<small>' + htmlText(reason) + '</small>' : '') +
      '</section>' +
      '<p class="qd-disclose">仅答上南泽的事。离线应答，信息以游戏内柜台为准。对话保存在本机。</p>'
    )
  }
  const topics = {
    clothes: { label: '衣物', prompt: '衣服怎么选？', pages: ['t24', 't04', 't16', 't35', 't33'] },
    damp: { label: '湿衣', prompt: '衣服湿了怎么办？', pages: ['t64', 't04', 't16', 't24'] },
    bedding: { label: '铺盖', prompt: '化纤睡袋和羽绒睡袋怎么选？', pages: ['c40', 't23', 't35'] },
    air: { label: '通风', prompt: '车厢通风怎么做？', pages: ['k16', 't66'] },
    glass: { label: '车窗', prompt: '车窗为什么会起雾？', pages: ['k15', 't61', 't62'] },
    warmers: { label: '暖具', prompt: '暖贴能撑过夜吗？', pages: ['k13'] },
    cold: { label: '受寒', prompt: '冻伤和失温有什么区别？', pages: ['k14'] },
  }
  function sources(s, topic) {
    const known = topics[topic].pages.find((id) => Library.has(s, id))
    const note = known ? Library.reference(s, known) : null
    const paid = providers.some((k) => AIAccount.status(s, k).active)
    const ask = W.power(s).usable
      ? { go: 'nav:assistant:' + topic, title: '问' + topics[topic].label + (paid ? '' : ' · 订阅') }
      : null
    return { note, ask }
  }
  const questions = [
    ['找超市', '最近的超市怎么走？'],
    ['找酒吧', '附近有酒吧吗？'],
    ['食袋', '我的食袋里有什么快过期了？'],
    ['找饭', '本区哪有便宜的现成饭？'],
    ['工具', '车上做饭要哪些工具？'],
    ['鼻炎', '鼻炎怎么安排避风路线？', 'nose'],
    ['聊天', '能陪我聊一会儿吗？'],
    ['账单', '专项扣除欠缴了多少？'],
    ['门诊', '去哪儿挂号？'],
    ['体检', '随访夹里有报告吗？'],
    ['饮食', '今天摄入多少游离糖？'],
    ['睡觉', '怎么设闹钟？'],
    ...['cold', 'glass', 'warmers', 'clothes', 'bedding'].map((k) => [topics[k].label, topics[k].prompt]),
  ]
  const follow = [
    ['用途', '怎么用？'],
    ['口味', '味道怎么样？'],
    ['营养', '每份营养呢？'],
    ['做法', '需要煮吗？'],
    ['存放', '能放多久？'],
    ['价格', '本区多少钱？'],
  ]
  const toolFollow = [
    ['用途', '怎么用？'],
    ['磨损', '磨损怎么样？'],
    ['存量', '还剩几件？'],
    ['价格', '本区多少钱？'],
    ['转卖', '能卖多少钱？'],
    ['网购', '网购报价呢？'],
  ]
  const noseFollow = [
    ['随诊', '鼻炎复诊多少钱？', 'nose'],
    ['避风', '怎么安排避风路线？', 'nose'],
    ['补缴', '专项扣除欠缴了多少？', ''],
  ]
  function options(id) {
    if (!id) return questions
    if (id === 'nose') return noseFollow
    return Provisions.item(id).kind === 'daily' ? toolFollow : follow
  }
  function suggestions(id) {
    return (
      '<div class="qd-suggest" role="group" aria-label="把问题填入输入框">' +
      options(id)
        .map(([name], i) => btn('topic:' + i, 'topic', name))
        .join('') +
      '</div>'
    )
  }
  const welcome = (s, k) =>
    '<div class="qd-greet">' +
    sphere(k) +
    '<h3>' +
    traits[k][0] +
    '</h3><p>' +
    htmlText(W.zones[s.loc][0]) +
    ' · ' +
    W.clock(s.t) +
    '</p></div>' +
    '<div class="qd-tip">从下面选个话头，或直接写给我。<br>我只懂上南泽的事。</div>'
  function locationLinks(ids) {
    if (!ids) return ''
    const links = ids.map((id) => {
      const place = Places.get(id)
      if (!place) return ''
      const s = current.s
      const route = W.road(s, s.loc, place.zone, !!s.loaded)
      const distance = place.zone === s.loc ? '在此' : route.min + ' 分钟'
      return (
        '<button data-go="nav:mark:' +
        place.id +
        '"><span><b>' +
        htmlText(place.name) +
        '</b><small>' +
        htmlText(place.district) +
        ' · ' +
        distance +
        '</small></span>标在地图' +
        caret +
        '</button>'
      )
    })
    return '<div class="qd-places">' + links.join('') + '</div>'
  }
  function bubble(k, row, i, newest, locked) {
    const who = row.id ? chip(row.id) : ''
    return (
      '<article class="qd-thread' +
      (newest ? ' qd-new' : '') +
      '"><time>' +
      W.when(row.at) +
      ' · ' +
      (row.chat ? '聊天' : '问事') +
      '</time>' +
      '<div class="qd-user">' +
      btn('repeat:' + i, 'repeat', sendAgain, locked ? 'hidden disabled' : 'aria-label="把问题填回输入框"') +
      '<p>' +
      (who ? who + '<br>' : '') +
      htmlText(row.question) +
      '</p></div>' +
      '<div class="qd-reply">' +
      logo(k) +
      '<div><span class="qd-dots" aria-hidden="true"><i></i><i></i><i></i></span><p>' +
      htmlText(row.answer) +
      '</p></div></div>' +
      (locked ? '' : locationLinks(row.places)) +
      '</article>'
    )
  }
  const routes =
    /^nav:(?:care|checkup|vitals|resale|winter|pantry|benefits|battery|phone|cabin|diet|rest|stalls|nose|wallet|retrofit|items|vendor|motorpool|garage|energy|dispatch|jobs|weather|hub:8:4|area:(?:2|3|9|19)|aisle:(?:mart|market|shop|orders|online|takeout)|grid:\d{1,2}|kitchen(?::[a-z0-9-]{1,40})?|leaf:[a-z]\d{2})$/
  function shortcuts(d) {
    if (!d) return ''
    const links = d.links
      .filter((x) => routes.test(x.go))
      .map((x) => '<button type="button" data-go="' + x.go + '">' + htmlText(x.title) + caret + '</button>')
      .join('')
    const questions = d.suggestions.map((x, i) => btn('next:' + i, 'next', htmlText(x))).join('')
    return '<div class="qd-links">' + links + '</div><div class="qd-continue">' + questions + '</div>'
  }
  let current
  function askAt(x) {
    return (
      '<div class="qd-asking">' +
      (x ? chip(x) + btn('detach', 'detach', cross, 'aria-label="移除提问对象"') : '') +
      '</div>'
    )
  }
  function compose(k, draft) {
    return (
      '<div class="qd-compose">' +
      suggestions(draft.id) +
      askAt(draft.id) +
      '<div class="qd-write"><input type="text" enterkeyhint="send" maxlength="320" autocomplete="off" autocorrect="off" spellcheck="false" aria-label="给助手写消息" placeholder="想问点什么？" value="' +
      htmlText(draft.text) +
      '">' +
      '<button type="button" data-go="ask:' +
      k +
      '" class="qd-send" disabled aria-label="发送">' +
      enter +
      '</button></div>' +
      '<output class="qd-cost" aria-live="polite"></output></div>'
    )
  }
  function render() {
    const { s, k, draft, fresh } = current
    const q = AIAccount.status(s, k),
      h = rows(s, k)
    const a = h.at(-1)
    const d = a && !a.places && q.active ? Answers.answer(s, k, a.id, a.question, h.slice(0, -1)) : null
    current.more = d && d.id === a.id && d.chat === a.chat ? d : null
    const turns = h.map((p, i) => bubble(k, p, i, fresh && i === h.length - 1, !q.active)).join('')
    const plans = q.active
      ? '<div class="qd-until"><span>' + q.name + '</span><time>' + W.when(q.until) + ' 到期</time></div>'
      : ''
    const subjectChange = !!draft.id && draft.id !== a?.id
    const closing = subjectChange
      ? '<div class="qd-from">新话题 · ' + htmlText(label(draft.id)) + '</div>'
      : shortcuts(current.more)
    const display = q.active
      ? turns
        ? turns + closing
        : welcome(s, k)
      : pass(s, k, q, draft.id) +
        (turns ? '<details><summary>旧对话　' + h.length + '</summary>' + turns + '</details>' : '')
    return (
      tabs(s, k) +
      plans +
      '<div class="qd-log" tabindex="0" aria-label="与 ' +
      q.name +
      ' 的对话">' +
      display +
      '</div>' +
      (q.active ? compose(k, draft) : '')
    )
  }
  function view(s, ui, id = '') {
    const prompt = Object.hasOwn(topics, id) ? topics[id].prompt : ''
    if (!subject(id)) id = ''
    const last = current?.prompt === prompt ? current : null
    const active = providers
      .filter((k) => AIAccount.status(s, k).active)
      .sort((a, b) => (rows(s, b).at(-1)?.end || 0) - (rows(s, a).at(-1)?.end || 0))[0]
    const incoming =
      last && s !== last.s && last.s.seed === s.seed && last.context === id && rows(s, last.k).at(-1)
    const fresh =
      incoming && incoming.at === last.s.t && incoming.question === last.draft.text.trim() && incoming.end === s.t
    const renew =
      last &&
      last.context === id &&
      last.s.seed === s.seed &&
      s !== last.s &&
      AIAccount.status(s, last.k).active &&
      !AIAccount.status(last.s, last.k).active
    const same = last?.s === s && last.context === id
    const k = same || fresh || renew ? last.k : active || 'c'
    const draft = same ? last.draft : { id: fresh ? incoming.id : id, text: fresh ? '' : prompt }
    current = {
      s,
      context: id,
      prompt,
      k,
      draft,
      fresh: !!fresh,
      keyboard: !!(fresh && last.keyboard),
      memory: same || fresh || renew ? last.memory : {},
    }
    const html = '<section class="qd qd-' + k + '" aria-label="问津 · 随身助手">' + render() + '</section>'
    if (typeof document !== 'undefined') queueMicrotask(() => mount(document.querySelector('.qd')))
    return html
  }
  function update(root) {
    const input = root.querySelector('input')
    if (!input) return
    const { s, k, draft } = current
    draft.text = input.value
    const el = root.querySelector('.qd-cost')
    const out = root.querySelector('.qd-send')
    const typed = !!draft.text.trim()
    const q = typed ? preview(s, k, draft) : null
    const hint =
      busy(s) ||
      (!typed
        ? '发送前显示耗时和电量'
        : q.reason || (q.chat ? '聊天' : '问事') + ' · ' + q.minutes + ' 分钟 · ' + q.energy + ' mAh')
    if (el.textContent !== hint) el.textContent = hint
    el.classList.toggle('qd-invalid', !!(q?.reason || busy(s)))
    out.disabled = !q || !!q.reason
  }
  function mount(root) {
    if (!root || !current) return
    const log = root.querySelector('.qd-log')
    update(root)
    if (root.querySelector('.qd-compose')) log.scrollTop = log.scrollHeight
    if (current.fresh) {
      const el = log.querySelector('.qd-thread:last-of-type')
      if (el) {
        const answer = el.querySelector('.qd-reply')
        const offset =
          el.offsetHeight < log.clientHeight - 8
            ? 0
            : Math.max(0, Math.min(answer.offsetTop - 5, el.offsetHeight - log.clientHeight + 9))
        log.scrollTop = el.offsetTop + offset
      }
      if (current.keyboard || !matchMedia('(pointer:coarse)').matches)
        root.querySelector('input')?.focus({ preventScroll: true })
      current.fresh = false
    }
    resize()
  }
  function payload(k) {
    const root = typeof document !== 'undefined' && document.querySelector('.qd')
    if (!root || root.closest('[inert]') || !current || current.k !== k || !root.querySelector('input'))
      return null
    update(root)
    if (root.querySelector('.qd-send').disabled) return null
    return { ...current.draft }
  }
  function edit(root, id, text) {
    const input = root.querySelector('input')
    if (!input) return
    if (id !== current.draft.id) {
      root.querySelector('.qd-suggest').outerHTML = suggestions(id)
      root.querySelector('.qd-asking').outerHTML = askAt(id)
      current.draft.id = id
    }
    input.value = text
    input.focus({ preventScroll: true })
    update(root)
  }
  function resize() {
    const root = document.querySelector('.qd')
    const vp = window.visualViewport
    if (!root || !vp) return
    const phone = root.closest('.sheet')
    const compact = innerHeight - vp.height > 110 && vp.scale < 1.1 && !!root.querySelector('input:focus')
    phone?.classList.toggle('qd-keyboard', compact)
    if (!phone || !compact) return
    phone.style.setProperty('--qd-v', vp.height + 'px')
    phone.style.setProperty('--qd-top', vp.offsetTop + 'px')
  }
  if (typeof document !== 'undefined') {
    let writing = false,
      ended = -Infinity
    const field = (e) => e.target.closest?.('.qd input') && !e.target.closest('[inert]')
    document.addEventListener('compositionstart', (e) => {
      if (field(e)) writing = true
    })
    document.addEventListener('compositionend', (e) => {
      if (!field(e)) return
      writing = false
      ended = performance.now()
      update(e.target.closest('.qd'))
    })
    document.addEventListener('focusout', (e) => {
      if (field(e)) {
        writing = false
        queueMicrotask(resize)
      }
    })
    document.addEventListener('input', (e) => {
      if (field(e) && !writing && !e.isComposing) update(e.target.closest('.qd'))
    })
    document.addEventListener(
      'keydown',
      (e) => {
        if (!field(e) || writing || e.isComposing || e.keyCode === 229) return
        if (e.key === 'Escape') {
          e.preventDefault()
          e.target.blur()
          return
        }
        if (e.key !== 'Enter') return
        e.preventDefault()
        if (e.repeat || e.shiftKey || e.metaKey || e.ctrlKey || e.altKey || performance.now() - ended < 100)
          return
        const root = e.target.closest('.qd')
        update(root)
        const sending = current
        sending.keyboard = true
        root.querySelector('.qd-send').click()
        sending.keyboard = false
      },
      true
    )
    document.addEventListener('click', (e) => {
      const b = e.target.closest('[data-q]')
      const root = b?.closest('.qd')
      if (!current || !root || root.closest('[inert]')) return
      const [cmd, code] = b.dataset.q.split(':')
      const { s, k, draft } = current
      if (cmd === 'provider' && party(code) && k !== code) {
        current.memory[k] = draft
        current.k = code
        current.draft = current.memory[code] || { id: current.context, text: current.prompt }
        current.fresh = false
        root.className = 'qd qd-' + code
        root.innerHTML = render()
        root.querySelector('[data-q="provider:' + code + '"]').focus({ preventScroll: true })
        mount(root)
      } else if (cmd === 'topic') {
        const row = options(draft.id)[+code]
        if (row) edit(root, row[2] ?? draft.id, row[1])
      } else if (cmd === 'next') {
        const query = current.more?.suggestions[+code]
        if (query) edit(root, rows(s, k).at(-1).id, query)
      } else if (cmd === 'detach') edit(root, '', draft.text)
      else if (cmd === 'repeat') {
        const p = rows(s, k)[+code]
        if (p) edit(root, p.id, p.question)
      }
    })
    window.visualViewport?.addEventListener('resize', resize)
    window.visualViewport?.addEventListener('scroll', resize)
  }
  globalThis.AskDesk = Object.freeze({ view, act, valid, preview, payload, contract, sources })
})()
