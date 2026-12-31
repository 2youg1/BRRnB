import type { WorldState as State, WorldCommand as Command } from '../src/core'
import { type TryStep, required } from './service.ts'
import { runtime } from './game.ts'
const handles = (s: State, ...[cmd, z, site]: Command) =>
  cmd === 'visit' && s.loc === Number(z) && runtime.Shangnanze.roles[s.loc]?.[Number(site)] === 'bath'
function command(s: State): Command {
  const B = runtime.Bath,
    q = required(B.profile(s)),
    m = B.current(s, q)
  const step = (a: string, b?: string | number): Command => ['bath', a, String(b ?? '')]
  if (!('tag' in m))
    return step(
      'tag',
      [0, 1, 2].find((i) => i !== q.blocked)
    )
  switch (m.stage) {
    case 'ticket':
      return step('punch', m.tag)
    case 'shoes':
      return step('boots', m.tag)
    case 'jet':
    case 'pan':
    case 'foam': {
      const pan = m.stage === 'pan'
      const head = q.heads.indexOf(0)
      if (m.head !== head) return step('head', head)
      const valve = q.rush && !q.repair ? 3 : 2
      if (m.valve !== valve) return step('valve', valve)
      for (let heat = 0; heat <= 10; heat++) {
        const dial = { ...m, heat }
        if (pan ? B.grade(B.basin(q, dial)) !== '温和' : !B.warm(B.flow(q, dial))) continue
        if (heat !== m.heat) return step('heat', heat)
        return pan ? step('scoop') : m.stage === 'jet' ? step('wet') : step('sweep', '0.10')
      }
      break
    }
    case 'spill':
      return step('dump')
    case 'pool':
      for (let red = 1; red <= 4; red++)
        for (let blue = 1; blue <= 4; blue++) {
          if (red + blue < 3 || red + blue > 5 || B.grade(B.spring(q, { ...m, red, blue })) !== '温和') continue
          if (red !== m.red) return step('red', red)
          if (blue !== m.blue) return step('blue', blue)
          return step('dip')
        }
      break
    case 'towel':
      if (B.dry(q, m)) return step('hang')
      return m.left !== 0 ? step('left', 0) : step('right', 6)
    case 'rack':
      return !m.aired && q.damp(m.tag) ? step('fan') : step('dress', m.tag)
    case 'change':
      return step('return', m.tag)
  }
  throw Error('请核对浴室水温与水量')
}
function visit(s: State, step: TryStep) {
  do {
    const next = step(s, ...command(s))
    if (!next) return next
    s = next
  } while (s?.mode === 'city' && s.bathShift)
  return s
}
export { handles, command, visit }
