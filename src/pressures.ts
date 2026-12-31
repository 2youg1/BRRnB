import { D, H, end, date as calendarDate } from './calendar.ts'
import type { WorldState as State, Seed, SeedApi } from './state'

type Ui = {
  label(s: string): string
  tag(s: string): string
  note(s: string): string
  line(title: string, text: string): string
}
type Bulletin = readonly [weight: number, days: number, title: string, body: string, after: string, link: string]
const types = {
  lanes: [
    16,
    30,
    '煤车优先通行',
    '北线煤车编队占道。远途可能绕行，改道的汽车另收 ¥3，出发前看路牌。',
    '路障撤了。煤车留下的两条黑印，一直延伸到桥头。',
    'atlas',
  ],
  overnight: [
    14,
    29,
    '夜间场地改租',
    '本市车场开始加收除雪附费。夜泊另加 ¥7，日票也随价调整。',
    '春季费率表贴上去了。旧的胶印还在。',
    'parking',
  ],
  catering: [
    13,
    28,
    '菜窖进水',
    '仓库半夜抢运。菜果到货少了，现货加价。仍营业的食堂照旧供应。',
    '第一车苹果运进仓。表皮有一点磕伤，摊主把它们摆成了字。',
    'supply',
  ],
  checks: [
    12,
    32,
    '异地票据抽查',
    '跨区货主改为核验纸联。交货后多等两天才能结款，在装货单上看新日期。',
    '核验台的号码牌被人撕了下来，换成了日历。',
    'receipts',
  ],
  reroute: [
    12,
    31,
    '工装出入新规',
    '统一查验工作服，连不接待客人的工位也查袖口。现场理货照旧。',
    '检查员把折叠桌扛上车。门卫室门口留下一圈日晒的印子。',
    'dispatch',
  ],
  rent: [
    10,
    28,
    '短租集体调价',
    '招待所取消长住折扣。散客每 24 小时多付 ¥38，冬季回执暂不受影响。',
    '招待所又把旧价牌拿出来了。',
    'rest',
  ],
  station: [
    10,
    30,
    '线路限容',
    '租共享充电宝加收 ¥4，排队估计要多等二十来分钟。楼内插座仍按座位收费。',
    '借还点旁临时接的线收走了，墙面留着四个孔。',
    'battery',
  ],
  coldchain: [
    9,
    33,
    '海关查验积压',
    '取暖包到货预计慢一天，进货价上涨。线上线下同一批货。',
    '新一批包装上盖着蓝色放行章。',
    'supply',
  ],
  linen: [
    8,
    30,
    '热水分时',
    '洗护门店缩减水量。外套和车厢清洗都排起了队，去之前看取件时间。',
    '街角的排水沟又冒出了白气。',
    'dispatch',
  ],
  docks: [
    6,
    0,
    '旧港散工席撤销',
    '港区留下的临时工位收回一部分。海产、焊材和舷窗三处以后每批少发一班工票。',
    '',
    'jobs',
  ],
  tariff: [
    5,
    0,
    '旧卡转出企业套餐',
    '运营商清空了厂里的优惠名单。以后每次新订阅或补差都收 ¥3 的通道费。',
    '',
    'plans',
  ],
  lease: [5, 0, '沿街柜台改签', '代收信箱不再由邮局补贴。后续每期多付 ¥22。已有回执照常使用。', '', 'dispatch'],
  permits: [
    9,
    26,
    '车场拆分早晚班',
    '日票换成单班票。新登记只认 8 小时，旧票仍看原来的到期时间。',
    '两班管理员又共用一本账，日票恢复 12 小时。',
    'parking',
  ],
  stubs: [
    8,
    31,
    '商圈联票清账',
    '夜泊抵扣只收满 ¥30 的新小票。零买仍可临停，手上已经记下的抵扣照算。',
    '旧的小票机又接通了停车场。满 ¥10 可以抵夜泊。',
    'parking',
  ],
  yards: [
    7,
    24,
    '闲置场地堆雪',
    '推雪车把厂外空地和废晒场围起来了。新找车位时没有空场可进，之前停进去的车不用立刻挪。',
    '白线外侧露出几块深灰色地砖，围挡开始往回收。',
    'parking',
  ],
  preorders: [
    9,
    28,
    '团餐厂先供夜校',
    '四处便当厂要先留足夜校的晚饭，再给分店装车。分店补得慢，厂区柜台仍卖现货。',
    '夜校收回饭卡，便当厂又给分店多装了几筐。',
    'supply',
  ],
  cracked: [
    7,
    27,
    '蛋筐改用薄纸托',
    '新纸托挡不住颠簸。分店开门前要挑掉破壳的蛋，昨晚剩的未必还在。产地自提照旧。',
    '市集一摞摞收回旧筐，剩下的整蛋又能留到第二天。',
    'supply',
  ],
  relay: [
    9,
    26,
    '山路鲜货换车',
    '跑长线的菜、果、蛋要在中转棚交给小车。新发的货预计晚一天，在途车仍按原单走。',
    '中转棚里的纸箱清完了，鲜货车又能一趟开到门口。',
    'supply',
  ],
  kiosk: [
    7,
    0,
    '枢纽柜台续租',
    '东站、空港、雪线和环城四个客运点把房租摊进包装费。便当每组多收 ¥3，堂食不变。',
    '',
    'supply',
  ],
  weigh: [
    8,
    30,
    '进货复秤',
    '门店补货要先上地磅，再搬到窗口拆包核数。新挂出的补货单多占 35 分钟，手里的旧单照旧。',
    '复秤台挪到仓库里去了。门口又能边装边点数。',
    'supply',
  ],
  booths: [
    9,
    29,
    '展馆缩掉搭建夜班',
    '新湾、南湾、冰江、会展后街的布展工期一起收紧。新挂的临时班工钱、运价都往下压。',
    '展馆侧门亮了一串黄灯，夜班搭建车又在排队。',
    'market',
  ],
  ferries: [
    7,
    25,
    '客运改隔日直达',
    '东站等交通网点逢双号少一轮接驳。当天的工钱和运价跟着走低，单号照旧。',
    '接驳表补齐了被抽走的那一列。',
    'market',
  ],
  seals: [
    7,
    27,
    '封箱周转金减发',
    '仪器送检和专线铝封的周转补贴少了。差额看封箱单，已留的单不追扣。',
    '柜台改回原来的周转价，封箱师傅把半张收据压在玻璃底下。',
    'jobs',
  ],
  scales: [
    6,
    0,
    '港区开单另计',
    '渔港、造船港、粮仓、修造厂发出的普通货单，每趟扣 ¥12 开单费。专线和门店补货照旧。',
    '',
    'jobs',
  ],
} satisfies Record<string, Bulletin>
type PressureKey = keyof typeof types
const keysOfTypes = Object.keys(types) as PressureKey[]
export type Pressure = Readonly<{ key: PressureKey; at: number; until: number; permanent: boolean }>
const months = [
  [10, 20, 92],
  [39, 50, 82],
  [72, 80, 66],
]
function draw(seed: Seed, rand: SeedApi['at']) {
  const result: Pressure[] = []
  const keys = [...keysOfTypes]
  for (let i = 0; i < months.length; i++) {
    const [first, last, odds] = months[i]
    if (rand(seed, 397706 + i, 'pressures.chance') % 100 >= odds) continue
    const eligible = keys.filter((k) => types[k][1] || !result.some((e) => e.permanent))
    let ticket = rand(seed, 41579 + i, 'pressures.type') % eligible.reduce((n, k) => n + types[k][0], 0)
    const key = eligible.find((k) => (ticket -= types[k][0]) < 0)
    if (!key) throw new RangeError('事件权重表为空')
    keys.splice(keys.indexOf(key), 1)
    const start = first + (rand(seed, 475120 + i, 'pressures.date') % (last - first + 1))
    const at = (start - 1) * D + 6 * H
    const days = types[key][1]
    result.push({ key, at, until: days ? at + days * D : end, permanent: !days })
  }
  return result
}
const catalog = (s: State) => s.pressureTable || []
const current = (s: State, e: Pressure) => s.t >= e.at && s.t < e.until
export const hasPressure = (s: State, key: string) => catalog(s).some((e) => e.key === key && current(s, e))
const active = (s: State) =>
  catalog(s)
    .filter((e) => current(s, e))
    .map((e) => ({ ...e, title: types[e.key][2], text: types[e.key][3], link: types[e.key][5] }))
const watch: Partial<Record<PressureKey, string>> = {
  lanes: '北线要排煤车队，跑远路的留心绕行牌。',
  catering: '菜窖外架起了水泵，菜摊提醒这两天到货可能减少。',
  station: '借还点边贴出了限容预告，已有几台停机检修。',
  coldchain: '查验场外的货车排到了桥边，取暖包可能晚到。',
  linen: '热水管网准备检修，洗护门店开始分批接单。',
  yards: '推雪车在空地边拉了隔离绳，留意临时停车告示。',
  cracked: '鲜蛋开始换纸托，摊主说试送的几筐破了不少。',
  relay: '山路要换小车接驳，远处的鲜货可能晚到。',
}
const date = (t: number) => calendarDate(t).md
export function createPressures(info: (s: State) => number) {
  const outlook = (s: State, e: Pressure) =>
    e.permanent ? '本冬持续执行' : watch[e.key] && info(s) < 3 ? '等复开通知' : '预计至 ' + date(e.until)
  const preview = (e: Pressure) => watch[e.key] || date(e.at) + ' 早班起。' + types[e.key][3]
  function notices(s: State, begin: number) {
    const rows: { at: number; priority: number; title: string; text: string }[] = []
    for (const e of catalog(s)) {
      const [, , name, body, after] = types[e.key]
      const post = (at: number, priority: number, title: string, text: string) => {
        if (at > begin && at <= s.t) rows.push({ at, priority, title, text })
      }
      post(e.at - 2 * D, 1, name, preview(e))
      post(e.at, 2, name, body + ' ' + outlook(s, e) + '。')
      if (after) post(e.until, 0, name, after)
    }
    return rows.sort((a, b) => b.at - a.at || b.priority - a.priority)
  }
  function recent(s: State, begin: number) {
    const hit = notices(s, begin)[0]
    return hit ? { title: hit.title, text: hit.text } : null
  }
  function tick(s: State, api: { note(s: State, title: string, text: string): void }) {
    if (s.t % D !== 6 * H) return
    for (const hit of notices(s, s.t - 1)) api.note(s, hit.title, hit.text)
  }
  function valid(s: Pick<State, 'pressureTable'>) {
    const p = s.pressureTable
    return (
      p === undefined ||
      (Array.isArray(p) &&
        p.length <= months.length &&
        new Set(p.map((e) => e?.key)).size === p.length &&
        p.every(
          (e) =>
            !!e &&
            Object.hasOwn(types, e.key) &&
            Number.isSafeInteger(e.at) &&
            e.at >= 0 &&
            e.at < end &&
            e.until === (types[e.key][1] ? e.at + types[e.key][1] * D : end) &&
            e.permanent === !types[e.key][1]
        ))
    )
  }
  function view(s: State, ui: Ui) {
    const head = active(s)
      .map((e) => '<article>' + ui.label(e.title) + ui.tag(outlook(s, e)) + ui.note(e.text) + '</article>')
      .join('')
    const future = catalog(s)
      .filter((e) => e.at > s.t && e.at <= s.t + 2 * D)
      .map((e) => ui.line(types[e.key][2], watch[e.key] ? '留意变动' : date(e.at) + ' 早班起'))
      .join('')
    return head + future
  }

  return Object.freeze({ draw, valid, has: hasPressure, active, recent, view, tick, types })
}
