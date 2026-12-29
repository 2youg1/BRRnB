;(() => {
  'use strict'
  const G = Galley
  const A = GalleyArt
  const { fish, mains, sides, guests, seasoning } = G
  const decks = [
    '两口锅，一根气管。别光顾着看左边，右边那条鱼也有话说。',
    '旁边那位穿白衣服的不是店员。它吃完从来不结账。',
    '那盏灯是从旧船上拆的。有人说顺着光走，就能吃上热饭。',
    '刚才有人问能不能打包海风。我说可以，袋子自己拿稳。',
  ]
  const gulls = [
    '“嘎。” 它把桌上的取餐号往自己脚底下拨了拨。',
    '它一动不动地盯着铁板。那双眼睛里有两条鱼。',
    '白帽子上写着“禁止投喂”。最后两个字被它啄掉了。',
  ]
  const pos = ['left', 'right']
  const keycap = (key) => '<kbd aria-hidden="true">' + key + '</kbd>'
  const hotkey = (key) => ' aria-keyshortcuts="' + key + '"'
  const currency = (cents) => '¥' + cents / 100
  const pressed = (on) => 'aria-pressed="' + on + '"'
  let page, jar, spice, chat, bird, motion, focus, last, served, opened, stamp
  let start,
    unspent = 0,
    interval,
    checkpoint,
    watch
  const clockKey = (s) =>
    s.galleyShift?.steps ? [s.seed, s.t, s.galleyShift.code, s.galleyShift.clock ?? 0].join('/') : null
  function freeze() {
    if (start != null) unspent += performance.now() - start
    start = null
  }
  function pause() {
    freeze()
    if (!watch || !checkpoint) return
    const left = Number(watch.dataset.left)
    const ms = Math.min(Math.round(unspent), left)
    if (ms && checkpoint(ms)) {
      watch.dataset.left = left - ms
      unspent = 0
    }
  }
  function cancel() {
    freeze()
    clearInterval(interval)
    watch = checkpoint = null
  }
  function tick() {
    if (!watch?.isConnected) return cancel()
    if (document.hidden || !document.hasFocus() || watch.closest('[inert]')) {
      pause()
      return
    }
    start ??= performance.now()
    const remaining = Math.max(0, Number(watch.dataset.left) - unspent - (performance.now() - start))
    const now = watch.querySelector('time')
    const label = remaining ? (Math.ceil(remaining / 100) / 10).toFixed(1) + ' 秒' : '已开船'
    if (now.textContent !== label) now.textContent = label
    watch.classList.toggle('gy-late', remaining < 9000)
    watch.style.setProperty('--gy-time', (remaining / Number(watch.dataset.total)) * 100 + '%')
    if (!remaining) {
      watch.querySelector('b').textContent = '错过赶船赏'
      const pay = watch.closest('.gy-view').querySelector('.gy-total')
      if (pay) pay.textContent = pay.dataset.late
      pause()
      clearInterval(interval)
    }
  }
  window.addEventListener('blur', pause)
  window.addEventListener('pagehide', pause)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause()
    else if (watch) tick()
  })
  window.addEventListener('focus', () => {
    if (watch) tick()
  })
  function value(s, a, b) {
    if (!s.galleyShift?.steps || a === 'quit') return b
    const ms = Math.round(unspent + (start == null ? 0 : performance.now() - start))
    return b + '~' + Math.min(ms, Number(watch.dataset.left))
  }
  function enter(s) {
    cancel()
    if (stamp !== clockKey(s)) unspent = 0
    stamp = clockKey(s)
    page = 'menu'
    jar = 'kelp'
    spice = 'plain'
    chat = bird = 0
    motion = focus = last = served = null
    opened = performance.now()
  }
  function reaction(stove, q) {
    const pan = stove.pans.findIndex((p) => p && G.burnt(p))
    const name = guests[q.guest][0]
    if (pan >= 0) return ['阿獭', (pan ? '右' : '左') + '边冒黑烟了！把气关上，我给你拿块新的。']
    if (stove.side && stove.side !== q.side)
      return [name, '小菜夹错了，那碟给白鸥留着吧。我要的是' + sides[q.side][0] + '。']
    if (G.ready(stove, q))
      return [name, G.oldest(stove) > q.warm ? '我这碗饭都没热气啦。' : '这桌齐啦！我挪挪杯子，搁这儿。']
    if (stove.pans.some((p) => p && G.cooked(p, q))) return ['阿獭', '铲子从底下走。贴着锅沿儿，别把脆皮留下。']
    if (stove.remade && !stove.pans.some(Boolean)) return ['阿獭', '刷干净了。分火阀在正中，两口锅都能用。']
    if (stove.pans.every(Boolean))
      return [name, ['一锅一个响儿，听着就饿。', '刚想催一嘴，师傅两只手全占上了。'][q.guest % 2]]
    if (stove.ms >= q.seconds * 1000) return [name, '船走了。慢慢煎，给我搭下一班吧。']
    return [name, guests[q.guest][1] + ' ' + q.request]
  }
  function caption(s, q, d, ui, stove) {
    const p = s.galleyShift
    const port = s.loc === 1
    const crew = !!p?.steps
    const owner = port ? '摊主 · 阿獭' : '掌勺师傅'
    const greeting = port
      ? G.hours(s).reason
        ? '铁板收了，汤面看窗口的牌子。'
        : decks[chat % decks.length]
      : G.kitchens[s.loc][1]
    const comment = {
      cook: '票夹在炉边了。原味还是添点料？',
      collect: '取餐号 ' + p?.bill?.slice(3) + '，' + d?.meal.name + '好啦！',
      eat: '把碗搁到小木盘上，筷子就在左手边。',
    }
    const [speaker, line] = crew ? reaction(stove, q) : [owner, d ? comment[p.phase] : greeting]
    const speech =
      '<div class="gy-talk"><b>' +
      (served?.name || speaker) +
      '</b><span role="status">' +
      (served?.text || line) +
      '</span>' +
      (!p ? ui.act('galleyview:chat', '搭个话') : '') +
      '</div>'
    const room = A.room(
      s,
      served?.eaten ? null : served?.dish || (d && p.phase === 'collect' ? d : null),
      served?.guest ?? q?.guest ?? s.loc % guests.length,
      p?.spice
    )
    const sign = port ? '双潮铁板' : G.shop(s)
    const extras = p
      ? ''
      : ui.act('galleyview:bird', '<span>瞧瞧白鸥</span>', 'gy-hot gy-peek', 'aria-label="瞧瞧白鸥"') +
        ui.act('galleyview:chat', '<span>搭个话</span>', 'gy-hot gy-ask', 'aria-label="和掌勺师傅搭个话"')
    return (
      '<div class="gy-scene">' +
      room +
      extras +
      '<div class="gy-curtain"><span>' +
      sign +
      '</span></div></div>' +
      speech
    )
  }
  function tabs(s, { act }, q) {
    const tab = (key, name) => act('galleyview:' + key, name, '', pressed(page === key))
    const bills = G.bills(s)
    const reason = G.issue(s)
    const total = bills.reduce((n, r) => n + r.amount, 0)
    return (
      '<div class="gy-tabs">' +
      tab('menu', '点餐') +
      tab('log', '手写单') +
      tab('tips', '灶边贴纸') +
      '<small>' +
      (!bills.length ? '双灶短工' : bills.length + ' 桌 · 工钱 ' + currency(total)) +
      '</small>' +
      (reason ? '' : act('galley:take', '接第' + (q.number + 1) + '桌 · ' + currency(q.wage), 'gy-prime')) +
      '</div>' +
      (reason ? '<div class="gy-notice">' + reason + '</div>' : '')
    )
  }
  function menu(s, { act }) {
    const port = s.loc === 1
    const local = G.site(s) >= 0
    const item = (code) => {
      const d = G.menu(s, code)
      const why = d.reason
      const time = d.min + ' 分钟' + (code === 'soup' ? (s.items.cup ? ' · 自带杯' : ' · 含餐盒') : '')
      const title = fish[d.key]?.[3] || d.meal.name
      return act(
        'galley:order:' + code,
        A.bowl(d, s.loc) +
          '<span><b>' +
          title +
          '</b><small>' +
          (why || time) +
          '</small></span><strong>¥' +
          d.fee +
          '</strong>',
        'gy-dish',
        why ? 'disabled' : ''
      )
    }
    const choices = Object.keys(sides)
      .map((k) =>
        act('galleyview:side:' + k, A.sideDish(k) + '<span>' + sides[k][0] + '</span>', '', pressed(jar === k))
      )
      .join('')
    const board = '<section class="gy-menu">' + item('soup') + (local ? item('local') : '') + '</section>'
    const times = Winter.kitchen(s)
    const note = times.limited
      ? '<small class="gy-notice">热食票 · ' + (times.reason || '本区今天可兑一份') + '</small>'
      : ''
    const rice = port
      ? '<div class="gy-line"><b>铁板饭配菜</b><div class="gy-jars">' +
        choices +
        '</div></div>' +
        '<section class="gy-menu gy-rice">' +
        mains.map((k) => item(k + '.' + jar)).join('') +
        '</section>'
      : ''
    return '<div class="gy-board">' + note + board + rice + '</div>'
  }
  const aim = (q) => '第一盘起锅后 ' + q.warm + ' 分钟内递盘，没换过料，另赏 ' + currency(q.bonus) + '。'
  function stub(s, r, i) {
    const q = G.ticket(s, i)
    const k = G.readReceipt(r, q)
    const heading = W.clock(r.at) + '　' + q.name + ' · ' + currency(r.amount)
    if (!k) return '<p>' + heading + '</p>'
    const time = k.ms === q.seconds * 1000 ? '船已开' : '用时 ' + (k.ms / 1000).toFixed(3) + ' 秒'
    const heat = k.remade ? '换过料' : '头盘搁了 ' + G.oldest(k) + ' 分钟'
    return (
      '<p>' +
      heading +
      '</p><small>' +
      guests[q.guest][0] +
      ' · ' +
      time +
      ' · ' +
      heat +
      '<br>工钱 ' +
      currency(q.wage) +
      '　连盘赏 ' +
      currency(G.bonus(k, q)) +
      '　赶船赏 ' +
      currency(G.rush(k, q)) +
      '</small>'
    )
  }
  function chalk(s, q) {
    if (page === 'log') {
      const bills = G.bills(s)
      const stamps = mains
        .map((k) => {
          const n = s.l.entries.filter(
            (e) => e.kind === 'wage' && e.id.startsWith('galley/') && e.label.includes(fish[k][0])
          ).length
          return (
            '<div class="gy-stamp' +
            (n ? ' gy-made' : '') +
            '">' +
            A.food(k, !!n) +
            fish[k][0] +
            '<small>' +
            (n ? '出过 ' + n + ' 盘' : '还没下锅') +
            '</small></div>'
          )
        })
        .join('')
      return (
        '<div class="gy-board gy-book"><strong>今日工钱</strong>' +
        (bills.map((r, i) => stub(s, r, i)).join('') || '<p>还没开张。</p>') +
        '<div class="gy-stamps">' +
        stamps +
        '</div></div>'
      )
    }
    return (
      '<div class="gy-board gy-book"><b>阿獭的分火阀</b><p>先下锅，按阀再煎一分钟。对开时每面走一格火，独旺走两格，另一口锅停火。</p>' +
      '<p>翻面、下料、夹小菜、起锅也各占一分钟。翻过去的新面贴锅，先起锅的那份就不再受热了。</p>' +
      '<p>刻线到了是金黄，再走一格出脆边，再多就焦。两面都到了才起锅。焦了先关气刷锅，另一口也停火。</p>' +
      '<p>把单子上的鱼拖进空锅。点锅翻面，熟了再点就起锅。往上抛也能翻，带着鱼往盘子上拖可以装盘。</p>' +
      '<p>左锅 Q 下料、A 翻、Z 起。右锅 E 下料、D 翻、C 起。Q 和 E 取单上第一份生料。W 刷左锅，R 刷右锅。</p>' +
      '<p>分火阀从左到右 1、2、3。小菜从左到右 7、8、9。按 F 递盘。</p>' +
      (q
        ? '<strong>下一桌 · ' +
          guests[q.guest][0] +
          '</strong><p>' +
          q.request +
          ' ' +
          aim(q) +
          '接单后秒表计时，' +
          q.seconds +
          ' 秒内递盘，再拿赶船赏 ' +
          currency(q.rush) +
          '。</p>'
        : '') +
      '</div>'
    )
  }
  function dining(s, d, { act }) {
    const p = s.galleyShift
    const step = p.phase
    const cooking = step === 'cook'
    const choice = cooking ? spice : p.spice
    const change = cooking
      ? '<div class="gy-jars">' +
        Object.entries(seasoning)
          .map(([k, name]) => act('galleyview:season:' + k, name, '', pressed(k === spice)))
          .join('') +
        '</div>'
      : ''
    const verb = d.key === 'soup' ? '煮面' : d.key === 'local' ? G.kitchens[s.loc][0] : '煎' + fish[d.key][0]
    const action = cooking ? 'cook' + (choice === 'plain' ? '' : ':' + choice) : step
    const title = cooking
      ? '递票 · ' + verb + ' · ' + d.cook + ' 分钟'
      : step === 'collect'
        ? '接过餐盘 · 1 分钟'
        : (d.key === 'soup' ? '挑面喝汤' : '拿筷子吃饭') + ' · ' + (d.min - d.wait - d.cook - 2) + ' 分钟'
    const picture = A.closeup(d, s.loc, step, choice)
    return (
      '<section class="gy-dining"><div class="gy-slip"><small>已付 ¥' +
      d.fee +
      '　取餐号 ' +
      p.bill.slice(3) +
      (d.wait ? ' · 排队 ' + d.wait + ' 分钟' : '') +
      '</small><b>' +
      d.meal.name +
      '</b>' +
      '<div class="gy-steps">' +
      ['cook', 'collect', 'eat']
        .map(
          (k, i) =>
            '<span class="' + (step === k ? 'gy-here' : '') + '">' + ['后厨', '取餐', '入座'][i] + '</span>'
        )
        .join('') +
      '</div>' +
      (cooking
        ? '<span>加料 · 免费</span>' + change
        : '<span>' +
          seasoning[choice] +
          ' · ' +
          (step === 'collect' ? '端稳，小心烫。' : '窗边的座位空着。') +
          '</span>') +
      act('galley:quit', '不吃了，不退款', 'gy-quit') +
      '</div>' +
      act('galley:' + action, picture + '<strong>' + title + '</strong>', 'gy-serve') +
      '</section>'
    )
  }
  function meter(p, i, q) {
    const t = G.target(p, i)
    const v = p.heat[i]
    const crisp = !i && q.crisp === p.key
    const key = i ? '反' : '正'
    const on = i === p.face
    const need = t + Number(crisp)
    const label = v < need ? '差' + (need - v) + '格' : v === t ? '金黄' : v === t + 1 ? '脆边' : '焦了'
    const cells = Array.from(
      { length: t + 1 },
      (_, n) =>
        '<i class="' +
        (v > n ? 'gy-hit ' : '') +
        (n === t ? 'gy-edge ' : '') +
        (n === need - 1 ? 'gy-mark' : '') +
        '"></i>'
    ).join('')
    return (
      '<div class="gy-meter' +
      (on ? ' gy-down' : '') +
      '"><span>' +
      (on ? '▼' : '　') +
      key +
      '</span><div>' +
      cells +
      '</div><em>' +
      label +
      '</em></div>'
    )
  }
  function skillet(q, k, i, act) {
    const pan = k.pans[i]
    const power = G.fires[k.fire][i]
    const slot = pos[i]
    const name = i ? '右' : '左'
    const plate = pan && G.cooked(pan, q)
    const burnt = pan && G.burnt(pan)
    const heat = ['停', '小火', '旺火'][power]
    const [layKey, flipKey, liftKey, cleanKey] = i ? 'EDCR' : 'QAZW'
    let tools
    let hand = ''
    if (!pan) {
      const waiting = q.items.filter((item) => G.waiting(item, k))
      if (waiting.length === 1) hand = 'lay:' + slot + '.' + waiting[0]
      tools =
        waiting
          .map((item, j) =>
            act(
              'galley:lay:' + slot + '.' + item,
              A.food(item) + '<span>下' + fish[item][0] + '</span>' + (j ? '' : keycap(layKey)),
              'gy-lay',
              'aria-label="' + name + '锅下' + fish[item][0] + '"' + (j ? '' : hotkey(layKey))
            )
          )
          .join('') || '<small>空锅</small>'
    } else if (burnt) {
      hand = 'clean:' + slot
      tools =
        '<span class="gy-bad">焦黑了，得换料。</span>' +
        act('galley:clean:' + slot, '关气刷锅 · 2 分钟' + keycap(cleanKey), 'gy-fix', hotkey(cleanKey))
    } else {
      hand = (plate ? 'lift:' : 'flip:') + slot
      tools =
        meter(pan, 0, q) +
        meter(pan, 1, q) +
        '<div class="gy-pair">' +
        act(
          'galley:flip:' + slot,
          '翻面' + keycap(flipKey),
          '',
          'aria-label="' + name + '锅翻面"' + hotkey(flipKey)
        ) +
        act(
          'galley:lift:' + slot,
          '起锅' + keycap(liftKey),
          plate ? 'gy-prime' : '',
          'aria-label="' + name + '锅起锅"' + hotkey(liftKey) + (plate ? '' : ' disabled')
        ) +
        '</div>'
    }
    const title =
      '<b>' +
      name +
      ' · ' +
      (pan ? fish[pan.key][0] : '空锅') +
      '</b><small>' +
      (burnt ? '关气' : heat) +
      '</small>'
    return (
      '<section class="gy-hob gy-' +
      slot +
      (burnt ? ' gy-burnt' : '') +
      (plate ? ' gy-platable' : '') +
      '" data-pan="' +
      slot +
      '"><div class="gy-pan-title">' +
      title +
      '</div>' +
      '<div class="gy-grip"' +
      (pan ? ' data-item="' + pan.key + '"' : '') +
      (hand ? ' data-hand="' + hand + '"' : '') +
      '>' +
      A.hob(pan, power, last?.slot === slot ? last.key : null) +
      '</div><div class="gy-opts" aria-live="polite">' +
      tools +
      '</div></section>'
    )
  }
  function tray(q, k, act) {
    const ready = G.ready(k, q)
    const wage = q.wage + G.bonus(k, q)
    const total = ready
      ? '<span class="gy-total" data-late="' + currency(wage) + '">' + currency(wage + G.rush(k, q)) + '</span>'
      : currency(q.wage)
    const slots = q.items
      .map((item) => {
        const t = k.tray[item]
        const pan = k.pans.findIndex((x) => x?.key === item)
        const state = t
          ? k.elapsed - t > q.warm
            ? '凉了'
            : '已装盘'
          : pan < 0
            ? '正' + (fish[item][1] + Number(q.crisp === item)) + ' 反' + fish[item][2]
            : pan
              ? '右锅'
              : '左锅'
        return (
          '<div class="' +
          (t ? 'gy-filled' : '') +
          '"' +
          (!t && pan < 0 ? ' data-raw="' + item + '"' : '') +
          '>' +
          A.food(item, !!t) +
          '<b>' +
          fish[item][0] +
          '</b><small>' +
          state +
          '</small></div>'
        )
      })
      .join('')
    const bowls = Object.keys(sides)
      .map((item, i) =>
        act(
          'galley:side:' + item,
          A.sideDish(item) + '<span>' + sides[item][0] + '</span>' + keycap(i + 7),
          '',
          pressed(k.side === item) + hotkey(i + 7) + (k.side === item ? ' disabled' : '')
        )
      )
      .join('')
    const side = sides[q.side][0]
    const issue =
      k.side && k.side !== q.side
        ? '夹成了' + sides[k.side][0] + '，换' + side + '。'
        : (k.side ? '已夹' : '夹一碟') + ' · ' + side
    const tip = k.remade
      ? '换过料'
      : G.oldest(k) > q.warm
        ? '头盘凉了'
        : Object.keys(k.tray).length
          ? '头盘已搁 ' + G.oldest(k) + ' 分钟'
          : '头盘起锅后 ' + q.warm + ' 分钟内递盘'
    return (
      '<div class="gy-pass"><div class="gy-slip"><b>桌 ' +
      (q.number + 1) +
      ' · ' +
      guests[q.guest][0] +
      '</b>' +
      '<div class="gy-tray">' +
      slots +
      '</div><small>连盘赏 ' +
      currency(q.bonus) +
      ' · ' +
      tip +
      '</small></div>' +
      '<div class="gy-veg"><b role="status">' +
      issue +
      '</b><div class="gy-jars">' +
      bowls +
      '</div></div>' +
      act(
        'galley:serve',
        '递盘上桌 · 2 分钟 · ' + total + keycap('F'),
        'gy-prime',
        hotkey('F') + (ready ? '' : ' disabled')
      ) +
      '</div>'
    )
  }
  function station(s, q, { act }, k) {
    const empty = !k.pans.some((p) => p && !G.burnt(p))
    const gas = Object.keys(G.fires)
      .map((key, i) =>
        act(
          'galley:fire:' + key,
          '<b>' +
            ['左旺', '对开', '右旺'][i] +
            keycap(i + 1) +
            '</b><small>' +
            ['左二 右停', '各一格', '左停 右二'][i] +
            '</small>',
          '',
          pressed(k.fire === key) + hotkey(i + 1) + (empty ? ' disabled' : '')
        )
      )
      .join('')
    const seconds = q.seconds * 1000
    const timer =
      '<div class="gy-watch" data-total="' +
      seconds +
      '" data-left="' +
      (seconds - k.ms) +
      '"><b>赶船赏 ' +
      currency(q.rush) +
      '</b><time>' +
      Math.ceil((seconds - k.ms) / 1000) +
      ' 秒</time></div>'
    const phrase = q.crisp ? fish[q.crisp][0] + '正面脆边' : '两面金黄'
    const next = G.ticket(s, q.number + 1)
    const warm = G.oldest(k)
    const age = k.remade ? '已换料' : warm > q.warm ? '头盘凉了' : '连盘余 ' + (q.warm - warm) + ' 分'
    const instruction =
      q.crisp && !k.tray[q.crisp] ? phrase : k.remade || Object.keys(k.tray).length ? age : phrase
    return (
      '<div class="gy-strip">' +
      timer +
      '<span>' +
      '桌 ' +
      (q.number + 1) +
      ' · ' +
      instruction +
      '</span><time>' +
      W.clock(s.t) +
      ' / ' +
      W.clock(G.hours(s).end) +
      '</time></div>' +
      '<div class="gy-work"><div class="gy-range"><div class="gy-pans">' +
      skillet(q, k, 0, act) +
      skillet(q, k, 1, act) +
      '</div>' +
      '<div class="gy-valve"><span>煎 1 分钟</span>' +
      gas +
      '</div>' +
      '<small>▼ 贴锅面 · 下锅、按阀、翻面、起锅、夹菜各走 1 分钟。金黄再煎一格出脆边，再多就焦。</small></div>' +
      tray(q, k, act) +
      '</div><div class="gy-end"><span>' +
      (Workload.sensation(s) || '已忙 ' + k.elapsed + ' 分钟') +
      (next ? '　下桌 · ' + next.name : '　今天最后一桌') +
      '</span>' +
      act('galley:quit', '交还锅铲', 'gy-quit') +
      '</div>'
    )
  }
  function view(s, ui) {
    const p = s.galleyShift
    const port = s.loc === 1
    const q = port ? G.ticket(s) : null
    const d = p?.order ? G.quoted(s) : null
    const stove = p?.steps ? G.replay(p, q) : null
    const body = p
      ? d
        ? dining(s, d, ui)
        : station(s, q, ui, stove)
      : (port ? tabs(s, ui, q) : '') + (page === 'menu' ? menu(s, ui) : chalk(s, q))
    const hours = Winter.kitchen(s)
    const note = hours.locked
      ? '停火'
      : hours.limited
        ? '限时开火 ' + W.hm(hours.start * 60) + '–' + W.hm(hours.finish * 60)
        : '汤面全天'
    const clock = p?.steps
      ? ''
      : '<div class="gy-clock"><time>' +
        W.clock(s.t) +
        '</time> · ' +
        note +
        (port ? ' · 铁板 ' + G.hours(s).time : '') +
        '</div>'
    const state = p?.steps ? ' gy-working' : d ? ' gy-waiting' : ''
    const finish = served?.eaten
      ? '<div class="gy-finish">' +
        A.closeup(served.dish, s.loc, 'eaten', served.spice) +
        '<div><b>还盘处</b><p>' +
        served.table +
        '</p>' +
        ui.act('galleyview:return', '把餐盘叠好') +
        '</div></div>'
      : ''
    return [
      G.shop(s),
      '<div class="gy-view' + state + '">' + caption(s, q, d, ui, stove) + clock + finish + body + '</div>',
    ]
  }
  function select(s, a, b) {
    if (['log', 'tips', 'menu'].includes(a)) page = a
    if (a === 'side' && Object.hasOwn(sides, b)) jar = b
    if (a === 'return') served = null
    if (a === 'season' && Object.hasOwn(seasoning, b)) spice = b
    if (a === 'bird') {
      const local = s.loc !== 1
      const lines = local
        ? ['窗台上有一张过了期的餐票，背面画着个笑脸。', '有只白鸥学着点菜的样子点点头。', G.kitchens[s.loc][1]]
        : gulls
      served = { name: local ? '窗边' : '白鸥 · 号外', text: lines[bird++ % lines.length] }
    }
    if (a === 'chat') {
      const lines =
        s.loc === 1
          ? decks
          : [
              '门外风大，坐里头吧。筷子洗过了，都朝一个方向摆着。',
              '桌沿那道刻痕，是上个冬天有人拿钥匙刻的。',
              G.kitchens[s.loc][1],
            ]
      served = { name: s.loc === 1 ? '阿獭' : '掌勺师傅', text: lines[++chat % lines.length] }
    }
    motion = a
  }
  function after(old, s, args, events) {
    const [cmd, a, raw] = args
    if (cmd !== 'galley') return
    cancel()
    unspent = 0
    stamp = clockKey(s)
    const b = (raw || '').split('~')[0]
    const p = old.galleyShift
    served = last = null
    focus = null
    motion = a
    if (a === 'order') spice = 'plain'
    if (a === 'eat') {
      const dish = G.quoted(old)
      const table = {
        plain: '碗底还剩下几粒葱花。',
        vinegar: '醋香还挂在筷子上。',
        pepper: '胡椒呛得人鼻子发痒。',
        chili: '嘴唇上留了一圈辣油。',
      }[p.spice]
      served = { name: dish.meal.name, text: dish.flavor, dish, eaten: true, spice: p.spice, table }
    } else if (a === 'serve' && !s.galleyShift) {
      const q = G.ticket(old)
      const done = events.find((e) => e.title.startsWith('上桌 · '))
      if (done)
        served = {
          name: guests[q.guest][0],
          text: done.text,
          guest: q.guest,
          dish: { key: q.items[0], side: q.side, plates: q.items },
        }
    }
    if (p && !s.galleyShift && !served)
      served = {
        name: G.shop(s),
        text: events.find((e) => e.title === '交还锅铲' || e.title === G.shop(s))?.text || '交接完了。',
      }
    if (!s.galleyShift) page = 'menu'
    if (['lay', 'flip', 'lift', 'clean'].includes(a)) {
      const slot = b.split('.')[0]
      if (a === 'lift' || a === 'clean') {
        last = { slot, key: G.replay(p, G.ticket(old)).pans[pos.indexOf(slot)].key }
      }
      focus = slot
    }
  }
  function confirm(s, a, b) {
    const p = s.galleyShift
    if (a === 'order') {
      const d = G.menu(s, b)
      return [
        d.meal.name + '？',
        G.shop(s) +
          ' · 现在付 ¥' +
          d.fee +
          '，连取餐用时 ' +
          d.min +
          ' 分钟。' +
          (Winter.kitchen(s).limited ? '用掉本区今日热食票。' : '') +
          '开票后不退款。',
        '付款点餐',
      ]
    }
    if (a === 'take') {
      const q = G.ticket(s)
      return [
        '接第' + (q.number + 1) + '桌？',
        q.request +
          ' 备料 4 分钟，交单结 ' +
          currency(q.wage) +
          '。' +
          aim(q) +
          '确认后开始计时，' +
          q.seconds +
          ' 秒内递盘再拿赶船赏 ' +
          currency(q.rush) +
          '。' +
          W.clock(G.hours(s).end) +
          ' 收火，没上桌不结钱。',
        '开工计时',
      ]
    }
    if (a === 'quit')
      return p.order
        ? ['放下餐票？', '交还票根需 1 分钟，已付的 ¥' + G.quoted(s).fee + ' 不退。', '交回餐票']
        : ['交还锅铲？', '交接 1 分钟，这桌工钱和赏钱都不结。', '交还锅铲']
    return null
  }
  document.addEventListener('keydown', (e) => {
    if (e.repeat && (e.key === 'Enter' || e.key === ' ') && e.target.closest?.('.gy-view button')) {
      e.preventDefault()
      return
    }
    if (
      !watch?.isConnected ||
      watch.closest('[inert]') ||
      e.repeat ||
      e.isComposing ||
      e.defaultPrevented ||
      e.ctrlKey ||
      e.altKey ||
      e.metaKey ||
      e.shiftKey ||
      !/^[a-z1-37-9]$/i.test(e.key)
    )
      return
    const target = watch
      .closest('.gy-working')
      .querySelector('[aria-keyshortcuts="' + e.key.toUpperCase() + '"]:enabled')
    if (!target) return
    e.preventDefault()
    target.focus({ preventScroll: true })
    target.click()
  })
  function handles(el) {
    const action = (id) => el.querySelector('button[data-go="galley:' + id + '"]:enabled')
    let grip
    function release() {
      if (!grip) return
      grip.ghost?.remove()
      grip.target?.classList.remove('gy-drop')
      grip.source.classList.remove('gy-grab')
      grip = null
    }
    el.addEventListener('pointerdown', (e) => {
      const source = e.target.closest('[data-hand],[data-raw]')
      if (!source || e.button || !e.isPrimary || el.closest('[inert]')) return
      release()
      source.setPointerCapture(e.pointerId)
      source.classList.add('gy-grab')
      grip = { source, x: e.clientX, y: e.clientY, id: e.pointerId, ...source.dataset }
    })
    el.addEventListener('pointermove', (e) => {
      if (grip?.id !== e.pointerId) return
      const { x, y, raw, item, hand } = grip
      if (!grip.ghost && Math.hypot(e.clientX - x, e.clientY - y) < 7) return
      if (!grip.ghost) {
        const ghost = document.createElement('div')
        ghost.className = 'gy-glide'
        if (raw || item) ghost.innerHTML = A.food(raw || item, !!hand?.startsWith('lift'))
        el.append(ghost)
        grip.ghost = ghost
      }
      const bounds = el.getBoundingClientRect()
      grip.ghost.style.left = e.clientX - bounds.left + 'px'
      grip.ghost.style.top = e.clientY - bounds.top + 'px'
      grip.target?.classList.remove('gy-drop')
      const under = document.elementFromPoint(e.clientX, e.clientY)
      const hob = under?.closest('[data-pan]')
      const command = raw && hob ? 'lay:' + hob.dataset.pan + '.' + raw : ''
      if (command && action(command)) {
        grip.target = hob
        grip.go = command
      } else if (hand?.startsWith('lift') && under?.closest('.gy-pass')) {
        grip.target = el.querySelector('.gy-slip')
        grip.go = hand
      } else if (hand?.startsWith('flip') && y - e.clientY > 18 && Math.abs(e.clientX - x) < 100) {
        grip.target = grip.source.closest('[data-pan]')
        grip.go = hand
      } else {
        grip.target = grip.go = null
      }
      grip.target?.classList.add('gy-drop')
    })
    el.addEventListener('pointerup', (e) => {
      if (grip?.id !== e.pointerId) return
      const command = grip.ghost ? grip.go : grip.hand
      release()
      if (command && !el.closest('[inert]')) action(command)?.click()
    })
    el.addEventListener('lostpointercapture', release)
  }
  function mount(same, still, saveClock) {
    cancel()
    const el = document.querySelector('.gy-view')
    if (!el) return
    const scroll = el.closest('.scroll')
    const action = motion
    const slot = focus
    if (!still) {
      if (!same && !el.querySelector('.gy-work,.gy-dining')) el.classList.add('gy-enter')
      if (action) el.classList.add('gy-do-' + action)
      if (slot) el.querySelector('.gy-' + slot)?.classList.add('gy-touch')
      if (same)
        for (const a of el.getAnimations({ subtree: true })) {
          if (a.effect.getTiming().iterations === Infinity) a.currentTime = performance.now() - opened
        }
    }
    watch = el.querySelector('.gy-watch')
    if (watch) {
      handles(el)
      checkpoint = saveClock
      interval = setInterval(tick, 90)
      tick()
    }
    if (['take', 'order', 'serve', 'quit', 'eat', 'bird', 'chat'].includes(action)) scroll.scrollTop = 0
    if (watch && (!same || action === 'take') && scroll.scrollHeight > scroll.clientHeight) {
      scroll.scrollTop = el.querySelector('.gy-strip').offsetTop
    }
    if (action && !el.closest('[inert]'))
      queueMicrotask(() => {
        if (!el.isConnected || el.closest('[inert]')) return
        if (action === 'eat') el.querySelector('.gy-finish button')?.focus({ preventScroll: true })
        if (action === 'order' || action === 'cook' || action === 'collect') {
          el.querySelector('.gy-serve')?.focus({ preventScroll: true })
          el.querySelector('.gy-serve')?.scrollIntoView({ block: 'nearest' })
        }
        if (!watch) return
        const heading = el.closest('.sheet').querySelector('header')
        if (!heading.contains(document.activeElement)) return
        const candidates = [
          '.gy-pass > .gy-prime',
          slot ? '.gy-' + slot + ' button' : '.gy-lay',
          '.gy-opts button',
          '.gy-jars button',
        ]
        for (const target of candidates) {
          const button = el.querySelector(target + ':not(:disabled)')
          if (button) {
            button.focus({ preventScroll: true })
            return
          }
        }
      })
    focus = motion = last = null
  }
  globalThis.GalleyRoom = Object.freeze({ enter, view, select, after, confirm, mount, value, pause })
})()
