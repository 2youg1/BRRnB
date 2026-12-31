import { roomText, type VenuePage } from './venue-views.ts'
import type { WorldCommand } from './commands'
import { CampPixel, type Pixels } from './camp-pixel.ts'
import { canvas as getCanvas, closest, element } from './room-elements.ts'
import { D, H, clock as clockAt } from './calendar.ts'
import type { createGalley, GalleyShift } from './galley'
import type { createGalleyArt } from './galley-art'
import type { WorldEvent } from './state'
type Rules = ReturnType<typeof createGalley>
type State = Parameters<Rules['current']>[0]
type Ticket = NonNullable<ReturnType<Rules['current']>>
type Dish = NonNullable<ReturnType<Rules['quoted']>>
type Stove = NonNullable<ReturnType<Rules['replay']>>
type Pan = NonNullable<Stove['pans'][number]>
type Served =
  { dish: Dish; q?: undefined; spice: string; line: string } | { dish?: undefined; q: Ticket; line: string }
type Weather = { sky: string; temp: number; precip: number; dir: string; wind: number; feel: number }
type Services = {
  Galley: Rules
  GalleyArt: ReturnType<typeof createGalleyArt>
  Winter: { kitchen(s: State): { locked: boolean; limited: boolean; reason: string } }
  Hydration: { gate(s: State, amount: number): string; intake(s: State): number }
  W: { weather(s: State): Weather; zones: readonly (readonly [string, ...unknown[]])[] }
}
type Ui = { act(action: string, html: string, cls?: string, attr?: string): string }
type Scene = {
  s: State
  ui: Ui
  p?: GalleyShift
  port: boolean
  q: Ticket | null
  stove: Stove | null
  d: Dish | null
  weather: Weather
  motion: string
  repeat: string
}
type Flight = { x: number; y: number; u: number; v: number; ms: number; peak: number; kind: string } & (
  { food: string; color: string; size: number } | { food?: undefined }
)
type Frame = Scene & {
  w: number
  h: number
  compact: boolean
  born: number
  pix: Pixels
  fx: Pixels
  clouds: { x: number; y: number; size: number; type: string }[]
  people: { x: number; y: number; size: number; n: number; mood: string }[]
  flight: Flight | null
  pot: { x: number; y: number; w: number; sx: number; sy: number } | null
  order: string[]
  lineY: number
  chosen?: Dish | null
  platter?: Pixels
  glass?: { wx: number; reach: number; top: number }
  cancel?: () => void
  spot(
    this: void,
    id: string,
    go: string | null,
    x: number,
    y: number,
    a: number,
    b: number,
    label: string,
    cls?: string,
    grip?: string,
    description?: string,
    key?: string
  ): void
  mist(this: void, x: number, y: number, size: number, type?: string): void
  note(this: void, x: number, y: number, a: number, b: number, content: string, cls: string): void
}
type Grip = {
  source: HTMLElement
  grab: string
  x: number
  y: number
  id: number
  ghost?: HTMLCanvasElement
  trace?: Pixels
  target?: HTMLElement | null
  lane?: string
  prevX?: number
  go?: string | null
}
type Clock = (ms: number) => unknown
const working = (p?: GalleyShift) => (p && 'steps' in p ? p : undefined)
const eating = (p?: GalleyShift) => (p && 'order' in p ? p : undefined)
export function createGalleyRoom(services: Services) {
  const G = services.Galley,
    A = services.GalleyArt
  const { fish, mains, sides, guests } = G
  const tools: Readonly<Record<string, string>> = G.tools,
    seasoning: Readonly<Record<string, string>> = G.seasoning
  const ingredient = (q: Ticket, k: string) => {
    const id = G.ingredient(q, k)
    if (!id) throw new Error('桌签上没有这份料。')
    return id
  }
  function ticket(q: Ticket | null) {
    if (!q) throw new Error('没有这张桌签。')
    return q
  }
  const slots = ['left', 'right']
  const pos = ['左', '右']
  const currency = (n: number) => '¥' + n / 100
  const text = (s: string | number | undefined) => String(s ?? '')
  const table = (n: number) => ['一', '二', '三', '四'][n] + '桌'
  const gulls = [
    '白鸥把桌号拨到自己脚底下。多出一桌，工钱找谁结？',
    '白帽子上写着“禁止投喂”。最后两个字被它啄掉了。',
    '它在等你翻面。至少头是跟着铲子转的。',
  ]
  const banter = [
    '两口锅一根气管。拧左边，右锅就歇了。',
    '白鸥是我们这儿的老客。欠的账够买条船了。',
    '抛锅翻面，熟了就往饭盘里铲。给下桌先改刀，等会少跑一趟。',
    '上头那盏灯是从船上拆下来的。船靠岸了，它还在值夜。',
  ]
  let scene: Scene,
    hand: string,
    selection: string,
    choice: string,
    jar: string,
    spice: string,
    page: string,
    chat: number,
    bird: number,
    reply: string,
    motion: string,
    served: Served | null,
    leaving: boolean,
    opened: number,
    repeat: string
  let active: AbortController,
    stopper: (() => void) | null,
    timer: ReturnType<typeof setInterval> | undefined,
    start: number | undefined,
    watch: HTMLElement | null,
    checkpoint: Clock | null,
    unspent = 0
  function freeze() {
    if (start !== undefined) unspent += performance.now() - start
    start = undefined
  }
  function save() {
    freeze()
    if (!watch || !checkpoint) return
    const left = Number(watch.dataset.left),
      ms = Math.min(left, Math.round(unspent))
    if (ms && checkpoint(ms)) {
      watch.dataset.left = String(left - ms)
      unspent = 0
    }
  }
  function detach() {
    freeze()
    clearInterval(timer)
    stopper?.()
    stopper = watch = checkpoint = null
    active?.abort()
  }
  function pause() {
    save()
    detach()
  }
  function tick() {
    if (!watch?.isConnected) return detach()
    if (leaving || document.hidden || !document.hasFocus() || watch.closest('[inert]')) {
      save()
      return
    }
    start ??= performance.now()
    const ms = Math.max(0, Number(watch.dataset.left) - unspent - (performance.now() - start))
    const label = ms ? (Math.ceil(ms / 100) / 10).toFixed(1) + '秒' : '已开船'
    const node = element(watch, 'time')
    if (node.textContent !== label) node.textContent = label
    watch.classList.toggle('gy-late', ms < 8000)
    if (!ms) {
      element(watch, 'b').textContent = '错过赶船赏'
      const pay = watch.closest('.gy-view')?.querySelector<HTMLElement>('.gy-total')
      if (pay) pay.textContent = pay.dataset.late ?? ''
      save()
      clearInterval(timer)
    }
  }
  function value(s: State, a: string, b: string) {
    if (!working(s.galleyShift) || !watch || a === 'quit') return b
    const ms = Math.round(unspent + (start === undefined ? 0 : performance.now() - start))
    return b + '~' + Math.min(ms, Number(watch.dataset.left))
  }
  function enter() {
    detach()
    hand = choice = selection = motion = reply = ''
    page = 'menu'
    jar = 'kelp'
    spice = 'plain'
    chat = bird = unspent = 0
    leaving = false
    served = null
    opened = performance.now()
  }
  function view(s: State, ui: Ui): VenuePage {
    const p = s.galleyShift,
      port = s.loc === 1
    const q = port && !eating(p) ? G.current(s) : null
    const stove = p && 'steps' in p && q ? G.replay(p, q) : null
    const d = eating(p) ? G.quoted(s) : null
    const weather = services.W.weather(s)
    scene = { s, ui, p, port, q, stove, d, weather, motion, repeat }
    return [
      G.shop(s),
      '<div class="gy-view"><canvas class="gy-scene" aria-hidden="true"></canvas><canvas class="gy-effects" aria-hidden="true"></canvas><div class="gy-links"></div></div>',
    ]
  }
  function guestAt(s: State, number: number) {
    if (s.loc !== 1) return (s.loc + 2) % guests.length
    const previous = G.bills(s)[number]
    const mark = previous?.id.split('/')[4]
    if (previous && !mark?.includes('!')) return ticket(G.ticket(s, number)).guest
    if (s.galleyShift && 'steps' in s.galleyShift && s.galleyShift.number === number)
      return ticket(G.current(s)).guest
    return ticket(G.shiftTicket(s, number, mark ? parseInt(mark, 36) : s.galleyShift?.at)).guest
  }
  function talk(s: State, i: number) {
    const guest = guestAt(s, i)
    if (s.loc !== 1) return '邻座　' + G.kitchens[s.loc][1]
    const person = guests[guest]
    const q = G.current(s)
    if (!q || i < q.number) return person[0] + '　' + person[2]
    if (i !== q.number || !s.galleyShift || !('steps' in s.galleyShift)) return person[0] + '　' + person[1]
    const k = G.replay(s.galleyShift, q)
    if (!k) return person[1]
    const voice = k.pans.some((t) => t && G.burnt(t))
      ? ['我没点熏鱼呀。', '哪口锅在冒黑烟？', '风向变了，隔壁也闻着了。'][guest % 3]
      : k.side && k.side !== q.side
        ? '我记得点的是' + sides[q.side][0] + '。'
        : !G.warm(k, q)
          ? '头盘都不冒气儿了，催一催吧。'
          : G.ready(k, q)
            ? '朝这儿！' + table(i) + '，筷子已经摆好了。'
            : k.ms >= q.seconds * 1000
              ? '船先走吧，我赶下一班。'
              : q.crisp
                ? fish[q.crisp][0] + '要脆边，正面多煎一火。'
                : person[1]
    return person[0] + '　' + voice
  }
  function select(s: State, a: string, b = '') {
    motion = a
    reply = ''
    if (a === 'off') {
      save()
      leaving = true
      return
    }
    leaving = false
    if (a === 'talk') {
      reply = talk(s, Number(b))
      return
    }
    if (a === 'pot') {
      const d = G.quoted(s)
      if (!d) return
      reply =
        d.key === 'local'
          ? G.kitchens[s.loc][0] + '，' + d.meal.name + '就能装盘了。'
          : d.key === 'soup'
            ? s.loc === 1
              ? '鱼丸浮起来了。漏勺给插在长筷上，跑不了。'
              : '师傅把面高高挑起来，手腕一转，面跟着打了个结。'
            : fish[d.key][0] + '翻个面，往饭里收最后一点鱼汁。'
      return
    }
    if (a === 'hold') {
      hand = hand === b ? '' : b
      if (hand.startsWith('raw.')) selection = hand.slice(4)
      return
    }
    if (a === 'say') {
      reply = messages[b]
      return
    }
    hand = ''
    if (a === 'pair') {
      ;[choice, jar] = b.split('.')
      page = 'menu'
      served = null
      return
    }
    if (a === 'back') return
    if (a === 'bird') {
      const lines = s.loc === 1 ? gulls : ['窗框上有张过期餐票。背面画了一只馋嘴的白鸥。', G.kitchens[s.loc][1]]
      reply = lines[bird++ % lines.length]
    } else if (a === 'chat') {
      const lines = services.Winter.kitchen(s).locked
        ? ['水下不来。阀门还在等人修。', '靠窗坐一下吧，别搁外头冻着。']
        : s.loc === 1
          ? banter
          : [G.kitchens[s.loc][1], '门外风大，坐里面吧。筷子洗过了，头都朝着一边。']
      reply = lines[chat++ % lines.length]
    } else if (['menu', 'log', 'tips'].includes(a)) {
      page = a
      choice = ''
    } else if (a === 'season') {
      spice = b
      reply =
        {
          plain: '师傅把调料拨到一旁。',
          pepper: '瓶底在手心磕了两下，胡椒香从纸缝里钻出来。',
          vinegar: '点一小圈米醋，留着热汤的鲜。',
          chili: '舀了半勺辣油。小心，红的都浮在上面。',
        }[b] + ' 递票上灶。'
    } else if (a === 'choose') {
      choice = choice === b ? '' : b
      served = null
      page = 'menu'
    } else if (a === 'jar') {
      jar = b
      if (!mains.includes(choice)) choice = selection || mains[0]
      page = 'menu'
      served = null
    } else if (a === 'return') {
      choice = ''
      served = null
    }
  }
  function after(old: State, s: State, args: WorldCommand, events: readonly WorldEvent[]) {
    const cmd = args[0],
      a = roomText(args[1]),
      raw = roomText(args[2])
    if (cmd !== 'galley') return
    detach()
    hand = reply = choice = selection = ''
    served = null
    page = 'menu'
    leaving = false
    motion = a
    repeat = (raw || '').split('~')[0]
    unspent = 0
    if (a === 'order') spice = 'plain'
    if (a === 'eat') {
      const dish = G.quoted(old),
        spice = eating(old.galleyShift)?.spice ?? 'plain'
      if (!dish) return
      const line = {
        plain: '碗底还剩了几粒葱花。',
        pepper: '胡椒呛得人鼻子发痒。',
        chili: '嘴唇上留了一圈辣油。',
        vinegar: '醋香还挂在筷子上。',
      }[spice]
      served = { dish, spice, line: line ?? '' }
    } else if (a === 'serve') {
      const done = events.find((e) => e.title.startsWith('上桌 · '))
      if (done) {
        const q = G.current(old)
        if (!q) return
        served = { q, line: done.text }
        if (s.galleyShift)
          reply =
            table(q.number) +
            ' 已结 ' +
            currency(G.bills(s).at(-1)?.amount ?? 0) +
            '。接着做' +
            table(q.number + 1) +
            '，分火阀归中。'
      }
    }
    if (old.galleyShift && !s.galleyShift && !served)
      reply = events.find((e) => e.title === '交还锅铲' || e.title === G.shop(s))?.text || '交接完了。'
  }
  const messages: Record<string, string> = {
    frost: '手轮冻成一整块，扳不动。今天停火。',
    till: '想吃哪碗，拿过来看看价钱。点付钱才开票。',
    tool: '这件用不上。看砧板边的刀口和签子。',
    raw: '肉还没收拾好，先拿刀具来。',
    free: '锅里有东西，得先起锅。',
    first: '先把这一桌的盘递出去，下一桌的锅我帮你关一下火。',
    missing: '菜没齐。看看桌签上还缺哪道。',
    table: '“我这桌还没点这个！看一下桌号？”',
    rice: '盘里没饭。先拿桶里的饭勺盛一勺。',
    pass: '这一盘的号码对不上。自己的票还攥在手里。',
    chair: '位子上有外套，去旁边那桌。',
    heat: '鱼心还生。看看贴锅的那面，金黄才能端上桌。',
    plate: '饭盘搁在出菜口。先把菜铲上去。',
    stove: '空锅不能干烧。先下料。',
    burnt: '焦黑成一片了。关气刷锅，换一份料再来。',
    run: '先找过道，再把盘子落到对应的桌上。',
    wipe: '盘沿洒了酱汁，先擦一下。',
    full: '肚子里还晃着水，缓一阵再喝。',
  }
  const hold = (k: string) => 'galleyview:hold:' + k
  const say = (k: string) => 'galleyview:say:' + k
  const cook = (a: string, b: string | number = '') => 'galley:' + a + (b ? ':' + b : '')
  function route(m: Frame, to: string, grip = hand) {
    const { stove: k, q, p } = m
    if (!k || !q || !p || !('steps' in p)) return null
    if (leaving) return 'galleyview:back'
    const [kind, key] = to.split('.')
    const [held, item] = grip.split('.')
    if (kind === 'tool')
      return held === 'raw' && G.needed(k, q, item)
        ? G.needed(k, q, item) === key
          ? cook(key, item)
          : say('tool')
        : hold(to)
    if (kind === 'raw') {
      const op = G.needed(k, q, key)
      if (op) return held === 'tool' ? (item === op ? cook(op, key) : say('tool')) : hold(to)
      return hold(to)
    }
    if (kind === 'pan') {
      const pan = k.pans[slots.indexOf(key)]
      if (pan) {
        if (held === 'raw') return say('free')
        if (G.burnt(pan)) return cook('clean', key)
        return cook('flip', key)
      }
      const piece = held === 'raw' ? item : selection
      if (!piece || !G.waiting(piece, k)) return say('stove')
      return G.needed(k, q, piece) ? say('raw') : cook('lay', key + '.' + piece)
    }
    if (kind === 'tray') {
      if (held === 'pan') {
        const pan = k.pans[slots.indexOf(item)]
        return !pan
          ? say('missing')
          : pan.next
            ? say('first')
            : G.burnt(pan)
              ? say('burnt')
              : !G.cooked(pan, q)
                ? say('heat')
                : k.rice === false
                  ? say('rice')
                  : cook('lift', item)
      }
      if (held === 'rice' || held === 'lid') return cook(held)
      if (held === 'side') return cook('side', item)
      return G.ready(k, q) ? (p.line ? cook('pass') : hold('tray')) : say('missing')
    }
    if (kind === 'guest') {
      if (k.carrying) {
        if (k.spill) return say('wipe')
        if (held !== 'lane') return say('run')
        if (item !== q.lane) return cook('stumble')
        return +key === q.number ? cook('serve', String(q.number + 1) + '.' + item) : say('table')
      }
      if (held !== 'tray') return 'galleyview:talk:' + key
      if (p.line) return G.ready(k, q) ? cook('pass') : say('missing')
      if (!G.ready(k, q)) return say('missing')
      return +key === q.number ? cook('serve', p.line ? String(q.number + 1) : '') : say('table')
    }
    if (kind === 'fire') return k.pans.some((t) => t && !G.burnt(t)) ? cook('fire', key) : say('stove')
    return null
  }
  function explain(m: Frame) {
    const { p, q, stove: k, compact } = m
    if (leaving)
      return eating(p) && m.d
        ? '交回餐票要 1 分钟。已付 ¥' + m.d.fee + ' 不退。'
        : '交接 1 分钟。这桌的工钱和赏钱都不结。'
    if (reply) return reply
    if (k && q) {
      if (k.spill) return '差点滑倒，酱汁泼到托盘上了。拿旁边的布擦一擦。'
      if (k.carrying)
        return hand.startsWith('lane.')
          ? '端稳了。放在' + table(q.number) + '。'
          : '避开' + q.block + '，从过道送到' + table(q.number) + '。'
      const burnt = k.pans.findIndex((t) => t && G.burnt(t))
      if (burnt >= 0) return pos[burnt] + '锅焦了！点焦锅关气刷洗，两口锅都停火。'
      if (hand === 'tray') return '端稳盘子，送到' + table(q.number) + '。'
      if (hand.startsWith('tool.')) {
        const tool = hand.slice(5)
        const pieces = m.order
          .filter((id) => G.waiting(id, k) && G.needed(k, q, id) === tool)
          .map((id) => (id === 'next' ? '下桌的' : '') + fish[ingredient(q, id)][0])
        return pieces.length
          ? tools[tool] + '。把工具落在' + pieces.join('或') + '上。'
          : '这会儿用不上。先看砧板上的食材。'
      }
      if (hand.startsWith('raw.')) {
        const a = G.needed(k, q, hand.slice(4))
        return a ? '这份还要' + tools[a] + '，从刀架拿工具。' : '压进空锅。下料也占一分钟，两锅一起走火。'
      }
      if (k.side && k.side !== q.side) return '“我点的是' + sides[q.side][0] + '，换一碟行吗？”'
      if (G.ready(k, q))
        return '“齐啦！” 连盘赏 ' + currency(G.bonus(k, q)) + '。端盘送到' + table(q.number) + '。'
      const plate = k.pans.find((t) => t && !t.next && G.cooked(t, q))
      if (plate)
        return k.rice === false ? '饭盘还是空的，赶快从饭桶盛饭。' : '两面都熟了。往右拖到饭盘，或点锅沿起锅。'
      if (
        k.pans.some(
          (t) =>
            t && t.heat[t.face] >= G.target(t, t.face) + Number(!t.face && t.key === (t.next ? q.next : q)?.crisp)
        )
      )
        return '贴锅那面好了。向上抛锅翻面，或者点一下锅心。'
      if (k.pans.some(Boolean)) {
        if (q.number === 0 && !k.prep?.next) return '动一次就煎一分钟。分火阀拧向哪边，哪边旺，另一口停火。'
        const first = k.pans.find((t) => t && !G.cooked(t, q))
        if (first)
          return (
            fish[first.key][0] +
            '还在煎。' +
            (k.fire === 'even' ? '两边各走一火。' : k.fire === 'left' ? '左旺右停。' : '右旺左停。')
          )
        return '下桌的锅先停火，等送完这桌再接手。'
      }
      if (k.remade) return '换了新料，两口锅又对开了。'
      if (q.items.every((v) => k.tray[v])) return '最后还差一碟' + sides[q.side][0] + '。'
      if (k.prep?.next) return '下桌的料已经接了。送完这桌，就接着做。'
      if (k.prep) {
        const key = q.items.find((v) => G.waiting(v, k) && G.needed(k, q, v))
        if (key) {
          const op = G.needed(k, q, key)
          if (!op) return ''
          return (
            '拿' +
            { cut: '菜刀', thread: '竹签', glaze: '酱刷', shell: '虾剪' }[op] +
            '给' +
            fish[key][0] +
            tools[op] +
            '。拖过去，或依次点。'
          )
        }
      }
      return '把备好的料拖进锅里。正面先贴锅。'
    }
    if (p && 'order' in p) {
      if (p.phase === 'cook') return '要什么味儿？调好味把票递到灶边。'
      if (p.phase === 'collect') return '“' + G.queue(p) + ' 号好啦！” 端走跟餐票同号的盘子。'
      if (p.phase === 'seat') return '把餐盘端到空位。' + (m.weather.feel <= 0 ? '窗缝漏风，里头暖和。' : '')
      if (hand === 'sticks') return '筷尖对着热菜。伸到碗里就能吃。'
      if (p.seat?.endsWith('+')) return '一口热茶下去，杯底的碎叶子慢慢打起了旋。'
      if (p.seat?.startsWith('stove')) return '炉子烤热了裤脚。趁热吃，别让饭凉了。'
      if (p.seat?.startsWith('counter')) return '筷子刚摆好，就听见师傅在喊下一桌的号。'
      return m.weather.feel <= 0 ? '玻璃上结了一层霜。风从窗缝里漏进来。' : G.kitchens[m.s.loc][1]
    }
    if (served?.dish) return served.dish.flavor + ' ' + served.line
    if (served?.q) return served.line
    if (choice === 'work')
      return G.issue(m.s) || '拿铲就计时。' + clockAt(G.hours(m.s).end) + ' 收火，没上桌不结钱。'
    if (choice)
      return (
        m.chosen?.reason ||
        '开票后不退款。' + (services.Winter.kitchen(m.s).limited ? '用掉本区今日热食票。' : '')
      )
    if (services.Winter.kitchen(m.s).locked) return '阀门裹上了冰壳。今天停火。'
    return m.port
      ? compact
        ? '点餐看碗和黑板，短工拿围裙。'
        : '“吃饭就看碗和黑板。想上灶，墙上那件围裙是干的。”'
      : G.kitchens[m.s.loc][1]
  }
  function front(m: Frame) {
    const { s, q, stove: k, weather, compact: c } = m
    const clock = clockAt(s.t)
    const wind = weather.sky + '　' + weather.temp + '°C'
    let html =
      '<div class="gy-name"><b>' +
      G.shop(s) +
      '</b><time>' +
      clock +
      '</time><span>' +
      wind +
      '</span><span class="gy-dir">' +
      weather.dir +
      ' ' +
      weather.wind +
      ' m/s</span></div>'
    if (k && q)
      html +=
        '<div class="gy-watch" data-left="' +
        (q.seconds * 1000 - k.ms) +
        '"><b>赶船赏 ' +
        currency(q.rush) +
        '</b><time></time></div>'
    if (m.p) {
      const attr = 'aria-label="' + (eating(m.p) ? '交回餐票' : '交还锅铲') + '"'
      html += leaving
        ? '<div class="gy-off">' +
          m.ui.act('galleyview:back', '留下') +
          m.ui.act('galley:quit', eating(m.p) ? '交回不退' : '交回不结') +
          '</div>'
        : m.ui.act('galleyview:off', eating(m.p) ? '退席' : '交班', 'gy-off', attr)
    }
    if (!c && k && q && !leaving)
      html += '<span class="gy-stop">' + G.hours(s).time + '　工钱 ' + currency(q.wage) + '</span>'
    return html
  }
  function lobby(m: Frame) {
    const { s, q, port, compact: c, pix: p, spot, note, mist } = m
    const locked = services.Winter.kitchen(s)
    const lunch = s.t % D >= 11 * H && s.t % D < 14 * H
    const caseWork = choice === 'work'
    const chosen = choice && !caseWork ? G.menu(s, mains.includes(choice) ? choice + '.' + jar : choice) : null
    m.chosen = chosen
    const x = c ? 7 : 20,
      y = c ? 56 : 44,
      bw = c ? 135 : 190,
      bh = c ? 184 : 157
    A.shop(p, m, c ? 244 : 212)
    const base = c ? 230 : 200
    A.person(p, c ? 196 : 442, base - (c ? 33 : 48), c ? 74 : 110, 6, 'chef')
    m.people.push({ x: c ? 196 : 442, y: base - (c ? 33 : 48), size: c ? 74 : 110, n: 6, mood: 'chef' })
    spot(
      'chat',
      'galleyview:chat',
      c ? 165 : 394,
      base - (c ? 77 : 112),
      c ? 62 : 96,
      c ? 74 : 107,
      port ? '阿獭' : '掌勺师傅',
      'gy-chat'
    )
    A.gull(p, c ? 155 : 278, base - (c ? 13 : 18), c ? 35 : 52, bird % 2)
    spot(
      'bird',
      'galleyview:bird',
      c ? 135 : 250,
      base - (c ? 40 : 51),
      c ? 40 : 65,
      c ? 40 : 52,
      '瞧瞧白鸥',
      'gy-hidden-label'
    )
    if (locked.locked) {
      const u = c ? 161 : 348,
        v = c ? 138 : 150,
        size = c ? 49 : 127
      A.frozen(p, u, v, size)
      spot(
        'valve',
        say('frost'),
        u - size / 2,
        v - size * 0.3,
        size,
        size * 0.63,
        '结冰的阀门',
        'gy-hidden-label'
      )
    } else if (!c) {
      const present = served?.q?.guest ?? guestAt(s, 0)
      A.person(p, 354, 169, 58, present, 'eat')
      m.people.push({ x: 354, y: 169, size: 58, n: present, mood: 'eat' })
      spot(
        'neighbor',
        'galleyview:talk:' + (served?.q?.number || 0),
        317,
        136,
        74,
        64,
        guests[present][0],
        'gy-hidden-label'
      )
      A.wood(p, 306, 191, 92, 17)
      A.bowl(p, 348, 190, 45, served?.q?.items[0] || 'soup', '', null, s.loc)
      mist(348, 183, 22)
      for (let i = 0; i < 3; i++)
        A.bottle(p, 501 + i * 15, 209, 26 + p.rand(12), ['#ab3828', '#4b6c51', '#974529'][i])
      if (lunch) {
        A.person(p, 579, 171, 59, 7)
        m.people.push({ x: 579, y: 171, size: 59, n: 7, mood: 'guest' })
        A.wood(p, 546, 197, 69, 13)
        A.bottle(p, 558, 197, 24, '#4e6652')
      }
    }
    if (port) {
      const ax = c ? 245 : 630,
        aw = c ? 68 : 107
      A.apron(p, ax + aw / 2, c ? 147 : 118, aw)
      spot(
        'shift',
        'galleyview:choose:work',
        ax,
        c ? 93 : 48,
        aw,
        c ? 130 : 153,
        locked.locked ? '停工' : q ? (c ? '短工 ' + table(q.number) : '短工 · ' + table(q.number)) : '已收工',
        'gy-shift' + (caseWork ? ' gy-selected' : ''),
        '',
        '接单看围裙'
      )
    } else {
      A.kitchen(p, c ? 279 : 643, c ? 210 : 170, c ? 64 : 98, 'pot')
      if (!locked.locked) mist(c ? 279 : 643, c ? 186 : 146, 39)
      note(
        c ? 216 : 575,
        c ? 82 : 72,
        c ? 99 : 149,
        36,
        locked.locked ? '停火' : services.W.zones[s.loc][0],
        'gy-sign'
      )
    }
    A.board(p, x, y, bw, bh)
    if (port && page === 'log') {
      const receipts = G.bills(s)
      let history = '<b>双潮 · 手写单</b>'
      receipts.forEach((row, i) => {
        const stamp = row.id.split('/')[4]
        const bill = stamp?.includes('!') ? G.shiftTicket(s, i, parseInt(stamp, 36)) : G.ticket(s, i)
        if (!bill) return
        const stove = G.readReceipt(row, bill)
        history +=
          '<span>' +
          table(i) +
          ' ' +
          currency(row.amount) +
          ' ' +
          (stove && c ? '<br>' : '') +
          (stove ? '连盘' + currency(G.bonus(stove, bill)) + ' 赶船赏' + currency(G.rush(stove, bill)) : '') +
          '</span>'
      })
      const caught = G.mains.filter((k) =>
        s.l.entries.some((r) => r.id.startsWith('galley/') && r.label.includes(fish[k][0]))
      )
      history += '<small>今冬 ' + caught.length + ' 种鱼获</small>'
      note(x + 5, y + 6, bw - 10, bh - 37, history, 'gy-book gy-history')
    } else if (port && (caseWork || page === 'tips')) {
      const lines =
        caseWork && q
          ? '<b>' +
            table(q.number) +
            '　' +
            currency(q.wage) +
            '</b><span>' +
            q.request +
            '</span><span>头盘 ' +
            q.warm +
            ' 分钟内，没换料<br>连盘赏 ' +
            currency(q.bonus) +
            '<br>' +
            q.seconds +
            ' 秒内赶船赏 ' +
            currency(q.rush) +
            '</span>'
          : '<b>灶边贴纸</b><span>动一下，煎一分钟。<br>对开两边各一火，<br>独旺两火，另边停。<br>金黄翻面，再煎脆边。<br>下桌可先备，送桌交接。</span>'
      note(x + 8, y + 6, bw - 16, bh - 36, lines, 'gy-book')
    } else if (port) {
      note(
        x + 5,
        y + 8,
        bw - 10,
        22,
        '双潮铁板　' +
          (locked.locked ? '停火' : c ? G.hours(s).time.replaceAll(':00', '') + '时' : G.hours(s).time),
        'gy-chalktitle'
      )
      const hh = c ? 20 : 17
      mains.forEach((k, i) => {
        const dish = G.menu(s, k + '.' + jar)
        if (!dish) return
        spot(
          'dish.' + k,
          'galleyview:choose:' + k,
          x + 9,
          y + 31 + hh * i,
          bw - 18,
          hh,
          '<span>' + fish[k][3] + '</span><b>¥' + dish.fee + '</b>',
          'gy-chalk' + (k === choice ? ' gy-selected' : ''),
          locked.locked ? '' : 'sample.' + k,
          dish.meal.name + ' ¥' + dish.fee
        )
      })
    } else {
      note(
        x + 9,
        y + 10,
        bw - 18,
        bh - 22,
        '<b>' +
          G.shop(s) +
          '</b><span>' +
          services.W.zones[s.loc][0] +
          (c ? ' 堂食</span><span>' : ' · 堂食</span><span>') +
          (locked.reason ||
            (locked.limited
              ? '今日凭票，限一份'
              : G.site(s) < 0
                ? '通宵开灶'
                : '招牌 ' + (s.loc === 10 ? '06:00–24:00' : '06:00–20:00'))) +
          '</span><small>' +
          G.kitchens[s.loc][1] +
          '</small>',
        'gy-book'
      )
    }
    if (port)
      for (const [i, key] of ['menu', 'log', 'tips'].entries()) {
        const ww = (bw - 12) / 3
        spot(key, 'galleyview:' + key, x + 6 + i * ww, y + bh - 30, ww, 25, ['鱼饭', '回单', '贴纸'][i], 'gy-tab')
      }
    const y1 = c ? 310 : 288,
      y2 = c ? 411 : 288
    const menu =
      G.site(s) < 0
        ? ['soup']
        : port
          ? ['soup', 'local', mains.includes(choice) ? choice : selection || mains[0]]
          : ['soup', 'local']
    if (!c && port) {
      A.wood(p, 20, 247, 535, 87, true)
      A.kitchen(p, 187, 286, 69, 'sticks')
    }
    for (const [i, key] of menu.entries()) {
      const main = i === 2
      const xx = c ? [61, 176, 65][i] : port ? [104, 273, 453][i] : menu.length === 1 ? 319 : [197, 431][i]
      const yy = main ? y2 : y1
      const diameter = c ? (main ? 115 : 103) : port ? 146 : 192
      const d = G.menu(s, main ? key + '.' + jar : key)
      if (!d) continue
      if (locked.locked) {
        A.bowl(p, xx, yy, diameter, 'empty')
        A.kitchen(p, xx, yy - diameter * 0.14, diameter * 0.78, 'lid')
      } else A.bowl(p, xx, yy, diameter, key, main ? jar : '', null, s.loc)
      if (!d.reason) mist(xx, yy - diameter * 0.19, diameter * 0.32)
      const hw = c ? (main ? 124 : 108) : port ? 159 : 205
      spot(
        'dish.' + i,
        'galleyview:choose:' + key,
        xx - hw / 2,
        yy - diameter * 0.38,
        hw,
        diameter * 0.72 + 18,
        (main ? fish[key][3] : d.meal.name) + ' ¥' + d.fee,
        'gy-bowl' + (choice === key ? ' gy-selected' : ''),
        locked.locked ? '' : 'sample.' + key,
        d.meal.name + ' ¥' + d.fee
      )
    }
    if (port)
      Object.keys(sides).forEach((key, i) => {
        const x = c ? 157 + i * 45 : 366 + i * 77,
          y = c ? 397 : 365
        A.side(p, x, y, c ? 41 : 56, key)
        spot(
          'jar.' + key,
          'galleyview:jar:' + key,
          x - (c ? 22 : 36),
          y - 22,
          c ? 44 : 72,
          c ? 61 : 57,
          sides[key][0],
          'gy-jar' + (jar === key ? ' gy-selected' : ''),
          locked.locked ? '' : 'pickle.' + key
        )
      })
    const xx = c ? 273 : 665,
      yy = c ? 285 : 272,
      size = c ? 81 : 139
    A.till(p, xx, yy, size)
    spot(
      'till',
      locked.locked ? say('frost') : say('till'),
      xx - size * 0.46,
      yy - size * 0.33,
      size * 0.92,
      size * 0.67,
      '查价',
      'gy-hidden-label'
    )
    note(
      xx - size * 0.33,
      yy - size * 0.29,
      size * 0.64,
      size * 0.19,
      locked.locked ? '停 火' : chosen ? '¥' + chosen.fee : caseWork ? '短 工' : '开 票',
      'gy-led'
    )
    if (caseWork) {
      A.kitchen(p, c ? 212 : 651, c ? 478 : 358, c ? 68 : 91, 'spatula')
      const reason = G.issue(s)
      if (!reason && q)
        spot(
          'take',
          'galley:take',
          c ? 146 : 590,
          c ? 441 : 317,
          c ? 140 : 126,
          c ? 64 : 78,
          '拿铲开工 · ' + q.seconds + '秒',
          'gy-prime',
          '',
          '开工计时'
        )
      else note(c ? 127 : 584, c ? 442 : 326, c ? 189 : 163, 61, reason, 'gy-error')
    } else if (chosen) {
      const sx = c ? 131 : 571,
        sy = c ? 445 : 325,
        sw = c ? 184 : 185
      A.board(p, sx, sy, sw, c ? 61 : 67, true)
      const why = chosen.reason
      if (why) note(sx + 5, sy, sw - 10, c ? 61 : 67, chosen.meal.name + ' · ' + why, 'gy-error gy-ink')
      else
        spot(
          'pay',
          cook('order', choice + (mains.includes(choice) ? '.' + jar : '')),
          sx,
          sy,
          sw,
          c ? 61 : 67,
          '<span>' + chosen.meal.name + ' · ' + chosen.min + '分钟</span><b>付 ¥' + chosen.fee + ' 开票</b>',
          'gy-pay'
        )
    } else if (served?.q) {
      const row = G.bills(s).at(-1)
      if (!row) return
      note(
        c ? 127 : 578,
        c ? 444 : 334,
        c ? 190 : 172,
        57,
        table(served.q.number) + ' 已收工钱和赏钱 ' + currency(row.amount),
        'gy-delivered'
      )
    } else {
      if (port) {
        const line =
          locked.reason ||
          (q
            ? G.issue(s) || '第' + table(q.number) + ' · ' + guests[q.guest][0] + '<br>' + q.request
            : '四桌都吃上了。')
        note(c ? 130 : 572, c ? 446 : 323, c ? 184 : 180, c ? 56 : 72, line, 'gy-scrap')
      }
    }
    if (!c && port)
      note(
        17,
        362,
        276,
        31,
        locked.reason || (locked.limited ? '每人一票，按区限供' : '热汤面全天 · 现点现做'),
        'gy-shopmark'
      )
    if (!port) {
      A.kitchen(p, c ? 78 : 98, c ? 420 : 362, c ? 76 : 87, 'tea')
      A.kitchen(p, c ? 133 : 338, c ? 401 : 373, c ? 73 : 96, 'sticks')
      A.crockery(p, c ? 182 : 487, c ? 417 : 373, c ? 40 : 52, true)
    }
  }
  function firemark(pan: Pan, i: number, q: Ticket, c: boolean) {
    const hot = pan.heat[i],
      goal = G.target(pan, i)
    const want = !i && pan.key === (pan.next ? q.next : q)?.crisp
    const done = hot >= goal + Number(want)
    const name =
      hot > goal + 1
        ? '焦黑'
        : hot === goal + 1
          ? '脆边'
          : hot === goal
            ? '金黄'
            : (c ? '欠' : '差') + (goal - hot) + '火'
    return (
      '<span class="' +
      (done ? 'gy-hot' : '') +
      '">' +
      (pan.face === i ? '▼' : '') +
      (i ? '反' : '正') +
      ' ' +
      name +
      (want && !done ? '要脆' : '') +
      '</span>'
    )
  }
  function plated(p: Pixels, q: Ticket, k: Stove, x0: number, stepY: number, dishWidth: number) {
    const pieces = q.items
    A.crockery(p, x0, stepY, dishWidth * 0.87)
    p.ellipse(x0, stepY - 4, Math.round(dishWidth * 0.35), Math.round(dishWidth * 0.13), '#ffedc1')
    pieces.forEach((piece, i) =>
      A.food(
        p,
        x0 + dishWidth * 0.21 * (i - (pieces.length - 1) / 2),
        stepY - 9 + i * 3,
        dishWidth * (pieces.length > 1 ? 0.5 : 0.69),
        piece,
        'gold',
        true
      )
    )
    A.side(p, x0 + dishWidth * 0.31, stepY + 5, dishWidth * 0.22, k.side)
    if (k.lid) A.kitchen(p, x0, stepY - 12, dishWidth * 0.79, 'lid')
  }
  function hall(m: Frame) {
    const { s, q, stove: k, pix: p, w, compact: c, note, spot, mist } = m
    if (!q || !k || !m.platter) return
    const { rect, ellipse, line, patch, shape, halo, rand } = p
    A.shop(p, m, c ? 131 : 125)
    const floor = c ? 131 : 125
    for (let j = 0; j < 9; j++) {
      const h = 18 + j * 5,
        y = floor + 18 * j + 2.5 * j * (j - 1)
      rect(0, y, w, h, '#543539')
      const span = Math.round(h * 1.7)
      for (let i = (-(j % 2) * span) / 2; i < w; i += span) {
        rect(i, y + 1, span - 1, h - 1, p.pick(['#805049', '#875146', '#965b46', '#79504d']))
        rect(i, y + 1, span - 1, 1, '#b57751')
        patch(i, y + 1, span - 1, h - 2, ['#33172540', '#f2a0642d', '#f6c9991c'], span * 1.4, 6, 2)
      }
    }
    p.fade(0, floor, w, m.h - floor, '#14162b83', '#35132630')
    if (!c) {
      for (let i = 0; i < 7; i++) A.bottle(p, 281 + i * 32, 116, 17 + rand(13), i % 2 ? '#225663' : '#8c452e')
      A.wood(p, 251, 116, 265, 13)
    }
    const chosen = hand.startsWith('lane.')
    const width = c ? 104 : 195
    const nearY = c ? 264 : 250
    for (let i = 0; i < 4; i++) {
      const x = i % 2 ? w - (c ? 58 : 120) : c ? 58 : 120
      const y = i > 1 ? nearY : c ? 154 : 125
      const scale = i > 1 ? 1 : 0.86
      const ww = width * scale
      const guest = guestAt(s, i)
      const hh = ww * 0.26
      const mood = i < q.number ? 'eat' : i === q.number && k.spill ? 'frown' : 'guest'
      ellipse(x, y + hh, Math.round(ww * 0.54), Math.round(hh * 0.55), '#1c1426a1')
      A.person(p, x + (i % 2 ? 7 : -7), y - ww * 0.22, ww * 0.55, guest, mood)
      m.people.push({ x: x + (i % 2 ? 7 : -7), y: y - ww * 0.22, size: ww * 0.55, n: guest, mood })
      for (const d of [-1, 1]) {
        rect(x + d * ww * 0.37, y + hh * 0.34, 8, hh, '#351e29')
        rect(x + d * ww * 0.37, y + hh * 0.34, 3, hh, '#9f6340')
      }
      shape([x - ww * 0.43, y - 8, x + ww * 0.43, y - 8, x + ww * 0.5, y + hh, x - ww * 0.5, y + hh], '#40202c')
      A.wood(p, x - ww * 0.48, y - 5, ww * 0.96, hh + 1, true)
      A.bottle(p, x + ww * 0.33, y + hh * 0.28, Math.round(ww * 0.14) + 5, '#873621')
      A.crockery(p, x - ww * 0.33, y + hh * 0.12, ww * 0.18, true)
      if (i < q.number) {
        A.bowl(p, x, y + 2, ww * 0.42, ticket(G.ticket(s, i)).items[0])
        mist(x, y - 11, 19)
      }
      const spotId = 'guest.' + i
      spot(
        spotId,
        route(m, spotId),
        x - ww * 0.5,
        y - ww * 0.47,
        ww,
        ww * 0.47 + hh + 9,
        table(i),
        'gy-guest gy-seated' + (q.number === i ? ' gy-waiting' : ''),
        '',
        table(i) + ' · ' + guests[guest][0],
        String(i + 1)
      )
    }
    const laneY = (m.lineY = c ? 349 : 261)
    const gap = c ? 81 : 103
    const center = w / 2
    const stepY = chosen ? (c ? 201 : 181) : c ? 443 : 348
    const x0 = chosen ? center + (q.lane === 'left' ? -1 : 1) * (c ? 6 : 58) : center
    for (let i = 0; i < 2; i++) {
      const lane = slots[i],
        x = center + (i ? gap : -gap)
      const free = lane === q.lane
      const ww = c ? 113 : 115
      halo(x, laneY, ww * 0.78, '#ffbb4f25')
      if (free) {
        for (let j = 0; j < 5; j++) {
          const xx = x + (j % 2 === 0 ? -9 : 8),
            y = laneY + 26 - j * 11
          ellipse(xx, y, 5, 8, '#371e2b68')
          rect(xx - 4, y + 3, 8, 2, '#f3d29744')
        }
      } else if (q.block === '雪水') {
        for (let j = 0; j < 28; j++) {
          const u = x + rand(ww * 0.69) - ww * 0.345,
            v = laneY - 16 + rand(38)
          ellipse(u, v, 14, 5, '#7999b2b2')
          line(u - 4, v, u + 2, v, '#ffdf9a')
          rect(u + 8, v, 8, 1, '#e3eaff')
        }
      } else if (q.block === '白鸥') {
        A.gull(p, x, laneY - 8, 70, true)
        A.gull(p, x + 31, laneY + 12, 33, false)
      } else if (q.block === '推车') {
        for (const d of [-1, 1]) {
          ellipse(x + d * 33, laneY + 19, 6, 6, '#141625')
          rect(x + d * 33 - 2, laneY - 33, 4, 50, '#afafb0')
        }
        A.metal(p, x - 40, laneY + 10, 80, 7)
        A.metal(p, x - 40, laneY - 17, 80, 6)
        for (let j = 0; j < 3; j++) {
          A.crockery(p, x - 16, laneY - 25 + j * 3, 31)
          A.crockery(p, x + 12, laneY - 5 + j * 3, 25)
        }
      } else {
        for (let j = 0; j < 3; j++) {
          A.wood(p, x - 42, laneY - 18 + 15 * j, 86, 14, true)
          rect(x - 17, laneY - 15 + 15 * j, 32, 6, '#221525')
        }
        A.food(p, x, laneY - 25, 75, 'mackerel')
      }
      if (!k.spill && !chosen)
        spot(
          'lane.' + lane,
          free ? hold('lane.' + lane) : cook('stumble'),
          x - ww / 2,
          laneY - 30,
          ww,
          68,
          free ? pos[i] + '过道' : (q.block ?? ''),
          'gy-lane',
          '',
          '走' + pos[i] + '边 · ' + (free ? '过道' : q.block),
          i ? 'D' : 'A'
        )
    }
    const cx = center,
      cy = c ? 340 : 250
    ellipse(cx, cy + 28, c ? 24 : 47, 12, '#170f2090')
    const stoveW = c ? 30 : 64
    A.metal(p, cx - stoveW / 2, cy - 24, stoveW, 48)
    rect(cx - stoveW * 0.35, cy - 12, stoveW * 0.7, 24, '#290e19')
    for (let i = 0; i < stoveW * 0.68; i += 5) rect(cx - stoveW * 0.29 + i, cy - 8, 2, 16, '#e96018')
    halo(cx, cy, stoveW, '#ff912e95')
    A.kitchen(p, cx, cy - 36, stoveW * 0.83, 'tea')
    mist(cx, cy - 50, 12)
    if (!chosen) {
      A.board(p, center - (c ? 49 : 71), c ? 70 : 45, c ? 98 : 142, c ? 59 : 53, true)
      note(
        center - (c ? 46 : 69),
        c ? 70 : 45,
        c ? 92 : 138,
        c ? 57 : 51,
        '<b>' + table(q.number) + (c ? ' ' : ' · ') + sides[q.side][0] + '</b><span>' + q.name + '</span>',
        'gy-ticket'
      )
    }
    const dishWidth = chosen ? (c ? 84 : 148) : c ? 163 : 198
    A.wood(p, x0 - dishWidth * 0.55, stepY - dishWidth * 0.19, dishWidth * 1.1, dishWidth * 0.39)
    plated(m.platter, q, k, x0, stepY, dishWidth)
    if (G.warm(k, q)) mist(x0, stepY - 25, 31, 'dish')
    const cents = q.wage + G.bonus(k, q)
    const label =
      table(q.number) +
      ' <b class="gy-total" data-late="' +
      currency(cents) +
      '">' +
      currency(cents + G.rush(k, q)) +
      '</b>'
    const hitWidth = dishWidth * 1.08
    if (k.spill) {
      m.platter.patch(x0 - 39, stepY, 89, 36, ['#cd4819', '#e89532', '#ffb751'], 40, 5, 3)
      const dx = c ? 268 : 571
      rect(dx - 25, stepY - 17, 50, 33, '#202039')
      rect(dx - 24, stepY - 18, 48, 31, '#99b5ae')
      for (let j = 0; j < 5; j++) rect(dx - 24, stepY - 14 + j * 6, 48, 2, '#36758c')
      spot('wipe', cook('wipe'), dx - 40, stepY - 28, 80, 67, '擦盘沿', 'gy-wipe', 'wipe', '擦掉洒出的酱汁', 'W')
    }
    spot(
      'carry',
      say('run'),
      x0 - hitWidth / 2,
      stepY - dishWidth * 0.25,
      hitWidth,
      dishWidth * 0.48 + 10,
      label,
      'gy-carry',
      k.spill ? '' : 'carry',
      '端盘 · ' + table(q.number)
    )
  }

  function station(m: Frame) {
    const { s, q, stove: k, compact: c, pix: p, spot, note, mist } = m
    if (!k || !q) return
    const next = q.next && (k.prep?.next || s.t + (3 + q.next.limit) * 60 <= G.hours(s).end)
    const order = q.items.concat(next ? ['next'] : [])
    m.order = order
    A.shop(p, m, c ? 122 : 118, true)
    const left = c ? 4 : 12,
      top = c ? 55 : 38,
      bw = c ? 132 : 187,
      bh = c ? 64 : 75
    A.board(p, left, top, bw, bh, true)
    note(
      left + 4,
      top + 1,
      bw - 8,
      bh - 2,
      '<b>' +
        table(q.number) +
        ' · ' +
        sides[q.side][0] +
        '</b><span>' +
        q.name +
        '</span>' +
        (q.crisp
          ? '<strong>' + fish[q.crisp][0] + '正面要脆</strong>'
          : c
            ? ''
            : '<small>' + guests[q.guest][0] + '</small>'),
      'gy-ticket'
    )
    for (let i = 0; i < 4; i++) {
      const xx = c ? 160 + i * 45 : 249 + 92 * i
      const delivered = i < q.number,
        owner = i === q.number
      const guest = guestAt(s, i)
      const yy = c ? 91 : 78
      const size = c ? (owner ? 41 : 38) : owner ? 64 : 55
      const sour =
        k.pans.some((pan) => pan && G.burnt(pan)) || (k.side && k.side !== q.side) || k.ms >= q.seconds * 1000
      const mood = delivered ? 'eat' : owner ? (sour ? 'frown' : G.ready(k, q) ? 'happy' : 'guest') : 'guest'
      A.person(p, xx, yy, size, guest, mood)
      m.people.push({ x: xx, y: yy, size, n: guest, mood })
      A.wood(p, xx - (c ? 21 : 40), c ? 109 : 103, c ? 42 : 82, c ? 8 : 11)
      if (delivered) A.bowl(p, xx, c ? 107 : 96, c ? 27 : 42, 'rice')
      if (!c) A.bottle(p, xx + 33, 106, 21, '#924630')
      spot(
        'guest.' + i,
        route(m, 'guest.' + i),
        xx - (c ? 22 : 39),
        c ? 58 : 39,
        c ? 44 : 78,
        c ? 61 : 75,
        table(i),
        'gy-guest' + (owner ? ' gy-waiting' : ''),
        '',
        table(i) + ' · ' + guests[guest][0]
      )
    }
    if (!c) {
      A.board(p, 584, 46, 169, 65)
      const min = q.warm + (k.lid ? 2 : 0)
      const heat = Object.keys(k.tray).length
        ? G.warm(k, q)
          ? '头盘 ' + G.oldest(k) + ' 分钟'
          : '头盘凉了'
        : '头盘 ' + min + ' 分钟内送'
      note(
        591,
        50,
        155,
        57,
        '<b>' +
          heat +
          ' · 连盘赏 ' +
          currency(G.bonus(k, q)) +
          '</b><span>' +
          (q.cold ? '风硬，盖好盘。' : next ? '可先备' + table(q.number + 1) + '，上桌换单。' : '收火前端完。') +
          '</span>',
        'gy-book'
      )
    }
    const bx = c ? 4 : 10,
      by = c ? 125 : 125,
      aw = c ? 312 : 164,
      ah = c ? 53 : 197
    A.wood(p, bx, by, aw, ah, true)
    const foodKeys = ['4', '5', '6', '0']
    order.forEach((id, i) => {
      const key = ingredient(q, id),
        following = id === 'next'
      const dx = c ? aw / order.length : aw,
        dy = c ? ah : ah / order.length
      const xx = bx + (c ? i * dx : 0),
        yy = by + (c ? 0 : i * dy)
      const cx = c ? xx + dx / 2 : xx + aw * 0.31,
        cy = yy + dy / 2 - (c ? 6 : 0)
      const waiting = G.waiting(id, k)
      const op = G.needed(k, q, id)
      if (following) {
        p.rect(xx, yy, dx, dy, '#033c5966')
        if (!c) p.line(xx, yy, xx + dx - 1, yy, '#c2efd1', 1, 3)
      }
      if (waiting) {
        const size = c ? Math.min(dx * 0.8, 76) : Math.min(90, dy * 1.8)
        p.ellipse(cx + 1, cy + 7, Math.round(size * 0.38), Math.round(size * 0.11), '#44182770')
        A.food(
          p,
          cx,
          cy,
          size,
          key,
          !op && G.prep[key].includes('glaze') ? 'glaze' : 'raw',
          !op || (k.prep?.[id] ?? 0) > 0
        )
        if (Object.hasOwn(tools, m.motion) && id === m.repeat)
          m.flight = { x: cx + 18, y: cy - 13, u: cx - 17, v: cy + 6, kind: m.motion, peak: 0, ms: 320 }
        if (op && (!c || order.length < 3))
          A.kitchen(p, c ? cx - dx * 0.33 : xx + dx * 0.55, c ? cy : cy - 13, c ? 28 : 24, op)
        const label = (following ? table(q.number + 1) + ' ' : '') + fish[key][0]
        const action = op ? tools[op] : '下锅'
        spot(
          'raw.' + id,
          route(m, 'raw.' + id),
          xx,
          yy,
          dx,
          dy,
          c
            ? '<span>' + (following ? table(q.number + 1) : fish[key][0]) + '·' + action + '</span>'
            : '<span>' + label + '<br><b>' + action + '</b></span>',
          'gy-raw' + (selection === id ? ' gy-selected' : '') + (op && hand === 'tool.' + op ? ' gy-match' : ''),
          'raw.' + id,
          label + ' · ' + action,
          foodKeys[i]
        )
      } else {
        const status = k.tray[id] ? '已起锅' : '在锅里'
        note(xx, yy, dx, dy, c ? status : fish[key][0] + ' · ' + status, 'gy-imprint')
      }
    })
    const rackY = c ? 183 : 331,
      rackH = c ? 48 : 61
    A.metal(p, bx, rackY, aw, rackH)
    const keys = ['V', 'B', 'N', 'M']
    Object.keys(tools).forEach((tool, i) => {
      const xx = bx + (i * aw) / 4
      A.kitchen(p, xx + aw / 8, rackY + (c ? 17 : 23), c ? 46 : 39, tool)
      spot(
        'tool.' + tool,
        route(m, 'tool.' + tool),
        xx,
        rackY,
        aw / 4,
        rackH,
        tools[tool],
        'gy-tool' + (hand.startsWith('raw.') && G.needed(k, q, hand.slice(4)) === tool ? ' gy-match' : ''),
        'tool.' + tool,
        tools[tool],
        keys[i]
      )
    })
    const stoveY = c ? 236 : 124,
      sx = c ? 3 : 183,
      sw = c ? 314 : 391,
      sh = c ? 169 : 268
    A.metal(p, sx, stoveY, sw, sh)
    p.rect(sx + sw / 2 - 1, stoveY + 4, 2, sh - (c ? 52 : 75), '#221e2c')
    const sy = c ? 296 : 221
    slots.forEach((slot, i) => {
      const pan = k.pans[i],
        xx = sx + sw * (0.25 + 0.5 * i)
      const size = c ? 131 : 191
      const flame = G.fires[k.fire][i]
      const animate = pan && ['lay', 'flip'].includes(m.motion) && m.repeat?.split('.')[0] === slot
      A.pan(p, xx, sy, size, pan, flame, i, !!animate)
      if (animate) {
        const turning = m.motion === 'flip'
        const index = order.indexOf(m.repeat.split('.')[1])
        const x = turning ? xx : c ? bx + ((index + 0.5) * aw) / order.length : bx + aw * 0.31
        const y = turning ? sy : c ? by + ah / 2 : by + ((index + 0.5) * ah) / order.length
        const up = 1 - pan.face
        const color = pan.heat[up] >= G.target(pan, up) ? 'gold' : pan.heat[up] ? 'glaze' : 'raw'
        m.flight = {
          x,
          y,
          u: xx,
          v: sy,
          kind: m.motion,
          food: pan.key,
          color,
          size: size * 0.65,
          peak: turning ? size * (c ? 0.165 : 0.245) : 28,
          ms: turning ? 420 : 270,
        }
      }
      const label = (pan?.next ? '下桌 ' : '') + (pan ? fish[pan.key][0] : '空锅')
      const state = pan
        ? G.burnt(pan)
          ? '焦黑 · 刷锅'
          : G.cooked(pan, q)
            ? '熟了'
            : pan.face
              ? '反面贴锅'
              : '正面贴锅'
        : '空锅'
      const width = sw / 2 - 6,
        l = xx - width / 2
      const mark = pan
        ? firemark(pan, 0, q, c) + firemark(pan, 1, q, c)
        : pos[i] + '锅 · ' + (flame === 2 ? '旺火' : flame ? '对开' : '停火')
      note(l, stoveY + 3, width, c ? 22 : 27, mark, 'gy-pan-title')
      const target = 'pan.' + slot
      const g = pan && !G.burnt(pan) ? target : ''
      const hot = pan ? (G.burnt(pan) ? ['W', 'R'] : ['A', 'D']) : ['Q', 'E']
      const detail = pan ? (G.burnt(pan) ? '焦黑 · 刷锅' : label + (G.cooked(pan, q) ? ' · 熟了' : '')) : ''
      spot(
        target,
        route(m, target),
        l,
        stoveY + (c ? 26 : 32),
        width,
        c ? 73 : 126,
        detail,
        'gy-pan gy-' + slot + (pan && G.burnt(pan) ? ' gy-burn' : ''),
        g,
        pos[i] + '锅 ' + label + ' · ' + state,
        hot[i]
      )
      if (pan) {
        if (flame || G.burnt(pan)) mist(xx, sy - 8, size * 0.31, G.burnt(pan) ? 'burn' : 'oil')
        const lift = !pan.next && G.cooked(pan, q)
        if (lift) {
          const size = c ? 54 : 74
          const ux = xx + width * 0.23,
            uy = sy + (c ? 39 : 63)
          A.kitchen(p, ux, uy, size, 'spatula')
          spot(
            'lift.' + slot,
            k.rice === false ? say('rice') : cook('lift', slot),
            ux - size / 2,
            uy - (c ? 20 : 21),
            size,
            c ? 35 : 40,
            '起锅',
            'gy-lift',
            target,
            label + ' 起锅',
            i ? 'C' : 'Z'
          )
        }
      } else if (!c)
        note(l + 14, sy + 72, width - 28, 18, i ? 'E 下料　D 翻面　C 起锅' : 'Q 下料　A 翻面　Z 起锅', 'gy-short')
    })
    const fy = c ? 361 : 320,
      fh = c ? 41 : 64
    const rail = c ? sw - 14 : sw - 52
    const fx = sx + (sw - rail) / 2
    p.rect(fx, fy, rail, fh, '#141827')
    p.rect(fx + 2, fy + 2, rail - 4, fh - 4, '#413c40')
    p.rect(fx + 9, fy + 6, rail - 18, fh - 14, '#272431')
    p.rect(fx + rail / 6, fy + (c ? 10 : 20), (rail * 2) / 3, 6, '#110e20')
    p.rect(fx + rail / 6, fy + (c ? 11 : 21), (rail * 2) / 3, 1, '#9d6844')
    Object.keys(G.fires).forEach((f, i) => {
      const xx = fx + (rail * (i + 0.5)) / 3,
        yy = fy + (c ? 12 : 22)
      p.rect(xx - 3, yy - 3, 6, 9, '#ac754e')
      if (k.fire === f) {
        p.ellipse(xx, yy, c ? 17 : 22, c ? 10 : 15, '#161321')
        p.ellipse(xx, yy - 3, c ? 16 : 21, c ? 9 : 14, '#aa422b')
        p.ellipse(xx, yy - 6, c ? 14 : 18, c ? 7 : 12, '#e16b37')
        p.rect(xx - 9, yy - 8, 18, 3, '#ffd589')
      }
      spot(
        'fire.' + f,
        route(m, 'fire.' + f),
        fx + (i * rail) / 3,
        fy,
        rail / 3,
        fh,
        ['左旺', '对开', '右旺'][i],
        'gy-fire' + (k.fire === f ? ' gy-selected' : ''),
        'fire.' + f,
        '分火阀 · ' + ['左旺', '对开', '右旺'][i],
        String(i + 1)
      )
    })
    const rx = c ? 27 : 626,
      ry = c ? 445 : 156
    if (k.prep) {
      A.kitchen(p, rx, ry, c ? 54 : 80, 'rice')
      if (!k.rice) {
        mist(rx, ry - 13, 14)
        spot(
          'rice',
          cook('rice'),
          rx - (c ? 25 : 42),
          ry - (c ? 27 : 36),
          c ? 50 : 84,
          c ? 67 : 82,
          '盛饭',
          'gy-rice',
          'rice',
          '盛一勺饭',
          'S'
        )
      }
      const lx = c ? 29 : 713,
        ly = c ? 494 : 155
      const canCover = q.items.every((v) => k.tray[v]) && !k.lid && G.warm(k, q)
      if (!k.lid && !c) A.kitchen(p, lx, ly, 66, 'lid')
      if (canCover) {
        if (c) A.kitchen(p, lx, ly - 5, 49, 'lid')
        spot(
          'lid',
          cook('lid'),
          lx - (c ? 25 : 34),
          ly - (c ? 20 : 33),
          c ? 50 : 68,
          c ? 37 : 75,
          '保温盖',
          'gy-lid',
          'lid',
          '扣上保温盖',
          'L'
        )
      }
    }
    const tx = c ? 108 : 672,
      ty = c ? 446 : 257,
      tw = c ? 101 : 166,
      th = c ? 75 : 93
    A.wood(p, tx - tw / 2, ty - th / 2, tw, th)
    p.rect(tx - tw / 2 + 3, ty - th / 2 + 3, tw - 6, th - 6, '#491e24')
    A.crockery(p, tx, ty - 4, tw * 0.88)
    if (k.rice !== false) {
      p.ellipse(tx, ty - 6, Math.round(tw * 0.33), Math.round(tw * 0.14), '#ffeaca')
      p.patch(tx - tw * 0.22, ty - 16, tw * 0.46, 16, ['#ddad77', '#fffada'], 45, 2)
      const tray = Object.keys(k.tray)
      tray.forEach((piece, i) => {
        const xx = tx + tw * 0.21 * (i - (tray.length - 1) / 2),
          yy = ty - 12 + i * 4,
          size = tw * (tray.length > 1 ? 0.47 : 0.69)
        if (m.motion === 'lift' && i === tray.length - 1) {
          m.flight = {
            x: sx + sw * (0.25 + 0.5 * slots.indexOf(m.repeat)),
            y: sy,
            u: xx,
            v: yy,
            kind: 'lift',
            food: piece,
            color: 'gold',
            size,
            peak: 61,
            ms: 340,
          }
        } else A.food(p, xx, yy, size, piece, 'gold', true)
      })
      if (tray.length && G.warm(k, q)) mist(tx, ty - 19, tw * 0.24)
    }
    if (k.side) A.side(p, tx + tw * 0.28, ty + 4, tw * 0.25, k.side)
    if (k.lid) A.kitchen(p, tx, ty - 10, tw * 0.78, 'lid')
    const ready = G.ready(k, q)
    const base = q.wage + G.bonus(k, q)
    const total =
      '<b class="gy-total" data-late="' + currency(base) + '">' + currency(base + G.rush(k, q)) + '</b>'
    const missing = k.rice === false ? '空盘' : !k.side ? '缺小菜' : G.warm(k, q) ? '出菜口' : '头盘已凉'
    spot(
      'tray',
      route(m, 'tray'),
      tx - tw / 2,
      ty - th / 2,
      tw,
      th + 7,
      ready ? '端盘 ' + total : missing,
      'gy-tray' + (ready ? ' gy-ready' : ''),
      'tray',
      ready ? '端盘送到' + table(q.number) : '饭盘 · ' + missing,
      ready ? 'F' : ''
    )
    Object.keys(sides).forEach((key, i) => {
      const xx = c ? 188 + i * 51 : 613 + i * 59,
        yy = c ? 445 : 347
      A.side(p, xx, yy, c ? 44 : 49, key)
      spot(
        'side.' + key,
        k.side === key ? say('plate') : cook('side', key),
        xx - (c ? 25 : 28),
        yy - 23,
        c ? 50 : 56,
        c ? 71 : 68,
        sides[key][0],
        'gy-jar' + (k.side === key ? ' gy-selected' : ''),
        'side.' + key,
        sides[key][0],
        String(i + 7)
      )
    })
    if (c)
      note(
        57,
        492,
        254,
        18,
        (next ? '下桌可先备 · ' : '') +
          (q.cold ? '风大 ' : '') +
          (Object.keys(k.tray).length
            ? G.warm(k, q)
              ? '头盘余 ' + (q.warm + Number(k.lid) * 2 - G.oldest(k)) + ' 分钟'
              : '头盘已凉'
            : '头盘 ' + q.warm + ' 分钟内') +
          ' · 连盘赏 ' +
          currency(G.bonus(k, q)),
        'gy-warm'
      )
  }
  function dining(m: Frame) {
    const { s, d, compact: c, pix: b, w, spot, note, mist } = m
    const p = eating(m.p)
    const meal = d || served?.dish
    if (!meal) return
    const phase = p?.phase || 'return'
    const n = p ? G.queue(p) : ''
    const local = meal.key === 'local'
    const title = meal.meal.name
    const action = local ? G.kitchens[s.loc][0] : meal.key === 'soup' ? '捞汤面' : '翻一面，收点酱'
    const adding = phase === 'cook',
      pickup = phase === 'collect',
      atTable = phase === 'eat',
      sitting = phase === 'seat'
    const top = c ? 247 : 218
    A.shop(b, m, top)
    if ((adding || pickup) && p) {
      const xx = c ? 185 : 390,
        yy = top - (c ? 60 : 62),
        size = c ? 113 : 128
      A.person(b, xx, yy, size, 6, 'stir')
      spot('chef', 'galleyview:chat', xx - 54, top - 120, 108, 114, action, 'gy-chat')
      m.people.push({ x: xx, y: yy, size, n: 6, mood: 'chef' })
      const potX = c ? 272 : 531,
        potW = c ? 79 : 112
      A.kitchen(b, potX, top - 34, potW, 'boil')
      m.pot = { x: potX, y: top - 34 - potW * 0.17, w: potW, sx: xx + size * 0.25, sy: yy + size * 0.25 }
      spot('stove', 'galleyview:pot', c ? 247 : 470, top - 128, c ? 70 : 114, 124, '看灶', 'gy-hidden-label')
      mist(c ? 272 : 531, top - 64, 32)
      if (!c) {
        A.kitchen(b, 251, 171, 114, 'pot')
        mist(251, 141, 47)
        A.person(b, 647, 176, 71, 4)
        A.wood(b, 583, 206, 138, 15)
      }
      const tx = c ? 10 : 61,
        ty = c ? 133 : 75,
        tw = c ? 126 : 137,
        th = c ? 102 : 116
      A.board(b, tx, ty, tw, th, true)
      note(
        tx + 4,
        ty + 7,
        tw - 8,
        th - 10,
        '<b>取餐 ' +
          n +
          ' 号</b><span>' +
          title +
          '</span><span>已付 ¥' +
          meal.fee +
          ' · ' +
          (adding ? seasoning[spice] : seasoning[p.spice]) +
          '</span>',
        'gy-ticket'
      )
      if (adding) {
        const px = c ? 101 : 215,
          py = c ? 307 : 292
        A.board(b, px - 50, py - 35, 105, 75, true)
        spot(
          'ticket',
          cook('cook', spice),
          px - 50,
          py - 35,
          105,
          75,
          '<span>' + n + ' 号</span><b>递票上灶</b>',
          'gy-pay',
          'ticket'
        )
        Object.keys(seasoning).forEach((key, i) => {
          const x = c ? 42 + i * 78 : 364 + i * 86,
            yy = c ? 420 : 297
          A.shaker(b, x, yy, c ? 62 : 68, key)
          spot(
            'spice.' + key,
            'galleyview:season:' + key,
            x - 36,
            yy - 45,
            72,
            108,
            seasoning[key],
            'gy-shaker' + (key === spice ? ' gy-selected' : ''),
            'spice.' + key
          )
        })
        A.kitchen(b, c ? 233 : 94, c ? 299 : 310, c ? 91 : 106, 'sticks')
      } else {
        const correct = (s.loc + Number(n)) % 3
        for (let i = 0; i < 3; i++) {
          const xx = c ? 55 + i * 105 : 155 + i * 223,
            yy = c ? 333 : 302
          const real = correct === i,
            mark = String((100 + Number(n) + i - correct) % 100).padStart(2, '0')
          const ww = c ? 100 : 182
          A.wood(b, xx - ww / 2, yy - 44, ww, 97, true)
          A.bowl(
            b,
            xx,
            yy,
            ww * 0.97,
            real ? meal.key : i === 1 ? 'rice' : 'soup',
            real ? meal.side : '',
            real ? p.spice : '',
            s.loc
          )
          mist(xx, yy - 29, 28)
          spot(
            'pass.' + i,
            real ? cook('collect', Object.hasOwn(p, 'seat') ? n : '') : say('pass'),
            xx - ww / 2,
            yy - 47,
            ww,
            111,
            mark + ' 号',
            'gy-pass' + (real ? ' gy-from-stove' : ''),
            'pass.' + i,
            mark + ' 号 · 取餐'
          )
        }
        note(c ? 27 : 160, c ? 436 : 375, c ? 265 : 448, 36, '取餐口　·　凭票取餐', 'gy-shopmark')
      }
    } else if (sitting && p) {
      G.seats(s).forEach(({ key, occupied, name }, i) => {
        const xx = c ? 55 + i * 105 : 160 + i * 224
        const size = c ? 98 : 184
        const yy = c ? 229 : 195
        if (occupied) {
          const guest = (s.loc + 4 + i) % 12
          A.person(b, xx, yy - (c ? 41 : 50), c ? 73 : 93, guest, 'eat')
          m.people.push({ x: xx, y: yy - (c ? 41 : 50), size: c ? 73 : 93, n: guest, mood: 'eat' })
        } else {
          A.wood(b, xx - size * 0.24, yy - 36, size * 0.48, 45)
          b.rect(xx - size * 0.2, yy - 31, size * 0.4, 20, '#793b32')
        }
        A.wood(b, xx - size / 2, yy, size, 64)
        if (occupied) A.bowl(b, xx, yy + 11, size * 0.67, 'soup', '', null, s.loc)
        else A.bottle(b, xx - size * 0.35, yy + 16, 28, '#a84531')
        spot(
          'seat.' + key,
          occupied ? say('chair') : cook('seat', key),
          xx - size / 2,
          yy - 39,
          size,
          100,
          name + (occupied ? ' · 有人' : ' · 空位'),
          'gy-seat'
        )
      })
      const xx = w / 2,
        yy = c ? 405 : 317
      A.bowl(b, xx, yy, c ? 190 : 169, meal.key, meal.side, p.spice, s.loc)
      mist(xx, yy - 40, 64)
      spot('meal', hold('meal'), xx - 95, yy - 64, 190, 141, '端餐盘', 'gy-meal', 'meal')
    } else {
      if (!c) {
        A.person(b, 168, 174, 75, (s.loc + 5) % 12, 'eat')
        A.wood(b, 80, 202, 218, 35)
        A.bowl(b, 170, 207, 68, 'soup', '', null, s.loc)
        m.people.push({ x: 168, y: 174, size: 75, n: (s.loc + 5) % 12, mood: 'eat' })
        A.person(b, 610, 171, 86, (s.loc + 3) % 12)
        A.wood(b, 513, 208, 209, 29)
        A.bottle(b, 580, 211, 30, '#c56027')
        m.people.push({ x: 610, y: 171, size: 86, n: (s.loc + 3) % 12, mood: 'guest' })
      }
      if (p?.seat?.startsWith('stove')) {
        const u = c ? 72 : 313,
          v = top - 35
        A.metal(b, u - 42, v - 30, 84, 65)
        b.rect(u - 31, v - 21, 62, 44, '#21131e')
        for (let i = 0; i < 7; i++) {
          b.rect(u - 27 + i * 8, v - 15, 4, 33, '#cb5018')
          b.rect(u - 26 + i * 8, v - 13, 2, 28, '#ffd057')
        }
        b.halo(u, v, 104, '#ff521684')
        A.kitchen(b, u, v - 56, 64, 'tea')
        mist(u, v - 80, 23)
      } else if (p?.seat?.startsWith('counter')) {
        const u = c ? 71 : 329
        A.wood(b, u - 58, top - 10, 116, 16, true)
        for (let i = 0; i < 5; i++) A.crockery(b, u - 20, top - 15 - i * 5, 55)
        A.bottle(b, u + 27, top - 12, 44, '#a83827')
        A.bottle(b, u + 41, top - 11, 39, '#ae8633')
      } else if (p?.seat) {
        const u = c ? 78 : 312
        b.rect(u - 5, 0, 10, top - 5, '#542d2c')
        b.rect(u - 3, 0, 2, top - 5, '#bf764d')
        b.rect(u + 3, 0, 1, top - 5, '#ffb863')
        b.patch(u - 42, top - 65, 76, 48, ['#fff2d58b', '#eaf1f299', '#afceeb82'], 99, 2, 4)
        b.rect(u - 12, top - 44, 25, 5, '#141934')
        b.rect(u - 11, top - 44, 14, 3, '#d5cab1')
      }
      A.gull(b, w * 0.54, top - 27, 61, bird % 2)
      spot('bird', 'galleyview:bird', w * 0.54 - 30, top - 55, 60, 53, '白鸥', 'gy-hidden-label')
      const xx = w * 0.5,
        yy = c ? 352 : 278,
        ww = c ? 217 : 271
      A.wood(b, xx - ww * 0.56, yy - 64, ww * 1.12, 139, true)
      A.bowl(b, xx, yy, ww, atTable ? meal.key : 'empty', meal.side, p?.spice, s.loc)
      if (atTable) mist(xx, yy - 47, 78)
      const op = atTable ? '开吃 · ' + meal.meal.name : '把空盘叠好'
      spot(
        'eat',
        atTable ? cook('eat') : 'galleyview:return',
        xx - ww / 2,
        yy - 54,
        ww,
        c ? 152 : 163,
        op,
        atTable ? 'gy-eat' : 'gy-finish',
        atTable ? 'eat' : ''
      )
      const tea = c ? 46 : 178,
        ty = c ? 461 : 319
      A.kitchen(b, tea, ty, c ? 64 : 107, 'tea')
      if (p?.seat?.endsWith('+')) {
        const tx = tea + (c ? 47 : 57)
        A.crockery(b, tx, ty + 4, c ? 34 : 51, true)
        b.ellipse(tx, ty + 5, c ? 6 : 10, c ? 3 : 4, '#bd8039')
        b.rect(tx - 3, ty + 5, 6, 2, '#645731')
        mist(tx, ty, 10)
      }
      if (p?.seat && !p.seat.endsWith('+')) {
        const reason = services.Hydration.gate(s, 150) || services.Hydration.intake(s) > 29850
        spot(
          'tea',
          reason ? say('full') : cook('tea'),
          tea - (c ? 39 : 59),
          ty - (c ? 30 : 48),
          c ? 78 : 118,
          c ? 77 : 98,
          '热茶 150ml',
          'gy-tea',
          'tea'
        )
      }
      const sticks = c ? w - 42 : 620
      A.kitchen(b, sticks, ty, c ? 80 : 112, 'sticks')
      if (atTable)
        spot(
          'sticks',
          hold('sticks'),
          sticks - (c ? 35 : 52),
          ty - 43,
          c ? 70 : 104,
          c ? 81 : 89,
          '拿筷子',
          'gy-sticks',
          'sticks'
        )
      note(
        c ? 15 : 254,
        c ? 68 : 59,
        c ? 290 : 260,
        32,
        (atTable ? G.seatNames[p?.seat?.replace('+', '') ?? ''] || '堂食' : '还盘处') + ' · ' + title,
        'gy-shopmark'
      )
    }
  }
  function draw(el: HTMLElement, scene: Scene, sceneryOnly: boolean, born: number) {
    const width = el.clientWidth,
      height = el.clientHeight
    const compact = width / height < 1.1,
      w = compact ? 320 : 768,
      h = compact ? 568 : 432,
      canvas = getCanvas(el, '.gy-scene')
    const m: Frame = {
      ...scene,
      born,
      w,
      h,
      compact,
      pix: CampPixel.create(canvas, 5820 + scene.s.loc, w, h),
      fx: CampPixel.create(getCanvas(el, '.gy-effects'), 948, w, h),
      clouds: [],
      people: [],
      order: [],
      lineY: 0,
      flight: null,
      pot: null,
      mist: (x, y, size, type = 'steam') => m.clouds.push({ x, y, size, type }),
      note,
      spot,
    }
    el.classList.toggle('gy-compact', m.compact)
    el.classList.toggle('gy-working', !!m.stove)
    el.classList.toggle('gy-dining', !!m.d || !!served?.dish)
    el.classList.toggle('gy-leaving', leaving)
    el.style.setProperty(
      '--gy-font',
      Math.max(
        m.compact ? 12 : 11,
        Math.min(m.compact ? 17 : 22, Math.min(width / w, height / h) * (m.compact ? 12.8 : 10))
      ) + 'px'
    )
    let buttons = ''
    const style = (x: number, y: number, a: number, b: number) =>
      'style="left:' +
      (x / w) * 100 +
      '%;top:' +
      (y / h) * 100 +
      '%;width:' +
      (a / w) * 100 +
      '%;height:' +
      (b / h) * 100 +
      '%"'
    function note(x: number, y: number, a: number, b: number, content: string, cls: string) {
      buttons += '<div class="gy-note ' + cls + '" ' + style(x, y, a, b) + '>' + content + '</div>'
    }
    function spot(
      id: string,
      go: string | null,
      x: number,
      y: number,
      a: number,
      b: number,
      label: string,
      cls = '',
      grip = '',
      description = '',
      key = ''
    ) {
      const hotkey = key ? ' aria-keyshortcuts="' + key + '"' : ''
      const keycap = key && !m.compact ? '<kbd>' + key + '</kbd>' : ''
      const name = description || text(label).replace(/<[^>]*>/g, '')
      const selected = grip && grip === hand
      const attr =
        style(x, y, a, b) +
        ' data-spot="' +
        id +
        '" aria-label="' +
        name +
        '" title="' +
        name +
        '"' +
        hotkey +
        (grip ? ' data-grab="' + grip + '"' : '')
      buttons += m.ui.act(
        go ?? '',
        (label ? '<span class="gy-word">' + label + '</span>' : '') + keycap,
        'gy-spot ' + cls + (selected ? ' gy-selected' : ''),
        attr
      )
    }
    if (m.stove?.carrying) {
      let tray = el.querySelector<HTMLCanvasElement>('.gy-platter')
      if (!tray) {
        tray = document.createElement('canvas')
        tray.className = 'gy-platter'
        tray.setAttribute('aria-hidden', 'true')
        canvas.after(tray)
      }
      m.platter = CampPixel.create(tray, 3012, w, h)
      hall(m)
    } else if (m.stove) station(m)
    else if (m.d || served?.dish) dining(m)
    else lobby(m)
    if (!m.p && !served?.dish && services.Winter.kitchen(m.s).locked)
      m.pix.fade(0, 34, w, h - 34, '#294c7433', '#11244962')
    const message = explain(m)
    if (!sceneryOnly)
      element(el, '.gy-links').innerHTML =
        front(m) +
        '<div class="gy-spots" ' +
        (leaving ? 'inert' : '') +
        '>' +
        buttons +
        '</div><div class="gy-speech" role="status">' +
        message +
        '</div>'
    if (m.stove && !sceneryOnly) {
      const prev = watch?.dataset.left
      watch = el.querySelector<HTMLElement>('.gy-watch')
      if (watch && prev !== undefined) watch.dataset.left = prev
      tick()
    }
    return m
  }
  function details(m: Frame, p: Pixels, t: number, now: number) {
    const { rect, line, ellipse, ctx } = p
    if (m.pot && m.d) A.simmer(p, m.pot, m.d.key, m.s.loc, t)
    for (const { x, y, size, n, mood } of m.people) {
      const k = size / 64,
        phase = (t + n * 23) % 63
      if (phase === 6 && mood !== 'happy') {
        for (const side of [-1, 1]) {
          rect(x + side * 7 * k - 2 * k, y - 7 * k, 4 * k, 4 * k, '#ffcca0')
          rect(x + side * 7 * k - 2 * k, y - 6 * k, 4 * k, 1, '#352233')
        }
      }
      if (mood === 'eat') {
        A.bite(p, x, y, k, n, phase)
      } else if (mood === 'happy') {
        rect(x + 20 * k, y + 2 * k, 2 * k, 2 * k, '#fff0a9')
      } else if (mood === 'frown') {
        const rise = phase % 14
        line(x + 18 * k, y - (9 + rise * 0.5) * k, x + 19 * k, y - (6 + rise * 0.5) * k, '#9dd9f1', 2)
      } else if ([4, 7, 10].includes(n) && phase % 36 < 20) {
        const dx = x + Math.round(k * 11),
          dy = y + Math.round(k * 20)
        if (n === 4) {
          rect(dx - 5, dy - 8, 5, 3, '#ffc772')
          if (phase === 9) p.halo(dx - 2, dy - 7, 11, '#fff7c1cf')
        } else {
          const q = phase % 10
          line(dx - q * k, dy + 4 * k, dx + 7 * k - q * k, dy - 7 * k, '#8a4231', 2)
          line(dx - q * k, dy + 4 * k, dx + 7 * k - q * k, dy - 7 * k, '#eba644')
        }
      } else if (n === 2) {
        const v = phase % 19
        if (v < 9) line(x - 19 * k, y - 3 * k, x - (21 + v) * k, y - 5 * k, '#ffe396', 2)
      } else if (n === 5) {
        const v = Math.sin(phase * 0.5) * 3 * k
        line(x - 12 * k, y + 10 * k + v, x + 10 * k, y + 19 * k - v, '#bb9c5a', 2)
      } else if (mood === 'chef' || n === 0) {
        const rise = phase % 13
        ctx.globalAlpha = (13 - rise) / 20
        ellipse(x + Math.sin(phase) * k * 3, y + (10 - rise) * k, 2, 2, '#fff4cc')
        ctx.globalAlpha = 1
      }
    }
    const f = m.flight
    if (!f) return
    const a = Math.min(1, Math.max(0, (now - m.born) / f.ms))
    const arc = 4 * a * (1 - a)
    const x = f.x + (f.u - f.x) * a,
      y = f.y + (f.v - f.y) * a - arc * f.peak
    if (f.kind === 'flip' && f.food !== undefined) {
      const squash = Math.abs(Math.cos(a * Math.PI))
      ellipse(f.x, f.y + 5, Math.round(f.size * 0.36), Math.round(f.size * 0.09), '#17132564')
      ctx.save()
      ctx.translate(Math.round(x), Math.round(y))
      ctx.scale(1, Math.max(0.07, squash))
      A.food(p, 0, 0, f.size, f.food, a < 0.48 ? 'raw' : f.color, true)
      ctx.restore()
      if (a < 0.92) {
        A.kitchen(p, x + f.size * 0.36, y + f.size * 0.23, f.size * 0.5, 'spatula')
        for (let i = 0; i < 24; i++)
          rect(x + Math.sin(i) * f.size * 0.42, y + Math.cos(i) * f.size * 0.19 - arc * 14, 2, 1, '#ffd06a')
      }
    } else if ((f.kind === 'lift' || f.kind === 'lay') && f.food !== undefined) {
      if (a < 0.96 && f.kind === 'lift') A.kitchen(p, x + 28, y + 10, 71, 'spatula')
      A.food(p, x, y, f.size, f.food, f.color, true)
    } else if (a < 1) {
      const dip = f.kind === 'cut' ? Math.abs(Math.sin(a * Math.PI * 2)) : 0
      A.kitchen(p, x - arc * 17, y - 13 * dip, 61, f.kind)
    }
  }

  function animate(m: Frame, now: number) {
    const { fx: p, clouds, w, h } = m
    const { rect, ellipse, ctx } = p
    ctx.clearRect(0, 0, w, h)
    const t = Math.floor(now / 90)
    details(m, p, t, now)
    for (const { x, y, size, type } of clouds) {
      if (type === 'dish' && m.platter?.ctx.canvas.hidden) continue
      const ash = type === 'burn',
        oil = type === 'oil'
      const n = ash ? 32 : oil ? 13 : 20
      for (let i = 0; i < n; i++) {
        const age = (t + i * 19) % 27
        const xx = x + Math.cos(i * 8) * (size * 0.55) + Math.sin((i + age) * 0.33) * 3 + age * 0.16
        const yy = y - age * (ash ? 2.1 : 1.58)
        ctx.globalAlpha = (1 - age / 29) * (ash ? 0.7 : oil ? 0.3 : 0.33)
        ellipse(
          xx,
          yy,
          Math.floor((ash ? 3 : 1) + age / 4),
          Math.floor((ash ? 3 : 1) + age / 3),
          ash ? '#161325' : '#fff4d6'
        )
        if (oil) {
          ctx.globalAlpha = 0.72
          rect(
            x + Math.sin(i * 7) * (size * 0.94),
            y + Math.cos(i * 7) * size * 0.25 - (age % 8),
            2,
            2,
            '#ffda7b'
          )
        }
      }
    }
    ctx.globalAlpha = 1
    if (m.glass && (m.weather.precip || m.weather.sky.includes('雪'))) {
      const { wx, reach, top } = m.glass
      const wet = m.weather.temp > 2 && !m.weather.sky.includes('雪')
      const direction = m.weather.dir.includes('东') ? -1 : 1
      const slip = direction * Math.max(1, Math.round(m.weather.wind * 0.22))
      for (let i = 0; i < reach * 0.13; i++) {
        const x = wx + ((((i * 59 + t * slip) % reach) + reach) % reach),
          y = (i * 137 + t * (wet ? 8 : 2)) % top
        if (
          y < 29 ||
          x < wx + 6 ||
          x > wx + reach - 8 ||
          m.people.some(
            (person) => Math.abs(x - person.x) < person.size * 0.47 && Math.abs(y - person.y) < person.size * 0.6
          )
        )
          continue
        if (wet) p.line(x, y, x + slip, y + 6, '#dcecff8e')
        else rect(x, y, i % 4 ? 2 : 1, i % 3 ? 1 : 2, '#edf8ffaf')
      }
    }
  }
  function input(el: HTMLElement, m: Frame, signal: AbortSignal) {
    const hit = (id: string) => el.querySelector<HTMLElement>('[data-spot="' + id + '"]')
    const fire = (object: HTMLElement | null | undefined, action?: string | null) => {
      if (!action || !object?.isConnected || object.closest('[inert]')) return
      const prior = object.dataset.go
      object.dataset.go = action
      object.click()
      if (object.isConnected) object.dataset.go = prior ?? ''
    }
    const mousedown = (element: HTMLElement | null, source: string, command?: string | null) =>
      fire(element, command || route(m, source))
    let grip: Grip | null = null,
      prevent = false
    function release() {
      if (!grip) return
      grip.ghost?.remove()
      grip.trace?.ctx.canvas.remove()
      grip.target?.classList.remove('gy-drop')
      grip.source.classList.remove('gy-grab')
      if (m.platter) m.platter.ctx.canvas.hidden = false
      grip = null
    }
    function result(e: PointerEvent, under: HTMLElement | null | undefined) {
      if (!grip) return
      const from = grip.grab,
        to = under?.dataset.spot
      const [kind, key] = from.split('.')
      if (m.stove?.carrying) {
        if (from === 'wipe' && to === 'carry') return cook('wipe')
        if (from !== 'carry') return
        if (to?.startsWith('lane.')) return under?.dataset.go
        if (to?.startsWith('guest.')) {
          const lane = grip.lane ? 'lane.' + grip.lane : hand
          return route(m, to, lane)
        }
        return
      }
      if (m.stove) {
        if (
          kind === 'pan' &&
          e.clientY < grip.y - 21 &&
          Math.abs(e.clientX - grip.x) < grip.source.offsetWidth * 0.65 &&
          under?.closest('.gy-view') &&
          to !== 'tray'
        )
          return cook('flip', key)
        if (!to) return
        if (kind === 'tool' && to.startsWith('raw.')) return route(m, to, from)
        if (kind === 'raw' && to.startsWith('tool.')) return route(m, from, to)
        if (kind === 'raw' && to.startsWith('pan.')) return route(m, to, from)
        if (['side', 'pan', 'rice', 'lid'].includes(kind) && to === 'tray') return route(m, to, from)
        if (kind === 'tray' && to.startsWith('guest.')) return route(m, to, from)
        if (kind === 'fire' && to.startsWith('fire.')) return route(m, to)
      } else if (eating(m.p)) {
        if (from === 'ticket' && (to === 'chef' || to === 'stove')) return cook('cook', spice)
        if (kind === 'spice' && ['ticket', 'chef', 'stove'].includes(to ?? '')) return 'galleyview:season:' + key
        if (from === 'meal' && to?.startsWith('seat.')) return under?.dataset.go
        if (kind === 'pass' && e.clientY - grip.y > 33) return grip.source.dataset.go
        if (from === 'sticks' && to === 'eat') return cook('eat')
        if (from === 'eat' && e.clientY - grip.y > 35) return cook('eat')
      } else if (to === 'till' || to === 'pay') {
        if (kind === 'sample' || kind === 'pickle') return grip.source.dataset.go
      } else if (kind === 'pickle' && to?.startsWith('dish.') && !['dish.0', 'dish.1'].includes(to)) {
        return 'galleyview:pair:' + under?.dataset.grab?.split('.')[1] + '.' + key
      }
    }
    function ghost(grab: string) {
      const [kind, key] = grab.split('.')
      const node = document.createElement('canvas')
      node.className = 'gy-ghost'
      const p = CampPixel.create(node, 122, 100, 80)
      if (kind === 'sample') A.bowl(p, 50, 40, 97, key, mains.includes(key) ? jar : '', null, m.s.loc)
      else if (kind === 'pickle') A.side(p, 50, 36, 60, key)
      else if (kind === 'raw' && m.q) A.food(p, 50, 40, 90, ingredient(m.q, key))
      else if (kind === 'pan') A.food(p, 50, 40, 89, m.stove?.pans[slots.indexOf(key)]?.key ?? '', 'gold', true)
      else if (kind === 'wipe') p.rect(18, 26, 64, 29, '#85bcb1')
      else if (m.stove && m.q && (kind === 'carry' || (kind === 'tray' && G.ready(m.stove, m.q)))) {
        plated(p, m.q, m.stove, 50, 44, 97)
        if (kind === 'carry' && m.platter) m.platter.ctx.canvas.hidden = true
      } else if (kind === 'tray') A.crockery(p, 50, 40, 97)
      else if (kind === 'side') A.side(p, 50, 36, 60, key)
      else if (kind === 'spice') A.shaker(p, 50, 41, 50, key)
      else if (kind === 'ticket') A.board(p, 23, 10, 54, 61, true)
      else if (kind === 'fire') p.ellipse(50, 40, 20, 14, '#e37634')
      else if (m.d && ['meal', 'pass', 'eat'].includes(kind))
        A.bowl(p, 50, 40, 96, m.d.key, m.d.side, eating(m.p)?.spice, m.s.loc)
      else A.kitchen(p, 50, 40, 80, kind === 'tool' ? key : kind)
      el.append(node)
      return node
    }
    function track(x: number, y: number) {
      if (!grip || !m.q) return
      if (!grip.trace) {
        const node = document.createElement('canvas')
        node.className = 'gy-track'
        el.append(node)
        grip.trace = CampPixel.create(node, 114, m.w, m.h)
      }
      const { ctx, line, ellipse, rect } = grip.trace
      ctx.clearRect(0, 0, m.w, m.h)
      const startX = m.w / 2,
        startY = m.compact ? 443 : 348
      const crossed = grip.lane
      const gateX = crossed ? startX + (crossed === 'left' ? -1 : 1) * (m.compact ? 81 : 103) : x
      const gateY = crossed ? m.lineY : y
      const spill = crossed && crossed !== m.q.lane
      const hue = spill ? '#ffc476' : '#fcefa5'
      line(startX, startY, gateX, gateY, hue, 2, 6)
      if (crossed) {
        line(gateX, gateY, x, y, hue, 2, 6)
        ellipse(gateX, gateY, 10, 10, spill ? '#c23e26' : '#376554')
        if (spill) {
          rect(gateX - 1, gateY - 7, 3, 9, '#ffe9bd')
          rect(gateX - 1, gateY + 4, 3, 3, '#ffe9bd')
          for (let i = 0; i < 6; i++) ellipse(x - 23 + i * 6, y + 10 + i, 3, 2, '#ec7826')
        } else {
          line(gateX - 5, gateY, gateX - 1, gateY + 4, '#ffedab', 2)
          line(gateX - 1, gateY + 4, gateX + 5, gateY - 5, '#ffedab', 2)
        }
      }
    }
    function drag(e: PointerEvent) {
      if (grip?.id !== e.pointerId) return
      if (!grip.ghost && Math.hypot(e.clientX - grip.x, e.clientY - grip.y) < 7) return
      grip.ghost ??= ghost(grip.grab)
      const tilt = Math.min(10, Math.max(-10, (e.clientX - (grip.prevX ?? grip.x)) * 0.3))
      grip.prevX = e.clientX
      grip.ghost.style.transform = 'translate(-50%,-63%) rotate(' + tilt + 'deg)'
      grip.ghost.style.left = e.clientX + 'px'
      grip.ghost.style.top = e.clientY + 'px'
      grip.target?.classList.remove('gy-drop')
      const below = document.elementFromPoint(e.clientX, e.clientY)
      const under = below?.closest<HTMLElement>('[data-spot]')
      if (m.stove?.carrying && grip.grab === 'carry' && !hand.startsWith('lane.')) {
        const xx = (e.clientX / el.clientWidth) * m.w,
          yy = (e.clientY / el.clientHeight) * m.h
        if (yy > m.lineY + 53) grip.lane = ''
        if (
          !grip.lane &&
          yy >= m.lineY - 24 &&
          yy < m.lineY + 32 &&
          Math.abs(xx - m.w / 2) > (m.compact ? 18 : 37)
        )
          grip.lane = xx < m.w / 2 ? 'left' : 'right'
        track(xx, yy)
      }
      grip.go = below && el.contains(below) ? result(e, under) : null
      if (
        !grip.go &&
        grip.grab.startsWith('pan.') &&
        below &&
        el.contains(below) &&
        e.clientY < grip.y - 23 &&
        Math.abs(e.clientX - grip.x) < grip.source.offsetWidth * 0.65
      )
        grip.go = cook('flip', grip.grab.split('.')[1])
      grip.target = grip.go ? under || grip.source : null
      grip.target?.classList.add('gy-drop')
    }
    el.addEventListener(
      'click',
      (e) => {
        if (prevent && e.detail > 0) {
          e.preventDefault()
          e.stopImmediatePropagation()
          prevent = false
        }
      },
      { capture: true, signal }
    )
    el.addEventListener(
      'pointerdown',
      (e) => {
        prevent = false
        const source = closest(e.target, '[data-grab]')
        if (!source || e.button || !e.isPrimary || leaving || el.closest('[inert]')) return
        release()
        source.setPointerCapture(e.pointerId)
        source.classList.add('gy-grab')
        grip = { source, grab: source.dataset.grab ?? '', x: e.clientX, y: e.clientY, id: e.pointerId }
      },
      { signal }
    )
    el.addEventListener('pointermove', drag, { signal })
    el.addEventListener(
      'pointerup',
      (e) => {
        if (e.pointerId !== grip?.id) return
        drag(e)
        const { go, source, ghost } = grip
        prevent = !!ghost
        release()
        if (ghost && go) fire(source, go)
      },
      { signal }
    )
    m.cancel = () => {
      prevent = true
      release()
    }
    function suspend() {
      m.cancel?.()
      save()
    }
    signal.addEventListener('abort', release, { once: true })
    function resume() {
      if (watch) tick()
    }
    for (const event of ['pointercancel', 'lostpointercapture'] as const)
      el.addEventListener(
        event,
        (e) => {
          if (grip?.id !== e.pointerId) return
          prevent = true
          release()
        },
        { signal }
      )
    for (const event of ['blur', 'pagehide']) window.addEventListener(event, suspend, { signal })
    for (const event of ['focus', 'pageshow']) window.addEventListener(event, resume, { signal })
    document.addEventListener('freeze', suspend, { signal })
    document.addEventListener('resume', resume, { signal })
    document.addEventListener(
      'visibilitychange',
      () => {
        if (document.hidden) suspend()
        else resume()
      },
      { signal }
    )
    document.addEventListener(
      'keydown',
      (e) => {
        if (
          !el.isConnected ||
          el.closest('[inert]') ||
          e.defaultPrevented ||
          e.ctrlKey ||
          e.altKey ||
          e.metaKey ||
          e.isComposing
        )
          return
        if (e.repeat) {
          if (e.key !== 'Tab') e.preventDefault()
          return
        }
        if (!m.stove || !m.q || leaving) return
        const key = e.key.toUpperCase()
        if (!/^[A-Z0-9]$/.test(key)) return
        const shortcut = (id: string) => el.querySelector<HTMLElement>('[aria-keyshortcuts="' + id + '"]')
        if (m.stove.carrying) {
          const button = shortcut(key)
          if (button) {
            e.preventDefault()
            button.click()
          }
          return
        }
        if (hand === 'tray' && /^[1-4]$/.test(key)) {
          e.preventDefault()
          hit('guest.' + (Number(key) - 1))?.click()
          return
        }
        if (key === 'Q' || key === 'E') {
          e.preventDefault()
          const slot = key === 'Q' ? 'left' : 'right'
          const k = m.stove,
            q = m.q
          if (k.pans[slots.indexOf(slot)]) return
          const piece =
            (selection && G.waiting(selection, k) && !G.needed(k, m.q, selection) ? selection : '') ||
            m.order.find((id) => G.waiting(id, k) && !G.needed(k, q, id))
          const id = 'pan.' + slot
          mousedown(hit(id), id, piece ? route(m, id, 'raw.' + piece) : say('raw'))
          return
        }
        const btn = shortcut(key)
        if (!btn) return
        e.preventDefault()
        btn.focus({ preventScroll: true })
        btn.click()
      },
      { signal }
    )
  }
  function mount(same: boolean, still: boolean, saveClock: Clock) {
    detach()
    const node = document.querySelector<HTMLElement>('.gy-view')
    if (!node) return
    const el = node
    const controller = (active = new AbortController())
    const reduce = still || matchMedia('(prefers-reduced-motion: reduce)').matches
    const born = performance.now() - opened
    if (reduce) scene.motion = ''
    const backdrop = CampPixel.image(scene.s.loc)
    checkpoint = saveClock
    const m = draw(el, scene, false, born)
    animate(m, reduce ? 0 : performance.now() - opened)
    let size = el.clientWidth + 'x' + el.clientHeight,
      frame = 0,
      lastTick = -1
    function redraw(force = false) {
      const box = el.clientWidth + 'x' + el.clientHeight
      if ((!force && size === box) || !el.isConnected) return
      const sameFrame = size === box
      if (size && !sameFrame) m.cancel?.()
      size = box
      Object.assign(m, draw(el, m, sameFrame, born))
      animate(m, reduce ? 0 : performance.now() - opened)
    }
    if (!backdrop.naturalWidth)
      backdrop.addEventListener('load', () => redraw(true), { once: true, signal: controller.signal })
    const observer = new ResizeObserver(() => redraw(false))
    observer.observe(el)
    function pulse(now: number) {
      if (!el.isConnected) {
        detach()
        return
      }
      if (
        !document.hidden &&
        document.hasFocus() &&
        !leaving &&
        now - lastTick > (m.flight && now - opened - m.born < m.flight.ms ? 32 : 92)
      ) {
        animate(m, now - opened)
        lastTick = now
      }
      frame = requestAnimationFrame(pulse)
    }
    if (!reduce) {
      frame = requestAnimationFrame(pulse)
      if (!same || ['take', 'order', 'collect', 'seat'].includes(motion)) el.classList.add('gy-enter')
      if (motion) el.classList.add('gy-do-' + motion)
      const pan = el.querySelector('.gy-' + repeat?.split('.')[0])
      if (pan) pan.classList.add('gy-touch')
    }
    input(el, m, controller.signal)
    if (watch && !leaving) timer = setInterval(tick, 90)
    stopper = () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
    }
    motion = ''
  }
  return Object.freeze({ enter, view, select, after, confirm: () => null, mount, value, pause })
}
