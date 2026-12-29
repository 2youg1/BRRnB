;(() => {
  'use strict'
  const O = Outpatient
  let release,
    state,
    held = '',
    message = '',
    motion = '',
    chat = 0,
    withdraw = false,
    focus = ''
  function pause() {
    release?.()
    release = null
  }
  function enter() {
    pause()
    held = message = motion = focus = ''
    chat = 0
    withdraw = false
  }
  function view(s) {
    state = s
    return [
      Clinic.site(s).name,
      '<div class="op-room"><canvas aria-hidden="true"></canvas><canvas aria-hidden="true"></canvas><div class="op-objects"></div><div class="op-head"></div><div class="op-caption" role="status"></div></div>',
    ]
  }
  function worker(s, p) {
    const z = s.loc === 3 ? 0 : s.loc === 19 ? 1 : 2
    if (['desk', 'receipt'].includes(p.stage))
      return (p.kind === 'fill' ? ['柏药师', '高药师', '朱药师'] : ['赵医生', '骆医生', '刘医生'])[z]
    return ['阿榛', '小芦', '于姐'][z]
  }
  const short = {
    visit: '近况或上餐',
    review: '这次报告',
    lab: '检查单',
    take: '上顿饭的时间',
    nose: '鼻科的旧单',
    fill: '取药联',
    burn: '暖具使用记',
  }
  const service = (s, p) => (p.kind === 'review' && !Clinic.reports(s).length ? '近况' : short[p.kind])
  const money = (n) => '¥' + (n / 100).toFixed(n % 100 ? 2 : 0)
  function tender(s, k, how) {
    const q = O.quote(s, k)
    if (q.issue) return q.issue
    const value = q.price * 100
    const cash = Purse.paperPart({ ...s, tender: how }, value)
    if (cash < value && !Purse.chargeable(s)) return '付款码没亮，现钞也不够。'
    return (
      (cash ? '现钞 ' + money(cash) : '') +
      (cash && cash < value ? '，' : '') +
      (cash < value ? '扫码 ' + money(value - cash) : '') +
      '。交到缴费口，收款不退。'
    )
  }
  function hint(g) {
    const { s, p, site, stage, worker, call } = g
    if (withdraw) return '医生还没交单。离开要放弃这次处置，已经付的 ¥' + p.price + ' 不退。'
    if (message) return message
    if (stage === 'form') {
      if (site.public && Benefits.reason(s)) return Benefits.reason(s)
      if (W.minute(s) < site.open || W.minute(s) >= site.close) return '门上贴着接诊时间，' + O.hours(s) + '。'
      if (p.kind) return '号纸拿好了。把「' + O.titles[p.kind] + '」送进取号机。'
      if (!O.options(s).length) return '有单在外院。随访夹里能翻到原窗口。'
      return worker + '　挑张挂号纸，塞进取号机。老单都在随访夹。'
    }
    if (stage === 'queue')
      return p.paper
        ? '手里是 ' + call.code + '。看清叫号窗，过号多排 ' + call.extra + ' 分钟。'
        : '等号时翻翻钱包。把' + service(s, p) + '夹进病历。'
    if (stage === 'counter') {
      const quote = O.quote(s, p.kind)
      if (quote.issue) return quote.issue
      if (p.kind === 'fill') return '同用途只记一份护理，日用品另算。能划掉，再交钱。'
      if (Clinic.order(s)?.stage === 'request' && ['lab', 'review'].includes(p.kind))
        return '旧单日期写在中间。可划掉或加回，空单只收回诊费。'
      return '拿付款码或现钞交到缴费口。收款后，离开不退费。'
    }
    if (stage === 'receipt') {
      if (p.kind === 'visit') return '取回回单，随访夹里有新开的检查单。'
      if (p.kind === 'nose') return '这回日期圈好了。把单子收进夹子里。'
      if (p.kind === 'review')
        return Clinic.order(s) ? '回单带一联取药单。收进夹子，到药房看看。' : '医生把报告递还给我。这回没开药。'
      return p.kind === 'fill' ? '药师系好了袋子。收好取件收据。' : '医生把单子递了回来。收进随访夹。'
    }
    if (p.kind === 'fill')
      return O.ready(s, p) ? '联上的都齐了。提起袋口签收。' : '翻面看封口，对号装袋。同名的放一起了，别串号。'
    if (p.kind === 'nose') return '旧票根压在玻璃下。把红框移到下回见面的日期。'
    if (p.kind === 'burn') return '护士拆开包扎材料。红框对上自己的号，盖领用章。'
    if (O.numbered(p)) return '上轨对号，下轨按项目数拉开夹口。压印领报告。'
    if (p.mark) return O.topics(s).find((v) => v.key === p.mark).text + ' 可以请医生签单了。'
    return worker + '　想先说哪件事？用铅笔圈给我看。'
  }
  function select(s, a, b) {
    const p = s.outpatientShift || {}
    const v = Clinic.site(s)
    held = ''
    message = ''
    withdraw = a === 'early'
    if (a === 'talk') {
      const lines = {
        19: ['窗外那座塔每晚扫两遍。值夜的能省个闹钟。', '别看纸鸥翅膀薄。上回停电，举着它叫完了最后九个号。'],
        9: ['上坡的二路车到站，一车人一块来。', '窗台那盆是橘子。一直没黄，怕我们拿它盖章。'],
        3: ['打印机也算当班的。午饭吃掉了半卷纸。', '这边钟走得快？楼下那只慢七分钟。'],
      }
      message = worker(s, p) + '　' + lines[s.loc][chat++ % 2]
    }
    if (a === 'bird')
      message = [
        '取号纸折的海鸥。肚子上还隐约看得见“请稍候”。',
        '纸鸥换了个方向。今天风从取号机那边吹。',
        '翅膀底下，一枚蓝章，“准假半天”。',
      ][chat++ % 3]
    if (a === 'sign')
      message =
        v.name +
        '　' +
        O.hours(s) +
        '。问诊 ¥' +
        v.visit +
        '，回诊 ¥' +
        v.review +
        '，常用药一份 ¥' +
        v.med +
        '。'
    if (a === 'form') {
      const q = O.quote(s, b)
      if (!p.kind) held = b
      message = q.issue || O.titles[b] + '　¥' + q.price + ' · ' + q.min + ' 分钟。送进取号机。'
    }
    if (a === 'paper') {
      held = b
      message = O.papers(s).find((v) => v.key === b).text + ' 夹进病历试试。'
    }
    if (a === 'money') {
      held = b
      message = tender(s, p.kind, b)
    }
    if (a === 'slot') message = '挂号纸在木架上，选一张再来。'
    if (a === 'clip') message = '病历夹里还缺' + service(s, p) + '。'
    if (a === 'pencil') message = '圈一行，我好翻给医生看。'
    if (a === 'bag') message = '拿起盒子，背面能看到取件号。'
    if (a === 'folder') message = '带着病历去 ' + O.call(s, p).code + ' 亮着的窗口。'
    if (a === 'scanner') message = '今天交 ¥' + O.quote(s, p.kind).price + '。先拿好现钞或付款码。'
    if (a === 'reply') message = '纸边还温着。收好回单。'
  }
  function after(old, s, args) {
    held = message = focus = ''
    withdraw = false
    const [, a, b] = args
    motion = a
    const p = s.outpatientShift
    if (a === 'door' && p?.stage === 'queue')
      message = '过号了，绕回队尾多等 ' + O.call(s).extra + ' 分钟。新号是 ' + O.call(s).code + '。'
    if (a === 'drop' || a === 'add') {
      const l = Clinic.lines(s).find((l) => l.key === b)
      message =
        (a === 'drop' ? '划掉' : '加回') +
        l.label +
        '。' +
        (l.group || '') +
        ' ' +
        (O.quote(s, p.kind).issue || '现在 ¥' + O.quote(s, p.kind).price + '。')
      focus = 'outpatient:' + (a === 'drop' ? 'add' : 'drop') + ':' + b
    }
    if (a === 'mark' && !O.numbered(p))
      message = O.topics(s).find((v) => v.key === b).text + '　' + worker(s, p) + '点了点头，等着签单。'
    if (a === 'pack') message = O.ready(s) ? '联上的都齐了。提起袋口签收。' : '放进一件。再核对袋里还缺什么。'
    if (a === 'reverse') {
      const l = O.parcels(s)[+b]
      message = l.label + '　' + l.tag + '，' + (l.damaged ? '纸封有裂口。' : '纸封完整。')
      focus = 'outpatient:pack:' + b
    }
  }
  function reject(why) {
    const node = document.querySelector('.op-caption')
    if (!node) return false
    node.classList.add('op-bad')
    node.textContent = why
    return true
  }
  function layout(g) {
    const { s, site, small, p, stage } = g
    const wx = W.weather(s)
    const leave =
      stage === 'receipt' || !s.outpatientShift
        ? ''
        : withdraw
          ? '<button data-go="outpatientview:stay">留下</button><button data-go="outpatient:leave:tear">弃单不退费</button>'
          : p.id
            ? '<button data-go="outpatientview:early">中止</button>'
            : '<button data-go="outpatient:leave">离开</button>'
    return (
      (withdraw
        ? ''
        : '<span><b>' +
          (small ? '' : W.zones[s.loc][0] + ' · ') +
          site.name +
          '　' +
          W.clock(s.t) +
          '</b><i>' +
          wx.sky +
          ' ' +
          Math.round(wx.temp) +
          '℃　' +
          money(s.l.cash) +
          '</i></span>') + leave
    )
  }
  function mount(same, still, _tick, send) {
    pause()
    const root = document.querySelector('.op-room')
    if (!root) return
    const s = state,
      p = s.outpatientShift || { stage: 'form' }
    const site = Clinic.site(s)
    const [base, fx] = root.querySelectorAll('canvas')
    const obj = root.querySelector('.op-objects'),
      head = root.querySelector('.op-head'),
      caption = root.querySelector('.op-caption')
    const calm = still || matchMedia('(prefers-reduced-motion: reduce)').matches
    const controller = new AbortController(),
      options = { signal: controller.signal }
    const img = CampPixel.image(s.loc)
    const started = performance.now()
    const action = !same ? 'enter' : motion
    motion = ''
    let g,
      canvas,
      frame,
      last = -100,
      drag,
      forget = false,
      box = ''
    function paint(t = performance.now()) {
      OutpatientArt.animate(canvas, g, calm ? 0 : t, calm ? 999 : Math.max(0, t - started), drag)
    }
    const size = () => root.clientWidth + 'x' + root.clientHeight
    function render(preview) {
      const aspect = root.clientWidth / root.clientHeight,
        small = aspect < 1.19 || root.clientWidth < 650
      const h = small ? Math.min(820, Math.max(560, Math.round(320 / aspect))) : 360
      const w = small ? Math.max(320, Math.round(aspect * h)) : Math.round(aspect * h)
      const d = small ? Math.max(156, Math.min(Math.round(h * 0.323), 230)) : 169
      const end = h - (small ? 61 : 29)
      const nodes = [],
        targets = []
      const css = (x, y, b, v) =>
        'left:' +
        (100 * x) / w +
        '%;top:' +
        (100 * y) / h +
        '%;width:' +
        (100 * b) / w +
        '%;height:' +
        (100 * v) / h +
        '%'
      const hit = (go, x, y, b, v, label, meta = {}) => {
        const index = targets.length
        targets.push({ x, y, w: b, h: v, go, ...meta })
        nodes.push(
          '<button type="button" data-go="' +
            go +
            '" class="op-hit ' +
            (meta.active ? 'op-grab ' : '') +
            (meta.style ? 'op-' + meta.style : '') +
            '" data-index="' +
            index +
            '"' +
            (meta.drag ? ' data-drag="' + meta.drag + '"' : '') +
            (meta.dial ? ' data-rail="true"' : '') +
            (meta.pressed == null ? '' : ' aria-pressed="' + meta.pressed + '"') +
            ' aria-label="' +
            htmlText(label) +
            '" style="' +
            css(x, y, b, v) +
            '">' +
            htmlText(meta.text || '') +
            '</button>'
        )
      }
      const txt = (x, y, b, v, lines, cls) =>
        nodes.push(
          '<span class="op-print ' +
            'op-' +
            cls.split(' ').join(' op-') +
            '" style="' +
            css(x, y, b, v) +
            '">' +
            lines.map((l) => '<i>' + htmlText(l) + '</i>').join('') +
            '</span>'
        )
      g = {
        s,
        p: preview || p,
        stage: p.stage,
        base,
        site,
        small,
        w,
        h,
        d,
        end,
        hit,
        txt,
        chat,
        held,
        motion: action,
        worker: worker(s, p),
        targets,
        call: p.kind && O.call(s, p),
      }
      OutpatientArt.draw(CampPixel.create(base, 184 + s.loc, w, h), g)
      canvas = CampPixel.create(fx, 41, w, h)
      if (preview) {
        const host = document.createElement('div')
        host.innerHTML = nodes.join('')
        const labels = host.querySelectorAll('.op-print')
        obj.querySelectorAll('.op-print').forEach((l, i) => l.replaceWith(labels[i]))
      } else {
        box = size()
        obj.innerHTML = nodes.join('')
        head.innerHTML = layout(g)
        root.classList.toggle('op-small', small)
        const scale = Math.min(root.clientWidth / w, root.clientHeight / h)
        root.style.setProperty(
          '--op-font',
          Math.max(13, Math.min(24, Math.round(scale * (small ? 14 : 9.5)))) + 'px'
        )
      }
      caption.textContent = hint(g)
      caption.classList.remove('op-bad')
      paint()
    }
    const button = (e) => e.target.closest('[data-index]')
    const info = (e) => g.targets[button(e)?.dataset.index]
    function point(e) {
      const r = root.getBoundingClientRect()
      return { x: ((e.clientX - r.left) / r.width) * g.w, y: ((e.clientY - r.top) / r.height) * g.h }
    }
    function over({ x, y }) {
      return g.targets.findLast((k) => x >= k.x && x <= k.x + k.w && y >= k.y && y <= k.y + k.h)
    }
    const rail = (k, pt) => Math.max(0, Math.min(k.dial.max, Math.floor(((pt.x - k.x) / k.w) * (k.dial.max + 1))))
    function cancel() {
      if (!drag) return
      const { id, el } = drag
      drag = null
      if (el.hasPointerCapture(id)) el.releasePointerCapture(id)
      forget = true
      if (root.isConnected) render()
    }
    function down(e) {
      if (drag || e.button !== 0 || !e.isPrimary) return
      forget = false
      const el = button(e),
        obj = info(e)
      if (!obj) return
      const pt = point(e)
      drag = { obj, id: e.pointerId, el, start: pt, ...pt, moved: false }
      el.setPointerCapture(e.pointerId)
    }
    function move(e) {
      if (!drag || e.pointerId !== drag.id) return
      const pt = point(e)
      if (!drag.moved && Math.hypot(pt.x - drag.start.x, pt.y - drag.start.y) < 3) return
      Object.assign(drag, pt, { moved: true })
      const key = drag.obj.dial?.key
      if (key) {
        const n = rail(drag.obj, pt)
        if (g.p[key] !== n) render({ ...p, [key]: n })
      } else if (drag.obj.drag) {
        const drop = over(pt)
        obj.querySelector('.op-target')?.classList.remove('op-target')
        if (drop && drop !== drag.obj && (drop.drop || drop.go.includes(':mark:')))
          obj.querySelector('[data-index="' + g.targets.indexOf(drop) + '"]')?.classList.add('op-target')
        paint()
      }
    }
    function up(e) {
      if (!drag || e.pointerId !== drag.id) return
      const { obj: k, moved, el } = drag
      drag = null
      const pt = point(e),
        drop = over(pt)
      if (!moved && !k.dial) {
        forget = document.elementFromPoint(e.clientX, e.clientY)?.closest('button') !== el
        return
      }
      forget = true
      obj.querySelector('.op-target')?.classList.remove('op-target')
      paint()
      if (pt.x < 0 || pt.x > g.w || pt.y < 0 || pt.y > g.h) {
        render()
        return
      }
      if (k.dial) {
        if (Math.abs(pt.y - k.y - k.h / 2) > k.h) return render()
        send('outpatient:' + k.dial.key + ':' + rail(k, pt))
        return
      }
      const id = k.drag
      if (!id) return
      let go
      if (g.stage === 'form' && drop?.drop === 'slot') go = 'outpatient:ticket:' + id
      if (g.stage === 'queue' && drop?.drop === 'folder' && id !== 'folder') go = 'outpatient:pin:' + id
      if (id === 'folder' && drop?.drop === 'door') go = drop.go
      if (g.stage === 'counter' && drop?.drop === 'pay') go = 'outpatient:pay:' + id
      if (id === 'receipt' && drop?.drop === 'receipt') go = 'outpatient:collect'
      if (id === 'pencil' && drop?.go.includes('outpatient:mark:')) go = drop.go
      if (id.startsWith('box') && drop?.drop === 'bag') go = k.go
      if (id.startsWith('front') && drop?.drop === 'bag') return reject('先翻到背面，看看号签和封口。')
      if (go) send(go)
      else reject('手松了，东西还在原处。')
    }
    function click(e) {
      const k = info(e)
      if ((e.detail && forget) || k?.dial) {
        e.preventDefault()
        e.stopPropagation()
        forget = false
        if (!e.detail && k?.dial)
          send('outpatient:' + k.dial.key + ':' + ((p[k.dial.key] + 1) % (k.dial.max + 1)))
      }
    }
    function keydown(e) {
      if (e.key === 'Escape' && drag) {
        e.preventDefault()
        e.stopPropagation()
        cancel()
        return
      }
      if (e.repeat && ['Enter', ' '].includes(e.key)) e.preventDefault()
      const k = info(e)
      if (!k?.dial || !['ArrowRight', 'ArrowLeft', 'Home', 'End', 'ArrowUp', 'ArrowDown'].includes(e.key)) return
      e.preventDefault()
      const { max, key } = k.dial
      const n =
        e.key === 'Home'
          ? 0
          : e.key === 'End'
            ? max
            : Math.max(0, Math.min(max, p[key] + (['ArrowLeft', 'ArrowDown'].includes(e.key) ? -1 : 1)))
      send('outpatient:' + key + ':' + n)
    }
    function loop(t) {
      if (!root.isConnected) return
      if (!document.hidden && document.hasFocus() && t - last > (t - started < 340 ? 31 : 92)) {
        paint(t)
        last = t
      }
      frame = requestAnimationFrame(loop)
    }
    render()
    if (!calm) frame = requestAnimationFrame(loop)
    if (!img.naturalWidth)
      img.addEventListener(
        'load',
        () => {
          if (!drag) render()
        },
        { ...options, once: true }
      )
    const observer = new ResizeObserver(() => {
      if (root.isConnected && size() !== box) {
        cancel()
        render()
      }
    })
    observer.observe(root)
    root.addEventListener('pointerdown', down, options)
    root.addEventListener('pointermove', move, options)
    root.addEventListener('pointerup', up, options)
    root.addEventListener('pointercancel', cancel, options)
    root.addEventListener('lostpointercapture', cancel, options)
    root.addEventListener('keydown', keydown, options)
    root.addEventListener('click', click, { ...options, capture: true })
    window.addEventListener('blur', cancel, options)
    window.addEventListener('pagehide', cancel, options)
    document.addEventListener('freeze', cancel, options)
    document.addEventListener('visibilitychange', cancel, options)
    if (focus)
      queueMicrotask(() => {
        if (root.isConnected) obj.querySelector('[data-go="' + focus + '"]')?.focus({ preventScroll: true })
      })
    release = () => {
      controller.abort()
      observer.disconnect()
      cancelAnimationFrame(frame)
      drag = null
    }
  }
  globalThis.OutpatientRoom = Object.freeze({
    enter,
    pause,
    mount,
    view,
    select,
    after,
    reject,
    confirm: () => null,
  })
})()
