import * as Schema from 'effect/Schema'
import type { WorldState, SeedApi } from './state'
import type { LedgerApi } from './ledger'
import { D as day, H, openingMinutes, when } from './calendar.ts'
import { assertRule } from './rejection.ts'
export const provider = Schema.Literals(['c', 'm'])
export const isProvider = Schema.is(provider)
export type Provider = typeof provider.Type
export type Thread = { at: number; sent?: number; delivered?: boolean }
export type Subscription = {
  at: number
  until: number
  banned: boolean
  last: number
  uses: number
  chats: number
  carried?: boolean
}
export type Accounts = Partial<Record<Provider, Subscription>> & { mail?: Thread[]; checked?: number }
export type AccountState = WorldState
type State = AccountState
export type AccountActions = {
  assert(ok: unknown, reason: string): asserts ok
  advance(s: State, min: number): void
  note(s: State, title: string, text: string): void
  energy(s: State, value: number, kind: string): void
  pay(s: State, label: string, yuan: number, online: boolean): void
  pleasant(s: State): void
  seedAt: SeedApi['at']
}
type Actions = AccountActions
type Dependencies = {
  W: { seedAt: SeedApi['at']; power(s: State): { usable: number } }
  Ledger: LedgerApi
  Venues: { active(s: State): unknown }
}

export const accountMorning = 6 * H

export function createAIAccount(deps: Dependencies) {
  const span = 30 * day
  const reviewTime = 12 * H
  const closed = 'Your account will remain closed'
  const terms = (k: Provider) => (k === 'm' ? '使用记录接受复核。账户停用后，剩余服务不退。' : '')
  const providers: Record<Provider, [string, number, string]> = {
    c: ['CloseSI', 199, '大白龙'],
    m: ['Misanthropic', 159, '大小姐'],
  }
  const slot = (t: number) => Math.floor((t - accountMorning) / day)

  const label = (k: Provider) => providers[k][0] + ' · 30 天'
  const record = (s: State, k: Provider) => s.aiAccount?.[k]
  const current = (s: State, k: Provider) => {
    const r = record(s, k)
    return r && slot(r.last) === slot(s.t) ? r : null
  }
  const chats = (s: State) => (current(s, 'c')?.chats || 0) + (current(s, 'm')?.chats || 0)
  const due = (s: State) => (s.l.bill?.arrears ? '通信账单尚欠费，先到钱包补扣。' : '')
  function status(s: State, k: string) {
    if (!isProvider(k))
      return {
        active: false,
        until: 0,
        used: 0,
        banned: false,
        price: 0,
        name: '',
        kin: 0,
        reason: '没有这家服务。',
      }
    const [name, price, persona] = providers[k]
    const r = record(s, k)
    const network = deps.Ledger.network(s)
    const purchaseEnergy = 19 + network.extra
    const active = !!r && !r.banned && s.t < r.until
    const reason = active
      ? ''
      : due(s) ||
        (price * 100 > network.limit
          ? network.text
          : deps.Ledger.mobile(s.l) < price * 100
            ? '电子余额不足，先存现或等一笔到账。'
            : deps.W.power(s).usable < purchaseEnergy
              ? '电量不足，暂时不能开通。'
              : '')
    const used = current(s, k)?.uses || 0
    return {
      active,
      until: r?.until || 0,
      used,
      banned: !!r?.banned,
      price,
      name,
      persona,
      reason,
      kin: chats(s),
      purchaseEnergy,
      network: network.text,
      overhang: Math.max(0, (active ? r.until : s.t + span) - 100 * day),
    }
  }
  function carry(s: State) {
    const at = openingMinutes.morning * 60
    const opening = { at, carried: true, banned: false, last: -1, uses: 0, chats: 0 }
    s.aiAccount = { c: { ...opening, until: day }, m: { ...opening, until: at + span } }
  }
  function suspend(s: State) {
    const r = s.aiAccount?.m
    assertRule(r && s.aiAccount)
    r.banned = true
    r.until = s.t
    const box: Thread[] = (s.aiAccount.mail ??= [])
    box.push({ at: s.t })
  }
  function mail(s: State): Thread[] {
    const a = s.aiAccount
    return a?.mail ?? (a?.m?.banned ? [{ at: a.m.until }] : [])
  }
  function canRead(s: State) {
    return (
      (s.mode === 'office' && s.prologue === 'reply') ||
      (s.mode === 'city' && !s.journey && !s.cooking && !deps.Venues.active(s) && !s.vendor?.shift)
    )
  }
  function appeal(s: State, at: number, api: Pick<Actions, 'assert' | 'note'>) {
    api.assert(canRead(s) && deps.W.power(s).usable, '现在不能发邮件。')
    const box = mail(s)
    const thread = box.at(-1)
    api.assert(s.aiAccount?.m?.banned && thread?.at === at, '这封停用通知已失效。')
    api.assert(thread.sent === undefined, '这次申诉已经发出。')
    thread.sent = s.t
    s.aiAccount.mail = box
    api.note(s, '申诉已发送', '给 Misanthropic 的邮件已发出，副本留在手机里。')
  }
  const replyAt = (thread: Thread) => (thread.sent ?? NaN) + reviewTime
  function deliver(s: State, api: Pick<Actions, 'note'>) {
    if (!s.aiAccount?.mail) return
    for (const thread of s.aiAccount.mail) {
      if (thread.sent === undefined || thread.delivered || s.t < replyAt(thread)) continue
      if (!deps.W.power(s).usable) return
      thread.delivered = true
      api.note(s, '邮件 · Misanthropic', closed)
    }
  }
  function validMail(s: State, a: Accounts, integer: (n: number, min: number, max: number) => boolean) {
    if (a.mail === undefined) return true
    const box = a.mail
    if (!a.m || !Array.isArray(box) || !box.length || box.length > 101) return false
    if (a.m.carried && (!a.m.banned || box.length !== 1)) return false
    if (a.m.banned && box.at(-1)?.at !== a.m.until) return false
    const m = a.m
    return box.every((thread, i) => {
      if (!thread || Object.keys(thread).some((k) => !['at', 'sent', 'delivered'].includes(k))) return false
      const { at, sent, delivered } = thread
      const current = m.banned && i === box.length - 1
      const last = current ? s.t : m.at
      const previous = box[i - 1]
      return (
        integer(at, previous ? (previous.sent ?? previous.at) + 1 : 1, last) &&
        (sent === undefined || integer(sent, at, last)) &&
        (delivered === undefined || (delivered === true && sent !== undefined && replyAt(thread) <= s.t))
      )
    })
  }
  function countdown(s: State) {
    const r = s.aiAccount?.c
    if (!r?.carried || s.t >= r.until) return ''
    const left = r.until - s.t
    return [Math.floor(left / 3600), Math.floor(left / 60) % 60, left % 60]
      .map((n) => String(n).padStart(2, '0'))
      .join(':')
  }
  function subscribe(s: State, k: string, api: Actions) {
    const q = status(s, k)
    api.assert(isProvider(k) && s.mode === 'city', '这里不能开通。')
    api.assert(!q.active, '本期仍在使用，不能重复开通。')
    api.assert(!q.reason, q.reason)
    api.energy(s, 10, 'ask')
    api.pay(s, label(k), q.price, true)
    const old = current(s, k)
    const a: Accounts = (s.aiAccount ??= {})
    if (q.banned) a.mail = mail(s)
    a[k] = {
      at: s.t,
      until: s.t + span,
      banned: false,
      last: old?.last ?? -1,
      uses: old?.uses || 0,
      chats: old?.chats || 0,
    }
    api.note(s, q.name + ' · 已开通', '有效至 ' + when(a[k].until) + '，到期停用。' + terms(k))
    return status(s, k)
  }
  function quote(s: State, k: string, chat = false) {
    const q = status(s, k)
    if (!isProvider(k)) return { minutes: 0, energy: 0, reason: q.reason, serial: 0, kin: 0, benefit: 0 }
    const serial = q.used + 1
    const kin = q.kin + Number(!!chat)
    const extra = deps.Ledger.network(s).extra
    const key = 1009 * slot(s.t) + serial + (k === 'c' ? 90103 : 50317)
    const roll = deps.W.seedAt(s.seed, key, 'assistant.query', k, slot(s.t), serial)
    const minutes = chat
      ? Math.min(24, 12 + (roll % 13) + Math.floor(extra / 2))
      : Math.min(5, 3 + (roll % 3) + Number(extra >= 5))
    const energy = (chat ? 22 + minutes * 2 : 8 + 3 * minutes) + extra * (chat ? 3 : 1)
    const benefit = !chat ? 0 : kin === 1 ? 30 : kin === 2 ? 8 : 0
    const eyes = chat ? Math.ceil(minutes * 0.68) + Math.min(8, 2 * (kin - 1)) : 3
    const reason = !q.active
      ? q.banned
        ? '账号被封，重新付费后才能使用。'
        : '还没有可用的订阅。'
      : due(s) || (deps.W.power(s).usable < energy ? '电量不足，无法发送。' : '')
    return { serial, kin, minutes, energy, chat: !!chat, benefit, eyes, reason }
  }
  function use(s: State, k: Provider, chat: boolean, api: Actions) {
    const q = quote(s, k, chat)
    api.assert(Boolean(s.mode === 'city') && typeof chat === 'boolean', '当前不能开始对话。')
    api.assert(!q.reason, q.reason)
    api.energy(s, q.energy, 'ask')
    const account = record(s, k)
    assertRule(account)
    account.chats = (current(s, k)?.chats || 0) + Number(chat)
    account.last = s.t
    account.uses = q.serial
    api.advance(s, q.minutes)
    const ended = s.mode === 'end'
    if (!ended) {
      if (s.physio) s.physio.eyes = Math.min(100, s.physio.eyes + (q.eyes ?? 0))
      if (q.benefit) {
        if (q.kin === 1) api.pleasant(s)
        const currentRest = s.relax || 0
        s.relax = Math.max(currentRest, Math.min(38, currentRest + q.benefit))
      }
    }
    const reply = ended
      ? '屏幕暗了下去。'
      : !chat
        ? '把答复留在了屏幕上。'
        : q.kin === 1
          ? '隔着玻璃，有人把你的话接了下去。'
          : q.kin === 2
            ? '这一句等了很久，倒也没那么闷了。'
            : '手指还搁在键盘上，眼睛有些酸。'
    return { ...q, reply }
  }
  function night(s: State, nightStartSec: number, api: Pick<Actions, 'note' | 'seedAt'>) {
    const a = s.aiAccount
    const r = a?.m
    if (
      !r ||
      r.banned ||
      s.failure ||
      !Number.isSafeInteger(nightStartSec) ||
      nightStartSec < r.at ||
      nightStartSec >= r.until ||
      nightStartSec >= s.t
    )
      return false
    const index = slot(nightStartSec)
    const dawn = (index + 1) * day + accountMorning
    if (nightStartSec < dawn - 12 * H || (s.t < dawn && s.t !== 100 * day)) return false
    if (r.last < r.at || r.last > nightStartSec || slot(r.last) !== index || a.checked === index) return false
    a.checked = index
    if (api.seedAt(s.seed, 89107 + index, 'assistant.review') / 4294967296 >= 0.05 || r.until <= s.t) return false
    suspend(s)
    if (!s.phoneOff)
      api.note(s, providers.m[0] + ' · 账号已封', '昨晚用过的账号已停用，剩余天数作废。若要继续，需重新开通。')
    return true
  }
  function valid(s: State) {
    const a = s.aiAccount
    if (a === undefined) return true
    const integer = (n: number, min: number, max: number) => Number.isSafeInteger(n) && n >= min && n <= max
    if (
      !a ||
      typeof a !== 'object' ||
      Array.isArray(a) ||
      (!a.m && !a.c) ||
      Object.keys(a).some((k) => !isProvider(k) && k !== 'checked' && k !== 'mail')
    )
      return false
    if (a.checked !== undefined && (!a.m || !integer(a.checked, 0, slot(s.t) - Number(s.t < 100 * day))))
      return false
    for (const k of ['c', 'm'] as const) {
      if (!Object.hasOwn(a, k)) continue
      const r = a[k]
      if (
        !r ||
        typeof r !== 'object' ||
        Array.isArray(r) ||
        typeof r.banned !== 'boolean' ||
        !integer(r.at, 0, s.t) ||
        !integer(r.until, r.at + 1, r.at + span)
      )
        return false
      if (
        !integer(r.uses, 0, 480) ||
        !integer(r.chats, 0, r.uses) ||
        !integer(r.last, -1, Math.min(s.t, r.until - 1))
      )
        return false
      if ((r.last === -1) !== (r.uses === 0) || (r.last !== -1 && r.last < r.at && slot(r.last) !== slot(r.at)))
        return false
      if (r.carried !== undefined) {
        const shouted = s.mode !== 'office' || s.prologue === 'reply'
        const banned = k === 'm' && shouted
        const moment = openingMinutes.reply * 60
        if (
          r.carried !== true ||
          s.scenario === 'ice' ||
          !a.c ||
          !a.m ||
          r.at !== openingMinutes.morning * 60 ||
          (shouted && s.t < moment) ||
          r.banned !== banned ||
          r.until !== (k === 'c' ? day : banned ? moment : r.at + span) ||
          (k === 'm' && a.checked !== undefined) ||
          (r.last !== -1 && (k === 'm' || s.mode === 'office' || r.last < moment))
        )
          return false
        continue
      }
      if (
        r.banned
          ? k !== 'm' || r.until > s.t || r.last < r.at || a.checked !== slot(r.last)
          : r.until !== r.at + span
      )
        return false
      if (
        !s.l.entries.some(
          (e) =>
            e.label === label(k) && e.amount === -providers[k][1] * 100 && e.at === r.at && e.channel === 'mobile'
        )
      )
        return false
    }
    return validMail(s, a, integer)
  }
  return Object.freeze({
    status,
    carry,
    suspend,
    mail,
    canRead,
    closed,
    appeal,
    replyAt,
    deliver,
    countdown,
    subscribe,
    quote,
    use,
    night,
    valid,
    terms,
  })
}
export type AIAccountApi = ReturnType<typeof createAIAccount>
