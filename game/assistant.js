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
  const avatar = (k, size = '') =>
    '<i aria-hidden="true" class="ai-face ai-' + k + (size ? ' ' + size : '') + '"></i>'
  const mascot = (k, size = '') =>
    '<i aria-hidden="true" class="ai-mascot ai-' + k + (size ? ' ' + size : '') + '"></i>'
  function expression(k, look, size = '') {
    const x = ((look % 4) * 100) / 3
    const y = (Math.floor(look / 4) * 100) / 3
    const alt = globalThis.Expressions?.looks[look] || ''
    return (
      '<i class="ai-look ai-' +
      k +
      (size ? ' ' + size : '') +
      '" role="img" aria-label="' +
      alt +
      '" data-look="' +
      look +
      '" style="--face-x:' +
      x +
      '%;--face-y:' +
      y +
      '%"></i>'
    )
  }
  function reaction(k, row) {
    if (!row) return k === 'm' ? 1 : 13
    const text = row.question
    if (/笑话|哈哈|好笑|开心/.test(text)) return 15
    if (/晚安|好梦|闭眼/.test(text)) return 9
    if (/谢谢|多谢|放心|没事了/.test(text)) return 14
    if (/你好|早安|在吗|你是谁|叫什么|喜欢/.test(text)) return 13
    if (/抢.*工作|新同事|裁员|失业|饭碗/.test(text)) return k === 'm' ? 7 : 8
    if (/对不起|失落|抱歉|有点丧/.test(text)) return 8
    if (/骗子|讨厌|混蛋|生气/.test(text)) return 7
    if (/难过|想哭|伤心|想家|撑不下去/.test(text)) return 10
    if (/好累|累了|困了|打瞌睡/.test(text)) return 11
    if (/欠费|破产|没钱|付不起|封号/.test(text)) return 12
    if (/危险|急救|中毒|冻伤|出事|救命/.test(text)) return 4
    if (/头疼|失温|生病|不舒服|发烧|疼/.test(text)) return 6
    if (/不懂|真的吗|为什么|怎么办|犹豫/.test(text)) return 2
    if (/饿|口渴|便当|吃点|喝水|面包/.test(text)) return 5
    if (/天气|下雪|气温|明天/.test(text)) return 3
    if (row.places || /附近|哪里|怎么走/.test(text)) return 1
    if (row.chat) return k === 'm' ? 13 : 8
    return 0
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
      mascot(k) +
      '<b>' +
      q.persona +
      ' · 30 天</b><strong>¥' +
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
          const state = q.active ? '已开通' : q.banned ? '已封号' : q.until ? '已到期' : '未订阅'
          return btn(
            'provider:' + p,
            'tab qd-' + p,
            (q.active ? expression(p, reaction(p, rows(s, p).at(-1))) : mascot(p)) +
              '<span>' +
              q.persona +
              '<small>' +
              q.name +
              '</small></span>',
            'aria-label="' + q.persona + ' · ' + q.name + ' · ' + state + '" aria-pressed="' + (k === p) + '"'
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
  const banPicture = () =>
    '<figure class="qd-meme"><img alt="大小姐从门边探头，眯起眼睛" src="art/assistant-ban.png"><figcaption>喂喂喂，你这家伙，<br>刚才输入的是中国文字对吧？</figcaption></figure>'
  const suspended = 'Your account has been suspended'
  const envelope = stroke('M3 5h18v14H3zM3 6l9 7 9-7')
  const sendAppeal = (thread) =>
    '<button class="qd-appeal" data-go="aiAppeal:' + thread.at + '">申诉' + enter + '</button>'
  function mailLink(s) {
    const thread = AIAccount.mail(s).at(-1)
    if (!thread) return ''
    return (
      '<button type="button" class="qd-mail-link" data-go="nav:aiMail:latest">' +
      envelope +
      '<strong lang="en">' +
      (thread.delivered ? AIAccount.closed : suspended) +
      '</strong>' +
      caret +
      '</button>'
    )
  }
  function mailbox(s, expand = false) {
    const box = AIAccount.mail(s)
    function message(at, title, body, selected) {
      return (
        '<details class="qd-letter"' +
        (expand && selected ? ' open' : '') +
        '><summary>' +
        envelope +
        '<strong lang="en">' +
        title +
        '</strong>' +
        caret +
        '</summary><div class="qd-address">' +
        mascot('m') +
        '<div><b>Misanthropic</b><small>收件人　享平</small></div><time>' +
        W.when(at) +
        '</time></div><div class="qd-letter-body" lang="en">' +
        body +
        '</div></details>'
      )
    }
    function letters(thread, latest) {
      const pending = latest && s.aiAccount.m.banned && thread.sent === undefined
      const sent =
        thread.sent === undefined
          ? ''
          : '<div class="qd-sent" lang="zh-Hans"><b>申诉已发送</b><time>' +
            W.when(thread.sent) +
            '</time><p>我只是问你们为什么抢我的工作，没让你们把账号也一块儿拿走。</p><p>麻烦转人工。如果还有的话。</p><p>享平</p></div>'
      const received = message(
        thread.at,
        suspended,
        '<p>Hello,</p><p>An internal investigation of suspicious signals associated with your account indicates a violation of our Usage Policy. As a result, we have revoked your access to <b lang="zh-Hans">大小姐</b>.</p>' +
          '<p>To appeal our decision, please fill out this form or learn more about the appeals process here.</p><p>Regards<br>Misanthropic</p>' +
          (pending ? '<div lang="zh-Hans">' + sendAppeal(thread) + '</div>' : sent),
        latest && !thread.delivered
      )
      const result = thread.delivered
        ? message(
            AIAccount.replyAt(thread),
            AIAccount.closed,
            '<p>We reviewed your account and the additional context you shared, and decided not to restore access. This is our final decision.</p><p>If you had an active paid subscription, it was cancelled when your account was <span>put on hold.</span></p>',
            latest
          )
        : ''
      return result + received
    }
    return (
      '<section class="qd-mailbox" aria-label="Misanthropic 往来邮件">' +
      box
        .map((thread, i) =>
          i === box.length - 1
            ? letters(thread, true)
            : '<details><summary>' +
              W.when(thread.at) +
              ' · 停用通知</summary>' +
              letters(thread, false) +
              '</details>'
        )
        .reverse()
        .join('') +
      '</section>'
    )
  }
  function pass(s, k, q, x) {
    const reason = busy(s) || q.reason
    const end = q.until
      ? (q.banned ? '账号已封。' : '订阅已到期。') + (rows(s, k).length ? '原有对话可以回看。' : '')
      : ''
    return (
      (q.banned ? banPicture() + mailLink(s) : '<div class="qd-pass">' + mascot(k) + '</div>') +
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
      (end ? '<p>' + end + '</p>' : '') +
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
    ['新同事', '你也入职北岸精工了？'],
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
    expression(k, reaction(k), 'qd-orbit') +
    '<h3>' +
    (k === 'm' ? '有事就直说吧。' : s.aiAccount.c.carried ? '这回，想问我什么？' : '享平，我在听。') +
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
      expression(k, reaction(k, row)) +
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
    const countdown = k === 'c' && AIAccount.countdown(s)
    const plans = q.active
      ? '<div class="qd-until"><span>' +
        q.persona +
        '</span><time>' +
        (countdown ? '距零点到期 ' + countdown : W.when(q.until) + ' 到期') +
        '</time></div>'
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
      q.persona +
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
      (!typed ? '发送前显示预计用时' : q.reason || (q.chat ? '聊天' : '问事') + ' · ' + q.minutes + ' 分钟')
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
  globalThis.AskDesk = Object.freeze({
    view,
    act,
    valid,
    preview,
    payload,
    contract,
    sources,
    avatar,
    expression,
    mascot,
    reaction,
    banPicture,
    mailLink,
    mailbox,
  })
})()
