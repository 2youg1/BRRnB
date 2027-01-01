import { D, H, date, minute, officeLeft, officeStart, openingMinutes } from './calendar.ts'
import type { OpeningScene } from './calendar'
import type { CommandName } from './commands'
import { assertRule, reject } from './rejection.ts'
import type { Incident, LedgerState, Scenario, Seed, SeedApi, StartSettings, WorldState } from './state'

type Note = (s: WorldState, title: string, text: string) => void
type OpeningRules<P> = {
  physical: P
  note: Note
  schedule: (seed: Seed) => Incident[]
  advance: (s: WorldState, minutes: number) => void
  timed: (s: WorldState, key: 'travelMinutes', minutes: number) => void
  WorldSeed: SeedApi
  L: {
    create(): LedgerState
    post(l: LedgerState, id: string, label: string, cents: number, at: number, notes?: number): boolean
    earn(l: LedgerState, id: string, label: string, cents: number, at: number): boolean
    installment(cents: number): number
  }
  Power: {
    create(): WorldState['p']
    use(p: WorldState['p'], amount: number, temperature: number): void
    fill(p: WorldState['p']): void
  }
  Benefits: {
    open(s: WorldState, settings: StartSettings): void
    restore(s: WorldState): void
    leave(s: WorldState, note: Note): void
  }
  Pressures: { draw(seed: Seed, draw: SeedApi['at']): WorldState['pressureTable'] }
  Checkout: { missing(s: WorldState, item: string): { name: string } | null | undefined }
  AIAccount: { carry(s: WorldState): void; suspend(s: WorldState): void }
  Parking: { arrive(s: WorldState, zone: number | null, physical: P): void }
  Supply: { tick(s: WorldState): void }
  Winter: { status(s: WorldState, zone: number): { price: number } }
  Pantry: { add(s: WorldState, count: number, source: string): void }
}

const following: Record<OpeningScene, OpeningScene | null> = {
  morning: 'commute',
  commute: 'meeting',
  meeting: 'agenda',
  agenda: 'roster',
  roster: 'result',
  result: null,
  kick: 'return',
  return: 'door',
  door: 'locked',
  locked: 'call',
  call: 'reply',
  reply: null,
}

type OfficeItem = readonly [name: string, description: string, minutes: number, shelf: string]
export const offices = {
  bag: ['旧睡袋', '夜班轮用的中空棉睡袋。得重新卷。', 24, 'locker'],
  jacket: ['加绒外套', '抓绒里衬。胸前绣着厂名。', 18, 'locker'],
  gloves: ['劳保手套', '掌心止滑，胶粒还没磨平。', 8, 'locker'],
  scarf: ['针织围巾', '羊毛混纺，能把领口堵严。', 12, 'locker'],
  tool: ['工具箱', '扳手、钳子和油。要占一格货厢。', 26, 'tools'],
  liner: ['防水内衬', '剪好尺寸铺上车。装鱼不怕漏。', 16, 'tools'],
  cloth: ['擦水布', '超细纤维，擦车窗、吸积水。', 5, 'tools'],
  mesh: ['隔潮网', '铺在床垫下，隔开潮地板。', 19, 'tools'],
  cup: ['搪瓷杯', '杯口有个磕痕。带去面摊省餐盒。', 6, 'desk'],
  food: ['红豆面包', '早点多买了一只。还没拆封。', 4, 'desk'],
  meals: ['应急便当', '米饭配豆干，两份，标期九天。', 13, 'desk'],
  heat: ['取暖包', '两只没开封的，夜班剩下的。', 14, 'desk'],
  pouch: ['防潮袋', '透明卷口。刚好能包住手机。', 8, 'drawer'],
  bank: ['旧充电宝', '还存着一格电。插口松了。', 17, 'drawer'],
  coin: ['退柜钥匙', '带去交还，退五元押金。只收原钥匙。', 4, 'drawer'],
  slip: ['续邮申请联', '补签转寄地址，原件能多转三周。', 11, 'drawer'],
  curtain: ['遮光帘', '双层厚布。能挂在驾驶室后面。', 19, 'box'],
  book: ['旧城年鉴', '夹着旧街道图和早市的剪报。', 9, 'box'],
  towel: ['干洗券', '劳务窗口合作店，一次免单。', 6, 'box'],
  flask: ['保温壶', '半壶热水。还能在饮水点续满。', 13, 'box'],
} as const satisfies Record<string, OfficeItem>

function isOfficeItem(key: unknown): key is keyof typeof offices {
  return typeof key === 'string' && Object.hasOwn(offices, key)
}

export function createOpening<P>(rules: OpeningRules<P>) {
  const {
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
  } = rules
  function settleOffice(s: WorldState) {
    if (s.civic?.months !== undefined) return Benefits.leave(s, note)
    L.post(s.l, 'office', '离职结算', s.scenario === 'easy' ? 720000 : 68000, s.t, 10000)
    note(s, '北岸精工 · 人事', '款已到账。十点，工位钥匙交总务。')
  }
  function begin(seed?: Seed, scenario: Scenario = 'start', settings?: StartSettings): WorldState {
    return create(seed, scenario, true, settings)
  }
  function create(
    input: Seed = 2030,
    scenario: Scenario = 'start',
    opening = false,
    settings?: StartSettings
  ): WorldState {
    const seed = WorldSeed.parse(input)
    const ice = scenario === 'ice'
    const t = ice ? 64 * D + 6 * H : (opening ? openingMinutes.morning : officeStart) * 60
    const s: WorldState = {
      schema_version: 1,
      hero: '享平',
      seed,
      scenario,
      t,
      mode: ice ? 'city' : 'office',
      loc: ice ? 4 : 0,
      seq: 0,
      schedule: schedule(seed).filter((e) => !ice || e.at >= 65 * D),
      cleared: [],
      items: {},
      bed: ice ? 'roll' : 'removed',
      locker: ice ? 'front' : 'none',
      odor: ice ? 2 : 0,
      door: ice ? 4 : 0,
      meals: ice ? 4 : 0,
      heat: ice ? 2 : 0,
      liner: false,
      l: L.create(),
      p: Power.create(),
      subs: {},
      warmUntil: 0,
      loaded: false,
      job: null,
      done: [],
      story: 0,
      played: 0,
      relax: 0,
      lastMeal: t - 2 * H,
      started: t,
      walked: 0,
      brightAt: -D,
      blue: 0,
      workDays: [],
      workMinutes: 0,
      travelMinutes: 0,
      thermalReserve: 1,
      effort: 0,
      strain: 0,
      trail: [],
      faces: {},
      sent: {},
      punches: [],
      eaten: [],
      readings: [],
      nights: 0,
      sleep: [],
      lastRest: t,
      rest: 0,
      cold: 0,
      empty: 0,
      history: [],
      failure: '',
      first: true,
      pressureTable: Pressures.draw(seed, WorldSeed.at),
    }
    if (ice) Benefits.restore(s)
    else Benefits.open(s, settings ?? (scenario === 'easy' ? { savings: 7200, months: 0 } : {}))
    if (ice) {
      L.post(s.l, 'carry', '上期结余', 33000, t, 6500)
      L.earn(s.l, 'delayed', '冻库周转款', 72000, 67 * D + 8 * H)
      s.l.debt = 56000
      s.l.maturity = 74 * D + 6 * H
      s.l.contract = { id: 'old', principal: 54000, interest: 2000, rate: 370, at: s.l.maturity - 28 * D }
      s.l.bill = { next: 67 * D + 6 * H, portion: L.installment(s.l.debt), retry: 0, arrears: 0 }
      s.berth = {
        zone: 8,
        at: 49 * D + 8 * H,
        paid: Winter.status(s, 8).price,
        ready: 57 * D + 8 * H,
        notified: true,
      }
      note(s, '西山留校楼', '信箱停用前收到了宿舍回执。西山大学城。交费后房间留足二十四小时。')
      s.items.tool = true
      s.items.bag = true
      for (let n = 0; n < 64; n++) {
        Power.use(s.p, 720, 18)
        Power.fill(s.p)
      }
      s.subs.jobs = { tier: 1, until: 66 * D }
      s.subs.info = { tier: 2, until: 67 * D }
      note(s, '东站洗衣房', '水管抢修，今日暂停营业。')
      note(s, '旧工单', '渔港那批箱子漏了水。后门要摔两次才能扣上。')
    } else if (opening) {
      s.prologue = 'morning'
      s.firstMorning = true
      AIAccount.carry(s)
    } else settleOffice(s)
    Supply.tick(s)
    if (ice) Parking.arrive(s, s.loc, physical)
    return s
  }
  function cityStart(s: WorldState) {
    delete s.firstMorning
    s.mode = 'city'
    Parking.arrive(s, null, physical)
  }
  function nextFrame(s: WorldState, scene: OpeningScene) {
    const next = following[scene]
    const to = next ? openingMinutes[next] : scene === 'result' ? officeStart : openingMinutes.reply
    const drive = scene === 'commute' || scene === 'return'
    const minutes = to - minute(s)
    if (drive) {
      s.labor = 'drive'
      timed(s, 'travelMinutes', minutes)
      delete s.labor
    } else if (minutes) advance(s, minutes)
    if (next) s.prologue = next
    else delete s.prologue
    if (scene === 'commute') note(s, '北岸精工', '车停在老位置。八点半，三楼开会。')
    if (scene === 'result') settleOffice(s)
    if (scene === 'kick') note(s, '总务处', '最后一件行李是我。')
    if (scene === 'door') note(s, '三号公寓', '工牌刷不开门。房里的东西也取不出来了。')
    if (scene === 'locked' && !s.aiAccount) AIAccount.carry(s)
    if (scene === 'call') {
      AIAccount.suspend(s)
      note(s, '问津 · 大小姐', '我刚冲着两位新同事吼了一句，Misanthropic 就把我的号封了。')
    }
    if (scene === 'reply') cityStart(s)
  }
  function seal(s: WorldState) {
    delete s.legacyPacked
    delete s.packingCarry
    const give = (key: keyof typeof offices, use: () => void) => {
      if (!s.items[key]) return
      use()
      delete s.items[key]
    }
    for (const k of ['mesh', 'cloth', 'pouch'] as const)
      give(k, () => {
        s.gear ??= {}
        s.gear[k] = true
      })
    give('coin', () => assertRule(L.post(s.l, 'locker-return', '储物柜退押金', 500, s.t, 500)))
    give('liner', () => {
      s.liner = true
    })
    give('heat', () => {
      s.heat += 2
    })
    give('meals', () => Pantry.add(s, 2, 'office'))
    give('slip', () => {
      s.access ??= { soil: 0 }
      s.access.addressUntil = 35
      note(s, '续邮联', '转寄再续三周。末班投递 ' + date(34 * D).md + '。')
    })
    if (s.items.curtain) s.curtain = { hung: false, damp: 0 }
    if (s.items.flask) s.flask = { sips: 1, filled: s.t }
  }
  function officeAction(s: WorldState, cmd: CommandName, a: unknown) {
    if (s.prologue) {
      assertRule(cmd === 'opening' && (!a || a === 'skip' || a === s.prologue), '门还没开。')
      do {
        nextFrame(s, s.prologue)
      } while (a === 'skip' && s.prologue)
      return
    }
    if (cmd === 'take') {
      assertRule(isOfficeItem(a))
      const [name, , minutes] = offices[a]
      assertRule(!s.items[a], name + '已经装好了。')
      const earlier = Checkout.missing(s, a)
      if (earlier) reject(earlier.name + '已经装箱了。')
      assertRule(minutes <= officeLeft(s), '十点就封门，来不及再搬这一趟了。')
      s.items[a] = true
      if (a === 'bag') s.bed = 'roll'
      if (a === 'tool') s.locker = 'rear'
      advance(s, minutes)
      note(s, '离职箱', name + '装好了。')
      return
    }
    assertRule(cmd === 'leave')
    advance(s, officeLeft(s))
    seal(s)
    if (s.firstMorning) s.prologue = 'kick'
    else cityStart(s)
    note(s, '十点整', '工位钥匙交了。桌上还贴着我的名字。')
    return
  }
  return { create, begin, officeAction }
}
