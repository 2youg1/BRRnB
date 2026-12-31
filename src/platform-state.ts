import * as Schema from 'effect/Schema'
import { end } from './calendar.ts'
import type { WorldState } from './state'

const integer = (minimum: number, maximum: number) => Schema.Int.check(Schema.isBetween({ minimum, maximum }))
const zone = integer(0, 23)
const serial = integer(1, end)
const positive = Schema.Int.check(Schema.isGreaterThan(0))
const natural = Schema.Int.check(Schema.isGreaterThanOrEqualTo(0))
const plain = Schema.makeFilter(
  (v: object) => Object.getPrototypeOf(v) === Object.prototype || Object.getPrototypeOf(v) === null
)
const { mutableKey, optional } = Schema
const line = Schema.Struct({
  id: Schema.String,
  price: integer(1, 5000),
  qty: integer(1, 24),
}).check(plain)
const order = Schema.Struct({
  id: serial,
  placed: integer(0, end),
  lines: Schema.Array(line).check(Schema.isBetweenLength(1, 24)),
  kind: Schema.Literals(['meal', 'mart']),
  zone,
  from: zone,
  address: Schema.String,
  store: Schema.String,
  reason: Schema.Literal(''),
  grams: positive,
  litres: Schema.Finite,
  large: Schema.Boolean,
  handling: integer(1, 100),
  min: integer(2, 700),
  minutes: integer(0, 600),
  express: Schema.Boolean,
  due: integer(120, end),
  expires: positive,
  hotUntil: natural,
  subtotal: positive,
  pack: integer(0, 1000),
  discount: natural,
  regular: natural,
  fee: natural,
  commission: natural,
  deliveryCommission: natural,
  merchant: natural,
  rider: natural,
  platform: natural,
  total: positive,
  plate: optional(Schema.String),
  slot: mutableKey(optional(integer(1, 9))),
  arrived: mutableKey(optional(Schema.Literal(true))),
  checked: mutableKey(optional(integer(0, 24))),
  lifted: mutableKey(optional(Schema.Literal(true))),
}).check(plain)
const sku = Schema.String.check(Schema.isPattern(/^t([0-9]|1[0-9]|2[0-3])[0-4]$/))
export const menuId = Schema.is(sku)
const box = Schema.Struct({
  id: serial,
  sku,
  qty: mutableKey(integer(1, 8)),
  at: optional(natural),
  arrived: optional(natural),
  reheated: optional(natural),
  expires: positive,
  hotUntil: positive,
}).check(plain)
const platform = Schema.Struct({
  serial: mutableKey(integer(0, end)),
  orders: mutableKey(Schema.mutable(Schema.Array(order)).check(Schema.isMaxLength(3))),
  food: mutableKey(Schema.mutable(Schema.Array(box)).check(Schema.isMaxLength(256))),
  halves: mutableKey(optional(Schema.Record(Schema.String, mutableKey(positive)).check(plain))),
}).check(plain)
const shift = Schema.Struct({
  id: serial,
  zone,
  stage: mutableKey(Schema.Literals(['open', 'bench'])),
}).check(plain)

export type PlatformState = typeof platform.Type
export type PickupShift = typeof shift.Type
export type Order = typeof order.Type
export type MealBox = typeof box.Type
export type DeliveryState = WorldState & {
  platform?: PlatformState
  pickupShift?: PickupShift
  grocer?: { day: number; sold: Record<string, number> }
  soupStubs?: Record<number, number>
}
export const isPlatform = Schema.is(platform)
export const isPickup = Schema.is(shift)
