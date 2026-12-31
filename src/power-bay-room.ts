import { roomText, type VenuePage } from './venue-views.ts'
import type { WorldCommand } from './commands'
import { required } from './garage-state.ts'
import { canvas as findCanvas, element } from './room-elements.ts'
import type { Send } from './room-elements'
import type { PowerBayArtApi } from './power-bay-art'
import type { PowerBayToolsApi } from './power-bay-tools'
import type { HousePowerApi } from './house-power'
import type { RetrofitApi } from './retrofit'
import type { EnergyApi } from './energy'
import type { MotorpoolApi } from './motorpool'
import { CampPixel, context2d } from './camp-pixel.ts'
import { assertRule } from './rejection.ts'
import { minute as minuteOf, clock, when } from './calendar.ts'
import { isRail, type WorkOrder } from './power-bay-order.ts'
import type { PowerStatus, VehicleLedger } from './vehicle-power'
import type { BayApi, State, Model, Item, Quote, Frame, Drag, Hit, Slide } from './power-bay-art'
type Dependencies = {
  PowerBayArt: PowerBayArtApi
  PowerBayTools: PowerBayToolsApi
  HousePower: HousePowerApi
  Retrofit: RetrofitApi
  Energy: EnergyApi
  Motorpool: MotorpoolApi
  PowerBay: BayApi
  CabinAir: { blocked(s: State): string }
  W: {
    road(s: State, from: number, to: number): { min: number }
    weather(s: State): Model['weather']
    zones: readonly (readonly [string, ...unknown[]])[]
  }
}
type On = <K extends keyof HTMLElementEventMap>(
  target: HTMLElement,
  key: K,
  fn: (e: HTMLElementEventMap[K]) => void,
  opts?: AddEventListenerOptions
) => void

export function createPowerBayRoom(deps: Dependencies) {
  const P = deps.PowerBay
  const labels: Record<string, string> = {
    floor: '隔热底板',
    pane: '夹层内窗',
    liner: '断桥衬条',
    seal: '尾门压条',
    cell: '电源空座',
    unit: '翻修暖器',
    'unit-new': '新暖器',
    fan: '排风探头',
    remount: '电座换位',
    charge: '驻车桩',
    cabin: '车辆外放',
    service: '清霜换芯',
    'order-rent': '租 30 天',
    'order-new': '新电池',
    'order-used': '翻新电池',
    upgrade: '翻新换新',
    cancel: '撤销预订',
    collect: '取电池',
    return: '退押金',
    measure: '量厢',
    night: '仅睡时',
    auto: '昼夜随用',
    off: '关机',
  }
  const trays: Record<string, string[]> = {
    trim: ['floor', 'pane', 'liner', 'seal'],
    heat: ['cell', 'unit', 'unit-new', 'fan'],
  }
  const speech: Record<number, string[]> = {
    0: [
      '门框和锁扣是两回事。漏风先试试锁舌。',
      '我那卷尺带磁。上回一松手，叮一声，隔壁老周找了一周的套筒回来了。',
    ],
    4: ['东站的车一天开几十趟尾门，压条上都是纸箱毛。', '行李笼要直推，电源尾架可占着一角呢。'],
    6: ['造船港潮，铜点看到发青，断了电再刷。', '不锈钢杯子不生锈。杯底下这张发票可快没了。'],
    18: ['修造厂的轨道长，线短了过不了顶梁。', '大风天别把单子放窗台。上回一张，压在了下一班船上。'],
  }
  let bin = 'main',
    say = '',
    talk = 0,
    release: (() => void) | null,
    current: Model,
    refuse: ((message: string) => void) | null
  const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))
  function menu(s: State, which = 'main'): Item[] {
    const state = deps.HousePower.status(s),
      r = s.retrofit
    const sample = P.stage(s) === 'sample'
    function tray(id: string, kind: string, label: string, sub: string) {
      return { kind, label, sub, title: label + ' · ' + sub, go: 'retrofitview:bin:' + id }
    }
    if (which === 'main')
      return [
        tray('heat', 'heat', '电暖 · 电座', r?.installed.cell ? '电座已装' : '空座 ¥109'),
        tray('trim', 'trim', '隔热门窗', '¥81 起'),
        ...(sample
          ? []
          : [
              tray(
                'cells',
                'battery',
                state.order ? '电池取退' : '驻车电池',
                state.order
                  ? '尾款 ¥' + (state.order.total - state.order.paid)
                  : state.pack
                    ? '看铭牌'
                    : '租购预约'
              ),
              tray('power', 'power', '补电 · 检修', r?.installed.unit ? '换芯 ¥12' : '看接线'),
            ]),
      ]
    if (which === 'road' || which.startsWith('grid')) {
      const page = which === 'road' ? -1 : +which.slice(4)
      const zones = page < 0 ? deps.HousePower.shops : deps.HousePower.docks.slice(page * 4, page * 4 + 4)
      const posts = deps.HousePower.posted(s)
      return zones.map((z) => {
        const closed = page >= 0 && posts.some((q) => q.zone === z && q.start <= s.t && s.t < q.until)
        const bus = s.loc === z ? '在这里' : deps.W.road(s, s.loc, z).min + ' 分路程'
        return {
          kind: 'map',
          label: deps.W.zones[z][0].slice(0, 5),
          sub: closed ? '检修中' : bus,
          title: closed
            ? deps.HousePower.rotationText(required(posts.find((q) => q.zone === z)))
            : '看路线 · ' + deps.W.zones[z][0] + ' · ' + bus,
          go: s.loc === z ? 'retrofitview:bin:main' : 'nav:area:' + z,
        }
      })
    }
    let ids = trays[which]
    if (which === 'cells') {
      if (state.order) ids = ['collect', 'cancel']
      else if (state.pack)
        ids = [
          ...(state.deposit ? ['return'] : state.pack.kind === 'used' ? ['upgrade'] : []),
          'charge',
          ...(r?.installed.cell ? ['remount'] : []),
        ]
      else ids = ['order-rent', 'order-used', 'order-new']
    }
    if (which === 'power')
      ids = [
        ...(r?.installed.cell ? ['charge', 'remount'] : ['cell']),
        ...(P.quote(s, 'cabin') ? ['cabin'] : []),
        ...(r?.installed.unit ? ['service'] : ['unit']),
      ]
    if (which === 'state')
      ids = r?.installed.unit ? ['off', 'night', 'auto'] : r?.installed.cell ? ['remount', 'charge'] : ['cell']
    return (ids || []).map((a) => {
      const q = P.quote(s, a),
        direct = ['night', 'off', 'auto'].includes(a)
      const reason = q ? q.reason || '' : '这件已装好。'
      const price =
        q && 'refund' in q && q.refund
          ? '退 ¥' + q.refund
          : q?.fee
            ? '¥' + q.fee
            : q?.min
              ? q.min + ' 分'
              : '免费'
      const sub = direct
        ? reason
          ? '当前'
          : '切换'
        : reason.includes('已装')
          ? '已装好'
          : q && 'kind' in q && q.total
            ? '共 ¥' + q.total
            : price
      const detail = (q?.name || labels[a]) + ' · ' + sub + '　' + (reason || q?.detail || '')
      return {
        kind: direct ? 'rocker-' + a : a,
        label: labels[a],
        sub,
        reason,
        title: detail,
        go: 'retrofit:' + (direct ? '' : 'pick:') + a,
      }
    })
  }
  function select(s: State, id: string, arg: string) {
    const main = () => {
      bin = 'main'
      say = ''
    }
    if (id === 'bin') {
      bin = arg
      say = ''
    } else if (id === 'tea') say = '搪瓷杯里竖着一把十号扳手，杯沿写着「没洗」。'
    else if (id === 'chat') {
      const chats = speech[s.loc]
      say =
        !chats || minuteOf(s) < 480 || minuteOf(s) >= 1080
          ? '自助台全天接预订单，工坊八点接车。'
          : chats[talk++ % chats.length]
    } else if (id === 'ask') say = '拿稳了。把它拖过去，或点要落下的位置。'
    else main()
  }
  function enter() {
    bin = 'main'
    talk = 0
    say = ''
  }
  function after(_old: State, s: State, args: WorldCommand) {
    say = ''
    if (!s.retrofitShift && !['off', 'night', 'auto'].includes(roomText(args[1]))) bin = 'main'
    if (s.retrofitShift?.a === 'measure' && args[1] === 'tape') bin = 'main'
  }
  function hints(m: Model) {
    const { stage, r, s, q, status } = m
    if (say) return say
    if (stage === 'door' || stage === 'sample') {
      if (s.parking?.hold) return '车还扣在停车场，先去缴费取车。'
      if (bin === 'road') return '工坊八点至十八点接车。选地址看路线，点门楣翻到充电位。'
      if (bin.startsWith('grid')) return m.notice || '驻车桩全天服务。点门楣翻页，选地图看路线。'
      if (bin === 'cells')
        return status.order
          ? deps.HousePower.delivery(s)
          : status.deposit
            ? (status.live ? '租期到 ' + when(required(status.pack).until) : '已停供') + '，交回退押金。'
            : '电源座不含电池。新包、翻新和月租都能订。'
      if (bin === 'power') return m.notice || '桩给驻车电池补电。外放用自己车上的电。'
      if (bin === 'state') {
        if (status.order)
          return (
            P.stock(s, { a: 'collect', at: status.order.at, loc: status.order.zone, lot: s.garage?.lot || 0 })
              .value +
            ' · ' +
            deps.HousePower.delivery(s)
          )
        const door = s.door >= 3 ? '尾门漏风' : s.retrofit?.installed.seal ? '门封压紧' : '原装压条'
        const interior = s.cabin?.vent ? '窗留缝' : deps.Retrofit.damp(s) ? '厢内潮重' : '厢内干爽'
        return (
          door +
          ' · ' +
          interior +
          '。' +
          (s.retrofit?.installed.unit ? deps.CabinAir.blocked(s) : '') +
          '外放转充要求电芯至少 5℃。'
        )
      }
      if (stage === 'sample') return '厢长 ' + required(r).cm + ' cm。挑一件，试试孔位。'
      if (bin === 'heat') return '电源座单卖。电暖和排风由驻车电池供电。'
      if (bin === 'trim') return '压条沿门框，衬条包梁柱，硬毡铺在床脚下面。'
      if (!m.own) return '车已交割，固定件跟着旧车。凭单仍可退押。'
      if (!m.open) return m.shop ? '工坊已打烊。自助预约、补电照常。' : '本区只接自助业务。看门楣上的工坊地址。'
      if (status.order)
        return (
          P.stock(s, { a: 'collect', at: status.order.at, loc: status.order.zone, lot: s.garage?.lot || 0 })
            .value +
          ' · ' +
          deps.HousePower.delivery(s)
        )
      if (status.pack)
        return (
          (status.live ? '驻车电 ' + Math.floor(m.level * 100) + '%' : '租期已过，已停供') +
          '。点车牌查电芯，开关也在那儿。'
        )
      return '阿岚　卷尺在前轮边。拿件试装，合适了再签单。'
    }
    assertRule(r)
    if (stage === 'measure')
      return r.cm
        ? (r.cm < P.length(s) ? '还差一截。' : '拉过头了。') + '把尺盒红线对齐尾门金线。'
        : '把尺盒从前挡板拉到尾门金线。也能点尺面。'
    if (stage === 'stock' && q)
      return q.reason || ('kind' in q ? '看发运签和预付款。选准箱号，再核到货日。' : q.detail) || '看钢印。'
    if (stage === 'mount')
      return P.mounts(r.a)
        ? '尾架走短线，占地 40 × 40 cm。壁轨绕远，留整排。'
        : '把样件拖到车身的安装孔，或点准位置。'
    if (stage === 'lift') return '拉升降托盘到刻线，吊带松了再交接。'
    if (stage === 'slip') return r.checked ? '在红框内划签，或点按交单结算。' : '核对工时和总价，勾选要办的项目。'
    if (stage === 'bolt')
      return r.bolt > P.span(s, r) + P.tol(r)
        ? '拧过头了。拨回零位再试。'
        : r.bolt
          ? '还松，朝右压到绿线。'
          : '拖动棘轮柄，压到刻线就松手。'
    if (stage === 'seal')
      return r.marks.length === 2
        ? r.a === 'service'
          ? '冰渣清了，该推入新滤芯了。'
          : '压条贴平了，合拢检漏。'
        : r.a === 'service'
          ? '滤槽和格栅都要清干净，再把干滤芯推到位。'
          : '拖压辊沿透光处滚过，也能逐段点按。压平再检漏。'
    if (stage === 'probe') return (m.open ? '阿岚　电断了。' : '断电灯亮。') + '用铜丝刷擦掉触点上的绿锈。'
    if (stage === 'wire') return '从左拉线，逐列挂扣。避开叉号，折角不能太急。'
    if (stage === 'dial') {
      if (r.trip) return '保护跳开。先复位，再按铭牌拨档。'
      return r.a === 'cabin'
        ? '留 ' + r.distance + ' km · 转 ' + (q && 'n' in q ? q.n : 0) * 5 + ' Wh。2 档转充。'
        : (r.a === 'charge' ? '核对桩位。' : '试机用工位电。') + '按铭牌转旋钮，合闸试电。'
    }
    if (stage === 'flow') return '按住电闸看表，松手结算这段。点一下送一程。'
    if (P.mobile(r.a)) return r.trip ? '外放保护断开，仅计入已转出的电量。' : '已经断电。收好线和小票再走。'
    if (r.a === 'return' || r.a === 'cancel') return '箱号和退款额都在收据上，留着对账。'
    if (r.a.startsWith('order-') || r.a === 'upgrade') return '记下箱号和取件地点，带上尾款来提货。'
    return (
      m.notice ||
      (r.a === 'collect'
        ? '试机已经通过，电池从交付时开始供电。'
        : r.a === 'service'
          ? '送风正常，舱窗擦净了。'
          : '收好工单。固定件随车交割。')
    )
  }
  function bill(s: State, r: WorkOrder, q: Quote) {
    const serial = 'kind' in q || ['return', 'cancel', 'collect'].includes(r.a) ? P.stock(s, r).value + ' · ' : ''
    const lines = [serial + q.name + ' · ' + q.min + ' 分钟']
    if ('kind' in q) {
      lines.push(
        (q.kind === 'rent' ? '租 30 天 ¥760，押金 ¥1200。' : q.kind === 'upgrade' ? '交旧抵 ¥1000。' : '') +
          '额定 ' +
          (q.kind === 'used' ? '7.2' : '9') +
          ' kWh。'
      )
      lines.push(when(q.ready) + ' 到' + deps.W.zones[q.zone][0] + '，留五天。')
      lines.push('撤单扣 ¥20，到货后扣 ¥60。')
      lines.push('总额 ¥' + q.total + '，尾款 ¥' + (q.total - q.fee))
    } else if (r.a === 'collect' && 'total' in q) {
      lines.push('总额 ¥' + q.total + '，已付 ¥' + (q.total - q.fee))
      lines.push('交付七成电。' + (q.deposit ? '含押金 ¥' + q.deposit + '，交付起 30 天。' : ''))
    } else if (r.a === 'cabin') {
      lines.push(
        q.detail
          .split(' · ')
          .filter((_, i) => i !== 1)
          .join(' · ')
      )
      lines.push('留起步和 ' + r.distance + ' km。行车电与驻车电分表。')
    } else lines.push(q.detail)
    if (P.mounts(r.a) && isRail(r.side)) lines.push(P.mountName(r.side))
    if (r.cm) lines.push('实测 ' + r.cm + ' cm · 固定件随车交割。')
    lines.push('refund' in q && q.refund ? '原路退 ¥' + q.refund : q.fee ? '本次付 ¥' + q.fee : '本次 ¥0')
    return lines
  }
  function receipt(s: State, r: WorkOrder, status: PowerStatus) {
    if (P.mobile(r.a))
      return [
        labels[r.a] + ' · ' + r.sent * 5 + ' Wh',
        r.a === 'cabin' ? '动力余程 ' + required(deps.Energy.status(s)).range + ' km' : '实收 ¥' + r.fee,
        '驻车电 ' + (required(s.retrofit).power / 200).toFixed(2) + ' kWh',
      ]
    const ledger: VehicleLedger = s.l
    const row = ledger.entries.find((row) => row.id === r.paid)
    if (row && row.amount > 0)
      return [labels[r.a] + ' · ' + P.stock(s, r).value, '原路退 ¥' + row.amount / 100, '用时 ' + r.min + ' 分钟']
    const due = status.order
    if (due && row?.housePower?.action === 'order')
      return [
        '已预付 ¥' + due.paid + ' · 余 ¥' + (due.total - due.paid),
        P.stock(s, r).value + ' · ' + deps.W.zones[due.zone][0] + '取件',
        when(due.ready) + ' 到货 · 留五天',
      ]
    if (r.a === 'collect')
      return [
        '尾款 ¥' + r.fee + ' · 已收',
        P.stock(s, r).value + ' · 交付七成电',
        required(status.pack).until ? '租到 ' + when(required(status.pack).until) : '电源已接通',
      ]
    const second =
      P.mounts(r.a) && isRail(r.side)
        ? P.mountName(r.side)
        : r.a === 'service'
          ? '滤芯已换，格栅无霜'
          : trays.trim.includes(r.a)
            ? r.a === 'seal' && s.door >= 3
              ? '压条已合 · 门锁待修'
              : '封边检漏通过'
            : r.a.startsWith('unit') && !status.pack
              ? '试机通过 · 电源座空置'
              : '试机通过'
    return [labels[r.a] + ' · ¥' + r.fee, second, '用时 ' + (r.min + r.delay) + ' 分钟']
  }
  function model(s: State) {
    const r = s.retrofitShift,
      stage = P.stage(s)
    const q = r && !r.done ? P.quote(s, r.a, r.distance) : null
    const minute = minuteOf(s),
      shop = deps.HousePower.shops.includes(s.loc)
    const own = deps.Motorpool.paintwork(s)
    const status = deps.HousePower.status(s)
    const level = status.capacity ? required(s.retrofit).power / status.capacity : 0
    const notice = deps.HousePower.posted(s).map(deps.HousePower.rotationText).join(' ')
    const name = r ? labels[r.a] : shop ? '暖风工坊' : '驻车服务'
    const spec =
      r?.a === 'service'
        ? '新滤芯 · 格栅除霜'
        : r?.a === 'fan'
          ? '双探头 · 1 至 12 W'
          : r?.a.startsWith('unit')
            ? '铺位暖风 · 300 至 375 W'
            : r?.a === 'cell'
              ? '接口空座 · 不含电池'
              : r?.a === 'collect'
                ? '到货七成电'
                : r?.a === 'return'
                  ? '交还后原路退押'
                  : r?.a === 'cancel'
                    ? '按撤单日退回'
                    : r && q && 'total' in q && typeof q.total === 'number' && 'kind' in q
                      ? '预付 ¥' + q.fee + ' · 合计 ¥' + q.total
                      : '固定件 · 随车交割'
    const rating = [
      '断开',
      ...(['unit', 'unit-new'].includes(r?.a ?? '')
        ? ['300W', '330W', '375W']
        : r?.a === 'fan'
          ? ['1W', '4W', '12W']
          : r?.a === 'charge'
            ? ['回温', '限流', '常规']
            : r?.a === 'cabin'
              ? ['检测', '转充', '快充']
              : ['6V', '12V', '24V']),
    ]
    const m: Model = {
      s,
      r,
      q,
      stage,
      own,
      bin,
      shop,
      level,
      status,
      notice,
      spec,
      rating,
      name,
      open: shop && minute >= 480 && minute < 1080,
      day: minute >= 410 && minute < 1010,
      weather: deps.W.weather(s),
      loc: deps.W.zones[s.loc][0],
      plate: deps.Motorpool.badgeNumber(s),
      items: menu(s, bin),
    }
    if (stage === 'slip') m.text = bill(s, required(r), required(q))
    if (stage === 'receipt') m.receipt = receipt(s, required(r), status)
    return m
  }
  function paper(m: Model) {
    const { q, r } = m
    assertRule(q && r && m.text)
    const revision = P.mounts(r.a) || P.mobile(r.a)
    return (
      '<div class="pb-form"><div class="pb-lines"><strong>' +
      m.loc +
      '　' +
      ('kind' in q ? '预订联' : '施工联') +
      '　' +
      m.plate +
      '</strong>' +
      m.text.map((v) => '<div>' + v + '</div>').join('') +
      '</div><div class="pb-ink">' +
      (revision ? '<button data-go="retrofit:revise">改单</button>' : '') +
      '<button data-go="retrofit:check" aria-pressed="' +
      r.checked +
      '">' +
      (r.checked ? '☑' : '□') +
      ' 核对</button><button class="pb-sign" data-go="retrofit:sign" ' +
      (!r.checked ? 'disabled' : '') +
      '><span>签字' +
      (q.fee ? '付 ¥' + q.fee : 'refund' in q && q.refund ? '退 ¥' + q.refund : '交单') +
      '</span><canvas class="pb-trace" aria-hidden="true"></canvas></button></div></div>'
    )
  }
  function view(s: State): VenuePage {
    const m = model(s)
    current = m
    const back =
      m.r && P.canWithdraw(s, m.r) ? '<button class="pb-back" data-go="retrofit:leave">撤回</button>' : ''
    const label = m.loc + ' · ' + m.name
    const notice = hints(m)
    return [
      label,
      '<section class="pb-room" data-step="' +
        m.stage +
        '"><canvas class="pb-canvas" aria-hidden="true"></canvas><div class="pb-head"><b>' +
        label +
        '</b><span>' +
        clock(s.t) +
        '　' +
        m.weather.sky +
        ' ' +
        Math.round(m.weather.temp) +
        '℃　¥' +
        (s.l.cash / 100).toFixed(s.l.cash % 100 ? 2 : 0) +
        '</span></div>' +
        back +
        '<div class="pb-actions"></div>' +
        (m.text ? paper(m) : '') +
        '<div class="pb-tip" role="status">' +
        notice +
        '</div></section>',
    ]
  }
  function pause() {
    release?.()
    release = null
    refuse = null
  }
  function pen(root: HTMLElement, on: On, submit: () => void) {
    const box = root.querySelector<HTMLElement>('.pb-sign:not([disabled])')
    if (!box) return () => {}
    const page = findCanvas(box, 'canvas')
    const draw = context2d(page)
    let writing: { x: number; y: number; id: number } | null
    const clear = () => {
      writing = null
      box.classList.remove('pb-writing')
      draw.clearRect(0, 0, page.width, page.height)
    }
    const point = (e: PointerEvent) => {
      const r = page.getBoundingClientRect()
      return { x: e.clientX - r.left, y: e.clientY - r.top }
    }
    const ink = (e: PointerEvent) => {
      if (!writing || e.pointerId !== writing.id) return
      const { x, y } = point(e)
      if (Math.hypot(x - writing.x, y - writing.y) > 4) box.classList.add('pb-writing')
      draw.lineTo(x, y)
      draw.stroke()
    }
    on(box, 'touchstart', (e) => e.preventDefault(), { passive: false })
    on(box, 'pointerdown', (e) => {
      if (!e.isPrimary || e.button !== 0 || writing) return
      e.preventDefault()
      const p = point(e)
      writing = { id: e.pointerId, ...p }
      box.setPointerCapture(e.pointerId)
      page.width = page.clientWidth
      page.height = page.clientHeight
      draw.beginPath()
      draw.moveTo(p.x, p.y)
      draw.strokeStyle = '#233b5a'
      draw.lineWidth = 2
      draw.lineCap = 'round'
    })
    on(box, 'pointermove', ink)
    on(box, 'pointerup', (e) => {
      if (!writing || e.pointerId !== writing.id) return
      const { x, y } = point(e)
      clear()
      if (x >= 0 && x <= page.width && y >= 0 && y <= page.height) submit()
    })
    on(box, 'pointercancel', clear)
    on(box, 'lostpointercapture', clear)
    on(box, 'click', (e) => {
      if (e.detail) {
        e.stopPropagation()
        e.preventDefault()
      }
    })
    return clear
  }
  function mount(same: boolean, still: boolean, _: unknown, send: Send) {
    pause()
    const host = document.querySelector<HTMLElement>('.pb-room')
    if (!host || host.closest('[inert]')) return
    const root = host
    const m = current
    const order = () => required(m.r)
    const remaining = () => {
      const r = order()
      return Math.ceil((required(r.due) - r.sent) / P.spacing(r.a))
    }
    const tip = element(root, '.pb-tip'),
      canvas = findCanvas(root, 'canvas'),
      actions = element(root, '.pb-actions')
    const ctx = context2d(canvas)
    const abort = new AbortController()
    const signal = abort.signal
    function on<K extends keyof HTMLElementEventMap>(
      el: HTMLElement | Document,
      key: K,
      fn: (e: HTMLElementEventMap[K]) => void,
      opts?: AddEventListenerOptions
    ): void
    function on(el: Window | Document, key: string, fn: () => void, opts?: AddEventListenerOptions): void
    function on(el: EventTarget, key: string, fn: EventListener, opts: AddEventListenerOptions = {}) {
      el.addEventListener(key, fn, { signal: signal, ...opts })
    }
    const quiet = still || matchMedia('(prefers-reduced-motion: reduce)').matches
    let p: Frame,
      drag: Drag | null = null,
      preview: number | null = null,
      hover: Hit | null | undefined,
      last = 0,
      frame = 0,
      paused = false,
      age = 0,
      error = false
    refuse = flash
    const bg = document.createElement('canvas')
    const speak = (v: string | undefined = undefined, err = false) => {
      error = err
      tip.classList.toggle('pb-warn', !!err)
      tip.textContent = v || hints(m)
    }
    function flash(message: string) {
      speak(message, true)
      if (!quiet)
        tip.animate(
          [{ transform: 'translateX(-4px)' }, { transform: 'translateX(3px)' }, { transform: 'none' }],
          { duration: 180 }
        )
    }
    function draw() {
      if (!p) return
      ctx.drawImage(bg, 0, 0)
      const { rect, line, halo, w } = p
      const tick = quiet ? 0 : Math.floor(age / 100)
      p.tick = tick
      if (p.man) {
        const { x, y, k } = p.man
        if (tick % 31 === 25)
          p.placed(x, y, k, () => {
            for (const u of [-17, 7]) {
              rect(u - 5, -96, 9, 9, '#ffbb71')
              rect(u - 5, -91, 9, 2, '#402634')
            }
          })
      }
      if (p.cup) {
        for (let i = 0; i < 4; i++) {
          const j = (tick + i * 6) % 24
          rect(p.cup.x - 4 + Math.sin(j * 0.45) * 3, p.cup.y - j, 2 + (i % 2), 3, '#fee3cc66')
        }
      }
      if (p.car) {
        const x = p.car.x + 16 * p.car.k,
          y = p.car.base - 44 * p.car.k
        halo(x, y, (18 + Math.sin(tick * 0.3)) * p.car.k, '#ffdc7154')
      }
      if (m.weather.precip > 0) {
        for (let i = 0; i < 16; i++) {
          const x = w * 0.055 + ((i * 57 + tick) % (w * 0.59)),
            y = p.top + ((i * 37 + tick * 3) % Math.max(2, p.ledge - p.top - 40))
          if (!p.car || y < p.car.roof) rect(x, y, 1, m.weather.temp > 2 ? 4 : 2, '#f9fcffa5')
        }
      }
      if (hover && !drag) {
        const { x, y, w, h } = hover
        for (const i of [-1, 1])
          for (const j of [-1, 1]) {
            const ax = x + i * w * 0.47,
              ay = y + j * h * 0.46
            line(ax, ay, ax - 7 * i, ay, '#ffe08b', 2)
            line(ax, ay, ax, ay - 7 * j, '#ffe08b', 2)
          }
      }
      deps.PowerBayTools.live(p, drag, preview)
    }
    function loop(now: number) {
      if (signal.aborted || paused) return
      const previous = Math.floor(age / 100)
      age += last ? Math.min(100, now - last) : 0
      last = now
      if (drag?.feed) {
        const n = remaining()
        drag.minutes = Math.min(n, Math.max(1, Math.ceil(n * ((now - drag.at) / 1700))))
      }
      if ((!quiet && previous !== Math.floor(age / 100)) || drag?.feed) draw()
      frame = requestAnimationFrame(loop)
    }
    function prepare() {
      if (signal.aborted || !root.isConnected) return
      const width = root.clientWidth,
        height = root.clientHeight
      if (width === 0 || height === 0) return
      const top = Math.max(56, element(root, '.pb-head').offsetHeight + 11)
      const bottom = tip.offsetHeight + 12
      p = deps.PowerBayArt.paint(canvas, m, {
        width,
        height,
        top,
        bottom,
        large: document.body.classList.contains('large'),
      })

      bg.width = p.w
      bg.height = p.h
      context2d(bg).drawImage(canvas, 0, 0)
      const active = document.activeElement instanceof HTMLElement ? document.activeElement.dataset.go : undefined
      const style = (el: HTMLElement, x: number, y: number, w: number, h: number) => {
        Object.assign(el.style, {
          left: (x * 100) / p.w + '%',
          top: (y * 100) / p.h + '%',
          width: (w * 100) / p.w + '%',
          height: (h * 100) / p.h + '%',
        })
      }
      actions.replaceChildren()
      if (p.form) {
        const { x, y, w, h } = p.form
        style(element(root, '.pb-form'), x, y, w, h)
      }
      for (const item of p.hits) {
        if (item.clip !== undefined && item.clip !== order().cable.length) continue
        if (
          m.stage === 'sample' &&
          !item.go.startsWith('retrofitview:bin:heat') &&
          !item.go.startsWith('retrofitview:bin:trim') &&
          !item.go.startsWith('retrofitview:bin:main') &&
          !item.go.startsWith('retrofit:pick:')
        )
          continue
        if (m.stage === 'sample' && item.go === 'retrofit:pick:measure') continue
        const btn = document.createElement('button')
        item.button = btn
        btn.dataset.go = item.go
        btn.setAttribute('aria-label', item.label)
        if (item.finish || item.handle || item.stock || item.plug || item.brush || item.feed || item.knob)
          btn.classList.add('pb-grab')
        const width = Math.min(p.w, Math.max(item.w, 44 / p.scale))
        const height = Math.min(p.h, Math.max(item.h, 44 / p.scale))
        style(
          btn,
          clamp(item.x - width / 2, 0, p.w - width),
          clamp(item.y - height / 2, 0, p.h - height),
          width,
          height
        )
        actions.appendChild(btn)
        if (btn.dataset.go === active) btn.focus({ preventScroll: true })
      }
      draw()
    }
    const find = (e: Event) => p?.hits.find((h) => h.button === e.target)
    const coords = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect()
      return { x: ((e.clientX - r.left) * p.w) / r.width, y: ((e.clientY - r.top) * p.h) / r.height }
    }
    const match = (x: number, y: number, f: (v: Hit) => unknown) =>
      p.hits.find((v) => f(v) && Math.abs(x - v.x) < v.w / 2 + 4 && Math.abs(y - v.y) < v.h / 2 + 4)
    function fire(go: string) {
      if (!root.isConnected || paused) return
      send(go)
    }
    const actionValue = (h: Hit, v: number) => 'retrofit:' + h.handle + ':' + v
    const slide = (v: Slide, x: number, y: number) =>
      clamp(Math.round((((v.vertical ? y : x) - v.a) / (v.b - v.a)) * v.max), 0, v.max)
    const resetPen = pen(root, on, () => fire('retrofit:sign'))
    function cancel() {
      resetPen()
      if (!drag) return
      drag = null
      preview = null
      hover = null
      draw()
    }
    function down(e: PointerEvent) {
      if (!e.isPrimary || e.button !== 0 || paused || drag) return
      const v = find(e)
      if (!v) return
      const pt = coords(e)
      e.preventDefault()
      required(v.button).setPointerCapture(e.pointerId)
      drag = {
        item: v,
        id: e.pointerId,
        start: pt,
        ...pt,
        wire: '',
        stroke: '',
        at: performance.now(),
        feed: v.feed,
        minutes: 0,
      }
      if (v.slide) drag.value = slide(v.slide, pt.x, pt.y)
      if (v.plug) drag.plug = true
      hover = null
      draw()
    }
    function move(e: PointerEvent) {
      if (!drag || drag.id !== e.pointerId) return
      const pt = coords(e),
        v = drag.item
      Object.assign(drag, pt)
      if (Math.hypot(pt.x - drag.start.x, pt.y - drag.start.y) > 4) drag.moved = true
      if (v.slide) drag.value = slide(v.slide, pt.x, pt.y)
      if (v.knob)
        drag.value = clamp(
          Math.round(Math.atan2(pt.x - required(p.g.dial).x, required(p.g.dial).y - pt.y) / 0.93 + 1.5),
          0,
          3
        )
      if (v.plug && drag.moved) {
        const next = order().cable.length + drag.wire.length
        const spot = match(pt.x, pt.y, (h) => h.clip === next)
        if (spot) {
          const reason = P.route(m.s, { ...order(), cable: order().cable + drag.wire }, required(spot.row))
          if (reason) {
            if (drag.error !== reason) flash(reason)
            drag.error = reason
          } else {
            drag.wire += spot.row
            drag.error = ''
            speak()
          }
        }
      }
      if (v.finish && drag.moved && order().marks.length < 2) {
        const h = match(pt.x, pt.y, (b) => b.dirty)
        if (h?.press !== undefined && !drag.stroke.includes(String(h.press))) drag.stroke += h.press
      }
      if (v.brush) drag.brush = true
      if (v.stock) drag.stock = v.stock
      draw()
    }
    function up(e: PointerEvent) {
      if (!drag || drag.id !== e.pointerId) return
      move(e)
      const d = drag,
        v = d.item,
        { x, y } = d
      drag = null
      draw()
      if (x < 0 || y < 0 || x > p.w || y > p.h) return
      if (v.reason) return flash(v.reason)
      if (v.slide) return fire(actionValue(v, required(d.value)))
      if (v.knob && d.moved) return fire('retrofit:turn:' + d.value)
      if (v.feed) {
        if (Math.abs(x - v.x) > v.w * 0.58 || Math.abs(y - v.y) > v.h * 0.75) return
        return feed(d)
      }
      if (d.moved) {
        if (v.plug) {
          if (d.wire && !d.error) fire('retrofit:clip:' + d.wire)
          else flash(d.error || '让线头经过下一列的卡扣。')
          return
        }
        if (v.brush) {
          const h = match(x, y, (b) => b.pad !== undefined)
          if (h) fire(h.go)
          else flash('刷子没碰到铜环。')
          return
        }
        if (v.mount) {
          const h = match(x, y, (b) => b.spot)
          if (h) fire(h.go)
          else flash('找车身的黄角标。')
          return
        }
        if (v.finish) {
          if (d.stroke) return fire('retrofit:stroke:' + d.stroke)
          if (order().marks.length === 2 && match(x, y, (b) => b.press !== undefined))
            return fire('retrofit:roll')
          return flash(order().a === 'service' ? '对准滤芯槽。' : '压辊要碰到透光的地方。')
        }
        if (v.stock) {
          if (m.stage === 'stock' && y <= required(p.g.stock).dropY) return fire(v.go)
          if (m.stage === 'door' && y < p.ledge) return fire(v.go)
        }
        if (Math.abs(v.x - x) > v.w / 2 + 2 || Math.abs(v.y - y) > v.h / 2 + 2) return
      }
      tap(v)
    }
    function feed(d: Drag | undefined = undefined) {
      const n = remaining()
      fire(
        'retrofit:feed:' +
          (!d || performance.now() - d.at < 240 ? Math.max(1, Math.ceil(n * 0.5)) : Math.max(1, d.minutes))
      )
    }
    function tap(v: Hit) {
      if (v.reason) return flash(v.reason)
      if (v.handle)
        return fire(
          actionValue(
            v,
            preview ?? (v.handle === 'tape' ? order().cm : v.handle === 'ratchet' ? order().bolt : 0)
          )
        )
      if (v.feed) return feed()
      if (v.knob) return fire('retrofit:turn:' + ((order().dial + 1) % 4))
      if (v.go.startsWith('retrofitview:shift:'))
        return fire('retrofit:tape:' + clamp(order().cm + (v.go.endsWith('left') ? -1 : 1), 0, 360))
      fire(v.go)
    }
    function key(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey || paused) return
      if (e.key === 'Escape') {
        cancel()
        return
      }
      const v = find(e)
      if (!v) return
      const step = { ArrowRight: 1, ArrowUp: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key]
      if (!step) return
      e.preventDefault()
      if (v.slide) {
        const aim = v.handle === 'tape' ? order().cm : v.handle === 'ratchet' ? order().bolt : 0
        preview = clamp((preview ?? aim) + step * (e.shiftKey ? 10 : 1), 0, v.slide.max)
        draw()
        return
      }
      if (v.knob || v.gear !== undefined) return fire('retrofit:turn:' + clamp(order().dial + step, 0, 3))
      const buttons = [...actions.querySelectorAll('button')]
      buttons[(buttons.indexOf(required(v.button)) + step + buttons.length) % buttons.length]?.focus()
    }
    function hoverOn(e: Event) {
      if (drag || paused) return
      hover = find(e)
      if (hover?.reason || (hover?.stock && ['door', 'sample'].includes(m.stage) && !hover.mount))
        speak(hover.label)
      draw()
    }
    function hoverOff() {
      if (drag || paused) return
      hover = null
      if (!error) speak()
      draw()
    }
    const freeze = () => {
      paused = true
      cancel()
      preview = null
      hover = null
      last = 0
      cancelAnimationFrame(frame)
      draw()
    }
    const resume = () => {
      if (signal.aborted || document.hidden) return
      paused = false
      cancelAnimationFrame(frame)
      draw()
      frame = requestAnimationFrame(loop)
    }
    on(actions, 'touchstart', (e) => e.preventDefault(), { passive: false })
    on(actions, 'pointerdown', down)
    on(actions, 'pointermove', move)
    on(actions, 'pointerup', up)
    on(actions, 'pointercancel', cancel)
    on(actions, 'lostpointercapture', cancel)
    on(actions, 'pointerover', hoverOn)
    on(actions, 'pointerout', hoverOff)
    on(actions, 'focusin', hoverOn)
    on(actions, 'focusout', hoverOff)
    on(actions, 'keydown', key)
    on(actions, 'click', (e) => {
      const v = find(e)
      e.preventDefault()
      e.stopPropagation()
      if (v && !e.detail && !paused) tap(v)
    })
    on(window, 'blur', freeze)
    on(window, 'focus', resume)
    on(window, 'pagehide', freeze)
    on(window, 'pageshow', resume)
    on(document, 'freeze', freeze)
    on(document, 'resume', resume)
    on(document, 'visibilitychange', () => (document.hidden ? freeze() : resume()))
    const image = CampPixel.image(m.s.loc)
    if (!image.complete) on(image, 'load', prepare)
    const resize = new ResizeObserver(() => {
      if (p && p.screenWidth === root.clientWidth && p.screenHeight === root.clientHeight) return
      cancel()
      prepare()
    })
    resize.observe(root)
    release = () => {
      abort.abort()
      cancelAnimationFrame(frame)
      resize.disconnect()
    }
    prepare()
    void document.fonts.ready.then(() => {
      if (!drag && !signal.aborted) prepare()
    })
    if (!quiet && (!same || m.stage === 'slip'))
      canvas.animate(
        [
          { opacity: 0.68, transform: 'scale(1.014)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 210, easing: 'steps(6,end)' }
      )
    frame = requestAnimationFrame(loop)
  }
  return Object.freeze({
    view,
    enter,
    mount,
    after,
    pause,
    select,
    menu,
    confirm: () => null,
    reject(message: string) {
      if (!refuse) return false
      refuse(message)
      return true
    },
  })
}
export type PowerBayRoomApi = ReturnType<typeof createPowerBayRoom>
