import type { WorldState as State, WorldEvent } from '../src/core'
import { type Step } from './service.ts'
import { runtime } from './game.ts'
const { Study, W } = runtime
function visit(s: State, step: Step, id = Study.picks(s)[0]) {
  const go = (a: string, b = '') => {
    s = step(s, 'study', a, b)
  }
  go('index', id)
  go('stack', String(Study.racks(id).findIndex((row) => row.includes(id))))
  go('pull', id)
  go('turn')
  if (s.mode !== 'city') return s
  go('clip')
  go('reverse')
  go('choose', String(Study.puzzle(s).answer))
  go('write')
  go('leave')
  return s
}
function play(s: State, id: string) {
  const events: WorldEvent[] = []
  let error: string | undefined
  const next = visit(
    s,
    (t, ...args) => {
      if (error) return t
      const result = W.step(t, ...args)
      error = result.error
      events.push(...result.events)
      return result.s
    },
    id
  )
  return { s: next, events, error }
}
export { visit, play }
