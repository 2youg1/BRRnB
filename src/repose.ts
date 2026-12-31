import { wallEffect, mattressComfort } from './bedding.ts'
import type { EnergyApi } from './energy'
import type { WinterApi } from './winter'
import { H, D, end as winterEnd, minute, when, day, clock } from './calendar.ts'
import { assertRule } from './rejection.ts'
import { spread } from './handling.ts'
import { Thermal } from './thermal.ts'
import { Hydration, type HydrationState } from './hydration.ts'
import type { SeedApi, WorldState } from './state'
import type { Weather, Forecast } from './climate'
import type { PhysiologyState, SleepCycle, PhysiologyApi } from './physiology'
import type { FrostState, FrostApi } from './frost'
import type { LocalHeatState, LocalHeatApi } from './local-heat'
import type { ParkingTicket } from './parking-rules'
import type { HeaterPlan } from './retrofit'
export type Dream = { at: number; kind: string; minutes: number; reason: string }
type State = WorldState & {
  dream?: Dream
  frost?: FrostState
  hydration?: HydrationState
  physio?: PhysiologyState
  localHeat?: LocalHeatState
  packUntil?: number
  recline?: boolean
  sleepStart?: number
  sleepCycle?: SleepCycle
  lodging?: string
  freezing?: boolean
  bedComfort?: number
  airWake?: string
  parked?: boolean
  bunkUntil?: number
  sleepQuality?: number
  restored?: number
  transit?: boolean
  innShift?: { stage: string }
}
type Actions = Parameters<WinterApi['checkin']>[3] & {
  note(s: State, title: string, text: string): void
  pay(s: State, label: string, fee: number): void
  advance(s: State, minutes: number): void
}
type Room = {
  comfort: number
  quality: number
  morning: string
  reason: string
  supplement?: boolean
  delay?: number
  broken?: boolean
}
type Stay = ReturnType<WinterApi['quote']>
type Stop = { elapsed: number; reason: string; text?: string }
type Preview = {
  temperature(s: State): number
  weather(s: State, t?: number, z?: number): Weather
  assert: typeof assertRule
  note(): void
}
type Dependencies = {
  stream: SeedApi['stream']
  W: {
    weather: Preview['weather']
    forecast(s: State): Forecast
    daylight(s: State): boolean
    delayFor(s: State, cmd: string, kind: string): { delay: number } | null | undefined
    level(s: State, name: string): number
    seedAt: SeedApi['at']
  }
  Physiology: Pick<PhysiologyApi, 'fatigue' | 'record' | 'sleepDelay'>
  Frost: Pick<FrostApi, 'turn' | 'level' | 'canShelter'>
  LocalHeat: Pick<LocalHeatApi, 'advance' | 'effect' | 'open' | 'pain' | 'patchIssue'>
  Climate: { urban(z: number): number }
  Parking: {
    loading(s: State, z: number, t: number): { active: boolean }
    plan(s: State, kind: string, minutes: number): ParkingTicket
    enter(s: State, kind: string, api: Actions, minutes: number, ticket: ParkingTicket): void
    wake(
      s: State,
      kind: string,
      api: Actions,
      reason: string,
      blocked: boolean | undefined,
      ticket: ParkingTicket
    ): void
  }
  Camp: {
    effect(s: State, at: number): { noise: number; warmth: number } | null
    departure(s: State, begin: number, end: number): Stop | null
  }
  CabinAir: {
    copy(s: State): State
    advance(s: State, elapsed: number, api: Preview): void
    comfort(s: State, at: number): number
    warning(s: State, minutes: number): string
    fitness(s: State): number
  }
  Exposure: { integrate(s: State, api: Preview, elapsed: number): void }
  Moisture: {
    tick(s: State, api: Preview): void
    warmth(s: State): number
    coat(s: State): number
    humidity(c: NonNullable<State['cabin']>): number
  }
  Retrofit: {
    tick(s: State, api: Preview): void
    enter(s: State, kind: string, minutes: number): void
    finish(s: State): void
    plan(s: State, kind: string, minutes: number, demo?: boolean, q?: { late: number; wake: number }): HeaterPlan
  }
  Outfit: { effects(s: State): { pad: number } }
  Garage: { model(s: State): string }
  Conditioning: { warmth(s: State): number }
  Metabolism: { appetite(s: State): number }
  Palate: { level(s: State): number }
  Benefits: { reason(s: State): string; denied: string }
  Inn: {
    noise(s: State, at: number): { scale: number; hum: number; tag: string } | null
    ring(s: State): number | null
    ambient(s: State): Room
    knock(s: State, begin: number, end: number): Stop | null
    issue(s: State): string
  }
  Winter: {
    room(s: State, z: number, kind: string): Room
    current(s: State): { kind: string; until: number } | null
    quote(s: State, kind: string, minutes: number): Stay
    checkin(s: State, kind: string, estimate: number, api: Actions): void
  }
  Energy: Pick<EnergyApi, 'relocation' | 'reposition'>
}
const moveMinutes = 15
const presets = Object.freeze([90, 180, 360, 480, 540])
const types = ['park', 'heat', 'rough', 'stranded', 'lot', 'hotel', 'berth', 'quilt', 'refuge']
const reasons = [
  'insomnia',
  'noise',
  'relocate',
  'patrol',
  'alarm',
  'natural',
  'checkout',
  'winter',
  'cold',
  'air',
  'urge',
]
const clip = (n: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n))
const five = (n: number) => Math.round(n / 5) * 5
const inside = (kind: string) => ['hotel', 'berth', 'quilt', 'refuge'].includes(kind)
const regular = (kind: string) => (kind === 'quilt' ? 'berth' : kind)
const disturbed = ['noise', 'relocate', 'patrol', 'cold', 'air', 'urge']
const restless = (s: State) => s.dream && s.t - s.dream.at <= H && disturbed.includes(s.dream.reason)
export function createRepose(deps: Dependencies) {
  function cycles(s: State, wish: number) {
    const ends = []
    let minutes = 0
    for (let left = Math.round(wish / 90); minutes < 570; left--) {
      const low = left > 0 ? Math.max(80, wish - minutes - 100 * (left - 1)) : 80
      const high = left > 0 ? Math.min(100, wish - minutes - 80 * (left - 1)) : 100
      const roll = deps.W.seedAt(s.seed, s.t + ends.length, 'sleep.cycle')
      minutes += low + 5 * (roll % (1 + (high - low) / 5))
      ends.push(minutes)
    }
    return ends
  }
  function drive(s: State) {
    const f = deps.Physiology.fatigue(s)
    const awake = (s.t - s.lastRest) / H
    const gap = s.physio && s.physio.at >= 0 ? Math.max(0, (s.t - s.physio.at) / H) : 0
    const missing = gap > 1 ? Math.max(0, 100 - (100 - f.pressure) * Math.exp(-gap / 18.2) - f.pressure) : 0
    const sleepy = f.sleepy + missing
    const pressure = Math.max(f.pressure + missing, clip(awake / 23) * 49)
    const fatigue = 0.09 * f.fatigue
    const drowsy = clip(Math.max(sleepy, pressure - 24 - f.mask * 0.45) + fatigue + (restless(s) ? 5 : 0), 0, 103)
    const feel = drowsy < 18 ? '毫无睡意' : drowsy < 31 ? '有点困' : drowsy < 54 ? '犯困' : '眼皮直打架'
    const target = five(clip(255 + 3.7 * pressure + 1.2 * f.debt + 0.75 * f.phase, 300, 570))
    const count = Math.round(target / 90)
    const wish = clip(target, count * 80, count * 100)
    return { drowsy, feel, wish, fatigue: f.fatigue, insomnia: drowsy < 18 }
  }
  const bus = new Set([4, 10, 12, 16, 22])
  const loading = new Set([0, 1, 5, 6, 13, 17, 18])
  const onBunk = (s: State, kind: string) => spread(s.bed) && s.campShift?.rest !== 'seat' && !inside(kind)
  const support = (s: State, kind: string) => (onBunk(s, kind) ? mattressComfort(s.linen) : undefined)
  function sound(s: State, kind: string, at: number, reduction: number) {
    const h = (at % D) / H
    const day = h >= 6 && h < 19
    const peak = (h >= 7 && h < 9) || (h >= 16.5 && h < 19)
    const hour = day ? 1 : h < 22 && h >= 19 ? 0.32 : 0.025
    const traffic = deps.Climate.urban(s.loc)
    const rush = bus.has(s.loc)
    const freight = loading.has(s.loc)
    const shift =
      deps.Parking.loading(s, s.loc, at).active || (freight && ((h >= 4 && h < 8) || (h >= 14 && h < 16)))
    const ramp = rush && (day || (h >= 5 && h < 6) || (h >= 19 && h < 23))
    const calm = s.loc === 21 || s.loc === 7
    const cover = inside(kind) ? (kind === 'hotel' ? 0.17 : 0.36) : s.retrofit?.installed?.seal ? 0.79 : 1
    const suite = kind === 'hotel' ? deps.Inn.noise(s, at) : null
    const level =
      clip(
        ((0.13 + 0.46 * traffic + (peak ? 0.25 : 0)) * hour +
          (ramp ? 0.32 : 0) +
          (shift ? 0.66 : freight ? 0.055 : 0)) *
          (calm ? 0.42 : 1) *
          (suite?.scale ?? cover) *
          (deps.Camp.effect(s, at)?.noise ?? 1) +
          (suite?.hum ?? 0)
      ) *
      (1 - reduction)
    return {
      level,
      day,
      tag: suite
        ? suite.tag
        : shift
          ? '叉车换班'
          : ramp
            ? '站台车流'
            : level > 0.48
              ? '临街车声'
              : calm
                ? '坡下安静'
                : level > 0.19
                  ? '偶有车声'
                  : '四周安静',
    }
  }
  const here = (s: State, kind = 'park') => sound(s, kind, s.t, 0).tag
  const preheat = 15
  const quarter = H / 4
  const nextStep = (at: number, end: number, start = Infinity, warm = Infinity) =>
    Math.min(
      end,
      (Math.floor(at / quarter) + 1) * quarter,
      at < start ? start : Infinity,
      at < warm ? warm : Infinity
    )
  const previewAPI: Preview = {
    temperature: (s) => deps.W.weather(s).temp,
    weather: (...args) => deps.W.weather(...args),
    assert: assertRule,
    note() {},
  }
  function preview(s: State) {
    const v = deps.CabinAir.copy(s)
    if (s.physio) v.physio = { ...s.physio }
    if (s.frost) v.frost = { ...s.frost }
    if (s.localHeat) v.localHeat = structuredClone(s.localHeat)
    v.history = []
    v.inside = null
    v.failure = ''
    deps.Frost.turn(v)
    return v
  }
  function sample(v: State, to: number) {
    const elapsed = to - v.t
    v.t = to
    deps.CabinAir.advance(v, elapsed, previewAPI)
    if (!v.failure) deps.Exposure.integrate(v, previewAPI, elapsed)
    deps.LocalHeat.advance(v, elapsed, previewAPI)
    if (!v.failure && !(v.t % H)) {
      deps.Moisture.tick(v, previewAPI)
      deps.Retrofit.tick(v, previewAPI)
    }
  }
  function environment(
    s: State,
    cover: ParkingTicket,
    lining: ReturnType<typeof Thermal.plan>,
    room: Room | null,
    at: number
  ) {
    const w = deps.W.weather(s, at)
    const local = deps.LocalHeat.effect(s, at).bonus
    if (room) return { comfort: room.comfort + local, outside: w.temp, cold: false, local }
    const shell =
      deps.Outfit.effects(s).pad +
      deps.Moisture.warmth(s) +
      (deps.Garage.model(s) === 'insulated' ? 5 : deps.Garage.model(s) === 'long' ? -2 : 0)
    const drafts =
      Math.round(Math.max(0, -w.temp - 23) * 0.31) + (deps.Garage.model(s) === 'long' && w.temp < -25 ? 2 : 0)
    const personal = Math.round(deps.Conditioning.warmth(s) * 4 * clip((-w.temp - 7) / 20))
    const comfort =
      deps.CabinAir.comfort(s, at) +
      (deps.Camp.effect(s, at)?.warmth || 0) +
      lining.bonus +
      shell +
      local -
      drafts -
      cover.loss +
      Math.round(deps.Moisture.coat(s) * 0.8) -
      (s.odor ? 3 : 0) -
      (s.empty >= 24 ? 3 : 0) -
      personal
    return { comfort, outside: w.temp, cold: comfort < -6, local }
  }
  function prepare(s: State, q: ReturnType<typeof time>) {
    deps.Retrofit.enter(s, q.kind, q.estimate)
    s.recline = true
    s.sleepStart = s.t + q.late * 60
    s.asleep = false
    s.lodging = q.hotel ? 'hotel' : q.kind === 'rough' ? 'rough' : 'park'
  }
  function prepareStep(
    s: State,
    q: ReturnType<typeof time>,
    lining: ReturnType<typeof Thermal.plan>,
    end: number,
    api: Actions | Preview
  ) {
    const start = s.sleepStart ?? s.t
    const warm = q.heat ? start - preheat * 60 : Infinity
    if (s.t === warm && !deps.LocalHeat.patchIssue(s)) deps.LocalHeat.open(s, api)
    s.asleep = s.t >= start
    const to = nextStep(s.t, end, start, warm)
    const mid = Math.floor((s.t + to) / 2)
    const context = environment(s, q.parking, lining, q.room, mid)
    s.freezing = context.cold
    s.bedComfort = context.comfort
    return { ...context, to, mid }
  }
  function time(s: State, kind: string, minutes: number | undefined) {
    const f = drive(s)
    const rough = kind === 'rough'
    const curb = rough ? deps.Parking.plan(s, kind, f.wish) : null
    const alarm = kind === 'hotel' && !minutes ? deps.Inn.ring(s) : null
    const wish = kind === 'stranded' || curb?.forceWake ? f.wish : (alarm ?? minutes ?? f.wish)
    const wet = !inside(kind) && s.odor > 0 && spread(s.bed)
    const room =
      kind === 'hotel' ? deps.Inn.ambient(s) : inside(kind) ? deps.Winter.room(s, s.loc, regular(kind)) : null
    const hotel = !!room
    const home = hotel ? deps.Winter.current(s) : null
    const returned = home && home.kind === regular(kind)
    const limit = returned ? home.until : winterEnd
    const capacity = Math.max(0, Math.min(winterEnd, limit) - s.t) / 60
    const lining = Thermal.plan(s, hotel ? 'hotel' : kind, deps.W.forecast(s), wish)
    const parking = curb ?? deps.Parking.plan(s, hotel ? 'hotel' : kind, wish)
    const lot = rough ? Math.min(20, parking.search ?? 0) + (parking.debt ?? 0) : parking.late
    const discomfort =
      3 * (s.blue || 0) +
      (wet ? 15 : 0) +
      (deps.Metabolism.appetite(s) > 0.64 ? 8 : 0) +
      (deps.Palate.level(s) > 58 ? 7 : 0)
    const start = (deps.W.delayFor(s, 'sleep', kind)?.delay || 0) + lot + (lining.late || 0)
    const needPatch = kind === 'heat' || kind === 'quilt'
    const heating = needPatch && !((s.packUntil ?? 0) > s.t)
    const settling = f.insomnia
      ? 45
      : five(
          clip(
            20 -
              f.drowsy * 0.27 -
              f.fatigue * 0.12 +
              deps.Physiology.sleepDelay(s) * 0.5 +
              Math.max(0, discomfort - (s.relax || 0)) +
              (kind === 'quilt' ? 0 : (room?.delay || 0) * 0.25),
            heating ? preheat : 5,
            85
          )
        )
    const fallen = !f.insomnia
    const potential = fallen ? wish : 0
    const patrol = parking.forceWake == null ? Infinity : Math.max(0, (parking.forceWake - s.t) / 60)
    const target = Math.min(alarm ?? Infinity, potential + settling + start)
    const estimate = Math.min(capacity, patrol, target)
    const cutoff = estimate < target
    const ticket = curb ?? deps.Parking.plan(s, hotel ? 'hotel' : kind, estimate)
    const stay = hotel ? deps.Winter.quote(s, kind, estimate) : null
    const patchIssue = !heating ? '' : deps.LocalHeat.patchIssue(s) || (estimate < preheat ? '来不及预热。' : '')
    const heat = Number(heating && !patchIssue)
    const fee = stay ? stay.fee : ticket.fee
    return {
      kind,
      hotel,
      room,
      fallen,
      feel: f.feel,
      wish,
      late: Math.min(estimate, settling + start),
      wake: Math.max(0, estimate - settling - start),
      estimate,
      cutoff,
      parking: ticket,
      stay,
      fee,
      heat,
      patchIssue,
      wet,
    }
  }
  function plan(s: State, kind: string, _booked = 0, minutes?: number) {
    if (!types.includes(kind) || (minutes != null && !presets.includes(minutes)))
      return { issue: '请重新选住处和闹钟。' }
    const q = time(s, kind, minutes)
    const { parking, stay, hotel, room, estimate } = q
    const kit = deps.Retrofit.plan(s, kind, estimate, false, q)
    const lining = Thermal.plan(s, hotel ? 'hotel' : kind, deps.W.forecast(s), estimate)
    const rehearsal = preview(s)
    const end = s.t + estimate * 60
    prepare(rehearsal, q)
    const acoustic: { until: number; reduction: number }[] = []
    let supportMinutes = 0
    let low = Infinity,
      comfort = Infinity,
      coldMinutes = 0,
      noise = 0,
      peak = 0,
      tag = ''
    while (rehearsal.t < end && !rehearsal.failure && !rehearsal.airWake) {
      const { to, mid, outside, comfort: felt, cold } = prepareStep(rehearsal, q, lining, end, previewAPI)
      const dt = (to - rehearsal.t) / 60
      low = Math.min(low, outside)
      comfort = Math.min(comfort, felt)
      const reduction = onBunk(rehearsal, kind) ? wallEffect(rehearsal.wallPad, 'sound') : 0
      if (reduction) acoustic.push({ until: to, reduction })
      supportMinutes += dt * (support(rehearsal, kind) ?? 0)
      const a = sound(s, kind, mid, reduction)
      noise += dt * a.level
      if (!tag || a.level > peak) {
        peak = a.level
        tag = a.tag
      }
      if (cold) coldMinutes += dt
      if (hotel) {
        const elapsed = to - rehearsal.t
        rehearsal.t = to
        deps.LocalHeat.advance(rehearsal, elapsed, previewAPI)
      } else sample(rehearsal, to)
    }
    for (let at = rehearsal.t; at < end;) {
      const to = nextStep(at, end)
      low = Math.min(low, deps.W.weather(s, Math.floor((at + to) / 2)).temp)
      at = to
    }
    if (!estimate) {
      low = deps.W.weather(s).temp
      comfort = room?.comfort ?? low
    }
    const cold = coldMinutes > 0
    const broken = parking.broken || q.wet || s.blue >= 6 || !!room?.broken || (!hotel && !spread(s.bed))
    const quality = room ? room.quality : kind === 'rough' ? Math.max(0.63, parking.quality) : parking.quality
    const pad = support(s, kind)
    const duration = (rehearsal.t - s.t) / 60
    const cushion = pad === undefined ? 1 : 0.77 + 0.28 * (duration ? supportMinutes / duration : pad)
    const base = clip(quality * cushion * (1 - (0.12 * noise) / Math.max(1, duration)), 0.2, 0.99999)
    const peril =
      cold &&
      (rehearsal.ending === 'frost' ||
        s.cold + coldMinutes / 480 >= 5 ||
        (comfort <= -17 && low <= -36 && coldMinutes >= 75))
    const overnight =
      stay && room
        ? stay.open
          ? (stay.covered ? '房卡至 ' : '住至 ') +
            when(stay.until) +
            (q.cutoff && stay.covered ? ' · 退房前叫醒' : '') +
            (room.reason ? ' · ' + room.reason : '')
          : stay.reason
        : [
            kit.text,
            parking.issue ||
              (kind === 'rough' ||
              kind === 'stranded' ||
              kind === 'lot' ||
              parking.storage ||
              parking.included ||
              parking.loading?.extra
                ? parking.text
                : ''),
            deps.CabinAir.warning(s, estimate),
          ]
            .filter(Boolean)
            .join(' ')
    const heatNote = q.heat
      ? '拆一片暖贴预热 ' + preheat + ' 分钟，入睡前取下。'
      : deps.LocalHeat.effect(s).until
        ? '睡前收起暖具，只留一阵余温。'
        : ''
    const notice = [overnight, hotel && kit.text, heatNote].filter(Boolean).join(' ')
    const issue =
      ['berth', 'quilt', 'refuge'].includes(kind) && deps.Benefits.reason(s)
        ? deps.Benefits.denied
        : s.loaded
          ? '货还没交。'
          : !hotel && deps.Garage.model(s) === 'none'
            ? s.parking?.hold
              ? '车在停车场里，先回去补缴取车。'
              : '车行的车还没提。'
            : kind === 'quilt' && !room?.supplement
              ? '这张床位用不上暖贴。'
              : q.patchIssue
    return {
      ...q,
      issue,
      draw: kit.draw,
      heatNote,
      interruption: rehearsal.airWake || '',
      airRisk: rehearsal.ending === 'air',
      peril,
      cold,
      broken,
      quality: base,
      acoustic,
      parkingIssue: parking.issue || '',
      comfort,
      low,
      noise: kind === 'rough' ? '可能要挪车' : tag,
      notice,
      curtain: lining.next,
    }
  }
  function vehicle(s: State, at: number) {
    const w = deps.W.weather(s, at)
    const gear =
      deps.Outfit.effects(s).pad +
      deps.Moisture.warmth(s) +
      deps.Moisture.coat(s) +
      (deps.Garage.model(s) === 'insulated' ? 5 : 0)
    const drafts = clip((-w.temp - 20) / 24) * 6
    const comfort =
      deps.CabinAir.comfort(s, at) +
      (deps.Camp.effect(s, at)?.warmth || 0) +
      gear +
      Thermal.daytime(s) +
      deps.LocalHeat.effect(s, at).bonus -
      drafts
    s.bedComfort = comfort
    s.freezing = comfort < -6
    return !s.freezing
  }
  function park(s: State, q: { pack: boolean; min: number }) {
    if (q.pack) deps.LocalHeat.open(s)
    deps.Retrofit.enter(s, 'day', q.min)
    s.parked = true
    s.lodging = 'park'
  }
  function shelter(s: State, pack = false, duration?: number) {
    const now = minute(s)
    const boundary = now < 360 ? 360 : now < 1080 ? 1080 : 1800
    const min = Math.min(duration ?? Math.min(180, boundary - now), (winterEnd - s.t) / 60)
    const issue = pack ? deps.LocalHeat.patchIssue(s) : ''
    const kit = deps.Retrofit.plan(s, 'day', min)
    const v = preview(s)
    park(v, { pack: pack && !issue, min })
    const expires = deps.LocalHeat.effect(v).until
    const end = s.t + min * 60
    let safe = !issue
    while (v.t < end && !v.failure && !v.airWake) {
      const next = nextStep(v.t, end)
      if (!vehicle(v, Math.floor((v.t + next) / 2))) safe = false
      sample(v, next)
    }
    const ticket =
      duration === undefined && !deps.W.daylight(s) && deps.Garage.model(s) !== 'none'
        ? deps.Parking.plan(s, 'park', min)
        : null
    const label = pack ? '拆一片暖贴' : expires > s.t ? '暖具还热着' : ''
    const warning = deps.CabinAir.warning(s, min)
    const text = [warning, ticket?.loading?.extra ? ticket.text : '', here(s), label, kit.text]
      .filter(Boolean)
      .join(' · ')
    return {
      min,
      warm: expires > s.t,
      safe: safe && !v.failure && !v.airWake,
      text,
      pack,
      expires,
      fee: ticket?.fee || 0,
      ticket,
      issue,
    }
  }
  function standby(s: State, q: ReturnType<typeof shelter>, api: Pick<Actions, 'advance'>) {
    assertRule(q.min > 0, '已到冬末。')
    assertRule(!q.issue, q.issue)
    park(s, q)
    const end = s.t + q.min * 60
    try {
      while (s.t < end && s.mode === 'city' && !s.failure) {
        const next = nextStep(s.t, end)
        vehicle(s, Math.floor((s.t + next) / 2))
        const danger = deps.Frost.canShelter(s)
        api.advance(s, (next - s.t) / 60)
        if (s.airWake || (!danger && deps.Frost.canShelter(s))) break
      }
    } finally {
      deps.Retrofit.finish(s)
      delete s.parked
      delete s.lodging
      delete s.bedComfort
      delete s.freezing
      delete s.airWake
    }
  }
  type SleepPlan = Extract<ReturnType<typeof plan>, { kind: string }>
  function interruption(s: State, plan: SleepPlan): Stop {
    const { kind, parking, late, estimate, cutoff, stay, wake } = plan
    const end = estimate
    const patrol = parking.forceWake != null && parking.forceWake <= s.t + end * 60
    let reason = 'natural'
    if (patrol) reason = 'patrol'
    else if (cutoff) reason = stay?.covered ? 'checkout' : 'winter'
    else if (!wake) reason = 'insomnia'
    if (!wake || (kind === 'stranded' && patrol)) return { elapsed: end, reason }
    let elapsed = end
    const begin = s.t + late * 60
    const last = s.t + end * 60
    const ready = deps.Physiology.fatigue(s)
    const sensitivity = clip(1.21 - ready.debt * 0.004 - 0.005 * ready.pressure, 0.53, 1.18)
    for (let slot = Math.floor(begin / H); slot <= Math.floor(last / H); slot++) {
      const roll = deps.W.seedAt(s.seed, 4419329 + slot * 29 + s.loc, 'sleep.street')
      const minute = slot * H + (5 + ((roll >>> 16) % 50)) * 60
      if (minute < begin + 45 * 60 || minute >= last - 5 * 60) continue
      const q = sound(s, kind, minute, plan.acoustic.find((sample) => minute < sample.until)?.reduction ?? 0)
      const hazard = (0.0015 + 0.145 * q.level ** 1.3) * sensitivity
      const knock =
        kind === 'rough' && parking.patrols && (roll >>> 9) % 1000 < (q.day ? 175 : 72) * parking.patrols
      if (knock || roll % 10000 < hazard * 10000) {
        elapsed = (minute - s.t) / 60
        reason = knock ? 'relocate' : 'noise'
        break
      }
    }
    const bus =
      kind === 'hotel'
        ? deps.Inn.knock(s, begin, s.t + elapsed * 60)
        : deps.Camp.departure(s, begin, s.t + elapsed * 60)
    return bus || { elapsed, reason }
  }
  function dampness(s: State) {
    if (!s.cabin || s.lodging === 'hotel') return 0
    const c = s.cabin
    const condensation = clip((deps.Moisture.humidity(c) - 80) / 20) * clip(c.water / 110)
    const fabric = Math.max(spread(s.bed) ? c.bedding : 0, c.trim, s.physio?.wet || 0)
    return clip(fabric / 70 + condensation * 0.35)
  }
  function needsToilet(s: State, minutes: number) {
    const hour = (s.t % D) / H
    const urge = Hydration.urge(s)
    if (
      urge < 75 ||
      minutes < 45 ||
      s.t % quarter ||
      s.t >= (s.bunkUntil ?? Infinity) ||
      (hour >= 6 && hour < 22)
    )
      return false
    const draw = deps.stream(s.seed, 'sleep.urge', s.loc, s.t)
    return draw(1000) < 15 + 2.4 * (urge - 75)
  }
  function rest(s: State, plan: SleepPlan, api: Actions, alarm: boolean) {
    const { kind, hotel, room, late } = plan
    const stop = interruption(s, plan)
    if (stop.reason === 'natural' && alarm && !plan.parking.forceWake) stop.reason = 'alarm'
    const { elapsed } = stop
    const origin = s.t
    const start = s.t + late * 60
    const lining = Thermal.plan(s, hotel ? 'hotel' : kind, deps.W.forecast(s), elapsed)
    prepare(s, plan)
    s.rest = plan.broken ? -1 : 1
    s.bunkUntil = s.t + elapsed * 60
    let cold = 0,
      minutes = 0
    let chill = 0
    s.sleepCycle = { ends: cycles(s, drive(s).wish), count: 0, pending: 0, reserve: 0 }
    s.restored = 0
    while (s.t < s.bunkUntil && s.mode === 'city' && !s.failure && !s.airWake) {
      const at = s.t
      const local = prepareStep(s, plan, lining, s.bunkUntil, api)
      const pain = deps.LocalHeat.pain(s, local.mid)
      s.sleepQuality = clip(
        plan.quality * (local.cold ? 0.67 : 1) * deps.CabinAir.fitness(s) * (1 - 0.08 * pain) +
          0.018 * local.local
      )
      api.advance(s, (local.to - at) / 60)
      const actual = (s.t - at) / 60
      if (s.asleep) minutes += actual
      if (local.cold) cold += actual
      const damp = dampness(s)
      const loss = clip((-6 - local.comfort) / 16)
      chill = Math.max(0, chill + actual * (local.cold ? loss * (1 + damp) : -0.7))
      const exposure = local.cold
        ? (actual / 480) * clip(1 + (-local.comfort - 12) / 48, 0.7, 1.4)
        : s.asleep
          ? (-actual * (hotel ? 2.3 : 1.65)) / 480
          : 0
      s.cold = clip(s.cold + exposure, 0, 5)
      if (s.cold >= 5 && local.cold && !s.failure) {
        s.failure = '睡袋里的潮气没有干过。这次有人敲车窗，享平没有应声。'
        s.ending = 'frost'
        s.mode = 'end'
      }
      if (s.asleep && local.cold && deps.Frost.level(s) < 3 && chill >= 120 + 120 * (s.thermalReserve ?? 1)) {
        stop.reason = 'cold'
        break
      }
      if (s.asleep && !s.failure && !s.airWake && needsToilet(s, minutes)) {
        stop.reason = 'urge'
        break
      }
    }
    const airWake = s.airWake
    if (airWake && !s.failure) stop.reason = 'air'
    const slept = minutes >= 45
    deps.Retrofit.finish(s)
    if (lining.next && !hotel)
      s.curtain =
        Thermal.plan(s, kind, deps.W.forecast({ ...s, t: origin }), (s.t - origin) / 60).next ?? undefined
    const interrupted = disturbed.includes(stop.reason) || stop.reason === 'checkout'
    const { count, pending } = s.sleepCycle
    const partial = pending > 0 && (!count || minutes - s.sleepCycle.ends[count - 1] >= 20)
    const damp = dampness(s) >= 0.35
    const pad = support(s, kind)
    const sore = pad !== undefined && pad < 0.43 && minutes >= 120
    const rested =
      pad !== undefined &&
      pad >= 0.75 &&
      minutes >= 180 &&
      count >= 2 &&
      !interrupted &&
      s.restored >= minutes * 0.58 &&
      cold < minutes * 0.25 &&
      !damp
    const effective = s.restored
    for (const k of [
      'recline',
      'airWake',
      'sleepStart',
      'asleep',
      'restored',
      'bunkUntil',
      'lodging',
      'bedComfort',
      'sleepQuality',
      'sleepCycle',
      'freezing',
    ] as const)
      delete s[k]
    const weak = effective < 0.58 * minutes || cold > minutes * 0.45
    const fresh = deps.Physiology.record(s, start, effective)
    if (minutes > 0) {
      s.relax = 0
      if (slept) s.nights++
      if (!s.failure) {
        const relief = Math.min(s.effort + s.strain, Math.floor(effective / 2))
        s.strain = Math.max(0, s.strain - Math.max(0, relief - s.effort))
        s.effort = Math.max(0, s.effort - relief)
        if (fresh) {
          s.strain = Math.min(360, s.strain + s.effort)
          s.effort = 0
        }
      }
      s.rest = weak || interrupted || plan.broken || !count ? -1 : fresh ? 1 : 0
      if (interrupted && !s.failure && s.physio)
        s.physio.reserve = Math.max(0, s.physio.reserve - Math.min(4, effective / 20))
    }
    let trip
    if (!s.failure && stop.reason === 'relocate') {
      trip = deps.Energy.relocation(s)
      deps.Energy.reposition(s, trip)
      s.labor = trip.blocked ? 'porch' : 'drive'
      s.transit = true
      try {
        api.advance(s, trip.blocked ? 45 : moveMinutes)
      } finally {
        delete s.labor
        delete s.transit
      }
    }
    deps.Parking.wake(s, kind, api, stop.reason, trip?.blocked, plan.parking)
    if (!s.failure) {
      const upset = interrupted || stop.reason === 'insomnia' || (partial && count < 3)
      const refreshed = fresh && count >= 4 && !weak && !partial && !plan.broken
      s.blue = clip((s.blue || 0) + (upset ? 1 : refreshed ? -1 : 0) + (sore ? 1 : rested ? -1 : 0), 0, 8)
    }
    const by: Record<string, string> = {
      natural: '隔着袖子揉了揉眼睛。',
      noise: stop.text || (inside(kind) ? '走廊尽头一扇门重重合上。' : '有辆车在旁边倒车，提示音响了很久。'),
      relocate: trip?.blocked
        ? '移车板在轮胎下面咔哒一声。车被拖去了保管点。'
        : '两下敲窗声。把车挪到了下一个路口。',
      insomnia: '数到第七辆车，还是一点睡意也没有。',
      air: airWake ?? '',
      urge: '小腹胀得难受，翻了个身，还是被尿憋醒了。',
      patrol: minutes ? '值守人员敲了几下车窗，把我叫醒了。' : '还没睡着，值守人员就来敲窗了。',
      cold: damp ? '身下又潮又凉，脚下那点热气散尽了，冻醒了。' : '冻醒时，脚趾还蜷在一起。',
      alarm: '伸手摸了两次，终于按掉闹钟。',
      checkout: '前台的电话响了，房卡得交回去。',
      winter: '窗外天色渐渐亮了。',
    }
    const message =
      by[stop.reason] +
      (sore ? '躺得胯骨发酸，醒来有些烦躁。' : rested ? '肩背舒展开了，醒来时心情也松快了些。' : '') +
      (stop.reason !== 'cold' && cold > 60 ? '被子里也暖不起来。' : '') +
      (partial ? '醒了好一会儿，脑袋还发沉。' : '') +
      (minutes >= 60 && room ? room.morning : '') +
      (lining.text || '')
    if (!s.failure) {
      s.dream = { at: s.t, kind, minutes: Math.floor(minutes), reason: stop.reason }
      if (deps.W.level(s, 'body') >= 2) {
        s.sleep.push({ d: day({ t: origin }), text: message, at: s.t })
        if (s.sleep.length > 30) s.sleep.shift()
      }
      api.note(s, !minutes ? '没睡着' : clock(s.t) + ' 醒来', message)
    }
    return { cold: cold > 0, minutes }
  }
  function act(s: State, kind: string, minutes: number | undefined, api: Actions) {
    const q = plan(s, kind, 0, minutes)
    assertRule('kind' in q && !q.issue, q.issue)
    assertRule(!q.parkingIssue, q.parkingIssue)
    if (q.hotel && q.stay) {
      assertRule(q.stay.open, q.stay.reason)
      if (kind === 'hotel')
        assertRule(q.stay.covered && s.innShift?.stage === 'room' && !deps.Inn.issue(s), '请核对房卡。')
      else deps.Winter.checkin(s, kind, q.estimate, api)
    } else if (q.fee) api.pay(s, '休息泊位', q.fee)
    deps.Parking.enter(s, q.hotel ? 'hotel' : kind, api, q.estimate, q.parking)
    return rest(s, q, api, minutes != null || (kind === 'hotel' && !!deps.Inn.ring(s)))
  }
  function valid(s: State) {
    const d = s.dream
    return (
      !s.asleep &&
      !s.recline &&
      s.restored === undefined &&
      s.sleepCycle === undefined &&
      s.sleepStart === undefined &&
      (d === undefined ||
        (!!d &&
          Number.isSafeInteger(d.at) &&
          d.at >= 0 &&
          d.at <= s.t &&
          types.includes(d.kind) &&
          reasons.includes(d.reason) &&
          Number.isInteger(d.minutes) &&
          d.minutes >= 0 &&
          d.minutes <= 570))
    )
  }
  return Object.freeze({
    here,
    drive,
    plan,
    shelter,
    standby,
    act,
    valid,
    presets,
    moveMinutes,
  })
}
export type ReposeApi = ReturnType<typeof createRepose>
