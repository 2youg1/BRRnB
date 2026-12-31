;(() => {
  'use strict'
  const { canRearrange, moveLabel } = require('../src/handling.ts')
  const talks = [
    '头一笼留在外头。上回有人把猫的晚饭也压在最里头了。',
    '白漆是我拿修正液点的。钩子认环，棘爪认齿。',
    '交清前我都在。登记一过点，可就不给后头那车放行了。',
    '码头夜班有两个人。我点货，黄师傅数鱼。',
  ]
  const cats = [
    '尾巴轻轻扫过手背。木箱上留下四朵梅花。',
    '送仪器也要闻一闻。黄师傅对自己的鼻子很有把握。',
    '夜班点名时，它总睡在签到簿上。',
  ]
  let turn, chosen, lid, cursor, speech, chat, cat, adjust, motion, target, scene, stop
  function reset() {
    turn = 0
    chosen = lid = -1
    cursor = null
    speech = ''
    adjust = false
    motion = ''
    target = -1
  }
  function enter() {
    reset()
    chat = cat = 0
  }
  function pause() {
    stop?.()
    stop = null
  }
  function wording(m) {
    const { s, p, q, what } = m
    const j = s.job
    if (what === 'order') return m.review.reason || q.kit[3]
    if (what === 'gate') return p.drop ? '收货人亮了第一张签。提起黄把手。' : '车轮抵住木楔了。提起黄把手。'
    if (what === 'jam')
      return (
        (j.route?.bridge ? '一下桥' : '转进货台') + '，厢里咚了一声。' + q.load[p.jam].number + ' 号抵着锁舌。'
      )
    if (what === 'mat')
      return p.damp
        ? '钢轨边有水。垫布压久了会粘在底下。'
        : s.liner
          ? '内衬上再铺一层。拉住黄把手，往车头走。'
          : '防潮布从尾门拉到车头，别盖住钢轨。'
    if (what === 'scrape') return '压在底下的水粘住了布角。拿刮板撬开。'
    if (what === 'roll')
      return q.kit[2] === 'fish' && !s.liner ? '垫布吸了冰水，有点沉。卷回门边。' : '地板空了，把垫布卷到门边。'
    if (p.shut) return p.drop ? '把锁舌推到右边。收货人正等着交回单。' : '把红把手推到右边，咬住锁扣再走。'
    if (['shut', 'close'].includes(what) && p.drop) return '货已点清。拉下门把，扣好尾门收回单。'
    if (['shut', 'close'].includes(what) && !adjust) {
      const i = Dock.snag(p)
      return i < 0
        ? '带子绷紧了。门把拉到底，带上运单。'
        : q.load[i].number + ' 号的织带还有余量。拐弯时当心箱角。'
    }
    if (what === 'stack') {
      if (lid >= 0) return '手里是 ' + q.load[q.load[lid].lid].number + ' 号的' + q.kit[1] + '。'
      return '把' + q.kit[1] + '放到同号的' + q.kit[0] + '上。'
    }
    if (what === 'push') {
      if (chosen < 0) return '推车上是整笼的货。刻线间隔 20 厘米。'
      if (p.boxes[chosen]) return '这笼已在厢里，车轮还没锁。'
      return '拖动或用方向键对位，R 转向，按下回车推入。'
    }
    const item = q.load[chosen]
    const band = p.bands[chosen]
    if (what === 'land') {
      if (!p.boxes[chosen]) {
        const due = q.load.find((b) => b.rank === p.landed)
        return item === due
          ? '轮到 ' + item.number + ' 号了。从黄线拉上滚筒。'
          : '这笼先放着。师傅还等着 ' + due.number + ' 号。'
      }
      const i = Dock.blocked(p, chosen)
      if (i >= 0) return q.load[i].number + ' 号挡在门口，能先挪到黄线里。'
      if (band !== -1) return item.number + ' 号带子还在。拉下收货台前的棘轮。'
      return '整笼拉上滚筒。还没叫到号，先搁黄线里。'
    }
    if (band === -1) return item.number + ' 号带钩从下往上拉。找环上的白漆。'
    if (band !== item.ring) return item.number + ' 号挂偏了。重新挂到白漆环。'
    if (p.ratchet && p.teeth[chosen] === -1) return '扳动橙色手柄，压到白线那道齿。'
    return Dock.slack(p, chosen) ? item.number + ' 号带子还有余量。手柄再压一齿。' : '织带贴住笼面，棘爪咬住了。'
  }
  function choose(p, what) {
    if (chosen >= 0) return
    if (what === 'land') chosen = p.plan.load.findIndex((b) => b.rank === p.landed)
    if (what === 'tie') {
      const pending = p.teeth.findIndex((t, i) => t < 0 && p.bands[i] !== -1)
      chosen = p.ratchet && pending >= 0 ? pending : p.bands.indexOf(-1)
    }
    if (['shut', 'close'].includes(what) && adjust) chosen = Math.max(0, Dock.snag(p))
  }
  function view(s, ui) {
    const j = s.job
    if (!j?.count || s.loc !== j.from || (s.loaded && !s.dockShift))
      return ['交接台', ui.note('这里按运单进场。') + ui.row('nav:area:' + s.loc, '回到街上')]
    const p = s.dockShift ? Dock.board(s) : null
    const q = p?.plan || Dock.plan(s)
    const what = p ? Dock.stage(p) : 'order'
    const zone = p?.drop ? j.to : j.from
    const weather = W.weather(s, s.t, zone)
    if (p) choose(p, what)
    if (what === 'push' && !cursor) cursor = Dock.shape(q.length - (turn ? 4 : 6), 0, turn)
    const moves = []
    if (p && canRearrange(p, what) && chosen < 0) {
      if (q.bed) moves.push({ item: 'bed', label: moveLabel(s, 'bed') })
      if (q.locker) moves.push({ item: 'locker', label: moveLabel(s, 'locker') })
    }
    const review = p ? null : Admission.freight(s, j)
    const water = Exposure.choices(p?.drop ? { ...s, workZone: zone } : s).find((v) => v[0] === 'water')[2]
    const m = (scene = {
      s,
      zone,
      weather,
      what,
      p,
      q,
      review,
      moves,
      water,
      act: ui.act,
      chosen,
      turn,
      lid,
      cursor,
      adjust,
      motion,
      target,
      chat: motion === 'clerk',
      pet: motion === 'cat',
    })
    const name = p?.drop ? '卸货台' : '装货台'
    const heading =
      '<div class="dk-clock"><b>' +
      W.zones[zone][0] +
      '<i> · ' +
      name +
      '</i></b><time>' +
      W.clock(s.t) +
      '</time><span>' +
      weather.sky +
      ' ' +
      weather.temp +
      '°C</span></div>'
    const slip = q.load
      .slice()
      .sort((a, b) => a.rank - b.rank)
      .map(
        (b) =>
          '<span' + (b.rank < p?.landed ? ' class="dk-checked"' : '') + '>' + b.tag + ' ' + b.number + '</span>'
      )
      .join('')
    const ticket = p ? '<div class="dk-ticket"><b>' + htmlText(j.name) + '</b>' + slip + '</div>' : ''
    const quit = p ? ui.act('dock:quit', '交班', 'dk-quit', 'aria-label="提前交班"') : ''
    m.hint = speech || wording(m)
    return [
      name,
      '<div class="dk-room dk-' +
        what +
        '"><canvas class="dk-yard" aria-hidden="true"></canvas><div class="dk-van"><span class="van-status" role="status"></span></div><canvas class="dk-hands" aria-hidden="true"></canvas><div class="dk-field"></div>' +
        heading +
        ticket +
        quit +
        '<div class="dk-talk" role="status">' +
        htmlText(m.hint) +
        '</div><span class="dk-note" hidden></span></div>',
    ]
  }
  function select(s, key, v) {
    speech = ''
    motion = key
    if (key === 'lid') lid = +v === lid ? -1 : +v
    if (key === 'select') {
      chosen = scene.what === 'push' && chosen === +v && !scene.p.boxes[chosen] ? -1 : +v
      cursor = null
    }
    if (key === 'rotate') {
      turn = 1 - turn
      if (cursor) {
        const r = Dock.shape(cursor.x + cursor.w / 2, cursor.y + cursor.h / 2, turn)
        cursor = bounded(scene.q, r.x - r.w / 2, r.y - r.h / 2)
      }
    }
    if (key === 'clerk') {
      const p = scene.p
      const advice =
        scene.what === 'push'
          ? '这批笼子的轮子不拐弯，从厢口一直推到底。'
          : scene.what === 'mat' && p.damp
            ? '刮板就在地上。趁没压住，用板子往外赶水。'
            : talks[0]
      speech = chat++ % 2 ? talks[chat % talks.length] : advice
    }
    if (key === 'cat')
      speech =
        scene.q.kit[2] === 'fish' && cat++ === 0
          ? '黄师傅伸长脖子，朝封死的鱼筐打了个喷嚏。'
          : cats[cat++ % cats.length]
    if (key === 'blade') speech = scene.p.drop ? '刮板塞进鼓起来的布角下面。' : '刮板贴着水印走，别碰床脚。'
    if (key === 'handle') speech = '压到白线为止。再往前一齿，箱沿就吃不住了。'
    if (key === 'belt')
      speech = scene.q.load[chosen].number + ' 号白漆在' + Dock.marks[scene.q.load[chosen].ring] + '环。'
    if (key === 'adjust') {
      adjust = true
      chosen = Math.max(0, Dock.snag(scene.p))
    }
    if (key === 'gate') adjust = false
  }
  function value(s, key, v) {
    if (key === 'push') return [chosen, cursor.x, cursor.y, turn].join('.')
    if (key === 'stack') return v + '.' + lid
    if (key === 'park' || key === 'land') return String(chosen)
    return v
  }
  function confirm(s, key) {
    if (key !== 'quit') return null
    const j = s.job
    const arrived = s.dockShift.trip
    return [
      '把货交给替班人？',
      htmlText(j.name) +
        '不再结算。已垫货款 ¥' +
        j.cost +
        ' 和出车费 ¥' +
        (j.route?.fee || 0) +
        ' 不退。车停在' +
        htmlText(W.zones[arrived ? j.to : j.from][0]) +
        (arrived ? '，里程和车损照计。' : '。'),
      '交班离场',
    ]
  }
  function after(old, s, args, events) {
    const [cmd, key, v] = args
    if (cmd !== 'dock' && cmd !== 'load') return
    reset()
    motion = cmd === 'load' ? 'load' : key
    target = Number(v?.split('.')[0])
    if (!s.dockShift) return
    if (key === 'move' || key === 'push') {
      const current = Dock.board(s)
      if (key === 'move' || !current.boxes[target]) speech = current.reply
      return
    }
    if (key === 'water') {
      speech = events.at(-1)?.text || ''
      return
    }
    if (['tie', 'cinch', 'free'].includes(key)) {
      const p = Dock.board(s)
      if (key === 'free' || Dock.slack(p, target)) chosen = target
    }
  }
  function bounded(q, x, y) {
    const r = Dock.shape(0, 0, turn)
    r.x = Math.max(0, Math.min(q.length - r.w, Math.round(x)))
    r.y = Math.max(0, Math.min(q.width - r.h, Math.round(y)))
    return r
  }
  const style = (m, r) =>
    'left:' +
    (r.x * 100) / m.w +
    '%;top:' +
    (r.y * 100) / m.h +
    '%;width:' +
    (r.w * 100) / m.w +
    '%;height:' +
    (r.h * 100) / m.h +
    '%'
  function controls(m) {
    const j = m.s.job
    let html = m.deck ? '<div class="dk-deck" style="' + style(m, m.deck) + '"></div>' : ''
    if (m.paper) {
      const cost = m.paint && m.order ? W.road(m.s, j.from, j.to, true).fee : 0
      const title = htmlText(j.name)
      const when = j.delay ? j.delay + ' 天后到账' : '现结'
      const items = m.order
        ? [
            '<b>' + title + ' · ' + m.q.kit[0] + ' × ' + j.count + '</b>',
            W.hm(j.open * 60) + '–' + W.hm(j.close * 60) + '　' + W.zones[j.to][0] + ' 收',
            '运费 ¥' + j.gross + ' · ' + when,
            '垫款 ¥' + j.cost + ' · 出车 ¥' + cost,
          ]
        : ['<b>签收 ' + j.count + ' 笼</b>', '¥' + Bench.pay(m.s, j.gross, j.cost).gross + ' · ' + when]
      html +=
        '<div class="dk-paper" style="' +
        style(m, m.paper) +
        '">' +
        items.map((v) => '<span>' + v + '</span>').join('') +
        '</div>'
    }
    for (const { go, title, r, cls, text } of m.hits) {
      const disabled = go === 'load' && !m.review.open
      const picked = go === 'dockview:select:' + chosen || go === 'dockview:lid:' + lid
      const label = 'aria-label="' + htmlText(title) + '"'
      const marker = picked ? ' aria-pressed="true"' : ''
      html += m.act(
        go,
        text ? '<span>' + text + '</span>' : '',
        'dk-item ' + cls,
        'style="' + style(m, r) + '" ' + label + marker + (disabled ? ' disabled' : '')
      )
    }
    return html
  }
  function kind(el, m) {
    const code = el?.dataset.go
    if (!code)
      return el?.classList.contains('dk-deck') && m.what === 'push' && chosen >= 0 && !m.p.boxes[chosen]
        ? 'position'
        : ''
    const [, key] = code.split(':')
    if (['open', 'shut', 'close', 'reopen', 'mat', 'roll', 'nudge', 'free'].includes(key)) return 'swipe'
    if (key === 'lid') return 'lid'
    if (key === 'blade') return 'blade'
    if (key === 'belt' || (key === 'tie' && code === 'dock:tie:' + m.chosen + '.' + m.p.bands[m.chosen]))
      return 'hook'
    if (key === 'handle' || key === 'cinch') return 'lever'
    if (key === 'push') return 'fork'
    if (key === 'select' && m.what === 'land') return 'box'
    if (key === 'select' && (m.what === 'push' || m.what === 'tie')) {
      const i = Number(code.split(':')[2])
      return m.p.boxes[i] ? 'pull' : 'fork'
    }
    return ''
  }
  function mount(same, still, clock, play) {
    pause()
    const root = document.querySelector('.dk-room')
    if (!root || !scene) return
    const m = scene
    m.model = Motorpool.paintwork(m.s) ? Cargo.rig(m.s, m.p, m.weather) : null
    m.still = still
    const get = (q) => root.querySelector(q)
    const field = get('.dk-field'),
      canvas = get('.dk-yard'),
      talk = get('.dk-talk'),
      note = get('.dk-note')
    const controller = new AbortController()
    const on = (obj, type, fn, capture = false) =>
      obj.addEventListener(type, fn, { capture, signal: controller.signal })
    const active = () => root.isConnected && !root.closest('[inert]') && !document.hidden
    const animate = !still && !matchMedia('(prefers-reduced-motion: reduce)').matches && !root.closest('[inert]')
    const started = performance.now()
    let draw,
      frame,
      tick = 0,
      drag,
      blocked = false
    const over = (e) => document.elementFromPoint(e.clientX, e.clientY)
    const render = () => {
      const progress = animate ? Math.min(1, (performance.now() - started) / 340) : 1
      draw?.(tick, drag?.active ? drag : null, 1 - Math.pow(1 - progress, 3))
    }
    const cancel = () => {
      if (drag) {
        blocked = true
        const { el, id } = drag
        drag = null
        if (el.hasPointerCapture(id)) el.releasePointerCapture(id)
        root.classList.remove('dk-held')
        root.querySelectorAll('.dk-hover').forEach((v) => v.classList.remove('dk-hover'))
        talk.textContent = m.hint
        render()
      }
      note.hidden = true
    }
    const resize = () => {
      if (controller.signal.aborted || !root.isConnected) return
      const { clientWidth: w, clientHeight: h } = root
      if (!w || !h) return
      cancel()
      const focus = field.contains(document.activeElement) ? document.activeElement.dataset.go : null
      draw = DockArt.ready(canvas, m, w, h)
      field.innerHTML = controls(m)
      root.classList.toggle('dk-front', m.front)
      root.classList.toggle('dk-portrait', m.portrait)
      if (focus) get('[data-go="' + focus + '"]')?.focus({ preventScroll: true })
      render()
    }
    const report = (r) => {
      talk.textContent = '车头起第 ' + (r.x + 1) + ' 格，上沿起第 ' + (r.y + 1) + ' 格。'
    }
    const aim = (r) => {
      cursor = m.cursor = r
      const shadow = get('.dk-ghost')
      if (shadow) shadow.style.cssText = style(m, m.area(r))
      report(r)
      render()
    }
    const point = (e) => {
      const b = root.getBoundingClientRect()
      return { x: ((e.clientX - b.left) * m.w) / b.width, y: ((e.clientY - b.top) * m.h) / b.height }
    }
    const location = (x, y) => {
      const r = Dock.shape(0, 0, turn)
      return bounded(m.q, ...m.grid.location(x, y, r))
    }
    const inside = (r, x, y) => r && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h
    const held = (e) => drag && e.pointerId === drag.id
    function move(e) {
      if (!held(e) || !active()) return
      const a = drag
      const { x, y } = point(e)
      const dx = x - a.from.x,
        dy = y - a.from.y
      if (!a.active && Math.hypot(dx, dy) * m.unit < 6) return
      a.active = true
      root.classList.add('dk-held')
      note.hidden = true
      const factor = ['box', 'fork', 'lid', 'blade'].includes(a.kind) && animate ? 0.81 : 1
      a.x = x * factor + a.x * (1 - factor)
      a.y = y * factor + a.y * (1 - factor)
      const target = over(e)?.closest('.dk-item')
      const dest = field.contains(target) ? target : null
      if (a.drop !== dest) {
        a.drop?.classList.remove('dk-hover')
        a.drop = dest
        a.over = dest?.dataset.go || ''
        if (dest && dest !== a.el) dest.classList.add('dk-hover')
      }
      if (a.kind === 'swipe') {
        const v = {
          open: -dy,
          reopen: -dy,
          shut: dy,
          close: m.p.shut ? dx : dy,
          mat: -dx,
          roll: dx,
          nudge: -dx,
          free: dy,
        }[a.key]
        const range =
          m.deck && ['roll', 'mat'].includes(a.key)
            ? m.deck.w - 12
            : a.key === 'nudge' || a.key === 'free' || (a.key === 'close' && m.p.shut)
              ? 40
              : m.door.h * 0.85
        a.amount = Math.min(1, Math.max(0, v / range))
      }
      if (a.kind === 'fork' || a.kind === 'position') {
        a.onDeck = inside(m.deck, x, y)
        a.cursor = location(x, y)
        if (a.onDeck) report(a.cursor)
        else talk.textContent = m.hint
      }
      if (a.kind === 'lever') {
        a.swing = Math.max(-1.85, Math.min(1.09, Math.atan2(x - m.gauge.x, m.gauge.y - y)))
        a.aim = m.gauge.stops.findIndex((t) => Math.hypot(t.x - x, t.y - y) < m.gauge.r * 0.56)
      }
      render()
    }
    function finish(e) {
      if (!held(e)) return
      if (!active()) return cancel()
      move(e)
      const a = drag
      const { x, y } = point(e)
      drag = null
      a.drop?.classList.remove('dk-hover')
      root.classList.remove('dk-held')
      note.hidden = true
      if (!a.active) {
        if (a.kind === 'position') aim(location(x, y))
        return
      }
      blocked = true
      let command = ''
      const step = a.over
      const valid = inside({ x: 0, y: 0, w: m.w, h: m.h }, x, y)
      if (valid) {
        if (a.kind === 'swipe' && a.amount >= (['mat', 'roll'].includes(a.key) ? 0.47 : 0.38))
          command = a.el.dataset.go
        if (a.kind === 'position' && a.onDeck) aim(a.cursor)
        if (a.kind === 'fork' && a.onDeck) {
          chosen = m.chosen = a.index
          cursor = m.cursor = a.cursor
          command = 'dock:push'
        }
        if (a.kind === 'lid' && step.startsWith('dock:stack:')) {
          lid = m.lid = a.index
          command = step
        }
        if (a.kind === 'hook' && step.startsWith('dock:tie:')) command = step
        if (a.kind === 'lever' && a.aim >= 0) command = 'dock:cinch:' + chosen + '.' + a.aim
        if (a.kind === 'box' && (inside(m.land, x, y) || inside(m.park, x, y))) {
          chosen = m.chosen = a.index
          command = inside(m.land, x, y) ? 'dock:land' : 'dock:park'
        }
        if (a.kind === 'pull' && inside(m.apron, x, y)) command = 'dock:pull:' + a.index
        if (a.kind === 'blade' && (step.startsWith('dock:wipe:') || step.startsWith('dock:scrape:')))
          command = step
      }
      if (command) play(command)
      else {
        if (a.kind !== 'position')
          talk.textContent = a.kind === 'swipe' && a.amount > 0 ? '手松早了，还差一截。' : m.hint
        render()
      }
    }
    const keydown = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing || !active()) return
      if (drag) {
        cancel()
        if (e.key !== 'Escape') e.preventDefault()
        return
      }
      if (e.repeat && ['Enter', ' '].includes(e.key)) e.preventDefault()
      const ghost = get('.dk-ghost')
      const dir = { ArrowLeft: [-1, 0], ArrowUp: [0, -1], ArrowRight: [1, 0], ArrowDown: [0, 1] }[e.key]
      if (e.key.toLowerCase() === 'r' && get('.dk-turn[data-go="dockview:rotate"]')) {
        e.preventDefault()
        if (!e.repeat) play('dockview:rotate')
      } else if (ghost && e.target === ghost && (dir || e.key === 'Home' || e.key === 'End')) {
        e.preventDefault()
        aim(
          dir
            ? bounded(m.q, cursor.x + dir[0], cursor.y + dir[1])
            : bounded(m.q, e.key === 'Home' ? 0 : m.q.length, 0)
        )
      } else if (dir) {
        const names = ['dk-ring', 'dk-tooth', 'dk-box', 'dk-fork', 'dk-crate', 'dk-lid']
        const group = names.find((n) => e.target.classList.contains(n))
        if (!group) return
        const choices = [...field.querySelectorAll('.' + group)]
        e.preventDefault()
        choices[(choices.indexOf(e.target) + dir[0] + dir[1] + choices.length) % choices.length]?.focus()
      }
    }
    function down(e) {
      if (e.button !== 0 || !e.isPrimary || !active() || drag) return
      blocked = false
      const el = e.target.closest('.dk-item,.dk-deck')
      if (!el || el.disabled) return
      const method = kind(el, m)
      if (!method) return
      const [, key, n] = el.dataset.go?.split(':') || []
      const from = point(e)
      drag = {
        el,
        key,
        index: n === undefined ? chosen : +n,
        kind: method,
        id: e.pointerId,
        from,
        ...from,
        active: false,
        over: '',
        amount: 0,
      }
      el.setPointerCapture(e.pointerId)
    }
    function hover(e) {
      if (drag || !active()) return
      const el = e.target.closest('.dk-item')
      if (!el || el.disabled || el.firstElementChild) {
        note.hidden = true
        return
      }
      note.hidden = false
      note.textContent = el.getAttribute('aria-label')
      const b = el.getBoundingClientRect()
      note.style.left =
        Math.max(
          4,
          Math.min(root.clientWidth - note.offsetWidth - 4, b.left + (b.width - note.offsetWidth) / 2)
        ) + 'px'
      note.style.top = Math.max(52, b.top - note.offsetHeight - 4) + 'px'
    }
    on(root, 'pointerdown', down)
    on(root, 'pointermove', move)
    on(root, 'pointerup', finish)
    on(root, 'pointercancel', cancel)
    on(root, 'lostpointercapture', cancel)
    on(root, 'pointerover', (e) => {
      if (e.pointerType === 'mouse') hover(e)
    })
    on(root, 'pointerleave', () => {
      note.hidden = true
    })
    on(root, 'keydown', keydown)
    on(root, 'focusin', (e) => {
      if (e.target.matches(':focus-visible')) hover(e)
    })
    on(root, 'focusout', () => {
      note.hidden = true
    })
    on(
      root,
      'click',
      (e) => {
        if (blocked && e.detail && e.isTrusted) {
          blocked = false
          e.preventDefault()
          e.stopImmediatePropagation()
          return
        }
        if (e.target.closest('.dk-crate') && lid < 0) {
          e.stopImmediatePropagation()
          talk.textContent = '先从架上取一件' + m.q.kit[1] + '。'
        }
      },
      true
    )
    for (const name of ['blur', 'pagehide']) on(window, name, cancel)
    for (const name of ['visibilitychange', 'freeze']) on(document, name, cancel)
    const observer = new ResizeObserver(() => {
      if (Math.abs(root.clientWidth - m.w * m.unit) > 1 || Math.abs(root.clientHeight - m.h * m.unit) > 1)
        resize()
    })
    resize()
    observer.observe(root)
    const district = CampPixel.image(m.zone)
    if (!district.complete) on(district, 'load', resize)
    if (!document.fonts.check('12px "Fusion Pixel SC"'))
      document.fonts.load('12px "Fusion Pixel SC"').then(resize)
    if (animate) {
      root.classList.add('dk-live')
      if (!same || ['open', 'roll', 'mat', 'load'].includes(motion)) root.classList.add('dk-enter')
      let last = 0
      const update = (now) => {
        if (!root.isConnected || controller.signal.aborted) return
        if (active() && now - last > (now - started < 380 ? 39 : 92)) {
          last = now
          tick++
          if (!drag?.active) render()
        }
        frame = requestAnimationFrame(update)
      }
      frame = requestAnimationFrame(update)
    }
    stop = () => {
      controller.abort()
      observer.disconnect()
      cancelAnimationFrame(frame)
    }
    if (motion)
      queueMicrotask(() => {
        if (!active() || !document.activeElement?.matches(':focus-visible')) return
        const selector =
          m.what === 'push'
            ? '.dk-ghost, .dk-fork'
            : m.what === 'stack'
              ? lid >= 0
                ? '.dk-crate'
                : '.dk-lid'
              : m.what === 'land'
                ? '.dk-free, .dk-deliver'
                : m.gauge
                  ? '.dk-tooth'
                  : '.dk-handle, .dk-spool, .dk-ring'
        const item = get(selector)
        if (item && (document.activeElement.closest('header') || get('.dk-ghost') || m.motion === 'lid'))
          (get('.dk-ghost') || item).focus({ preventScroll: true })
      })
    motion = ''
  }
  globalThis.DockRoom = Object.freeze({ enter, view, select, value, confirm, after, mount, pause })
})()
