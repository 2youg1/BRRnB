import { H } from './calendar.ts'
import type { Forecast } from './climate'
import type { WorldState } from './state'

type State = Pick<WorldState, 'items' | 'garage' | 'curtain' | 'odor' | 't'>
type Conditions = Pick<Forecast, 'sky' | 'storm' | 'low'>

const labels = ['干爽', '帘脚微潮', '摸着发潮', '帘布湿重', '湿透了']
const warmth = [4, 3, 2, 1, 0]
const cleanup = [0, 0, 0, 15, 30]

function info(s: State) {
  const owned = !!s.items?.curtain
  const stored = s.garage?.type === 'none'
  const hung = owned && !stored && s.curtain?.hung === true
  const value = s.curtain?.damp ?? 0
  const damp = owned && Number.isInteger(value) ? Math.min(4, Math.max(0, value)) : 0
  return { owned, hung, damp, label: owned ? (stored ? '在车行寄存' : labels[damp]) : '没有保温帘' }
}

function action(s: State, cmd: string, weather: Conditions) {
  const { owned, hung, damp } = info(s)
  const denied = (error: string) => ({ error, min: 0, fee: 0, text: '', next: null })
  if (s.garage?.type === 'none')
    return denied(owned ? '保温帘还在车行，提车时一并取回。' : '没有车窗可以挂帘子。')
  if (!owned) return denied('车上还没有保温帘。')
  if (cmd === 'toggle') {
    const text = hung
      ? '卷起帘子，车窗外的街灯又露了出来。'
      : damp === 4
        ? '帘布还在滴水，今晚挡不住冷。'
        : '夜里用的帘子挂好了。帘脚有一小块旧补丁。'
    return { error: '', min: 10, fee: 0, text, next: { hung: !hung, damp } }
  }
  if (cmd !== 'dry' && cmd !== 'service') return denied('没有这项服务。')
  if (!damp) return denied('帘布摸着还干，不用再晾。')
  if (cmd === 'service') {
    return {
      error: '',
      min: 20,
      fee: 18,
      text: '烘干机停了。帘子轻了一截，摸不到水痕了。',
      next: { hung, damp: 0 },
    }
  }
  const hour = Math.floor(s.t / H) % 24
  if (!(hour >= 8 && hour < 16)) return denied('早上八点起能晾帘子，得在下午四点前挂出去。')
  const snow = weather.storm || weather.sky === '小雪' || weather.sky === '冻雨'
  const sun = !snow && weather.sky === '晴'
  const left = Math.max(0, damp - (snow ? 1 : sun ? 3 : 2))
  const place = snow ? '借了雨棚底下的一根绳。' : sun ? '晒到对楼的影子移过来。' : '风把帘布吹得一鼓一鼓的。'
  const result = ['帘布又干又轻。', '只剩帘脚有点潮。', '摸着还有点潮。', '掂了掂，帘布还是湿重的。']
  return { error: '', min: sun ? 60 : 90, fee: 0, text: place + result[left], next: { hung, damp: left } }
}

function plan(s: State, kind: string, weather: Conditions, wake: number) {
  const { owned, hung, damp } = info(s)
  if (!hung || kind === 'hotel' || !(wake > 0)) {
    return { bonus: 0, late: 0, text: '', next: owned ? { hung, damp } : null }
  }
  const long = wake >= 360
  const wet = weather.storm || s.odor === 1
  const gain = wake >= 120 && weather.low <= 0 ? (long && wet ? 2 : 1) : 0
  const after = Math.min(4, damp + gain)
  const late = cleanup[damp]
  let text = ''
  if (after > damp) {
    text = [
      '',
      '窗上的雾凝成小水珠，帘脚有点潮。',
      '手一捏，帘角的补丁暗了一圈。再用几晚就不挡冷了。',
      '帘子沉了。再挂一夜，早上得留点时间擦水。',
      '帘布湿透了。下次得先晾干才挡冷。',
    ][after]
  }
  if (late) text += '早上收拾帘子上的水，多用了 ' + late + ' 分钟。'
  return { bonus: warmth[damp], late, text, next: { hung, damp: after } }
}

function daytime(s: State) {
  const { hung, damp } = info(s)
  return hung ? warmth[damp] / 2 : 0
}
export const Thermal = Object.freeze({ info, action, plan, daytime })
