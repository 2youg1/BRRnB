import * as Schema from 'effect/Schema'
import type { WorldState, SeedApi, LedgerEntry, LedgerState, WorldEvent } from './state'
import { day as dayOf, D, H, end, minute } from './calendar.ts'
import { assertRule } from './rejection.ts'
const codeSchema = Schema.Literals(['wheel', 'lamp', 'panel', 'latch'])
type Code = typeof codeSchema.Type
const isCode = Schema.is(codeSchema)
type Phase =
  'sight' | 'review' | 'arrived' | 'quote' | 'opened' | 'installed' | 'repaired' | 'snag' | 'pushed' | 'checked'
type Owner = { id: 'owner'; zone: number; door: number; at: number; phase: Phase; key?: never }
type Roadside = { id: 'roadside'; zone: number; lot: number; key: string; at: number; phase: Phase }
type Bench = { id: Code; steps: [string, string][]; prefix?: number; at: number; key?: never }
export type WorkshopShift = Owner | Roadside | Bench
type Bill = LedgerEntry & { roadside?: string }
interface State extends Omit<WorldState, 'workshopShift'> {
  garage?: NonNullable<WorldState['garage']> & { lot?: number }
  workshopShift?: WorkshopShift
  galleyShift?: unknown
  laundryShift?: unknown
  l: Omit<LedgerState, 'entries' | 'pending'> & {
    entries: Bill[]
    pending: (LedgerState['pending'][number] & { roadside?: string })[]
  }
  history: (WorldEvent & { workshopReturn?: string })[]
}
type Issue = {
  major: boolean
  type: string
  key: string
  until: number
  title: string
  variant?: number
  price: number
  remedy: string
  min: number
  result: string
}
type Dependencies = {
  W: {
    service(s: State, z: number, start: number, finish: number): boolean
    zones: readonly (readonly [string, ...unknown[]])[]
    weather(s: State): { precip: unknown }
    issues(s: State): Issue[]
    tired(s: State): boolean
  }
  WorldSeed: SeedApi
  Workload: { permitted(s: State, z: number): string }
  Metabolism: { locked(s: State): boolean; stop(s: State): string }
  Garage: { model(s: State): string }
  Parking: { impounded(s: State): boolean }
  Stories: { tire: readonly (readonly [unknown, unknown, string, number, number, ...unknown[]])[] }
}
type Actions = {
  assert(condition: unknown, reason: string): asserts condition
  advance(s: State, min: number): void
  pay(s: State, label: string, cost: number): void
  counter(s: State, label: string, cost: number): void
  note(s: State, title: string, message: string): void
  timed(s: State, field: string, min: number, load: number[]): void
  settle(s: State): void
  L: { earn(l: LedgerState, id: string, title: string, amount: number, at: number): boolean }
}
type Panel = { jig: boolean[]; dents: boolean[]; moves: number }
type Lamp = {
  tiles: number[]
  target: number[]
  input: number
  output: number
  moves: number
  live: boolean[]
  lit: boolean
}
type Wheel = { x: number; y: number; weights: number[]; target: number[]; moves: number }
type Latch = { rails: number[]; loose: boolean[]; moves: number }
type Board = Panel | Lamp | Wheel | Latch
type Progress = Board & {
  pad: number | null
  height: number
  light: boolean
  dry: boolean
  removed: number[]
  part: number | null
  seated: boolean
  passed: boolean
  mark: [string, number] | null
  error: string
  dial: number | null
  clean: boolean
  adjusted: boolean
  minutes: number
  examined: number[]
  diagnosed: boolean
  fitted: number[]
}

export function createWorkshop(deps: Dependencies) {
  const jobs = {
    wheel: {
      title: '车轮配重',
      wage: 9,
      tool: '平衡机',
      test: '合罩试转',
      intro: '转到第三圈，红珠往轮缘跑了。',
      tip: '红珠指向偏重的一边。夹一块，红珠就朝它走一格。让红珠回到十字心。',
      done: '红珠稳在十字心，转速上去了，玻璃罩一点没晃。',
      customers: [
        [
          '夜班的哥',
          '黄顶出租',
          '表针倒是不晃。晃的是跳出来的车费，我看着有俩小数点。',
          '这回看清了。跑一宿，就这么点啊。',
        ],
        [
          '阿姨的早餐车',
          '豆浆小面包',
          '北岸这段减速带是不是修到新湾去了？一路都颠。',
          '杯盖没漏。刚才那一杯算我自己喝的。',
        ],
        [
          '巡河员',
          '堤防皮卡',
          '开到桥中间杯架就响。原以为是共振，换了座桥还响。',
          '下回桥上再抖，我可就真打电话了。',
        ],
        ['送花的何姐', '花市厢车', '车轮一抖，后头那束满天星就下雪。', '留在座位底下的花别扫。它也坐了趟车。'],
      ],
    },
    lamp: {
      title: '尾灯接线',
      wage: 12,
      tool: '试灯板',
      test: '通电试灯',
      intro: '旧灯泡用表一测，灯丝通着。拆下接线板，铜片歪了。',
      tip: '从左边的电源接到右边的灯泡。点瓷座顺时针拧一格，亮线是已经通电的路。',
      done: '试灯板上的小灯亮了，车尾也跟着亮了。',
      customers: [
        ['剧团场务', '流动舞台', '谢了三次幕，尾灯也该亮了吧？它不。', '今儿最后一个下班的，还是灯光师。'],
        [
          '修表师傅',
          '红顶小轿车',
          '我有一开灯就拍车屁股的习惯。打从昨晚起，它免疫了。',
          '好家伙。我刚才又差点拍它一下。',
        ],
        [
          '电器城小田',
          '家电送装车',
          '拉着一车会联网的灯，偏偏车尾那个连电都连不上。',
          '让我拿手机扫一下。哦，这灯没码。',
        ],
        [
          '堤上电工',
          '抢修黄皮卡',
          '那边桥修完了，师傅指着我说，漏了一盏。',
          '这盏也补上了。沿河这一排，现在全齐。',
        ],
      ],
    },
    latch: {
      title: '尾门对锁',
      wage: 13,
      tool: '锁扣台',
      test: '落门试锁',
      intro: '抹上蓝油一碰，锁舌印子落在框外。两根斜轨都错了位。',
      tip: '先松两颗螺母，沿斜轨挪动锁舌，让它对准中央黄框。拧紧两侧再试锁。',
      done: '一推到位。把手往回扳，锁舌稳稳咬住。',
      customers: [
        [
          '西山图书管理员',
          '还书小巴',
          '过个弯门就弹开一条缝。好在借出去的书都没回来。',
          '后门关严了。咱们这儿还有两本汽修手册该还了。',
        ],
        ['三号公寓搬家队', '家具厢车', '这扇门比房东好说话，拍两下就开。', '下个月搬的是我。车，能借一天吧？'],
        ['冷库小魏', '冻品厢车', '每回关门，得请一条冻带鱼帮忙顶一下。', '下岗那条带鱼，今晚红烧。'],
        [
          '沿河洗衣店',
          '布草小面包',
          '我叠四十份毛巾，车门负责抖开。活分得很明白。',
          '别使劲。这一下我还以为门没关。',
        ],
      ],
    },
    panel: {
      title: '薄板整形',
      wage: 10,
      tool: '十字吸盘',
      test: '拉灯照面',
      intro: '把条纹灯压低，板上起了几处酒窝。',
      tip: '按下吸盘，中心和上下左右一起翻面。凹的弹平，平的又凹下去。把灯纹接直。',
      done: '条纹灯从头照到尾，九格连成一面镜子。',
      customers: [
        [
          '面包房余师傅',
          '吐司小面包',
          '这凹坑的大小，很像我家刚出炉的法棍头。我就不追究了。',
          '平了。回去还得跟面包谈谈。',
        ],
        [
          '校队教练',
          '球场接驳车',
          '孩子们说球没进。我看进了，进铁皮里了。',
          '别给他们看。要不明天又有块新球门。',
        ],
        [
          '旧货摊小冯',
          '回收皮卡',
          '前天车门磕了个坑，昨天收的旧冰箱往上又补了俩。',
          '这下值钱了。可惜收废铁的也认得我的车。',
        ],
        [
          '拍婚礼的阿唐',
          '跟拍轿车',
          '隔壁婚车上拴了把同心锁。转弯那下，真结实。',
          '新郎问能不能修片。我说已经修了，钣金师修的。',
        ],
      ],
    },
  }
  type Ticket = NonNullable<ReturnType<typeof ticket>>
  const ids = Object.keys(jobs).filter(isCode)
  const directions = ['右', '右下', '左下', '左', '左上', '右上']
  const vectors = [
    [1, 0],
    [0, 1],
    [-1, 1],
    [-1, 0],
    [0, -1],
    [1, -1],
  ]
  const slides = ['左轨往左上', '左轨往右下', '右轨往右上', '右轨往左下']
  const cells = ['左上', '上中', '右上', '中左', '正中', '中右', '左下', '下中', '右下']
  const pathbook = [
    '03452',
    '345',
    '6301458',
    '367452',
    '012543678',
    '301478',
    '6341258',
    '67412',
    '03478',
    '6301258',
  ]
  const sum = (a: number[]) => a.reduce((n, v) => n + v, 0)
  const closeAt = (t: number) => Math.min(t - (t % D) + 19 * H, end)
  const garage = (s: State) =>
    s.loc === 6
      ? { name: '码头修造厂', price: 66, total: 70, start: 6, close: 16, shop: '船坞钳工', hours: '06:00–16:00' }
      : {
          name: '老周汽修',
          price: 95,
          total: 35,
          start: 7,
          close: 19,
          shop: minute(s) < 480 ? '早班师傅' : '老周',
          hours: '07:00–19:00',
        }
  const open = (s: State) => s.mode === 'city' && (deps.W.service(s, 0, 7, 19) || deps.W.service(s, 6, 6, 16))
  const receiptID = (s: { t: number }, id: string) => 'workshop/' + dayOf(s) + '/' + id
  const receipts = (s: State) => s.l.entries.filter((r) => r.kind === 'wage' && r.id.startsWith(receiptID(s, '')))
  const stations: Record<Code, [string, string, string, string[]]> = {
    wheel: [
      '配重钳 · 5 克铅块',
      '套筒扳手',
      '装回车轮。先拧任一螺母，再拧它对面那颗，交叉拧紧四颗。',
      ['左上', '右上', '右下', '左下'],
    ],
    lamp: ['绝缘钳 · 旋转瓷座', '压线钳', '先扣灯座线束，再合电源插头。', ['灯座', '电源']],
    latch: ['开口扳手 · 锁舌滑轨', '定扭起子', '锁紧滑轨后，拧回两侧压板。', ['左板', '右板']],
    panel: ['吸盘 · 薄板弹片', '抛光轮', '揭掉保护膜，再用羊毛轮抛光。', ['揭膜', '抛光']],
  }
  const scales: Record<Code, [string, string, number[], number[], string, string]> = {
    wheel: [
      '轮毂扭矩',
      'N·m',
      [90, 100, 110, 120],
      [1, 2, 3, 0],
      '扳手提前跳脱，螺母没压紧。',
      '还没跳脱，垫圈已开始咬边。',
    ],
    lamp: [
      '导线截面',
      'mm²',
      [0.5, 0.75, 1, 1.5],
      [2, 0, 1, 3],
      '钳口太窄，端子放不进去。',
      '钳口太宽，退出来一拉就脱。',
    ],
    latch: [
      '压板扭矩',
      'N·m',
      [4, 6, 8, 10],
      [1, 3, 2, 0],
      '起子提前跳脱，压板还会晃。',
      '压板边沿开始弓起来了，力道太大。',
    ],
    panel: [
      '试抛转速',
      '转/分',
      [600, 800, 1000, 1200],
      [1, 0, 3, 2],
      '转得太慢，蜡还堆成一道。',
      '转速太高，边角一碰就烫手。',
    ],
  }
  function gauge(id: Code, variant: number) {
    const [label, unit, ticks, marks, low, high] = scales[id]
    return { label, unit, ticks, set: marks[variant], low, high }
  }
  const checks: Record<Code, [string[], string, string, string, string]> = {
    wheel: [['前轮', '后轮'], '慢转测振', '指针贴着零线。', '转一圈，指针猛跳一次。', '卸轮上平衡机'],
    lamp: [['左尾灯', '右尾灯'], '搭表笔', '灯座 12 V，灯丝亮。', '进线 12 V，灯座 0 V。', '断电拆接线板'],
    latch: [['上锁扣', '下锁扣'], '试合抽纸', '纸条紧紧夹住。', '纸条一拉就跑了。', '拆压板试印'],
    panel: [['前翼板', '后翼板'], '贴灯排', '灯纹齐整。', '灯纹断成几道弧。', '贴保护膜上吸盘'],
  }
  function car(s: Pick<State, 'seed' | 't'>, id: Code) {
    const variant = (deps.WorldSeed.stream(s.seed, 'workshop.car', id)(4) + dayOf(s) - 1) % 4
    return { variant, customer: jobs[id].customers[variant] }
  }
  const again = (s: State, q: Ticket) => s.history.some((e) => e.workshopReturn === q.stamp)
  const racks = {
    wheel: {
      tester: 'vibe',
      opener: 'socket',
      adjust: 'clip',
      finisher: 'torque',
      spare: '卡脚',
      stock: ['J 口', 'K 口', 'H 口'],
      strip: ['左上螺母', '右上螺母', '右下螺母', '左下螺母'],
    },
    lamp: {
      tester: 'meter',
      opener: 'driver',
      adjust: 'pliers',
      finisher: 'crimp',
      spare: '瓷座',
      stock: ['单耳', '双耳', '三耳'],
      strip: ['拔保险', '松接地线', '松压线板'],
    },
    latch: {
      tester: 'paper',
      opener: 'socket',
      adjust: 'spanner',
      finisher: 'driver',
      spare: '隔套',
      stock: ['8 mm', '10 mm', '12 mm'],
      strip: ['左压板', '右压板'],
    },
    panel: {
      tester: 'stripe',
      opener: 'blade',
      adjust: 'sucker',
      finisher: 'buff',
      spare: '吸头',
      stock: ['φ 20', 'φ 35', 'φ 50'],
      strip: ['左饰条', '右饰条'],
    },
  }
  const tools = {
    torch: '检修灯',
    rag: '除冰布',
    vibe: '振动表',
    meter: '万用表',
    paper: '试纸',
    stripe: '条纹灯',
    socket: '套筒',
    driver: '起子',
    blade: '塑料撬片',
    clip: '配重钳',
    pluck: '拔钳',
    pliers: '绝缘钳',
    spanner: '开口扳手',
    sucker: '十字吸盘',
    torque: '扭矩扳手',
    crimp: '压线钳',
    buff: '抛光轮',
    hand: '手套',
  }
  function toolFor(q: Ticket, a: string, i: number) {
    if (a === 'probe') return q.tester
    if (a === 'diagnose' || a === 'remove') return a === 'remove' && q.id === 'lamp' && !i ? 'pliers' : q.opener
    if (a === 'fit') return q.id === 'panel' && !i ? 'hand' : q.finisher
    if (a === 'pluck') return 'pluck'
    if (a === 'light') return 'torch'
    if (a === 'wipe') return 'rag'
    if (a === 'rail') return 'hand'
    if (['turn', 'press', 'clip', 'nut'].includes(a)) return q.adjust
    return ''
  }
  function ticket(s: State, id: string) {
    if (!isCode(id)) return null
    const job = jobs[id]
    const day = dayOf(s)
    const { variant, customer } = car(s, id)
    const [guest, vehicle, line, reply] = customer
    const draw = deps.WorldSeed.stream(s.seed, 'workshop.rack', day, id)
    const skin = ids.indexOf(id) * 4 + variant
    const start = initial(id, draw)
    const [kit, fastener, guide, parts] = stations[id]
    const rack = racks[id]
    const dirty = !!deps.W.weather({ ...s, t: s.workshopShift?.at ?? s.t }).precip
    const estimate =
      4 + 2 + 1 + rack.strip.length + 1 + 1 + 1 + start.moves * 2 + parts.length + 5 + Number(dirty)
    const fault = draw(2),
      slot = draw(3),
      height = 1 + draw(3),
      match = draw(3)
    const [spots, instrument, normal, faulty, detach] = checks[id]
    return {
      ...job,
      ...rack,
      dirty,
      fault,
      slot,
      height,
      match,
      spots,
      instrument,
      normal,
      faulty,
      detach,
      guest,
      car: vehicle,
      gauge: gauge(id, variant),
      line,
      reply,
      id,
      code: id,
      stamp: receiptID(s, id),
      skin,
      start,
      kit,
      fastener,
      guide,
      parts,
      estimate,
    }
  }
  const current = (s: State) => s.workshopShift && ticket(s, s.workshopShift.id)
  function busy(s: State) {
    return (
      s.loaded ||
      s.bench ||
      s.shift ||
      s.journey ||
      s.cooking ||
      s.vendor?.shift ||
      s.barShift ||
      s.galleyShift ||
      s.laundryShift
    )
  }
  function ownerIssue(s: State) {
    if (!open(s)) return garage(s).hours + ' 接车。'
    if (s.workshopShift || busy(s)) return s.loaded ? '货笼正顶着门，先把货交了。' : '先交班，再来验车。'
    if (s.parking?.hold) return '车还在停车场，先补缴取车。'
    if (deps.Parking.impounded(s)) return '车还在保管点，先凭本区日票取车。'
    if (deps.Garage.model(s) === 'none') return '还没有自己的车。'
    return s.door > 0 ? '' : '尾门一推就合，锁扣上没什么磨痕。'
  }
  function issue(s: State, q: Ticket | null) {
    if (!open(s) || s.loc !== 0) return '北岸工业园 · 07:00 开门，19:00 落闸。'
    if (!q) return '这张工单找不到了。'
    if (s.workshopShift || busy(s) || s.job) return '手里的活还没交。'
    if (deps.Metabolism.locked(s)) return deps.Metabolism.stop(s)
    if (deps.W.tired(s)) return '眼皮直打架，先歇一阵再摸工具。'
    const pain = deps.Workload.permitted(s, 6)
    if (pain) return pain
    if (receipts(s).some((r) => r.id === q.stamp)) return '这辆已经交车了。'
    if (s.t + q.estimate * 60 > closeAt(s.t)) return '快落闸了，来不及拆装试车。'
    return ''
  }
  const clockTurn = (mask: number) => ((mask << 1) & 15) | (mask >> 3)
  const ports: Record<number, number> = { '-3': 1, 1: 2, 3: 4, '-1': 8 }
  const contact = (from: number, to: number) => ports[to - from]
  function circuit(board: Lamp) {
    const live = Array<boolean>(9).fill(false)
    function visit(n: number) {
      if (live[n]) return
      live[n] = true
      for (const m of [n - 3, n + 1, n + 3, n - 1]) {
        if (m < 0 || m > 8 || Math.abs((m % 3) - (n % 3)) > 1) continue
        if (board.tiles[n] & contact(n, m) && board.tiles[m] & contact(m, n)) visit(m)
      }
    }
    if (board.tiles[board.input] & 8) visit(board.input)
    board.live = live
    board.lit = !!(live[board.output] && board.tiles[board.output] & 2)
  }
  function strike(board: Panel, i: number) {
    board.jig[i] = !board.jig[i]
    board.dents = board.dents.map((v, n) =>
      Math.abs((i % 3) - (n % 3)) + Math.abs(Math.floor(i / 3) - Math.floor(n / 3)) <= 1 ? !v : v
    )
  }
  function initial(code: Code, draw: (n: number) => number): Board {
    if (code === 'panel') {
      const jig = Array<boolean>(9).fill(false)
      const board = { jig, dents: jig.slice(), moves: 3 + draw(3) }
      const available = cells.map((_, i) => i)
      for (let k = 0; k < board.moves; k++) strike(board, available.splice(draw(available.length), 1)[0])
      return board
    }
    if (code === 'lamp') {
      const route = pathbook[draw(pathbook.length)].split('').map(Number)
      const input = route[0],
        output = route[route.length - 1]
      const base = cells.map((_, i) => {
        const k = route.indexOf(i)
        if (k < 0) return [3, 5, 6, 9, 10, 12][draw(6)]
        return (k === 0 ? 8 : contact(i, route[k - 1])) | (k === route.length - 1 ? 2 : contact(i, route[k + 1]))
      })
      const target = base.map((v, i) => (route.includes(i) ? v : 0))
      const tiles = base.slice()
      let moves = 0
      for (const i of route) {
        const n = draw(2) + Number(i === input)
        for (let j = 0; j < n; j++) tiles[i] = (tiles[i] >> 1) | ((tiles[i] & 1) << 3)
        if (tiles[i] !== target[i]) moves += n
      }
      const board = { tiles, target, input, output, moves, live: [], lit: false }
      circuit(board)
      if (board.lit || moves < 3) {
        tiles.splice(0, 9, ...base)
        for (const i of route) tiles[i] = (base[i] >> 1) | ((base[i] & 1) << 3)
        board.moves = route.length
        circuit(board)
      }
      return board
    }
    if (code === 'wheel') {
      const start = draw(6),
        n = 1 + draw(2),
        m = 2 + draw(2)
      const [a, b] = vectors[start],
        [c, d] = vectors[(start + 1) % 6]
      const target = Array<number>(6).fill(0)
      target[(start + 3) % 6] = n
      target[(start + 4) % 6] = m
      return { x: a * n + c * m, y: b * n + d * m, weights: Array<number>(6).fill(0), target, moves: n + m }
    }
    const shift = () => (1 + draw(3)) * (draw(2) ? -1 : 1)
    const rails = [shift(), shift()]
    return { rails, loose: [false, false], moves: 4 + sum(rails.map(Math.abs)) }
  }
  const radius = (x: number, y: number) => Math.max(Math.abs(x), Math.abs(y), Math.abs(x + y))
  function check(code: Code, u: Board) {
    if ('tiles' in u) {
      if (u.lit) return ''
      if (!u.live[u.input]) return '尾灯没亮。' + cells[u.input] + '瓷座和进线没相接。'
      const gaps = cells.filter((_, i) => {
        if (!u.live[i]) return false
        const ports = [i - 3, i % 3 === 2 ? -1 : i + 1, i + 3, i % 3 === 0 ? -1 : i - 1]
        return ports.some(
          (j, bit) => !(i === u.input && bit === 3) && u.tiles[i] & (1 << bit) && !(u.tiles[j] & contact(j, i))
        )
      })
      return '尾灯没亮。亮线断在' + gaps[0] + '瓷座旁。'
    }
    if ('weights' in u) return u.x || u.y ? '罩子震了两下，红珠还偏着。' : ''
    if ('dents' in u) return u.dents.some(Boolean) ? '灯纹在' + cells[u.dents.indexOf(true)] + '拐了弯。' : ''
    if (u.loose.some(Boolean)) return '螺母还松着，不能落门。'
    return u.rails.some(Boolean) ? '轻推就弹开了。油印还在黄框外。' : ''
  }
  function hint(code: Code, u: Board): [string, number] | null {
    if (!check(code, u)) return null
    if ('tiles' in u) return ['turn', u.target.findIndex((v, i) => v && v !== u.tiles[i])]
    if ('jig' in u) return ['press', u.jig.indexOf(true)]
    if ('rails' in u) {
      const i = u.rails.findIndex(Boolean)
      if (i < 0 || !u.loose[i]) return ['nut', i < 0 ? u.loose.indexOf(true) : i]
      return ['rail', i * 2 + Number(u.rails[i] < 0)]
    }
    const undo = u.weights.findIndex((n, i) => n > u.target[i])
    if (undo >= 0) return ['pluck', undo]
    return ['clip', u.weights.findIndex((n, i) => n < u.target[i])]
  }
  const loads: Record<string, number[]> = {
    pad: [0.82, 1.21, 0.98],
    lift: [0.54, 0.89, 1.18],
    light: [0.65, 0.93, 1.1],
    wipe: [1.1, 1.35, 0.65],
    remove: [1.21, 1.36, 0.99],
    part: [0.63, 0.87, 1.1],
    seat: [1.21, 1.46, 0.83],
    deliver: [0.74, 0.62, 0.68],
    take: [0.96, 1.07, 0.8],
    probe: [0.7, 0.68, 1.34],
    diagnose: [0.79, 0.95, 1.33],
    dial: [0.45, 0.66, 1.12],
    fit: [1.12, 1.47, 0.94],
    unfit: [0.94, 1.1, 0.88],
    pluck: [0.86, 1.43, 0.95],
    clip: [0.91, 1.19, 0.91],
    turn: [0.55, 1.22, 1.31],
    press: [1.32, 1.63, 0.81],
    rail: [0.94, 1.37, 0.78],
    nut: [1.19, 1.72, 0.65],
    test: [0.6, 0.78, 1.03],
    reset: [1.11, 1.2, 0.85],
    chalk: [0.37, 0.48, 0.91],
    quit: [0.74, 0.67, 0.49],
  }
  const durations: Record<string, number> = {
    take: 1,
    pad: 1,
    lift: 1,
    light: 1,
    wipe: 1,
    remove: 1,
    part: 1,
    seat: 1,
    deliver: 1,
    probe: 1,
    diagnose: 1,
    test: 4,
    fit: 1,
    dial: 1,
    quit: 1,
    reset: 3,
    chalk: 3,
  }
  const duration = (act: string) => durations[act] ?? 2
  function fasten(q: Ticket, u: Progress, i: number) {
    if (
      !q.parts[i] ||
      u.fitted.includes(i) ||
      !u.adjusted ||
      ('loose' in u && u.loose.some(Boolean)) ||
      u.dial === null
    )
      return false
    const n = u.fitted.length
    u.error = ''
    u.mark = null
    if (q.id === 'wheel' && n % 2 === 1 && Math.abs(i - u.fitted[n - 1]) !== 2) {
      u.error = '轮圈翘了边。' + q.parts[i] + '这颗已退回，先拧对角的' + q.parts[(u.fitted[n - 1] + 2) % 4] + '。'
      return true
    }
    if (['lamp', 'panel'].includes(q.id) && i !== n) {
      u.error = q.id === 'lamp' ? '电源保险盖还扣着。先接灯座。' : '保护膜挡住了抛光轮。'
      return true
    }
    if (u.dial !== q.gauge.set) {
      u.error = (u.dial < q.gauge.set ? q.gauge.low : q.gauge.high) + ' 对一下铭牌。'
      return true
    }
    u.fitted.push(i)
    return true
  }
  function move(q: Ticket, u: Progress, act: string, v: string) {
    const i = Number(v)
    const code = q.code
    if (act === 'quit' && !v) return true
    if (!u.diagnosed) {
      if (act === 'probe' && /^[01]$/.test(v) && !u.examined.includes(i)) {
        u.examined.push(i)
        return true
      }
      if (act !== 'diagnose' || v || u.examined.length !== q.spots.length) return false
      u.diagnosed = true
      return true
    }
    if (act === 'fit' && /^[0-3]$/.test(v)) return fasten(q, u, i)
    if (act === 'unfit' && !v && u.fitted.length) {
      u.fitted = []
      u.error = ''
      return true
    }
    if (act === 'test' && !v && u.fitted.length === q.parts.length) {
      u.error = check(code, u)
      if (u.error) {
        u.fitted = []
        u.clean = false
      }
      return true
    }
    if (u.fitted.length) return false
    if (act === 'dial' && /^[0-3]$/.test(v) && u.dial !== i) {
      u.dial = i
      u.error = ''
      return true
    }
    if (!v) {
      if (act === 'chalk') {
        if (u.mark) return false
        u.mark = hint(code, u)
        if (u.mark) u.error = ''
        return !!u.mark
      }
      if (act === 'reset' && u.adjusted) {
        Object.assign(u, structuredClone(q.start), { mark: null, error: '', adjusted: false })
        return true
      }
      return false
    }
    if (!/^[0-8]$/.test(v)) return false
    if ('jig' in u && act === 'press') strike(u, i)
    else if ('tiles' in u && act === 'turn') {
      u.tiles[i] = clockTurn(u.tiles[i])
      circuit(u)
    } else if ('weights' in u && i < 6 && (act === 'clip' || act === 'pluck')) {
      const n = act === 'clip' ? 1 : -1
      if (n > 0 ? sum(u.weights) >= 5 : !u.weights[i]) return false
      u.weights[i] += n
      u.x += vectors[i][0] * n
      u.y += vectors[i][1] * n
    } else if ('rails' in u && act === 'nut' && i < 2) u.loose[i] = !u.loose[i]
    else if ('rails' in u && act === 'rail' && i < 4) {
      const j = Math.floor(i / 2)
      const n = u.rails[j] + (i % 2 ? 1 : -1)
      if (!u.loose[j] || Math.abs(n) > 3) return false
      u.rails[j] = n
    } else return false
    u.mark = null
    u.error = ''
    u.adjusted = true
    return true
  }
  function work(q: Ticket, u: Progress, a: string, b: string) {
    if (a === 'quit' && !b) return true
    if (u.passed) return a === 'deliver' && !b
    const i = Number(b[0])
    if (!u.diagnosed) {
      if (a === 'pad' && /^[0-2]$/.test(b) && u.pad !== q.slot && u.pad !== i) {
        u.pad = i
        u.error = i === q.slot ? '' : '垫块压到了薄板，先找门槛上的两个三角印。'
        return true
      }
      if (u.pad !== q.slot) return false
      if (a === 'lift' && /^[1-3]$/.test(b) && u.height !== q.height && i !== u.height) {
        u.height = i
        u.error = i === q.height ? '' : '定位销没进孔。看立柱上的白色粉笔线。'
        return true
      }
      if (u.height !== q.height) return false
      if (a === 'light' && b === '0.torch' && !u.light) {
        u.light = true
        u.error = ''
        return true
      }
      if (!u.light) return false
      if (a === 'wipe' && b === '0.rag' && !u.dry) {
        u.dry = true
        return true
      }
      if (!u.dry || !['probe', 'diagnose'].includes(a) || !/[01]/.test(b[0]) || b !== i + '.' + toolFor(q, a, i))
        return false
      if (a === 'diagnose') {
        if (u.examined.length !== 2) return false
        if (i !== q.fault) {
          u.error = q.spots[i] + '量着正常，旧件放回去了。再比比两边读数。'
          return true
        }
      }
      u.error = ''
      return move(q, u, a, a === 'probe' ? String(i) : '')
    }
    if (u.removed.length < q.strip.length) {
      if (a !== 'remove' || !q.strip[i] || b !== i + '.' + toolFor(q, a, i) || u.removed.includes(i)) return false
      if (q.id === 'lamp' && i !== u.removed.length) {
        u.error = u.removed.length ? '压线板下面还有接地线。' : '保险还在。用绝缘钳先断电。'
        return true
      }
      if (q.id === 'wheel' && u.removed.length % 2 && Math.abs(i - u.removed[u.removed.length - 1]) !== 2) {
        u.error = '轮毂在别劲。先松对角，别硬拧。'
        return true
      }
      u.error = ''
      u.removed.push(i)
      return true
    }
    if (u.part !== q.match) {
      if (a !== 'part' || !/^[0-2]$/.test(b) || u.part === i) return false
      u.part = i
      u.error = i === q.match ? '' : '合不到底。比一比旧件背面的钢印。'
      return true
    }
    if (a === 'seat' && !b && !u.seated && u.adjusted && !('loose' in u && u.loose.some(Boolean))) {
      u.seated = true
      u.mark = null
      u.error = ''
      return true
    }
    if (a === 'unfit' && !b && u.seated) {
      u.seated = false
      u.fitted = []
      u.error = ''
      return true
    }
    if (a === 'test' && !b && u.fitted.length === q.parts.length) {
      move(q, u, a, b)
      u.passed = !u.error
      if (!u.passed) u.seated = false
      return true
    }
    if (a === 'dial' && u.seated) return move(q, u, a, b)
    if (!u.seated && ['reset', 'chalk'].includes(a)) return move(q, u, a, b)
    if (u.seated ? a !== 'fit' : !['turn', 'press', 'nut', 'clip', 'pluck', 'rail'].includes(a)) return false
    return b === i + '.' + toolFor(q, a, i) && move(q, u, a, String(i))
  }
  function replay(p: Bench, q: Ticket | null | undefined) {
    if (!q || !Array.isArray(p.steps) || p.steps.length > 720) return null
    const prefix = p.prefix ?? p.steps.length
    if (!Number.isInteger(prefix) || prefix < -1 || prefix > p.steps.length) return null
    const u: Progress = {
      ...structuredClone(q.start),
      pad: null,
      height: 0,
      light: false,
      dry: !q.dirty,
      removed: [],
      part: null,
      seated: false,
      passed: false,
      mark: null,
      error: '',
      dial: null,
      clean: true,
      adjusted: false,
      minutes: duration('take'),
      examined: [],
      diagnosed: false,
      fitted: [],
    }
    if (prefix >= 0) Object.assign(u, { minutes: 4, pad: q.slot, height: q.height, light: true, dry: true })
    for (const [n, step] of p.steps.entries()) {
      if (
        !Array.isArray(step) ||
        step.length !== 2 ||
        !step.every((v) => typeof v === 'string') ||
        step[1].length > 16
      )
        return null
      if (step[0] === 'quit' || step[0] === 'deliver') return null
      if (n < prefix) {
        if (step[1].length > 1 || !move(q, u, ...step) || (step[0] === 'test' && !u.error)) return null
        u.minutes += step[0] === 'test' ? 5 : step[0] === 'diagnose' ? 3 : duration(step[0])
        if (u.diagnosed)
          Object.assign(u, { removed: q.strip.map((_, i) => i), part: q.match, seated: !!u.fitted.length })
      } else {
        if (!work(q, u, ...step)) return null
        u.minutes += duration(step[0])
      }
    }
    return u
  }
  const repairLabel = (s: State) => garage(s).name + ' · 尾门检修'
  function paidOnce(s: State, at: number, label: string, price: number, paid: boolean, key?: string) {
    const bills = s.l.entries.filter((r) =>
      key ? r.roadside === key : r.kind === 'cash' && r.at === at && r.label === label
    )
    if (!paid) return !bills.length
    const [bill] = bills
    return (
      bills.length === 1 &&
      bill.at === at &&
      bill.label === label &&
      bill.kind === 'cash' &&
      bill.amount === -price * 100 &&
      /^pay\d+$/.test(bill.id)
    )
  }
  const signed = (p: Owner | Roadside) =>
    ['opened', 'installed', 'repaired', 'snag', 'pushed', 'checked'].includes(p.phase)
  function order(s: State, p = s.workshopShift) {
    assertRule(p && (p.id === 'owner' || p.id === 'roadside'))
    const owner = p.id === 'owner'
    const e = owner ? null : roadside(s, p.key, p.at)
    assertRule(owner || e)
    const kind = owner ? 3 : (e?.variant ?? 0)
    const total = e ? e.min : garage(s).total
    const quoted = owner ? 5 : 10
    const minutes = total - quoted - 10
    const draw = deps.WorldSeed.stream(s.seed, 'workshop.shop', p.at, p.zone, owner ? p.door : p.key)
    const slot = draw(2),
      size = draw(3)
    const snag = owner && (p.door >= 4 || draw(3) === 0)
    const extra = owner && draw(3) === 0 ? draw(3) : -1
    const invoice = owner
      ? [
          ['尾门隔垫', 18],
          ['合页和锁扣工时', garage(s).price - 18],
        ]
      : []
    if (extra >= 0) invoice.splice(extra, 0, s.loc === 6 ? ['船缆接环', 24] : ['车轮配重', 15])
    const kits = [
      ['短嘴', '长嘴', '弯嘴'],
      ['80 cm', '90 cm', '95 cm'],
      ['两针', '三针', '四针'],
      ['1 mm', '2 mm', '3 mm'],
    ]
    const marks: Partial<Record<Phase, number>> = {
      ...(owner ? { sight: 2 } : { arrived: 5 }),
      ...(extra >= 0 ? { review: 4 } : {}),
      quote: quoted,
      opened: quoted + Math.floor(minutes / 3),
      installed: quoted + Math.floor((2 * minutes) / 3),
      repaired: total - 10,
      ...(owner ? { ...(snag ? { snag: total - 9 } : {}), pushed: total - 8 } : {}),
      checked: total - 5,
    }
    return {
      owner,
      kind,
      total,
      slot,
      size,
      snag,
      parts: kits[kind],
      extra,
      invoice,
      marks,
    }
  }
  function validOwner(s: State, p: Owner) {
    const place = garage(s)
    if (
      Object.keys(p).length !== 5 ||
      p.zone !== s.loc ||
      p.door !== s.door ||
      !Number.isSafeInteger(p.door) ||
      p.door < 1 ||
      deps.Garage.model(s) === 'none' ||
      s.parking?.hold ||
      deps.Parking.impounded(s) ||
      !open({ ...s, t: p.at })
    )
      return false
    const { marks: minutes } = order(s, p)
    if (
      typeof p.phase !== 'string' ||
      !Object.hasOwn(minutes, p.phase) ||
      s.t !== p.at + (minutes[p.phase] ?? NaN) * 60
    )
      return false
    return paidOnce(s, p.at + 300, repairLabel(s), place.price, signed(p))
  }
  const roadside = (s: State, key: string, t = s.t) =>
    deps.W.issues({ ...s, t }).find((e) => e.major && e.type === 'tire' && e.key === key)
  function validRoad(s: State, p: Roadside) {
    if (
      Object.keys(p).length !== 6 ||
      p.zone !== s.loc ||
      p.lot !== (s.garage?.lot ?? 0) ||
      typeof p.key !== 'string' ||
      deps.Garage.model(s) === 'none' ||
      deps.Parking.impounded(s)
    )
      return false
    const e = roadside(s, p.key, p.at)
    if (!e || (signed(p) ? p.at + 600 : s.t) >= e.until) return false
    const { marks: minutes } = order(s, p)
    if (
      typeof p.phase !== 'string' ||
      !Object.hasOwn(minutes, p.phase) ||
      s.t !== p.at + (minutes[p.phase] ?? NaN) * 60
    )
      return false
    return paidOnce(s, p.at + 600, e.remedy, e.price, signed(p), p.key)
  }
  function dispatch(s: State, a: string, b: string, api: Actions) {
    let p = s.workshopShift
    if (a === 'call') {
      api.assert(!p && !busy(s), s.loaded ? '货没卸，车还不能交。' : '先把手上的事办完。')
      api.assert(deps.Garage.model(s) !== 'none' && !deps.Parking.impounded(s), '车不在身边，没法接单。')
      api.assert(roadside(s, b) && !s.l.entries.some((r) => r.roadside === b), '这张报修单已经失效了。')
      p = s.workshopShift = {
        id: 'roadside',
        key: b,
        zone: s.loc,
        lot: s.garage?.lot ?? 0,
        at: s.t,
        phase: 'arrived',
      }
    } else {
      api.assert(p?.id === 'roadside' && valid(s), '流动检修单不符。')
    }
    const e = roadside(s, p.key, p.at)
    assertRule(e)
    const elapsed = a === 'call' ? 5 : proceed(s, p, a, b, api)
    if (a === 'authorize') {
      api.pay(s, e.remedy, e.price)
      const row = s.l.entries.at(-1)
      assertRule(row)
      row.roadside = p.key
    }
    api.advance(s, elapsed)
    if (s.mode !== 'city') {
      delete s.workshopShift
      return
    }
    if (!signed(p) && (a === 'quit' || s.t >= e.until || deps.Parking.impounded(s))) {
      delete s.workshopShift
      api.note(
        s,
        '撤下流动检修单',
        s.t >= e.until ? '这件事已经过去了。师傅收工，没开收费单。' : '旧件没动。师傅把工具收回车里，没收钱。'
      )
      return
    }
    if (a === 'call')
      api.note(s, '流动检修到场', deps.W.zones[s.loc][0] + ' · ' + e.title + '。师傅摆开了反光锥。')
    if (a === 'inspect') {
      p.phase = 'quote'
      api.note(s, '流动检修报价', e.remedy + '，含工时和配件共 ¥' + e.price + '。')
    }
    if (a === 'authorize') api.note(s, '流动检修开工', e.remedy + '。已付款，师傅拆下旧件。')
    if (a === 'secure') api.note(s, '现场完工', e.remedy + ' · 师傅把拆下来的旧件递给你，等你验收。')
    if (a === 'verify') {
      p.phase = 'checked'
      api.note(s, '现场复检', e.title + ' · 复检通过。')
    }
    if (a === 'collect') {
      delete s.workshopShift
      s.cleared.push(p.key)
      api.note(s, '签收流动检修单', e.result)
    }
  }
  const wageLabel = (name: string) => '老周汽修 · ' + name
  function validServiceBill(s: State, r: Bill) {
    const e = s.schedule.find((entry) => entry.key === r.roadside && entry.major && entry.type === 'tire')
    if (!e || r.at < e.at + 600 || r.at >= e.until || r.kind !== 'cash' || !/^pay\d+$/.test(r.id)) return false
    const [, , label, price, minutes] = deps.Stories.tire[e.variant ?? 0]
    if (r.label !== label || r.amount !== -price * 100) return false
    if (s.mode === 'end') return true
    if (s.cleared.includes(e.key)) return s.t >= r.at + (minutes - 10) * 60
    const p = s.workshopShift
    return p?.id === 'roadside' && e.key === p.key && signed(p)
  }
  function validReceipts(s: State) {
    if (s.l.pending.some((r) => r.id.startsWith('workshop/') || r.roadside !== undefined)) return false
    const serviceBills = new Set()
    let returns
    for (const r of s.l.entries) {
      if (r.roadside !== undefined) {
        if (serviceBills.has(r.roadside) || !validServiceBill(s, r)) return false
        serviceBills.add(r.roadside)
      }
      if (!r.id.startsWith('workshop/')) continue
      const paid = { seed: s.seed, t: r.at }
      const id = r.id.split('/')[2]
      returns ??= new Set(s.history.filter((entry) => entry.workshopReturn).map((entry) => entry.workshopReturn))
      if (
        !isCode(id) ||
        r.kind !== 'wage' ||
        r.id !== receiptID(paid, id) ||
        r.at % D < 7 * H ||
        r.at % D > 19 * H ||
        !s.workDays.includes(dayOf(paid)) ||
        r.label !== wageLabel(car(paid, id).customer[1]) ||
        ![0, 300].includes(r.amount - jobs[id].wage * 100) ||
        (r.amount !== jobs[id].wage * 100 && returns.has(r.id))
      )
        return false
    }
    return true
  }
  function valid(s: State) {
    const p = s.workshopShift
    if (!validReceipts(s)) return false
    if (p === undefined) return true
    if (
      !p ||
      typeof p !== 'object' ||
      Array.isArray(p) ||
      !Number.isSafeInteger(p.at) ||
      p.at < 0 ||
      p.at > s.t ||
      s.mode !== 'city' ||
      s.inside ||
      busy(s)
    )
      return false
    if (p.id === 'owner') return validOwner(s, p)
    if (p.id === 'roadside') return validRoad(s, p)
    const q = current(s)
    if (
      ![3, 4].includes(Object.keys(p).length) ||
      Object.keys(p).some((k) => !['prefix', 'at', 'id', 'steps'].includes(k)) ||
      (Object.hasOwn(p, 'prefix') && !Number.isInteger(p.prefix)) ||
      s.job ||
      !q ||
      s.loc !== 0 ||
      deps.Metabolism.locked(s) ||
      !deps.W.service({ ...s, t: p.at }, 0, 7, 19) ||
      s.t >= closeAt(p.at) ||
      p.at + (p.prefix === -1 ? q.estimate : 15 + q.start.moves * 2 + q.parts.length) * 60 > closeAt(p.at) ||
      receipts(s).some((r) => r.id === q.stamp)
    )
      return false
    const u = replay(p, q)
    return !!u && s.t === p.at + u.minutes * 60 && s.workMinutes >= u.minutes
  }
  function proceed(s: State, p: Owner | Roadside, a: string, b: string, api: Actions) {
    if (a === 'quit' && !signed(p) && !b) return 1
    const { owner, slot, size, snag, marks, extra } = order(s, p)
    const route: Record<Phase, [string, Phase?, string?, string?]> = {
      review: [
        'strike',
        'quote',
        b === 'shop' ? 'shop' : String(extra),
        '这项确实要用。门边换垫，还得调合页和锁扣。',
      ],
      sight: ['trace', extra >= 0 ? 'review' : 'quote', String(slot), '这边纸条夹得紧。另一处的蓝印浅。'],
      arrived: ['inspect', 'quote'],
      quote: ['authorize', 'opened'],
      opened: ['install', 'installed', String(size), '这件和旧件的尺寸不一样。比比钢印。'],
      installed: ['secure', 'repaired', String(slot), '工灯照空了。看看师傅手里哪边还松着。'],
      repaired: owner ? ['push', snag ? 'snag' : 'pushed'] : ['verify', 'checked'],
      snag: ['correct', 'pushed', String(1 - slot), '这边已经贴紧了，纸条夹在另一头。'],
      pushed: ['verify', 'checked'],
      checked: ['collect'],
    }
    const [action, next, value = '', note] = route[p.phase]
    api.assert(a === action, '请核对检修单。')
    api.assert(b === value, note || '检修单上没有这个项目。')
    if (a === 'collect') return 5
    assertRule(next)
    const before = marks[p.phase],
      after = marks[next]
    assertRule(before !== undefined && after !== undefined)
    const elapsed = after - before
    p.phase = next
    return elapsed
  }
  function service(s: State, a: string, b: string, api: Actions) {
    const { price, total, shop } = garage(s)
    const p = s.workshopShift
    let elapsed = 2
    if (a === 'inspect') {
      const reason = ownerIssue(s)
      api.assert(!reason && !b, reason || '验车单上没有这个项目。')
      s.workshopShift = { id: 'owner', zone: s.loc, door: s.door, at: s.t, phase: 'sight' }
    } else {
      api.assert(p && valid(s) && p.id === 'owner', '还没开验车单。')
      elapsed = proceed(s, p, a, b, api)
      if (a === 'authorize') api.counter(s, repairLabel(s), price)
    }
    api.advance(s, elapsed)
    if (s.mode !== 'city' || s.parking?.hold || deps.Parking.impounded(s)) {
      delete s.workshopShift
      if (s.mode === 'city') api.note(s, '撤下验车单', '车场来收车了，工位空了下来。')
      return
    }
    if (a === 'inspect') api.note(s, '接车验门', shop + '塞了两张试纸，门边抹上蓝油。')
    if ((a === 'trace' || a === 'strike') && p?.id === 'owner' && p.phase === 'quote')
      api.note(
        s,
        '验车报价',
        shop + '查了门框、锁扣和合页。调门共 ¥' + price + '，含验车用时 ' + total + ' 分钟。'
      )
    if (a === 'authorize') api.note(s, '尾门开工', shop + '拆下了旧隔垫，收讫 ¥' + price + '。')
    if (a === 'secure') {
      api.note(s, '调门完工', shop + '调平了合页，挪正锁扣，补了点白脂。尾门留着等你试。')
    }
    if (a === 'correct') api.note(s, '挑开门封', shop + '翻出卷边，试纸终于能夹紧了。')
    if (a === 'verify') {
      api.note(s, '试锁', '轻推一声脆响。再往外拉，门纹丝不动。')
    }
    if (a === 'collect' || a === 'quit') {
      delete s.workshopShift
      if (a === 'collect') {
        s.door = 0
        api.note(s, '取回车钥匙', shop + '抹掉门边的蓝油。尾门只响了一声，锁舌滑进了槽里。')
      } else api.note(s, '撤下验车单', '报价单折了两折，车钥匙原样拿回来，没收钱。')
    }
  }
  function finish(s: State, q: Ticket, u: Progress, api: Actions) {
    const bonus = u.clean && !again(s, q) ? 3 : 0
    const amount = (q.wage + bonus) * 100
    api.assert(api.L.earn(s.l, q.stamp, wageLabel(q.car), amount, s.t), '这张工单已经结过了。')
    if (!s.workDays.includes(dayOf(s))) s.workDays.push(dayOf(s))
    api.settle(s)
    api.note(s, '交车 · ' + q.car, '“' + q.reply + '” 工钱 ¥' + q.wage + (bonus ? '，一次验收奖 ¥3' : '') + '。')
  }
  function act(s: State, a: string, b = '', api: Actions) {
    api.assert(typeof a === 'string' && typeof b === 'string', '工单上没写这一项。')
    let p = s.workshopShift,
      q,
      u
    if (a === 'call' || p?.id === 'roadside') return dispatch(s, a, b, api)
    if (a === 'inspect' || p?.id === 'owner') return service(s, a, b, api)
    if (a === 'take') {
      q = ticket(s, b)
      const reason = issue(s, q)
      api.assert(!reason && q, reason)
      p = s.workshopShift = { at: s.t, id: q.id, steps: [], prefix: -1 }
    } else {
      api.assert(p && valid(s), '工位上没有这张单。')
      q = current(s)
      u = replay(p, q)
      p.prefix ??= p.steps.length
      api.assert(q && u && work(q, u, a, b), '工具没卡进槽里，看看台上的刻线。')
      p.steps.push([a, b])
    }
    const start = s.t
    const min = duration(a)
    const span = Math.min(min * 60, closeAt(p.at) - start)
    s.labor = 'inside'
    api.timed(s, 'workMinutes', span / 60, loads[a])
    delete s.labor
    const completed = a === 'deliver' && u?.passed && s.t === start + min * 60
    if (s.mode !== 'city' || a === 'quit' || s.t >= closeAt(p.at) || completed) {
      delete s.workshopShift
      if (s.mode !== 'city') return
      if (completed && u) return finish(s, q, u, api)
      const reason = a === 'quit' ? '把手里的工具归了位。' : '十九点，气泵停了。'
      api.note(s, '交还工位', reason + '没交车，这单没结钱。')
    } else if (a === 'take') api.note(s, '接单 · ' + q.car, q.guest + '说，“' + q.line + '”')
    else if (a === 'diagnose' && u?.diagnosed) api.note(s, '查车 · ' + q.title, q.spots[q.fault] + '。' + q.intro)
    else if (a === 'test' && u?.passed) api.note(s, '试车 · ' + q.title, q.done)
    else if (a === 'test' && u) {
      api.note(s, '返工 · ' + q.title, u.error)
      s.history[s.history.length - 1].workshopReturn = q.stamp
    }
  }
  return Object.freeze({
    jobs,
    ids,
    cells,
    directions,
    slides,
    ticket,
    current,
    open,
    issue,
    ownerIssue,
    roadside,
    garage,
    receipts,
    again,
    check,
    radius,
    hint,
    replay,
    duration,
    tools,
    toolFor,
    order,
    valid,
    act,
  })
}
export type WorkshopApi = ReturnType<typeof createWorkshop>
