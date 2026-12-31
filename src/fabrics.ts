import {
  article,
  installed,
  layers,
  namedTextiles,
  panel,
  piece,
  panels,
  receiveWall,
  textiles,
  validTextiles,
  wallPlan,
  type Textiles,
} from './bedding.ts'
import { fitLinen, replaceBedding } from './fitout.ts'
import type { WorldState } from './state'

export type Wardrobe = Textiles & {
  attire?: string
  bedding?: string
  rack?: Record<string, number>
}
type State = WorldState & Wardrobe & { physio?: { wet: number } }
type Form = 'roll' | 'upright' | 'folded'
type Material = [
  name: string,
  price: number,
  form: Form | 'coat',
  tag: string,
  bulk: number,
  warmth: number,
  uptake: number,
  drying: number,
  loss: number,
  wind: number,
]
type Ui = {
  label(this: void, v: string): string
  line(this: void, k: string, v: string): string
  row(this: void, cmd: string, name: string, detail: string, duration: string): string
  note(this: void, v: string): string
}
type Dependencies = {
  shopKeys(s: State): string[]
  shop(s: State, id: string): { stock: number; price: number }
  zoneName(zone: number): string
  meter(s: State): { bed: string; coat: string }
}
const stock: Record<string, Material> = {
  jacket: ['加绒外套', 169, 'coat', '聚酯纤维抓绒 · 网眼里布', 270, 5, 0.8, 1.6, 0.36, 0.36],
  quilted: ['旧式棉袄', 89, 'coat', '纯棉面布 · 棉絮填充 · 双排扣', 530, 7, 1.72, 0.43, 0.88, 0.61],
  wool: ['海员短呢', 289, 'coat', '羊毛 80% · 锦纶 20% · 开衩下摆', 470, 6, 1.02, 0.68, 0.32, 0.67],
  down: ['轻型羽绒服', 375, 'coat', '鸭绒填充 · 锦纶压线 · 无帽', 135, 9, 0.99, 0.37, 0.95, 0.51],
  shell: ['码头连帽衫', 199, 'coat', '涂层涤纶 · 热封接缝 · 薄网衬', 155, 2, 0.28, 1.9, 0.21, 0.98],
  bag: ['化纤睡袋', 145, 'roll', '涤纶中空棉 · 双向拉链', 230, 6, 0.7, 1.5, 0.32, 0.73],
  mat: ['厚床垫和棉被', 360, 'upright', '纯棉布套 · 棉花絮片', 610, 12, 1.62, 0.49, 0.88, 0.64],
  flat: ['侧翻床和薄被', 465, 'folded', '羊毛混纺 · 悬空床板', 360, 9, 1.08, 0.78, 0.35, 0.6],
  duvet: ['羽绒睡袋', 445, 'roll', '鸭绒填充 · 防钻绒面料', 175, 14, 0.96, 0.4, 0.94, 0.77],
  felt: ['厚垫与羊毛毡', 335, 'upright', '羊毛毡 · 可拆单层毯', 580, 10, 1.1, 0.67, 0.26, 0.6],
}
const samples = Object.fromEntries(
  Object.entries(stock).map(([id, [name, price, form, tag, bulk, warmth, uptake, drying, loss, wind]]) => [
    id,
    { id, name, price, form, tag, bulk, warmth, uptake, drying, loss, wind },
  ])
)
const bare = { id: 'none', name: '无', warmth: 0, uptake: 1, drying: 1, loss: 0, wind: 0, bulk: 0 }
const accessories: Record<string, [string, number, string]> = {
  pouch: ['卷口防潮袋', 46, '透明夹网布 · 双重封边'],
  cloth: ['擦水布', 12, '超细纤维 · 蜂窝纹'],
  lamp: ['检修灯', 38, '铁丝护笼 · 带线 6 米'],
  shelf: ['壁挂层板', 66, '旧货架拆件 · 一对角撑'],
  boots: ['防水工靴', 59, '橡胶底 · 帆布里衬'],
  wrap: ['零裁隔热垫', 85, '5 ㎡ · 铝膜压棉 · 局部衬垫'],
  mesh: ['架空隔潮网', 75, '聚丙烯 · 三维编织'],
}
const catalog: Record<string, [string, number, string, string | number]> = Object.fromEntries(
  Object.values(samples).map((x) => [
    x.id,
    [x.name, x.price, x.form === 'coat' ? 'coat' : 'bed', x.form] satisfies [string, number, string, string],
  ])
)
for (const [id, [name, price]] of Object.entries(accessories)) catalog[id] = [name, price, 'gear', 1]
for (const item of textiles) catalog[item.id] = [item.name, item.price, 'cm' in item ? 'bed' : 'panel', item.slot]
const depot = [
  ['cloth', 'quilted', 'lamp', 'shelf', 'wrap'],
  ['shell', 'pouch', 'cloth'],
  ['quilted', 'wool', 'felt', 'mesh', 'cloth'],
  ['down', 'duvet', 'pouch', 'shell'],
  ['quilted', 'mesh', 'cloth', 'pouch', 'boots', 'lamp', 'shelf', 'wrap'],
  ['felt', 'cloth', 'mesh'],
  ['shell', 'wool', 'cloth', 'pouch'],
  ['duvet', 'down', 'wool'],
  ['quilted', 'wool', 'cloth'],
  ['felt', 'quilted', 'down', 'duvet'],
  ['down', 'pouch', 'cloth'],
  ['mesh', 'shell', 'pouch'],
]
for (const zone of [0, 2, 4, 5, 9]) depot[zone].push(...textiles.map((x) => x.id))
const gear = ({ gear }: State) => ({
  pouch: !!gear?.pouch,
  cloth: !!gear?.cloth,
  lamp: !!gear?.lamp,
  shelf: !!gear?.shelf,
  boots: !!gear?.boots,
  wrap: !!gear?.wrap,
  mesh: !!gear?.mesh,
})
const coat = (s: State) => (s.items?.jacket ? samples[s.attire || 'jacket'] : bare)
const layout: Record<string, Form> = { bag: 'roll', mat: 'upright', flat: 'folded' }
function bed(s: State) {
  if (s.linen) {
    const item = layers(s.linen)
    return s.bed === 'mat' ? item : { ...item, warmth: 0 }
  }
  const form = s.bed === 'removed' ? s.bed : layout[s.bed] || s.bed
  const current = s.bedding ? samples[s.bedding] : undefined
  const x =
    current?.form === form
      ? current
      : form === 'removed'
        ? undefined
        : samples[{ roll: 'bag', upright: 'mat', folded: 'flat' }[form]]
  return !x ? bare : layout[s.bed] ? x : { ...x, warmth: 0 }
}
const owns = (s: State, k: string) =>
  article(k)
    ? installed(s, k)
    : Object.hasOwn(accessories, k)
      ? !!s.gear?.[k]
      : samples[k]?.form === 'coat'
        ? coat(s).id === k || Object.hasOwn(s.rack || {}, k)
        : bed(s).id === k
function change(s: State, id: string) {
  const worn = coat(s)
  const wet = s.rack?.[id] || 0
  s.rack ||= {}
  if (worn !== bare) s.rack[worn.id] = s.physio?.wet || 0
  delete s.rack[id]
  s.items.jacket = true
  s.attire = id
  if (s.physio) s.physio.wet = wet
}
function buyLinen(s: State, ids: readonly string[]) {
  const v = { top: 0, base: 0, ...s.linen }
  for (const id of ids) {
    const item = piece(id)
    if (!item) return '货架上找不到这款寝具。'
    v[item.slot] = id
    if (item.slot === 'quilt') v.top = 0
    else v.base = 0
  }
  const problem = fitLinen(s, v)
  if (problem) return problem
  delete s.bedding
  delete s.items.bag
  if (s.cabin) s.cabin.bedding = Math.max(v.top, v.base)
  return ''
}
function buy(s: State, id: string, qty = 1) {
  const item = article(id)
  if (item) return 'mm' in item ? receiveWall(s, item, qty) : buyLinen(s, [id])
  const x = samples[id]
  if (!x) {
    s.gear ||= {}
    s.gear[id] = true
  } else if (x.form === 'coat') change(s, id)
  else {
    const problem = replaceBedding(s, x.form)
    if (problem) return problem
    delete s.linen
    s.bedding = id
    delete s.items.bag
    if (s.cabin) s.cabin.bedding = 0
  }
  return ''
}
function valid(s: State) {
  return (
    validTextiles(s) &&
    (!s.wallPad || s.garage?.type !== 'none') &&
    (!s.linen ||
      (!s.bedding &&
        (s.bed === 'mat' || s.bed === 'upright') &&
        (s.cabin?.bedding ?? 0) === Math.max(s.linen.top, s.linen.base))) &&
    (!s.attire || (s.items.jacket && samples[s.attire]?.form === 'coat')) &&
    (!s.bedding || bed(s).id === s.bedding) &&
    Object.entries(s.rack || {}).every(
      ([id, wet]) =>
        samples[id]?.form === 'coat' && coat(s).id !== id && Number.isFinite(wet) && wet >= 0 && wet <= 100
    ) &&
    Object.entries(s.gear || {}).every(([id, yes]) => Object.hasOwn(accessories, id) && yes === true)
  )
}
function tag(id: string) {
  const item = article(id)
  if (item) return item.label
  const x = samples[id]
  return x ? x.tag + ' · ' + x.bulk + ' g/m²' : accessories[id]?.[2] || ''
}
function wardrobe(s: State, { label, line, row, note }: Ui) {
  const worn = coat(s),
    cover = bed(s)
  return (
    (worn === bare ? '' : label('身上') + line(worn.name, tag(worn.id))) +
    (s.linen || cover === bare ? '' : line(cover.name, tag(cover.id))) +
    textiles
      .filter((item) => installed(s, item.id))
      .map((item) =>
        'mm' in item
          ? row(
              'cabin:strip:' + item.id,
              item.name,
              '四壁满贴 · ' + item.label,
              '揭下 ' + wallPlan(s, item).min / 2 + ' 分钟'
            )
          : line(item.name, item.label)
      )
      .join('') +
    (s.wallStock
      ? label('墙贴余料') +
        panels
          .filter((p) => s.wallStock?.[p.id])
          .map((p) => {
            const { held, old, reason, min, units } = wallPlan(s, p)
            return reason
              ? line(p.name, held + ' ㎡ · ' + reason)
              : row(
                  'cabin:line:' + p.id,
                  '满贴' + p.name,
                  '现有 ' +
                    held +
                    ' ㎡ · 用 ' +
                    units +
                    ' ㎡' +
                    (old ? ' · 拆下原有的' + old.name : ' · 贴两侧、前隔板和尾门'),
                  min + ' 分钟'
                )
          })
          .join('')
      : '') +
    Object.keys(s.gear || {})
      .map((id) => line(accessories[id][0], tag(id)))
      .join('') +
    (Object.keys(s.rack || {}).length
      ? label('衣架') +
        note('换下的衣物留在车厢。潮衣得晾一晾。') +
        Object.entries(s.rack || {})
          .map(([id, wet]) =>
            row(
              'wear:' + id,
              samples[id].name,
              tag(id) + ' · ' + (wet > 55 ? '湿重' : wet > 15 ? '有潮气' : '摸着干爽'),
              '换穿 5 分钟'
            )
          )
          .join('')
      : '')
  )
}
function airing(s: State) {
  if (!s.rack) return
  for (const id of Object.keys(s.rack || {})) {
    const humid = Math.min(1, (s.cabin?.bedding || 0) / 100)
    s.rack[id] *= Math.exp(-0.058 * samples[id].drying * (1 - 0.8 * humid))
  }
}
export function createFabrics(deps: Dependencies) {
  function consult(s: State, q: string) {
    const requested = namedTextiles(q)
    const named = [
      ...requested,
      ...Object.values(samples).filter(
        (x) => q.includes(x.name) && !requested.some((t) => t.name.includes(x.name))
      ),
    ]
    const section = /床垫|床褥/.test(q)
      ? 'mattress'
      : /隔音棉|吸音棉/.test(q)
        ? 'sound'
        : /墙贴|保暖毯/.test(q)
          ? 'warm'
          : /被子|被芯|冬被|厚被|薄被/.test(q)
            ? 'quilt'
            : ''
    const bedQuestion =
      !!section ||
      named.some((x) => !('form' in x) || x.form !== 'coat') ||
      /睡袋|棉被|羊毛毡|床垫|铺盖|中空棉|寝具/.test(q)
    if (
      !bedQuestion &&
      !named.length &&
      !/衣服|外套|衣袖|湿衣|换衣|晾衣|棉袄|羽绒服|该穿|怎么穿衣|抓绒|羊毛衫|短呢|衣物|连帽衫|穿哪|穿什么/.test(q)
    )
      return null
    if (/多少钱|有货|标价|哪.*买|怎么买|价格|报价/.test(q)) {
      const sold = deps.shopKeys(s)
      const matches = textiles
        .filter(
          (t) =>
            t.slot === section &&
            (!/厚被|冬被/.test(q) || /冬被|特暖|厚被/.test(t.name)) &&
            (!/薄被/.test(q) || /薄被|凉被/.test(t.name)) &&
            sold.includes(t.id)
        )
        .sort((a, b) => a.price - b.price)
      const options = (
        named.length
          ? named
          : section
            ? matches
            : Object.values(samples).filter((x) => (x.form !== 'coat') === bedQuestion && sold.includes(x.id))
      ).slice(0, 3)
      const list = options.map((x) => {
        if (!sold.includes(x.id)) return x.name + '不在这里的货单上'
        const offer = deps.shop(s, x.id)
        return x.name + (offer.stock ? ' ¥' + offer.price + (panel(x.id) ? '/㎡' : '') : '已卖完')
      })
      return {
        text: deps.zoneName(s.loc) + '。' + (list.join('，') || '这边没有合适的货') + '。',
        book: bedQuestion ? 'c40' : 't24',
        bedQuestion,
      }
    }
    const worn = coat(s)
    const meter = deps.meter(s)
    const wet = /湿|淋|晾|潮|干得[快慢]|怎么干|汗[水湿]|换洗/.test(q)
    const layer = (id: string) => samples[id].name
    const advice = (text: string, book: string) => ({ text, book, bedQuestion })
    if (bedQuestion) {
      const own = bed(s)
      const condition = own !== bare ? '手上这套' + own.name + '，摸着' + meter.bed + '。' : ''
      if (wet && !/哪|选|对比|比较/.test(q))
        return advice(
          condition + '被面干了，再摸摸底下贴着车板的那面。底下也得晾，湿着卷回去，里层的水就留在袋里了。',
          't64'
        )
      if (/羊毛毡|棉被|床垫/.test(q))
        return advice(
          condition + '厚棉被摊干的时候很暖，吸了水却重，晾干得等。羊毛毡没那么蓬松，稍微沾潮时还能多留些暖意。',
          't18'
        )
      return advice(
        condition +
          layer('duvet') +
          '干着更暖，蓬松的填充一旦湿成团，晾起来费工夫。' +
          layer('bag') +
          '好干些。夜里车窗挂水、白天没地方晒，就得把这件事算进去。',
        'c40'
      )
    }
    if (wet && !/哪|选|对比|比较/.test(q)) {
      const dry = Object.keys(s.rack || {}).find((id) => (s.rack?.[id] ?? 0) <= 15)
      const now = worn !== bare ? '这件' + worn.name + '，袖口' + meter.coat + '。' : ''
      return advice(
        now +
          (dry ? '衣架上还有件干的' + layer(dry) + '，先换上。' : '先找个能避风的地方，有干衣就换下来。') +
          '晾的时候翻开里子，袖子别塞在口袋里。',
        't64'
      )
    }
    if (/棉袄|羽绒服/.test(q))
      return advice(
        '干着穿，' +
          layer('down') +
          '比这件棉袄更暖。棉袄便宜，可淋过雪以后，棉絮吸了水会很重。羽绒打湿也会瘪，得留出晾干的地方。',
        't35'
      )
    if (/海员|短呢|羊毛/.test(q))
      return advice('羊毛短呢沾点潮还能留些暖意，晾干却慢。衣摆是开衩的，站风口要留意下摆。', 't16')
    if (/风|连帽|抓绒/.test(q))
      return advice(
        '抓绒里头能留住空气，迎风有点漏。码头连帽衫有涂层，挡风多，里面只有薄网衬。站岗和来回搬货，穿同一件感觉会差很多。',
        't24'
      )
    return advice(
      (worn === bare ? '' : '你穿着' + worn.name + '，袖口' + meter.coat + '。') +
        '先想想下一班是在风口站，还是搬货出汗。前者看挡风和里衬，后者还要看散班以后衣服能不能晾干。',
      't24'
    )
  }
  return {
    coat,
    bed,
    gear,
    owns,
    buy,
    buyLinen,
    catalog,
    depot,
    valid,
    tag,
    change,
    wardrobe,
    airing,
    consult,
  }
}
export type FabricsApi = ReturnType<typeof createFabrics>
