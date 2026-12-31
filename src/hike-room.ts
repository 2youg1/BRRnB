import { roomText, type VenuePage, type VenueClock } from './venue-views.ts'
import type { WorldCommand } from './commands'
import * as time from './calendar.ts'
import type { HikeApi, HikeShift } from './hike'
import type { HikeArtApi } from './hike-art'
import { canvas, element, type Send } from './room-elements.ts'
type State = Parameters<HikeApi['ready']>[0]
type Walker = Omit<HikeShift, 'from'>
type Road = NonNullable<ReturnType<HikeApi['road']>>
type Shore = ReturnType<HikeArtApi['shore']> & { width?: number; height?: number }
type Spot = { q: Road; p: number[]; t: number; tripod?: boolean }
type Drag = { id: number; x: number; y: number; tripod?: boolean; moved?: boolean; target?: Spot | null }
type Control = { pointer: number } & ({ dial: true } | { x: number; y: number; dial?: false; moved?: boolean })
type Lens = NonNullable<HikeShift['lens']>
type Dependencies = { Hike: HikeApi; HikeArt: HikeArtApi; Exposure: { warning(s: State): string } }
export function createHikeRoom(deps: Dependencies) {
  const { Hike: R, HikeArt: A } = deps
  const { round, min, max, abs } = Math
  let state: State,
    release: (() => void) | null,
    album = -1,
    lastAction = '',
    stride: { u: Walker; to: number } | null,
    peek = ''
  let sceneCache: { tag: string; scene: Shore } | undefined,
    plateCache: { tag: string; pan: ReturnType<HikeArtApi['panorama']> } | undefined
  const call = (u: Walker, a: string, ...fields: (number | string)[]) =>
    'hike:' + a + ':' + [u.serial, ...fields].join('.')
  const btn = (k: string, label: string, style: string, extra = '') =>
    '<button class="hk-' + style + '" data-go="' + k + '" ' + extra + '>' + label + '</button>'
  const clamp = (v: number, a: number, b: number) => max(a, min(b, round(v)))
  function pause() {
    release?.()
    release = null
  }
  function enter() {
    pause()
    album = -1
    peek = ''
    lastAction = ''
    stride = null
  }
  function after(old: State, s: State, args: WorldCommand) {
    lastAction = roomText(args[1])
    peek = ''
    stride = lastAction === 'move' ? { u: R.ready(old), to: Number(roomText(args[2]).split('.')[1]) } : null
  }
  function select(s: State, a: string, b: string) {
    album = a === 'book' ? +b : -1
    peek = a === 'look' && peek !== b ? b : ''
    stride = null
    lastAction = a
  }
  function reject(text: string) {
    const el = document.querySelector('.hk-world output')
    if (!el) return false
    el.classList.add('hk-error')
    el.textContent = text
    return true
  }
  function hud(z: number, at: number, a: ReturnType<HikeApi['air']>) {
    return (
      '<div class="hk-hud"><b>' +
      R.title(z) +
      '</b>　' +
      time.clock(at) +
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
  function label(s: State, u: Walker) {
    if (s.loaded) return '工单还没签收。'
    if (R.urgent(s)) return (deps.Exposure.warning(s) || '手指冰凉。') + '就近出救护口。'
    if (peek === 'flag') {
      const a = R.air(s)
      return '风里像 ' + a.w.feel + '°。' + (a.protectedHigh ? '靠上边的墙走。' : '低处反倒背风。')
    }
    if (peek === 'bird')
      return R.kind(s.loc) === 'sea'
        ? '我挪一步。三只海鸥全给我让座，往前齐走一步。'
        : '领头的麻雀转了个身，后两只还在排队。'
    if (peek === 'guide') {
      const a = R.air(s)
      return a.high
        ? '“下层淹了，从台阶上来。”'
        : a.block
          ? '“风大，走高处护栏里侧。”'
          : '“拍下这里和尽头的两处景，下层有一台能装双景框。”'
    }
    if (peek === 'note') return R.comparison(s, s.loc, u.node)
    if (u.progress) return '沿脚下的路拖动，或点路牌走到头。'
    const refs = R.references(s)
    if (u.node === 2 && refs.length === 2) return '两张参照图齐了。举相机装上双景框。'
    if (u.node && lastAction === 'lower' && refs.length === 2)
      return '到' + R.place(s.loc, 2) + '，把两处景一起拍下来。'
    if (u.node && lastAction === 'lower' && refs.includes(u.node))
      return '相纸背面有个半框。另一半在' + R.place(s.loc, u.node === 1 ? 3 : 1) + '。'
    if (u.node) return '举起相机找' + R.subject(s.loc, u.node, s.t)[1] + '。'
    if (u.far) return '走回街口了。出步道，或者再看一眼。'
    const first = s.hikeAlbum
      ?.slice()
      .reverse()
      .find(([z]) => z === s.loc)
    return first
      ? '上回拍了' + R.subject(s.loc, first[1], first[2])[1] + '。这回走哪条？'
      : '点路牌或拖人上路，去拍' + R.subject(s.loc, 1, s.t)[1] + '。'
  }
  function camera(s: State, u: Walker, a: ReturnType<HikeApi['air']>) {
    if (!u.lens) return ''
    const dual = u.lens.length === 5
    const usable = u.node === 2 && R.references(s).length === 2
    const q = R.viewfinder(s, dual ? 4 : u.node)
    return (
      '<div class="hk-dark hk-camera">' +
      hud(s.loc, s.t, a) +
      '<div class="hk-rig' +
      (dual ? ' hk-dual' : '') +
      '"><canvas class="hk-metal" aria-hidden="true"></canvas>' +
      '<div class="hk-etched">取景　' +
      q.subject[1] +
      '</div>' +
      '<div class="hk-window"><canvas class="hk-photo" width="320" height="200"></canvas><i></i><b></b><em></em><output aria-live="polite"></output></div>' +
      (usable
        ? btn(call(u, 'hood'), dual ? '单景' : '双景', 'hood')
        : '<div class="hk-maker">北岸<br>３５</div>') +
      (dual
        ? '<label class="hk-focus hk-slide">左<input type="range" aria-label="横移脚架" min="-45" max="45" value="' +
          u.lens[4] +
          '">右</label>'
        : '') +
      btn(call(u, 'lower'), '放下', 'lower') +
      '<label class="hk-focus">近<input type="range" aria-label="调焦" min="0" max="100" value="' +
      u.lens[2] +
      '">远</label>' +
      '<div class="hk-light"><button role="slider" aria-label="曝光" aria-valuemin="-4" aria-valuemax="4" aria-valuenow="' +
      u.lens[3] +
      '"><canvas width="68" height="68"></canvas><span></span></button><div>暗　亮</div></div>' +
      btn(call(u, 'snap'), '快门', 'snap') +
      '</div><div class="hk-keys">' +
      (dual ? '方向键取景　Z X 移脚架' : '拖景或点目标　方向键取景') +
      '　A D 调焦　W S 曝光　空格拍照</div></div>'
    )
  }
  function view(s: State): VenuePage {
    state = s
    const z = s.loc,
      u: Walker = R.ready(s),
      a = R.air(s)
    let body
    if ((album >= 0 || u.proof !== undefined) && s.hikeAlbum) {
      const i = album >= 0 ? album : s.hikeAlbum.length - 1
      const [where, n, t] = s.hikeAlbum[i],
        sub = R.subject(where, n, t)
      const weather = R.air(s, t, where).w
      const aside = R.comparison(s, where, n)
      const refs = R.references(s, where)
      const mark =
        n === 1 || n === 3
          ? refs.length === 2
            ? '双景框在' + R.place(where, 2)
            : '半框 · 缺' + R.place(where, n === 1 ? 3 : 1)
          : ''
      body =
        '<div class="hk-dark hk-book"><figure><canvas class="hk-photo" width="320" height="200"></canvas><figcaption><strong>' +
        sub[1] +
        '</strong>　' +
        time.when(t) +
        ' · ' +
        R.title(where) +
        ' · ' +
        weather.sky +
        (mark ? '　<small>' + mark + '</small>' : '') +
        '<p>' +
        (aside || sub[2]) +
        '</p></figcaption></figure><div class="hk-pages">' +
        (album >= 0
          ? (i > 0 ? btn('hikeview:book:' + (i - 1), '←', 'turn') : '') +
            btn('hikeview:close', '合上 ' + (i + 1) + ' / ' + s.hikeAlbum.length, 'pack') +
            (i + 1 < s.hikeAlbum.length ? btn('hikeview:book:' + (i + 1), '→', 'turn') : '')
          : btn(call(u, 'lower'), '收好相片　↵', 'pack')) +
        '</div></div>'
    } else if (u.lens) body = camera(s, u, a)
    else {
      const tide = a.block
        ? a.block === '涨潮'
          ? '涨潮封滩，' + time.clock(s.t + a.ebb * 60) + ' 开栏'
          : '大风封路，走上层'
        : a.tidal
          ? (a.falling ? '退潮' : '涨水') + ' · 低道 ' + time.clock(s.t + a.rise * 60) + ' 拦潮'
          : ''
      body =
        '<canvas aria-label="观景步道"></canvas><div class="hk-signs"></div>' +
        hud(z, s.t, a) +
        '<div class="hk-tide">' +
        tide +
        (u.node === 3 && !u.progress
          ? (tide ? '　' : '') +
            (a.block
              ? '上路回程 23 分'
              : '上路 23 分 · 下路 ' +
                Math.ceil((990 + (a.w.gust >= 9 && a.protectedHigh ? 300 : 0)) / 60) +
                ' 分')
          : '') +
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
    if (album >= 0 || u.lens)
      body =
        '<canvas class="hk-shore" aria-hidden="true"></canvas>' +
        body +
        '<canvas class="hk-hands" aria-hidden="true"></canvas>'
    return [R.title(z), '<div class="hk-world">' + body + '</div>']
  }
  function mount(same: boolean, reduced: boolean, _clock: VenueClock, fire: Send) {
    pause()
    const root = document.querySelector<HTMLElement>('.hk-world')
    if (!root || root.closest('[inert]')) return
    const world = root
    const ctrl = new AbortController(),
      { signal } = ctrl
    const on = <K extends keyof HTMLElementEventMap>(
      el: HTMLElement,
      k: K,
      f: (e: HTMLElementEventMap[K]) => void
    ) => el.addEventListener(k, f, { signal })
    const s = state,
      route = R.ready(s),
      u: Walker = route,
      z = s.loc,
      at = performance.now()
    const still = reduced || matchMedia('(prefers-reduced-motion: reduce)').matches
    const output = world.querySelector('output'),
      c = world.querySelector<HTMLCanvasElement>('.hk-photo') || canvas(world, 'canvas')
    const say = (msg: string, warn = false) => {
      if (!output) return
      output.classList.toggle('hk-error', warn)
      output.textContent = msg
    }
    let resize: ResizeObserver | undefined,
      frame = 0,
      releaseDrag = () => {}
    const valid = () => !signal.aborted && world.isConnected && !world.closest('[inert]')
    release = () => {
      ctrl.abort()
      cancelAnimationFrame(frame)
      resize?.disconnect()
    }
    const key = (run: (key: string, event: KeyboardEvent) => boolean) =>
      document.addEventListener(
        'keydown',
        (e) => {
          if (!valid() || e.ctrlKey || e.altKey || e.metaKey || e.isComposing) return
          const k = e.key.toLowerCase()
          if (
            e.target instanceof Element &&
            e.target.matches('button:focus-visible') &&
            (k === 'enter' || k === ' ') &&
            e.target.closest('.hk-world')
          )
            return
          if (!run(k, e)) return
          e.preventDefault()
          e.stopPropagation()
        },
        { signal, capture: true }
      )
    window.addEventListener('blur', () => releaseDrag(), { signal })
    document.addEventListener('visibilitychange', () => releaseDrag(), { signal })
    window.addEventListener('pagehide', () => releaseDrag(), { signal })
    document.addEventListener('freeze', () => releaseDrag(), { signal })
    const mapFor = (target: HTMLCanvasElement) => {
      const ratio = max(1, min(world.clientWidth / 335, world.clientHeight / 300, 1.72))
      const w = (target.width = clamp(world.clientWidth / ratio, 266, 1250))
      const h = (target.height = clamp(world.clientHeight / ratio, 260, 830))
      const tag = [w, h, s.seed, s.scenario, s.t, z].join()
      if (sceneCache?.tag !== tag) sceneCache = { tag, scene: A.shore(s, w, h) }
      return sceneCache.scene
    }
    function panorama(loc: number, index: number, t: number) {
      const tag = [loc, index, t, s.seed, s.scenario].join()
      if (plateCache?.tag !== tag) plateCache = { tag, pan: A.panorama(s, loc, index, t) }
      return plateCache.pan
    }
    if (world.querySelector('.hk-shore')) {
      const backdrop = () => {
        const ground = canvas(world, '.hk-shore')
        const map = mapFor(ground)
        A.animate(ground, map, A.path(z, map.w, map.h, u.node, u.next, u.progress / 100), 0, 0, u.far ? -1 : 1)
        if (world.querySelector('.hk-metal')) A.metal(canvas(world, '.hk-metal'))
        A.gloves(canvas(world, '.hk-hands'), element(world, '.hk-rig,figure'))
      }
      backdrop()
      resize = new ResizeObserver(() => {
        if (valid()) backdrop()
      })
      resize.observe(world)
    }
    if ((album >= 0 || u.proof !== undefined) && s.hikeAlbum) {
      const [where, n, t, ...lens] = s.hikeAlbum[album >= 0 ? album : s.hikeAlbum.length - 1]
      A.expose(c, panorama(where, n, t), lens)
      if (!still && lastAction === 'snap')
        element(world, 'figure').animate(
          [
            { opacity: 0.2, translate: '0 14px' },
            { opacity: 1, translate: '0' },
          ],
          { duration: 310, easing: 'steps(7)' }
        )
      key((k, e) => {
        if (e.repeat) return false
        if (k === 'enter' || k === ' ') element(world, '.hk-pack').click()
        else if (album > 0 && k === 'arrowleft') fire('hikeview:book:' + (album - 1))
        else if (album >= 0 && k === 'arrowright' && album + 1 < (s.hikeAlbum?.length ?? 0))
          fire('hikeview:book:' + (album + 1))
        else return false
        return true
      })
      return
    }
    const initial = u.lens
    if (initial) {
      const pan = panorama(z, initial.length === 5 ? 4 : u.node, s.t)
      const lens: Lens = [...initial],
        win = element(world, '.hk-window'),
        focus = world.querySelector<HTMLInputElement>('.hk-focus:not(.hk-slide) input'),
        rail = world.querySelector<HTMLInputElement>('.hk-slide input'),
        ev = element(world, '.hk-light button')
      if (!focus) return
      const commit = () => {
        if (lens.join() !== initial.join()) fire(call(u, 'glass', ...lens))
      }
      const redraw = () => {
        A.expose(c, pan, lens)
        const v = R.inspect(pan.q, lens)
        win.classList.toggle('hk-centered', v.frame)
        win.classList.toggle('hk-clear', v.sharp)
        win.classList.toggle('hk-ready', v.ok)
        element(world, '.hk-snap').classList.toggle('hk-ready', v.ok)
        const miss = u.miss !== undefined && initial.join() === lens.join()
        say((miss ? '没拍清 · ' : '') + v.cue, miss)
        focus.parentElement?.classList.toggle('hk-good', v.sharp)
        ev.parentElement?.classList.toggle('hk-good', v.lit)
        focus.value = String(lens[2])
        if (rail) {
          rail.value = String(lens[4])
          rail.parentElement?.classList.toggle('hk-good', v.matched)
        }
        ev.setAttribute('aria-valuenow', String(lens[3]))
        element(world, '.hk-light button span').textContent = (lens[3] > 0 ? '+' : '') + lens[3]
        A.dial(canvas(world, '.hk-light button canvas'), lens[3], v.lit)
      }
      redraw()
      let drag: Control | null = null
      const move = (e: PointerEvent) => {
        if (drag?.pointer !== e.pointerId || drag.dial) return
        const rect = c.getBoundingClientRect()
        const dx = e.clientX - drag.x,
          dy = e.clientY - drag.y
        if (abs(dx) + abs(dy) > 4) drag.moved = true
        if (drag.moved) {
          lens[0] = clamp(initial[0] - (320 * dx) / rect.width, -160, 160)
          lens[1] = clamp(initial[1] - (200 * dy) / rect.height, -80, 80)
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
        if (!drag.dial && !drag.moved) {
          lens[0] = clamp(initial[0] + (320 * (e.clientX - rect.left)) / rect.width - 160, -160, 160)
          lens[1] = clamp(initial[1] + (200 * (e.clientY - rect.top)) / rect.height - 100, -80, 80)
        }
        drag = null
        commit()
      })
      releaseDrag = () => {
        drag = null
        lens.splice(0, lens.length, ...initial)
        redraw()
      }
      on(c, 'pointercancel', releaseDrag)
      for (const control of [focus, rail]) {
        if (!control) continue
        on(control, 'input', () => {
          lens[control === rail ? 4 : 2] = Number(control.value)
          redraw()
        })
        on(control, 'change', commit)
        on(control, 'pointercancel', releaseDrag)
      }
      function rotate(e: PointerEvent) {
        if (drag?.pointer !== e.pointerId || !drag.dial) return
        const b = ev.getBoundingClientRect()
        const x = e.clientX - b.left - b.width / 2,
          y = e.clientY - b.top - b.height / 2
        if (Math.hypot(x, y) < b.width * 0.1) return
        const a = Math.atan2(x, -y)
        if (Math.abs(a) > 2.8) return
        lens[3] = clamp(a / 0.54, -4, 4)
        redraw()
      }
      on(ev, 'pointerdown', (e) => {
        if (!e.isPrimary || e.button !== 0) return
        drag = { pointer: e.pointerId, dial: true }
        ev.setPointerCapture(e.pointerId)
        rotate(e)
        e.preventDefault()
      })
      on(ev, 'pointermove', rotate)
      on(ev, 'pointerup', (e) => {
        if (drag?.pointer !== e.pointerId || !drag.dial) return
        rotate(e)
        drag = null
        commit()
      })
      on(ev, 'pointercancel', releaseDrag)
      const adjust = (index: number, d: number) => {
        lens[index] = clamp((lens[index] ?? 0) + d, [-160, -80, 0, -4, -45][index], [160, 80, 100, 4, 45][index])
        commit()
      }
      on(win, 'wheel', (e) => {
        e.preventDefault()
        adjust(2, -Math.sign(e.deltaY) * 5)
      })
      key((k, e) => {
        if (drag) return false
        if (e.target === ev && ['arrowleft', 'arrowdown', 'arrowright', 'arrowup'].includes(k)) {
          adjust(3, ['arrowleft', 'arrowdown'].includes(k) ? -1 : 1)
          return true
        }
        if (rail && ['x', 'z'].includes(k)) {
          adjust(4, k === 'x' ? 5 : -5)
          return true
        }
        if (k === 'f' && !e.repeat && world.querySelector('.hk-hood')) {
          fire(call(u, 'hood'))
          return true
        }
        if ((e.target === focus || e.target === rail) && k.startsWith('arrow')) return false
        const dirs: Record<string, [number, number]> = {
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
    let map: Shore,
      drag: Drag | null = null
    const signs = element(world, '.hk-signs')
    const a = R.air(s),
      roads = [0, 1, 2, 3].map((n) => R.road(s, n, route, a))
    const cmd = (q: Road) => call(u, 'move', q.to, q.portion)
    function layout() {
      map = mapFor(c)
      const { w, h } = map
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
            here || !q ? call(u, 'raise') : cmd(q),
            first,
            'sign' + (here ? ' hk-shoot' : q?.closed ? ' hk-shut' : ''),
            style + ' data-node="' + n + '"'
          )
        })
        .join('')
      const inspect = (name: string, k: string, n: number, x: number, y: number) => {
        const [px, py] = map.points[n]
        const el = document.createElement('button')
        el.dataset.go = 'hikeview:look:' + k
        el.setAttribute('aria-label', name)
        el.className = 'hk-look'
        el.style.left = ((px + x) * 100) / w + '%'
        el.style.top = ((py + y) * 100) / h + '%'
        signs.append(el)
      }
      inspect('看风向', 'flag', 0, 18, -51)
      inspect('看亭子里的手写条', 'guide', 1, -23, -47)
      inspect('看看排队的鸟', 'bird', 2, -33, -7)
      if (u.node && !u.progress && R.comparison(s, z, u.node)) {
        signs.insertAdjacentHTML('beforeend', btn('hikeview:look:note', '核对托付', 'memo'))
      }
      animate()
    }
    function pos(start: number, end: number, v: number) {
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
      A.animate(c, map, point, elapsed / 1000, step, side, peek)
    }
    const highlight = (n?: number) =>
      signs
        .querySelectorAll<HTMLElement>('[data-node]')
        .forEach((b) => b.classList.toggle('hk-near', Number(b.dataset.node) === n))
    function nearest(e: PointerEvent) {
      const rect = c.getBoundingClientRect()
      const x = ((e.clientX - rect.left) * map.w) / rect.width,
        y = ((e.clientY - rect.top) * map.h) / rect.height
      if (x < 0 || y < 0 || x > map.w || y > map.h) return
      let found: Spot | undefined,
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
      if (!e.isPrimary || e.button !== 0) return
      const spot = nearest(e)
      if (!spot) return
      if (!u.progress && u.node && spot.t < 12) {
        const { left, top, width, height } = c.getBoundingClientRect()
        const [cx, cy] = map.points[u.node]
        if (
          Math.abs(((e.clientX - left) * map.w) / width - cx - 13) < 12 &&
          Math.abs(((e.clientY - top) * map.h) / height - cy + 18) < 15
        )
          spot.tripod = true
      }
      c.setPointerCapture(e.pointerId)
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, tripod: spot.tripod }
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
        moved = drag.moved,
        tripod = drag.tripod
      releaseDrag()
      if (!v) return
      if (v.t < 4 || (!moved && tripod)) {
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
        const directions: Record<string, number> = { arrowup: 1, arrowdown: 2, arrowleft: 0, arrowright: 3 }
        const n = directions[k]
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
      const tick = (now: number) => {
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
  return Object.freeze({ view, mount, pause, after, enter, reject, select, confirm: () => null })
}
