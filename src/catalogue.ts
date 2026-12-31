import { CityReading } from './books/city.ts'
import { CivicReading } from './books/civic.ts'
import { CreditReading } from './books/credit.ts'
import { DailyReading } from './books/daily.ts'
import { EffortReading } from './books/effort.ts'
import { HandsetReading } from './books/handset.ts'
import { LaborReading } from './books/labor.ts'
import { MealReading } from './books/meals.ts'
import { NoseReading } from './books/rhinitis.ts'
import { ShiftReading } from './books/shifts.ts'
import { SupplyReading } from './books/supply.ts'
import { TextileReading } from './books/textile.ts'
import { UrbanReading } from './books/urban.ts'
import { UtilityReading } from './books/utilities.ts'
import { WinterReading } from './books/winter.ts'
import { BodyEvidence } from './citations/body.ts'
import { CityEvidence } from './citations/city.ts'
import { CivicEvidence } from './citations/civic.ts'
import { CreditEvidence } from './citations/credit.ts'
import { EffortEvidence } from './citations/effort.ts'
import { HandsetEvidence } from './citations/handset.ts'
import { LaborEvidence } from './citations/labor.ts'
import { LivingEvidence } from './citations/living.ts'
import { MealEvidence } from './citations/meals.ts'
import { NoseEvidence } from './citations/rhinitis.ts'
import { SupplyEvidence } from './citations/supply.ts'
import { TextileEvidence } from './citations/textile.ts'
import { UrbanEvidence } from './citations/urban.ts'
import { UtilityEvidence } from './citations/utilities.ts'
import { WinterEvidence } from './citations/winter.ts'

export type Chapter = readonly [series: string, title: string, text: string]
export type Citation = readonly [
  title: string,
  url: `https://${string}`,
  text: string,
  tags: string,
  articles: string,
]

const writers: Record<string, readonly [string, readonly Chapter[]]> = {
  m: ['货架与路程', SupplyReading],
  t: ['衣物与床铺', TextileReading],
  c: ['天气与车居', CityReading],
  s: ['人和班次', ShiftReading],
  e: ['城市账本', UrbanReading],
  r: ['鼻尖的冬天', NoseReading],
  h: ['剩余一格', HandsetReading],
  u: ['停电以后的街坊', UtilityReading],
  q: ['歇工以后', EffortReading],
  f: ['欠条背面', CreditReading],
  k: ['寒气从哪儿来', WinterReading],
  l: ['工伤与轮班', LaborReading],
  v: ['谁能留下来', CivicReading],
  d: ['行李放哪儿', DailyReading],
  n: ['饭盒里的冬天', MealReading],
}
export const articles = Object.entries(writers).flatMap(([code, [section, list]]) =>
  list.map(([series, title, text], i) => ({
    code,
    section,
    series,
    title,
    text,
    id: code + String(i + 1).padStart(2, '0'),
  }))
)
const books = new Map(articles.map((a) => [a.id, a]))
export const find = (id: string) => books.get(id)
export const groups = Object.values(writers).map(([name]) => name)

const daily = new Map([
  ['夜间车能停在哪里', 'd01'],
  ['停车场里还有什么', 'd02'],
  ['休息点和工作安排', 'd03'],
  ['车位紧张时的决定', 'd04'],
  ['旅馆房间装得下多少饭', 'd05'],
  ['起雾之前的三个读数', 'd06'],
  ['连用数夜的睡袋', 'd07'],
  ['低温造成的暂时关机', 'd08'],
  ['接口液体检测', 'd09'],
  ['找工作的车费', 'd10'],
  ['车主知道得多一点', 'd11'],
  ['街景能记录哪些摊位', 'd12'],
])
export const catalog = [
  SupplyEvidence,
  LivingEvidence,
  BodyEvidence,
  CityEvidence,
  TextileEvidence,
  UrbanEvidence,
  NoseEvidence,
  HandsetEvidence,
  UtilityEvidence,
  EffortEvidence,
  CreditEvidence,
  WinterEvidence,
  LaborEvidence,
  CivicEvidence,
  MealEvidence,
]
  .flat()
  .map(([title, url, text, tags, ids], index) => ({
    title,
    url,
    text,
    tags: tags.split(' '),
    ids: ids.split(' ').concat(daily.get(title) ?? []),
    index,
  }))
export const related = (id: string) => catalog.filter((x) => x.ids.includes(id))
export type Source = (typeof catalog)[number]
