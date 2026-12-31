import type { WorldState as State, WorldEvent } from '../src/core'
import { required } from './service.ts'
import { runtime } from './game.ts'
const { Laundry, W } = runtime

function next(s: State): [string, (string | number)?] {
  const order = required(s.laundryShift)
  if (order.job !== 'self') throw Error('当前工单不是自助洗衣')
  const start = { ...s, t: order.at }
  const m = required(Laundry.machine(s, order))
  const key = m.key
  const step = m.stage
  if (step === 'bag') return [step, Laundry.dark(start, key)]
  if (!m.tags) return [step]
  if (step === 'rub') {
    const r = m.grit.find((k) => !k.tool && k.left) || m.grit.find((k) => k.left)
    if (!r) throw Error('没有待洗的污点')
    return [step, '' + r.tool + m.grit.indexOf(r) + r.dir]
  }
  if (step === 'load')
    return [
      step,
      key === 'uniform' ? Laundry.length(start) : m.balance ? Laundry.balance(start, key).fits[0] : '',
    ]
  if (step === 'wash') return [step, [m.wash, m.temp, Laundry.dose(m, m.temp)].join('.')]
  if (step === 'spin') return [step, ((m.spin.heavy + 3) % 6) + '.' + m.spin.limit]
  if (step === 'dry') return [step, m.dry + '.' + (m.wet[0] > m.wet[1] ? 'l' : m.wet[0] === m.wet[1] ? 'm' : 'r')]
  if (step === 'lint') return [step, m.lint]
  if (step === 'collect') return [step, m.number]
  return [step]
}
function service(s: State, key: string) {
  const events: WorldEvent[] = []
  let result = W.step(s, 'laundry', 'use', key)
  events.push(...result.events)
  while (!result.error && result.s.mode === 'city' && result.s.laundryShift) {
    s = result.s
    result = W.step(s, 'laundry', ...next(s))
    events.push(...result.events)
  }
  return { ...result, events }
}
export { next }
export default Object.assign(service, { next })
