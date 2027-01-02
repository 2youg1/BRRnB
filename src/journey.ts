import type { WorldCommand } from './commands'
import { reachableFlask } from './luggage.ts'
import { clock, D, when } from './calendar.ts'
import { assertRule as assert } from './rejection.ts'
import type { DrivingApi, DrivingState, RoadWorld, TravelMap, RoadWeather, Cab } from './driving'
import type { SeedApi } from './state'
import type { MeteredRoute, EnergyApi, TravelActions } from './energy'

type ActionKey = string | number | null | undefined
type State = DrivingState
export type JourneyActions = TravelActions & {
  temperature(s: State): number
  eat(s: State, title: string): void
  pleasant(s: State): void
  timed(s: State, key: 'travelMinutes', min: number): void
  index(a: ActionKey): number
  advance(s: State, min: number): void
}
type Actions = JourneyActions
type Ui = {
  row(this: void, key: string, title: string, detail?: string, cost?: string, icon?: string): string
  note(this: void, text: string): string
  line(this: void, title: string, text: string): string
  primary(this: void, key: string, label: string): string
  fee(this: void, n: number): string
}
type CurbUi = Ui & {
  destination?: (zone: number) => string
  act(this: void, cmd: string, body: string, cls?: string, attrs?: string): string
}
type Point = readonly number[]
type Segment = { from: number; to: number; started: number; route?: { bridge?: boolean } }
type Scout = { high: boolean; text: string }
type Cockpit = ReturnType<DrivingApi['observe']>
type Motion = { key: ActionKey; moved: boolean | undefined; passed: boolean | '' | undefined; prior: Cockpit }
type Cut = {
  road?: Segment
  back?: boolean
  arrivalTurn?: string
  unload?: State['job']
  was?: number
  motion?: Motion
  depart?: boolean
  points?: Point[]
}
type Surface = import('./work-state').WorkRoad
export type RoadViews = {
  AtlasArt: { places: readonly Point[]; link(from: number, to: number): Point[] }
  Atlas: {
    itinerary(s: State, from: number, to: number): number[]
    route(s: State, from: number, to: number): Point[]
  }
  RoadArt: {
    film(
      s: State,
      scene: Cut & {
        from: number
        to: number
        stage: string
        stops: number[]
        points: Point[]
        high: boolean
        weather: RoadWeather
        wasWeather: RoadWeather
        condition: string
        part: number
        bus: boolean
        bridge?: boolean
        started: number
        cockpit?: Cockpit | false
      }
    ): string
  }
  TransitRoom: { view(s: State): readonly [string, string] }
  Cockpit: { logbook(s: State, film: string, text: string, pause?: boolean): string }
  Curb: {
    view(
      s: State,
      ui: CurbUi,
      art: { film: string; weather: RoadWeather },
      ledger: string,
      parking: Scout
    ): string
  }
}
type Dependencies = {
  Driving: DrivingApi
  WorldSeed: Pick<SeedApi, 'stream'>
  W: RoadWorld & {
    shelter(s: State, heat: boolean, wait: number): { text: string }
    road(s: State, from: number, to: number, loaded?: boolean): Surface & Partial<MeteredRoute>
    issues(s: State): { type: string; cmd?: string; title: string }[]
  }
  Energy: Pick<EnergyApi, 'burn'>
  Forecourt: { trip(s: State, key: 'travel', to: number, route: MeteredRoute, api: Actions): void }
  CabinAir: { driveIssue(s: State): string }
  Frost: {
    impaired(s: State): boolean
    summary(s: State): string
    banner(s: State, ui: Pick<Ui, 'note' | 'row'>): string
    alert(s: State): string
    sensation(s: State, api: { weather(): RoadWeather }): number
  }
  Garage: { drive(s: State, min: number, km?: number): void; model(s: State): string }
  Benefits: { eligible(s: State): boolean; denied: string }
  LocalHeat: { patchIssue(s: State): string }
  Workload: { injure(s: State): void }
  Metabolism: { intoxicated(s: State): boolean; sip(s: State, n: number): void }
  Hydration: { gate(s: State, n: number): unknown }
  Repose: { standby(s: State, plan: { text: string }, api: Actions): void }
  Transit: {
    start(s: State, to: number, route: Surface, api: Actions): void
    valid(s: State): boolean
    cut(old: State, s: State): { road: Segment; stops: number[]; bridge: boolean; back: boolean; was: number }
  }
  Exposure: { act(s: State, cmd: string, a: string, b: null, api: Actions): void }
  Parking: { arrive(s: State, from: number, api: Actions): void; scout(s: State, z: number, at?: number): Scout }
  Bench: { worked(s: State): number }
  network(storm: boolean): TravelMap
  Admission: { breakPlan(s: State): { where: string; fee: number } }
  Dispatch: { clue(s: State, z: number): string }
  screens: RoadViews
  escape(text: string): string
}
function journey(s: State) {
  assert(s.journey, '已经到站了。')
  return s.journey
}
function atWork(s: State) {
  assert(s.bench && s.job)
  return { bench: s.bench, job: s.job }
}

export function createJourney(deps: Dependencies) {
  function leg(s: State, min: number, api: Actions, km?: number) {
    s.transit = true
    s.labor = journey(s).bus ? 'inside' : 'drive'
    const start = s.t
    api.timed(s, 'travelMinutes', min)
    const elapsed = (s.t - start) / 60
    deps.Garage.drive(s, elapsed, km === undefined ? undefined : Math.floor((2 * km * elapsed) / min) / 2)
    delete s.labor
    delete s.transit
  }
  const stalled = (s: State) => !journey(s).bus && deps.Frost.impaired(s)
  const relief = (s: State) =>
    stalled(s) && journey(s).stopped && !deps.Benefits.eligible(s) && s.t >= (s.reliefAt ?? -7 * D) + 7 * D
  const canPack = (s: State) => !deps.LocalHeat.patchIssue(s)
  const impacts = {
    door: '转弯慢了半拍，车尾擦上护栏。尾门撞歪了，锁扣合上又弹开。',
    injury: '车轮撞上路缘，方向盘猛地一扭。手腕扭伤了，直起腰也疼。',
  }
  function drivingRisk(s: State, to: number) {
    if (!deps.Metabolism.intoxicated(s)) return ''
    const draw = deps.WorldSeed.stream(s.seed, 'journey.alcohol', s.t, s.loc, to)
    const dose = s.metabolism?.dose ?? 0
    if (draw(100) < 10) return 'dui'
    if (draw(10000) < Math.min(6000, (dose - 55) * 120)) return 'crash'
    if (draw(10000) < Math.min(8000, (dose - 20) * 125)) return s.door < 4 && draw(2) === 0 ? 'door' : 'injury'
    return ''
  }
  function incident(s: State, result: ReturnType<typeof drivingRisk>, api: Actions) {
    if (!result || s.mode !== 'city') return
    if (result === 'dui' || result === 'crash') {
      const stopped = result === 'dui'
      s.ending = result
      s.failure = stopped
        ? '交警示意靠边。吹气检查查出了酒驾，车钥匙和驾驶证一起留在了岗亭。'
        : '酒后开车，没能及时踩住刹车。严重交通事故后，享平再也没能回到车上。'
      s.mode = 'end'
      delete s.journey
      api.note(s, stopped ? '酒驾查处' : '交通事故', s.failure)
      return
    }
    if (result === 'door') s.door = 4
    else deps.Workload.injure(s)
    journey(s).impact = result
    api.note(s, '酒后撞车', impacts[result])
  }
  function pullOver(s: State, api: Actions, heat: boolean, wait = 30) {
    s.transit = true
    deps.Driving.parked(s)
    deps.Repose.standby(s, deps.W.shelter(s, heat, wait), api)
    delete s.transit
    api.note(s, '靠边停车', deps.Frost.summary(s))
  }
  function act(s: State, cmd: string, a: ActionKey, api: Actions) {
    if (cmd === 'travel') {
      const to = api.index(a)
      assert(
        !s.journey && !s.bench && !s.shift && !s.loaded && deps.W.zones[to] && to !== s.loc,
        '还有一段路要走。'
      )
      const ticket = s.forecourtShift
      const route = ticket?.route || deps.W.road(s, s.loc, to)
      if (('walk' in route && route.walk) || ('bus' in route && route.bus))
        return deps.Transit.start(s, to, route, api)
      const unfit = deps.CabinAir.driveIssue(s)
      assert(!unfit, unfit)
      assert(metered(route))
      if (!ticket && route.energy?.add) return deps.Forecourt.trip(s, 'travel', to, route, api)
      const wait = route.energy?.delay || 0
      const first = wait + Math.ceil((route.min - wait) / 2)
      deps.Energy.burn(s, route, api)
      s.inside = null
      s.journey = {
        from: s.loc,
        to,
        first,
        bus: false,
        wait,
        km: route.km,
        started: ticket?.at ?? s.t,
        left: route.min - first,
        bridge: !!route.bridge,
        via: route.via + (route.notice ? ' · ' + route.notice : ''),
      }
      const risk = drivingRisk(s, to)
      deps.Driving.start(s.journey)
      leg(s, ticket ? 1 : wait + 1, api, 0.5)
      incident(s, risk, api)
      return
    }
    const j = s.journey
    assert(j, '已经到站了。')
    if (cmd === 'care') {
      assert(
        typeof a === 'string' &&
          ['shelter', 'clinic', 'warm', 'water', 'bread', 'meal', 'rest', 'sip'].includes(a),
        '前面的服务区没有卖。'
      )
      if (a === 'shelter') assert(deps.Benefits.eligible(s), deps.Benefits.denied)
      if (a === 'warm') assert(j.stopped && !j.lobby, '临时借座已到时。')
      s.transit = true
      deps.Exposure.act(s, cmd, a, null, api)
      deps.Driving.parked(s)
      if (a === 'warm') j.lobby = true
      delete s.transit
      return
    }
    assert(cmd === 'drive', '还在路上。')
    if (a === 'park' || a === 'heat') {
      assert(stalled(s), '不必在路肩久停。')
      return pullOver(s, api, a === 'heat')
    }
    if (a === 'stop') {
      assert(!j.stopped)
      j.stopped = true
      deps.Driving.parked(s)
      if (j.cab) Object.assign(j.cab, { mirror: '', report: 'stop', cloth: false })
      s.transit = true
      s.warming = true
      api.advance(s, 30)
      delete s.transit
      delete s.warming
      if (s.mode === 'end') return
      if (!deps.Hydration.gate(s, 250)) deps.Metabolism.sip(s, 250)
      api.note(s, '路旁暖房', '热水壶烧开了第二遍。')
      return
    }
    const help = a === 'relief'
    if (help) {
      assert(relief(s), '这班车没等到换班司机。')
      s.reliefAt = s.t
      pullOver(s, api, false)
      if (s.mode === 'end') return
      api.note(s, '换班司机', '她调了一下后视镜。只顺路送到前面那个路口。')
    } else assert(!stalled(s), '手指扣不住方向盘。')
    let back
    if (j.bus) {
      assert(a === 'back' || a === 'on', '还在路上。')
      back = a === 'back'
      if (back) api.pay(s, '返程车票', Math.ceil(deps.W.road(s, j.to, j.from).fee / 2))
      leg(s, back ? j.first - (j.wait || 0) : j.left, api, j.km ? j.km / 2 : undefined)
    } else if (help) {
      back = !!j.cab?.back
      leg(s, j.left, api, deps.Driving.remaining(j))
    } else {
      assert(typeof a === 'string', '手还在方向盘上。')
      let outcome
      if (a === 'steady') {
        assert(deps.Driving.steady(s), '先看清路况，选好车道再缓行。')
        const step = j.cab?.step
        for (let i = 0; i < 8 && s.mode === 'city'; i++) {
          outcome = deps.Driving.steer(s, 'coast', api, leg)
          if (outcome || s.mode !== 'city' || j.cab?.step !== step || stalled(s) || !deps.Driving.steady(s)) break
        }
      } else outcome = deps.Driving.steer(s, a, api, leg)
      if (!outcome) return
      back = outcome === 'back'
    }
    if (s.mode === 'end') return
    delete s.journey
    s.loc = back ? j.from : j.to
    deps.Parking.arrive(s, j.from, api)
    api.note(
      s,
      (back ? '折返' : '抵达') + deps.W.zones[s.loc][0],
      j.via + ' · ' + Math.round((s.t - j.started) / 60) + ' 分钟'
    )
  }
  function valid(s: State) {
    if (s.reliefAt !== undefined && (!Number.isSafeInteger(s.reliefAt) || s.reliefAt < 0 || s.reliefAt > s.t))
      return false
    const j = s.journey
    if (!j) return true
    if (j.ticket !== undefined)
      return (
        j.ticket === 1 &&
        typeof s.transitShift === 'object' &&
        s.transitShift !== null &&
        'kind' in s.transitShift &&
        s.transitShift.kind === 'bus' &&
        deps.Transit.valid(s)
      )
    if (
      (j.impact !== undefined && (j.bus || typeof j.impact !== 'string' || !Object.hasOwn(impacts, j.impact))) ||
      (j.stopped !== undefined && j.stopped !== true) ||
      (j.lobby !== undefined && (!j.stopped || j.lobby !== true))
    )
      return false
    return (
      !s.loaded &&
      !s.shift &&
      !s.bench &&
      !s.inside &&
      j.from === s.loc &&
      Number.isSafeInteger(j.to) &&
      !!deps.W.zones[j.to] &&
      j.to !== j.from &&
      j.bus === (deps.Garage.model(s) === 'none') &&
      typeof j.bridge === 'boolean' &&
      typeof j.via === 'string' &&
      j.via.length < 160 &&
      (j.km === undefined ||
        (Number.isSafeInteger(j.km) &&
          j.km > 0 &&
          j.km < 300 &&
          j.wait !== undefined &&
          Number.isSafeInteger(j.wait) &&
          j.wait >= 0 &&
          j.wait < j.first)) &&
      [j.first, j.left].every((n) => Number.isSafeInteger(n) && n > 0 && n < 1440) &&
      Number.isInteger(j.started) &&
      j.started >= 0 &&
      j.started < s.t &&
      deps.Driving.valid(s, j)
    )
  }
  const place = (z: number) => deps.W.zones[z][0]
  const cuts = new WeakMap<State, Cut>()
  const drive = (s: State) => s.bench?.job.kind === 'drive'
  const progress = (s: State) => deps.Bench.worked(s) / atWork(s).bench.duration
  function action(old: State, c: Cab | undefined, key: ActionKey) {
    const prior = deps.Driving.observe(old)
    const moved = !!c && (prior.c.step !== c.step || c.done)
    return { key, moved, passed: prior.passing && c?.brake, prior }
  }
  function prepare(old: State, s: State, [cmd, value]: WorldCommand) {
    const a = typeof value === 'number' || typeof value === 'string' ? value : undefined
    if (s.mode !== 'city') return
    const prev = cuts.get(old)
    if (old.journey && !s.journey) {
      const j = old.journey
      if (j.ticket) {
        const leg = deps.Transit.cut(old, s)
        const points = [deps.screens.AtlasArt.places[leg.stops[0]]]
        for (let i = 1; i < leg.stops.length; i++)
          points.push(...deps.screens.AtlasArt.link(leg.stops[i - 1], leg.stops[i]).slice(1))
        cuts.set(s, { ...leg, points })
        return
      }
      const turn = j.cab?.axle?.bay || a
      cuts.set(s, {
        road: j,
        arrivalTurn: j.bus
          ? ''
          : turn === 'left'
            ? '左转'
            : turn === 'right'
              ? '右转'
              : turn === 'ahead'
                ? '直行'
                : '',
        back: s.loc === j.from,
        was: j.bus ? (j.first - (j.wait || 0)) / (j.first + j.left - (j.wait || 0)) : deps.Driving.position(j),
      })
    } else if (old.dockShift?.trip && a === 'close' && s.loc !== old.loc && !s.loaded) {
      cuts.set(s, {
        road: { ...atJob(old), started: old.dockShift.start },
        unload: old.job,
        was: 1,
      })
    } else if (old.journey && s.journey && !journey(s).bus) {
      const motion = action(old, s.journey.cab, cmd === 'drive' ? a : '')
      cuts.set(s, { was: deps.Driving.position(old.journey), motion })
    } else if (drive(old) && s.loc !== old.loc && !s.loaded) {
      cuts.set(s, {
        road: prev?.road || { ...atWork(old).job, started: atWork(old).bench.started },
        unload: old.job,
        was: progress(old),
      })
    } else if (drive(s)) {
      const road = prev?.road || {
        ...atWork(s).job,
        started: atWork(s).job.attendance?.start ?? old.bench?.started ?? old.t,
      }
      const motion = cmd === 'drive' && deps.Driving.active(old) ? action(old, s.bench?.cab, a) : undefined
      cuts.set(s, { road, depart: cmd === 'deliver', was: old.bench ? progress(old) : 0, motion })
    } else if ((cmd === 'travel' || old.forecourtShift) && s.journey) cuts.set(s, { depart: true, was: 0 })
  }
  function scene(s: State, road: Segment, part: number, stage: string, high = false, cockpit?: Cockpit | false) {
    const cut = cuts.get(s) || {}
    const { from, to, started } = road
    const start = { ...s, t: started }
    const freight = s.loaded || !!cut.unload
    const network = deps.network(deps.W.forecast(start).storm)
    const r = road.route || network[from][to]
    const stops = deps.screens.Atlas.itinerary(start, from, to)
    const points = deps.screens.Atlas.route(start, from, to)
    let sample = from,
      nearest = Infinity
    let elapsed = 0
    const total = network[from][to].km
    for (const [i, n] of stops.entries()) {
      if (i) elapsed += network[stops[i - 1]][n].km
      const distance = Math.abs(elapsed - total * part)
      if (distance < nearest) {
        sample = n
        nearest = distance
      }
    }
    const weather = (cockpit && cockpit.w) || deps.W.weather(s, s.t, sample)
    const wasWeather = deps.W.weather(start, started, from)
    const issue = deps.W.issues(start).find((e) =>
      freight
        ? ['detour', 'road', 'spill'].includes(e.type)
        : e.cmd === 'travel' || ['plow', 'tire'].includes(e.type)
    )
    const condition =
      issue?.title ||
      (weather.storm
        ? '冻雨路网'
        : weather.visibility < 2
          ? '视距短'
          : r.bridge && weather.gust >= 10
            ? '桥面阵风'
            : r.bridge
              ? '过江桥面'
              : weather.gust >= 14
                ? '阵风较强'
                : '')
    const film = deps.screens.RoadArt.film(s, {
      from,
      to,
      stage,
      stops,
      points,
      high,
      weather,
      wasWeather,
      condition,
      part,
      bus: deps.Garage.model(s) === 'none',
      bridge: r.bridge,
      started,
      was: part,
      cockpit,
      ...cut,
    })
    return { film, weather }
  }
  function loaded(s: State) {
    if (!s.loaded || !s.job?.count) return ''
    return scene(s, { ...s.job, started: s.t }, 0, 'load').film
  }
  function shoulder(s: State, { note, row }: Pick<Ui, 'note' | 'row'>) {
    const j = journey(s)
    const stuck = stalled(s)
    const warn = deps.Frost.banner(s, { note, row })
    let out = stuck ? note(deps.Frost.summary(s) + '手指扣不住方向盘，先别发车。') : ''
    out += warn
    if (!j.stopped) out += row('drive:stop', '服务区歇脚', '门廊短停一次 · 暖身接水', '30 分钟', 'cup')
    else if (!j.lobby && (stuck || deps.Frost.alert(s))) {
      const gate = deps.Admission.breakPlan(s)
      out += row('care:warm', '借座 · ' + gate.where, '最后一张休息条 · 35 分钟', '¥' + gate.fee, 'jacket')
    }
    if (!stuck) return out
    const plain = deps.W.shelter(s, false, 30).text
    out += row('drive:park', '靠边等一阵', plain, '30 分钟', 'truck')
    if (canPack(s))
      out += row(
        'drive:heat',
        '拆一片暖贴再等',
        deps.W.shelter(s, true, 30).text + ' · 随车还剩 ' + s.heat + ' 包',
        '30 分钟',
        'jacket'
      )
    if (s.meals > 0) out += row('care:meal', '拆随车便当', '还剩 ' + s.meals + ' 份', '15 分钟', 'food')
    if (s.items.food) out += row('care:bread', '吃红豆面包', '箱里最后一只', '15 分钟', 'food')
    if (relief(s))
      out += row(
        'drive:relief',
        '托换班司机顺路捎到站',
        '车内等候 · ' + plain + '。一周一次，不能折返。',
        30 + j.left + ' 分钟',
        'truck'
      )
    else if (j.stopped && !deps.Benefits.eligible(s) && s.reliefAt !== undefined)
      out += note('换班车队到 ' + when(s.reliefAt + 7 * D) + ' 再来。')
    return out
  }
  function roadFeel(s: State, weather: RoadWeather) {
    const bus = journey(s).bus
    const rider = { ...s, transit: true, labor: bus ? 'inside' : 'drive' }
    const cold = deps.Frost.sensation(rider, { weather: () => weather })
    if (deps.Frost.impaired(s)) return '手脚僵得不听使唤'
    if (cold >= 3) return '身上直打颤'
    if (cold >= 2) return '肩背阵阵发冷'
    if (cold) return '袖口透着凉意'
    if (!bus && (s.cabin?.temp ?? weather.temp) < 0) return '方向盘摸着冰凉'
    return '手脚还算暖和'
  }
  function view(s: State, { note, row, line, primary, fee }: Ui) {
    if (s.transitShift) return deps.screens.TransitRoom.view(s)[1]
    const j = journey(s)
    const arrival = s.t + j.left * 60
    const car = !j.bus
    const cockpit = car ? deps.Driving.observe(s) : undefined
    const target = j.cab?.back ? j.from : j.to
    const scout = deps.Parking.scout(s, target, arrival)
    const { film, weather } = scene(
      s,
      j,
      car ? deps.Driving.position(j) : (j.first - (j.wait || 0)) / (j.first + j.left - (j.wait || 0)),
      j.stopped && (!car || !j.cab || j.cab.report === 'stop') ? 'rest' : 'road',
      scout.high,
      cockpit
    )
    const warn = shoulder(s, { note, row })
    const pause = stalled(s) || cockpit?.tipsy
    const caution = cockpit?.tipsy
      ? '<div class="dc-warning">路牌叠了影，握着方向盘手在飘。喝过酒，先靠边。</div>' +
        (j.stopped ? row('care:rest', '把钥匙收起来', '服务区长凳 · 歇一阵', '45 分钟', 'bag') : '')
      : ''
    const hold = s.job?.from === target ? line('登记截止', clock(s.job.deadline)) : ''
    const clue = deps.Dispatch.clue(s, target)
    const route = j.cab?.back ? '折返' + place(j.from) : place(j.from) + ' → ' + place(j.to)
    const log =
      line(route, clock(s.t) + (car ? ' · 约 ' + clock(arrival) + ' 到' : '')) +
      (j.impact ? note(impacts[j.impact]) : '') +
      caution +
      (pause ? warn : '') +
      (car ? '' : film) +
      line(j.via, roadFeel(s, weather)) +
      (car ? note(scout.text) : '') +
      (clue ? note(clue) : '') +
      (pause ? '' : warn) +
      hold +
      (j.bus ? primary('drive:on', '继续　' + clock(arrival) + ' 到') : '') +
      (reachableFlask(s)?.sips && (s.thirst ?? 0) >= 35
        ? row('care:sip', '喝壶里的水', '还剩 ' + s.flask?.sips + ' 杯', '2 分钟', 'cup')
        : '') +
      (j.bus || (!stalled(s) && deps.Driving.canReturn(j))
        ? row(
            'drive:back',
            '折返' + place(j.from),
            j.bus ? j.first - (j.wait || 0) + ' 分钟' : '半程回车道 · 原路开回',
            j.bus ? fee(Math.ceil(deps.W.road(s, j.to, j.from).fee / 2)) : '已预扣',
            'back'
          )
        : '')
    return car ? deps.screens.Cockpit.logbook(s, film, log, pause) : log
  }
  function enRoute(s: State, cut: Cut | undefined) {
    if (!cut?.road || cut.unload) return ''
    const start = cut.road.started
    const entries = s.l.entries.filter(
      (r) =>
        r.at > start && r.at <= s.t && (['wage', 'deduction'].includes(r.kind) || r.id.startsWith('garage/part/'))
    )
    if (!entries.length) return ''
    const amount = entries.reduce((sum, e) => sum + e.amount, 0)
    const label = entries.length > 1 ? entries.length + ' 笔收支' : deps.escape(entries[0].label)
    const sign = amount < 0 ? '−' : amount > 0 ? '+' : ''
    const value = '¥' + (Math.abs(amount) / 100).toFixed(amount % 100 ? 2 : 0)
    return (
      '<button class="ra-ledger" data-go="nav:wallet"><span>' +
      clock(entries[0].at) +
      ' 途中 · ' +
      label +
      '</span><b>' +
      sign +
      value +
      ' ›</b></button>'
    )
  }
  function curb(s: State, ui: CurbUi) {
    const z = s.loc
    const cut = cuts.get(s)
    const parking = deps.Parking.scout(s, z)
    const art = scene(
      s,
      cut?.road || { from: z, to: z, started: s.t },
      cut?.back ? 0 : 1,
      cut?.unload ? 'unload' : 'arrive',
      parking.high
    )
    return deps.screens.Curb.view(s, ui, art, enRoute(s, cut), parking)
  }
  function freight(s: State) {
    if (!drive(s)) return ''
    const { bench: b, job: j } = atWork(s)
    const road = cuts.get(s)?.road || { ...j, started: j.attendance?.start ?? b.started }
    const route = j.route || deps.W.road({ ...s, t: road.started }, j.from, j.to, true)
    const arrival = s.t + (b.duration - deps.Bench.worked(s)) * 60
    const cockpit = deps.Driving.active(s) && deps.Driving.observe(s)
    const report = b.cab?.done ? deps.Driving.report(b.cab) : ''
    const r = deps.Parking.scout(s, j.to, arrival)
    const film = scene(s, road, progress(s), 'haul', r.high, cockpit).film
    if (cockpit) return film
    return (
      film +
      '<small class="route-caption">' +
      report +
      (b.step === 0 ? route.via + '　→　' + place(j.to) : r.text) +
      '</small>'
    )
  }
  return {
    motion: (s: State) => cuts.get(s)?.motion,
    valid,
    act,
    view,
    curb,
    freight,
    prepare,
    loaded,
    drivingRisk,
  }
}
export type JourneyApi = ReturnType<typeof createJourney>
function atJob(s: State) {
  assert(s.job)
  return s.job
}
function metered(route: Surface & { energy?: MeteredRoute['energy'] }): route is MeteredRoute & Surface {
  return !!route.energy
}
