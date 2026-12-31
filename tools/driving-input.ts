import type { WorldCommand, WorldState } from '../src/core'
import type { Scenes } from '../src/scenes'
type TransitInput = Extract<WorldCommand, ['transit' | 'hike', ...unknown[]]>
export type DrivingInput = TransitInput | Extract<WorldCommand, ['drive', ...unknown[]]>
export function transitInput(game: Pick<Scenes, 'Transit'>, s: WorldState): TransitInput {
  if (s.hikeShift) {
    const { node, serial, far } = s.hikeShift
    if (!node && far) return ['hike', 'leave', String(serial)]
    return ['hike', 'move', [serial, node === 1 ? (far ? 0 : 3) : 1, 100].join('.')]
  }
  const u = s.transitShift
  if (!u) throw Error('找不到回站的路')
  const T = game.Transit
  switch (u.phase) {
    case 'street': {
      const c = T.crossing(s)
      const n = c.far ? c.direct : c.lanes.findIndex((l) => !l.issue)
      return ['transit', 'step', n + '-' + u.serial]
    }
    case 'stop': {
      const q = T.service(s)
      const action = q.wrong ? 'cross' : q.idle ? 'wait' : q.closed ? 'line' : 'hail'
      return q.closed && q.special ? ['transit', action, '1'] : ['transit', action]
    }
    case 'reader':
      return ['transit', 'tap']
    case 'ride':
      return u.kind === 'bus' && u.cursor === T.stops(s).length - 1 && !u.bell
        ? ['transit', 'bell']
        : ['transit', 'roll', String(u.serial)]
    case 'doors':
      return ['transit', 'out']
    case 'lost':
      return ['transit', 'foot']
    default:
      throw Error('找不到回站的路')
  }
}
export function drivingInput(
  game: Pick<Scenes, 'Driving' | 'Transit'>,
  s: WorldState,
  turn?: number
): DrivingInput {
  if (s.transitShift) return transitInput(game, s)
  if (s.journey?.bus) return ['drive', 'on']
  const q = game.Driving.observe(s)
  if (q.fog) return ['drive', 'cloth']
  if (q.spray) return ['drive', 'blade']
  if (q.unlit) return ['drive', 'beam']
  const { a } = q
  if (a.bay) {
    if (a.z === q.gate - 1) return ['drive', 'reverse']
    if (a.angle) return ['drive', 'center']
    return ['drive', a.z < 2210 || !a.v ? 'coast' : 'brake']
  }
  if (a.z && !a.v && ['fence', 'kerb', 'bend', 'skid'].includes(q.c.report)) return ['drive', 'reverse']
  const dir =
    q.kind === 'sign'
      ? (turn ?? q.signs.indexOf(q.goal) - 1)
      : q.kind === 'cross'
        ? 0
        : q.blocked === 'left'
          ? 1
          : -1
  const side = dir > 0 ? 'right' : 'left'
  if (dir && q.c.mirror !== side) return ['drive', side === 'left' ? 'lmirror' : 'rmirror']
  if (q.red && a.z < 1540) return ['drive', 'coast']
  if (q.red || q.passing || (dir && q.joining)) return ['drive', 'brake']
  const target = dir * (q.heavy ? 310 : 292) - (dir ? q.wind * (q.ice ? 58 : 36) : 0)
  const dx = target - a.x - a.drift * (q.ice ? 0.43 : 0.18)
  const angle = Math.abs(dx) > 116 ? 2 * Math.sign(dx) : 0
  if (a.angle !== angle) return ['drive', angle > 0 ? 'right' : angle < 0 ? 'left' : 'center']
  const slow = q.ice || q.gust || (dir && q.kind === 'sign')
  const faster = Math.min(48, a.v + (q.heavy ? 14 : 16))
  const close = a.z + 16 * (a.v + faster) >= q.gate
  const corner = dir && q.kind === 'sign' && close && faster > q.bend
  return ['drive', corner || (slow && a.v >= 18) ? 'coast' : 'gas']
}
