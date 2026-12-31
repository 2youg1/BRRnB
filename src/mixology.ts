import * as Schema from 'effect/Schema'
import * as Records from 'effect/Record'
import type { DeepMutable } from 'effect/Types'
import { D, H, end, day as today } from './calendar.ts'
import { natural } from './grocer-state.ts'
import { assertRule as assert } from './rejection.ts'
import { pack, type Nutrients } from './nutrition.ts'
import type { WorldState, SeedApi } from './state'
const common = { zone: natural, id: Schema.String, at: natural }
const order = Schema.Struct({
  ...common,
  customer: Schema.Literal(true),
  phase: Schema.Literals(['paid', 'served', 'tasted']),
  rim: Schema.String,
})
const bartender = Schema.Struct({
  ...common,
  customer: Schema.optional(Schema.Undefined),
  number: natural,
  rail: Schema.optional(natural),
  steps: Schema.Array(Schema.Tuple([Schema.String, Schema.String])).check(Schema.isMaxLength(1920)),
})
const isShift = Schema.is(Schema.Union([order, bartender]))
type Order = DeepMutable<typeof order.Type>
type Work = DeepMutable<typeof bartender.Type>
export type BarShift = Order | Work
type State = Omit<WorldState, 'barShift'> & {
  barShift?: BarShift
  warming?: boolean
  metabolism?: { drinkAt?: number; ban: number }
  habits?: { drinking: number }
}
type Method = 'build' | 'stir' | 'shake' | 'blend'
type Measure = Record<string, number>
type Recipe = {
  mix: Method
  prep?: Measure
  parts: Measure
  top?: Measure
  rim: string
  color: string
  glass: string
  hint: string
}
export type Beverage = {
  id: string
  name: string
  fee: number
  proof: number
  grams: number
  alcohol: number
  kind: 'drink'
  flavor: string
  ingredients: readonly string[]
  nutrients: Nutrients
  recipe?: Recipe
}
type Cup = {
  phase: 'prep' | 'parts' | 'top' | 'serve' | 'ask'
  poured: Measure
  trim: boolean
  error: string
  exact: boolean
  gauge: string
  power: number
  tool: string
  rim: string
  miss: number | null
  prepared: boolean
  dull: boolean
  ice: string
  stain: boolean
  strain: boolean
  hint?: boolean
}
type Load = [number, number, number]
type Api = {
  advance(s: State, min: number): void
  counter(s: State, label: string, price: number): void
  note(s: State, label: string, message: string): void
  eat(s: State, label: string, meal: { entry: Beverage & { remainder: boolean; portionRatio: number } }): void
  timed(s: State, key: 'workMinutes', minutes: number, load: Load): void
  L: { earn(l: State['l'], id: string, label: string, amount: number, at: number): boolean }
  settle(s: State): void
}
type Services = {
  W: {
    seedAt: SeedApi['at']
    tired(s: State): boolean
    forecast(s: State): { storm: boolean; low: number; sky: string }
  }
  Habits: {
    bars: Record<number, string>
    cocktails: readonly Beverage[]
    barIssue(s: State): string
    aftermath(s: State, api: Api): void
  }
  Metabolism: { gate(s: State, v: Beverage): string; locked(s: State): boolean; stop(s: State): string }
  Workload: { permitted(s: State, task: string): string }
}
export function createMixology(services: Services) {
  const bottles: Record<string, [string, string, string?]> = {
    gin: ['金酒', '#85d4ce'],
    rum: ['白朗姆', '#a2dee6'],
    vodka: ['伏特加', '#9bbaf6'],
    citron: ['柠檬伏特加', '#cde78e'],
    tequila: ['龙舌兰', '#98ce9e'],
    rye: ['黑麦威士忌', '#be633c'],
    bourbon: ['波本威士忌', '#e88742'],
    red: ['甜味美思', '#d35660'],
    dry: ['干味美思', '#b9d5a5'],
    campari: ['金巴利', '#eb4246'],
    aperol: ['阿佩罗', '#f57339'],
    triple: ['橙味利口酒', '#e39850'],
    lime: ['青柠汁', '#9fd157'],
    lemon: ['柠檬汁', '#ffe47a'],
    berry: ['蔓越莓汁', '#d74d77'],
    tomato: ['番茄汁', '#e74f3b'],
    coconut: ['椰浆', '#fff1d0'],
    pineapple: ['菠萝汁', '#fcbb42'],
    syrup: ['糖浆', '#dca274'],
    water: ['清水', '#65b4cd'],
    sugar: ['细砂糖', '#fff9dc', '匙'],
    mint: ['薄荷', '#84de80', '枝'],
    cube: ['方糖', '#fff8dc', '块'],
    bitters: ['芳香苦精', '#b35740', '振'],
    sauce: ['伍斯特酱', '#a96644', '振'],
    prosecco: ['起泡酒', '#f5ce80'],
    ginger: ['姜汁啤酒', '#f5ac4f'],
    cola: ['可乐', '#b1614c'],
    soda: ['苏打水', '#73c5fc'],
    tonic: ['汤力水', '#86f1ec'],
  }
  const measures = Array.from({ length: 12 }, (_, i) => (i + 1) * 5)
  const isMethod = (key: string): key is Method => Object.hasOwn(methods, key)
  const methods = { build: '杯中直调', stir: '加冰搅拌', shake: '加冰摇和', blend: '碎冰搅打' }
  const garnish: Record<string, string> = {
    orange: '橙皮',
    lime: '青柠角',
    cherry: '酒渍樱桃',
    olive: '橄榄',
    lemon: '柠檬皮',
    salt: '半圈盐边',
    sprig: '薄荷尖',
    pineapple: '菠萝片',
    celery: '芹菜盐和胡椒',
    slice: '橙片',
  }
  const recipes: Record<string, Recipe> = {
    daiquiri: {
      parts: { rum: 60, lime: 20, sugar: 2 },
      mix: 'shake',
      rim: 'lime',
      glass: 'coupe',
      color: '#dfed9c',
      hint: '先把细砂糖化开，摇好滤进冰镇杯。',
    },
    negroni: {
      parts: { gin: 30, campari: 30, red: 30 },
      mix: 'stir',
      rim: 'orange',
      glass: 'rocks',
      color: '#ed4a34',
      hint: '三样等量，沿着杯壁搅，别把冰敲碎。',
    },
    tonic: {
      parts: { gin: 50 },
      mix: 'build',
      top: { tonic: 150 },
      rim: 'lemon',
      glass: 'tall',
      color: '#96dbde',
      hint: '店里金酒兑三倍汤力水，贴杯壁慢慢倒。',
    },
    martini: {
      parts: { gin: 60, dry: 10 },
      mix: 'stir',
      rim: 'olive',
      glass: 'v',
      color: '#d3e2ca',
      hint: '用干味美思。客人要的是一杯透亮的酒。',
    },
    spritz: {
      parts: { aperol: 60 },
      mix: 'build',
      top: { prosecco: 90, soda: 30 },
      rim: 'slice',
      glass: 'wine',
      color: '#ff853c',
      hint: '大酒杯里装满冰。气泡最后加，轻轻带一下。',
    },
    margarita: {
      parts: { tequila: 50, triple: 20, lime: 15 },
      mix: 'shake',
      rim: 'salt',
      glass: 'coupe',
      color: '#eeda83',
      hint: '滤进备好的半圈盐边杯，留一边尝原味。',
    },
    manhattan: {
      parts: { rye: 50, red: 20, bitters: 1 },
      mix: 'stir',
      rim: 'cherry',
      glass: 'v',
      color: '#d86e3c',
      hint: '一振苦精就够。搅冷后把冰滤掉。',
    },
    sour: {
      parts: { bourbon: 45, lemon: 25, syrup: 20 },
      mix: 'shake',
      rim: 'cherry',
      glass: 'rocks',
      color: '#f7c65a',
      hint: '这家不加蛋白。大力摇出一层细泡。',
    },
    cosmo: {
      parts: { citron: 40, triple: 15, lime: 15, berry: 30 },
      mix: 'shake',
      rim: 'orange',
      glass: 'v',
      color: '#ec6188',
      hint: '认清柠檬伏特加的瓶签。摇好后滤冰。',
    },
    colada: {
      parts: { rum: 50, coconut: 30, pineapple: 50 },
      mix: 'blend',
      rim: 'pineapple',
      glass: 'wine',
      color: '#ffe4a2',
      hint: '放进搅拌机，和碎冰一起打到绵密。',
    },
    mojito: {
      prep: { mint: 6, sugar: 2, lime: 20 },
      parts: { rum: 45 },
      mix: 'build',
      top: { soda: 80 },
      rim: 'sprig',
      glass: 'tall',
      color: '#b0e586',
      hint: '轻压薄荷出香，再加朗姆和碎冰。',
    },
    old: {
      prep: { cube: 1, bitters: 2, water: 5 },
      parts: { bourbon: 45 },
      mix: 'stir',
      rim: 'orange',
      glass: 'rocks',
      color: '#ed9038',
      hint: '用苦精和水浸透方糖，捣开再添冰和酒。',
    },
    mary: {
      parts: { vodka: 45, tomato: 90, lemon: 15, sauce: 2 },
      mix: 'stir',
      rim: 'celery',
      glass: 'tall',
      color: '#de4834',
      hint: '番茄汁轻轻搅匀。调味罐里有芹菜盐和胡椒。',
    },
    island: {
      parts: { vodka: 15, tequila: 15, rum: 15, gin: 15, triple: 15, lemon: 30, syrup: 20 },
      mix: 'build',
      top: { cola: 60 },
      rim: 'lime',
      glass: 'tall',
      color: '#c0783e',
      hint: '五瓶酒各半量杯，最后用可乐补出茶色。',
    },
    mule: {
      parts: { vodka: 45, lime: 10 },
      mix: 'build',
      top: { ginger: 120 },
      rim: 'lime',
      glass: 'mug',
      color: '#efb963',
      hint: '铜杯加冰，姜汁啤酒开了瓶就倒。',
    },
  }
  const rounds = [
    ['daiquiri', 'negroni', 'tonic', 'martini', 'spritz'],
    ['margarita', 'manhattan', 'sour', 'cosmo', 'colada'],
    ['mojito', 'old', 'mary', 'island', 'mule'],
  ]
  const guests = [
    ['夜班电工', '总算把堤上的灯接回去了。坐这儿能看见吧？', '你看，最远的那盏也亮了。'],
    ['收摊的花商', '捆花捆了一天。别笑，我现在只闻得出酒味。', '这回闻得见了。给你一枝洋桔梗。'],
    ['背琴盒的人', '今晚台下就一个人。他倒是听到了最后。', '其实一个人也挺好，能听见他鼓掌。'],
    ['洗衣店的阿姨', '烘干机还剩一刻钟，够我来一杯。', '毛巾该烘好了，明天见。'],
    ['末班船的水手', '明天河面要封了，今晚靠完最后一趟。', '杯子里也有浮冰。'],
    ['窗边的制图员', '我画过这栋楼。第一次上来。', '图上这儿是堵墙。幸好改成了窗。'],
    ['夜场检票员', '最后一场散了。又捡到一只手套。', '我把手套挂在售票口，等它的另一半。'],
    ['刚下播的主持人', '耳机摘了，耳朵里还在报时。', '这几分钟总算安静了。'],
    ['提纸袋的裁缝', '给新郎改了三回袖子。他明天就结婚。', '最后一针，我把领口的线藏好了。'],
    ['背相机的游客', '楼下拍到的全是车尾灯。', '从这里拍，像条河。'],
  ]
  const night = (t: number) => Math.floor((t - 6 * H) / D)
  const closeAt = (t: number) => Math.min(end, (night(t) + 1) * D + 2 * H)
  const prefix = (s: State) => 'bar/' + s.loc + '/' + night(s.t) + '/'
  const receipts = (s: State) => s.l.entries.filter((r) => r.kind === 'wage' && r.id.startsWith(prefix(s)))
  function ticket(s: State, number = receipts(s).length) {
    const menu = rounds[number]
    if (!menu || !services.Habits.bars[s.loc]) return null
    const day = night(s.t)
    const offset = services.W.seedAt(s.seed, number, 'bar.menu') + (s.loc - 2) * 2
    const id = menu[(offset + day) % menu.length]
    const guest = guests[(s.loc - 2) * 5 + ((services.W.seedAt(s.seed, day, 'bar.guests') + number) % 5)]
    const recipe = recipes[id]
    const drink = services.Habits.cocktails.find((v) => v.id === id)
    if (!drink || !recipe) return null
    const swap: Record<string, string> = {
      orange: 'lemon',
      lemon: 'lime',
      olive: 'lemon',
      cherry: 'slice',
      sprig: 'lime',
      lime: 'lemon',
    }
    const change =
      number > 0 && swap[recipe.rim] && services.W.seedAt(s.seed, day * 8 + s.loc + number, 'bar.twist') % 2 === 1
    const rim = change ? swap[recipe.rim] : recipe.rim
    const count = services.Habits.cocktails.length
    const index = services.Habits.cocktails.indexOf(drink)
    const choices = services.Habits.cocktails.filter((_, i) => [0, 4, 9].includes((i - index + count) % count))
    const clue = {
      margarita: '青柠和龙舌兰，杯沿沾点盐，行吗？',
      manhattan: '有黑麦威士忌吗？加一点甜味美思，再来一振苦精。',
      sour: '想喝波本，酸一点。用黄柠檬，别忘了糖浆。',
      cosmo: '来一杯粉红色的。上回你们用的蔓越莓汁就挺好。',
      colada: '今天太冷了。想尝尝海岛上的菠萝和椰子。',
      mojito: '想闻到薄荷，青柠要新鲜的，多放点碎冰。',
      old: '我喜欢你们把苦精滴在方糖上，再捣碎的那一杯。',
      mary: '红的，咸的，番茄味重一点。',
      island: '看起来像冰茶，喝起来却是五种酒的那杯，叫什么来着？',
      mule: '那只铜杯还在吧？姜味冲一点，青柠少来点。',
    }[id]
    const request = drink.name + '，' + (change ? '这回换成' : '配') + garnish[rim] + '。'
    const start = s.barShift?.at ?? s.t
    const weather = services.W.forecast({ ...s, t: start })
    const roof = s.loc === 3
    const shift = services.W.seedAt(s.seed, day * 11 + s.loc * 3 + number, 'bar.service')
    const frosty = weather.low < -8
    const drift = roof ? (weather.storm ? 20 : 10) * (shift % 2 ? -1 : 1) : /雨|雪/.test(weather.sky) ? 15 : 10
    const goal = 35 + ((shift >> 4) & 7) * 5
    const strokes = { crush: 2, stir: 3, blend: 4, shake: 4, build: 2 }
    const beat = strokes[recipe.mix] + ((shift >> 2) & 1 && !frosty ? 1 : 0)
    const face = guests.indexOf(guest)
    const ice =
      ['colada', 'mojito'].includes(id) || (recipe.mix === 'shake' && !frosty && shift % 3 === 2)
        ? 'chips'
        : 'block'
    const chill = ice === 'chips' ? '碎冰吧，要快点凉。' : '冰大块点，别化得太快。'
    return {
      id,
      guest,
      face,
      drink,
      recipe,
      number,
      rim,
      request,
      ice,
      chill,
      choices,
      clue,
      wage: 8 + number * 2,
      roof,
      goal,
      drift,
      beat,
    }
  }
  const busy = (s: State) => s.job || s.loaded || s.bench || s.shift || s.journey || s.cooking || s.vendor?.shift
  type Ticket = NonNullable<ReturnType<typeof ticket>>
  const soft = Object.freeze<Beverage>({
    id: 'shuttle',
    name: '零点班车',
    flavor: '蔓越莓、青柠和苏打水',
    fee: 18,
    proof: 0,
    grams: 200,
    alcohol: 0,
    kind: 'drink',
    ingredients: ['v48'],
    nutrients: pack(0, 12, 0, 0, 0, 0, 0, 0.85, 0, 188, 0, 12),
    recipe: {
      parts: { berry: 40, lime: 10 },
      top: { soda: 150 },
      mix: 'build',
      rim: 'lime',
      color: '#f58ca0',
      glass: 'tall',
      hint: '用单独的杯子。先倒果汁，再沿着冰块淋上苏打水。',
    },
  })
  const beverage = (id: string) => (id === soft.id ? soft : services.Habits.cocktails.find((v) => v.id === id))
  const cupRecipe = (v: Beverage) => v.recipe || recipes[v.id]
  const rims = (v: Beverage) => {
    const house = cupRecipe(v).rim
    return { house, twist: house === 'lemon' ? 'orange' : 'lemon' }
  }
  const bill = (s: State, v: Beverage) => services.Habits.bars[s.loc].split(' · ')[1] + ' · ' + v.name
  const sample = (v: Beverage) => v.name + ' · 尝了四分之一杯'
  function portion(v: Beverage, remainder: boolean) {
    const share = remainder ? 0.75 : 0.25
    const nutrients = Records.map(v.nutrients, (n, key) => (key === 'speed' || key === 'groups' ? n : n * share))
    return { ...v, remainder, portionRatio: share, grams: v.grams * share, alcohol: v.alcohol * share, nutrients }
  }
  function seated(s: State, min: number, api: Api) {
    s.warming = true
    api.advance(s, min)
    delete s.warming
  }
  function order(s: State, v: Beverage | undefined, api: Api) {
    assert(!s.barShift && !busy(s), '手上的活还没交。')
    assert(v, '酒单上没有这杯。')
    const reason = services.Habits.barIssue(s) || services.Metabolism.gate(s, v)
    assert(!reason, reason)
    api.counter(s, bill(s, v), v.fee)
    s.barShift = { customer: true, phase: 'paid', id: v.id, at: s.t, zone: s.loc, rim: '' }
    seated(s, 1, api)
    if (s.mode === 'city') api.note(s, '吧台点单', v.name + '，已付 ¥' + v.fee + '。')
  }
  function validOrder(s: State, p: Order) {
    const v = beverage(p.id)
    const duration = { paid: 1, served: 4, tasted: 5 }
    if (
      !v ||
      p.customer !== true ||
      Object.keys(p).length !== 6 ||
      typeof p.phase !== 'string' ||
      !Object.hasOwn(duration, p.phase) ||
      s.t !== p.at + duration[p.phase] * 60 ||
      (p.phase === 'paid' ? p.rim !== '' : !Object.values(rims(v)).includes(p.rim)) ||
      !s.l.entries.some(
        (e) => e.kind === 'cash' && e.at === p.at && e.label === bill(s, v) && e.amount === -100 * v.fee
      )
    )
      return false
    const last = s.eaten.at(-1)
    const when = p.at + 240
    return p.phase === 'tasted'
      ? last?.at === when &&
          last.label === sample(v) &&
          (!v.alcohol ||
            (s.metabolism?.drinkAt === when && s.metabolism.ban === when + D && (s.habits?.drinking || 0) > 0))
      : !((last?.at ?? -1) > p.at || (s.metabolism?.drinkAt ?? -1) > p.at)
  }
  function serve(s: State, action: string, value: string, api: Api) {
    const p = s.barShift
    assert(p?.customer, '还没有点单。')
    const v = beverage(p.id)
    assert(v, '酒单上没有这杯。')
    const tasted = p.phase === 'tasted'
    if (action === 'return' && !value) {
      delete s.barShift
      seated(s, 1, api)
      const text = p.phase === 'paid' ? '备好的料收走了。' : tasted ? '余下的倒掉了。' : '原杯收走，一口没动。'
      if (s.mode === 'city') api.note(s, '收杯 · ' + v.name, text)
      return
    }
    if (action === 'watch' && p.phase === 'paid' && (value === 'house' || value === 'twist')) {
      p.rim = rims(v)[value]
      p.phase = 'served'
      seated(s, 3, api)
      if (s.mode === 'city')
        api.note(s, '递上' + v.name, methods[cupRecipe(v).mix] + '，杯沿配' + garnish[p.rim] + '。')
      return
    }
    assert(!value && (tasted ? action === 'savor' : p.phase === 'served' && action === 'sip'), '先看看眼前这杯。')
    api.eat(s, tasted ? v.name + ' · 余下的四分之三杯' : sample(v), { entry: portion(v, tasted) })
    if (tasted) delete s.barShift
    else p.phase = 'tasted'
    seated(s, tasted ? 15 : 1, api)
    if (s.mode !== 'city') return
    api.note(s, (tasted ? '空杯' : '试饮') + ' · ' + v.name, tasted ? '杯子被收走了。' : v.flavor + '。')
    if (v.alcohol) {
      const before = s.t
      services.Habits.aftermath(s, api)
      if (s.t !== before || s.mode !== 'city') delete s.barShift
    }
  }
  function issue(s: State) {
    return (
      services.Habits.barIssue(s) ||
      (busy(s) ? '手上的活还没交。' : '') ||
      (services.Metabolism.locked(s) ? services.Metabolism.stop(s) : '') ||
      (services.W.tired(s) ? '眼皮直打架，先去歇会儿。' : '') ||
      services.Workload.permitted(s, 'bar') ||
      (!ticket(s) ? '今晚三张单都齐了。围裙挂回老地方吧。' : '')
    )
  }
  const unit = (key: string) => bottles[key][2] || 'ml'
  const fresh = (r: Recipe): Cup => ({
    trim: false,
    phase: r.prep ? 'prep' : 'parts',
    poured: {},
    error: '',
    exact: true,
    gauge: '',
    power: 0,
    tool: '',
    rim: '',
    miss: null,
    prepared: false,
    dull: false,
    ice: '',
    stain: false,
    strain: false,
  })
  const target = (q: Ticket, cup: Cup) => (cup.phase === 'prep' ? 2 : q.beat)
  const ready = (q: Ticket, cup: Cup) => cup.power >= target(q, cup)
  const landing = (q: Ticket, cup: Cup, n: number) => n + (cup.prepared ? 0 : q.drift)
  const options = (q: Ticket, phase: 'parts' | 'top' | 'prep') => {
    const target = Object.keys(q.recipe[phase] ?? {})
    const extras =
      phase === 'top'
        ? ['soda', 'tonic', 'cola']
        : ['lime', 'lemon', 'red', 'dry', 'gin', 'vodka', 'rum', 'tequila', 'syrup']
    const choices = [...new Set([...target, ...extras])].slice(0, target.length + 2)
    return Object.keys(bottles).filter((k) => choices.includes(k))
  }
  const quantity = (key: string, n: number) => n + ' ' + unit(key)
  function check(cup: Cup, target: Measure) {
    for (const key of Object.keys(cup.poured)) {
      if (!(key in target)) return '多放了' + bottles[key][0] + '，这杯得重调。'
    }
    let exact = cup.exact
    for (const [key, amount] of Object.entries(target)) {
      const actual = cup.poured[key] || 0
      const off = Math.abs(amount - actual)
      if (!off) continue
      if (!bottles[key][2] && off <= 5 && off <= amount * 0.15) {
        exact = false
        continue
      }
      return bottles[key][0] + '该放 ' + quantity(key, amount) + '，杯里是 ' + quantity(key, actual) + '。'
    }
    cup.exact = exact
    return ''
  }
  type Task = keyof typeof minutes | 'pour'
  const loads: Record<Task, Load> = {
    ice: [0.58, 0.84, 1.06],
    spill: [0.75, 1.2, 1.4],
    wipe: [0.55, 0.89, 1.28],
    gauge: [0.55, 0.92, 1.28],
    adjust: [0.55, 1.07, 1.3],
    lift: [0.62, 1.15, 1.05],
    turn: [0.8, 1.4, 1.05],
    dress: [0.5, 0.6, 0.9],
    prepare: [0.73, 1.1, 0.9],
    miss: [0.55, 0.75, 0.93],
    trim: [0.5, 0.6, 0.9],
    suggest: [0.45, 0.31, 0.93],
    take: [0.92, 0.56, 0.86],
    pour: [0.55, 0.92, 1.28],
    wash: [0.91, 1.17, 0.51],
    crush: [0.73, 1.39, 0.87],
    shake: [1.02, 2.35, 0.81],
    stir: [0.56, 1.26, 0.96],
    build: [0.53, 0.71, 0.81],
    blend: [0.64, 0.61, 0.88],
    finish: [0.82, 0.64, 0.88],
    quit: [0.65, 0.42, 0.4],
  }
  const minutes = {
    ice: 0.25,
    spill: 0.75,
    wipe: 0.5,
    gauge: 0.25,
    adjust: 0.25,
    lift: 1,
    turn: 0.25,
    dress: 0.5,
    prepare: 1,
    miss: 0.5,
    trim: 1,
    suggest: 1,
    take: 4,
    wash: 3,
    crush: 2,
    shake: 3,
    stir: 2,
    build: 1,
    blend: 2,
    finish: 3,
    quit: 1,
  }
  function dose(value: string, legacy = false) {
    const [key, amount] = value.split('.')
    if (!Object.hasOwn(bottles, key) || key + '.' + Number(amount) !== value) return null
    const n = Number(amount)
    if (
      bottles[key][2]
        ? !(Number.isSafeInteger(n) && n >= 1 && n <= (legacy ? 1 : 10))
        : !(legacy ? [5, 10, 15, 20, 30, 45, 60] : measures).includes(n)
    )
      return null
    return { key, n }
  }
  function operation(cup: Cup, q: Ticket, action: string, value: string, legacy = false): Task | '' {
    const r = q.recipe
    if (action === 'quit' && !value) return 'quit'
    if (cup.phase === 'ask') {
      if (action !== 'suggest' || !q.choices.some((d) => d.id === value)) return ''
      if (value === q.id) cup.phase = fresh(r).phase
      else cup.hint = true
      return 'suggest'
    }
    if (
      action === 'wash' &&
      !value &&
      (cup.error || cup.gauge || Object.keys(cup.poured).length || cup.phase !== fresh(r).phase)
    ) {
      Object.assign(cup, fresh(r), { stain: cup.stain })
      return 'wash'
    }
    if (!legacy && action === 'lift' && !value && (cup.error ? cup.strain : cup.ice && cup.tool && !cup.power)) {
      cup.strain = false
      cup.error = ''
      cup.tool = ''
      if (cup.phase !== 'top') cup.ice = ''
      cup.power = 0
      return 'lift'
    }
    if (!legacy && action === 'wipe' && !value && cup.stain) {
      cup.stain = false
      return 'wipe'
    }
    if (cup.error) return ''
    if (!legacy && action === 'spill' && !cup.rim && !cup.tool && ['prep', 'parts', 'top'].includes(cup.phase)) {
      const shot = dose(value)
      if (!shot || shot.n !== 60 || (cup.gauge && dose(cup.gauge)?.key !== shot.key)) return ''
      cup.gauge = value
      cup.stain = true
      return 'spill'
    }
    if (!legacy && cup.gauge) {
      if (action === 'adjust') {
        const was = dose(cup.gauge)
        if (value && (value === cup.gauge || dose(value)?.key !== was?.key)) return ''
        cup.gauge = value
        return 'adjust'
      }
      if (action !== 'pour' || value !== cup.gauge) return ''
    }
    if (
      (action === 'pour' || (!legacy && action === 'gauge')) &&
      ['parts', 'top', 'prep'].includes(cup.phase) &&
      !cup.tool &&
      !cup.rim
    ) {
      const shot = dose(value, legacy)
      if (!shot) return ''
      const { key, n } = shot
      if (action === 'gauge') {
        cup.gauge = value
        return 'gauge'
      }
      if (!legacy && !cup.gauge) return ''
      const total = (cup.poured[key] || 0) + n
      if (total > (bottles[key][2] ? 10 : 200)) return ''
      cup.poured[key] = total
      cup.gauge = ''
      return 'pour'
    }
    if (action === 'ice' && !legacy && cup.phase === 'parts' && Object.keys(cup.poured).length && !cup.power) {
      const [method, ice] = value.split('.')
      if (
        !Object.hasOwn(methods, method) ||
        !['block', 'chips'].includes(ice) ||
        value !== method + '.' + ice ||
        (ice === cup.ice && method === cup.tool)
      )
        return ''
      cup.tool = method
      cup.ice = ice
      return 'ice'
    }
    if (action === 'turn' && !legacy && Object.keys(cup.poured).length && ['prep', 'parts'].includes(cup.phase)) {
      const [tool, energy] = value.split('.')
      if (!['1', '2'].includes(energy) || value !== tool + '.' + energy || (cup.tool && tool !== cup.tool))
        return ''
      if (cup.phase === 'prep' ? tool !== 'crush' : !Object.hasOwn(methods, tool)) return ''
      if ((cup.phase === 'parts' && !cup.ice) || cup.power >= target(q, cup)) return ''
      cup.tool = tool
      cup.power += Number(energy)
      if ((tool === 'blend' && cup.power === 2 && energy === '2') || cup.power > target(q, cup)) cup.dull = true
      return 'turn'
    }
    if (action === 'mix' && Object.keys(cup.poured).length && ['prep', 'parts'].includes(cup.phase)) {
      const prep = cup.phase === 'prep'
      if (value !== 'crush' && !isMethod(value)) return ''
      if (prep !== (value === 'crush')) return ''
      const mix = prep ? r.prep : r.parts
      if (!mix) return ''
      if (!legacy && (cup.tool !== value || !ready(q, cup))) return ''
      cup.error = check(cup, mix)
      if (!cup.error && !prep && value !== r.mix)
        cup.error = '手法不对。' + r.hint + ' 用' + methods[r.mix] + '。'
      if (!cup.error) {
        if (!prep && !legacy && cup.ice !== q.ice) cup.dull = true
        cup.phase = prep ? 'parts' : r.top ? 'top' : 'serve'
        cup.poured = {}
        cup.power = 0
        cup.tool = ''
      } else {
        cup.strain = (prep || value === r.mix) && Object.entries(cup.poured).every(([k, n]) => n <= mix[k])
      }
      return value
    }
    if (
      !legacy &&
      action === 'prepare' &&
      cup.rim === q.rim &&
      !cup.prepared &&
      value === (q.roof ? 'screen' : 'towel')
    ) {
      cup.prepared = true
      if (!q.roof) cup.stain = false
      cup.miss = null
      return 'prepare'
    }
    if (
      action === (legacy ? 'finish' : 'dress') &&
      ['serve', 'top'].includes(cup.phase) &&
      Object.hasOwn(garnish, value)
    ) {
      if (cup.rim === value) return ''
      const top = r.top
      if (top) cup.error = check(cup, top)
      if (cup.error && top) {
        cup.strain = Object.entries(cup.poured).every(([k, n]) => n <= top[k])
        return legacy ? 'finish' : 'dress'
      }
      if (!legacy) cup.rim = value
      cup.trim = value !== q.rim
      if (cup.trim) return 'trim'
      return legacy ? 'finish' : 'dress'
    }
    if (!legacy && action === 'finish' && cup.rim === q.rim && /^(?:[1-9]?[05]|100)$/.test(value)) {
      const pos = landing(q, cup, Number(value))
      if (Math.abs(pos - q.goal) > 5) {
        cup.miss = pos
        return 'miss'
      }
      return 'finish'
    }
    return ''
  }
  const duration = (task: Task, value: string, legacy = false) =>
    task === 'pour' ? (Number(value.split('.')[1]) > 30 ? 2 : 1) - (legacy ? 0 : 0.25) : minutes[task]
  function replay(p: Work, q: Ticket) {
    const cup = fresh(q.recipe)
    if (q.number) cup.phase = 'ask'
    let elapsed = minutes.take
    const old = p.rail === undefined ? p.steps.length : p.rail
    if (!Number.isInteger(old) || old < 0 || old > p.steps.length || old > 480) return null
    for (const [i, step] of p.steps.entries()) {
      const task = operation(cup, q, ...step, i < old)
      if (!task || task === 'quit' || (task === 'finish' && !cup.error)) return null
      elapsed += duration(task, step[1], i < old)
    }
    return { cup, elapsed }
  }
  function valid(s: State) {
    const p = s.barShift
    if (p === undefined) return true
    if (
      !isShift(p) ||
      s.mode !== 'city' ||
      busy(s) ||
      p.zone !== s.loc ||
      p.at > s.t ||
      s.t >= closeAt(p.at) ||
      services.Habits.barIssue({ ...s, t: p.at })
    )
      return false
    if (p.customer !== undefined) return validOrder(s, p)
    if (services.Metabolism.locked(s) || Object.keys(p).length !== (p.rail === undefined ? 5 : 6)) return false
    const q = ticket(s)
    if (!q || q.id !== p.id || q.number !== p.number) return false
    const result = replay(p, q)
    return !!result && p.at + result.elapsed * 60 === s.t && s.workMinutes >= result.elapsed
  }
  function act(s: State, action: string, value = '', api: Api) {
    assert(typeof value === 'string', '这张单子看不清了。')
    let p = s.barShift
    if (p?.customer) return serve(s, action, value, api)
    if (!p && action === 'soft' && !value) return order(s, soft, api)
    const q = ticket(s)
    let task: Task | '', cup: Cup | undefined
    if (action === 'take') {
      const reason = issue(s)
      assert(q && !p && !reason && !value, reason || '还有一杯没交。')
      p = s.barShift = { at: s.t, zone: s.loc, id: q.id, number: q.number, steps: [], rail: 0 }
      task = 'take'
    } else {
      assert(p && q, '还没有接单。')
      cup = replay(p, q)?.cup
      assert(cup, '这张单子看不清了。')
      task = operation(cup, q, action, value)
      assert(task, '看一下量杯和配方，手上的工序不对。')
      p.rail ??= p.steps.length
      p.steps.push([action, value])
    }
    const start = s.t
    const span = duration(task, value)
    const remaining = closeAt(p.at) - start
    s.labor = 'inside'
    api.timed(s, 'workMinutes', Math.min(span, remaining / 60), loads[task])
    delete s.labor
    const worked = (s.t - start) / 60
    const served = task === 'finish' && cup && !cup.error && worked === span
    if (s.mode !== 'city' || task === 'quit' || (!served && s.t >= closeAt(p.at))) {
      delete s.barShift
      if (s.mode === 'city')
        api.note(s, '交还围裙', task === 'quit' ? '同事接手了这杯。' : '两点打烊，杯子都收走了。')
      return
    }
    if (task === 'trim') api.note(s, '换装饰', '客人指了指单子上的' + garnish[q.rim] + '。')
    if (task === 'take')
      api.note(s, '系上围裙', q.guest[0] + '说，“' + (q.number ? q.clue : '要一杯' + q.request) + '”')
    if (!served || !cup) return
    delete s.barShift
    const label = services.Habits.bars[s.loc].split(' · ')[1] + ' · ' + q.drink.name
    const tip = cup.exact && !cup.dull && !cup.stain ? 3 : 0
    const wage = q.wage + tip
    assert(api.L.earn(s.l, prefix(s) + q.number + '/' + q.id, label, wage * 100, s.t), '这杯已经结了。')
    if (!s.workDays.includes(today(s))) s.workDays.push(today(s))
    api.settle(s)
    const reply = cup.stain
      ? '袖口上都是酒，我得去洗洗。'
      : cup.dull
        ? '这口冰水跟酒分家了。'
        : cup.exact
          ? q.guest[2]
          : '这杯比我上次喝的味道差了一点。'
    api.note(
      s,
      '出杯 · ' + q.drink.name,
      '“' + reply + '” 工钱 ¥' + q.wage + (tip ? '，小费 ¥' + tip : '') + '。'
    )
  }
  return Object.freeze({
    bottles,
    measures,
    methods,
    recipes,
    garnish,
    soft,
    beverage,
    dose,
    options,
    target,
    ready,
    landing,
    cupRecipe,
    rims,
    order,
    unit,
    quantity,
    issue,
    ticket,
    receipts,
    replay,
    act,
    valid,
  })
}
