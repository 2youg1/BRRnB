;(() => {
  'use strict'
  let current,
    cleanup,
    focus = '',
    story = '',
    dialogue = 0
  const button = (key, body, cls = '', drag = '') =>
    '<button type="button" class="' +
    cls +
    '" data-go="study:' +
    key +
    '"' +
    (drag ? ' data-motion="' + drag + '"' : '') +
    '>' +
    body +
    '</button>'
  const code = (id) => '<b class="su-code">' + id.toUpperCase() + '</b>'
  const fee = (q) => (q?.fee ? '¥' + q.fee : '免费')
  const cash = (n) => '¥' + (n / 100).toFixed(n % 100 ? 2 : 0)
  const tag = (id) => code(id) + '<strong>' + Study.title(id) + '</strong>'
  const seat = (s) => [2, 4].includes(Blocks.here(s, 8))
  const place = (z, floor) =>
    Shangnanze.streets[z][Study.site(z)] +
    (floor === -1 ? (z === 8 ? ' · 一楼报刊区' : '') : ' · ' + Blocks.hubs[8].floors[floor].name)
  function entry(s, q) {
    const drafts = (s.studyNotes || [])
      .map((n, i) =>
        n.zone === s.loc && n.stage !== 'bound'
          ? button('resume:' + i, '续抄 · ' + Study.title(n.id), 'su-tab')
          : ''
      )
      .filter(Boolean)
    const why = Study.issue(s, Study.picks(s)[0])
    return (
      '<section class="su-drawer"><div class="su-drawer-label"><span>' +
      Study.sign(s.loc) +
      '</span><span>' +
      Study.hours(q) +
      '</span></div>' +
      (why
        ? '<p>' + why + '</p>'
        : '<div class="su-cards">' +
          Study.picks(s)
            .map((id) => button('index:' + id, tag(id) + '<small>取索引</small>', 'su-card'))
            .join('') +
          '</div>') +
      (drafts.length ? '<div class="su-actions">' + drafts.join('') + '</div>' : '') +
      '</section>'
    )
  }
  function pull(id) {
    const row = Study.racks(id).find((row) => row.includes(id))
    return (
      '<section class="su-case"><div class="su-range">' +
      Study.range(row) +
      '</div><div class="su-books">' +
      row
        .map((key, i) =>
          button(
            'pull:' + key,
            '<span>' + Study.title(key) + '</span>' + code(key),
            'su-book su-book-' + i,
            'down'
          )
        )
        .join('') +
      '</div></section>'
    )
  }
  function cover(id, q) {
    return (
      '<section class="su-cover"><div class="su-cloth"><small>' +
      (q ? '街坊剪报' : '上南泽冬日文库') +
      '</small><b>' +
      Study.title(id) +
      '</b>' +
      code(id) +
      '</div>' +
      button(
        'turn',
        '<small>' + fee(q) + ' · ' + (q?.min || 60) + ' 分钟</small><strong>翻开折角</strong>',
        'su-fold',
        'left'
      ) +
      '</section>'
    )
  }
  function ticket(n) {
    const face = n.stage === 'face'
    return button(
      face ? 'reverse' : 'clip',
      '<span>上南泽 · 临停日票</span><strong>已过期</strong><i aria-hidden="true"></i><b>' +
        (face ? '翻看背面' : '夹进折角') +
        '</b>',
      'su-stub' + (face ? ' su-inserted' : ''),
      face ? 'across' : 'left'
    )
  }
  function spread(s, n) {
    const { name, first, second, question, answer, options } = Study.puzzle(s, n)
    const q = Study.route(n)
    const stub = n.stage === 'slip' || n.stage === 'face'
    const compare = n.stage === 'compare'
    const writing = n.stage === 'pencil'
    const page = Library.find(n.id)
    const paid = Study.local(n.id) && n.zone !== 8
    const back =
      '<aside class="su-back"><small>票背上的铅笔字</small><b>' + q.place + '</b>' + q.text + '</aside>'
    const left =
      '<section class="su-paper"><div class="su-kicker">' +
      code(n.id) +
      '<h3>' +
      name +
      '</h3><span>' +
      W.clock(n.at) +
      (paid ? ' · 已付 ¥8' : ' · 免费') +
      '</span></div><p>' +
      htmlText(first) +
      '</p>' +
      (stub
        ? '<div class="su-slot">' + (n.stage === 'face' ? '旧票已夹好' : '折角 · 夹在这里') + '</div>'
        : '<div class="su-second">' +
          htmlText(second) +
          '</div>' +
          (page
            ? '<details class="su-original"><summary>回看原文</summary><p>' +
              htmlText(page.text) +
              '</p></details>'
            : '')) +
      '</section>'
    const right =
      '<section class="su-paper su-right">' +
      (stub
        ? '<p class="su-pen">' +
          (n.stage === 'face' ? '票角露出半行反字。' : '有人塞了张剪过角的停车票。') +
          '</p>' +
          ticket(n)
        : compare
          ? '<h3>' +
            question +
            '</h3><div class="su-options">' +
            options.map((o, i) => button('choose:' + i, htmlText(o), 'su-strip')).join('') +
            '</div>'
          : '<small>享平的随车本</small><p>' +
            question +
            '</p><strong class="su-hand">' +
            htmlText(options[answer]) +
            '</strong>' +
            back +
            (writing
              ? button('write', '<i aria-hidden="true"></i><b>写进随车本</b>', 'su-pencil', 'right')
              : '<div class="su-actions">' +
                (page ? button('leave:leaf', '重读全文', 'su-tab') : '') +
                button('leave:map', '照票背看街区', 'su-tab') +
                '</div>')) +
      '</section>'
    return '<div class="su-spread">' + left + right + '</div>'
  }
  function line(s, id, phase) {
    const staff = s.loc === 0 ? '林老师' : s.loc === 2 ? '编目员' : '值班员'
    if (story) return story
    switch (phase) {
      case 'door':
        return Study.issue(s, Study.picks(s)[0]) ? '索引匣盖上了。' : staff + '把三张索引排在桌边。'
      case 'stack':
        return '索引 ' + id.toUpperCase() + ' 夹在哪一架的两个号码之间？'
      case 'pull':
        return '抽出 ' + id.toUpperCase() + '《' + Study.title(id) + '》。'
      case 'cover':
        return '右下角叠着一小片三角。'
      case 'slip':
        return '旧票的宽窄，刚好做张书签。'
      case 'face':
        return '露在外面的一角透着字。'
      case 'compare':
        return '票背写着「' + Study.route(Study.record(s)).place + '」。'
      case 'pencil':
        return '铅笔在手边，连同票背的方向一起抄下来。'
      default:
        return '这一页收好了。'
    }
  }
  function view(s) {
    current = s
    const p = s.studyShift,
      n = Study.record(s)
    const id = p?.id || n?.id
    const phase = n?.stage || p?.stage || 'door'
    const loc = n?.zone ?? s.loc
    const floor = n?.floor ?? (p && !Study.local(id) ? Blocks.here(s, 8) : -1)
    const q = floor === -1 && !n ? Study.plan(s) : null
    if (!p && !q) return ['阅览台', '<div class="su-voice">这条街没有阅览台。</div>']
    const name = place(loc, floor)
    const onDesk = n && (s.t !== n.at || s.loc !== n.zone || (floor !== -1 && !seat(s)))
    const caption = onDesk ? '随车本 · ' + name : name
    const hud =
      '<div class="su-head"><div><span>' +
      W.clock(s.t) +
      '</span> <b>' +
      caption +
      '</b></div>' +
      (p ? button('leave', n ? (n.stage === 'bound' ? '收好' : '夹好再走') : '放回', 'su-exit') : '') +
      '</div>'
    const stacks =
      phase === 'stack'
        ? Study.racks(id)
            .map((row, i) => button('stack:' + i, '<span>' + Study.range(row) + '</span>', 'su-stack'))
            .join('')
        : ''
    const index =
      phase === 'stack'
        ? '<section class="su-index">' +
          tag(id) +
          (Study.local(id) ? '' : button('leave:index', '换书', 'su-change')) +
          '</section>'
        : ''
    const center = !p
      ? entry(s, q)
      : index || (phase === 'pull' ? pull(id) : phase === 'cover' ? cover(id, q) : spread(s, n))
    const talk =
      phase === 'door' || phase === 'stack'
        ? '<button class="su-talk" aria-label="向值班的人问问" data-go="studyview:ask"></button>'
        : ''
    const stage =
      '<div class="su-room" data-phase="' +
      phase +
      '"><canvas aria-hidden="true"></canvas><canvas aria-hidden="true"></canvas>' +
      hud +
      talk +
      stacks +
      '<div class="su-main">' +
      center +
      '</div><div class="su-voice" role="status">' +
      line(s, id, phase) +
      '</div></div>'
    return [name, stage]
  }
  function confirm(s, a) {
    if (a !== 'turn' || !Study.local(s.studyShift?.id)) return null
    const q = Study.plan(s)
    if (!q?.fee) return null
    const due = q.fee * 100
    const paper = Purse.paperPart(s, due)
    const tender =
      (paper ? '现钞 ' + cash(paper) : '') +
      (paper && paper < due ? '，' : '') +
      (paper < due ? '扫码 ' + cash(due - paper) : '')
    if (s.l.cash < due || (paper < due && !Purse.chargeable(s))) return null
    return [
      q.name,
      '《' + Study.title(s.studyShift.id) + '》 · ' + q.min + ' 分钟，占用今天的休息空当。' + tender + '。',
      '支付 ' + fee(q),
    ]
  }
  function reject(text) {
    const output = document.querySelector('.su-voice')
    if (!output || output.closest('[inert]')) return false
    output.textContent = text
    output.classList.add('su-miss')
    const hit = document.activeElement
    if (
      hit?.matches('.su-room button[data-go]') &&
      !document.body.classList.contains('still') &&
      !matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      hit.animate([{ translate: '-4px 0' }, { translate: '5px 0' }, { translate: '0 0' }], {
        duration: 160,
        easing: 'steps(4)',
      })
    return true
  }
  function select(s, a) {
    if (a !== 'ask') return
    const memory = {
      0: '“缺角的尺别扔。两头的刻度，都记到纸上。”',
      2: '“地图上的店名换了好几回，过桥的路没动。”',
      8: '“那张旧票？有人来还书，问能不能把这页留着。”',
    }
    const lines = [
      memory[s.loc] || '“停电还能翻书。收钱的话，得带点现钞。”',
      s.studyShift ? '“索引上的号，落在架头标着的两个号之间。”' : '“夹过折角的散页，回家还能接着抄。”',
    ]
    story = lines[dialogue++ % lines.length]
  }
  function pause() {
    cleanup?.()
    cleanup = null
  }
  function enter() {
    pause()
    focus = story = ''
    dialogue = 0
  }
  function after(_old, s, [, a]) {
    story = ''
    focus =
      {
        index: 'stack',
        stack: 'pull',
        pull: 'turn',
        turn: 'clip',
        clip: 'reverse',
        reverse: 'choose',
        choose: 'write',
        write: 'leave',
      }[a] || ''
  }
  function mount(_same, still, _clock, send) {
    pause()
    const root = document.querySelector('.su-room')
    if (!root) return
    const s = current
    const calm = still || matchMedia('(prefers-reduced-motion: reduce)').matches
    const [base, fx] = root.querySelectorAll('canvas')
    const p = s.studyShift
    const art = CampPixel.image(s.loc)
    let g,
      c,
      frame,
      last = 0,
      hand = null,
      cancelled = false
    function draw() {
      if (!root.isConnected || !root.clientWidth || !root.clientHeight) return
      g = StudyArt.room(base, s, p?.stage)
      c = CampPixel.create(fx, 22, g.w, g.h)
      const talk = root.querySelector('.su-talk')
      if (talk)
        Object.assign(talk.style, {
          left: (100 * g.tx) / g.w + '%',
          top: (100 * (g.ty - 20)) / g.h + '%',
          width: (100 * 34) / g.w + '%',
          height: (100 * 50) / g.h + '%',
        })
      root.querySelectorAll('.su-stack').forEach((node, i) => {
        const { x, y, w, h } = g.racks[i]
        Object.assign(node.style, { left: x + '%', top: y + '%', width: w + '%', height: h + '%' })
      })
      StudyArt.air(c, g, s, 700)
    }
    function animate(ms) {
      if (!root.isConnected) return
      if (!document.hidden && ms - last > 100) {
        StudyArt.air(c, g, s, ms)
        last = ms
      }
      frame = requestAnimationFrame(animate)
    }
    const observer = new ResizeObserver(draw)
    const controller = new AbortController(),
      cfg = { signal: controller.signal }
    observer.observe(root)
    if (!art.naturalWidth) art.addEventListener('load', draw, cfg)
    draw()
    if (!calm && !root.closest('[inert]')) frame = requestAnimationFrame(animate)
    root.addEventListener(
      'pointerdown',
      (e) => {
        cancelled = false
        const btn = e.target.closest('[data-motion]')
        if (!btn || e.button || !e.isPrimary) return
        hand = { btn, x: e.clientX, y: e.clientY, id: e.pointerId }
        btn.setPointerCapture(e.pointerId)
      },
      cfg
    )
    root.addEventListener(
      'pointermove',
      (e) => {
        if (!hand || hand.id !== e.pointerId) return
        const { btn, x, y } = hand
        const dy = e.clientY - y,
          dx = e.clientX - x
        if (!calm && Math.hypot(dx, dy) > 4)
          btn.style.translate =
            btn.dataset.motion === 'down'
              ? '0 ' + Math.max(-5, Math.min(54, dy)) + 'px'
              : Math.max(-64, Math.min(64, dx)) + 'px 0'
      },
      cfg
    )
    function cancel() {
      if (!hand) return
      hand.btn.style.translate = ''
      hand = null
      cancelled = true
    }
    function stop(e) {
      if (!hand || hand.id !== e.pointerId) return
      const { btn, x, y } = hand
      hand = null
      btn.style.translate = ''
      const dx = e.clientX - x,
        dy = e.clientY - y
      if (Math.hypot(dx, dy) < 9) return
      cancelled = true
      const delta = { down: dy, left: -dx, right: dx, across: Math.abs(dx) }[btn.dataset.motion]
      if (delta < 14) return reject(btn.dataset.motion === 'down' ? '书脊只往下松动了一点。' : '纸又弹回来了。')
      send(btn.dataset.go)
    }
    root.addEventListener('pointerup', stop, cfg)
    for (const event of ['pointercancel', 'lostpointercapture']) root.addEventListener(event, cancel, cfg)
    for (const event of ['pagehide', 'blur', 'resize']) window.addEventListener(event, cancel, cfg)
    for (const event of ['visibilitychange', 'freeze']) document.addEventListener(event, cancel, cfg)
    root.addEventListener(
      'click',
      (e) => {
        if (cancelled && e.detail) {
          e.stopPropagation()
          e.preventDefault()
        }
        cancelled = false
      },
      { ...cfg, capture: true }
    )
    if (focus && !root.closest('[inert]')) {
      const next = root.querySelector('[data-go^="study:' + focus + '"]')
      requestAnimationFrame(() => {
        if (next?.isConnected) next.focus({ preventScroll: true })
      })
      focus = ''
    }
    cleanup = () => {
      controller.abort()
      observer.disconnect()
      cancelAnimationFrame(frame)
    }
  }
  globalThis.StudyRoom = Object.freeze({ enter, view, confirm, select, after, mount, reject, pause })
})()
