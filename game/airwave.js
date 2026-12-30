;(() => {
  'use strict'
  const stations = [
    ['早港', 886, '码头早班'],
    ['环线', 924, '沿江干线'],
    ['暮城', 968, '万家灯火'],
    ['雪线', 1013, '深冬信号'],
    ['夜泊', 1061, '过夜车场'],
    ['夜巡', 901, '交班以前'],
    ['背风', 942, '车窗内侧'],
    ['候车', 987, '中途休息'],
    ['过磅', 1035, '货场钟声'],
    ['近岸', 1078, '季末回声'],
  ].map(([name, fm, program]) => ({ name, fm, dial: (fm / 10).toFixed(1), program }))
  const night = stations[4]
  const integer = (n, lo, hi) => Number.isSafeInteger(n) && lo <= n && n <= hi
  const ticket = (s) => s?.airwave?.tickets.at(-1)
  const late = (t) => t % W.D >= 22 * W.H || t % W.D < 5 * W.H
  const day = (t) => Math.floor(t / W.D)
  const ready = (s) => !!ticket(s)?.sent && !ticket(s).read && late(s.t)
  const waiting = (s) => ready(s) && !issue(s, true)
  const label = (s) =>
    waiting(s)
      ? '夜泊 · 有回信'
      : ticket(s)?.read
        ? '旧票与回信'
        : ticket(s)?.sent
          ? '夜泊回信　22:00–05:00'
          : '手拧调频 · 旧票记路况'
  const next = (s) => !!ticket(s)?.read && day(ticket(s).read) < day(s.t)
  const parked = (s) =>
    s.mode === 'city' &&
    !s.journey &&
    !s.bench &&
    !s.shift &&
    !s.loaded &&
    !s.vendor?.shift &&
    !s.parking?.hold &&
    !Parking.impounded(s) &&
    Garage.model(s) !== 'none'
  const tunnel = (q) => !q.a.bay && /隧道/.test(q.road)
  function reception(s) {
    const vehicle = Energy.status(s)
    const grid = Disruption.grid(s)
    const off = vehicle?.ev && !vehicle.usable ? '车载电源已断' : grid.power < 0.38 ? '转播站停电' : ''
    const weak = grid.signal < 0.75
    return { off, weak, gain: off ? 0 : weak ? 0.45 : 1 }
  }
  function notice(s) {
    const here = Haven.report(s, s.loc, 0)
    const tomorrow = W.day(s) < 100 && Haven.report(s, s.loc, 1)
    const present = here.alert ? '今日 · ' + here.alert.split(' · ')[0] : ''
    const outlook =
      tomorrow &&
      (tomorrow.alert.split(' · ')[0] ||
        (W.instrument(s, 'info') ? tomorrow.water : tomorrow.water + '，' + tomorrow.heat))
    return [present, outlook && '明日 · ' + outlook].filter(Boolean).join('　')
  }
  function stub(s, index, at) {
    if (index === -1) return { name: '北岸精工', type: '换班车票', stamp: '已检' }
    const bill = s.l.entries[index]
    if (!bill || bill.at > at || bill.amount >= 0) return null
    if (bill.label.startsWith('临停车票 · ') && bill.at + Parking.hours({ ...s, t: bill.at }) * W.H <= at)
      return {
        name: bill.label.slice(7, 22),
        type: '停车日票',
        stamp: '过期',
        until: bill.at + Parking.hours({ ...s, t: bill.at }) * W.H,
      }
    if (bill.label.startsWith('旧市票款 · ') && s.lottery) {
      const n = Number(bill.label.slice(-5))
      const serial = Lottery.serial(n)
      if (
        n > 0 &&
        n <= s.lottery.tickets.length - Number(!!s.lottery.open) &&
        s.history.some((e) => e.at <= at && e.title.startsWith(serial + ' · '))
      )
        return { name: serial, type: '旧市刮票', stamp: '核销' }
    }
    return null
  }
  function fresh(s, tickets) {
    const used = new Set(tickets.map((q) => q.paper))
    const paper = s.l.entries.findLastIndex((_, i) => !used.has(i) && !!stub(s, i, s.t))
    return { at: s.t, zone: s.loc, paper, back: false, clips: 0, marks: [-1, -1] }
  }
  function options(draw, list, value) {
    const pool = list.filter((v) => v !== value)
    const choices = Array.from({ length: 2 }, () => pool.splice(draw(pool.length), 1)[0])
    choices.splice(draw(3), 0, value)
    return choices
  }
  function report(s, q = ticket(s)) {
    const { at, zone } = q
    const then = { ...s, t: at, loc: zone }
    const draw = WorldSeed.stream(s.seed, 'airwave.report', day(at), zone)
    const band = stations.filter((v) => v !== night)
    const first = band.splice(draw(band.length), 1)[0]
    const second = band[draw(band.length)]
    const weather = W.weather(then, at, zone)
    const roads = Shangnanze.network(W.zones, W.forecast(then).storm)
    const links = roads[zone].flatMap((r, i) => (r.via && !r.via.includes(' › ') ? [i] : []))
    const to = links[draw(links.length)]
    const edge = roads[zone][to]
    const road = edge.via
    const condition = edge.bridge
      ? '桥线绕行'
      : Disruption.grid(then).road < 0.38
        ? '支路限行'
        : weather.storm
          ? '冻雨'
          : weather.sky === '小雪'
            ? '飘雪'
            : weather.gust >= 12 && /桥|江|湾|岭/.test(road)
              ? '横风'
              : /隧道/.test(road)
                ? '隧道弱讯'
                : W.daylight(then)
                  ? '日间行车'
                  : '夜间行车'
    const names = [...new Set(roads.flatMap((r) => r.map((e) => e.via.split(' › ')[0]).filter(Boolean)))]
    const choices = [
      options(draw, names, road),
      options(
        draw,
        ['桥线绕行', '支路限行', '冻雨', '飘雪', '横风', '隧道弱讯', '日间行车', '夜间行车'],
        condition
      ),
    ]
    const target = W.zones[to][0]
    const clips = [
      '……往' + target + '，走' + road + '。续报转 ' + second.dial + '……',
      '……' +
        condition +
        '。' +
        (condition === '桥线绕行' ? '绕行线还在用。' : '往' + target + '方向，全段 ' + edge.km + ' 公里。'),
    ]
    return { first, second, road, condition, target, choices, clips }
  }
  const desired = (q, r) => (q.sent ? night : q.clips ? r.second : r.first)
  const match = (q, r, i) => r.choices[i][q.marks[i]] === (i ? r.condition : r.road)
  const message = (q, r) =>
    W.when(q.at) + ' · ' + r.road + '往' + r.target + '，' + r.condition + '。' + W.clock(q.sent) + ' 发往夜泊。'
  function issue(s, reading) {
    if (s.phoneOff) return '手机关着，先开机。'
    if (W.power(s).usable < cost(s, reading)) return '手机快没电了，充好再来。'
    if (reception(s).off) return reception(s).off + '，换个地方再试。'
    return ''
  }
  const cost = (s, reading) => (reading ? 6 : 8) + Ledger.network(s).extra
  function act(s, action, value, api) {
    const { assert, advance, note, energy } = api
    if (action === 'enter') {
      assert(parked(s) && !s.airwaveShift && ['radio', 'cabin'].includes(value), '先回到自己的车里。')
      s.airwaveShift = { from: value }
      s.airwave ??= { dial: 880, rev: 0, tickets: [fresh(s, [])] }
      return
    }
    const p = s.airwave
    assert(p && s.airwaveShift && parked(s), '先把车停稳。')
    assert(typeof value === 'string', '手上的票已经换过了。')
    const [rev, arg, ...extra] = value.split('.')
    assert(
      rev === String(p.rev) && !extra.length && (arg !== undefined) === ['dial', 'write'].includes(action),
      '手上的票已经换过了。'
    )
    p.rev++
    if (action === 'leave') {
      delete s.airwaveShift
      return
    }
    const q = ticket(s)
    if (action === 'next') {
      assert(next(s), '今天的回信已经夹好了。')
      p.tickets.push(fresh(s, p.tickets))
      return
    }
    const receptionNow = reception(s)
    if (action === 'dial') {
      assert(integer(+arg, 880, 1080) && arg === String(+arg) && p.dial !== +arg, '调谐针没动。')
      p.dial = +arg
      return
    }
    const r = report(s, q)
    const spend = (seconds) => {
      const end = s.t + seconds
      const midnight = (day(s.t) + 1) * W.D
      const close = action === 'read' && s.t % W.D < 5 * W.H ? midnight - 19 * W.H : W.end
      const until = Math.min(end, close)
      while (s.t < until) {
        const hour = (Math.floor(s.t / W.H) + 1) * W.H
        const stop = Math.min(until, hour)
        advance(s, (stop - s.t) / 60)
        if (!parked(s)) {
          delete s.airwaveShift
          return false
        }
        if (s.t !== stop || (action !== 'write' && reception(s).off)) return false
      }
      return s.t === end
    }
    if (action === 'record') {
      assert(q.clips < 2 && !receptionNow.off, receptionNow.off || '两段都录下来了。')
      const target = desired(q, r)
      assert(p.dial === target.fm, '只有沙沙声。刻度要对准 ' + target.dial + '。')
      if (spend(receptionNow.weak ? 24 : 12) && !reception(s).off) q.clips++
      return
    }
    if (action === 'flip') {
      assert(!q.sent, '票根已经钉上去了。')
      q.back = !q.back
      return
    }
    if (action === 'write') {
      assert(q.back && !q.sent && /^[01][0-2]$/.test(arg), '把票翻到背面。')
      const i = +arg[0],
        choice = +arg[1]
      assert(i < q.clips && q.marks[i] !== choice, '先听听这一段。')
      if (spend(6)) q.marks[i] = choice
      return
    }
    const reading = action === 'read'
    if (reading) {
      assert(ready(s), '夜泊回信只在 22:00–05:00 转发。')
      assert(p.dial === night.fm, '回信在夜泊台，调到 ' + night.dial + '。')
    } else {
      assert(action === 'send' && !q.sent && q.back && q.clips === 2, '两段路报要写在同一面。')
      assert(match(q, r, 0), '路名跟头一段对不上。再听一遍录音。')
      assert(match(q, r, 1), '路况记岔了。再听一遍续报。')
    }
    const why = issue(s, reading)
    assert(!why, why)
    const start = s.t
    const transfer = cost(s, reading)
    const seconds = receptionNow.weak ? 40 : 20
    const complete = spend(seconds)
    const used = Math.min(transfer, (transfer * (s.t - start)) / seconds, W.power(s).usable)
    if (used > 0) energy(s, used, 'call')
    if (!s.airwaveShift) return
    if (!complete || !W.power(s).usable || reception(s).off || (reading && !late(s.t))) {
      note(s, '电台断讯', !W.power(s).usable ? '手机黑了屏，票还在。' : '信号断了，票还在。')
      return
    }
    if (reading) {
      q.read = s.t
      note(s, '夜泊回信', Nightmail.reply(s, q, r))
    } else {
      q.sent = s.t
      note(s, '废票背面', message(q, r))
    }
  }
  const fields = (obj, keys) =>
    obj && typeof obj === 'object' && !Array.isArray(obj) && Object.keys(obj).every((k) => keys.includes(k))
  function valid(s) {
    const p = s.airwave,
      u = s.airwaveShift
    if (p === undefined)
      return u === undefined && !s.history.some((e) => e.title === '废票背面' || e.title === '夜泊回信')
    if (
      !fields(p, ['dial', 'rev', 'tickets']) ||
      !integer(p.dial, 880, 1080) ||
      !integer(p.rev, 0, Number.MAX_SAFE_INTEGER - 1) ||
      !Array.isArray(p.tickets) ||
      !integer(p.tickets.length, 1, 100) ||
      s.mode === 'office'
    )
      return false
    if (u !== undefined && (!fields(u, ['from']) || !['radio', 'cabin'].includes(u.from) || !parked(s)))
      return false
    const papers = new Set()
    const receipts = s.history.filter((e) => e.title === '废票背面' || e.title === '夜泊回信')
    const recorded = (at, title, text) => {
      const row = receipts.shift()
      return row?.at === at && row.title === title && row.text === text
    }
    let last = -1
    for (const q of p.tickets) {
      if (
        !fields(q, ['at', 'zone', 'paper', 'back', 'clips', 'marks', 'sent', 'read']) ||
        !integer(q.at, 0, s.t) ||
        day(q.at) <= last ||
        !integer(q.zone, 0, W.zones.length - 1) ||
        !integer(q.paper, -1, s.l.entries.length - 1) ||
        !stub(s, q.paper, q.at) ||
        papers.has(q.paper) ||
        typeof q.back !== 'boolean' ||
        !integer(q.clips, 0, 2) ||
        !Array.isArray(q.marks) ||
        q.marks.length !== 2 ||
        q.marks.some((m, i) => !integer(m, -1, i < q.clips ? 2 : -1))
      )
        return false
      if (q.paper >= 0) papers.add(q.paper)
      if (q.sent !== undefined) {
        const r = report(s, q)
        if (
          !q.back ||
          q.clips !== 2 ||
          !match(q, r, 0) ||
          !match(q, r, 1) ||
          !integer(q.sent, q.at + 56, s.t) ||
          !recorded(q.sent, '废票背面', message(q, r))
        )
          return false
        if (q.read !== undefined && !recorded(q.read, '夜泊回信', Nightmail.reply(s, q, r))) return false
      }
      if (q.read !== undefined) {
        if (!q.sent || !integer(q.read, q.sent + 20, s.t) || !late(q.read)) return false
        last = day(q.read)
      } else if (q !== ticket(s)) return false
    }
    return !receipts.length
  }
  globalThis.Airwave = Object.freeze({
    stations,
    ticket,
    ready,
    waiting,
    label,
    next,
    parked,
    tunnel,
    reception,
    notice,
    stub,
    report,
    desired,
    issue,
    act,
    valid,
  })
})()
