import * as Schema from 'effect/Schema'
import type { DeepMutable } from 'effect/Types'
import { natural } from './grocer-state.ts'
export const keys = ['courier', 'freight', 'taxi', 'noodles'] as const
const role = Schema.Literals(keys)
export const known = Schema.is(role)
const range = (low: number, high: number) => Schema.Int.check(Schema.isBetween({ minimum: low, maximum: high }))
const station = range(0, 23)
const issued = { k: role, at: natural, z: station }
const time = range(4, 400)
const ticket = Schema.Struct({
  ...issued,
  to: station,
  trip: range(1, 200),
  grams: range(0, 36000),
  litres: range(0, 152),
  n: range(1, 5),
  price: range(0, 40),
  express: Schema.Boolean,
  own: range(0, 5),
  bags: range(0, 3),
  fee: range(1, 1000),
  base: range(1, 60),
  energy: range(1, 220),
  stages: Schema.Tuple([time, time, time]),
  cages: range(0, 2),
  wok: Schema.optional(Schema.Literal(true)),
  km: Schema.optional(range(1, 300)),
  fuel: Schema.optional(natural),
  burn: Schema.optional(Schema.Finite),
})
const booking = { q: ticket, txn: Schema.String }
const deposit = Schema.Struct(booking)
const job = {
  ...booking,
  ready: Schema.optional(natural),
  refill: Schema.optional(Schema.Literals(['cup', 'flask'])),
}
const shift = Schema.Struct({ ...job, picks: Schema.Array(range(0, 2)).check(Schema.isMaxLength(2)) })
const entry = Schema.Struct({
  ...job,
  ...issued,
  end: natural,
  drop: Schema.Boolean,
  misses: range(0, 3),
  amount: natural,
})
const vendor = Schema.Struct({
  cards: Schema.Record(Schema.String, Schema.String),
  book: Schema.Array(entry).check(Schema.isMaxLength(300)),
  shift: Schema.NullOr(shift),
})
export type VendorState = DeepMutable<typeof vendor.Type>
export type VendorTicket = DeepMutable<typeof ticket.Type>
export type VendorBooking = DeepMutable<typeof deposit.Type>
export type Role = typeof role.Type
export const isVendor = Schema.is(vendor)
export const isBooking = Schema.is(deposit)
