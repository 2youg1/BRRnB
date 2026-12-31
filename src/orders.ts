import { WorldSeed } from './seeds.ts'
import { day, H, D, period } from './calendar.ts'
import { forecast } from './forecast.ts'
import { Districts, type Contract } from './districts.ts'
import { Shangnanze as C } from './city.ts'
import { hasPressure } from './pressures.ts'
import type { WorldState as State } from './state'
import type { Freight } from './work-state'
import type { createMarket } from './market'
import type { createSupply } from './supply'
import type { DispatchApi } from './dispatch'
import type { GarageApi } from './garage'

const seedAt = WorldSeed.at
type Ticket = [...Contract, type: Exclude<Freight['type'], 'supply'>, pro?: boolean]
type Services = {
  Market: Pick<ReturnType<typeof createMarket>, 'freight'>
  Garage: Pick<GarageApi, 'model'>
  Supply: Pick<ReturnType<typeof createSupply>, 'assignment'>
  Dispatch: Pick<DispatchApi, 'freight'>
}
export const workSinceRest = (s: State) => {
  let min = 0
  for (let i = s.trail.length - 1; i >= 0; i--) {
    const v = s.trail[i]
    if (v.end <= s.lastRest || v.end <= s.t - D) break
    if (v.kind === 'work') min += (v.end - v.start) / 60
  }
  return min
}
export function createOrders({ Market, Garage, Supply, Dispatch }: Services) {
  return (s: State): Freight[] => {
    const d = day(s),
      w = forecast(s)
    const wage = (seedAt(s.seed, d + 300, 'work.wage') % 41) - 20
    const holiday = d === 72 || d === 73
    const batch: Ticket[] = [
      ['海产返箱', 1, 5, 6, 17, 2, 165 + wage, 25, 0, 140, '筐底带冰水，回程空箱。', 'fish'],
      ['客房布草', 2, 3, 6, 11, 2, 221 + wage, 30, 0, 165, '白床单 16 包，干厢无异味，现场验厢。', 'clean'],
      ['仪器送检', 0, 4, 8, 16, 2, 308 + wage, 50, 3, 205, '两扇尾门试锁，途中不得拆封。', 'lock'],
      ['站前搬家', 4, 2, 9, 19, 3, 230 - wage, 28, 0, 195, '三笼家什，不能叠放。', 'move'],
      ['商场撤柜', 3, 5, 14, 21, 2, 196 - wage, 25, 1, 150, '西门卸货台。纸箱，不防水。', 'move'],
      ['南线整车', 5, 3, 6, 16, 3, 366 + wage, 60, 7, 270, '专线，铝框封签，七天后回款。', 'lock', true],
    ]
    if (holiday) batch.splice(2, 2)
    if (w.storm) batch.splice(0, 1)
    if (!holiday) batch.push(...C.routes(d, wage, w.storm, s.seed))
    const shifts = C.shifts
    const [start, finish] = shifts[s.loc]
    const local: Ticket[] = [
      [
        [
          '街边理货',
          '分拣海产',
          '分装布草',
          '商场补货',
          '行李转运',
          '货场理货',
          '点验焊材',
          '客房换季',
          '校车跟班',
          '菜场卸货',
          '行李分流',
          '样品贴标',
        ][s.loc] ?? Districts.all[s.loc - 12].shift,
        s.loc,
        s.loc,
        start,
        finish,
        0,
        86 + (s.items.gloves ? 14 : 0),
        0,
        0,
        225,
        '在这里理货，车留原地。现结。',
        'local',
      ],
    ]
    if (!holiday)
      local.push([
        '印务送样',
        4,
        3,
        8,
        16,
        1,
        108 + Math.trunc(wage / 2),
        18,
        0,
        78,
        '站前印务点装一笼彩样，从商场西门交货。',
        'print',
      ])
    const list: Freight[] = batch
      .concat(local)
      .map(([name, from, to, open, close, count, gross, cost, delay, duration, desc, type, pro]) => {
        const id = d + ':' + type + ':' + (type === 'local' ? 'all' : from)
        const market = count ? Market.freight(s, from, to, gross, pro) : { gross, text: '本地日结' }
        return {
          id,
          name,
          from,
          to,
          open,
          close,
          count,
          gross: market.gross,
          cost,
          delay,
          duration,
          desc: market.text + '。' + desc,
          type,
          pro: !!pro,
          deadline: period(s) + close * H,
        }
      })
      .filter((j) => !s.done.includes(j.id) && s.t < j.deadline)
    const car = Garage.model(s) !== 'none'
    const refill = Supply.assignment(s)
    if (refill && s.t < refill.deadline) list.push(refill)
    const spent = workSinceRest(s)
    return list
      .filter((j) => !s.missedJobs?.includes(j.id) && (car || !j.count) && Dispatch.freight(s, j).open)
      .map((j) => {
        if (j.count) {
          j.duration += 12 * j.count
          if (hasPressure(s, 'checks')) {
            j.delay += 2
            j.desc += ' 纸联多查两天，结算日已顺延。'
          }
        }
        if (spent >= 180) {
          const relief = Math.max(0, Math.round((j.gross - j.cost) * 0.72))
          j.gross -= relief
          j.desc += ' 已干 ' + spent + ' 分钟，需与替班搭档分账，报价已减 ¥' + relief + '。'
        }
        return j
      })
  }
}
