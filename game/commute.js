;(() => {
  'use strict'
  const lines = {
    10: [4, '智港南门班车牌'],
    15: [16, '冰江停车楼西口'],
    23: [18, '会展后街卸货口'],
  }
  const shifts = [425, 485]
  const walk = 5
  const fare = 5
  const washName = '南湾早班 · 袖口快洗'
  const cleaning = 10
  const fee = 9
  const eligible = (s) =>
    Garage.model(s) === 'none' && !s.job && !s.loaded && !s.shift && !s.bench && !s.journey && !s.vendor?.shift
  function board(s, z = s.loc) {
    if (!Object.hasOwn(lines, z) || !eligible(s)) return null
    const [to, stop] = lines[z]
    const sign = W.zones[to][0] + '早班线'
    const minute = W.minute(s)
    const left = shifts.find((m) => m >= minute + walk)
    const off = Pressures.has(s, 'ferries') && Number(W.date(s.t).md.slice(3, 5)) % 2 === 0
    const depart = left && !off ? Math.floor(s.t / W.D) * W.D + left * 60 : 0
    const wait = depart ? left - minute - walk : 0
    const available = !!depart && wait + walk < 20
    const text =
      stop +
      ' · 07:05、08:05 发车，单程 ¥' +
      fare +
      '。' +
      (off
        ? '今天直达车停班，改乘普通公交。'
        : !depart
          ? '已收班，改乘普通公交。'
          : available
            ? '走到站牌 ' + walk + ' 分钟' + (wait ? '，再候车 ' + wait + ' 分钟' : '，到站就发车') + '。'
            : '发车前 5 至 19 分钟可走接驳，当前走普通公交。')
    return { from: z, to, stop, sign, depart, walk, wait, available, text }
  }
  function route(s, from, to, regular, loaded = false) {
    if (!regular.bus || loaded || !Object.hasOwn(lines, from) || lines[from][0] !== to) return regular
    const trip = board(s, from)
    if (!trip?.available) return regular
    const { stop, sign, depart, walk, wait } = trip
    const ride = regular.min - 20
    if (ride < 1) return regular
    const min = walk + wait + ride
    const shuttle = { from, to, stop, sign, depart, walk, wait, ride, min, fee: fare }
    const notice = [trip.text, '车上 ' + ride + ' 分钟。', regular.notice].filter(Boolean).join(' ')
    return { ...regular, fee: fare, min, shuttle, notice }
  }
  function until(s) {
    const rows = s.l?.entries || []
    for (let i = rows.length - 1; i >= 0; i--) {
      const r = rows[i]
      const end = r.at + (cleaning + 120) * 60
      if (end <= s.t) break
      if (r.label === washName && r.kind === 'cash' && r.amount === -fee * 100 && s.t >= r.at + cleaning * 60)
        return end
    }
    return 0
  }
  function quick(s) {
    const close = until(s)
    const reason =
      s.loc !== 11
        ? '只在南湾科创园受理。'
        : s.loaded || s.job || s.shift || s.bench || s.journey
          ? '先把手上的工作交清。'
          : close
            ? '快洗小票还有效。'
            : !Dispatch.dirty(s)
              ? '袖口还算干净。'
              : Pressures.has(s, 'linen') || Disruption.grid(s, 11).water < 0.55
                ? '今天减供，快洗机停用。'
                : W.minute(s) < 390 || W.minute(s) + cleaning > 500
                  ? '06:30 开机，08:10 收最后一件。'
                  : ''
    return {
      name: washName,
      fee,
      min: cleaning,
      until: s.t + (cleaning + 120) * 60,
      reason,
      detail: '只洗袖口，工地签到认小票两小时。整件送洗另办。',
    }
  }
  function wash(s, api) {
    const q = quick(s)
    api.assert(!q.reason, q.reason)
    api.counter(s, q.name, q.fee)
    s.warming = true
    api.advance(s, q.min)
    delete s.warming
    if (s.mode === 'city')
      api.note(s, q.name, '窗口在袖口贴了小票。' + W.clock(q.until) + ' 前签到有效，跑平台仍得换洗整件。')
  }
  function counter(s, ui) {
    const end = until(s)
    if (end) return ui.line('袖口快洗 · 现场签到', W.clock(end) + ' 到期')
    if (s.loc !== 11) return ''
    const q = quick(s)
    if (!Dispatch.dirty(s)) return ''
    return q.reason
      ? ui.note(q.name + ' · ' + q.reason)
      : ui.row('dispatch:quick', q.name, q.min + ' 分钟 · ' + q.detail, '¥' + q.fee)
  }
  function view(s, ui) {
    const q = board(s)
    if (!q) return ''
    return ui.row('nav:area:' + q.to, q.sign, q.text, q.available ? '¥' + fare : '看站牌')
  }
  globalThis.Commute = Object.freeze({ board, route, view, quick, wash, counter, until })
})()
