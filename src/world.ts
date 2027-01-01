import { panel, wallPlan, applyWall } from './bedding.ts'
import { createStep } from './step.ts'
import { createAction } from './action.ts'
import { createSaveRules } from './save.ts'
import { scheduleCall, confirmJob, callCost, missedCall, registrationHold, contactStage } from './freight-call.ts'
import { createClock } from './clock.ts'
import { createOpening, offices } from './opening.ts'
import {
  D,
  H,
  end,
  day,
  minute,
  clock,
  hm,
  pad,
  date,
  when,
  holidays,
  officeStart,
  officeClosing,
  officeLeft,
  openingMinutes,
  period,
} from './calendar.ts'
import { assertRule as assert, reject as fail } from './rejection.ts'
import { arrangeCabin } from './fitout.ts'
import { folds, spread, arrangeGear } from './handling.ts'
import {
  drawIncidents as schedule,
  issues,
  extra,
  affected,
  delayFor,
  delay,
  createResolution,
} from './incidents.ts'
import { pleasant } from './mood.ts'
import type { SimulationServices } from './services'
import type { WorldCommand } from './commands'
import type { WorldState as State } from './state'
import type { BenchState, Freight, WorkRoad } from './work-state'
import type { MeteredRoute, TravelActions } from './energy'
import { WorldSeed } from './seeds.ts'
import { Hydration } from './hydration.ts'
import { Thermal } from './thermal.ts'
import * as Cargo from './cargo-space.ts'
import { Shangnanze as C } from './city.ts'
import { zones } from './zones.ts'
import { apps, hasApp, level, plans, terms, subscriptionTerm, subscription, planPrice } from './subscriptions.ts'
import { forecast, station } from './forecast.ts'
import { createOrders, workSinceRest } from './orders.ts'

type MenuEntry = [
  name: string,
  fee: number,
  minutes: number,
  rest: number,
  start: number,
  finish: number,
  text: string,
]
type ShopEntry = [name: string, price: number, kind: string, value: string | number]
export function createWorld(deps: SimulationServices) {
  const {
    AIAccount,
    Academy,
    Admission,
    AskDesk,
    Bench,
    Benefits,
    Blocks,
    CabinAir,
    Camp,
    Charging,
    Checkout,
    Climate,
    Clinic,
    Commute,
    Complications,
    Conditioning,
    Dispatch,
    Disruption,
    Dock,
    Driving,
    Energy,
    Exposure,
    Expressions,
    Fabrics,
    Faces,
    Forecourt,
    Frost,
    Garage,
    Grocer,
    Habits,
    Haven,
    Hawker,
    Inn,
    Insight,
    Journey,
    Kitchen,
    Ledger,
    Library,
    Linqin,
    LocalHeat,
    Metabolism,
    Mobile,
    Moisture,
    Nightmail,
    Outfit,
    Pantry,
    Parking,
    Physiology,
    Places,
    Platform,
    Power,
    Pressures,
    Projection,
    Provisions,
    Purse,
    Repose,
    Resale,
    Retail,
    Retrofit,
    Rhinitis,
    Solvency,
    Stalls,
    StreetCat,
    Streetside,
    Study,
    Supply,
    Teller,
    Trades,
    Transit,
    Vendor,
    Venues,
    Waterpost,
    Winter,
    Workload,
  } = deps
  const beds = {
    removed: '空地板',
    bag: '睡袋 · 铺开',
    roll: '睡袋 · 已卷起',
    mat: '厚垫与棉被 · 平放',
    upright: '厚垫与棉被 · 立起',
    flat: '侧翻床 · 平放',
    folded: '侧翻床 · 收起',
  }

  const bills = (s: State) => s.l.pending.reduce((n, b) => n + b.amount, 0)
  const seedAt = WorldSeed.at
  const weather = (s: State, seconds = s.t, z = s.workZone ?? s.loc) => Climate.at(s, station, seconds, z)
  const outlook = (s: State, tier: number) => Climate.outlook(s, station, tier)
  const temperature = (s: State) => weather(s).temp
  const phoneTemp = (s: State) => Power.temperature(s, temperature)
  const cell = (s: State) => Power.info(s.p, phoneTemp(s))
  const power = (s: State) => {
    const p = cell(s)
    return s.phoneOff ? { ...p, usable: 0, percent: 0 } : p
  }
  const isMetered = (q: WorkRoad): q is MeteredRoute => q.energy !== undefined
  const road = (s: State, i: number, j: number, loaded = false): WorkRoad => {
    if (i === j) return { min: 0, fee: 0, km: 0, bridge: false, via: '' }
    const base = C.network(zones, forecast(s).storm)[i][j]
    const route =
      base.min > 30 && Pressures.has(s, 'lanes') ? { ...base, min: base.min + 14, fee: base.fee + 3 } : base
    const slow = loaded ? 0 : extra(s, 'plow') + extra(s, 'tire') + delay(s, 'travel')
    const model = Garage.model(s)
    const reach = Math.min(Disruption.grid(s, i).road, Disruption.grid(s, j).road)
    const detour = reach < 0.38 ? Math.ceil((0.38 - reach) * 110) : 0
    if (s.parking?.hold)
      return {
        ...route,
        walk: true,
        min: 12 * route.km + detour,
        fee: 0,
        notice: '车留在' + zones[s.parking.zone][0] + '。全程步行，沿途受寒。',
      }
    const lane = detour ? '支路限行 ' + detour + ' 分' : ''
    if (model === 'none')
      return Commute.route(
        s,
        i,
        j,
        {
          ...route,
          ...(lane ? { notice: lane } : {}),
          min: route.min + 20 + slow + detour,
          fee: route.min > 50 ? 6 : 3,
          bus: true,
        },
        loaded
      )
    const cleared = forecast(s).storm ? Math.min(route.min - 1, Outfit.effects(s).snow) : 0
    const notice = [lane, cleared ? '已清雪，少用 ' + cleared + ' 分' : ''].filter(Boolean).join(' · ')
    return Energy.quote(s, i, { ...route, min: route.min + slow + detour - cleared, notice }, loaded)
  }

  const bowlPrice = (s: State, z = s.loc) =>
    (s.items.cup ? 12 : 14) + (affected(s, 'pipes') ? 8 : 0) + Winter.kitchen(s, z).price
  const chargingTime = (s: State, percent: number) => Charging.short(s, percent).duration
  const chargeFee = (s: State, percent: number) => Charging.short(s, percent).fee

  const L = Ledger
  function note(s: State, title: string, text: string) {
    s.history.push({ at: s.t, title, text })
  }
  const pay = Purse.pay
  function warm(s: State) {
    advance(s, 20)
    s.warmUntil = s.t + H
    note(
      s,
      '内袋',
      s.phoneOff
        ? '手机捂热了，还关着机。'
        : s.p.charge
          ? '手机捂热了，屏幕重新亮起来。'
          : '手机捂热了，电池依旧是空的。'
    )
  }
  function counter(s: State, title: string, yuan: number) {
    pay(s, title, yuan)
    Parking.pass(s, title, yuan)
    Admission.voucher(s, yuan)
  }
  function purchase(s: State, id: string, n: number, title: string, price: number) {
    const q = Supply.quote(s, id, price)
    counter(s, title, q.price * n)
    Supply.remove(s, id, s.loc, n, 'sold')
  }
  function indoors(s: State, min: number) {
    s.warming = true
    advance(s, min)
    delete s.warming
  }
  const diet = Metabolism.diet

  const recovery = 240
  function soreness(s: State) {
    const burden = (s.strain || 0) + Math.max(0, (s.effort || 0) - recovery)
    return burden >= 300 ? 3 : burden >= 180 ? 2 : burden >= 90 ? 1 : 0
  }
  const handFeel = (s: State) =>
    [
      '',
      '松开手，掌心还有些发酸。',
      '手指发僵，系绳子比平时慢了些。',
      '两只手酸得厉害，得时不时放下东西歇一会儿。',
    ][soreness(s)]
  const tired = (s: State) =>
    Physiology.tired(s) || s.rest < 0 || s.t - s.lastRest > 18 * H || s.t - s.lastMeal > 18 * H || s.empty >= 24
  const portrait = Expressions.portrait
  function feelings(s: State) {
    const lines = []
    const hunger = s.t - s.lastMeal
    const fatigue = s.t - s.lastRest
    const food = diet(s)
    if (Metabolism.satiety(s) >= 0.6)
      lines.push(hunger >= 8 * H ? '肚子里有东西，正经饭倒是好久没吃了。' : '肚子里还挺满。')
    else if (hunger >= 48 * H) lines.push('已经两天没吃上正经饭，眼前开始发黑。')
    else if (hunger >= 18 * H) lines.push('饿得手指有点发抖。')
    else if (hunger >= 8 * H || Metabolism.appetite(s) > 0.54) lines.push('肚子叫了几声。')
    else lines.push('肚子里还有点热乎气。')
    if (s.empty >= 24) lines.push('皮带又收了一格，起身时眼前发黑。')
    else if (food.sparse) lines.push('这几天总吃不饱，衣服都松了。')
    else if (food.plain) lines.push('又是那个味道，有点吃腻了。')
    const caution = Complications.alert(s)
    if (caution) lines.push(caution)
    const habit = Habits.symptom(s)
    if (habit) lines.push(habit)
    const urge = Hydration.sensation(s)
    if (urge) lines.push(urge + '。')
    const gut = Metabolism.symptom(s)
    if (gut) lines.push(gut)
    if (Physiology.fatigue(s).debt >= 48) lines.push('连着几天少睡，脑子像浸在水里。')
    if (fatigue >= 40 * H) lines.push('眼皮在打架，已经快两天没睡。')
    else if (tired(s)) lines.push('搬个箱子都得歇一阵。')
    else if (!soreness(s) && !Workload.sensation(s) && Conditioning.loss(s) < 0.2 && !gut)
      lines.push('手脚还算利索。')
    if (Workload.sensation(s)) lines.push(Workload.sensation(s))
    if (soreness(s)) lines.push(handFeel(s))
    if (s.rhinitis && s.rhinitis.burden >= 33) lines.push(Rhinitis.symptom(s.rhinitis) + '。')
    if (s.cold >= 3) lines.push('连着几夜冻醒，手脚一直暖不过来。')
    else if (s.cold) lines.push('脚趾到现在还有些僵。')
    if (s.blue >= 6) lines.push('夜里总想着工位上的事，翻来覆去睡不着。')
    else if (s.blue >= 3) lines.push('几天没松口气，心里闷得慌。')
    return lines.join('')
  }
  const extraBreaks = (s: State) => Math.max(0, soreness(s) - 1)
  const loadMin = (s: State, j: Freight) =>
    j.loadSpent ??
    delay(s, 'load') +
      (j.count
        ? extra(s, 'check') +
          extra(s, 'ramp') * j.count +
          (s.items.gloves ? 12 : 18) +
          j.count * 9 +
          (tired(s) ? 25 : 0) +
          10 * extraBreaks(s)
        : 0)
  const haulMinutes = (s: State, j: Omit<Freight, 'route'> & { route?: WorkRoad }) =>
    j.duration +
    Physiology.workDelay(s) +
    (j.count ? extra(s, 'detour') + extra(s, 'road') : 0) +
    extra(s, 'spill') +
    (j.route || road(s, j.from, j.to, true)).min -
    (j.pumpTicket ? (j.route?.energy?.delay ?? 0) : 0) +
    (tired(s) ? 30 : 0) +
    (j.count ? 15 : 10) * extraBreaks(s)
  const orders = createOrders(deps)
  const jobIssue = (s: State, j: Freight) => Admission.freight(s, j, 'load').reason || registrationHold(s)
  const shop: Record<string, ShopEntry> = {
    curtain: ['车窗保温帘', 96, 'curtain', 1],
    meals: ['两份便当', 32, 'meals', 2],
    heat: ['取暖包 × 3', 72, 'heat', 3],
    ...Fabrics.catalog,
    tool: ['车用工具箱', 170, 'tool', 1],
    liner: ['防水内衬', 70, 'liner', 1],
    gloves: ['劳保手套', 18, 'gloves', 1],
  }
  const owned = (s: State, k: string) =>
    Object.hasOwn(Fabrics.catalog, k) ? Fabrics.owns(s, k) : k === 'liner' ? s.liner : !!s.items[k]
  const bedName = (s: State) =>
    s.linen || s.bedding ? Fabrics.bed(s).name + ' · ' + (spread(s.bed) ? '铺开' : '收起') : beds[s.bed]
  const shopKeys = (s: State) =>
    [
      ['tool', 'liner', 'flat', 'gloves'],
      ['meals', 'liner', 'gloves'],
      ['bag', 'jacket', 'mat'],
      ['jacket', 'bag'],
      ['meals', 'heat', 'bag', 'mat', 'jacket', 'gloves'],
      ['meals', 'heat', 'liner', 'flat', 'bag'],
      ['tool', 'liner', 'jacket', 'gloves'],
      ['heat', 'bag', 'liner'],
      ['meals', 'jacket', 'bag'],
      ['meals', 'heat', 'mat', 'jacket'],
      ['meals', 'bag', 'heat'],
      ['tool', 'gloves', 'liner', 'flat'],
    ][s.loc % 12]
      .concat(
        [2, 4, 5, 9].includes(s.loc % 12) ? ['curtain'] : [],
        Fabrics.depot[s.loc % 12],
        s.loc >= 12 ? ['meals', 'heat'] : []
      )
      .filter(
        (k, i, arr) =>
          arr.indexOf(k) === i &&
          (Garage.model(s) !== 'none' ||
            (!['curtain', 'liner'].includes(k) && !['bed', 'panel'].includes(shop[k][2])))
      )
  const localPrice = (s: State, k: string) => Supply.shop(s, k).price

  const energy = (s: State, cost: number, key: string) => {
    if (s.phoneOff) fail('手机已关机，先开机。')
    if (!Power.spend(s, key, cost, phoneTemp(s))) fail('电量不够，操作没有完成。')
  }
  const need = (s: State, k: string, tier = 1) => {
    if (level(s, k) < tier) fail('当前套餐不含此服务。')
  }
  const restCost = (s: State) => Parking.plan(s, 'park').fee
  const service = (s: State, place: number, from: number, to: number) =>
    s.loc === place && minute(s) >= 60 * from && minute(s) < 60 * to
  const shelter = Repose.shelter
  const daylight = (s: State) => minute(s) >= 360 && minute(s) < 1080
  const lowTonight = (s: State) => forecast(s, Math.min(100, day(s) + Number(minute(s) >= 360))).low
  const sleepPlan = Repose.plan
  const eat = (s: State, label: string, opts: Parameters<typeof Metabolism.ingest>[2] = {}) => {
    const full = Metabolism.ingest(s, label, opts)
    const v = opts.entry
    const plate: State['eaten'][number] = { at: s.t, label }
    if (v) {
      plate.groups = v.nutrients.groups
      plate.full = full
    }
    s.eaten.push(plate)
    Pantry.meal(s, label)
  }
  function visitPlan(s: State, n: number, i: number) {
    const role = C.roles[n][i],
      name = C.streets[n][i],
      stall = C.stalls[n]
    const menu: Record<string, MenuEntry> = {
      meal: [
        stall[0],
        stall[1],
        30,
        0,
        6,
        n === 10 ? 24 : 20,
        '餐盘还烫着。吃完了' + stall[0] + '，把最后一点汤也喝了。',
      ],
      warm: [
        '进屋暖一暖',
        6,
        45,
        30,
        n === 10 ? 0 : 6,
        n === 10 ? 24 : 22,
        '暖风吹得人睁不开眼。走的时候，手机屏幕也暖了起来。',
      ],
      board: ['在值班室歇脚', 5, 40, 25, 6, 20, '墙上贴着新换的班次表。一只纸杯在暖气片上慢慢变形。'],
      bath: ['泡个热水澡', 22, 65, 85, 8, 23, '一排衣柜里只有你的柜子扣着钥匙。手腕终于没那么沉了。'],
      read: [
        n === 0 ? '旁听晚课' : n === 6 ? '看旧海图' : '坐下来读一会儿',
        n === 8 ? 0 : 8,
        65,
        50,
        n === 0 ? 18 : 9,
        n === 0 ? 22 : 19,
        '墙上挂钟的秒针停了一下。再抬起头，窗外已经换了光景。',
      ],
      show: ['看一场无声短片', 16, 85, 80, 13, 21, '片尾的船一直往北开。灯亮后，前排的座椅一张也没翻下来。'],
    }
    if (!Object.hasOwn(menu, role)) return
    const [title, fee, min, rest, start, finish, text] = menu[role]
    const kitchen = role === 'meal' ? Winter.kitchen(s, n) : null
    const first = Math.max(start, kitchen?.start || 0)
    const last = Math.min(finish, kitchen?.finish ?? 24)
    const u = Winter.utility(s, n),
      bath = role === 'bath',
      warm = role === 'warm' || role === 'board'
    const reason =
      (role === 'read' && n === 8 && Benefits.reason(s)) ||
      kitchen?.reason ||
      (bath && u.water === 3 ? '水压太低，浴室停业。' : '')
    const cost = bath && u.water >= 2 ? 7 : 0
    return {
      name,
      title,
      fee: fee + (kitchen?.price || 0) + cost,
      min: min + (bath ? u.delay : 0),
      rest: warm ? Math.round(rest * (1 - u.cold * 0.18)) : rest,
      start: first,
      finish: last,
      text: warm && u.cold ? u.lobby + '。' : text,
      meal: !!kitchen,
      reason,
      open: !reason && minute(s) >= first * 60 && minute(s) < last * 60,
    }
  }
  function visit(s: State, v: NonNullable<ReturnType<typeof visitPlan>>) {
    if (v.fee) counter(s, v.name, v.fee)
    indoors(s, v.min)
    if (s.mode === 'end' || s.failure) return
    s.breakDay = day(s)
    pleasant(s)
    s.relax = Math.max(s.relax, v.rest)
    s.strain = Math.max(0, s.strain - v.rest)
    s.warmUntil = Math.max(s.warmUntil, s.t + H)
  }
  function arriveTrip(s: State) {
    const j = s.job
    assert(j)
    s.loc = j.to
    if (j.count) {
      const r = j.route || road(s, j.from, j.to, true)
      Garage.drive(s, r.min, r.km)
      Parking.arrive(s, j.from, physical)
      s.door++
    }
    let spill = ''
    if (['fish', 'icebox'].includes(j.type) && !s.liner) {
      s.odor = Math.min(2, s.odor + 1)
      spill =
        s.odor === 1 ? '筐底的冰水洇湿了垫布，掀起来还没什么味道。' : '冰水又滴在没干透的垫布上，车里一股鱼腥味。'
    }
    return spill
  }
  function settleTrip(s: State, trip: number) {
    const j = s.job
    assert(j)
    const adj = Bench.pay(s, j.gross, j.cost)
    j.gross = adj.gross
    if (adj.text) note(s, '交班回单', adj.text)
    const spill = arriveTrip(s)
    Supply.receive(s, j, note)
    if (j.count && Blocks.hubs[j.to]) {
      s.docks ??= {}
      s.docks[j.to] = s.t + 24 * H
      if (s.indoor?.[j.to]) delete s.indoor[j.to].staff
      note(s, '卸货回单', Blocks.hubs[j.to].name + '的货梯和伙房认这张票，到 ' + when(s.t + 24 * H) + '。')
    }
    s.loaded = false
    s.job = null
    s.done.push(j.id)
    s.punches ??= []
    s.punches.push({ job: j.count ? 'drive' : 'local', day: day(s), zone: j.from, at: s.t, gross: j.gross })
    s.workDays ??= []
    if (!s.workDays.includes(day(s))) s.workDays.push(day(s))
    const minutes = (j.loadSpent || 0) + trip
    s.effort = (s.effort || 0) + (j.count ? minutes + 20 * j.count : Math.round((minutes * 2) / 3))
    const actual = j.stow && j.attendance ? s.workMinutes - j.attendance.work : minutes
    const timeText = Math.floor(actual / 60) + ' 小时' + (actual % 60 ? ' ' + (actual % 60) + ' 分钟' : '')
    const due = j.delay ? period(s) + D * j.delay + 8 * H : s.t
    assert(L.earn(s.l, 'work' + j.id, j.name, j.gross * 100, due, Math.min(j.cost || 0, j.gross) * 100))
    note(
      s,
      '签收 · ' + j.name,
      '¥' +
        j.gross +
        '，' +
        (j.delay ? when(due) + ' 结算。' : '现结。') +
        '这趟干了 ' +
        timeText +
        '。' +
        handFeel(s) +
        spill +
        (j.count && s.door === 4 ? '锁扣弹了一下，又摔了一次门才关上。' : '')
    )
    if ((j.type === 'local' || j.type === 'fish') && seedAt(s.seed, day(s) + 811, 'work.carry') % 3 === 0) {
      pleasant(s)
      note(
        s,
        '收工',
        j.type === 'fish'
          ? '一起抬筐的师傅认出了你车上的旧贴纸，聊了几句以前的码头。'
          : '交还工牌时，旁边的工友讲了个冷笑话。你跟着笑出声来。'
      )
    }
    advance(s, 0)
  }
  function curtainPlan(s: State, a: string) {
    const v = Thermal.action(s, a, forecast(s))
    if (a === 'service' && !(service(s, 2, 7, 19) || (service(s, 4, 6, 21) && !forecast(s).washClosed)))
      return { ...v, error: '烘干机在老城和东站的洗衣房。' }
    return v
  }
  const { physical, advance, timed } = createClock(
    {
      seedAt,
      L,
      clock,
      purchase,
      counter,
      day,
      temperature,
      forecast,
      tired,
      minute,
      diet,
      soreness,
      note,
      assert,
      pay,
      pleasant,
      eat,
      weather,
    },
    {
      issues,
      extra,
      power,
      receiveCall: (s, cost) => Power.spend(s, 'call', cost, phoneTemp(s)),
      Garage,
      Streetside,
      Solvency,
      StreetCat,
      Power,
      Inn,
      Metabolism,
      Physiology,
      Workload,
      CabinAir,
      Exposure,
      LocalHeat,
      Benefits,
      Rhinitis,
      Conditioning,
      Habits,
      Moisture,
      Charging,
      Retrofit,
      Pantry,
      Dispatch,
      Winter,
      Pressures,
      Parking,
      Supply,
      Fabrics,
      Complications,
      Faces,
      Platform,
      Resale,
      Kitchen,
      AIAccount,
    }
  )
  const aboard = (s: State, min: number, activity?: string) => advance(s, min, activity, undefined, true)
  const { resolve, afterAction } = createResolution({ pay, advance, note })
  const { create, begin, officeAction } = createOpening({
    physical,
    note,
    schedule,
    advance,
    timed,
    WorldSeed,
    L,
    Power,
    Benefits,
    Pressures,
    Checkout,
    AIAccount,
    Parking,
    Supply,
    Winter,
    Pantry,
  })
  const condition = (s: State, tier = 0) => Physiology.observe(s, tier, physical)
  const measurements = (s: State, tier = 0) => {
    const raw = condition(s, tier)
    return tier < 2
      ? raw
      : raw
          .concat(
            Frost.condition(s),
            Workload.observe(s, tier),
            Metabolism.observe(s, tier),
            Conditioning.observe(s, tier),
            Rhinitis.observe(s),
            Complications.observe(s)
          )
          .sort((a, b) => b.level - a.level)
  }
  const environment = (s: State, tier = 0) => Physiology.environment(s, tier, physical)
  const instrument = (s: State, k: string) => (s.mode === 'city' && power(s).usable > 0 ? level(s, k) : 0)
  function project(s: State, k: 'body'): ReturnType<typeof Projection.bodyLog> | null
  function project(s: State, k: 'info'): ReturnType<typeof Projection.cabin> | null
  function project(s: State, k: string): ReturnType<typeof Projection.bodyLog | typeof Projection.cabin> | null
  function project(s: State, k: string) {
    if (instrument(s, k) !== 3) return null
    if (k === 'body') return Projection.bodyLog(Exposure.series(s).rows, s.physio?.at, condition(s, 2))
    if (k === 'info') return Projection.cabin(s, weather(s), clock(s.t))
    return null
  }
  function loadTruck(s: State, route: MeteredRoute | null, api: TravelActions) {
    const j = s.job
    assert(j)
    if (s.forecourtShift) j.pumpTicket = s.forecourtShift.txn
    else {
      Supply.dispatch(s, j)
      if (j.cost) pay(s, '垫付 · ' + j.name, j.cost)
    }
    s.loaded = true
    Bench.open(s)
    if (route) {
      j.route = route
      Energy.burn(s, route, api)
    }
    j.loadSpent = loadMin(s, j)
    s.labor = 'outside'
    timed(s, 'workMinutes', j.loadSpent - (j.count ? Dock.handling(j.count) : 0))
    delete s.labor
    if (j.count && s.mode === 'city') Dock.start(s)
    note(s, '开工 · ' + j.name, j.count ? j.count + ' 笼等着点数，车尾对上装货台。' : '领了工牌和手推车。')
  }
  const actionApi = Object.freeze({
    ...physical,
    warm,
    indoors,
    visit,
    energy,
    canReceive: Provisions.canReceive,
    receive: Provisions.receive,
    index: (v: unknown) =>
      (typeof v === 'number' && Number.isSafeInteger(v) && v >= 0) ||
      (typeof v === 'string' && /^(0|[1-9]\d*)$/.test(v))
        ? +v
        : -1,
    period,
    L,
    seedAt,
    timed,
    work: (state: State, duration: number, cmd: string, a: number | string | null) =>
      Bench.start(state, cmd, a, duration, { kind: 'academy', zone: state.loc, name: Academy.plan(state).name }),
    arriveTrip,
    sign: settleTrip,
    loadTruck,
    confirmJob,
    finish(part: BenchState, s: State): void {
      if (part.job.kind === 'trade') Trades.finish(s, part.command, part.a ?? '', actionApi)
      else if (part.job.kind === 'academy') Academy.finish(s, part.command, part.a ?? '', null, actionApi)
      else if (s.job?.count) {
        if (s.mode === 'city') Dock.start(s, part.duration)
      } else settleTrip(s, part.duration)
    },
  })
  const action = createAction(actionApi, {
    officeAction,
    cityAction,
    Venues,
    Camp,
    Admission,
    Metabolism,
    Purse,
    Driving,
    Mobile,
    Transit,
    Journey,
    Benefits,
    Physiology,
    Waterpost,
    Complications,
    Exposure,
    Kitchen,
    Platform,
    Provisions,
    Resale,
    Bench,
  })
  function cityAction(s: State, args: WorldCommand, api: typeof actionApi): void {
    const [cmd, a, b] = args
    if (cmd === 'habit') return Habits.act(s, a, String(b ?? ''), api)
    if (cmd === 'cat') return StreetCat.act(s, a, api)
    if (cmd === 'reclaim') return Parking.reclaim(s, api)
    if (
      s.parking?.hold &&
      (['energy', 'air', 'cabin', 'permit', 'stealth', 'move', 'fitout', 'curtain'].includes(cmd) ||
        (cmd === 'garage' && !['back', 'repay', 'arrears'].includes(a) && !(a === 'review' && b === 'repay')))
    )
      fail('车还在停车场，先回去补缴取车。')
    if (cmd === 'scratch') fail('先到旧市的出票机前挑票。')
    if (cmd === 'energy') return Energy.act(s, a, b, api)
    if (cmd === 'garage') {
      const prior = Garage.model(s),
        lot = s.garage?.lot ?? 0
      Garage.act(s, cmd, a, b == null ? undefined : String(b), api)
      if (Garage.model(s) !== prior || lot !== (s.garage?.lot ?? 0)) Parking.arrive(s, null, api)
      return
    }
    if (cmd === 'platform') return void Platform.act(s, cmd, a, b, api)
    if (cmd === 'kitchen') return void Kitchen.act(s, cmd, a, b, api)
    if (cmd === 'checkup') return Clinic.act(s, a, String(b ?? ''), api)
    if (cmd === 'rhinitis') return Rhinitis.act(s, a, api)
    if (cmd === 'vendor') return Vendor.act(s, a, String(b ?? ''), api)
    if (cmd === 'resale') return void Resale.act(s, cmd, a, String(b ?? ''), api)
    if (cmd === 'ask') return void AskDesk.act(s, a, b, api)
    if (cmd === 'aiPlan') return void AIAccount.subscribe(s, a, api)
    if (cmd === 'grocer' && a === 'market') fail('先到市场挑货过秤。')
    if (cmd === 'grocer' && Retail.local(a)) fail('请带着购物篮到收银台结账。')
    if (cmd === 'grocer') return void Grocer.act(s, cmd, a, b, api)
    if (cmd === 'winter') fail((a === 'register' && Winter.status(s).reason) || '请到避寒站柜面核对回执。')
    if (cmd === 'stall') fail('到摊车前接餐。')
    if (cmd === 'dispatch') return Dispatch.act(s, a, b, api)
    if (cmd === 'wallet') return Purse.act(s, a, b, api)
    if (cmd === 'permit') return Parking.buy(s, api)
    if (cmd === 'stealth') return Parking.act(s, cmd, api)
    if (cmd === 'pantry' && a === 'buy') fail('先到配菜摊把小份包好。')
    if (cmd === 'pantry' && Object.hasOwn(Pantry.gear, a)) fail('请到门市提货。')
    if (cmd === 'pantry') return Pantry.sell(s, cmd, a, String(b ?? ''), api)
    if (Garage.model(s) === 'none') assert(!['curtain', 'move', 'fitout', 'air'].includes(cmd), '车还在车行。')
    if (cmd === 'academy' || cmd === 'patrol') return Academy.act(s, cmd, a ?? null, null, api)
    if (cmd === 'read') fail(Study.issue(s, a) || '先照索书号到架上取书。')
    if (cmd === 'floor' || cmd === 'tenant') return Blocks.act(s, cmd, a, b, api)
    if (cmd === 'pass' || cmd === 'drop' || cmd === 'meet') {
      const source = Faces.all[+a]
      const id = cmd === 'pass' ? (source && 'relay' in source ? source.relay.to : undefined) : +a
      const person = id === undefined ? undefined : Faces.all[id]
      if (cmd === 'drop' || (person && !Blocks.floor(person))) s.inside = null
      const deadline = Streetside.closing(s)
      Faces.act(s, cmd, a, b, api)
      assert(s.t <= deadline, '来不及在闭馆前办完。')
      return
    }
    if (cmd === 'clockin' || cmd === 'clockout' || cmd === 'badge') return Trades.act(s, cmd, a ?? '', null, api)
    if (s.inside && !Admission.indoor(cmd, a)) s.inside = null
    if (cmd === 'wear') {
      assert(!s.loaded && Object.hasOwn(s.rack || {}, a), '找不到这件衣服。')
      advance(s, 5)
      Fabrics.change(s, a)
      note(s, '换上' + Fabrics.coat(s).name, '上一件挂在车里。')
      return
    }
    if (cmd === 'heatkit') return void LocalHeat.act(s, a, String(b ?? ''), api)
    if (cmd === 'air' && a !== undefined) return CabinAir.act(s, a, b, api)
    if (cmd === 'cabin') {
      assert(a !== 'repair', '到新湾数码交机送检。')
      assert(!s.loaded, '先卸下车里的货。')
      if (a === 'line' || a === 'strip') {
        const item = panel(typeof b === 'string' ? b : '')
        assert(item && Garage.model(s) !== 'none', '没有这款车厢贴材。')
        const q = wallPlan(s, item)
        const remove = a === 'strip'
        if (remove) assert(q.old?.id === item.id, '墙上没有这层材料。')
        else assert(!q.reason, q.reason)
        const duration = remove ? q.min / 2 : q.min
        assert(s.t + duration * 60 <= end, '来不及做完整厢。')
        aboard(s, duration)
        if (s.failure) return
        if (remove && s.wallPad) {
          delete s.wallPad[item.slot]
          if (item.slot === 'sound') delete s.wallPad.isolation
          if (!s.wallPad.sound && !s.wallPad.warm) delete s.wallPad
          note(s, '揭下' + item.name, '胶面已经碎了，拆下的材料没法再用。')
        } else {
          assert(applyWall(s, item, q.units), '材料不够贴满四壁。')
          note(s, '满贴' + item.name, '用了 ' + q.units + ' ㎡，从两侧厢壁铺到前隔板和尾门。')
        }
        return
      }
      return Moisture.use(
        s,
        cmd,
        a,
        b,
        a === 'drain' || a === 'wipe' || a === 'vent' ? { ...api, advance: aboard } : api
      )
    }
    if (cmd === 'curtain') {
      assert(!s.loaded, '要先卸货。')
      assert(a !== 'service', '把帘子送到洗衣店烘干。')
      const v = curtainPlan(s, a)
      assert(!v.error && v.next, v.error)
      advance(s, v.min)
      s.curtain = v.next
      note(s, '保温帘', v.text)
    } else if (cmd === 'resolve') {
      resolve(s, a, typeof b === 'string' ? b : undefined)
    } else if (cmd === 'room') {
      fail(Winter.current(s)?.kind === 'hotel' ? '先回旅店，刷卡进房。' : '先回避寒站，凭卡进房。')
    } else if (cmd === 'wait') {
      assert([30, 60, 180, 360].includes(+a))
      const inside = !!s.inside
      assert(!s.inside?.direct, '这张条只到柜台，不能在这里等候。')
      const endWait = Streetside.until(s, +a)
      const alert = Frost.canShelter(s)
      do {
        const remaining = (endWait - s.t) / 60
        if (remaining <= 0) break
        advance(s, Math.min(remaining, 30))
        if (!alert && Frost.canShelter(s)) break
      } while (s.mode === 'city' && s.t < endWait)
      if (!s.failure && (!inside || s.inside)) note(s, '时间过去了', feelings(s))
    } else if (cmd === 'walk') {
      Streetside.walk(s, a ?? undefined, api)
    } else if (cmd === 'visit') {
      assert(!s.loaded && +a === s.loc, '必须先把车停在这里。')
      const v = visitPlan(s, +a, +b)
      assert(v && v.open, v?.reason || '现在不营业。')
      assert(C.roles[+a][+b] !== 'bath', '先到柜台拿牌换鞋。')
      assert(C.roles[+a][+b] !== 'read', '先在阅览台挑一张索引。')
      assert(!v.meal, '进店点餐，凭小票取餐。')
      assert(s.breakDay !== day(s), '今天已经歇过一回了。')
      visit(s, v)
      if (s.mode === 'end' || s.failure) return
      note(s, v.name, v.text)
    } else if (cmd === 'buy') {
      assert(b !== 'online', '线上订单要从邻里购下单。')
      const q = Retail.product(s, a, 'depot')
      fail(q?.reason || '请到门市提货，带着购物篮结账。')
    } else if (cmd === 'eat') {
      if (a === 'food') {
        assert(s.items.food)
        delete s.items.food
        eat(s, '红豆面包')
      } else {
        assert(a === 'meals' || a === 'meal', '热饭要到店里点。')
        assert(Pantry.consume(s), '食袋里没有可吃的便当了。')
        eat(s, '便当')
      }
      advance(s, 15)
      note(s, '吃过了', s.eaten[s.eaten.length - 1].label + '。胃里暖了一会儿。')
    } else if (cmd === 'fitout') {
      arrangeCabin(s, a, { advance: aboard, delay, note })
    } else if (cmd === 'move') {
      arrangeGear(s, a, { advance: aboard, delay, bedName, note })
    } else if (cmd === 'sell') {
      fail('工具箱要到东站回收站当面点清。')
    } else if (cmd === 'air') {
      assert(!s.loaded, '货笼挡着，垫布还抽不出来。')
      const damp = s.odor === 1
      if (damp) s.odor = 0
      s.tailgateOpen = true
      try {
        advance(s, 30)
      } finally {
        delete s.tailgateOpen
      }
      note(
        s,
        '开门通风',
        damp
          ? '把垫布挂在门边晾了半小时，摸上去干了。'
          : s.odor >= 2
            ? '风一吹，味道淡了些。门刚关上，垫布里的鱼腥味又返了出来。'
            : '开着尾门吹了半小时，厢里的闷气散了。'
      )
    } else if (cmd === 'reserve') {
      assert(!s.job)
      const j = orders(s).find((v) => v.id === a)
      assert(j, '这批活已经收工了。')
      const review = Admission.freight(s, j, 'reserve')
      assert(!review.reason, review.reason)
      if (b === 'remote') {
        need(s, 'jobs', j.pro ? 2 : 1)
        energy(s, 45, 'jobs')
        scheduleCall(j, s.t)
      } else assert(!j.pro && j.from === s.loc)
      s.job = j
      note(s, '留单 · ' + j.name, zones[j.from][0] + '，' + hm(j.close * 60) + ' 前登记。')
    } else if (cmd === 'replyJob') {
      const j = s.job
      assert(j && contactStage(s) === 'missed', '没有待回复的来电。')
      energy(s, callCost, 'call')
      confirmJob(j)
      advance(s, 2)
      note(s, '已回电', j.name + ' · 货主还给你留着这单。')
    } else if (cmd === 'cancel') {
      assert(s.job && !s.loaded)
      note(s, '退单', s.job.name + '，未装货，不扣款。')
      s.job = null
    } else if (cmd === 'load') {
      const j = s.job
      assert(j && !s.loaded)
      const reason = jobIssue(s, j)
      if (reason) fail(reason)
      const trip = j.count && j.from !== j.to ? road(s, j.from, j.to, true) : null
      const route = trip && isMetered(trip) ? trip : null
      assert(!trip || route, '请核对车辆和路程。')
      if (route?.energy?.add) return Forecourt.trip(s, 'load', j.to, route, api)
      confirmJob(j)
      loadTruck(s, route, api)
    } else if (cmd === 'deliver') {
      assert(s.loaded && s.job)
      const j = s.job
      Dock.dispatch(s)
      const trip = haulMinutes(s, j)
      Bench.start(s, cmd, null, trip, { kind: j.count ? 'drive' : 'local', name: j.name, zone: j.from, to: j.to })
    } else if (cmd === 'shelter') {
      assert(!s.loaded && Garage.model(s) !== 'none' && ['plain', 'heat'].includes(a), '现在不能在车内歇脚。')
      const q = shelter(s, a === 'heat')
      assert(!q.issue, q.issue)
      if (q.ticket) {
        assert(!q.ticket.issue, q.ticket.issue)
        if (q.fee) pay(s, '休息泊位', q.fee)
        Parking.enter(s, 'park', api, q.min, q.ticket, true)
      }
      Repose.standby(s, q, api)
      if (q.ticket) Parking.wake(s, 'park', api)
      if (!s.failure) note(s, '车窗内', Frost.summary(s))
    } else if (cmd === 'sleep') {
      assert(a !== 'hotel', '到旅店安顿好，再关灯。')
      if (['quilt', 'berth', 'refuge'].includes(a)) fail(Benefits.reason(s) || '先到避寒站看床位。')
      assert(b == null || typeof b === 'number', '请重新选住处和闹钟。')
      return void Repose.act(s, a, b ?? undefined, api)
    } else if (cmd === 'handset') {
      const start = a === 'on'
      assert(start ? s.phoneOff : a === 'off' && !s.phoneOff, '请检查手机开关。')
      assert(cell(s).usable, '屏幕没亮。先捂热手机或充电。')
      s.phoneOff = true
      advance(s, start ? 5 : 3)
      if (s.mode !== 'city') return
      if (!start) note(s, '已关机', '屏幕熄了。收不到来电和消息了。')
      else if (!cell(s).usable) note(s, '开机失败', '屏幕闪了一下，又暗了下去。')
      else {
        delete s.phoneOff
        note(s, '已开机', '等了好一会儿，信号才一格格亮起来。')
        Platform.tick(s, api)
        const missed = missedCall(s, power(s).usable)
        if (missed) note(s, '未接来电', missed.name + ' · ' + clock(missed.time))
      }
    } else if (cmd === 'warm') {
      warm(s)
    } else if (cmd === 'charge') {
      fail('先到街边的充电柜。')
    } else if (cmd === 'fastCharge') {
      Charging.fast(s, a, b, api)
    } else if (cmd === 'bankPlug') {
      Charging.plug(s, a, api)
    } else if (cmd === 'replace') {
      fail('到新湾数码交机送检。')
    } else if (cmd === 'subscribe') {
      const target = typeof b === 'object' && b !== null ? b : { tier: b }
      const tier = target.tier,
        days = target.days
      assert(hasApp(a) && ['1', '2', '3', 1, 2, 3].includes(tier), '请核对服务档位。')
      const q = subscription(s, a, +tier, days)
      assert(q && q.amount > 0, '请核对订阅档位和期限。')
      energy(s, 10, a)
      const detail =
        apps[a][0] + ' · ' + plans[a][q.tier - 1].name + ' · ' + (q.upgrading ? '升级' : q.days + ' 天')
      pay(s, detail, q.amount / 100, true)
      s.subs[a] = { tier: q.tier, until: q.until, ...(q.days === 7 ? {} : { days: q.days }) }
      note(s, '订阅成功', detail + ' · 有效至 ' + when(q.until) + '，到期停用。')
    } else if (cmd === 'open') {
      need(s, a)
      assert(hasApp(a))
      energy(s, apps[a][4], a)
    } else if (cmd === 'stream' || cmd === 'openStream') {
      need(s, 'fun')
      if (cmd === 'openStream') energy(s, apps.fun[4], 'fun')
      Linqin.play(s, a, b, api)
    } else if (cmd === 'record') {
      need(s, 'body')
      const e = s.eaten.at(-1)
      assert(e && e.at + H * 3 > s.t && !s.readings.some((r) => r.at === e.at), '没有可录入的新餐食。')
      energy(s, 12, 'body')
      s.readings.push(e)
      note(s, '知身', e.label + '已记入。')
    } else if (cmd === 'listen') {
      const film = a === 'film'
      need(s, 'fun', film ? 2 : 1)
      assert(s.played !== day(s), '今天的节目已结束。')
      const clip = Nightmail.play(s, film)
      energy(s, film ? 195 : 95, 'fun')
      s.played = day(s)
      advance(s, film ? 60 : 30)
      pleasant(s)
      s.relax = Math.max(s.relax, film ? 90 : 45)
      note(s, film ? '深夜短片' : '林檎来信', clip)
    } else if (cmd === 'borrow' || cmd === 'repay') {
      assert(a === 'app', (cmd === 'borrow' && Solvency.freeze(s)) || '先到泽行总行取号。')
      need(s, 'bank', 2)
      energy(s, 25, 'bank')
      Teller.contract(s, cmd, true, b, api)
    } else fail('没有这个动作。')
  }
  const washTime = (s: State) =>
    (s.loc === 2 ? 100 : 60) + extra(s, 'pipes') + (Pressures.has(s, 'linen') ? 50 : 0) + Winter.utility(s).delay
  const { restore, validSave } = createSaveRules({
    zones,
    plans,
    terms,
    offices,
    power,
    issues,
    orders,
    feelings,
    WorldSeed,
    Places,
    Ledger,
    Benefits,
    Garage,
    Parking,
    Bench,
    Hawker,
    Winter,
    Cargo,
    Blocks,
    Academy,
    Faces,
    validators: [
      Repose,
      LocalHeat,
      CabinAir,
      Clinic,
      Conditioning,
      Solvency,
      Complications,
      AskDesk,
      Energy,
      Exposure,
      Benefits,
      Kitchen,
      Rhinitis,
      Vendor,
      Resale,
      Platform,
      Outfit,
      AIAccount,
      Habits,
      Venues,
      Metabolism,
      Grocer,
      Provisions,
      Retrofit,
      Bench,
      Checkout,
      Workload,
      Stalls,
      Admission,
      Pressures,
      Winter,
      Dispatch,
      StreetCat,
      Purse,
      Power,
      Linqin,
      Charging,
      Frost,
      Garage,
      Supply,
      Pantry,
      Parking,
      Journey,
      Library,
      Moisture,
      Fabrics,
      Physiology,
    ],
  })
  const step = createStep({
    physical,
    action,
    delayFor,
    afterAction,
    note,
    power,
    AIAccount,
    Venues,
    Places,
    Frost,
    StreetCat,
    Haven,
    Camp,
    Hydration,
    Forecourt,
    Linqin,
    Solvency,
    Inn,
    Vendor,
    Garage,
  })
  return {
    measurements,
    coworkers: Checkout.coworkers,
    begin,
    restore,
    openingMinutes,
    officeStart,
    officeLeft,
    officeClosing,
    intel: Insight.intel,
    pressures: Pressures.active,
    washTime,
    winter: Winter.status,
    lodging: Winter.lodging,
    labor: Dispatch.status,
    digital: Purse.digital,
    daylight,
    shelter,
    lowTonight,
    workSinceRest,
    project,
    bedName,
    plans,
    weather,
    outlook,
    seedAt,
    condition,
    environment,
    instrument,
    create,
    validSave,
    portrait,
    curtainPlan,
    visitPlan,
    step,
    delay,
    issues,
    affected,
    extra,
    delayFor,
    bowlPrice,
    chargingTime,
    when,
    day,
    clock,
    minute,
    date,
    forecast,
    road,
    temperature,
    phoneTemp,
    power,
    level,
    offices,
    zones,
    apps,
    beds,
    folds,
    spread,
    bills,
    feelings,
    tired,
    orders,
    jobIssue,
    loadMin,
    haulMinutes,
    shop,
    owned,
    shopKeys,
    localPrice,
    restCost,
    service,
    chargeFee,
    sleepPlan,
    planPrice,
    subscription,
    terms,
    subscriptionTerm,
    holidays,
    pad,
    hm,
    D,
    H,
    end,
  }
}
export type World = ReturnType<typeof createWorld>
