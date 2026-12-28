;(() => {
  'use strict'
  const safe = (value) =>
    String(value).replace(
      /[&<>"']/g,
      (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]
    )
  const fmt = (t) => W.date(t).year + ' 年 ' + W.when(t)
  const day = (t) => W.date(t).md.replace('月', '.').replace('日', '')
  const hours = (v) => W.hm(v.open) + '–' + W.hm(v.close)
  const type = (v) => (v.public ? '公立' : '民营自费')
  const gap = (r) =>
    r.gap < 0
      ? '上餐时间未记'
      : r.gap < 60
        ? '距上餐 ' + r.gap + ' 分钟'
        : '距上餐 ' + Math.floor(r.gap / 60) + ' 小时' + (r.gap % 60 ? ' ' + (r.gap % 60) + ' 分' : '')
  const clinic = (s, z) => Clinic.site(s, z).name
  const title = (label, detail = '') =>
    '<div class="ck-caption"><b>' + label + '</b><small>' + detail + '</small></div>'
  const explain = (t) => '<p class="ck-note">' + safe(t) + '</p>'
  const cost = (q) => '¥' + q.price + ' · ' + q.min + ' 分钟'
  const arrow =
    '<svg viewBox="0 0 12 16" aria-hidden="true"><path d="m2 2 6 6-6 6" fill="none" stroke="currentColor" stroke-width="1.65"/></svg>'
  const sign =
    '<svg viewBox="0 0 44 44" class="ck-sign" aria-hidden="true"><circle cx="22" cy="22" r="20" fill="none" stroke="currentColor" stroke-width="1.5"/><path fill="currentColor" d="M18 8h8l-1 4h-6zm-1 6h10l3 4H14zm2 5h6l1.8 10-5 1-4-.5zM6 27q5-2 10 0t10 0 11 0v2q-6-2-11 0t-10 0-10 0zm3 5q4-2 9 0t9 0 8 0v2q-4-2-8 0t-9 0-9 0z"/><path d="m14 10-6 3m22-3 6 3" stroke="currentColor" stroke-width="1.5"/></svg>'
  const stamp =
    '<span class="ck-stamp" aria-hidden="true"><span>门　诊</span><b>已 检</b><span>留存联</span></span>'
  function link(s, { row }) {
    const v = Clinic.site(s)
    const rows = Clinic.reports(s)
    const o = Clinic.order(s)
    const burn = globalThis.LocalHeat?.wound(s)
    const detail =
      burn && !burn.dressed
        ? '烫伤可单独处理'
        : o && !Clinic.expired(s)
          ? clinic(s, o.loc) + ' · ' + { request: '核对检查单', review: '等回诊', fill: '待取药' }[o.stage]
          : rows.length
            ? '上次检查 ' + W.when(rows[0].t)
            : v
              ? type(v) + ' · ' + hours(v)
              : '松岭 · 白塔 · 新湾'
    return row(
      'nav:checkup',
      v ? v.name + ' · 门诊' : '门诊与随访单',
      detail,
      rows.length ? rows.length + ' 张' : '',
      'list'
    )
  }
  function action(ui, id, label, q) {
    const inner = '<span>' + safe(label) + '</span><strong>' + cost(q) + '</strong>'
    return ui.act('checkup:' + id, inner, 'ck-pay', q.issue ? 'disabled' : '') + (q.issue ? explain(q.issue) : '')
  }
  function directory(s, ui, here) {
    const options = Clinic.sites(s)
      .filter((v) => v.loc !== s.loc)
      .map((v) => {
        const detail = type(v) + ' · ' + hours(v)
        const issue = v.public && Benefits.reason(s) ? '公共门诊暂停' : '问诊 ¥' + v.visit + '　五项 ¥' + v.price
        return ui.act(
          'nav:area:' + v.loc,
          '<span><b>' +
            safe(v.name) +
            '</b><small>' +
            detail +
            '</small><small>' +
            issue +
            '</small></span><span>' +
            W.zones[v.loc][0] +
            '</span>' +
            arrow,
          'ck-destination'
        )
      })
      .join('')
    const payments = Benefits.reason(s)
      ? ui.act('nav:benefits', '<span>市民服务暂停</span><b>查看缴费单</b>' + arrow, 'ck-account')
      : ''
    return (
      '<section class="ck-directory">' +
      title(here ? '其他门诊' : '门诊地址', '上南泽市') +
      options +
      payments +
      '</section>'
    )
  }
  function symptoms(s) {
    const notes = Clinic.symptoms(s)
    return notes.length
      ? '<div class="ck-complaint"><small>问诊时想说的</small><p>' + notes.map(safe).join(' ') + '</p></div>'
      : ''
  }
  function registration(s, ui, v) {
    const consult = Clinic.quote(s, 'visit')
    const estimate = Clinic.quote(s, 'take')
    const nose = globalThis.Rhinitis?.clinic(s)
    const noseVisit =
      s.rhinitis && nose
        ? ui.act('nav:nose', '<span>鼻科复诊</span><b>¥' + nose.cost + '</b>' + arrow, 'ck-account')
        : ''
    return (
      '<section class="ck-desk"><div class="ck-head">' +
      sign +
      '<div><small>' +
      type(v) +
      '　' +
      hours(v) +
      '</small><b>' +
      safe(v.name) +
      '</b></div></div>' +
      symptoms(s) +
      action(ui, 'visit', '挂号问诊', consult) +
      explain('检查另计，缴费前可划掉加项。回诊 ¥' + v.review + '，常用药一份 ¥' + v.med + '。') +
      action(ui, 'take', '只做五项体检', estimate) +
      explain('血压、随机血糖、糖化血红蛋白和两项血脂。只出报告，回诊另挂号。') +
      noseVisit +
      '</section>'
    )
  }
  function choices(lines, ui) {
    const buttons = lines
      .map((l) => {
        const detail = l.group
          ? l.group + (l.last === null ? '' : ' · 上回领过同类 ' + W.when(l.last))
          : l.last === null
            ? '没带这项旧单'
            : '上次 ' + W.when(l.last)
        const choose = l.selected ? 'drop' : 'add'
        return ui.act(
          'checkup:' + choose + ':' + l.key,
          '<i aria-hidden="true">' +
            (l.selected ? '✓' : '') +
            '</i><span><b>' +
            l.label +
            '</b><small>' +
            detail +
            '</small></span><span><b>¥' +
            l.price +
            '</b><small>' +
            (l.selected ? '划掉' : '加回') +
            '</small></span>',
          'ck-choice',
          'aria-pressed="' +
            l.selected +
            '" aria-label="' +
            (l.selected ? '划掉' : '加回') +
            l.label +
            '，' +
            l.price +
            ' 元，' +
            detail +
            '"'
        )
      })
      .join('')
    return '<div class="ck-request">' + buttons + '</div>'
  }
  function requests(s, ui) {
    const lines = Clinic.lines(s)
    const selected = lines.filter((l) => l.selected)
    const cmd = selected.length ? 'lab' : 'review'
    return (
      symptoms(s) +
      choices(lines, ui) +
      action(
        ui,
        cmd,
        selected.length ? '检查 ' + selected.length + ' 项' : '不加检查，回诊',
        Clinic.quote(s, cmd)
      ) +
      explain(selected.length ? '勾选项目才收费。划掉全部，可直接回诊。' : '这一张不收检查费。可带旧报告回诊。')
    )
  }
  function visit(s, ui, o) {
    const v = Clinic.site(s, o.loc)
    const ended = Clinic.expired(s)
    const away = o.loc !== s.loc
    const heading = ended ? '门诊单已到期' : { request: '检查申请单', review: '回诊联', fill: '取药联' }[o.stage]
    let body
    if (ended) body = explain('这张单的办理时间已过，做过的检查仍在随访夹里。')
    else if (away)
      body = ui.act(
        'nav:area:' + o.loc,
        '<span>原窗口</span><b>' + W.zones[o.loc][0] + '</b>' + arrow,
        'ck-account'
      )
    else if (o.stage === 'request') body = requests(s, ui)
    else if (o.stage === 'review')
      body =
        explain('检查做完了。回诊时一并带上前几张单。') +
        action(ui, 'review', '拿报告回诊', Clinic.quote(s, 'review'))
    else {
      const q = Clinic.quote(s, 'fill')
      body =
        explain(o.kind === 'followup' ? '留了随诊单，前后几次的读数还要对照。' : '这回按说过的不适开了护理单。') +
        choices(Clinic.lines(s), ui) +
        explain('按件收费，柜台用品也能划掉。同用途的药按一份护理。') +
        action(ui, 'fill', '排队取件 · ' + o.drugs.length + ' 件', q)
    }
    return (
      '<section class="ck-order">' +
      title(heading, type(v)) +
      '<div class="ck-ident"><b>' +
      safe(v.name) +
      '</b><span>' +
      W.when(Clinic.expires(o)) +
      ' 前</span></div>' +
      body +
      ui.act('checkup:cancel', ended ? '收起旧单' : '取消未办项目', 'ck-cancel') +
      '</section>'
    )
  }
  function receipt(s) {
    const r = Clinic.receipt(s)
    if (!r) return ''
    const rows = r.lines
      .map((l) => '<div class="ck-ident"><b>' + safe(l.label) + '</b><span>¥' + l.price + '</span></div>')
      .join('')
    return (
      '<section class="ck-receipt">' +
      title('药房收据', W.when(r.t)) +
      rows +
      '<div class="ck-ident"><span>' +
      safe(clinic(s, r.loc)) +
      '</span><b>合计 ¥' +
      r.price +
      '</b></div></section>'
    )
  }
  function item(v, i) {
    return (
      '<div class="ck-reading" data-field="' +
      v.key +
      '" style="--ck-index:' +
      i +
      '"><div><b>' +
      safe(v.label) +
      '</b>' +
      (v.flag ? '<span>留意</span>' : '') +
      '</div><strong>' +
      safe(v.value) +
      ' <small>' +
      safe(v.unit) +
      '</small></strong>' +
      (v.note ? '<p>' + safe(v.note) + '</p>' : '') +
      '</div>'
    )
  }
  function report(s, r, first) {
    const values = Conditioning.items(r)
    const fresh = first && r.t === s.t
    return (
      '<section class="ck-report' +
      (fresh ? ' ck-fresh' : '') +
      '">' +
      '<div class="ck-head">' +
      sign +
      '<div><small>' +
      safe(clinic(s, r.loc)) +
      '</small><b>体检随访单</b></div>' +
      stamp +
      '</div>' +
      '<div class="ck-ident"><b>享平</b><time>' +
      fmt(r.t) +
      '</time></div>' +
      '<div class="ck-ident"><span>' +
      gap(r) +
      '</span><span>' +
      values.length +
      ' 项　¥' +
      r.price +
      '</span></div>' +
      '<div class="ck-items">' +
      values.map(item).join('') +
      '</div>' +
      '<p class="ck-disclaimer">本单只记到院时的测量。一次读数不能确诊。</p></section>'
    )
  }
  function graph(rows, key) {
    const pair = key === 'bp'
    const fields = pair ? ['sbp', 'dbp'] : [key]
    const start = rows[0].report.t,
      end = rows.at(-1).report.t
    const points = rows.flatMap((r) => fields.map((k) => r.report[k]))
    const low = Math.min(...points)
    const high = Math.max(...points)
    const span = Math.max(high - low, { bp: 25, glucose: 2, a1c: 1, ldl: 1, tg: 1 }[key])
    const path = fields
      .map((field, i) => {
        const coords = rows.map(({ report: r }) => [
          +(8 + (224 * (r.t - start)) / Math.max(1, end - start)).toFixed(2),
          +(31 - (42 * (r[field] - (high + low) / 2)) / span).toFixed(2),
        ])
        const dots = coords.map(([x, y]) => '<circle cx="' + x + '" cy="' + y + '" r="3.1"/>').join('')
        return (
          '<g class="ck-line' +
          (i ? ' ck-lower' : '') +
          '"><polyline points="' +
          coords.map((p) => p.join(',')).join(' ') +
          '" pathLength="1"/>' +
          dots +
          '</g>'
        )
      })
      .join('')
    return (
      '<svg viewBox="0 0 240 62" aria-hidden="true"><path d="M8 10H232M8 31H232M8 52H232" class="ck-rule"/>' +
      path +
      '</svg>'
    )
  }
  function comparison(records) {
    const groups = new Map()
    for (const report of records.slice().reverse()) {
      for (const v of Conditioning.items(report)) {
        if (!groups.has(v.key)) groups.set(v.key, [])
        groups.get(v.key).push({ report, v })
      }
    }
    const trends = [...groups]
      .filter(([, rows]) => rows.length >= 2)
      .map(([k, rows]) => {
        const { label, unit } = rows.at(-1).v
        const date = day(rows[0].report.t) === day(rows.at(-1).report.t) ? W.clock : day
        const caption =
          k === 'bp' ? '实线收缩压，虚线舒张压。' : k === 'glucose' ? '采血时离上顿饭有多久，也记在旁边。' : ''
        const samples = rows
          .map(
            ({ report: r, v }) =>
              '<div><time>' +
              W.when(r.t) +
              '</time><b>' +
              safe(v.value) +
              '</b>' +
              (k === 'glucose' ? '<small>' + gap(r) + '</small>' : '') +
              '</div>'
          )
          .join('')
        return (
          '<details class="ck-trend" data-metric="' +
          k +
          '"><summary><span><b>' +
          safe(label) +
          '</b><small>' +
          rows.length +
          ' 次 · ' +
          safe(unit) +
          '</small></span><span class="ck-plot">' +
          graph(rows, k) +
          '<small><time>' +
          date(rows[0].report.t) +
          '</time><time>' +
          date(rows.at(-1).report.t) +
          '</time></small></span>' +
          arrow +
          '</summary>' +
          '<div class="ck-values">' +
          (caption ? explain(caption) : '') +
          samples +
          '</div></details>'
        )
      })
      .join('')
    return trends
      ? '<section class="ck-history">' +
          title('同项对照', '按测量日期') +
          explain('各项分开绘图，圆点是实测值。展开可查当天的数字。') +
          trends +
          '</section>'
      : ''
  }
  function archive(s, rows) {
    if (!rows.length)
      return (
        '<section class="ck-blank">' + sign + '<div><b>纸质随访夹</b><p>夹子里还没有检查单。</p></div></section>'
      )
    if (rows.length === 1) return ''
    return (
      comparison(rows) +
      '<section class="ck-history">' +
      title('往次存根', rows.length - 1 + ' 张') +
      rows
        .slice(1)
        .map(
          (r) =>
            '<details class="ck-old"><summary><span><b>' +
            W.when(r.t) +
            '</b><small>' +
            safe(clinic(s, r.loc)) +
            '</small></span><span>' +
            Conditioning.items(r).length +
            ' 项</span>' +
            arrow +
            '</summary>' +
            report(s, r, false) +
            '</details>'
        )
        .join('') +
      '</section>'
    )
  }
  function burnVisit(s, ui, v) {
    const burn = globalThis.LocalHeat?.wound(s)
    if (!burn) return ''
    const q = v && !burn.dressed ? Clinic.quote(s, 'burn') : null
    const detail = burn.dressed ? '已处理' : v ? '单独办理' : '下方有门诊地址'
    return (
      '<section class="ck-desk">' +
      title('烫伤处置', detail) +
      explain(burn.note) +
      (q ? action(ui, 'burn', q.name, q) + explain('含挂号和材料费。已有单据不变。') : '') +
      '</section>'
    )
  }
  function view(s, ui) {
    const v = Clinic.site(s),
      o = Clinic.order(s),
      rows = Clinic.reports(s)
    const latest = rows.length ? report(s, rows[0], true) : ''
    const desk = v && (!o || Clinic.expired(s)) ? registration(s, ui, v) : ''
    const slip = receipt(s)
    const paid = s.clinic?.pickup?.t === s.t
    return (
      '<div class="ck-file">' +
      burnVisit(s, ui, v) +
      (o ? visit(s, ui, o) : '') +
      (paid ? slip : '') +
      latest +
      desk +
      (paid ? '' : slip) +
      archive(s, rows) +
      directory(s, ui, v) +
      '</div>'
    )
  }
  globalThis.CheckupView = Object.freeze({ link, view })
})()
