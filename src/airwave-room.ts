import { roomText, type VenuePage, type VenueClock } from './venue-views.ts'
import type { WorldCommand } from './commands'
import { required } from './garage-state.ts'
import type { WorldEvent } from './state'
import type { Send } from './room-elements'
import { clock, when } from './calendar.ts'
import { element } from './room-elements.ts'
import type { AirwaveApi, RadioTicket, Radio } from './airwave'
import type { AirwaveArtApi } from './airwave-art'
import type { NightmailApi } from './nightmail'
type State = Parameters<AirwaveApi['ticket']>[0] & { airwave: Radio }
type Dependencies = {
  Airwave: AirwaveApi
  AirwaveArt: AirwaveArtApi
  Nightmail: NightmailApi
  W: { zones: readonly (readonly [string, ...unknown[]])[] }
  Radio: { status(): { volume: number }; hiss(): void; setVolume(n: number): void }
  htmlText: (t: string) => string
}

export function createAirwaveRoom(deps: Dependencies) {
  const R = deps.Airwave,
    A = deps.AirwaveArt
  let state: State,
    page = -1,
    focus = '',
    last = '',
    hint = '',
    release: (() => void) | null
  const pause = () => {
    release?.()
    release = null
  }
  function enter() {
    page = -1
    last = focus = hint = ''
  }
  function focused() {
    const data = document.activeElement instanceof HTMLElement ? document.activeElement.dataset : undefined
    return data?.pos ? '[data-pos="' + data.pos + '"]' : data?.wave ? '[data-wave="' + data.wave + '"]' : ''
  }
  function after(old: State, s: State, args: WorldCommand, events: WorldEvent[]) {
    last = roomText(args[1])
    hint = events.find((e) => e.title === '电台断讯')?.text || ''
    if (last === 'next') page = -1
    focus = focused()
  }
  function select(s: State, action: string, value: string | number) {
    const n = Number(value)
    if (action === 'page' && String(value) === String(n) && s.airwave.tickets[n]) {
      page = n
      last = 'page'
      focus = focused()
      hint = ''
    }
  }
  function reject(msg: string) {
    const el = document.querySelector('.aw-desk output')
    if (!el) return false
    el.textContent = msg
    el.classList.add('aw-error')
    return true
  }
  const link = (s: Parameters<AirwaveApi['ticket']>[0]) =>
    '<button class="aw-link" data-go="airwave:enter:radio">' +
    A.envelope +
    '<span><b>遮阳板下的旧票夹</b><small>' +
    R.label(s) +
    '</small></span><b>›</b></button>'
  const cmd = (s: State, a: string, v?: number | string) =>
    'airwave:' + a + ':' + s.airwave.rev + (v === undefined ? '' : '.' + v)
  const btn = (key: string, action: string, body: string, extra = '') =>
    '<button type="button" class="aw-' +
    key +
    '" data-wave="' +
    key +
    '" data-go="' +
    action +
    '" ' +
    extra +
    '>' +
    body +
    '</button>'
  const fm = (n: number) => (n / 10).toFixed(1)
  function plan(s: State, q: RadioTicket, r: ReturnType<AirwaveApi['report']>) {
    const wanted = R.desired(q, r)
    const air = R.reception(s)
    const asking = !!q.sent && !q.read && R.ready(s)
    const task = q.clips < 2 || asking
    const side = q.clips ? '续报' : '路报'
    const tag = q.read ? '已收信' : q.sent ? '夜泊回信' : q.clips === 2 ? '两段录音' : side
    const frequency = q.read || (q.clips === 2 && !q.sent) ? '' : wanted.name + ' ' + wanted.dial
    const target = [tag, frequency].filter(Boolean).join(' · ')
    const record = q.clips < 2 ? '录' + side : asking ? '收回信' : ''
    const clips = r.clips.slice(0, q.clips)
    const notes = clips
      .map((text, i) => '<p><b>' + (i ? r.second : r.first).dial + '</b> ' + text + '</p>')
      .join('')
    return { wanted, air, asking, task, target, record, notes }
  }
  function caption(s: State, q: RadioTicket, p: ReturnType<typeof plan>, n: number) {
    const { wanted, air, task, asking } = p
    if (air.off) return air.off + '，录音还在。'
    if (asking && R.issue(s, true)) return R.issue(s, true)
    if (task) {
      const delta = wanted.fm - n
      if (delta)
        return (
          (delta > 0 ? '向右拧 ›' : '‹ 向左拧') +
          '　' +
          (Math.abs(delta) <= 3 ? '还差 ' + fm(Math.abs(delta)) + ' MHz' : '调到 ' + wanted.dial + ' MHz')
        )
      return (
        (air.weak ? '信号弱，按键多收一会儿。' : '已对准 ' + wanted.name + '。') +
        (asking ? '有一封回信。' : '按下录音键。')
      )
    }
    if (q.read) return '回信和旧票夹在一起。'
    if (q.sent) return '22:00–05:00 · 夜泊台转发回信。'
    if (!q.back) return '两段都在，翻到旧票背面。'
    if (q.marks.includes(-1)) return '照录音圈出路名和路况。'
    return R.issue(s, false) || '字写错了，另圈一处就能改。'
  }
  function radio(s: State, q: RadioTicket, p: ReturnType<typeof plan>) {
    const { wanted, task, record, notes, target } = p
    const tuned = s.airwave.dial
    const slider =
      'role="slider" aria-label="旋钮调谐" aria-valuemin="88" aria-valuemax="108" aria-valuenow="' +
      fm(tuned) +
      '"'
    const dial = '<button class="aw-dial" data-wave="dial" type="button" ' + slider + '>' + A.knob + '</button>'
    const controls =
      '<div class="aw-fine"><button aria-label="降低频率" data-wave="minus">−</button><span>微调</span><button aria-label="提高频率" data-wave="plus">＋</button></div>'
    const tape =
      '<div class="aw-tape" aria-label="录音回放">' +
      (notes ||
        (p.air.off ? '<p>' + p.air.off + '</p>' : '<p>……这里是上南泽。司机朋友，路报分两段，请录好……</p>')) +
      '</div>'
    const vol = Math.round(deps.Radio.status().volume * 100)
    return (
      '<div class="aw-receiver"><div class="aw-brand"><b>上南泽调频</b><i></i><span>SNZ–30</span></div>' +
      '<div class="aw-radio"><div class="aw-screen"><div class="aw-lcd"><span>FM</span><strong>' +
      fm(tuned) +
      '</strong><span class="aw-station"></span><i aria-hidden="true"></i></div>' +
      '<div class="aw-ruler">' +
      A.scale +
      '<span>88</span><span>92</span><span>96</span><span>100</span><span>104</span><span>108</span>' +
      (task ? '<i style="left:' + (wanted.fm - 880) / 2 + '%"></i>' : '') +
      '<b></b></div><div class="aw-target">' +
      target +
      '</div></div>' +
      '<div class="aw-tune">' +
      dial +
      controls +
      '</div></div>' +
      '<div class="aw-under">' +
      tape +
      (record
        ? btn('record', cmd(s, p.asking ? 'read' : 'record'), '<i></i>' + record)
        : '<div class="aw-grille"></div>') +
      '</div>' +
      '<div class="aw-tools"><label>音量 <input aria-label="调节电台音量" type="range" min="0" max="100" value="' +
      vol +
      '"></label><span>← → 微调　⇧ 快调</span></div></div>'
    )
  }
  function paper(s: State, q: RadioTicket, r: ReturnType<AirwaveApi['report']>, i: number, archive: boolean) {
    const n = s.airwave.tickets.length
    const stub = required(R.stub(s, q.paper, q.at))
    const header =
      '<div class="aw-head">' +
      deps.htmlText(stub.name) +
      '<span>№ ' +
      String(i + 1).padStart(3, '0') +
      '</span></div>'
    const postmark = '<div class="aw-postmark">' + when(q.at) + ' · ' + deps.W.zones[q.zone][0] + '</div>'
    const flip = btn('flip', cmd(s, 'flip'), q.back ? '看票面 ↶' : '翻到背面 ↷')
    let body
    if (q.read) {
      body =
        '<div class="aw-letter"><h3>夜泊回信</h3><small>' +
        when(q.read) +
        '　FM 106.1</small>' +
        '<p>' +
        deps.Nightmail.reply(s, q, r) +
        '</p></div>' +
        (R.next(s) && !archive ? btn('next', cmd(s, 'next'), '取下一张废票') : '')
    } else if (q.sent) {
      body =
        '<div class="aw-sent">' +
        A.envelope +
        '<p>' +
        r.road +
        '　' +
        r.condition +
        '</p><b>' +
        clock(q.sent) +
        '　已发往夜泊</b>' +
        '<small>22:00–05:00　FM 106.1</small></div>'
    } else if (!q.back) {
      body =
        '<div class="aw-front"><h3>' +
        stub.type +
        '</h3>' +
        A.print(stub) +
        '<b>' +
        stub.stamp +
        '</b><small>' +
        (stub.until ? when(stub.until) + ' 到期' : '副联　仅作留存') +
        '</small></div>' +
        flip
    } else {
      const choices = r.choices
        .map(
          (list, k) =>
            '<div class="aw-field"><b>' +
            (k ? '路况' : '路名') +
            '</b>' +
            (q.clips <= k
              ? '<small>等' + (k ? '续报' : '头一段') + '录音</small>'
              : list
                  .map((word, j) =>
                    btn(
                      'word',
                      cmd(s, 'write', String(k) + j),
                      word,
                      'data-pos="' + k + j + '" aria-pressed="' + (q.marks[k] === j) + '"'
                    )
                  )
                  .join('')) +
            '</div>'
        )
        .join('')
      body =
        choices +
        '<div class="aw-submit">' +
        flip +
        (!q.marks.includes(-1) ? btn('send', cmd(s, 'send'), '手机发给夜泊') : '') +
        '</div>'
    }
    const pages =
      n === 1
        ? ''
        : '<div class="aw-pages">' +
          (i > 0 ? btn('previous', 'airwaveview:page:' + (i - 1), '‹ 上张') : '') +
          '<span>' +
          (i + 1) +
          ' / ' +
          n +
          '</span>' +
          (archive ? btn('following', 'airwaveview:page:' + (i + 1), '下张 ›') : '') +
          '</div>'
    return (
      '<section class="aw-folder"><div class="aw-clip"></div><div class="aw-paper' +
      (q.read ? ' aw-open' : '') +
      '">' +
      header +
      postmark +
      body +
      '</div>' +
      (pages || A.pencil) +
      '</section>'
    )
  }
  function view(s: State): VenuePage {
    state = s
    const tickets = s.airwave.tickets
    const archive = page >= 0 && page < tickets.length - 1
    const i = archive ? page : tickets.length - 1
    const q = tickets[i],
      r = R.report(s, q),
      p = plan(s, q, r)
    const news = !p.air.off && R.notice(s)
    const header =
      '<div class="aw-top"><span>' +
      deps.W.zones[s.loc][0] +
      '　' +
      clock(s.t) +
      '</span>' +
      btn('leave', cmd(s, 'leave'), '收票离座') +
      '</div>'
    return [
      '废票与夜泊台',
      '<div class="aw-desk">' +
        A.glass(s, q) +
        header +
        '<div class="aw-console">' +
        radio(s, q, p) +
        paper(s, q, r, i, archive) +
        '</div>' +
        '<div class="aw-base"><output aria-live="polite">' +
        (hint || caption(s, q, p, s.airwave.dial)) +
        '</output></div>' +
        (news ? '<p class="aw-news">本区简讯　' + deps.htmlText(news) + '</p>' : '') +
        '</div>',
    ]
  }
  function mount(same: boolean, reduced: boolean, _clock: VenueClock, fire: Send) {
    pause()
    const desk = document.querySelector<HTMLElement>('.aw-desk')
    if (!desk || desk.closest('[inert]')) return
    const root = desk
    const ctrl = new AbortController()
    release = () => ctrl.abort()
    function on<K extends keyof HTMLElementEventMap>(
      el: HTMLElement | Document,
      key: K,
      fn: (e: HTMLElementEventMap[K]) => void,
      opts?: AddEventListenerOptions
    ): void
    function on(el: Window | Document, key: string, fn: () => void, opts?: AddEventListenerOptions): void
    function on(el: EventTarget, key: string, fn: EventListener, opts: AddEventListenerOptions = {}) {
      el.addEventListener(key, fn, { signal: ctrl.signal, ...opts })
    }
    const pick = (sel: string) => element(root, sel)
    const s = state,
      q = s.airwave.tickets[page] || required(R.ticket(s))
    const p = plan(s, q, R.report(s, q))
    const dial = pick('.aw-dial'),
      ruler = pick('.aw-ruler'),
      out = pick('output')
    const active = () => root.isConnected && !root.closest('[inert]') && !document.hidden
    const start = s.airwave.dial
    let hz = start,
      drag: { id: number; el: HTMLElement } | null,
      lastHiss = 0
    const clamp = (n: number) => Math.max(880, Math.min(1080, Math.round(n)))
    function tune(n: number, snap = false) {
      const near = snap && R.stations.find((v) => Math.abs(v.fm - n) <= (p.air.weak ? 1 : 2.5))
      hz = near ? near.fm : clamp(n)
      const station = R.stations.find((v) => v.fm === hz)
      root.style.setProperty('--aw-angle', (hz - 880) * 1.5 - 150 + 'deg')
      root.style.setProperty('--aw-pos', (hz - 880) / 2 + '%')
      root.classList.toggle('aw-locked', p.task && hz === p.wanted.fm && !p.air.off)
      pick('.aw-lcd strong').textContent = fm(hz)
      pick('.aw-station').textContent = p.air.off
        ? '断讯'
        : station
          ? station.name + (p.air.weak ? ' · 弱' : '')
          : '沙沙…'
      dial.setAttribute('aria-valuenow', fm(hz))
      dial.setAttribute('aria-valuetext', 'FM ' + fm(hz) + ' MHz')
      out.classList.remove('aw-error')
      out.textContent = caption(s, q, p, hz)
      if (hz !== start && !p.air.off && performance.now() - lastHiss > 140) {
        deps.Radio.hiss()
        lastHiss = performance.now()
      }
    }
    tune(start)
    if (hint) reject(hint)
    if (same) {
      const node = focus && root.querySelector<HTMLElement>(focus)
      queueMicrotask(() => {
        if (!active()) return
        if (focus) (node || dial).focus({ preventScroll: true })
        if (last === 'send' && q.sent && p.asking) dial.scrollIntoView({ block: 'nearest' })
        if (['flip', 'page', 'read'].includes(last) || (last === 'record' && q.clips === 2))
          pick('.aw-folder').scrollIntoView({ block: 'nearest' })
      })
    }
    if (
      !reduced &&
      !matchMedia('(prefers-reduced-motion: reduce)').matches &&
      same &&
      ['flip', 'read', 'next', 'page'].includes(last)
    ) {
      pick('.aw-paper').animate(
        [
          { transform: 'translateY(-4px) scaleX(.72)', opacity: 0.6 },
          { transform: 'none', opacity: 1 },
        ],
        { duration: 175, easing: 'steps(5)' }
      )
    }
    function commit() {
      if (active() && hz !== start) fire(cmd(s, 'dial', hz))
    }
    function move(e: PointerEvent) {
      if (!drag || drag.id !== e.pointerId) return
      const b = drag.el.getBoundingClientRect()
      let next
      if (drag.el === ruler) next = 880 + (200 * (e.clientX - b.left)) / b.width
      else {
        const x = e.clientX - b.left - b.width / 2,
          y = e.clientY - b.top - b.height / 2
        if (Math.hypot(x, y) < b.width * 0.1) return
        const a = (Math.atan2(x, -y) * 180) / Math.PI
        if (Math.abs(a) > 160) return
        next = 880 + (a + 150) / 1.5
      }
      tune(next, true)
    }
    const cancel = () => {
      if (!drag) return
      drag = null
      tune(start)
    }
    for (const el of [dial, ruler]) {
      on(el, 'pointerdown', (e) => {
        if (!e.isPrimary || e.button !== 0 || drag) return
        e.preventDefault()
        dial.focus({ preventScroll: true })
        drag = { id: e.pointerId, el }
        el.setPointerCapture(e.pointerId)
        move(e)
      })
      on(el, 'pointermove', move)
      on(el, 'pointerup', (e) => {
        if (drag?.id !== e.pointerId) return
        move(e)
        drag = null
        commit()
      })
      on(el, 'pointercancel', cancel)
      on(el, 'lostpointercapture', cancel)
      on(
        el,
        'wheel',
        (e) => {
          if (!active() || drag) return
          e.preventDefault()
          tune(hz - Math.sign(e.deltaY) * (e.shiftKey ? 10 : 1))
          commit()
        },
        { passive: false }
      )
    }
    for (const evt of ['blur', 'pagehide', 'resize']) on(window, evt, cancel)
    for (const evt of ['visibilitychange', 'freeze']) on(document, evt, cancel)
    for (const [name, delta] of [
      ['minus', -1],
      ['plus', 1],
    ] as const)
      on(pick('[data-wave="' + name + '"]'), 'click', () => {
        tune(hz + delta)
        commit()
      })
    const volume = required(root.querySelector('input'))
    on(volume, 'input', () => deps.Radio.setVolume(volume.valueAsNumber / 100))
    on(
      document,
      'keydown',
      (e) => {
        if (!active() || drag || e.isComposing || e.altKey || e.ctrlKey || e.metaKey || e.target === volume)
          return
        const key = e.key.toLowerCase()
        const changes: Record<string, number> = {
          arrowleft: -1,
          arrowright: 1,
          arrowup: 1,
          arrowdown: -1,
          pageup: 10,
          pagedown: -10,
        }
        const change = changes[key]
        if (change) {
          dial.focus({ preventScroll: true })
          tune(hz + change * (e.shiftKey ? 10 : 1))
          commit()
        } else if (!e.repeat && (key === 'enter' || key === ' ') && e.target === dial) {
          const button =
            root.querySelector<HTMLElement>('.aw-record') ||
            root.querySelector<HTMLElement>('.aw-send') ||
            root.querySelector<HTMLElement>('.aw-flip') ||
            root.querySelector<HTMLElement>('.aw-next')
          button?.click()
        } else return
        e.preventDefault()
        e.stopPropagation()
      },
      { capture: true }
    )
  }
  return Object.freeze({
    enter,
    view,
    mount,
    pause,
    after,
    select,
    reject,
    link,
    confirm: () => null,
  })
}
export type AirwaveRoomApi = ReturnType<typeof createAirwaveRoom>
