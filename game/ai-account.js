;(() => {
  'use strict'

  const day = 86400
  const morning = 6 * 3600
  const span = 30 * day
  const terms = (k) => (k === 'm' ? '使用记录接受复核。账户停用后，剩余服务不退。' : '')
  const providers = { c: ['CloseSI', 199], m: ['Misanthropic', 159] }
  const slot = (t) => Math.floor((t - morning) / day)
  const member = (k) => typeof k === 'string' && Object.hasOwn(providers, k)
  const label = (k) => providers[k][0] + ' · 30 天'
  const record = (s, k) => s.aiAccount?.[k]
  const current = (s, k) => {
    const r = record(s, k)
    return r && slot(r.last) === slot(s.t) ? r : null
  }
  const chats = (s) => (current(s, 'c')?.chats || 0) + (current(s, 'm')?.chats || 0)
  const due = (s) => (s.l.bill?.arrears ? '通信账单尚欠费，先到钱包补扣。' : '')
  function status(s, k) {
    if (!member(k))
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
    const [name, price] = providers[k]
    const r = record(s, k)
    const network = Ledger.network(s)
    const purchaseEnergy = 19 + network.extra
    const active = !!r && !r.banned && s.t < r.until
    const reason = active
      ? ''
      : due(s) ||
        (price * 100 > network.limit
          ? network.text
          : Ledger.mobile(s.l) < price * 100
            ? '电子余额不足，先存现或等一笔到账。'
            : W.power(s).usable < purchaseEnergy
              ? '开通和付款共需 ' + purchaseEnergy + ' mAh。'
              : '')
    const used = current(s, k)?.uses || 0
    return {
      active,
      until: r?.until || 0,
      used,
      banned: !!r?.banned,
      price,
      name,
      reason,
      kin: chats(s),
      purchaseEnergy,
      network: network.text,
      overhang: Math.max(0, (active ? r.until : s.t + span) - 100 * day),
    }
  }
  function subscribe(s, k, api) {
    const q = status(s, k)
    api.assert(member(k) && s.mode === 'city', '这里不能开通。')
    api.assert(!q.active, '本期仍在使用，不能重复开通。')
    api.assert(!q.reason, q.reason)
    api.energy(s, 10)
    api.pay(s, label(k), q.price, true)
    const old = current(s, k)
    const a = (s.aiAccount ??= {})
    a[k] = {
      at: s.t,
      until: s.t + span,
      banned: false,
      last: old?.last ?? -1,
      uses: old?.uses || 0,
      chats: old?.chats || 0,
    }
    api.note(s, q.name + ' · 已开通', '有效至 ' + W.when(a[k].until) + '，到期停用。' + terms(k))
    return status(s, k)
  }
  function quote(s, k, chat = false) {
    const q = status(s, k)
    if (!member(k)) return { minutes: 0, energy: 0, reason: q.reason, serial: 0, kin: 0, benefit: 0 }
    const serial = q.used + 1
    const kin = q.kin + Number(!!chat)
    const extra = Ledger.network(s).extra
    const key = 1009 * slot(s.t) + serial + (k === 'c' ? 90103 : 50317)
    const roll = W.seedAt(s.seed, key, 'assistant.query', k, slot(s.t), serial)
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
      : due(s) || (W.power(s).usable < energy ? '电量不足，本次要 ' + energy + ' mAh。' : '')
    return { serial, kin, minutes, energy, chat: !!chat, benefit, eyes, reason }
  }
  function use(s, k, chat, api) {
    const q = quote(s, k, chat)
    api.assert(s.mode === 'city' && typeof chat === 'boolean', '当前不能开始对话。')
    api.assert(!q.reason, q.reason)
    api.energy(s, q.energy)
    const account = record(s, k)
    account.chats = (current(s, k)?.chats || 0) + Number(chat)
    account.last = s.t
    account.uses = q.serial
    api.advance(s, q.minutes)
    const ended = s.mode === 'end'
    if (!ended) {
      if (s.physio) s.physio.eyes = Math.min(100, s.physio.eyes + q.eyes)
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
  function night(s, nightStartSec, api) {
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
    const dawn = (index + 1) * day + morning
    if (nightStartSec < dawn - 12 * 3600 || (s.t < dawn && s.t !== 100 * day)) return false
    if (r.last < r.at || r.last > nightStartSec || slot(r.last) !== index || a.checked === index) return false
    a.checked = index
    if (api.seedAt(s.seed, 89107 + index, 'assistant.review') / 4294967296 >= 0.05 || r.until <= s.t) return false
    r.banned = true
    r.until = s.t
    api.note(s, providers.m[0] + ' · 账号已封', '昨晚用过的账号已停用，剩余天数作废。若要继续，需重新开通。')
    return true
  }
  function valid(s) {
    const a = s.aiAccount
    if (a === undefined) return true
    const integer = (n, min, max) => Number.isSafeInteger(n) && n >= min && n <= max
    if (
      !a ||
      typeof a !== 'object' ||
      Array.isArray(a) ||
      (!a.m && !a.c) ||
      Object.keys(a).some((k) => !member(k) && k !== 'checked')
    )
      return false
    if (a.checked !== undefined && (!a.m || !integer(a.checked, 0, slot(s.t) - Number(s.t < 100 * day))))
      return false
    for (const k of ['c', 'm']) {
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
    return true
  }
  globalThis.AIAccount = Object.freeze({ status, subscribe, quote, use, night, valid, terms })
})()
