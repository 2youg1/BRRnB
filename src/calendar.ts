import type { WorldState } from './state'

type Moment = Pick<WorldState, 't'>

export const H = 3600
export const D = 24 * H
export const end = 100 * D
export const day = (s: Moment) => Math.min(100, Math.floor(s.t / D) + 1)
export const minute = (s: Moment) => Math.floor((s.t % D) / 60)
export const period = (s: Moment) => Math.floor(s.t / D) * D
export const pad = (n: number) => String(n).padStart(2, '0')
export const hm = (m: number) => pad(Math.floor(m / 60)) + ':' + pad(m % 60)
export const clock = (t: number) => hm(Math.floor((t % D) / 60))

const winterStart = Date.UTC(2030, 10, 12)
export function date(t: number) {
  const d = new Date(winterStart + t * 1000)
  return {
    year: d.getUTCFullYear(),
    md: pad(d.getUTCMonth() + 1) + '月' + pad(d.getUTCDate()) + '日',
    week: '周' + '日一二三四五六'[d.getUTCDay()],
  }
}
export const when = (t: number) => date(t).md + ' ' + clock(t)
export const holidays = { 43: '平安夜', 51: '元旦', 72: '除夕', 73: '春节', 85: '立春', 87: '元宵', 100: '雨水' }
export const officeClosing = 600
export const officeStart = officeClosing - 60
export const officeLeft = (s: Moment) => Math.max(0, officeClosing - minute(s))
export const openingMinutes = Object.freeze({
  morning: 483,
  commute: 485,
  meeting: 505,
  agenda: 522,
  roster: 530,
  result: 535,
  kick: officeClosing,
  return: 602,
  door: 622,
  locked: 623,
  call: 624,
  reply: 625,
})
export type OpeningScene = keyof typeof openingMinutes
