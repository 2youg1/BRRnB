;(() => {
  'use strict'
  const T = TestTrack
  const button = (act, label, cls, details = '') =>
    '<button type="button" class="mx-tool ' +
    cls +
    '" ' +
    (act ? 'data-go="motors:' + act + '" ' : '') +
    details +
    '>' +
    label +
    '</button>'
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n))
  function html(s) {
    const u = s.motorsShift,
      t = u.trial,
      d = Motors.detail(s, u.id),
      fee = Motorpool.is(u.id) ? 28 : 32
    const started = !!t.car,
      moving = started && t.road < 4
    const sound = d.details.motor
    const gear = moving
      ? '<div class="mx-gear" aria-label="踩住刹车换挡">' +
        [...'PRND']
          .map((v, k) =>
            button(
              'gear:' + v,
              '<b>' + v + '</b><span>' + (k + 1) + '</span>',
              'mx-notch',
              'title="' + ['驻车', '倒车', '空挡', '前进'][k] + '" aria-pressed="' + (v === t.car.gear) + '"'
            )
          )
          .join('') +
        '</div>'
      : ''
    const turn =
      t.notch < 2
        ? button(
            'turn:' + (t.notch + 1),
            '<span>' + (t.notch ? '启动' : '通电') + '</span>',
            'mx-key',
            t.brake ? '' : 'disabled'
          )
        : ''
    const listen =
      t.notch === 2 && !started
        ? '<div class="mx-ear">' + sound[2].map((v, k) => button('listen:' + k, v, 'mx-note')).join('') + '</div>'
        : ''
    const action = moving
      ? button('recover', '△ 双闪 · 扶正', 'mx-hazard', 'hidden') + button('wipe', '拨雨刷', 'mx-wipe', 'hidden')
      : ''
    const exit = button('leave', '中止试车 · 退 ¥100', 'mx-quit')
    const hand = t.road === 4 ? button('return', '还钥匙退 ¥100 · 复验 ¥' + fee, 'mx-hand') : ''
    return (
      '<div class="mx-cab" data-mx-drive><canvas aria-hidden="true"></canvas><div class="mx-coach" role="status"><b></b><span></span></div>' +
      '<div class="mx-meter"><b></b><span></span></div><div class="mx-school"></div><div class="mx-odometer">' +
      String(d.p.km ?? d.p.mileage ?? d.p.last).padStart(6, '0') +
      ' km</div>' +
      gear +
      turn +
      listen +
      action +
      hand +
      (moving ? button('', '', 'mx-wheel', 'aria-label="左右转动方向盘，方向键或 A 和 D"') : '') +
      button(started ? '' : 'brake', '刹车', 'mx-brake', moving || !t.brake ? '' : 'disabled') +
      button('', d.p.drive === 'electric' ? '加速' : '油门', 'mx-gas', moving ? '' : 'disabled') +
      exit +
      '</div>'
    )
  }
  function coach(t, d, route, old, interrupted) {
    const c = t.car
    if (!t.brake) return ['冷车位　P 挡', '先踩住脚下的刹车。']
    if (t.notch < 2)
      return ['一挡一挡顺时针拧钥匙', t.notch ? '仪表自检完了。再拧一挡。' : '也可以轻点钥匙通电。']
    if (!c) return ['听怠速 · 记在纸上', d.details.motor[1]]
    if (t.road === 4) return ['白框内停稳 · P 挡', old]
    if (c.hit) return ['师傅踩了副刹 · 挪车 1 分', old + ' 按双闪复位。']
    if (c.spill === 1) return ['茶水挡住玻璃 · 1 分', '拨雨刷，过坎前得压到 10 公里以下。']
    if (interrupted) return ['已暂停 · 保持车速和方向', '按踏板继续，先看路。']
    if (c.gear === 'P' || c.gear === 'N')
      return [c.gear === 'P' ? '踩刹，推 D 前进挡' : '空挡，踩刹车换挡', '按住加速，转动方向盘穿过两面黄旗。']
    const distance = [T.gate, T.hump, T.turn, T.bay][t.road] - c.z
    const m = (Math.abs(distance) / 1000).toFixed(1) + ' 米'
    const dir = (k) => (k > 0 ? '右' : '左')
    const x = (t.road === 0 ? 1 : -1) * route.side * T.lane - c.x
    if (t.road === 1)
      return [
        '减速带　' + m,
        c.speed > 2850 ? '收油，踩刹车降到 10 公里以下。' : '稳住车速。下一道黄旗靠' + dir(-route.side) + '。',
      ]
    if (t.road === 3) {
      if (T.parked(c)) return ['已入位 · 踩刹车', c.speed ? '停稳后推 P 挡。' : '蹄片咬住了，挂 P 挡。']
      const offset =
        Math.abs(c.x) > 940
          ? '往' + dir(-c.x) + '带一点。'
          : Math.abs(c.heading) > 125
            ? '回正方向。'
            : '保持居中。'
      return [
        distance < -1550 ? '过线 ' + m + ' · 用 R 倒回' : distance > 1550 ? '停车框　' + m : '对正白框',
        offset +
          (distance > 0 && c.speed > 2500 && distance < 6000
            ? '开始刹车。'
            : distance < -1550
              ? '倒车时方向相反。'
              : '小心别碰护栏。'),
      ]
    }
    const correct = Math.abs(x) <= T.gap
    return [
      (t.road === 0 ? '头道' : '二道') + '黄旗　' + m,
      correct
        ? '车头进线了，方向回正。'
        : (c.gear === 'R' ? '倒车中，注意后视镜。' : '朝' + dir(x) + '打方向，') + '从两面旗子之间穿过。',
    ]
  }
  function mount(root, initial, still, clock, signal) {
    const el = root.querySelector('.mx-cab')
    const find = (q) => el.querySelector(q)
    const canvas = find('canvas')
    const get = () => state.motorsShift.trial
    const click = (key) => find('[data-go="motors:' + key + '"]')?.click()
    const listen = (where, type, fn) => where.addEventListener(type, fn, { signal })
    const d = Motors.detail(initial, initial.motorsShift.id),
      route = Motors.route(initial, d.p.id)
    let state = initial,
      draw,
      small,
      interrupted = !!get().car?.speed,
      dirty = true,
      tell = '',
      delay = 0
    let running = !!get().car && get().road !== 4,
      steer = get().car?.wheel || 0,
      twist = null
    let last = 0,
      frame = 0,
      time = 0,
      elapsed = 0,
      carry = 0,
      raf
    const pressed = new Set(),
      fingers = new Map()
    const wheel = find('.mx-wheel'),
      gear = find('.mx-gear')
    const coachBox = find('.mx-coach'),
      digit = find('.mx-meter'),
      school = find('.mx-school')
    const emergency = find('.mx-hazard'),
      wipe = find('.mx-wipe')
    const key = find('.mx-key')
    const gas = find('.mx-gas'),
      brake = find('.mx-brake')
    function size() {
      const rect = el.getBoundingClientRect()
      small = rect.width < rect.height * 1.08
      const scale = Math.max(1, rect.width / 846, rect.height / 538)
      canvas.width = Math.round(rect.width / scale)
      canvas.height = Math.round(rect.height / scale)
      el.classList.toggle('mx-thin', small)
      draw = MotorsRoad.draw(state, canvas, route, small)
      dirty = true
    }
    function paintText(box, value) {
      if (box.textContent !== value) box.textContent = value
    }
    function paint(t, foot) {
      const c = t.car
      const [head, hint] = coach(t, d, route, state.motorsShift.reply, interrupted)
      coachBox.classList.toggle('mx-pinned', !!(c && c.speed && !c.hit && !interrupted && t.road !== 3))
      paintText(coachBox.firstChild, head)
      paintText(coachBox.lastChild, tell || hint)
      const help =
        t.road === 4
          ? ''
          : !running
            ? t.notch < 2
              ? '↓ 刹车 · 拧钥匙'
              : '车主把笔递了过来。'
            : small
              ? '↑ ↓ 踏板　← → 方向'
              : 'W / S 踏板　A / D 方向　1–4 挡位'
      paintText(school, help)
      paintText(
        digit.firstChild,
        t.notch ? (c?.gear || 'P') + (small ? ' ' : '  ') + Math.round((c?.speed || 0) * 0.0036) : '– –'
      )
      paintText(digit.lastChild, t.notch ? 'km/h' : 'OFF')
      if (emergency) {
        emergency.hidden = !c.hit
        wipe.hidden = c.spill !== 1
      }
      gas.setAttribute('aria-pressed', String(foot === 'g'))
      brake.setAttribute('aria-pressed', String(foot === 'b'))
      draw(t, still ? 0 : elapsed, twist, foot, steer, !still)
    }
    const reset = () => {
      pressed.clear()
      fingers.clear()
      twist = null
      steer = get().car?.wheel || 0
      carry = 0
      dirty = true
      last = 0
    }
    const locked = () => get().car && (get().car.hit || get().car.spill === 1)
    const has = (value) => pressed.has(value) || [...fingers.values()].includes(value)
    function foot() {
      const t = get()
      return has('b')
        ? 'b'
        : has('g')
          ? 'g'
          : !t.car
            ? t.brake
              ? 'b'
              : 'c'
            : !t.car.speed || interrupted
              ? t.car.foot
              : 'c'
    }
    function commit(steps, angle, pedal) {
      const old = get()
      const next = clock(steps + ',' + angle + ',' + pedal)
      if (!next) {
        running = false
        interrupted = true
        reset()
        return
      }
      state = next
      const t = get()
      if (t.road !== old.road) {
        tell = t.car.spill === 1 ? '' : state.motorsShift.reply
        delay = elapsed + 1.45
      }
      if (locked()) {
        tell = ''
        reset()
      }
    }
    const switches = new Map()
    function captureLever(el, id) {
      el.setPointerCapture(id)
      switches.set(id, el)
    }
    function freeze() {
      for (const [id, el] of switches) {
        if (el.hasPointerCapture(id)) el.releasePointerCapture(id)
      }
      switches.clear()
      gear?.querySelector('.mx-active')?.classList.remove('mx-active')
      interrupted = !!get().car?.speed
      reset()
      paint(get(), foot())
    }
    function run(now) {
      if (!el.isConnected || signal.aborted) return
      const dt = last === 0 ? 0 : Math.min(120, now - last)
      last = now
      if (!document.hidden) {
        elapsed += dt * 0.001
        time += dt
        if (delay && elapsed >= delay) {
          tell = ''
          delay = 0
          dirty = true
        }
        if (running && !interrupted && !locked()) {
          const c = get().car
          const pedal = foot()
          const hand = has('wheel')
          const target = (Number(has('right')) - Number(has('left'))) * 100
          if (!hand) steer += clamp(target - steer, -dt * (target ? 0.158 : 0.25), dt * (target ? 0.158 : 0.25))
          const changed = c.speed || hand || c.foot !== pedal || c.wheel !== Math.round(steer) || pedal === 'g'
          if (changed) {
            carry += dt
            const count = Math.floor(carry / T.step)
            if (count) {
              carry -= count * T.step
              commit(Math.min(count, 6), Math.round(steer), pedal)
              dirty = true
            }
          }
        }
        if (dirty || (!still && time - frame > 86)) {
          paint(get(), foot())
          frame = time
          dirty = false
        }
      }
      raf = requestAnimationFrame(run)
    }
    const tip = (text) => {
      tell = text
      delay = elapsed + 1.3
      dirty = true
    }
    function actuate(value) {
      if (locked()) return false
      if (!running) {
        if (value === 'b' && !get().brake) click('brake')
        return false
      }
      if (value === 'g' && !['R', 'D'].includes(get().car.gear)) {
        tip('先踩刹车，挂 D 挡才能起步。')
        return false
      }
      if (interrupted && ['b', 'g'].includes(value)) {
        interrupted = false
        last = 0
      }
      dirty = true
      return true
    }
    const release = (e) => {
      fingers.delete(e.pointerId)
      dirty = true
    }
    function bindPedal(el, cmd) {
      if (!running) return
      listen(el, 'pointerdown', (e) => {
        if (e.button !== 0 || !actuate(cmd)) return
        e.preventDefault()
        el.setPointerCapture(e.pointerId)
        fingers.set(e.pointerId, cmd)
      })
      for (const kind of ['pointercancel', 'pointerup', 'lostpointercapture']) listen(el, kind, release)
    }
    bindPedal(gas, 'g')
    bindPedal(brake, 'b')
    if (wheel) {
      const aim = (e) => {
        if (fingers.get(e.pointerId) !== 'wheel') return
        const r = wheel.getBoundingClientRect()
        const x = (e.clientX - r.x) / r.width - 0.5,
          y = 0.5 - (e.clientY - r.y) / r.height
        steer = clamp(Math.atan2(x, Math.max(0.076, y)) * 76, -100, 100)
        dirty = true
      }
      listen(wheel, 'pointerdown', (e) => {
        if (e.button !== 0 || !actuate('wheel')) return
        e.preventDefault()
        fingers.set(e.pointerId, 'wheel')
        wheel.setPointerCapture(e.pointerId)
        aim(e)
      })
      listen(wheel, 'pointermove', aim)
      for (const kind of ['pointercancel', 'pointerup', 'lostpointercapture']) listen(wheel, kind, release)
    }
    if (gear) {
      const update = (e) => {
        if (switches.get(e.pointerId) !== gear || !gear.hasPointerCapture(e.pointerId)) return
        const box = gear.getBoundingClientRect()
        const u = (e.clientX - box.left) / box.width,
          v = (e.clientY - box.top) / box.height
        const pos = small ? u : v
        const idx = u < -0.1 || u > 1.1 || v < -0.1 || v > 1.1 ? -1 : clamp(Math.floor(pos * 4), 0, 3)
        ;[...gear.children].forEach((b, i) => b.classList.toggle('mx-active', i === idx))
        return gear.children[idx]
      }
      listen(gear, 'pointerdown', (e) => {
        if (e.button !== 0 || locked()) return
        e.preventDefault()
        captureLever(gear, e.pointerId)
        update(e)
      })
      listen(gear, 'pointermove', update)
      listen(gear, 'pointerup', (e) => {
        const chosen = update(e)
        if (chosen) chosen.click()
      })
      listen(gear, 'lostpointercapture', (e) => {
        switches.delete(e.pointerId)
        gear.querySelector('.mx-active')?.classList.remove('mx-active')
      })
      gear.addEventListener(
        'click',
        (e) => {
          const c = get().car
          if (e.detail || c.speed || c.foot !== 'b' || locked()) {
            e.stopPropagation()
            e.preventDefault()
            if (!locked()) tip('踩刹车停稳，再换挡。')
          }
        },
        { signal, capture: true }
      )
    }
    if (key && !key.disabled) {
      const aim = (e) => {
        const box = key.getBoundingClientRect()
        const delta = Math.atan2(e.clientX - box.left - box.width * 0.5, box.top + box.height * 0.5 - e.clientY)
        twist = clamp(delta, (get().notch - 1) * 0.98, get().notch * 0.98)
        dirty = true
      }
      let start
      listen(key, 'pointerdown', (e) => {
        if (e.button !== 0) return
        e.preventDefault()
        captureLever(key, e.pointerId)
        start = [e.clientX, e.clientY]
        aim(e)
      })
      listen(key, 'pointermove', (e) => {
        if (key.hasPointerCapture(e.pointerId)) aim(e)
      })
      listen(key, 'pointerup', (e) => {
        if (switches.get(e.pointerId) !== key || !key.hasPointerCapture(e.pointerId)) return
        aim(e)
        const rect = key.getBoundingClientRect()
        if (
          (twist > get().notch * 0.98 - 0.4 &&
            Math.hypot(e.clientX - rect.left - rect.width * 0.5, e.clientY - rect.top - rect.height * 0.5) <
              rect.width * 0.83) ||
          Math.hypot(e.clientX - start[0], e.clientY - start[1]) < 6
        )
          key.click()
      })
      listen(key, 'lostpointercapture', (e) => {
        switches.delete(e.pointerId)
        twist = null
        dirty = true
      })
      listen(key, 'click', (e) => {
        if (e.detail) e.stopPropagation()
      })
    }
    const controls = {
      w: 'g',
      s: 'b',
      a: 'left',
      d: 'right',
      arrowup: 'g',
      arrowdown: 'b',
      arrowleft: 'left',
      arrowright: 'right',
    }
    const code = (e) =>
      e.key === ' ' && running && [gas, brake].includes(e.target)
        ? e.target === gas
          ? 'g'
          : 'b'
        : controls[e.key.toLowerCase()]
    listen(window, 'keydown', (e) => {
      if (e.altKey || e.metaKey || e.ctrlKey || e.isComposing || e.defaultPrevented || el.closest('[inert]'))
        return
      const k = code(e)
      if (k) {
        e.preventDefault()
        if (!e.repeat && actuate(k)) pressed.add(k)
      } else if (!e.repeat && gear && /^[1-4]$/.test(e.key)) {
        e.preventDefault()
        gear.children[+e.key - 1].click()
      } else if (!e.repeat && e.key.toLowerCase() === 'f' && locked()) {
        e.preventDefault()
        if (get().car.hit) emergency.click()
        else wipe.click()
      }
    })
    listen(window, 'keyup', (e) => {
      const k = code(e)
      if (k) {
        pressed.delete(k)
        dirty = true
      }
    })
    listen(window, 'blur', freeze)
    listen(window, 'pagehide', freeze)
    listen(document, 'freeze', freeze)
    listen(window, 'resize', size)
    listen(document, 'visibilitychange', freeze)
    signal.addEventListener('abort', () => cancelAnimationFrame(raf), { once: true })
    size()
    paint(get(), foot())
    raf = requestAnimationFrame(run)
  }
  globalThis.MotorsCab = Object.freeze({ html, mount })
})()
