import { roomText, type VenuePage, type VenueClock } from './venue-views.ts'
import type { WorldCommand } from './commands'
import * as time from './calendar.ts'
import { CampPixel, context2d, type Pixels } from './camp-pixel.ts'
import { element, closest, type Send } from './room-elements.ts'
import type { OutpatientApi } from './outpatient'
import type { OutpatientArtApi, Frame, State, Target, Sheet, Point, Drag } from './outpatient-art'
import type { LocalHeatApi } from './local-heat'
import type { ClinicApi } from './clinic'
import type { RhinitisApi } from './rhinitis'
type Dependencies = {
  Outpatient: OutpatientApi
  OutpatientArt: OutpatientArtApi
  Clinic: ClinicApi
  LocalHeat: LocalHeatApi
  Rhinitis: RhinitisApi
  Purse: { chargeable(s: State): boolean; paperPart(s: State, value: number): number }
  Benefits: { reason(s: State): string }
  W: { zones: readonly (readonly [string, ...unknown[]])[]; weather(s: State): { sky: string; temp: number } }
  htmlText: (v: string) => string
}
export function createOutpatientRoom(deps: Dependencies) {
  const { Outpatient: O, htmlText } = deps
  let release: ((exit: boolean) => void) | null,
    state: State,
    held = '',
    message = '',
    motion = '',
    chat = 0,
    withdraw = false,
    focus = '',
    aim: Point | null = null
  function pause(exit = false) {
    release?.(exit)
    release = null
  }
  function enter() {
    pause()
    held = message = motion = focus = ''
    chat = 0
    aim = null
    document.querySelector<HTMLElement>('.op-exit')?.remove()
    withdraw = false
  }
  function view(s: State): VenuePage {
    state = s
    return [
      deps.Clinic.site(s)?.name ?? '门诊',
      '<div class="op-room"><canvas aria-hidden="true"></canvas><canvas aria-hidden="true"></canvas><div class="op-objects"></div><div class="op-head"></div><div class="op-caption" role="status"></div></div>',
    ]
  }
  function worker(s: State, p: Sheet) {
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
  const service = (s: State, p: Sheet) =>
    p.kind === 'visit' && deps.Clinic.reports(s).length
      ? '近况或旧报告'
      : p.kind === 'review' && !deps.Clinic.reports(s).length
        ? '近况'
        : p.kind
          ? short[p.kind]
          : ''
  const money = (n: number) => '¥' + (n / 100).toFixed(n % 100 ? 2 : 0)
  function tender(s: State, k: string, how: string) {
    if (how !== 'paper' && how !== 'mobile') return '请出示付款码或现钞。'
    const q = O.quote(s, k)
    if (q.issue) return q.issue
    const value = (q.price ?? 0) * 100
    const cash = deps.Purse.paperPart({ ...s, tender: how }, value)
    if (cash < value && !deps.Purse.chargeable(s)) return '付款码没亮，现钞也不够。'
    return (
      (cash ? '现钞 ' + money(cash) : '') +
      (cash && cash < value ? '，' : '') +
      (cash < value ? '扫码 ' + money(value - cash) : '') +
      '。交到缴费口，收款不退。'
    )
  }
  function hint(g: Frame) {
    const { s, p, site, stage, worker, call } = g
    if (withdraw) return '医生还没交单。离开要放弃这次处置，已经付的 ¥' + p.price + ' 不退。'
    if (message) return message
    if (stage === 'form') {
      if (site.public && deps.Benefits.reason(s)) return deps.Benefits.reason(s)
      if (time.minute(s) < site.open || time.minute(s) >= site.close)
        return '门上贴着接诊时间，' + O.hours(s) + '。'
      if (p.kind) return '号纸拿好了。把「' + O.titles[p.kind] + '」送进取号机。'
      if (!O.options(s).length) return '有单在外院。随访夹里能翻到原窗口。'
      const o = deps.Clinic.order(s)
      if (o && !deps.Clinic.expired(s) && o.loc === s.loc)
        return (
          worker +
          '　' +
          (o.stage === 'fill'
            ? o.drugs?.length
              ? '取药联收好了。到药房核对包装。'
              : '取药联是空的。翻开随访夹，勾好再来。'
            : o.stage === 'request' && o.keys.length
              ? '这张检查单还能改。想好了再交钱。'
              : '上回的单子还在，挂回诊看单吧。')
        )
      return worker + '　挑张挂号纸，塞进取号机。老单都在随访夹。'
    }
    if (!p.kind || !call) return ''
    if (stage === 'queue')
      return p.paper
        ? '手里是 ' + call.code + '。看清叫号窗，过号多排 ' + call.extra + ' 分钟。'
        : '等号时翻翻钱包。把' + service(s, p) + '夹进病历。'
    if (stage === 'counter') {
      const quote = O.quote(s, p.kind)
      if (quote.issue) return quote.issue + (O.editable(s, p.kind) ? ' 能划掉或加回。' : '')
      if (p.kind === 'fill') return '同用途只记一份护理，日用品另算。能划掉，再交钱。'
      if (deps.Clinic.order(s)?.stage === 'request' && ['lab', 'review'].includes(p.kind))
        return '旧单日期写在中间。可划掉或加回，空单只收回诊费。'
      return '拿付款码或现钞交到缴费口。收款后，离开不退费。'
    }
    if (stage === 'receipt') {
      const next = O.referral(s, p)
      if (next) return '收好回单，或递到' + O.rooms[next] + '口连着挂号。下一笔还没缴费。'
      if (p.kind === 'visit') return '取回回单，随访夹里有新开的检查单。'
      if (p.kind === 'nose') return '这回日期圈好了。把单子收进夹子里。'
      if (p.kind === 'review')
        return deps.Clinic.order(s)
          ? '回单带一联取药单。收进夹子，到药房看看。'
          : '医生把报告递还给我。这回没开药。'
      return p.kind === 'fill' ? '药师系好了袋子。收好取件收据。' : '医生把单子递了回来。收进随访夹。'
    }
    if (p.kind === 'fill')
      return O.ready(s, p) ? '联上的都齐了。提起袋口签收。' : '翻面看封口，对号装袋。同名的放一起了，别串号。'
    if (p.kind === 'nose')
      return p.memory
        ? '把红框移到下回见面的日期，盖到随诊卡上。'
        : '圈好下回日期。选一样今天的小事，留在随诊卡上。'
    if (p.kind === 'burn')
      return !deps.LocalHeat.wound(s)
        ? '红印已经退了。核对号码，原封退回材料。'
        : p.unwrapped
          ? '领用联拆好了。红框对号，盖领用章。'
          : '把橙色纸封往右拉开，核对领用联上的号码。'
    if (O.numbered(p)) return '上轨对号，下轨按项目数拉开夹口。压印领报告。'
    if (p.mark) return O.topics(s).find((v) => v.key === p.mark)?.text + ' 可以请医生签单了。'
    return worker + '　想先说哪件事？用铅笔圈给我看。'
  }
  function select(s: State, a: string, b: string) {
    const p: Sheet = s.outpatientShift || { stage: 'form' }
    const v = deps.Clinic.site(s)
    if (!v) return
    held = ''
    message = ''
    withdraw = a === 'early'
    motion = a
    if (a === 'talk') {
      const lines: Record<number, string[]> = {
        19: ['窗外那座塔每晚扫两遍。值夜的能省个闹钟。', '别看纸鸥翅膀薄。上回停电，举着它叫完了最后九个号。'],
        9: ['上坡的二路车到站，一车人一块来。', '窗台那盆是橘子。一直没黄，怕我们拿它盖章。'],
        3: ['打印机也算当班的。午饭吃掉了半卷纸。', '这边钟走得快？楼下那只慢七分钟。'],
      }
      const shift = chat++
      let line = lines[s.loc][shift % 2]
      if (p.stage === 'desk' || p.stage === 'receipt') {
        const notes = {
          take: '台上的票根留给你。我那半张，等压好了再收。',
          lab: '下面的夹口留几行，要看你交钱时勾了几项。',
          visit: '你想聊哪件，我把哪件记在开头。',
          review: '翻得太勤，两个日期就容易看反。旧单压在左边。',
          fill: '有两件同名。今天的号签都在背面，封口也得看。',
          nose: s.rhinitis?.memory
            ? '夹页里还留着「' + deps.Rhinitis.caption(s.rhinitis.memory) + '」。'
            : '我这张日历每天都有人给它过生日。',
          burn: deps.LocalHeat.wound(s) ? '你拉开纸封，我帮你托着盘子。' : '红印已经退了。我把这一包放回去。',
        }
        if (shift % 2 === 0)
          line =
            p.stage === 'desk'
              ? notes[p.kind]
              : O.referral(s, p)
                ? '下一窗的机器认我盖的章。回单递过去，接着叫号。'
                : '回单拿稳了。门口风大，我追出去捡过好几趟。'
      }
      if (p.stage === 'counter' && shift % 2 === 0) {
        if (p.kind === 'fill') line = '袋子单算。同用途的盒子拿两件，也只记一份护理。'
        else if (O.editable(s, p.kind)) line = '看中间那一列，那天查过的，旧报告还在你夹子里。'
        else line = '码和现钞都能收。拿哪样先付哪样，差的从另一样补。'
      }
      message = worker(s, p) + '　' + line
    }
    if (a === 'bird')
      message = [
        '取号纸折的海鸥。肚子上还隐约看得见“请稍候”。',
        '纸鸥换了个方向。今天风从取号机那边吹。',
        '翅膀底下，一枚蓝章，“准假半天”。',
      ][chat++ % 3]
    if (a === 'tea')
      message = [
        '于姐的搪瓷缸，缸底敲出两个小坑。橘子核就卡在里面。',
        '水汽又起来了。那盆橘子没结果那年，于姐也放了两片皮。',
      ][chat++ % 2]
    if (a === 'printer')
      message = [
        '机器吐出一小截空白。阿榛说这行是它的签名。',
        '沿着虚线撕开，背面印着“请勿沿此线撕开”。',
        '热敏纸又缩回去一点。午休了。',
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
      const titles: Readonly<Record<string, string>> = O.titles
      const q = O.quote(s, b)
      if (!p.kind) held = b
      message = q.issue
        ? q.issue + (O.editable(s, b) ? ' 取号后能改。' : '')
        : titles[b] + '　¥' + q.price + ' · ' + q.min + ' 分钟。送进取号机。'
    }
    if (a === 'prior') {
      const o = deps.Clinic.order(s)
      const old = deps.Clinic.reports(s)[0]
      message =
        o && ['lab', 'review', 'fill'].includes(b)
          ? '这张单 ' + time.when(deps.Clinic.expires(o)) + ' 到期。'
          : '贴在挂号纸旁的小存根。'
      if (['visit', 'take'].includes(b))
        message = old ? '上次在' + deps.Clinic.site(s, old.loc)?.name + '拿的报告。' : '随访夹里还没存过报告。'
      if (b === 'burn') message = deps.LocalHeat.wound(s)?.note ?? ''
      if (b === 'nose')
        message = s.rhinitis?.memory
          ? '上回写了「' + deps.Rhinitis.caption(s.rhinitis.memory) + '」。'
          : '旧票根印着白塔。'
    }
    if (a === 'prior' && O.carried(s, b)) {
      held = 'prior:' + b
      message += ' 连纸带号一起递进取号机。'
    }
    if (a === 'paper') {
      held = b
      message = O.papers(s).find((v) => v.key === b)?.text + ' 夹进病历试试。'
    }
    if (a === 'money' && p.kind) {
      held = b
      message = tender(s, p.kind, b)
    }
    if (a === 'slot') message = '挂号纸在木架上，选一张再来。'
    if (a === 'clip') message = '病历夹里还缺' + service(s, p) + '。'
    if (a === 'pencil') message = '圈一行，我好翻给医生看。'
    if (a === 'bag') message = '拿起盒子，背面能看到取件号。'
    if (a === 'folder' && p.kind) message = '带着病历去 ' + O.call(s, p).code + ' 亮着的窗口。'
    if (a === 'scanner' && p.kind) message = '今天交 ¥' + O.quote(s, p.kind).price + '。先拿好现钞或付款码。'
    if (a === 'reply' && p.kind)
      message = O.referral(s, p) ? '纸边还温着。收进夹子，或递到下一窗叫号。' : '纸边还温着。收好回单。'
  }
  function after(old: State, s: State, args: WorldCommand) {
    held = message = focus = ''
    withdraw = false
    const [, a, b] = args
    motion = roomText(a)
    const p = s.outpatientShift
    if (!p) return
    if (a === 'door' && p?.stage === 'queue')
      message = '过号了，绕回队尾多等 ' + O.call(s).extra + ' 分钟。新号是 ' + O.call(s).code + '。'
    if (a === 'drop' || a === 'add') {
      const l = deps.Clinic.lines(s).find((l) => l.key === b)
      if (!l) return
      message =
        (a === 'drop' ? '划掉' : '加回') +
        l.label +
        '。' +
        ('group' in l ? l.group : '') +
        ' ' +
        (O.quote(s, p.kind).issue || '现在 ¥' + O.quote(s, p.kind).price + '。')
      focus = 'outpatient:' + (a === 'drop' ? 'add' : 'drop') + ':' + l.key
    }
    if (a === 'mark' && !O.numbered(p))
      message = O.topics(s).find((v) => v.key === b)?.text + '　' + worker(s, p) + '点了点头，等着签单。'
    if (a === 'pack') message = O.ready(s) ? '联上的都齐了。提起袋口签收。' : '放进一件。再核对袋里还缺什么。'
    if (a === 'memory') {
      const item = O.memories(s).find((l) => l.key === b)
      if (!item) return
      message = item.text + ' 记下「' + item.value + '」。'
    }
    if (a === 'reverse') {
      held = roomText(b)
      const l = O.parcels(s)[Number(b)]
      message = l.label + '　' + l.tag + '，' + ('damaged' in l && l.damaged ? '纸封有裂口。' : '纸封完整。')
      focus = 'outpatient:pack:' + held
    }
  }
  function reject(why: string) {
    const node = document.querySelector<HTMLElement>('.op-caption')
    if (!node) return false
    node.classList.add('op-bad')
    node.textContent = why
    return true
  }
  function layout(g: Frame) {
    const { s, site, small, p, stage } = g
    const wx = deps.W.weather(s)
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
          (small ? '' : deps.W.zones[s.loc][0] + ' · ') +
          site.name +
          '　' +
          time.clock(s.t) +
          '</b><i>' +
          wx.sky +
          ' ' +
          Math.round(wx.temp) +
          '℃　' +
          money(s.l.cash) +
          '</i></span>') + leave
    )
  }
  function mount(same: boolean, still: boolean, _tick: VenueClock, send: Send) {
    pause()
    const container = document.querySelector<HTMLElement>('.op-room')
    if (!container) return
    const root = container
    const s = state,
      p: Sheet = s.outpatientShift || { stage: 'form' }
    const location = deps.Clinic.site(s)
    if (!location) return
    const site = location
    const [base, fx] = root.querySelectorAll('canvas')
    const obj = element(root, '.op-objects'),
      head = element(root, '.op-head'),
      caption = element(root, '.op-caption')
    const calm = still || matchMedia('(prefers-reduced-motion: reduce)').matches
    const controller = new AbortController(),
      options = { signal: controller.signal }
    const img = CampPixel.image(s.loc)
    const started = performance.now()
    const action = !same ? 'enter' : motion,
      pointAt = aim
    aim = null
    motion = ''
    let g: Frame,
      canvas: Pixels,
      frame = 0,
      last = -100,
      drag: Drag | null = null,
      forget = false,
      box = ''
    function paint(t = performance.now()) {
      deps.OutpatientArt.animate(canvas, g, calm ? 0 : t, calm ? 999 : Math.max(0, t - started), drag)
    }
    const size = () => root.clientWidth + 'x' + root.clientHeight
    function render(preview?: Sheet) {
      const aspect = root.clientWidth / root.clientHeight,
        small = aspect < 1.19 || root.clientWidth < 480
      const h = small ? Math.min(820, Math.max(560, Math.round(320 / aspect))) : 360
      const w = small ? Math.max(320, Math.round(aspect * h)) : Math.round(aspect * h)
      const d = small ? Math.max(156, Math.min(Math.round(h * 0.323), 230)) : 169
      const end = h - (small ? 61 : 29)
      const nodes: string[] = [],
        targets: Target[] = []
      const css = (x: number, y: number, b: number, v: number) =>
        'left:' +
        (100 * x) / w +
        '%;top:' +
        (100 * y) / h +
        '%;width:' +
        (100 * b) / w +
        '%;height:' +
        (100 * v) / h +
        '%'
      const hit: Frame['hit'] = (
        go: string,
        x: number,
        y: number,
        b: number,
        v: number,
        label: string,
        meta = {}
      ) => {
        const index = targets.length
        targets.push({ x, y, w: b, h: v, go, label, ...meta })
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
      const txt: Frame['txt'] = (x: number, y: number, b: number, v: number, lines: string[], cls: string) =>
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
        aim: pointAt,
        worker: worker(s, p),
        targets,
        call: p.kind ? O.call(s, p) : undefined,
        pal: [],
        night: false,
      }
      deps.OutpatientArt.draw(CampPixel.create(base, 184 + s.loc, w, h), g)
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
          Math.max(small ? 13 : 11, Math.min(24, Math.round(scale * (small ? 14 : 9.5)))) + 'px'
        )
      }
      caption.textContent = hint(g)
      caption.classList.remove('op-bad')
      paint()
    }
    const button = (e: Event) => closest(e.target, '[data-index]')
    const info = (e: Event) => g.targets[Number(button(e)?.dataset.index)]
    function point(e: PointerEvent) {
      const r = root.getBoundingClientRect()
      return { x: ((e.clientX - r.left) / r.width) * g.w, y: ((e.clientY - r.top) / r.height) * g.h }
    }
    function over({ x, y }: Point) {
      return g.targets
        .slice()
        .reverse()
        .find((k) => x >= k.x && x <= k.x + k.w && y >= k.y && y <= k.y + k.h)
    }
    const rail = (k: Target, pt: Point) =>
      Math.max(0, Math.min(k.dial?.max ?? 0, Math.floor(((pt.x - k.x) / k.w) * ((k.dial?.max ?? 0) + 1))))
    function cancel() {
      if (!drag) return
      const { id, el } = drag
      drag = null
      root.classList.remove('op-dragging')
      if (el.hasPointerCapture(id)) el.releasePointerCapture(id)
      forget = true
      if (root.isConnected) render()
    }
    function down(e: PointerEvent) {
      if (drag || e.button !== 0 || !e.isPrimary) return
      forget = false
      const el = button(e),
        obj = info(e)
      if (!obj || !el) return
      const pt = point(e)
      aim = { x: pt.x / g.w, y: pt.y / g.h }
      drag = { obj, id: e.pointerId, el, start: pt, ...pt, moved: false }
      el.setPointerCapture(e.pointerId)
    }
    function move(e: PointerEvent) {
      if (!drag || e.pointerId !== drag.id) return
      const pt = point(e)
      if (!drag.moved && Math.hypot(pt.x - drag.start.x, pt.y - drag.start.y) < 3) return
      Object.assign(drag, pt, { moved: true })
      aim = { x: pt.x / g.w, y: pt.y / g.h }
      if (drag.obj.drag) root.classList.add('op-dragging')
      if (g.stage === 'counter' && drag.obj.drag && p.kind) caption.textContent = tender(s, p.kind, drag.obj.drag)
      const key = drag.obj.dial?.key
      if (key) {
        const n = rail(drag.obj, pt)
        if (g.p[key] !== n) render({ ...p, [key]: n })
        else paint()
      } else if (drag.obj.drag) {
        const drop = over(pt)
        obj.querySelector('.op-target')?.classList.remove('op-target')
        if (drop && drop !== drag.obj && (drop.drop || drop.go.includes(':mark:')))
          obj.querySelector('[data-index="' + g.targets.indexOf(drop) + '"]')?.classList.add('op-target')
        paint()
      }
    }
    function up(e: PointerEvent) {
      if (!drag || e.pointerId !== drag.id) return
      const { obj: k, moved, el, start: dragStart } = drag
      drag = null
      root.classList.remove('op-dragging')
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
      if (g.stage === 'form' && drop?.drop === 'slot')
        go = id.startsWith('prior:') ? 'outpatient:attach:' + id.slice(6) : 'outpatient:ticket:' + id
      if (g.stage === 'queue' && drop?.drop === 'folder' && id !== 'folder') go = 'outpatient:pin:' + id
      if (id === 'folder' && drop?.drop === 'door') go = drop.go
      if (g.stage === 'counter' && drop?.drop === 'pay') go = 'outpatient:pay:' + id
      if (id === 'receipt' && drop?.drop === 'transfer') go = drop.go
      if (id === 'receipt' && drop?.drop === 'receipt') go = 'outpatient:collect'
      if (id === 'seal') {
        if (pt.x - dragStart.x < Math.min(42, k.w * 0.16) || pt.y < k.y - k.h * 0.48 || pt.y > k.y + k.h * 1.48)
          return reject('纸封又贴了回去，朝箭头那边拉。')
        go = 'outpatient:unwrap'
      }
      if (id === 'pencil' && drop?.go.includes('outpatient:mark:')) go = drop.go
      if (id.startsWith('box') && drop?.drop === 'bag') go = k.go
      if (id.startsWith('front') && drop?.drop === 'bag') return reject('先翻到背面，看看号签和封口。')
      if (go) send(go)
      else reject('手松了，东西还在原处。')
    }
    function click(e: MouseEvent) {
      const k = info(e)
      if (!e.detail && k) aim = { x: (k.x + k.w * 0.5) / g.w, y: (k.y + k.h * 0.5) / g.h }
      if ((e.detail && forget) || k?.dial) {
        e.preventDefault()
        e.stopPropagation()
        forget = false
        if (!e.detail && k?.dial)
          send('outpatient:' + k.dial.key + ':' + ((Number(p[k.dial.key]) + 1) % ((k.dial?.max ?? 0) + 1)))
      }
    }
    function keydown(e: KeyboardEvent) {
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
            : Math.max(0, Math.min(max, Number(p[key]) + (['ArrowLeft', 'ArrowDown'].includes(e.key) ? -1 : 1)))
      send('outpatient:' + key + ':' + n)
    }
    function loop(t: number) {
      if (!root.isConnected) return
      if (!document.hidden && document.hasFocus() && t - last > (t - started < 1100 ? 31 : 92)) {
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
        if (root.isConnected)
          obj.querySelector<HTMLElement>('[data-go="' + focus + '"]')?.focus({ preventScroll: true })
      })
    release = (exit) => {
      controller.abort()
      observer.disconnect()
      cancelAnimationFrame(frame)
      drag = null
      if (!exit || calm || !root.isConnected) return
      queueMicrotask(() => {
        if (document.hidden || document.querySelector('#panels.resting,.op-room')) return
        const out = document.createElement('canvas')
        out.className = 'op-exit'
        out.width = g.w
        out.height = g.h
        const ctx = context2d(out)
        ctx.drawImage(base, 0, 0)
        ctx.drawImage(fx, 0, 0)
        out.setAttribute('aria-hidden', 'true')
        document.body.append(out)
        const slide = out.animate(
          [
            { clipPath: 'inset(0)', opacity: 1 },
            { clipPath: 'inset(0 48%)', opacity: 0.45 },
          ],
          { duration: 215, easing: 'steps(10,end)' }
        )
        slide.finished.then(
          () => out.remove(),
          () => out.remove()
        )
      })
    }
  }
  return Object.freeze({
    enter,
    pause: () => pause(true),
    mount,
    view,
    select,
    after,
    reject,
    confirm: () => null,
  })
}
