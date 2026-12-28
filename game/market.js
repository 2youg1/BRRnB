;(() => {
  'use strict'

  const sectors = [
    ['制造', '例行盘点', '产线轮休', '月底交件', '临时补单'],
    ['港务', '潮汐错峰', '海货减船', '集中回港', '夜船靠岸'],
    ['商旅', '旅店换季', '淡季封层', '团客抵达', '婚宴加桌'],
    ['交通', '车次轮换', '班次缩减', '返乡客流', '行李积压'],
    ['社区', '街坊集市', '街市休摊', '大集开张', '临时团购'],
    ['会展', '换展间隙', '展期推迟', '新展布场', '追加展位'],
  ]
  const assignment = [0, 1, 2, 5, 3, 3, 1, 2, 4, 4, 3, 5, 3, 1, 4, 5, 3, 3, 0, 2, 4, 4, 3, 5]
  function signal(s, zone, d = W.day(s)) {
    const category = assignment[zone]
    const cycle = W.seedAt(s.seed, 34150 + category, 'market.cycle') % 3
    const lot = Math.floor((d - 1 + cycle) / 3)
    const ticket = W.seedAt(s.seed, 39700 + category * 100 + lot, 'market.ticket') % 100
    const commuter = category === 3 && d >= 68 && d <= 76
    const index = commuter ? 2 : ticket < 18 ? 1 : ticket < 55 ? 0 : ticket < 88 ? 2 : 3
    const [group, ...names] = sectors[category]
    const high = [3, 5, 10, 11, 15, 17, 18, 22, 23].includes(zone)
    const rate = (high ? [-21, -36, -8, 8] : [-7, -17, 3, 12])[index]
    const event = category === 5 && globalThis.Pressures?.has(s, 'booths')
    const line = category === 3 && globalThis.Pressures?.has(s, 'ferries')
    const cut = event ? 8 : line && Number(W.date((d - 1) * W.D).md.slice(3, 5)) % 2 === 0 ? 10 : 0
    const plant = [0, 1, 3, 5].includes(category)
    const capacity = plant ? globalThis.Disruption.grid(s, zone, d).industry : 1
    const slowdown = Math.round(Math.max(0, 0.72 - capacity) * 24)
    const title = names[index] + (event ? ' · 缩展' : cut ? ' · 减班' : '')
    return {
      group,
      title,
      capacity,
      slowdown,
      rate: rate - cut,
      until: line ? d : Math.min(100, lot * 3 + 3 - cycle),
    }
  }
  function quote(s, z, base, d) {
    const run = signal(s, z, d)
    const title = run.title + (run.slowdown ? ' · 产线减班' : '')
    return { ...run, title, price: Math.round(((base * (100 + run.rate)) / 100) * (1 - run.slowdown / 100)) }
  }
  function freight(s, from, to, gross, pro) {
    const left = signal(s, from),
      right = signal(s, to)
    const rate = pro ? left.rate * 0.78 - 6 : (left.rate + right.rate) * 0.38
    let text = left.title + ' · ' + right.title
    let payout = Math.round(gross * (1 + rate / 100))
    if (pro || (from === 0 && to === 4)) {
      const d = W.day(s)
      const recent = [1, 2].filter((n) => s.done.includes(d - n + ':lock:' + from)).length
      const packing = pro ? 54 : 76
      const normal = (pro ? 18 : 19) * (2 - recent)
      const allowance = globalThis.Benefits?.reason(s)
        ? 0
        : globalThis.Pressures?.has(s, 'seals')
          ? Math.floor(normal / 2)
          : normal
      payout -= packing - allowance
      text +=
        ' · ' +
        (pro ? '铝封' : '防震封箱') +
        ' ¥' +
        packing +
        '，周转补贴 ¥' +
        allowance +
        '，已扣 ¥' +
        (packing - allowance)
    }
    if (!pro && [1, 6, 13, 18].includes(from) && globalThis.Pressures?.has(s, 'scales')) {
      payout -= 12
      text += ' · 港区开单 ¥12 已扣'
    }
    return { gross: payout, text }
  }
  function bulletin(s, ui) {
    const { note, label, row, fee } = ui
    const list = Trades.all
      .map((j) => Trades.trip(s, j.zone))
      .sort((a, b) => Number(b.hiring && !b.notice) - Number(a.hiring && !a.notice) || b.net - a.net)
    return (
      label('到场比价') +
      note('按单程路耗、熟手价和耗材估算，另列这趟要先掏的钱。旧报只作参考，到场点名。') +
      list
        .map((q) => {
          const { j, post } = q
          const news = q.notice || (q.local ? q.label : post ? q.stamp + ' ' + post.label : '纸上常价')
          const detail =
            W.zones[j.zone][0] + ' · ' + q.minutes + ' 分 · 先付 ' + fee(q.advance) + '<br>' + q.payday
          return row('nav:trade:' + j.zone, j.name + ' · ' + news, detail, !q.hiring ? '—' : '约 ' + fee(q.net))
        })
        .join('')
    )
  }
  globalThis.Market = { signal, quote, freight, bulletin }
})()
