import { day, minute } from './calendar.ts'
import { WorldSeed } from './seeds.ts'
import type { Forecast } from './climate'
import type { WorldState } from './state'
const seedAt = WorldSeed.at
export function forecast(s: Pick<WorldState, 't' | 'seed' | 'scenario'>, d = day(s)): Forecast {
  const phase = (seedAt(s.seed, 0, 'weather.phase') % 11) - 5
  const frost = Math.max(0, 1 - Math.abs(d - 65 - phase) / 9)
  const cycle = Math.cos((d + phase) / 2.8)
  const sky = seedAt(s.seed, d, 'weather.sky') % 100
  const baseHigh = Math.round(
    6 - 18 * Math.sin(((d - 1) / 125) * Math.PI) + cycle * 4 - frost * 11 + (sky % 5) - 2
  )
  const coldest = 65 + phase
  const distance = Math.abs(d - coldest)
  const high = distance < 5 ? Math.min(baseHigh, [-29, -27, -25, -24, -21][distance]) : baseHigh
  const storm = (sky < 15 && high < -5) || (s.scenario === 'ice' && d === 65)
  const washClosed = storm || (d > 1 && high < -16 && seedAt(s.seed, d - 1, 'weather.sky') % 100 < 15)
  const low = distance < 5 ? [-47, -43, -41, -38, -36][distance] : high - 8
  return {
    high,
    low,
    coldest,
    storm,
    washClosed,
    sky: storm ? '冻雨' : sky < 39 ? '小雪' : sky < 70 ? '多云' : '晴',
  }
}
export const station = { day, forecast, minute, seedAt }
