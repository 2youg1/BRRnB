;(() => {
  'use strict'
  const { bottles, methods, garnish, recipes, quantity } = Mixology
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
  let page, index, chatter, measure, served, motion, openedAt
  function enter() {
    openedAt = performance.now()
    page = 'menu'
    index = 0
    measure = 30
    chatter = 0
    motion = served = null
  }
  function menu({ act, fee }) {
    return (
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
  function view(s, ui) {
    const place = Habits.bars[s.loc]
    if (!place) return ['酒吧', ui.row('nav:habits', '查看酒吧位置')]
    const { act } = ui
    const bills = Mixology.receipts(s)
    const q = Mixology.ticket(s, bills.length)
    const p = s.barShift
    const cup = p ? Mixology.replay(p, q).cup : null
    const open = s.t % W.D >= 18 * W.H || s.t % W.D < 2 * W.H
    const closed = !open && !served
    const active = open && !p
    const reason = Habits.barIssue(s)
    const stop = active && Mixology.issue(s)
    const tab = (id, title) => act('barview:' + id, title, '', 'aria-pressed="' + (page === id) + '"')
    const speech = p
      ? q.guest[1] + ' “' + (cup.phase === 'ask' ? q.clue : q.request) + '”'
      : served
        ? served.text
        : closed
          ? '门口的木牌翻到了背面。'
          : conversations[s.loc][chatter]
    const speaker = p ? q.guest[0] : served ? served.name : closed ? '歇业' : '酒保 · 阿沫'
    const drink =
      served?.recipe || (cup && !cup.error && cup.phase === 'serve' ? { ...q.recipe, rim: q.rim } : null)
    const scene =
      '<div class="br-stage' +
      (closed ? ' br-closed' : '') +
      '">' +
      BarArt.room(s, drink, !!drink, bills.length + s.loc) +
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
      (active ? act('barview:chat', '聊两句') : '') +
      '</div>'
    const nav =
      '<div class="br-tabs">' +
      tab('menu', '酒单') +
      tab('book', '配方簿') +
      (active
        ? '<small>' +
          (bills.length
            ? '已出 ' + bills.length + ' 杯 · 应结 ¥' + bills.reduce((sum, b) => sum + b.amount / 100, 0)
            : '每杯 20 分钟') +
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
        (p ? station(s, q, cup, ui) : nav + (page === 'menu' ? note + menuBody : book(s, ui))) +
        '</div>',
    ]
  }
  function select(s, key, v) {
    if (key === 'measure') measure = +v
    if (key === 'page') {
      index = +v
      motion = 'read'
    }
    if (key === 'demo') {
      served = { name: '阿沫', text: '“壶口朝后，拇指按紧盖子。看好啦！”' }
      motion = 'shake'
    }
    if (key === 'bell') {
      const d = Habits.cocktails.find((v) => v.id === (s.loc === 2 ? 'sour' : 'cosmo'))
      index = Habits.cocktails.indexOf(d)
      page = 'book'
      served = { name: '阿沫', text: '“今晚我推荐' + d.name + '。' + d.flavor + '。”' }
      motion = 'nod'
    }
    if (key === 'menu' || key === 'book') page = key
    if (key === 'chat') {
      chatter = served ? 0 : (chatter + 1) % conversations[s.loc].length
      served = null
      motion = 'nod'
    }
  }
  function after(old, s, args, events) {
    const [cmd, key, v] = args
    if (cmd === 'habit' && key === 'bar') {
      const d = Habits.cocktails.find((c) => c.id === v)
      const r = recipes[v]
      served = { name: '阿沫', text: '“你的' + d.name + '。” ' + d.flavor + '。', recipe: r }
      motion = r.mix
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
    if (!still) {
      if (!same && !stage.closest('.br-duty')) stage.classList.add('br-arrive')
      if (motion) stage.classList.add('br-do-' + motion)
      if (same) {
        const elapsed = performance.now() - openedAt
        for (const a of stage.getAnimations({ subtree: true })) {
          if (a.effect.getTiming().iterations === Infinity) a.currentTime = elapsed
        }
      }
    }
    if (motion === 'read') document.querySelector('.br-book').scrollIntoView({ block: 'start' })
    else if (motion && motion !== 'pour') document.querySelector('.sheet .scroll').scrollTop = 0
    motion = null
  }
  globalThis.BarRoom = Object.freeze({ enter, view, select, after, mount })
})()
