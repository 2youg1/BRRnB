import { roomText, type VenuePage } from './venue-views.ts'
import type { WorldCommand } from './commands'
import { CampPixel, type Pixels } from './camp-pixel.ts'
import { listener, closest, element, canvas, type Send } from './room-elements.ts'
import { clock as clockAt, date as dateAt, when } from './calendar.ts'
import { isMode, type State, type Cooking, type Mode, type Provisions } from './kitchen-state.ts'
import type { Good } from './grocer-state'
import type { WorldEvent } from './state'
import type { createStove, Pot } from './stove'
import type { createStoveArt } from './stove-art'
import type { createKitchen } from './kitchen'
import type { createGrocer } from './grocer'
type Stove = ReturnType<typeof createStove>
type Kitchen = ReturnType<typeof createKitchen>
type Plan = ReturnType<Kitchen['plan']>
type Meal = Exclude<Plan, { entry: null }>
type Part = Pot['food'][number]
type Lunch = ReturnType<Stove['lunches']>[number]
type Board = ReturnType<Stove['replay']>
type Point = { x: number; y: number }
type Session = {
  mode: Mode
  picks: number[]
  page: number
  box: string
  book: number
  glance: number
  notice: string
  held: string
  stopping: boolean
  thin: boolean
  measure: number
  drizzle: number
  trash: boolean
  action: string
  opened: number
  motion: number
  dropping: string
  error: boolean
  packet: number
  from?: (Point & { e?: Good }) | Part[] | null
}
type Drag = Point & {
  source: HTMLElement
  pointer: number
  id: string
  ghost?: HTMLCanvasElement
  measure?: number
}
type Weather = { temp: number; precip: number }
export type StoveFrame = {
  u: Session
  s: State
  q?: Cooking
  z: Board | null
  mode: Mode
  out: boolean
  weather: Weather
  box?: Lunch
  reason?: string
  el?: HTMLElement
  cancel?: () => void
  effect?: Pixels
  mobile: boolean
  w: number
  h: number
  top: number
  catX: number
  catY: number
  hostX: number
  stoveX: number
  stoveY: number
  zoom: number
  jug?: Point
  measures: Point[]
  block?: Point
  sink?: Point
  knife?: Point & { k: number }
  ladle?: Point
  lunch?: Point
}
type Frame = StoveFrame
type Hit = (
  id: string,
  a: string | null,
  x: number,
  y: number,
  w: number,
  h: number,
  label?: string,
  cls?: string,
  desc?: string,
  more?: string
) => void
type Clock = (ms: number) => State | boolean | void
type Services = {
  Stove: Stove
  Kitchen: Kitchen
  StoveArt: ReturnType<typeof createStoveArt>
  Provisions: Provisions
  Grocer: ReturnType<typeof createGrocer>
  htmlText(text: string): string
  W: {
    weather(s: State): Weather
    forecast(s: State): { sky: string }
    zones: readonly (readonly [string, ...unknown[]])[]
    road(s: State, from: number, to: number): { min: number }
  }
}
function pot(z: Board | null) {
  if (!z || z.cell) throw new Error('锅不在炉边。')
  return z
}
const burning = (z: Board | null) => !!(z && !z.cell && z.fire)
export function createStoveRoom(services: Services) {
  const S = services.Stove,
    K = services.Kitchen,
    A = services.StoveArt
  const weight = (n: number) => n + ' g'
  const volume = (n: number) => n + ' mL'
  const packet = (p: Pot, i: number, n: number) =>
    (p.oil?.i === i ? '' : i + '-') + Math.min(p.food[i].e.grams - p.food[i].poured, n)
  const levels = ['关火', '小火', '中火', '大火']
  const modes: Mode[] = ['tap', 'bench', 'pot', 'pan', 'van']
  const title = { bench: '共享灶', pan: '小炒', pot: '炖锅', van: '电煮', tap: '热水' }
  const price = (n: number) => '¥' + Number(n.toFixed(2))
  const at = (p: Pot, place: Part['where']) => S.at(p, place)
  const hot = (q: { mode: string }) => q.mode === 'pan' || q.mode === 'pot'
  const get = (id: string) => {
    const entry = services.Provisions.item(id)
    if (!entry) throw new Error('食袋里找不到这件。')
    return entry
  }
  const served = (r?: Lunch) => {
    if (!r) return []
    return 'ids' in r ? r.ids.map((id) => ({ e: get(id) })) : [{ e: r.entry }]
  }
  const part = (l: Part) => l.e.name.replace(/^散装|^新鲜|^带泥|^本地|^速冻|^冷冻/, '')
  const small = (s: string) => '<small>' + s + '</small>'
  const handout = (q: Meal) =>
    q.vessel
      ? '留锅'
      : q.bowl
        ? get(q.bowl).name
        : q.packageFee
          ? '餐盒 ¥2'
          : q.spend.includes('d37')
            ? '铝箔餐盒'
            : '自带杯'
  const power = (q: Plan) =>
    q.cell ? '储能 ' + q.cell + ' 格' : q.fuel ? '燃料 ' + q.fuel + ' 格' : q.mode === 'tap' ? '热水一杯' : ''
  const quote = (q: Meal) =>
    [
      q.entry.name,
      power(q),
      q.water ? '壶水一杯' : '',
      ...q.spend.map((id) => get(id).name),
      q.vessel ? '留锅' : q.bowl ? get(q.bowl).name : '',
      q.packageFee ? '餐盒 ¥2' : '',
      '约 ' + q.min + ' 分钟',
      price(q.fee),
      '开封后不退料',
    ]
      .filter(Boolean)
      .join(' · ')
  let session: Session,
    model: Frame,
    cleanup: (() => void) | null,
    checkpoint: Clock | null,
    flush: (() => void) | null,
    routeKey = '',
    carry = 0
  function route(entry: string) {
    routeKey = entry
  }
  function pause() {
    flush?.()
    cleanup?.()
    carry = 0
  }
  function enter(s: State) {
    pause()
    const labels = S.lots(s)
    const [method, ...other] = routeKey.split('-')
    const chosen = isMode(method)
    const ids = chosen ? other : [method, ...other]
    const picks = [
      ...new Set(
        ids
          .map((id) => s.pantry?.lots.find((l) => l.key === id && l.until > s.t && K.ingredients(get(id)))?.id)
          .filter((v) => v !== undefined)
      ),
    ].slice(0, 4)
    const first = labels.find((l) => l.id === picks[0])
    const ticket = services.Grocer.water(s)
    const mode = chosen
      ? method
      : first && get(first.key).steep && !ticket.reason
        ? 'tap'
        : K.publicStoves.includes(s.loc)
          ? 'bench'
          : services.Provisions.has(s, 'd13') && services.Provisions.has(s, 'd17')
            ? 'van'
            : K.outdoor.includes(s.loc)
              ? 'pot'
              : 'bench'
    const box = S.lunches(s).find((l) => l.key === routeKey)
    session = {
      packet: 0,
      mode,
      picks,
      page: 0,
      box: box?.key || '',
      book: 0,
      glance: 0,
      notice: '',
      held: '',
      stopping: false,
      thin: false,
      measure: 250,
      drizzle: 5,
      trash: false,
      action: '',
      opened: performance.now(),
      motion: 0,
      dropping: '',
      error: false,
    }
    routeKey = ''
  }
  function view(s: State): VenuePage {
    const q = s.cooking
    const mode = q?.mode || session.mode
    model = {
      mobile: false,
      w: 0,
      h: 0,
      top: 0,
      catX: 0,
      catY: 0,
      hostX: 0,
      stoveX: 0,
      stoveY: 0,
      zoom: 1,
      measures: [],
      s,
      q,
      z: q ? S.replay(q) : null,
      mode,
      out: hot({ mode }) || mode === 'van',
      weather: services.W.weather(s),
      u: session,
    }
    return [
      '炉边 · 做一顿饭',
      '<div class="st-kitchen"><canvas class="st-main" aria-hidden="true"></canvas><canvas class="st-fx" aria-hidden="true"></canvas><div class="st-hits"></div><div class="st-bottom" role="status"></div></div>',
    ]
  }
  function talk(m: Frame) {
    const { u, s, q, z } = m
    const f = K.wash(s)
    if (m.out)
      return ['风罩边缘敲得咔哒响。', '储能箱和手机有各自的脾气。', '炉架上刻着几个字。“关火，看风，再走。”'][
        u.glance++ % 3
      ]
    if (z && !z.cell && S.saved(z)) return '阿玉　钟上挂的绿珠，一颗能省一分钟。可别让火白烧。'
    if (z && !z.cell && S.simmering(z)) return '阿玉　冒细泡了。趁这会儿洗菜，省出几分钟好赶早班车。'
    const lines = [
      z && !z.cell && z.dirty === 2
        ? '阿玉　切过生肉的砧板，别往上放熟的！'
        : z && !z.cell && z.covered
          ? '阿玉　听见盖子响就把火收小点。'
          : '阿玉　借灶八块。手里没盒的，我这儿有。',
      s.loc === 0
        ? '阿玉　上回有人把锅铲带进厂了。下班拿回来，铲口打了个斜角。'
        : '阿玉　别照着窗外那位的眼神放盐。它替鱼说话的。',
      q?.mode === 'tap'
        ? '阿玉　泡面叉子卡在杯沿，外头的风就掀不开了。'
        : '阿玉　先下米再切菜。一锅焖好，手里的刀早洗干净了。',
      !f.reason ? '阿玉　水槽借你，别把锅里那层油留给我。' : '阿玉　今早开锅，青葱竟然又长高一截。',
      '阿玉　大半夜把饭烧糊的那个，今晚带了两份米。',
    ]
    return lines[u.glance++ % lines.length]
  }
  function select(s: State, a: string, b = '') {
    const u = session
    const prior = u.held
    u.held = u.notice = ''
    u.error = false
    u.action = a
    u.motion = performance.now()
    u.dropping = b
    u.stopping = a === 'stop' && !u.stopping
    u.trash = a === 'trash' && !u.trash
    if (a === 'person') u.notice = talk(model)
    else if (a === 'cat')
      u.notice = ['隔着一层玻璃，它跟着勺子转头。', '爪子按在“禁止投喂”的纸条上。', '锅是空的。它不肯信。'][
        u.glance++ % 3
      ]
    else if (a === 'mode' && isMode(b)) {
      u.mode = b
      u.box = ''
      u.notice = details(s, b)
    } else if (a === 'pick') {
      const lot = S.lots(s).find((l) => l.id === Number(b))
      if (!lot) return
      u.box = ''
      const old = u.picks.find((i) => s.pantry?.lots.find((v) => v.id === i)?.key === lot.key)
      if (old) u.picks = u.picks.filter((i) => i !== old)
      if (old !== lot.id && u.picks.length < 4) {
        u.picks.push(lot.id)
        u.notice = S.label(lot)
      } else u.notice = old === lot.id ? '原封放回袋里。' : '一人锅最多摆四样料。'
    } else if (a === 'page') u.page = Number(b)
    else if (a === 'lunch') {
      u.box = b
      u.book = Math.max(
        0,
        S.lunches(s).findIndex((l) => l.key === b)
      )
    } else if (a === 'turnpage') {
      const list = S.lunches(s)
      u.book = (u.book + Number(b) + list.length) % list.length
      u.box = list[u.book].key
    } else if (a === 'tray') {
      u.notice = u.picks.length ? '再碰一下食袋里的那份，原封放回。' : '托盘是空的。把食材从食袋拖过来。'
    } else if (a === 'cost') u.notice = model.reason || details(s, u.mode)
    else if (a === 'inspect') u.notice = b === 'wash' ? K.wash(s).reason : K.charge(s).reason
    else if (a === 'measure') {
      u.held = 'jug'
      if (b) u.measure = Number(b)
      else if (prior === 'jug') u.measure = u.measure >= 500 - pot(model.z).drawn ? 50 : u.measure + 50
      u.notice = '量杯 ' + volume(u.measure) + '。上下推杯量水，往锅里倒。'
    } else if (a === 'oil') {
      u.held = 'oil'
      const part = pot(model.z).food[+b]
      const left = part.e.grams - part.poured
      u.drizzle =
        prior === 'oil' && u.packet === +b
          ? u.drizzle >= left
            ? Math.min(left, 5)
            : Math.min(left, u.drizzle + 5)
          : Math.min(left, 5)
      u.packet = +b
      u.notice = part.e.name + ' · 挤 ' + weight(u.drizzle) + '。再捏一下多挤点，点锅沿淋进去。'
    } else if (a === 'blade') {
      u.thin = !u.thin
      u.notice = u.thin ? '往下走刀，切薄片。' : '横过刀背，留大块。'
    } else if (a === 'stop')
      u.notice = u.stopping
        ? s.cooking?.kind
          ? '用过的耗材和费用不退。再按一次收工。'
          : '食材和耗材全不退。再按一次倒掉。'
        : ''
    else if (a === 'trash') u.notice = u.trash ? '要把这一盒倒掉吗？再按一次清空。' : ''
    else if (a === 'watch') u.notice = '定时器断火后，先看看饭。'
    else if (a === 'help') u.notice = hint(model)
  }
  function after(old: State, s: State, args: WorldCommand, events: readonly WorldEvent[]) {
    const u = session
    const a = roomText(args[1]),
      b = roomText(args[2])
    if (args[0] === 'platform' && a === 'eat') {
      u.notice = events.at(-1)?.text || ''
      u.box = ''
      return
    }
    if (args[0] !== 'kitchen') return
    u.held = u.notice = ''
    u.error = u.stopping = u.trash = false
    u.action = a
    u.motion = performance.now()
    u.dropping = b
    u.from = null
    if (model?.z && !model.z.cell && a === 'drop') {
      const part = pot(model.z).food[+b]
      u.from = part.where === 'block' ? model.block : model.measures?.[part.i]
    }
    if (model?.z && !model.z.cell && a === 'pack') {
      u.from = at(model.z, 'pot').filter((l) => b === 'all' || l.i === +b)
    }
    if (model?.z && !model.z.cell && a === 'oil') {
      const i = b.includes('-') ? +b[0] : (model.z.oil?.i ?? 0)
      u.from = { ...model.measures[i], e: model.z.food[i].e }
    }
    if (old.cooking?.id !== s.cooking?.id) {
      carry = 0
      u.picks = []
      u.page = 0
      u.box = ''
      u.measure = 250
      u.drizzle = 5
      u.opened = performance.now()
    }
    if (s.cooking) {
      const p = S.replay(s.cooking)
      if (p.cell) return
      if (a === 'pour') u.measure = Math.min(250, 500 - p.drawn)
      if (a === 'oil') u.drizzle = 5
      if (a === 'rinse') u.notice = p.food[+b].rice ? '浑水倒净，米粒留在手里。' : '叶子洗净了，水珠还在往下滚。'
      if (a === 'cut') u.notice = b === 'thin' ? '刀背一推，薄片散开了。' : '切成大块。往锅里拨。'
      if (a === 'scour') u.notice = '砧板抹净。刀口冲过了。'
      if (S.saved(p) && model?.z && !model.z.cell && S.saved(p) > S.saved(model.z))
        u.notice = '钟边多了颗绿珠。趁焖煮备料，能早 ' + S.saved(p) + ' 分钟收锅。'
      if (a === 'pack')
        u.notice = at(p, 'pot').length
          ? '这边先盛起来了，余下的还在锅里。'
          : p.tap
            ? '杯沿卡紧了，小心热。'
            : '饭都盛好了。'
    } else {
      if (a === 'seal' && old.cooking)
        u.box = old.cooking.kind === 'steam' ? old.cooking.key : old.cooking.kind ? '' : 'k' + old.cooking.id
      if (a === 'eat' || a === 'discard') u.box = ''
      u.notice = events.at(-1)?.text || ''
    }
  }
  function details(s: State, mode: Mode) {
    if (mode === 'tap') {
      const q = services.Grocer.water(s)
      return '店内热水 · ' + (q.reason || '小票还可接 ' + q.uses + ' 杯。')
    }
    if (mode === 'bench') return '共享灶 06–21 时 · 借灶 ¥8，缺餐具 ¥1、缺盒 ¥2。'
    if (mode === 'van') return '空车停车电煮 · 独立储能 ' + (s.provisions?.cells || 0) + ' 格，严禁明火。'
    return (
      '露天灶位 06–20 时 · ' +
      (mode === 'pan' ? '两样主料起炒。' : '炖煮、焖饭。') +
      ' 燃料 ' +
      (s.provisions?.fuel || 0) +
      ' 格，备用 ' +
      services.Provisions.qty(s, 'd16') +
      ' 罐。'
    )
  }
  function hint(m: Frame) {
    const { q, z: p, reason, u, box } = m
    if (!q || !p)
      return box
        ? box.condition || '出锅和下单时间照旧。'
        : reason || (u.picks.length ? '托盘里的料齐了，压下夹子开封。' : '从袋里挑一到四样，摆上托盘。')
    if (p.cell)
      return !p.plugged
        ? '拿起线头，接到墙上。'
        : p.fed
          ? '绿灯亮了，拔线带走。'
          : '独立储能箱 · 按开关付 ¥9，补电 ' + q.min + ' 分钟。'
    if (p.wash)
      return !p.wet
        ? '打开水龙头，泡软锅底。'
        : p.brushed === 15
          ? '水冲清了。取下架子上的干布。'
          : '拿百洁布擦掉锅底的油斑。'
    if (p.steam) {
      if (!S.loaded(p)) return '揭开每个盒角，送进蒸笼。'
      if (p.water < p.mark) return '量杯往底槽注到 ' + volume(p.mark) + ' 的刻线。'
      if (S.canTurn(p, q)) return '铃响了。开盖，托住蒸格转半圈。'
      if (!p.left) return p.covered ? '汽散了，揭盖。' : '饭热了，戴隔热手套把整批取下来。'
      if (!p.covered) return '合上蒸笼盖。'
      return p.fire ? '水在沸，蒸笼冒汽了。转一下闹钟，听铃。' : '蒸笼已合好，拧开气阀。'
    }
    const pot = at(p, 'pot'),
      board = S.block(p)
    if (p.drawn === 500 && p.water < p.retain) return '杯底也空了，剩下这点汤装不成一餐。'
    if (p.singe && p.fire) return '闻到焦味了！收火，铲起锅底。'
    if (p.water < p.retain && p.drawn && p.fire) return '汤快收干了，关小火，揭盖补水。'
    if (p.stuck >= 4 && p.fire) return '铲子发涩，锅底粘住了。'
    if (p.heat >= 99 && p.fire === 3) return p.covered ? '锅盖在跳，汤快顶出来了！' : '气泡翻上来了，火开得够旺。'
    if (at(p, 'box').length === p.food.length)
      return p.dirty
        ? '饭盛好了，把砧板上的菜汁冲掉。'
        : p.tap
          ? '盖紧杯盖，小心烫。'
          : !q.kind && q.vessel
            ? '底下垫块布，把锅端走。'
            : '把饭盒扣紧，收拾灶台。'
    if (!p.left && (!pot.every(S.ready) || at(p, 'tray').length || board))
      return p.extra || p.tap ? '断火后还有夹生的料，这份没法带走。' : '定时器跳了，换掉旧签还能续火六分钟。'
    if (board) return S.pending(board) ? '在料上划刀。横切留块，往下切片。也能点砧板。' : '把砧板上的料拨进锅里。'
    if (p.dirty === 2) return '切过生鲜的砧板要先洗净。'
    if (S.simmering(p) && at(p, 'tray').length) return '汤冒细泡了。趁焖煮洗切、衬盒，能早点收锅。'
    if (pot.length && pot.every((l) => l.spice) && at(p, 'tray').some((l) => !l.spice))
      return '锅里只有调味料。主料还在盘子里。'
    if (pot.length && pot.every(S.ready)) {
      if (p.covered) return '香气从锅盖缝里钻出来了。揭盖看看。'
      if (!p.stirred) return '料熟了。用勺子翻匀。'
      if (!p.lined) return '饭盒还叠着，先把它撑开。'
      if (!at(p, 'tray').length)
        return p.tap
          ? p.fire
            ? '浸透了，拧旋钮停泡。'
            : '把杯子放上杯托。'
          : p.fire
            ? '料熟透了，先关火。'
            : '锅里的料可以盛了。'
    }
    if (!pot.length && p.grease && at(p, 'tray').length) return '油沿着锅底散开了。拿主料过来。'
    if (!pot.length && !at(p, 'box').length) {
      if (p.tap) return '撕开包装，倒进杯里。'
      if (p.pan && p.oil && !p.grease) return '捏一捏油袋，先给锅底淋点油。'
      return '菜先过水，肉放砧板。干面可以直接下锅。'
    }
    if (!p.pan && p.water < p.retain) return '锅边水线 ' + volume(p.mark) + '。上下推杯量水，倒进锅里。'
    if (!p.fire && p.left) return '锅里还是凉的。拧动旋钮。'
    if (p.fire) return p.pan ? '听锅里响，推勺翻面。' : '汤在煨着。腾出手洗切，或把闹钟拧过几分钟。'
    return '还有东西没收进饭盒。'
  }
  function reject(text: string) {
    if (!model?.el?.isConnected) return false
    session.notice = text
    session.error = true
    bottom(model)
    return true
  }
  function bottom(m: Frame, t = '') {
    if (!m.el) return
    const note = element(m.el, '.st-bottom')
    const { u, z } = m
    const warn = z && !z.cell && z.fire && (z.singe || z.stuck >= 4 || (z.heat >= 99 && z.fire === 3))
    note.classList.toggle('st-error', !!(u.error || warn))
    note.textContent = t || (!u.error && !u.stopping && warn ? '' : u.notice) || hint(m)
  }
  function layout(m: Frame, p: Pixels) {
    const buf: string[] = []
    const spot: Hit = (id, a, x, y, w, h, label = '', cls = '', desc = '', more = '') => {
      const tag = a ? 'button' : 'div'
      const action = a
        ? ' data-go="' +
          (a.startsWith('@') ? 'kitchenview:' + a.slice(1) : a.startsWith('#') ? a.slice(1) : 'kitchen:' + a) +
          '"'
        : ''
      const tip = desc
        ? ' aria-label="' + services.htmlText(desc) + '" data-tip="' + services.htmlText(desc) + '"'
        : ''
      buf.push(
        '<' +
          tag +
          ' class="st-hit ' +
          cls +
          '" data-spot="' +
          id +
          '"' +
          action +
          tip +
          ' style="left:' +
          (x / p.w) * 100 +
          '%;top:' +
          (y / p.h) * 100 +
          '%;width:' +
          (w / p.w) * 100 +
          '%;height:' +
          (h / p.h) * 100 +
          '%" ' +
          more +
          '>' +
          (label ? '<span>' + label + '</span>' : '') +
          '</' +
          tag +
          '>'
      )
    }
    const { s, q, z, u, top: y } = m
    const title =
      q?.kind === 'cell' ? '储能箱' : q?.kind === 'steam' ? '回热' : q?.kind === 'wash' ? '洗锅' : K.names[m.mode]
    buf.push(
      '<div class="st-place"><b>' +
        services.W.zones[s.loc][0] +
        ' · ' +
        title +
        '</b><time>' +
        clockAt(s.t) +
        '</time><em>' +
        m.weather.temp +
        '° ' +
        services.W.forecast(s).sky +
        '</em><i>' +
        price(s.l.cash / 100) +
        '</i></div>'
    )
    if (q && z)
      buf.push(
        '<button class="st-quit" data-spot="stop" data-go="' +
          (z.cell || u.stopping ? 'kitchen:stop:' + q.id : 'kitchenview:stop') +
          '">' +
          (z.cell
            ? z.fed
              ? '拔回'
              : '放回'
            : u.stopping
              ? q.kind
                ? '不退费 · 结束'
                : '倒掉 · 不退料'
              : '收工') +
          '</button>'
      )
    spot('cat', '@cat', m.catX - 18, m.catY - 32, 52, 35, '', '', m.out ? '栏杆上的猫' : '窗台上的猫')
    spot('person', '@person', m.hostX - 33, y - 82, 65, 65, '', '', m.out ? '看看风罩' : '问问阿玉')
    if (!q || !z) market(p, m, spot)
    else if (z.cell) charging(p, m, spot)
    else if (z.wash) washing(p, m, spot)
    else cooking(p, m, spot)
    return buf.join('')
  }
  function market(p: Pixels, m: Frame, hit: Hit) {
    const { s, u, mobile: n, top: y } = m
    const { w, h } = p
    const z = S.lots(s)
    const size = n ? 4 : 6
    const pages = Math.max(1, Math.ceil(z.length / size))
    u.page = Math.min(pages - 1, u.page)
    const boxes = S.lunches(s)
    const box = (m.box = boxes.find((l) => l.key === u.box))
    const ids = S.byBatch(s, u.picks).filter((id) => id !== undefined)
    const q = K.plan(s, u.mode, ids, u.picks)
    const back = w * (n ? 0.98 : 0.88)
    const gap = back / 5
    const scale = Math.min(gap * 0.86, n ? 76 : 91)
    for (const [i, id] of modes.entries()) {
      const x = (w - back) / 2 + (i + 0.5) * gap
      const selected = id === u.mode && !box
      A.kettle(p, x, y + (n ? 10 : 12), scale, id, selected)
      hit(
        'stove' + id,
        '@mode:' + id,
        x - gap * 0.48,
        y - (n ? 14 : 20),
        gap * 0.96,
        n ? 63 : 75,
        n ? title[id] : K.names[id],
        'st-base' + (selected ? ' st-gold' : ''),
        details(s, id)
      )
    }
    const v = y + (n ? 57 : 66)
    const foot = h - (n ? 56 : 31)
    const bw = n ? w - 18 : Math.round(w * 0.397),
      bh = n ? Math.round((foot - v - 10) * 0.424) : foot - v
    const bx = n ? 9 : 13
    const tx = n ? 9 : bx + bw + 11,
      ty = n ? v + bh + 10 : v,
      tw = n ? bw : Math.round(w * 0.316),
      th = n ? foot - ty - 72 : bh
    A.cloth(p, bx, v, bw, bh)
    const line = n ? 25 : 20
    const inner = bw - 30
    hit(
      'bag',
      null,
      bx + 10,
      v + 2,
      bw - 20,
      line,
      '食袋 · ' + (z.length ? '按包装标期排列' : '空着'),
      'st-center st-text'
    )
    if (pages > 1) {
      hit('prev', '@page:' + ((u.page + pages - 1) % pages), bx, v - 2, 41, line + 8, '◀', 'st-center', '上一层')
      hit(
        'next',
        '@page:' + ((u.page + 1) % pages),
        bx + bw - 49,
        v - 2,
        47,
        line + 8,
        u.page + 1 + '/' + pages + ' ▶',
        'st-center',
        '下一层'
      )
    }
    if (!z.length) {
      A.slip(p, bx + bw * 0.21, v + bh * 0.35, bw * 0.58, bh * 0.41)
      hit(
        'shop',
        '#nav:aisle:shop',
        bx + bw * 0.21,
        v + bh * 0.35,
        bw * 0.58,
        bh * 0.41,
        '便利店 →' + small('挑一份主料'),
        'st-paper'
      )
    }
    const cols = n ? 2 : 3,
      dx = inner / cols,
      dy = (bh - line - 11) / 2
    z.slice(u.page * size, u.page * size + size).forEach((l, i) => {
      const x = bx + 15 + dx * (i % cols),
        yy = v + line + dy * Math.floor(i / cols)
      const picked = u.picks.includes(l.id),
        e = get(l.key)
      const width = Math.min(dx * 0.69, dy * 0.84, 53)
      const xx = x + dx * (n ? 0.23 : 0.5),
        vv = yy + dy * (n ? 0.51 : 0.34)
      A.shade(p, xx, vv + width * 0.28, width * 0.36, 3)
      A.ingredient(p, e, xx, vv, width)
      if (l.red) {
        p.rect(xx + width * 0.3, vv - width * 0.33, 10, 11, '#c73928')
        p.rect(xx + width * 0.3 + 2, vv - width * 0.33 + 2, 6, 3, '#fed68b')
      }
      const tag = (picked ? '✓ ' : l.red ? '红签 ' : '') + e.name + (l.qty > 1 ? ' ×' + l.qty : '')
      const date = clockAt(l.printed)
      const when = dateAt(l.printed).md.replace('月', '/').replace('日', '')
      hit(
        'lot' + l.id,
        '@pick:' + l.id,
        x,
        yy,
        dx,
        dy,
        tag + small((l.red ? '临期 ' : '') + when + ' ' + date),
        'st-lot ' + (n ? 'st-side ' : '') + (picked ? 'st-picked' : ''),
        S.label(l),
        'aria-pressed="' + picked + '"'
      )
    })
    if (box) lunchView(p, m, hit, tx, ty, tw, th, boxes)
    else {
      A.board(p, tx, ty, tw, th)
      const picked = ids.length
      const hint = !picked ? K.issue(s, u.mode, 12) : q.reason
      m.reason = hint
      const x = tx + 9,
        y = ty + 5,
        a = tw - 18,
        b = th * 0.39
      if (!picked) {
        p.ellipse(tx + tw / 2, y + b * 0.53, Math.round(a * 0.43), Math.round(b * 0.45), '#67342980')
        p.ellipse(tx + tw / 2, y + b * 0.5, Math.round(a * 0.4), Math.round(b * 0.42), '#a26040')
        p.ellipse(tx + tw / 2, y + b * 0.5, Math.round(a * 0.38), Math.round(b * 0.35), '#713d31')
        hit('tray', '@tray', x, y, a, b, '拿料到托盘', 'st-center st-text')
      } else {
        hit('tray', '@tray', x, y, a, b, '', '', '托盘')
        u.picks.forEach((id, i) => {
          const cx = x + ((i + 0.5) * a) / picked
          A.ingredient(p, get(ids[i]), cx, y + b * 0.46, Math.min((a / picked) * 0.95, b * 1.15))
          hit(
            'pick' + id,
            '@pick:' + id,
            x + (i * a) / picked,
            y,
            a / picked,
            b,
            '',
            '',
            get(ids[i]).name + ' · 放回食袋'
          )
        })
      }
      const info = hint || (!picked ? details(s, u.mode) : '')
      A.slip(p, x, ty + th * 0.46, a, th * 0.48)
      if (info || !q.entry) {
        const zones = u.mode === 'bench' ? K.publicStoves : hot({ mode: u.mode }) ? K.outdoor : []
        const to =
          zones.length && !zones.includes(s.loc)
            ? [...zones].sort((a, b) => services.W.road(s, s.loc, a).min - services.W.road(s, s.loc, b).min)[0]
            : undefined
        hit(
          'quote',
          to === undefined ? '@cost' : '#nav:area:' + to,
          x,
          ty + th * 0.46,
          a,
          th * 0.48,
          info + (to === undefined ? '' : small('→ ' + services.W.zones[to][0])),
          'st-paper',
          info
        )
      } else {
        const cost = (power(q) ? power(q) + ' · ' : '') + price(q.fee) + ' · ' + q.min + ' 分钟'
        const tag = q.entry.name + small(cost) + '<strong>压签开封 · 不退料</strong>'
        hit(
          'hire',
          'hire:' + u.mode + '-' + u.picks.join('-'),
          x,
          ty + th * 0.46,
          a,
          th * 0.48,
          tag,
          'st-paper',
          quote(q)
        )
        if (!n) hit('bowl', null, x, ty + th * 0.33, a, th * 0.13, handout(q), 'st-center')
      }
    }
    const rx = n ? 10 : tx + tw + 12,
      ry = n ? foot - 63 : v,
      rw = w - rx - (n ? 10 : 12),
      rh = n ? 60 : bh
    const chosen = boxes[Math.min(u.book, boxes.length - 1)]
    const wash = K.wash(s),
      charge = K.charge(s)
    const tx2 = n ? rx + rw * 0.19 : rx + rw * 0.51,
      ty2 = n ? ry + 23 : ry + rh * 0.26
    if (chosen) {
      if (box) {
        A.board(p, tx2 - (n ? 34 : 55), ty2 - (n ? 12 : 18), n ? 68 : 110, n ? 25 : 37)
        A.knife(p, tx2, ty2, true)
      } else {
        A.lunch(p, tx2, ty2, n ? 68 : 91, false, [], chosen.hot)
        if (boxes.length > 1) A.lunch(p, tx2 - 6, ty2 - 8, n ? 60 : 86, false, [], chosen.hot)
      }
      hit(
        'boxes',
        box ? '@lunch' : '@lunch:' + chosen.key,
        n ? rx : rx + 6,
        ry,
        n ? rw * 0.38 : rw - 12,
        n ? rh : rh * 0.57,
        box ? '回托盘' : '饭盒 ×' + boxes.length,
        'st-base st-gold'
      )
    } else {
      A.lunch(p, tx2, ty2, n ? 70 : 100, true)
      hit(
        'pantry',
        '#nav:pantry',
        n ? rx : rx + 6,
        ry,
        n ? rw * 0.38 : rw - 12,
        n ? rh : rh * 0.57,
        '回食袋',
        'st-base'
      )
    }
    const uw = n ? rw * 0.29 : rw * 0.5,
      uy = n ? ry : ry + rh * 0.62,
      uh = n ? rh : rh * 0.38
    for (let j = 0; j < 2; j++) {
      const x = n ? rx + rw * 0.4 + uw * j : rx + uw * j,
        cx = x + uw * 0.5,
        cy = uy + (n ? 17 : uh * 0.3)
      const cost = j ? charge : wash
      const id = j ? 'charge' : 'wash'
      if (j) A.battery(p, cx, cy + 3)
      else {
        A.kettle(p, cx, cy, n ? 53 : 63, 'pan')
        A.sponge(p, cx + 15, cy + 7)
      }
      const tag = (j ? '补电' : '洗锅') + (cost.reason ? '' : ' ' + price(cost.fee))
      const planned =
        price(cost.fee) +
        ' · ' +
        cost.min +
        ' 分钟' +
        (j ? ' · 储能 ' + charge.qty + ' 格' : (wash.soap ? ' · 洗洁精' : '') + (wash.paper ? ' · 厨房纸' : ''))
      hit(
        id,
        cost.reason ? '@inspect:' + id : j ? 'dock:' + charge.fee : 'soak:' + wash.fee,
        x,
        uy,
        uw,
        uh,
        tag,
        'st-base',
        cost.reason || planned
      )
    }
  }
  function lunchView(p: Pixels, m: Frame, hit: Hit, x: number, y: number, w: number, h: number, list: Lunch[]) {
    const { box: r, u, mobile: n } = m
    if (!r) return
    const v = r.reheat
    A.board(p, x, y, w, h)
    A.portion(p, x + w * 0.5, y + h * 0.23, n ? 80 : 107, r, true, served(r), r.hot)
    if (list.length > 1) {
      hit('prevBox', '@turnpage:-1', x, y, 47, h * 0.4, '◀', 'st-center')
      hit('nextBox', '@turnpage:1', x + w - 47, y, 47, h * 0.4, '▶', 'st-center')
    }
    hit(
      'boxed',
      null,
      x + 5,
      y + h * 0.35,
      w - 10,
      h * 0.3,
      r.name +
        ' · ' +
        r.heat +
        small(
          (r.key[0] === 'p' ? '下单 ' : '出锅 ') +
            (r.at == null ? '未记时' : when(r.at)) +
            (r.reheated ? ' 已回热' : '')
        ),
      'st-center'
    )
    const items = []
    items.push([
      'eat',
      r.reason ? '@cost' : r.key[0] === 'p' ? '#platform:eat:' + r.id : 'eat:' + r.id,
      '吃 ' + r.min + ' 分',
      r.reason || r.name + ' · ' + weight(r.entry.grams),
    ])
    if (v)
      items.push([
        'steam',
        v.reason ? '@cost' : 'steam:' + r.key,
        '回热 ' + price(v.fee),
        v.reason || v.name + ' · ' + v.min + ' 分钟 · 原期限不延长',
      ])
    if (r.key[0] === 'k')
      items.push(['trash', u.trash ? 'discard:' + r.id : '@trash', u.trash ? '倒掉这盒' : '丢弃', '清空这只饭盒'])
    m.reason = r.reason || v?.reason || ''
    items.forEach(([id, act, tag, desc], i) => {
      const width = (w - 12) / items.length
      const u = x + 6 + i * width
      A.slip(p, u + 3, y + h * 0.72, width - 6, h * 0.24)
      hit(id, act, u, y + h * 0.7, width, h * 0.28, tag, 'st-paper', desc)
    })
  }
  function cooking(p: Pixels, m: Frame, hit: Hit) {
    const { s, q, z, u, mobile: n, top } = m
    if (!q || q.kind === 'wash' || q.kind === 'cell' || !z || z.cell) return
    const { w, h } = p
    const v = top + 5,
      foot = h - (n ? 60 : 31)
    const x = (m.stoveX = Math.round(w * 0.5)),
      y = (m.stoveY = Math.round(v + (n ? 49 : 62)))
    const k = (m.zoom = n ? 0.74 : 1)
    const boxX = n ? w * 0.73 : x + 137
    const boxW = n ? w * 0.25 : w - boxX - 13
    const leftX = n ? 9 : 15,
      leftW = n ? w * 0.48 : x - 152
    const bar = y + (n ? 102 : 131)
    const toolHeight = n ? 65 : foot - bar
    const gearX = n ? leftX + 4 : leftX + leftW * 0.71
    const gearY = n ? y + 15 : y - 20
    const lidX = n ? w - 42 : x + 148 + boxW * 0.25,
      lidY = n ? y - 3 : y - 26
    const trayY = n ? foot - 178 : y + 109,
      trayH = n ? 81 : foot - trayY
    const hx = n ? 9 : leftX,
      hw = n ? w - 18 : leftW
    const clockX = n ? w - 44 : w - 49,
      clockY = n ? y + 68 : y - 26
    const dishes = at(z, 'pot')
    const cold = S.block(z)
    const theLid = z.covered ? '揭盖' : '合盖'
    const drink = z.tap
    const dial = drink || z.steam
    const slots = q.kind === 'steam' ? q.count : q.ids.length
    const paid = deadlineLabel(q, z)
    const plunger = z.steam ? '开气' : z.tap ? '浸泡' : levels[z.fire]
    const line =
      z.water < z.retain ? '快干了' : z.water > z.mark + 50 ? '漫线' : z.water < z.mark - 50 ? '线下' : '齐水线'
    const potTitle =
      (z.steam
        ? S.canTurn(z, q)
          ? '铃响 · 转盘'
          : z.left
            ? '蒸笼'
            : '热透了'
        : z.tap
          ? '浸泡'
          : S.heatName(z)) +
      (z.water && !z.pan && !z.steam ? ' · ' + line : z.pan && z.grease ? ' · 油 ' + weight(z.grease) : '')
    const actionForPot = () =>
      u.held === 'jug'
        ? 'pour:' + u.measure
        : u.held === 'oil'
          ? 'oil:' + packet(z, u.packet, u.drizzle)
          : z.covered
            ? 'cover'
            : z.steam
              ? S.canTurn(z, q)
                ? 'turn'
                : '@help'
              : 'stir'
    const switchFire = () => (z.fire === 0 ? 1 : z.fire === 3 || dial ? 0 : z.fire + 1)
    if (!n) {
      A.metal(p, x - 131, top + 2, 262, foot - top - 7, '#495160')
      for (let i = 0; i < 15; i++) p.rect(x - 109 + i * 15, top + 6, 10, 3, '#121723')
    }
    const parcel = q.kind === 'steam' ? served(S.lunches(s).find((l) => l.key === q.key)) : []
    p.placed(x, y, k, () => A.pot(p, 0, 0, q.mode, z, parcel))
    const pouring = u.held === 'jug' || u.held === 'oil'
    const cap = z.covered ? 'cover' : '@help'
    const potMark = pouring
      ? u.held === 'jug'
        ? '倒 ' + volume(u.measure)
        : '淋 ' + weight(u.drizzle)
      : potTitle
    hit(
      'pot',
      actionForPot(),
      x - 102 * k,
      y - 38 * k,
      204 * k,
      86 * k,
      potMark,
      'st-base' + (pouring ? ' st-gold' : ''),
      pouring ? potMark : z.covered ? '揭盖' : '锅边 · 翻动'
    )
    if (!z.covered && !z.steam && dishes.length > 1 && !pouring) {
      const width = (n ? 147 : 189) / dishes.length
      dishes.forEach((l, i) => {
        const a = x + width * (i - dishes.length / 2)
        const ok = S.ready(l)
        hit(
          'piece' + l.i,
          ok ? 'pack:' + l.i : 'stir',
          a,
          y - 55 * k,
          width,
          43 * k,
          S.texture(l),
          'st-cook' + (ok ? ' st-gold' : ''),
          l.e.name + ' · ' + S.texture(l) + (ok ? ' · 盛到饭盒' : ' · 翻动')
        )
      })
    } else if (dishes.length === 1 && !z.covered && !pouring) {
      const l = dishes[0]
      hit('progress', null, x - 74 * k, y - 34 * k, 148 * k, 22 * k, S.texture(l), 'st-center st-cook')
    }
    if (!z.covered) A.lid(p, lidX, lidY, n ? 74 : Math.min(boxW * 0.57, 113), z.steam ? 'steam' : q.mode)
    else {
      A.cloth(p, lidX - (n ? 28 : 36), lidY - 13, n ? 56 : 72, 27)
      p.rect(lidX - 11, lidY - 10, 21, 15, '#cb7148')
    }
    hit('lid', 'cover', lidX - (n ? 39 : 54), lidY - 26, n ? 78 : 108, n ? 62 : 67, theLid, 'st-base', theLid)
    if (z.covered) hit('handle', cap, x - 44, y - 38 * k, 88, 38 * k, '', '', theLid)
    const timerText = z.left ? z.left + ' 分' : '断火'
    A.timer(p, clockX, clockY, z.left, q.min, S.saved(z), !!S.simmering(z))
    hit(
      'timer',
      z.fire ? 'watch:4' : '@help',
      clockX - 34,
      clockY - 28,
      68,
      n ? 66 : 67,
      timerText,
      'st-base',
      z.fire ? '拧闹钟 · 看锅 4 分钟' : '定时器 · ' + timerText
    )
    const gx = n ? gearX + 26 : gearX
    m.jug = { x: gx, y: gearY }
    m.measures = []
    u.measure = Math.min(u.measure, 500 - z.drawn)
    const water = z.drawn >= 500 ? '空杯' : volume(u.measure)
    hit(
      'jug',
      z.drawn >= 500 ? '@help' : '@measure',
      gx - (n ? 37 : 40),
      gearY - 29,
      n ? 74 : 80,
      n ? 78 : 76,
      water,
      'st-base' + (u.held === 'jug' ? ' st-gold' : ''),
      '上下推量杯，点杯每次多量 50 mL。拖到锅里注水。'
    )
    const mark = z.pan ? '薄油热锅' : '水线 ' + (n ? z.mark : volume(z.mark))
    hit(
      'mark',
      null,
      n ? 3 : gx - 54,
      n ? gearY - 58 : gearY - 52,
      n ? 87 : 108,
      n ? 27 : 21,
      mark,
      'st-center st-cook'
    )
    const rangeY = y + (n ? 72 : 98)
    if (drink) {
      A.metal(p, x - 46, rangeY - 15, 92, 39, '#514856')
    }
    const burn = z.tap ? (z.fire ? '停泡' : '续泡') : z.steam ? (z.fire ? '关气' : plunger) : plunger
    p.placed(x, rangeY, n ? 0.84 : 1, () => A.range(p, 0, 0, z.fire, dial))
    hit(
      'flame',
      'flame:' + switchFire(),
      x - (n ? 37 : 42),
      rangeY - 27,
      n ? 74 : 84,
      n ? 54 : 58,
      burn,
      'st-base st-fire',
      dial ? '旋钮 · ' + burn : '拧旋钮，左关、右旺。点按逐档转。'
    )
    if (!dial) {
      hit('off', 'flame:0', x - 107 * k, rangeY - 17, 61 * k, 33, '关', 'st-center st-cook', '熄火')
      hit('hot', 'flame:3', x + 45 * k, rangeY - 17, 61 * k, 33, '旺', 'st-center st-cook', '大火')
    }
    if (!z.steam) {
      const sinkX = n ? 9 : leftX,
        sinkY = n ? bar + 17 : v + 15,
        sinkW = n ? w * 0.24 : leftW * 0.49,
        sinkH = n ? 42 : 52
      m.sink = { x: sinkX + sinkW * 0.18 + 21, y: sinkY + 7 }
      A.basin(p, sinkX, sinkY, sinkW, sinkH)
      if (z.dirty) A.sponge(p, sinkX + sinkW - 14, sinkY + sinkH - 1)
      const first = at(z, 'tray').find((l) => l.rinse)
      hit(
        'sink',
        z.dirty && !cold ? 'scour' : first ? 'rinse:' + first.i : '@help',
        sinkX - 3,
        sinkY - 14,
        sinkW + 5,
        sinkH + 25,
        z.dirty ? '洗砧板' : '过水',
        'st-base',
        '冲洗菜、米或空砧板'
      )
      const bx = n ? w * 0.29 : leftX,
        by = n ? bar + 6 : v + 90,
        bw = n ? w * 0.43 : leftW,
        bh = n ? 65 : 64
      A.board(p, bx, by, bw, bh, z.dirty)
      const ux = n ? bx + bw * 0.37 : bx + bw * 0.42
      m.block = { x: ux, y: by + bh * 0.38 }
      if (cold) A.ingredient(p, cold.e, ux, by + bh * 0.38, n ? 49 : 65, cold.cut)
      const cut = cold && S.pending(cold)
      hit(
        'board',
        cold ? (cut ? 'cut:' + (u.thin ? 'thin' : 'thick') : 'drop:' + cold.i) : z.dirty ? 'scour' : '@help',
        bx,
        by,
        bw * 0.69,
        bh,
        cold
          ? cut
            ? '划刀 · ' + (u.thin ? '薄片' : '大块')
            : S.texture(cold) + ' · 下锅'
          : z.dirty
            ? '沾汁'
            : '砧板',
        'st-base',
        cold ? part(cold) + ' · ' + (cut ? '横切大块，竖切薄片' : '拨入锅中') : '砧板'
      )
      const knifeX = bx + bw * 0.83
      m.knife = { x: knifeX, y: by + bh * 0.32, k: n ? 0.74 : 0.94 }
      hit(
        'knife',
        '@blade',
        bx + bw * 0.67,
        by,
        bw * 0.33,
        bh,
        u.thin ? '切片' : '切块',
        'st-base',
        '换刀法 · 横切留块，竖切薄片'
      )
      const ladleX = n ? w * 0.86 : boxX + boxW * 0.76,
        ladleY = n ? bar + 30 : top + 112
      m.ladle = { x: ladleX, y: ladleY }
      hit(
        'ladle',
        'stir',
        ladleX - 34,
        ladleY - 25,
        68,
        n ? 65 : 60,
        z.tap ? '搅开' : '翻匀',
        'st-base',
        '勺子伸进锅里翻匀'
      )
    }
    const tx = n ? hx : z.steam ? leftX : hx,
      ty = n ? trayY : z.steam ? v + 88 : trayY,
      tw = n ? hw : leftW,
      th = n ? trayH : z.steam ? foot - ty : trayH
    const count = z.steam ? slots : Math.max(1, at(z, 'tray').length)
    const spread = () => {
      if (!z.steam || (n && slots < 5)) return
      const basinX = n ? 11 : 10,
        basinY = n ? bar + 3 : v + 24
      if (!n) {
        A.basin(p, basinX, basinY, 83, 44)
        hit('steamwater', null, basinX, basinY - 3, 83, 53, '水槽', 'st-base')
      }
    }
    spread()
    const trayTop = n && z.steam ? bar + 5 : ty
    const trayHeight = n && z.steam ? ty + th - trayTop : th
    A.cloth(p, tx, trayTop, tw, trayHeight)
    const cols = z.steam ? Math.min(n ? 4 : 2, count) : count
    const wd = (tw - 26) / cols,
      ht = (trayHeight - 12) / Math.ceil(count / cols)
    if (z.steam) {
      for (let i = 0; i < slots; i++) {
        const slot = z.slots[i]
        const u = tx + 13 + (i % cols) * wd,
          b = trayTop + 3 + Math.floor(i / cols) * ht
        if (slot !== 2)
          A.lunch(
            p,
            u + wd * 0.5,
            b + ht * 0.32,
            Math.min(76, wd * 0.85, ht),
            slot === 1,
            slot === 1 ? parcel : []
          )
        hit(
          'parcel' + i,
          slot === 2 ? null : (slot ? 'load:' : 'vent:') + i,
          u,
          b,
          wd,
          ht,
          slot === 2 ? '已入笼' : slot ? '上笼' : '揭角',
          'st-base',
          slot === 2 ? '已入笼' : '第 ' + (i + 1) + ' 盒 · ' + (slot ? '上笼' : '掀开透气口')
        )
      }
    } else {
      const tray = at(z, 'tray')
      if (!tray.length) hit('empty', null, tx, trayTop, tw, th, '料都取出来了', 'st-center st-text')
      tray.forEach((l, i) => {
        const x = tx + 13 + i * wd,
          y = trayTop + 5
        const a = l.oil ? '@oil:' + l.i : l.rinse ? 'rinse:' + l.i : l.knife ? 'board:' + l.i : 'drop:' + l.i
        const desc = l.oil ? '捏出 ' + weight(u.drizzle) : S.texture(l)
        m.measures[l.i] = { x: x + wd / 2, y: y + ht * 0.35 }
        A.ingredient(p, l.e, x + wd / 2, y + ht * 0.35, Math.min(wd * 0.89, 48, ht * 0.95))
        const held = u.held === 'oil' && u.packet === l.i
        const tag = l.oil
          ? held
            ? weight(u.drizzle)
            : '油 ' + weight(l.e.grams - l.poured)
          : wd > 72
            ? part(l)
            : S.texture(l)
        hit(
          'food' + l.i,
          a,
          x,
          y - 3,
          wd,
          ht,
          tag,
          'st-base st-cook' + (l.oil && held ? ' st-gold' : ''),
          l.e.name + ' · ' + desc
        )
      })
    }
    const boxed = at(z, 'box')
    const all = z.steam ? !z.left : boxed.length === slots
    const ready = all && !z.dirty
    const bx = n ? w * 0.5 : boxX + boxW * 0.5,
      by = n ? foot - 56 : foot - 67
    if (!n) {
      A.slip(p, boxX + 6, top + 87, boxW * 0.56, 52)
      hit(
        'name',
        null,
        boxX + 6,
        top + 87,
        boxW * 0.56,
        52,
        (q.kind === 'steam' ? '整批 ' + q.count + ' 盒' : K.blend(q.ids, q.mode).name) + small(paid),
        'st-paper'
      )
    } else
      hit(
        'name',
        null,
        8,
        foot - 83,
        w * 0.34,
        67,
        (q.kind === 'steam' ? '整批 ' + q.count + ' 盒' : K.blend(q.ids, q.mode).name) + small(paid),
        'st-center'
      )
    m.lunch = { x: bx, y: by }
    const cool = S.cooling(z) > 6
    A.portion(
      p,
      bx,
      by,
      n ? 90 : 115,
      q,
      z.steam ? all : z.lined,
      z.steam && all ? parcel : boxed,
      (boxed.length > 0 && !cool) || (z.steam && all)
    )
    const seal =
      z.steam && !z.left
        ? '整笼取出'
        : all
          ? z.tap
            ? '扣住杯盖'
            : !q.kind && q.vessel
              ? '端稳带走'
              : '扣紧收锅'
          : z.steam
            ? '转蒸格'
            : z.lined
              ? z.tap
                ? '套上杯托'
                : !q.kind && q.vessel
                  ? '留锅'
                  : '盛饭'
              : '撑开饭盒'
    const boxAction = all ? 'seal:' + q.id : z.steam ? 'turn' : z.lined ? 'pack:all' : 'line'
    hit(
      'box',
      boxAction,
      bx - (n ? 52 : 74),
      by - 31,
      n ? 104 : 148,
      n ? 80 : 91,
      seal + (cool ? small('先盛的凉了') : ''),
      'st-base' + (ready ? ' st-gold' : ''),
      seal
    )
    if (!z.left && !all && !z.extra && !z.tap && !q.kind) {
      const plan = S.extension(s, q)
      hit(
        'extend',
        'extend',
        n ? w - 108 : x - 118,
        n ? foot - 82 : bar,
        n ? 101 : 103,
        n ? 72 : toolHeight,
        '续火 6 分' + small(plan.cost),
        'st-center st-gold',
        plan.reason || '续火 6 分钟 · ' + plan.cost
      )
    } else if (n) {
      hit('help', '@help', w - 104, foot - 83, 97, 70, dial ? '看汽' : '看火', 'st-center', '看看锅边')
    }
    if (!n && (z.left || all || z.extra || z.tap || z.steam)) {
      const center = bar + toolHeight * 0.5
      A.meter(p, x, center, z)
      const text = z.steam
        ? S.canTurn(z, q)
          ? '转盘'
          : z.left
            ? '回汽'
            : '热透'
        : z.tap
          ? '保温'
          : z.pan
            ? '锅温'
            : '汤温'
      hit('thermo', '@help', x - 113, bar, 45, toolHeight, text, 'st-center st-etch', hint(m))
      hit(
        'check',
        '@help',
        x + 70,
        bar,
        45,
        toolHeight,
        z.steam ? '到点' : z.tap ? '烫' : '过火',
        'st-center st-etch',
        hint(m)
      )
    }
  }
  function deadlineLabel(q: Cooking, z: Pot) {
    const n = S.saved(z)
    return '约 ' + clockAt(S.deadline(q) - n * 60) + (n ? ' · 省' + n + '分' : ' 收锅')
  }
  function charging(p: Pixels, m: Frame, hit: Hit) {
    const { q, z, top, mobile: n } = m
    const x = p.w * 0.5,
      y = top + (p.h - top) * (n ? 0.44 : 0.45)
    const k = n ? 0.92 : 1
    if (q?.kind !== 'cell' || !z?.cell) return
    const qty = Math.min(180, 360 - q.base)
    p.placed(x, y, k, () => A.outlet(p, q, z))
    const spot: Hit = (id, a, u, v, w, h, label, cls = 'st-base') =>
      hit(id, a, x + u * k, y + v * k, w * k, h * k, label, cls)
    spot('cells', null, -103, 3, 69, 34, q.base + Number(z.fed) * qty + (n ? '格' : '/360'), 'st-paper')
    spot(
      'inlet',
      z.fed ? 'seal:' + q.id : z.plugged ? '@help' : 'plug',
      59,
      -83,
      85,
      57,
      z.fed ? '拔线' : z.plugged ? '已接' : '插座'
    )
    if (!z.plugged) spot('plug', 'plug', 17, 44, 72, 65, '插头')
    spot(
      'switch',
      z.fed ? '@help' : 'feed:' + q.id,
      63,
      -25,
      75,
      59,
      z.fed ? '已充好' : '按下 ¥9',
      'st-base' + (z.plugged && !z.fed ? ' st-gold' : '')
    )
    const uy = n ? 116 : 64,
      ux = n ? -141 : -158,
      width = n ? 274 : 145
    A.slip(p, x + ux * k, y + uy * k, width * k, 46 * k)
    spot(
      'powerlabel',
      null,
      ux,
      uy,
      width,
      46,
      '独立储能箱 · ' + q.min + ' 分钟' + small((z.fed ? '已补 ' : '补 ') + qty + ' 格 · ¥9'),
      'st-paper'
    )
  }
  function washing(p: Pixels, m: Frame, hit: Hit) {
    const { q, z, top, mobile: n } = m
    if (!q || !z || z.cell) return
    const { w, h } = p,
      x = w * 0.5,
      y = top + (h - top) * 0.48
    const k = n ? 0.76 : 1
    const spot: Hit = (id, a, u, v, width, height, l) =>
      hit(id, a, x + u * k, y + v * k, width * k, height * k, l, 'st-base')
    p.placed(x, y, k, () => {
      A.basin(p, -148, -97, 296, 192)
      p.ellipse(0, 1, 111, 80, '#161521')
      p.ellipse(0, 0, 107, 77, '#778598')
      p.ellipse(0, 0, 101, 71, '#222c3d')
      p.ellipse(0, 0, 95, 65, z.wet ? '#3c6378' : '#3a3b49')
      for (let i = 0; i < 4; i++) {
        const u = (i % 2 ? 1 : -1) * 45,
          v = (i < 2 ? -1 : 1) * 27
        if (!(z.brushed & (1 << i))) {
          for (let j = 0; j < 64; j++)
            p.ellipse(
              u + p.rand(50) - 25,
              v + p.rand(25) - 13,
              p.rand(8) + 2,
              p.rand(5) + 2,
              p.pick(['#79402a', '#422531', '#a66230', '#573228'])
            )
          spot('stain' + i, 'rub:' + i, u - 39, v - 24, 78, 46, '')
        } else {
          for (let j = 0; j < 6; j++) p.line(u - 23 + j * 6, v + 9, u - 10 + j * 6, v - 12, '#c0e0df88', 3)
        }
      }
      if (z.wet)
        for (let i = 0; i < 38; i++) {
          const u = Math.cos(i) * 93,
            v = Math.sin(i) * 63
          p.ellipse(u, v, 3, 3, '#e1edecba')
          p.ellipse(u, v, 2, 2, '#8acad4')
        }
      A.sponge(p, 122, 54)
      A.cloth(p, 96, -98, 50, 45)
    })
    spot('water', 'wet', -135, -127, 86, 66, z.wet ? '泡开了' : '放水')
    spot('rub', '@help', 89, 26, 67, 67, '百洁布')
    spot('clean', 'seal:' + q.id, 89, -109, 67, 71, '擦干收起')
  }
  function input(m: Frame, signal: AbortSignal, send: Send) {
    const { el, u } = m
    if (!el) return
    let drag: Drag | null = null,
      ignore = 0
    const on = listener(signal)
    const over = (x: number, y: number) => document.elementFromPoint(x, y)?.closest<HTMLElement>('.st-hit')
    const id = (v: HTMLElement | null | undefined) => v?.dataset.spot || ''
    const point = (e: PointerEvent) => {
      const r = el.getBoundingClientRect()
      return { x: ((e.clientX - r.left) * m.w) / r.width, y: ((e.clientY - r.top) * m.h) / r.height }
    }
    const clear = () => {
      if (!drag) return
      drag.ghost?.remove()
      el.querySelectorAll('.st-hold,.st-over').forEach((e) => e.classList.remove('st-hold', 'st-over'))
      if (el.hasPointerCapture(drag.pointer)) el.releasePointerCapture(drag.pointer)
      drag = null
      bottom(m)
    }
    m.cancel = () => {
      if (!drag) return
      ignore = Infinity
      clear()
    }
    function cue(d: Drag, x: number, y: number, e: PointerEvent) {
      const { z } = m
      const a = d.id,
        b = id(over(e.clientX, e.clientY))
      const dx = x - d.x,
        dy = y - d.y
      const into = ['pot', 'handle', 'progress'].includes(b) || b.startsWith('piece')
      const from = d.source.dataset.go ?? ''
      if (a.startsWith('lot') || a.startsWith('pick'))
        return b === 'tray' || b.startsWith('pick') || b.startsWith('lot') || b === 'bag' ? from : ''
      if (!z || !m.q) return ''
      if (a === 'plug' && b === 'inlet') return 'kitchen:plug'
      if (a === 'inlet' && z.cell && z.fed && Math.abs(dx) > 35) return 'kitchen:seal:' + m.q.id
      if (z.cell) return ''
      if (a === 'jug') {
        if (into) return 'kitchen:pour:' + (d.measure || u.measure)
        if (Math.abs(dx) < 52 && Math.abs(dy) > 6 && z.drawn < 500) {
          d.measure = Math.min(500 - z.drawn, Math.max(50, u.measure - Math.round(dy / 8) * 50))
          return 'kitchenview:measure:' + d.measure
        }
      }
      if (a === 'flame') {
        if (b === 'off' || b === 'hot') return b === 'off' ? 'kitchen:flame:0' : 'kitchen:flame:3'
        if (Math.abs(dx) < 90 && Math.abs(dy) < 50 && !z.tap && !z.steam)
          return 'kitchen:flame:' + Math.min(3, Math.max(0, z.fire + Math.round(dx / 15)))
      }
      if (a === 'timer' && z.fire && Math.hypot(dx, dy) < 90)
        return 'kitchen:watch:' + Math.max(1, Math.min(5, Math.ceil(Math.abs(dx) / 9)))
      if ((a === 'lid' && into) || (a === 'handle' && b === 'lid')) return 'kitchen:cover'
      if (a === 'board') {
        const food = S.block(z)
        if (into && food) return 'kitchen:drop:' + food.i
        if ((b === 'board' || b === 'knife') && food && S.pending(food))
          return 'kitchen:cut:' + (Math.abs(dy) > Math.abs(dx) ? 'thin' : 'thick')
        if (b === 'sink') return 'kitchen:scour'
      }
      if (a === 'knife' && b === 'board') return 'kitchen:cut:' + (u.thin ? 'thin' : 'thick')
      if (a === 'rub' && b.startsWith('stain')) return 'kitchen:rub:' + b.slice(5)
      if (a.startsWith('stain') && b === a) return from
      if (a === 'ladle' && into) return 'kitchen:stir'
      if ((a === 'pot' || a.startsWith('piece') || a === 'ladle') && b === 'box')
        return 'kitchen:pack:' + (a.startsWith('piece') ? a.slice(5) : 'all')
      if ((a === 'pot' || a.startsWith('piece')) && into && Math.hypot(dx, dy) > 8)
        return z.steam ? 'kitchen:turn' : 'kitchen:stir'
      if (a.startsWith('food')) {
        const i = Number(a.slice(4))
        if (into)
          return z.food[i].oil
            ? 'kitchen:oil:' + packet(z, i, u.held === 'oil' && u.packet === +i ? u.drizzle : 5)
            : 'kitchen:drop:' + i
        if (b === 'sink') return 'kitchen:rinse:' + i
        if (b === 'board' || b === 'knife') return 'kitchen:board:' + i
      }
      if (a.startsWith('parcel')) {
        if (into) return 'kitchen:load:' + a.slice(6)
        if (a === b) return from
      }
      return ''
    }
    on(el, 'pointerover', (e) => {
      if (
        drag ||
        e.pointerType === 'touch' ||
        (u.notice && (!e.relatedTarget || performance.now() - u.motion < 500))
      )
        return
      const b = closest(e.target, '.st-hit')
      if (b?.dataset.tip && !u.error) bottom(m, b.dataset.tip)
    })
    on(el, 'pointerout', (e) => {
      if (!drag && closest(e.target, '.st-hit')) bottom(m)
    })
    on(el, 'focusin', (e) => {
      if (
        e.target instanceof HTMLElement &&
        e.target.matches(':focus-visible') &&
        (!u.notice || performance.now() - u.motion >= 500)
      )
        bottom(m, e.target.dataset.tip)
    })
    on(el, 'pointerdown', (e) => {
      if (!e.isPrimary || e.button !== 0 || drag) return
      ignore = 0
      const source = closest(e.target, 'button.st-hit')
      if (!source) return
      u.error = false
      drag = { ...point(e), source, pointer: e.pointerId, id: id(source) }
      source.classList.add('st-hold')
      bottom(m, source.dataset.tip)
    })
    on(el, 'pointermove', (e) => {
      if (!drag || drag.pointer !== e.pointerId) return
      const { x, y } = point(e)
      if (!drag.ghost && Math.hypot(x - drag.x, y - drag.y) < 5) return
      if (!drag.ghost) {
        el.setPointerCapture(e.pointerId)
        const c = (drag.ghost = document.createElement('canvas'))
        c.className = 'st-ghost'
        el.append(c)
      }
      const ghost = drag.ghost
      const g = CampPixel.create(ghost, 210, 112, 92)
      const code = drag.id
      const action = cue(drag, x, y, e)
      const arg = action.split(':')
      const current = over(e.clientX, e.clientY)
      el.querySelector('.st-over')?.classList.remove('st-over')
      if (action) current?.classList.add('st-over')
      if (code === 'plug' || code === 'inlet') A.plug(g, 54, 42)
      else if (code === 'jug') {
        if (arg[1] === 'pour') {
          g.ctx.translate(55, 38)
          g.ctx.rotate(1.03)
          g.ctx.scale(-1, 1)
          A.jug(g, 0, 0, drag.measure || u.measure, pot(m.z).mark, true)
        } else A.jug(g, 54, 43, drag.measure || u.measure, pot(m.z).mark)
        bottom(m, '量杯 · ' + volume(drag.measure || u.measure))
      } else if (code.startsWith('lot') || code.startsWith('pick')) {
        const l = S.lots(m.s).find((l) => l.id === Number(code.replace(/\D/g, '')))
        if (l) A.ingredient(g, get(l.key), 56, 43, 62)
      } else if (code === 'flame') {
        A.range(g, 55, 44, Number(arg[2] || 0))
        bottom(m, levels[+arg[2]])
      } else if (code === 'timer') {
        A.timer(g, 55, 44, Number(arg[2] || 0), 5)
        bottom(m, action ? '看锅 ' + arg[2] + ' 分钟' : '')
      } else if (code === 'lid' || code === 'handle') A.lid(g, 55, 44, 97, m.mode)
      else if (code === 'rub' || code.startsWith('stain')) A.sponge(g, 55, 44)
      else if (code.startsWith('food')) A.ingredient(g, pot(m.z).food[+code.slice(4)].e, 55, 44, 53)
      else if (code.startsWith('parcel')) A.lunch(g, 54, 41, 88, true)
      else if (code === 'knife' || (code === 'board' && arg[1] === 'cut')) {
        A.knife(g, 54, 41, arg[2] === 'thin')
        bottom(m, arg[2] === 'thin' ? '切薄片' : '切大块')
      } else if (code === 'board' && S.block(pot(m.z))) {
        const l = S.block(pot(m.z))
        if (!l) return
        A.ingredient(g, l.e, 56, 43, 62, l.cut)
      } else A.ladle(g, 55, 44)
      ghost.style.left = (100 * x) / m.w + '%'
      ghost.style.top = (100 * y) / m.h + '%'
    })
    on(el, 'pointerup', (e) => {
      if (!drag || drag.pointer !== e.pointerId) return
      const d = drag,
        pt = point(e)
      const action = d.ghost ? cue(d, pt.x, pt.y, e) : ''
      clear()
      if (d.ghost) {
        e.preventDefault()
        ignore = performance.now() + 300
        if (action) send(action)
        else reject('松开了，东西还在原处。')
      }
    })
    on(
      el,
      'click',
      (e) => {
        if (ignore > performance.now() && e.detail) {
          e.preventDefault()
          e.stopPropagation()
        }
      },
      true
    )
    for (const [object, name] of [
      [window, 'blur'],
      [window, 'pagehide'],
      [document, 'visibilitychange'],
      [el, 'pointercancel'],
      [el, 'lostpointercapture'],
    ] as const)
      object.addEventListener(name, m.cancel, { signal })
    document.addEventListener(
      'keydown',
      (e) => {
        if (
          !el.isConnected ||
          el.closest('[inert]') ||
          e.defaultPrevented ||
          e.ctrlKey ||
          e.metaKey ||
          e.altKey ||
          e.repeat ||
          e.isComposing ||
          drag
        )
          return
        const list = [...el.querySelectorAll<HTMLElement>('button.st-hit')]
        const key = e.key.toLowerCase()
        const dir = { arrowleft: [-1, 0], arrowright: [1, 0], arrowdown: [0, 1], arrowup: [0, -1] }[key]
        if (dir) {
          e.preventDefault()
          if (!(e.target instanceof Element)) return
          const a = e.target.getBoundingClientRect()
          const best = list
            .map((b) => {
              const r = b.getBoundingClientRect()
              const dx = r.left - a.left + (r.width - a.width) / 2,
                dy = r.top - a.top + (r.height - a.height) / 2
              return {
                b,
                front: dx * dir[0] + dy * dir[1],
                length: Math.hypot(dx, dy) + Math.abs(dx * dir[1] + dy * dir[0]) * 2,
              }
            })
            .filter((v) => v.front > 1)
            .sort((a, b) => a.length - b.length)[0]
          best?.b.focus({ preventScroll: true })
          return
        }
        const object = {
          j: 'jug',
          f: 'flame',
          x: 'off',
          c: 'lid',
          s: 'ladle',
          w: 'timer',
          b: 'board',
          k: 'knife',
          z: 'box',
          p: 'pot',
          a: 'sink',
          pageup: 'prev',
          pagedown: 'next',
        }[key]
        const target = /^[1-8]$/.test(key)
          ? list.filter((b) => /^(food|parcel|lot)/.test(id(b)))[+key - 1]
          : list.find((b) => id(b) === object)
        if (!target) return
        e.preventDefault()
        target.focus({ preventScroll: true })
        target.click()
      },
      { signal }
    )
  }
  function mount(same: boolean, still: boolean, clock: Clock, send: Send) {
    cleanup?.()
    const el = document.querySelector<HTMLElement>('.st-kitchen')
    if (!el) return
    const m = model
    m.el = el
    const reduce = still || matchMedia('(prefers-reduced-motion: reduce)').matches
    const c = new AbortController()
    const { signal } = c
    let size = '',
      frame = 0,
      previous = performance.now(),
      painted = 0,
      active = !document.hidden && document.hasFocus()
    const draw = (force = false) => {
      const w = el.clientWidth,
        h = el.clientHeight
      if (!w || !h || !el.isConnected || (!force && size === w + 'x' + h)) return
      if (size) m.cancel?.()
      size = w + 'x' + h
      const n = (m.mobile = w < 670 || w / h < 1.16)
      const r = Math.min(w / (n ? 360 : 704), h / (n ? 620 : 396))
      const Wm = (m.w = Math.round(w / r)),
        Hm = (m.h = Math.round(h / r))
      m.top = Math.round((n ? 117 : 120) + (Hm - (n ? 620 : 396)) * (n ? 0.39 : 0.54))
      m.catX = Math.floor(Wm * (n ? 0.405 : 0.575))
      m.hostX = Math.floor(Wm * (n ? 0.72 : 0.858))
      el.style.setProperty('--st-size', Math.max(13, Math.min(n ? 19 : 22, Math.round(r * (n ? 15 : 9)))) + 'px')
      const p = CampPixel.create(canvas(el, '.st-main'), 831 + m.s.loc, Wm, Hm)
      m.effect = CampPixel.create(canvas(el, '.st-fx'), 41, Wm, Hm)
      A.scene(p, m)
      const target =
        document.activeElement instanceof HTMLElement ? document.activeElement.dataset.spot : undefined
      element(el, '.st-hits').innerHTML = layout(m, p)
      if (target)
        el.querySelector<HTMLElement>('button[data-spot="' + target + '"]')?.focus({ preventScroll: true })
      A.effect(m.effect, m, reduce ? 0 : performance.now() - m.u.opened)
      bottom(m)
    }
    checkpoint = clock
    function save() {
      if (!carry || !burning(m.z) || !checkpoint || signal.aborted) return
      const span = Math.min(S.pace, Math.floor(carry))
      if (span < 1) return
      carry -= span
      const next = checkpoint(span)
      if (!next || next === true) return
      m.s = next
      m.q = next.cooking
      m.z = m.q ? S.replay(m.q) : null
      m.u.notice = ''
      m.u.error = false
      draw(true)
    }
    flush = save
    const suspend = () => {
      m.cancel?.()
      active = false
      save()
      previous = performance.now()
    }
    const resume = () => {
      active = document.hasFocus() && !document.hidden
      previous = performance.now()
    }
    const update = (now: number) => {
      if (!el.isConnected || signal.aborted) return
      if (active && document.hasFocus() && !document.hidden && !el.closest('[inert]') && !m.u.stopping) {
        if (burning(m.z)) {
          carry = Math.min(S.pace, carry + Math.max(0, Math.min(now - previous, 300)))
          if (carry + (m.q?.clock || 0) >= S.pace && !el.querySelector('.st-hold')) save()
        }
        if (!reduce && m.effect && now - painted > 83) {
          A.effect(m.effect, m, now - m.u.opened)
          painted = now
        }
      }
      previous = now
      if (!signal.aborted && (!reduce || burning(m.z))) frame = requestAnimationFrame(update)
    }
    draw()
    input(m, signal, send)
    const resize = new ResizeObserver(() => draw())
    resize.observe(el)
    const bg = CampPixel.image(m.s.loc)
    if (!bg.naturalWidth) bg.addEventListener('load', () => draw(true), { signal, once: true })
    for (const name of ['blur', 'pagehide', 'freeze']) window.addEventListener(name, suspend, { signal })
    for (const name of ['focus', 'pageshow', 'resume']) window.addEventListener(name, resume, { signal })
    document.addEventListener('visibilitychange', () => (document.hidden ? suspend() : resume()), { signal })
    if (!reduce || burning(m.z)) frame = requestAnimationFrame(update)
    if (!reduce) {
      if (!same || ['hire', 'seal', 'steam', 'soak', 'dock'].includes(m.u.action)) el.classList.add('st-in')
      const target = {
        rinse: 'board',
        cut: 'board',
        drop: 'pot',
        stir: 'pot',
        pack: 'box',
        line: 'box',
        cover: 'pot',
        pour: 'pot',
        oil: 'pot',
        vent: 'parcel' + m.u.dropping,
        pick: 'tray',
        load: 'pot',
      }[m.u.action]
      if (target) el.querySelector('[data-spot="' + target + '"]')?.classList.add('st-bump')
    }
    cleanup = () => {
      c.abort()
      resize.disconnect()
      cancelAnimationFrame(frame)
      cleanup = flush = checkpoint = null
    }
  }
  return Object.freeze({
    route,
    enter,
    view,
    select,
    mount,
    pause,
    reject,
    after,
    confirm: () => null,
    continuous: true,
  })
}
