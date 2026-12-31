import { roomText, type VenuePage, type Confirmation } from './venue-views.ts'
import type { WorldCommand } from './commands'
import type { ForecourtApi } from './forecourt'
import type { EnergyApi } from './energy'
import type { SeedApi } from './state'
import { required } from './garage-state.ts'
import { day as dayOf, clock, minute } from './calendar.ts'
import type { MotorpoolApi } from './motorpool'
import type { GarageApi } from './garage'
import type { GarageState } from './garage-state'
import type { ForecourtControlApi, Input } from './forecourt-control'
type State = Parameters<ForecourtApi['board']>[0] & GarageState
type Act = (...a: string[]) => string
type Ui = { act: Act; note: Act; row: Act }
type Board = ReturnType<ForecourtApi['board']>
type Entrance = Omit<ReturnType<ForecourtApi['entrance']>, 'phase'> & {
  phase: 'entrance'
  heat: false
  reply: ''
  picked?: never
  route: null
}
type Display = Board | Entrance
export type Scene = Display & { paint: NonNullable<ReturnType<MotorpoolApi['paintwork']>> }
type Dependencies = {
  Forecourt: ForecourtApi
  ForecourtControl: ForecourtControlApi
  Garage: GarageApi
  Energy: EnergyApi
  Motorpool: MotorpoolApi
  W: { zones: readonly (readonly [string, ...unknown[]])[]; temperature(s: State): number; seedAt: SeedApi['at'] }
  Vendor: { offer(s: State, id: 'freight'): { q: { base: number } } | null }
  Metabolism: { intoxicated(s: State): boolean }
  Habits: { sensation(s: State): string }
}

export function createForecourtRoom(deps: Dependencies) {
  const F = deps.Forecourt
  const cv = (part: string, width: number, height: number, a = '') =>
    '<canvas aria-hidden="true" data-paper="' +
    part +
    '" width="' +
    width +
    '" height="' +
    height +
    '" ' +
    a +
    '></canvas>'
  const el = (kind: string, content: string, attr = '') =>
    '<div class="fc-' + kind + '" ' + attr + '>' + content + '</div>'
  const ink = (str: string, cls = '') => '<span class="fc-' + cls + '">' + str + '</span>'
  const amount = (p: Display, n = p.goal) => F.volume(n, p.v)
  const read = (p: Display, n = p.amount) => Number(n / 1000).toFixed(3) + ' ' + p.v.unit
  const mark = (p: Display) => p.side + '侧 · ' + F.labels[p.nozzle]
  const plate = (p: Board) => '机号 ' + p.serial
  const goal = (p: Board) =>
    p.heat ? '接桩预热' : p.swap ? '分拣抵工' : p.route ? '出车联' : p.mode === 'meter' ? '按预算' : '定量'
  const visit = (p: Board) =>
    p.route && p.route.energy.stops > 1 ? '联供 ' + (p.visit + 1) + ' / ' + p.route.energy.stops + '　' : ''
  const arrive = (s: State) => deps.W.zones[required(s.forecourtShift).to][0]
  const booking = (s: State, p: Board) =>
    p.service === 'load'
      ? required(s.job).cost
      : p.service === 'freight'
        ? (required(s.forecourtShift).booking?.q.base ?? required(deps.Vendor.offer(s, 'freight')).q.base)
        : 0
  let scene: Scene,
    speech: string,
    gear: number,
    credit: number | null,
    stroke: string,
    action: string,
    inspect: number,
    abort: (() => void) | null,
    socket: boolean
  function pause() {
    abort?.()
    abort = null
    stroke = ''
  }
  function enter() {
    pause()
    speech = ''
    gear = 0
    credit = null
    action = 'arrive'
    inspect = 0
    socket = false
  }
  const staff = [
    '“每回说只加一点，拇指都压挺实。”',
    '“三号机右边那把空着？嗯，专门挂扫把的。”',
    '“油枪不能牵着走。上回有人一开车，我们全站跟着跑。”',
    '“打印纸卷边就倒着卷。上班也是，得反过来歇一歇。”',
    '“零点换价。你问我怎么记？到点保温杯里的茶就凉了。”',
  ]
  const cats = [
    '猫只认站里那辆手推车。四个轮子，免挂号。',
    '值班表上最后一行写着“抓鼠”。一排梅花印，全是代签。',
    '猫在玻璃后面打了个哈欠，露出两颗小牙。',
  ]
  const cap = (p: Board) => Math.ceil(p.fee / 10) * 10
  const target = (p: Board) =>
    Math.min(p.need, Math.floor((Number(credit) * 100000) / Math.round(p.v.price * 100)))
  function select(s: State, key: string, v: string) {
    const p = scene
    action = key
    speech = ''
    if (key === 'chat') {
      const from = inspect++
      speech =
        from === 0 && p.misses
          ? '“刹车先松一点，不用给我多表演几回。”'
          : from === 0 && p.swaps
            ? '“那把柴油枪，今天已经被拎错三回了。”'
            : from === 0 && p.v.temp < -24
              ? '“小心点。刚才挂回去一把，连手套都冻在上头了。”'
              : staff[(dayOf(s) + s.loc + from) % staff.length]
    }
    if (key === 'cat') speech = cats[(s.loc + inspect++) % cats.length]
    if (key === 'sign')
      speech = p.v.ev ? '小字写着“充电时可凭联单进值班室等候”。' : '一行手写字描过两遍。熄火，别打电话。'
    if (key === 'van') speech = '小三角朝' + p.side + '。盖板也在那边。'
    if (key === 'socket') {
      socket = !socket
      if (socket) speech = '用自己的动力电池给驻车电池补电。给返程留十公里。'
    }
    if (key === 'gear') gear = +v
    if (key === 'edit' && p.phase !== 'entrance')
      credit = Math.min(cap(p), Math.max(1, Number(credit) + Number(v)))
    if (key === 'amount') credit = +v
    if (key === 'parcel' && p.phase !== 'entrance')
      speech = '红章盖着「' + F.depots[p.sorted[p.picked].bin] + '线」。'
    if (key === 'hint') speech = hint(p)
  }
  function hint(p: Display) {
    return {
      entrance: '拖车进白线或点机位，按预算接枪。也可以先在车上选定量。',
      yard: '小三角指着盖板。把车拖进同侧有' + (p.v.ev ? '电桩' : '油机') + '的车位。',
      wrong: '找值班员要回移车板，退到白线外再看地上的箭头。',
      align: '拖动车身，让小方盖停在黄线里。也能按住车头或车尾慢挪。',
      frozen: '顺着霜纹往' + (p.turn === 'right' ? '右' : '左') + '擦开，别撬盖板。',
      sort: '照面单上的地名分车，破损的箱角朝里。',
      flap: '找到车侧的小方盖，从凹槽掀开。',
      rack: '盖背写着' + F.labels[p.nozzle] + '。拖枪到接口，或先提枪，再点圆口。',
      aim: '对准车侧的圆口。枪头不合就放回原位。',
      latch: '握住锁环，转到发青光那头。',
      terminal: '看机器上的单价和额度。把卡送进读卡口，离站退回差额。',
      flow: p.v.ev
        ? '按桩上限流转动旋钮，按住送电。电量到八成时再看电流。'
        : '握住车上的枪柄。快满时松手，改轻扣，免得油沫顶枪。',
      trip: p.v.ev ? '断电复位后，把旋钮转回允许的电流。' : '松开枪柄，等油沫落下。油箱满了就别再补枪。',
      slip: '对机号和实收，把自己的票撕下来。',
      unlock: p.v.ev ? '电流已经归零。压住解锁片，往外拔。' : '松开扳机，提起枪口。',
      hang: '把手里的枪拖回同号托架。也能直接点枪托。',
      close: '握住盖板扣回去，听到一声响再松手。',
      exit: '路锥已挪开。收好小票，拧钥匙出站。',
    }[p.phase]
  }
  function value(s: State, key: string, v: string) {
    if (key === 'flow') return stroke || gear + '.25'
    if (key === 'hold') return String(credit)
    return v
  }
  function confirm(s: State, key: string): Confirmation {
    const p = scene
    if (p.phase === 'entrance') return null
    if (key === 'cancel' && p.swap && p.picked && p.picked < 4)
      return ['中途离岗？', '已经搬过的包裹不折现，抵工券交回值班室。', '离岗']
    if (key === 'park' && p.route && !p.stopped)
      return ['先不出车？', '按留在车内的实际补给量收款。其余联供、路桥和货单预付款原路退回。', '留在站里']
    if (key === 'leave' && p.service === 'travel' && !p.stopped && deps.Metabolism.intoxicated(s))
      return [
        '酒后还要开车？',
        deps.Habits.sensation(s) + '遮阳板上贴着一行字，喝酒不开车。',
        '仍然开往' + arrive(s),
      ]
    return null
  }
  function after(old: State, s: State, args: WorldCommand) {
    action = roomText(args[1])
    speech = ''
    stroke = ''
    if (!s.forecourtShift) return
    const p = F.board(s)
    if (['hold', 'seal', 'reset'].includes(action)) gear = p.v.ev ? 0 : action === 'reset' ? 1 : 2
    if (p.phase === 'terminal') credit = null
    if (p.phase === 'flow' && p.v.ev && gear > F.limit(p)) gear = 0
  }
  const btn = (act: Act, k: string, html: string, cls: string, attrs = '') =>
    act('forecourt:' + k, html, 'fc-' + cls, attrs)
  const look = (act: Act, k: string, html: string, cls: string, attrs = '') =>
    act('forecourtview:' + k, html, 'fc-' + cls, attrs)
  const named = (name: string, attr = '') => 'aria-label="' + name + '" title="' + name + '" ' + attr
  function base(s: State, p: Display, act: Act) {
    const time = clock(s.t)
    const night = minute(s) < 390 || minute(s) >= 1020
    const name = deps.W.zones[s.loc][0]
    const temp = deps.W.temperature(s)
    const rate = p.v.tariff + '　¥' + p.v.price.toFixed(2) + ' / ' + p.v.unit
    const day = night ? '夜班' : '日班'
    return (
      cv('landscape', 1, 1) +
      look(act, 'sign', '<b>折返鸟</b><small>24 h</small>', 'logo', named('看站牌')) +
      el(
        'clock',
        '<b>' + name + '</b><time>' + time + '</time><strong>' + temp + '°C</strong>' + ink(day, 'duty')
      ) +
      el('price', rate) +
      look(act, 'chat', cv('clerk', 64, 96) + ink('···', 'dots'), 'keeper', named('问值班员')) +
      look(act, 'cat', cv('cat', 43, 27), 'cat', named('看窗边的猫'))
    )
  }
  function ticker(p: Display, act: Act, text: string = '') {
    const canLeave =
      p.phase === 'entrance' || p.withdraw
        ? ''
        : p.auth
          ? p.phase === 'yard'
            ? btn(act, 'park', '取消余站', 'out')
            : ''
          : btn(act, 'cancel', p.swap ? (p.picked === 4 ? '收好券' : '放工牌') : '退出车道', 'out')
    return el(
      'ticker',
      look(act, 'hint', '值班员', 'voice') +
        '<span role="status" class="fc-message">' +
        (speech || text || p.reply || hint(p)) +
        '</span>' +
        canLeave
    )
  }
  const label = (p: Board) => F.labels[p.nozzle]
  const side = (p: Display) => (p.side === '左' ? '◀ ' : '') + mark(p) + (p.side === '右' ? ' ▶' : '')
  function gauge(p: Display) {
    const percent = F.level(p) / p.v.full
    return el(
      'fuel',
      cv('dial', 88, 88) +
        '<i style="--needle:' +
        (-126 + percent * 252) +
        'deg"></i><b>' +
        Math.floor(percent * 100) +
        '%</b>'
    )
  }
  function outlet(p: Display, act: Act, transfer: NonNullable<ReturnType<EnergyApi['offer']>>) {
    const ready = !transfer.reason
    const run = act(
      'energy:cabin',
      '<b>接座外放</b><small>' + transfer.min + ' 分</small>',
      'fc-preset',
      named('接座外放', ready ? '' : 'disabled')
    )
    return el(
      'dashboard',
      cv('chute', 480, 66) +
        gauge(p) +
        el(
          'info',
          '<strong>车上外放座</strong><b>' +
            (transfer.reason || transfer.detail) +
            '</b><small>自有电量 · 留出十公里</small>'
        ) +
        el(
          'radio',
          look(act, 'socket', '返回仪表', 'preset') + act('nav:retrofit', '驻车设备', 'fc-preset') + run
        )
    )
  }
  function dashboard(s: State, p: Display, act: Act) {
    const v = p.v,
      menu = p.phase === 'entrance'
    const transfer = menu && deps.Energy.offer(s, 'cabin', undefined)
    if (socket && transfer) return outlet(p, act, transfer)
    const info = menu
      ? amount(p, v.usable) +
        ' 可用' +
        (v.locked ? ' · 暂锁 ' + v.locked + ' kWh' : '') +
        ' · 约 ' +
        v.range +
        ' km'
      : p.route
        ? visit(p) + '开往' + arrive(s) + ' · 缺 ' + amount(p, p.need)
        : goal(p) + ' · ' + amount(p)
    let keys = ''
    if (menu) {
      const choose = (k: string, m: string | null, title: string = '') => {
        const plan = deps.Energy.offer(s, k, m)
        if (!plan) return ''
        const t = title || plan.name
        const detail =
          plan.reason || (m === 'meter' ? '¥1 起' : (plan.fee ? '¥' + plan.fee + ' · ' : '') + plan.min + ' 分')
        return act(
          'energy:' + k + (m ? ':' + m : ''),
          '<b>' + t + '</b><small>' + detail + '</small>',
          'fc-preset',
          named(t + ' ' + detail, plan.reason ? 'disabled' : '')
        )
      }
      const a = required(deps.Energy.offer(s, 'fill', 'small'))
      const b = required(deps.Energy.offer(s, 'fill', 'full'))
      keys = el(
        'radio',
        (a.n !== b.n ? choose('fill', 'small', amount(p, a.n)) : '') +
          choose('fill', 'full') +
          (b.fee > 1 ? choose('fill', 'meter', '按预算') : '') +
          (v.ev && v.temp <= 4 ? choose('prime', null, '预热') : '')
      )
    }
    return el(
      'dashboard',
      cv('chute', 480, 66) +
        (transfer
          ? look(act, 'socket', gauge(p) + '<b>驻车电源</b>', 'socket', named('查看驻车电源'))
          : gauge(p)) +
        el(
          'info',
          '<strong>' +
            deps.Garage.name(s) +
            '　' +
            side(p) +
            '</strong><b>' +
            info +
            '</b>' +
            (menu
              ? '<small>' +
                ['即到即用', '减供', '限供', '轮供'][v.grade] +
                (v.queue ? ' · 排队 ' + v.queue + ' 分' : '') +
                (Number.isFinite(v.limit) ? ' · 限 ' + amount(p, v.limit) : '') +
                ' · ' +
                (v.ev ? '电池 ' : '油箱 ') +
                amount(p, v.full) +
                '</small>'
              : '')
        ) +
        keys
    )
  }
  function yard(s: State, p: Display, act: Act) {
    const menu = p.phase === 'entrance',
      stuck = p.phase === 'wrong'
    const issue = menu ? required(deps.Energy.offer(s, 'fill', 'meter')).reason : ''
    const bays = p.bays
      .map((b, i) => {
        const type = b.ev ? '电桩' : '油机'
        const title = '0' + (i + 1) + ' · ' + type + '　' + b.side + '侧'
        const name = '0' + (i + 1) + ' ' + type + ' · ' + b.side + '侧'
        const body = cv('bay', 126, 166, 'data-lane="' + i + '"') + ink(title, 'lanetitle')
        const disabled = issue || stuck ? 'disabled' : ''
        return act(
          (menu ? 'energy:' : 'forecourt:') + 'bay:' + i,
          body,
          'fc-bay fc-lane-' + i + (b.ev ? ' fc-electric' : '') + (b.side === '左' ? ' fc-left' : ' fc-right'),
          named(name, ' data-fc-bay="' + i + '" ' + disabled)
        )
      })
      .join('')
    const lift = look(
      act,
      'van',
      cv('rear', 150, 148) + ink(side(p), 'triangle'),
      'van',
      named('握住车身进入车位', stuck ? 'disabled' : 'data-fc-move="bay"')
    )
    const driver = stuck
      ? el('parked', cv('rear', 150, 148), 'style="--lane:' + p.lane + '"') +
        btn(act, 'back', '倒回白线 · 2 分', 'reverse')
      : lift
    const shift = menu && deps.Energy.offer(s, 'shift', undefined)
    const duty = shift
      ? act(
          'energy:shift',
          cv('bundle', 94, 75) + '<b>' + shift.name + '</b><span>' + (shift.reason || shift.detail) + '</span>',
          'fc-worker',
          shift.reason ? 'disabled' : ''
        )
      : ''
    return (
      el('yard', bays + driver + duty) + dashboard(s, p, act) + ticker(p, act, issue || (!stuck && p.reply) || '')
    )
  }
  function sort(p: Board, act: Act) {
    const parcel = p.sorted[p.picked]
    const carts = F.depots
      .map((name, i) =>
        btn(
          act,
          'sort:' + i,
          cv('cart', 156, 121, 'data-cart="' + i + '"') + ink(name + '线', 'cartmark'),
          'cart fc-lane-' + i,
          'data-fc-bin="' + i + '"'
        )
      )
      .join('')
    const slip = look(
      act,
      'parcel',
      cv('bundle', 94, 75) +
        el(
          'address',
          ink('尾号 ' + parcel.code, 'number') +
            '<b>' +
            F.depots[parcel.bin] +
            '线</b><span>' +
            parcel.name +
            '</span>'
        ),
      'parcel',
      'data-fc-move="bin"'
    )
    return (
      el('sortline', carts) +
      el(
        'conveyor',
        cv('chute', 440, 95) +
          slip +
          el(
            'stamps',
            '分拣换 ' + amount(p) + '<b>' + ('●'.repeat(p.picked) + '○'.repeat(4 - p.picked)) + '</b>一车 20 分钟'
          )
      ) +
      ticker(p, act)
    )
  }
  function align(p: Board, act: Act) {
    const van = btn(
      act,
      'roll:46',
      cv('van', 308, 137) + ink(label(p), 'sight'),
      'profile',
      'data-fc-drive aria-label="拖动车身对准黄线" style="--offset:' + p.offset + '"'
    )
    const pedal = (dir: number, sign: string, title: string = '') =>
      btn(act, 'roll:' + dir, ink(sign, 'arrow') + title, 'pedal', 'data-fc-pedal="' + dir + '"')
    return (
      el(
        'road',
        el('stopper', ink('接枪线', 'mark')) +
          van +
          el('wheels', pedal(-46, '◀', '左挪') + pedal(46, '▶', '右挪'))
      ) + ticker(p, act, p.misses ? p.reply : hint(p))
    )
  }
  function sidePanel(p: Board, act: Act) {
    const k = p.phase
    let field = ''
    const port = (name: string, text: string, attrs: string, cls = '') =>
      btn(act, name, ink(text, 'toolcaption'), 'port ' + cls, named(text, attrs))
    if (k === 'frozen')
      field = port(
        'wipe:' + p.turn,
        p.turn === 'right' ? '擦霜 →' : '← 擦霜',
        'data-fc-swipe="' + p.turn + '"',
        'fc-ice'
      )
    else if (k === 'flap') field = port('open', '掀盖板', 'data-fc-swipe="left"')
    else if (k === 'close') field = port('close', '扣盖板', 'data-fc-swipe="right"')
    else if (k === 'rack' || k === 'aim')
      field = port(
        'insert',
        k === 'rack' ? label(p) + '口' : '插入圆口',
        'data-fc-port ' + (k === 'rack' ? 'disabled' : '')
      )
    else if (k === 'latch') {
      field = el(
        'collar',
        btn(
          act,
          'latch:left',
          '←',
          'turn ' + (p.turn === 'left' ? 'on' : ''),
          named('向左转动锁环', 'data-fc-swipe="left"')
        ) +
          btn(
            act,
            'latch:right',
            '→',
            'turn ' + (p.turn === 'right' ? 'on' : ''),
            named('向右转动锁环', 'data-fc-swipe="right"')
          )
      )
    }
    const caption = k === 'frozen' ? '霜压盖边' : k === 'flap' || k === 'exit' ? label(p) : ''
    return (
      el(
        'vehicle',
        cv('panel', 280, 290) +
          ink(caption, 'fuelid') +
          ink('慢走', 'postit') +
          el('portmark', '') +
          (k === 'latch' ? '' : field)
      ) + (k === 'latch' ? field : '')
    )
  }
  function bank(s: State, p: Board, act: Act) {
    if (p.auth)
      return btn(
        act,
        'seal',
        '联供凭条　' + amount(p, p.end - p.first) + '<b>读原单 →</b>',
        'card',
        'data-fc-swipe="right"'
      )
    if (p.swap) {
      credit = 0
      return btn(act, 'hold', '✣ ✣ ✣ ✣　抵工券<b>送进打孔机 →</b>', 'card', 'data-fc-swipe="right"')
    }
    if (credit === null) credit = p.mode === 'meter' ? Math.min(p.fee, Math.floor(s.l.cash / 100), 10) : p.fee
    const extra = p.toll + booking(s, p),
      total = credit + extra
    const amountCtl =
      !p.route && !p.heat
        ? el(
            'scale',
            look(act, 'edit:-1', '−', 'step', named('减少一元', credit <= 1 ? 'disabled' : '')) +
              '<input type="range" aria-label="补给预授权金额" min="1" max="' +
              cap(p) +
              '" value="' +
              credit +
              '" data-cash="' +
              s.l.cash +
              '">' +
              look(act, 'edit:1', '＋', 'step', named('增加一元', credit === cap(p) ? 'disabled' : '')) +
              look(act, 'amount:' + p.fee, '按表', 'exact')
          )
        : el(
            'reserved',
            (p.toll ? '路桥 ¥' + p.toll + '　' : '') +
              (booking(s, p) ? '货单垫款 ¥' + booking(s, p) : '') +
              (p.heat ? '预热不增加存电' : '')
          )
    const stale = F.issue(s, p)
    const issue = 100 * total > s.l.cash
    return el(
      'auth',
      amountCtl +
        el(
          'cardreader',
          ink(
            issue ? '差 ¥' + ((total * 100 - s.l.cash) / 100).toFixed(2) : '余额 ¥' + (s.l.cash / 100).toFixed(2),
            'cash'
          ) +
            btn(
              act,
              'hold',
              stale ? '本单失效' : '锁款 <b>¥' + total + '</b> →',
              'card',
              'data-fc-swipe="right" ' + (issue || stale ? 'disabled' : '')
            )
        )
    )
  }
  function volt(p: Board, act: Act) {
    const style = 'style="--turn:' + [-104, -67, 0, 67][gear] + 'deg"'
    const pins = [1, 2, 3]
      .map((n) => look(act, 'gear:' + n, F.pressure(p, n), 'amp fc-a' + n, 'aria-pressed="' + (gear === n) + '"'))
      .join('')
    return el(
      'knob',
      pins +
        look(
          act,
          'gear:' + ((gear % 3) + 1),
          '<i ' + style + '></i>',
          'rotor',
          named('旋钮调电流', 'data-fc-dial')
        )
    )
  }
  function pump(p: Board, act: Act) {
    const stop = p.swap ? '' : btn(act, 'stop', '停机', 'stop')
    const head = el(
      'quota',
      el(
        'remaining',
        ink('余 ' + amount(p, p.end - p.amount), 'delivered') +
          ink(
            p.phase === 'trip' ? (p.v.ev ? '过流保护' : '泡沫跳枪') : p.swap ? '抵工券' : '锁 ¥' + p.cap,
            'loadline'
          )
      ) + el('track', '<i style="width:' + ((p.amount - p.first) * 100) / (p.end - p.first) + '%"></i>')
    )
    const controls = (html: string) => el('bank', head + html)
    if (p.phase === 'trip')
      return controls(el('alarm', btn(act, 'reset', p.v.ev ? '断电复位' : '松开，等油沫落下', 'reset') + stop))
    if (p.v.ev) {
      const run = btn(
        act,
        'flow',
        ink('ϟ', 'powericon') + (gear ? '送电' : '调电流'),
        'trigger fc-power',
        named('按住送电', gear ? '' : 'disabled')
      )
      return controls(el('charge', volt(p, act) + run + stop))
    }
    const knobs = [1, 2]
      .map((n) => look(act, 'gear:' + n, F.pressure(p, n), 'gear', 'aria-pressed="' + (gear === n) + '"'))
      .join('')
    return controls(el('speed', el('selector', knobs) + stop))
  }
  function slips(p: Board, act: Act) {
    const slips = [0, 1].map((i) => {
      const right = i === p.shelf
      const serial = right ? p.serial : p.serial + 1
      return btn(
        act,
        'read:' + serial,
        '<b>机号 ' +
          serial +
          '</b><span>' +
          read(p, p.amount + (right ? 0 : 500)) +
          '</span><strong>实收 ¥' +
          (F.actual(p) + (right ? 0 : 3)) +
          '</strong><i></i>',
        'ticket',
        'data-fc-swipe="down"'
      )
    })
    return el('tickets', slips.join(''))
  }
  function glass(p: Board) {
    const pending = p.phase === 'terminal' && !p.auth && !p.swap
    const n = pending ? target(p) : p.amount
    const b = pending ? '预授权' : '实收'
    const price = pending ? credit : F.actual(p)
    const tag = p.heat ? '预热' : p.swap ? '抵工' : pending ? '预计' : p.visit ? '联供' : '本枪'
    const volts =
      p.v.ev && ['flow', 'trip'].includes(p.phase)
        ? (F.level(p) >= p.v.full * 0.8 ? '降流' : p.v.temp < 5 ? '冷车' : '限流') +
          ' ≤ ' +
          F.pressure(p, F.limit(p))
        : plate(p)
    return el(
      'glass',
      el('meterhead', ink(volts, 'serial') + ink(F.labels[p.nozzle] + ' · ¥' + p.v.price.toFixed(2), 'rate')) +
        el(
          'digits',
          ink('<small>' + tag + '</small> <b class="fc-count">' + read(p, n) + '</b>', 'qty') +
            ink('<small>' + b + '</small> <b class="fc-spent">¥' + price + '</b>', 'yuan')
        )
    )
  }
  function status(p: Board) {
    const k = p.phase
    const next: Record<string, string> = {
      frozen: '冰封 · 先擦净盖板',
      flap: '熄火 · 请打开盖板',
      rack: '请提枪',
      aim: F.labels[p.held] + ' · 已提枪',
      latch: '旋紧锁环',
      slip: '撕下本机小票 ↓',
      unlock: p.withdraw ? '联单撤销 · 拔枪' : '解锁灯亮 · 拔枪',
      hang: F.labels[p.held] + ' · 原位归枪',
      close: '枪已归位 · 合盖',
    }
    return el(
      'status',
      '<strong>' + next[k] + '</strong><span>' + visit(p) + goal(p) + ' · ' + amount(p) + '</span>'
    )
  }
  function machine(s: State, p: Board, act: Act) {
    const at = p.phase
    const rack = at === 'rack',
      aim = at === 'aim',
      hang = at === 'hang'
    const guns = p.guns
      .map((id, i) => {
        const held = p.held === id
        const key = hang ? 'hang:' + id : aim && held ? 'replace' : 'pick:' + id
        const tag = hang ? F.labels[id] + '托' : aim && held ? '放回' : F.labels[id]
        const attrs =
          'data-fc-rack="' + id + '" ' + (rack ? 'data-fc-move="port"' : hang || (aim && held) ? '' : 'disabled')
        return btn(
          act,
          key,
          (held ? '' : cv('pistol', 72, 72, 'data-id="' + id + '"')) + ink(tag, 'grade'),
          'gun fc-g' + i,
          named(tag, attrs)
        )
      })
      .join('')
    const controls =
      at === 'terminal' ? bank(s, p, act) : ['flow', 'trip'].includes(at) ? pump(p, act) : status(p)
    return el(
      'cabinet',
      cv('cabinet', 278, 350) +
        ink('NO. ' + p.serial + '　' + (p.v.ev ? 'DC 直流' : '汽油'), 'serialplate') +
        glass(p) +
        el('control', controls) +
        guns +
        (at === 'slip' ? slips(p, act) : '')
    )
  }
  function grip(p: Board, act: Act) {
    const k = p.phase
    if (k === 'unlock')
      return btn(
        act,
        'unplug',
        ink(p.v.ev ? '解锁拔枪' : '提起油枪', 'toolcaption'),
        'grip',
        named('拔枪', 'data-fc-swipe="right"')
      )
    if (k === 'hang' || k === 'aim')
      return look(
        act,
        'hint',
        ink(k === 'hang' ? '挂回原托' : '握住枪柄', 'toolcaption'),
        'grip',
        named('握住枪柄', 'data-fc-move="' + (k === 'hang' ? 'rack' : 'port') + '" data-id="' + p.held + '"')
      )
    if (k === 'flow' && !p.v.ev)
      return btn(
        act,
        'flow',
        ink('按住扳机', 'toolcaption'),
        'grip fc-trigger',
        named('按住加油', 'data-fc-squeeze')
      )
    return ''
  }
  function dock(s: State, p: Board, act: Act) {
    const k = p.phase
    const charge = k === 'flow' && p.v.ev
    const inactive = k === 'terminal' && F.issue(s, p)
    const note = inactive
      ? inactive + ' 退枪后重新领单。'
      : k === 'terminal'
        ? p.swap
          ? '用抵工券兑换，不找现。'
          : p.auth
            ? '沿用原预授权，不再扣款。'
            : '向右刷卡锁定额度，按表收整元，离站退差额。'
        : k === 'flow'
          ? p.v.ev
            ? hint(p)
            : '压紧走得快。临近满箱下拉枪柄改轻扣，免得油沫顶枪。'
          : ['slip', 'hang', 'rack', 'aim', 'flap', 'unlock', 'latch'].includes(k)
            ? hint(p)
            : ''
    return (
      sidePanel(p, act) +
      machine(s, p, act) +
      cv('rig', 1, 1) +
      grip(p, act) +
      el(
        'level',
        gauge(p) +
          el(
            'leveltext',
            '<b>' +
              mark(p) +
              '</b><span>' +
              amount(p, p.v.full) +
              (charge ? ' · 充电中' : p.heat ? ' · 只预热' : '') +
              '</span>'
          )
      ) +
      ticker(p, act, note)
    )
  }
  function checkout(s: State, p: Board, act: Act) {
    const go = p.route && !p.stopped
    const title = go
      ? p.service === 'load'
        ? '回装货台'
        : p.service === 'freight'
          ? '回平台交接'
          : '开往' + arrive(s)
      : '驶出车道'
    const back = p.cap - F.actual(p) + (p.stopped ? p.toll + booking(s, p) : 0)
    const slip =
      '<b>折 返 鸟 · ' +
      p.serial +
      '</b><span>' +
      read(p) +
      '</span><strong>' +
      (p.swap ? '抵工券已核销' : '实收 ¥' + F.actual(p)) +
      '</strong><small>' +
      (back ? '离站退 ¥' + back : go ? '出车联已齐' : p.heat ? '不计入存量' : '已核对') +
      '</small>'
    return (
      el(
        'farewell',
        cv('van', 308, 137) +
          el('cone', cv('marker', 32, 38)) +
          el('lastbill', slip) +
          (go ? btn(act, 'park', '先不出车', 'park') : '') +
          btn(act, 'leave', ink('➜', 'key') + title, 'leave', 'data-fc-swipe="right"')
      ) + ticker(p, act)
    )
  }
  function make(s: State, p: Display, act: Act): VenuePage {
    scene = { ...p, paint: required(deps.Motorpool.paintwork(s)) }
    if (p.phase === 'flow' && !p.v.ev && !gear) gear = p.vented ? 1 : 2
    const k = p.phase
    const work =
      k === 'sort'
        ? sort(p, act)
        : k === 'entrance' || k === 'yard' || k === 'wrong'
          ? yard(s, p, act)
          : k === 'align'
            ? align(p, act)
            : k === 'exit'
              ? checkout(s, p, act)
              : dock(s, p, act)
    const title = k === 'sort' ? '分拣台' : p.heat ? '预热联' : p.v.ev ? '直流快充' : '自助加油'
    const shell = 'room fc-at-' + k + (p.v.ev ? ' fc-ev' : '') + (action ? ' fc-do-' + action : '')
    return [
      '折返鸟 · ' + title,
      el(
        shell,
        base(s, p, act) + work + cv('weather', 1, 1),
        'data-loc="' +
          s.loc +
          '" data-time="' +
          s.t +
          '" data-night="' +
          (minute(s) < 390 || minute(s) >= 1020) +
          '" data-seed="' +
          deps.W.seedAt(s.seed, s.loc + 6617, 'station.scene') +
          '"'
      ),
    ]
  }
  function entrance(s: State, ui: Ui) {
    if (!deps.Energy.status(s))
      return ui.note('车钥匙已交出去，补给卡跟着车走。') + ui.row('nav:motorpool', '去寄售场看看')
    const p: Entrance = { ...F.entrance(s), phase: 'entrance', heat: false, reply: '', route: null }
    return make(s, p, ui.act)[1]
  }
  function view(s: State, { act, note }: Ui): VenuePage {
    return s.forecourtShift ? make(s, F.board(s), act) : ['折返鸟', note('先到车道领单。')]
  }
  function mount(same: boolean, still: boolean) {
    pause()
    const root = document.querySelector<HTMLElement>('.fc-room')
    if (!root || root.closest('[inert]')) return
    const input: Input = {
      gear: () => gear,
      stroke: (v) => (stroke = v),
      pressure: (v) => (gear = v),
      credit: (v) => {
        if (scene.phase === 'entrance') throw Error('尚未进入加注阶段')
        credit = v
        return [read(scene, target(scene)), cap(scene)]
      },
    }
    abort = deps.ForecourtControl.mount(
      root,
      scene,
      input,
      still || matchMedia('(prefers-reduced-motion: reduce)').matches
    )
  }
  return Object.freeze({ view, entrance, enter, mount, after, confirm, value, select, pause })
}
export type ForecourtRoomApi = ReturnType<typeof createForecourtRoom>
