;(() => {
  'use strict'
  const A = DockArt
  const box = (name, html, attr = '') => '<div class="dk-' + name + '" ' + attr + '>' + html + '</div>'
  const group = (items, f) => items.map(f).join('')
  const pick = (selected) => 'aria-pressed="' + selected + '"'
  const coords = (r, q) =>
    'left:' +
    (100 * r.x) / q.length +
    '%;top:' +
    (100 * r.y) / q.width +
    '%;width:' +
    (100 * r.w) / q.length +
    '%;height:' +
    (100 * r.h) / q.width +
    '%'
  const desc = (b) => b.number + ' 号 · ' + b.tag
  const talks = [
    '前几天有个师傅把第一笼塞到最里面。交货多搬了两回，猫都替他叹气。',
    '带子的白线得压进刻口。拐弯一响，我就知道有人还得跟锁舌较劲。',
    '车头那边留个手掌宽，我的枕头就在那儿。你夜里找东西就懂了。',
    '到点只停收新单。手里这趟，交接台等你。',
    '我在这儿点了八年货。家里搬了三次，至今没找着第一把卷尺。',
  ]
  const cats = [
    '猫把尾巴从木箱边挪开了。',
    '它在找鱼筐。连托运仪器的车也得查。',
    '值班表上写着它的名字。黄师傅，常夜班。',
  ]
  let turn, chosen, lid, cursor, speech, chat, cat, motion, target, scene, entered, released
  function reset() {
    turn = 0
    chosen = lid = -1
    cursor = null
    speech = ''
    released = null
  }
  function enter() {
    reset()
    chat = cat = 0
    motion = target = ''
    entered = performance.now()
  }
  const face = (s, p, what) => {
    if (what === 'gate') return p.drop ? '收货人亮了第一张号签。' : '车轮抵住木楔了。门把往上提。'
    if (what === 'jam')
      return (
        (s.job.route?.bridge ? '一下桥' : '拐进货台') +
        '，厢里咚了一声。' +
        p.plan.load[p.jam].number +
        ' 号箱角滑到锁边了。'
      )
    if (what === 'mat')
      return s.liner ? '防水内衬已经固定。上面再铺一层防滑垫布。' : '从门边往车头拉，铺平防潮布。'
    if (what === 'roll')
      return p.plan.kit[2] === 'fish' && !s.liner
        ? '冰水渗进了垫布，布角比刚才沉。'
        : '地板空了，把垫布卷到门边。'
    if (what === 'close') {
      if (!p.drop) return '装齐了。关好尾门，带上运单。'
      const j = s.job
      const amount = Bench.pay(s, j.gross, j.cost).gross
      return (
        '已点清 ' +
        j.count +
        ' 笼。扣好尾门，签收 ¥' +
        amount +
        '，' +
        (j.delay ? j.delay + ' 天后到账。' : '现结。')
      )
    }
    return p.reply
  }
  function yard(s, p, what, act) {
    const drop = !!p?.drop
    const jam = what === 'jam' && p.plan.load[p.jam].number
    const spot = (key, title) =>
      act('dockview:' + key, '<span>' + title + '</span>', 'dk-spot dk-' + key, 'aria-label="' + title + '"')
    const gate = what === 'gate'
    const close = what === 'close'
    const key = jam ? 'nudge:' + p.jam : gate ? 'open' : 'close'
    const title = jam ? '← 推回箱角' : gate ? '↑ 掀开尾门' : '↓ 扣紧尾门'
    const attr = 'data-dk-swipe="' + (jam ? 'left' : gate ? 'up' : 'down') + '"'
    return box(
      'yard',
      A.yard(s, drop, close, jam, p) +
        spot('cat', '摸摸猫') +
        spot('clerk', '问师傅') +
        (jam || gate || close ? act('dock:' + key, title, 'dk-handle' + (jam ? ' dk-jam' : ''), attr) : '')
    )
  }
  function order(s, act) {
    const q = Dock.plan(s)
    const j = s.job
    const review = Admission.freight(s, j)
    const fare = W.road(s, j.from, j.to, true).fee
    const status = review.open ? '到车登记' : W.minute(s) < j.open * 60 ? '尚未开工' : '暂停领货'
    const cargo = group(q.load, (b) => '<span>' + desc(b) + '</span>')
    const facts = box(
      'bill',
      '<b>' +
        htmlText(j.name) +
        ' · ' +
        q.kit[0] +
        ' × ' +
        j.count +
        '</b>' +
        '<span>' +
        W.hm(j.open * 60) +
        ' – ' +
        W.hm(j.close * 60) +
        '　' +
        status +
        '</span>' +
        box('tags', cargo) +
        '<span>交到' +
        W.zones[j.to][0] +
        ' · 运费 ¥' +
        j.gross +
        ' · ' +
        (j.delay ? j.delay + ' 天后到账' : '现结') +
        '</span>' +
        '<span>货款 ¥' +
        j.cost +
        ' · 出车 ¥' +
        fare +
        ' · 装货约 ' +
        W.loadMin(s, j) +
        ' 分钟</span>'
    )
    const stamp = review.open ? '' : box('stopped', Admission.card(review))
    return (
      yard(s, null, 'order', act) +
      box('talk', speech || q.kit[3], 'aria-live="polite"') +
      facts +
      stamp +
      box(
        'actions',
        act('nav:cargo', '整理货厢') + act('load', '验厢领货', 'dk-main', review.open ? '' : 'disabled')
      )
    )
  }
  function assemble(p, act) {
    const { kit, load } = p.plan
    const top = group(load, (b, i) => {
      const j = b.lid
      const used = p.tops[j]
      return act(
        'dockview:lid:' + i,
        A.cargo(kit[2], j, true, load[j].number) + '<b>' + load[j].number + ' ' + kit[1] + '</b>',
        'dk-piece',
        (used ? 'disabled ' : '') + pick(lid === i) + ' data-dk-lid="' + i + '"'
      )
    })
    const base = group(load, (b, i) => {
      const complete = p.tops[i]
      return act(
        'dock:stack:' + i,
        A.cargo(kit[2], i, false, b.number) +
          '<b>' +
          b.number +
          ' ' +
          kit[0] +
          '</b><span>' +
          (complete ? '已配齐' : b.tag) +
          '</span>',
        'dk-piece' + (complete ? ' dk-paired' : ''),
        'data-dk-slot="' + i + '" ' + (complete ? 'disabled' : '')
      )
    })
    return (
      box('guide', '<b>对号配笼</b><span>' + kit[3] + '</span>') +
      box('shelf', top) +
      box('rail', '↓  把' + kit[1] + '放到同号的' + kit[0] + '上  ↓') +
      box('shelf dk-tray', base)
    )
  }
  function first(p) {
    if (p.drop) {
      const index = p.plan.load.findIndex((b) => b.rank === p.landed)
      if (index < 0 || !p.boxes[index] || Dock.blocked(p, index) < 0) return index
      return p.boxes.findIndex((b, i) => b && Dock.blocked(p, i) < 0)
    }
    if (p.boxes.includes(null)) return p.boxes.indexOf(null)
    return Math.max(0, p.bands.indexOf(-1))
  }
  function defaults(p, what) {
    if (what === 'stack' && lid < 0) lid = p.plan.load.findIndex((b) => !p.tops[b.lid])
    if (chosen < 0) chosen = first(p)
    if (!cursor && what === 'push') {
      const rear = p.plan.length - (turn ? 4 : 6)
      cursor = Dock.shape(rear, 0, turn)
    }
  }
  function bed(s, p, what, act) {
    const q = p.plan
    const deck =
      A.deck(s, p) + (['mat', 'roll'].includes(what) ? box('cloth', A.deck(s, { ...p, mat: !p.mat })) : '')
    const stack = group(p.boxes, (r, i) => {
      if (!r) return ''
      const b = q.load[i]
      const held = p.bands[i] !== -1
      const loose = held && p.bands[i] !== b.ring
      const art = A.crate(i, r, held ? !loose : null)
      const badge = '<span>' + b.number + '<small>' + (loose ? '带松' : held ? '已系' : b.tag) + '</small></span>'
      return act(
        'dockview:select:' + i,
        art + badge,
        'dk-box' + (loose ? ' dk-slack' : ''),
        'style="' +
          coords(r, q) +
          '" data-dk-box="' +
          i +
          '" ' +
          pick(chosen === i) +
          ' aria-label="' +
          desc(b) +
          (loose ? '，带松' : held ? '，已系' : '') +
          '"'
      )
    })
    let extra = ''
    if (what === 'push' && !p.boxes[chosen]) {
      const b = q.load[chosen]
      const fail = Dock.fit(p, cursor)
      extra = act(
        'dock:push',
        A.crate(chosen, cursor, null) +
          '<span><b>' +
          b.number +
          '</b><small>' +
          (fail ? '受阻' : '推入') +
          '</small></span>',
        'dk-ghost' + (fail ? ' dk-bad' : ''),
        'style="' + coords(cursor, q) + '" aria-label="推入 ' + b.number + ' 号"'
      )
    }
    if (['mat', 'roll'].includes(what))
      extra = act(
        'dock:' + what,
        '<span>' + (what === 'mat' ? '← 铺开' : '卷起 →') + '</span>',
        'dk-spool',
        'data-dk-swipe="' + (what === 'mat' ? 'left' : 'right') + '"'
      )
    const here = what === 'push' ? ' · 每格 20 cm' : ''
    const w = q.length * 12,
      h = q.width * 12
    const deckSize = coords({ x: 9, y: 12, w, h }, { length: w + 30, width: h + 24 })
    return box(
      'van',
      box(
        'sides',
        '<span>车头</span><span>' +
          q.length * 20 +
          ' × ' +
          q.width * 20 +
          ' cm' +
          here +
          '</span><span>尾门</span>'
      ) + box('shell', A.surround(q) + box('deck', deck + stack + extra, 'style="' + deckSize + '"'))
    )
  }
  function handcart(p, act) {
    const q = p.plan
    const cards = group(q.load, (b, i) =>
      p.boxes[i]
        ? ''
        : act(
            'dockview:select:' + i,
            A.cargo(q.kit[2], i, false, b.number) + '<b>' + b.number + ' ' + b.tag + '</b>',
            'dk-fork',
            pick(i === chosen) + ' data-dk-fork="' + i + '"'
          )
    )
    return box('shelf dk-carts', cards)
  }
  function loading(p, act) {
    const q = p.plan
    const b = q.load[chosen]
    if (p.boxes[chosen])
      return box(
        'actions',
        act('dockview:back', '看推车') + act('dock:pull:' + chosen, '把 ' + b.number + ' 号拉回 · 4 分')
      )
    const issue = Dock.fit(p, cursor)
    return (
      box('guide', '<b>先卸的靠尾门</b><span>推车拖进货厢，或点好位置再推。</span>') +
      handcart(p, act) +
      box(
        'actions',
        act('dockview:rotate', '转向 ↻') +
          act('dockview:anchor', '换个落点') +
          act('dock:push', '推入 ' + b.number + ' 号', 'dk-main dk-place')
      ) +
      box(
        'measure',
        issue || '距车头 ' + cursor.x * 20 + ' cm　距上沿 ' + cursor.y * 20 + ' cm',
        'aria-live="polite"'
      )
    )
  }
  function tying(p, act) {
    const b = p.plan.load[chosen]
    const band = p.bands[chosen]
    const slack = band >= 0 && band !== b.ring
    const anchors = group(Dock.marks, (v, i) =>
      act(
        'dock:tie:' + chosen + '.' + i,
        '<i></i>' + v + '环',
        'dk-ring',
        'data-dk-ring="' + i + '" ' + (band === i ? 'disabled' : '') + pick(band === i)
      )
    )
    const belt = act('dockview:belt', '<b>' + b.number + ' 号</b>　↑ 拉带钩', 'dk-hook', 'data-dk-hook="1"')
    const other =
      band >= 0 ? act('dock:free:' + chosen, '松开 ' + b.number + ' 号') : act('dock:pull:' + chosen, '拉回推车')
    return box(
      'rope',
      box(
        'guide',
        '<b>' +
          b.number +
          ' 号 · ' +
          (band === -1 ? '待系' : slack ? '带松' : '已拉紧') +
          '</b><span>沿白线挂环，带钩压住刻口。</span>'
      ) +
        box(
          'pulley',
          box('eyes', anchors) + A.ratchet(b.ring) + belt,
          'aria-label="白线通往' + Dock.marks[b.ring] + '环"'
        ) +
        box('actions', other + (Dock.stage(p) === 'close' ? act('dockview:gate', '看尾门', 'dk-main') : ''))
    )
  }
  function unloading(p, act) {
    const q = p.plan
    const b = q.load[chosen]
    const due = q.load.find((o) => o.rank === p.landed)
    const blocked = p.boxes[chosen] ? Dock.blocked(p, chosen) : -1
    const held = p.bands[chosen] !== -1
    const now = desc(b)
    const release = held
      ? act('dock:free:' + chosen, '扳开 ' + b.number + ' 号棘轮', 'dk-main', 'data-dk-swipe="down"')
      : ''
    const parked = group(q.load, (o, i) =>
      o.rank < p.landed || p.boxes[i]
        ? ''
        : act(
            'dockview:select:' + i,
            A.cargo(q.kit[2], i, false, o.number) + '<b>' + o.number + ' 号</b>',
            'dk-fork',
            pick(i === chosen) + ' data-dk-box="' + i + '"'
          )
    )
    const pads = box(
      'pads',
      act('dock:park', '<b>黄线暂放</b><small>先挪挡路的</small>', 'dk-park', 'data-dk-pad="park"') +
        act(
          'dock:land',
          '<b>收 ' + due.number + ' 号</b><small>交货台 · ' + due.tag + '</small>',
          'dk-land',
          'data-dk-pad="land"'
        )
    )
    return (
      box(
        'guide',
        '<b>' +
          now +
          '</b><span>' +
          (blocked < 0 ? '松带后整笼拉到台上。' : q.load[blocked].number + ' 号挡着去路。') +
          '</span>'
      ) +
      release +
      pads +
      (parked ? box('shelf dk-carts', parked) : '')
    )
  }
  function station(s, p, what, act) {
    const { load } = p.plan
    if (['gate', 'jam'].includes(what) || (what === 'close' && (!released || p.drop))) {
      const gap = !p.drop && what === 'close'
      const slip = gap ? Dock.snag(p) : -1
      const text = slip < 0 ? face(s, p, what) : load[slip].number + ' 号的织带还有余量。要再看一眼吗？'
      const check = gap ? box('actions', act('dockview:adjust', '回去查织带')) : ''
      return yard(s, p, what, act) + box('talk', text, 'aria-live="polite"') + check
    }
    if (what === 'stack') return assemble(p, act)
    const floor = bed(s, p, what, act)
    const rack =
      what === 'push'
        ? loading(p, act)
        : what === 'land'
          ? unloading(p, act)
          : ['mat', 'roll'].includes(what)
            ? box(
                'guide',
                '<b>' +
                  (what === 'mat' ? '铺防潮垫布' : '收防潮垫布') +
                  '</b><span>' +
                  face(s, p, what) +
                  '</span>'
              )
            : tying(p, act)
    return box('station', floor + box('tools', rack))
  }
  function view(s, ui) {
    const { act } = ui
    const j = s.job
    if (!j?.count || s.loc !== j.from || (s.loaded && !s.dockShift))
      return ['交接台', ui.note('这里按运单进场。') + ui.row('nav:area:' + s.loc, '回到街上')]
    const p = s.dockShift ? Dock.board(s) : null
    const what = p ? Dock.stage(p) : 'order'
    scene = { p, what }
    if (p) defaults(p, what)
    const zone = p?.drop ? j.to : j.from
    const weather = W.weather(s, s.t, zone)
    const header = box(
      'sign',
      '<time>' +
        W.clock(s.t) +
        '</time><span>' +
        W.zones[zone][0] +
        '</span><span>' +
        weather.sky +
        '　' +
        weather.temp +
        '°C</span>'
    )
    const list = p
      ? box(
          'ticket',
          '<b>' +
            htmlText(j.name) +
            '</b>' +
            group(
              [...p.plan.load].sort((a, b) => a.rank - b.rank),
              (b) =>
                '<span' + (b.rank < p.landed ? ' class="dk-over"' : '') + '>' + b.tag + ' ' + b.number + '</span>'
            )
        )
      : ''
    const body = p ? station(s, p, what, act) : order(s, act)
    const water = Exposure.choices(s).find((v) => v[0] === 'water')
    const status = p ? box('feedback', speech || p.reply || Bench.notice(s), 'role="status"') : ''
    const footer = p
      ? box(
          'footer',
          act('dock:water', '接水 · ' + water[2] + ' 分') +
            act('dockview:chat', '问师傅') +
            act('dock:quit', '提前交班')
        )
      : ''
    return [p?.drop ? '卸货台' : '装货台', box('room dk-' + what, header + list + body + status + footer)]
  }
  function select(s, key, v) {
    const p = scene.p
    speech = ''
    motion = key
    if (key === 'lid') lid = +v
    if (key === 'select') {
      chosen = +v
      cursor = null
    }
    if (key === 'back') chosen = -1
    if (key === 'rotate') {
      turn = 1 - turn
      cursor = null
    }
    if (key === 'anchor') {
      const spots = Dock.positions(p, turn)
      if (!spots.length) speech = '这边转不开。试着转向，或把前面的笼子拉回来。'
      else {
        const n = spots.findIndex((r) => r.x === cursor.x && r.y === cursor.y)
        cursor = spots[(n + 1) % spots.length]
      }
    }
    if (key === 'belt') {
      const b = p.plan.load[chosen]
      speech = b.number + ' 号的白漆对着' + Dock.marks[b.ring] + '环，旁边两处磨黑了。'
    }
    if (key === 'chat' || key === 'clerk') speech = talks[chat++ % talks.length]
    if (key === 'cat') speech = cats[cat++ % cats.length]
    if (key === 'adjust') {
      released = true
      chosen = Dock.snag(p)
    }
    if (key === 'gate') released = null
  }
  function value(s, key, v) {
    if (key === 'push') return [chosen, cursor.x, cursor.y, turn].join('.')
    if (key === 'stack') return v + '.' + lid
    if (key === 'park' || key === 'land') return String(chosen)
    return v
  }
  function confirm(s, key) {
    if (key !== 'quit') return null
    const j = s.job
    return [
      '把货交给替班人？',
      htmlText(j.name) +
        '不再结算。已垫货款 ¥' +
        j.cost +
        ' 和出车费 ¥' +
        (j.route?.fee || 0) +
        ' 不退。' +
        (s.dockShift?.trip ? '车停在' + htmlText(W.zones[j.to][0]) + '。' : ''),
      '交班离场',
    ]
  }
  function after(old, s, args, events) {
    const [cmd, key, v] = args
    if (cmd !== 'dock' && cmd !== 'load') return
    reset()
    motion = cmd === 'load' ? 'load' : key
    target = v?.split('.')[0]
    if (!s.dockShift) return
    if (key === 'free' || (key === 'tie' && Dock.board(s).plan.load[+target].ring !== +v.split('.')[1])) {
      chosen = +target
      released = true
    }
    if (key === 'water') speech = events.at(-1)?.text || ''
  }
  function gestures(room, p, what) {
    const find = (selector) => room.querySelector(selector)
    const deck = find('.dk-deck')
    const ghost = find('.dk-ghost')
    const clue = find('.dk-measure')
    function aim(x, y) {
      const q = p.plan
      const r = Dock.shape(0, 0, turn)
      cursor = Dock.shape(Math.max(0, Math.min(q.length - r.w, x)), Math.max(0, Math.min(q.width - r.h, y)), turn)
      const issue = Dock.fit(p, cursor)
      ghost.style.cssText = coords(cursor, q)
      ghost.classList.toggle('dk-bad', !!issue)
      ghost.querySelector('small').textContent = issue ? '受阻' : '推入'
      clue.textContent = issue || '距车头 ' + cursor.x * 20 + ' cm　距上沿 ' + cursor.y * 20 + ' cm'
    }
    function place(e) {
      const r = deck.getBoundingClientRect()
      const x = (e.clientX - r.left) / r.width,
        y = (e.clientY - r.top) / r.height
      if (x < 0 || x > 1 || y < 0 || y > 1) return false
      aim(Math.round(x * p.plan.length - cursor.w / 2), Math.round(y * p.plan.width - cursor.h / 2))
      return true
    }
    room.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return
      if (ghost && e.key === 'Home' && e.target === ghost) {
        e.preventDefault()
        aim(0, 0)
        return
      }
      if (ghost && e.key.toLowerCase() === 'r') {
        e.preventDefault()
        find('[data-go="dockview:rotate"]').click()
        return
      }
      const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[e.key]
      if (!dir) return
      if (ghost && e.target === ghost) {
        aim(cursor.x + dir[0], cursor.y + dir[1])
        e.preventDefault()
        return
      }
      const group = e.target.closest('.dk-shelf, .dk-eyes,.dk-pads')
      if (group) {
        const options = [...group.querySelectorAll('button:enabled')]
        options[options.indexOf(e.target) + dir[0] + dir[1]]?.focus()
        e.preventDefault()
      }
    })
    let drag,
      suppress = false
    const hover = (el) => {
      if (el === drag.over) return
      drag.over?.classList.remove('dk-hover')
      drag.over = el
      el?.classList.add('dk-hover')
    }
    function clear() {
      if (!drag) return
      hover(null)
      drag.clone?.remove()
      drag.strap?.remove()
      find('.dk-cloth')?.style.removeProperty('clip-path')
      find('.dk-jammed')?.style.removeProperty('transform')
      if (drag.kind === 'fork' && ghost) {
        ghost.classList.remove('dk-preview')
        ghost.querySelector('svg').outerHTML = A.crate(chosen, cursor, null)
        ghost.querySelector('b').textContent = p.plan.load[chosen].number
      }
      drag.item.classList.remove('dk-held')
      drag.item.style.removeProperty('transform')
      const door = find('.dk-door')
      if (door) door.style.removeProperty('transform')
      drag = null
    }
    function move(e) {
      if (!drag || drag.id !== e.pointerId) return
      const dx = e.clientX - drag.x
      const dy = e.clientY - drag.y
      if (!drag.active && Math.hypot(dx, dy) < 6) return
      drag.active = true
      const { item, dir, kind, match } = drag
      if (dir) {
        const value = dir === 'left' ? -dx : dir === 'right' ? dx : dir === 'up' ? -dy : dy
        const cloth = find('.dk-cloth')
        const range = cloth ? deck.clientWidth - item.clientWidth : 60
        const d = Math.max(0, Math.min(value, range))
        if (cloth) {
          const cut = 100 - (100 * d) / range
          cloth.style.clipPath = dir === 'left' ? 'inset(0 0 0 ' + cut + '%)' : 'inset(0 ' + cut + '% 0 0)'
        }
        if (item.matches('.dk-jam') && find('.dk-jammed'))
          find('.dk-jammed').style.transform = 'translateX(' + -d / 3 + 'px)'
        item.style.transform =
          (item.matches('.dk-handle') ? 'translateX(-50%) ' : '') +
          (dir === 'up' || dir === 'down'
            ? 'translateY(' + (dir === 'up' ? -d : d) + 'px)'
            : 'translateX(' + (dir === 'left' ? -d : d) + 'px)')
        if (dir === 'up' && find('.dk-door'))
          find('.dk-door').style.transform = 'scaleY(' + Math.max(0.16, 1 - d / 72) + ')'
        drag.pulled = value > 22
      } else if (kind === 'position') {
        drag.onDeck = place(e)
      } else {
        if (kind === 'hook') {
          const frame = find('.dk-pulley')
          const r = frame.getBoundingClientRect()
          if (!drag.strap) {
            drag.strap = document.createElement('i')
            drag.strap.className = 'dk-webbing'
            frame.append(drag.strap)
          }
          const x = e.clientX - r.x - r.width / 2,
            y = e.clientY - r.bottom + item.clientHeight
          drag.strap.style.cssText =
            'left:50%;top:' +
            (r.height - item.clientHeight - 4) +
            'px;width:' +
            Math.hypot(x, y) +
            'px;transform:rotate(' +
            Math.atan2(y, x) +
            'rad)'
        }
        if (kind === 'fork' && ghost) {
          const id = +item.dataset.dkFork
          if (!drag.clone) {
            ghost.querySelector('svg').outerHTML = A.crate(id, cursor, null)
            ghost.querySelector('b').textContent = p.plan.load[id].number
          }
          drag.onDeck = place(e)
          ghost.classList.toggle('dk-preview', drag.onDeck)
        }
        if (!drag.clone) {
          const clone = item.cloneNode(true)
          clone.removeAttribute('data-go')
          clone.setAttribute('aria-hidden', 'true')
          clone.tabIndex = -1
          clone.classList.add('dk-drag')
          const r = item.getBoundingClientRect()
          clone.style.cssText = 'width:' + r.width + 'px;height:' + r.height + 'px'
          item.classList.add('dk-held')
          room.append(clone)
          drag.clone = clone
        }
        drag.clone.style.left = e.clientX + 'px'
        drag.clone.style.top = e.clientY + 'px'
        const dest = document.elementFromPoint(e.clientX, e.clientY)?.closest(match)
        hover(room.contains(dest) ? dest : null)
        if (kind === 'fork') drag.clone.hidden = drag.onDeck
      }
    }
    room.addEventListener('pointerdown', (e) => {
      if (!e.isPrimary || e.button !== 0 || drag) return
      suppress = false
      let item = e.target.closest('button')
      let kind, match
      const dir = item?.dataset.dkSwipe
      if (dir) kind = 'swipe'
      else if (item?.hasAttribute('data-dk-lid')) {
        kind = 'lid'
        match = '[data-dk-slot]'
      } else if (item?.hasAttribute('data-dk-hook')) {
        kind = 'hook'
        match = '[data-dk-ring]'
      } else if (item?.hasAttribute('data-dk-box') && what === 'land') {
        kind = 'box'
        match = '[data-dk-pad]'
      } else if (item?.hasAttribute('data-dk-fork') && ghost) {
        kind = 'fork'
        match = '.dk-deck'
      } else if (ghost && deck.contains(e.target) && (!item || item === ghost)) {
        kind = 'position'
        if (!item) {
          item = deck
          place(e)
        }
      } else return
      if (item.disabled) return
      drag = { item, dir, kind, match, id: e.pointerId, x: e.clientX, y: e.clientY }
      item.setPointerCapture(e.pointerId)
    })
    room.addEventListener('pointermove', move)
    room.addEventListener(
      'click',
      (e) => {
        if (!suppress || !e.isTrusted) return
        e.stopImmediatePropagation()
        e.preventDefault()
        suppress = false
      },
      true
    )
    room.addEventListener('pointerup', (e) => {
      if (!drag || drag.id !== e.pointerId) return
      move(e)
      const { item, kind, active, pulled, over, onDeck } = drag
      clear()
      if (!active) return
      suppress = true
      if (pulled) return item.click()
      if (onDeck) {
        if (kind === 'fork') chosen = +item.dataset.dkFork
        ghost.click()
      } else if (over && !over.disabled) {
        if (kind === 'lid') lid = +item.dataset.dkLid
        if (kind === 'box') chosen = +item.dataset.dkBox
        over.click()
      }
    })
    room.addEventListener('pointercancel', clear)
    room.addEventListener('lostpointercapture', clear)
  }
  function mount(same, still) {
    const room = document.querySelector('.dk-room')
    if (!room) return
    const { p, what } = scene
    const reduced = still || matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!reduced) {
      room.classList.add('dk-live')
      if (!same) room.classList.add('dk-enter')
      if (motion) room.classList.add('dk-do-' + motion)
      if (motion === 'push') room.querySelector('[data-dk-box="' + target + '"]')?.classList.add('dk-arrive')
      for (const anim of room.getAnimations({ subtree: true })) {
        if (anim.effect.getTiming().iterations === Infinity) anim.currentTime = performance.now() - entered
      }
    }
    gestures(room, p, what)
    if (['load', 'open', 'mat', 'nudge', 'roll', 'adjust', 'gate'].includes(motion))
      room.closest('.scroll').scrollTop = 0
    if (motion && p) {
      const goal =
        what === 'stack'
          ? '.dk-piece[aria-pressed=true]'
          : what === 'push'
            ? '.dk-ghost'
            : what === 'land'
              ? '.dk-main, .dk-land'
              : '.dk-ring:enabled, .dk-handle, .dk-spool'
      queueMicrotask(() => {
        if (
          room.isConnected &&
          !room.closest('[inert]') &&
          document.activeElement?.matches(':focus-visible') &&
          document.activeElement.closest('header')
        )
          room.querySelector(goal)?.focus({ preventScroll: true })
      })
    }
    motion = ''
  }
  globalThis.DockRoom = Object.freeze({ enter, view, select, value, confirm, after, mount })
})()
