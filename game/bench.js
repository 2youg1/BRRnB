;(() => {
  'use strict'

  const ticket = (s) => s.shift || (s.loaded ? s.job : null)
  const duties = [
    ['分清量规刻线', 'eyes hands dry'],
    ['搬冻虾上秤', 'hands back meal heat'],
    ['翻转大幅床单', 'hands back'],
    ['夜里上梯贴字', 'eyes back alert'],
    ['辨认失物编号', 'eyes hands'],
    ['拍回单传给司机', 'eyes charge alert'],
    ['扶住船壳拓板', 'hands back meal'],
    ['端稳热汤盘', 'hands dry back'],
    ['揭开薄纸旧刊', 'dry eyes hands'],
    ['握锹清雪', 'grip heat back meal'],
    ['扫描行李号码', 'eyes hands alert'],
    ['接灯线拧卡口', 'dry grip hands alert'],
    ['在雪里喊站名', 'voice heat'],
    ['扛袋上粮台', 'dry back meal'],
    ['对齐旧砖花纹', 'eyes back hands'],
    ['核对楼层收据', 'dry eyes charge'],
    ['叫号补空座', 'eyes voice'],
    ['看清车号尾字', 'eyes charge heat'],
    ['点齐玻璃样板', 'grip back hands meal'],
    ['登记借还页', 'dry eyes voice'],
    ['抽取教学底片', 'dry eyes hands'],
    ['挑筐下坡', 'heat back meal'],
    ['抄冷库温表', 'heat eyes charge'],
    ['逐字校对字模', 'eyes dry alert'],
  ]
  const specific = {
    academy: ['夜巡签到', 'coat light alert meal'],
    drive: ['装卸与驾驶', 'eyes back alert'],
    local: ['按号拣货', 'hands back'],
  }
  function hiring(s, job) {
    const [task, checks] = specific[job] || duties[job]
    const p = s.physio || {}
    const wear = Outfit.effects(s)
    const care = 'nav:care'
    const tests = []
    let energy = 0
    const add = (label, failed, hint, link = care) => tests.push([label, failed ? hint : '', link])
    const gloves = s.items.gloves || wear.gloves
    const warm = s.items.jacket || wear.warm >= 2
    const power = (label, message) => {
      const phone = W.power(s)
      const cold = phone.charge >= energy && phone.usable < energy
      const remedy = s.phoneOff
        ? '手机已关机，先开机再报到。'
        : cold
          ? '电量受冷，先放内袋捂热 20 分钟，再查可用电量。'
          : '手机电量不足，先充电再报到。'
      add(label, phone.usable < energy, message + remedy, 'nav:battery')
    }
    if (checks.includes('heat') && job !== 9 && job !== 17) {
      const wind = W.weather(s, s.t, job).feel
      if (wind <= -12)
        add(warm ? '防寒层齐备' : '低温工装', !warm, task + '要穿外套，或配齐保暖衣物。', 'nav:area:8')
    }
    for (const key of checks.split(' ')) {
      switch (key) {
        case 'eyes':
          add('辨读细字', p.eyes >= 68, task + '要看清细节。先停下望远，再试一次。')
          break
        case 'hands':
          add(
            '手指灵活',
            (s.frost?.numb || 0) >= 55 || s.chill >= 90,
            task + '要用手。到门厅暖手，等指尖能使力再来。'
          )
          break
        case 'dry':
          add('干燥衣袖', p.wet >= 58, task + '怕沾水。借门厅晾干袖口。')
          break
        case 'back':
          add('弯腰抬臂', (p.stiff || 0) * wear.knee >= 74, task + '得转得动身。先活动肩背。')
          break
        case 'meal':
          add(
            '班前进食',
            s.t - (s.lastMeal ?? s.t) >= 18 * 3600 || (p.reserve ?? 100) < 15,
            task + '不能硬撑。先吃些东西，没缓过来就休息。'
          )
          break
        case 'heat':
          add('挡风保暖', s.chill >= 82 || Frost.impaired(s), task + '还得在外面站。先暖身，等哆嗦缓下来。')
          break
        case 'alert':
          add(
            '能保持清醒',
            (p.debt || 0) >= 63 || Physiology.fatigue(s).sleepy >= 83,
            task + '容不得走神。先歇一阵，困意重就睡一觉。'
          )
          break
        case 'voice':
          add('能持续喊话', s.thirst >= 78, task + '得让人听见。嗓子太干，先喝点水。')
          break
        case 'grip':
          add(
            gloves && wear.gloves ? '棉手套在用' : '防护手套',
            !gloves,
            task + '得护手。穿上劳保手套或戴好棉手套。',
            'nav:area:' + (W.shopKeys(s).includes('gloves') ? s.loc : 0)
          )
          break
        case 'coat':
          if (W.forecast(s).low <= -8) add('巡逻外套', !warm, '今晚转冷。带外套或配齐保暖衣物。', 'nav:area:8')
          break
        case 'light':
          energy = wear.light < 1 ? 0 : 90
          if (energy) power('手机照明', '夜巡也可以用手电筒。')
          else add('手电照明', false, '')
          break
        case 'charge':
          energy = 65
          power('手机可用电量', '领工牌要拍照上传。')
          break
      }
    }
    return { task, tests, energy }
  }

  function open(s) {
    const p = ticket(s)
    if (p && !p.attendance) p.attendance = { start: s.t, work: s.workMinutes || 0, shelter: 0 }
  }
  function restore(s) {
    if (!byRoad(s) || s.bench.cabVersion !== undefined) return
    if (s.bench.cab !== undefined) s.bench.cabVersion = 1
    else if (s.job.roadSpent === undefined) Driving.freight(s, roadTime(s))
  }
  function valid(s) {
    const a = ticket(s)?.attendance
    if (byRoad(s)) {
      if (s.bench.cabVersion !== 1 || !Driving.validFreight(s, roadTime(s))) return false
      if (s.mode !== 'end' && s.workMinutes - a.work < s.job.loadSpent + worked(s)) return false
    } else if (s.bench?.cab !== undefined || s.bench?.cabVersion !== undefined) return false
    const first = s.shift?.first
    if (
      first !== undefined &&
      !(Number.isSafeInteger(first) && first > 0 && first < Trades.all[s.shift.zone]?.min)
    )
      return false
    if (a === undefined) return true
    return (
      !!a &&
      [a.start, a.work, a.shelter].every((n) => Number.isSafeInteger(n) && n >= 0) &&
      a.start <= s.t &&
      a.work <= s.workMinutes &&
      (s.t - a.start) / 60 >= s.workMinutes - a.work + a.shelter
    )
  }
  function attendance(s) {
    const p = ticket(s),
      a = p?.attendance
    const grace = p?.academy ? 165 : p?.count ? 135 : 120
    const idle = a ? Math.max(0, Math.floor((s.t - a.start) / 60 - (s.workMinutes - a.work) - a.shelter)) : 0
    const over = Math.max(0, idle - grace)
    const rate = 100 - Math.min(70, Math.floor(over / 4))
    return { grace, idle, over, rate, missed: over >= 280 }
  }
  function protect(s, min) {
    const a = ticket(s)?.attendance
    if (a) a.shelter += Math.min(min, attendance(s).idle)
  }
  function notice(s) {
    const { idle, grace, over, rate, missed } = attendance(s)
    const money = s.loaded && s.job?.cost ? '净件钱' : '件钱'
    const left = grace - idle
    const remaining =
      (left >= 60 ? Math.floor(left / 60) + ' 时' : '') + (left % 60 ? ' ' + (left % 60) + ' 分' : '')
    if (over) {
      const p = ticket(s),
        b = s.bench
      let preview = ''
      if (s.loaded) preview = '回单 ¥' + pay(s, p.gross, p.cost).gross
      else if (b?.command === 'patrol') preview = '交班 ¥' + Academy.offer(s, p.pick)
      else if (b?.command === 'clockout') preview = '最多 ¥' + Trades.options(s)[b.a].gross
      return (
        (missed ? '错过交班，替班人接手。' : '超时 ' + over + ' 分 · ') +
        money +
        '按 ' +
        rate +
        '% 计' +
        (preview ? '，' + preview : '') +
        '。'
      )
    }
    return '休息余 ' + (remaining.trim() || '0 分') + ' ／ 避寒不计'
  }
  function pay(s, amount, cost = 0) {
    const { over, rate, missed } = attendance(s)
    const gross = Math.max(1, Math.round(amount - (Math.max(0, amount - cost) * (100 - rate)) / 100))
    const text =
      rate === 100
        ? ''
        : (missed ? '错过交班，替班人分走了一部分件钱。' : '') +
          '休息超出 ' +
          over +
          ' 分钟，' +
          (cost ? '垫款照还，净' : '') +
          '件钱按 ' +
          rate +
          '% 计，少 ¥' +
          (amount - gross) +
          '。'
    return { gross, text }
  }
  const segments = (duration) => Math.max(1, Math.ceil(duration / 120))
  const current = (s, b) => Tasks.make({ ...s, t: b.started }, b.job, b.stage + b.step)
  function start(s, command, a, duration, job) {
    open(s)
    const stage = s.shift?.stage || 0
    if (job.kind === 'drive' || job.kind === 'local') job = { ...job, edition: 2 }
    s.bench = {
      command,
      a: a ?? null,
      duration,
      job,
      started: s.t,
      segments: segments(duration),
      stage,
      step: 0,
      misses: 0,
      feedback: '',
    }
    s.bench.task = current(s, s.bench)
    if (byRoad(s)) Driving.freight(s, roadTime(s))
  }
  const chunk = (b) =>
    Math.floor((b.duration * (b.step + 1)) / b.segments) - Math.floor((b.duration * b.step) / b.segments)
  const byRoad = (s) => s.bench?.job?.kind === 'drive' && s.job?.stow && s.job.route && s.job.from !== s.job.to
  function roadTime(s) {
    const b = s.bench
    const min = s.job.route.min
    const last = b.step + 1 === b.segments
    const share = b.segments === 1 ? min : !b.step ? Math.ceil(min / 2) : last ? Math.floor(min / 2) : 0
    return Math.max(0, Math.min(share, chunk(b) - 1 - (last ? 12 * s.job.count : 0)))
  }
  const driven = (s) => (s.bench.cab?.done ? roadTime(s) : s.bench.cab?.axle?.paid || 0)
  const worked = (s) => Math.floor((s.bench.duration * s.bench.step) / s.bench.segments) + driven(s)
  function onRoad(s, min, api, extra) {
    const t = s.t
    s.labor = 'drive'
    s.transit = true
    api.timed(s, 'workMinutes', min)
    delete s.labor
    delete s.transit
    if (extra && s.t - t === min * 60) Garage.drive(s, min, extra)
  }
  const reviewing = (b) => b?.command === 'clockout' && b.step === 0
  function environment(b) {
    if (b.job.kind === 'drive') return 'drive'
    if (b.job.kind === 'academy') return b.command === 'patrol' && b.step === 0 ? 'outside' : 'inside'
    return [1, 6, 9, 13, 17, 18, 21].includes(b.job.zone) ? 'outside' : 'inside'
  }
  function retire(s, note) {
    Dispatch.mark(s, note, true)
    if (s.job) {
      if (s.job.type === 'supply') s.supply.waste += s.job.qty
      s.done.push(s.job.id)
      s.loaded = false
      s.job = null
    }
    s.bench = null
    s.shift = null
    s.inside = null
    note(s, '提前收工', '把手里的活交给替班人。这班没有结算，已经垫的钱也拿不回来了。')
  }
  function act(s, cmd, a, api) {
    const { assert, note, timed, finish } = api
    const b = s.bench
    if (cmd === 'retire') {
      assert(b || s.shift, '这会儿没有班。')
      return retire(s, note)
    }
    assert(b, '请先做完这一段。')
    const warning = Exposure.warning(s)
    assert(!warning, warning)
    if (Driving.active(s)) {
      assert(cmd === 'drive', '手还握着方向盘，先把这段路开过去。')
      if (Driving.steer(s, a, api, onRoad, roadTime(s)) === 'passed') {
        b.cab.done = true
        if (s.mode === 'city') note(s, '货运途中', Driving.report(b.cab))
      }
      return
    }
    assert(cmd === 'task', '请先做完这一段。')
    const grade = Tasks.grade(b.task, a)
    assert(grade, '请在面前的台子上选一项。')
    const penalty = grade.ok ? 0 : 15
    b.feedback = grade.reply + (penalty ? '　返工多花了 15 分钟。' : '')
    if (penalty) {
      s.effort = (s.effort || 0) + 20
      b.misses++
      b.feedback += Dispatch.mark(s, note)
    }
    const min = chunk(b) - driven(s) + penalty
    s.labor = environment(b)
    const unload = b.job.kind === 'drive' && b.step + 1 === b.segments ? Math.min(min, 12 * s.job.count) : 0
    const within = s.t + (min - unload) * 60 <= W.end
    timed(s, 'workMinutes', min - unload)
    delete s.labor
    b.step++
    note(s, b.task.title, b.feedback)
    if (!within || s.failure || (s.mode === 'end' && b.step < b.segments)) return
    if (b.step === b.segments) {
      if (s.shift) s.shift.stage = b.stage + b.step
      s.bench = null
      finish(b, s)
    } else {
      b.started = s.t
      b.task = current(s, b)
      if (byRoad(s)) Driving.freight(s, roadTime(s))
    }
  }
  const handoff = (s) => s.bench?.job.kind === 'drive' && !Driving.active(s)
  function view(s, ui, badge = '') {
    const b = s.bench
    const { note, row, line, timeLeft } = ui
    const warning = Exposure.warning(s)
    const jobLabel = { outside: '露天', inside: '室内', drive: '在途' }[environment(b)]
    const pending = reviewing(b)
    const offer = b.command === 'clockout' ? Trades.options(s)[b.a] : null
    const driving = Driving.active(s)
    const urgent = driving && warning
    const status =
      (driving ? '' : line(b.job.name, W.when(s.t))) +
      '<div class="workline" aria-hidden="true">' +
      Array.from(
        { length: pending ? 1 : b.segments },
        (_, i) => '<i class="' + (i < b.step ? 'past' : i === b.step ? 'now' : '') + '"></i>'
      ).join('') +
      '</div>' +
      (pending
        ? line(jobLabel + '　待复核', '常规 ' + timeLeft(offer.min))
        : line(
            jobLabel + '　第 ' + (b.step + 1) + ' 段，共 ' + b.segments + ' 段',
            '本段 ' + timeLeft(chunk(b) - driven(s))
          )) +
      (offer && !pending && s.shift.hit ? note('复核单退回，返工多留 ' + offer.late + ' 分钟。') : '') +
      (b.feedback && !handoff(s) ? note(b.feedback) : '')
    const rest = Exposure.view(s, ui)
    const care = Physiology.buttons(s, ui) + row('retire', '提前收工', '放弃本班收入，垫付款不退')
    if (handoff(s))
      return Workdesk.handoff(
        s,
        warning ? rest : Tasks.view(b.task),
        badge + status + note(notice(s)) + (warning ? '' : rest) + care,
        warning
      )
    const log =
      (driving ? line(b.job.name + '　' + s.job.count + ' 笼', W.clock(s.t)) : '') +
      (urgent ? rest : '') +
      status +
      note(notice(s)) +
      (driving ? '' : Journey.freight(s)) +
      (warning || driving ? '' : Tasks.view(b.task)) +
      (urgent ? '' : rest) +
      care
    return driving ? Cockpit.logbook(s, Journey.freight(s), log, urgent) : log
  }
  globalThis.Bench = {
    handoff,
    hiring,
    retire,
    start,
    act,
    view,
    reviewing,
    environment,
    segments,
    current,
    worked,
    restore,
    open,
    valid,
    protect,
    notice,
    pay,
    attendance,
  }
})()
