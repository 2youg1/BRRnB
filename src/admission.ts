import { H, D, day, minute, when, clock, hm, end } from './calendar.ts'
import { assertRule } from './rejection.ts'
import type { WorldState } from './state'
export type IndoorPermit = Partial<
  Record<
    | 'visitor'
    | 'paid'
    | 'reopen'
    | 'next'
    | 'seatUntil'
    | 'staff'
    | 'proof'
    | 'work'
    | 'atm'
    | 'study'
    | 'consult',
    number
  >
>
export type AdmissionFloor = { id: number; start: number; finish: number; kind: string; fee: number }
type Floor = AdmissionFloor & { name: string }
type State = WorldState & {
  indoor?: Record<number, IndoorPermit>
  inside?: { direct?: boolean } | null
  docks?: Record<number, number>
}
export type AdmissionGate = {
  grant: number
  admission: number
  direct: boolean
  blocked: boolean
  reason: string
  label: string
  renew: number
} & ({ publicDesk: true; short: boolean } | { publicDesk: false; visitor: boolean; duty: number })
type Test = [name: string, reason?: string | false, go?: string, privateInfo?: boolean]
type Listing = { tests: Test[] }
type Vacancy = {
  zone: number
  academy?: boolean
  start: number
  finish: number
  inside?: boolean
  need?: 'tool' | 'jacket' | 'gloves' | 'experience' | 'badge'
  allowed: boolean
  requirement: string
  listing: Listing
  until: number
}
type Freight = {
  id: string
  count: number
  from: number
  to: number
  type: string
  deadline: number
  open: number
  cost: number
  key: string
  qty: number
}
type Ui = { row(cmd: string, title: string, value: string, fee: string, icon: string): string }
type Dependencies = {
  Blocks: { hubs: Record<number, { name: string; floors: Floor[] }>; here(s: State, z: number): number }
  Streetside: { closing(s: State): number }
  Provisions: { has(s: State, id: string): boolean }
  Shangnanze: { roles: readonly (readonly string[])[] }
  W: {
    zones: readonly (readonly [string, ...unknown[]])[]
    visitPlan(s: State, z: number, i: number): { name: string; open: boolean; start: number; finish: number }
    workSinceRest(s: State): number
    road(s: State, from: number, to: number, loaded: boolean): { fee: number }
    haulMinutes(s: State, j: Freight): number
    loadMin(s: State, j: Freight): number
    tired(s: State): boolean
  }
  Bench: { hiring(s: State, job: string | number): Listing & { task: string; energy: number } }
  Metabolism: { locked(s: State): boolean; stop(s: State): string }
  Garage: { model(s: State): string; arrears(s: State): number }
  Dispatch: { freight(s: State, j: Freight): Listing }
  Supply: { quote(s: State, key: string, qty: number, from: number): { stock: number } }
  Exposure: { warning(s: State): string }
  Physiology: { workDelay(s: State): number }
}
const freeTime: Record<number, number> = { 1: 50, 3: 35, 4: 75, 5: 55, 7: 35, 8: 45, 10: 70, 11: 45 }
const studyTime = 135 * 60
const turn = 45 * 60
const onDuty = (s: State) => !!(s.shift || s.bench || s.labor)
const permit = (s: State, z: number): IndoorPermit => s.indoor?.[z] || {}
const write = (s: State): IndoorPermit => ((s.indoor ??= {})[s.loc] ??= {})
const library = (z: number, id: number) => z === 8 && (id === 2 || id === 4)
const indoorActions = new Set([
  'care',
  'tend',
  'read',
  'study',
  'floor',
  'tenant',
  'meet',
  'pass',
  'badge',
  'clockin',
  'wait',
  'use',
  'sub',
  'record',
  'bankPlug',
])
const phoneActions = new Set([
  'ask',
  'aiPlan',
  'open',
  'subscribe',
  'listen',
  'stream',
  'openStream',
  'handset',
  'replyJob',
])
const remote = (cmd: string, a: unknown) =>
  (cmd === 'dispatch' && a === 'call') ||
  phoneActions.has(cmd) ||
  (cmd === 'wallet' && ['mobile', 'paper', 'bill'].includes(typeof a === 'string' ? a : '')) ||
  (['borrow', 'repay'].includes(cmd) && a === 'app') ||
  (cmd === 'platform' && ['takeout', 'wait', 'drop'].includes(typeof a === 'string' ? a : '')) ||
  (cmd === 'grocer' && a === 'online') ||
  (cmd === 'civic' && ['auto', 'manual', 'online', 'call'].includes(typeof a === 'string' ? a : '')) ||
  (cmd === 'resale' && a === 'contact')
const indoor = (cmd: string, a: unknown) =>
  indoorActions.has(cmd) ||
  remote(cmd, a) ||
  (cmd === 'heatkit' && ['stop', 'liner', 'palm', 'patch'].includes(typeof a === 'string' ? a : ''))
export function createAdmission(deps: Dependencies) {
  function prepare(s: State, cmd: string, a: unknown, b: unknown) {
    if (!s.inside) return
    const portable =
      (cmd === 'wallet' && a === 'cell') ||
      (cmd === 'ration' &&
        ['d82', 'd83'].includes(typeof a === 'string' ? a : '') &&
        b === 'plug' &&
        deps.Provisions.has(s, 'd82'))
    if ((!portable && !indoor(cmd, a)) || (s.inside.direct && remote(cmd, a))) {
      s.inside = null
      return
    }
    const v = s.inside,
      z = s.loc
    if (!Number.isFinite(v.until) || (library(z, v.floor) && !permit(s, z).study && !permit(s, z).consult)) {
      const stamp = write(s)
      if (library(z, v.floor)) {
        stamp.study = Math.min(v.until ?? Infinity, s.t + studyTime)
        v.until = stamp.study
      } else {
        stamp.visitor = s.t + 75 * 60
        stamp.reopen = stamp.visitor + 5 * H
        v.until = stamp.visitor
      }
    }
    if (!v.direct && deps.Streetside.closing(s) <= s.t) s.inside = null
  }
  function voucher(s: State, amount: number) {
    const z = s.loc
    if (!(amount > 0) || !deps.Blocks.hubs[z]) return
    const receipt = write(s)
    const min = amount >= 50 ? 125 : amount >= 20 ? 90 : amount >= 8 ? 65 : 40
    receipt.paid = Math.max(s.t + min * 60, receipt.paid || 0)
    if (s.inside?.zone === z && !library(z, s.inside.floor))
      s.inside.until = Math.max(receipt.paid, s.inside.until || 0)
  }
  function staff(s: State, z: number) {
    const dock = s.docks?.[z] ?? 0
    const punches = s.punches || []
    for (let i = punches.length - 1; i >= 0; i--) {
      const p = punches[i]
      if (p.zone === z && !('academy' in p && p.academy) && !('job' in p && p.job))
        return Math.max(dock, p.at + D)
    }
    return dock
  }
  function deskPlan(usage: IndoorPermit, at: number, closes: number, busy: boolean) {
    const current = usage.study || 0
    const renew = current ? current + turn : 0
    const pending = current <= at && renew > at
    const short = busy || pending
    const old = usage.consult || 0
    const blocked = short && old && old <= at && old + turn > at
    const grant = short ? (old > at ? old : at + 25 * 60) : current > at ? current : at + studyTime
    const admission = Math.min(grant, closes)
    const label = short ? '咨询条' : '免费阅览'
    const next = busy ? old + turn : Math.min(renew, old + turn)
    const reason = blocked ? '这一轮咨询已散。' + clock(next) + ' 可再来。' + (busy ? '也可看五楼。' : '') : ''
    return {
      publicDesk: true as const,
      direct: false,
      short,
      blocked: !!blocked,
      grant,
      admission,
      label,
      reason,
      renew,
    }
  }
  function plan(s: State, z: number, f: AdmissionFloor, travel: number, busy = false) {
    const at = s.t + travel * 60
    const closes = f.start === 0 && f.finish === 24 ? Infinity : s.t - (s.t % D) + f.finish * H
    const usage = permit(s, z)
    if (library(z, f.id)) return deskPlan(usage, at, closes, busy)
    const duty = staff(s, z)
    const paid = usage.paid || 0
    const prior = usage.visitor || 0
    const pass = Math.max(paid, prior)
    const renew = usage.reopen || 0
    const shift = usage.proof === duty ? usage.staff : 0
    const employee = duty > at && (!shift || shift > at)
    const visitor = !employee && pass <= at && renew <= at
    const grant = visitor ? at + freeTime[z] * 60 : prior
    const onlyBusiness = !visitor && pass <= at && !employee
    const admission = Math.min(
      closes,
      Math.max(at, grant, paid, employee ? Math.min(duty, shift || at + 70 * 60) : 0)
    )
    const direct = onlyBusiness && (f.kind === 'job' || f.fee > 0)
    const blocked = onlyBusiness && !direct
    const reason = blocked ? '这轮访客条已用。' + when(renew) + ' 可再进，或凭本区新小票。' : ''
    const label = employee ? '工牌通道' : paid > at ? '小票通行' : direct ? '直达柜台' : '访客条'
    return { visitor, grant, admission, publicDesk: false as const, direct, blocked, reason, label, renew, duty }
  }
  function arrive(s: State, id: number, gate: AdmissionGate) {
    const record = write(s)
    if (gate.publicDesk) record[gate.short ? 'consult' : 'study'] = gate.grant
    if (!gate.publicDesk && gate.visitor) {
      record.visitor = gate.grant
      record.reopen = gate.grant + 5 * H
    }
    if (!gate.publicDesk && gate.label === '工牌通道' && record.proof !== gate.duty) {
      record.staff = s.t + 70 * 60
      record.proof = gate.duty
    }
    s.inside = { zone: s.loc, floor: id, until: gate.admission, direct: gate.direct }
  }
  function occupy(s: State, minutes: number) {
    if (!s.inside || library(s.loc, s.inside.floor)) return
    s.inside.until = Math.max(s.inside.until || 0, s.t + minutes * 60)
    delete s.inside.direct
  }
  function reading(s: State, id: number, at: number, busy: boolean, finish: number, min = 60) {
    const room = id === 2 ? '二楼' : '五楼'
    if (at + min * 60 > s.t - (s.t % D) + finish * H)
      return min === 60 ? '离闭馆不足一小时。' : '离闭馆不足 ' + min + ' 分钟。'
    if (busy) return '二楼满座，只接待短时咨询。五楼 09:00–18:00 可借阅。'
    const record = permit(s, 8)
    const end = record.study || 0
    if (end && end <= at && end + turn > at) return '两层共用阅览条。' + clock(end + turn) + ' 可再登记。'
    const here = deps.Blocks.here(s, 8) === id
    const until = here ? (s.inside?.until ?? Infinity) : end > at ? end : at + studyTime
    if (here && record.consult === until && until !== end) return '咨询条不能占座。换层或重新登记阅览。'
    if (at + min * 60 > until)
      return (
        room +
        '本轮余 ' +
        Math.max(0, Math.floor((until - at) / 60)) +
        ' 分钟。' +
        clock(until + turn) +
        ' 可再登记。'
      )
    return ''
  }
  function breakSite(s: State) {
    const z = s.loc
    if (s.journey) return { name: '服务区门厅', open: true }
    if (!Number.isInteger(z)) return { name: '门厅', open: true }
    const bench = deps.Blocks.hubs[z]?.floors.find((f) => f.kind === 'bench')
    if (bench) return { name: bench.name, open: true, bench }
    const places = deps.Shangnanze.roles[z].flatMap((role, i) =>
      ['board', 'warm'].includes(role) ? [deps.W.visitPlan(s, z, i)] : []
    )
    const fallback = places[0]
    const stop = minute(s) + 35
    const venue = places.find((v) => v.open && stop <= v.finish * 60)
    if (venue) return { name: venue.name, open: true }
    if (!fallback) return { name: '门厅', open: false, reason: '这条街没有借座的门厅。' }
    const next = places.reduce((a, v) => (v.start < a.start ? v : a))
    return { name: next.name, open: false, reason: next.name + '已停借，' + hm(next.start * 60) + ' 开门。' }
  }
  function breakPlan(s: State) {
    const desk = permit(s, s.loc)
    const until = desk.next || 0
    const seat = !!s.inside && !s.inside.direct && deps.Streetside.closing(s) >= s.t + 35 * 60
    const duty = onDuty(s)
    const staffBreak = duty && (desk.work === undefined || s.workMinutes >= desk.work + 90)
    const site = breakSite(s)
    const guest = site.bench && !seat && !duty ? plan(s, s.loc, site.bench, 0) : null
    const available = guest && !guest.blocked && guest.admission >= s.t + 35 * 60
    const free = seat || staffBreak || (s.t >= until && (!guest || available))
    const paid = desk.seatUntil || 0
    const full = !free && !duty && !s.journey && s.t < paid
    const reason =
      seat || duty
        ? ''
        : !site.open
          ? (site.reason ?? '')
          : full
            ? '下轮借座 ' + when(paid) + '，这一轮已经坐过了。'
            : ''
    const fee = free || reason ? 0 : minute(s) < 360 || minute(s) >= 1320 ? 9 : 5
    const where = seat ? '室内' : duty ? '工间休息室' : site.name
    const text =
      reason ||
      (seat
        ? '在本轮通行时间内'
        : staffBreak
          ? '用工间休息条，做满 90 分钟补一张'
          : free
            ? '挡风，缓一缓手冷'
            : '临时座 · 一轮一张')
    return {
      where,
      fee,
      until,
      seat,
      staffBreak,
      text,
      open: !reason,
      reason,
      guest: available ? guest : null,
      bench: site.bench?.id,
    }
  }
  function rest(s: State, choice: string, api: { pay(s: State, title: string, fee: number): void }) {
    const q = breakPlan(s)
    assertRule(q.open, q.reason)
    if (q.fee) api.pay(s, q.where + ' · ' + choice, q.fee)
    if (q.seat || s.journey) return
    const pass = write(s)
    if (q.fee) {
      pass.seatUntil = s.t + 100 * 60
      return
    }
    if (q.staffBreak) pass.work = s.workMinutes || 0
    else if (q.guest && q.bench != null) arrive(s, q.bench, q.guest)
    pass.next = s.t + 5 * H
  }
  const atmInside = (s: State, fee: number) => !!fee || s.t >= (permit(s, s.loc).atm || 0)
  function atm(s: State, fee: number) {
    const indoor = atmInside(s, fee)
    if (indoor && !fee) write(s).atm = s.t + 30 * 60
    return indoor
  }
  function valid(s: State) {
    const ok = (v: unknown) => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 && v <= s.t + 2 * D
    const fields = [
      'visitor',
      'paid',
      'reopen',
      'next',
      'seatUntil',
      'staff',
      'proof',
      'work',
      'atm',
      'study',
      'consult',
    ]
    if (
      s.indoor &&
      Object.entries(s.indoor).some(
        ([z, r]) =>
          !Object.hasOwn(deps.W.zones, z) ||
          !r ||
          Array.isArray(r) ||
          typeof r !== 'object' ||
          Object.entries(r).some(([k, v]) => !fields.includes(k) || !ok(v))
      )
    )
      return false
    return (
      !s.inside ||
      ((s.inside.until === undefined || ok(s.inside.until)) &&
        (s.inside.direct === undefined || typeof s.inside.direct === 'boolean'))
    )
  }
  function ticket(s: State, ui: Ui) {
    if (!s.inside) return ''
    const f = deps.Blocks.hubs[s.loc].floors[s.inside.floor]
    const until = deps.Streetside.closing(s)
    const short = library(s.loc, f.id) && permit(s, 8).consult === until
    return ui.row(
      'nav:hub:' + s.loc + ':' + f.id,
      deps.Blocks.hubs[s.loc].name + ' · ' + f.name,
      s.inside.direct
        ? '凭条直接办事，不可久留'
        : Number.isFinite(until)
          ? (short ? '咨询至 ' : '可停留至 ') + when(until)
          : '营业中',
      '',
      'clock'
    )
  }
  function decision(title: string, tests: Test[]) {
    const checks = tests.map(([name, reason, go, privateInfo]) => ({
      name,
      ok: !reason,
      reason: reason || '',
      go,
      privateInfo,
    }))
    const failed = checks.filter((q) => !q.ok)
    return { title, checks, failed, open: !failed.length, reason: failed[0]?.reason || '' }
  }
  function roster(listing: Listing) {
    return listing.tests.map<Test>(([label, reason, go]) => [
      label,
      reason,
      go,
      ['本批工票', '当日排班', '五日轮班'].includes(label),
    ])
  }
  function site(s: State, j: Vacancy) {
    const z = j.zone,
      night = !!j.academy,
      d = day(s),
      h = minute(s) / 60
    const assignment = deps.Bench.hiring(s, night ? 'academy' : z)
    const date = (s.punches || []).some((p) => p.day === d)
    const wrongTime = h < j.start || h >= j.finish
    const building = deps.Blocks.hubs[z]
    const room = j.inside ? building.floors[0].name : ''
    const tests: Test[] = [
      [
        '报到街区',
        s.mode !== 'city' ? '还没开始报到。' : s.loc !== z ? '先到' + deps.W.zones[z][0] + '。' : '',
        'nav:area:' + z,
      ],
      [
        '当班状态',
        s.shift ? '先交班。' : s.loaded || s.job ? '先处理手上的工单。' : '',
        s.shift ? 'nav:shift' : 'nav:job',
      ],
      ['身体状态', deps.Metabolism.locked(s) && deps.Metabolism.stop(s), 'nav:care'],
      ['当天工牌', date && '今天已经领过一张工牌。明天再来。', 'nav:rest'],
      ['上班间隔', deps.W.workSinceRest(s) > 240 && '上一班还没歇过来，先睡一觉。', 'nav:rest'],
      ['登记时段', wrongTime && '登记时间 ' + hm(j.start * 60) + '–' + hm(j.finish * 60) + '。'],
    ]
    if (j.need) {
      const help = {
        tool: ['北岸工业园有工具箱。', 'nav:area:0'],
        jacket: ['大学城有外套。', 'nav:area:8'],
        gloves: ['北岸工业园有劳保手套。', 'nav:area:0'],
        experience: [
          '还差 ' + Math.max(0, 2 - s.workDays.length) + ' 天。可从本区理货开始。',
          'nav:area:' + s.loc,
        ],
        badge: ['到候机楼场内器材室，培训 55 分钟，工本费 ¥28。', j.inside ? 'nav:hub:10:0' : ''],
      }[j.need]
      tests.push([j.requirement, !j.allowed && help[0], help[1]])
    }
    tests.push(...roster(j.listing))
    if (building && !night && s.loc === z)
      tests.push(['报到楼层', j.inside && '到' + room + '报到。', 'nav:hub:' + z + ':0'])
    tests.push(['交班期限', j.until > end && '这班跨季，已不招人。', 'nav:jobs'], ...assignment.tests)
    return { ...decision(assignment.task, tests), energy: assignment.energy, night }
  }
  function freight(s: State, j: Freight, stage = 'load') {
    const booked = stage === 'load'
    const assign = deps.Bench.hiring(s, j.count ? 'drive' : 'local')
    const place = 'nav:area:' + j.from
    const vehicle = deps.Garage.model(s)
    const tests: Test[] = [
      [
        '可接新单',
        s.job && s.job.id !== j.id ? '先处理手上的工单。' : s.shift ? '先交班。' : '',
        s.shift ? 'nav:shift' : 'nav:job',
      ],
      ['身体状态', deps.Metabolism.locked(s) && deps.Metabolism.stop(s), 'nav:care'],
      ...roster(deps.Dispatch.freight(s, j)),
    ]
    if (j.count)
      tests.push(
        ['车款无逾期', deps.Garage.arrears(s) > 0 && '有到期车款，先补齐才能接货。', 'nav:garage'],
        ['货车在手', vehicle === 'none' && '没有可用的货车。', 'nav:garage']
      )
    tests.push([
      '连续工时',
      deps.W.workSinceRest(s) >= 475 && '连续作业太久，工头不肯再放车。先睡一觉。',
      'nav:rest',
    ])
    if (j.type === 'supply')
      tests.push([
        '货源在库',
        deps.Supply.quote(s, j.key, 1, j.from).stock < j.qty && '这批货已由其他司机运走，可以退单。',
        'nav:supply',
      ])
    tests.push(['登记截止', s.t >= j.deadline && '本单已经过了登记时间。'])
    if (booked) {
      tests.push(
        ['到达工位', s.loc !== j.from && '提货地点在' + deps.W.zones[j.from][0] + '。', place],
        ['开工时间', minute(s) < j.open * 60 && hm(j.open * 60) + ' 开工，现场还没到人。']
      )
      if (j.type === 'clean')
        tests.push(['货厢无异味', s.odor >= 2 && '这批床单怕串味，到沿河洗车。', 'nav:area:2'])
      if (j.type === 'lock') tests.push(['车门封签', s.door >= 4 && '锁扣又弹开了。先把车门修好。', 'nav:cargo'])
      const road = j.count && vehicle !== 'none' ? deps.W.road(s, j.from, j.to, true).fee : 0
      const advance = j.cost + road
      if (advance)
        tests.push([
          '垫付 ¥' + advance + (road ? ' · 含出车 ¥' + road : ''),
          s.l.cash < advance * 100 && '垫付款不足。',
          'nav:wallet',
        ])
      tests.push(['班前补给', deps.Exposure.warning(s), 'nav:care'])
      const min =
        deps.W.haulMinutes(s, j) +
        deps.W.loadMin(s, j) +
        (deps.W.tired(s) ? 0 : 30) +
        20 -
        deps.Physiology.workDelay(s)
      tests.push(['交付期限', s.t + min * 60 > end && '收货方已经跨季休业。'])
    }
    tests.push(...assign.tests)
    return decision(booked ? assign.task : '留单核验', tests)
  }
  function card(review: ReturnType<typeof decision> & { night?: boolean; energy?: number }, remote = false) {
    const shown = review.checks.filter((q) => !remote || !q.privateInfo)
    const passed = shown.filter((q) => q.ok)
    const failed = shown.filter((q) => !q.ok)
    const heading = remote ? '出发前自查' : review.title
    const next: Record<string, string> = {
      dispatch: '劳务窗口',
      care: '补给休息',
      hub: '去楼里',
      rest: '找住处',
      area: '看街区',
      cargo: '整理货厢',
      job: '看工单',
      shift: '回当班',
      supply: '进货簿',
      battery: '给手机充电',
      wallet: '钱包',
      jobs: '看招工纸',
      garage: '车行',
    }
    const used = new Set<string>()
    const link = (go?: string) => {
      if (!go || used.has(go)) return ''
      used.add(go)
      return '<button data-go="' + go + '">' + (next[go.split(':')[1]] || '查看') + ' ›</button>'
    }
    const power = review.energy
      ? review.night
        ? '签到需要手机照亮楼梯。'
        : '签到需要手机拍照上传。'
      : review.night
        ? '手电筒已开，不用手机照明。'
        : ''
    return (
      '<section class="job-stamp' +
      (failed.length ? ' job-hold' : '') +
      '">' +
      '<details><summary><span>' +
      heading +
      '</span><b>通过 ' +
      passed.length +
      ' / ' +
      shown.length +
      '</b></summary><div>' +
      passed.map((q) => '<span>' + q.name + '</span>').join('') +
      '</div></details>' +
      (power ? '<p>' + power + '</p>' : '') +
      failed
        .map(
          (q) => '<div class="job-gap"><span><b>' + q.name + '</b>' + q.reason + '</span>' + link(q.go) + '</div>'
        )
        .join('') +
      '</section>'
    )
  }

  return Object.freeze({
    site,
    freight,
    card,
    voucher,
    staff,
    plan,
    arrive,
    occupy,
    rest,
    breakPlan,
    ticket,
    valid,
    reading,
    prepare,
    remote,
    indoor,
    atm,
    atmInside,
  })
}
export type AdmissionApi = ReturnType<typeof createAdmission>
