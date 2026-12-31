import * as Schema from 'effect/Schema'
import type { DeepMutable } from 'effect/Types'
import type { WorldState, SeedApi } from './state'

export const natural = Schema.Int.check(Schema.isGreaterThanOrEqualTo(0))
export const positive = Schema.Int.check(Schema.isGreaterThan(0))
const { optional, Array: list, Struct: struct, Literal: literal } = Schema
const dictionary = Schema.Record(Schema.String, natural)
const grocer = struct({
  day: positive,
  sold: dictionary,
  used: dictionary,
  opened: dictionary,
  water: optional(Schema.Record(Schema.String, list(Schema.Tuple([natural, positive])))),
  coupon: Schema.NullOr(struct({ value: literal(6), threshold: literal(30), until: natural })),
  nextCoupon: optional(natural),
  marked: optional(Schema.Record(Schema.String, literal(true))),
})
const lot = struct({
  id: positive,
  key: Schema.String,
  qty: positive,
  born: natural,
  until: natural,
  printed: natural,
  warned: Schema.Boolean,
  arrived: optional(natural),
  opened: optional(natural),
  left: optional(Schema.Literals([500, 1000])),
  warm: optional(natural),
  frost: optional(natural),
  blemish: optional(Schema.Literals(['压伤', '霜斑', '冰水多'])),
  red: optional(literal(true)),
})
export const sides = ['veg', 'egg', 'fruit'] as const
const side = Schema.Literals(sides)
export const isSide = Schema.is(side)
const pantry = struct({
  serial: natural,
  waste: natural,
  strain: natural.check(Schema.isLessThanOrEqualTo(5)),
  bag: Schema.Boolean,
  box: Schema.Boolean,
  at: Schema.Int,
  lots: list(lot),
  served: optional(struct({ id: positive, at: natural })),
  snacks: list(struct({ at: natural, key: side, batch: positive })),
})
const bundle = Schema.Literals(['meals', 'heat'])
const key = Schema.Literals(['meals', 'heat', ...sides])
const reserved = list(bundle).check(
  Schema.isMaxLength(2),
  Schema.makeFilter((rows) => new Set(rows).size === rows.length)
)
const supply = struct({
  day: natural,
  bins: list(natural),
  waste: natural,
  sold: natural,
  output: natural,
  consumed: natural,
  delivered: natural,
  online: optional(reserved),
  limited: optional(reserved),
  transit: list(struct({ key, from: natural, to: natural, qty: natural, due: natural })),
})
export const isGrocer = Schema.is(grocer)
export const isPantry = Schema.is(pantry)
export const isSupply = Schema.is(supply)
export const isSupplyKey = Schema.is(key)
export const isBundle = Schema.is(bundle)
export type SupplyKey = typeof key.Type
export type Bundle = typeof bundle.Type
export type SupplyState = DeepMutable<typeof supply.Type>
export type GrocerState = DeepMutable<typeof grocer.Type>
export type PantryState = DeepMutable<typeof pantry.Type>
export type Lot = PantryState['lots'][number]
export type FoodBox = {
  bowl?: string
  at?: number
  arrived?: number
  reheated?: number
  hotUntil: number
  expires: number
  warm?: number
  frost?: number
}
export type StoreState = WorldState & {
  grocer?: GrocerState
  pantry?: PantryState
  supply?: SupplyState
  warming?: boolean
}
export type Category = 'meal' | 'drink' | 'daily' | 'snack' | 'noodle' | 'food'
export type Nutrients = {
  groups: number
  carbs: number
  protein: number
  fat: number
  fiber: number
  vitamin: number
  salt: number
  speed: number
  drink: number
  water: number
  freeSugar: number
  saturatedFat: number
  kcal: number
}
export type Good = Readonly<{
  id: string
  icon: string
  name: string
  detail: string
  price: number
  days: number
  grams: number
  group: string
  kind: Category
  supply: string
  taste: number
  caffeine: number
  alcohol: number
  kitchen: boolean
  steep: boolean
  spicy: number
  nutrients: Nutrients | null
}>
export type StoreUi = {
  line(this: void, name: string, value: string): string
  note(this: void, message: string): string
  label(this: void, name: string): string
  row(this: void, action: string, name: string, detail: string, value: string, icon?: string): string
}
export type StoreServices = {
  W: {
    seedAt: SeedApi['at']
    zones: readonly (readonly [string, ...unknown[]])[]
    forecast(s: StoreState, day?: number): { low: number; storm: boolean }
    instrument(s: StoreState, app: string): number
  }
  Disruption: {
    freight(
      s: StoreState,
      z: number,
      day?: number
    ): { level: number; recovering: boolean; reason: string; lead: string }
    grid(s: StoreState, z?: number, day?: number): { essentials: number; industry: number }
  }
  Pressures: { has(s: StoreState, key: string): boolean }
  Market: { signal(s: StoreState, z: number, day?: number): { rate: number } }
  Shangnanze: {
    network(zones: StoreServices['W']['zones'], storm: boolean): readonly { min: number; bridge: boolean }[][]
  }
}
