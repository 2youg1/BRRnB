;(() => {
  'use strict'
  let board = false,
    card = false,
    cleanup,
    next,
    motion
  const name = Transit.zone
  const price = (fare) => (fare ? '¥' + fare : '换乘免票')
  const esc = (s) => htmlText(String(s))
  const number = (id) => (id === '早班' ? '早班车' : id + ' 路')
  const line = (title, detail) =>
    '<b>' + esc(title) + '</b>' + (detail ? '<small>' + esc(detail) + '</small>' : '')
  function hit(part, action, text, content = '', key = '') {
    const tag = action ? 'button' : 'div'
    return (
      '<' +
      tag +
      ' class="ts-' +
      part +
      '" data-part="' +
      part +
      '" ' +
      (action ? 'data-go="' + action + '" aria-label="' + esc(text) + '"' : '') +
      (key ? ' data-key="' + key + '"' : '') +
      '>' +
      content +
      '</' +
      tag +
      '>'
    )
  }
  const leave = (label = '回街边') => hit('leave', 'transit:leave', label, '‹ ' + label, 'x')
  const boardTime = (q) => (q.closed ? '停运' : W.clock(q.depart))
  function platform(s, u, t) {
    const q = t.q
    const other = Transit.service(s, { ...u, side: 1 - u.side })
    t.other = other
    const isMain = u.run === 'main'
    const opposite = isMain
      ? hit(
          'across',
          'transit:cross',
          '走到对面 · ' + other.dir,
          line(
            '← ' + number(other.number) + '　' + other.dir,
            '过街 · 对面 ' + (other.closed ? '已收车' : W.clock(other.depart))
          ),
          'c'
        )
      : ''
    const head = q.closed
      ? q.special
        ? '早班已开'
        : '末班已过'
      : q.depart + 14 * 60 >= q.last && !q.special
        ? '末班 '
        : '到站 '
    const timetable = q.special ? '07:05　08:05' : '首 ' + W.clock(q.first) + '　末 ' + W.clock(q.last)
    const map = hit(
      'poster',
      'transitview:map',
      '查看线路与换乘时刻',
      '<strong>' +
        esc(q.stop) +
        '</strong>' +
        line((q.special ? '早班' : number(q.number)) + ' › ' + q.dir, timetable) +
        '<em>展开线路图　↗</em>',
      'm'
    )
    const nextBus = q.idle
      ? '候车 ' + Math.min(30, Math.ceil(q.wait)) + ' 分'
      : q.closed
        ? '换普通线'
        : '上车　' + price(q.fare)
    const action = q.idle ? 'transit:wait' : q.closed ? 'transit:line:1' : 'transit:hail'
    const duration = Math.ceil(q.wait + q.walk)
    const countdown =
      (duration >= 60 ? Math.floor(duration / 60) + '时' : '') + (duration % 60 ? (duration % 60) + '分' : '')
    const time = q.idle
      ? (q.closed ? '末班已过' : '首班未到') + ' · 等' + countdown
      : head + (q.closed ? '' : W.clock(q.depart))
    const bus =
      hit('door', action, nextBus + ' · ' + q.dir, '<span>' + esc(nextBus) + '</span>', 'enter') +
      hit('front', '', '', line(number(q.number) + '　' + q.dir, time))
    const tea = !Transit.tea(s)
      ? ''
      : hit('warm', 'transit:warm', '暖房歇脚 30 分钟', '<span>暖房 30分</span>', 'h')
    const grid = Shangnanze.network(W.zones, W.forecast({ ...s, t: u.started }).storm)
    const km = q.route.list.slice(u.at + 1).reduce((n, z, i) => n + grid[q.route.list[i + u.at]][z].km, 0)
    const foot =
      u.run === 'home'
        ? ''
        : hit(
            'foot',
            'transit:foot',
            '步行去' + (isMain ? name(u.to) : u.station),
            '<span>步行 ' + (isMain ? km + ' 公里' : '12 分钟') + '</span>',
            'f'
          )
    return opposite + map + bus + tea + foot + (u.lost ? '' : leave())
  }
  function lost(s, u) {
    return (
      hit('lostboard', '', '', line(u.lost === 'miss' ? '坐过了一站' : '反向终点', '回 ' + u.station)) +
      hit(
        'across',
        'transit:return',
        '过街乘返程车',
        line('对面 · 返程车', '返程票 ' + price(Transit.half(s, u))),
        'c'
      ) +
      hit('foot', 'transit:foot', '走回' + u.station, line('步行 12 分', '回 ' + u.station + ' ›'), 'f')
    )
  }
  function map(s, u, t) {
    const canPlan = !u.at && u.run === 'main'
    const choices = canPlan ? Transit.options(s).map((_, i) => i) : [u.plan]
    t.plans = choices.map((i) => {
      const use = canPlan ? Transit.prediction(s, u, i) : null
      const side = use?.side ?? t.q.side
      const cross = side !== u.side
      const when = canPlan || !cross ? s : { ...s, t: s.t + 120 }
      const step = { ...u, side, plan: i }
      const line = Transit.stops(s, step)
      const q = use || Transit.service(when, step)
      const other = q.transfer ? { ...step, at: q.end } : null
      const next = q.change || (other && Transit.service(s, { ...other, side: Transit.service(s, other).side }))
      const rest = next ? Transit.stops(s, { ...other, side: next.side }) : []
      const arrival = q.arrival || q.depart + 60 * line.reduce((n, l) => n + l.min, 0)
      return { ...q, line, rest, cross, next, arrival, current: i === u.plan }
    })
    const signs = t.plans
      .map((q, i) => {
        const { current, line: stops, next, rest } = q
        const action = current ? 'transitview:map' : 'transit:line:' + choices[i]
        const last = q.special ? '08:05' : W.clock(q.last)
        const via = next ? '换 ' + number(next.number) + '  ' + boardTime(next) : q.special ? '早班接驳' : '直达'
        const place = next ? name(q.to) : q.special ? q.stop : via
        const title = q.cross ? '对面' : '本站'
        const dots = (ls, from, span) =>
          ls
            .slice(0, -1)
            .map((r, k) => {
              const at = from + (span * (k + 1)) / ls.length
              return '<i class="ts-dot" style="left:' + at + '%">' + esc(r.name) + '</i>'
            })
            .join('')
        return (
          '<div class="ts-track track-' +
          i +
          (current ? ' ts-chosen' : '') +
          '">' +
          '<div class="ts-caption">' +
          '<strong>' +
          number(q.code) +
          '</strong>　' +
          price(q.fare) +
          '　末 ' +
          last +
          '<span>' +
          (q.special ? '早班接驳' : '首 ' + W.clock(q.first) + '　约 ' + q.freq + ' 分一班') +
          '</span>' +
          '<em>' +
          (current ? '● 本线' : '○ 改乘') +
          '</em></div>' +
          dots(stops, 15, next ? 35 : 70) +
          dots(rest, 50, 35) +
          '<div class="ts-first">' +
          line(q.here, title + ' ' + boardTime(q)) +
          '</div>' +
          hit(
            'route' + i,
            action,
            current ? '回站台' : '改走' + name(q.to),
            '<div class="ts-middle">' + line(place, next ? via : current ? '回站台' : '选这班') + '</div>',
            String(i + 1)
          ) +
          '<div class="ts-last">' +
          line(next ? name(u.to) : q.dir, q.closed ? '已收车' : W.clock(q.arrival) + ' 到') +
          '</div></div>'
        )
      })
      .join('')
    const q = t.plans[0]
    const poster =
      canPlan && t.plans.length > 1
        ? '<div class="ts-legend">● 车站　◎ 换乘　▶ 行车方向</div>'
        : '<div class="ts-adhesive">' +
          line(
            '往 ' + q.dir,
            (q.cross ? '请过街，坐对面站台的车。' : '在这边等车。') + (q.fare ? '' : '换乘请出示票根。')
          ) +
          '<em>' +
          [q.here, ...q.line.map((l) => l.name)].map(esc).join('　›　') +
          '</em>' +
          '</div>'
    return signs + poster + hit('leave', 'transitview:map', '收起线路图', '‹ 回站台', 'm')
  }
  function crossing(s, u, t) {
    const c = t.c
    const labels = { van: '卸货', cones: '施工', red: '红灯', ice: '薄冰' }
    const signs = c.lanes
      .map((l, i) =>
        hit(
          'sign' + i,
          '',
          '',
          line(
            (i ? '' : '‹ ') + l.name.replace(/站台$/, '') + (i ? ' ›' : ''),
            i === c.direct ? c.via || '直行' : '支巷绕行'
          )
        )
      )
      .join('')
    const lanes = c.lanes
      .map((l, i) =>
        hit(
          'lane' + i,
          'transit:step:' + i + '-' + u.serial,
          (i ? '右行' : '左行') + ' ' + (labels[l.issue] || '通行') + ' ' + l.name,
          '<span>' + esc(labels[l.issue] || '↑') + '</span>',
          i ? 'arrowright' : 'arrowleft'
        )
      )
      .join('')
    const signal = c.lanes.some((l) => l.issue === 'red')
      ? hit('signal', 'transit:light', '按过街灯', '<span>按灯</span>', 'l')
      : ''
    const pace = hit(
      'pace',
      'transit:pace',
      '换步速 · ' + ['慢走', '常步', '快走'][u.pace + 1],
      '<span>' + ['慢走', '常步', '快走'][u.pace + 1] + ' ⇆</span>',
      'p'
    )
    const f = u.foot
    const aim = f.side ?? (c.far ? f.lane : c.direct)
    const walk = hit('walker', 'transit:step:' + aim + '-' + u.serial + '-1', '拖动过街 · 迈一步', '', 'arrowup')
    const back = f.progress
      ? hit('retreat', 'transit:retreat:' + u.serial, '退回路沿', '↓ 退回', 'arrowdown')
      : ''
    return (
      signs + lanes + signal + pace + walk + back + (u.lost ? '' : leave(f.step || f.progress ? '折回' : '离开'))
    )
  }
  function payment(s, u, t) {
    const q = t.q
    const amount = 100 * q.fare
    const notes = Math.min(s.l.notes || 0, Purse.paperPart(s, amount))
    t.dark = notes < amount && !Purse.chargeable(s)
    t.issue = amount > s.l.cash ? '余额不足' : t.dark ? '付款码没亮' : ''
    const token = !q.fare ? '换乘票' : notes === 100 * q.fare ? '现钞' : notes ? '现金和付款码' : '付款码'
    const action = !q.fare ? '验票' : token === '现钞' ? '投钞' : '刷卡'
    t.token = token
    t.notes = notes
    return (
      hit('fare', '', '', line(number(q.number) + '　' + q.dir, (q.wrong ? '反向 · ' : '') + price(q.fare))) +
      hit(
        'pad',
        card ? 'transit:tap' : 'transitview:ready',
        card ? action + price(q.fare) : '取出' + token,
        '<span>' + esc(t.issue || (card ? (token === '现钞' ? '送进投钞口' : '贴近感应区') : action)) + '</span>',
        'enter'
      ) +
      hit('card', 'transitview:card', token, '<span>' + esc(token) + '</span>', 'a') +
      hit('drop', 'transit:drop', '退到站台', '‹ 退回站台', 'x')
    )
  }
  function cabin(s, u, t) {
    const q = t.q
    const door = u.phase === 'doors'
    const early = u.cursor < t.stops.length - 1
    const stop = t.stops[u.cursor]
    const actual = u.over ? Transit.street(stop.z, (stop.z + 3) % 6) : stop.name
    const message = door ? '到站　' : u.bell ? '停车　' : '下站　'
    const route = hit('display', '', '', line(message + actual, number(q.number) + '　往 ' + q.dir))
    const bell =
      door || u.bell
        ? hit('bell', '', '', '<span>下车灯</span>')
        : hit('bell', 'transit:bell', '按停车铃', '<span>停车铃</span>', 'b')
    const action = door ? (early ? 'transit:stay' : '') : 'transit:roll:' + u.serial
    const rail = hit(
      'rail',
      action,
      '拉住扶环 · 继续行车',
      action ? '<span>' + (door ? '留在车上' : u.bell ? '扶稳靠站' : '拉环前行') + '</span>' : '',
      ' '
    )
    const out = door ? hit('out', 'transit:out', '下车 · ' + actual, '<span>下车 ›</span>', 'enter') : ''
    const back =
      door && early ? hit('back', 'transit:home', '去对面折返', '‹ 折返 ' + price(Transit.half(s, u)), 'r') : ''
    const itinerary = hit(
      'itinerary',
      '',
      '',
      (u.over ? t.stops.slice(-1).concat({ name: actual }) : t.stops)
        .map(
          (r, i) =>
            '<span class="' +
            (u.over ? (i ? 'ts-next' : 'ts-past') : u.cursor === i ? 'ts-next' : i < u.cursor ? 'ts-past' : '') +
            '">' +
            esc(r.name) +
            '</span>'
        )
        .join('')
    )
    return route + bell + rail + out + back + itinerary
  }
  function view(s) {
    const u = s.transitShift
    const mode = board && u.phase === 'stop' ? 'map' : u.phase
    const t = { s, u, mode, card, motion }
    let content,
      place,
      goal = name(u.to)
    if (mode === 'street') {
      t.c = Transit.crossing(s, u)
      place = name(t.c.z)
      t.z = t.c.z
      goal = t.c.name
      content = crossing(s, u, t)
    } else {
      t.q = Transit.service(s, u)
      const q = t.q
      t.z = q.platformZone
      place = q.here
      goal = q.transfer && u.run === 'main' ? name(q.to) + ' 换乘' : u.run === 'home' ? name(u.from) : goal
      if (u.lost) goal = u.station
      if (mode === 'stop') content = platform(s, u, t)
      else if (mode === 'lost') {
        t.z = u.lostZone
        place = u.lost === 'wrong' ? q.local : Transit.street(t.z, (t.z + 3) % 6)
        content = lost(s, u)
      } else if (mode === 'reader') content = payment(s, u, t)
      else if (mode === 'map') content = map(s, u, t)
      else {
        t.stops = Transit.stops(s, u)
        t.z = t.stops[u.cursor].z
        place =
          mode === 'doors'
            ? u.over
              ? Transit.street(t.z, (t.z + 3) % 6)
              : t.stops[u.cursor].name
            : t.stops[u.cursor - 1]?.name || q.here
        content = cabin(s, u, t)
      }
    }
    t.w = W.weather(s, s.t, t.z)
    t.title =
      mode === 'street'
        ? '过街'
        : mode === 'map'
          ? '换乘线路图'
          : mode === 'reader'
            ? '前门'
            : mode === 'ride' || mode === 'doors'
              ? '公交车窗'
              : '公交站'
    const stay = u.kind === 'bus' && !u.lost && u.run === 'main' && t.q?.transfer
    const info =
      '<div class="ts-watch">' +
      '<b><i>' +
      esc(place) +
      '　</i>' +
      W.clock(s.t) +
      '　' +
      t.w.sky +
      ' ' +
      Math.round(t.w.temp) +
      '°</b><small>往 <i>' +
      esc(stay ? name(u.to) + ' · ' : '') +
      '</i>' +
      esc(goal) +
      '</small>' +
      '</div>'
    const cold =
      t.q?.idle && mode === 'stop'
        ? '等首班 ' + W.clock(t.q.first) + '。' + (t.w.feel <= 0 ? '风里挨冻。' : '站台露天。')
        : ''
    const hint = mode === 'map' ? '' : u.hint || cold || (Frost.impaired(s) ? '手脚冻得发僵。' : '')
    next = t
    return [
      t.title,
      '<section class="ts-scene ts-' +
        mode +
        (t.c?.far ? ' ts-far ts-walk' + u.foot.lane : '') +
        (t.c && u.foot.progress ? ' ts-walking ts-on' + u.foot.side : '') +
        (mode === 'stop' && (t.q.closed || t.q.idle) ? ' ts-closed' : '') +
        '" aria-label="' +
        t.title +
        '"><canvas aria-hidden="true"></canvas>' +
        (mode === 'map' ? '<div class="ts-name">上南泽公交　换乘图</div>' : info) +
        content +
        '<div class="ts-hint" aria-live="polite">' +
        esc(hint) +
        '</div></section>',
    ]
  }
  function after(old, s, args) {
    board = false
    card = false
    motion = {
      previous: old.transitShift,
      action: args[1],
      z: old.transitShift?.phase === 'ride' ? Transit.stops(old)[old.transitShift.cursor].z : old.loc,
    }
  }
  function pause() {
    cleanup?.()
    cleanup = null
    motion = null
  }
  function enter() {
    pause()
    board = false
    card = false
  }
  function select(s, a) {
    motion = null
    if (a === 'map') board = !board
    if (a === 'card' || a === 'ready') card = !card
  }
  function mount(same, still, _clock, send) {
    cleanup?.()
    const t = next,
      root = document.querySelector('.ts-scene')
    motion = null
    if (!root || !t) return
    const events = new AbortController()
    const on = (el, type, handler, options = {}) =>
      el.addEventListener(type, handler, { ...options, signal: events.signal })
    const reduced = still || matchMedia('(prefers-reduced-motion:reduce)').matches
    const tip = root.querySelector('.ts-hint')
    const $ = (key) => root.querySelector('[data-part="' + key + '"]')
    let art,
      drag,
      over = '',
      dirty = true,
      elapsed = 0,
      frame,
      last,
      clock = 0,
      swallow = false,
      suspended = false,
      tabbed = false
    const resize = () => {
      if (t.c && t.u.foot.progress) {
        const f = t.u.foot
        const el = $('walker')
        const y = t.c.far ? 56.5 - 5.55 * f.progress : 92 - 8.95 * f.progress
        el.style.left = (f.side ? 75 : 25) + '%'
        el.style.top = 'calc(' + y + '% - ' + el.offsetHeight / 2 + 'px)'
      }
      art = TransitArt.create(root, t, reduced)
      dirty = true
    }
    const render = (time) => {
      if (!root.isConnected || events.signal.aborted) return
      if (!suspended && !document.hidden) {
        const dt = last ? Math.min(85, time - last) : 0
        elapsed += dt
        if (dirty || (!reduced && elapsed - clock >= 48)) {
          art?.paint(elapsed, drag, over)
          dirty = false
          clock = elapsed
        }
      }
      last = time
      frame = requestAnimationFrame(render)
    }
    const image = CampPixel.image(t.z)
    if (!image.naturalWidth) on(image, 'load', resize, { once: true })
    const ro = new ResizeObserver(resize)
    ro.observe(root)
    resize()
    render(performance.now())
    const clear = () => {
      if (drag) swallow = true
      drag = null
      dirty = true
      over = ''
      root.classList.remove('ts-dragging')
    }
    const sleep = () => {
      suspended = true
      clear()
      swallow = true
    }
    const wake = () => {
      suspended = false
      last = 0
      dirty = true
    }
    on(window, 'blur', sleep)
    on(window, 'focus', wake)
    on(window, 'pagehide', sleep)
    on(window, 'pageshow', wake)
    on(document, 'freeze', sleep)
    on(document, 'resume', wake)
    on(document, 'visibilitychange', () => (document.hidden ? sleep() : wake()))
    on(root, 'pointerover', (e) => {
      over = e.target.closest('[data-part]')?.dataset.part || ''
      dirty = true
    })
    on(root, 'pointerout', () => {
      over = ''
      dirty = true
    })
    on(
      root,
      'click',
      (e) => {
        if (swallow && e.detail) {
          e.preventDefault()
          e.stopPropagation()
          swallow = false
        }
      },
      { capture: true }
    )
    const inside = (key, e, margin = 0) => {
      const r = $(key)?.getBoundingClientRect()
      return (
        r &&
        e.clientX > r.left - margin &&
        e.clientX < r.right + margin &&
        e.clientY > r.top - margin &&
        e.clientY < r.bottom + margin
      )
    }
    const point = (e) => {
      const b = root.getBoundingClientRect()
      return { x: (e.clientX - b.left) / b.width, y: (e.clientY - b.top) / b.height }
    }
    on(root, 'pointerdown', (e) => {
      if (e.button !== 0 || !e.isPrimary || drag) return
      wake()
      swallow = false
      const key = e.target.closest('[data-part]')?.dataset.part
      let kind =
        key === 'walker'
          ? 'walk'
          : key === 'card'
            ? 'card'
            : key === 'rail' && t.u.phase === 'ride'
              ? 'rail'
              : null
      if (!key && t.mode === 'ride' && point(e).y > 0.22) kind = 'wipe'
      if (!kind) return
      drag = { kind, id: e.pointerId, start: point(e), ...point(e), moved: false, pull: 0 }
      e.target.setPointerCapture(e.pointerId)
      dirty = true
    })
    on(root, 'pointermove', (e) => {
      if (!drag || drag.id !== e.pointerId) return
      Object.assign(drag, point(e))
      const dx = (drag.x - drag.start.x) * root.clientWidth
      const dy = (drag.y - drag.start.y) * root.clientHeight
      if (!drag.moved && Math.hypot(dx, dy) < 5) return
      drag.moved = true
      root.classList.add('ts-dragging')
      if (drag.kind === 'wipe') art.wipe(drag)
      if (drag.kind === 'rail')
        drag.pull = Math.max(0, Math.min(1.2, dy / Math.min(85, root.clientHeight * 0.13)))
      if (drag.kind === 'card') drag.ready = inside('pad', e, 17)
      if (drag.kind === 'walk') {
        drag.lane = drag.x < 0.5 ? 0 : 1
        const f = t.u.foot
        const span = root.clientHeight * (t.c.far ? 0.222 : 0.358)
        const distance = -dy / span
        const remain = f.side === drag.lane ? 4 - f.progress : 4
        drag.steps = Math.max(0, Math.min(remain, Math.round(distance * 4.6)))
        drag.retreat = !!f.progress && dy > span * 0.21
        drag.progress = drag.retreat
          ? 0
          : Math.max(0, Math.min(t.c.lanes[drag.lane].blocked ? 0.15 : 1, distance + 1 - remain / 4))
      }
      dirty = true
    })
    on(root, 'pointerup', (e) => {
      if (!drag || drag.id !== e.pointerId) return
      const held = drag
      drag = null
      clear()
      if (!held.moved) return
      swallow = true
      const p = point(e)
      if (p.x <= 0 || p.x >= 1 || p.y <= 0 || p.y >= 1) return
      if (held.kind === 'wipe') return
      if (held.kind === 'card') {
        if (inside('pad', e, 17)) send('transit:tap')
        else tip.textContent = '没对准读卡区。'
      }
      if (held.kind === 'rail') {
        if (held.pull > 0.6 && Math.abs(p.x - held.start.x) < 0.23) send($('rail').dataset.go)
        else tip.textContent = '扶环弹了回去。'
      }
      if (held.kind === 'walk') {
        if (held.retreat) send($('retreat').dataset.go)
        else if (held.steps && p.y > 0.06)
          send($('lane' + held.lane).dataset.go + (held.steps === 4 ? '' : '-' + held.steps))
      }
    })
    on(root, 'pointercancel', () => {
      clear()
      swallow = true
    })
    on(root, 'lostpointercapture', (e) => {
      if (drag?.id === e.pointerId) clear()
    })
    on(
      document,
      'keydown',
      (e) => {
        if (
          e.defaultPrevented ||
          e.ctrlKey ||
          e.metaKey ||
          e.altKey ||
          e.isComposing ||
          !root.isConnected ||
          suspended ||
          document.hidden
        )
          return
        const key = e.key.toLowerCase()
        if (key === 'escape') clear()
        if (key === 'tab') tabbed = true
        if (e.repeat && ['enter', ' '].includes(key)) {
          e.preventDefault()
          return
        }
        if (
          drag ||
          (['enter', ' '].includes(key) &&
            (tabbed || root.contains(document.activeElement)) &&
            document.activeElement?.matches('button'))
        )
          return
        const btn = Array.from(root.querySelectorAll('button[data-key]')).find((el) => el.dataset.key === key)
        if (btn) {
          e.preventDefault()
          if (e.repeat) return
          if (e.shiftKey && ['lane0', 'lane1'].includes(btn.dataset.part)) send(btn.dataset.go + '-1')
          else btn.click()
        }
      },
      { capture: true }
    )
    cleanup = () => {
      events.abort()
      ro.disconnect()
      cancelAnimationFrame(frame)
      clear()
      art = null
    }
  }
  globalThis.TransitRoom = Object.freeze({ enter, pause, view, select, mount, after, confirm: () => null })
})()
