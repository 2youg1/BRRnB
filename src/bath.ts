import * as Result from 'effect/Result'
import { assertRule, RuleRejection } from './rejection.ts'
import { H, day as today, minute, end } from './calendar.ts'
import type { WorldState, SeedApi } from './state'
import type { Weather, Forecast } from './climate'
export type BathShift = {
  zone: number
  at: number
  tag: number
  heavy: boolean
  id: string
  steps: [string, string][]
}
type State = WorldState & { bathShift?: BathShift; breakDay?: number }
type Actions = {
  index(v: unknown): number
  note(s: State, title: string, text: string): void
  counter(s: State, title: string, fee: number): void
  indoors(s: State, min: number): void
  pleasant(s: State): void
}
type Site = {
  sign: string
  mascot: string
  mark: string
  finish: string
  keeper: string
  lines: string[]
  echo: string
}
type Dependencies = {
  stream: SeedApi['stream']
  Shangnanze: { roles: readonly (readonly string[])[] }
  W: {
    weather(s: State, at: number, z: number): Weather
    forecast(s: State): Forecast
    tired(s: State): boolean
    visitPlan(
      s: State,
      z: number,
      k: number
    ): { name: string; min: number; reason: string; open: boolean; fee: number; rest: number } | undefined
    affected(s: State, key: string): boolean
  }
  Winter: {
    utility(
      s: State,
      z: number,
      d: number
    ): { heat: { level: number }; cold: number; water: number; delay: number }
  }
  Pressures: { has(s: State, key: string): boolean }
  Dispatch: { launder(s: State): void }
}
const sites: Record<number, Site> = {
  2: {
    sign: '里巷澡堂',
    mascot: '桥墩',
    mark: '白床单上多了两行蹼印。梅姨写了张纸条，催桥墩补交洗衣费。',
    finish: '花洒冲沫',
    keeper: '梅姨',
    lines: [
      '你瞅那只鸭子。原来是黄色的，泡完比我们谁都白。',
      '隔壁布草行今天晒床单。天一黑，咱窗外就放皮影戏。',
      '上回有人拿走了两只左脚鞋。隔天又来找两只右脚的。',
    ],
    echo: '出门时，隔壁的白床单又在桥下放起了皮影戏。',
  },
  14: {
    sign: '里巷热水房',
    mascot: '红星',
    mark: '红星的值日章盖歪了，盆底那条鲤鱼刚好驮住它。',
    finish: '搪瓷盆兑水',
    keeper: '老鲁',
    lines: [
      '盆底那条鲤鱼是我画的。它晕船，轻点儿舀。',
      '缝纫社缝了三排挂钩，一对手套愣是能晾成两家。',
      '对面钟楼还是三点零六。倒省了我天天去对表。',
    ],
    echo: '工装肘上那块旧补丁干得最快，摸起来像块烤好的饼。',
  },
  19: {
    sign: '温泉浴场',
    mascot: '塔塔',
    mark: '塔塔在工装上站了一会儿。白婶给它也开了张半票。',
    finish: '引泉入池',
    keeper: '白婶',
    lines: [
      '海鸥按点来泡脚。我说洗脚收半票，它就单脚站着。',
      '白塔扫过去的时候，雾里有两座塔。多那座是我们烟囱。',
      '拦泉的板子别全提。上回水漫出来，漂走了我一双拖鞋。',
    ],
    echo: '白塔又亮了。这一次，海风只吹凉了脸。',
  },
}
const names = ['高箱', '共管', '回水']
const marks = ['鱼', '帆', '月']
const rack = ['靠暖管', '通风口', '挨水池']
const heights = ['断流', '滴答', '柔水', '匀流', '太冲']
const grade = (d: number) => (d < 36 ? '偏凉' : d > 40 ? '烫手' : '温和')
const range = (x: number, a: number, b: number) => Number.isSafeInteger(x) && x >= a && x <= b
function match(ok: unknown, why = '东西还没放回原处。'): asserts ok {
  assertRule(ok, why)
}
export function createBath(deps: Dependencies) {
  type Profile = NonNullable<ReturnType<typeof profile>>
  type Bath = ReturnType<typeof replay>
  const site = (z: number) => deps.Shangnanze.roles[z]?.indexOf('bath') ?? -1
  function profile(s: State) {
    const p = s.bathShift,
      at = p?.at ?? s.t,
      z = s.loc
    if (site(z) < 0) return
    const state = { ...s, t: at },
      day = today(state)
    const plan = deps.W.visitPlan(state, z, site(z)),
      wx = deps.W.weather(state, at, z),
      u = deps.Winter.utility(state, z, day)
    if (!plan) return
    const h = minute(state) / 60,
      rush = h >= 17 && h < 21
    const draw = deps.stream(s.seed, 'bath.hall', day, z, Math.floor(h / 3))
    const repair = !!(
      u.water >= 2 ||
      u.heat.level >= 2 ||
      deps.W.affected(state, 'pipes') ||
      deps.Pressures.has(state, 'linen') ||
      deps.W.forecast(state).washClosed
    )
    const pool = z === 19,
      pan = z === 14
    const order = draw(3),
      blocked = draw(3),
      valve = draw(3),
      register = draw(6)
    const numbers = marks.map((_, i) => 10 + ((day + register) % 7) * 10 + ((i + order) % 3) + 1)
    const heads = names.map((_, i) => (i + valve) % 3)
    const frost = wx.feel < -5,
      cool = wx.temp < 2,
      shower = pool ? 55 : pan ? 54 : 52
    const humid = !!(wx.precip || frost || rush || pool)
    const heavy = p?.heavy ?? !!(deps.W.tired(s) || (s.strain || 0) >= 90)
    const hooks = marks.map((_, i) => (i + register + 1) % 3)
    const hot = shower + draw(4) - Math.min(5, u.cold * 2) - Number(frost)
    const bowl = draw(2) ? 31 : 45
    const spring = 47 + draw(5),
      brook = 20 + draw(5) - Number(frost)
    const loose = draw(2)
    return {
      ...sites[z],
      plan,
      at,
      wx,
      u,
      rush,
      repair,
      pan,
      pool,
      order,
      blocked,
      numbers,
      heads,
      frost,
      cool,
      humid,
      heavy,
      hooks,
      hot,
      bowl,
      spring,
      brook,
      loose,
      register,
      prior: s.history.some((e) => e.title === plan.name && e.text.includes(sites[z].mark)),
      damp: (i: number) => i === 2 || (i === 1 && humid),
      number: (i: number) => marks[i] + numbers[i],
    }
  }
  function barred(s: State, q = profile(s)) {
    if (!q || s.loaded || s.shift || s.bench || s.journey || s.cooking || s.vendor?.shift || s.mode !== 'city')
      return '空了手再来换鞋。'
    return (
      q.plan.reason ||
      (!q.plan.open ? '八点开门，夜里十一点收票。' : '') ||
      (s.breakDay === today(s) ? '今天已经歇过一回了。' : '') ||
      (s.t + q.plan.min * 60 >= end ? '冬天快过完了，赶不上这轮。' : '')
    )
  }
  function flow(q: Profile, m: Bath, i = m.head) {
    if (i < 0) return { rate: 0, temp: 0, low: false, noise: false }
    const type = q.heads[i],
      shared = type === 1,
      tank = type === 0
    const late = m.stage !== 'jet'
    const noise = q.repair && !tank
    const low = late && noise
    const bias = tank
      ? -(q.rush && !q.repair ? 1 : 0)
      : shared
        ? 1 - Number(late || q.rush) - Number(late && q.rush)
        : -1
    const rate = Math.max(0, Math.min(4, m.valve + bias - Number(q.u.water > 0 && !tank) - Number(low)))
    const hot = low
      ? 21
      : q.hot - (tank ? 0 : 2) - Number(q.cool && !tank) - Math.max(0, rate - 2) * 2 - (late && shared ? 4 : 0)
    const cold = q.frost ? 7 : q.cool ? 10 : 13
    const temp = rate ? Math.round(cold + ((hot - cold) * m.heat) / 10) : 0
    return { rate, temp, low, noise }
  }
  const warm = ({ temp, rate }: { temp: number; rate: number }) =>
    rate >= 2 && rate <= 3 && temp >= 36 && temp <= 40
  const basin = (q: Profile, m: Bath) => Math.round((q.bowl + flow(q, m).temp) / 2)
  const spring = (q: Profile, m: Bath) => Math.round((q.spring * m.red + q.brook * m.blue) / (m.red + m.blue))
  const dry = (q: Profile, m: Bath) => Math.abs(m.left - m.right) >= 4 + Number(q.heavy)
  function test(q: Profile, m: Bath) {
    const f = flow(q, m)
    if (m.head < 0) return '先把一只喷头扳向自己。'
    if (f.low) return '咚、咚。回水凉了，换高箱那一路。'
    if (f.rate < 2) return '水顺着管子淌。把水量开大些，或换个喷头。'
    if (f.rate > 3) return '水花溅到眼前了，关小一档。'
    if (f.temp < 36) return '手心冰凉。混水往红边推。'
    if (f.temp > 40) return '手背一缩。把混水往蓝边拉。'
    return ''
  }
  const tweaks = ['head', 'valve', 'heat', 'red', 'blue', 'left', 'right']
  function move(q: Profile, m: Bath, a: string, b: string) {
    const n = Number(b),
      v = m.stage
    if (['borrow', 'wet', 'scoop', 'dip', 'hang', 'fan'].includes(a)) match(b === '', '先认清手里的东西。')
    const dial = (min: number, max: number) => {
      match(range(n, min, max) && String(n) === b, '档位没对准。')
      if (
        a === 'head' ||
        a === 'valve' ||
        a === 'heat' ||
        a === 'red' ||
        a === 'blue' ||
        a === 'left' ||
        a === 'right'
      )
        m[a] = n
    }
    if (v === 'shoes' && a === 'borrow') {
      match(!m.duck, '小鸭已经坐在我的腕带上了。')
      m.duck = true
    } else if (v === 'jet' && a === 'float') {
      match(m.duck && !m.stamp, '小鸭在柜台等下一班。')
      match(String(m.head) === b && m.head >= 0, '先挑好一只喷头。')
      const f = flow(q, m)
      match(f.rate > 1 && f.rate < 4, f.rate > 3 ? '水太急，小鸭站不住脚。' : '水太小，漂不起来。')
      match(warm(f), f.temp < 36 ? '小鸭缩着脖子，要再热一点。' : '小鸭的红嘴变白了，水太烫。')
      m.stamp = true
    } else if (v === 'shoes' && a === 'boots') {
      match(String(m.tag) === b, '锁舌顶住了。腕上的牌是「' + q.number(m.tag) + '」。')
      m.stage = 'jet'
      m.min += 6
    } else if ((v === 'jet' || v === 'foam' || v === 'pan') && a === 'head') dial(0, 2)
    else if ((v === 'jet' || v === 'foam' || v === 'pan') && a === 'valve') dial(1, 4)
    else if ((v === 'jet' || v === 'foam' || v === 'pan') && a === 'heat') dial(0, 10)
    else if (v === 'jet' && a === 'wet') {
      const why = test(q, m)
      match(!why, why)
      m.stage = q.pool ? 'pool' : q.pan ? 'pan' : 'foam'
      m.min += 16
    } else if (v === 'foam' && a === 'sweep') {
      const why = test(q, m)
      match(!why, why)
      match(/^(10|[0-9])\.(10|[0-9])$/.test(b))
      const [x, y] = b.split('.').map(Number)
      const r = flow(q, m).rate === 3 ? 2 : 1
      const lo = Math.min(x, y) - r,
        hi = Math.max(x, y) + r
      const cover =
        Number(lo <= 1 + q.loose && hi >= 1 + q.loose) + 2 * Number(hi >= 8 + q.loose && lo <= 8 + q.loose)
      match(cover & ~m.clean, '边上的泡沫还鼓着。对着白沫横着冲。')
      m.clean |= cover
      if (m.clean === 3) m.stage = 'towel'
    } else if (v === 'pan' && a === 'scoop') {
      const f = flow(q, m)
      match(!f.low, '管子响了两下，得换高箱。')
      match(f.rate > 0 && f.rate <= 2, '接水别太冲，水量收在一两档。')
      m.stage = grade(basin(q, m)) === '温和' ? 'towel' : 'spill'
    } else if (v === 'pool' && ['blue', 'red'].includes(a)) dial(1, 4)
    else if (v === 'pool' && a === 'dip') {
      const water = m.red + m.blue
      match(water >= 3, '水面没过白石才好泡。再提一格闸板。')
      match(water <= 5, '水快漫过边沿了。往下压一格。')
      const feel = grade(spring(q, m))
      match(feel === '温和', feel === '偏凉' ? '池边发凉，多引点热泉。' : '水汽烫脸，添点山溪水。')
      m.stage = 'towel'
    } else if (v === 'towel' && ['left', 'right'].includes(a)) dial(0, 6)
    else if (v === 'towel' && a === 'hang') {
      match(dry(q, m), '毛巾还在滴水。两头往反方向拧开些。')
      m.stage = 'rack'
      m.min += 6
    } else if (v === 'rack' && a === 'fan') {
      match(!m.aired && q.damp(m.tag), '衣角是干的。')
      m.aired = true
    } else if (v === 'rack' && a === 'dress') {
      match(String(m.tag) === b, '别人的工装。我的夹子上刻着「' + q.number(m.tag) + '」。')
      match(!q.damp(m.tag) || m.aired, '衣领上还有水珠，送到风口吹一吹。')
      m.stage = 'change'
      m.min += 5
    } else if (v === 'change' && a === 'return') {
      match(String(m.tag) === b, '木牌放回原来的铜钩。')
      m.min = q.plan.min
      m.stage = 'out'
    } else match(false, '手里的活还没收好。')
    if (v !== m.stage && m.stage === 'towel') m.min += 24
  }
  function replay(p: BathShift, q: Profile) {
    const m = {
      tag: p.tag,
      stage: p.id ? 'shoes' : 'ticket',
      min: p.id ? 4 + q.u.delay : 0,
      head: -1,
      valve: 2,
      heat: 4,
      red: 1,
      blue: 2,
      left: 3,
      right: 3,
      clean: 0,
      aired: false,
      duck: false,
      stamp: false,
      cut: 0,
    }
    for (let i = 0; i < p.steps.length; i++) {
      const step = p.steps[i]
      match(Array.isArray(step) && step.length === 2 && step.every((v) => typeof v === 'string' && v.length <= 8))
      const [a, b] = step
      if (tweaks.includes(a)) match(!p.steps.slice(m.cut, i).some((e) => e[0] === a))
      move(q, m, a, b)
      if (!tweaks.includes(a)) m.cut = i + 1
    }
    return m
  }
  const current = (s: State, q = profile(s)) => (s.bathShift && q ? replay(s.bathShift, q) : { stage: 'entry' })
  function valid(s: State) {
    const p = s.bathShift
    if (p === undefined) return true
    if (
      !p ||
      s.mode !== 'city' ||
      s.loc !== p.zone ||
      site(p.zone) < 0 ||
      s.loaded ||
      s.inside ||
      s.journey ||
      s.shift ||
      s.bench ||
      s.cooking ||
      s.vendor?.shift ||
      !range(p.at, 0, s.t) ||
      !range(p.tag, 0, 2) ||
      typeof p.heavy !== 'boolean' ||
      typeof p.id !== 'string' ||
      !Array.isArray(p.steps) ||
      p.steps.length > 24
    )
      return false
    const q = profile(s)
    if (!q || barred({ ...s, t: p.at }, q) || p.tag === q.blocked) return false
    if (
      p.id &&
      !s.l.entries.some(
        (e) => e.id === p.id && e.at === p.at && e.amount === -q.plan.fee * 100 && e.label === q.plan.name
      )
    )
      return false
    const restored = Result.try({ try: () => replay(p, q), catch: RuleRejection.from })
    return (
      Result.isSuccess(restored) && restored.success.stage !== 'out' && s.t === p.at + restored.success.min * 60
    )
  }
  function act(s: State, a: string, b: unknown, api: Actions) {
    const q = profile(s),
      p = s.bathShift
    match(q, '这儿没挂浴帘。')

    if (a === 'tag') {
      const reason = barred(s, q)
      match(!reason, reason)
      const i = api.index(b)
      match(!p?.id && range(i, 0, 2) && i !== q.blocked, '这只柜子有人了。')
      s.bathShift = { zone: s.loc, at: s.t, tag: i, heavy: q.heavy, id: '', steps: [] }
      return
    }
    match(p, '先到柜台拿一块空柜牌。')
    const m = replay(p, q),
      before = m.min
    if (a === 'leave') {
      match(!p.id || b === 'forfeit', '出票后不退，想好再走。')
      if (p.id) api.note(s, q.plan.name, '穿回鞋，把牌交了。没歇成，已剪的票不退。')
      delete s.bathShift
      return
    }
    if (a === 'punch') {
      const reason = barred(s, q)
      match(!reason, reason)
      match(!p.id && api.index(b) === p.tag, '请核对手里的柜牌。')
      api.counter(s, q.plan.name, q.plan.fee)
      const entry = s.l.entries
        .slice()
        .reverse()
        .find((e) => e.label === q.plan.name)
      match(entry)
      p.id = entry.id
      api.note(s, q.plan.name, '剪票 ¥' + q.plan.fee + '，领了「' + q.number(p.tag) + '」柜牌。工装随票换洗。')
      api.indoors(s, 4 + q.u.delay)
      return
    }
    match(p.id, '柜牌还没剪票。')
    if (a === 'dump' && m.stage === 'spill') {
      p.steps.pop()
      return
    }
    match(b === undefined || typeof b === 'string' || (typeof b === 'number' && Number.isSafeInteger(b)))
    const value = String(b ?? '')
    match(value.length <= 8)
    move(q, m, a, value)
    if (tweaks.includes(a)) {
      const old = p.steps.findIndex((e, i) => i >= m.cut && e[0] === a)
      if (old !== -1) p.steps.splice(old, 1)
    }
    p.steps.push([a, value])
    if (m.min > before) api.indoors(s, m.min - before)
    if (s.mode !== 'city' || s.failure || m.stage !== 'out') return
    deps.Dispatch.launder(s)
    s.breakDay = today(s)
    api.pleasant(s)
    s.relax = Math.max(s.relax, q.plan.rest)
    s.strain = Math.max(0, s.strain - q.plan.rest)
    s.warmUntil = Math.max(s.warmUntil, s.t + H)
    api.note(s, q.plan.name, (q.heavy ? '手腕终于没那么沉了。' : '袖口干净了。') + (m.stamp ? q.mark : q.echo))
    delete s.bathShift
  }
  return Object.freeze({
    act,
    valid,
    site,
    profile,
    barred,
    current,
    flow,
    warm,
    basin,
    spring,
    grade,
    dry,
    test,
    names,
    rack,
    heights,
  })
}
export type BathApi = ReturnType<typeof createBath>
