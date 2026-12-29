;(() => {
  'use strict'
  const R = Hike,
    A = HikeArt
  const { round, min, max, abs } = Math
  let state,
    release,
    album = -1,
    lastAction = '',
    stride
  const call = (u, a, ...fields) => 'hike:' + a + ':' + [u.serial, ...fields].join('.')
  const btn = (k, label, style, extra = '') =>
    '<button class="hk-' + style + '" data-go="' + k + '" ' + extra + '>' + label + '</button>'
  const clamp = (v, a, b) => max(a, min(b, round(v)))
  function pause() {
    release?.()
    release = null
  }
  function enter() {
    pause()
    album = -1
    lastAction = ''
    stride = null
  }
  function after(old, s, args) {
    lastAction = args[1]
    stride = lastAction === 'move' ? { u: R.ready(old), to: Number(args[2].split('.')[1]) } : null
  }
  function select(s, a, b) {
    album = a === 'book' ? +b : -1
    stride = null
    lastAction = a
  }
  function reject(text) {
    const el = document.querySelector('.hk-world output')
    if (!el) return false
    el.classList.add('hk-error')
    el.textContent = text
    return true
  }
  function hud(z, at, a) {
    return (
      '<div class="hk-hud"><b>' +
      R.title(z) +
      '</b>　' +
      W.clock(at) +
      '　' +
      a.w.sky +
      ' ' +
      a.w.temp +
      '°　' +
      a.w.dir +
      ' ' +
      a.w.wind +
      ' m/s</div>'
    )
  }
  function label(s, u) {
    if (s.loaded) return '工单还没签收。'
    if (R.urgent(s)) return (Exposure.warning(s) || '手指冰凉。') + '就近出救护口。'
    if (u.progress) return '沿脚下的路拖动，或点路牌走到头。'
    if (u.node) return '举起相机找' + R.subject(s.loc, u.node, s.t)[1] + '。'
    if (u.far) return '走回街口了。出步道，或者再看一眼。'
    const first = s.hikeAlbum?.findLast(([z]) => z === s.loc)
    return first
      ? '上回拍了' + R.subject(s.loc, first[1], first[2])[1] + '。这回走哪条？'
      : '点路牌或拖人上路，去拍' + R.subject(s.loc, 1, s.t)[1] + '。'
  }
  function view(s) {
    state = s
    const z = s.loc,
      u = R.ready(s),
      a = R.air(s)
    let body
    if (album >= 0 || u.proof !== undefined) {
      const i = album >= 0 ? album : s.hikeAlbum.length - 1
      const [where, n, t] = s.hikeAlbum[i],
        sub = R.subject(where, n, t)
      const weather = R.air(s, t, where).w
      body =
        '<div class="hk-dark hk-book"><figure><canvas width="320" height="200"></canvas><figcaption><strong>' +
        sub[1] +
        '</strong>　' +
        W.when(t) +
        ' · ' +
        R.title(where) +
        ' · ' +
        weather.sky +
        '<p>' +
        sub[2] +
        '</p></figcaption></figure><div class="hk-pages">' +
        (album >= 0
          ? (i > 0 ? btn('hikeview:book:' + (i - 1), '←', 'turn') : '') +
            btn('hikeview:close', '合上 ' + (i + 1) + ' / ' + s.hikeAlbum.length, 'pack') +
            (i + 1 < s.hikeAlbum.length ? btn('hikeview:book:' + (i + 1), '→', 'turn') : '')
          : btn(call(u, 'lower'), '收好相片　↵', 'pack')) +
        '</div></div>'
    } else if (u.lens) {
      const q = R.viewfinder(s, u.node)
      body =
        '<div class="hk-dark hk-camera">' +
        hud(z, s.t, a) +
        '<div class="hk-optic"><div class="hk-etched">取景　' +
        q.subject[1] +
        '</div><div class="hk-window"><canvas width="320" height="200"></canvas><i></i><b></b><em></em></div><output aria-live="polite"></output></div><div class="hk-rack">' +
        btn(call(u, 'lower'), '放下', 'lower') +
        '<div class="hk-controls"><label>近<input type="range" aria-label="调焦" min="0" max="100" value="' +
        u.lens[2] +
        '">远</label><label>暗<input type="range" aria-label="曝光" min="-4" max="4" value="' +
        u.lens[3] +
        '">亮</label></div>' +
        btn(call(u, 'snap'), '快门', 'snap') +
        '</div><div class="hk-keys">拖景或点目标　方向键取景　A D 调焦　W S 曝光　空格拍照</div></div>'
    } else {
      const tide = a.block
        ? a.block === '涨潮'
          ? '涨潮封滩，走上层'
          : '大风封路，走上层'
        : a.tidal
          ? '低道 ' + W.clock(s.t + a.rise * 60) + ' 拦潮'
          : ''
      body =
        '<canvas aria-label="观景步道"></canvas><div class="hk-signs"></div>' +
        hud(z, s.t, a) +
        '<div class="hk-tide">' +
        tide +
        '</div>' +
        (s.hikeAlbum?.length
          ? btn('hikeview:book:' + (s.hikeAlbum.length - 1), '相册 ' + s.hikeAlbum.length, 'album')
          : '') +
        (s.hikeShift && ((!u.node && !u.progress) || R.urgent(s))
          ? btn(call(u, 'leave'), R.urgent(s) ? '救护口' : '出步道', 'exit')
          : '') +
        '<output aria-live="polite">' +
        label(s, u) +
        '</output>'
    }
    return [R.title(z), '<div class="hk-world">' + body + '</div>']
  }
  function mount(same, reduced, _clock, fire) {
    pause()
    const world = document.querySelector('.hk-world')
    if (!world || world.closest('[inert]')) return
    const ctrl = new AbortController(),
      { signal } = ctrl
    const on = (el, k, f) => el.addEventListener(k, f, { signal })
    const s = state,
      u = R.ready(s),
      z = s.loc,
      at = performance.now()
    const still = reduced || matchMedia('(prefers-reduced-motion: reduce)').matches
    const pick = (k) => world.querySelector(k)
    const output = pick('output'),
      c = pick('canvas')
    const say = (msg, warn = false) => {
      output.classList.toggle('hk-error', warn)
      output.textContent = msg
    }
    let resize,
      frame,
      releaseDrag = () => {}
    const valid = () => !signal.aborted && world.isConnected && !world.closest('[inert]')
    release = () => {
      ctrl.abort()
      cancelAnimationFrame(frame)
      resize?.disconnect()
    }
    const key = (run) =>
      document.addEventListener(
        'keydown',
        (e) => {
          if (!valid() || e.ctrlKey || e.altKey || e.metaKey || e.isComposing) return
          const k = e.key.toLowerCase()
          if (e.target.matches?.('button:focus-visible,input') && k === 'enter' && e.target.closest('.hk-world'))
            return
          if (!run(k, e)) return
          e.preventDefault()
          e.stopPropagation()
        },
        { signal, capture: true }
      )
    on(window, 'blur', () => releaseDrag())
    on(document, 'visibilitychange', () => releaseDrag())
    on(window, 'pagehide', () => releaseDrag())
    on(document, 'freeze', () => releaseDrag())
    if (album >= 0 || u.proof !== undefined) {
      const [where, n, t, ...lens] = s.hikeAlbum[album >= 0 ? album : s.hikeAlbum.length - 1]
      A.expose(c, A.panorama(s, where, n, t), lens)
      if (!still && lastAction === 'snap')
        pick('figure').animate(
          [
            { opacity: 0.2, translate: '0 14px' },
            { opacity: 1, translate: '0' },
          ],
          { duration: 310, easing: 'steps(7)' }
        )
      key((k, e) => {
        if (e.repeat) return false
        if (k === 'enter' || k === ' ') pick('.hk-pack').click()
        else if (album > 0 && k === 'arrowleft') fire('hikeview:book:' + (album - 1))
        else if (album >= 0 && k === 'arrowright' && album + 1 < s.hikeAlbum.length)
          fire('hikeview:book:' + (album + 1))
        else return false
        return true
      })
      return
    }
    if (u.lens) {
      const pan = A.panorama(s, z, u.node, s.t)
      const lens = [...u.lens],
        win = pick('.hk-window'),
        [focus, ev] = world.querySelectorAll('input')
      const commit = () => {
        if (lens.join() !== u.lens.join()) fire(call(u, 'glass', ...lens))
      }
      const redraw = () => {
        A.expose(c, pan, lens)
        const v = R.inspect(pan.q, lens)
        win.classList.toggle('hk-centered', v.frame)
        win.classList.toggle('hk-clear', v.sharp)
        win.classList.toggle('hk-ready', v.ok)
        pick('.hk-snap').classList.toggle('hk-ready', v.ok)
        const miss = u.miss !== undefined && u.lens.join() === lens.join()
        say((miss ? '没拍清 · ' : '') + v.cue, miss)
        focus.parentElement.classList.toggle('hk-good', v.sharp)
        ev.parentElement.classList.toggle('hk-good', v.lit)
        focus.value = lens[2]
        ev.value = lens[3]
      }
      redraw()
      let drag = null
      const move = (e) => {
        if (drag?.pointer !== e.pointerId) return
        const rect = c.getBoundingClientRect()
        const dx = e.clientX - drag.x,
          dy = e.clientY - drag.y
        if (abs(dx) + abs(dy) > 4) drag.moved = true
        if (drag.moved) {
          lens[0] = clamp(u.lens[0] - (320 * dx) / rect.width, -160, 160)
          lens[1] = clamp(u.lens[1] - (200 * dy) / rect.height, -80, 80)
          redraw()
        }
      }
      on(c, 'pointerdown', (e) => {
        if (!e.isPrimary || e.button !== 0) return
        drag = { pointer: e.pointerId, x: e.clientX, y: e.clientY }
        c.setPointerCapture(e.pointerId)
        e.preventDefault()
      })
      on(c, 'pointermove', move)
      on(c, 'pointerup', (e) => {
        if (drag?.pointer !== e.pointerId) return
        move(e)
        const rect = c.getBoundingClientRect()
        if (!drag.moved) {
          lens[0] = clamp(u.lens[0] + (320 * (e.clientX - rect.left)) / rect.width - 160, -160, 160)
          lens[1] = clamp(u.lens[1] + (200 * (e.clientY - rect.top)) / rect.height - 100, -80, 80)
        }
        drag = null
        commit()
      })
      releaseDrag = () => {
        drag = null
        lens.splice(0, 4, ...u.lens)
        redraw()
      }
      on(c, 'pointercancel', releaseDrag)
      for (const [i, input] of [focus, ev].entries()) {
        on(input, 'input', () => {
          lens[2 + i] = Number(input.value)
          redraw()
        })
        on(input, 'change', commit)
        on(input, 'pointercancel', releaseDrag)
      }
      const adjust = (index, d) => {
        lens[index] = clamp(lens[index] + d, [-160, -80, 0, -4][index], [160, 80, 100, 4][index])
        commit()
      }
      on(win, 'wheel', (e) => {
        e.preventDefault()
        adjust(2, -Math.sign(e.deltaY) * 5)
      })
      key((k, e) => {
        if (drag) return false
        const dirs = {
          arrowleft: [0, -12],
          arrowright: [0, 12],
          arrowup: [1, -9],
          arrowdown: [1, 9],
          a: [2, -5],
          d: [2, 5],
          w: [3, 1],
          s: [3, -1],
        }
        if (Object.hasOwn(dirs, k)) adjust(...dirs[k])
        else if ((k === ' ' || k === 'enter' || k === 'q') && !e.repeat)
          fire(call(u, k === 'q' ? 'lower' : 'snap'))
        else return false
        return true
      })
      return
    }
    let map,
      drag = null
    const signs = pick('.hk-signs')
    const a = R.air(s),
      roads = [0, 1, 2, 3].map((n) => R.road(s, n, u, a))
    const cmd = (q) => call(u, 'move', q.to, q.portion)
    function layout() {
      const ratio = max(1, min(world.clientWidth / 335, world.clientHeight / 300, 1.72))
      const w = (c.width = clamp(world.clientWidth / ratio, 266, 1250))
      const h = (c.height = clamp(world.clientHeight / ratio, 260, 830))
      map = A.shore(s, w, h)
      signs.innerHTML = map.points
        .map(([x, y], n) => {
          const q = roads[n]
          const here = u.node === n && !u.progress
          const name = R.place(z, n)
          const addr = here && n ? '举相机' : name
          if (!q && !n) return ''
          const info = here
            ? '拍' + R.subject(z, n, s.t)[1]
            : q
              ? q.closed || (q.stairs ? '台阶' : q.cover ? '背风' : '迎风') + ' ' + q.min + '分'
              : R.subject(z, n, s.t)[1]
          const style = 'style="left:' + (x / w) * 100 + '%;top:' + (y / h) * 100 + '%"'
          const first = '<span>' + addr + '</span><small>' + info + '</small>'
          if (!q && !here) return '<div class="hk-sign hk-far" ' + style + '>' + first + '</div>'
          return btn(
            here ? call(u, 'raise') : cmd(q),
            first,
            'sign' + (here ? ' hk-shoot' : q.closed ? ' hk-shut' : ''),
            style + ' data-node="' + n + '"'
          )
        })
        .join('')
      animate()
    }
    function pos(start, end, v) {
      return A.path(z, map.w, map.h, start, end, v / 100)
    }
    function animate() {
      const elapsed = still ? 0 : performance.now() - at
      const current = pos(u.node, u.next, u.progress)
      let point = current,
        step = 0,
        side = u.far ? -1 : 1
      if (drag?.target) {
        point = drag.target.p
        step = round(3 * Math.sin(drag.target.t * 0.4))
        side = point[0] < current[0] ? -1 : 1
      } else if (!still && stride && elapsed < 432) {
        const { u: old, to } = stride
        const end = to === old.node ? old.next : to
        const target = u.progress || Number(to !== old.node) * 100
        point = pos(old.node, end, old.progress + ((target - old.progress) * elapsed) / 432)
        step = round(3 * Math.sin(elapsed / 32))
        side = point[0] > current[0] ? -1 : 1
      }
      A.animate(c, map, point, elapsed / 1000, step, side)
    }
    const highlight = (n) =>
      signs.querySelectorAll('button').forEach((b) => b.classList.toggle('hk-near', +b.dataset.node === n))
    function nearest(e) {
      const rect = c.getBoundingClientRect()
      const x = ((e.clientX - rect.left) * map.w) / rect.width,
        y = ((e.clientY - rect.top) * map.h) / rect.height
      if (x < 0 || y < 0 || x > map.w || y > map.h) return
      let found,
        dist = drag ? 110 : 30
      for (const q of roads)
        if (q) {
          const to = q.to === u.node ? u.next : q.to
          for (let i = 0; i <= 100; i += 2) {
            const t = round((i * q.portion) / 100)
            const p = pos(u.node, to, u.progress + t * (q.to === u.node ? -1 : 1))
            const d = Math.hypot(x - p[0], y - p[1])
            if (d < dist) {
              dist = d
              found = { q, p, t }
            }
          }
        }
      return found
    }
    on(c, 'pointerdown', (e) => {
      if (!e.isPrimary || e.button !== 0 || !nearest(e)) return
      c.setPointerCapture(e.pointerId)
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY }
      e.preventDefault()
    })
    on(c, 'pointermove', (e) => {
      const q = nearest(e)
      highlight(q?.q.to)
      c.style.cursor = q ? (drag ? 'grabbing' : 'grab') : 'default'
      if (drag?.id !== e.pointerId) return
      if (abs(drag.x - e.clientX) + abs(drag.y - e.clientY) > 5) drag.moved = true
      drag.target = q && !q.q.closed ? q : null
      if (q)
        say(
          q.q.closed
            ? '横杆落下，走上层。'
            : R.place(z, q.q.to) + '　约 ' + Math.ceil((q.q.sec * q.t) / 6000) + ' 分钟',
          !!q.q.closed
        )
      animate()
    })
    releaseDrag = () => {
      drag = null
      highlight(-1)
      animate()
      say(label(s, u))
    }
    on(c, 'pointercancel', releaseDrag)
    on(c, 'pointerup', (e) => {
      if (drag?.id !== e.pointerId) return
      const v = nearest(e),
        moved = drag.moved
      releaseDrag()
      if (!v) return
      if (v.t < 4) {
        if (!moved && u.node && !u.progress) fire(call(u, 'raise'))
        return
      }
      fire(call(u, 'move', v.q.to, v.t > v.q.portion - 9 || !moved ? v.q.portion : v.t))
    })
    key((k, e) => {
      if (e.repeat || drag) return false
      if ((k === ' ' || k === 'enter') && u.node && !u.progress) fire(call(u, 'raise'))
      else if ((k === ' ' || k === 'enter') && s.hikeShift && !u.progress) fire(call(u, 'leave'))
      else if (k === 'b' && s.hikeAlbum?.length) fire('hikeview:book:' + (s.hikeAlbum.length - 1))
      else {
        const n = { arrowup: 1, arrowdown: 2, arrowleft: 0, arrowright: 3 }[k]
        const q =
          roads[n] ||
          ((k === 'arrowright' && u.node === 0) || (k === 'arrowleft' && u.node === 3) ? roads[1] : null)
        if (!q) return false
        fire(cmd(q))
      }
      return true
    })
    layout()
    resize = new ResizeObserver(() => {
      if (valid() && (map.width !== world.clientWidth || map.height !== world.clientHeight)) {
        layout()
        map.width = world.clientWidth
        map.height = world.clientHeight
      }
    })
    resize.observe(world)
    if (!still) {
      let last = 0
      const tick = (now) => {
        if (!valid()) return
        if (now - last > 44 && !document.hidden) {
          animate()
          last = now
        }
        frame = requestAnimationFrame(tick)
      }
      frame = requestAnimationFrame(tick)
    }
  }
  globalThis.HikeRoom = Object.freeze({ view, mount, pause, after, enter, reject, select, confirm: () => null })
})()
