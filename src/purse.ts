import type { BorrowedPower } from './charging'
import { reject } from './rejection.ts'
import { end, when } from './calendar.ts'
import type { WorldState, LedgerEntry } from './state'
import type { LedgerApi } from './ledger'
import type { PowerApi } from './power'
export type Tender = 'paper' | 'mobile'
export interface PurseState extends WorldState {
  tender?: Tender
  warming?: boolean
  borrowedPower?: BorrowedPower
}
type State = PurseState
type Html = (...parts: string[]) => string
type Ui = {
  links?: string
  act: Html
  line: Html
  label: Html
  note: Html
  cash: (cents: number) => string
  row: Html
}
export type PaymentActions = {
  assert: (condition: unknown, message?: string) => void
  note: (s: State, title: string, text: string) => void
  advance: (s: State, min: number) => void
}
type Actions = PaymentActions
type Dependencies = {
  Ledger: LedgerApi
  W: { power(s: State): { usable: number; locked: boolean }; phoneTemp(s: State): number }
  Power: PowerApi
  Charging: { connected(s: State): boolean }
  Moisture: { canCharge(s: State): boolean }
  Admission: { atm(s: State, fee: number): boolean; atmInside(s: State, fee: number): boolean }
}

export function createPurse(deps: Dependencies) {
  const scan = 9
  const notes = (s: State) => s.l.notes ?? 0
  const digital = (s: State) => deps.Ledger.mobile(s.l)
  const kiosk = (z: number) => [0, 2, 3, 4, 5, 8, 10, 12, 15, 17, 19, 22].includes(z)
  const scanCost = (s: State) => scan + deps.Ledger.network(s).extra
  const chargeable = (s: State) => deps.W.power(s).usable >= scanCost(s)
  const method = (paper: number, amount: number) => (paper === amount ? 'paper' : paper ? 'mix' : 'mobile')
  function paperPart(s: State, amount: number, online = false) {
    const useNotes = !online && (s.tender === 'paper' || !chargeable(s))
    return useNotes ? Math.min(notes(s), amount) : Math.max(0, amount - digital(s))
  }
  function tender(s: State, amount: number, online = false, repaying = false) {
    if (!Number.isSafeInteger(amount) || amount < 0 || amount > s.l.cash) reject('余额不足，交易未完成。')
    if (!amount) return { paper: 0, channel: '' }
    const mobile = digital(s)
    const network = deps.Ledger.network(s)
    if (online && !repaying && amount > network.limit)
      reject('本区信号弱，线上单笔限 ¥' + network.limit / 100 + '。换个街区再试。')
    if (online && mobile < amount) reject('电子余额不足。存入现钞后再试。')
    if (online && !repaying && s.l.bill?.arrears) reject('上期账单尚有欠付。钱包里可以补扣。')
    if (online && !chargeable(s)) reject(s.phoneOff ? '手机已关机，先开机。' : '付款码没有亮起来。充电后再试。')
    const paper = paperPart(s, amount, online)
    if (paper < amount && !deps.Power.spend(s, 'wallet', scan + network.extra, deps.W.phoneTemp(s)))
      reject('付款码没亮，现金也不够。钱包里有插卡应急线。')
    return { paper, channel: method(paper, amount) }
  }
  function pay(s: State, title: string, yuan: number, online = false) {
    if (yuan === 0) return
    const amount = Math.round(yuan * 100)
    const { paper, channel } = amount < 0 ? { paper: amount, channel: 'paper' } : tender(s, amount, online)
    if (!deps.Ledger.post(s.l, 'pay' + ++s.seq, title, -amount, s.t, -paper, channel))
      reject('款项未结，请核对余额。')
  }
  function cashpoint(s: State) {
    const near = kiosk(s.loc)
    const fee = near ? 0 : 3
    const time = near ? 10 : 35
    const name = near ? '泽行 · 自助柜员机' : '合作代办点'
    return { name, time, fee }
  }
  const minutes = (bank: boolean) => (bank ? 18 : 15)
  function chargeIssue(s: State, bank: boolean) {
    if (deps.Charging.connected(s)) return '先拔掉共享充电宝。'
    if (!deps.Moisture.canCharge(s)) return '充电口没通过自检，先晾干或送检。'
    if (s.t + minutes(bank) * 60 >= end) return '入春前来不及充完这段。'
    if (bank) {
      if (!s.items?.bank) return '充电宝空了。'
      return s.p.capacity - s.p.charge > 12 ? '' : '手机几乎满电。'
    }
    if (chargeable(s)) return '现在能亮码了。'
    return digital(s) >= 300 ? '' : '电子余额不足 ¥3，无法凭卡挂账。'
  }
  const canBoost = (s: State) => !chargeIssue(s, false)
  const boostLink = (row: Html, s: State) =>
    canBoost(s) ? row('wallet:boost', '插卡应急充电', '公用短线 · 15 分钟 · 45 mAh', '¥3', 'battery') : ''
  const cellLink = (row: Html, s: State) =>
    chargeIssue(s, true)
      ? ''
      : row('wallet:cell', '接上旧充电宝', '接头松动 · 10 W · 18 分钟', '至多 280 mAh', 'battery')
  function card(s: State, api: Actions) {
    const issue = chargeIssue(s, false)
    api.assert(!issue, issue)
    api.assert(deps.Ledger.post(s.l, 'wallet' + ++s.seq, '应急充电 · 插卡', -300, s.t, 0, 'card'))
  }
  function supply(s: State, bank: boolean, min: number, { advance, note }: Actions) {
    const start = s.t
    advance(s, min)
    if (s.failure || s.mode === 'end') return
    const title = bank ? '旧充电宝' : '公用应急线'
    if (!deps.Moisture.canCharge(s)) {
      note(s, title, '手机亮了水滴灯，断开了充电线。')
      return
    }
    const elapsed = Math.min(min, (s.t - start) / 60)
    const added = deps.Power.transfer(s.p, bank ? 10 : 1, elapsed, bank ? 280 : 45)
    if (bank && added > 0) delete s.items.bank
    const text = bank ? '扶住松动的插头，最后一格灯灭了。' : '卡退了出来，短线断电。'
    const result = !added
      ? '没充进去。'
      : s.phoneOff
        ? '手机还关着机。'
        : chargeable(s)
          ? '付款码能亮了。'
          : deps.W.power(s).locked
            ? '机身冰凉，试试先捂热手机。'
            : '电量还不够亮码。'
    note(s, title, text + result)
  }
  function act(s: State, a: string, b: unknown, api: Actions) {
    const { assert, note } = api
    if (a === 'bill') {
      assert(chargeable(s), '付款码没亮，去泽行柜面刷卡。')
      assert(deps.Power.spend(s, 'wallet', scanCost(s), deps.W.phoneTemp(s)))
      return retry(s, api)
    }
    ++s.seq
    if (a === 'paper' || a === 'mobile') {
      s.tender = a
      note(s, '钱包', a === 'paper' ? '面交先用现金。' : '面交先出示付款码。')
      return
    }
    if (a === 'cell') {
      const issue = chargeIssue(s, true)
      assert(!issue, issue)
      return supply(s, true, minutes(true), api)
    }
    assert(false, '请到自助机插卡。')
  }
  function retry(s: State, { assert, note }: Actions) {
    const due = s.l.bill?.arrears ?? 0
    assert(due && digital(s) >= due, '电子余额不足以补扣。')
    assert(deps.Ledger.retry(s.l, s.t), '没能补扣，请核对欠付联。')
    note(s, '通信代收', '补扣 ¥' + (due / 100).toFixed(2) + '，账单已补齐。')
  }
  function transfer(s: State, a: string, yuan: number, { assert, note, advance }: Actions) {
    const { name, fee, time } = cashpoint(s)
    const id = 'wallet' + ++s.seq
    const draw = a === 'draw'
    const amount = yuan * 100 * (draw ? 1 : -1)
    assert(
      deps.Ledger.post(s.l, id, draw ? '取现 ¥' + yuan : '存现 ¥' + yuan, -fee * 100, s.t, amount, 'card'),
      draw ? '电子余额不够取现和付手续费。' : '钱包里的现钞不够。'
    )
    s.warming = deps.Admission.atm(s, fee)
    advance(s, time)
    delete s.warming
    note(s, name, (draw ? '取出' : '存入') + ' ¥' + yuan + (fee ? '，手续费 ¥' + fee : '') + '。')
  }
  function view(s: State, ui: Ui) {
    const { row, line, label, note, act, cash } = ui
    const paper = s.tender === 'paper'
    const gate = cashpoint(s)
    const network = deps.Ledger.network(s)
    const bill = deps.Ledger.nextBill(s.l)
    const on = chargeable(s)
    const issue = !on ? chargeIssue(s, false) : s.items.bank ? chargeIssue(s, true) : ''
    const segment = (k: string, title: string) =>
      act(
        'wallet:' + k,
        title,
        'purse-method' + (paper === (k === 'paper') ? ' picked' : ''),
        'aria-pressed="' + (paper === (k === 'paper')) + '"'
      )
    const usable = Math.max(0, deps.Ledger.withdrawable(s.l) - gate.fee * 100)
    const chip =
      '<svg aria-hidden="true" class="purse-chip" viewBox="0 0 50 40"><rect x="1" y="1" width="48" height="38" rx="9" fill="#f3d79c"/><path fill="none" stroke="#745a39" d="M15 1l6 8v19L16 39M35 1l-6 8v20l6 10M1 13h20M1 26h20M29 13h20M29 26h20M21 9h8m-8 19h8"/></svg>'
    const seal =
      '<svg aria-hidden="true" class="purse-seal" viewBox="0 0 80 80"><circle cx="40" cy="40" r="34" fill="none" stroke="currentColor" stroke-width="6" stroke-dasharray="2 1"/><circle cx="40" cy="40" r="27" fill="none" stroke="currentColor"/><path d="M28 24l12 16 12-16M40 40v17M26 40h28M26 48h28" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/></svg>'
    const fold =
      '<div class="purse-fold">' +
      '<div class="purse-electronic">' +
      chip +
      '<span><small>电子余额</small><small>泽行　•• 0301</small></span><b>' +
      cash(digital(s)) +
      '</b><small>' +
      (on ? '付款码可用' : s.phoneOff ? '手机关机，先用现钞' : '电量不足，先用现钞') +
      '</small></div>' +
      '<div class="purse-notes">' +
      seal +
      '<span><small>随身现钞</small><b>' +
      cash(notes(s)) +
      '</b></span></div></div>'
    const guide = paper ? '面交先付现金，不够再扫码。' : '面交先扫码，差额付现金。'
    const locked =
      notes(s) === 0 && s.l.cash && paper ? '没有现钞，面交仍需扫码。' : !on ? '手机暂时无法亮码。' : guide
    const atm =
      '<div class="purse-atm"><b>' +
      gate.name +
      ' · ' +
      (deps.Admission.atmInside(s, gate.fee) ? '室内' : '街边') +
      '</b><small>' +
      gate.time +
      ' 分钟' +
      (gate.fee ? ' · 每笔 ¥' + gate.fee : ' · 免费') +
      '</small></div>'
    return (
      '<section class="purse-view">' +
      fold +
      (s.phoneOff
        ? row('nav:phone', '手机已关机', '开机后可扫码付款')
        : '<div class="purse-switch" role="group" aria-label="面交付款顺序">' +
          segment('mobile', '扫码优先') +
          segment('paper', '现金优先') +
          '</div>') +
      note(locked + '线上只收电子款。' + network.text) +
      (issue ? note(issue) : '') +
      boostLink(row, s) +
      (ui.links || '') +
      (bill
        ? label('手机账单 · 周转款') +
          line(when(bill.due), cash(bill.amount)) +
          (on && bill.arrears
            ? row('wallet:bill', '补扣欠款', '欠付期间暂停线上购物和新订阅', cash(bill.arrears))
            : '')
        : '') +
      cellLink(row, s) +
      atm +
      line('可取现', cash(usable)) +
      (s.loaded ? note('先把货送完再存取款。') : '') +
      row(
        'nav:teller',
        '到泽行网点',
        '存取现金 · 专项代收' + (s.loc === 3 ? ' · 周转柜' : ''),
        '进门',
        'wallet'
      ) +
      row('nav:receipts', '随车票夹', '收入、待结与还款明细', '', 'list') +
      row('nav:battery', '共享充电宝', s.borrowedPower ? '查看租借小票' : '手机电池与自备电源', '', 'phone') +
      '</section>'
    )
  }
  const modes: Record<string, string> = { paper: '现金', mobile: '扫码', mix: '合付', card: '银行卡' }
  function pulse(old: State, s: State, still: boolean, cash: Ui['cash']) {
    const box = document.querySelector<HTMLElement>('#payment')
    const lines = s.l.entries.slice(old.l.entries.length)
    const purchases = lines.filter((r) => r.amount < 0 && ['mix', 'paper', 'mobile'].includes(r.channel ?? ''))
    const r =
      purchases[0] ||
      lines.find((e) => e.channel && (e.amount < 0 || e.notes)) ||
      lines.find((e) => e.kind === 'wage' || e.kind === 'deduction' || e.label === '车款分期')
    if (!r || !box) return
    const paid = r.kind === 'wage'
    const total = (rows: LedgerEntry[]) => rows.reduce((v, e) => v + e.amount, 0)
    const n = purchases.length
      ? total(purchases)
      : paid
        ? total(lines.filter((e) => e.kind === 'wage' || e.kind === 'deduction' || e.label === '车款分期'))
        : r.amount
    const paper = purchases.length ? purchases.reduce((v, e) => v - (e.notes || 0), 0) : Math.abs(r.notes || 0)
    const type = purchases.length
      ? paper === 0
        ? 'mobile'
        : paper === -n
          ? 'paper'
          : 'mix'
      : r.channel || (paid ? 'wage' : 'auto')
    const caption = paid ? '工资实收' : type === 'auto' ? '自动扣款' : modes[type]
    const title = purchases.length > 1 ? caption + ' · ' + purchases.length + ' 笔' : caption
    const price =
      n === 0 && r.notes ? cash(Math.abs(r.notes)) : (n > 0 ? '+' : n < 0 ? '−' : '') + cash(Math.abs(n))
    const svg =
      '<svg aria-hidden="true" viewBox="0 0 48 48"><circle cx="24" cy="24" r="19"/><path d="m14 24 7 7 14-15"/></svg>'
    box.innerHTML =
      '<div class="payment-stub ' +
      type +
      '">' +
      svg +
      '<span><small>' +
      title +
      '</small><b>' +
      price +
      '</b></span>' +
      (type === 'mix'
        ? '<strong>现钞 ' + cash(paper) + '<br>扫码 ' + cash(Math.abs(n) - paper) + '</strong>'
        : '') +
      '</div>'
    box.getAnimations().forEach((a) => a.cancel())
    box.animate(
      still
        ? [{ opacity: 1 }, { opacity: 1 }]
        : [
            { opacity: 0, translate: '0 -9px', scale: 0.94 },
            { opacity: 1, translate: '0 1px', scale: 1.012, offset: 0.105 },
            { translate: '0', scale: 1, offset: 0.18 },
            { opacity: 1, offset: 0.81 },
            { opacity: 0, translate: '0 -5px' },
          ],
      { duration: still ? 1100 : 1870, easing: 'ease-out' }
    )
  }
  const valid = (s: State) =>
    (s.tender === undefined || ['paper', 'mobile'].includes(s.tender)) && deps.Ledger.valid(s.l, s.t)
  return Object.freeze({
    digital,
    notes,
    pay,
    tender,
    method,
    kiosk,
    act,
    retry,
    transfer,
    view,
    pulse,
    valid,
    cashpoint,
    card,
    supply,
    chargeIssue,
    chargeable,
    scanCost,
    paperPart,
    canBoost,
    boostLink,
    cellLink,
  })
}
export type PurseApi = ReturnType<typeof createPurse>
