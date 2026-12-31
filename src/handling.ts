import { checkClearance, moveBedding } from './fitout.ts'
import { assertRule } from './rejection.ts'
import type { WorldState } from './state'

export const folds = Object.freeze({
  bag: 'roll',
  roll: 'bag',
  flat: 'folded',
  folded: 'flat',
  mat: 'upright',
  upright: 'mat',
} as const)

export type Bedding = keyof typeof folds | 'removed'
export type Locker = 'front' | 'rear' | 'none'
export type Gear = { bed: Bedding; locker: Locker }
export type Move = 'bed' | 'locker'
export const isMove = (value: unknown): value is Move => value === 'bed' || value === 'locker'
export const spread = (bed: Bedding) => bed === 'flat' || bed === 'bag' || bed === 'mat'
export const handlingMinutes = (delay: number) => 10 + delay

export function moveLabel(gear: Gear, item: Move): string {
  if (item === 'locker') return gear.locker === 'rear' ? '靠车头放' : '移到尾门'
  return spread(gear.bed) ? '收起铺盖' : '铺开寝具'
}

export function relocate({ bed, locker }: Gear, key: unknown): Gear {
  assertRule(isMove(key))
  if (key === 'locker') {
    assertRule(locker === 'front' || locker === 'rear', '车上没工具箱。')
    return { bed, locker: locker === 'front' ? 'rear' : 'front' }
  }
  assertRule(bed !== 'removed' && Object.hasOwn(folds, bed), '车上没寝具。')
  return { bed: folds[bed], locker }
}

type Handling = {
  advance(s: WorldState, minutes: number, kind: 'handling'): void
  delay(s: WorldState, action: 'move'): number
  note(s: WorldState, title: string, text: string): void
  bedName(s: WorldState): string
}

export function arrangeGear(s: WorldState, key: Move, rules: Handling) {
  assertRule(!s.loaded, '货笼正压着，不好挪动。')
  if (key !== 'bed' || !moveBedding(s)) Object.assign(s, relocate(s, key))
  checkClearance(s)
  rules.advance(s, handlingMinutes(rules.delay(s, 'move')), 'handling')
  if (s.mode !== 'city') return
  const damp = key === 'bed' && s.odor > 0 ? '挪动时，手指碰到了湿漉漉的垫布。' : ''
  const box = s.locker === 'none' ? '' : '工具箱在' + (s.locker === 'front' ? '车头。' : '尾门边。')
  rules.note(s, '重新摆放', rules.bedName(s) + '。' + damp + box)
}

type Board = {
  ratchet: boolean
  open: boolean
  drop: boolean
  boxes: readonly unknown[]
}

export function canRearrange(p: Board, stage: string) {
  return (stage === 'mat' || stage === 'push') && p.ratchet && p.open && !p.drop && !p.boxes.some(Boolean)
}
