import { D, hm, when, clock, date as calendarDate } from './calendar.ts'
import { assertRule as assert } from './rejection.ts'
import type { WorldState, SeedApi } from './state'
import type { ClinicApi, ClinicState } from './clinic'
import type { LocalHeatApi } from './local-heat'
import type { ConditioningApi } from './conditioning'
import type { RhinitisState, RhinitisApi } from './rhinitis'
type Choice = NonNullable<RhinitisState['memory']>['choice']
type Kind = keyof typeof titles
export type OutpatientShift = {
  loc: number
  at: number
  kind: Kind
  origin: 'nose' | 'file' | 'street'
  stage: 'form' | 'queue' | 'counter' | 'desk' | 'receipt'
  paper?: string
  id?: string
  price?: number
  min?: number
  length?: number
  mark?: string | number
  turned?: number
  packed?: number
  unwrapped?: boolean
  memory?: Choice
}
type State = WorldState & {
  outpatientShift?: OutpatientShift
  rhinitis?: RhinitisState
  clinic?: ClinicState
}
type Quote = { name?: string; price?: number; min?: number; issue: string }
type Actions = {
  note(s: State, title: string, text: string): void
  counter(s: State, title: string, price: number): void
  indoors(s: State, min: number): void
  advance(s: State, min: number): void
  index: (v: string) => number
}
type Ui = { row: (cmd: string, name: string, value: string, fee: string, icon: string) => string }
type Dependencies = {
  W: {
    seedAt: SeedApi['at']
    zones: readonly (readonly [string, ...unknown[]])[]
    weather(s: State): { sky: string }
  }
  Conditioning: Pick<ConditioningApi, 'items'>
  LocalHeat: Pick<LocalHeatApi, 'wound'>
  Clinic: ClinicApi
  Rhinitis: Pick<RhinitisApi, 'clinic' | 'caption' | 'symptom'> & {
    memory(s: State, key: Choice): NonNullable<RhinitisState['memory']>
    finish(s: State, api: Actions, m: NonNullable<RhinitisState['memory']>): void
  }
}
const kinds = ['visit', 'take', 'lab', 'review', 'fill', 'burn', 'nose']
const titles = {
  visit: '挂号问诊',
  take: '五项体检',
  lab: '按单检查',
  review: '回诊看单',
  fill: '药房取件',
  burn: '烫伤处置',
  nose: '鼻科复诊',
}
const rooms = {
  visit: '诊室',
  take: '体检',
  lab: '检验',
  review: '回诊',
  fill: '药房',
  burn: '处置',
  nose: '鼻科',
}
const minutes = { visit: 9, take: 12, lab: 5, review: 7, fill: 4, burn: 12, nose: 18 }
const prefixes = { visit: 'A', take: 'B', lab: 'B', review: 'A', fill: 'C', burn: 'D', nose: 'E' }
export function createOutpatient(deps: Dependencies) {
  const F = (s: State) => s.outpatientShift
  function shift(s: State) {
    assert(s.outpatientShift, '请先取一张号纸。')
    return s.outpatientShift
  }
  const isKind = (k: string): k is Kind => kinds.includes(k)
  const report = (s: State) => deps.Clinic.reports(s)[0]
  const current = (s: State) => (deps.Clinic.expired(s) ? null : deps.Clinic.order(s))
  const int = (n: unknown, lo: number, hi: number): n is number =>
    typeof n === 'number' && Number.isSafeInteger(n) && lo <= n && n <= hi
  const roll = (s: State, p: OutpatientShift, offset = 0) =>
    deps.W.seedAt(s.seed, p.at * 37 + s.loc * 87 + offset, 'clinic.queue')
  const hours = (s: State, loc = s.loc) => {
    const v = deps.Clinic.site(s, loc)
    if (!v) return ''
    return hm(v.open) + '–' + hm(v.close)
  }
  function link(s: State, { row }: Ui) {
    const v = deps.Clinic.site(s)
    if (!v) return ''
    return row(
      'nav:outpatient',
      v.name,
      hours(s) + (v.public ? ' · 公立' : ' · 自费') + ' · 门诊和药房',
      '进门',
      'list'
    )
  }
  function options(s: State) {
    const o = current(s)
    const choices: Kind[] = o
      ? o.loc === s.loc
        ? [o.stage === 'fill' ? 'fill' : o.keys.length && o.stage === 'request' ? 'lab' : 'review']
        : []
      : ['visit', 'take']
    if (s.rhinitis) choices.push('nose')
    const burn = deps.LocalHeat.wound(s)
    if (burn && !burn.dressed) choices.push('burn')
    return choices
  }
  function carried(s: State, k: string) {
    if (k === 'nose') return s.rhinitis?.visits ? 'nose' : ''
    const o = current(s)
    if (!o || o.loc !== s.loc || !options(s).some((choice) => choice === k)) return ''
    if (k === 'lab') return 'request'
    if (k === 'review' && report(s)) return 'report'
    if (k === 'fill' && (o.drugs?.length ?? 0)) return 'script'
    return ''
  }
  function referral(s: State, p = F(s)) {
    if (p?.stage !== 'receipt' || !['visit', 'lab', 'review'].includes(p.kind)) return ''
    const k = options(s).find((k) => ['lab', 'review', 'fill'].includes(k))
    if (!k || !carried(s, k)) return ''
    return !quote(s, k).issue || editable(s, k) ? k : ''
  }
  function quote(s: State, k: string): Quote {
    if (k === 'nose') {
      const c = deps.Rhinitis.clinic(s)
      return c
        ? { name: titles.nose, price: c.cost, min: c.min, issue: c.reason }
        : { issue: '这里没有鼻科窗口。' }
    }
    return deps.Clinic.quote(s, k)
  }
  function editable(s: State, k: string) {
    const o = current(s)
    return (
      !!o &&
      o.loc === s.loc &&
      ['request', 'fill'].includes(o.stage) &&
      (o.stage !== 'fill' || (o.drugs?.length ?? 0) > 0 || F(s)?.stage === 'counter') &&
      ['fill', 'lab', 'review'].includes(k) &&
      deps.Clinic.counterOpen(s)
    )
  }
  function allowed(s: State, k: string, _api: Actions, edit = false) {
    assert(kinds.includes(k), '挂号单上没有这项。')
    const q = quote(s, k)
    assert(!q.issue || (edit && editable(s, k)), q.issue)
    assert(
      options(s).some((choice) => choice === k),
      '请核对病历上的科室。'
    )
    return q
  }
  function open(s: State, kind: string, api: Actions) {
    assert(!F(s), '手里已经有一张挂号纸。')
    assert(isKind(kind), '挂号单上没有这项。')
    allowed(s, kind, api)
    s.outpatientShift = { loc: s.loc, at: s.t, kind, stage: 'form', origin: kind === 'nose' ? 'nose' : 'file' }
  }
  function call(s: State, p = shift(s)) {
    const z = roll(s, p)
    const number = 20 + (z % 76)
    const prefix = prefixes[p.kind]
    const slot = roll(s, p, 9) % 3
    const code = prefix + number
    const boards = [0, 1, 2].map((i) => {
      const right = i === slot
      const near = i === (slot + 1) % 3
      const depart = right || near ? rooms[p.kind] : p.kind === 'fill' ? '检验' : '药房'
      const tag = right
        ? code
        : near
          ? prefix + (number + (z % 2 ? 1 : -1))
          : (prefix === 'C' ? 'B' : 'C') + number
      return { depart, tag }
    })
    return { slot, code, boards, extra: s.loc === 3 ? 3 : s.loc === 19 ? 4 : 5 }
  }
  function needed(s: State, p = shift(s)) {
    switch (p.kind) {
      case 'visit':
        return report(s) ? ['notes', 'report'] : ['notes', 'meal']
      case 'review':
        return report(s) ? ['report'] : ['notes']
      case 'lab':
        return ['request']
      case 'take':
        return ['meal']
      case 'burn':
        return ['heat']
      case 'nose':
        return ['nose']
      case 'fill':
        return ['script']
    }
  }
  const date = (t: number) => calendarDate(t).md.replace('月', '.').replace('日', '')
  const firstNote = (s: State) =>
    deps.Clinic.symptoms(s)[0] || (s.rhinitis && deps.Rhinitis.symptom(s.rhinitis)) || '这两天没哪里特别难受。'
  function papers(s: State, p = shift(s)) {
    const o = current(s),
      r = report(s)
    const extra = roll(s, p, 4) % 3
    const data: Record<string, (string | undefined)[]> = {
      notes: ['随手记', '这几天', firstNote(s)],
      meal: [
        '饭点',
        '上顿饭',
        s.lastMeal == null ? '上次吃饭的时间没记。' : '上顿饭记在 ' + when(s.lastMeal) + '。',
      ],
      report: [
        '报告',
        r ? date(r.t) : '',
        r
          ? '报告上有' +
            deps.Conditioning.items(r)
              .map((v) => v.label)
              .join('、') +
            '。'
          : '',
      ],
      request: ['检查单', o ? date(o.opened) : '', o ? '医生勾了 ' + o.keys.length + ' 项。到窗口能划掉。' : ''],
      heat: ['暖具', '使用记', deps.LocalHeat.wound(s)?.note],
      nose: [
        '鼻科',
        s.rhinitis?.visits ? '复诊单' : '旧票根',
        s.rhinitis?.visits
          ? s.rhinitis.memory
            ? '上回写了「' +
              deps.Rhinitis.caption(s.rhinitis.memory) +
              '」，圈了 ' +
              calendarDate(s.rhinitis.consult).md +
              '。'
            : '上回在随诊卡上圈了 ' + calendarDate(s.rhinitis.consult).md + '。'
          : '白塔医院，2029 年 12 月 9 日。纸薄得能透光。',
      ],
      script: ['取药联', o ? date(o.opened) : '', o?.kind === 'followup' ? '取药联，随诊。' : '取药联，舒护。'],
      spent: ['存根', '已作废', '这张盖过作废章。还夹在钱包里挡风。'],
      junk: [
        ['饭票', '空白', '空饭票一张，饭点还得翻手记。'],
        ['干洗', '取衣联', '这家也要凭联取件。取的是衣服。'],
        ['车票', '绕城线', '二路车倒是也经过医院。'],
      ][extra],
    }
    const keys = needed(s, p).slice(0, 2)
    if (keys.length < 2)
      keys.push(['meal', 'notes', 'report'].find((k) => !keys.includes(k) && (k !== 'report' || r)) ?? 'notes')
    keys.push(roll(s, p, 5) % 2 ? 'spent' : 'junk')
    return keys
      .map((key, i) => ({
        key,
        name: data[key][0],
        detail: data[key][1],
        text: data[key][2],
        draw: roll(s, p, 10 + i),
      }))
      .sort((a, b) => a.draw - b.draw)
  }
  function topics(s: State, p = shift(s)) {
    const items = deps.Clinic.reports(s).map((r) => ({ at: r.t, rows: deps.Conditioning.items(r) }))
    const rows = []
    for (const item of items[0]?.rows || []) {
      const previous = items.slice(1).find((v) => v.rows.some((l) => l.key === item.key))
      const old = previous?.rows.find((l) => l.key === item.key)
      rows.push({
        key: item.key,
        name: item.label,
        left: old?.value || '—',
        right: item.value,
        text:
          item.label +
          ' ' +
          item.value +
          ' ' +
          item.unit +
          '。' +
          (old && previous ? when(previous.at) + ' 那回是 ' + old.value + '。' : '还没有同项旧单。'),
      })
    }
    if ((p.kind === 'visit' && p.paper !== 'report') || !rows.length) {
      rows.splice(2)
      rows.unshift({ key: 'notes', name: '近况', left: '口述', right: '享平', text: firstNote(s) })
      if (rows.length < 5)
        rows.push({
          key: 'meal',
          name: '上餐',
          left: '饭点',
          right: s.lastMeal == null ? '没记' : clock(s.lastMeal),
          text: s.lastMeal == null ? '这一笔没记，我也想不起来了。' : '上顿饭是 ' + when(s.lastMeal) + '。',
        })
      if (rows.length < 5)
        rows.push({
          key: 'rest',
          name: '睡眠',
          left: '睡醒',
          right: clock(s.lastRest),
          text: '睡醒那会儿是 ' + when(s.lastRest) + '。',
        })
    }
    if (p.paper === 'meal') rows.sort((a, b) => +(b.key === 'meal') - +(a.key === 'meal'))
    return rows.slice(0, 5)
  }
  function memories(s: State) {
    if (!s.rhinitis) return []
    const last = s.rhinitis.memory
    return (
      [
        { key: 'wind', name: '风口', text: deps.W.zones[s.loc][0] + '，窗外' + deps.W.weather(s).sky + '。' },
        { key: 'wake', name: '睡醒', text: '享平翻过一页。' + deps.Rhinitis.symptom(s.rhinitis) + '。' },
        {
          key: 'ticket',
          name: '票根',
          text: last
            ? '旧单夹在下面。上回写了「' + deps.Rhinitis.caption(last) + '」。'
            : '旧票根，白塔的印还在。',
        },
      ] as const
    ).map((l) => ({ ...l, value: deps.Rhinitis.caption(deps.Rhinitis.memory(s, l.key)) }))
  }
  const count = (s: State, p = shift(s)) =>
    p.kind === 'take' ? 5 : p.kind === 'lab' ? (deps.Clinic.order(s)?.keys.length ?? 0) : 1
  function strip(s: State, p = shift(s)) {
    const tag = call(s, p).code
    const at = 1 + (roll(s, p, 33) % 5)
    const due = p.kind === 'nose' ? Math.max(p.at + (p.min ?? 0) * 60, s.rhinitis?.consult ?? 0) + 30 * D : 0
    const cells = Array.from({ length: 7 }, (_, i) =>
      due ? date(due + (i - at) * D) : tag[0] + (+tag.slice(1) + i - at)
    )
    return { at, cells, due, tag: cells[at] }
  }
  const numbered = (p: OutpatientShift) => ['nose', 'take', 'lab', 'burn'].includes(p.kind)
  function parcels(s: State, p = shift(s)) {
    const lines = deps.Clinic.lines(s).filter((l) => l.selected)
    const code = call(s, p).code
    const row = lines[roll(s, p, 23) % lines.length]
    const damaged = !!(roll(s, p, 24) % 2)
    const decoy = { ...row, damaged, tag: damaged ? code : code[0] + (+code.slice(1) + 1) }
    return [...lines.map((l) => ({ ...l, tag: code })), decoy]
      .map((l, i) => ({ ...l, draw: roll(s, p, 25 + i) }))
      .sort((a, b) => a.draw - b.draw)
  }
  const good = (s: State, p: OutpatientShift, item: { tag: string; damaged?: boolean }) =>
    !item.damaged && item.tag === call(s, p).code
  function ready(s: State, p = shift(s)) {
    if (p.kind === 'fill') return parcels(s, p).every((v, i) => !good(s, p, v) || (p.packed ?? 0) & (1 << i))
    if (numbered(p))
      return (
        p.mark === strip(s, p).at &&
        (p.kind === 'nose'
          ? !!p.memory
          : p.kind === 'burn'
            ? !deps.LocalHeat.wound(s) || p.unwrapped === true
            : p.length === count(s, p))
      )
    return !!p.mark
  }
  const label = (s: State, k: string, q: { name: string }) =>
    k === 'nose' ? (deps.Rhinitis.clinic(s)?.name ?? '') : deps.Clinic.site(s)?.name + ' · ' + q.name
  function pay(s: State, p: OutpatientShift, how: string, api: Actions) {
    const q = allowed(s, p.kind, api)
    assert(how === 'paper' || how === 'mobile', '请出示付款码或现钞。')
    assert(q.name && q.price !== undefined && q.min !== undefined, '请核对费用。')
    const tender = s.tender
    try {
      s.tender = how
      api.counter(s, label(s, p.kind, { name: q.name }), q.price)
    } finally {
      if (tender === undefined) delete s.tender
      else s.tender = tender
    }
    Object.assign(p, { stage: 'desk', id: s.l.entries[s.l.entries.length - 1].id, price: q.price, min: q.min })
    if (numbered(p)) {
      p.mark = 0
      if (['lab', 'take'].includes(p.kind)) p.length = 0
    } else if (p.kind === 'fill') {
      p.turned = 0
      p.packed = 0
    }
    api.indoors(s, q.min - minutes[p.kind])
  }
  function give(s: State, p: OutpatientShift, api: Actions) {
    const k = p.kind
    if (!ready(s, p)) {
      if (k === 'fill') assert(false, '药袋还缺东西。核对联上勾过的包装。')
      if (numbered(p)) {
        if (k === 'nose') {
          assert(p.mark === strip(s, p).at, '月历上的圈和医生写的日期没对上。')
          assert(false, '随诊卡还空着。挑一件今天想记住的事。')
        }
        assert(p.mark === strip(s, p).at, '压线底下的号码和自己的票根对不上。')
        if (k === 'burn') assert(false, '领用联还粘在包上，先把纸封拆开。')
        assert(false, '纸边没对齐。夹口要露出全部勾过的行。')
      }
      assert(false, '医生把铅笔递了过来。“你先指给我看。”')
    }
    assert(p.price !== undefined, '请核对费用。')
    const memory = k === 'nose' && p.memory ? deps.Rhinitis.memory(s, p.memory) : undefined
    const focus = k === 'visit' || k === 'review' ? (topics(s, p).find((l) => l.key === p.mark)?.name ?? '') : ''
    api.indoors(s, minutes[k])
    if (s.failure) return
    if (k === 'nose' && memory) deps.Rhinitis.finish(s, api, memory)
    else
      deps.Clinic.finish(s, k, { name: k === 'burn' ? '烫伤检查与包扎' : titles[k], price: p.price, focus }, api)
    const { at, loc, origin, kind, price, id, min } = p
    s.outpatientShift = { at, loc, origin, kind, price, id, min, stage: 'receipt' }
  }
  function desk(s: State, p: OutpatientShift, a: string, b: string, api: Actions) {
    const { index } = api
    if (a === 'give') return give(s, p, api)
    if (p.kind === 'nose' && a === 'memory') {
      assert(
        (b === 'wind' || b === 'ticket' || b === 'wake') && memories(s).some((l) => l.key === b),
        '这枚图章不在随诊卡旁。'
      )
      p.memory = b
      return
    }
    if (p.kind === 'burn' && a === 'unwrap') {
      assert(deps.LocalHeat.wound(s), '医生把材料原封放回。')
      assert(!p.unwrapped, '领用联已经拆开了。')
      p.unwrapped = true
      return
    }
    if (p.kind === 'fill') {
      const i = index(b),
        item = parcels(s, p)[i]
      assert(item && ['reverse', 'pack'].includes(a), '没有找到这个包装。')
      assert(!((p.packed ?? 0) & (1 << i)), '这件已经装进袋里了。')
      if (a === 'reverse') p.turned = (p.turned ?? 0) ^ (1 << i)
      else {
        assert((p.turned ?? 0) & (1 << i), '先翻过来看背面的号签和封口。')
        assert(!('damaged' in item && item.damaged), '纸封裂了。药师把同名的另一件推了过来。')
        assert(good(s, p, item), '这是旁边那位的号。药师把两盒分开了。')
        p.packed = (p.packed ?? 0) | (1 << i)
      }
    } else if (numbered(p)) {
      const n = index(b)
      assert(
        (a === 'mark' && int(n, 0, 6)) || (a === 'length' && p.length !== undefined && int(n, 0, 5)),
        '滑轨到头了。'
      )
      p[a] = n
    } else {
      assert(a === 'mark' && topics(s, p).some((l) => l.key === b), '病历上没有这一项。')
      p.mark = b
    }
  }
  function act(s: State, a: string, b: string, api: Actions) {
    const p = F(s),
      { index } = api
    assert(s.mode === 'city' && !s.failure && !s.asleep && deps.Clinic.site(s), '请到门诊窗口办理。')
    if (['ticket', 'attach', 'transfer'].includes(a)) {
      if (a === 'transfer') assert(b && referral(s, p) === b, '这张回单接不上下一窗。')
      else assert(!p || (p.stage === 'form' && p.kind === b), '先收好手上这张号纸。')
      assert(isKind(b), '挂号单上没有这项。')
      allowed(s, b, api, true)
      const ticket: OutpatientShift = {
        loc: s.loc,
        at: s.t,
        kind: b,
        origin: p?.origin || 'street',
        stage: 'queue',
      }
      if (a !== 'ticket') {
        const sheet = carried(s, b)
        assert(sheet && papers(s, ticket).some((l) => l.key === sheet), '夹里没有配套的旧单。')
        ticket.paper = sheet
      }
      s.outpatientShift = ticket
      return
    }
    assert(p, '请先取一张号纸。')
    if (a === 'leave') {
      assert(p.stage !== 'receipt', '回单还没收好。')
      if (p.id) {
        assert(b === 'tear', '已经收款。现在离开不退费。')
        api.note(s, '中途离诊', titles[p.kind] + '已收 ¥' + p.price + '，没办完。')
      }
      delete s.outpatientShift
      return
    }
    if (p.stage === 'receipt') {
      assert(a === 'collect', '收好这次的回单。')
      delete s.outpatientShift
      return
    }
    if (p.stage === 'queue') {
      if (a === 'pin') {
        const sheet = papers(s, p).find((l) => l.key === b)
        assert(sheet && !p.paper, '先翻翻钱包里的纸。')
        assert(needed(s, p).includes(b), sheet.text + ' 这张先放回去。')
        p.paper = b
        return
      }
      assert(a === 'door' && int(index(b), 0, 2), '在候诊厅等叫号。')
      assert(p.paper, '夹子里空着，先把单据放进来。')
      const q = call(s, p)
      if (index(b) !== q.slot) {
        api.advance(s, q.extra)
        api.note(s, '过号重排', '走错窗口，绕回队尾多等了 ' + q.extra + ' 分钟。')
        p.at = s.t
        const reason = quote(s, p.kind).issue
        if (s.failure || (reason && !editable(s, p.kind))) {
          if (!s.failure) api.note(s, '过号停诊', '多排 ' + q.extra + ' 分钟。' + reason)
          delete s.outpatientShift
        } else if (!papers(s, p).some((l) => l.key === p.paper)) delete p.paper
      } else p.stage = 'counter'
      return
    }
    if (p.stage === 'counter') {
      if (a === 'add' || a === 'drop') {
        assert(['lab', 'review', 'fill'].includes(p.kind), '这次没有可以改的项目。')
        deps.Clinic.act(s, a, b, api)
        if (p.kind !== 'fill') {
          p.kind = (deps.Clinic.order(s)?.keys.length ?? 0) ? 'lab' : 'review'
          p.paper = p.kind === 'lab' ? 'request' : needed(s, p)[0]
        }
      } else {
        assert(a === 'pay', '请核对费用。')
        pay(s, p, b, api)
      }
      return
    }
    assert(p.stage === 'desk', '请先挂号。')
    desk(s, p, a, b, api)
  }
  function receipt(s: State, p: OutpatientShift) {
    if (p.kind === 'nose')
      return (
        !!s.rhinitis &&
        s.rhinitis.visits > 0 &&
        s.rhinitis.consult >= s.t + 30 * D &&
        s.rhinitis.memory?.at === s.t - minutes.nose * 60 &&
        s.rhinitis.memory.loc === p.loc
      )
    if (p.kind === 'visit')
      return (
        deps.Clinic.order(s)?.opened === s.t &&
        deps.Clinic.order(s)?.loc === p.loc &&
        deps.Clinic.order(s)?.stage === 'request'
      )
    if (p.kind === 'fill')
      return (
        !deps.Clinic.order(s) &&
        deps.Clinic.receipt(s)?.t === s.t &&
        s.clinic?.pickup?.loc === p.loc &&
        s.clinic?.pickup?.price === p.price
      )
    if (p.kind === 'take' || p.kind === 'lab')
      return report(s)?.t === s.t && report(s).loc === p.loc && report(s).price === p.price
    if (p.kind === 'review') return !deps.Clinic.order(s) || deps.Clinic.order(s)?.stage === 'fill'
    return !deps.LocalHeat.wound(s) || deps.LocalHeat.wound(s)?.dressed
  }
  function valid(s: State) {
    const p = F(s)
    if (p === undefined) return true
    if (
      !p ||
      s.mode !== 'city' ||
      s.failure ||
      s.job ||
      s.bench ||
      s.cooking ||
      s.shift ||
      s.loaded ||
      s.vendor?.shift ||
      s.journey ||
      s.asleep ||
      s.inside ||
      s.loc !== p.loc ||
      !deps.Clinic.site(s) ||
      !int(p.at, 0, s.t) ||
      !kinds.includes(p.kind) ||
      !['street', 'file', 'nose'].includes(p.origin) ||
      (p.origin === 'nose') !== (p.kind === 'nose' && p.origin !== 'street')
    )
      return false
    const paid = p.stage === 'desk' || p.stage === 'receipt'
    const form = p.stage === 'form',
      queued = p.stage === 'queue'
    const fields = ['stage', 'kind', 'loc', 'at', 'origin']
    if (!paid && (p.at !== s.t || (!form && !queued && p.stage !== 'counter'))) return false
    if (form && p.origin === 'street') return false
    if (paid) {
      fields.push('id', 'price', 'min')
      const row = s.l.entries.find((v) => v.id === p.id)
      const q = { name: p.kind === 'burn' ? '烫伤检查与包扎' : titles[p.kind] }
      if (
        !int(p.min, minutes[p.kind], 180) ||
        !int(p.price, 1, 500) ||
        !row ||
        row.kind !== 'cash' ||
        row.at !== p.at ||
        row.amount !== -p.price * 100 ||
        row.label !== label(s, p.kind, q) ||
        s.t !== p.at + (p.min - (p.stage === 'desk' ? minutes[p.kind] : 0)) * 60
      )
        return false
      if (p.stage === 'receipt') return Object.keys(p).every((k) => fields.includes(k)) && !!receipt(s, p)
    }
    const before = { ...s, t: p.at }
    if (!options(before).includes(p.kind) && !(p.kind === 'burn' && paid)) return false
    const q = quote(before, p.kind)
    if (
      paid
        ? q.price !== p.price || q.min !== p.min
        : q.issue && ((!queued && p.stage !== 'counter') || !editable(s, p.kind))
    )
      return false
    if (!form) {
      fields.push('paper')
      if ((!queued || p.paper !== undefined) && !needed(s, p).includes(p.paper ?? '')) return false
    }
    if (paid) {
      if (p.kind === 'fill') {
        fields.push('turned', 'packed')
        const list = parcels(s, p)
        if (
          !int(p.turned, 0, (1 << list.length) - 1) ||
          !int(p.packed, 0, p.turned) ||
          ((p.turned ?? 0) & p.packed) !== p.packed ||
          list.some((l, i) => (p.packed ?? 0) & (1 << i) && !good(s, p, l))
        )
          return false
      } else {
        fields.push('mark')
        if (numbered(p)) {
          if (!int(p.mark, 0, 6)) return false
          if (p.kind === 'nose') {
            fields.push('memory')
            if (p.memory !== undefined && !memories(s).some((l) => l.key === p.memory)) return false
          }
          if (p.kind === 'burn') {
            fields.push('unwrapped')
            if (p.unwrapped !== undefined && p.unwrapped !== true) return false
          }
          if (['lab', 'take'].includes(p.kind)) {
            fields.push('length')
            if (!int(p.length, 0, 5)) return false
          }
        } else if (p.mark !== undefined && !topics(s, p).some((r) => r.key === p.mark)) return false
      }
    }
    return Object.keys(p).every((k) => fields.includes(k))
  }
  return Object.freeze({
    open,
    act,
    valid,
    link,
    hours,
    titles,
    rooms,
    options,
    carried,
    referral,
    quote,
    call,
    needed,
    papers,
    topics,
    memories,
    editable,
    count,
    strip,
    numbered,
    parcels,
    ready,
  })
}
export type OutpatientApi = ReturnType<typeof createOutpatient>
