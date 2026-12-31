import { roomText, type VenuePage, type VenueClock } from './venue-views.ts'
import type { WorldCommand } from './commands'
import { CampPixel as C, type Pixels } from './camp-pixel.ts'
import type { BathApi } from './bath'
import type { BathArtApi, Frame, Scene, State, Model, Point, Target, Drag, Lock, Dial } from './bath-art'
import type { Weather } from './climate'
type Dependencies = {
  Bath: BathApi
  BathArt: BathArtApi
  W: { weather(s: State): Weather; clock(t: number): string; zones: readonly (readonly [string, ...unknown[]])[] }
  htmlText: (t: string) => string
}
export function createBathRoom(deps: Dependencies) {
  const { Bath: B, BathArt: A, htmlText } = deps
  let scene: Scene,
    lock: Lock | null | undefined,
    stop: (() => void) | null,
    reply = '',
    held = '',
    focus = '',
    chat = 0,
    exiting = false,
    action = ''
  function pause() {
    stop?.()
    stop = null
  }
  function enter() {
    pause()
    reply = held = focus = action = ''
    chat = 0
    lock = null
    exiting = false
  }
  function view(s: State): VenuePage {
    const q = B.profile(s)
    if (!q) throw new Error('浴场已关门。')
    const current = B.current(s, q)
    const m: Model = 'tag' in current ? current : { stage: 'entry' }
    scene = { s, q, m, chat, wx: deps.W.weather(s) }
    return [
      q.sign,
      '<div class="bt-room"><canvas aria-hidden="true"></canvas><canvas aria-hidden="true"></canvas><div class="bt-hits"></div><div class="bt-head"></div><div class="bt-text" role="status"></div></div>',
    ]
  }
  function hint({ s, q, m }: Frame) {
    if (exiting) return '柜牌随鞋交回。剪过的票不退，这回没歇成。'
    if (reply) return reply
    switch (m.stage) {
      case 'entry':
        return (
          B.barred(s, q) ||
          (q.prior && q.keeper + '　' + q.mascot + '早就来上班了。老样子，木架取牌。') ||
          (q.repair
            ? '管网抢修。取块柜牌，高箱里还存着热水。'
            : q.humid
              ? '木架上拿牌。挨水池的柜子容易返潮。'
              : '木架上拿块柜牌吧。靠暖管的衣服干得快。')
        )
      case 'ticket':
        return q.number(m.tag) + ' 柜 · ¥' + q.plan.fee + '。剪票收款，出票不退。'
      case 'shoes':
        return '靴子放进「' + q.number(m.tag) + '」柜，换双拖鞋。'
      case 'jet':
        if (m.head < 0)
          return q.repair
            ? '管子在响。挑只喷头，高箱有热水。'
            : q.rush
              ? '晚班下工，共管有人抢水。挑只喷头。'
              : '扳开一只喷头，试试水压。'
        return B.warm(B.flow(q, m)) ? '水雾软了，伸手试试。' : '拧水量和混水。柔水或匀流，36° 到 40°。'
      case 'pan':
        return '一勺兑一勺。水量小些，兑到 36° 至 40°。'
      case 'spill':
        return B.basin(q, m) > 40 ? '盆边烫手。倒回一勺，添点儿凉的。' : '盆水还凉。倒回一勺，重接热的。'
      case 'foam':
        return B.test(q, m) || (m.clean ? '另一头还有沫。' : '毛巾横着过水，也能分两头冲。')
      case 'pool':
        return '提闸到金线，池温 36° 至 40°。'
      case 'towel':
        return B.dry(q, m)
          ? '水止住了，毛巾挂回横杆。'
          : q.heavy
            ? '手腕发酸。两头一上一下，使足劲。'
            : '两头反着拧，一边上，一边下。'
      case 'rack':
        return q.damp(m.tag) && !m.aired
          ? '「' + q.number(m.tag) + '」袖口还潮，送到暖风口。'
          : '找回「' + q.number(m.tag) + '」的干工装。'
      case 'change':
        return (
          q.keeper +
          (m.stamp ? '　' + q.mascot + '盖的鸭蹼章。把' : '　鞋也烤暖了。把') +
          '「' +
          q.number(m.tag) +
          '」还到铜钩上吧。'
        )
    }
    return ''
  }
  function select(s: State, a: string) {
    const { q, m } = scene
    reply = held = ''
    exiting = a === 'early'
    if (a === 'talk') reply = q.keeper + '　' + q.lines[(chat++ + q.order) % q.lines.length]
    if (a === 'duck')
      reply = [
        q.mascot + '的值日表。鞋柜边上领一只，带它去试水。',
        q.pan
          ? '橡皮鸭的左脚底下有一条鱼。跟盆底那条是一家。'
          : q.pool
            ? '白鸭顺着池水漂过去，今天也没赶上轮渡。'
            : '身上写着“老池专用”。都洗掉色了。',
      ][chat++ % 2]
    if (a === 'duck' && m.duck) reply = m.stamp ? q.mark : q.mascot + '抖了抖羽毛。水汽把嘴都熏湿了。'
    if (a === 'duck' && m.stage === 'change' && m.stamp) reply = q.mark
    if (a === 'neighbor')
      reply = q.rush ? '隔壁那双靴子还在往下掉冰碴。' : '铜钩底下一行小字，借鞋还一双，别还两只左脚。'
    if (a === 'price')
      reply = B.barred(s, q) || '¥' + q.plan.fee + '，约 ' + q.plan.min + ' 分钟。拿牌再来，剪过的票不退。'
    if (m.tag !== undefined && (a === 'boots' || a === 'key')) {
      held = a
      reply =
        a === 'boots'
          ? '提着靴带。对一对柜门上的号。'
          : m.stage === 'change'
            ? '木牌还到原先的铜钩。'
            : '腕带背面刻着「' + q.number(m.tag) + '」。'
    }
  }
  function after(old: State, s: State, args: WorldCommand) {
    reply = held = focus = ''
    exiting = false
    action = roomText(args[1])
    lock = action === 'boots' ? scene.latch : null
    if (!s.bathShift) return
    const q = B.profile(s)
    if (!q) throw new Error('浴场已关门。')
    const m = B.current(s, q)
    if (!('tag' in m)) return
    if (action === 'punch' && q.u.delay)
      reply = '排了 ' + q.u.delay + ' 分钟。靴子放进「' + q.number(m.tag) + '」柜。'
    if (action === 'wet' && q.repair) {
      reply =
        B.flow(q, m).low && !q.pool
          ? '咚、咚。热水管凉了，换高箱。'
          : q.pool
            ? '咚、咚。水管凉了，好在泉眼还冒着热气。'
            : '咚、咚。高箱存的水还热。' + (q.pan ? '兑一勺温水。' : '横冲毛巾上的泡沫。')
    }
    if (action === 'borrow') reply = q.mascot + '也要去试水。把靴子放进「' + q.number(m.tag) + '」柜吧。'
    if (action === 'float') reply = q.mascot + '往水里一扎，扑腾着盖了个鸭蹼章。轮到我了。'
    if (action === 'boots' && m.duck) reply = '挑喷头，调好水量和混水。' + q.mascot + '要先下水。'
    if (action === 'head' && m.stage === 'jet' && B.flow(q, m).noise) reply = '管子打颤。高箱还有存水。'
    if (action === 'fan') reply = '领子吹干了。取回「' + q.number(m.tag) + '」工装。'
    if (action === 'sweep' && m.stage === 'foam') reply = '那头还有点沫。'
    if (action === 'dump') reply = '盆底还剩一勺 ' + q.bowl + '° 的水。'
    if (['left', 'right'].includes(action) && m.left === m.right && m.left !== 3)
      reply = '拧顺了，水又滚回去了。两手反着来。'
    if (['heat', 'valve', 'left', 'right', 'red', 'blue'].includes(action)) focus = 'bathview:' + action
  }
  function reject(why: string) {
    const text = document.querySelector<HTMLElement>('.bt-text')
    if (!text) return false
    text.classList.add('bt-bad')
    text.textContent = why
    return true
  }
  function layout(g: Frame) {
    const { q, s, m } = g
    const cash = s.l.cash / 100
    const banner = q.sign + '　<time>' + deps.W.clock(s.t) + '</time>'
    const place = deps.W.zones[s.loc][0] + '　'
    const address =
      '<div class="bt-name"><b>' +
      banner +
      '</b><span>' +
      (g.small ? '' : place) +
      g.wx.sky +
      ' ' +
      Math.round(g.wx.temp) +
      '°　¥' +
      cash +
      '</span></div>'
    const exit = !s.bathShift
      ? ''
      : !s.bathShift.id
        ? '<button data-go="bath:leave">放牌</button>'
        : exiting
          ? '<button data-go="bathview:stay">留下</button><button data-go="bath:leave:forfeit">退场不退票</button>'
          : '<button data-go="bathview:early">提前走</button>'
    const br = ' · '
    const info =
      m.tag === undefined || g.small
        ? ''
        : '<span class="bt-code">' + q.number(m.tag) + ' 柜' + br + q.finish + '</span>'
    return (exiting ? '' : address + info) + '<div class="bt-exit">' + exit + '</div>'
  }
  function mount(same: boolean, still: boolean, _tick: VenueClock, send: (cmd: string) => void) {
    pause()
    const root = document.querySelector<HTMLElement>('.bt-room')
    if (!root) return
    const el = root
    const [base, fx] = el.querySelectorAll('canvas'),
      hitBox = el.querySelector<HTMLElement>('.bt-hits')
    const textBox = el.querySelector<HTMLElement>('.bt-text'),
      header = el.querySelector<HTMLElement>('.bt-head')
    if (!textBox || !hitBox || !header) return
    const status = textBox,
      hits = hitBox,
      head = header
    const controller = new AbortController(),
      signal = controller.signal
    const calm = still || matchMedia('(prefers-reduced-motion: reduce)').matches
    const img = C.image(scene.s.loc)
    let closing = !calm && lock
    lock = null
    const began = performance.now()
    if (closing) fx.classList.add('bt-lock')
    let g: Frame,
      p: Pixels,
      controllerSize = '',
      frame = 0,
      last = -200,
      drag: Drag | null,
      forget = false
    const size = () => el.clientWidth + 'x' + el.clientHeight
    function paint(t = 0) {
      if (closing) {
        const time = (t - began) / 315
        if (time >= 0 && time < 1 && !drag) return A.lock(p, closing, time)
        closing = null
        fx.classList.remove('bt-lock')
      }
      A.animate(p, g, t)
      if (drag?.moved && (!drag.dial || drag.item === 'sweep')) A.ghost(p, g, drag)
    }
    function draw(preview?: Model) {
      const aspect = el.clientWidth / el.clientHeight,
        small = aspect < 1.14
      const h = small ? Math.min(812, Math.max(430, Math.round(324 / aspect))) : 360,
        w = Math.round(aspect * h)
      const parts: string[] = [],
        targets: Target[] = []
      const position = (x: number, y: number, width: number, height: number) =>
        'left:' +
        (100 * (x - width / 2)) / w +
        '%;top:' +
        (100 * (y - height / 2)) / h +
        '%;width:' +
        (100 * width) / w +
        '%;height:' +
        (100 * height) / h +
        '%'
      const spot: Frame['spot'] = (
        go: string,
        x: number,
        y: number,
        width: number,
        height: number,
        name: string,
        cap: string,
        item = '',
        accept = '',
        style = '',
        dial
      ) => {
        const i = targets.length
        targets.push({ go, item, accept, dial, x, y, width, height, n: go.split(':')[2] })
        const active = held && held === item
        parts.push(
          '<button class="bt-spot ' +
            style +
            (active ? ' bt-held' : '') +
            '" data-go="' +
            go +
            '" data-index="' +
            i +
            '" data-item="' +
            item +
            '" aria-label="' +
            name +
            (dial && dial.a !== 'sweep' && g.m.tag !== undefined
              ? '，第' + (g.m[dial.a] - dial.start + 1) + '档，方向键调节'
              : '') +
            '" style="' +
            position(x, y, width, height) +
            '">' +
            (cap ? '<span>' + cap + '</span>' : '') +
            '</button>'
        )
      }
      const label: Frame['label'] = (x: number, y: number, width: number, height: number, lines, style: string) =>
        parts.push(
          '<div class="bt-label bt-' +
            style +
            '" style="' +
            position(x, y, width, height) +
            '">' +
            lines.map((t) => '<span>' + htmlText(t) + '</span>').join('') +
            '</div>'
        )
      g = {
        ...scene,
        windows: [],
        streams: [],
        drops: [],
        water: 0,
        w,
        h,
        small,
        spot,
        label,
        targets,
        m: preview || scene.m,
      }
      A.draw(C.create(base, 7137 + g.s.loc, w, h), g)
      if (g.latch) scene.latch = { ...g.latch, image: base }
      p = C.create(fx, 341, w, h)
      if (preview) {
        const fragment = document.createElement('div')
        fragment.innerHTML = parts.join('')
        const labels = fragment.querySelectorAll('.bt-label')
        hits.querySelectorAll('.bt-label').forEach((e, i) => e.replaceWith(labels[i]))
      } else {
        controllerSize = size()
        hits.innerHTML = parts.join('')
        head.innerHTML = layout(g)
        el.classList.toggle('bt-small', small)
        el.style.setProperty(
          '--bt-font',
          Math.max(14, Math.min(21, Math.round(Math.min(el.clientHeight / 40, el.clientWidth / 62)))) + 'px'
        )
      }
      status.textContent = hint(g)
      status.classList.remove('bt-bad')
      paint(calm ? 0 : performance.now())
    }
    function sprite(e: PointerEvent) {
      const b = el.getBoundingClientRect()
      return { x: ((e.clientX - b.left) * g.w) / b.width, y: ((e.clientY - b.top) * g.h) / b.height }
    }
    const at = (pt: Point, d: Dial) => {
      const v = d.vertical ? (d.y - pt.y) / d.len : (pt.x - d.x) / d.len
      return Math.max(d.start, Math.min(d.max, Math.round(d.start + (d.max - d.start) * v)))
    }
    const target = (e: Event) =>
      g.targets[
        Number(
          (e.target instanceof Element ? e.target : null)?.closest<HTMLElement>('[data-index]')?.dataset.index
        )
      ]
    const hovered = (pt: Point) =>
      g.targets
        .slice()
        .reverse()
        .find((i) => Math.abs(i.x - pt.x) <= i.width / 2 && Math.abs(i.y - pt.y) <= i.height / 2)
    function cancel() {
      if (!drag) return
      const { id } = drag
      drag = null
      for (const btn of el.querySelectorAll('button'))
        if (btn.hasPointerCapture(id)) btn.releasePointerCapture(id)
      forget = true
      if (el.isConnected) draw()
    }
    function start(e: PointerEvent) {
      if (drag || e.button !== 0 || !e.isPrimary) return
      const button = (e.target instanceof Element ? e.target : null)?.closest('button'),
        hit = target(e)
      forget = false
      if (!button) return
      const point = sprite(e)
      drag = { ...hit, ...point, button, origin: point, id: e.pointerId, moved: false }
      button.setPointerCapture(e.pointerId)
      if (hit?.dial) drag.value = at(point, hit.dial)
    }
    function slide(e: PointerEvent) {
      if (!drag || drag.id !== e.pointerId) return
      const pt = sprite(e)
      if (!drag.moved && Math.hypot(pt.x - drag.origin.x, pt.y - drag.origin.y) < 3) return

      Object.assign(drag, pt, { moved: true })
      if (!drag.item) return
      const d = drag.dial
      if (drag.item === 'roll' && scene.m.tag !== undefined && B.dry(scene.q, scene.m)) {
        const isHook = hovered(pt)?.accept === 'roll'
        hits.querySelector('[data-go="bath:hang"]')?.classList.toggle('bt-target', isHook)
        if (isHook) return
      }
      if (d && d.a !== 'sweep' && g.m.tag !== undefined && scene.m.tag !== undefined) {
        const value = at(pt, d)
        if (g.m[d.a] !== value) draw({ ...scene.m, [d.a]: value })
        return
      }
      hits.querySelector('.bt-target')?.classList.remove('bt-target')
      const hit = hovered(pt)
      if (
        hit &&
        (hit.accept === drag.item || (['palm', 'duck', 'spoon'].includes(drag.item) && hit.item === 'head'))
      )
        hits.querySelector('[data-index="' + g.targets.indexOf(hit) + '"]')?.classList.add('bt-target')
      paint(calm ? 0 : performance.now())
    }
    const dialCmd = (a: string, n: string | number) => 'bath:' + a + ':' + n
    function release(e: PointerEvent) {
      if (!drag || drag.id !== e.pointerId) return
      const held = drag,
        d = held.dial,
        pt = sprite(e)
      drag = null
      if (!held.item) {
        forget = document.elementFromPoint(e.clientX, e.clientY)?.closest('button') !== held.button
        return
      }
      if (!held.moved && !d) {
        if (Math.hypot(pt.x - held.origin.x, pt.y - held.origin.y) > 7) forget = true
        return
      }
      forget = true
      if (pt.x < 0 || pt.y < 0 || pt.x > g.w || pt.y > g.h) {
        draw()
        return
      }
      if (d) {
        if (
          held.item === 'roll' &&
          scene.m.tag !== undefined &&
          B.dry(scene.q, scene.m) &&
          hovered(pt)?.accept === 'roll'
        ) {
          send('bath:hang')
          return
        }
        const end = at(pt, d)
        if (d.a === 'sweep') {
          paint(calm ? 0 : performance.now())
          if (Math.abs(pt.y - d.y) > held.height * 0.72 || Math.abs(pt.x - d.x - d.len / 2) > d.len * 0.72) return
          send(dialCmd('sweep', held.value + '.' + end))
        } else send(dialCmd(d.a, end))
        return
      }
      const hit = hovered(pt)
      const pair = held.item + '>' + hit?.go
      let go = ''
      hits.querySelector('.bt-target')?.classList.remove('bt-target')
      if (['duck', 'spoon', 'palm'].includes(held.item) && hit?.item === 'head')
        go = g.m.head === Number(hit.n) ? held.go : hit.go
      else if (hit?.accept === held.item) {
        if (held.item === 'coat' && Number(held.n) !== g.m.tag) {
          paint()
          reject('那件不是我的。看看腕牌。')
          return
        }
        if (held.item === 'tag' || (held.item === 'head' && Number(held.n) !== g.m.head)) go = held.go
        else go = hit.go
      } else if (pair.startsWith('tag>bathview:price')) go = held.go
      else if (pair.startsWith('coat>bathview:key')) go = held.go
      if (go) {
        paint()
        send(go)
      } else {
        paint()
        reject('手松开了，东西还在原处。')
      }
    }
    function click(e: MouseEvent) {
      const d = target(e)?.dial
      if ((forget && e.detail) || d) {
        e.stopPropagation()
        e.preventDefault()
        if (!e.detail && d) adjust(d, 'Enter')
        forget = false
      }
    }
    function adjust(d: Dial, key: string) {
      const { a, start, max } = d
      if (a === 'sweep') {
        const v = key === 'ArrowRight' || (key === 'Enter' && g.m.clean === 1) ? 9 : 1
        send(dialCmd(a, v + '.' + v))
        return
      }
      if (g.m.tag === undefined) return
      const n = g.m[a]
      let value = n + (key === 'ArrowDown' || key === 'ArrowLeft' ? -1 : 1)
      if (key === 'Home') value = start
      if (key === 'End') value = max
      if (key === 'Enter' && a === 'right') value = n - 1
      if (value < start) value = key === 'Enter' ? max : start
      if (value > max) value = key === 'Enter' ? start : max
      send(dialCmd(a, value))
    }
    function keydown(e: KeyboardEvent) {
      if (e.key === 'Escape' && drag) {
        cancel()
        e.preventDefault()
        e.stopPropagation()
        return
      }
      if (e.repeat && ['Enter', ' '].includes(e.key)) {
        e.preventDefault()
        return
      }
      const d = target(e)?.dial
      if (!d || !['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return
      e.preventDefault()
      adjust(d, e.key)
    }
    function pulse(t: number) {
      if (!el.isConnected) return
      if (!document.hidden && document.hasFocus() && t - last > 75) {
        paint(t)
        last = t
      }
      frame = requestAnimationFrame(pulse)
    }
    draw()
    if (!calm) {
      if (!same || ['punch', 'boots', 'wet', 'dip', 'scoop', 'hang', 'dress'].includes(action))
        el.classList.add('bt-enter')
      frame = requestAnimationFrame(pulse)
    }
    if (!img.naturalWidth)
      img.addEventListener(
        'load',
        () => {
          if (!drag) draw()
        },
        { signal, once: true }
      )
    const observer = new ResizeObserver(() => {
      if (el.isConnected && size() !== controllerSize) {
        cancel()
        draw()
      }
    })
    observer.observe(el)
    el.addEventListener('pointerdown', start, { signal })
    el.addEventListener('pointermove', slide, { signal })
    el.addEventListener('pointerup', release, { signal })
    el.addEventListener('pointercancel', cancel, { signal })
    el.addEventListener('lostpointercapture', cancel, { signal })
    el.addEventListener('click', click, { capture: true, signal })
    el.addEventListener('keydown', keydown, { signal })
    document.addEventListener('visibilitychange', cancel, { signal })
    window.addEventListener('pagehide', cancel, { signal })
    window.addEventListener('blur', cancel, { signal })
    document.addEventListener('freeze', cancel, { signal })
    if (focus)
      queueMicrotask(() => {
        if (el.isConnected)
          hits.querySelector<HTMLElement>('[data-go="' + focus + '"]')?.focus({ preventScroll: true })
      })
    stop = () => {
      controller.abort()
      observer.disconnect()
      cancelAnimationFrame(frame)
      drag = null
    }
    action = ''
  }
  return Object.freeze({ enter, view, mount, after, select, reject, pause, confirm: () => null })
}
