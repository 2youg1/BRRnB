import { roomText, type VenuePage, type Confirmation } from './venue-views.ts'
import type { WorldCommand } from './commands'
import * as time from './calendar.ts'
import { bunk, berthClock, pillowEnd } from './berth-controls.ts'
import { mirrorReadings } from './parking.ts'
import { element } from './room-elements.ts'
import { Thermal } from './thermal.ts'
import { spread } from './handling.ts'
import type { CampApi, CampShift } from './camp'
import type { CampArtApi, Parked } from './camp-art'
import type { CampLifeApi } from './camp-life'
import type { Weather } from './climate'
import type { MoistureApi } from './moisture'
import type { ParkingApi, ParkingTicket } from './parking-rules'
type Meter = ReturnType<MoistureApi['meter']>
type State = Parameters<CampApi['layout']>[0]
type Ui = Parameters<ParkingApi['view']>[1] & {
  act: Parameters<typeof bunk>[1]
  timeLeft(minutes: number): string
}
type Bounds = [number, number, number, number]
type Grip = { x: number; y: number; tool: HTMLButtonElement; id: number; rect: DOMRect }
type Quote = { parking?: ParkingTicket; issue?: string; parkingIssue?: string; fee?: number; min?: number }
type Dependencies = {
  Camp: CampApi
  CampArt: CampArtApi
  CampLife: CampLifeApi
  W: {
    weather(s: State): Weather
    zones: readonly (readonly [string, ...unknown[]])[]
    sleepPlan(s: State, kind: string, booked: number, minutes: number | undefined): Quote
    shelter(s: State, pack: boolean): Quote
    bedName(s: State): string
    delayFor(s: State, kind: string, id: string): { delay: number } | null | undefined
  }
  Parking: {
    dayRate(s: State): number
    canPay(s: State, fee: number): boolean
    summary(s: State): string
    scout(s: State, z: number): { text: string }
    view(s: State, ui: Ui): string
  }
  Moisture: { meter(s: State): Meter }
  Retrofit: { offer(s: State, key: string): { name: string } | null }
  Fabrics: { gear(s: State): { cloth: boolean } }
  Energy: { relocation(s: State): { text: string } }
  Repose: { here(s: State): string }
  CabinAir: { warning(s: State): string }
  Cargo: { inspect(s: State): { description: string } }
}
function parked(s: State): s is Parked {
  return !!s.campShift
}
const places: Record<string, string> = {
  park: '休息泊位',
  heat: '休息泊位 · 自备暖贴',
  rough: '路边留宿',
  stranded: '应急留宿',
  lot: '欠费留车',
  permit: '日票登记',
  stealth: '路侧临停',
  plain: '车内歇脚',
  warm: '歇脚 · 自备暖贴',
}
const meters = (cm: number) => (cm / 100).toFixed(2) + ' m'
const number = (i: number) => '0' + (i + 1)
const region = (x: number, y: number, width: number, height: number) =>
  'style="--x:' +
  (100 * x) / 768 +
  '%;--y:' +
  (100 * y) / 432 +
  '%;--w:' +
  (100 * width) / 768 +
  '%;--h:' +
  (100 * height) / 432 +
  '%;"'
const area = (label: string, ...dims: Bounds) => 'aria-label="' + label + '" ' + region(...dims)
const pressed = (y: boolean) => 'aria-pressed="' + !!y + '"'
const box = (id: string, body: string) => '<div class="cp-' + id + '">' + body + '</div>'
const active = (id: string) =>
  document.querySelector<HTMLElement>('.cp-room:not([inert] *) [data-go="' + id + '"]:not(:disabled)')
export function createCampRoom(deps: Dependencies) {
  const art = deps.CampArt
  let frame: Parked,
    endPaint: (() => void) | null,
    hover = ''
  let tab = 'bed',
    notice = '',
    motion = '',
    reset = true,
    fromCar: ReturnType<CampApi['track']>['car'] | null = null,
    hold: { timer: number } | null = null,
    page = 0,
    last: number | null = null,
    activeStage: CampShift['stage'],
    bump = ''
  function enter() {
    tab = 'bed'
    hover = ''
    notice = motion = ''
    reset = true
    page = 0
    fromCar = last = null
  }
  function select(s: State, action: string) {
    hover = ''
    if (action === 'tab') tab = tab === 'glass' ? 'bed' : 'glass'
    if (action === 'heater' && deps.Camp.heater(s)) {
      tab = tab === 'heater' ? 'bed' : 'heater'
      notice = ''
      return
    }
    if (action === 'kiosk') {
      notice = [
        '“收费牌上的小字？写着看不清小字的请来问我。”',
        '“要是雨刷下夹了两张条子，一张是我的。一张是我爱人的早餐铺。”',
        '“上回有个师傅开着门量车高。跨过去的只有他自己。”',
        '“天一冷就有人管我借扫把，扫完雪又还我一根冰棍。”',
        '“过夜的小票别揉了，到点还能停三个钟头。”',
      ][(s.loc + time.day(s) + page++) % 5]
    } else if (action === 'duck') {
      notice = '小黄鸭身上有三个字，勿倒置。头朝下才看得清。'
    } else if (action === 'cup') {
      notice = s.items.cup ? '杯沿的磕痕正好抵着上嘴唇。' : '硬纸杯上印着个倒福，倒过来喝会洒。'
    } else notice = ''
    reset = true
  }
  function after(
    old: State,
    s: State,
    args: WorldCommand,
    events: readonly { title: string; text: string }[] | undefined
  ) {
    const c = s.campShift
    if (!c) return
    const prev = old.campShift
    hover = ''
    motion = roomText(args[1])
    reset = c.stage !== prev?.stage
    if (reset) tab = 'bed'
    fromCar = motion === 'roll' ? deps.Camp.track(old).car : null
    notice = ''
    if (motion === 'heater') {
      tab = 'bed'
      const offer = deps.Retrofit.offer(s, roomText(args[2]))
      if (offer) notice = '咔哒。拨片停在「' + offer.name + '」。'
    }
    if (motion === 'bed')
      notice =
        c.rest === 'seat'
          ? '扣下扳手，椅背放倒了。安全带的卡扣正好硌着腰。'
          : s.odor
            ? '垫布还没干，掌心沾了一点鱼腥味。'
            : '把下沿掖好。两边终于不卷了。'
    if (motion === 'head')
      notice =
        c.head === 'front'
          ? s.cabin?.vent
            ? '枕头下有一股细风。'
            : '头靠驾驶室，隔板那头静悄悄的。'
          : s.door >= 3
            ? '尾门合不严，冷风直钻耳朵。'
            : '头靠尾门，能听见外面的脚步。'
    if (motion === 'drape')
      notice = Thermal.info(s).hung
        ? '挂钩都扣住了。' + Thermal.info(s).label + '。'
        : '卷起驾驶室的帘子，扣紧束带。'
    if (motion === 'vent') notice = s.cabin?.vent ? '拨片打开，风掀起一角纸片。' : '拨片合上了。'
    if (motion === 'shade') notice = c.shade ? '把前挡上方的遮阳板压下来。' : '把遮阳板翻上去。'
    if (motion === 'wipe')
      notice = deps.Fabrics.gear(s).cloth ? '擦水布里能拧出一把水。' : '油墨沾了一手，玻璃上还剩几道白印。'
    if (motion === 'listen') notice = listen(s)
    if (motion === 'brake' || motion === 'repeat') notice = '拉紧手刹，熄火。' + sound(s)
    if (motion === 'stay') notice = '钥匙挂好。' + sound(s)
    const bus = events?.find((e) => e.title === '班车出发' || e.title === '送货车开走')
    if (bus) notice = bus.text
  }
  function confirm(s: State, a: string, b?: string): Confirmation {
    const c = s.campShift
    if (a === 'again' && c?.stage !== 'drive')
      return ['换一排车位', deps.Energy.relocation(s).text + ' 绕到入口要 5 分钟。', '打灯出位']
    if (a === 'bed' && b === 'lay')
      return [
        '铺开寝具',
        deps.W.bedName(s) +
          '。腾出一块货厢地板，需要 ' +
          (10 + (deps.W.delayFor(s, 'move', 'bed')?.delay || 0)) +
          ' 分钟。',
        '放下来',
      ]
    return null
  }
  function listen(s: State) {
    const b = deps.Camp.bay(s),
      l = deps.Camp.layout(s)
    if (b.type === 'bus') return l.gone ? '雪上只留了两道车辙。远处传来一声喇叭。' : l.bus[1]
    if (b.type === 'wall') return '墙背后有人磨刀。一阵一阵，是老头在铲雪。'
    if (b.type === 'beam' && deps.Camp.curb(s.campShift?.kind ?? ''))
      return deps.W.weather(s).precip ? '屋檐沿边滴下碎冰。' : '屋檐下的水管嗒嗒响。'
    if (b.type === 'beam')
      return deps.W.weather(s).precip
        ? '铁皮顶上叮叮咚咚，颗粒越敲越密。'
        : '棚上有只猫。它走三步停一下，像在试探这块铁皮。'
    if (deps.Camp.curb(s.campShift?.kind ?? '')) return '街角窗户里传来电饭煲按键的响声。'
    return [
      '有人清了两下嗓子。隔壁车的狗跟着清了两下。',
      '保安室的收音机断断续续，只听见“气温”和“辛苦了”。',
      '一只塑料袋跟车门较了半天劲，风一停，谁也不动了。',
      '一把竹扫帚从右边响到左边，又从左边响到右边。',
    ][(time.day(s) + s.loc) % 4]
  }
  function sound(s: State) {
    const b = deps.Camp.bay(s),
      l = deps.Camp.layout(s)
    if (b.type === 'bus')
      return l.bus[0] + (l.gone ? '已经开走了。车位上留了一摊水。' : '就在旁边。噗、噗，排气管冒着白烟。')
    if (b.type === 'wall') return '积雪都挡在墙外，风声也小了。'
    if (b.type === 'beam')
      return deps.Camp.curb(s.campShift?.kind ?? '')
        ? deps.W.weather(s).precip
          ? '屋檐上响成一片。'
          : '低屋檐下静悄悄的。'
        : deps.W.weather(s).precip
          ? '雨棚顶上响成一片。'
          : '雨棚下静悄悄的。'
    return deps.Repose.here(s) + '。' + (s.door >= 3 ? '尾门漏着风。' : '')
  }
  function choice(s: Parked, ui: Ui) {
    const { act } = ui
    const c = s.campShift
    const l = deps.Camp.layout(s)
    const blocked = deps.Camp.reason(s)
    const q = deps.Camp.current(s)
    const car = deps.Camp.vehicle(s)
    const roadside = deps.Camp.curb(c.kind)
    const name = (b: ReturnType<CampApi['layout']>['bays'][number]) =>
      b.type === 'beam'
        ? (roadside ? '屋檐高约 ' : '限高 ') + meters(b.limit)
        : b.type === 'wall'
          ? l.wind + ' · 墙在上风口'
          : b.type === 'lock'
            ? roadside
              ? '木箱挡着'
              : '黄锁竖起'
            : b.type === 'bus'
              ? l.gone
                ? l.bus[0] + '已经开走了'
                : l.bus[0]
              : '地上有风吹过的雪痕'

    const price = deps.Camp.nights.includes(c.kind)
      ? deps.W.sleepPlan(s, c.kind, 0, c.minutes || undefined)
      : null
    const fee = price?.parking?.due
      ? '欠 ¥' + price.parking.due / 100
      : '¥' +
        (price?.fee ??
          (c.kind === 'permit'
            ? deps.Parking.dayRate(s)
            : c.kind === 'stealth'
              ? 0
              : deps.W.shelter(s, c.kind === 'warm').fee))
    const beam = l.bays.find((item) => item.type === 'beam')
    if (!beam) throw new Error('车场缺少限高泊位')
    const placard = roadside
      ? ''
      : '<span class="cp-height" aria-hidden="true" ' +
        region(art.bayX(beam.id), 139, 0, 0) +
        '>' +
        meters(beam.limit) +
        '</span>'
    const other = deps.Camp.previous(s) && !q
    const mark = q ? (roadside ? '留在原处' : '原位 · ' + number(q.spot) + ' 号') : '留在车里'
    const controls =
      (roadside
        ? ''
        : act('campview:kiosk', '<i>问问值班员</i>', 'cp-hit cp-booth', area('问问值班员', 20, 93, 92, 114))) +
      act('campview:duck', '', 'cp-hit cp-duck', area('碰一碰小黄鸭', 695, 291, 38, 35))
    const spots =
      blocked || q
        ? act('camp:stay', mark, 'cp-stay cp-stamp')
        : l.bays
            .map((b) => {
              const tag = (roadside ? '' : number(b.id) + '　') + b.name + ' · ' + name(b)
              const hint =
                (other ? '车还在另一边。移车要 5 分钟和半公里油电。' : '') +
                (b.type === 'bus' && !l.gone ? (roadside ? '司机正整理送货单。' : '车窗上贴了张发车表。') : '')
              return act(
                'camp:choose:' + b.id,
                '<i>' + b.name + '</i>',
                'cp-hit cp-bayrow',
                'data-space="' +
                  b.type +
                  '" data-note="' +
                  tag +
                  ' ' +
                  hint +
                  '" ' +
                  area(tag, art.stopX(b.id) - 53, 202, 106, 99)
              )
            })
            .join('')
    return {
      tools:
        controls +
        placard +
        spots +
        box(
          'paper',
          '<b>' +
            places[c.kind] +
            '　' +
            fee +
            '</b><span>高 ' +
            meters(car.height) +
            '　宽 ' +
            meters(car.width) +
            '</span>'
        ),
      text:
        notice ||
        blocked ||
        (q
          ? '车还在上一排。'
          : other
            ? '车还在另一边。选好位再开过去，要 5 分钟和半公里油电。'
            : roadside
              ? '路边没有停车线。雪上有几道新车辙。'
              : '白线边有几道新车辙。'),
    }
  }
  function drive(s: Parked, ui: Ui) {
    const { act } = ui
    const c = s.campShift
    const q = deps.Camp.track(s)
    const { heading, left, right, rear, text } = mirrorReadings(q, deps.Camp.curb(c.kind))
    const wheel = ['左满', '左半', '回正', '右半', '右满']
    bump = q.bump
    const observe = ' aria-describedby="cp-heading cp-mirrors"'
    const steer = wheel
      .map((n, i) => act('camp:steer:' + i, n, '', pressed(i === c.steer + 2) + observe))
      .join('')
    const pedal = (title: string, ...dims: Bounds) => area(title, ...dims) + observe
    const mirrors =
      '<div class="cp-radar" id="cp-mirrors" role="group" aria-label="后视镜">' +
      '<span class="cp-left">左　' +
      left +
      '</span><span class="cp-back">后距　' +
      rear +
      '</span><span class="cp-right">右　' +
      right +
      '</span></div>'
    return {
      tools:
        mirrors +
        box('angle', '<span id="cp-heading">' + heading + '</span><b>' + wheel[c.steer + 2] + '</b>') +
        '<button type="button" class="cp-hit cp-rim" ' +
        area('横拖转向，点按回正', 12, 235, 171, 164) +
        '><i>拖动打轮 · 点按回正</i></button>' +
        box('steer', steer) +
        act('camp:roll:ahead', '前进', 'cp-hit cp-pedal cp-forward', pedal('前进', 615, 241, 77, 48)) +
        act('camp:roll:pull', '微进', 'cp-hit cp-pedal cp-less', pedal('微进', 694, 243, 35, 46)) +
        act('camp:roll:back', '倒车', 'cp-hit cp-pedal cp-backward', pedal('倒车', 615, 304, 77, 48)) +
        act('camp:roll:inch', '微倒', 'cp-hit cp-pedal cp-inch', pedal('微倒', 694, 307, 35, 46)) +
        act('camp:brake', 'P　拉手刹', 'cp-hit cp-stop', pedal('拉手刹', 607, 369, 133, 42)) +
        (deps.Camp.known(s)
          ? act('camp:repeat', '照上次的角度倒入', 'cp-repeat', 'aria-label="熟悉的泊位，照上次的角度倒入"')
          : '') +
        '<small class="cp-key">← → 转向　空格回正　↑ ↓ 挪车　Shift 微调　P 驻车</small>',
      text,
    }
  }
  function windshield(s: Parked, ui: Ui, m: Meter) {
    const { act } = ui,
      c = s.campShift,
      l = deps.Camp.layout(s),
      b = deps.Camp.bay(s)
    const visible = m.water < 20 || !!(c.wiped & 1)
    const label =
      b.type === 'bus' && !l.gone
        ? visible
          ? deps.Camp.curb(c.kind)
            ? '隔壁的' + l.bus[0]
            : l.bus[0] + ' · ' + time.clock(l.depart) + ' 发车'
          : deps.Camp.curb(c.kind)
            ? '左窗一层白，看不清旁边的车。'
            : '左窗一层白，班车的发车牌看不清。'
        : sound(s)
    const wipe = ['左窗', '中窗', '右窗']
      .map((name, i) =>
        m.water >= 1 && !(c.wiped & (1 << i))
          ? act(
              'camp:wipe:' + i,
              '<i>擦' + name + '</i>',
              'cp-hit cp-wipe cp-wipe' + i,
              area('擦' + name, 19 + 244 * i, 120, 242, 177)
            )
          : ''
      )
      .join('')
    return (
      wipe +
      act(
        'camp:vent',
        m.vent ? '合风口' : '开风口',
        'cp-hit cp-vent',
        area('调风口，5 分钟', 570, 323, 157, 49)
      ) +
      act(
        'camp:shade',
        '<i>' + (c.shade ? '翻回遮阳板' : '放遮阳板') + '</i>',
        'cp-hit cp-shade',
        area('遮阳板', 66, 43, 196, 69)
      ) +
      act('campview:duck', '', 'cp-hit cp-duck', area('碰一碰小黄鸭', 695, 295, 38, 32)) +
      box(
        'glass-note',
        '<span>' +
          label +
          '</span><small>' +
          m.window +
          ' · ' +
          (deps.Fabrics.gear(s).cloth ? '擦水布' : '旧报纸') +
          '</small>'
      )
    )
  }
  function cabin(s: Parked, ui: Ui) {
    const c = s.campShift,
      m = deps.Moisture.meter(s),
      glass = tab === 'glass'
    const n = deps.Camp.nights.includes(c.kind)
    const suffix = c.minutes ? ':' + c.minutes : ''
    const q = n ? deps.W.sleepPlan(s, c.kind, 0, c.minutes || undefined) : deps.W.shelter(s, c.kind === 'warm')
    const price = q.parking?.due
      ? '欠 ¥' + q.parking.due / 100
      : q.fee
        ? '¥' + q.fee
        : q.parking?.included
          ? '票内'
          : '¥0'
    const limit = q.parking?.unregistered
      ? '未办夜票'
      : n
        ? c.minutes
          ? ui.timeLeft(c.minutes)
          : '自然醒'
        : ui.timeLeft(q.min ?? 0)
    const final = n ? 'sleep:' + c.kind + suffix : 'shelter:' + (c.kind === 'warm' ? 'heat' : 'plain')
    const problem = q.issue || q.parkingIssue || ''
    const afford = deps.Parking.canPay(s, (q.fee ?? 0) * 100)

    const go = c.head && !problem && afford
    const tools =
      (glass
        ? windshield(s, ui, m)
        : bunk(s, ui.act, m, Thermal.info(s), deps.Camp.heater(s), tab === 'heater')) +
      ui.act('campview:tab', glass ? '回到后排' : '望向前挡', 'cp-switch cp-handle') +
      ui.act('camp:listen', '听动静', 'cp-ear cp-handle') +
      ui.act(
        final,
        (n ? '躺下睡觉' : '歇脚') + '　' + price + '<small>' + limit + '</small>',
        'cp-lamp cp-stamp',
        go ? '' : 'disabled'
      )
    const scene = glass
      ? m.vent
        ? '风从出风口钻进来。'
        : '风口的拨片合着。'
      : !c.rest
        ? spread(s.bed)
          ? '被角卷了起来。'
          : s.bed === 'removed'
            ? '椅背还立着。'
            : '铺盖卷还扎着。'
        : !c.head
          ? '枕头还搁在铺位中间。'
          : '枕头放好了。'
    return {
      tools,
      text: problem || (!afford ? '得先凑够泊位费。' : '') || deps.CabinAir.warning(s) || notice || scene,
    }
  }
  function slip(s: Parked, ui: Ui) {
    const c = s.campShift,
      paid = c.kind === 'permit'
    return {
      tools:
        ui.act(
          c.kind,
          '<i>' + (paid ? '抽出日票' : '熄火，往路口看看') + '</i>',
          'cp-hit cp-tear',
          area(paid ? '抽出日票' : '熄火', 237, 198, 296, 133)
        ) + box('ticket', paid ? '日票可离场再进，06:00 至 18:00 可休息，留宿另计。' : '路边没有停车线。'),
      text: paid ? '出票口露出半截小票。' : deps.Parking.scout(s, s.loc).text,
    }
  }
  function view(s: State, ui: Ui): VenuePage {
    if (!parked(s)) return ['停车', deps.Parking.view(s, ui)]
    const c = s.campShift
    frame = s
    const { tools, text } = { choose: choice, drive, cabin, slip }[c.stage](s, ui)
    const weather = deps.W.weather(s),
      place = deps.Camp.bay(s)
    const title = deps.Camp.curb(c.kind)
      ? deps.W.zones[s.loc][0] + ' · 背街'
      : deps.Parking.summary(s).split(' · ')[0]
    activeStage = c.stage
    const again = c.stage !== 'choose' && !deps.Camp.reason(s)
    const retreat = c.stage === 'drive' ? '退出车位' + (c.moves.length ? ' · 2 分' : '') : '换一排 · 5 分'
    const leave = c.stage === 'drive' && c.moves.length ? '离场 · 2 分' : '离场'
    const strip =
      '<b>' +
      title +
      '</b><time>' +
      time.clock(s.t) +
      '</time><span>' +
      weather.sky +
      '　' +
      weather.temp +
      '℃</span><span>' +
      weather.dir +
      ' ' +
      weather.wind +
      ' m/s</span>' +
      (place.id < 0
        ? ''
        : '<em>' + (deps.Camp.curb(c.kind) ? '' : number(place.id) + ' · ') + place.name + '</em>')
    const rail = box(
      'rail',
      ui.act('camp:leave', leave, 'cp-leave cp-handle') +
        (again ? ui.act('camp:again', retreat, 'cp-again cp-handle') : '')
    )
    const berth = c.stage === 'cabin' && tab !== 'glass'
    const drawing = berth
      ? '<div class="cp-interior van-stage" data-vehicle data-camp role="img" aria-label="' +
        deps.Cargo.inspect(s).description +
        '"><span class="van-status">正在打开车厢</span></div>'
      : '<canvas width="768" height="432" aria-hidden="true"></canvas>'
    const code = place.id < 0 ? '原地' : (deps.Camp.curb(c.kind) ? '' : number(place.id)) + place.name
    const body =
      (berth ? berthClock(s.t, title, code, weather) : box('strip', strip)) +
      box('controls', tools + rail + '<p aria-live="polite" class="cp-message">' + text + '</p>')
    return [
      title,
      box(
        'room cp-' + c.stage + (berth ? ' cp-berth' : tab === 'glass' ? ' cp-window' : ''),
        box('scene', drawing + body)
      ),
    ]
  }
  function release() {
    if (!hold) return
    clearTimeout(hold.timer)
    hold = null
  }
  function handlebars(room: HTMLElement, e: KeyboardEvent) {
    if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing || !room.isConnected || room.closest('[inert]'))
      return
    if (!room.matches('.cp-drive')) return
    const commands: Record<string, string> = {
      ArrowRight: 'steer:4',
      ArrowLeft: 'steer:0',
      ArrowUp: e.shiftKey ? 'roll:pull' : 'roll:ahead',
      ArrowDown: e.shiftKey ? 'roll:inch' : 'roll:back',
      ' ': 'steer:2',
      p: 'brake',
      P: 'brake',
    }
    const command = commands[e.key]
    if (!command) return
    e.preventDefault()
    if (e.repeat && !command.startsWith('roll')) return
    if (e.repeat && last && performance.now() - last < 145) return
    last = performance.now()
    const control = active('camp:' + command)
    control?.focus({ preventScroll: true })
    control?.click()
  }
  function drag(room: HTMLElement, still: boolean) {
    let origin: Grip | null = null
    const hits = new Set<string>()
    const stroke = (e: PointerEvent) => {
      const b = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('.cp-wipe')
      if (b && room.contains(b)) {
        const id = b.dataset.go
        if (!id) return
        hits.add(id)
        room.querySelector('.cp-pane' + id.at(-1))?.classList.add('cp-cleared')
      }
    }
    const point = (e: PointerEvent, origin: Grip) =>
      Math.round(2 + Math.max(-2, Math.min(2, ((e.clientX - origin.x) * 5) / origin.rect.width)))
    room.addEventListener('pointerdown', (e) => {
      const tool = (e.target instanceof Element ? e.target : null)?.closest('button')
      if (!tool || tool.disabled || !e.isPrimary || e.button !== 0) return
      if (tool.dataset.go?.startsWith('camp:roll:')) {
        release()
        const go = tool.dataset.go
        const pulse = () => {
          const pedal = active(go)
          if (!pedal || document.hidden || !hold) return release()
          pedal.click()
          if (hold && !document.querySelector<HTMLElement>('.cp-bump')) hold.timer = window.setTimeout(pulse, 230)
        }
        hold = { timer: window.setTimeout(pulse, 350) }
      }
      if (!tool.matches('.cp-hit,.cp-rim')) return
      origin = { x: e.clientX, y: e.clientY, tool, id: e.pointerId, rect: tool.getBoundingClientRect() }
      hits.clear()
      if (tool.matches('.cp-wipe')) stroke(e)
      tool.setPointerCapture(e.pointerId)
    })
    room.addEventListener('pointermove', (e) => {
      if (origin?.id !== e.pointerId) return
      const { x, y, tool } = origin
      const dx = e.clientX - x,
        dy = e.clientY - y
      if (tool.matches('.cp-wipe')) stroke(e)
      if (still) return

      if (tool.matches('.cp-rim'))
        element(room, '.cp-scene').dispatchEvent(new CustomEvent('turn', { detail: point(e, origin) - 2 }))
      if (tool.matches('.cp-bed,.cp-front,.cp-rear,.cp-hook,.cp-tear'))
        tool.style.translate = Math.max(-50, Math.min(50, dx)) + 'px ' + Math.max(-32, Math.min(32, dy)) + 'px'
    })
    room.addEventListener('pointercancel', () => {
      origin = null
      element(room, '.cp-scene').dispatchEvent(new CustomEvent('turn', { detail: null }))
      for (const item of room.querySelectorAll('.cp-cleared')) item.classList.remove('cp-cleared')
      for (const item of room.querySelectorAll<HTMLElement>('.cp-hit')) item.style.removeProperty('translate')
    })
    room.addEventListener('pointerup', (e) => {
      if (origin?.id !== e.pointerId) return
      const { x, y, tool } = origin
      const command = tool.dataset.go
      const distance = Math.hypot(x - e.clientX, y - e.clientY)
      const steer = point(e, origin)
      const click = (key: string) => active(key)?.click()
      origin = null
      if (distance < 10) return
      if (tool.matches('.cp-rim')) click('camp:steer:' + steer)
      else if (tool.matches('.cp-wipe')) {
        for (const key of hits) click(key)
      } else if (tool.matches('.cp-front,.cp-rear')) {
        tool.style.removeProperty('translate')
        click('camp:head:' + pillowEnd(room, e.clientX, e.clientY))
      } else if (tool.matches('.cp-vent,.cp-hook,.cp-bed,.cp-shade,.cp-tear')) command && click(command)
    })
  }
  function mount(same: boolean, still: boolean) {
    const room = document.querySelector<HTMLElement>('.cp-room')
    if (!room) return
    const sheet = room.closest<HTMLElement>('.sheet')
    if (!sheet) return
    const motionOK = !still && !matchMedia('(prefers-reduced-motion: reduce)').matches
    const scene = element(room, '.cp-scene')
    if (activeStage === 'drive') {
      sheet.onkeydown = (e) => handlebars(room, e)
      element(room, '.cp-rim').addEventListener('click', (e) => {
        e.stopPropagation()
        active('camp:steer:2')?.click()
      })
      if (bump) room.classList.add('cp-bump')
    } else sheet.onkeydown = null
    if (reset || !same) {
      const scroller = room.closest('.scroll')
      if (scroller) scroller.scrollTop = 0
      if (motionOK) scene.classList.add('cp-enter')
    }

    if (motionOK) {
      room.classList.add('cp-live')
      if (motion) room.classList.add('cp-do-' + motion)
    }
    drag(room, !motionOK)
    const msg = element(room, '.cp-message')
    const original = msg.textContent
    for (const item of room.querySelectorAll<HTMLElement>('[data-note]')) {
      const on = () => {
        if (msg.textContent === item.dataset.note) return
        msg.textContent = item.dataset.note ?? ''
        hover = item.dataset.go ?? ''
      }
      const off = () => {
        if (hover === item.dataset.go) {
          msg.textContent = original
          hover = ''
        }
      }
      item.addEventListener('focus', on)
      item.addEventListener('pointermove', on)
      item.addEventListener('blur', off)
      item.addEventListener('pointerleave', off)
    }
    endPaint?.()
    endPaint = scene.querySelector('[data-camp]')
      ? null
      : deps.CampLife.play(scene, frame, tab, fromCar, motionOK)
    reset = false
    motion = ''
    fromCar = null
  }
  function pause() {
    release()
    endPaint?.()
    endPaint = null
  }
  document.addEventListener('pointerup', release, true)
  document.addEventListener('pointercancel', release, true)
  document.addEventListener('visibilitychange', release)
  addEventListener('blur', release)
  return Object.freeze({ view, select, enter, mount, after, confirm, pause })
}
