import type { VenuePage, Confirmation, VenueClock } from './venue-views'
import type { WorldCommand } from './commands'
import { CampPixel, type Pixels } from './camp-pixel.ts'
import { canvas, element, closest, type Send } from './room-elements.ts'
import { PickupArt } from './pickup-art.ts'
import { D, day, clock, minute as minuteOfDay } from './calendar.ts'
import type { WorldState as State } from './state'
import type { createPickup } from './pickup'
import type { createPlatform } from './platform'
type Pickup = ReturnType<typeof createPickup>
type Order = ReturnType<Pickup['local']>[number]
export type PickupScreen = {
  s: State
  q?: Order
  orders: Order[]
  ready: boolean
  stage?: 'open' | 'bench'
  night: boolean
  manual: boolean
}
type Drag = { el: HTMLElement; id: number; x: number; y: number; kind?: string; moved?: boolean }
type Services = {
  Pickup: Pickup
  Platform: ReturnType<typeof createPlatform>
  W: {
    weather(s: State): { temp: number; sky: string }
    power(s: State): { usable: number }
    extra(s: State, key: string): unknown
    zones: readonly (readonly [string, ...unknown[]])[]
  }
  Aisle: { art(v: Order['lines'][number], packed: boolean): string }
}
export function createPickupRoom(services: Services) {
  let stop: (() => void) | null = null,
    screen: PickupScreen | undefined,
    focus = '',
    speech = '',
    pick: number | null = null,
    destination: number | null = null
  function pause() {
    stop?.()
    stop = null
  }
  function route(id: number) {
    destination = id
  }
  function enter(s: State) {
    pause()
    focus = speech = ''
    pick = s.pickupShift?.id || destination
    destination = null
  }
  function after(_old: State, _s: State, [, a]: WorldCommand) {
    speech = ''
    focus = a === 'open' ? 'pull' : a === 'pull' ? 'tear' : 'pack'
  }
  function confirm(s: State, a: string, b: string): Confirmation {
    if (a !== 'drop') return null
    const q = services.Platform.orders(s).find((o) => String(o.id) === b)
    if (!q) return null
    return [
      '放弃第 ' + q.id + ' 单？',
      q.store + ' · ' + q.name + '，实付 ¥' + q.total + '。货物清退，不退款，不能再领。',
      '确认弃取',
    ]
  }
  const when = (s: State, t: number) =>
    Math.floor(s.t / D) === Math.floor(t / D) ? clock(t) : '次日 ' + clock(t)
  const mins = (n: number) => (n % 60 ? Math.floor(n / 60) + '分' + (n % 60) + '秒' : n / 60 + ' 分钟')
  const go = (a: string, b: string | number) => 'pickup:' + a + ':' + b
  const say = (a: string) => 'pickupview:' + a
  const done = (q: Order) => q.checked === q.lines.length
  function select(s: State, a: string) {
    if (!screen) return
    const { q, orders } = screen
    if (q && a === 'next' && !s.pickupShift) {
      pick = orders[(orders.indexOf(q) + 1) % orders.length].id
      speech = ''
      focus = 'open'
    }
    if (a === 'talk') {
      const words = [
        '“小份的怕压着，常搁在隔板底下。”',
        '“柜顶这层雪是昨晚的。早上走得急，忘了拿刮板。”',
        '“柜号印在取件联右上角。信得去邮局取。”',
        '“先看封条。我把筷子夹在提手上了。”',
      ]
      speech = words[(Math.max(0, words.indexOf(speech) + 1) || (day(s) + s.loc) % words.length) % words.length]
    }
    if (a === 'idle') speech = q ? '车还没到。纸条上写着预计 ' + when(s, q.due) + '。' : '取件夹里没有我的单子。'
  }
  function reject(error: string) {
    const el = document.querySelector('.pk-say')
    if (!el) return false
    el.textContent = error
    el.classList.add('pk-wrong')
    return true
  }
  function words(g: PickupScreen) {
    const { q, s, stage, ready, manual } = g
    if (speech) return speech
    if (!q) return '“下单时填柜上的蓝牌号。外卖和网购都送这儿。”'
    if (!ready) return '车还在路上。' + when(s, q.due) + ' 左右送到。'
    if (q.reason) return q.reason
    if (!stage)
      return (
        (manual ? '应急锁靠手拉。' : !services.W.power(s).usable ? '手机黑了，夹子里有联单。' : '') +
        '对照取件联，拉开同号柜门。'
      )
    if (stage === 'open') return '门弹开了。把包裹提到柜前台面。'
    if (q.checked === undefined) return '捏住红签，往右撕开封条。'
    if (done(q)) return '都齐了。签收联上按个手印。'
    if (services.Pickup.covered(q)) return '还差一件，隔板翘起来了。'
    return '对照红圈，把货移到联单上。'
  }
  function doors(g: PickupScreen) {
    const { s, q, stage, ready } = g
    const title = '<div class="pk-banner">街 角 自 提　<span>' + services.Pickup.plate(s.loc) + ' 号</span></div>'
    const list = Array.from({ length: 9 }, (_, i) => {
      const n = i + 1
      const open = stage === 'open' && q?.slot === n
      if (stage === 'open' && !open) return '<span class="pk-door">' + services.Pickup.label(n) + '</span>'
      const cmd = open ? go('pull', q.id) : ready && q ? go('open', q.id + '.' + n) : say('idle')
      return (
        '<button class="pk-door' +
        (open ? ' pk-pull' : '') +
        '" data-go="' +
        cmd +
        '" data-drag="' +
        (open ? 'pull' : 'open') +
        '" aria-label="' +
        (open ? '提出包裹' : '拉开 ' + services.Pickup.label(n) + ' 柜') +
        '">' +
        (open ? '' : services.Pickup.label(n)) +
        '</button>'
      )
    }).join('')
    return title + '<div class="pk-lockers">' + list + '</div>'
  }
  function unpack({ q }: { q: Order }) {
    const line = q.checked
    if (line === undefined)
      return (
        '<span class="pk-brand">' +
        (q.kind === 'meal' ? q.heat : '城南仓') +
        '</span><button class="pk-tape" data-go="' +
        go('tear', q.id) +
        '" data-drag="tear"><b>撕开</b>》 》 》</button>'
      )
    if (done(q))
      return (
        '<div class="pk-full">' +
        q.lines
          .slice(-3)
          .map((l) => services.Aisle.art(l, true))
          .join('') +
        '<span>已点齐</span></div>'
      )
    if (services.Pickup.covered(q))
      return (
        '<button class="pk-liner" data-go="' +
        go('lift', q.id) +
        '" data-drag="lift"><span>掀角 ↗</span></button>'
      )
    const items = q.lines.slice(
      line,
      Math.min(line + 3, q.lines.length > 1 && !q.lifted ? q.lines.length - 1 : q.lines.length)
    )
    const offset = (q.id + q.zone + line) % items.length
    const rows = [...items.slice(offset), ...items.slice(0, offset)]
    return (
      '<div class="pk-inside">' +
      rows
        .map(
          (item) =>
            '<button class="pk-good" data-go="' +
            go('pack', q.id + '.' + item.id) +
            '" data-drag="pack">' +
            services.Aisle.art(item, true) +
            '<span>' +
            item.name +
            ' × ' +
            item.qty +
            '</span></button>'
        )
        .join('') +
      '</div>'
    )
  }
  function receipt(g: PickupScreen) {
    const { s, q, stage, orders, ready } = g
    if (!q)
      return (
        '<div class="pk-slip-head"><span>取件夹</span><b>暂无包裹</b></div><small>街角自提柜 · 全天取件</small>' +
        (services.W.power(s).usable
          ? '<div class="pk-buttons"><button data-go="app:shop">打开邻里购</button></div>'
          : '<small>手机没亮，仍可凭纸联取件</small>')
      )
    const current = q.checked ?? 0,
      item = q.lines[current]
    const counted = done(q)
    const signing = stage === 'bench' && counted
    const title = ready ? services.Pickup.label(q.slot) + ' 柜' : '配送中'
    const hand = signing ? '<button class="pk-sign" data-go="' + go('sign', q.id) + '">按印签收</button>' : ''
    const head = '<div class="pk-slip-head"><span>取件联 № ' + q.id + '</span><b>' + title + '</b></div>'
    const lines = counted ? '已点齐 · 实付 ¥' + q.total : item.name + ' × ' + item.qty
    const kind = q.kind === 'meal' ? (q.hotUntil > s.t ? '摸着还热' : '盒底凉了') : q.large ? '大件' : '纸箱'
    const place = stage === 'bench' ? current + '/' + q.lines.length + ' 样　' + kind : q.store
    const detail = ready ? when(s, q.expires) + ' 前取' : when(s, q.due) + ' 送达'
    const weight = q.grams < 1000 ? q.grams + 'g' : Number((q.grams / 1000).toFixed(2)) + 'kg'
    const next = !stage && orders.length > 1 ? '<button data-go="' + say('next') + '">翻下一联</button>' : ''
    const drop =
      !signing && !stage ? '<button class="pk-drop" data-go="' + go('drop', q.id) + '">弃取</button>' : ''
    return (
      head +
      '<small>' +
      place +
      '　' +
      weight +
      '</small><strong class="pk-target">' +
      lines +
      '</strong><small>' +
      detail +
      ' · ' +
      mins(q.seconds) +
      '</small>' +
      (next || hand || drop ? '<div class="pk-buttons">' + next + drop + hand + '</div>' : '')
    )
  }
  function view(s: State): VenuePage {
    const stage = s.pickupShift?.stage
    const orders = services.Pickup.local(s)
    const q =
      orders.find((o) => o.id === (s.pickupShift?.id || pick)) || orders.find((o) => o.due <= s.t) || orders[0]
    const ready = !!q && q.due <= s.t
    const minute = minuteOfDay(s)
    const night = minute < 390 || minute >= 1040
    const weather = services.W.weather(s)
    const manual = !!services.W.extra(s, 'grid')
    const g = (screen = { s, q, orders, ready, stage, night, manual })
    const active = stage === 'bench'
    const leave = stage ? '<button data-go="pickup:leave">放回柜里</button>' : ''
    const door = active && q ? unpack({ q }) : doors(g)
    const temperature = Math.round(weather.temp) + '℃'
    const header =
      '<div class="pk-top"><span>' +
      services.W.zones[s.loc][0] +
      '　' +
      clock(s.t) +
      '<em>' +
      (active ? ':' + String(s.t % 60).padStart(2, '0') : '') +
      '　' +
      weather.sky +
      ' ' +
      temperature +
      '</em></span>' +
      leave +
      '</div>'
    return [
      '街角自提柜',
      '<div class="pk-room' +
        (active ? ' pk-unpack' : '') +
        '"><canvas class="pk-street"></canvas>' +
        header +
        '<div class="pk-body"><div class="pk-box">' +
        door +
        '</div>' +
        '<button class="pk-rider" aria-label="问问骑手" data-go="' +
        say('talk') +
        '"><canvas></canvas></button>' +
        '<div class="pk-slip">' +
        receipt(g) +
        '</div></div>' +
        '<div class="pk-say" role="status">' +
        words(g) +
        '</div></div>',
    ]
  }
  function mount(_same: boolean, still: boolean, _tick: VenueClock, send: Send) {
    pause()
    const room = document.querySelector<HTMLElement>('.pk-room')
    if (!room || !screen) return
    const root = room
    if (root.closest('[inert]')) return
    const g = screen
    const calm = still || matchMedia('(prefers-reduced-motion: reduce)').matches
    const controller = new AbortController()
    const signal = controller.signal
    const get = (sel: string) => element(root, sel)
    const street = canvas(root, '.pk-street')
    const rider = canvas(root, '.pk-rider canvas')
    const district = CampPixel.image(g.s.loc)
    let frame = 0,
      upper: Pixels | undefined,
      drag: Drag | null = null,
      last = 0,
      swallow = false
    function paint() {
      if (!root.isConnected || !root.clientHeight || !root.clientWidth) return
      const rect = root.getBoundingClientRect()
      const unit = Math.max(1, Math.min(rect.width / 328, rect.height / 356))
      const box = (el: Element) => {
        const v = el.getBoundingClientRect()
        return {
          x: Math.round((v.x - rect.x) / unit),
          y: Math.round((v.y - rect.y) / unit),
          w: Math.round(v.width / unit),
          h: Math.round(v.height / unit),
        }
      }
      const { w, h } = box(root)
      const narrow = rect.width / rect.height < 1.1 || rect.width < 520
      const parcelBox = box(get('.pk-box'))
      const stub = box(get('.pk-slip'))
      if (g.stage === 'bench' && !narrow) {
        if (rider.parentElement)
          rider.parentElement.style.height = Math.max(22, (parcelBox.y - 14 - box(rider).y) * unit) + 'px'
      } else rider.parentElement?.style.removeProperty('height')
      const fg = box(rider)
      const doors = [...root.querySelectorAll('.pk-door')].map(box)
      PickupArt.street(CampPixel.create(street, g.s.loc + 218, w, h), {
        ...g,
        narrow,
        box: parcelBox,
        stub,
        doors,
        rider: fg,
      })
      upper = CampPixel.create(rider, 723, fg.w, fg.h)
      PickupArt.rider(upper, calm ? 0 : performance.now(), g.night)
    }
    function tick(t: number) {
      if (!root.isConnected) return
      if (upper && !document.hidden && document.hasFocus() && t - last > 100) {
        PickupArt.rider(upper, t, g.night)
        last = t
      }
      frame = requestAnimationFrame(tick)
    }
    const cancel = () => {
      if (!drag) return
      swallow = true
      const { el, id } = drag
      drag = null
      el.classList.remove('pk-held')
      el.style.removeProperty('transform')
      get('.pk-slip').classList.remove('pk-over')
      if (el.hasPointerCapture(id)) el.releasePointerCapture(id)
    }
    const down = (e: PointerEvent) => {
      swallow = false
      const el = closest(e.target, '[data-drag]')
      if (!el || e.button !== 0 || drag || !e.isPrimary) return
      el.setPointerCapture(e.pointerId)
      drag = { el, id: e.pointerId, x: e.clientX, y: e.clientY, kind: el.dataset.drag }
    }
    const onStub = (e: PointerEvent) => !!document.elementFromPoint(e.clientX, e.clientY)?.closest('.pk-slip')
    const move = (e: PointerEvent) => {
      if (!drag || drag.id !== e.pointerId) return
      const { el, kind, x, y } = drag
      const dx = e.clientX - x,
        dy = e.clientY - y
      if (!drag.moved && Math.hypot(dx, dy) < 7) return
      drag.moved = true
      el.classList.add('pk-held')
      if (kind === 'pack') {
        el.style.transform = 'translate(' + dx + 'px,' + dy + 'px)'
        get('.pk-slip').classList.toggle('pk-over', onStub(e))
      } else if (kind === 'tear') el.style.transform = 'translateX(' + Math.max(0, dx * 0.57) + 'px)'
      else if (kind === 'lift') el.style.transform = 'translateY(' + Math.min(0, dy * 0.55) + 'px)'
      else if (kind === 'pull') el.style.transform = 'translateY(' + Math.max(0, dy * 0.45) + 'px)'
    }
    const up = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return
      const { el, kind, x, y, moved } = drag
      const dx = e.clientX - x,
        dy = e.clientY - y
      const valid =
        kind === 'pack'
          ? onStub(e)
          : kind === 'tear'
            ? dx > 18
            : kind === 'lift'
              ? dy < -12
              : kind === 'pull'
                ? dy > 12
                : Math.hypot(dx, dy) > 12
      cancel()
      if (!moved) {
        swallow = e.pointerType === 'touch'
        if (swallow) {
          e.preventDefault()
          if (el.dataset.go) send(el.dataset.go)
        }
        return
      }
      if (valid && el.dataset.go) send(el.dataset.go)
      else reject(kind === 'pack' ? '把这件移到取件联上。' : '松手了，东西还在原处。')
    }
    const key = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return
      if (e.key === 'Escape' && drag) {
        e.preventDefault()
        cancel()
        return
      }
      if (e.repeat && ['Enter', ' '].includes(e.key)) e.preventDefault()
      const row = closest(e.target, '.pk-good') ? '.pk-good' : '.pk-door'
      const buttons = [...root.querySelectorAll<HTMLButtonElement>('button' + row)]
      const pos = buttons.findIndex((b) => b === e.target)
      const stride = row === '.pk-good' ? 1 : 3
      const next = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -stride, ArrowDown: stride }[e.key]
      if (pos >= 0 && next) {
        e.preventDefault()
        buttons[pos + next]?.focus()
      }
    }
    const resize = new ResizeObserver(() => {
      cancel()
      paint()
    })
    for (const el of [root, get('.pk-box'), get('.pk-slip'), rider]) resize.observe(el)
    if (!district.naturalWidth) district.addEventListener('load', paint, { signal, once: true })
    paint()
    if (!calm) frame = requestAnimationFrame(tick)
    root.addEventListener('pointerdown', down, { signal })
    root.addEventListener('pointermove', move, { signal })
    root.addEventListener('pointerup', up, { signal })
    root.addEventListener('pointercancel', cancel, { signal })
    root.addEventListener('lostpointercapture', cancel, { signal })
    root.addEventListener('keydown', key, { signal })
    root.addEventListener(
      'touchstart',
      (e) => {
        if (closest(e.target, '[data-drag]')) e.preventDefault()
      },
      { signal, passive: false }
    )
    root.addEventListener(
      'click',
      (e) => {
        if (swallow && e.detail) {
          e.preventDefault()
          e.stopPropagation()
          swallow = false
        }
      },
      { signal, capture: true }
    )
    for (const event of ['pagehide', 'blur']) window.addEventListener(event, cancel, { signal })
    for (const event of ['visibilitychange', 'freeze']) document.addEventListener(event, cancel, { signal })
    queueMicrotask(() => {
      if (root.isConnected && !root.closest('[inert]')) {
        const target =
          root.querySelector<HTMLElement>('[data-drag="' + focus + '"]') ||
          root.querySelector<HTMLElement>('button[data-drag],.pk-sign')
        target?.focus({ preventScroll: true })
      }
    })
    stop = () => {
      cancel()
      resize.disconnect()
      cancelAnimationFrame(frame)
      controller.abort()
    }
  }
  return Object.freeze({ mount, pause, confirm, select, reject, after, view, enter, route })
}
