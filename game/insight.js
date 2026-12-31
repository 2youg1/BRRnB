;(() => {
  'use strict'

  const cost = (n) => '¥' + (n / 100).toFixed(n % 100 ? 2 : 0)
  const ago = (t) => W.date(Math.max(0, t)).md
  const series = (s, length, read) =>
    Array.from({ length: Math.min(length, 101 - W.day(s)) }, (_, i) => ({
      label: ago(s.t + i * W.D),
      value: read(W.day(s) + i, i),
    }))
  function weather(s, tier) {
    const result = []
    if (tier < 2) return result
    const ultra = tier === 3
    const count = ultra ? 14 : 7
    const report = Climate.report(s)
    function hours(length, hour, field) {
      return Array.from({ length: Math.min(length, 101 - W.day(s)) }, (_, i) => {
        const at = (W.day(s) - 1 + i) * W.D + hour * W.H
        const label = ago(at)
        if (at <= s.t) return { label, value: W.weather(s, at)[field] }
        const range = report.estimate(at).ranges[field]
        return { label, range, value: Math.round((range[0] + range[1]) / 2) }
      })
    }
    function trend(title, rows, go) {
      const upcoming = rows.filter((r) => r.range)
      const low = upcoming.length ? upcoming.reduce((a, b) => (b.value < a.value ? b : a)) : null
      const detail = low ? W.when(report.issued) + ' 发布。' + low.label + ' 预计偏冷。' : '本站实测'
      const value = low ? low.range.join('～') + '°' : rows[0].value + '°'
      result.push({ title, detail, value, series: rows, unit: '°C', go })
    }
    const temps = hours(count, 3, 'temp')
    trend('本区凌晨三点 · ' + temps.length + ' 天', temps, 'nav:weather:info')
    if (ultra) {
      const { first } = Winter.windows(s)
      const date = W.day(s)
      if (first <= date + 13 && date <= first + 8) {
        const ready = s.berth ? W.when(s.berth.ready) + ' 生效' : '办理需八天'
        result.push({
          title: '供热切换 · ' + ago((first - 1) * W.D) + ' 凌晨',
          detail: ready + '。' + (s.berth ? '回执只限登记点。' : '散客登记预计暂停九晚。'),
          value: s.berth ? W.zones[s.berth.zone][0] : '查看留位',
          go: 'nav:winter',
        })
      }
      trend('本区早八点 · 风寒体感', hours(7, 8, 'feel'))
    }
    return result
  }
  function wages(s, tier) {
    const v = W.labor(s, s.loc)
    const list = [
      {
        title: W.zones[s.loc][0] + ' · ' + v.name,
        detail: tier > 1 ? Dispatch.explain(v) : '现场核验工牌和回执',
        go: 'nav:trade:' + s.loc,
      },
    ]
    if (tier === 1) return list
    const horizon = tier === 3 ? 7 : 2
    const posts = Trades.all.map((j) => ({ j, post: Dispatch.published(s, j.zone) }))
    const relevant = ({ j, post }, d) => post?.open && Dispatch.canApply(s, j.zone, d)
    const slots = series(s, horizon, (d) => posts.filter((p) => relevant(p, d)).length)
    const best = slots.reduce((a, b) => (b.value > a.value ? b : a))
    list.push({
      title: '工期参考 · ' + slots.length + ' 天',
      detail: '沿用最近的招工告示，按回执和退件日期估算。临时轮班、查衣、点名到场再问。',
      value: '最多 ' + best.value + ' 处',
      series: slots,
      unit: ' 处',
      go: 'nav:market',
    })
    if (tier === 3 && W.day(s) < 100) {
      const tomorrow = W.day(s) + 1
      const fits = posts
        .filter((p) => relevant(p, tomorrow))
        .map(({ j, post }) => {
          const z = j.zone
          const route = W.road(s, s.loc, z)
          const ticket = s.access?.placement
          const fee = ticket?.zone === z && ticket.day === tomorrow ? ticket.fee : 0
          const pay = post.market.price - fee
          const expected = Trades.amount({ pay, ...Trades.record(s, z) })
          return { z, j, post, net: expected - (route.energy?.total ?? route.fee), minutes: route.min }
        })
        .sort((a, b) => b.net - a.net)
      for (const { z, j, post, net, minutes } of fits.slice(0, 2)) {
        list.push({
          title: ago((tomorrow - 1) * W.D) + ' 参考 · ' + j.name,
          detail:
            W.zones[z][0] +
            ' · 单程 ' +
            minutes +
            ' 分 · ' +
            (j.delay ? j.delay + ' 天后收款' : '现结') +
            '。沿用' +
            post.mark +
            '，已扣路耗、派工联与耗材，明日未核。',
          value: '约 ¥' + net,
          go: 'nav:trade:' + z,
        })
      }
      const paper = s.access?.addressUntil ?? 14
      if (paper - tomorrow < 5)
        list.push({
          title: paper < tomorrow ? '回信退回' : '投递临近到期',
          detail: '招工方要核实收件处。可办代收或领明日派工联。',
          go: 'nav:dispatch',
        })
    }
    return list
  }
  function food(s, tier) {
    if (tier < 2) return []
    const result = []
    for (const k of Supply.keys.slice(0, tier === 3 ? 5 : 2)) {
      const local = Supply.local(s, k, s.loc)
      const next = local.next
      const pick =
        tier === 3
          ? W.zones
              .flatMap((_, z) => {
                const q = Supply.local(s, k, z)
                const r = W.road(s, s.loc, z)
                return q.stock && q.soldHere
                  ? [{ ...q, z, total: q.price + (r.energy?.total ?? r.fee), min: r.min }]
                  : []
              })
              .sort((a, b) => a.total - b.total || a.min - b.min)[0]
          : null
      const entry = {
        title: local.name + ' · ' + (local.soldHere ? '本区余 ' + local.stock + ' 组' : '本区无门店'),
        detail: next ? '第 ' + next.due + ' 天到货 ' + next.qty + ' 组。' : local.origin + '。',
        value: local.soldHere && local.stock ? '¥' + local.price : '—',
        go: 'nav:supply',
      }
      if (pick) {
        entry.detail += '含单程路耗最低 ' + W.zones[pick.z][0] + ' ¥' + pick.total + '。'
        entry.go = 'nav:area:' + pick.z
      }
      result.push(entry)
    }
    return result
  }
  function account(s, tier) {
    if (tier < 2) return []
    const q = Ledger.quote(s.l, s.t)
    const list = []
    if (!s.l.debt && !Garage.arrears(s) && !Solvency.freeze(s) && q.available)
      list.push({
        title: '可借 · 28 天',
        detail: '总息 ' + (q.rate / 100).toFixed(2) + '% · 额度每天重算',
        value: cost(q.available),
      })
    if (tier === 3) {
      const copy = { t: s.t, l: structuredClone(s.l), garage: structuredClone(s.garage) }
      const api = {
        L: Ledger,
        assert: (ok) => {
          if (!ok) throw Error('预估账目冲突。')
        },
        note: () => {},
      }
      const from = copy.l.entries.length
      const balance = series(s, 7, (d) => {
        const end = d * W.D - 1
        while (Garage.due(copy) <= end) {
          copy.t = Garage.due(copy)
          Ledger.settle(copy.l, copy.t, (at, id, net) => Garage.withhold(copy, api, at, id, net))
          Garage.collect(copy, api)
        }
        copy.t = end
        Ledger.settle(copy.l, copy.t, (at, id, net) => Garage.withhold(copy, api, at, id, net))
        return Math.round(Ledger.mobile(copy.l) / 100)
      })
      const charges = copy.l.entries
        .slice(from)
        .filter((v) => v.amount < 0)
        .reduce((n, v) => n - v.amount, 0)
      const future = balance.at(-1)
      list.push({
        title: '逐日电子余额 · ' + balance.length + ' 天',
        detail: '已计待结工资、手机账单和车款分期。预扣 ' + cost(charges) + '，不含新增消费。',
        value: '¥' + future.value,
        series: balance,
        unit: ' 元',
        go: 'nav:wallet',
      })
      const gross = s.l.pending.reduce((n, v) => n + v.amount, 0)
      if (gross)
        list.push({
          title: '最早收款',
          detail: W.when(s.l.pending[0].due) + ' · ' + s.l.pending[0].label,
          value: cost(s.l.pending[0].amount),
        })
    }
    return list
  }
  function intel(s, k) {
    const tier = W.instrument(s, k)
    if (!tier) return []
    if (k === 'info') return weather(s, tier)
    if (k === 'bank') return account(s, tier)
    if (k === 'jobs') return wages(s, tier)
    if (k === 'shop') return food(s, tier)
    if (k === 'body' && tier >= 2) {
      const diet = Pantry.nutrition(s)
      const cold = Frost.summary(s)
      return [
        { title: '五日餐盘', detail: diet.message, value: diet.days + ' 天', go: 'nav:pantry' },
        ...(tier === 3 ? [{ title: '复温记录', detail: cold, value: '观察', go: 'nav:vitals:body' }] : []),
      ]
    }
    if (k === 'fun' && tier === 3 && s.nightmail?.length)
      return [
        {
          title: '留声柜 · 私人收件',
          detail: '从《' + Nightmail.edition(s.nightmail[0]).title + '》开始。',
          value: s.nightmail.length + ' 期',
        },
      ]
    return []
  }
  globalThis.Insight = Object.freeze({ intel })
})()
