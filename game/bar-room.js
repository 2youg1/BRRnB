;(() => {
  'use strict'
  const { bottles, methods, garnish, recipes, quantity, beverage, cupRecipe, rims, soft } = Mixology
  const conversations = {
    2: [
      '靠窗那张凳子有点晃。坐这儿吧，炉子刚烧上。',
      '桥上那趟车过的时候，架子最上面两只杯子会碰一下。听。',
      '水手们教我看河。浮冰打转的时候，明天的船就开不成了。',
      '上次有人在这儿写了半封信。纸还夹在酒单里，也没留地址。',
    ],
    3: [
      '把外套晾在门边吧。今晚云低，坐着就看得见楼下的雾。',
      '对面楼里还有三盏灯。咱们打个赌，谁会最后一个下班？',
      '以前楼下是家照相馆。老板教我把杯子举到月亮跟前看水印。',
      '风大的晚上，电梯偏偏走得特别慢。你上来时也觉得吗？',
    ],
  }
  const stages = { prep: '先轻捣', parts: '量取', top: '最后补入', serve: '装饰出杯' }
  const list = (parts) =>
    Object.entries(parts)
      .map(([k, n]) => bottles[k][0] + ' ' + quantity(k, n))
      .join('、')
  function formula(r) {
    return (
      (r.prep ? '先轻捣' + list(r.prep) + '。' : '') +
      list(r.parts) +
      '。' +
      methods[r.mix] +
      (r.top ? '，再补' + list(r.top) : '') +
      '。'
    )
  }
  let page, index, chatter, measure, served, motion, openedAt, flips
  function enter() {
    openedAt = performance.now()
    page = 'menu'
    index = 0
    measure = 30
    chatter = flips = 0
    motion = served = null
  }
  function menu({ act, fee }) {
    return (
      '<div class="br-special">' +
      act(
        'bar:soft',
        BarArt.drink(soft.recipe) +
          '<span><b>' +
          soft.name +
          ' <em>无酒精</em></b><small>' +
          soft.flavor +
          '</small></span><strong>' +
          fee(soft.fee) +
          '</strong>',
        'br-item'
      ) +
      '<span>开车不喝酒，喝酒不开车。</span></div>' +
      '<div class="kb-drinks br-menu">' +
      Habits.cocktails
        .map((v) =>
          act(
            'habit:bar:' + v.id,
            BarArt.drink(recipes[v.id]) +
              '<span><b>' +
              v.name +
              '</b><small>' +
              v.flavor +
              '</small></span><strong>' +
              fee(v.fee) +
              '<small>' +
              v.proof +
              '°</small></strong>',
            'br-item'
          )
        )
        .join('') +
      '</div>'
    )
  }
  function route(s) {
    const night = Math.floor((s.t - 6 * W.H) / W.D)
    const n = W.seedAt(s.seed, night, 'bar.coasters', s.loc)
    const start = (n >> 2) & 1
    const end = (n >> 3) & 1
    const levels = [start, 1 - end, 1 - start, end]
    const reversed = [3, 5, 6, 7][n % 4] ^ flips
    const cards = levels.slice(0, 3).map((a, i) => {
      const turn = (reversed >> i) & 1
      return [a ^ turn, levels[i + 1] ^ turn]
    })
    return { start, end, cards, solved: !reversed }
  }
  function puzzle(s, { act }) {
    const r = route(s)
    const level = (a) => (a ? '低' : '高')
    const cut = ['起点', '第一道缝', '第二道缝', '终点'].filter(
      (_, i) => (i ? r.cards[i - 1][1] : r.start) !== (i === 3 ? r.end : r.cards[i][0])
    )
    const story =
      s.loc === 2 ? '末班车接上最后一位乘客，一袋落在站头的吐司。' : '司机还在等那个说“马上下楼”的人。'
    return (
      '<section class="br-puzzle"><div class="br-title"><b>杯垫上的末班车</b><small>起点在' +
      level(r.start) +
      '处 · 终点在' +
      level(r.end) +
      '处</small></div>' +
      '<p>翻动三张双面杯垫，把左边的车道一路接到右边。</p>' +
      BarArt.crossing(s.loc === 3, r) +
      '<div class="br-turns">' +
      r.cards
        .map(([a, b], i) =>
          act(
            'barview:flip:' + i,
            '翻' + ['左', '中', '右'][i] + '片<small>' + level(a) + '进 · ' + level(b) + '出</small>'
          )
        )
        .join('') +
      '</div><div class="br-end"><span role="status">' +
      (r.solved ? '到站了。' + story : cut.join('、') + '还没接上。') +
      '</span>' +
      (r.solved ? act('barview:ride', '再走一趟') : '') +
      '</div></section>'
    )
  }
  function guest(s, ui) {
    const { act, fee } = ui
    const p = s.barShift
    const v = beverage(p.id)
    const r = cupRecipe(v)
    const paid = p.phase === 'paid'
    const tasted = p.phase === 'tasted'
    const recipe = { ...r, customer: true, paid, tasted, rim: p.rim || r.rim }
    const rim = garnish[recipe.rim]
    const twist = garnish[rims(v).twist]
    const talk = paid
      ? '“' + v.name + '，对吧？杯沿按单子来，还是换' + twist + '？”'
      : tasted
        ? v.alcohol
          ? '“别勉强。杯子给我，今晚可别开车。”'
          : '“车上那位请往里走。嗯，说的是那块冰。”'
        : '“' + r.hint + '” ' + rim + '朝着你。'
    const status = paid ? '正在备料' : tasted ? '还剩四分之三杯' : '满杯 · 还没喝'
    const card =
      '<div class="br-paper br-bill"><div class="br-title">' +
      (paid ? BarArt.vial(Object.keys(r.parts)[0], 0) : BarArt.drink(recipe)) +
      '<b>' +
      v.name +
      '</b><small>' +
      (v.proof ? v.proof + '°' : '无酒精') +
      '</small></div>' +
      '<p>' +
      status +
      '</p><small>' +
      W.clock(p.at) +
      '　已付 ' +
      fee(v.fee) +
      '</small></div>'
    const request = paid
      ? '<b>' +
        methods[r.mix] +
        '　·　约 3 分钟</b><div class="br-buttons">' +
        act('bar:watch:house', '看原配 · ' + rim, 'br-gold') +
        act('bar:watch:twist', '换成' + twist) +
        '</div>'
      : '<b>' +
        (tasted ? v.flavor : methods[r.mix] + ' · ' + rim) +
        '</b><div class="br-buttons">' +
        act('barview:nose', '闻一闻') +
        (tasted ? act('bar:savor', '慢慢喝完 · 15 分钟') : act('bar:sip', '尝四分之一杯 · 1 分钟')) +
        '</div>'
    const sign = v.alcohol
      ? '开车不喝酒，喝酒不开车。' + (tasted || Metabolism.intoxicated(s) ? Habits.sensation(s) : '')
      : '这杯只用果汁和苏打水。'
    const exit = act('bar:return', paid ? '撤单' : tasted ? '停杯' : '不喝了', 'br-gold')
    const tools = '<div class="br-tools">' + request + '<div class="br-end"><span>' + sign + '</span></div></div>'
    return {
      recipe,
      talk,
      exit,
      body: '<div class="br-station br-seat">' + card + tools + '</div>' + puzzle(s, ui),
    }
  }
  function book(s, { act }) {
    const v = Habits.cocktails[index]
    const r = recipes[v.id]
    const made = new Set(
      s.l.entries.filter((e) => e.kind === 'wage' && e.id.startsWith('bar/')).map((e) => e.id.split('/').at(-1))
    )
    return (
      '<div class="br-book"><div class="br-paper"><aside>' +
      BarArt.drink(r) +
      '</aside><div><b>' +
      v.name +
      (made.has(v.id) ? '　✓ 已出杯' : '') +
      '</b><p>' +
      formula(r) +
      garnish[r.rim] +
      '装饰。</p><small>' +
      r.hint +
      '</small></div></div><div><strong>出杯记录　' +
      made.size +
      ' / ' +
      Habits.cocktails.length +
      '</strong><div class="br-pages">' +
      Habits.cocktails
        .map((d, i) =>
          act(
            'barview:page:' + i,
            (made.has(d.id) ? '✓ ' : '') + d.name,
            '',
            'aria-pressed="' + (index === i) + '"'
          )
        )
        .join('') +
      '</div></div></div>'
    )
  }
  function options(q, phase) {
    const target = Object.keys(q.recipe[phase])
    const extras =
      phase === 'top'
        ? ['soda', 'tonic', 'cola']
        : ['lime', 'lemon', 'red', 'dry', 'gin', 'vodka', 'rum', 'tequila', 'syrup']
    const choices = [...new Set([...target, ...extras])].slice(0, target.length + 2)
    return Object.keys(bottles).filter((k) => choices.includes(k))
  }
  function order(q, cup) {
    const r = q.recipe
    const steps = ['prep', 'parts', 'top'].filter((k) => r[k])
    const card = steps
      .map((phase) => {
        const current = cup.phase === phase
        const complete = cup.phase === 'serve' || steps.indexOf(phase) < steps.indexOf(cup.phase)
        return (
          '<section class="' +
          (current ? 'br-now' : '') +
          '"><strong>' +
          (complete ? '✓ ' : '') +
          stages[phase] +
          '</strong>' +
          Object.entries(r[phase])
            .map(
              ([k, n]) =>
                '<div><span>' +
                bottles[k][0] +
                '</span><b>' +
                (current ? (cup.poured[k] || 0) + ' / ' : '') +
                quantity(k, n) +
                '</b></div>'
            )
            .join('') +
          '</section>'
        )
      })
      .join('')
    const extra = Object.keys(cup.poured).filter((k) => !Object.hasOwn(r[cup.phase], k))
    return (
      '<div class="br-paper br-ticket"><div class="br-title">' +
      BarArt.drink({ ...r, rim: q.rim }) +
      '<b>' +
      q.drink.name +
      '</b><small>单号 0' +
      (q.number + 1) +
      '</small></div>' +
      card +
      (extra.length
        ? '<p>另有' + extra.map((k) => bottles[k][0] + ' ' + quantity(k, cup.poured[k])).join('、') + '</p>'
        : '') +
      '<p>' +
      methods[r.mix] +
      '　·　' +
      garnish[q.rim] +
      '</p><small>' +
      r.hint +
      '</small></div>'
    )
  }
  function garnishes(q, act) {
    const choices = [...new Set([q.rim, q.recipe.rim, 'orange', 'cherry', 'lime'])].slice(0, 3)
    return (
      '<b>选装饰，递给客人</b><div class="br-buttons">' +
      Object.keys(garnish)
        .filter((k) => choices.includes(k))
        .map((k) => act('bar:finish:' + k, garnish[k], 'br-gold'))
        .join('') +
      '</div>'
    )
  }
  function controls(q, cup, { act }) {
    const phase = cup.phase
    if (cup.error)
      return (
        '<div class="br-spill" role="status"><strong>酒保拦下了这一杯</strong><p>' +
        cup.error +
        '</p>' +
        act('bar:wash', '倒掉重调 · 3 分钟', 'br-gold') +
        '</div>'
      )
    if (phase === 'serve') return garnishes(q, act)
    const jig =
      '<div class="br-measure"><b>量杯</b><div class="br-buttons">' +
      Mixology.measures
        .map((n) =>
          act(
            'barview:measure:' + n,
            String(n),
            '',
            'aria-label="' + n + ' 毫升" aria-pressed="' + (measure === n) + '"'
          )
        )
        .join('') +
      '</div><span>ml</span></div>'
    const row = options(q, phase)
      .map((k, i) => {
        const n = bottles[k][2] ? 1 : measure
        const verb = bottles[k][2] ? '放入' : '倒入'
        return act(
          'bar:pour:' + k + '.' + n,
          BarArt.vial(k, i) +
            '<span>' +
            bottles[k][0] +
            '<small>' +
            verb +
            ' ' +
            quantity(k, n) +
            '</small></span>',
          'br-bottle'
        )
      })
      .join('')
    const disabled = Object.keys(cup.poured).length ? '' : 'disabled'
    const mix =
      phase === 'prep'
        ? act('bar:mix:crush', '轻捣', 'br-gold', disabled)
        : Object.entries(methods)
            .map(([k, name]) => act('bar:mix:' + k, name, '', disabled))
            .join('')
    const last = phase === 'top' ? garnishes(q, act) : '<div class="br-buttons">' + mix + '</div>'
    return jig + '<div class="br-rack">' + row + '</div>' + last
  }
  function station(s, q, cup, ui) {
    const p = s.barShift
    const state = Workload.sensation(s)
    const quit = ui.act('bar:quit', '交还围裙')
    if (cup.phase === 'ask') {
      const choices = q.choices
        .map((d) =>
          ui.act(
            'bar:suggest:' + d.id,
            BarArt.drink(recipes[d.id]) +
              '<span><b>' +
              d.name +
              '</b><small>' +
              list(recipes[d.id].parts) +
              '</small></span>',
            'br-item'
          )
        )
        .join('')
      return (
        '<div class="br-ask"><div class="br-end"><b>' +
        (cup.hint ? '“我记起来了，叫' + q.drink.name + '。”' : '照口味推荐一杯') +
        '</b><span>问一句 · 1 分钟</span>' +
        quit +
        '</div><div class="br-menu">' +
        choices +
        '</div></div>'
      )
    }
    const reset =
      !cup.error && (Object.keys(cup.poured).length || cup.phase !== (q.recipe.prep ? 'prep' : 'parts'))
        ? ui.act('bar:wash', '倒掉重调')
        : ''
    const poured = Object.entries(cup.poured)
      .map(([k, n]) => bottles[k][0] + ' ' + quantity(k, n))
      .join(' · ')
    const liquid = Object.entries(cup.poured).filter(([key]) => !bottles[key][2])
    const total = liquid.reduce((sum, [, n]) => sum + n, 0)
    const layers = liquid
      .map(
        ([key, n]) =>
          '<i style="height:' + (100 * n) / Math.max(180, total) + '%;background:' + bottles[key][1] + '"></i>'
      )
      .join('')
    const glass = '<div class="br-glass" aria-hidden="true">' + layers + '</div>'
    const detail = cup.trim
      ? '“装饰能换成' + garnish[q.rim] + '吗？”'
      : poured || (cup.phase === 'serve' ? '核对客人要的装饰。' : stages[cup.phase] + '　·　选刻度，再点瓶子')
    const gauge = cup.error
      ? ''
      : '<div class="br-poured" role="status">' +
        (cup.phase === 'serve' ? '' : glass) +
        '<span>' +
        detail +
        '</span>' +
        (total ? '<b>' + total + ' ml</b>' : '') +
        '</div>'
    return (
      '<div class="br-station">' +
      order(q, cup) +
      '<div class="br-tools">' +
      gauge +
      controls(q, cup, ui) +
      '<div class="br-end"><span>' +
      (state || '已忙 ' + (s.t - p.at) / 60 + ' 分钟') +
      '</span>' +
      reset +
      quit +
      '</div></div></div>'
    )
  }
  function spirit(side, act) {
    const back = side === 'back'
    const print = back
      ? '<div class="br-fine"><b>出厂工艺</b><p>扬起酒壶，弃掉余酒。<br>本店称之为「扬弃」。</p><hr><p>我问阿沫，酒后能不能开车？</p><p>“这个不能，是绝对的。”</p><small>上南泽灌装　·　瓶子请还给阿沫</small></div>'
      : BarArt.geist() +
        '<small>G. W. F. HEGEL</small><b>绝对精神</b><strong>ABSOLUTE SPIRIT</strong><span>伏 特 加　·　上 南 泽</span>'
    return (
      '<section class="br-bottle"><div class="br-label">' +
      print +
      '</div><div>' +
      act('barview:label:' + (back ? 'front' : 'back'), back ? '看正标' : '转到背面') +
      act('barview:menu', '放回吧台') +
      '</div></section>'
    )
  }
  function view(s, ui) {
    const place = Habits.bars[s.loc]
    if (!place) return ['酒吧', ui.row('nav:habits', '查看酒吧位置')]
    const { act } = ui
    const bills = Mixology.receipts(s)
    const q = Mixology.ticket(s, bills.length)
    const p = s.barShift
    const seat = p?.customer ? guest(s, ui) : null
    const cup = p && !seat ? Mixology.replay(p, q).cup : null
    const open = s.t % W.D >= 18 * W.H || s.t % W.D < 2 * W.H
    const closed = !open && !served
    const active = open && !p
    const reason = Habits.barIssue(s)
    const stop = active && Mixology.issue(s)
    const tab = (id, title) => act('barview:' + id, title, '', 'aria-pressed="' + (page === id) + '"')
    const speech = seat
      ? served?.text || seat.talk
      : p
        ? q.guest[1] + ' “' + (cup.phase === 'ask' ? q.clue : q.request) + '”'
        : served
          ? served.text
          : closed
            ? '门口的木牌翻到了背面。'
            : conversations[s.loc][chatter]
    const speaker = cup ? q.guest[0] : served ? served.name : closed ? '歇业' : '酒保 · 阿沫'
    const drink =
      seat?.recipe ||
      served?.recipe ||
      (cup && !cup.error && cup.phase === 'serve' ? { ...q.recipe, rim: q.rim } : null)
    const scene =
      '<div class="br-stage' +
      (closed ? ' br-closed' : '') +
      (s.loc === 3 ? ' br-roof' : '') +
      '">' +
      BarArt.room(s, drink, !!drink, bills.length + s.loc, motion === 'shake') +
      (active && drink?.demo
        ? act('barview:label:front', '<span>看瓶标</span>', 'br-hot br-peek', 'aria-label="端详白瓶上的肖像"')
        : '') +
      (active
        ? act('barview:demo', '<span>看摇壶</span>', 'br-hot br-show', 'aria-label="请阿沫示范摇壶"') +
          act('barview:bell', '<span>按铃</span>', 'br-hot br-bell', 'aria-label="按铃问今晚的推荐"')
        : '') +
      '<div class="br-door"><span>' +
      (closed ? '打 烊' : '营 业 中') +
      '</span></div></div>'
    const dialogue =
      '<div class="br-dialog"><strong>' +
      speaker +
      '</strong><span aria-live="polite">' +
      speech +
      '</span>' +
      (seat
        ? seat.exit
        : active
          ? drink?.demo && page !== 'front' && page !== 'back'
            ? '<div class="br-pair">' +
              act('barview:label:front', '看瓶标') +
              act('barview:chat', '聊两句') +
              '</div>'
            : act('barview:chat', '聊两句')
          : '') +
      '</div>'
    const nav =
      '<div class="br-tabs">' +
      tab('menu', '酒单') +
      tab('book', '配方簿') +
      (active ? tab('route', '拼杯垫') : '') +
      (active
        ? '<small>' +
          (bills.length
            ? '已出 ' + bills.length + ' 杯 · 应结 ¥' + bills.reduce((sum, b) => sum + b.amount / 100, 0)
            : '01:40 停单') +
          '</small>' +
          (stop ? '' : act('bar:take', '接单打工 · ¥' + q.wage, 'br-gold'))
        : '') +
      '</div>'
    const note = stop && !reason && !s.job && !s.loaded ? '<p class="br-info">' + stop + '</p>' : ''
    const menuBody =
      s.job || s.loaded
        ? '<p class="br-info">先交班，把手上的单子处理完。</p>'
        : reason
          ? '<p class="br-info">' + reason + '</p>'
          : menu(ui)
    const title = place.split(' · ')[1]
    const clock =
      '<div class="br-clock"><time>' +
      W.clock(s.t) +
      '</time><span>' +
      place.split(' · ')[0] +
      '</span>　' +
      (p ? '02:00 打烊' : '18:00 – 02:00') +
      '</div>'
    return [
      title,
      '<div class="br-room' +
        (p ? ' br-duty' : '') +
        '">' +
        scene +
        clock +
        dialogue +
        (seat
          ? seat.body
          : p
            ? station(s, q, cup, ui)
            : nav +
              (page === 'menu'
                ? note + menuBody
                : page === 'route' && active
                  ? puzzle(s, ui)
                  : ['front', 'back'].includes(page) && active && drink?.demo
                    ? spirit(page, act)
                    : book(s, ui))) +
        '</div>',
    ]
  }
  function select(s, key, v) {
    if (key === 'measure') measure = +v
    if (key === 'page') {
      index = +v
      motion = 'read'
    }
    if (key === 'label') {
      page = v
      motion = 'label'
    }
    if (key === 'demo') {
      if (page === 'front' || page === 'back') page = 'menu'
      served = {
        name: '阿沫',
        text: '“完美的马天尼。等一下，领结哪边朝上来着？”',
        recipe: { ...recipes.martini, demo: true },
      }
      motion = 'shake'
    }
    if (key === 'bell') {
      const d = Habits.cocktails.find((v) => v.id === (s.loc === 2 ? 'sour' : 'cosmo'))
      index = Habits.cocktails.indexOf(d)
      page = 'book'
      served = {
        name: '阿沫',
        text:
          '“' +
          (Metabolism.intoxicated(s) ? '今晚就到这儿吧，不劝酒。' : '今晚黑板上是' + d.name + '。') +
          '开车的话，零点班车不含酒精。”',
      }
      motion = 'nod'
    }
    if (key === 'nose') {
      const p = s.barShift
      const r = cupRecipe(beverage(p.id))
      served = {
        name: '杯沿',
        text:
          garnish[p.rim] +
          '贴近鼻尖。' +
          (p.rim === 'lemon' || p.rim === 'orange'
            ? '果皮上渗出一点油，沾在手指上。'
            : r.top
              ? '细小的气泡在鼻尖上碰破了。'
              : '手指捏过的地方，杯上的雾散了一块。'),
      }
      motion = 'nose'
    }
    if (key === 'menu' || key === 'book' || key === 'route') page = key
    if (key === 'route') motion = 'route'
    if (key === 'flip') {
      flips ^= 1 << +v
      motion = route(s).solved ? 'ride' : 'flip-' + v
    }
    if (key === 'ride') motion = 'ride'
    if (key === 'chat') {
      if (page === 'front' || page === 'back') page = 'menu'
      chatter = served ? 0 : (chatter + 1) % conversations[s.loc].length
      served = null
      motion = 'nod'
    }
  }
  function after(old, s, args, events) {
    const [cmd, key, v] = args
    if (s.barShift?.customer || old.barShift?.customer) {
      served = null
      page = 'menu'
      const p = s.barShift || old.barShift
      const d = beverage(p.id)
      const r = cupRecipe(d)
      motion = key === 'watch' ? r.mix : p.phase === 'paid' && s.barShift ? 'order' : key
      if (!s.barShift) {
        const away = events.find((e) => e.title === '回过神来')
        if (away) return
        const empty = key === 'savor'
        const text = empty ? '杯底只剩一圈水印。' : events.find((e) => e.title === '收杯 · ' + d.name)?.text
        served = {
          name: '阿沫',
          text: text + (Metabolism.intoxicated(s) ? ' “车先放着，今晚别开了。”' : ' “慢走。门槛高，抬抬脚。”'),
          recipe: {
            ...r,
            customer: true,
            rim: p.rim,
            empty,
            paid: p.phase === 'paid',
            tasted: p.phase === 'tasted',
            returned: true,
          },
        }
      }
    } else if (cmd === 'bar') {
      served = null
      page = 'menu'
      motion = key === 'mix' ? v : key
      if (key === 'take') measure = 30
      if (!s.barShift) {
        const q = Mixology.ticket(old)
        const success = events.find((e) => e.title === '出杯 · ' + q.drink.name)
        served = success
          ? { name: q.guest[0], text: success.text, recipe: { ...q.recipe, rim: q.rim } }
          : { name: '收工', text: events.find((e) => e.title === '交还围裙')?.text || '围裙已经挂好了。' }
      }
    }
  }
  function mount(same, still) {
    const stage = document.querySelector('.br-stage')
    if (!stage) return
    const puzzle = document.querySelector('.br-puzzle')
    if (!still && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      if (!same && !stage.closest('.br-duty')) stage.classList.add('br-arrive')
      if (!same) new Image().src = BarArt.film(stage.classList.contains('br-roof'))
      if (motion) stage.classList.add('br-do-' + motion)
      if (motion === 'shake') BarArt.roll(stage)
      if (motion && puzzle) puzzle.classList.add('br-do-' + motion)
      if (same) {
        const elapsed = performance.now() - openedAt
        for (const a of stage.getAnimations({ subtree: true })) {
          if (a.effect.getTiming().iterations === Infinity) a.currentTime = elapsed
        }
      }
    }
    if (motion === 'label') document.querySelector('.br-bottle')?.scrollIntoView({ block: 'center' })
    else if (motion === 'read') document.querySelector('.br-book').scrollIntoView({ block: 'start' })
    else if (puzzle && motion && (motion === 'route' || motion === 'ride' || motion.startsWith('flip-'))) {
      if (motion === 'route') puzzle.scrollIntoView({ block: 'nearest' })
    } else if (motion && motion !== 'pour') document.querySelector('.sheet .scroll').scrollTop = 0
    motion = null
  }
  function request(s, args, { fee, confirm, show }) {
    const [, key, id] = args
    const p = s.barShift
    const v = p?.customer ? beverage(p.id) : key === 'soft' ? soft : beverage(id)
    if (!v) return
    const title = v.name + (v.alcohol ? ' · ' + v.proof + '°' : ' · 无酒精')
    if (key === 'soft' || key === 'bar') {
      const reason = Habits.barIssue(s) || Metabolism.gate(s, v)
      if (reason) return show(reason, true)
      const caution = v.alcohol ? '开车别喝酒。' : ''
      return confirm(
        title,
        v.flavor + '。' + caution + '点单即付全款，撤单或剩杯不退。点单 1 分钟，调好还要 3 分钟。',
        '支付 ' + fee(v.fee),
        args
      )
    }
    if (key === 'return') {
      const paid = p.phase === 'paid'
      const amount = paid ? '撤下已备的料' : p.phase === 'served' ? '整杯倒掉' : '余下四分之三杯倒掉'
      return confirm(
        title,
        amount + '，已付的 ' + fee(v.fee) + ' 不退。收拾 1 分钟。',
        paid ? '撤单' : '收杯',
        args
      )
    }
    const content = key === 'sip' ? '尝四分之一杯，1 分钟。' : '喝完余下的四分之三杯，15 分钟。'
    confirm(
      title,
      content + (v.alcohol ? '可以不喝。喝过酒就别开车。' : ''),
      key === 'sip' ? '试饮' : '慢慢喝',
      args
    )
  }
  globalThis.BarRoom = Object.freeze({ enter, view, select, after, mount, request })
})()
