import { roomText, type VenuePage, type VenueClock } from './venue-views.ts'
import type { WorldCommand } from './commands'
import type { WorldState as State, SeedApi } from './state'
import { D, H, clock } from './calendar.ts'
import { canvas as roomCanvas, closest, type Send } from './room-elements.ts'
import { CampPixel } from './camp-pixel.ts'
import { BarArt, type Glass } from './bar-art.ts'
import type { createBarPixels, Ticket } from './bar-pixels'
import type { createMixology, Recipe, Beverage, Cup } from './mixology'
type Mix = ReturnType<typeof createMixology>
type Services = {
  Mixology: Mix
  BarPixels: ReturnType<typeof createBarPixels>
  W: { seedAt: SeedApi['at']; weather(s: State): { sky: string; temp: number } }
  Habits: {
    bars: Record<number, string>
    cocktails: readonly Beverage[]
    barIssue(s: State): string
    sensation(s: State): string
  }
  Metabolism: { intoxicated(s: State): boolean; gate(s: State, v: Beverage): string }
  Hydration: { sensation(s: State): string }
  Workload: { sensation(s: State): string }
}
type Act = (id: string, label: string, cls?: string, attrs?: string) => string
type Dialog = {
  fee(this: void, n: number): string
  confirm(this: void, title: string, text: string, button: string, args: readonly string[]): void
  show(this: void, text: string, error: boolean): void
}
type Response = {
  name: string
  text: string
  recipe?: Glass & { customer?: boolean }
  mood?: string
  face?: number
}
type Model = { q: Ticket | null; cup: Cup | null; s: State; work: boolean; mood: string }
type Point = { x: number; y: number; size: number }
type Drag = {
  el: HTMLElement
  type: string
  key: string
  id: number
  x: number
  y: number
  dx: number
  dy: number
  span: number
  area: number
  left: number
  right: number
  direction: number
  reversals: number
  pulse: number
  last: number
  fill: number
  n: number
  path: number
  wet?: boolean
  pour?: boolean
}
export function createBarRoom({ W, Mixology, BarPixels, Habits, Hydration, Workload, Metabolism }: Services) {
  const { bottles, methods, garnish, recipes, quantity, beverage, cupRecipe, rims, soft } = Mixology
  const conversations: Record<number, string[]> = {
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
  const list = (parts: Record<string, number>) =>
    Object.entries(parts)
      .map(([k, n]) => bottles[k][0] + ' ' + quantity(k, n))
      .join('、')
  function formula(r: Recipe) {
    return (
      (r.prep ? '先轻捣' + list(r.prep) + '。' : '') +
      list(r.parts) +
      '。' +
      methods[r.mix] +
      (r.top ? '，再补' + list(r.top) : '') +
      '。'
    )
  }
  function route(s: State) {
    const night = Math.floor((s.t - 6 * H) / D)
    const n = W.seedAt(s.seed, night, 'bar.coasters', s.loc)
    const start = (n >> 2) & 1
    const end = (n >> 3) & 1
    const levels = [start, 1 - end, 1 - start, end]
    const reversed = [3, 5, 6, 7][n % 4] ^ flips
    const cards = levels.slice(0, 3).map((a, i) => {
      const turn = (reversed >> i) & 1
      return [a ^ turn, levels[i + 1] ^ turn] as const
    })
    return { start, end, cards, solved: !reversed }
  }
  function spirit(side: string, act: Act) {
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
  let page = 'menu',
    index = 0,
    chatter = 0,
    served: Response | null = null,
    motion: string | null = null,
    openedAt = 0,
    flips = 0,
    held = '',
    tool = '',
    detail = false,
    model: Model,
    abort: AbortController | undefined,
    resize: ResizeObserver | undefined,
    flight: ReturnType<typeof trajectory> | null
  const art = (id: string) => '<canvas data-art="' + id + '" aria-hidden="true"></canvas>'
  const hours = (s: State) => s.t % D >= 18 * H || s.t % D < 2 * H
  const short = (k: string) =>
    ({
      rye: '黑麦',
      bourbon: '波本',
      citron: '柠檬伏',
      triple: '橙利口',
      sugar: '砂糖',
      bitters: '苦精',
      sauce: '伍斯特',
      red: '甜味美思',
      dry: '干味美思',
      ginger: '姜啤',
      berry: '莓汁',
    })[k] || bottles[k][0]
  const metal = (act: Act, id: string, piece: string, name: string, style = '', extra = '') =>
    act(id, art(piece) + '<span>' + name + '</span>', 'br-metal ' + style, 'aria-label="' + name + '" ' + extra)
  const back = (act: Act, title = '放回吧台') => act('barview:menu', title, 'br-back')
  function enter() {
    openedAt = performance.now()
    page = 'menu'
    index = chatter = flips = 0
    motion = served = flight = null
    held = tool = ''
    detail = false
  }
  const routeStory = (s: State) =>
    s.loc === 2 ? '末班车接上最后一位乘客，一袋落在站头的吐司。' : '司机还在等那个说“马上下楼”的人。'
  function puzzle(s: State, act: Act) {
    const r = route(s)
    const level = (a: number) => (a ? '低' : '高')
    const cut = ['起点', '第一道缝', '第二道缝', '终点'].filter(
      (_, i) => (i ? r.cards[i - 1][1] : r.start) !== (i === 3 ? r.end : r.cards[i][0])
    )
    const turns = r.cards
      .map(([a, b], i) =>
        act(
          'barview:flip:' + i,
          '<span>翻' + ['左', '中', '右'][i] + '片</span>',
          '',
          'aria-label="翻' + ['左', '中', '右'][i] + '片，' + level(a) + '进' + level(b) + '出"'
        )
      )
      .join('')
    return (
      '<section class="br-puzzle"><h3>杯垫上的末班车</h3><div>' +
      BarArt.crossing(s.loc === 3, r) +
      '<div class="br-turns">' +
      turns +
      '</div></div><p role="status">' +
      (r.solved ? '到站了。' + routeStory(s) : cut.join('、') + '还没接上。翻杯垫接通两头的车道。') +
      '</p>' +
      (r.solved ? act('barview:ride', '再走一趟', 'br-ride') : '') +
      back(act, '收起杯垫') +
      '</section>'
    )
  }
  function cover(act: Act, key: string, title: string, sub: string) {
    return act(
      'barview:' + key,
      '<i></i><strong>' + title + '</strong><small>' + sub + '</small>',
      'br-cover br-' + key + '-cover'
    )
  }
  function lobby(
    s: State,
    act: Act,
    q: Ticket | null,
    bills: ReturnType<Mix['receipts']>,
    stop: string,
    closed: boolean
  ) {
    const demo = served?.recipe?.demo
    const wage = bills.reduce((sum, b) => sum + b.amount / 100, 0)
    const receipt = wage ? '出 ' + bills.length + ' 杯 · ¥' + wage : '01:40 停单'
    const job = !closed
      ? metal(act, 'bar:take', 'apron', stop || !q ? '看工单' : '接单 · ¥' + q.wage, 'br-apron')
      : ''
    const order = closed
      ? ''
      : metal(act, 'barview:bell', 'bell', '按铃', 'br-bell') +
        metal(act, 'barview:demo', 'shake', '看摇壶', 'br-show') +
        metal(act, 'barview:route', 'coaster', '拼杯垫', 'br-route') +
        act('bar:soft', BarArt.drink(cupRecipe(soft)) + '<span>零点班车<br>无酒精 ¥18</span>', 'br-soft') +
        (demo ? act('barview:label:front', '看瓶标', 'br-peek') : '')
    const glass =
      served?.recipe && !demo && served.name !== '阿沫'
        ? '<div class="br-souvenir">' + BarArt.drink(served.recipe) + '</div>'
        : ''
    const end = served?.recipe?.returned
      ? '<div class="br-empty">' + BarArt.service(served.recipe) + '</div>'
      : ''
    return (
      '<div class="br-front">' +
      job +
      order +
      glass +
      end +
      cover(act, 'list', '酒 单', '点一杯') +
      cover(act, 'book', '配方簿', '调酒笔记') +
      '<div class="br-ledger"><span>' +
      receipt +
      '</span><small>' +
      (stop || '18:00 – 02:00') +
      '</small></div></div>'
    )
  }
  function menu(s: State, act: Act, read: boolean) {
    const made = new Set(
      s.l.entries.filter((e) => e.kind === 'wage' && e.id.startsWith('bar/')).map((e) => e.id.split('/').at(-1))
    )
    const item = Habits.cocktails[index],
      spec = recipes[item.id]
    const listing = (v: Beverage, i: number) => {
      const check = made.has(v.id) ? '✓ ' : ''
      return act(
        read ? 'barview:page:' + i : v.proof ? 'habit:bar:' + v.id : 'bar:soft',
        BarArt.drink(cupRecipe(v)) +
          '<span><b>' +
          (read ? check : '') +
          v.name +
          '</b><small>' +
          (read ? methods[cupRecipe(v).mix] : v.flavor) +
          '</small></span>' +
          (read ? '' : '<em>¥' + v.fee + '<small>' + (v.proof ? v.proof + '°' : '无酒精') + '</small></em>'),
        'br-line',
        read ? 'aria-pressed="' + (i === index) + '"' : ''
      )
    }
    const formulaPage =
      '<div class="br-formula"><h3>' +
      item.name +
      '</h3>' +
      BarArt.drink(spec) +
      '<p>' +
      formula(spec) +
      garnish[spec.rim] +
      '装饰。</p><p>' +
      spec.hint +
      '</p></div>'
    const left = read
      ? formulaPage
      : '<h3>夜间酒单</h3>' +
        listing(soft, 0) +
        '<p>开车不喝酒，喝酒不开车。</p>' +
        Habits.cocktails.slice(0, 7).map(listing).join('')
    const right = read ? Habits.cocktails.map(listing).join('') : Habits.cocktails.slice(7).map(listing).join('')
    return (
      '<div class="br-open ' +
      (read ? 'br-book' : 'kb-drinks') +
      '"><div class="br-paper"><div>' +
      left +
      '</div><div>' +
      (read ? '<h3>出杯记录　' + made.size + ' / 15</h3>' : '') +
      right +
      '</div></div>' +
      back(act, read ? '合上配方簿' : '合上酒单') +
      '</div>'
    )
  }
  function seat(s: State, act: Act) {
    const p = s.barShift
    if (!p?.customer) return null
    const v = beverage(p.id)
    if (!v) return null
    const r = cupRecipe(v)
    const paid = p.phase === 'paid',
      tasted = p.phase === 'tasted'
    const options = rims(v)
    const drink = { ...r, customer: true, paid, tasted, rim: p.rim || r.rim }
    const speech = paid
      ? '“' + v.name + '，对吧？杯沿按单子来，还是换' + garnish[options.twist] + '？”'
      : tasted
        ? v.alcohol
          ? '“别勉强。杯子给我，今晚可别开车。”'
          : '“车上那位请往里走。嗯，说的是那块冰。”'
        : '“' + r.hint + '” ' + garnish[p.rim] + '朝着你。'
    const status = paid ? '正在备料' : tasted ? '还剩四分之三杯' : '满杯 · 还没喝'
    const bill =
      '<div class="br-bill br-chit"><strong>' +
      v.name +
      '</strong><small>' +
      (v.proof ? v.proof + '°' : '无酒精') +
      '　' +
      clock(p.at) +
      '</small><p>' +
      status +
      '</p><small>实付 ¥' +
      v.fee +
      '</small><span>' +
      methods[r.mix] +
      '</span></div>'
    const dress = (id: keyof typeof options) =>
      metal(
        act,
        'bar:watch:' + id,
        'rim.' + options[id],
        (id === 'house' ? '原配' : '换') + garnish[options[id]],
        'br-touch',
        'data-lift="rim"'
      )
    const receive = paid
      ? '<div class="br-choose">' + dress('house') + dress('twist') + '</div>'
      : act('barview:nose', '<span>闻一闻</span>', 'br-nose')
    const glass = act(
      paid ? 'barview:wait' : tasted ? 'bar:savor' : 'bar:sip',
      BarArt.service(drink) +
        '<span>' +
        (paid ? '选杯沿 · 3 分' : tasted ? '慢慢喝完 · 15 分' : '尝四分之一杯 · 1 分') +
        '</span>',
      'br-service',
      'data-lift="glass"'
    )
    const caution = v.alcohol ? Habits.sensation(s) || '喝酒不开车。' : '这杯只用果汁和苏打水。'
    const end = metal(act, 'bar:return', 'return', paid ? '撤单' : tasted ? '停杯' : '不喝了', 'br-end-cup')
    const pieces = metal(act, 'barview:route', 'coaster', '拼杯垫', 'br-tablegame')
    return {
      speech,
      html:
        '<div class="br-chair">' +
        bill +
        pieces +
        receive +
        glass +
        end +
        '<div class="br-call">' +
        caution +
        '</div></div>',
    }
  }
  function ticket(q: Ticket, cup: Cup, act: Act) {
    const phase = cup.phase,
      r = q.recipe
    const parts = Object.entries(phase === 'serve' || phase === 'ask' ? {} : (r[phase] ?? {}))
    const rows = parts
      .map(([k, n]) => {
        const now = cup.poured[k] || 0
        const status = now > n ? 'excess' : now === n ? 'made' : ''
        return (
          '<li class="' +
          status +
          '"><span>' +
          bottles[k][0] +
          '</span> <strong>' +
          now +
          ' / ' +
          quantity(k, n) +
          '</strong></li>'
        )
      })
      .join('')
    const shortList = parts
      .map(
        ([k, n]) =>
          '<span class="' +
          ((cup.poured[k] || 0) === n ? 'made' : '') +
          '">' +
          short(k) +
          ' ' +
          (cup.poured[k] || 0) +
          '/' +
          n +
          (bottles[k][2] || '') +
          '</span>'
      )
      .join(' ')
    const extras = Object.keys(cup.poured)
      .filter((k) => !Object.hasOwn(phase === 'serve' || phase === 'ask' ? {} : (r[phase] ?? {}), k))
      .map((k) => bottles[k][0] + ' ' + quantity(k, cup.poured[k]))
      .join('、')
    const method = phase === 'serve' || phase === 'top' ? '杯沿' : phase === 'prep' ? '轻捣' : methods[r.mix]
    const offset =
      phase === 'serve' || phase === 'top'
        ? ''
        : ' ' + Mixology.target(q, cup) + (phase === 'prep' ? ' 下' : units[r.mix])
    const finish = method + offset + ' · ' + garnish[q.rim]
    const extra = extras ? '<p class="excess">另有' + extras + '</p>' : ''
    return (
      '<div class="br-ticket br-chit' +
      (detail ? ' br-inspect' : '') +
      '">' +
      act(
        'barview:detail',
        '<b>' + q.drink.name + '</b> <small>0' + (q.number + 1) + ' / 03</small>',
        'br-title'
      ) +
      '<div class="br-compact">' +
      act('barview:detail', '<b>' + q.drink.name + '</b>　' + finish + '<br>' + shortList + extras) +
      '</div>' +
      '<div class="br-recipe"><em>' +
      (phase === 'ask' ? '' : stages[phase]) +
      '</em><ul>' +
      rows +
      '</ul>' +
      extra +
      '<p>' +
      finish +
      '</p><small>' +
      (detail ? formula(r) : r.hint) +
      '</small>' +
      act('barview:detail', detail ? '折起单子' : '翻看整张', 'br-fold') +
      '</div></div>'
    )
  }
  const units: Record<string, string> = { stir: ' 圈', shake: ' 拍', crush: ' 下', blend: ' 拍', build: ' 块冰' }
  const tools: Record<string, string> = { ...methods, crush: '轻捣' }
  const gestures: Record<string, string> = {
    stir: '沿杯壁转一圈',
    shake: '左右摇壶',
    blend: '先慢后快，按住搅打',
    build: '把冰拖进杯里',
    crush: '向下压一压',
  }
  function rack(q: Ticket, cup: Cup, act: Act) {
    const prep = cup.phase === 'prep',
      top = cup.phase === 'top'
    const phase = prep ? 'prep' : top ? 'top' : 'parts'
    const targets = q.recipe[phase] ?? {}
    const pick = Mixology.options(q, phase)
    const dose = Mixology.dose(cup.gauge)
    const k = dose?.key || held
    const occupied = Object.keys(cup.poured).length > 0
    const choose = (key: string) =>
      act(
        'barview:pick:' + key,
        art('bottle.' + key) + '<span><em>' + bottles[key][0] + '</em><i>' + short(key) + '</i></span>',
        'br-metal br-vial',
        'aria-label="' + bottles[key][0] + '" data-lift="stock" data-key="' + key + '"'
      )
    const bottlesOnShelf =
      '<div class="br-stock" style="--n:' + pick.length + '">' + pick.map(choose).join('') + '</div>'
    const jigger = act(
      dose ? 'bar:pour:' + cup.gauge : 'barview:jig',
      art('gauge') + '<span>' + (dose ? quantity(dose.key, dose.n) + ' · 入杯' : '量杯') + '</span>',
      'br-jig',
      'data-lift="jigger"'
    )
    const bowl = act(
      dose ? 'bar:pour:' + cup.gauge : 'barview:contents',
      art('bowl') + '<span>' + (dose ? '倒入' : top ? '成品杯' : '调杯') + '</span>',
      'br-beaker'
    )
    const spill = metal(act, 'bar:wash', 'wash', '洗杯', 'br-wash')
    if (k) {
      const unit = bottles[k][2] || 'ml'
      const max = unit === 'ml' ? 60 : 10
      const step = max === 60 ? 5 : 1
      const n = dose?.n || 0
      const action = dose ? 'bar:adjust:' : 'bar:gauge:'
      const ticks = Array.from({ length: max / step }, (_, i) => {
        const val = (i + 1) * step
        return act(
          action + k + '.' + val,
          '<span>' + val + '</span>',
          val === n ? 'at' : '',
          'aria-label="量取 ' + val + ' ' + unit + '" ' + (val === n ? 'disabled' : '')
        )
      }).join('')
      const key = metal(
        act,
        'barview:measure',
        'bottle.' + k,
        bottles[k][0],
        'br-hand',
        'data-lift="flow" data-key="' + k + '"'
      )
      const rest = act(dose ? 'bar:adjust' : 'barview:put', dose ? '倒空量杯' : '放回酒架', 'br-put')
      const notes = '<div class="br-scale"><span>刻度　' + unit + '</span><div>' + ticks + '</div></div>'
      const more = targets[k] - (cup.poured[k] || 0) > max
      const hint = n
        ? more
          ? '拖量杯至调杯，剩下的分次量。'
          : '拖量杯至调杯，或点量杯倒入。刻度可微调。'
        : unit === 'ml'
          ? '按住瓶身，上抬快、下压慢。松手停或点刻度。'
          : '按住添料，松手停。也可点刻度。'
      return { html: '<div class="br-measuring">' + key + notes + rest + jigger + bowl + '</div>', hint }
    }
    const table = (prep ? ['crush'] : Object.keys(methods))
      .map((method) =>
        metal(act, 'barview:tool:' + method, method, tools[method], 'br-implement', 'data-lift="implement"')
      )
      .join('')
    const items = top ? dressings(q, act, cup) : '<div class="br-tray">' + table + '</div>'
    const last = Object.entries(cup.poured).find(([key, n]) => n > (targets[key] || 0))
    const hint = last
      ? '杯里有' + bottles[last[0]][0] + ' ' + quantity(...last) + '。多放了可以洗杯。'
      : occupied
        ? top
          ? '核对最后补的份量，再取杯沿。'
          : '配齐再拿工具。点调杯能看杯里有什么。'
        : '拿一瓶，看单量酒。可以直接拖到量杯上方。'
    return { html: bottlesOnShelf + '<div class="br-mixmat">' + jigger + bowl + items + spill + '</div>', hint }
  }
  function handwork(q: Ticket, cup: Cup, act: Act, k: string) {
    const goal = Mixology.target(q, cup)
    const stop = Mixology.ready(q, cup)
    const remaining = goal - cup.power
    const strong =
      k === 'blend' ? '高速' : k === 'shake' ? '重摇' : k === 'stir' ? '快搅' : k === 'build' ? '夹两块' : '重压'
    const light =
      k === 'blend' ? '低速' : k === 'shake' ? '轻摇' : k === 'stir' ? '慢搅' : k === 'build' ? '夹一块' : '轻压'
    const ice =
      k === 'crush'
        ? ''
        : '<div class="br-ice">' +
          ['block', 'chips']
            .map((piece) =>
              metal(
                act,
                'bar:ice:' + k + '.' + piece,
                piece,
                piece === 'block' ? '方冰' : '碎冰',
                '',
                'data-lift="ice"' + (cup.ice === piece ? ' disabled' : '')
              )
            )
            .join('') +
          '</div>'
    if (k !== 'crush' && !cup.ice)
      return {
        html:
          '<div class="br-action br-cold">' +
          act('barview:put', '换一件工具', 'br-put') +
          ice +
          '<div class="br-filter">' +
          art('bowl') +
          '</div></div>',
        hint: '先拿冰。' + q.guest[0] + '说，“' + q.chill + '”',
      }
    const implement = metal(
      act,
      'bar:turn:' + k + '.1',
      k,
      light,
      'br-bigtool',
      'data-lift="move"' + (stop ? ' disabled' : '')
    )
    const control = stop ? '' : act('bar:turn:' + k + '.2', strong, 'br-strong')
    const meter = '<div class="br-needle">' + tools[k] + '　' + cup.power + ' / ' + goal + units[k] + '</div>'
    const finish = k === 'build' ? '落冰' : k === 'crush' ? '起杵' : '滤出'
    const out = stop
      ? act('bar:mix:' + k, art('bowl') + '<span>' + finish + '</span>', 'br-filter', 'data-lift="out"')
      : '<div class="br-filter">' + art('bowl') + '</div>'
    const cancel = cup.tool
      ? cup.ice && !cup.power
        ? metal(act, 'bar:lift', 'stir', '捞冰 · 1 分', 'br-reset br-lift')
        : metal(act, 'bar:wash', 'wash', '洗杯', 'br-reset')
      : act('barview:put', '换一件工具', 'br-put')
    const read =
      cup.ice && cup.ice !== q?.ice && cup.power === 0
        ? '客人摆了摆手。“' + q.chill + '” 还来得及换冰。'
        : cup.dull
          ? '冰碎得太细了。' + (stop ? '点杯' + finish + '，或洗杯重调。' : '')
          : stop
            ? '到火候了。提起或点一下调杯' + finish + '。'
            : remaining === 1
              ? '还差一' + units[k].trim() + '，轻一点。'
              : gestures[k] + '，也可以点动。'
    return {
      html:
        '<div class="br-action br-hand-' +
        k +
        '">' +
        implement +
        meter +
        out +
        control +
        cancel +
        (!cup.power ? ice : '') +
        '</div>',
      hint: read,
    }
  }
  function dressings(q: Ticket, act: Act, cup: Cup) {
    const set = new Set([q.rim, q.recipe.rim, 'orange', 'cherry', 'lime', 'olive'])
    const options = Object.keys(garnish).filter((k) => [...set].slice(0, 4).includes(k))
    return (
      '<div class="br-fruit">' +
      options
        .map((k) =>
          metal(
            act,
            'bar:dress:' + k,
            'rim.' + k,
            garnish[k],
            k === cup.rim ? 'br-picked' : '',
            'data-lift="rim"'
          )
        )
        .join('') +
      '</div>'
    )
  }
  function service(q: Ticket, cup: Cup, act: Act) {
    const glass = BarArt.drink({ ...q.recipe, rim: cup.rim || 'none' })
    if (!cup.rim || cup.trim) {
      return {
        html:
          '<div class="br-rimming"><div class="br-showdrink">' +
          glass +
          '</div>' +
          dressings(q, act, cup) +
          metal(act, 'bar:wash', 'wash', '洗杯', 'br-reset') +
          '</div>',
        hint: cup.trim ? '客人把杯子推回来了，换成' + garnish[q.rim] + '。' : '夹起装饰，拖到杯沿或点一下。',
      }
    }
    const roof = q.roof
    const dr = cup.prepared ? 0 : q.drift
    const obj = roof ? 'screen' : 'towel'
    const move = roof ? '转到托架' : '滑到杯垫'
    const action = metal(act, 'bar:prepare:' + obj, obj, roof ? '挡风 · 1 分' : '擦干 · 1 分', 'br-prep')
    const situation =
      dr === 0
        ? roof
          ? '挡风玻璃合上了。'
          : '吧台擦干了。'
        : roof
          ? '风会把转盘往' + (dr < 0 ? '左' : '右') + '推 ' + Math.abs(dr / 5) + ' 格。'
          : '台面有水，会多滑 ' + dr / 5 + ' 格。'
    const control = act(
      'bar:finish:0',
      glass + '<span>' + move + '</span>',
      'br-transfer',
      'data-lift="send" aria-label="' + move + '，方向键挪杯，回车放手"'
    )
    const dock = BarPixels.point(q, q.goal)
    const spot = BarPixels.point(q, cup.miss)
    const mark =
      cup.miss === null
        ? ''
        : '<div class="br-missed" style="--x:' + spot.x + '%;--y:' + spot.y + '%"><span>上回落点</span></div>'
    const lane =
      '<div class="br-track ' +
      (roof ? 'br-ring' : 'br-slideway') +
      '">' +
      art('lane') +
      '<div class="br-pad" style="--x:' +
      dock.x +
      '%;--y:' +
      dock.y +
      '%"><span>' +
      (roof ? '托架' : '杯垫') +
      '</span></div>' +
      mark +
      control +
      '</div>'
    const hint =
      (cup.miss === null ? '' : cup.miss < q.goal ? '差了点。' : '滑远了。') + situation + '拖杯或点落手处。'
    return { html: '<div class="br-delivery">' + lane + (cup.prepared ? '' : action) + '</div>', hint }
  }
  function station(q: Ticket, cup: Cup, act: Act) {
    if (cup.phase === 'ask') {
      return {
        html:
          '<div class="br-ask">' +
          q.choices
            .map((d) =>
              act(
                'bar:suggest:' + d.id,
                BarArt.drink(recipes[d.id]) +
                  '<b>' +
                  d.name +
                  '</b><small>' +
                  list(recipes[d.id].parts) +
                  '</small>',
                'br-item'
              )
            )
            .join('') +
          '</div>',
        hint: '指给客人看，问一句要 1 分钟。',
      }
    }
    const slip = ticket(q, cup, act)
    let station
    if (cup.error) {
      const lift = metal(act, 'bar:lift', 'stir', cup.phase === 'parts' ? '滤冰补料 · 1 分' : '补料 · 1 分')
      const advice =
        cup.phase === 'parts'
          ? '先滤出冰，缺什么补什么。'
          : cup.phase === 'prep'
            ? '补上漏放的料，再捣一下。'
            : '补够份量才能夹装饰。'
      station = {
        html:
          '<div class="br-spill">' +
          art('bowl') +
          '<p role="alert">' +
          cup.error +
          '</p>' +
          (cup.strain ? lift : '') +
          metal(act, 'bar:wash', 'wash', '倒掉重调 · 3 分') +
          '</div>',
        hint: cup.strain ? advice : '洗干净重调，客人还在等。',
      }
    } else if (cup.phase === 'serve' || cup.rim) station = service(q, cup, act)
    else if (cup.tool || tool) station = handwork(q, cup, act, cup.tool || tool)
    else station = rack(q, cup, act)
    return { html: slip + '<div class="br-worktop">' + station.html + '</div>', hint: station.hint }
  }
  const memories = [
    '上回说的那盏灯，后来给鸟在上头筑了窝。',
    '花没冻坏。报纸包三层，比我那条围巾还挡风。',
    '后来他真带了个朋友来。散场时，我弹了两遍安可。',
    '又是毛巾。今晚这一筐啊，全是你们酒吧的。',
    '河心那块浮冰还在。远看是只小船，近看像双拖鞋。',
    '今晚我拿了张旧图来。这扇窗，以前只值三笔。',
    '手套找着主人了。另一只还在他口袋里。',
    '听众说喜欢那几秒空白。其实是我的水杯打翻了。',
    '袖长总算合适了。他立刻把胳膊挽了起来。',
    '我冲了张照片。你看，楼下每一盏灯都有个影子。',
  ]
  function echo(s: State, q: Ticket) {
    const nights = new Set(
      s.l.entries
        .filter((e) => e.kind === 'wage' && e.id.startsWith('bar/' + s.loc + '/'))
        .map((e) => e.id.split('/')[2])
    )
    for (const day of nights) {
      const t = Number(day) * D + 18 * H
      if (s.t - t < 6 * H) continue
      const old = { ...s, t, barShift: undefined }
      if (Mixology.receipts(old).some((_, i) => Mixology.ticket(old, i)?.face === q.face)) return memories[q.face]
    }
    return q.guest[1]
  }
  function view(s: State, { act, row }: { act: Act; row: Act }): VenuePage {
    const place = Habits.bars[s.loc]
    if (!place) return ['酒吧', row('nav:habits', '查看酒吧位置')]
    const p = s.barShift,
      roof = s.loc === 3,
      bills = Mixology.receipts(s)
    const q = Mixology.ticket(s, bills.length)
    const cup = p && !p.customer && q ? (Mixology.replay(p, q)?.cup ?? null) : null
    const work = !!cup && !!q
    const guest = p?.customer ? seat(s, act) : null

    const weather = W.weather(s)
    const stop = Mixology.issue(s)
    const closed = !hours(s) && !p && !served
    const demo = !!served?.recipe?.demo
    const read = ['book', 'list', 'front', 'back', 'route'].includes(page)
    const talk = work
      ? cup.phase === 'ask'
        ? cup.hint
          ? '“我记起来了，叫' + q.drink.name + '。”'
          : q.clue
        : cup.trim
          ? '“能换成' + garnish[q.rim] + '吗？”'
          : cup.miss !== null
            ? '“这儿，手边这块。”'
            : q.request
      : guest?.speech
    const speaker = work ? q.guest[0] : served?.name || (closed ? '打烊' : '阿沫')
    const speech = served?.text || talk || (closed ? '木牌翻了面。今晚六点再来。' : conversations[s.loc][chatter])
    const face = work ? q.face : (served?.face ?? q?.face ?? (roof ? 7 : 0))
    const mood = cup?.stain
      ? 'spill'
      : cup?.error ||
          cup?.trim ||
          cup?.miss != null ||
          (cup?.ice && cup.ice !== q?.ice) ||
          (cup?.hint && cup.phase === 'ask')
        ? 'oops'
        : served?.face !== undefined
          ? (served.mood ?? '')
          : ''
    model = { q, cup, s, work, mood }
    let content
    if (work) {
      const fn = station(q, cup, act)
      content =
        fn.html +
        (cup.stain ? metal(act, 'bar:wipe', 'towel', '擦干袖口', 'br-cleanup') : '') +
        metal(act, 'bar:quit', 'apron', '交班', 'br-quit') +
        '<div class="br-call" role="status">' +
        (cup.stain ? '“哎，袖口湿了。” 拿干布来擦。' : fn.hint) +
        '</div>'
    } else if (page === 'route') content = puzzle(s, act)
    else if (page === 'list' || page === 'book') content = menu(s, act, page === 'book')
    else if (page === 'front' || page === 'back') content = spirit(page, act)
    else content = guest?.html || lobby(s, act, q, bills, stop, closed)
    const watch =
      '<div class="br-clock"><b>' +
      place.split(' · ')[1] +
      '</b> <time>' +
      clock(s.t) +
      '</time> <span>' +
      weather.sky +
      ' ' +
      weather.temp +
      '℃</span><small>' +
      (p ? '02:00 打烊' : place.split(' · ')[0]) +
      '</small></div>'
    const notes = work ? Workload.sensation(s) : Hydration.sensation(s)
    const lastCall = work && s.t % D < 2 * H && s.t % D >= H + 45 * 60
    const line =
      '<div class="br-dialog"><b>' + speaker + '</b><span aria-live="polite">' + speech + '</span></div>'
    const lights = roof ? '<div class="br-flight"></div>' : '<div class="br-train"></div>'
    const host = closed
      ? ''
      : '<div class="br-host">' + BarArt.actor(roof, motion === 'shake', demo, mood) + '</div>'
    const man = closed
      ? ''
      : act(
          work ? 'barview:listen' : 'barview:visitor',
          art('patron.' + face),
          'br-patron',
          'aria-label="听' + (work ? q.guest[0] : served?.name || q?.guest[0] || '客人') + '说话"'
        )
    const chat = closed || work || guest ? '' : act('barview:chat', '', 'br-catspot', 'aria-label="和阿沫聊两句"')
    const sign = '<div class="br-neon">' + (roof ? 'SKY' : 'PIER') + '</div>'
    const door = '<div class="br-door"><span>' + (closed ? '打 烊' : '营业中') + '</span></div>'
    const classes = [
      'br-room br-stage',
      work ? 'br-duty' : '',
      guest ? 'br-customer' : '',
      roof ? 'br-roof' : 'br-pier',
      closed ? 'br-closed' : '',
      read ? 'br-reading' : '',
      served?.face !== undefined ? 'br-gratitude' : '',
    ].join(' ')
    const body =
      '<div class="' +
      classes +
      '"><canvas class="br-place" aria-hidden="true"></canvas>' +
      lights +
      sign +
      host +
      man +
      chat +
      watch +
      line +
      content +
      (notes ? '<span class="br-feel">' + notes + '</span>' : '') +
      (lastCall ? '<span class="br-last">出杯要 3 分</span>' : '') +
      door +
      '</div>'
    return [place.split(' · ')[1], body]
  }
  function select(s: State, key: string, v = '') {
    const { q, cup } = model
    if (key === 'detail') detail = !detail
    if (key === 'listen' || key === 'visitor') {
      if (q)
        served = {
          name: q.guest[0],
          text: echo(s, q) + (cup ? ' ' + (cup.phase === 'ask' ? q.clue : q.request) : ''),
        }
      motion = 'nod'
    }
    if (cup && (key === 'jig' || key === 'contents')) {
      const poured = Object.entries(cup.poured)
        .map(([k, n]) => bottles[k][0] + ' ' + quantity(k, n))
        .join('，')
      served = { name: '调杯', text: poured || '杯子还是空的。先从酒架上拿一瓶。' }
    }
    if (key === 'wait') served = { name: '阿沫', text: '“要哪样？把它挪到小票上吧。”' }
    if (key === 'list') page = 'list'
    if (key === 'pick') held = v
    if (key === 'tool' && cup) {
      if (Object.keys(cup.poured).length) tool = v
      else served = { name: '阿沫', text: '“杯子还是空的。先量点料吧。”' }
    }
    if (key === 'put') held = tool = ''
    if (key === 'pick' || key === 'put' || (key === 'tool' && tool)) served = null
    if (key === 'measure') served = { name: '阿沫', text: '“按住瓶身慢慢倒，或直接点量杯的刻度。”' }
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
      if (!d) return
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
      if (!p?.customer) return
      const drink = beverage(p.id)
      if (!drink) return
      const r = cupRecipe(drink)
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
    if (key === 'menu' && served?.recipe?.demo) served = null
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
  function after(old: State, s: State, args: WorldCommand, events: readonly { title: string; text: string }[]) {
    const [cmd, key, v] = args
    if (s.barShift?.customer || old.barShift?.customer) {
      served = null
      page = 'menu'
      const p = s.barShift || old.barShift
      if (!p?.customer) return
      const d = beverage(p.id)
      if (!d) return
      const r = cupRecipe(d)
      motion = key === 'watch' ? r.mix : p.phase === 'paid' && s.barShift ? 'order' : roomText(key)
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
      motion = key === 'mix' ? roomText(v) : key
      if (key === 'take') {
        const q = Mixology.ticket(old)
        if (!q) return
        served = {
          name: q.guest[0],
          text: echo(old, q) + ' ' + (q.number ? q.clue : q.request),
        }
      }
      if (!['gauge', 'adjust'].includes(key) || (key === 'adjust' && !v)) held = ''
      if (key !== 'turn') tool = ''
      detail = false
      if (key === 'finish') flight = trajectory(Number(v))
      if (!s.barShift) {
        const q = Mixology.ticket(old)
        if (!q) return
        const success = events.find((e) => e.title === '出杯 · ' + q.drink.name)
        const cup = model.cup
        const mood = cup?.stain ? 'spill' : cup?.dull || !cup?.exact ? 'oops' : 'cheer'
        served = success
          ? { face: q.face, name: q.guest[0], text: success.text, recipe: { ...q.recipe, rim: q.rim }, mood }
          : { name: '收工', text: events.find((e) => e.title === '交还围裙')?.text || '围裙已经挂好了。' }
      }
    }
  }
  function trajectory(from: number) {
    const track = document.querySelector('.br-track')?.getBoundingClientRect()
    const glass = document.querySelector('.br-transfer svg')?.getBoundingClientRect()
    if (!track || !glass) return
    const { q, cup } = model
    if (!q || !cup) return
    const end = Mixology.landing(q, cup, from)
    const point = (n: number) => {
      const mark = BarPixels.point(q, n)
      return {
        x: track.left + (track.width * mark.x) / 100,
        y: track.top + (track.height * mark.y) / 100,
        size: Math.min(glass.width, glass.height),
      }
    }
    return [point(from), point((from + end) / 2), point(end)]
  }
  function land(stage: HTMLElement, signal: AbortSignal) {
    const glass = stage.querySelector('.br-souvenir svg,.br-transfer svg')
    if (!glass || !flight) return
    const r = glass.getBoundingClientRect()
    const size = Math.min(r.width, r.height)
    if (!size) return
    const pose = ({ x, y, size: width }: Point, tilt: number, offset: number) => ({
      transform:
        'translate(' +
        (x - r.x - r.width / 2) +
        'px,' +
        (y - r.bottom) +
        'px) scale(' +
        width / size +
        ') rotate(' +
        tilt +
        'deg)',
      offset,
    })
    const [from, via, to] = flight
    const dir = Math.sign(from.x - to.x)
    const anim = glass.animate(
      [
        pose(from, 2 * dir, 0),
        pose(via, -3 * dir, 0.17),
        pose(to, 4 * dir, 0.31),
        pose(to, 0, 0.47),
        { transform: 'translateY(-10px) rotate(1deg)', offset: 0.91 },
        { transform: 'none' },
      ],
      { duration: 540, easing: 'ease-in-out' }
    )
    const cancel = () => anim.cancel()
    stage.addEventListener('pointerdown', cancel, { signal, once: true })
    stage.addEventListener('keydown', cancel, { signal, once: true })
  }
  function gesturesOn(root: HTMLElement, play: Send, still: boolean, signal: AbortSignal) {
    const active = model
    const { q, cup, s } = active
    const find = (selector: string) => root.querySelector<HTMLElement>(selector)
    const track = find('.br-track')
    const send = find('.br-transfer')
    const call = find('.br-call')
    let offset = 0
    function position(n: number) {
      if (!send || !q) return
      offset = Math.max(0, Math.min(100, Math.round(n / 5) * 5))
      send.dataset.go = 'bar:finish:' + offset
      const spot = BarPixels.point(q, offset)
      send.style.setProperty('--x', spot.x + '%')
      send.style.setProperty('--y', spot.y + '%')
    }
    const place = (x: number) => {
      if (!track || !q) return
      const r = track.getBoundingClientRect()
      const t = Math.max(0, Math.min(1, ((x - r.left) / r.width - 0.06) / 0.88))
      position(q.roof ? (Math.acos(1 - 2 * t) * 100) / Math.PI : t * 100)
    }
    if (send && track) {
      position(0)
      track.addEventListener(
        'click',
        (e) => {
          if (closest(e.target, 'button')) return
          place(e.clientX)
          if (send.dataset.go) play(send.dataset.go)
        },
        { signal }
      )
    }
    const dial = find('.br-scale')
    if (dial)
      dial.addEventListener(
        'keydown',
        (e) => {
          const step = ['ArrowUp', 'ArrowRight'].includes(e.key)
            ? 1
            : ['ArrowDown', 'ArrowLeft'].includes(e.key)
              ? -1
              : 0
          if (!step) return
          e.preventDefault()
          if (!(e.target instanceof HTMLButtonElement)) return
          const marks = [...dial.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')]
          marks[Math.max(0, Math.min(marks.length - 1, marks.indexOf(e.target) + step))]?.focus()
        },
        { signal }
      )
    const canvas = root.querySelector<HTMLCanvasElement>('.br-jig canvas')
    const before = call?.textContent
    const note = (str?: string | null) => {
      if (call) call.textContent = str ?? ''
    }
    const over = (node: Element | null, x: number, y: number, extra = 16) => {
      if (!node) return false
      const r = node.getBoundingClientRect()
      return x >= r.left - extra && x <= r.right + extra && y >= r.top - extra && y <= r.bottom + extra
    }
    let drag: Drag | null = null,
      frame = 0,
      block = false
    const flow = (t: number) => {
      if (!drag?.pour || !canvas || !cup) return
      const { key } = drag
      const solid = !!bottles[key][2]
      const already = Mixology.dose(cup.gauge)?.n || 0
      if (!drag.last) drag.last = t
      const tilt = Math.max(0.38, Math.min(1.75, 1 - drag.dy / 110))
      drag.fill += Math.max(0, Math.min(48, t - drag.last)) * tilt
      drag.last = t
      const n = Math.min(
        solid ? 10 : 60,
        already + (1 + Math.floor(drag.fill / (solid ? 242 : 167))) * (solid ? 1 : 5)
      )
      if (n !== drag.n) {
        drag.n = n
        note(bottles[key][0] + '　' + quantity(key, n) + '　·　松手停')
        const p = CampPixel.create(canvas, 11, 64, 82)
        BarPixels.beaker(p, { ...active, cup: { ...cup, gauge: key + '.' + n } }, true)
      }
      drag.wet = !solid && drag.fill > 675 + 167 * ((60 - already) / 5 - 1)
      if (drag.wet) note('满了！酒从量杯沿溢出来了。')
      BarPixels.stream(root, canvas, key, tilt, t, drag.wet, still, n / (solid ? 10 : 60))
      frame = requestAnimationFrame(flow)
    }
    function flowing() {
      if (!drag || drag.pour) return
      drag.pour = true
      drag.el.classList.add('br-pouring')
      frame = requestAnimationFrame(flow)
    }
    function restore() {
      if (!drag) return
      cancelAnimationFrame(frame)
      drag.el.classList.remove('br-pouring', 'br-drag')
      drag.el.style.removeProperty('--dx')
      drag.el.style.removeProperty('--dy')
      find('.br-jet')?.remove()
      if (drag.pour && canvas) BarPixels.beaker(CampPixel.create(canvas, 11, 64, 82), active, true)
      if (drag.type === 'send') position(0)
      if (drag.el.hasPointerCapture(drag.id)) drag.el.releasePointerCapture(drag.id)
      note(before)
      drag = null
    }
    function start(el: HTMLElement, x: number, y: number, id: number) {
      const r = el.getBoundingClientRect()
      const type = el.dataset.lift ?? ''
      drag = {
        el,
        id,
        x,
        y,
        dx: 0,
        dy: 0,
        span: Math.min(r.width, r.height),
        area: 0,
        left: 0,
        right: 0,
        direction: 0,
        reversals: 0,
        pulse: 0,
        type,
        key: el.dataset.key ?? '',
        last: 0,
        fill: 0,
        n: 0,
        path: 0,
      }
      if (type === 'flow') flowing()
      if (type === 'move') {
        el.classList.add('br-drag')
        if (cup?.tool === 'blend') frame = requestAnimationFrame(pulse)
      }
    }
    function pulse(t: number) {
      if (!drag) return
      drag.pulse += drag.last ? Math.min(48, t - drag.last) : 0
      drag.last = t
      note(drag.pulse < 530 ? '低速 · 松手停' : '高速 · 松手停')
      frame = requestAnimationFrame(pulse)
    }
    function effort() {
      if (!drag) return 0
      const { span, dy, path, left, right, area, reversals, pulse } = drag
      const action = cup?.tool || tool
      if (action === 'stir') {
        const filled = Math.abs(area)
        if (filled < Math.min(520, span * 4)) return 0
        return filled > Math.min(4800, span * 33) && path > 110 ? 2 : 1
      }
      if (action === 'shake') {
        if (right - left < Math.min(26, span * 0.28)) return 0
        return reversals && path > Math.min(135, span * 1.5) ? 2 : 1
      }
      if (action === 'crush') return dy > Math.min(80, span * 0.6) ? 2 : dy > 16 ? 1 : 0
      if (action === 'blend') return pulse > 530 ? 2 : 1
      return 1
    }
    function stop(cancel: boolean) {
      if (!drag) return
      const { el, type, x, y, dx, dy, path, key } = drag
      const endX = x + dx,
        endY = y + dy
      const shake = type === 'move'
      const moved = path > 7
      const spill = type === 'stock' && drag.pour
      const empty = type === 'flow'
      let command
      if (!cancel) {
        const prior = Mixology.dose(cup?.gauge || '')?.n || 0
        const n =
          drag.n || (empty || spill ? Math.min(bottles[key][2] ? 10 : 60, prior + (bottles[key][2] ? 1 : 5)) : 0)
        if (drag.wet) command = 'bar:spill:' + key + '.60'
        else if ((empty || spill) && n && n !== prior)
          command = 'bar:' + (cup?.gauge ? 'adjust' : 'gauge') + ':' + key + '.' + n
        else if (moved && type === 'send' && over(track, endX, endY, 35)) command = send?.dataset.go
        else if (moved && type === 'out' && dy < -18) command = el.dataset.go
        else if (moved && type === 'ice' && over(find('.br-filter'), endX, endY, 36)) command = el.dataset.go
        else if (moved && type === 'jigger' && over(find('.br-beaker'), endX, endY, 28)) command = el.dataset.go
        else if (
          moved &&
          type === 'rim' &&
          (over(find('.br-showdrink,.br-beaker,.br-service'), endX, endY, 36) ||
            over(find('.br-bill'), endX, endY, 12))
        )
          command = el.dataset.go
        else if (moved && type === 'glass' && over(find('.br-end-cup'), endX, endY, 15)) command = 'bar:return'
        else if (moved && type === 'glass' && dy < -25 && s.barShift?.customer && s.barShift.phase !== 'paid')
          command = el.dataset.go
        else if (moved && type === 'implement' && over(find('.br-beaker'), endX, endY, 32))
          command = el.dataset.go
        else if (shake && (moved || drag.pulse > 150)) {
          const action = cup?.tool || tool
          const count = effort()
          if (count && (action !== 'build' || over(find('.br-filter'), endX, endY, 40)))
            command = 'bar:turn:' + action + '.' + count
        }
      }
      if (moved || empty || cancel || command) block = true
      restore()
      if (command) play(command)
      else if ((moved || empty) && !cancel)
        note(
          shake
            ? gestures[cup?.tool || tool] + '，或点工具。'
            : empty
              ? '量杯已满，先倒入调杯或调整刻度。'
              : '没放到手边，东西放回原位了。'
        )
    }
    root.addEventListener(
      'pointerdown',
      (e) => {
        if (!e.isPrimary || e.button !== 0 || drag) return
        block = false
        const el = closest(e.target, '[data-lift]:not(:disabled)')
        if (!el) return
        start(el, e.clientX, e.clientY, e.pointerId)
        el.setPointerCapture(e.pointerId)
      },
      { signal }
    )
    root.addEventListener(
      'pointermove',
      (e) => {
        if (!drag || e.pointerId !== drag.id) return
        const dx = e.clientX - drag.x,
          dy = e.clientY - drag.y
        if (drag.type === 'move') {
          drag.area += drag.dx * dy - drag.dy * dx
          drag.left = Math.min(drag.left, dx)
          drag.right = Math.max(drag.right, dx)
          const dir = Math.sign(dx - drag.dx)
          if (Math.abs(dx - drag.dx) > 2) {
            if (drag.direction && dir !== drag.direction) drag.reversals++
            drag.direction = dir
          }
        }
        drag.path += Math.hypot(dx - drag.dx, dy - drag.dy)
        drag.dx = dx
        drag.dy = dy
        if (drag.path < 7) return
        const { type, el } = drag
        if (type === 'send') return place(e.clientX)
        const overJig = type === 'stock' && over(find('.br-jig'), e.clientX, e.clientY, 36)
        if (overJig) {
          drag.dy = 0
          flowing()
        }
        if (type === 'stock' && drag.pour && !overJig) return stop(true)
        if (type === 'flow') return
        const action = cup?.tool || tool
        if (type === 'move' && action === 'blend') return
        if (type === 'move' && action !== 'build')
          note(tools[action] + '　' + effort() + units[action] + ' · 松手停')
        const grip = type === 'move' && action !== 'build'
        el.classList.add('br-drag')
        el.style.setProperty('--dx', (grip ? Math.max(-72, Math.min(72, dx)) : dx) + 'px')
        el.style.setProperty('--dy', (grip ? Math.max(-60, Math.min(65, dy)) : dy) + 'px')
      },
      { signal }
    )
    root.addEventListener(
      'pointerup',
      (e) => {
        if (drag?.id === e.pointerId) stop(!over(root, e.clientX, e.clientY, 0))
      },
      { signal }
    )
    root.addEventListener(
      'pointercancel',
      (e) => {
        if (drag?.id === e.pointerId) stop(true)
      },
      { signal }
    )
    root.addEventListener(
      'click',
      (e) => {
        if (block && e.detail) {
          e.stopPropagation()
          e.preventDefault()
          block = false
        }
      },
      { capture: true, signal }
    )
    root.addEventListener(
      'keydown',
      (e) => {
        if (e.target === send) {
          const d = ['ArrowLeft', 'ArrowDown'].includes(e.key)
            ? -5
            : ['ArrowRight', 'ArrowUp'].includes(e.key)
              ? 5
              : 0
          if (d) {
            e.preventDefault()
            position(offset + d)
          }
        } else if (closest(e.target, '.br-hand') && e.code === 'Space') {
          e.preventDefault()
          if (!drag && !e.repeat && e.target instanceof HTMLElement) start(e.target, 0, 0, -1)
        }
      },
      { signal }
    )
    root.addEventListener(
      'keyup',
      (e) => {
        if (e.code === 'Space' && drag?.id === -1) {
          e.preventDefault()
          stop(false)
        }
      },
      { signal }
    )
    window.addEventListener('blur', () => stop(true), { signal })
    window.addEventListener('pagehide', () => stop(true), { signal })
    document.addEventListener('freeze', () => stop(true), { signal })
    root.addEventListener(
      'lostpointercapture',
      (e) => {
        if (drag?.id === e.pointerId) stop(true)
      },
      { signal }
    )
    document.addEventListener(
      'visibilitychange',
      () => {
        if (document.hidden) stop(true)
      },
      { signal }
    )
    signal.addEventListener('abort', restore, { once: true })
  }
  function pause() {
    abort?.abort()
    resize?.disconnect()
  }
  function mount(same: boolean, still: boolean, _clock: VenueClock, play: Send) {
    pause()
    const stage = document.querySelector<HTMLElement>('.br-stage')
    if (!stage) return
    const m = model
    abort = new AbortController()
    const { signal } = abort
    const canvas = roomCanvas(stage, '.br-place')
    const paper = stage.querySelector<HTMLElement>('.br-ticket:not(.br-inspect)')
    const redraw = () => {
      if (signal.aborted || !stage.isConnected) return
      if (paper) stage.style.setProperty('--slip-height', paper.offsetHeight + 9 + 'px')
      BarPixels.interior(canvas, m.s, m.work)
    }
    const art = CampPixel.image(m.s.loc)
    if (!art.complete) art.addEventListener('load', redraw, { once: true, signal })
    redraw()
    BarPixels.paint(stage, m)
    resize = new ResizeObserver(redraw)
    resize.observe(stage)
    if (paper) resize.observe(paper)
    const reduced = still || matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!stage.closest('[inert]')) gesturesOn(stage, play, reduced, signal)
    if (!reduced) {
      if (!same && !m.s.barShift) stage.classList.add('br-arrive')
      if (!same) new Image().src = BarArt.film(m.s.loc === 3)
      if (motion) stage.classList.add('br-do-' + motion)
      if (motion === 'shake') BarArt.roll(stage)
      if (motion === 'finish') land(stage, signal)
      if (same) {
        const elapsed = performance.now() - openedAt
        for (const a of stage.getAnimations({ subtree: true }))
          if (a.effect?.getTiming().iterations === Infinity) a.currentTime = elapsed
      }
    }
    flight = motion = null
  }
  function request(s: State, args: readonly string[], { fee, confirm, show }: Dialog) {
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
    if (key === 'return' && p?.customer) {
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
  return Object.freeze({ enter, view, select, after, mount, request, pause })
}
