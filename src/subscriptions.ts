import { D, end } from './calendar.ts'
import { hasPressure } from './pressures.ts'
import type { WorldState as State } from './state'

export const apps = {
  jobs: [
    '跑一趟',
    '招工',
    12,
    42,
    45,
    '今日散单，远程留单，可致电问工。',
    '周结专线，全城招工晨报与明日用工参考。',
    '七日工期、回执期限与跨区比价参考。',
  ],
  shop: [
    '邻里购',
    '购物',
    7,
    22,
    32,
    '外卖专送或拼送。商超满百送到楼下。',
    '商超每单少付 2 元打包费。查在途补给。',
    '查物流、库存和补货时间，连路费一起比价。',
  ],
  body: [
    '知身',
    '身体',
    4,
    16,
    25,
    '七项基础量表，记录三餐。',
    '全身读数、环境与趋势、腕带睡眠记录和七日电池分析。',
    '把近六小时的身体变化与所在街区、活动和气温放在一起回看，附馆藏摘录。',
  ],
  info: [
    '沧讯',
    '资讯',
    6,
    24,
    36,
    '本区气温、风力、湿度与降水，附新闻和桥况。',
    '七日天气、气压、紫外线与停业公告。',
    '十四日天气、分时预报、车内外温湿度对照与本地选读。',
  ],
  fun: [
    '林檎短剧',
    '娱乐',
    7,
    21,
    32,
    '连刷热门短剧，每天读一封港城来信。',
    '加开无声短片，配有文字剧照。',
    '往期来信和放映记录，随时重读。',
  ],
  bank: [
    '泽行',
    '金融',
    5,
    16,
    22,
    '随时查看收支、待结和欠款。',
    '手机申请周转款，随时提前结清。',
    '推演七日到账、工资代扣与账单扣款。',
  ],
} satisfies Record<
  string,
  [
    name: string,
    category: string,
    base: number,
    pro: number,
    install: number,
    first: string,
    second: string,
    third: string,
  ]
>
export type AppKey = keyof typeof apps
export const hasApp = (key: string): key is AppKey => Object.hasOwn(apps, key)
export const plans = Object.fromEntries(
  Object.entries(apps).map(([id, [, , base, pro, , first, second, third]]) => [
    id,
    ['Plus', 'Pro', 'Ultra'].map((name, i) => ({
      name,
      tier: i + 1,
      price: [base, pro, pro * 4][i],
      description: [first, second, third][i],
    })),
  ])
)
export const level = (s: State, k: string) => (s.subs[k]?.until > s.t ? s.subs[k].tier : 0)
export const terms = Object.freeze([
  Object.freeze({ days: 7, percent: 100, label: '原价' }),
  Object.freeze({ days: 30, percent: 90, label: '九折' }),
  Object.freeze({ days: 90, percent: 70, label: '七折' }),
])
export const subscriptionTerm = (s: State, k: string) => (level(s, k) ? (s.subs[k].days ?? 7) : 7)
export function subscription(s: State, k: string, tier: number, days: number = subscriptionTerm(s, k)) {
  const current = level(s, k),
    term = terms.find((x) => x.days === days)
  if (
    !term ||
    !Object.hasOwn(plans, k) ||
    !Number.isSafeInteger(tier) ||
    !plans[k][tier - 1] ||
    (current && days !== subscriptionTerm(s, k))
  )
    return null
  const until = current ? s.subs[k].until : s.t + days * D
  const seconds = until - s.t
  const priceAt = (t: number, percent = term.percent) =>
    t ? Math.round((plans[k][t - 1].price * percent * days) / 7) : 0
  const full = priceAt(tier)
  const service = current
    ? Math.max(
        1,
        Math.round((full * seconds) / (days * D)) - Math.round((priceAt(current) * seconds) / (days * D))
      )
    : full
  const toll = hasPressure(s, 'tariff') ? 300 : 0
  const amount = current >= tier ? 0 : service + toll
  return {
    tier,
    days,
    until,
    seconds,
    percent: term.percent,
    toll,
    amount,
    full,
    average: Math.round(full / days),
    saving: priceAt(tier, 100) - full,
    overhang: Math.max(0, until - end),
    upgrading: current > 0,
  }
}
export const planPrice = (s: State, k: string, tier: number, days?: number) =>
  (subscription(s, k, tier, days)?.amount ?? NaN) / 100
