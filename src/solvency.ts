import type { WorldState } from './state'
import { D as day, when } from './calendar.ts'
interface State extends WorldState {
  shortSince?: number
  shortMark?: number
  innRoom?: NonNullable<WorldState['innRoom']> & { ticket?: unknown }
  motorsShift?: { trial?: unknown }
  forecourtShift?: NonNullable<WorldState['forecourtShift']> & { txn?: unknown }
}
type Html = (...parts: string[]) => string
type Ui = { line: Html; label: Html; row: Html; note: Html }
type Actions = { note(s: State, title: string, text: string): void }
type Dependencies = {
  W: { bills(s: State): number }
  Parking: { due(s: State): number }
  Garage: {
    debt(s: State): number
    arrears(s: State): number
    model(s: State): string
    position(s: State): { vehicle: number }
  }
  Benefits: { status(s: State): { balance: number } }
  Inn: { bond: number }
  Motors: { deposit: number }
  Forecourt: { refundable(s: State): number }
  Coda: { known(key: string): boolean }
}

export function createSolvency(deps: Dependencies) {
  const horizon = 31
  const checkpoints = [7, 21, 28, 30]
  const format = (n: number) =>
    (n < 0 ? '−' : '') +
    '¥' +
    (Math.abs(n) / 100).toLocaleString('zh-CN', {
      maximumFractionDigits: 2,
      minimumFractionDigits: n % 100 ? 2 : 0,
    })
  const validTime = (t: number, s: State) => Number.isSafeInteger(t) && t >= 0 && t <= s.t
  const currentDue = (s: State) => (s.t >= s.l.maturity ? s.l.debt : s.l.bill?.arrears || 0)
  const outstanding = (s: State) =>
    deps.Parking.due(s) + deps.Garage.arrears(s) + currentDue(s) + deps.Benefits.status(s).balance * 100
  const severeLimit = 30000
  const deadline = (s: State) => (s.shortSince === undefined ? Infinity : s.shortSince + horizon * day)
  const freeze = (s: State) => (s.shortSince === undefined ? '' : '清算复核中，先处理到期账款。')
  function earnings(s: State) {
    let income = 0,
      recent = 0
    const start = s.t - 30 * day
    for (const item of s.l.entries) {
      if (item.kind !== 'wage') continue
      const net = item.amount - (item.advance || 0)
      income += net
      if (item.at >= start) recent += net
    }
    return { income, recent }
  }
  function position(s: State) {
    const deposit = s.innRoom?.ticket ? deps.Inn.bond * 100 : 0
    const trialBond = s.motorsShift?.trial ? deps.Motors.deposit : 0
    const pump = s.forecourtShift?.txn ? deps.Forecourt.refundable(s) : 0
    const liquid = s.l.cash + deps.W.bills(s) + deposit + pump + trialBond
    const civic = deps.Benefits.status(s).balance * 100
    const hire = deps.Garage.debt(s)
    const overdue = deps.Garage.arrears(s)
    const parking = deps.Parking.due(s)
    const due = overdue + currentDue(s) + civic + parking
    const contracts = s.l.debt + hire + civic + parking
    const gap = Math.max(0, due - liquid)
    const closingGap = Math.max(0, contracts - liquid)
    const { income, recent } = earnings(s)
    const limit = Math.max(severeLimit, Math.ceil((recent * 7) / 30))
    const cutoff = Math.floor((income * horizon) / 100)
    const severe = gap >= limit
    const elapsed = severe && s.shortSince !== undefined ? Math.max(0, s.t - s.shortSince) : 0
    return {
      liquid,
      deposit,
      trialBond,
      pump,
      civic,
      hire,
      overdue,
      parking,
      due,
      contracts,
      gap,
      closingGap,
      income,
      recent,
      limit,
      cutoff,
      severe,
      elapsed,
      closing: closingGap > cutoff,
      late: elapsed >= horizon * day,
      days: Math.floor(elapsed / day),
    }
  }
  function assess(s: State, api: Actions, closing = false) {
    if (s.failure || s.mode === 'office') return
    if (s.shortSince === undefined && !closing && outstanding(s) - s.l.cash < severeLimit) return
    const q = position(s)
    if (q.severe) {
      if (s.shortSince === undefined) {
        s.shortSince = s.t
        api.note(
          s,
          '泽行 · 到期缺口',
          '算上待结工钱，眼下还差 ' + format(q.gap) + '。请在 ' + when(deadline(s)) + ' 前处理。'
        )
      }
      const index = checkpoints.filter((d) => q.days >= d).length
      if (!q.late && index > (s.shortMark || 0)) {
        s.shortMark = index
        api.note(
          s,
          '泽行 · 第 ' + q.days + ' 天',
          '还差 ' +
            format(q.gap) +
            '。移交日 ' +
            when(deadline(s)) +
            '。' +
            (deps.Garage.model(s) !== 'none'
              ? '车行今天快收净价 ' + format(deps.Garage.position(s).vehicle) + '。'
              : '')
        )
      }
    } else if (s.shortSince !== undefined) {
      delete s.shortSince
      delete s.shortMark
      api.note(
        s,
        '泽行 · 撤回移交',
        q.gap ? '缺口缩到 ' + format(q.gap) + '。' : '这几笔到期款，手头的钱和未结工钱足够了。'
      )
    }
    if (q.late || (closing && q.closing)) {
      s.mode = 'end'
      s.ending = 'lost'
      s.failure = q.late
        ? '连续三十一天，工钱连同口袋里所有的钱，还是填不上到期的账。'
        : '最后一张工单也算进去了。冬季结账，缺口还是超过三十一天的收入。'
      api.note(s, '未能投递', s.failure)
    }
  }
  function valid(s: State) {
    if (
      s.ending !== undefined &&
      (!deps.Coda.known(s.ending) || s.mode !== 'end' || (s.ending === 'spring') === !!s.failure)
    )
      return false
    if (s.shortSince === undefined) return s.shortMark === undefined
    if (
      !validTime(s.shortSince, s) ||
      (s.shortMark !== undefined &&
        (!Number.isInteger(s.shortMark) || s.shortMark < 1 || s.shortMark > checkpoints.length))
    )
      return false
    const q = position(s)
    return (
      (q.severe || (s.mode === 'end' && s.ending !== 'lost')) &&
      (s.shortMark ?? 0) <= checkpoints.filter((n) => n <= q.days).length &&
      (!q.late || s.mode === 'end')
    )
  }
  function link(s: State, ui: Ui) {
    if (!deps.Parking.due(s) && !s.l.debt && !deps.Garage.debt(s) && !deps.Benefits.status(s).balance) return ''
    const q = position(s)
    const label = q.severe ? '到期缺口 · 已满 ' + q.days + ' 天' : q.closingGap ? '冬末待补' : '冬末试算'
    const detail = q.severe && Number.isFinite(deadline(s)) ? when(deadline(s)) + ' 移交' : '现款与在途工钱抵扣后'
    return ui.row('nav:solvency', label, detail, format(q.severe ? q.gap : q.closingGap), 'list')
  }
  function report(s: State, ui: Ui) {
    const q = position(s)
    const { line, label, row, note } = ui
    const dayCount = q.severe ? Math.min(horizon, q.days) : 0
    const strip = Array.from(
      { length: horizon },
      (_, i) => '<i class="' + (i < dayCount ? 'filled' : i === dayCount && q.severe ? 'now' : '') + '"></i>'
    ).join('')
    const overview =
      '<header><span>泽行清算处　·　个人联</span><time>' +
      when(s.t) +
      '</time></header>' +
      '<div class="sol-total"><span>到期还差</span><b>' +
      format(q.gap) +
      '</b></div>' +
      '<div class="sol-scale" aria-hidden="true">' +
      strip +
      '</div>' +
      '<p>' +
      (q.severe && Number.isFinite(deadline(s))
        ? '已持续 ' + q.days + ' 整天 · ' + when(deadline(s)) + ' 移交'
        : q.gap
          ? '待补缴 · 尚未移交'
          : '本期可结清') +
      '</p>'
    const score =
      '<div class="sol-close"><span>冬末待补</span><b>' +
      format(q.closingGap) +
      '</b><small>' +
      (q.closing ? '超出本期授信，需补款' : q.closingGap ? '暂在授信内' : '现款足额') +
      '</small></div>'
    const advice = q.severe
      ? '需补 ' + format(q.gap - q.limit + 1) + '，可撤回移交。'
      : q.gap
        ? '逾期未清，授信将复核。'
        : '银行每月复核入账工钱。'
    const help =
      s.mode === 'city'
        ? label('处理账单') +
          (q.parking ? row('nav:parking', '欠费留车', '补缴取车', format(q.parking)) : '') +
          (q.civic ? row('nav:benefits', '市民服务', '专项扣除', format(q.civic)) : '') +
          (s.l.debt ? row('nav:wallet', '手机账单', '周转款到期', format(currentDue(s))) : '') +
          (deps.Garage.model(s) !== 'none'
            ? row('nav:garage', '二手车行', '快收净价 · 未抵车款', format(deps.Garage.position(s).vehicle))
            : '') +
          row('nav:receipts', '逐笔查账')
        : ''
    return (
      '<section class="sol-balance">' +
      overview +
      line('到期合计', format(q.due)) +
      line('现款与待结工钱', format(q.liquid - q.deposit - q.pump - q.trialBond)) +
      (q.trialBond ? line('待退试车押金', format(q.trialBond)) : '') +
      (q.deposit ? line('待退房卡押金', format(q.deposit)) : '') +
      (q.pump ? line('补给站可退', format(q.pump)) : '') +
      note(advice) +
      label('剩余各期合并') +
      line('周转本息', format(s.l.debt)) +
      line('车款及手续费', format(q.hire)) +
      line('专项扣除', format(q.civic)) +
      (q.parking ? line('停车场欠费', format(q.parking)) : '') +
      score +
      line('已到账净工钱', format(q.income)) +
      note('冬末合并清算。剩车款也入账，在用车辆不折现。') +
      help +
      '</section>'
    )
  }
  return Object.freeze({ assess, deadline, position, freeze, valid, link, report, horizon })
}
export type SolvencyApi = ReturnType<typeof createSolvency>
