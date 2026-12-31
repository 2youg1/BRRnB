import * as Schema from 'effect/Schema'
import type { DeepMutable } from 'effect/Types'
import { natural, positive } from './grocer-state.ts'
import type { State as KitchenState } from './kitchen-state'

const keys = Schema.Array(Schema.String).check(
  Schema.isMaxLength(12),
  Schema.makeFilter((a) => new Set(a).size === a.length)
)
const goods = Schema.Struct({
  condition: natural.check(Schema.isLessThanOrEqualTo(100)),
  quality: natural.check(Schema.isLessThanOrEqualTo(2)),
  fixed: Schema.Boolean,
  paid: positive,
})
const display = Schema.Struct({
  id: Schema.String,
  condition: positive.check(Schema.isLessThanOrEqualTo(100)),
  receipt: Schema.String,
})
const resale = Schema.Struct({
  goods: Schema.Record(Schema.String, goods),
  bought: keys,
  checked: keys,
  cycle: natural,
  contacts: Schema.optional(keys),
  circled: Schema.optional(keys),
  legacy: Schema.optional(Schema.Literal(true)),
  focus: Schema.optional(Schema.String),
  shelves: Schema.optional(Schema.Record(Schema.String, display)),
})
const settlement = ['buy', 'sell', 'tool', 'repair'] as const
const slip = Schema.Literals([...settlement, 'inspect'])
const common = { zone: natural, at: natural }
const mask = natural.check(Schema.isLessThanOrEqualTo(7))
const price = natural.check(Schema.isLessThanOrEqualTo(999))
const trade = Schema.Struct({
  ...common,
  price,
  ref: Schema.String,
  unpacked: Schema.Boolean,
  pan: mask,
  tick: natural.check(Schema.isLessThanOrEqualTo(25)),
  pinned: Schema.Boolean,
  face: Schema.Literals([0, 1]),
  clean: mask,
  proof: Schema.Boolean,
  checked: Schema.Boolean,
  bargain: price,
  slip: Schema.Union([slip, Schema.Literal('')]),
  seal: Schema.Boolean,
  money: Schema.Boolean,
  fix: mask,
  receipt: Schema.optional(Schema.Undefined),
})
const sold = Schema.Struct({
  ...common,
  id: Schema.String,
  slip: Schema.Literals(settlement),
  price: positive.check(Schema.isLessThanOrEqualTo(999)),
  receipt: Schema.String,
})
export type ResaleState = DeepMutable<typeof resale.Type>
export type Display = typeof display.Type
export type Trade = DeepMutable<typeof trade.Type>
export type Slip = typeof slip.Type
export type SalvageShift = Trade | typeof sold.Type
export const isSlip = Schema.is(slip)
export const isResale = Schema.is(resale)
export const isSalvage = Schema.is(Schema.Union([trade, sold]))
export type State = KitchenState & {
  resale?: ResaleState
  salvageShift?: SalvageShift
  outfit?: { until: Record<string, number> }
}
export type Note = { note(this: void, s: State, title: string, text: string): void }
export type Transfer = Note & {
  pay(this: void, s: State, name: string, amount: number): void
  counter(this: void, s: State, name: string, amount: number): void
}

export function receiptEntry(s: State, id: string) {
  for (let i = s.l.entries.length - 1; i >= 0; i--) {
    const entry = s.l.entries[i]
    if (entry.id === id) return entry
  }
}
