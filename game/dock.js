;(() => {
  'use strict'
  const { blocks, cage: shape, plan: cargoPlan } = require('./cargo-space.js')
  const { canRearrange, relocate, handlingMinutes } = require('../src/handling.ts')
  const { reject } = require('../src/rejection.ts')

  const tags = ['一卸', '二卸', '三卸']
  const marks = ['左', '中', '右']
  const guard = (ok, reason = '这趟货和台账对不上。') => {
    if (!ok) reject(reason)
  }
  const list = (n, fn) => Array.from({ length: n }, (_, i) => fn(i))
  const nat = (n) => Number.isSafeInteger(n) && n >= 0
  const kinds = [
    '轴承',
    '冰鲜',
    '行李',
    '橱柜',
    '行李',
    '展板',
    '焊材',
    '床垫',
    '杂志',
    '空箱',
    '行李',
    '样机',
    '行包',
    '面粉',
    '旧衣',
    '票据',
    '座套',
    '工装',
    '胶条',
    '藤椅',
    '教材',
    '苹果',
    '温箱',
    '屏幕',
  ]
  const kits = {
    fish: ['冰筐', '冰盖', 'fish', '冰盖压着筐沿。蓝布会吸水，抬完摸摸底下。'],
    clean: ['床单', '枕套', 'linen', '上下各四包。洗净的和退回来的分开走。'],
    lock: ['铝箱', '封条', 'case', '核过箱号再贴封条。到站连笼交，别拆。'],
    move: ['家什', '护角', 'move', '一笼一块地。先扣好四个角，漆面怕刮。'],
    supply: ['补货箱', '周转筐', 'box', '批发库的大箱在下，小筐在上。按柜号交。'],
  }
  function kit(j) {
    if (j.type === 'icebox') return kits.fish
    if (j.type === 'move' && j.from === 3) return ['纸箱', '防雨套', 'cover', '纸箱一碰水就塌。雨套的口得朝下。']
    if (j.type === 'outer') {
      const name = kinds[j.from]
      const bag = [2, 4, 10, 12].includes(j.from)
      const soft = [7, 14, 16].includes(j.from)
      const sheet = [3, 5, 18, 19, 23].includes(j.from)
      const metal = [0, 6, 11, 15, 17].includes(j.from)
      if (bag) return [name, '小件袋', 'bag', '小包搁在上层，手柄都留在外头。']
      if (soft) return [name, '套布', 'linen', '每筐都要罩住。露个边，落地就蹭黑了。']
      if (sheet) return [name, '护角', 'move', '按号扣护角，立着的别放倒。']
      if (metal) return [name, '封条', 'case', '每箱都有对号的封条。收货台要验。']
      return [
        name,
        j.from === 13 ? '篷布' : '箱盖',
        j.from === 21 ? 'apple' : j.from === 13 ? 'cover' : 'box',
        '盖严了再上车，风口的雪往里灌。',
      ]
    }
    return kits[j.type] || kits.supply
  }
  function plan(s, gear = s) {
    const j = s.job
    guard(j && [2, 3].includes(j.count))
    const draw = WorldSeed.stream(s.seed, 'dock.tags', j.id, j.to)
    const start = 10 + draw(74)
    const rank = list(j.count, (i) => i)
    for (let i = rank.length - 1; i > 0; i--) {
      const k = draw(i + 1)
      ;[rank[k], rank[i]] = [rank[i], rank[k]]
    }
    const offset = (draw(j.count) + 1) % j.count
    const load = rank.map((n, i) => ({
      rank: n,
      tag: tags[n],
      number: start + i * 5 + draw(4),
      ring: draw(3),
      lid: (i + offset) % j.count,
    }))
    const deck = cargoPlan(gear.bed, gear.locker, j.count, Garage.model(s), s.retrofit?.rail)
    const wet = j.rig?.wet ?? false
    return { ...deck, load, kit: kit(j), wet, stain: draw(2) }
  }
  function blocked(p, i) {
    const r = p.boxes[i]
    return p.boxes.findIndex((b) => b && b.x >= r.x + r.w && blocks(r, b))
  }
  function inside({ length, width }, r) {
    return r.x >= 0 && r.y >= 0 && r.x + r.w <= length && r.y + r.h <= width
  }
  function fit(p, r) {
    const { bed, locker } = p.plan
    if (!inside(p.plan, r)) return '有一角还在车外。'
    const stops = (b) => blocks(r, b)
    if (stops(bed)) return '这边蹭着寝具了。'
    if (stops(p.plan.rack)) return '笼角撞在电源尾架上。'
    if (stops(locker)) return '这条线上有工具箱，推不过去。'
    const index = p.boxes.findIndex(stops)
    return index < 0 ? '' : p.plan.load[index].number + ' 号笼挡着。'
  }
  function positions(p, turn) {
    const spots = []
    for (let x = 0; x < p.plan.length; x++) {
      for (let y = 0; y < p.plan.width; y++) {
        const r = shape(x, y, turn)
        if (!fit(p, r)) spots.push(r)
      }
    }
    return spots
  }
  function tension(p, i) {
    const r = p.boxes[i]
    const { number, ring } = p.plan.load[i]
    return (number + r.x + r.y + r.w + ring) % 3
  }
  const slack = (p, i) => p.bands[i] !== p.plan.load[i].ring || (p.ratchet && p.teeth[i] !== tension(p, i))
  function snag(p) {
    let at = -1
    p.boxes.forEach((r, i) => {
      if (r && slack(p, i) && (at < 0 || r.x + r.w > p.boxes[at].x + p.boxes[at].w)) at = i
    })
    return at
  }
  function stage(p) {
    if (p.done) return 'done'
    if (p.jam >= 0) return 'jam'
    if (p.shut) return 'close'
    if (!p.open) return 'gate'
    const finish = p.ratchet ? 'shut' : 'close'
    if (p.drop) return p.landed < p.boxes.length ? 'land' : p.damp ? 'scrape' : p.mat ? 'roll' : finish
    if (!p.mat) return 'mat'
    if (p.tops.includes(false)) return 'stack'
    if (p.boxes.includes(null)) return 'push'
    return p.bands.includes(-1) || (p.ratchet && p.teeth.includes(-1)) ? 'tie' : finish
  }
  function change(p, action, value, delay) {
    const step = stage(p)
    const { load } = p.plan
    const count = load.length
    guard(typeof value === 'string' && value.length <= 12)
    if (action === 'move') {
      guard(canRearrange(p, step), '这会儿腾不出手。')
      guard(nat(delay) && (delay === 0 || Stories.drawer.some((story) => story[2] === delay)))
      const gear = relocate(p.gear, value)
      const deck = cargoPlan(gear.bed, gear.locker, count, p.vehicle, p.rail)
      Object.assign(p.plan, deck)
      p.gear = gear
      const moved =
        value === 'bed' ? W.beds[gear.bed] : '工具箱搬到了' + (gear.locker === 'front' ? '车头' : '尾门')
      return [handlingMinutes(delay), moved + '。']
    }
    if (action === 'open') {
      guard(!value && step === 'gate', step === 'jam' ? '有东西抵住了锁舌。' : '门已经掀到头了。')
      p.open = true
      return [p.drop ? 4 * count - 6 : 2, '尾门撑住了。两根气撑里有一根慢半拍。']
    }
    if (action === 'wipe' || action === 'scrape') {
      const peel = action === 'scrape'
      guard(p.damp && step === (peel ? 'scrape' : 'mat'), '垫布下面没有积水。')
      guard(value === String(p.plan.stain), '刮板上没沾到水。')
      p.damp = false
      return peel ? [4, '撬开贴住的布角，把底下的水刮出车厢。'] : [1, '刮水板推到车外，鞋跟踩上去不打滑了。']
    }
    if (action === 'mat') {
      guard(!value && step === 'mat', '先腾出整块地板。')
      p.mat = true
      return [
        p.plan.wet ? 2 : 3,
        p.damp ? '垫布盖过了水印，鞋底下吱地响了一声。' : '防潮垫布拉平了。两边的钢轨都露在外面。',
      ]
    }
    if (action === 'roll') {
      guard(!value && step === 'roll', '还有货压着垫布。')
      p.mat = false
      return [3, '把布角从锁眼旁抽了出来，卷回门边。']
    }
    if (action === 'shut') {
      guard(!value && step === 'shut', p.drop ? '货还没有交清。' : '还有货没固定好。')
      p.open = false
      p.shut = true
      return [p.drop ? 2 : 1, '尾门抵住门框，锁舌还露着红漆。']
    }
    if (action === 'reopen') {
      guard(!value && p.shut && !p.drop, '这趟货已经卸完。')
      p.open = true
      p.shut = false
      return [2, '尾门重新架起来了，蹲下还能摸到织带。']
    }
    if (action === 'close') {
      guard(!value && step === 'close', p.drop ? '货还没有交清。' : '还有货没固定好。')
      p.done = true
      return [
        p.ratchet ? 1 : p.drop ? 3 : 2,
        p.drop ? '锁舌落好了。收货人伸手递过回单。' : '门闩落下，运单夹进遮阳板。',
      ]
    }
    guard(/^[0-2](?:\.(?:0|[1-9]\d?)){0,3}$/.test(value))
    const [i, x, y, turn] = value.split('.').map(Number)
    const box = load[i]
    guard(box)
    const name = box.number + ' 号'
    if (action === 'stack') {
      guard(step === 'stack' && x < count && y === undefined && !p.tops[i], '这笼已经齐了。')
      guard(load[x].lid === i, '上件的号码和笼签不同，拿错了。')
      p.tops[i] = true
      return [3, name + '的' + p.plan.kit[1] + '就位。']
    }
    if (action === 'push') {
      guard(step === 'push' && !p.boxes[i] && turn <= 1, '还没腾出位置。')
      const r = shape(x, y, turn)
      guard(inside(p.plan, r), '有一角还在车外。')
      const why = fit(p, r)
      if (why) return [2, why + '货笼又退回了台边。']
      p.boxes[i] = r
      return [4, name + '推入货厢，' + (turn ? '横' : '纵') + '向落脚。']
    }
    if (action === 'tie') {
      guard(
        p.open &&
          !p.drop &&
          ['tie', 'shut', 'close'].includes(step) &&
          x <= 2 &&
          y === undefined &&
          p.bands[i] !== x,
        '这道带子现在挂不上。'
      )
      p.bands[i] = x
      if (p.ratchet) {
        p.teeth[i] = -1
        return [1, name + (x === box.ring ? '的挂钩进了白漆环。压下棘轮。' : '的织带绕偏了，挂钩没对上白漆。')]
      }
      return [2, name + (x === box.ring ? '的白线压住了刻口，带子绷紧了。' : '的织带还有余量，空出了一截白线。')]
    }
    if (action === 'cinch') {
      guard(
        p.ratchet &&
          p.open &&
          !p.drop &&
          ['tie', 'shut', 'close'].includes(step) &&
          p.bands[i] >= 0 &&
          x <= 2 &&
          y === undefined,
        '先把挂钩拉到环上。'
      )
      guard(x !== p.teeth[i], '棘爪就在这道齿上。')
      guard(x <= tension(p, i), '箱沿已经压弯。往回松一齿。')
      p.teeth[i] = x
      return [1, name + (slack(p, i) ? '的织带还有余量，手指能伸进去。' : '棘爪咬住，织带平平地贴在箱面上。')]
    }
    guard(x === undefined)
    if (action === 'nudge') {
      guard(step === 'jam' && p.jam === i, '先看清锁边的号码。')
      p.jam = -1
      return [5, '抵住' + name + '滑出来的箱角，腾出锁舌。']
    }
    if (action === 'pull') {
      guard(!p.drop && p.boxes[i], '推车上已经有这笼了。')
      guard(p.bands[i] === -1, '先松开这道织带。')
    } else if (action === 'free') {
      guard(p.open && p.boxes[i] && p.bands[i] !== -1 && !p.done, '这道带子已经收了。')
      p.bands[i] = p.teeth[i] = -1
      return [2, name + '的棘轮松了。带头卷回车帮。']
    } else {
      guard(step === 'land' && ['park', 'land'].includes(action), '这会儿还不能交货。')
      guard(p.bands[i] === -1, '织带还绷着，先扳开棘轮。')
      guard(box.rank >= p.landed, '这笼已经交了。')
      if (action === 'park') guard(p.boxes[i], '已经在黄线里了。')
    }
    if (p.boxes[i]) {
      const front = blocked(p, i)
      guard(front < 0, (load[front]?.number || '') + ' 号挡在外边。')
    }
    if (action === 'land') {
      const due = load.find((b) => b.rank === p.landed)
      guard(box === due, '收货人正等 ' + due.number + ' 号。别的先放黄线里。')
      p.landed++
      p.boxes[i] = null
      return [6, name + '交到收货台，' + (p.landed === count ? '最后一笼了。' : '换下一张签。')]
    }
    p.boxes[i] = null
    return [4, name + (p.drop ? '拉到黄线内暂放。' : '拉回推车。')]
  }
  function play(p, steps) {
    guard(Array.isArray(steps) && steps.length <= W.end / 60)
    for (const row of steps) {
      guard(Array.isArray(row) && row.length === (row[0] === 'move' ? 3 : 2) && !p.done)
      const [span, reply] = change(p, ...row)
      p.spent += span
      p.reply = reply
    }
    return p
  }
  function fresh(s) {
    const { bed, locker } = s.job.rig || s
    const gear = { bed, locker }
    const cfg = plan(s, gear)
    const n = cfg.load.length
    return {
      gear,
      vehicle: Garage.model(s),
      rail: s.retrofit?.rail,
      plan: cfg,
      boxes: Array(n).fill(null),
      tops: Array(n).fill(false),
      bands: Array(n).fill(-1),
      ratchet: !!s.job.rig,
      teeth: Array(n).fill(-1),
      damp: cfg.wet,
      landed: 0,
      jam: -1,
      open: false,
      shut: false,
      mat: false,
      done: false,
      drop: false,
      spent: 0,
      reply: '',
    }
  }
  function manifest(s) {
    const p = fresh(s)
    if (s.job.stow !== undefined && s.job.stow !== 'sealed') {
      play(p, s.job.stow)
      guard(p.done && nat(s.job.loadSpent) && p.spent <= s.job.loadSpent)
      if (p.ratchet) guard(s.job.loadSpent === s.job.rig.budget + p.spent - handling(s.job.count))
    } else {
      guard(!p.ratchet && p.plan.fits)
      p.plan.cages.forEach((r, i) => {
        const index = p.plan.load.findIndex((b) => b.rank === p.boxes.length - 1 - i)
        p.boxes[index] = r
        p.bands[index] = p.plan.load[index].ring
        p.tops[index] = true
      })
    }
    guard(p.plan.fits && matchesGear(s, p))
    return p
  }
  function matchesGear(s, p) {
    return p.gear.bed === s.bed && p.gear.locker === s.locker
  }
  function board(s) {
    const q = s.dockShift
    const drop = q.trip > 0
    const p = drop ? manifest(s) : fresh(s)
    if (drop) {
      p.drop = true
      p.jam = snag(p)
      p.open = p.done = p.shut = false
      p.mat = true
      p.spent = 0
      p.reply = ''
    }
    play(p, q.steps)
    guard(matchesGear(s, p))
    return p
  }
  function dispatch(s) {
    const j = s.job
    if (!j.count || j.from === j.to) return
    guard(s.loaded && !s.bench && !s.dockShift && s.loc === j.from && j.route, '运单上找不到出车联。')
    if (j.stow === undefined) {
      guard(j.rig === undefined)
      j.stow = 'sealed'
    }
    manifest(s)
  }
  function stamp(s, initial = s) {
    const j = s.job
    const w = W.weather(s, j.attendance.start, j.from)
    return {
      id: j.id,
      count: j.count,
      plate: Motorpool.current(s) || Garage.model(s),
      bed: initial.bed,
      locker: initial.locker,
      ...(s.retrofit?.rail === 'tail' ? { rack: true } : {}),
      wet: !s.liner && (w.storm || w.precip > 0 || w.sky === '小雪'),
      to: j.to,
      cost: j.cost,
      gross: j.gross,
      duration: j.duration,
      liner: !!s.liner,
      km: j.route?.km ?? 0,
      min: j.route?.min ?? 0,
      fee: j.route?.fee ?? 0,
    }
  }
  function valid(s) {
    const q = s.dockShift
    if (s.mode !== 'end' && s.job?.bay !== q?.trip) return false
    const j = s.job
    if (s.loaded && j?.count && j.from !== j.to && !j.route) return false
    if (q === undefined && j?.stow === undefined && j?.rig === undefined) return true
    try {
      if (j?.rig !== undefined) {
        const { rig, attendance } = j
        guard(
          rig &&
            !!rig.rack === (s.retrofit?.rail === 'tail') &&
            nat(rig.budget) &&
            rig.budget >= handling(j.count) &&
            s.loaded &&
            attendance
        )
        guard((j.from === j.to || j.route) && Object.entries(stamp(s, rig)).every(([k, v]) => v === rig[k]))
        if (q?.trip === 0)
          guard(q.work === attendance.work + rig.budget - handling(j.count) && j.loadSpent === rig.budget)
        else if (s.mode !== 'end') {
          guard(
            j.stow !== undefined &&
              (q?.work ?? s.workMinutes) >= attendance.work + j.loadSpent + (q ? q.trip - 12 * j.count : 0)
          )
          if (q) guard(q.trip >= j.duration + rig.min - (j.pumpTicket ? j.route.energy.delay : 0))
        } else if (!q && j.stow === undefined) return true
      }
      guard(s.loaded && s.job && s.job.from === s.loc && !s.journey && !s.shift && !s.vendor?.shift)
      if (q === undefined) return !!manifest(s)
      guard(
        q &&
          s.mode === 'city' &&
          !s.bench &&
          !s.cooking &&
          !s.inside &&
          q.id === s.job.id &&
          nat(q.trip) &&
          q.trip < 1440 * 100
      )
      guard(q.trip >= 12 * s.job.count || (!q.trip && s.job.stow === undefined))
      const p = board(s)
      return (
        !p.done &&
        nat(q.start) &&
        nat(q.work) &&
        q.work + p.spent === s.workMinutes &&
        q.start + p.spent * 60 <= s.t
      )
    } catch {
      return false
    }
  }
  function start(s, trip = 0) {
    if (!trip) s.job.rig = { ...stamp(s), budget: s.job.loadSpent }
    s.job.bay = trip
    s.dockShift = { id: s.job.id, trip, start: s.t, work: s.workMinutes, steps: [] }
    guard(valid(s))
  }
  const handling = (count) => 7 + 9 * count
  function act(s, key, value = '', api) {
    const q = s.dockShift
    guard(typeof key === 'string' && typeof value === 'string' && q && valid(s), '没有待交接的货。')
    if (key === 'quit') {
      guard(!value)
      if (q.trip) {
        const spill = api.arriveTrip(s)
        api.note(s, '卸货台交班', '车留在' + W.zones[s.loc][0] + '的收货台边。' + spill)
      }
      delete s.dockShift
      return Bench.retire(s, api.note)
    }
    const p = board(s)
    if (key === 'water') {
      guard(!value)
      if (p.drop) s.workZone = s.job.to
      try {
        return Exposure.act(s, 'care', 'water', null, api)
      } finally {
        delete s.workZone
      }
    }
    const step = key === 'move' ? [key, value, W.delay(s, 'move')] : [key, value]
    const [span, reply] = change(p, ...step)
    q.steps.push(step)
    if (key === 'move') Object.assign(s, p.gear)
    s.labor = 'outside'
    if (p.drop) s.workZone = s.job.to
    if (['push', 'pull', 'park', 'land'].includes(key)) Physiology.lift(s, 1)
    const until = s.t + span * 60
    api.timed(s, 'workMinutes', span)
    delete s.labor
    delete s.workZone
    if (s.failure || s.t < until) return
    api.note(s, p.drop ? '卸货台' : '装货台', reply)
    if (!p.done) return
    delete s.dockShift
    delete s.job.bay
    if (p.drop) {
      const extra = p.spent + span - 12 * s.job.count
      api.note(s, '卸车', s.job.count + ' 笼交清，露天忙了 ' + (p.spent + span) + ' 分钟。')
      api.sign(s, q.trip + extra)
    } else {
      s.job.stow = q.steps
      s.job.loadSpent += p.spent + span - handling(s.job.count)
      api.note(s, '装好 · ' + s.job.name, s.job.count + ' 笼，' + W.zones[s.job.to][0] + '收。')
    }
  }
  globalThis.Dock = Object.freeze({
    start,
    dispatch,
    slack,
    tension,
    handling,
    act,
    valid,
    stage,
    board,
    manifest,
    plan,
    marks,
    shape,
    fit,
    positions,
    blocked,
    snag,
  })
})()
