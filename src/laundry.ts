import type { WorldState, SeedApi } from './state'
import type { FabricsApi, Wardrobe } from './fabrics'
import { Thermal } from './thermal.ts'
import { D, H, day as today, end } from './calendar.ts'
import { assertRule as check } from './rejection.ts'
type Job = 'sock' | 'iron' | 'fold'
type Steps = { zone: number; at: number; steps: [string, string][] }
type Self = Steps & { job: 'self'; key: string; drum?: number }
export type LaundryShift = Self | (Steps & { job: Job; id: string })
type State = WorldState &
  Wardrobe & {
    galleyShift?: unknown
    access?: { cleanUntil?: number }
    physio?: { wet: number }
    warming?: boolean
    laundryShift?: LaundryShift
  }
type Actions = {
  pay(s: State, label: string, fee: number): void
  counter(s: State, label: string, fee: number): void
  advance(s: State, minutes: number): void
  note(s: State, title: string, text: string): void
  timed(s: State, key: string, span: number, load: number[]): void
  L: { earn(l: State['l'], id: string, name: string, wage: number, t: number): boolean }
  settle(s: State): void
}
type Dependencies = {
  stream: SeedApi['stream']
  W: {
    forecast(s: State): { washClosed: boolean }
    weather(s: State): { temp: number; precip: unknown }
    tired(s: State): boolean
    washTime(s: State): number
  }
  Fabrics: Pick<FabricsApi, 'coat' | 'bed' | 'catalog'>
  Dispatch: {
    benefit(s: State, key: string): [string, number, number]
    dirty(s: State): boolean
    launder(s: State): void
  }
  Commute: {
    valid(s: State): boolean
    quick(s: State): { label: string; detail: string; reason: string; fee: number; min: number }
    stamp(s: State, api: Actions): void
  }
  Moisture: { dryName(wet: number): string }
  Metabolism: { locked(s: State): boolean; stop(s: State): string }
  Workload: { permitted(s: State, job: string): string }
}
type Draw = ReturnType<SeedApi['stream']>
type Service = {
  key: string
  name: string
  condition: string
  label: string
  fee: number
  min: number
  queue?: number
  wash?: string
  dry?: string
  balance?: boolean
  reason?: string
}
type Sleeve = {
  side: string
  marks: number[]
  width: number
  blocked: number
  tags: string[]
  number: string
  wiped: number[]
  hooks?: string
}
type Equipment = {
  tags: string[]
  number: string
  temp: number
  kg: number
  cold: boolean
  spin: { heavy: number; limit: number; knock: boolean; speed?: number }
  wet: number[]
  lint: string
  bursts: number
  grit: { tool: number; left: number; dir: string }[]
  heat?: number
  soap?: number
  warning?: string
}
export type LaundryMachine = Service & {
  stage: string
  elapsed: number
  paid: boolean
  manual: boolean
  sleeve?: Sleeve
} & (Equipment | { tags?: never })
type Drum = LaundryMachine & Equipment
type Ticket = NonNullable<ReturnType<LaundryApi['ticket']>>
type Task<J extends Job> = Extract<Ticket, { job: J }>
type Progress = { elapsed: number; done: boolean; error: string; rework: boolean }
type Socks = Progress & { top: number[]; bottom: number[]; clips: [number, number][] }
type Iron = Progress & { runs: number[][] }
type Fold = Progress & { folds: string[] }
type Work = Socks | Iron | Fold
const shops: Record<number, { name: string; keeper: string; start: number; finish: number }> = {
  2: { name: '万家洗护', keeper: '小宁', start: 7, finish: 19 },
  4: { name: '东站洗衣', keeper: '梁师傅', start: 6, finish: 21 },
}
const jobs: Job[] = ['sock', 'iron', 'fold']
const isJob = (job: string | undefined): job is Job => jobs.some((k) => k === job)
const labels = { sock: '牵绳配袜', iron: '绕扣熨平', fold: '叠被对花' }
const patterns = ['樱桃', '银杏', '月牙', '爱心', '闪电', '小鱼', '雪花', '荷包蛋']
const motifs = ['蓝鲸', '小橘', '汽水', '夜车', '海鸥', '热汤']
const stories = {
  sock: [
    [
      '澡堂跑腿',
      '澡堂的防滑袜',
      '“多一只就坏了，说明还落了位客人在池子里。”',
      '他隔着玻璃数了两遍，放心地把拖鞋也提走了。',
      '塑料手牌',
      '一面是 06，另一面是 90。澡堂来取时，带来了两把柜门钥匙。',
    ],
    [
      '桥下舞队',
      '河堤晨练袜',
      '“上回大伙穿岔了。拍子倒是齐，脚看着各跳各的。”',
      '阿姨把袜子一双双铺开。左、右、左、停。',
      '录音带',
      '标签上写着「再来一遍」。放进去，前面有五分钟都是教人往后退。',
    ],
    [
      '客栈老板',
      '阁楼的地板袜',
      '“客人总说丢了一只。往床底下一看，够开第二家店。”',
      '他拿手往袋里一摸，“床底下还真有个冬天。”',
      '纸拖鞋',
      '鞋底写着一串数字。客栈老板抄了回去，阁楼终于能上网了。',
    ],
    [
      '站台领班',
      '夜车乘务袜',
      '“按双夹好。车开起来以后，要扶着床沿换。”',
      '他挑了最厚的一双，压在值班表最后一个名字上。',
      '卧铺牌',
      '上铺。背后画了一段梯子，最底下的小人正叉着腰往上看。',
    ],
    [
      '背双肩包的人',
      '环城跑步袜',
      '“运动软件说我今天走了四万步。手机落滚筒边上了。”',
      '他把手机塞进袜筒，走了两步。今天终于记对了。',
      '计步器',
      '电池早没电了。他说带着挺好，走累了就看一眼，反正还没出发。',
    ],
    [
      '提网兜的奶奶',
      '返乡的厚袜',
      '“一双一夹，别套起来，孩子们还要分呢。”',
      '她看着小小的一排，“一年没见，脚不知又大了多少。”',
      '软尺',
      '从二十厘米起，每一厘米一个小名。她拿回去的时候添了只猫。',
    ],
  ],
  iron: [
    [
      '引水员',
      '航道方巾',
      '“扣眼都绣了线，熨斗得绕着走。明早要别在衣领上。”',
      '他把方巾摊在柜台上，“这条水路，我跑了三十一年。”',
      '铜哨子',
      '吹嘴让布条堵着。引水员说他儿子夜里偷吹，把对岸的船叫醒过一回。',
    ],
    [
      '修钟的老人',
      '包钟的格布',
      '“熨斗得走直线。别学我柜台上那根秒针，老往回跳。”',
      '他收走格布，又走回来把墙上那只钟拨快了一分钟。',
      '小发条',
      '他用两根手指拧了一下。柜台上那只铁皮青蛙，从昨天一直跳到了今天。',
    ],
    [
      '早市花商',
      '冬青桌布',
      '“这些扣子是我娘钉的。她嫌风大，挂着铅坠才不掀桌。”',
      '花商隔着格子把花摆了一排，最后一格落了片叶子。',
      '绿信封',
      '信封里夹着对折的枯叶。花商叫人拿着它和窗外比，“那棵，去年还在。”',
    ],
    [
      '售票阿姨',
      '换班衬衫',
      '“一直熨到终点，中途停太久就晚点喽。”',
      '她在玻璃前扣好翻领，“今天这趟，正点。”',
      '半张车票',
      '乘车日期是十年前的今天。她把另一半从帽子里拿出来，拼成一趟回家的车。',
    ],
    [
      '宿舍长',
      '合唱队衬衫',
      '“每人就分到一件，扣花别压坏，轮到独唱才翻出来。”',
      '他把小花别在左胸袋，抬头朝衣架上清了清嗓子。',
      '一粒喉糖',
      '裹了三层纸。来认领的人排成两行，说要先把口型对好。',
    ],
    [
      '背画板的人',
      '写生画布',
      '“绕开钉扣。上面画的是人来人往，干了褶子就散不开了。”',
      '画布展开，一条空长街。“人呢？”“赶上车啦。”',
      '蓝蜡笔',
      '削得只剩一小截。他把这一小截用来涂了画里最后一扇亮着的窗。',
    ],
  ],
  fold: [
    [
      '末班船水手',
      '蓝鲸的冬被',
      '“从这面看是头，转过去是尾巴。船舱里只有两格宽。”',
      '水手往怀里一搂，蓝鲸的尾巴果然从胳膊底下露了出来。',
      '玻璃弹珠',
      '弹珠里封了一小片蓝。他说这是鲸鱼的眼睛，掉了好几年，终于在排水口见到了。',
    ],
    [
      '巷口裁缝',
      '猫窝小被',
      '“猫爱把它摊开，我爱把它叠好。我们俩都有事做。”',
      '还没出门，提袋里就伸出一只爪子去勾被角。',
      '黄线团',
      '柜台下滚进一团毛线，柜台上伸出一只爪。已由失主本人领回。',
    ],
    [
      '冰柜修理工',
      '汽水广告被',
      '“以前买一箱送一床，现在汽水厂都成停车场了。”',
      '他抹平被角，瓶身上压出一排小气泡。',
      '铁瓶盖',
      '盖底盖着「再来一瓶」。他问了两个老同事，凑出半瓶没喝完的故事。',
    ],
    [
      '检车员',
      '绿皮车卧具',
      '“车头朝左，车窗在上。放回行李架，一眼就认得出来。”',
      '他数了数小窗，“一列车，正好装进一个纸袋。”',
      '钳过的票根',
      '缺口像月牙。检车员试了试自己那把钳子，严丝合缝。',
    ],
    [
      '旅馆前台',
      '候鸟毯',
      '“有人住了一冬，连行李都走了，毯子还在等换季。”',
      '她朝窗外看了一眼，“飞回来以前，先替她收着。”',
      '一根白羽毛',
      '前台把它夹在登记本里。等下一页的客人写完名字，羽毛上就多了一点墨水。',
    ],
    [
      '站外面摊',
      '面摊门帘',
      '“两面都印了碗。收摊叠好，明天一抖就能开张。”',
      '他把门帘往臂弯一搭，碗里冒出来的热气还在。',
      '一双短筷',
      '小孩落在面摊的。第二天有人来认领，筷子比身高线上那一截还长。',
    ],
  ],
}
const edges = { l: '左', r: '右', u: '上', d: '下' }
const cells = Array.from({ length: 16 }, (_, i) => i)
const x = (i: number) => i % 4
const y = (i: number) => Math.floor(i / 4)
const distance = (a: number, b: number) => Math.abs(x(a) - x(b)) + Math.abs(y(a) - y(b))
function shuffle<T>(a: T[], draw: Draw) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = draw(i + 1)
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
function route(draw: Draw, length: number, path: number[]): number[] | null {
  if (path.length === length) return path
  const next = cells.filter((i) => distance(i, path[path.length - 1]) === 1 && !path.includes(i))
  for (const i of shuffle(next, draw)) {
    const trail = route(draw, length, path.concat(i))
    if (trail) return trail
  }
  return null
}
function quilt(folds: string[]) {
  const layers = cells.map((i) => [i])
  const edge: Record<string, number> = { l: 0, r: 3, u: 0, d: 3 }
  for (const key of folds) {
    const horizontal = key === 'l' || key === 'r'
    const side = horizontal ? x : y
    const increment = key === 'l' || key === 'u' ? 1 : -1
    for (const i of cells) {
      if (side(i) !== edge[key]) continue
      const strip = layers[i].reverse().map((n) => n ^ (horizontal ? 16 : 32))
      layers[i + increment * (horizontal ? 1 : 4)].push(...strip)
      layers[i] = []
    }
    edge[key] += increment
  }
  return { layers, across: edge.r - edge.l > 1, down: edge.d - edge.u > 1 }
}
const surface = (cloth: ReturnType<typeof quilt>) =>
  cloth.layers.filter((stack) => stack.length).map((stack) => stack[stack.length - 1])
function artwork(draw: Draw) {
  const steps = [draw(2) ? 'l' : 'r', draw(2) ? 'r' : 'l', draw(2) ? 'u' : 'd', draw(2) ? 'd' : 'u']
  return surface(quilt(shuffle(steps, draw)))
}
const id = (s: State, job: string) => 'laundry/' + s.loc + '/' + today(s) + '/' + job
const paid = (s: State, job: string) => s.l.entries.find((r) => r.kind === 'wage' && r.id === id(s, job))
function pulls(top: number[], bottom: number[]) {
  if (top.length < 2) return 0
  let best = Infinity
  for (const [i, pattern] of top.entries()) {
    const shift = (bottom.indexOf(pattern) + top.length - i) % top.length
    const cost = Math.min(shift, top.length - shift)
    if (cost >= best) continue
    const rotated = bottom.slice(shift).concat(bottom.slice(0, shift))
    const left = (items: number[]) => items.filter((_, j) => j !== i)
    best = Math.min(best, cost + pulls(left(top), left(rotated)))
  }
  return best
}
export function createLaundry(deps: Dependencies) {
  function ticket(s: State, job?: string) {
    if (!shops[s.loc] || !isJob(job)) return null
    const day = today(s)
    const draw = deps.stream(s.seed, 'laundry.ticket', s.loc, day, job)
    const number = (s.loc === 4 ? 3 : 0) + ((deps.stream(s.seed, 'laundry.guest', s.loc, job)(3) + day - 1) % 3)
    const [guest, name, request, reply, lost, tale] = stories[job][number]
    const q = { job, number, guest, name, request, reply, lost, tale, id: id(s, job) }
    if (job === 'sock') {
      const n = 4 + draw(2)
      const top = shuffle(
        patterns.map((_, i) => i),
        draw
      ).slice(0, n)
      const bottom = shuffle([...top], draw)
      if (top.every((v, i) => v === bottom[i])) bottom.unshift(...bottom.splice(-1))
      const pair = { ...q, job: 'sock' as const, top, bottom, swap: draw(3) ? [] : [top[0], top[top.length - 1]] }
      const turns = pulls(
        top.map((v) => partner(pair, v)),
        bottom
      )
      return { ...pair, min: 9 + 2 * n + turns, wage: 4 + n }
    }
    if (job === 'iron') {
      const path = route(draw, 10 + draw(5), [draw(16)])
      if (!path) return null
      return {
        ...q,
        job: 'iron' as const,
        origin: path[0],
        end: path[path.length - 1],
        studs: cells.filter((i) => !path.includes(i)),
        min: 8 + path.length,
        wage: 10,
      }
    }
    return { ...q, job: 'fold' as const, print: artwork(draw), min: 17, wage: 9 }
  }
  const closing = (s: State) =>
    shops[s.loc] ? Math.min(end, s.t - (s.t % D) + shops[s.loc].finish * H) : end - 1
  const busy = (s: State) =>
    s.job ||
    s.loaded ||
    s.bench ||
    s.shift ||
    s.journey ||
    s.cooking ||
    s.vendor?.shift ||
    s.barShift ||
    s.galleyShift ||
    s.workshopShift
  const personal = (key?: string) => key !== 'uniform' && key !== 'cuff'
  function gate(s: State) {
    const shop = shops[s.loc]
    if (s.mode !== 'city') return '还不能送洗。'
    if (!shop) return ''
    if (s.loc === 4 && deps.W.forecast(s).washClosed) return '水管抢修，今日停业。'
    if (s.t % D < shop.start * H || s.t >= closing(s)) return '灯灭了，玻璃门上挂着歇业牌。'
    return ''
  }
  function issue(s: State, q: Ticket | null) {
    return (
      gate(s) ||
      (busy(s) || s.laundryShift ? '先交了手里的单子。' : '') ||
      (deps.Metabolism.locked(s) ? deps.Metabolism.stop(s) : '') ||
      (deps.W.tired(s) ? '手一松，衣架差点掉下去。先去歇会儿。' : '') ||
      deps.Workload.permitted(s, 'local') ||
      (!q || paid(s, q.job) ? '这件已经交回去了。' : s.t + q.min * 60 > closing(s) ? '赶不及打烊前交件了。' : '')
    )
  }
  const programs: Record<string, string> = {
    plain: '工装洗',
    heavy: '厚布强洗',
    fine: '柔洗',
    low: '低温滚干',
    flat: '托网平晾',
  }
  const length = (s: State) => String(64 + 2 * deps.stream(s.seed, 'laundry.length', deps.Fabrics.coat(s).id)(6))
  function dark(s: State, key: string) {
    const draw = deps.stream(s.seed, 'laundry.lining', s.loc, today(s), key)
    return shuffle([0, 1, 2, 3], draw)
      .slice(0, 2)
      .sort((a, b) => a - b)
      .join('')
  }
  const tools = [
    ['纸屑', '胶辊'],
    ['盐霜', '清水'],
    ['油泥', '皂刷'],
  ]
  function cuff(s: State): Sleeve {
    const draw = deps.stream(s.seed, 'laundry.cuff', s.loc, today(s), deps.Fabrics.coat(s).id)
    const side = draw(2) ? 'l' : 'r'
    const marks = shuffle([0, 1, 2, 3, 4, 5], draw).slice(0, tools.length)
    const width = 2 + draw(2)
    const blocked = draw(5)
    const tags = shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8, 9], draw)
      .slice(0, 3)
      .map((i) => String(10 + i))
    const number = tags[draw(tags.length)]
    return { side, marks, width, blocked, tags, number, wiped: [] }
  }
  function balance(s: State, key: string, slots: number[] = []) {
    const draw = deps.stream(s.seed, 'laundry.balance', s.loc, today(s), key)
    const fixed = draw(6)
    const weight = 1 + draw(2)
    const load = [0, 0, 0, 0, 0, 0]
    load[fixed] = weight
    for (const i of slots) load[i] = 1
    const dx = load[1] + load[2] - load[4] - load[5]
    const dy = load[2] + load[4] - load[1] - load[5] + (load[3] - load[0]) * 2
    const fits = [
      (weight === 1 ? [2, 4] : [2, 3, 4])
        .map((n) => (n + fixed) % 6)
        .sort()
        .join(''),
    ]
    return { fixed, weight, dx, dy, fits, count: weight + 1 }
  }
  function services(s: State, continuing = false): Service[] {
    const [label, fee, min] = deps.Dispatch.benefit(s, 'wash')
    const offer = {
      key: 'uniform',
      name: '劳务外套',
      condition: deps.Dispatch.dirty(s) ? '袖口起垢' : '还算整洁',
      label,
      fee,
      min,
      queue: 0,
      wash: 'plain',
      dry: 'low',
    }
    const uniform = (s.access?.cleanUntil ?? 0) > s.t ? [] : [offer]
    if (s.loc === 11) {
      const q = deps.Commute.quick(s)
      return [{ ...q, key: 'cuff', name: '袖口快洗', condition: q.detail }, ...uniform]
    }
    if (!shops[s.loc]) return uniform
    const coat = deps.Fabrics.coat(s)
    const queue = Math.max(0, deps.W.washTime(s) - (s.loc === 2 ? 100 : 60))
    const list: Service[] = []
    const hasCar = !s.parking?.hold && s.garage?.type !== 'none'
    if (hasCar) {
      if (s.odor)
        list.push({
          key: 'van',
          name: '车厢垫布',
          label: '车厢清洗',
          condition: s.odor === 1 ? '沾了冰水' : '有鱼腥味',
          fee: s.loc === 2 ? 48 : 60,
          min: deps.W.washTime(s),
          queue,
          wash: 'heavy',
          dry: 'low',
          balance: true,
        })
      if (s.bed && s.bed !== 'removed' && s.cabin && (s.cabin.bedding >= 1 || continuing))
        list.push({
          key: 'bed',
          name: deps.Fabrics.bed(s).name,
          label: '寝具送烘',
          condition: deps.Moisture.dryName(s.cabin.bedding),
          fee: 22,
          min: 35,
          queue: 0,
          dry: 'low',
          balance: true,
        })
      const curtain = Thermal.info(s)
      if (curtain.damp)
        list.push({
          key: 'curtain',
          name: '保温帘',
          label: '帘布烘干',
          condition: curtain.label,
          fee: 18,
          min: 20,
          queue: 0,
          dry: 'low',
          balance: true,
        })
    }
    function clothes(key: string, name: string, wet: number, fabric: string) {
      const thick = ['down', 'quilted', 'wool'].includes(fabric)
      const flat = ['wool', 'shell'].includes(fabric)
      list.push({
        key,
        name,
        label: shops[s.loc].name + ' · ' + name,
        condition: deps.Moisture.dryName(wet),
        fee: thick ? 18 : 11,
        min: (thick ? 37 : 24) + queue,
        queue,
        wash: 'fine',
        dry: flat ? 'flat' : 'low',
      })
    }
    clothes('worn', coat.id === 'none' ? '身上的衬衫' : coat.name, s.physio?.wet || 0, coat.id)
    if (hasCar)
      for (const [key, wet] of Object.entries(s.rack || {}))
        clothes(key, '衣架 · ' + deps.Fabrics.catalog[key][0], wet, key)
    return list.concat(uniform)
  }
  function prewash(s: State, key: string, picks: number[]) {
    const draw = deps.stream(s.seed, 'laundry.soap', s.loc, today(s), key)
    const reach = (at: number) => cells.filter((i) => distance(at, i) <= 1)
    const marks = [
      ...new Set(
        shuffle([...cells], draw)
          .slice(0, 3)
          .flatMap(reach)
      ),
    ]
    const spray = [...new Set(picks.flatMap(reach))]
    const left = marks.filter((i) => !spray.includes(i))
    return { marks, spray, left }
  }
  function serviceIssue(s: State, item?: Service) {
    return (
      gate(s) ||
      (busy(personal(item?.key) ? { ...s, job: null } : s) || s.laundryShift ? '手里的活还没交。' : '') ||
      (!item
        ? '再看看手上的衣物。'
        : item.reason ||
          (s.t + item.min * 60 > closing(s) ? '末班机已经开了，今天来不及取。' : '') ||
          (s.l.cash < 100 * item.fee &&
          (item.wash !== 'fine' || s.l.cash < 100 * (item.fee - 4) || s.t + (item.min + 4) * 60 > closing(s))
            ? '余额不够开这台机。'
            : ''))
    )
  }
  function equip(s: State, m: LaundryMachine) {
    if (m.sleeve) return
    const draw = deps.stream(s.seed, 'laundry.drum', s.loc, today(s), m.key)
    const heavy = m.key === 'van'
    const thick = m.key === 'bed' || heavy || (m.wash === 'fine' && m.fee >= 14)
    const weather = deps.W.weather(s)
    const moisture = thick || weather.precip ? 3 : 2
    const shift = draw(2 * moisture + 1) - moisture
    const labels = shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8, 9], draw)
      .slice(0, 3)
      .map((i) => String(21 + i))
    const tags = labels
    const number = labels[draw(3)]
    const temp = heavy ? 40 : m.wash === 'plain' ? 35 : m.dry === 'flat' ? 25 : 30
    const kg = (heavy ? 5 : m.wash === 'plain' || thick ? 3 : 2) + draw(2)
    const cold = weather.temp < 0
    const spin = { heavy: draw(6), limit: heavy ? 1000 : m.dry === 'flat' ? 600 : 800, knock: false }
    const wet = [2 * moisture + shift, 2 * moisture - shift]
    const lint = thick ? (draw(2) ? 'l' : 'r') : ''
    const bursts = 0
    const grit = shuffle([0, 1, 2], draw).map((tool) => ({
      tool,
      left: tool === 2 ? (s.odor === 2 ? 3 : 2) : 1,
      dir: draw(2) ? 'l' : 'r',
    }))
    Object.assign(m, { tags, number, temp, kg, cold, spin, wet, lint, bursts, grit } satisfies Equipment)
  }
  const dose = (m: Drum, t: number) =>
    5 * Math.max(1, m.kg + Number(m.cold) - Number(m.manual) + (m.temp - t) / 5)
  const drying = ([a, b]: number[]) => Math.max(Math.ceil((a + b) / 4), Math.ceil(Math.max(a, b) / 3))
  function drum(m: Drum, b: string) {
    m.warning = ''
    if (m.stage === 'rub' && /^[0-2][0-2][lr]{1,3}$/.test(b)) {
      const r = m.grit[+b[1]]
      if (+b[0] !== r.tool || (r.tool && m.grit.some((k) => !k.tool && k.left))) return 0
      for (const d of b.slice(2)) {
        if (!r.left || r.dir !== d) return 0
        r.left--
        r.dir = d === 'l' ? 'r' : 'l'
      }
      if (!m.grit.some((k) => k.left)) m.stage = 'load'
      return b.length - 2
    }
    if (m.stage === 'wash') {
      const match = /^(fine|plain|heavy)\.(20|25|30|35|40|45)\.(5|[1-4][05])$/.exec(b)
      if (!match || match[1] !== m.wash || Math.abs(+match[2] - m.temp) > 5) return 0
      const expected = dose(m, +match[2])
      const extra = +match[3] - expected
      m.heat = +match[2]
      m.soap = +match[3]
      if (extra) {
        m.min += 3
        m.warning =
          extra > 0
            ? '沫子顶到玻璃了！退水，重配这锅。多用 3 分钟。'
            : '水面只有浮灰。洗剂不够，重配这锅。多用 3 分钟。'
        return 3
      }
      m.stage = 'spin'
      return Math.floor((m.min - m.elapsed - 4) * 0.56)
    }
    if (m.stage === 'spin' && /^[0-5]\.(600|800|1000)$/.test(b)) {
      const speed = +b.slice(2)
      const spin = m.spin
      if (speed > spin.limit) return 0
      spin.speed = speed
      if (+b[0] !== (spin.heavy + 3) % 6) {
        spin.heavy = (spin.heavy + (+b[0] === spin.heavy ? 3 : 1)) % 6
        spin.knock = true
        m.min++
        m.warning = '咚！布团又滑了。对着新的重边，往正对面压。多用 1 分钟。'
        return 1
      }
      if (speed < spin.limit) {
        m.wet = m.wet.map((v) => v + 2)
        m.min += 2
        m.warning = '转速低，摊开还在滴水。烘干多用 2 分钟。'
      }
      m.stage = 'dry'
      return 2
    }
    if (m.stage === 'lint' && b === m.lint) {
      m.stage = 'dry'
      m.lint = ''
      return 1
    }
    if (m.stage === 'dry' && /^(flat|low)\.[lmr]$/.test(b) && b.split('.')[0] === m.dry) {
      const prior = drying(m.wet)
      const air = b.endsWith('l') ? 1 : b.endsWith('r') ? -1 : 0
      m.wet = m.wet.map((v, i) => Math.max(0, v - 2 + (i ? air : -air)))
      m.bursts++
      const left = drying(m.wet)
      if (!left) m.stage = 'collect'
      else if (m.lint) m.stage = 'lint'
      if (left === prior) {
        m.min += 2
        m.warning = '干的这头发烫，温控跳了。散热多用 2 分钟。'
        return 2
      }
      return Math.floor((m.min - m.elapsed - 2 - Number(!!m.lint)) / prior)
    }
    if (m.stage === 'collect' && b === m.number) return 2
    return 0
  }
  function machine(s: State, order: Self): LaundryMachine | null {
    const first = { ...s, t: order.at }
    const item = services(first, true).find((r) => r.key === order.key)
    if (!item || item.reason || gate(first) || order.at + item.min * 60 > closing(first)) return null
    const machine: LaundryMachine = { ...item, stage: 'bag', elapsed: 1, paid: false, manual: false }
    if (item.key === 'cuff') {
      machine.stage = 'probe'
      machine.sleeve = cuff(first)
    }
    const start = order.drum === undefined ? order.steps.length : order.drum
    if (!Number.isSafeInteger(start) || start < 0 || start > order.steps.length) return null
    for (const [i, step] of order.steps.entries()) {
      if (i === start) equip(first, machine)
      if (!Array.isArray(step) || step.length !== 2 || !step.every((v) => typeof v === 'string')) return null
      const [a, b] = step
      if (a !== machine.stage || a === 'collect' || a === 'stamp') return null
      const span = process(first, machine, b)
      if (!span) return null
      if (
        a === 'coin' &&
        machine.fee &&
        !s.l.entries.some(
          (r) =>
            r.kind === 'cash' &&
            r.at === order.at + machine.elapsed * 60 &&
            r.label === item.label &&
            r.amount === -100 * machine.fee
        )
      )
        return null
      machine.elapsed += span
    }
    if (start === order.steps.length) equip(first, machine)
    return machine
  }
  function cleanCuff(m: LaundryMachine, value: string, sleeve: Sleeve) {
    if (m.stage === 'probe' && value === sleeve.side) {
      m.stage = 'coin'
      return 1
    }
    if (m.stage === 'coin' && !value) {
      m.paid = true
      m.stage = 'scrub'
      return 1
    }
    if (m.stage === 'scrub' && /^[0-2][0-5]$/.test(value)) {
      const tool = +value[0]
      if (sleeve.marks[tool] !== +value[1] || sleeve.wiped.includes(tool) || (tool && !sleeve.wiped.length))
        return 0
      sleeve.wiped.push(tool)
      if (sleeve.wiped.length === tools.length) m.stage = 'hang'
      return 1
    }
    if (
      m.stage === 'hang' &&
      /^[0-4]{2}$/.test(value) &&
      +value[1] - +value[0] === sleeve.width &&
      !value.includes(String(sleeve.blocked))
    ) {
      sleeve.hooks = value
      m.stage = 'stamp'
      return 3
    }
    if (m.stage === 'stamp' && value === sleeve.number) return 1
    return 0
  }
  function process(s: State, m: LaundryMachine, b: string) {
    if (m.sleeve) return cleanCuff(m, b, m.sleeve)
    if (m.stage === 'bag' && b === dark(s, m.key)) {
      m.stage = m.tags && m.key === 'van' ? 'rub' : 'load'
      return 2
    }
    if (m.stage === 'load') {
      if (m.key === 'uniform') {
        if (b !== length(s)) return 0
      } else if (m.balance) {
        if (!balance(s, m.key).fits.includes(b)) return 0
      } else if (b) {
        if (m.wash !== 'fine' || !/^[0-9a-f]{1,3}$/.test(b)) return 0
        const picks = [...b].map((v) => parseInt(v, 16))
        if (new Set(picks).size !== picks.length || prewash(s, m.key, picks).left.length) return 0
        m.fee -= 4
        m.min += 4
        m.manual = true
      }
      m.stage = 'coin'
      return m.manual ? 6 : 2
    }
    if (m.stage === 'coin' && !b) {
      m.stage = m.wash ? 'wash' : 'dry'
      m.paid = true
      return 1 + (m.queue ?? 0)
    }
    if (m.tags) return drum(m, b)
    if (m.stage === 'wash' && b === m.wash) {
      m.stage = 'dry'
      return Math.floor((m.min - m.elapsed - 2) * 0.56)
    }
    if (m.stage === 'dry' && b === m.dry) {
      m.stage = 'collect'
      return m.min - m.elapsed - 2
    }
    if (m.stage === 'collect' && !b) return 2
    return 0
  }
  function jammed(m: LaundryMachine) {
    if (m.stage === 'probe') return '这边摸着干净。翻一下另一只袖子。'
    if (m.stage === 'scrub')
      return !m.sleeve?.wiped.length ? '先用胶辊粘走纸屑。沾了水，纸可就烂了。' : '污印还在，换件工具试试。'
    if (m.stage === 'hang') return '袖口没抻开。避开占位的袜子，照尺上宽度挂。'
    if (m.stage === 'stamp') return '号码不符。这张是别人的。'
    if (m.stage === 'rub')
      return m.tags && m.grit.some((r) => !r.tool && r.left)
        ? '先拿胶辊干粘，跟着箭头走。'
        : '盐霜要清水，油泥用皂刷。逆着纹路搓不动。'
    if (m.stage === 'wash') return '温控和程序锁上了。看洗护签，再拧水温和程序盘。'
    if (m.stage === 'spin') return '转速过高。看衣物的限速。'
    if (m.stage === 'lint') return '挂钩卡着。往红把手那头拉出毛絮网。'
    if (m.stage === 'collect') return '拿错了。看看手里那联的号码。'
    if (m.stage === 'bag') return '深浅护布混在一起了。'
    if (m.stage === 'load') {
      if (m.key === 'uniform') return '衣长对不上，换个夹子的位置。'
      return m.balance ? '筒偏着，卡不进锁扣。把湿布挪到轻的一边。' : '喷头没罩住所有污点。'
    }
    return '机器没转。再看看洗护签。'
  }
  function use(s: State, action: string, value: string, api: Actions) {
    let span, m
    if (action === 'use') {
      const q = services(s).find((r) => r.key === value)
      const why = serviceIssue(s, q)
      check(q && !why, why)
      s.laundryShift = { at: s.t, zone: s.loc, job: 'self', key: q.key, steps: [], drum: 0 }
      span = 1
    } else {
      const loaded = restore(s)
      check(loaded && loaded.kind === 'self', '取件条不在这里。')
      const { order } = loaded
      m = loaded.machine
      if (action === 'quit' && !value) span = 1
      else {
        order.drum ??= order.steps.length
        check(m.stage === action, '先看看机门上的指示灯。')
        span = process({ ...s, t: order.at }, m, value)
        check(span, jammed(m))
        check(
          order.at + m.min * 60 <= closing(s),
          action === 'load' ? '预洗台来不及了，直接入筒吧。' : '快打烊了。这个调法还得加工时，再看看表盘。'
        )
        check(
          order.steps.length < 890 || !['wash', 'spin'].includes(action) || m.stage !== action,
          '电机过热。校准后才能再启动。'
        )
        if (action === 'load' && m.wash === 'fine' && !m.manual)
          check(s.l.cash >= m.fee * 100, '直接装筒的钱不够，可以在预洗台自己喷净。')
        if (action === 'coin') {
          if (m.key === 'bed' || m.key === 'curtain') api.pay(s, m.label, m.fee)
          else api.counter(s, m.label, m.fee)
        }
        order.steps.push([action, value])
      }
    }
    if (m?.paid && action !== 'quit') s.warming = true
    api.advance(s, span)
    delete s.warming
    if (m?.key === 'uniform' && m.paid && (s.mode !== 'city' || action === 'quit' || action === 'collect'))
      delete s.items.towel
    if (s.mode !== 'city' || action === 'quit') {
      delete s.laundryShift
      if (s.mode === 'city' && m)
        api.note(
          s,
          '放回洗衣筐',
          (m.paid ? (m.fee ? '投进去的钱没退回来。' : '洗衣券已经吞进去了。') : '衣物收回来了，还没投币。') +
            (m.sleeve ? '袖口没贴票。' : '')
        )
      return
    }
    if (action === 'use' && value === 'cuff') return api.note(s, '领袖夹', '水槽边贴着纸条。仅限袖口，请勿探头。')
    if (action === 'stamp') {
      delete s.laundryShift
      return deps.Commute.stamp(s, api)
    }
    if (action === 'use') api.note(s, '领洗衣筐', '拣了个篮底没裂的。柜台递过来四块护布。')
    if (action !== 'collect' || !m) return
    delete s.laundryShift
    if (m.key === 'uniform') deps.Dispatch.launder(s)
    else if (m.key === 'van') s.odor = 0
    else if (m.key === 'bed' && s.cabin) s.cabin.bedding = 0
    else if (m.key === 'curtain') s.curtain = { hung: Thermal.info(s).hung, damp: 0 }
    else if (m.key === 'worn') {
      if (s.physio) s.physio.wet = 0
    } else if (s.rack) s.rack[m.key] = 0
    const notes: Record<string, string> = {
      uniform: '换衣间一共三只衣架，另外两只都空着。',
      van: '车里只剩洗衣粉的味道。',
      bed: '抱出来的一团还蓄着热。',
      curtain: '帘子轻了一截，摸不到水痕了。',
    }
    const text = notes[m.key] || '纸袋上粘了一朵小小的线花。'
    api.note(s, '洗衣小票', m.name + ' · ' + programs[m.dry ?? ''] + '，实付 ¥' + m.fee + '。' + text)
  }
  function fresh(q: Ticket): Work {
    const state = { done: false, error: '', rework: false, elapsed: 5 }
    if (q.job === 'sock') return { ...state, top: [...q.top], bottom: [...q.bottom], clips: [] }
    if (q.job === 'iron') return { ...state, runs: [[q.origin]] }
    return { ...state, folds: [] }
  }
  const partner = (q: { swap: number[] }, v: number) =>
    q.swap.includes(v) ? (q.swap.find((n) => n !== v) ?? v) : v
  function mistake(p: Work, error: string) {
    p.error = error
    p.rework = true
    return 1
  }
  function socks(p: Socks, q: Task<'sock'>, action: string, v: string) {
    if (action === 'turn' && /^[lr][2-4]?$/.test(v)) {
      const count = +(v[1] || 1)
      if (count >= p.bottom.length) return 0
      if (v[0] === 'l') p.bottom.push(...p.bottom.splice(0, count))
      else p.bottom.unshift(...p.bottom.splice(-count))
      return count
    }
    if (action !== 'clip' || !/^[0-4]$/.test(v) || +v >= p.top.length) return 0
    const want = partner(q, p.top[+v])
    if (want !== p.bottom[+v])
      return mistake(p, patterns[p.top[+v]] + '袜底的纸签上写着“配' + patterns[want] + '”。夹子松开了。')
    p.clips.push([p.top.splice(+v, 1)[0], p.bottom.splice(+v, 1)[0]])
    p.done = !p.top.length
    return 2
  }
  function iron(p: Iron, q: Task<'iron'>, action: string, v: string) {
    if (action === 'undo' && !v && p.runs.length > 1) {
      p.runs.pop()
      return 1
    }
    if (action !== 'press' || !/^(?:[0-9]|1[0-5])$/.test(v)) return 0
    const path = p.runs.flat()
    const from = path[path.length - 1]
    const to = +v
    if (from === to) return 0
    if (x(from) !== x(to) && y(from) !== y(to)) return mistake(p, '斜着推，布角跟着卷起来了。沿直线走。')
    const step = (to - from) / distance(from, to)
    const run = []
    for (let i = from + step; ; i += step) {
      if (q.studs.includes(i)) return mistake(p, '碰到绣扣了。这一趟得绕开它。')
      if (path.includes(i)) return mistake(p, '这块刚过热汽，再压要留印。熨斗退回原位。')
      if (i === q.end && path.length + run.length + q.studs.length < 15)
        return mistake(p, '尾签还不能压，布上还有别的褶子。')
      run.push(i)
      if (i === to) break
    }
    p.runs.push(run)
    p.done = to === q.end
    if (
      !p.done &&
      !cells.some(
        (n) =>
          distance(to, n) === 1 &&
          !q.studs.includes(n) &&
          !p.runs.flat().includes(n) &&
          (n !== q.end || p.runs.flat().length + q.studs.length === 15)
      )
    ) {
      p.error = '熨斗堵在这里了。喷点水，退回上一趟。'
    }
    return run.length
  }
  function fold(p: Fold, q: Task<'fold'>, action: string, v: string) {
    if (action === 'undo' && !v && p.folds.length) {
      p.folds.pop()
      return 1
    }
    if (action !== 'fold' || !Object.hasOwn(edges, v)) return 0
    const cloth = quilt(p.folds)
    if (!(v === 'l' || v === 'r' ? cloth.across : cloth.down)) return 0
    p.folds.push(v)
    if (p.folds.length === 4) {
      const top = surface(quilt(p.folds))
      p.done = q.print.every((code, i) => code === top[i])
      if (!p.done) {
        const missing = q.print.findIndex((code) => !top.some((v) => v % 16 === code % 16))
        p.error =
          missing < 0
            ? '角花倒了个个儿，试试换一条边先叠。'
            : '第 ' + (missing + 1) + ' 块花压在里面了。翻开看看。'
        p.rework = true
      }
    }
    return 2
  }
  function move(p: Work, q: Ticket, action: string, v: string) {
    if (p.done) return 0
    p.error = ''
    if (action === 'reset' && !v && (('folds' in p && p.folds.length) || ('runs' in p && p.runs.length > 1))) {
      const elapsed = p.elapsed
      Object.assign(p, fresh(q), { elapsed, rework: true })
      return 3
    }
    if ('top' in p && q.job === 'sock') return socks(p, q, action, v)
    if ('runs' in p && q.job === 'iron') return iron(p, q, action, v)
    return 'folds' in p && q.job === 'fold' ? fold(p, q, action, v) : 0
  }
  function replay(order: Steps, q: Ticket) {
    const p = fresh(q)
    for (const step of order.steps) {
      if (!Array.isArray(step) || step.length !== 2 || !step.every((v) => typeof v === 'string')) return null
      const minutes = move(p, q, ...step)
      if (!minutes) return null
      p.elapsed += minutes
    }
    return p
  }
  function restore(s: State) {
    if (!deps.Commute.valid(s)) return false
    const order = s.laundryShift
    if (order === undefined) return null
    if (
      !order ||
      Object.keys(order).length !== (order.job === 'self' && Object.hasOwn(order, 'drum') ? 6 : 5) ||
      !Number.isSafeInteger(order.at) ||
      order.at < 0 ||
      order.at > s.t ||
      order.zone !== s.loc ||
      gate(s) ||
      busy(order.job === 'self' && personal(order.key) ? { ...s, job: null } : s) ||
      (order.job !== 'self' && deps.Metabolism.locked(s)) ||
      !Array.isArray(order.steps) ||
      order.steps.length > 900
    )
      return false
    if (order.job === 'self') {
      const m = machine(s, order)
      return m && order.at + m.elapsed * 60 === s.t && order.at + m.min * 60 <= closing(s)
        ? { kind: 'self' as const, order, machine: m }
        : false
    }
    const q = ticket(s, order.job)
    const start = { ...s, t: order.at }
    if (!q || q.id !== order.id || paid(s, q.job) || gate(start) || order.at + 60 * q.min > closing(start))
      return false
    const p = replay(order, q)
    return p && order.at + 60 * p.elapsed === s.t && s.workMinutes >= p.elapsed
      ? { kind: 'work' as const, order, ticket: q, progress: p }
      : false
  }
  const valid = (s: State) => restore(s) !== false
  const loads: Record<string, number[]> = {
    take: [1.08, 0.89, 0.67],
    clip: [0.47, 1.19, 1.1],
    turn: [0.69, 1.17, 0.63],
    press: [0.9, 1.41, 1.06],
    fold: [1.16, 1.02, 0.84],
    reset: [1.18, 1.02, 0.72],
    undo: [0.62, 1.03, 0.65],
    finish: [1.01, 1.12, 0.78],
    quit: [0.66, 0.64, 0.67],
  }
  function act(s: State, action: string, value = '', api: Actions) {
    check(typeof action === 'string' && typeof value === 'string', '看不清这张洗衣单。')
    if (action === 'use' || s.laundryShift?.job === 'self') return use(s, action, value, api)
    let span, p, q
    if (action === 'take') {
      q = ticket(s, value)
      const why = issue(s, q)
      check(q && !why, why)
      s.laundryShift = { at: s.t, zone: s.loc, job: q.job, id: q.id, steps: [] }
      span = 5
    } else {
      const loaded = restore(s)
      check(loaded && loaded.kind === 'work', '这张洗衣单没在架上。')
      const { order } = loaded
      q = loaded.ticket
      p = loaded.progress
      if (action === 'quit' && !value) span = 1
      else if (action === 'finish' && !value && p.done) span = 4
      else {
        span = move(p, q, action, value)
        check(span, '这道工序用不着这个。')
        order.steps.push([action, value])
      }
    }
    const start = s.t
    const close = closing(s)
    s.labor = 'inside'
    api.timed(s, 'workMinutes', Math.min(span, (close - start) / 60), loads[action])
    delete s.labor
    if (s.mode !== 'city') {
      delete s.laundryShift
      return
    }
    if (action === 'finish' && p && s.t === start + span * 60) {
      delete s.laundryShift
      const wage = q.wage + (p.rework ? 0 : 2)
      check(api.L.earn(s.l, q.id, shops[s.loc].name + ' · ' + q.name, wage * 100, s.t), '这张单已经结过了。')
      if (!s.workDays.includes(today(s))) s.workDays.push(today(s))
      api.settle(s)
      api.note(s, '取件 · ' + q.name, q.reply + ' 工钱 ¥' + q.wage + (p.rework ? '' : '，一次过检另加 ¥2') + '。')
    } else if (action === 'quit' || s.t >= close || deps.Metabolism.locked(s)) {
      delete s.laundryShift
      api.note(s, '交还布夹', (s.t >= close ? '卷帘门落下来了。' : '') + '店员接手了这件，没结工钱。')
    } else if (action === 'take') api.note(s, '领件 · ' + q.name, q.guest + '留下了纸条。' + q.request)
  }
  return Object.freeze({
    shops,
    jobs,
    labels,
    edges,
    cells,
    motifs,
    stories,
    patterns,
    partner,
    ticket,
    paid,
    closing,
    gate,
    issue,
    services,
    prewash,
    balance,
    cuff,
    tools,
    length,
    dark,
    machine,
    dose,
    drying,
    programs,
    serviceIssue,
    quilt,
    replay,
    valid,
    act,
  })
}
export type LaundryApi = ReturnType<typeof createLaundry>
