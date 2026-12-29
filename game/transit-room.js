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
    const isMain = u.run === 'main'
    const opposite = isMain
      ? hit(
          'across',
          'transit:cross',
          '走到对面 · ' + other.dir,
          line(
            '⇄ 对面 · ' + number(other.number),
            other.dir + (other.special ? ' ' + W.clock(other.depart) : ' 方向')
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
        line(number(q.number) + ' · ' + q.dir, timetable) +
        '<em>展开线路图　↗</em>',
      'm'
    )
    const canWait = q.closed && !q.special
    const nextBus = canWait ? '候车至 ' + W.clock(q.first) : q.closed ? '换普通线' : '上车　' + price(q.fare)
    const action = q.closed ? (q.special ? 'transit:line:1' : 'transit:wait') : 'transit:hail'
    const bus =
      hit('door', action, nextBus + ' · ' + q.dir, '<span>' + esc(nextBus) + '</span>', 'enter') +
      hit('front', '', '', line(number(q.number) + '　' + q.dir, head + (q.closed ? '' : W.clock(q.depart))))
    const tea = s.journey.stopped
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
      hit('lostboard', '', '', line(u.lost === 'miss' ? '过站 · ' + u.station : '反向终点', '回 ' + u.station)) +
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
    t.plans = canPlan ? Transit.options(s).map((_, i) => Transit.prediction(s, u, i)) : [t.q]
    const signs = t.plans
      .map((q, i) => {
        const current = !canPlan || u.plan === i
        const from = q.route.list[0],
          end = q.route.list.at(-1)
        const action = current ? 'transitview:map' : 'transit:line:' + i
        const last = q.special ? '08:05' : W.clock(q.last)
        const via = q.change
          ? '换 ' + number(q.change.number) + '  ' + boardTime(q.change)
          : q.special
            ? '早班接驳'
            : '直达'
        return (
          '<div class="ts-track track-' +
          i +
          (current ? ' ts-chosen' : '') +
          '">' +
          '<div class="ts-caption">' +
          number(q.code) +
          '　' +
          price(q.fare) +
          '　末 ' +
          last +
          '<em>' +
          (current ? '● 本线' : '○ 改乘') +
          '</em></div>' +
          '<div class="ts-first">' +
          line(name(canPlan ? from : q.from), boardTime(q) + ' 上车') +
          '</div>' +
          hit(
            'route' + i,
            action,
            current ? '回站台' : '改走' + name(q.to),
            line(q.change ? name(q.to) : via, q.change ? via : current ? '回站台' : '选这班'),
            String(i + 1)
          ) +
          '<div class="ts-last">' +
          line(name(end), q.closed ? '已收车' : q.arrival ? W.clock(q.arrival) + ' 到' : q.dir) +
          '</div></div>'
        )
      })
      .join('')
    return signs + hit('leave', 'transitview:map', '收起线路图', '‹ 回站台', 'm')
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
    const walk = hit('walker', '', '', '')
    return signs + lanes + signal + pace + walk + (u.lost ? '' : leave(u.foot.step ? '折回' : '离开'))
  }
  function payment(s, u, t) {
    const q = t.q
    const issue =
      q.fare * 100 > s.l.cash
        ? '余额不足'
        : q.fare * 100 > (s.l.notes || 0) && !Purse.chargeable(s)
          ? '付款码没亮'
          : ''
    const notes = Purse.paperPart(s, 100 * q.fare)
    const token = !q.fare ? '换乘票' : notes === 100 * q.fare ? '现钞' : notes ? '现金和付款码' : '付款码'
    t.token = token
    t.notes = notes
    return (
      hit('fare', '', '', line(number(q.number) + '　' + q.dir, (q.wrong ? '反向 · ' : '') + price(q.fare))) +
      hit(
        'pad',
        card ? 'transit:tap' : 'transitview:ready',
        card ? '刷卡' + price(q.fare) : '取出' + token,
        '<span>' + esc(issue || (card ? '贴近感应区' : q.fare ? '刷卡' : '验票')) + '</span>',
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
      t.stops
        .map(
          (r, i) =>
            '<span class="' +
            (u.cursor === i ? 'ts-next' : i < u.cursor ? 'ts-past' : '') +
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
      t.z = q.from
      place = q.here
      goal = q.transfer && u.run === 'main' ? name(q.to) + ' 换乘' : u.run === 'home' ? name(u.from) : goal
      if (mode === 'stop') content = platform(s, u, t)
      else if (mode === 'lost') {
        t.z = u.lostZone
        place = Transit.street(t.z, (t.z + 3) % 6)
        content = lost(s, u)
      } else if (mode === 'reader') content = payment(s, u, t)
      else if (mode === 'map') content = map(s, u, t)
      else {
        t.stops = Transit.stops(s, u)
        t.z = t.stops[u.cursor].z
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
    const stay = u.kind === 'bus' && u.run === 'main' && t.q?.transfer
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
    const hint = mode === 'map' ? '' : u.hint || (Frost.impaired(s) ? '手脚冻得发僵。' : '')
    next = t
    return [
      t.title,
      '<section class="ts-scene ts-' +
        mode +
        (t.c?.far ? ' ts-far ts-walk' + u.foot.lane : '') +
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
      suspended = false
    const resize = () => {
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
        drag.progress = Math.max(
          0,
          Math.min(t.c.lanes[drag.lane].blocked ? 0.3 : 1, -dy / root.clientHeight / (t.c.far ? 0.18 : 0.24))
        )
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
        const lane = p.x < 0.5 ? 0 : 1
        if (p.y < held.start.y - 0.08 && p.y < (t.c.far ? 0.46 : 0.67) && p.y > 0.08)
          send($('lane' + lane).dataset.go)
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
          document.hidden
        )
          return
        const key = e.key.toLowerCase()
        if (key === 'escape') clear()
        if (
          drag ||
          (['enter', ' '].includes(key) &&
            root.contains(document.activeElement) &&
            document.activeElement?.matches('button'))
        )
          return
        const btn = Array.from(root.querySelectorAll('button[data-key]')).find((el) => el.dataset.key === key)
        if (btn) {
          e.preventDefault()
          if (!e.repeat) btn.click()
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
