import { WorldSeed } from './seeds.ts'
import { Shangnanze } from './city.ts'
import { Thermal } from './thermal.ts'
import { day, minute, date, clock, hm, H, D } from './calendar.ts'
import { assertRule as assert } from './rejection.ts'
import type { WorldState } from './state'
import type { PowerApi } from './power'

type State = WorldState & { indoor?: Record<number, { study?: number }> }
type Facility = 'bench' | 'desk' | 'dry' | 'job' | 'meal' | 'staff' | 'view'
type FloorRow = [
  level: string,
  name: string,
  start: number,
  finish: number,
  kind: Facility,
  text: string,
  fee?: number,
  min?: number,
]
type Visitor = { id: number; zone: number; name: string }
type Payment = (s: State, name: string, fee: number) => void
type Actions = {
  index(value: unknown): number
  advance(s: State, minutes: number): void
  pay: Payment
  counter?: Payment
  note(s: State, title: string, text: string): void
  pleasant(s: State): void
  eat(s: State, dish: string): void
}
const list: Record<number, [site: number, body: string, floors: FloorRow[]]> = {
  1: [
    0,
    '潮水把批发、零售和早餐分成三个钟点。散市后，楼梯上只剩一层冰屑。',
    [
      ['B1', '拍卖冷间', 3, 15, 'job', '冻货从背街进。围裙挂在秤钩下面。'],
      ['1F', '零售长廊', 0, 24, 'bench', '一长排翻板凳，等批发车的人先坐。', 0, 20],
      ['2F', '收市小灶', 10, 14, 'meal', '杂鱼豆腐锅', 8, 25],
      ['3F', '船行对账室', 5, 18, 'desk', '铁柜前有两只公用插座。', 3, 40],
      ['4F', '晒网天台', 6, 17, 'dry', '女儿墙上都是缆绳勒出来的沟。', 0, 45],
    ],
  ],
  3: [
    0,
    '客梯到不了卸货口。北侧楼梯穿过一道防火门，通往没有背景音乐的半栋楼。',
    [
      ['B2', '西门卸货台', 5, 24, 'job', '白线里面给货车，白线外面站着等领号的人。'],
      ['1F', '玻璃中庭', 0, 24, 'bench', '这里的长椅中间加了扶手。保安每半小时回来一次。', 0, 25],
      ['3F', '职工小灶', 10, 21, 'staff', '萝卜牛腩与杂粮饭', 6, 30],
      ['5F', '空中连廊', 10, 22, 'desk', '点一杯热茶，杯底的号码能开桌上的插座。', 19, 55],
      ['12F', '写字楼裙顶', 9, 18, 'view', '扶梯下是亮堂堂的假树，玻璃那边是真树，枝条已经秃了。', 0, 15],
    ],
  ],
  4: [
    0,
    '一号口开向商圈，零号口开向员工自行车棚。最后一班车开走，两边的门都还亮着。',
    [
      ['B2', '行包地道', 5, 21, 'job', '大件走铁坡，小件沿着墙根排。'],
      ['B1', '换乘厅', 0, 24, 'bench', '列车到站，座位就会空出来一轮。', 0, 35],
      ['1F', '晚点公告牌', 0, 24, 'view', '旅客围住一小块会变字的玻璃，谁也没说话。', 0, 20],
      ['2F', '候车夹层', 6, 23, 'desk', '租一个靠暖气的充电座。', 9, 65],
      ['3F', '夜车餐室', 18, 24, 'meal', '末班鸡蛋炒饭', 11, 20],
    ],
  ],
  5: [
    1,
    '路边一排车头都朝着出口。伙房看车流开锅，修车铺看天色关门。',
    [
      ['B1', '回单室', 0, 24, 'job', '窗口可领临时胸牌。'],
      ['1F', '过磅值班室', 0, 24, 'bench', '暖风机一转头，几十张过磅单就簌簌地响。', 0, 30],
      ['2F', '司机夜灶', 16, 24, 'staff', '白菜炖粉条和花卷', 5, 30],
      ['3F', '锅炉房隔间', 6, 23, 'dry', '烘帘架在回水管旁。', 8, 30],
      ['4F', '过境休息室', 0, 24, 'desk', '一杯大麦茶，一只不太牢靠的墙插。', 6, 55],
    ],
  ],
  7: [
    0,
    '临海一侧整面都是窗。后厨和客房之间只有一部推餐车用的小梯。',
    [
      ['B1', '宴会备餐间', 6, 22, 'job', '一桌十份，托盘沿黄线走。'],
      ['1F', '临街门廊', 0, 24, 'bench', '迎宾垫底下的暖气一直开着。', 0, 20],
      ['2F', '后厨拼桌', 11, 19, 'staff', '鱼片粥和煎饺', 7, 20],
      ['6F', '茶座', 8, 23, 'desk', '靠窗的插座要随茶点一起买。', 24, 70],
      ['9F', '观潮平台', 8, 18, 'view', '水上浮标亮一次，房间里的窗帘就白一次。', 0, 30],
    ],
  ],
  8: [
    0,
    '两层免费阅览席共用一张条。每轮 135 分钟，轮满后隔 45 分钟再登记。',
    [
      ['B1', '旧刊分拣间', 8, 19, 'job', '废纸和待修的书都绑红绳，结打在不同的地方。'],
      ['1F', '还书门厅', 0, 24, 'bench', '二十四小时自助还书。门斗里有张小凳。', 0, 20],
      ['2F', '公共自习区', 8, 21, 'desk', '长桌底下留着插座，读者可以自己接电。', 0, 90],
      ['3F', '馆员小食堂', 11, 14, 'staff', '蒸蛋与茄子饭', 4, 25],
      ['5F', '地方志阅览室', 9, 18, 'view', '翻到旧城航拍图，三号公寓脚下原来有一小片海。', 0, 50],
    ],
  ],
  10: [
    4,
    '到达层的躺椅总被占满。再往上走一层，每一张都得先付钱。',
    [
      ['B1', '场内器材室', 0, 24, 'job', '临时证只到这一层。跑道上的雪被风吹回玻璃。'],
      ['1F', '到达层', 0, 24, 'bench', '拖箱轮声滚过去，热风从身后的百叶窗吹出来。', 0, 40],
      ['2F', '机务餐厅', 5, 22, 'staff', '土豆烧鸡和紫米饭', 9, 20],
      ['3F', '出发层充电席', 0, 24, 'desk', '帘子一拉可以靠一会儿，里面有 USB 口。', 29, 90],
      ['4F', '送机平台', 6, 23, 'view', '尾灯越来越小，最后跟一颗星星重在一起。', 0, 35],
    ],
  ],
  11: [
    4,
    '布展车走地下，两层连桥把人流送向海边。展期结束，围栏就换个方向。',
    [
      ['B2', '布展车道', 6, 22, 'job', '货梯的门框上贴满过期的通行证。'],
      ['1F', '序厅', 0, 24, 'bench', '门口还留着去年的塑料凳。', 0, 25],
      ['2F', '散场餐车', 14, 20, 'meal', '咖喱土豆盖饭', 10, 20],
      ['3F', '媒体间', 9, 19, 'desk', '把导览押在桌上，可以借一根充电线。', 5, 60],
      ['5F', '海风连桥', 7, 18, 'view', '海岸的一排风机慢慢地搅着雾。', 0, 25],
    ],
  ],
}
const hubs = Object.fromEntries(
  Object.entries(list).map(([z, [site, body, rows]]) => [
    z,
    {
      site,
      body,
      name: Shangnanze.streets[Number(z)][site],
      floors: rows.map(([level, name, start, finish, kind, text, fee = 0, min = 0], id) => ({
        level,
        name,
        start,
        finish,
        kind,
        text,
        fee,
        min,
        id,
      })),
    },
  ])
)

type Floor = (typeof hubs)[string]['floors'][number]
type Gate = {
  publicDesk: boolean
  direct: boolean
  short?: boolean
  reason: string
  label: string
  admission: number
}
type Dependencies = {
  storm(s: State): boolean
  connected(s: State): boolean
  canCharge(s: State): boolean
  transfer: PowerApi['transfer']
  Benefits: { eligible(s: State): boolean; denied: string }
  Admission: {
    staff(s: State, zone: number): number
    plan(s: State, zone: number, floor: Floor, min: number, busy: boolean): Gate
    reading(s: State, id: number, at: number, busy: boolean, finish: number, min?: number): string
    arrive(s: State, id: number, gate: Gate): void
    occupy(s: State, min: number): void
  }
}
export function createBlocks(deps: Dependencies) {
  const here = (s: State, z: number) => (s.loc === z && s.inside?.zone === z ? s.inside.floor : -1)
  const socketIssue = (s: State) =>
    deps.connected(s)
      ? '还连着共享充电宝，先拔线才能用公用插座。'
      : !deps.canCharge(s)
        ? '手机接口未通过自检，只能坐一会儿。'
        : ''
  function plan(s: State, z: number, id: number, stairs = false) {
    const f = hubs[z].floors[id],
      now = here(s, z),
      dest = Number.parseInt(f.level.replace('B', '-'))
    const from = now < 0 ? 1 : Number.parseInt(hubs[z].floors[now].level.replace('B', '-'))
    const distance = Math.abs(from - dest) - (from * dest < 0 ? 1 : 0)
    const h = Math.floor(minute(s) / 60),
      d = day(s)
    const storm = deps.storm(s)
    const weekend = ['周六', '周日'].includes(date(s.t).week)
    const rush = [7, 8, 12, 17, 18].includes(h) || storm || (z === 3 && weekend)
    const duty = deps.Admission.staff(s, z)
    const service = id === 0 || (duty > s.t && f.kind === 'staff')
    const min = now === id ? 0 : distance === 0 ? 2 : stairs ? distance * 2 + 2 : service ? 5 : rush ? 18 : 6
    const at = s.t + min * 60,
      hour = Math.floor((at % D) / H)
    const access = duty > at
    const strain = stairs && min > 2 ? distance * 5 : 0
    const food = ['meal', 'staff'].includes(f.kind)
    const fromDock = (s.docks?.[z] ?? 0) > at
    const seated = now === id && (s.inside?.until ?? 0) > at && s.inside?.until === s.indoor?.[z]?.study
    const busy =
      z === 8 &&
      id === 2 &&
      !seated &&
      hour >= 9 &&
      hour < 17 &&
      (hour === 12 || storm || (weekend && [10, 15].includes(hour)))
    const gate = deps.Admission.plan(s, z, f, min, busy)
    const reading = gate.publicDesk ? deps.Admission.reading(s, id, at, busy, f.finish) : ''
    const reason =
      z === 8 && [2, 4].includes(id) && !deps.Benefits.eligible(s)
        ? deps.Benefits.denied
        : s.loc !== z
          ? '还没到这个街区。'
          : s.loaded
            ? '先签收手里的货。'
            : h < f.start
              ? hm(f.start * 60) + ' 开门。'
              : minute(s) + min >= f.finish * 60
                ? '到门口已过 ' + hm(f.finish * 60) + '，赶不上了。'
                : f.kind === 'staff' && !access
                  ? '门禁只认本楼近 24 小时的工牌或卸货回单。'
                  : now === id
                    ? ''
                    : gate.reason
    const limit =
      f.kind === 'job' || !f.min
        ? ''
        : minute(s) + min + f.min > f.finish * 60
          ? '快打烊了。'
          : s.stubs?.[z + '-' + id] === d
            ? '今天的票已用过。'
            : f.kind === 'dry' && !Thermal.info(s).damp
              ? '车上没有要晾的湿帘。'
              : gate.publicDesk
                ? deps.Admission.reading(s, id, at, busy, f.finish, f.min)
                : !f.fee && at + f.min * 60 > gate.admission
                  ? '这张条剩的时间不够，换下一轮。'
                  : f.kind === 'meal' &&
                      !fromDock &&
                      (WorldSeed.at(s.seed, z + d, 'blocks.meal', z, d) % 4 === 0 || hour >= f.finish - 1)
                    ? '最后一锅卖完了。今天还有货车来就再开一锅。'
                    : ''
    const seats = gate.publicDesk
      ? busy
        ? 0
        : 1 + (WorldSeed.at(s.seed, 290028 + d * 48 + hour * 2 + id, 'blocks.stock', d, hour, id) % 4)
      : null
    const text =
      gate.publicDesk && now !== id && !reason
        ? reading + (gate.short ? ' 咨询至 ' + clock(gate.admission) + '。' : '') ||
          '到馆预计有 ' + seats + ' 张空椅。阅览至 ' + clock(gate.admission) + '。'
        : !food && now !== id && !reason && !gate.direct && f.kind === 'bench'
          ? f.text + ' 这轮可坐到 ' + clock(gate.admission) + '。'
          : f.text
    const issue = f.kind === 'desk' && now === id ? socketIssue(s) : ''
    return {
      ...f,
      text: issue ? text + ' ' + issue : text,
      reason,
      gate,
      limit,
      reading,
      seats,
      access,
      peak: z === 8 && id === 2 ? busy : rush,
      service,
      stairs,
      strain,
      food,
      fromDock,
      travel: min,
    }
  }
  function act(s: State, cmd: string, a: unknown, b: unknown, api: Actions) {
    const { advance, pay, note, pleasant, eat } = api
    const z = s.loc
    const id = api.index(a)
    assert(hubs[z]?.floors[id], '这里没有这一层。')
    const f = plan(s, z, id, b === 'stairs')
    assert(!f.reason, f.reason)
    if (cmd === 'floor') {
      assert(f.travel > 0, '已经在这里。')
      s.effort = (s.effort || 0) + f.strain
      advance(s, f.travel)
      if (s.failure) return
      deps.Admission.arrive(s, id, f.gate)
      note(
        s,
        hubs[z].name,
        f.level +
          ' · ' +
          f.name +
          ' · ' +
          f.gate.label +
          (f.gate.direct ? '，只限办事。' : '至 ' + clock(f.gate.admission) + '。') +
          (f.strain
            ? '沿楼梯走，腿肚子绷得很紧。'
            : f.travel === 18
              ? '等了好几趟电梯。'
              : '门合上，街上的声音远了。')
      )
      return
    }
    assert(f.travel === 0 && f.min > 0, '先到这一层。')
    assert(!f.limit, f.limit)
    if (f.fee) (api.counter || pay)(s, f.name, f.fee)
    if (f.fee) deps.Admission.occupy(s, f.min + 10)
    s.stubs ??= {}
    s.stubs[z + '-' + f.id] = day(s)
    const seated = s.t
    const skipped = f.kind === 'desk' && socketIssue(s)
    advance(s, f.min)
    if (s.failure || s.mode === 'end') return
    const elapsed = Math.min(f.min, (s.t - seated) / 60)
    if (elapsed < f.min) return
    s.warmUntil = Math.max(s.warmUntil, s.t + 30 * 60)
    if (f.food) eat(s, f.text)
    let receipt = ''
    if (f.kind === 'desk') {
      if (!skipped && !socketIssue(s)) {
        const amount = deps.transfer(s.p, 10, elapsed)
        receipt = amount > 0 ? '公用插座 · 10 W，充入 ' + Math.round(amount) + ' mAh。' : '手机已满，拔下了线。'
      } else receipt = '没接墙上的插座。坐到这轮结束，收好手机。'
    }
    if (f.kind === 'dry') s.curtain = { hung: Thermal.info(s).hung, damp: 0 }
    if (f.kind === 'view' || f.kind === 'desk') pleasant(s)
    s.relax = Math.max(s.relax, Math.min(60, f.min))
    note(
      s,
      f.name,
      f.food
        ? '盘里只剩几粒米。吃的是' + f.text + '。'
        : f.kind === 'dry'
          ? '帘脚干透了。'
          : f.kind === 'desk'
            ? receipt
            : f.text
    )
  }
  const locations: Record<number, number> = {
    3: 0,
    5: 1,
    8: 2,
    10: 1,
    11: 0,
    18: 0,
    30: 1,
    36: 2,
    43: 3,
    54: 1,
    60: 4,
    76: 1,
    82: 1,
    87: 1,
    96: 1,
  }
  const floor = (p: Visitor) => hubs[p.zone]?.floors[locations[p.id]]
  function door(s: State, p: Visitor) {
    const f = floor(p)
    if (!f) return ''
    if (here(s, p.zone) !== f.id) return '到' + f.level + ' · ' + f.name + '找' + p.name + '。'
    return plan(s, p.zone, f.id).reason
  }
  return { hubs, plan, here, act, door, floor }
}
export type BlocksApi = ReturnType<typeof createBlocks>
