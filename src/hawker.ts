import { boxed } from './luggage.ts'
import { assertRule } from './rejection.ts'
import { D } from './calendar.ts'
import { isServing, type createStalls, type StallWorld, type GuestOrder, type HawkerShift } from './stalls.ts'
import type { createPantry } from './pantry'
import type { SeedApi } from './state'
import type { VendorTicket as Ticket } from './vendor-state'
import type { VendorApi } from './vendor'
type Work = { q: Ticket; picks: number[] }
type State = StallWorld & { vendor?: { shift?: Work | null } }
type Wok = Extract<HawkerShift, { kind: 'wok' }>
type Drink = { kind: string; seated?: true; juice?: number; hot?: number }
type Stalls = ReturnType<typeof createStalls>
type Api = VendorApi &
  Parameters<Stalls['order']>[3] & {
    pleasant(s: State): void
    eat(s: State, food: string): void
    timed(s: State, key: 'workMinutes', minutes: number): void
  }
type Services = {
  W: { seedAt: SeedApi['at']; weather(s: State): { gust: number } }
  Vendor: {
    caller(s: State, q: Ticket): string[]
    challenge(s: State, w: Work): { right: number } | null
    finishNoodles(s: State, api: Api, drop: boolean, extra: number, refill: string): void
  }
  Pantry: ReturnType<typeof createPantry>
  Stalls: Stalls
  Hydration: { gate(s: State, ml: number): string }
  Exposure: { warning(s: State): string }
  Metabolism: {
    ingest(s: State, food: string, drink: { side: true; pulp: number }): void
    flaskWater: number
    stop(s: State): string
  }
}
function check(ok: unknown, text?: string): asserts ok {
  assertRule(ok, text || '这件东西放错了。')
}
function active(s: State) {
  const shift = s.vendor?.shift
  check(shift, '没有要交的炒面。')
  return shift
}
export function createHawker(services: Services) {
  const integer = (i: number, a: number, b: number) => Number.isSafeInteger(i) && i >= a && i <= b
  const flask = (kind: string) => kind === 'flask'
  const drink = (kind: string) => flask(kind) || kind === 'cup'
  const cups = (kind: string) => (flask(kind) ? 2 : 1)
  function brew(p: Drink) {
    const n = cups(p.kind)
    const juice = p.juice || 0
    const hot = p.hot || 0
    const capacity = (services.Metabolism.flaskWater * n) / 25
    const level = juice + hot
    const left = capacity - level
    const pulp = juice / n
    const taste = !juice ? '白水' : pulp < 2 ? '清淡' : pulp === 2 ? '酸甜' : '浓果香'
    return { juice, hot, capacity, left, level, pulp, taste, n }
  }
  const windy = (s: State, at = s.t) => services.W.weather({ ...s, t: at }).gust >= 6
  function receive(s: State, p: GuestOrder, api: Api) {
    const q = services.Stalls.local(s)
    const { kind } = p
    const [name] = services.Stalls.menu(s, q)[kind]
    const { pulp, taste } = brew(p)
    if (drink(kind)) {
      check(pulp > 0, '还没兑苹果原汁。先放回一点水。')
      check(!brew(p).left, '还没到杯口下的刻线。')
      check(kind !== 'cup' || !services.Hydration.gate(s, services.Metabolism.flaskWater), '肚里还晃着水。')
    } else if (kind === 'hot') check(p.ladle, '碗还是空的，请师傅盛一勺。')
    else check(p.wrap, '饭盒没包好，纸套兜不住。')
    delete s.hawkerShift
    api.advance(s, 2)
    if (s.mode !== 'city') return
    let words
    if (kind === 'half') {
      services.Pantry.add(s, 1, 'local')
      words =
        (p.wrap === 'knot' ? '纸绳打了活结，腾出一只手。' : '饭盒拿平，旧报纸上还印着明天的气温。') +
        services.Pantry.tag(s) +
        '。'
    } else if (flask(kind)) {
      s.flask = { sips: 2, filled: s.t, apple: true, ...(pulp !== 2 ? { pulp } : {}) }
      words = '壶盖转到底。' + taste + '的苹果水，够喝两杯。'
    } else if (kind === 'cup') {
      services.Metabolism.ingest(s, '热苹果水', { side: true, pulp })
      s.chill = Math.max(0, (s.chill || 0) - 9)
      api.pleasant(s)
      words = '杯底剩下一小片果皮。' + taste + '的热苹果水，喝了 ' + services.Metabolism.flaskWater + ' ml。'
    } else {
      api.eat(s, q.food)
      words = (p.ladle === 'rim' ? (q.recipe.meals ? '锅沿刮下薄薄一层。' : '汤面漂着一点葱油。') : '') + q.text
    }
    api.note(s, q.name + ' · ' + name, words)
  }
  function guest(s: State, p: GuestOrder, a: string, b: string | number, api: Api) {
    const k = p.kind
    if (a === 'collect') return receive(s, p, api)
    if (k === 'hot') {
      check(a === 'ladle' && (b === 'rim' || b === 'middle') && !p.ladle, '这一碗已经盛得冒尖了。')
      p.ladle = b
    } else if (k === 'half') {
      if (a === 'sleeve') {
        check(!p.open, '外层的纸条已经撕开了。')
        p.open = true
      } else {
        check(p.open, '先沿着虚线撕外层纸条。')
        check(a === 'wrap' && (b === 'knot' || b === 'fold'))
        check(b === 'knot' || !windy(s, p.at), '风把报纸吹开了。用棉绳扎一圈。')
        p.wrap = b
      }
    } else mix(p, a, b, windy(s, p.at))
  }
  function mix(p: Drink, a: string, b: string | number, wind: boolean) {
    const k = p.kind
    const { juice, level, left, n } = brew(p)
    const amount = /^([1-9][0-9]?)$/.test(String(b)) ? Number(b) : -1
    if (a === 'seat') {
      check(k === 'cup' && !p.seated, '杯底已经稳了。')
      p.seated = true
      return
    }
    check(k !== 'cup' || p.seated || !wind, '风吹得空杯直打转，先压进杯托。')
    if (a === 'thin') {
      check(juice, '杯底还没有果浆。')
      p.juice = juice - 1
      if (!left) p.hot = (p.hot || 0) + 1
    } else if (a === 'drain') {
      check(level, '杯里还是空的。')
      const remove = integer(amount, 1, level) ? amount : 0
      check(remove, '回流口没对准刻度。')
      p.hot = Math.max(0, (p.hot || 0) - remove)
      p.juice = Math.min(level - remove, juice)
    } else {
      check(a === 'press' || a === 'water')
      check(
        integer(amount, 1, left),
        left ? '只剩 ' + left * 25 + ' ml 空位。' : '已经到刻线了，用回流阀收一点。'
      )
      if (a === 'press') {
        check(juice + amount <= n * 3, '压榨篮里只剩果皮了。')
        p.juice = juice + amount
      } else p.hot = (p.hot || 0) + amount
    }
  }
  const profiles = [
    ['小萤', '还要去报路况。', '耳机里有人倒数，她吸着面只点头。'],
    ['杜叔', '这盒给师傅捎回去。', '师傅站在风口，等他揭盖才递来两瓣蒜。'],
    ['阿葵', '俩人看一个值班亭。', '她从包里拿出两只小碟，正好一人一半。'],
    ['小树', '刚把冻住的卷帘门拉开。', '两只手上都是锈，腕子搭在了车棚上。'],
    ['何姐', '夜校铃响之前吃。', '笔夹在袖口，露出一小截咬扁的笔帽。'],
    ['刘工', '我自己带了盆。', '盆底刻着个刘，油亮亮地朝上。'],
    ['苗苗', '给楼上录音室的。', '楼上窗帘晃了两下，有两张脸正往下看。'],
    ['老罗', '底下铺张纸吧。', '他把小票摊平，写下一串没记住的号码。'],
  ]
  const styles = ['面还抱成团', '菜刚出水', '面条湿亮', '松软', '松软', '金边', '金边', '焦边冒烟', '焦壳粘锅']
  const edge = (v: number) => (v === 1 ? '金边' : '松软')
  const sauce = (n: number) => ['没放酱', '薄酱', '浓酱'][n]
  const pairs = (n: number) => ['免筷', '单筷', '双筷'][n]
  function line(s: State, q = active(s).q) {
    const seed = services.W.seedAt(s.seed, q.z + q.at, 'hawker.line', q.z, q.at)
    const rush = (seed >>> 14) % q.n
    const special = services.Vendor.caller(s, q)[0]
    return Array.from({ length: q.n }, (_, i) => {
      const id = (seed + i * 3) % profiles.length
      const [name, hello, bye] = profiles[id]
      const part = services.W.seedAt(s.seed, q.at + i, 'hawker.guest', q.z, i)
      const crisp = i === 0 && special.includes('锅巴') ? 1 : part % 2
      const soy = 1 + ((part >>> 4) % 2)
      const herb = i === 0 && special.includes('不要葱') ? false : !!(part & 4)
      const sticks =
        i === 0 && special.includes('多装')
          ? 2
          : i === 0 && special.includes('餐具')
            ? 0
            : (part >>> 5) % 5 === 0
              ? 2
              : id === 5
                ? 0
                : 1
      const urgent = i === rush
      const vessel = part & 128 ? 'flask' : 'cup'
      const flavor = ['清淡', '酸甜', '浓果香'][(part >>> 16) % 3]
      const drinkLine =
        (vessel === 'flask' ? '我那把绿壶装满，' : '要个纸杯，') +
        (flavor === '清淡' ? '一点果味就好。' : flavor === '酸甜' ? '酸甜正好。' : '果香要浓。')
      const request =
        (crisp ? '煎出一圈脆边' : '炒松软点') +
        (soy === 2 ? '，酱重些' : '，一层薄酱') +
        (herb ? '，撒葱' : '，别放葱') +
        ['，我有筷子。', '，一双筷。', '，要两双筷。'][sticks]
      return {
        i,
        id,
        name,
        hello: i === 0 ? special : hello,
        bye,
        crisp,
        soy,
        herb,
        sticks,
        urgent,
        vessel,
        flavor,
        drinkLine,
        request,
        summary: [edge(crisp), sauce(soy), herb ? '葱' : '免葱', pairs(sticks)].join(' '),
      }
    })
  }
  const loose = () => ({ count: 0, greens: false, soy: 0, brown: 0, turns: 0 })
  type Round = {
    guests: ReturnType<typeof line>
    q: Ticket
    legacy: number
    past: number
    glass: Drink | null
    refill: string
    wind: boolean
    flap: boolean
    fire: number
    pan: ReturnType<typeof loose>
    box: null | { brown: number; soy: number; sticks: number; herb: boolean }
    served: number[]
    loaded: number
    leaves: number
    tossed: number
    misses: number
  }
  function setup(s: State): Round {
    const { q, picks } = active(s)
    return {
      guests: line(s, q),
      q,
      legacy: picks.length,
      past: picks.filter((n, i) => n !== services.Vendor.challenge(s, { q, picks: picks.slice(0, i) })?.right)
        .length,
      glass: null,
      refill: '',
      wind: windy(s, q.at),
      flap: false,
      fire: 0,
      pan: loose(),
      box: null,
      served: [],
      loaded: 0,
      leaves: 0,
      tossed: 0,
      misses: 0,
    }
  }
  const service = (k: string) => (k === 'cup' ? 3 : k === 'flask' ? 5 : 0)
  const rush = (r: Round) => {
    const guest = r.guests.find((g) => g.urgent)
    check(guest)
    return guest
  }
  const due = (r: Round) => !r.served.includes(rush(r).i) && r.served.length === Number(!!r.refill)
  const canOffer = (r: Round) => !r.served.length && !r.loaded && !r.refill && !r.legacy
  function cider(r: Round, a: string, b: string | number) {
    if (a === 'cider') {
      check(!r.glass && canOffer(r), '开锅以后就没空兑果汁了。')
      check(!r.fire, '先关掉灶火。')
      r.glass = { kind: 'ask' }
      return
    }
    const p = r.glass,
      g = rush(r)
    if (a === 'release') {
      r.glass = null
      return
    }
    check(p)
    if (p.kind === 'ask') {
      check(
        a === 'vessel' && g.vessel === b,
        g.vessel === 'cup' ? '那壶是别人的，我要纸杯。' : '壶口上有道小豁。请装到我的壶里。'
      )
      p.kind = g.vessel
      return
    }
    if (a === 'offer') {
      const m = brew(p)
      check(m.juice && !m.left, '还没调满呢。')
      check(g.flavor === m.taste, g.name + '说，' + g.drinkLine)
      r.refill = p.kind
      r.glass = null
      return
    }
    mix(p, a, b, r.wind)
  }
  function minutes(r: Round) {
    const { loaded, leaves, tossed, misses, served, q, legacy } = r
    const prep = loaded || legacy ? q.stages[0] : 0
    const stove =
      legacy === 2
        ? q.stages[1]
        : (loaded ? q.stages[1] - 10 * q.n : 0) + 2 * (loaded + leaves + tossed) + 4 * served.length
    return service(r.refill) + prep + stove + served.length * 3 + (served.length === q.n ? 15 : 0) + misses * 12
  }
  const need = (r: Round) =>
    due(r)
      ? rush(r)
      : r.guests.find((g) => !r.served.includes(g.i) && !g.urgent) ||
        r.guests.find((g) => !r.served.includes(g.i))
  const strength = (r: Round, high = false) =>
    Math.max(1, r.fire - Number(r.wind && !r.flap) - Number(r.pan.count > 1) + Number(high))
  function problem(box: Round['box'], g: Round['guests'][number]) {
    if (!box) return '手上还没有装好的面。'
    if (Number(box.brown >= 5) !== g.crisp)
      return g.crisp ? '我要锅巴，再回锅煎一下。' : '太脆了，回锅点水焖一焖。'
    if (box.soy !== g.soy) return g.soy === 2 ? '酱颜色太浅，回锅再淋一勺。' : '我要薄酱。回锅点水，滗掉一勺。'
    if (box.herb !== g.herb) return g.herb ? '差把葱花。' : '我那盒不要葱。'
    if (box.sticks !== g.sticks)
      return ['筷子留给下一位。', '留一双筷子就行。', '还有一个人呢，再添双筷子。'][g.sticks]
    return ''
  }
  function move(r: Round, a: string, b: string | number) {
    const { pan, box, q } = r
    const fee = () => {
      r.misses = Math.min(3 - r.past, r.misses + 1)
    }
    check(r.served.length < q.n, '最后一盒已经交了。')
    if (r.glass || a === 'cider') return cider(r, a, b)
    check(
      !box || ['fire', 'flap', 'hand', 'back', 'herb', 'sticks'].includes(a),
      '先交手上这盒，或把面倒回原锅。'
    )
    switch (a) {
      case 'nest':
        check(!box, '先把这盒送出去，别让面凉了。')
        check(r.loaded < q.n, '案上已经没有生面了。')
        check(pan.count < 2 && !pan.greens && !pan.turns, '一锅最多两份。下菜之后别添生面。')
        pan.count++
        r.loaded++
        break
      case 'greens':
        check(pan.count && !pan.greens, pan.greens ? '菜已经下锅了。' : '先把面抖进锅里。')
        pan.greens = true
        r.leaves += pan.count
        break
      case 'soy':
        check(pan.count, '酱油别直接往空锅里浇。')
        check(pan.soy < 2, '酱够重了。点水能滗淡些。')
        pan.soy++
        break
      case 'flap':
        r.flap = !r.flap
        break
      case 'fire':
        check(typeof b === 'string' && ['0', '1', '2', '3'].includes(b), '阀门没卡进槽。')
        r.fire = Number(b)
        break
      case 'flip':
        check(b === 'low' || b === 'high', '锅柄没握稳。')
        check(pan.greens, '锅里得有面和圆白菜。')
        check(r.fire, '灶圈灭着呢。')
        check(pan.brown < 8, '先把粘锅的焦壳铲掉。')
        if (!pan.turns) r.tossed += pan.count
        pan.turns = 1
        pan.brown = Math.min(8, pan.brown + strength(r, b === 'high'))
        if (pan.brown === 8) fee()
        break
      case 'scrape':
        check(pan.brown >= 7, '还没有粘锅。')
        check(!r.fire, '先关掉火。')
        pan.brown = 5
        break
      case 'splash':
        check(pan.soy === 2 || pan.brown >= 5, '面还很湿，不用添水。')
        check(pan.brown < 8, '先刮掉锅底的焦壳。')
        pan.soy = Math.min(1, pan.soy)
        pan.brown = Math.max(0, pan.brown - 2)
        break
      case 'box':
        check(pan.count, '先把面下锅。')
        check(!box, '案板上只放得下一盒。')
        check(pan.turns && pan.brown >= 3, '面还没炒散，再翻一回。')
        check(pan.brown <= 6, '锅底冒烟了，先关火铲焦边。')
        check(pan.soy, '面还没挂酱。')
        check(!r.fire, '关了火再往纸盒里倒。')
        r.box = { brown: pan.brown, soy: pan.soy, sticks: 1, herb: false }
        if (!--pan.count) r.pan = loose()
        break
      case 'back':
        check(box, '空盒别放锅里。')
        check(!pan.count || (pan.soy === box.soy && pan.brown === box.brown), '锅里是另一种味了。分开交。')
        if (!pan.count) r.pan = { count: 1, turns: 1, brown: box.brown, soy: box.soy, greens: true }
        else pan.count++
        r.box = null
        break
      case 'herb':
      case 'sticks':
        check(box, '纸盒还是空的。')
        if (a === 'sticks') box.sticks = (box.sticks + 1) % 3
        else box.herb = !box.herb
        break
      case 'hand': {
        const i = Number(b)
        const g = r.guests[i]
        check(g && b === String(i) && !r.served.includes(i), '那位已经走了。')
        const issue = problem(box, g)
        check(!issue, g.name + '说，' + issue)
        if (due(r) && !g.urgent) fee()
        r.served.push(i)
        r.box = null
        break
      }
      default:
        check(false, '这件东西不在锅台上。')
    }
  }
  const stamp = (a: string, b: string | number) =>
    a + (['hand', 'fire', 'flip', 'vessel', 'press', 'water', 'drain'].includes(a) ? '.' + b : '')
  const limit = 512
  function replay(s: State, compact = false) {
    const p = s.hawkerShift
    check(p?.kind === 'wok')
    const r = setup(s)
    const path = compact ? new Map<string, number>() : null
    const mark = () => JSON.stringify([r.glass, r.refill, r.flap, r.fire, r.pan, r.box, r.served, r.misses])
    if (path) path.set(mark(), 0)
    let index = 0
    for (const step of p.steps) {
      const [a, b] = step.split('.')
      check(step === stamp(a, b))
      move(r, a, b)
      if (path) {
        const key = mark()
        const previous = path.get(key)
        if (previous !== undefined) {
          index = previous
          for (const [k, i] of path) if (i > index) path.delete(k)
        } else {
          p.steps[index++] = step
          path.set(key, index)
        }
      }
    }
    if (path) p.steps.length = index
    return r
  }
  function restore(s: State, fresh = false) {
    const v = s.vendor?.shift
    if (v?.q?.k === 'noodles' && !s.hawkerShift && (fresh || v.q.wok === undefined))
      s.hawkerShift = { kind: 'wok', steps: [] }
  }
  function workValid(s: State, legacy: number) {
    try {
      const p = s.hawkerShift
      const { q, picks } = active(s)
      if (
        p?.kind !== 'wok' ||
        Object.keys(p).length !== 2 ||
        !Array.isArray(p.steps) ||
        p.steps.length > limit ||
        !p.steps.every((v) => typeof v === 'string' && /^[a-z]{3,7}(?:\.[a-z0-9]{1,5})?$/.test(v))
      )
        return false
      if (q.wok !== undefined && (q.wok !== true || picks.length)) return false
      const r = replay(s)
      return r.served.length < q.n && s.t === q.at + (minutes(r) + legacy * 12) * 60
    } catch {
      return false
    }
  }
  function cook(s: State, p: Wok, a: string, b: string | number, api: Api) {
    const r = replay(s, p.steps.length >= 96 && p.steps.length % 16 === 0)
    if (a === 'quit' && b === 'return') return services.Vendor.finishNoodles(s, api, true, r.misses, r.refill)
    check(p.steps.length < limit, '灶牌上没空写了，请挂回灶牌交班。')
    const reason = services.Metabolism.stop(s) || services.Exposure.warning(s)
    check(!reason, reason)
    const before = minutes(r)
    const oldMisses = r.misses
    move(r, a, b)
    p.steps.push(stamp(a, b))
    const work = minutes(r) - before
    if (work > 0) {
      const at = s.t
      s.labor = 'inside'
      api.timed(s, 'workMinutes', work)
      delete s.labor
      s.effort = (s.effort || 0) + Math.ceil(((s.t - at) / 60) * 0.8)
    }
    if (s.mode !== 'city') return services.Vendor.finishNoodles(s, api, true, r.misses, r.refill)
    if (a === 'offer')
      api.note(s, '街角炒面 · 寄放的果浆', rush(r).name + '把热苹果水往怀里一揣。“能等一盒。你先给别人盛。”')
    if (a === 'hand') {
      const g = r.guests[Number(b)]
      api.note(s, '街角炒面 · ' + g.name, g.bye)
    }
    if (r.misses > oldMisses)
      api.note(
        s,
        '灶边帮工',
        (a === 'hand' ? '赶车的人等不及，师傅借了辆单车送去。' : '黑烟冒到棚上，师傅帮着换了层锅油。') +
          '多用 12 分钟，分去 ¥2。'
      )
    if (qDone(r)) services.Vendor.finishNoodles(s, api, false, r.misses, r.refill)
  }
  const qDone = (r: Round) => r.served.length === r.q.n
  function act(s: State, a: string, b: string | number = '', api: Api) {
    check(
      s.mode === 'city' && !s.loaded && !s.shift && !s.bench && !s.journey && !s.cooking,
      '先把手上的事办完。'
    )
    check(typeof a === 'string' && (typeof b === 'string' || Number.isSafeInteger(b)))
    const p = s.hawkerShift
    if (!p) {
      check(a === 'order' && typeof b === 'string', '先在摊前点一份。')
      const sep = b.indexOf('.')
      return services.Stalls.order(s, b.slice(0, sep), b.slice(sep + 1), api)
    }
    if (p.kind === 'wok') return cook(s, p, a, b, api)
    if (a === 'leave' && b === 'discard') {
      api.note(s, '交班小摊', '剩下的留在摊上，摊主收走了纸套。付过的钱不退。')
      delete s.hawkerShift
      return
    }
    guest(s, p, a, b, api)
  }
  function valid(s: State) {
    if (
      s.flask?.pulp !== undefined &&
      (!s.flask.apple || !Number.isFinite(s.flask.pulp) || !integer(s.flask.pulp * 2, 1, 6) || s.flask.pulp === 2)
    )
      return false
    const p = s.hawkerShift
    if (p === undefined) return true
    if (!p || s.mode !== 'city' || s.loaded || s.shift || s.bench || s.journey || s.cooking || s.inside)
      return false
    const k = p.kind
    if (k === 'wok') return s.vendor?.shift?.q?.k === 'noodles'
    if (s.vendor?.shift || !isServing(p)) return false
    const fields = [
      'kind',
      'id',
      'at',
      'price',
      'txn',
      ...(k === 'hot' ? ['ladle'] : k === 'half' ? ['open', 'wrap'] : ['juice', 'hot', 'seated']),
    ]
    if (!Object.keys(p).every((f) => fields.includes(f)) || !integer(p.price, 1, 1000)) return false
    const q = services.Stalls.local(s)
    const [name, , minutes] = services.Stalls.menu(s, q)[k]
    const row = s.l.entries.at(-1)?.id === p.txn ? s.l.entries.at(-1) : s.l.entries.find((e) => e.id === p.txn)
    const counts = s.stalls?.day === q.d ? s.stalls.sales[q.z] : undefined
    if (
      !counts?.[k === 'hot' ? 0 : k === 'half' ? 1 : 2] ||
      p.id !== q.id ||
      !row ||
      row.label !== q.name + ' · ' + name ||
      row.at !== p.at ||
      row.amount !== -100 * p.price ||
      s.t !== p.at + 60 * (minutes - 2) ||
      (s.t % D) + 120 > q.end * 60
    )
      return false
    if (k === 'hot') return true
    if (k === 'half') return p.wrap === undefined || p.open === true
    if (k === 'flask' && (!s.items.flask || boxed(s, 'flask') || s.flask?.sips)) return false
    const m = brew(p)
    return (
      (p.juice === undefined || integer(p.juice, 0, 3 * m.n)) &&
      (p.hot === undefined || integer(p.hot, 0, m.capacity)) &&
      m.left >= 0 &&
      (p.seated === undefined || (k === 'cup' && p.seated === true)) &&
      !(k === 'cup' && windy(s, p.at) && m.level && !p.seated)
    )
  }
  return Object.freeze({
    act,
    valid,
    workValid,
    restore,
    replay,
    brew,
    windy,
    line,
    need,
    problem,
    service,
    rush,
    due,
    canOffer,
    strength,
    drink,
    styles,
    sauce,
    pairs,
  })
}
