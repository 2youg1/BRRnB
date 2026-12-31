import type { WorldCommand, WorldEvent, WorldState, W, Slot } from './core'

type Expect<T extends true> = T
type Reject<T extends false> = T
type Accepts<T extends unknown[]> = [WorldState, ...T] extends Parameters<typeof W.step> ? true : false
type Step = ReturnType<typeof W.step>

export type CommandChecks = [
  Expect<Accepts<['take', 'bag']>>,
  Expect<Accepts<['leave']>>,
  Expect<Accepts<['wait', 30]>>,
  Expect<Accepts<['travel', '11']>>,
  Expect<Accepts<['ask', 'c', { text: '车放在哪里？' }]>>,
  Expect<Accepts<['subscribe', 'jobs', { tier: 2; days: 30 }]>>,
  Expect<Accepts<['grocer', 'online', { items: { b02: 2 }; coupon: true }]>>,
  Reject<Accepts<['laeve']>>,
  Reject<Accepts<['leave', 'bag']>>,
  Reject<Accepts<['wait']>>,
  Reject<Accepts<['wait', 'later']>>,
  Reject<Accepts<['subscribe', 'jobs', { days: 7 }]>>,
  Reject<Accepts<['travel', { to: 5 }]>>,
  Reject<Accepts<['ask', 'c', { text: number }]>>,
  Reject<Accepts<['grocer', 'online', { items: { b02: false } }]>>,
  Reject<['vendor', string, string, string] extends WorldCommand ? true : false>,
]

export type StateChecks = [
  Expect<Step['events'][number] extends WorldEvent ? true : false>,
  Expect<Extract<Step, { error: string }>['events']['length'] extends 0 ? true : false>,
  Reject<null extends ReturnType<typeof W.create> ? true : false>,
  Reject<string extends Step['s']['l']['cash'] ? true : false>,
  Reject<'lobby' extends Step['s']['mode'] ? true : false>,
  Expect<null extends ReturnType<typeof Slot.read>['state'] ? true : false>,
]
