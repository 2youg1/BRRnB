import { assertRule } from './rejection.ts'
import type { SeedApi, WorldState } from './state'
import type { Cabin, CabinClock, CabinWeather } from './cabin-air-state'
import type { TravelActions, EnergyApi } from './energy'
export type Axle = {
  z: number
  x: number
  v: number
  angle: number
  drift: number
  pulse: number
  mark: number
  paid: number
  bay: string
}
export type Cab = {
  series?: number
  axle?: Axle
  blade: boolean
  demist: number
  warm: number
  report: string
  mirror: string
  brake: boolean
  beam: boolean
  cloth: boolean
  missed: boolean
  step: number
  done?: boolean
  span?: number
  back?: boolean
}
export type JourneyRecord = {
  from: number
  to: number
  started: number
  first: number
  left: number
  bus: boolean
  ticket?: 1
  stopped?: true
  lobby?: true
  impact?: 'door' | 'injury'
  km?: number
  wait?: number
  via: string
  bridge: boolean
  cab?: Cab
  freight?: false
}
type Freight = Pick<JourneyRecord, 'from' | 'to' | 'started' | 'km'> & { freight: true; cab: Cab }
type Drive = JourneyRecord | Freight
export type DrivingState = WorldState
type State = DrivingState
export type RoadWeather = {
  storm: boolean
  feel: number
  temp: number
  sky: string
  precip: number
  gust: number
  visibility: number
}
export type TravelMap = readonly (readonly { km: number; via: string; bridge: boolean }[])[]
export type RoadWorld = {
  zones: readonly (readonly [string, ...unknown[]])[]
  weather(s: State, t?: number, z?: number): RoadWeather & CabinWeather
  daylight(s: State): boolean
  forecast(s: State): { storm: boolean }
}
type Dependencies = {
  W: RoadWorld
  network(storm: boolean): TravelMap
  itinerary(map: TravelMap, from: number, to: number): number[]
  WorldSeed: Pick<SeedApi, 'stream'>
  Garage: { model(s: State): string }
  Energy: Pick<EnergyApi, 'status' | 'auxiliary'>
  Moisture: { ensure(s: State, w: CabinClock): Cabin; wipe(c: Cabin, n: number): void }
  Metabolism: { intoxicated(s: State): boolean }
}
type Actions = TravelActions
type Leg<A extends Actions> = (s: State, min: number, api: A, km?: number) => void

export function createDriving(deps: Dependencies) {
  const gate = 2900
  const steerBy: Readonly<Record<string, number>> = {
    left: -2,
    slightLeft: -1,
    center: 0,
    slightRight: 1,
    right: 2,
  }
  const axle = (v = 0) => ({ z: 0, x: 0, v, angle: 0, drift: 0, pulse: 0, mark: 0, paid: 0, bay: '' })
  const sides = ['left', 'right']
  const checkpoints = (j: { km?: number }) =>
    3 + Number((j.km ?? 0) >= 11) + Number((j.km ?? 0) >= 23) + Number((j.km ?? 0) >= 35)
  const middle = (j: Drive) => Math.floor(checkpoints(j) / 2)
  const outbound = (j: JourneyRecord) => j.first - (j.wait || 0)
  const exits = (j: JourneyRecord, c: Cab) => (c.back ? outbound(j) : (c.span ?? 0))
  const turning = (j: Drive, c: Cab) => c.back && c.step >= middle(j)
  const clear = () => ({ mirror: '', brake: false, beam: false, cloth: false, missed: false })
  const panel = () => ({ series: 2, axle: axle(), blade: false, demist: 0, warm: 0, report: '', ...clear() })
  const create = (j: JourneyRecord, step: number) => ({ step, span: j.left, back: false, ...panel() })
  const active = (s: State) => !!s.bench?.cab && !s.bench.cab.done
  function truck(s: State): Freight {
    const { job, bench } = s
    assertRule(job?.route && job.attendance && bench?.cab)
    return {
      from: job.from,
      to: job.to,
      started: job.attendance.start,
      km: job.route.km,
      freight: true,
      cab: bench.cab,
    }
  }
  function freightStep(s: State) {
    assertRule(s.bench && s.job?.route)
    return s.bench.step + 1 === s.bench.segments ? checkpoints(s.job.route) - 1 : 0
  }
  function freight(s: State, minutes: number) {
    assertRule(s.bench)
    const { blade, demist, warm } = s.bench.cab || panel()
    s.bench.cabVersion = 1
    s.bench.cab = { ...panel(), blade, demist, warm, step: freightStep(s), done: !minutes }
  }
  const cab = (j: Drive): Cab => (j.freight ? j.cab : (j.cab ?? create(j, middle(j))))
  function left(j: JourneyRecord, c: Cab, i = c.step) {
    const mid = middle(j)
    return i < mid
      ? exits(j, c) + Math.ceil(((outbound(j) - 1) * (mid - i)) / mid)
      : Math.ceil((exits(j, c) * (checkpoints(j) - i)) / (checkpoints(j) - mid))
  }
  function start(j: JourneyRecord) {
    j.cab = create(j, 0)
    j.left = left(j, j.cab)
  }
  function distance(j: Drive, c: Cab, i = c.step) {
    const mid = middle(j)
    const km = j.km ?? 2
    const half =
      i <= mid ? 1 + Math.floor(((km - 1) * i) / mid) : km + Math.floor((km * (i - mid)) / (checkpoints(j) - mid))
    return half / 2
  }
  const duration = (j: JourneyRecord, c: Cab) => left(j, c) - left(j, c, c.step + 1)
  function mileage(j: JourneyRecord, c: Cab, paid: number) {
    const span = duration(j, c)
    if (!span) return 0
    return Math.floor((2 * (distance(j, c, c.step + 1) - distance(j, c)) * paid) / span) / 2
  }
  function travelled(j: JourneyRecord) {
    const c = cab(j)
    return distance(j, c) + mileage(j, c, c.axle?.paid || 0)
  }
  const remaining = (j: JourneyRecord) => (j.km ? j.km - travelled(j) : undefined)
  function position(j: JourneyRecord) {
    const c = cab(j)
    const part = travelled(j) / (j.km ?? 2)
    return turning(j, c) ? 1 - part : part
  }
  function canReturn(j: JourneyRecord) {
    const c = cab(j)
    return !c.back && !c.missed && (c.step < middle(j) || (c.step === middle(j) && !c.axle?.z && !c.axle?.mark))
  }
  function route(s: State, j: Drive, c: Cab) {
    const network = deps.network(deps.W.forecast({ ...s, t: j.started }).storm)
    const stops = deps.itinerary(network, j.from, j.to)
    const total = network[j.from][j.to].km
    const at = (total * distance(j, c)) / (j.km ?? 2)
    const back = turning(j, c)
    if (back) stops.reverse()
    let edge,
      index = 0,
      travelled = 0
    const here = at
    for (; index < stops.length - 1; index++) {
      edge = network[stops[index]][stops[index + 1]]
      if (travelled + edge.km > here || index === stops.length - 2) break
      travelled += edge.km
    }
    assertRule(edge)
    const from = stops[index],
      to = stops[index + 1]
    return {
      zone: here - travelled < edge.km / 2 ? from : to,
      road: edge.via,
      next: index + 2 < stops.length ? network[to][stops[index + 2]].via : '',
      target: back ? j.from : j.to,
    }
  }
  const mirrors = ['黄顶出租', '冷藏车', '送餐车', '小面包']
  const reports: Readonly<Record<string, string>> = {
    yield: '刹住车，等到最后一截车尾滑出视野。',
    zebra: '车停稳了。最后一个人把围巾往上提了提，走上人行道。',
    slow: '松开油门，车速降下来了。',
    panic: '紧急制动，旁车擦着镜壳过去了。',
    fence: '路障顶在车头，得挂倒挡退回虚线。',
    bay: '街口到了。黄线前刹稳。',
    late: '车头探过黄线，停下挂倒挡。',
    retreat: '退回黄线前了。',
    barrier: '挡杆落了下来，车停在分道口。',
    kerb: '后轮擦上路缘石，可以退回虚线再打轮。',
    red: '斑马线前急停。行人走远了，水瓶还在滚。',
    skid: '车尾甩出去半米，停下来才稳住。',
    bend: '入弯太快，刹在导流线上了。',
    reverse: '挂倒挡，退回了虚线。',
    coast: '松油门，轮胎沿着车辙慢慢滚。',
    wait: '踩住刹车。红灯还亮着。',
    join: '支路的车让出了空当。',
    knock: '哐当！下车摸过四条胎，气还足。杯架上的茶洒了半杯。',
    crawl: '贴着坑沿蹭过去，底盘没磕着。',
    missed: '出口从车窗边溜了过去。掉头匝道开着，蓝牌子上多了条回线。',
    fan: '风口对准前窗。雾边退下去，留下一弯旧吸盘印。',
    warm: '热风从鞋面往上爬，方向盘也没那么凉了。',
    cloth: '擦出一块透亮的玻璃，布角湿了。',
    blade: '拨到间歇档。雨刷刮开两道扇面。',
    beam: '远光一闪，修路的反光片从黑地里跳了出来。',
    back: '回车道在半程的分隔带，跟着返程牌走。',
    turned: '绕过分隔带，远处又看见来时的路灯。',
    merge: '地上的虚线从车底退了出去，顺利并入车流。',
    dodge: '让开坑沿，后轮也过去了。',
    turn: '转向灯弹回来了。',
    pass: '穿过路口，斑马线落在后面。',
    straight: '路牌从头顶掠过，顺着主路往前。',
    stop: '热水壶烧开了第二遍。暖房的灯还亮着。',
  }
  const report = (c: Cab) => (Object.hasOwn(reports, c.report) ? reports[c.report] : '')
  function observe(s: State) {
    const j = s.journey || truck(s)
    const c = cab(j)
    const { step, brake, missed, mirror } = c
    const a = c.axle || axle()
    const r = route(s, j, c)
    if (a.bay) r.zone = r.target
    const w = deps.W.weather(s, s.t, r.zone)
    const rand = deps.WorldSeed.stream(
      s.seed,
      'journey.traffic',
      j.started,
      j.from,
      j.to,
      step,
      Number(turning(j, c)),
      Number(missed)
    )
    const n = checkpoints(j)
    const obstacle = deps.WorldSeed.stream(
      s.seed,
      'journey.works',
      j.started,
      j.from,
      j.to,
      Number(turning(j, c))
    )(2)
      ? 'hole'
      : 'cross'
    const kind = a.bay
      ? 'bay'
      : missed || step === n - 1 || (n >= 5 && step === 2)
        ? 'sign'
        : step === 0
          ? 'merge'
          : step === 1 || (n === 6 && step === 4)
            ? obstacle
            : obstacle === 'hole'
              ? 'cross'
              : 'hole'
    const night = !deps.W.daylight(s)
    const wet = w.storm || w.precip > 0 || w.sky === '小雪'
    const spray = wet && !c.blade
    const fog =
      !c.cloth &&
      c.demist <= s.t &&
      ((s.cabin?.water ?? 0) >= 9 || (w.temp < -9 && (step % 2 === 0 || w.storm)) || (wet && w.temp < 2 && !step))
    const unlit = kind === 'hole' && night && !c.beam && !brake
    const obscured = spray || fog || unlit
    const barrier = sides[rand(2)]
    const fenced = kind === 'merge' || (kind === 'hole' && rand(3) !== 0)
    const blocked = !obscured && fenced ? barrier : ''
    const traffic = [rand(3), rand(3)]
    const vehicle = mirrors[rand(mirrors.length)]
    const wide = !!j.freight && kind === 'sign'
    const passing =
      !a.bay && a.pulse < 2 && !brake && kind !== 'cross' && mirror && traffic[sides.indexOf(mirror)] === 0
        ? vehicle
        : ''
    const goal =
      c.back && !turning(j, c) ? '回车道' : step === n - 1 || !r.next ? deps.W.zones[r.target][0] : r.next
    const other = deps.W.zones
      .map(([name]) => name)
      .filter((name) => name !== goal && name !== deps.W.zones[r.target][0] && name !== deps.W.zones[r.zone][0])
    const signs =
      kind === 'sign' && !obscured ? [other.splice(rand(other.length), 1)[0], other[rand(other.length)]] : []
    if (signs.length) signs.splice(rand(3), 0, goal)
    const v = deps.Energy.status(s)
    assertRule(v)
    const cost = (units: number) => ({ units, text: units / 1000 + ' ' + v.unit, available: v.usable >= units })
    const gust = !a.bay && w.gust >= 12 && /桥|江|湾|岭/.test(r.road)
    const ice = w.storm && step > 0
    const red = kind === 'cross' && !brake
    const joining = kind === 'sign' && !brake && a.pulse < 4 && traffic[1] === 1
    const caution = ice || gust || red || joining
    const wind = gust ? (traffic[0] === 0 ? -1 : 1) : 0
    const heavy = deps.Garage.model(s) === 'long' || !!j.freight
    const swept = !a.bay && !brake && a.pulse < 2 && kind !== 'cross'
    return {
      ...r,
      gate,
      short: !j.freight && (j.km ?? Infinity) < 11 && !w.storm && !gust,
      a,
      heavy,
      wind,
      red,
      joining,
      traffic: traffic.map((n) => (swept && n === 0 ? vehicle : '')),
      bend: heavy || ice || gust ? 24 : 32,
      started: j.started,
      wide,
      c,
      kind,
      night,
      w,
      spray,
      fog,
      unlit,
      obscured,
      blocked,
      passing,
      signs,
      goal,
      gust,
      ice,
      caution,
      side: mirror === 'left' ? '左' : '右',
      reverse: turning(j, c),
      report: report(c),
      tipsy: deps.Metabolism.intoxicated(s),
      fan: cost(v.ev ? (v.heatpump ? 120 : 180) : 36),
      warm: cost(v.ev ? (v.heatpump ? 220 : 340) : 65),
      loop: cost(v.rate),
      available: v.available + ' ' + v.unit,
    }
  }
  function familiar(s: State, j: JourneyRecord) {
    const title = '抵达' + deps.W.zones[j.to][0]
    return s.trail.some(
      (r) =>
        r.kind === 'drive' &&
        r.from === j.from &&
        r.to === j.to &&
        r.end <= j.started &&
        s.history.some((e) => e.at === r.end && e.title === title && / · [0-9]+ 分钟$/.test(e.text))
    )
  }
  function steady(s: State) {
    const j = s.journey
    if (!j || j.bus || !j.cab || j.cab.back || j.cab.missed || !familiar(s, j)) return false
    const q = observe(s)
    if (
      q.a.bay ||
      q.obscured ||
      q.caution ||
      q.tipsy ||
      q.passing ||
      q.w.storm ||
      q.w.visibility < 2 ||
      q.a.angle ||
      q.a.drift ||
      q.a.v > 16
    )
      return false
    const lateral = Math.abs(q.a.x) >= (q.heavy ? 194 : 176)
    const side = q.a.x < 0 ? 'left' : 'right'
    if (q.kind === 'merge' && !lateral) return false
    if (lateral && q.blocked === side) return false
    if (q.kind === 'sign' && q.signs[lateral ? (side === 'left' ? 0 : 2) : 1] !== q.goal) return false
    return true
  }
  function pedal(q: ReturnType<typeof observe>, key: string) {
    const a = q.a
    const bite = q.ice ? 16 : q.heavy ? 24 : 28
    const v =
      key === 'gas'
        ? Math.min(48, a.v + (q.heavy ? 14 : 16))
        : key === 'coast'
          ? a.v > 16
            ? Math.max(16, a.v - 16)
            : 16
          : Math.max(0, a.v - bite)
    const rolling = key === 'brake' && !v ? a.v / bite : 1
    const stride = Math.min(gate - a.z, Math.round((a.v + v) * 16 * rolling))
    const grip = q.ice ? 0.26 : q.heavy ? 0.42 : 0.57
    let { x, drift } = a
    for (let n = 0; n < 4; n++) {
      const yaw = a.angle * (q.ice && v > 24 ? 72 : 90)
      drift += (yaw - drift) * grip
      x += ((drift + q.wind * Math.min(32, v)) * stride) / 4000
    }
    return {
      ...a,
      x: Math.round(x),
      v,
      z: a.z + stride,
      drift: v ? Math.round(drift) : 0,
      pulse: Math.min(8, a.pulse + 1),
    }
  }
  const bill = (fraction: number, min: number) => Math.floor((fraction * min) / 3)
  function coastTo<A extends Actions>(
    s: State,
    j: Drive,
    c: Cab,
    min: number,
    mark: number,
    api: A,
    leg: Leg<A>
  ) {
    const a = c.axle
    assertRule(a)
    const due = bill(mark, min)
    const elapsed = due - a.paid
    if (elapsed > 0) {
      const km = j.freight ? 0 : j.km ? mileage(j, c, due) - mileage(j, c, a.paid) : undefined
      leg(s, elapsed, api, km)
      if (s.mode === 'end') return
      if (!j.freight) j.left -= elapsed
      a.paid = due
    }
    a.mark = mark
  }
  function parked(s: State) {
    const c = s.journey?.cab || s.bench?.cab
    if (!c?.axle || c.done) return
    Object.assign(c.axle, { v: 0, angle: 0, drift: 0 })
    c.mirror = ''
  }
  function steer<A extends Actions>(s: State, a: string, api: A, leg: Leg<A>, minutes = 0) {
    const j = s.journey || truck(s)
    const c = (j.cab ??= cab(j))
    const note = (s: State, title: string, message: string) => api.note(s, title, message)
    const q = observe(s)
    const h = (c.axle ??= axle())
    c.series = 2
    if (a === 'back') {
      assertRule(!j.freight && canReturn(j), j.freight ? '车上有货，要按运单交车。' : '已经过了回车道。')
      c.back = true
      c.report = 'back'
      if (turning(j, c)) Object.assign(c, clear(), { report: 'turned', axle: axle() })
      j.left = left(j, c) - h.paid
      return
    }
    if (a === 'lmirror' || a === 'rmirror') {
      c.mirror = a === 'lmirror' ? 'left' : 'right'
      c.report = ''
      return
    }
    if (a === 'blade') {
      assertRule(!c.blade, '雨刷已经在间歇档。')
      c.blade = true
      c.report = 'blade'
      return
    }
    if (a === 'cloth') {
      assertRule(q.fog, '前窗内侧还透亮。')
      c.cloth = true
      if (s.cabin) deps.Moisture.wipe(s.cabin, 12)
      c.report = 'cloth'
      return
    }
    if (a === 'demist' || a === 'warm') {
      const fan = a === 'demist'
      const power = fan ? q.fan : q.warm
      assertRule(c[a] <= s.t, '风口还吹着热气。')
      deps.Energy.auxiliary(s, power.units, api)
      c[a] = s.t + (fan ? 20 : 15) * 60
      const cabin = deps.Moisture.ensure(s, deps.W)
      if (fan) {
        cabin.glass = Math.min(69, cabin.glass + 9)
        deps.Moisture.wipe(cabin, 35)
      } else cabin.temp = Math.min(69, cabin.temp + 8)
      c.report = fan ? 'fan' : 'warm'
      note(s, fan ? '前窗除雾' : '脚边暖风', '用掉 ' + power.text + '。')
      return
    }
    if (a === 'beam') {
      assertRule(q.unlit && !q.fog && !q.spray, '会车时用近光。')
      c.beam = true
      c.report = 'beam'
      return
    }
    if (a === 'reverse') {
      assertRule(h.z && !h.v, '车停稳再挂倒挡。')
      assertRule(!h.bay || h.z > 1720, '已经退到街口了。')
      Object.assign(h, { z: h.bay ? 1720 : 0, v: 0, x: 0, angle: 0, drift: 0, pulse: h.bay ? 1 : 0 })
      Object.assign(c, { brake: false, mirror: '', report: h.bay ? 'retreat' : 'reverse' })
      leg(s, 1, api, 0)
      return
    }
    if (Object.hasOwn(steerBy, a)) {
      h.angle = steerBy[a]
      c.report = ''
      return
    }
    const brake = a === 'brake'
    assertRule(brake || a === 'gas' || a === 'coast', '手还在方向盘上。')
    if (!brake) {
      assertRule(!q.fog, '前窗内侧白了，得先擦开或吹散雾气。')
      assertRule(!q.spray, '雨点和雪粒糊在外侧，拨一下雨刷。')
      assertRule(!q.unlit, '近光照不到坑沿。先闪一下远光或减速。')
    }
    assertRule(!brake || !c.brake || h.v, '已经停稳了。')
    assertRule(!brake || !q.red || h.v || h.z >= 1540, '还没到停止线。')
    const next = pedal(q, a)
    const side = next.x < 0 ? 'left' : 'right'
    const changing =
      (!brake && Math.abs(h.x) < 75 && next.x * h.angle > 0) ||
      (Math.abs(next.x) > 90 && (next.x * h.x < 0 || Math.abs(next.x) > Math.abs(h.x)))
    if (q.kind !== 'cross' && changing && c.mirror !== side && !brake)
      assertRule(false, (side === 'left' ? '左' : '右') + '边是盲区，先看那边的后视镜。')
    const min = j.freight ? minutes : duration(j, c)
    if (h.bay) {
      assertRule(h.z < gate - 1, '车头过线，挂倒挡往回退。')
      if (next.z >= gate - 1 || Math.abs(next.x) > 118) {
        Object.assign(h, {
          z: gate - 1,
          x: next.x > 0 ? Math.min(118, next.x) : Math.max(-118, next.x),
          v: 0,
          drift: 0,
          angle: 0,
        })
        Object.assign(c, { brake: true, report: 'late' })
        leg(s, 2, api, 0)
        if (s.mode !== 'end') note(s, '街口急停 · 2 分钟', reports.late)
        return
      }
      if (!brake || next.v || next.z < 2260 || q.obscured) {
        Object.assign(h, next)
        c.report = brake ? 'slow' : ''
        c.brake = brake
        return
      }
      coastTo(s, j, c, min, 3, api, leg)
      if (s.mode === 'end') return
      if (!j.freight) return c.back ? 'back' : 'arrive'
      c.report = h.bay === 'ahead' ? 'straight' : 'turn'
      c.axle = axle()
      return 'passed'
    }
    const pass = next.z >= gate
    const panic = (why: keyof typeof reports) => {
      Object.assign(h, { v: 0, angle: 0, drift: 0, pulse: 8 })
      Object.assign(c, { brake: true, report: why, mirror: '' })
      leg(s, 3, api, 0)
      if (s.mode !== 'end') note(s, '急刹 · 3 分钟', reports[why])
    }
    if (
      (brake && changing && q.kind !== 'cross' && c.mirror !== side) ||
      (changing && q.traffic[Number(side === 'right')])
    )
      return panic('panic')
    if (Math.abs(next.x) > 440 || (q.kind === 'cross' && Math.abs(next.x) > 158)) return panic('kerb')
    if (q.red && next.z >= gate - 190) return panic('red')
    if ((q.ice || q.gust) && next.v > 32 && next.z > 1450) return panic('skid')
    const slowing = brake && next.v <= 16 && (!q.red || (next.z >= 1540 && !next.v))
    if (!pass) {
      if (slowing) {
        if (!q.caution && !q.passing && !c.brake) leg(s, 1, api, 0)
        if (s.mode === 'end') return
        c.brake = true
      }
      c.report = slowing
        ? q.red
          ? 'zebra'
          : q.passing
            ? 'yield'
            : q.joining
              ? 'join'
              : 'slow'
        : brake && q.red
          ? 'wait'
          : a === 'coast'
            ? 'coast'
            : ''
      coastTo(s, j, c, min, Math.max(h.mark, Math.floor((next.z * 3) / gate)), api, leg)
      if (s.mode !== 'end') Object.assign(h, next, { paid: h.paid, mark: h.mark })
      return
    }
    if (q.obscured) return panic('panic')
    const lateral = Math.abs(next.x) >= (q.heavy ? 194 : 176)
    if ((q.kind === 'merge' && !lateral) || (lateral && q.blocked === side)) return panic('fence')
    if (q.kind === 'sign' && lateral && (next.v > q.bend || q.joining)) return panic('bend')
    const lane = lateral ? (side === 'left' ? 0 : 2) : 1
    if (q.kind === 'sign' && q.signs[lane] !== q.goal) {
      if (brake && (c.missed || !q.loop.available)) {
        coastTo(s, j, c, min, 2, api, leg)
        if (s.mode === 'end') return
        Object.assign(h, { z: gate - 1, x: next.x, v: 0, drift: 0, pulse: next.pulse })
        Object.assign(c, { brake: true, report: 'barrier' })
        return
      }
      assertRule(!c.missed, '匝道尽头有挡杆。停稳退回虚线，再看回线牌。')
      assertRule(q.loop.available, '油电只够走原路。刹停，退回虚线。')
      deps.Energy.auxiliary(s, q.loop.units, api)
      Object.assign(c, clear(), {
        missed: true,
        report: 'missed',
        axle: { ...axle(), mark: h.mark, paid: h.paid },
      })
      leg(s, 5, api, 1)
      if (s.mode !== 'end') note(s, '错过路口', '绕行 1 公里，耽搁 5 分钟，用掉 ' + q.loop.text + '。')
      return
    }
    if (q.kind === 'sign' && c.step === checkpoints(j) - 1) {
      coastTo(s, j, c, min, 2, api, leg)
      if (s.mode === 'end') return
      c.report = 'bay'
      Object.assign(h, {
        bay: ['left', 'ahead', 'right'][lane],
        z: 1760,
        x: 0,
        v: Math.min(24, next.v),
        angle: 0,
        drift: 0,
        pulse: 1,
      })
      c.brake = false
      c.mirror = ''
      return
    }
    const report =
      q.kind === 'merge'
        ? 'merge'
        : q.kind === 'hole'
          ? lateral
            ? 'dodge'
            : next.v <= 18
              ? 'crawl'
              : 'knock'
          : q.kind === 'sign'
            ? lateral
              ? 'turn'
              : 'straight'
            : 'pass'
    if (report === 'knock' || report === 'crawl') {
      const slow = report === 'crawl'
      leg(s, slow ? 1 : 6, api, 0)
      if (s.mode === 'end') return
      note(s, slow ? '低速过坑 · 1 分钟' : '停车看胎 · 6 分钟', reports[report])
    }
    coastTo(s, j, c, min, 3, api, leg)
    if (s.mode === 'end') return
    if (j.freight) {
      c.report = report
      c.axle = axle()
      return 'passed'
    }
    c.step++
    if (c.step === checkpoints(j)) return c.back ? 'back' : 'arrive'
    Object.assign(c, clear(), {
      report: c.back && c.step === middle(j) ? 'turned' : report,
      axle: axle(Math.min(next.v, 16)),
    })
    j.left = left(j, c)
  }
  const int = (n: number, min: number, max: number) => Number.isSafeInteger(n) && n >= min && n <= max
  function validPanel(s: State, c: Cab | undefined, template: Cab, min: number) {
    if (!c || typeof c !== 'object') return false
    if (!Object.hasOwn(c, 'axle')) {
      delete template.axle
      delete template.series
    } else {
      const a = c.axle
      if (
        c.series !== 2 ||
        !a ||
        Array.isArray(a) ||
        Object.keys(a).length !== Object.keys(axle()).length ||
        !int(a.z, 0, gate - 1) ||
        !int(a.x, -440, 440) ||
        !int(a.v, 0, 48) ||
        !int(a.angle, -2, 2) ||
        !int(a.drift, -180, 180) ||
        !int(a.pulse, 0, 8) ||
        !int(a.mark, 0, 2) ||
        !int(a.paid, 0, 1439) ||
        a.paid !== bill(a.mark, min) ||
        !['', 'left', 'ahead', 'right'].includes(a.bay) ||
        (a.bay && (a.mark !== 2 || a.z < 1720 || Math.abs(a.x) > 118 || c.done)) ||
        (a.z && !a.pulse) ||
        (a.z === 0 && (a.v > 16 || a.x || a.drift)) ||
        (!a.v && a.drift) ||
        a.mark < Math.floor((a.z * 3) / gate) ||
        (c.done && (a.z || a.mark || a.v || a.angle || a.drift || a.pulse || a.x))
      )
        return false
    }
    return (
      !!c &&
      !Array.isArray(c) &&
      Object.keys(c).length === Object.keys(template).length &&
      (Object.keys(template) as (keyof Cab)[]).every((k) => typeof template[k] === typeof c[k]) &&
      (!c.report || Object.hasOwn(reports, c.report)) &&
      (!c.mirror || sides.includes(c.mirror)) &&
      int(c.demist, 0, s.t + 1200) &&
      int(c.warm, 0, s.t + 900)
    )
  }
  function validFreight(s: State, minutes: number) {
    if (!s.bench?.cab || !s.job?.route) return false
    const { cab: c, started } = s.bench
    return (
      !!s.job.attendance &&
      validPanel(s, c, { ...panel(), step: 0, done: false }, minutes) &&
      (s.mode === 'end' ||
        (c.step === freightStep(s) &&
          (!c.axle?.bay || c.step === checkpoints(s.job.route) - 1) &&
          (!c.missed || c.step === checkpoints(s.job.route) - 1) &&
          c.done === (!minutes || (c.step ? ['turn', 'straight'].includes(c.report) : c.report === 'merge')) &&
          s.t >= started + (c.done ? minutes : c.axle?.paid || 0) * 60))
    )
  }
  function valid(s: State, j: JourneyRecord) {
    const c = j.cab
    if (c === undefined) return j.bus || s.mode === 'end' || s.t >= j.started + j.first * 60
    return (
      !j.bus &&
      validPanel(s, c, create(j, 0), c && duration(j, c)) &&
      int(c.step, 0, checkpoints(j) - 1) &&
      c.span !== undefined &&
      int(c.span, 1, 1439) &&
      (!j.km || outbound(j) - c.span === 0 || outbound(j) - c.span === 1) &&
      (!c.axle?.bay || c.step === checkpoints(j) - 1) &&
      (!c.missed || c.step === checkpoints(j) - 1 || (c.step === 2 && checkpoints(j) >= 5)) &&
      j.left === left(j, c) - (c.axle?.paid || 0) &&
      (s.mode === 'end' || s.t >= j.started + (j.first + exits(j, c) - j.left) * 60)
    )
  }
  return Object.freeze({
    start,
    parked,
    observe,
    report,
    steer,
    steady,
    valid,
    position,
    remaining,
    canReturn,
    active,
    freight,
    validFreight,
  })
}
export type DrivingApi = ReturnType<typeof createDriving>
