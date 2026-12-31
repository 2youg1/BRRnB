import { interior, cellCm } from './cargo-space.ts'
import type { DockVehicle } from './dock-state'
export type Linen = { quilt?: string; mattress?: string; top: number; base: number }
export type WallPad = { sound?: string; warm?: string; water: number; isolation?: number }
export type Textiles = { linen?: Linen; wallPad?: WallPad; wallStock?: Record<string, number> }
type Weave =
  'stripe' | 'check' | 'snow' | 'leaf' | 'wave' | 'diamond' | 'twill' | 'flower' | 'herring' | 'band' | 'dot'

const insulation: Record<string, [conductivity: number, permeability: number]> = {
  qSand: [0.049, 0.74],
  qLoft: [0.049, 0.72],
  qFluff: [0.05, 0.56],
  qPrint: [0.049, 0.7],
  qCool: [0.048, 0.87],
  qIce: [0.049, 0.6],
  qLyocell: [0.047, 0.83],
  qFeather: [0.053, 0.63],
  qCotton: [0.044, 0.71],
  qWool: [0.037, 0.94],
  qBlend: [0.049, 0.72],
  qSilk: [0.046, 0.83],
  qDown: [0.045, 0.86],
  qTwin: [0.049, 0.69],
  qWinter: [0.046, 0.74],
  qBat: [0.044, 0.55],
  qWarm: [0.049, 0.65],
  qLush: [0.047, 0.78],
  qPlume: [0.053, 0.6],
  qFleece: [0.042, 0.88],
  qPair: [0.047, 0.7],
  qJacquard: [0.049, 0.68],
  qDeep: [0.049, 0.62],
  qCloud: [0.049, 0.74],
  qArctic: [0.045, 0.8],
}
const cushioning: Record<string, number> = {
  mFoam: 0.49,
  mCoil: 0.38,
  mCoir: 0.32,
  mWash: 0.58,
  mSupport: 0.46,
  mQuilt: 0.57,
  mPocket: 0.69,
  mGel: 0.5,
  mEdge: 0.75,
  mLatex: 0.74,
  mFirm: 0.63,
  mDouble: 0.87,
  mPure: 0.84,
  mHybrid: 0.92,
}
function stock(
  id: string,
  slot: 'quilt' | 'mattress',
  name: string,
  price: number,
  mat: string,
  fill: string,
  cm: number,
  [warmth, uptake, drying, loss]: [number, number, number, number],
  flower: string,
  pattern: Weave,
  main: string,
  second: string,
  gloss: number,
  sku: string
) {
  const [conductivity, permeability] = insulation[id] ?? [0, 0]
  const resistance = conductivity ? (cm * 0.01) / conductivity : 0
  const label =
    mat +
    ' · ' +
    (fill ? (sku ? '填充 ' : '净重 ') + fill + ' g' : '厚 ' + cm + ' cm') +
    ' · ' +
    flower +
    (sku ? ' · ' + sku : '')
  return {
    id,
    slot,
    name,
    price,
    label,
    fill,
    cm,
    conductivity,
    permeability,
    cushioning: cushioning[id] ?? 0,
    warmth: resistance ? Math.round(0.35 * warmth + 8.9 * (1 - Math.exp(-resistance / 1.76))) : warmth,
    uptake,
    drying,
    loss,
    flower,
    pattern,
    main,
    second,
    gloss,
  }
}
export const bedding = [
  stock(
    'qSand',
    'quilt',
    '中空纤维薄被',
    39.99,
    '聚酯面 · 再生涤纶中空纤维',
    '300',
    2.2,
    [3, 0.55, 1.75, 0.35],
    '薄荷细条',
    'stripe',
    '86bcb2',
    'e2f1d3',
    0.12,
    '60594871'
  ),
  stock(
    'qLoft',
    'quilt',
    '涤棉中空暖被',
    99.99,
    '涤棉面 · 再生涤纶中空纤维',
    '840',
    5.5,
    [7, 0.78, 1.32, 0.42],
    '陶红窗格',
    'check',
    'bd564d',
    'ffe7b7',
    0.16,
    '50457978'
  ),
  stock(
    'qFluff',
    'quilt',
    '磨毛特暖被',
    99.99,
    '聚酯拉绒面 · 聚酯纤维',
    '1340',
    9,
    [9, 0.66, 1.11, 0.41],
    '雾蓝雪点',
    'snow',
    '83bbdb',
    'f5faf4',
    0.06,
    '30560472'
  ),
  stock(
    'qPrint',
    'quilt',
    '涤棉印花薄被',
    129,
    '涤棉面 · 再生涤纶中空纤维',
    '450',
    3.2,
    [4, 0.73, 1.56, 0.42],
    '灰白枝叶',
    'leaf',
    '909da5',
    'fffbee',
    0.16,
    '10607060'
  ),
  stock(
    'qCool',
    'quilt',
    '莱赛尔凉被',
    149,
    '莱赛尔面 · 90%涤纶 / 10%粘胶',
    '240',
    1.35,
    [2, 1.03, 1.23, 0.56],
    '柳青水纹',
    'wave',
    '81baa3',
    'd2efcf',
    0.46,
    '30602387'
  ),
  stock(
    'qIce',
    'quilt',
    '双面凉被',
    199,
    '尼龙混纺面 / 粘胶混纺里 · 聚酯纤维',
    '300',
    1.6,
    [2, 0.77, 1.44, 0.4],
    '冰蓝菱纹',
    'diamond',
    '508ec2',
    'beeafa',
    0.68,
    '90658197'
  ),
  stock(
    'qLyocell',
    'quilt',
    '莱赛尔混纺暖被',
    249,
    '涤纶莱赛尔面 · 60%中空涤纶 / 40%莱赛尔',
    '960',
    6,
    [7, 1.12, 1.02, 0.52],
    '松绿斜纹',
    'twill',
    '287674',
    '94caba',
    0.38,
    '00607249'
  ),
  stock(
    'qFeather',
    'quilt',
    '鸭毛暖被',
    299,
    '纯棉面 · 90%鸭毛 / 10%鸭绒',
    '970',
    6.8,
    [7, 1.17, 0.56, 0.74],
    '姜黄方格',
    'check',
    'd1933a',
    '805037',
    0.17,
    '10459026'
  ),
  stock(
    'qCotton',
    'quilt',
    '全棉絮被',
    349,
    '纯棉面 · 纯棉填充',
    '900',
    4.5,
    [7, 1.61, 0.53, 0.88],
    '胭脂小花',
    'flower',
    'af4155',
    'ffdfaa',
    0.09,
    '40535934'
  ),
  stock(
    'qWool',
    'quilt',
    '本色羊毛被',
    349,
    '未漂白棉面 · 纯羊毛',
    '920',
    5.2,
    [8, 1.12, 0.7, 0.29],
    '燕麦山纹',
    'herring',
    'd1b48a',
    '917159',
    0.08,
    '20557451'
  ),
  stock(
    'qBlend',
    'quilt',
    '六成绒暖被',
    499,
    '纯棉面 · 60%鸭绒 / 40%鸭毛',
    '500',
    7.6,
    [7, 1.02, 0.47, 0.86],
    '靛蓝星点',
    'snow',
    '385585',
    'f6d78d',
    0.2,
    '60458519'
  ),
  stock(
    'qSilk',
    'quilt',
    '桑蚕丝薄被',
    599,
    '提花棉面 · 纯桑蚕丝',
    '450',
    2.5,
    [4, 1.13, 0.78, 0.65],
    '浅杏缠枝',
    'leaf',
    'f3c6a8',
    'bc7565',
    0.42,
    '20503019'
  ),
  stock(
    'qDown',
    'quilt',
    '九成绒暖被',
    799,
    '提花棉面 · 90%鸭绒 / 10%鸭毛',
    '570',
    10.4,
    [8, 0.96, 0.41, 0.94],
    '奶白提花',
    'diamond',
    'f2ead6',
    'caa370',
    0.39,
    '70458038'
  ),
  stock(
    'qTwin',
    'quilt',
    '双层四季被',
    999,
    '纯棉面 · 60%鸭绒 / 40%鸭毛',
    '300 + 500',
    13.6,
    [10, 1.02, 0.37, 0.88],
    '海松宽条',
    'band',
    '26677c',
    'dfb975',
    0.22,
    '50458789'
  ),
  stock(
    'qWinter',
    'quilt',
    '桑蚕丝厚冬被',
    1999,
    '提花棉面 · 纯桑蚕丝',
    '1965',
    8.4,
    [10, 1.26, 0.43, 0.7],
    '绛紫团花',
    'flower',
    '774162',
    'e4b891',
    0.46,
    '50522926'
  ),
  stock(
    'qBat',
    'quilt',
    '棉花厚冬被',
    52,
    '聚酯面 · 棉花填充',
    '2500–3000',
    10.8,
    [10, 1.66, 0.4, 0.89],
    '焦糖麻花',
    'twill',
    'a76538',
    'ffe0a2',
    0.08,
    ''
  ),
  stock(
    'qWarm',
    'quilt',
    '涤棉特暖被',
    149,
    '涤棉面 · 再生涤纶中空纤维',
    '1500',
    10.2,
    [10, 0.84, 1.14, 0.44],
    '酒红雪绒',
    'snow',
    '982f3c',
    'f8d8bf',
    0.12,
    '20458427'
  ),
  stock(
    'qLush',
    'quilt',
    '莱赛尔特暖被',
    349,
    '涤纶莱赛尔面 · 60%中空涤纶 / 40%莱赛尔',
    '1500',
    10.6,
    [10, 1.14, 0.82, 0.55],
    '墨绿松林',
    'leaf',
    '204c42',
    '9ec793',
    0.25,
    '00607225'
  ),
  stock(
    'qPlume',
    'quilt',
    '鸭毛厚冬被',
    349,
    '纯棉面 · 90%鸭毛 / 10%鸭绒',
    '1440',
    11.7,
    [10, 1.24, 0.46, 0.79],
    '靛青鱼鳞波',
    'wave',
    '274475',
    '96c7d7',
    0.14,
    '00459282'
  ),
  stock(
    'qFleece',
    'quilt',
    '羊毛混纺冬被',
    349,
    '纯棉面 · 60%羊毛 / 40%中空涤纶',
    '1350',
    9.6,
    [10, 1.08, 0.85, 0.33],
    '麦金谷穗',
    'leaf',
    'd6b473',
    '795335',
    0.11,
    '60539498'
  ),
  stock(
    'qPair',
    'quilt',
    '莱赛尔双层冬被',
    399,
    '涤纶莱赛尔面 · 60%中空涤纶 / 40%莱赛尔',
    '510 + 960',
    13.2,
    [11, 1.1, 0.67, 0.54],
    '藕紫绣球',
    'flower',
    '805674',
    'f2c9d6',
    0.27,
    '70618640'
  ),
  stock(
    'qJacquard',
    'quilt',
    '提花中空厚被',
    399,
    '提花棉面 · 再生涤纶中空纤维',
    '1200',
    8.8,
    [9, 0.85, 1.19, 0.41],
    '月白连环',
    'diamond',
    'd6e4e9',
    '577994',
    0.26,
    '60636748'
  ),
  stock(
    'qDeep',
    'quilt',
    '提花中空特暖被',
    499,
    '提花棉面 · 再生涤纶中空纤维',
    '1650',
    12.6,
    [11, 0.93, 0.91, 0.45],
    '绯红菊瓣',
    'flower',
    'af4235',
    'fbd89a',
    0.28,
    '10636958'
  ),
  stock(
    'qCloud',
    'quilt',
    '六成绒厚冬被',
    799,
    '纯棉面 · 60%鸭绒 / 40%鸭毛',
    '850',
    13.8,
    [11, 1.03, 0.39, 0.9],
    '烟灰藤编',
    'herring',
    '727478',
    'ded6bb',
    0.17,
    '40458723'
  ),
  stock(
    'qArctic',
    'quilt',
    '九成绒厚冬被',
    1499,
    '提花棉面 · 90%鸭绒 / 10%鸭毛',
    '1050',
    16.2,
    [12, 1, 0.34, 0.96],
    '棕白千鸟格',
    'check',
    '68443a',
    'eedbc0',
    0.22,
    '80458325'
  ),
  stock(
    'mFoam',
    'mattress',
    '单层海绵垫',
    299,
    '硬型 · 聚氨酯海绵 25 kg/m³',
    '',
    10,
    [4, 0.72, 1.23, 0.39],
    '湖蓝细条',
    'stripe',
    'c6deeb',
    '5586ac',
    0.12,
    '80480859'
  ),
  stock(
    'mCoil',
    'mattress',
    '连簧床垫',
    399,
    '加硬 · 波纳尔弹簧 / 聚氨酯海绵',
    '',
    17,
    [3, 0.85, 1.08, 0.46],
    '灰蓝菱格',
    'diamond',
    'c6d8e2',
    '53708b',
    0.19,
    '40453589'
  ),
  stock(
    'mCoir',
    'mattress',
    '椰棕复合垫',
    499,
    '超硬 · 40%椰壳纤维 / 60%涤纶毡 · 海绵层',
    '',
    8,
    [3, 1.23, 0.62, 0.51],
    '藤黄人字',
    'herring',
    'ecdbb7',
    '997047',
    0.06,
    '60569536'
  ),
  stock(
    'mWash',
    'mattress',
    '绗缝海绵垫',
    499,
    '硬型 · 聚氨酯海绵 28 kg/m³ / 可洗绗缝套',
    '',
    12,
    [5, 0.9, 1.01, 0.45],
    '云白小格',
    'check',
    'f6ebdc',
    'ab8878',
    0.14,
    '70568635'
  ),
  stock(
    'mSupport',
    'mattress',
    '高弹海绵床褥',
    599,
    '高弹聚氨酯海绵 30 kg/m³ / 可拆套',
    '',
    5,
    [3, 0.69, 1.46, 0.37],
    '苔绿针织',
    'twill',
    'dae5c9',
    '598468',
    0.12,
    '40563333'
  ),
  stock(
    'mQuilt',
    'mattress',
    '涤棉连簧床垫',
    599,
    '加硬 · 涤棉面 / 海绵 / 波纳尔弹簧',
    '',
    18,
    [4, 1.03, 0.88, 0.55],
    '蓝灰波纹',
    'wave',
    'e1e9ea',
    '7494a2',
    0.18,
    '20470245'
  ),
  stock(
    'mPocket',
    'mattress',
    '薄款袋簧床垫',
    699,
    '加硬 · 独立袋簧 / 38 kg/m³ 海绵',
    '',
    16,
    [4, 0.72, 1.02, 0.46],
    '米白立条',
    'band',
    'efeadb',
    '897b69',
    0.14,
    '70558207'
  ),
  stock(
    'mGel',
    'mattress',
    '凝胶记忆床褥',
    799,
    '记忆海绵 / 相变凝胶涂层 / 聚乙烯混纺面',
    '',
    4.5,
    [3, 0.56, 1.26, 0.37],
    '冰川波纹',
    'wave',
    'c9eef2',
    '3a91a8',
    0.41,
    '10566149'
  ),
  stock(
    'mEdge',
    'mattress',
    '满幅袋簧床垫',
    799,
    '加硬 · 边到边独立袋簧 / 双密度海绵',
    '',
    20,
    [4, 0.83, 1.01, 0.44],
    '靛青细格',
    'check',
    'd2e0ec',
    '46639b',
    0.22,
    '00470072'
  ),
  stock(
    'mLatex',
    'mattress',
    '五区乳胶垫',
    999,
    '中等硬度 · 五区天然乳胶 / 聚酯面',
    '',
    8,
    [4, 0.64, 1.31, 0.35],
    '豆绿点纹',
    'dot',
    'e6eedc',
    '759775',
    0.22,
    '50547516'
  ),
  stock(
    'mFirm',
    'mattress',
    '分区袋簧床垫',
    1299,
    '超硬 · 分区袋簧 / 厚海绵层',
    '',
    24,
    [5, 0.75, 0.91, 0.4],
    '远山蓝斜纹',
    'twill',
    'dce8ed',
    '455e76',
    0.21,
    '30569991'
  ),
  stock(
    'mDouble',
    'mattress',
    '双层袋簧床垫',
    1499,
    '加硬 · 七区双层 S 形袋簧 / 海绵层',
    '',
    28,
    [5, 0.82, 0.86, 0.43],
    '藏青人字',
    'herring',
    'd4e2ee',
    '334b69',
    0.25,
    '30470396'
  ),
  stock(
    'mPure',
    'mattress',
    '厚款乳胶垫',
    1799,
    '中等硬度 · 五区天然乳胶 / 聚酯面',
    '',
    12,
    [5, 0.73, 1.17, 0.33],
    '浅茶菱纹',
    'diamond',
    'f8e6cc',
    'bb8961',
    0.26,
    '30547517'
  ),
  stock(
    'mHybrid',
    'mattress',
    '乳胶袋簧床垫',
    1799,
    '加硬 · 3 cm 乳胶层 / 分区独立袋簧',
    '',
    25,
    [5, 0.68, 0.96, 0.38],
    '深海宽条',
    'band',
    'cde7e6',
    '2f666e',
    0.28,
    '20552104'
  ),
]
function pad(
  id: string,
  slot: 'sound' | 'warm',
  name: string,
  price: number,
  mat: string,
  mm: number,
  main: string,
  second: string,
  effect: number,
  uptake: number,
  drying: number
) {
  return { id, slot, name, price, label: mat, mm, main, second, effect, uptake, drying }
}
export const panels = [
  pad(
    'aButyl',
    'sound',
    '丁基复合隔音棉',
    74.67,
    '华饰 · 丁基橡胶 / 合成高分子 · 8 mm',
    8,
    '47545b',
    '98afac',
    0.14,
    0.65,
    1.3
  ),
  pad('aWave', 'sound', '背胶声学棉', 32, '声帝 · 30 mm 声学棉 · 背胶', 30, '394459', '8694a8', 0.28, 1.55, 0.65),
  pad(
    'aRubber',
    'sound',
    '橡胶阻尼隔音棉',
    68,
    '平静 · 丁基阻尼层 / 自粘吸声棉 · 17 mm',
    17,
    'cac9b2',
    '576359',
    0.36,
    1.12,
    0.86
  ),
  pad(
    'aLight',
    'sound',
    '超薄多效隔音棉',
    158,
    '3M · Super Silent 多效声学材料 · 6 mm',
    6,
    'becfcd',
    '2f5b67',
    0.31,
    0.52,
    1.42
  ),
  pad(
    'wBlack',
    'warm',
    '薄黑自粘保暖毯',
    10.38,
    '亿派 · 黑色背胶保温棉 · 5 mm',
    5,
    '393e45',
    '897759',
    0.038,
    0.1,
    1.06
  ),
  pad(
    'wFoil',
    'warm',
    '双铝箔保暖毯',
    16.9,
    '双面铝箔 / 珍珠棉 · 8.5 mm',
    8.5,
    'b3bec3',
    '65777b',
    0.074,
    0.16,
    0.74
  ),
  pad(
    'wGray',
    'warm',
    '灰毡自粘保暖毯',
    17.51,
    '亿派 · 灰色背胶保温棉 · 10 mm',
    10,
    '8d8c85',
    '4e5657',
    0.088,
    0.18,
    0.93
  ),
  pad(
    'wIvory',
    'warm',
    '米白加厚保暖毯',
    35.11,
    '亿派 · 米白背胶保温棉 · 30 mm',
    30,
    'dfcfae',
    '8f6843',
    0.142,
    0.25,
    0.7
  ),
  pad(
    'wBubble',
    'warm',
    '气泡反射保温膜',
    3,
    '利超 · 镀铝膜 / 聚乙烯气泡 · 高 4 mm',
    4,
    'b4d0dc',
    '4c7694',
    0.029,
    0.09,
    0.56
  ),
  pad(
    'wCell',
    'warm',
    '闭孔橡塑保温棉',
    7.5,
    '裕美斯 · 背胶闭孔发泡橡塑 · 10 mm',
    10,
    '3e5755',
    '81a494',
    0.067,
    0.12,
    0.79
  ),
  pad(
    'wWool',
    'warm',
    '羊毛毡保暖毯',
    40.68,
    '羊毛毡 · 织带包边 · 8 mm',
    8,
    'bd7657',
    'e6c595',
    0.095,
    0.88,
    0.67
  ),
  pad('wCork', 'warm', '软木卷保温贴', 43, '卓森 · 软木卷材 · 10 mm', 10, 'c9925e', '80502f', 0.101, 0.28, 1.16),
]
export type BeddingItem = (typeof bedding)[number]
export type WallItem = (typeof panels)[number]
export const textiles = [...bedding, ...panels]
const longNamesFirst = [...textiles].sort((a, b) => b.name.length - a.name.length)
export function namedTextiles(q: string) {
  const found = new Set<(typeof textiles)[number]>()
  for (let i = 0; i < q.length;) {
    const t = longNamesFirst.find((item) => q.startsWith(item.name, i))
    if (t) found.add(t)
    i += t?.name.length ?? 1
  }
  return [...found]
}
const byId = new Map(textiles.map((item) => [item.id, item]))
export const article = (id?: string) => (id ? byId.get(id) : undefined)
export function piece(id?: string) {
  const item = article(id)
  return item && 'cm' in item ? item : undefined
}
export function panel(id?: string) {
  const item = article(id)
  return item && 'mm' in item ? item : undefined
}
export function installed(s: Textiles, id: string) {
  const item = article(id)
  if (!item) return false
  return ('cm' in item ? s.linen?.[item.slot] : s.wallPad?.[item.slot]) === id
}
const amount = (n: number) => Number.isFinite(n) && n >= 0 && n <= 100
export function validTextiles({ linen, wallPad, wallStock }: Textiles) {
  if (
    wallStock !== undefined &&
    (!wallStock ||
      typeof wallStock !== 'object' ||
      Array.isArray(wallStock) ||
      !Object.entries(wallStock).every(([id, n]) => !!panel(id) && Number.isSafeInteger(n) && n > 0))
  )
    return false
  if (
    linen !== undefined &&
    (!linen ||
      (!linen.quilt && !linen.mattress) ||
      (linen.quilt === undefined ? linen.top !== 0 : piece(linen.quilt)?.slot !== 'quilt') ||
      (linen.mattress === undefined ? linen.base !== 0 : piece(linen.mattress)?.slot !== 'mattress') ||
      !amount(linen.top) ||
      !amount(linen.base))
  )
    return false
  return (
    wallPad === undefined ||
    !!(
      wallPad &&
      (wallPad.sound || wallPad.warm) &&
      (wallPad.sound === undefined || panel(wallPad.sound)?.slot === 'sound') &&
      (wallPad.warm === undefined || panel(wallPad.warm)?.slot === 'warm') &&
      amount(wallPad.water) &&
      (wallPad.isolation === undefined ||
        (!!wallPad.sound &&
          Number.isSafeInteger(wallPad.isolation) &&
          wallPad.isolation >= 0 &&
          wallPad.isolation < isolationLimit))
    )
  )
}
export const foldPitch = (v?: Linen) => (v ? (piece(v.mattress)?.cm ?? 0.8) / 100 + 0.003 : 0.097)
export const sleeperCm = 29
export function bedHeight(v?: Linen, folded = false) {
  if (!v) return
  const core = piece(v.mattress)?.cm ?? 0.8
  const quilt = piece(v.quilt)?.cm ?? 0
  return Math.ceil(folded ? core * 3 + quilt + 2 : core + Math.max(14, quilt) + 2)
}

export function layers(linen: Linen) {
  const items = [piece(linen.quilt), piece(linen.mattress)].filter((x) => x !== undefined)
  const total = (key: 'warmth' | 'uptake' | 'drying' | 'loss') => items.reduce((sum, x) => sum + x[key], 0)
  const mean = (key: 'uptake' | 'drying' | 'loss') => total(key) / Math.max(1, items.length)
  return {
    id: 'linen',
    name: items.map((x) => x.name).join(' / '),
    warmth: total('warmth'),
    uptake: mean('uptake'),
    drying: mean('drying'),
    loss: mean('loss'),
    bulk: 0,
    wind: 0,
  }
}
export function mattressComfort(v: Linen | undefined) {
  const pad = piece(v?.mattress)
  if (!v) return undefined
  if (!pad) return 0.12
  return pad.cushioning * (1 - 0.0065 * v.base)
}
export function dryLinen(s: Textiles, dose: number) {
  const v = s.linen
  if (!v) return 0
  v.top = Math.max(0, v.top - dose * (piece(v.quilt)?.drying ?? 1))
  v.base = Math.max(0, v.base - dose * (piece(v.mattress)?.drying ?? 1))
  return Math.max(v.top, v.base)
}
export const wallHeight = (type: DockVehicle) => (type === 'long' ? 1.94 : 1.78)
export function wallQuote(p: WallItem, type: DockVehicle = 'thin') {
  const { length, width } = interior('removed', 'none', type)
  const area = ((2 * (length + width) * cellCm) / 100) * wallHeight(type)
  const units = Math.ceil(area)
  const price = wallPrice(p, units)
  const min = Math.ceil(area / 5) * 20
  const detail = '四壁 ' + area.toFixed(2) + ' ㎡ · 满贴用 ' + units + ' ㎡ · 施工 ' + min + ' 分'
  return { area, units, price, min, detail }
}
export const rollLimit = 20
export const swatch: Record<string, string> = {
  aButyl: '指节敲上去，铁皮的颤音短了一点。',
  aWave: '棱纹又厚又软。隔板后的人声听不清字了，棱缝容易藏水。',
  aRubber: '沉甸甸的两层。隔壁车点火只剩一点闷响，安静得让人发闷。',
  aLight: '薄纤维一松手就回弹。隔着它，外头的喇叭声像退远了一条街。',
  wBlack: '薄薄一层黑棉，弯到门角也能贴牢。',
  wFoil: '两面覆着铝箔，沿边按下去，里面的泡棉沙沙作响。',
  wGray: '灰毡表面起绒，按住一会儿就有了掌心的温度。',
  wIvory: '掌心陷进厚棉里，松手后，菱格慢慢鼓回来。',
  wBubble: '圆鼓鼓的气泡排得很密。手一转，亮光就沿着铝膜滚过去。',
  wCell: '摸起来细密光滑。指甲掐出一道月牙，松手就弹平了。',
  wWool: '捏起毡边能看见卷曲的羊毛，贴着手背有点扎。',
  wCork: '浅褐色木粒压成了卷，切口有股淡淡的木头味。',
}

export const wallPrice = (p: WallItem, n: number) => (Math.round(p.price * 100) * n) / 100
export function wallPlan(s: Textiles & { garage?: { type: DockVehicle } }, p: WallItem) {
  const type = s.garage?.type
  const q = wallQuote(p, type === 'none' ? 'thin' : type)
  const held = s.wallStock?.[p.id] ?? 0
  const old = panel(s.wallPad?.[p.slot])
  const shortage = Math.max(0, q.units - held)
  const reason =
    type === 'none'
      ? '车已交回车行。'
      : old?.id === p.id
        ? '已经贴满了。'
        : shortage
          ? '还差 ' + shortage + ' ㎡ 同款材料。'
          : ''
  return { ...q, held, old, shortage, reason }
}
export function rollSpace(s: Textiles, p: WallItem) {
  return Math.min(rollLimit, Number.MAX_SAFE_INTEGER - (s.wallStock?.[p.id] ?? 0))
}
export function receiveWall(s: Textiles, p: WallItem, n: number) {
  if (!Number.isSafeInteger(n) || n <= 0) return '按整平方米裁料。'
  if (n > rollSpace(s, p)) return '这卷材料装不下了。'
  const stock = (s.wallStock ??= {})
  stock[p.id] = (stock[p.id] ?? 0) + n
  return ''
}
export function applyWall(s: Textiles, p: WallItem, units: number) {
  const stock = s.wallStock
  if (!stock || !(stock[p.id] >= units)) return false
  stock[p.id] -= units
  if (!stock[p.id]) delete stock[p.id]
  if (!Object.keys(stock).length) delete s.wallStock
  const w = (s.wallPad ??= { water: 0 })
  w[p.slot] = p.id
  return true
}
export const isolationLimit = 3600 * 1200
export function wallEffect(w: WallPad | undefined, slot: 'sound' | 'warm') {
  if (!w) return 0
  return (panel(w[slot])?.effect ?? 0) * (1 - 0.006 * w.water)
}
export const dampSeam = (water: number) =>
  water >= 65 ? '下沿鼓起了水囊' : water >= 24 ? '压缝渗水' : water >= 5 ? '接缝摸着潮' : '接缝干爽'
