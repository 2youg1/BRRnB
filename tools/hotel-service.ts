import type { WorldState as State, WorldEvent, WorldCommand as Command } from '../src/core'
import { type TryStep, required } from './service.ts'
import { runtime } from './game.ts'
const { Inn, W, Winter } = runtime
function handles(s: State, ...[cmd, a, b]: Command) {
  return (
    (cmd === 'winter' && a === 'rent' && b === 'hotel') ||
    (cmd === 'sleep' && a === 'hotel') ||
    (cmd === 'room' && Winter.current(s)?.kind === 'hotel')
  )
}
function visit(start: State, step: TryStep, ...[cmd, a, b]: Command) {
  if (cmd !== 'winter' && cmd !== 'room' && cmd !== 'sleep') return false
  const rent = cmd === 'winter'
  let s = start
  const act = (action: string, value: string | number = '') => {
    if (s.mode !== 'city') return false
    const next = step(s, 'inn', action, value)
    if (!next) return false
    s = next
    return true
  }
  const move = () => {
    if (!act('bell')) return false
    if (required(s.innShift).stage === 'desk') {
      if (cmd === 'room') return false
      const chosen = Inn.profile(s, 2, s.t)
      if (!act('look', 2) || !act('flip') || !act('sign', chosen.num)) return false
    } else if (rent) return false
    if (rent) return true
    const p = Inn.profileHere(s)
    if (!act('door', p.num)) return false
    if (cmd === 'room') return act('page', 'glass') && act('sit', a ?? '')
    if (!required(s.innRoom).sealed && !(act('page', 'glass') && act('seal'))) return false
    if (!act('page', 'bed')) return false
    if (!required(s.innRoom).inspected && !act('inspect')) return false
    if (
      !required(s.innRoom).linen &&
      !p.fabric &&
      required(s.innRoom).until - s.t > 45 * 60 &&
      !act('linen', p.fold)
    )
      return false
    for (const i of [0, 1])
      if (required(s.innRoom).ends[i] !== p.marks[i] && !act('tuck', i + '.' + p.marks[i])) return false
    if (!required(s.innRoom).pillow && !act('pillow', 'wall')) return false
    return act('page', 'lamp') && act('alarm', b ?? 0) && act('lights')
  }
  const done = move()
  if (s.innShift && !act('leave')) return false
  return done
}
function play(s: State, ...args: Command) {
  if (!handles(s, ...args)) return W.step(s, ...args)
  const events: WorldEvent[] = []
  let state = s,
    error: string | undefined,
    plan: ReturnType<typeof W.sleepPlan> | undefined
  const next: TryStep = (old, ...actions) => {
    if (actions[1] === 'lights') plan = W.sleepPlan(old, 'hotel', 0, Inn.duration(old))
    const r = W.step(old, ...actions)
    if (r.error) {
      error = r.error
      return
    }
    events.push(...r.events)
    state = r.s
    return state
  }
  const done = visit(s, next, ...args)
  if (!done) return { s, error: error || '没有拿到对应的房卡。', events: [] }
  return { s: state, events, plan }
}
export { handles, visit, play }
