import { H, end, when, clock } from './calendar.ts'
import { assertRule as assert } from './rejection.ts'
import type {
  WorkState as State,
  WorkUi as Ui,
  BenchState as Bench,
  WorkCab,
  WorkRoad,
  Freight,
} from './work-state'
import type { createTasks, TaskJob } from './tasks'
import type { createTrades } from './trades'
type Tasks = ReturnType<typeof createTasks>
type Point = Parameters<Tasks['make']>[0]
type Api = Omit<import('./energy').TravelActions, 'note'> & {
  note(this: void, s: State, title: string, message: string): void
  timed(this: void, s: State, key: 'workMinutes', minutes: number): void
  finish(this: void, b: Bench, s: State): void
}
type Hiring = number | 'academy' | 'local' | 'drive'
type RoadJob = State & { bench: Bench; job: Freight & { route: WorkRoad } }
type Services = {
  W: {
    power(s: State): { charge: number; usable: number }
    weather(s: State, t: number, z: number): { feel: number }
    shopKeys(s: State): string[]
    forecast(s: State): { low: number }
  }
  Outfit: { effects(s: State): { gloves: boolean; warm: number; knee: number; light: number } }
  Frost: { impaired(s: State): boolean }
  Physiology: { fatigue(s: State): { sleepy: number }; buttons(s: State, ui: Ui): string }
  Driving: {
    active(s: State): boolean
    freight(s: State, min: number): void
    validFreight(s: State, min: number): boolean
    steer(
      s: State,
      a: string,
      api: Api,
      advance: (s: State, min: number, api: Api, extra?: number) => void,
      min: number
    ): string | void
    report(cab: WorkCab): string
  }
  Trades: ReturnType<typeof createTrades>
  Academy: { offer(s: State, pick: number): number }
  Tasks: Tasks
  Garage: { drive(s: State, min: number, km: number): void }
  Dispatch: { mark(s: State, note: Api['note'], retire?: boolean): string | undefined }
  Exposure: { warning(s: State): string; view(s: State, ui: Ui): string }
  screens: {
    Workdesk: Pick<import('./workdesk').WorkdeskApi, 'handoff'>
    Cockpit: import('./journey').RoadViews['Cockpit']
  }
  Journey: { freight(s: State): string }
}
const active = (s: State) => {
  const b = s.bench
  assert(b, '请先做完这一段。')
  return b
}
export function createBench(services: Services) {
  const ticket = (s: State) => s.shift || (s.loaded ? s.job : null)
  const duties = [
    ['分清量规刻线', 'eyes hands dry'],
    ['搬冻虾上秤', 'hands back meal heat'],
    ['翻转大幅床单', 'hands back'],
    ['夜里上梯贴字', 'eyes back alert'],
    ['辨认失物编号', 'eyes hands'],
    ['拍回单传给司机', 'eyes charge alert'],
    ['扶住船壳拓板', 'hands back meal'],
    ['端稳热汤盘', 'hands dry back'],
    ['揭开薄纸旧刊', 'dry eyes hands'],
    ['握锹清雪', 'grip heat back meal'],
    ['扫描行李号码', 'eyes hands alert'],
    ['接灯线拧卡口', 'dry grip hands alert'],
    ['在雪里喊站名', 'voice heat'],
    ['扛袋上粮台', 'dry back meal'],
    ['对齐旧砖花纹', 'eyes back hands'],
    ['核对楼层收据', 'dry eyes charge'],
    ['叫号补空座', 'eyes voice'],
    ['看清车号尾字', 'eyes charge heat'],
    ['点齐玻璃样板', 'grip back hands meal'],
    ['登记借还页', 'dry eyes voice'],
    ['抽取教学底片', 'dry eyes hands'],
    ['挑筐下坡', 'heat back meal'],
    ['抄冷库温表', 'heat eyes charge'],
    ['逐字校对字模', 'eyes dry alert'],
  ]
  const specific = {
    academy: ['夜巡签到', 'coat light alert meal'],
    drive: ['装卸与驾驶', 'eyes back alert'],
    local: ['按号拣货', 'hands back'],
  }
  function hiring(s: State, job: Hiring) {
    const [task, checks] = typeof job === 'number' ? duties[job] : specific[job]
    const p = s.physio
    const wear = services.Outfit.effects(s)
    const care = 'nav:care'
    const tests: [string, string, string][] = []
    let energy = 0
    const add = (label: string, failed: boolean, hint: string, link = care) =>
      tests.push([label, failed ? hint : '', link])
    const gloves = s.items.gloves || wear.gloves
    const warm = s.items.jacket || wear.warm >= 2
    const power = (label: string, message: string) => {
      const phone = services.W.power(s)
      const cold = phone.charge >= energy && phone.usable < energy
      const remedy = s.phoneOff
        ? '手机已关机，先开机再报到。'
        : cold
          ? '电量受冷，先放内袋捂热 20 分钟，再查可用电量。'
          : '手机电量不足，先充电再报到。'
      add(label, phone.usable < energy, message + remedy, 'nav:battery')
    }
    if (typeof job === 'number' && checks.includes('heat') && job !== 9 && job !== 17) {
      const wind = services.W.weather(s, s.t, job).feel
      if (wind <= -12)
        add(warm ? '防寒层齐备' : '低温工装', !warm, task + '要穿外套，或配齐保暖衣物。', 'nav:area:8')
    }
    for (const key of checks.split(' ')) {
      switch (key) {
        case 'eyes':
          add('辨读细字', (p?.eyes ?? 0) >= 68, task + '要看清细节。先停下望远，再试一次。')
          break
        case 'hands':
          add(
            '手指灵活',
            (s.frost?.numb || 0) >= 55 || (s.chill ?? 0) >= 90,
            task + '要用手。到门厅暖手，等指尖能使力再来。'
          )
          break
        case 'dry':
          add('干燥衣袖', (p?.wet ?? 0) >= 58, task + '怕沾水。借门厅晾干袖口。')
          break
        case 'back':
          add('弯腰抬臂', (p?.stiff || 0) * wear.knee >= 74, task + '得转得动身。先活动肩背。')
          break
        case 'meal':
          add(
            '班前进食',
            s.t - (s.lastMeal ?? s.t) >= 18 * H || (p?.reserve ?? 100) < 15,
            task + '不能硬撑。先吃些东西，没缓过来就休息。'
          )
          break
        case 'heat':
          add(
            '挡风保暖',
            (s.chill ?? 0) >= 82 || services.Frost.impaired(s),
            task + '还得在外面站。先暖身，等哆嗦缓下来。'
          )
          break
        case 'alert':
          add(
            '能保持清醒',
            (p?.debt || 0) >= 63 || services.Physiology.fatigue(s).sleepy >= 83,
            task + '容不得走神。先歇一阵，困意重就睡一觉。'
          )
          break
        case 'voice':
          add('能持续喊话', (s.thirst ?? 0) >= 78, task + '得让人听见。嗓子太干，先喝点水。')
          break
        case 'grip':
          add(
            gloves && wear.gloves ? '棉手套在用' : '防护手套',
            !gloves,
            task + '得护手。穿上劳保手套或戴好棉手套。',
            'nav:area:' + (services.W.shopKeys(s).includes('gloves') ? s.loc : 0)
          )
          break
        case 'coat':
          if (services.W.forecast(s).low <= -8)
            add('巡逻外套', !warm, '今晚转冷。带外套或配齐保暖衣物。', 'nav:area:8')
          break
        case 'light':
          energy = wear.light < 1 ? 0 : 90
          if (energy) power('手机照明', '夜巡也可以用手电筒。')
          else add('手电照明', false, '')
          break
        case 'charge':
          energy = 65
          power('手机可用电量', '领工牌要拍照上传。')
          break
      }
    }
    return { task, tests, energy }
  }

  function open(s: State) {
    const p = ticket(s)
    if (p && !p.attendance) p.attendance = { start: s.t, work: s.workMinutes || 0, shelter: 0 }
  }
  function restore(s: State) {
    if (!byRoad(s) || s.bench.cabVersion !== undefined) return
    if (s.bench.cab !== undefined) s.bench.cabVersion = 1
    else if (s.job.roadSpent === undefined) services.Driving.freight(s, roadTime(s))
  }
  function valid(s: State) {
    const a = ticket(s)?.attendance
    if (byRoad(s)) {
      if (s.bench.cabVersion !== 1 || !services.Driving.validFreight(s, roadTime(s))) return false
      if (
        s.mode !== 'end' &&
        (!a || s.job.loadSpent === undefined || s.workMinutes - a.work < s.job.loadSpent + worked(s))
      )
        return false
    } else if (s.bench?.cab !== undefined || s.bench?.cabVersion !== undefined) return false
    const first = s.shift && !s.shift.academy ? s.shift.first : undefined
    if (
      first !== undefined &&
      !(Number.isSafeInteger(first) && first > 0 && s.shift && first < services.Trades.all[s.shift.zone]?.min)
    )
      return false
    if (a === undefined) return true
    return (
      !!a &&
      [a.start, a.work, a.shelter].every((n) => Number.isSafeInteger(n) && n >= 0) &&
      a.start <= s.t &&
      a.work <= s.workMinutes &&
      (s.t - a.start) / 60 >= s.workMinutes - a.work + a.shelter
    )
  }
  function attendance(s: State) {
    const p = ticket(s),
      a = p?.attendance
    const grace = p && 'academy' in p && p.academy ? 165 : p && 'count' in p && p.count ? 135 : 120
    const idle = a ? Math.max(0, Math.floor((s.t - a.start) / 60 - (s.workMinutes - a.work) - a.shelter)) : 0
    const over = Math.max(0, idle - grace)
    const rate = 100 - Math.min(70, Math.floor(over / 4))
    return { grace, idle, over, rate, missed: over >= 280 }
  }
  function protect(s: State, min: number) {
    const a = ticket(s)?.attendance
    if (a) a.shelter += Math.min(min, attendance(s).idle)
  }
  function notice(s: State) {
    const { idle, grace, over, rate, missed } = attendance(s)
    const money = s.loaded && s.job?.cost ? '净件钱' : '件钱'
    const left = grace - idle
    const remaining =
      (left >= 60 ? Math.floor(left / 60) + ' 时' : '') + (left % 60 ? ' ' + (left % 60) + ' 分' : '')
    if (over) {
      const p = ticket(s),
        b = s.bench
      let preview = ''
      if (s.loaded && s.job) preview = '回单 ¥' + pay(s, s.job.gross, s.job.cost).gross
      else if (b?.command === 'patrol' && p && 'academy' in p && p.academy && p.pick !== undefined)
        preview = '交班 ¥' + services.Academy.offer(s, p.pick)
      else if (b?.command === 'clockout') preview = '最多 ¥' + services.Trades.options(s)[Number(b.a)].gross
      return (
        (missed ? '错过交班，替班人接手。' : '超时 ' + over + ' 分 · ') +
        money +
        '按 ' +
        rate +
        '% 计' +
        (preview ? '，' + preview : '') +
        '。'
      )
    }
    return '休息余 ' + (remaining.trim() || '0 分') + ' ／ 避寒不计'
  }
  function pay(s: State, amount: number, cost = 0) {
    const { over, rate, missed } = attendance(s)
    const gross = Math.max(1, Math.round(amount - (Math.max(0, amount - cost) * (100 - rate)) / 100))
    const text =
      rate === 100
        ? ''
        : (missed ? '错过交班，替班人分走了一部分件钱。' : '') +
          '休息超出 ' +
          over +
          ' 分钟，' +
          (cost ? '垫款照还，净' : '') +
          '件钱按 ' +
          rate +
          '% 计，少 ¥' +
          (amount - gross) +
          '。'
    return { gross, text }
  }
  const segments = (duration: number) => Math.max(1, Math.ceil(duration / 120))
  const current = (s: Point, b: Omit<Bench, 'task'>) =>
    services.Tasks.make({ ...s, t: b.started }, b.job, b.stage + b.step)
  function start(s: State, command: string, a: string | number | null, duration: number, job: TaskJob) {
    open(s)
    const stage = s.shift?.stage || 0
    if (job.kind === 'drive' || job.kind === 'local') job = { ...job, edition: 2 }
    const b: Omit<Bench, 'task'> = {
      command,
      a: a ?? null,
      duration,
      job,
      started: s.t,
      segments: segments(duration),
      stage,
      step: 0,
      misses: 0,
      feedback: '',
    }
    s.bench = { ...b, task: current({ ...s, bench: b }, b) }
    if (byRoad(s)) services.Driving.freight(s, roadTime(s))
  }
  const chunk = (b: Bench) =>
    Math.floor((b.duration * (b.step + 1)) / b.segments) - Math.floor((b.duration * b.step) / b.segments)
  const byRoad = (s: State): s is RoadJob =>
    !!(s.bench?.job?.kind === 'drive' && s.job?.stow && s.job.route && s.job.from !== s.job.to)
  function roadTime(s: State) {
    const b = s.bench
    assert(b && s.job?.route, '没有在途工单。')
    const min = s.job.route.min
    const last = b.step + 1 === b.segments
    const share = b.segments === 1 ? min : !b.step ? Math.ceil(min / 2) : last ? Math.floor(min / 2) : 0
    return Math.max(0, Math.min(share, chunk(b) - 1 - (last ? 12 * s.job.count : 0)))
  }
  const driven = (s: State) => (active(s).cab?.done ? roadTime(s) : active(s).cab?.axle?.paid || 0)
  const worked = (s: State) => {
    const b = active(s)
    return Math.floor((b.duration * b.step) / b.segments) + driven(s)
  }
  function onRoad(s: State, min: number, api: Api, extra?: number) {
    const t = s.t
    s.labor = 'drive'
    s.transit = true
    api.timed(s, 'workMinutes', min)
    delete s.labor
    delete s.transit
    if (extra && s.t - t === min * 60) services.Garage.drive(s, min, extra)
  }
  const reviewing = (b?: Bench | null) => b?.command === 'clockout' && b.step === 0
  function environment(b: Bench) {
    if (b.job.kind === 'drive') return 'drive'
    if (b.job.kind === 'academy') return b.command === 'patrol' && b.step === 0 ? 'outside' : 'inside'
    return [1, 6, 9, 13, 17, 18, 21].includes(b.job.zone) ? 'outside' : 'inside'
  }
  function retire(s: State, note: Api['note']) {
    services.Dispatch.mark(s, note, true)
    if (s.job) {
      if (s.job.type === 'supply') {
        assert(s.supply && s.job.qty !== undefined, '运单缺少件数。')
        s.supply.waste += s.job.qty
      }
      s.done.push(s.job.id)
      s.loaded = false
      s.job = null
    }
    s.bench = null
    s.shift = null
    s.inside = null
    note(s, '提前收工', '把手里的活交给替班人。这班没有结算，已经垫的钱也拿不回来了。')
  }
  function act(s: State, cmd: string, a: number | string, api: Api) {
    const { note, timed, finish } = api
    const b = s.bench
    if (cmd === 'retire') {
      assert(b || s.shift, '这会儿没有班。')
      return retire(s, note)
    }
    assert(b, '请先做完这一段。')
    const warning = services.Exposure.warning(s)
    assert(!warning, warning)
    if (services.Driving.active(s)) {
      assert(cmd === 'drive', '手还握着方向盘，先把这段路开过去。')
      if (services.Driving.steer(s, String(a), api, onRoad, roadTime(s)) === 'passed') {
        assert(b.cab, '没有在途工单。')
        b.cab.done = true
        if (s.mode === 'city') note(s, '货运途中', services.Driving.report(b.cab))
      }
      return
    }
    assert(cmd === 'task', '请先做完这一段。')
    const grade = services.Tasks.grade(b.task, a)
    assert(grade, '请在面前的台子上选一项。')
    const penalty = grade.ok ? 0 : 15
    b.feedback = grade.reply + (penalty ? '　返工多花了 15 分钟。' : '')
    if (penalty) {
      s.effort = (s.effort || 0) + 20
      b.misses++
      b.feedback += services.Dispatch.mark(s, note)
    }
    const min = chunk(b) - driven(s) + penalty
    s.labor = environment(b)
    const unload =
      b.job.kind === 'drive' && s.job && b.step + 1 === b.segments ? Math.min(min, 12 * s.job.count) : 0
    const within = s.t + (min - unload) * 60 <= end
    timed(s, 'workMinutes', min - unload)
    delete s.labor
    b.step++
    note(s, b.task.title, b.feedback)
    if (!within || s.failure || (s.mode === 'end' && b.step < b.segments)) return
    if (b.step === b.segments) {
      if (s.shift) s.shift.stage = b.stage + b.step
      s.bench = null
      finish(b, s)
    } else {
      b.started = s.t
      b.task = current(s, b)
      if (byRoad(s)) services.Driving.freight(s, roadTime(s))
    }
  }
  const handoff = (s: State) => s.bench?.job.kind === 'drive' && !services.Driving.active(s)
  function view(s: State, ui: Ui, badge = '') {
    const b = active(s)
    const { note, row, line, timeLeft } = ui
    const warning = services.Exposure.warning(s)
    const jobLabel = { outside: '露天', inside: '室内', drive: '在途' }[environment(b)]
    const pending = reviewing(b)
    const offer = b.command === 'clockout' ? services.Trades.options(s)[Number(b.a)] : null
    const driving = services.Driving.active(s)
    const urgent = driving && !!warning
    const status =
      (driving ? '' : line(b.job.name, when(s.t))) +
      '<div class="workline" aria-hidden="true">' +
      Array.from(
        { length: pending ? 1 : b.segments },
        (_, i) => '<i class="' + (i < b.step ? 'past' : i === b.step ? 'now' : '') + '"></i>'
      ).join('') +
      '</div>' +
      (pending && offer
        ? line(jobLabel + '　待复核', '常规 ' + timeLeft(offer.min))
        : line(
            jobLabel + '　第 ' + (b.step + 1) + ' 段，共 ' + b.segments + ' 段',
            '本段 ' + timeLeft(chunk(b) - driven(s))
          )) +
      (offer && !pending && s.shift && !s.shift.academy && s.shift.hit
        ? note('复核单退回，返工多留 ' + offer.late + ' 分钟。')
        : '') +
      (b.feedback && !handoff(s) ? note(b.feedback) : '')
    const rest = services.Exposure.view(s, ui)
    const care = services.Physiology.buttons(s, ui) + row('retire', '提前收工', '放弃本班收入，垫付款不退')
    if (handoff(s))
      return services.screens.Workdesk.handoff(
        s,
        warning ? rest : services.Tasks.view(b.task),
        badge + status + note(notice(s)) + (warning ? '' : rest) + care,
        warning
      )
    const log =
      (driving && s.job ? line(b.job.name + '　' + s.job.count + ' 笼', clock(s.t)) : '') +
      (urgent ? rest : '') +
      status +
      note(notice(s)) +
      (driving ? '' : services.Journey.freight(s)) +
      (warning || driving ? '' : services.Tasks.view(b.task)) +
      (urgent ? '' : rest) +
      care
    return driving ? services.screens.Cockpit.logbook(s, services.Journey.freight(s), log, urgent) : log
  }
  return {
    handoff,
    hiring,
    retire,
    start,
    act,
    view,
    reviewing,
    environment,
    segments,
    current,
    worked,
    restore,
    open,
    valid,
    protect,
    notice,
    pay,
    attendance,
  }
}
