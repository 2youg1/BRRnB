import type { ExposureActions } from './exposure'
import { H, D, end, date, when } from './calendar.ts'
import { reject, assertRule } from './rejection.ts'
import type { WorldState, StartSettings, Seed } from './state'
import type { ParkingState } from './parking-rules'
export type CivicState = {
  since: number
  auto: boolean
  settled: number
  tow?: string
  last?: { at: number; zone?: number; text: string }
} & StartSettings
type State = WorldState & { civic?: CivicState; parking?: ParkingState; warming?: boolean | string }
type Resident = State & { civic: CivicState }
type Contract = Required<StartSettings>
type Actions = ExposureActions & {
  settle(s: State): void
}
type Ui = {
  row: (cmd: string, title: string, text: string, value: string, icon?: string) => string
  act: (cmd: string, title: string, css?: string, attr?: string) => string
  line: (name: string, text: string) => string
  label: (name: string) => string
  note: (text: string) => string
}
type Dependencies = {
  htmlText(seed: Seed): string
  Ledger: {
    post(
      l: State['l'],
      id: string,
      label: string,
      amount: number,
      t: number,
      paper?: number,
      channel?: string
    ): boolean
    network(s: State): { extra: number }
  }
  Purse: {
    digital(s: State): number
    tender(s: State, amount: number, online: boolean): { paper: number; channel: string }
    cashpoint(s: State): { time: number }
  }
  Frost: { impaired(s: State): boolean; shelterTime: number }
  W: {
    issues(s: State): { type: string; variant?: number; key: string; title: string }[]
    phoneTemp(s: State): number
    zones: readonly (readonly [string, ...unknown[]])[]
    forecast(s: State): { storm: boolean }
  }
  Power: { spend(s: State, kind: string, load: number, temp: number): boolean }
  Complications: { begin(s: State, key: string): void; attended(s: State, key: string, api: Actions): void }
  Disruption: { grid(s: State, zone: number): { road: number } }
  Exposure: { act(s: State, cmd: string, a: string, b: null, api: Actions): boolean }
  Bench: { protect(s: State, minutes: number): void }
}
const salary = 4000
const monthly = 1000
const takeHome = salary - monthly
const payouts = Object.freeze([0, 4000, 7000, 10000])
const savingsDigits = 4
const maxSavings = 10 ** savingsDigits - 1
const savingsText = (value: string) =>
  value
    .normalize('NFKC')
    .replace(/[^0-9]/g, '')
    .slice(0, savingsDigits)
const savingsList = [0, 1000, takeHome, 6000]
const format = (n: number) => '¥' + n.toLocaleString('zh-CN')
const validSetup = ({ savings, months }: StartSettings) =>
  savings != null &&
  months != null &&
  Number.isSafeInteger(savings) &&
  savings >= 0 &&
  savings <= maxSavings &&
  Number.isInteger(months) &&
  months >= 0 &&
  months < payouts.length
function setup(settings: StartSettings = {}) {
  const savings = settings.savings ?? takeHome,
    months = settings.months ?? 2
  if (!validSetup({ savings, months })) reject('请核对存款和补偿月数。')
  return { savings, months }
}
export function createBenefits(deps: Dependencies) {
  function open(s: State, settings: StartSettings) {
    const q = setup(settings)
    s.civic = { ...q, since: s.t, auto: false, settled: 0 }
    if (!deps.Ledger.post(s.l, 'savings', '随身存款', q.savings * 100, s.t, Math.min(100, q.savings) * 100))
      reject('上期结余未入账。')
  }
  function restore(s: State) {
    if (s.civic === undefined) s.civic = { since: s.t, auto: false, settled: 0 }
  }
  function leave(s: State & { civic: CivicState & Contract }, note: Actions['note']) {
    const c = s.civic
    const amount = payouts[c.months]
    if (!deps.Ledger.post(s.l, 'office', '离职补偿 · ' + c.months + ' 个月', amount * 100, s.t))
      reject('离职凭证已签收。')
    note(
      s,
      '北岸精工 · 人事',
      (amount ? '补偿实收 ' + format(amount) + '。' : '补偿一栏写了个零。') + '十点，工位钥匙交总务。'
    )
  }
  let dates: number[] | undefined
  function billingDates() {
    if (!dates) {
      dates = []
      for (let t = 0; t < end; t += D) if (date(t).md.endsWith('10日')) dates.push(t)
      Object.freeze(dates)
    }
    return dates
  }
  const scheduled = (s: State) => {
    const c = s.civic
    return c ? billingDates().filter((t) => c.since < t) : []
  }
  const due = (s: State) => scheduled(s)[s.civic?.settled || 0] ?? Infinity
  const eligible = (s: State) => due(s) > s.t
  const denied = '专项扣除欠缴，市民服务暂停。'
  const reason = (s: State) => (eligible(s) ? '' : denied)
  const id = (t: number) => 'city/' + t
  const label = (t: number) => '专项扣除 · ' + date(t).md.slice(0, 3)
  function status(s: State) {
    const list = scheduled(s)
    const { settled = 0, auto = false } = s.civic || {}
    const unpaid = list.slice(settled).filter((t) => t <= s.t)
    const next = list.find((t) => t > s.t)
    const rows = list.map((t, i) => ({ t, stamp: date(t).md, paid: i < settled, open: t <= s.t }))
    const balance = unpaid.length * monthly
    return { next, rows, unpaid, balance, auto, active: !balance }
  }
  function pay(s: State, t: number, channel: string) {
    if (!s.civic || due(s) !== t || t > s.t) reject('这期还没出账。')
    const amount = monthly * 100
    const tender =
      channel === 'auto' ? { paper: 0, channel: 'card' } : deps.Purse.tender(s, amount, channel === 'online')
    if (!deps.Ledger.post(s.l, id(t), label(t), -amount, s.t, -tender.paper, tender.channel))
      reject('没有扣款，请核对余额。')
    s.civic.settled++
  }
  function tick(s: State, api: Pick<Actions, 'note' | 'settle'>) {
    if (!s.civic) return
    if (billingDates().includes(s.t + 18 * H)) {
      api.note(
        s,
        '泽行 · 明日出账',
        '专项扣除 ' + format(monthly) + (s.civic.auto ? '，从电子余额代扣。' : '，尚未开通代扣。')
      )
    }
    if (!billingDates().includes(s.t) || s.t <= s.civic.since || eligible(s)) return
    api.settle(s)
    let paid = false
    if (s.civic.auto && s.t === due(s) && deps.Purse.digital(s) >= monthly * 100) {
      pay(s, s.t, 'auto')
      paid = true
    }
    const fail = s.civic.auto ? '代扣未成，' : ''
    api.note(
      s,
      label(s.t),
      paid
        ? '已代扣 ' + format(monthly) + '。'
        : fail + '待缴 ' + format(status(s).balance) + '。市民服务已暂停。'
    )
  }
  function incident(s: State) {
    if (deps.Frost.impaired(s)) return { name: '街头失温', info: '报位置，等巡逻车接应', min: 12, cold: true }
    const jam = deps.W.issues(s).find((e) => e.type === 'van' && [0, 2, 5].includes(e.variant ?? 0))
    if (jam) return { name: jam.title, info: '请巡警来疏通', min: 25, key: jam.key }
    const p = s.parking
    const ticket = p && [p.zone, p.lot, p.scan].join('-')
    if (p?.zone === s.loc && p.position === 'tow' && p.delay >= 15 && s.civic?.tow !== ticket)
      return { name: '移车查询', info: '查保管点，少跑一趟', min: 5, tow: true, ticket }
    const last = s.civic?.last
    const next = last?.zone === s.loc ? last.at + 30 * 60 : 0
    const reason = s.t < next ? '本区路况 ' + when(next) + ' 更新。遇到险情仍可接通。' : ''
    return { name: '路况询问', info: '接通交警值班台', min: 3, reason }
  }
  function report(s: Resident, api: Actions) {
    const call = incident(s)
    assertRule(!call.reason, call.reason)
    const load = 8 + deps.Ledger.network(s).extra
    assertRule(deps.Power.spend(s, 'civic', load, deps.W.phoneTemp(s)), '电量不够拨号。')
    let reply
    if (call.key) {
      s.cleared.push(call.key)
      reply = '路口空出来了，车辆一辆接一辆掉头。'
    } else if (call.tow && s.parking) {
      const saved = Math.min(25, s.parking.delay)
      s.parking.delay -= saved
      s.civic.tow = call.ticket
      reply = '保管点的位置发过来了，能少绕 ' + saved + ' 分钟。'
    } else if (call.cold) {
      s.inside = null
      s.warming = 'shelter'
      deps.Complications.begin(s, 'shelter')
      reply = '车门打开了。脚上的雪在橡胶垫上融成一滩。'
    } else {
      const grid = deps.Disruption.grid(s, s.loc)
      reply =
        deps.W.zones[s.loc][0] +
        '。' +
        (grid.road < 0.65
          ? '路口限流，货运车辆在排队。'
          : deps.W.forecast(s).storm
            ? '积雪未清，转弯处有人指挥。'
            : '主路还能走，支路要看现场。')
    }
    if (call.cold) {
      const before = s.t
      deps.Exposure.act(s, 'care', 'shelter', null, api)
      if (!s.failure) api.advance(s, call.min)
      delete s.warming
      deps.Complications.attended(s, 'shelter', api)
      deps.Bench.protect(s, (s.t - before) / 60)
    } else api.advance(s, call.min)
    if (s.failure) return
    s.civic.last = { at: s.t, zone: s.loc, text: reply }
    api.note(s, '报警台 · ' + call.name, reply)
  }
  const counterTime = (s: State) => deps.Purse.cashpoint(s).time + 5
  function act(s: Resident, k: string, api: Actions) {
    const q = status(s)
    if (k === 'call') {
      assertRule(q.active, denied)
      return report(s, api)
    }
    if (k === 'auto' || k === 'manual') {
      assertRule(!!q.next && (!q.balance || k === 'manual'), '请先补齐到期账单。')
      assertRule(s.civic.auto !== (k === 'auto'), '代扣设置没有变化。')
      assertRule(
        deps.Power.spend(s, 'civic', 5 + deps.Ledger.network(s).extra, deps.W.phoneTemp(s)),
        '电量不够签约。'
      )
      s.civic.auto = k === 'auto'
      api.note(
        s,
        '泽行 · 专项扣除',
        s.civic.auto ? '每月 10 日从电子余额代扣 ' + format(monthly) + '。' : '已改为手动缴费。'
      )
      api.advance(s, 2)
      return
    }
    assertRule(k === 'desk' || k === 'online')
    assertRule(q.balance, '没有到期的账单。')
    pay(s, q.unpaid[0], k)
    api.note(
      s,
      label(q.unpaid[0]),
      '已缴 ' +
        format(monthly) +
        '。' +
        (eligible(s) ? '市民服务恢复。' : '还有 ' + (q.unpaid.length - 1) + ' 期。')
    )
    api.advance(s, k === 'desk' ? counterTime(s) : 2)
  }
  function valid(s: State) {
    const c = s.civic
    const opening = s.l.entries.find((r) => r.id === 'savings')
    if (
      opening &&
      (!Number.isInteger(opening.amount / 100) || opening.amount < 0 || opening.amount > maxSavings * 100)
    )
      return false
    if (c === undefined) return true
    if (
      !c ||
      Array.isArray(c) ||
      !Number.isSafeInteger(c.since) ||
      c.since < 0 ||
      c.since > s.t ||
      typeof c.auto !== 'boolean' ||
      !Number.isInteger(c.settled) ||
      c.settled < 0
    )
      return false
    if (
      c.last !== undefined &&
      (!Number.isSafeInteger(c.last?.at) ||
        c.last.at < 0 ||
        c.last.at > s.t ||
        typeof c.last.text !== 'string' ||
        c.last.text.length > 120)
    )
      return false
    if (c.last?.zone !== undefined && (!Number.isInteger(c.last.zone) || !deps.W.zones[c.last.zone])) return false
    if (c.tow !== undefined && (typeof c.tow !== 'string' || !/^\d{1,2}-\d{1,16}-\d{1,10}$/.test(c.tow)))
      return false
    if (c.savings !== undefined || c.months !== undefined) {
      if (!validSetup(c) || c.savings == null || c.months == null) return false
      if (!opening || opening.at !== c.since || opening.amount !== c.savings * 100) return false
      const office = s.l.entries.find((r) => r.id === 'office')
      const waiting =
        s.mode === 'office' &&
        ['morning', 'commute', 'meeting', 'agenda', 'roster', 'result'].includes(s.prologue ?? '')
      if (waiting ? !!office : office?.amount !== payouts[c.months] * 100) return false
    }
    const list = scheduled(s)
    const rows = s.l.entries.filter((e) => e.id?.startsWith('city/'))
    return (
      c.settled <= list.length &&
      rows.length === c.settled &&
      rows.every(
        (r, i) =>
          r.id === id(list[i]) &&
          r.at >= list[i] &&
          r.at <= s.t &&
          r.amount === -monthly * 100 &&
          r.kind === 'cash' &&
          r.label === label(list[i])
      )
    )
  }

  function total(q: Contract) {
    return format(q.savings + payouts[q.months])
  }
  function opening(q: Contract & { seed: Seed }, ui: Pick<Ui, 'act'>) {
    const { act } = ui
    const seed = deps.htmlText(q.seed)
    const field =
      '<label class="ct-seed" for="start-seed"><b>世界种子</b>' +
      '<input type="text" id="start-seed" maxlength="48" autocomplete="off" autocapitalize="none" spellcheck="false" ' +
      'placeholder="留空随机" title="最多 48 字，可填中文、英文、数字或 BRR 编号" value="' +
      seed +
      '"></label>'
    const stamp =
      '<svg viewBox="0 0 50 50" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M1 2h48v46H1zm3 3v40h42V5zm4 6h6v22h4V11h5v28H8zm19 0h15v5h-9v6h9v5h-9v6h9v6H27z"/></svg>'
    const ring =
      '<svg class="ct-ink" viewBox="0 0 100 48" preserveAspectRatio="none" aria-hidden="true"><path d="M78 6C62 1 16 4 6 20Q-3 35 27 41C58 48 103 35 93 17Q87 5 54 5L42 6" pathLength="100"/></svg>'
    const tick =
      '<svg class="ct-pen" viewBox="0 0 28 22" aria-hidden="true"><path d="M2 12Q7 14 10 20Q15 11 26 2" pathLength="100"/></svg>'
    const option = (k: keyof Contract, n: number, t: string) =>
      act(
        'contract:' + k + ':' + n,
        (k === 'months' ? ring : '<i>' + tick + '</i>') + t,
        'ct-chip',
        'aria-pressed="' + (q[k] === n) + '"'
      )
    const close = act(
      'close',
      '<svg viewBox="0 0 28 28" aria-hidden="true"><path d="m8 8 12 12M8 20 20 8"/></svg>',
      'ct-close',
      'aria-label="关闭"'
    )
    const noise =
      '<svg class="ct-grain" aria-hidden="true" width="100%" height="100%"><defs><filter id="cotton6" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".73" numOctaves="3" seed="14" stitchTiles="stitch"/></filter></defs><rect x="0" y="0" width="100%" height="100%" filter="url(#cotton6)"/></svg>'
    return (
      '<div class="ct-pack"><i class="ct-copy ct-third"></i><i class="ct-copy ct-second"></i><section class="ct-account">' +
      noise +
      close +
      '<div class="ct-company"><span>' +
      stamp +
      '北岸精工</span><i></i><small>个人留存联</small></div>' +
      '<div class="ct-payslip"><div class="ct-head"><h2>十月工资单</h2><span>2030 / 10</span></div><div class="ct-series"><span>上南泽厂区　　姓名　<b>享平</b></span><code>No.114514</code></div>' +
      '<div class="ct-table"><div>标称工资<b>' +
      format(salary) +
      '</b></div><div>税务和专项扣除<b>−' +
      format(monthly) +
      '</b></div><div>实发工资<b>' +
      format(takeHome) +
      '</b></div></div>' +
      '<div class="ct-file"><i aria-hidden="true"></i>' +
      field +
      '<span>已入账</span></div></div>' +
      '<div class="ct-cut" aria-hidden="true"></div>' +
      '<div class="ct-book"><div class="ct-bar"><b>现有存款</b><label for="start-savings">自填　¥ <input type="text" inputmode="numeric" maxlength="' +
      savingsDigits +
      '" autocomplete="off" id="start-savings" value="' +
      q.savings +
      '" aria-label="现有存款，最多 ' +
      maxSavings +
      ' 元"></label></div>' +
      '<div class="ct-options ct-savings" role="group" aria-label="现有存款">' +
      savingsList.map((n) => option('savings', n, '<b>' + format(n) + '</b>')).join('') +
      '</div>' +
      '<div class="ct-bar"><b>离职补偿</b><small>税后实发</small></div><div class="ct-options ct-month" role="group" aria-label="离职补偿">' +
      payouts.map((n, i) => option('months', i, '<span>' + i + ' 个月</span><b>' + format(n) + '</b>')).join('') +
      '</div>' +
      '<div class="ct-memo"><span>每月 10 日另缴专项扣除 <b>' +
      format(monthly) +
      '</b></span><span>欠缴暂停救助、补助及报警等市民服务。</span></div></div>' +
      '<div class="ct-start"><div aria-live="polite" aria-atomic="true"><small>离职后合计</small><b id="start-total">' +
      total(q) +
      '</b></div>' +
      act('begin', '<b>出门上班</b><span aria-hidden="true">→</span>', 'ct-play') +
      '</div></section></div>'
    )
  }
  function select(q: Contract, still: boolean, editing = false) {
    const input = document.querySelector<HTMLInputElement>('#start-savings')
    if (!input) return
    if (!editing) input.value = String(q.savings)
    for (const button of document.querySelectorAll<HTMLElement>('.ct-chip')) {
      const [, key, num] = (button.dataset.go ?? '').split(':')
      if (key !== 'savings' && key !== 'months') continue
      const on = q[key] === Number(num)
      if (on === (button.getAttribute('aria-pressed') === 'true')) continue
      button.setAttribute('aria-pressed', String(on))
    }
    const el = document.getElementById('start-total')
    const next = total(q)
    if (!el || el.textContent === next) return
    el.textContent = next
    if (still || editing) return
    el.getAnimations().forEach((a) => a.cancel())
    el.animate(
      [
        { opacity: 0.3, transform: 'translateY(-3px)' },
        { opacity: 0.94, transform: 'translateY(1px)', offset: 0.54 },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 255, easing: 'cubic-bezier(.18,.8,.25,1)' }
    )
  }
  function link(s: State, ui: Pick<Ui, 'row'>) {
    const q = status(s)
    return ui.row(
      'nav:benefits',
      '专项扣除 · 市民服务',
      q.balance
        ? '欠缴 ' + q.unpaid.length + ' 期 · 服务暂停'
        : q.next
          ? date(q.next).md + ' · ' + (q.auto ? '代扣' : '手动缴费')
          : '本季已结清',
      q.balance ? format(q.balance) : q.next ? format(monthly) : '',
      'list'
    )
  }
  function view(s: State, ui: Ui) {
    const { act, row, label, note, line } = ui
    const q = status(s),
      c = s.civic
    const headline = q.balance ? '待补缴' : q.next ? '下一期　' + date(q.next).md : '冬季账单已结清'
    const pass =
      '<div class="bc-pass' +
      (q.active ? '' : ' bc-hold') +
      '"><div><span>上南泽市　 /　个人凭证</span><b>' +
      s.hero +
      '</b></div><small>' +
      headline +
      '</small><strong>' +
      format(q.balance || (q.next ? monthly : 0)) +
      '</strong><footer><b>' +
      (q.active ? '服务正常' : '服务暂停') +
      '</b><span>每月 10 日</span></footer></div>'
    const pay = q.balance
      ? '<div class="bc-pay">' +
        row('civic:online', '在线缴费', date(q.unpaid[0]).md + ' · 电子余额', '¥' + monthly, 'phone') +
        row('nav:teller', '去泽行代收柜台', counterTime(s) + ' 分钟 · 现金或合付', '¥' + monthly, 'wallet') +
        '</div>'
      : ''
    const bills =
      '<div class="bc-dates">' +
      q.rows
        .map(
          (r) =>
            '<div class="' +
            (r.paid ? 'paid' : r.open ? 'open' : '') +
            '"><span>' +
            r.stamp +
            '</span><b>' +
            (r.paid ? '已缴' : r.open ? '待缴' : '未出账') +
            '</b></div>'
        )
        .join('') +
      '</div>'
    const auto =
      q.next && (!q.balance || q.auto)
        ? act(
            'civic:' + (q.auto ? 'manual' : 'auto'),
            '<span><b>银行卡代扣</b><small>每月 10 日零点 · 余额不足时不扣</small></span><i></i>',
            'bc-switch',
            'role="switch" aria-checked="' + q.auto + '"'
          )
        : ''
    const call = incident(s)
    const report = !q.active
      ? note('报警台　·　暂停接入')
      : call.reason
        ? note(call.reason)
        : row(
            'civic:call',
            call.info,
            call.name + ' · ' + (call.min + (call.cold ? deps.Frost.shelterTime : 0)) + ' 分钟',
            '',
            'phone'
          )
    const history = c?.last ? note(when(c.last.at) + '　' + c.last.text) : ''
    const service =
      label('市民服务') +
      line('救助餐、避寒点与急转床', q.active ? '已开通' : '停用') +
      line('公共门诊、阅览席与集体宿舍', q.active ? '已开通' : '停用') +
      line('信箱与封箱补贴', q.active ? '按当期政策' : '停发')
    return (
      '<section class="bc-panel">' +
      pass +
      pay +
      bills +
      auto +
      label('市警报警台') +
      report +
      history +
      service +
      (c?.months !== undefined
        ? label('离职清单') +
          line('现有存款', format(c.savings ?? 0)) +
          line(c.months + ' 个月 · 税后补偿', format(payouts[c.months]))
        : '') +
      '</section>'
    )
  }
  return Object.freeze({
    open,
    restore,
    leave,
    tick,
    act,
    status,
    eligible,
    reason,
    denied,
    select,
    valid,
    incident,
    setup,
    savingsText,
    total,
    monthly,
    counterTime,
    takeHome,
    salary,
    payouts,
    opening,
    view,
    link,
  })
}
export type BenefitsApi = ReturnType<typeof createBenefits>
