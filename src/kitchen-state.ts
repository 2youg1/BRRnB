import * as Schema from 'effect/Schema'
import type { DeepMutable, Mutable } from 'effect/Types'
import { natural, positive } from './grocer-state.ts'
import type { createProvisions } from './provisions'
import type { Nutrients } from './nutrition'
import type { MealBox } from './platform-state'
const { Struct, optional, Literal, Literals } = Schema
export const names = { tap: '店里冲泡', van: '停车电煮', pan: '露天小炒', pot: '露天炖煮', bench: '借灶' }
const mode = Literals(['tap', 'van', 'pan', 'pot', 'bench'])
export const isMode = Schema.is(mode)
export type Mode = typeof mode.Type
const serving = {
  id: positive,
  mode,
  ids: Schema.Array(Schema.String).check(Schema.isBetweenLength(1, 4)),
  bowl: optional(Schema.String),
  vessel: optional(Schema.Boolean),
  score: natural,
  warm: optional(natural),
  frost: optional(natural),
}
const box = Struct({
  ...serving,
  at: natural,
  expires: positive,
  hotUntil: natural,
  reheated: optional(natural),
  arrived: optional(natural),
})
const kitchen = Struct({
  serial: natural,
  boxes: Schema.Array(box).check(Schema.isMaxLength(5)),
  soil: natural,
  warm: natural,
})
const session = {
  id: positive,
  zone: natural,
  start: natural,
  min: positive,
  turns: optional(Schema.Array(Schema.Tuple([Schema.String, Schema.String])).check(Schema.isMaxLength(192))),
  clock: optional(natural),
}
const meal = Struct({
  ...session,
  ...serving,
  kind: optional(Schema.Undefined),
  stage: natural,
  prep: natural,
  last: Schema.Int,
  limit: natural,
  cold: Schema.Boolean,
  residual: Schema.Boolean,
  extra: optional(natural),
  sheltered: optional(Schema.Boolean),
  batches: optional(Schema.Array(positive)),
  count: optional(Schema.Undefined),
})
const helper = {
  ...session,
  mode: Literal('bench'),
  stage: optional(Schema.Undefined),
  ids: optional(Schema.Undefined),
  prep: optional(Schema.Undefined),
  extra: optional(Schema.Undefined),
}
const steam = Struct({ ...helper, kind: Literal('steam'), key: Schema.String, count: positive })
const cell = Struct({
  ...helper,
  kind: Literal('cell'),
  base: natural,
  count: optional(Schema.Undefined),
  key: optional(Schema.Undefined),
})
const wash = Struct({ ...helper, kind: Literal('wash'), count: optional(Schema.Undefined) })
const cooking = Schema.Union([meal, steam, cell, wash])
export type Cooking = DeepMutable<typeof cooking.Type>
export type CookMeal = DeepMutable<typeof meal.Type>
export type KitchenState = DeepMutable<typeof kitchen.Type>
export type Lunch = KitchenState['boxes'][number] | Mutable<MealBox>
export const isKitchen = Schema.is(kitchen)
export const isCooking = Schema.is(cooking)
export type Provisions = ReturnType<typeof createProvisions>
export type State = Omit<Parameters<Provisions['ensure']>[0], 'kitchen' | 'cooking'> & {
  kitchen?: KitchenState
  cooking?: Cooking
  kitchenShift?: unknown
  parked?: boolean
  airWake?: string
}
export type CookingApi = {
  weather: import('./cabin-air-state').CabinClock['weather']
  note(this: void, s: State, title: string, text: string): void
  advance(this: void, s: State, minutes: number, activity?: 'handling'): void
  counter(s: State, title: string, fee: number): void
  eat(s: State, label: string, options: { entry: { grams: number; taste: number; nutrients: Nutrients } }): void
}
export type Facilities = {
  Provisions: Provisions
  Disruption: { grid(s: State): { water: number; power: number; fuel: number } }
  Winter: { kitchen(s: State): { locked: boolean } }
  Garage: { model(s: State): string }
  Moisture: { liquid(c: State['cabin']): number }
  Resale: { use(s: State, id: string, api: CookingApi): void }
}
