;(() => {
  'use strict'
  if (!globalThis.Clinic) require('./clinic.js')
  const H = 3600,
    D = 86400
  const limit = (n, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n))
  const onset = (s) => (6 + (W.seedAt(s.seed, 91201, 'health.rhinitis') % 2)) * D + 6 * H
  const books = ['r01', 'r02', 'r03', 'r04', 'r05', 'r06']
  const known = (s) => s.rhinitis?.learned || s.noseNote || books.some((id) => Library.has(s, id))
  function initial(s, time, legacy) {
    return {
      at: time,
      scene: legacy ? 0 : 1,
      burden: legacy ? 14 : 37,
      consult: 0,
      plan: 0,
      learned: !!s.noseNote,
      visits: 0,
      since: time,
      notice: 0,
      record: [],
    }
  }
  const strain = (s) => limit(((s.rhinitis?.burden || 0) - 21) / 62)
  const sleep = (s) => 1 - 0.2 * strain(s) ** 1.5
  const drag = (s) => Math.round(3 * strain(s) ** 1.8) * 5
  const pending = (s) =>
    s?.mode === 'city' &&
    !!s.rhinitis?.scene &&
    !s.vendor?.shift &&
    !s.journey &&
    !s.cooking &&
    !Venues.active(s) &&
    !s.bench &&
    !s.shift &&
    !s.loaded &&
    !s.asleep
  const symptom = (p) =>
    p.burden >= 70
      ? '鼻子堵得睡不安稳'
      : p.burden >= 51
        ? '透气费劲，夜里常醒'
        : p.burden >= 33
          ? '鼻尖发痒，时不时打喷嚏'
          : p.burden >= 20
            ? '有一点鼻塞'
            : '呼吸顺畅'
  const managed = (s, p = s.rhinitis) => (p?.consult > s.t ? 'clinic' : p?.plan > s.t ? 'plan' : '')
  function observe(s) {
    const p = s.rhinitis
    if (!p) return []
    const stage = managed(s)
    const suffix =
      stage === 'clinic'
        ? '上次复诊的安排到 ' + W.when(p.consult) + '。'
        : stage
          ? '避风、避尘的排班用到 ' + W.when(p.plan) + '。'
          : '冷风和灰尘容易让鼻子难受。'
    return [
      {
        name: '慢性鼻炎',
        level: p.burden < 20 ? 0 : p.burden < 33 ? 1 : p.burden < 51 ? 2 : p.burden < 70 ? 3 : 4,
        reading: symptom(p),
        score: p.burden,
        detail: symptom(p) + '。' + suffix,
        history: p.record.map((n) => Math.round(n)),
      },
    ]
  }
  function triggers(s, weather) {
    const cabin =
      s.labor === 'drive' ||
      s.parked ||
      (s.asleep && s.lodging !== 'hotel' && !['berth', 'quilt', 'refuge'].includes(s.lodging))
    const inside = !!(s.inside || s.warming || s.labor === 'inside' || (s.asleep && !cabin))
    const outside = s.labor === 'outside' && !inside
    const dust = outside && [0, 5, 6, 13, 17, 18, 22].includes(s.loc)
    const air = limit((3 - weather.feel) / 34)
    const shelter = inside ? 0.075 : cabin ? (s.freezing ? 0.64 : 0.25) : outside ? 1 : 0.49
    const wind = limit(weather.gust / 17)
    const scarf = s.items.scarf || (s.outfit?.until?.d52 || 0) > s.t
    const exposure = shelter * (0.69 * air + 0.31 * wind) * (scarf ? 0.81 : 1)
    const fumes = (cabin && s.odor > 0 ? 0.16 : 0) + (dust ? 0.17 : 0)
    const spice = limit(s.metabolism?.spice || 0) * 0.24
    return { stress: limit(exposure + fumes + spice), wind, dust, cabin, fumes, spice, inside }
  }
  function tick(s, api) {
    if (s.mode !== 'city') return
    const time = onset(s)
    if (s.t < time) return
    if (!s.rhinitis) {
      const old = s.t > time + D
      s.rhinitis = initial(s, time, old)
      if (!old) api.note(s, '过期的挂号单', '去年冬天，白塔医院。那时医嘱最后一行是「按月复诊」。')
    }
    const p = s.rhinitis
    if (p.since >= s.t) return
    const h = Math.min(1, (s.t - p.since) / H)
    const { stress, inside } = triggers(s, api.weather(s))
    const plan = managed(s)
    const peak =
      plan === 'clinic'
        ? 8 + stress ** 3 * 18
        : plan === 'plan'
          ? 13 + stress ** 2 * 42
          : 20 + 26 * stress + 51 * stress ** 3
    const rest = inside || (s.asleep && s.lodging === 'hotel')
    const rate = peak > p.burden ? 0.135 : plan ? 0.21 : rest ? 0.135 : 0.053
    p.burden = limit(peak + (p.burden - peak) * Math.exp(-rate * h), 4, 100)
    p.since = s.t
    p.record.push(p.burden)
    if (p.record.length > 12) p.record.shift()
    if (p.burden > 50 && s.asleep) Hydration.addThirst(s, 0.86 * strain(s))
    if (p.burden >= 56 && !s.asleep && !p.scene && s.t - p.notice >= 48 * H) {
      p.notice = s.t
      api.note(s, '又抽了一张纸', '鼻子堵得慌，嘴里也发干。上一次检查是哪天来着。')
    }
  }
  function clinic(s, z = s.loc) {
    const c = Clinic.site(s, Number(z))
    if (!c) return null
    const min = c.noseMin
    const p = s.rhinitis
    const reason = !p ? '没带病历。' : c.noseIssue || (p.consult > s.t + 3 * D ? '复诊单还没用完。' : '')
    return { name: c.name + ' · 鼻科', cost: c.nose, public: c.public, open: c.open, close: c.close, min, reason }
  }
  function act(s, k, api) {
    const p = s.rhinitis
    const { assert, note, advance } = api
    assert(p, '没有挂号单。')
    if (k === 'unfold' || k === 'pocket') {
      assert(pending(s) && p.scene === (k === 'unfold' ? 1 : 2), '已经收好了。')
      p.scene = k === 'unfold' ? 2 : 0
      if (!p.scene) note(s, '慢性鼻炎', '票根夹回了钱包。白塔和松岭能复诊，新湾也有家自费门诊。')
      return
    }
    assert(!s.job && !s.loaded && !s.bench && !s.shift && !s.vendor?.shift && !s.journey, '手上的工单还没交。')
    if (k === 'visit') return Outpatient.open(s, 'nose', api)
    assert(k === 'plan' && known(s), '先查一查鼻炎和工作环境。')
    assert(p.plan <= s.t + H * 12 && p.consult <= s.t, '还在按上一次的安排过。')
    const minutes = 28
    assert(s.t + minutes * 60 <= W.end, '来不及了。')
    advance(s, minutes)
    if (s.failure) return
    p.plan = s.t + 7 * D
    p.learned = true
    note(s, '七天的避风路线', '把等工点换到背风一面，记下粉尘重的工位，给自己留出绕路时间。')
  }
  function memory(s, choice) {
    return {
      choice,
      loc: s.loc,
      at: s.t,
      value:
        choice === 'wind'
          ? Math.round(W.weather(s).gust)
          : choice === 'wake'
            ? s.lastRest
            : s.rhinitis.visits + 1,
    }
  }
  function caption(m) {
    return m.choice === 'wind'
      ? '阵风 ' + m.value + ' m/s'
      : m.choice === 'wake'
        ? '醒来 ' + W.clock(m.value)
        : '第 ' + m.value + ' 张票根'
  }
  function recorded(p, t) {
    const m = p.memory
    if (m === undefined) return true
    return (
      !!m &&
      Object.keys(m).length === 4 &&
      p.visits > 0 &&
      [3, 9, 19].includes(m.loc) &&
      Number.isSafeInteger(m.at) &&
      m.at >= p.at &&
      m.at <= t &&
      Number.isSafeInteger(m.value) &&
      m.value >= 0 &&
      ((m.choice === 'wind' && m.value <= 120) ||
        (m.choice === 'wake' && m.value <= m.at) ||
        (m.choice === 'ticket' && m.value === p.visits))
    )
  }
  function finish(s, api, memory) {
    const p = s.rhinitis
    p.consult = Math.max(s.t, p.consult) + 30 * D
    p.visits++
    p.memory = memory
    p.burden = Math.max(6, p.burden * 0.66)
    api.note(
      s,
      '鼻科复诊 · ' + clinic(s).name,
      '收好新的复诊单。下回 ' + W.date(p.consult).md + '。随手记下了「' + caption(memory) + '」。'
    )
  }
  function learn(s) {
    if (s.rhinitis) s.rhinitis.learned = true
    else s.noseNote = true
  }
  function valid(s) {
    const p = s.rhinitis
    if (s.noseNote !== undefined && s.noseNote !== true) return false
    if (p === undefined) return true
    const at = (t) => Number.isSafeInteger(t) && t >= 0 && t <= s.t
    const due = (t, cap) => Number.isSafeInteger(t) && t >= 0 && t <= s.t + cap * D
    const range = (x) => Number.isFinite(x) && x >= 4 && x <= 100
    return (
      !!p &&
      at(p.at) &&
      p.at === onset(s) &&
      at(p.since) &&
      p.since >= p.at &&
      at(p.notice) &&
      [0, 1, 2].includes(p.scene) &&
      range(p.burden) &&
      due(p.consult, 33) &&
      due(p.plan, 7) &&
      typeof p.learned === 'boolean' &&
      Number.isSafeInteger(p.visits) &&
      p.visits >= 0 &&
      p.visits < 6 &&
      recorded(p, s.t) &&
      Array.isArray(p.record) &&
      p.record.length <= 12 &&
      p.record.every(range)
    )
  }
  const link = (s, { row }) =>
    s.rhinitis ? row('nav:nose', '慢性鼻炎', symptom(s.rhinitis), managed(s) ? '查看安排' : '随诊', 'list') : ''
  const clip = (s, { act }) => {
    const first = s.rhinitis.scene === 1
    const step = first ? 'unfold' : 'pocket'
    const where = W.zones[s.loc][0]
    const title = first ? '有一样东西，没被收回去。' : '有效期倒比工牌长。'
    const narrative = first ? '一个喷嚏，钱包里那张小票掉了出来。' : '去年冬天，医生叫我每个月回来一趟。'
    const date = W.date(s.t)
    const ticket =
      '<div class="rn-ticket"><b>上南泽市白塔医院</b><i>耳鼻喉科　·　门诊存根</i><div><small>姓名</small>享平</div><div><small>诊断</small>慢性鼻炎</div><div><small>医嘱</small>按月复诊</div><div class="rn-sig">2029.12.09</div><div class="rn-ink">已付</div></div>'
    return (
      '<div class="rn-film rn-frame' +
      s.rhinitis.scene +
      '"><div class="rn-air"><i></i><i></i><i></i></div>' +
      '<div class="rn-mark">' +
      date.md +
      '　' +
      W.clock(s.t) +
      '　╱　' +
      where +
      '</div>' +
      '<div class="rn-action">' +
      Expressions.photo(s, first ? 10 : 5, 'nose') +
      (first ? '<div class="rn-corner"></div>' : ticket) +
      '</div>' +
      '<div class="rn-words"><small>' +
      narrative +
      '</small><strong>' +
      title +
      '</strong></div>' +
      act('rhinitis:' + step, (first ? '展开票根' : '夹回钱包') + Icon('arrow'), 'rn-go') +
      '</div>'
    )
  }
  function view(s, ui) {
    const { note, row, line, label } = ui
    const p = s.rhinitis
    if (!p) return ''
    const status = managed(s)
    const knownPlan = known(s)
    const app = knownPlan ? '' : row('nav:assistant:nose', '问一问鼻炎', '问津 · 需要订阅', '', 'phone')
    const self = status
      ? line(status === 'clinic' ? '下次复诊' : '避风安排到', W.when(status === 'clinic' ? p.consult : p.plan))
      : knownPlan
        ? row('rhinitis:plan', '排一周避风路线', '绕开风口和灰尘 · 28 分钟', '7 天', 'list')
        : row('nav:hub:8:4', '西山图书馆', '冬日文库 · 鼻尖的冬天', '', 'list')
    return (
      '<section class="rn-follow"><div>' +
      Expressions.photo(s, undefined, 'nose') +
      '<div><small>鼻科 · 随诊卡 ' +
      String(p.visits).padStart(2, '0') +
      '</small><b>' +
      symptom(p) +
      '</b></div></div></section>' +
      self +
      (p.memory ? line('上回的字 · ' + W.date(p.memory.at).md, caption(p.memory)) : '') +
      app +
      label('耳鼻喉科') +
      Clinic.sites(s)
        .map(({ loc: k }) => {
          const c = clinic(s, k)
          const type = c.public ? '公立' : '民营自费'
          return k !== s.loc
            ? row(
                'nav:area:' + k,
                c.name,
                type +
                  ' · ' +
                  (c.public && Benefits.reason(s) ? '服务暂停' : W.hm(c.open) + ' — ' + W.hm(c.close)),
                ui.fee(c.cost),
                'pin'
              )
            : c.reason
              ? note(c.name + '　' + c.reason)
              : row('rhinitis:visit', c.name, type + ' · 复诊 ' + c.min + ' 分钟', ui.fee(c.cost), 'list')
        })
        .join('') +
      row('nav:checkup', '门诊与化验', '查看检查单和门诊费用', '', 'list') +
      note('上一次留下的票根　2029 年 12 月 9 日')
    )
  }
  globalThis.Rhinitis = Object.freeze({
    valid,
    onset,
    observe,
    symptom,
    strain,
    sleep,
    drag,
    clip,
    tick,
    pending,
    act,
    finish,
    memory,
    caption,
    link,
    view,
    learn,
    known,
    clinic,
    triggers,
  })
})()
