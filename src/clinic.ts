import { D, day, minute, hm, end } from './calendar.ts'
import { assertRule } from './rejection.ts'
import type { WorldState, SeedApi } from './state'
import type { ConditioningApi } from './conditioning'
import type { LocalHeatApi } from './local-heat'
import type { ComplicationsApi } from './complications'
type State = WorldState & { clinic?: ClinicState }
type Events = { note(s: State, title: string, text: string): void }
type Care = 'recovery' | 'followup'
type Visit = { loc: number; t: number }
type Receipt = Visit & { price: number; opened: number; kind: Care; drugs: string[] }
type Sample = ReturnType<ConditioningApi['sample']>
export type LabReport = Visit & Partial<Sample> & { price: number; gap: number }
type Exam = 'bp' | 'glucose' | 'a1c' | 'ldl' | 'tg'
type Order = {
  loc: number
  opened: number
  stage: 'request' | 'review' | 'fill'
  keys: string[]
  kind?: Care
  drugs?: string[]
}
export type ClinicState = {
  reports: LabReport[]
  order: Order | null
  care: Partial<Record<Care, Visit>>
  pickup?: Receipt
}
type Address = {
  name: string
  public: boolean
  open: number
  close: number
  nose: number
  noseMin: number
  visit: number
  review: number
  med: number
  wait: number
  tests: number[]
}
type Price = Address & { queue: number }
type Dependencies = {
  W: { seedAt: SeedApi['at']; zones: readonly (readonly [string, ...unknown[]])[] }
  Conditioning: Pick<ConditioningApi, 'symptoms' | 'items' | 'sample' | 'care'>
  Complications?: Pick<ComplicationsApi, 'observe'>
  LocalHeat: Pick<LocalHeatApi, 'wound' | 'treat'>
  Benefits: { reason(s: State): string }
  Purse: { notes(s: State): number; chargeable(s: State): boolean }
  Outpatient: { open(s: State, a: string, api: Events): void }
}
const places: Readonly<Record<number, Address>> = Object.freeze({
  9: {
    name: '松岭社区门诊',
    public: true,
    open: 540,
    close: 960,
    nose: 46,
    noseMin: 88,
    visit: 12,
    review: 6,
    med: 8,
    wait: 36,
    tests: [5, 8, 26, 14, 10],
  },
  19: {
    name: '白塔医院',
    public: true,
    open: 480,
    close: 1020,
    nose: 68,
    noseMin: 64,
    visit: 18,
    review: 10,
    med: 12,
    wait: 26,
    tests: [6, 10, 30, 16, 12],
  },
  3: {
    name: '新湾和风门诊',
    public: false,
    open: 450,
    close: 1230,
    nose: 238,
    noseMin: 36,
    visit: 88,
    review: 48,
    med: 66,
    wait: 14,
    tests: [28, 38, 118, 65, 48],
  },
})
const tests: { key: Exam; label: string; fields: (keyof Sample)[]; min: number }[] = [
  { key: 'bp', label: '血压', fields: ['sbp', 'dbp'], min: 5 },
  { key: 'glucose', label: '随机血糖', fields: ['glucose'], min: 6 },
  { key: 'a1c', label: '糖化血红蛋白', fields: ['a1c'], min: 14 },
  { key: 'ldl', label: '低密度脂蛋白胆固醇', fields: ['ldl'], min: 9 },
  { key: 'tg', label: '甘油三酯', fields: ['tg'], min: 7 },
]
const keys = tests.map((q) => q.key)
const fields = tests.flatMap((q) => q.fields)
const supply = {
  recovery: ['灯屿牌 · 舒护包', '青岸牌 · 舒护盒', '门诊用药 · 舒护'],
  followup: ['白帆牌 · 随诊装', '归屿牌 · 随诊盒', '门诊用药 · 随诊'],
}
const reports = (s: State) => s.clinic?.reports || []
const order = (s: State) => s.clinic?.order || null
const expires = (o: { opened: number }) => o.opened + 3 * D
const expired = (s: State) => !!s.clinic?.order && expires(s.clinic.order) <= s.t
const current = (s: State) => (expired(s) ? null : order(s))
const ensure = (s: State): ClinicState => (s.clinic ??= { reports: [], order: null, care: {} })
export function createClinic(deps: Dependencies) {
  const complaint = (s: State) => deps.Complications?.observe(s)[0]?.reading
  function symptoms(s: State) {
    const notes = deps.Conditioning.symptoms(s)
    const injury = complaint(s)
    const burn = deps.LocalHeat?.wound(s)
    if (burn && !burn.dressed) notes.unshift(burn.note)
    return injury ? [...notes, '这阵子，' + injury + '。'] : notes
  }
  const present = (r: LabReport, k: Exam) => r[k === 'bp' ? 'sbp' : k] !== undefined
  const latest = (s: State, k: Exam) => reports(s).find((r) => present(r, k))
  const checked = (s: State, k: Exam) => {
    const r = latest(s, k)
    return !!r && s.t - r.t < 14 * D
  }
  const flagged = (s: State) =>
    keys.some((k) => {
      const r = latest(s, k)
      return r && s.t - r.t < 14 * D && deps.Conditioning.items(r).some((v) => v.key === k && v.flag)
    })
  function rate(s: State, loc: number) {
    const p = places[loc]
    const queue = (deps.W.seedAt(s.seed, 18470 + day(s) * 24 + loc, 'clinic.wait') % 5) * (p.public ? 6 : 3)
    return { ...p, tests: p.tests.slice(), loc, queue, noseMin: p.noseMin + queue }
  }
  function blocked(s: State, v: Price & { loc: number }, min: number, price: number) {
    if (s.mode !== 'city' || s.failure) return '现在办不了门诊。'
    if (s.loc !== v.loc) return '窗口在' + deps.W.zones[v.loc][0] + '。'
    if (v.public && deps.Benefits.reason(s)) return deps.Benefits.reason(s)
    if (s.job || s.loaded || s.bench || s.shift || s.vendor?.shift || s.journey || s.cooking)
      return '手里的活还没交。'
    if (minute(s) < v.open || (s.t % D) + min * 60 > v.close * 60)
      return '今天这项挂号时间为 ' + hm(v.open) + ' 至 ' + hm(v.close - min) + '。'
    if (s.t + min * 60 > end) return '来不及办完了。'
    if (s.l.cash < price * 100) return '手头的钱不够。'
    return ''
  }
  function bill(v: Price, picks: string[]) {
    let price = 0,
      min = 0
    for (const [i, test] of tests.entries())
      if (picks.includes(test.key)) {
        price += v.tests[i]
        min += test.min
      }
    if (price) min += v.wait + v.queue
    return { price, min }
  }
  function site(s: State, loc = s.loc) {
    if (!Number.isInteger(loc) || !Object.hasOwn(places, loc)) return null
    const v = rate(s, loc)
    const q = bill(v, keys)
    const issue = blocked(s, v, q.min, q.price) || (current(s) ? '手上还有一张门诊单。' : '')
    return { ...v, ...q, issue, noseIssue: blocked(s, v, v.noseMin, v.nose) }
  }
  function requested(s: State, v: Price & { loc: number }) {
    const roll = deps.W.seedAt(s.seed, 469947 + Math.floor(s.t / D) * 37 + v.loc, 'clinic.exams') % 100
    const repeat = roll >= (v.public ? 90 : 34)
    const full = roll >= (v.public ? 93 : 30)
    const lipid = roll >= (v.public ? 80 : 15)
    return keys.filter((k) => {
      if (!repeat && checked(s, k)) return false
      if (k === 'a1c') return full
      if (k === 'ldl' || k === 'tg') return lipid
      return true
    })
  }
  const sites = (s: State) => [9, 19, 3].map((z) => site(s, z)).filter((v) => v !== null)
  function shelf(s: State, o: Order | Receipt) {
    const v = places[o.loc]
    const pick = deps.W.seedAt(s.seed, 713000 + Math.floor(o.opened / D) * 41 + o.loc, 'clinic.script') % 100
    assertRule(o.kind, '请核对门诊单。')
    const [core, other, group] = supply[o.kind]
    const list = [{ key: 'core', label: core, group, price: v.med }]
    if (pick < (v.public ? 12 : 51)) list.push({ key: 'other', label: other, group, price: 2 * v.med + 2 })
    if (pick < (v.public ? 5 : 32) || pick >= (v.public ? 90 : 65))
      list.push({ key: 'bag', label: '雁湾牌 · 防潮袋', group: '柜台日用品', price: v.public ? 5 : 28 })
    return list
  }
  const chosen = (s: State, o: Order | Receipt) => shelf(s, o).filter((l) => o.drugs?.includes(l.key))
  const total = (list: { price: number }[]) => list.reduce((sum, l) => sum + l.price, 0)
  function receipt(s: State) {
    const p = s.clinic?.pickup
    return p ? { t: p.t, price: p.price, loc: p.loc, lines: chosen(s, p) } : null
  }
  function lines(s: State) {
    const o = current(s)
    const v = site(s, o?.loc ?? s.loc)
    if (!v) return []
    if (o?.stage === 'fill') {
      const last = receipt(s)
      return shelf(s, o).map((l) => ({
        ...l,
        selected: o.drugs?.includes(l.key),
        last: last?.lines.some((row) => row.group === l.group) ? last.t : null,
      }))
    }
    return tests.map(({ key, label, min }, i) => {
      const last = latest(s, key)
      return { key, label, min, price: v.tests[i], selected: !!o?.keys.includes(key), last: last?.t ?? null }
    })
  }
  function quote(s: State, a: string) {
    const o = current(s)
    const v = site(s)
    if (!v) return { issue: '请到门诊窗口办理。' }
    let price,
      min,
      name,
      issue = ''
    if (a === 'take') return { ...v, name: '五项体检' }
    if (a === 'burn') {
      const burn = deps.LocalHeat?.wound(s)
      name = '烫伤检查与包扎'
      price = v.visit + v.med
      min = v.wait + v.queue + 12
      issue = !burn ? '没有要处理的烫伤。' : burn.dressed ? '伤处已经处理过了。' : blocked(s, v, min, price)
      if (!issue && deps.Purse.notes(s) < price * 100 && !deps.Purse.chargeable(s))
        issue = '手机无法付款，现金不够。'
      return { name, price, min, issue }
    }
    if (a === 'visit') {
      name = '挂号问诊'
      price = v.visit
      min = v.wait + v.queue + 9
      if (o) issue = '手上还有一张门诊单。'
    } else {
      if (!o) return { issue: expired(s) ? '门诊单过期了。' : '没有待办的门诊单。' }
      if (o.loc !== s.loc) return { issue: '这张单在' + places[o.loc].name + '办理。' }
      if (a === 'lab' && o.stage === 'request') {
        name = '按单检查'
        const q = bill(v, o.keys)
        price = q.price
        min = q.min
        if (!o.keys.length) issue = '没有勾选项目。'
      } else if (a === 'review' && (o.stage === 'review' || (o.stage === 'request' && !o.keys.length))) {
        name = '回诊看单'
        price = v.review
        min = v.public ? 19 : 12
      } else if (a === 'fill' && o.stage === 'fill') {
        name = '药房取件'
        const items = chosen(s, o)
        if (!items.length) issue = '取药联上没有勾选的项目。'
        price = total(items)
        min = items.length ? (v.public ? 12 : 7) + 3 * (items.length - 1) : 0
      } else return { issue: '先核对手里的门诊单。' }
      if (s.t + min * 60 > expires(o)) issue = '这张单来不及办完了。'
    }
    return { name, price, min, issue: issue || blocked(s, v, min, price) }
  }
  function measure(s: State, picks: string[], price: number) {
    const sample = deps.Conditioning.sample(s)
    const r: LabReport = { t: s.t, loc: s.loc, price, gap: sample.gap }
    for (const test of tests) if (picks.includes(test.key)) for (const key of test.fields) r[key] = sample[key]
    const stack = ensure(s).reports
    stack.unshift(r)
    if (stack.length > 6) stack.length = 6
  }
  function amend(s: State, a: string, b: string, api: Events) {
    const o = order(s)
    assertRule(o, '没有待办的门诊单。')
    if (a === 'cancel') {
      ensure(s).order = null
      api.note(s, '门诊单收起', '未做的项目划掉了。已经付过的费用和检查单还在。')
      return
    }
    assertRule(!expired(s) && ['request', 'fill'].includes(o.stage) && o.loc === s.loc, '这张门诊单现在不能改。')
    const field = o.stage === 'request' ? 'keys' : 'drugs'
    const options: string[] = field === 'keys' ? keys : shelf(s, o).map((l) => l.key)
    assertRule(options.includes(b) && o[field]?.includes(b) === (a === 'drop'), '这项已经改过了。')
    o[field] = options.filter((k) => (k === b ? a === 'add' : o[field]?.includes(k)))
  }
  function active(s: State, kind: Care, at = s.t) {
    const t = s.clinic?.care?.[kind]?.t
    return t != null && at >= t && at - t < (kind === 'followup' ? 14 : 1) * D
  }
  function careKind(s: State) {
    const rest = !active(s, 'recovery')
    if (rest && complaint(s)) return 'recovery'
    if (!active(s, 'followup') && flagged(s)) return 'followup'
    return rest && deps.Conditioning.symptoms(s).length ? 'recovery' : ''
  }
  function act(s: State, a: string, b: string, api: Events) {
    assertRule(s.mode === 'city' && !s.failure, '现在办不了门诊。')
    if (['drop', 'add', 'cancel'].includes(a)) return amend(s, a, b, api)
    assertRule(a !== 'nose', '鼻科要带随诊卡。')
    return deps.Outpatient.open(s, a, api)
  }
  function finish(s: State, a: string, q: { name: string; price: number; focus?: string }, api: Events) {
    const v = site(s)
    assertRule(v, '请到门诊窗口办理。')
    if (a === 'burn') {
      if (!deps.LocalHeat.treat(s, api)) api.note(s, v.name, '医生查看了伤处，红印已退。')
      return
    }
    const p = ensure(s)
    if (expired(s) && !['lab', 'review', 'fill'].includes(a)) p.order = null
    const o = order(s)
    let text
    if (a === 'visit') {
      const picks = requested(s, v)
      p.order = { loc: s.loc, opened: s.t, stage: 'request', keys: picks }
      text = picks.length ? '检查单夹在病历里。还没缴费，项目可以改。' : '上次的报告带来了。可以带着旧单回诊。'
    } else if (a === 'take' || a === 'lab') {
      assertRule(a === 'take' || o, '请核对门诊单。')
      const picks = a === 'take' ? keys : (o?.keys ?? [])
      measure(s, picks, q.price)
      if (o) o.stage = 'review'
      text = '拿到' + picks.length + '项记录，折好放进随访夹。' + (o ? '回诊另挂号。' : '')
    } else if (a === 'review') {
      assertRule(o, '请核对门诊单。')
      const kind = careKind(s)
      if (kind) {
        o.stage = 'fill'
        o.kind = kind
        o.drugs = shelf(s, o).map((l) => l.key)
        text =
          kind === 'followup'
            ? '医生在需留意的项目旁画了圈。留着前后两张单，方便下回对照。'
            : '问过这几天哪里不舒服，医生另写了一张护理单。'
      } else {
        p.order = null
        text = '医生把单据交还给你。这次没有再开药。'
      }
    } else {
      assertRule(o?.kind && o.drugs, '请核对门诊单。')
      const items = chosen(s, o)
      p.pickup = { kind: o.kind, t: s.t, loc: s.loc, opened: o.opened, drugs: o.drugs.slice(), price: q.price }
      p.order = null
      if (items.some((l) => l.key !== 'bag')) {
        p.care[o.kind] = { t: s.t, loc: s.loc }
        deps.Conditioning.care(s, o.kind, api)
      }
      text = '收据夹回病历。' + items.map((l) => l.label + ' ¥' + l.price).join('，') + '。'
    }
    api.note(s, v.name + ' · ' + q.name, (q.focus ? '先聊了「' + q.focus + '」。' : '') + text)
  }
  const num = (n: number, lo: number, hi: number) => Number.isFinite(n) && n >= lo && n <= hi
  const int = (n: number, lo: number, hi: number) => Number.isSafeInteger(n) && num(n, lo, hi)
  const object = (p: unknown) => !!p && typeof p === 'object' && !Array.isArray(p)
  const atSite = (o: { loc: number }) => object(o) && Number.isInteger(o.loc) && Object.hasOwn(places, o.loc)
  const known = (o: Order | Receipt) => typeof o.kind === 'string' && Object.hasOwn(supply, o.kind)
  const selection = (list: string[] | undefined, options: string[]) =>
    Array.isArray(list) &&
    list.length <= options.length &&
    list.every((k, i) => options.includes(k) && (!i || options.indexOf(k) > options.indexOf(list[i - 1])))
  const drugs = (s: State, o: Order | Receipt) =>
    known(o) &&
    selection(
      o.drugs,
      shelf(s, o).map((l) => l.key)
    )
  function validReport(r: LabReport, t: number) {
    if (!atSite(r) || !int(r.t, 0, t) || !int(r.gap, -1, 144000)) return false
    if (Object.keys(r).some((k) => !['t', 'loc', 'price', 'gap', ...fields].includes(k))) return false
    const picks = keys.filter((k) => present(r, k))
    if (!picks.length || r.price !== bill({ ...places[r.loc], queue: 0 }, picks).price) return false
    if ((r.sbp === undefined) !== (r.dbp === undefined)) return false
    if (
      r.sbp !== undefined &&
      (!int(r.sbp, 45, 300) || r.dbp === undefined || !int(r.dbp, 18, 210) || r.sbp <= r.dbp)
    )
      return false
    return (['glucose', 'a1c', 'ldl', 'tg'] as const).every((k) => r[k] === undefined || num(r[k], 0, 100))
  }
  function valid(s: State) {
    const p = s.clinic
    if (p === undefined) return true
    if (
      !object(p) ||
      !Array.isArray(p.reports) ||
      p.reports.length > 6 ||
      !p.reports.every((r, i) => validReport(r, s.t) && (!i || r.t < p.reports[i - 1].t))
    )
      return false
    const o = p.order
    if (o !== null) {
      if (!atSite(o) || !int(o.opened, 0, s.t) || !['request', 'review', 'fill'].includes(o.stage)) return false
      if (!selection(o.keys, keys)) return false
      if (o.stage === 'fill' ? !drugs(s, o) : o.kind !== undefined || o.drugs !== undefined) return false
      if (o.stage === 'review' && !o.keys.length) return false
      if (o.stage !== 'request' && o.keys.length) {
        const r = p.reports[0]
        if (!r || r.t <= o.opened || r.loc !== o.loc || keys.some((k) => present(r, k) !== o.keys.includes(k)))
          return false
      }
    }
    if (
      !object(p.care) ||
      Object.entries(p.care).some(([kind, c]) => !Object.hasOwn(supply, kind) || !atSite(c) || !int(c.t, 0, s.t))
    )
      return false
    const q = p.pickup
    if (q !== undefined) {
      if (
        !atSite(q) ||
        !int(q.t, 0, s.t) ||
        !int(q.opened, 0, q.t - 1) ||
        q.t > expires(q) ||
        !drugs(s, q) ||
        !q.drugs.length ||
        q.price !== total(chosen(s, q))
      )
        return false
      if (q.drugs.some((k) => k !== 'bag') && (p.care[q.kind]?.t !== q.t || p.care[q.kind]?.loc !== q.loc))
        return false
      if (Object.values(p.care).some((c) => c.t > q.t || (c.t === q.t && !q.drugs.some((k) => k !== 'bag'))))
        return false
    }
    return !!q || !Object.keys(p.care).length
  }
  return Object.freeze({
    address: (loc: number) =>
      Number.isInteger(loc) && Object.hasOwn(places, loc) ? { name: places[loc].name } : null,
    counterOpen(s: State) {
      const v = site(s)
      return !!v && !s.asleep && minute(s) < v.close && !blocked(s, v, 0, 0)
    },
    site,
    sites,
    quote,
    lines,
    order,
    reports,
    receipt,
    symptoms,
    active,
    expires,
    expired,
    act,
    finish,
    valid,
  })
}
export type ClinicApi = ReturnType<typeof createClinic>
