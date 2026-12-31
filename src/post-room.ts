import { CampPixel, type Pixels } from './camp-pixel.ts'
import { required } from './garage-state.ts'
import type { Send } from './room-elements'
import type { PostApi } from './post'
import type { DispatchApi } from './dispatch'
import type { PurseApi } from './purse'
import { minute as minuteAt, clock, date } from './calendar.ts'
import { element, closest } from './room-elements.ts'
import type { PostArtApi, State, Form, Target, Grab, Desk } from './post-art'
type Dependencies = {
  PostArt: PostArtApi
  Post: PostApi
  Dispatch: DispatchApi
  Purse: PurseApi
  W: {
    zones: readonly (readonly [string, ...unknown[]])[]
    weather(s: State): { sky: string; temp: number; storm: boolean }
  }
  Benefits: { eligible(s: State): boolean }
  Transit: {
    service(
      s: State,
      trip: {
        from: number
        to: number
        plan: number
        at: number
        started: number
        side: number
        run: string
        ride: number
        price: number
      }
    ): { number: string; destination: string; depart: number; side: number }
  }
  htmlText(text: string): string
}

export function createPostRoom(deps: Dependencies) {
  let s: State,
    clear: (() => void) | null,
    held = false,
    story = 0,
    text = '',
    motion = '',
    focus = '',
    bus = 0
  const at = (z: number) => deps.W.zones[z][0]
  const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))
  function pause() {
    clear?.()
    clear = null
  }
  function enter() {
    pause()
    held = false
    story = bus = 0
    text = motion = focus = ''
  }
  function view(state: State): [string, string] {
    s = state
    return [
      deps.Post.name(s.loc) || '劳务窗口',
      '<div class="pt-room"><canvas></canvas><canvas></canvas><canvas></canvas><div class="pt-desk"></div><canvas></canvas><div class="pt-head"></div><div role="status" class="pt-voice"></div></div>',
    ]
  }
  function board(g: Desk) {
    const { p, q, active, shut } = g
    if (!deps.Post.open(s) && !active) return ['今日受理', deps.Post.hours(s.loc), '轮休 12:00–12:20', '卷帘落锁']
    if (!q || !p)
      return [
        deps.Post.name(s.loc),
        deps.Post.hours(s.loc),
        '明日派工 · 邮局代收',
        shut ? '午休至 12:20' : '翻工牌看去处',
      ]
    const { kind, z, minutes, cost, lunch, offer, number } = q
    if (active) {
      const head =
        p.stage === 'closed'
          ? '收号了'
          : p.stage === 'stub'
            ? '办妥　' + number + ' 号'
            : shut
              ? '午休至 12:20'
              : '叫号　' + (number - g.waiting)
      const name =
        kind === 'book'
          ? required(offer).j.name
          : kind === 'mail'
            ? deps.Post.name(s.loc) + '代收'
            : at(z) + '复核'
      const fee = kind === 'book' ? '派遣从件钱扣 ¥' + required(offer).fee : '收取 ¥' + cost
      return [
        head,
        name,
        p.stage === 'stub' ? fee.replace('收取', '已收') : fee,
        kind === 'mail' ? '仅收信件' : kind === 'audit' ? '退件原日期' : '明日报到，迟到作废',
      ]
    }
    if (kind === 'mail')
      return [
        '信箱 · 三周 ¥' + cost,
        deps.Post.address(s),
        deps.Post.short(deps.Post.first(s)) + '–' + deps.Post.short(q.stamp),
        '只收信件',
      ]
    if (kind === 'audit')
      return [
        '退件复核 ¥' + cost,
        at(z),
        deps.Post.date(required(s.reports)[z].until) + ' 自动销号',
        minutes + lunch + ' 分钟',
      ]
    const j = required(offer).j
    return [
      at(z),
      deps.Post.short(q.stamp) + '　' + j.start + '–' + j.finish + ' 时',
      j.requirement,
      '件钱 ¥' + required(offer).gross + ' 扣 ¥' + required(offer).fee,
    ]
  }
  function line(g: Desk) {
    const { p, q, active, shut } = g
    if (text) return text
    if (!active && deps.Post.closed(s)) return deps.Post.closed(s)
    if (!q || !p) {
      if (deps.Post.ticket(s)) return '派工联只代收这一班。点票面看报到地点。'
      if (!g.offers.length) return '明天的工牌没了。改地址看信封，复核看退件簿。'
      return '翻工牌看班次，改地址拆信封。' + (shut ? '午休也能取号。' : '')
    }
    if (!active) {
      if (deps.Post.reason(s, p.key)) return deps.Post.reason(s, p.key)
      const o = q.offer
      const detail = o
        ? (o.bonusPay ? '熟手另加 ¥' + o.bonusPay + '。' : '') +
          (o.supplies ? '耗材扣 ¥' + o.supplies + '。' : '') +
          '签到定价。'
        : q.kind === 'mail' && q.cost > 35
          ? deps.Benefits.eligible(s)
            ? '沿街改签加 ¥22。'
            : '专项欠付，另收 ¥22。'
          : ''
      return (
        detail +
        (q.lunch ? '午休多等 ' + q.lunch + ' 分钟。' : '') +
        '递进取号机，预计 ' +
        clock(s.t + (q.minutes + q.lunch) * 60) +
        ' 办好。'
      )
    }
    if (p.stage === 'stub') return '一半留柜台。收好手里这半。'
    if (p.stage === 'closed') return '错印要重排。今天收号了，没签收也没收费。'
    if (p.stage === 'signed') {
      const fee = payment(q)
      return (q.kind === 'book' ? '明日只派这一班。' : fee) + '从红箭头往下撕，签收留底。'
    }
    if (held) return '把章压在两联之间的红圈上。'
    if (q.kind === 'mail' && !p.lift) return '掀开信封左角，揭掉旧签。'
    if (p.choice < 0)
      return q.kind === 'mail'
        ? '从右边揭一张箱签，贴到信封上。'
        : q.kind === 'book'
          ? '拉右联，对上左边的街区和编号。'
          : '按退件日期和街区，把红框套在底簿上。'
    if (p.day < 0)
      return (
        '拨下面的日期轮，对准' +
        (q.kind === 'mail' ? '信箱用至日期。' : q.kind === 'audit' ? '原退件日。' : '报到日。')
      )
    return '叫到你了。把骑缝章压进红圈，错印重排 4 分钟。'
  }
  function payment(q: Form) {
    const due = q.cost * 100
    if (due > s.l.cash) return '余额不足。'
    const notes = deps.Purse.paperPart(s, due)
    if (notes < due && !deps.Purse.chargeable(s)) return '付款码没亮，现钞也不够。'
    const money = (n: number) => '¥' + (n / 100).toFixed(n % 100 ? 2 : 0)
    return (
      (notes ? '现钞 ' + money(notes) : '') +
      (notes && notes < due ? '，' : '') +
      (notes < due ? '扫码 ' + money(due - notes) : '') +
      '。'
    )
  }
  function busLine() {
    const list = deps.Dispatch.desk(s)[5].filter((z) => z !== s.loc)
    const to = list[bus % list.length]
    const main = { from: s.loc, to, plan: 0, at: 0, started: s.t, side: 0, run: 'main', ride: 0, price: 0 }
    const route = deps.Transit.service(s, main)
    const r = deps.Transit.service(s, { ...main, side: route.side })
    return r.number + ' 路　' + r.destination + '　' + clock(r.depart)
  }
  const sayings: Record<number, string[]> = {
    0: ['铁墙上第六张工牌。翻过来，垫的是你上星期那张照片。', '印章下面垫块废胶皮。隔壁量规台说震得慌。'],
    4: ['叫号纸贴那么低？上回整列车的人都蹲下了。', '落在这儿的伞都转去了编目室。人找伞，伞找人。'],
    5: ['「可联系」那格我填好了。电话不用摆我跟前。', '窗户朝北，号纸往南飞。捡着干净的递我。'],
    8: ['夜班社借书证？这儿借出去的是人。', '大学城那边连夹子都催还，记得只拿纸。'],
    15: ['墙纸底下那个插座也上锁了。', '对面数钱，我数号。轮到自己站队就都慢了。'],
    17: ['喇叭撤了。你听，调车场那一声可比它响。', '红笔不是批错，蓝的冻在昨晚那节车厢里了。'],
  }
  function select(_s: State, a: string) {
    motion = a
    focus = ''
    held = a === 'stamp' && !held
    if (a === 'talk') text = sayings[s.loc][story++ % 2]
    else if (a === 'line')
      text = [
        '我来查一张退件。包裹倒是回家了，我还没有。',
        '别学我扣两张工牌。一个人只能拿一张。',
        '这边只收工资信。手套落在厂里，得自己回去拿。',
      ][story++ % 3]
    else if (a === 'pins') text = '六张旧工牌。第六张底下垫的是你上周的照片。'
    else if (a === 'tree') text = '冻得太久，橘子都变成了硬糖。'
    else if (a === 'cup') text = '搪瓷杯里先泡过红茶，后来洗过红笔。'
    else if (a === 'bus') {
      bus++
      text = busLine() + '，按站牌时刻。'
    } else {
      const lines: Record<string, string> = {
        address: '把箱签贴在这里。',
        ticket: '先把手里的东西放回去。',
        empty: '这本簿子没夹退件。',
        slit: '先看清班次或信箱到期日，再拿号。',
        ring: '拿起印台上的骑缝章。',
        seam: '先沿两联间的虚线撕开。',
      }
      text = lines[a] || ''
    }
    if (held) focus = 'ring'
  }
  function after(old: State, now: State, [, a, b]: string[]) {
    text = focus = ''
    held = false
    motion = a
    const p = now.postShift
    if (a === 'pick') focus = 'post:queue'
    if (a === 'queue') focus = p?.key === 'mail' ? 'post:lift' : 'post:piece:0'
    if (a === 'lift') focus = 'post:piece:0'
    if (a === 'piece' || a === 'wheel') focus = 'post:' + a + ':' + b
    if (a === 'stamp' && p?.stage === 'bench') {
      const q = deps.Post.form(now)
      text =
        (!deps.Post.match(now, q, p.choice)
          ? q.kind === 'mail'
            ? '分局和箱号没对上。'
            : q.kind === 'audit'
              ? '套到旁人的退件了。'
              : '街区或编号不符。'
          : deps.Post.wheel(q)[p.day] !== q.stamp
            ? '日期印错了。'
            : '没压在骑缝上。') + '重排花了 4 分钟。'
    }
    if (a === 'back' && old.postShift?.stage === 'stub') text = '存根收进随身夹了。'
    if (a === 'back' && old.postShift?.stage === 'signed') text = '签收联退回了，没有办成。'
  }
  function reject(error: string) {
    const node = document.querySelector('.pt-voice')
    if (!node) return false
    node.textContent = error
    node.classList.add('pt-warn')
    return true
  }
  function mount(same: boolean, still: boolean, _tick: unknown, send: Send) {
    pause()
    const nodeRoot = document.querySelector<HTMLElement>('.pt-room')
    if (!nodeRoot) return
    const root = nodeRoot
    const p = s.postShift,
      active = !!p && p.stage !== 'read'
    const q = p ? deps.Post.form(s, p) : null
    const calm = still || matchMedia('(prefers-reduced-motion: reduce)').matches
    const controller = new AbortController(),
      config = { signal: controller.signal }
    const [bg, people, desk, fx] = root.querySelectorAll('canvas'),
      objects = element(root, '.pt-desk'),
      voice = element(root, '.pt-voice'),
      head = element(root, '.pt-head')
    const art = CampPixel.image(s.loc)
    const start = performance.now()
    const weather = deps.W.weather(s)
    const maxMove = (type: string) => (type === 'touch' ? 9 : 4)
    const action = motion
    motion = ''
    let g: Desk,
      upper: Pixels,
      hand: Pixels,
      grab: Grab | null,
      forget = false,
      size = '',
      frame = 0,
      last = -100
    const time = () => root.clientWidth + 'x' + root.clientHeight
    function paint(now = performance.now()) {
      const elapsed = calm ? 1600 : now - start
      deps.PostArt.people(upper, g, calm ? 0 : now, elapsed)
      deps.PostArt.effects(hand, g, grab, elapsed)
    }
    function render() {
      size = time()
      const a = root.clientWidth / root.clientHeight,
        small = a < 1.08 || root.clientWidth < 500
      const h = small ? clamp(Math.round(328 / a), 600, 870) : 408,
        w = Math.round(h * a)
      const d = Math.round(small ? clamp(h * 0.272, 174, 220) : active ? 154 : 195)
      const bottom = h - (small ? 70 : 30)
      const scale = small ? Math.min(w / 343, (d - 47) / 118) : Math.min(d / 122, w / 552)
      const targets: Target[] = [],
        nodes: string[] = []
      const css = (x: number, y: number, b: number, l: number) =>
        'left:' +
        (100 * x) / w +
        '%;top:' +
        (100 * y) / h +
        '%;width:' +
        (100 * b) / w +
        '%;height:' +
        (100 * l) / h +
        '%'
      const hit: Desk['hit'] = (go, x, y, b, l, label, meta = {}) => {
        const i = targets.length
        targets.push({ go, x, y, w: b, h: l, ...meta })
        nodes.push(
          '<button type="button" class="pt-hit' +
            (meta.on ? ' pt-picked' : '') +
            '" data-go="' +
            go +
            '" aria-label="' +
            deps.htmlText(label) +
            '" data-pt="' +
            i +
            '"' +
            (meta.drag ? ' data-move="' + meta.drag + '"' : '') +
            ' style="' +
            css(x, y, b, l) +
            '"></button>'
        )
      }
      const unit = root.clientWidth / w
      const large = document.body.classList.contains('large')
      const print = (x: number, y: number, b: number, l: number, lines: (string | number)[], style: string) => {
        const widest = Math.max(...lines.map((v) => String(v).replace(/[^\x20-\xff]/g, '__').length * 0.54))
        const size = Math.min(
          (b * unit) / Math.max(widest, 1),
          ((l * unit) / lines.length) * 0.85,
          (small ? 15 : 11.7) * unit * (large ? 1.19 : 1) * (style === 'sign' || style === 'price' ? 1.22 : 1)
        )
        nodes.push(
          '<div style="' +
            css(x, y, b, l) +
            ';font-size:' +
            Math.max(10, Math.floor(size * 10) / 10) +
            'px" class="pt-print pt-' +
            style +
            '">' +
            lines.map((v) => '<span>' + deps.htmlText(String(v)) + '</span>').join('') +
            '</div>'
        )
      }
      const waiting = active
        ? p.stage === 'bench' && !(p.choice >= 0 && p.day >= 0)
          ? p.choice >= 0 || p.day >= 0
            ? 1
            : required(q).ahead - 1
          : 0
        : deps.Post.open(s)
          ? 2
          : 0
      const minute = minuteAt(s)
      const shut = (!deps.Post.open(s) && !active) || (minute >= 720 && minute < 740 && (!active || !!waiting))
      g = {
        board: [],
        s,
        p,
        q,
        snow: weather.sky.includes('雪'),
        storm: weather.storm,
        active,
        action,
        w,
        h,
        d,
        bottom,
        small,
        scale,
        targets,
        print,
        hit,
        held,
        waiting,
        shut,
        pal: deps.PostArt.palettes[s.loc],
        sign: busLine(),
        offers: !deps.Post.ticket(s) && deps.Post.open(s) ? deps.Dispatch.offers(s) : [],
        speaking: action === 'talk',
        depart: ['queue', 'wheel', 'piece'].includes(action),
      }
      g.board = board(g)
      deps.PostArt.scene(CampPixel.create(bg, 201 + s.loc, w, h), g)
      upper = CampPixel.create(people, 411, w, h)
      hand = CampPixel.create(fx, 419, w, h)
      const work = CampPixel.create(desk, 721, w, h)
      if (!shut)
        hit(
          'postview:talk',
          w * (small ? 0.544 : 0.545),
          d - 108 * scale,
          Math.min(w * 0.3, 89 * scale),
          107 * scale,
          '问问柜员'
        )
      if (!small) {
        hit(
          waiting ? 'postview:line' : 'postview:tree',
          w * 0.095,
          d - 75 * scale * 0.85,
          w * 0.103,
          60 * scale * 0.85,
          waiting ? '问问前面的工友' : '看看橘子'
        )
        hit('postview:cup', w * 0.716 - 11, d - 57, 22, 23, '搪瓷杯')
        if (s.loc === 0 && !waiting) hit('postview:pins', w * 0.025 - 4, d - 77, 49, 29, '墙上的旧工牌')
      }
      if (active && q) deps.PostArt.bench(work, Object.assign(g, { p, q }))
      else deps.PostArt.hall(work, g)
      const all = deps.Post.reports(s)
      if (all.length > 1 && !active) {
        const z = all[(Math.max(0, all.indexOf(q?.z ?? -1)) + 1) % all.length]
        hit(
          'post:pick:audit-' + z,
          small ? w * 0.63 : w * 0.94,
          small ? bottom - 42 : bottom - 60,
          small ? w * 0.33 : w * 0.06,
          40,
          '翻下一张退件'
        )
        print(
          small ? w * 0.63 : w * 0.94,
          small ? bottom - 42 : bottom - 60,
          small ? w * 0.33 : w * 0.06,
          40,
          ['下张 ›'],
          'ivory'
        )
      }
      objects.innerHTML = nodes.join('')
      root.classList.toggle('pt-small', small)
      const leave = p ? '<button data-go="post:leave">出门</button>' : ''
      const back =
        p && p.stage !== 'stub' ? '<button data-go="post:back">' + (!active ? '放回' : '退号') + '</button>' : ''
      const info = date(s.t).md + ' ' + clock(s.t) + '　' + weather.sky + ' ' + Math.round(weather.temp) + '℃'
      head.innerHTML =
        '<div><span>' +
        (small ? '' : at(s.loc) + ' · ') +
        deps.Post.name(s.loc) +
        '</span><span>' +
        info +
        '</span></div>' +
        back +
        leave
      voice.textContent = line(g)
      voice.classList.toggle('pt-warn', p?.stage === 'closed' || (action === 'stamp' && p?.stage === 'bench'))
      paint()
    }
    const locate = (e: PointerEvent) => {
      const r = root.getBoundingClientRect()
      return { x: ((e.clientX - r.left) * g.w) / r.width, y: ((e.clientY - r.top) * g.h) / r.height }
    }
    const target = (e: Event) => g.targets[Number(closest(e.target, '[data-pt]')?.dataset.pt)]
    const node = (o: Target) => objects.querySelector<HTMLElement>('[data-pt="' + g.targets.indexOf(o) + '"]')
    const over = ({ x, y }: { x: number; y: number }) =>
      [...g.targets].reverse().find((t) => x >= t.x && x <= t.x + t.w && y >= t.y && y <= t.y + t.h)
    const clearDrag = () => {
      objects.querySelector('.pt-over')?.classList.remove('pt-over')
      root.classList.remove('pt-held')
    }
    function down(e: PointerEvent) {
      if (grab || !e.isPrimary || e.button !== 0) return
      forget = false
      const t = target(e)
      if (!t || !(e.target instanceof Element)) return
      if (e.pointerType === 'touch') e.preventDefault()
      const pt = locate(e)
      grab = { ...pt, start: pt, target: t, id: e.pointerId, el: e.target }
      e.target.setPointerCapture(e.pointerId)
    }
    function move(e: PointerEvent) {
      if (e.pointerId !== grab?.id) return
      const pt = locate(e)
      if (!grab.moving && Math.hypot(pt.x - grab.start.x, pt.y - grab.start.y) < maxMove(e.pointerType)) return
      Object.assign(grab, pt, { moving: true })
      const to = over(pt)
      clearDrag()
      if (grab.target.drag) root.classList.add('pt-held')
      if (to && (to.drop || to.drag === grab.target.drag)) node(to)?.classList.add('pt-over')
      paint()
    }
    function up(e: PointerEvent) {
      if (grab?.id !== e.pointerId) return
      const { target: t, moving, start: point } = grab
      grab = null
      const dest = locate(e),
        to = over(dest),
        { x, y } = dest
      clearDrag()
      paint()
      forget = moving || to !== t
      if (!moving && to === t && e.pointerType === 'touch') {
        forget = true
        e.preventDefault()
        return send(t.go)
      }
      if (!moving || x < 0 || y < 0 || x > g.w || y > g.h) return
      const k = t.drag
      if (k === 'turn') return send(t.go)
      if (k === 'slip' && to?.drop === 'slot') return send('post:queue')
      if (k === 'peel' && Math.hypot(x - point.x, y - point.y) > 14) return send('post:lift')
      if (k === 'label' && to?.drop === 'address') return send(t.go)
      if (
        k === 'piece' &&
        q?.kind === 'book' &&
        g.sheet &&
        x >= g.sheet.x &&
        x <= g.sheet.x + g.sheet.w * 0.55 &&
        y >= g.sheet.y &&
        y < g.sheet.y + g.sheet.h
      )
        return send(t.go)
      if (k && ['piece', 'wheel'].includes(k) && to?.drag === k) return send(to.go)
      if (k === 'stamp') {
        const r = required(g.sheet)
        if (to?.drop === 'ring') return send('post:stamp:' + deps.Post.spot(required(q)).join(','))
        return send(
          'post:stamp:' + Math.round((100 * (x - r.x)) / r.w) + ',' + Math.round((100 * (y - r.y)) / r.h)
        )
      }
      if (k === 'tear' && y - point.y > required(g.seam).h * 0.31 && Math.abs(point.x - x) < g.w * 0.23)
        return send('post:tear')
      if (k === 'keep' && (to?.drop === 'pocket' || y > point.y + 20)) return send('post:back')
      if (k) reject(k === 'tear' ? '沿着虚线往下撕。' : '手松了，东西还在原处。')
    }
    function cancel() {
      if (!grab) return
      const { el, id } = grab
      forget = true
      grab = null
      if (el.hasPointerCapture(id)) el.releasePointerCapture(id)
      clearDrag()
      paint()
    }
    function click(e: MouseEvent) {
      if (e.detail && (forget || ('pointerType' in e && e.pointerType === 'touch' && target(e)))) {
        e.preventDefault()
        e.stopPropagation()
        forget = false
      }
    }
    function key(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return
      if (e.key === 'Escape' && grab) {
        e.preventDefault()
        e.stopPropagation()
        cancel()
        return
      }
      if (e.repeat && [' ', 'Enter'].includes(e.key)) e.preventDefault()
      const t = target(e)
      if (!['wheel', 'piece', 'label'].includes(t?.drag ?? '') || !e.key.startsWith('Arrow')) return
      const n = Number(t.go.split(':')[2]),
        count = t.drag === 'wheel' ? 5 : deps.Post.pieces(s, required(q)).length
      const next = clamp(n + (['ArrowLeft', 'ArrowUp'].includes(e.key) ? -1 : 1), 0, count - 1)
      e.preventDefault()
      send('post:' + (t.drag === 'wheel' ? 'wheel' : 'piece') + ':' + next)
    }
    function animate(t: number) {
      if (!root.isConnected) return
      if (!document.hidden && document.hasFocus() && t - last > (t - start < 650 ? 35 : 110)) {
        paint(t)
        last = t
      }
      frame = requestAnimationFrame(animate)
    }
    render()
    if (!calm) frame = requestAnimationFrame(animate)
    if (!art.naturalWidth)
      art.addEventListener(
        'load',
        () => {
          if (!grab) render()
        },
        { ...config, once: true }
      )
    const watch = new ResizeObserver(() => {
      if (root.isConnected && time() !== size) {
        cancel()
        render()
      }
    })
    watch.observe(root)
    root.addEventListener('pointerdown', down, config)
    root.addEventListener('pointermove', move, config)
    root.addEventListener('pointerup', up, config)
    root.addEventListener('pointercancel', cancel, config)
    root.addEventListener('lostpointercapture', cancel, config)
    root.addEventListener('keydown', key, config)

    root.addEventListener(
      'touchstart',
      (e) => {
        if (target(e)) e.preventDefault()
      },
      { ...config, passive: false }
    )
    root.addEventListener('click', click, { ...config, capture: true })
    for (const event of ['pagehide', 'blur']) window.addEventListener(event, cancel, config)
    for (const event of ['freeze', 'visibilitychange']) document.addEventListener(event, cancel, config)
    if (focus)
      queueMicrotask(() => {
        if (!root.isConnected) return
        const next = g.targets.find((t) => (focus === 'ring' ? t.drop === 'ring' : t.go === focus))
        if (next) node(next)?.focus({ preventScroll: true })
      })
    clear = () => {
      controller.abort()
      watch.disconnect()
      cancelAnimationFrame(frame)
      grab = null
    }
  }
  return Object.freeze({ view, enter, select, after, reject, pause, mount, confirm: () => null })
}
export type PostRoomApi = ReturnType<typeof createPostRoom>
