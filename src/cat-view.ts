import * as time from './calendar.ts'
import type { WorldState as State, WorldEvent } from './state'
import type { StreetCatApi, Home, Adopted } from './street-cat'
import type { createGrocer } from './grocer'
import type { createProvisions } from './provisions'
import { htmlText } from './markup.ts'
type GrocerApi = ReturnType<typeof createGrocer>
type ProvisionsApi = ReturnType<typeof createProvisions>
type Ui = {
  act(cmd: string, body: string, cls?: string, attrs?: string): string
  row(cmd: string, title: string, detail?: string, cost?: string, icon?: string): string
  note(text: string): string
  label(text: string): string
  primary(cmd: string, title: string): string
  line(title: string, detail: string): string
  fee(amount: number): string
  timeLeft(minutes: number): string
  travel(zone: number): string
}
type Dependencies = {
  StreetCat: StreetCatApi
  W: { zones: readonly (readonly [string, ...unknown[]])[] }
  Grocer: Pick<GrocerApi, 'channels' | 'basket' | 'quote' | 'stores'>
  Provisions: Pick<ProvisionsApi, 'item' | 'qty'>
  Aisle: { art(item: { id: string; icon?: string }): string }
  Icon: (key: string) => string
}
export function createCatView(deps: Dependencies) {
  const cat = deps.StreetCat
  const paw =
    '<svg class="icon" viewBox="0 0 20 20" shape-rendering="crispEdges" aria-hidden="true"><path fill="#b57257" d="M6 9h8v2h2v2h2v4h-2v2h-4v-1H8v1H4v-2H2v-4h2v-2h2Z"/><path fill="#ffcb90" d="M6 8h8v2h2v2h2v4h-2v1h-4v-1H8v1H4v-1H2v-4h2v-2h2ZM5 1h4v5H5zm6 0h4v5h-4zM0 5h4v5H0zm16 0h4v5h-4z"/></svg>'
  const frames: Record<string, string> = {
    street: '苹果箱里的橘猫压平耳朵，悬着受伤的前爪',
    hiss: '橘猫在架子上压低耳朵，张嘴哈气',
    meal: '橘猫收起爪子，守着一只蓝碗',
    sleep: '橘猫睡着了，爪子搭在手套上',
    seat: '小黄毛独占副驾',
    paper: '小黄毛在回单上摁了个爪印',
    ball: '小黄毛伸爪扑向纸团',
    vet: '小黄毛在诊台上举着裹好绷带的前爪',
  }
  const photo = (id: string, caption = '') =>
    '<div class="cat-photo cat-' +
    id +
    '" role="img" aria-label="' +
    frames[id] +
    (caption ? ' · ' + caption : '') +
    '">' +
    (caption ? '<span>' + caption + '</span>' : '') +
    '</div>'
  const thumb = (id: string) => '<i class="cat-thumb cat-' + id + '" aria-hidden="true"></i>'
  const cover = (s: Home) =>
    cat.hissing(s)
      ? 'hiss'
      : !s.cat.treated
        ? 'street'
        : !cat.ready(s)
          ? 'seat'
          : s.cat.trust >= 35
            ? 'sleep'
            : 'meal'
  const district = (z: number) => deps.W.zones[z][0]
  const busy = (s: State, ui: Ui) =>
    s.loaded
      ? ui.row('nav:job', '先送完货', s.job?.name ?? '')
      : s.shift || s.bench
        ? ui.row('nav:shift', '手里还有活', '回到当班')
        : ''
  const address = (s: State, z: number) => (z === s.loc ? 'nav:cat' : 'nav:area:' + z)
  const prefix = '小黄毛 · '
  const goodbye = (s: Adopted) => (s.cat.phase === 'dead' ? '小黄毛没能熬过严寒' : '小黄毛饿得跑走了')
  const records = (s: Adopted) => s.history.filter((e) => e.at >= s.cat.adopted && e.title.startsWith(prefix))
  function map(s: State, ui: Pick<Ui, 'act'>) {
    if (cat.parted(s) && s.t - s.cat.ended < time.D)
      return ui.act('nav:cat', goodbye(s) + deps.Icon('arrow'), 'activejob')
    const z = cat.street(s)
    if (z >= 0)
      return ui.act(
        address(s, z),
        thumb('street') + (z === s.loc ? '街边 · 受伤的橘猫' : district(z) + ' · 苹果箱') + deps.Icon('arrow'),
        'activejob cat-flag'
      )
    if (!cat.home(s)) return ''
    const c = s.cat
    const text = c.chill
      ? '冷得不动了'
      : cat.restless(s)
        ? '饿得直扒箱沿'
        : c.health <= 24
          ? '没精打采'
          : c.warmth < 25
            ? '冻得发抖'
            : cat.hungry(s)
              ? '在推空饭碗'
              : !c.treated
                ? '伤爪还悬着'
                : ''
    return text
      ? ui.act('nav:cat', thumb(cover(s)) + '小黄毛 · ' + text + deps.Icon('arrow'), 'activejob cat-flag')
      : ''
  }
  function link(s: State, ui: Pick<Ui, 'act' | 'row'>, encounter = false) {
    if (cat.parted(s))
      return encounter ? '' : ui.row('nav:cat:book', '苹果箱里的小票', '和小黄毛同行的日子', '', 'list')
    const row = (image: string, title: string, text: string) =>
      ui.act(
        'nav:cat',
        thumb(image) + '<span><b>' + title + '</b><small>' + text + '</small></span>' + deps.Icon('arrow'),
        'row cat-link'
      )
    if (encounter && cat.street(s) === s.loc) return row('street', '受伤的橘猫', '卷帘门下，苹果箱动了一下。')
    if (!cat.home(s)) return ''
    const text =
      cat.issue(s) || (cat.hissing(s) ? '耳朵又没了。' : cat.episode(s)?.title || '同行第 ' + cat.days(s) + ' 天')
    return row(cover(s), '小黄毛', text)
  }
  function vetLink(s: State, ui: Pick<Ui, 'row'>, z: number) {
    const v = cat.clinics[z]
    if (!v || s.waypoint === 'vet-' + z) return ''
    return ui.row(
      'nav:vet:' + z,
      v.name,
      v.hours + ' · 清创、复诊、急诊',
      z === s.loc ? '接诊台' : '看地址',
      'pin'
    )
  }
  function encounter(s: State, ui: Ui) {
    const z = cat.street(s)
    if (z < 0)
      return ui.note(
        s.cat?.phase === 'declined' ? '店主把纸箱挪进了屋，正等救助站来接。' : '卷帘门下只剩下一圈浅浅的箱印。'
      )
    if (z !== s.loc) return ui.travel(z)
    return (
      photo('street', district(z) + ' · ' + time.clock(s.t)) +
      '<div class="cat-prose"><h3>纸箱里长出一个圆头</h3>你才蹲下来，它的耳朵就没了。嘴边两点黄，胡子一抖，一声很响的哈。它想往后退，受伤的前爪却不敢着地。<p>店主说，附近都管它叫小黄毛。问起脾气，他低头看了看手套上漏出来的指头。</p></div>' +
      (busy(s, ui) ||
        ui.primary('cat:adopt', '连箱带猫一起领养') +
          ui.row('cat:decline', '不领养，托店主联系救助站', '留在店里等人来接', '5 分钟') +
          ui.row('close', '先让它静一静', '把纸箱往背风处推了推'))
    )
  }
  function observations(s: Home) {
    const c = s.cat
    const health = !c.health
      ? '呼吸微弱'
      : c.health <= 24
        ? '病恹恹'
        : !c.treated
          ? '前爪受伤'
          : c.health >= 85
            ? '精神十足'
            : c.health >= 60
              ? '步子稳了'
              : '有些虚弱'
    const temp = c.chill
      ? '冷得不动'
      : c.warmth < 25
        ? '直打哆嗦'
        : c.warmth < 45
          ? '耳尖发凉'
          : c.warmth < 70
            ? '爪垫微温'
            : '暖烘烘'
    const attitude = cat.hissing(s)
      ? '正在哈气'
      : c.trust < 15
        ? '生人勿近'
        : c.trust < 35
          ? '肯凑近了'
          : c.trust < 60
            ? '偶尔给摸'
            : c.trust < 90
              ? '给你留座'
              : '形影不离'
    return (
      '<dl class="cat-signs">' +
      [
        ['健康', health],
        ['冷暖', temp],
        ['对你', attitude],
      ]
        .map(([label, v]) => '<div><dt>' + label + '</dt><dd>' + v + '</dd></div>')
        .join('') +
      '</dl>'
    )
  }
  const stock = (s: State, id: string) => deps.Provisions.qty(s, id)
  const meal = (s: Home) => (s.cat.fed < 0 ? '还没吃过东西' : '上次喂食　' + time.when(s.cat.fed))
  const lastLine = (e: WorldEvent) =>
    '<div class="cat-note"><b>' +
    htmlText(e.title.slice(prefix.length)) +
    '</b><time>' +
    time.when(e.at) +
    '</time><p>' +
    htmlText(e.text) +
    '</p></div>'
  function dashboard(s: Home, ui: Ui) {
    const recent = records(s).slice(-2)
    const last = recent.filter((e) => e.at === recent.at(-1)?.at)
    const story = cat.episode(s)
    const tile = (key: string, icon: string, title: string, sub: string) =>
      ui.act('nav:cat:' + key, icon + '<span><b>' + title + '</b><small>' + sub + '</small></span>')
    return (
      photo(cover(s), '圆头猫爹　/　同行第 ' + cat.days(s) + ' 天') +
      observations(s) +
      (s.cat.chill || cat.restless(s) || s.cat.health <= 24
        ? '<p class="cat-warn">' + cat.issue(s) + '</p>'
        : '') +
      (last.length ? '<div aria-live="polite">' + last.map(lastLine).join('') + '</div>' : '') +
      (busy(s, ui) ||
        '<div class="cat-tools">' +
          tile(
            'food',
            deps.Aisle.art(deps.Provisions.item('d89') ?? { id: 'd89' }),
            '喂猫',
            cat.hungry(s) ? '碗空了' : '余 ' + (stock(s, 'd89') + stock(s, 'd90')) + ' 份'
          ) +
          tile('nest', deps.Icon('jacket'), '暖窝', cat.heated(s) ? '暖贴还热着' : '暖贴 ' + s.heat + ' 包') +
          tile('play', paw, '陪陪它', cat.match(s) ? '纸团杯开赛' : '看它的脸色') +
          tile('clinic', deps.Icon('pin'), '宠物医院', s.cat.treated ? '复诊与急诊' : '前爪待包扎') +
          '</div>' +
          (story
            ? ui.act(
                'nav:cat:story',
                thumb(story.art) +
                  '<span><small>猫又在忙什么</small><b>' +
                  story.title +
                  '</b></span>' +
                  deps.Icon('arrow'),
                'row cat-link cat-story'
              )
            : '')) +
      ui.row('nav:cat:book', '苹果箱里的小票', '翻看和小黄毛的日子', '', 'list')
    )
  }
  function action(s: State, ui: Ui, key: string, detail = '') {
    const q = cat.plan(s, key)
    if (!q) return ''
    const minutes = ui.timeLeft(q.min)
    const price = 'price' in q && q.price ? ui.fee(q.price) : ''
    if (q.reason) return '<div class="cat-off"><b>' + q.title + '</b><small>' + q.reason + '</small></div>'
    return ui.row('cat:' + key, q.title, [detail, price && minutes].filter(Boolean).join(' · '), price || minutes)
  }
  function offer(s: State, id: string) {
    const stores = deps.Grocer.channels(s).filter(
      (v) => ['shop', 'mart'].includes(v.id) && deps.Grocer.quote(s, v.id, id)
    )
    const offers = stores.map((v) => ({ ...deps.Grocer.basket(s, v.id, { [id]: 1 }), store: v }))
    return offers.find((v) => !v.reason) || offers.find((v) => v.store.open) || offers[0]
  }
  function food(s: Home, ui: Ui) {
    const buy = (id: string) => {
      const q = offer(s, id)
      const item = deps.Provisions.item(id)
      if (!item || !q) return ''
      const detail = q.store.name + ' · ' + (q.reason || ui.timeLeft(q.min))
      const body =
        deps.Aisle.art(item) +
        '<span><b>' +
        item.name +
        '</b><small>' +
        detail +
        '</small></span><strong>' +
        ui.fee(q.total) +
        '</strong>'
      return ui.act('catBuy:' + id, body, 'row cat-shop', q.reason ? 'disabled' : '')
    }
    return (
      photo('meal', '食袋 · 一包或一罐为一日份') +
      ui.line('猫粮 ' + stock(s, 'd89') + ' 袋', '主食罐 ' + stock(s, 'd90') + ' 罐') +
      ui.note(meal(s)) +
      action(s, ui, 'feed', '拆一袋') +
      action(s, ui, 'can', '开一罐') +
      ui.label('附近柜台 · 去宠物用品架') +
      buy('d89') +
      buy('d90') +
      ui.row('nav:aisle:shop', '进便利店选购', deps.Grocer.stores(s.loc).shop + ' · 宠物用品', '', 'pack')
    )
  }
  function clinic(s: State, ui: Ui, z: number) {
    const v = cat.vet(s, z)
    if (!v) return ui.note('没找到这家医院。')
    const here = s.loc === z
    const head =
      ui.line(district(z), v.hours) +
      ui.note('门口价目表　清创包扎 ¥' + v.base + '　复诊 ¥' + (v.base - 48) + '　急诊 ¥' + (v.base + 80))
    if (!here) return head + ui.travel(z)
    return (
      head +
      (cat.home(s)
        ? observations(s) + (busy(s, ui) || action(s, ui, 'vet'))
        : ui.note('候诊椅上放着两只空猫包。'))
    )
  }
  function play(s: Home, ui: Ui) {
    const cue = cat.signal(s)
    const prompt = cat.ready(s) ? cue.text : cat.issue(s)
    const match = cat.match(s)
    const c = s.cat
    const score = '享平　' + c.goals + ' ∶ ' + (c.matches - c.goals) + '　小黄毛'
    return (
      photo(cover(s), '小黄毛 · ' + time.clock(s.t)) +
      ui.note(prompt) +
      (cue.id && cat.ready(s)
        ? Object.keys(cat.games)
            .map((k) => action(s, ui, k))
            .join('')
        : '') +
      (match
        ? ui.row('nav:cat:ball', '纸团杯 · 罚球', score, '8 分钟')
        : c.matches
          ? ui.line('纸团杯', score)
          : '') +
      (!cat.ready(s) ? ui.row('back', '看看小黄毛', '', '', 'back') : '')
    )
  }
  function view(s: State, ui: Ui, page: string) {
    const wrap = (title: string, html: string) => [title, '<div class="cat-page">' + html + '</div>']
    if (!cat.home(s) && !cat.parted(s)) return wrap('街边的苹果箱', encounter(s, ui))
    if (page === 'book' || cat.parted(s)) {
      const rows = records(s).reverse()
      return wrap(
        '苹果箱里的小票',
        photo('paper', district(s.cat.zone) + ' · ' + time.date(s.cat.at).md + ' 相遇') +
          (cat.parted(s) ? ui.note(goodbye(s) + '。同行 ' + cat.days(s) + ' 天。') : '') +
          rows.map(lastLine).join('')
      )
    }
    if (page && !busy(s, ui)) {
      if (page === 'food') return wrap('小黄毛的饭碗', food(s, ui))
      if (page === 'nest')
        return wrap(
          '苹果箱里的窝',
          photo('sleep', '暖贴还剩 ' + s.heat + ' 包') +
            observations(s) +
            action(s, ui, 'nest', '把旧衣角掖好') +
            action(s, ui, 'heat', '用一包暖贴') +
            ui.row('nav:aisle:shop', '去便利店', '取暖用品 · 暖贴', '', 'pack')
        )
      if (page === 'clinic')
        return wrap(
          '宠物医院',
          photo('vet', '宠物医院 · 候诊室') +
            Object.entries(cat.clinics)
              .map(([z, v]) =>
                ui.row(
                  'nav:vet:' + z,
                  v.name,
                  district(+z) + ' · ' + v.hours,
                  +z === s.loc ? '本区' : '去看看',
                  'pin'
                )
              )
              .join('')
        )
      if (page === 'play') return wrap('陪陪小黄毛', play(s, ui))
      const story = cat.episode(s)
      if (page === 'story' && story)
        return wrap(
          story.title,
          photo(story.art, '同行第 ' + cat.days(s) + ' 天') +
            '<div class="cat-prose">' +
            story.body +
            '</div>' +
            action(s, ui, 'reply0') +
            action(s, ui, 'reply1')
        )
      const match = cat.match(s)
      if (page === 'ball' && match)
        return wrap(
          '纸团杯',
          photo('ball', '享平　对　小黄毛') +
            ui.note('杯口就是球门。' + match.hint) +
            '<div class="cat-lanes">' +
            ['left', 'middle', 'right'].map((k) => ui.act('cat:' + k, cat.plan(s, k)?.title ?? '')).join('') +
            '</div>' +
            ui.note('一球定胜负 · 8 分钟')
        )
    }
    return wrap('小黄毛', dashboard(s, ui))
  }
  function hospital(s: State, ui: Ui, zone: number) {
    return [
      cat.clinics[zone].name,
      '<div class="cat-page">' + photo('vet', '接诊台 · ' + time.clock(s.t)) + clinic(s, ui, zone) + '</div>',
    ]
  }
  return Object.freeze({ map, link, vetLink, view, hospital, offer })
}
export type CatViewApi = ReturnType<typeof createCatView>
