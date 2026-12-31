import * as Schema from 'effect/Schema'
import { types, faces, circuits } from '../prototypes/cabin/layout.js'

const keys = <K extends string>(record: Record<K, unknown>) => Schema.Literals(Object.keys(record) as [K, ...K[]])
const integer = Schema.Int
const fix = Schema.Literals(['tape', 'electric', 'cloth', 'tie', 'clip', 'clamp', 'bracket'])
const circuit = keys(circuits)
const position = {
  f: keys(faces),
  u: integer,
  v: integer,
  z: integer,
  turn: integer,
}
const id = { id: integer }
export const FitCommand = Schema.Union([
  Schema.TaggedStruct('Install', { t: keys(types), ...position }),
  Schema.TaggedStruct('Place', { ...id, ...position }),
  Schema.TaggedStruct('Fold', id),
  Schema.TaggedStruct('PutAway', id),
  Schema.TaggedStruct('Switch', id),
  Schema.TaggedStruct('Heat', id),
  Schema.TaggedStruct('Pack', id),
  Schema.TaggedStruct('Unpack', id),
  Schema.TaggedStruct('Wire', {
    circuit,
    feed: Schema.Literals(['strip', 'cell']),
    rigid: Schema.Boolean,
    gap: integer,
    fix,
    pins: Schema.Array(Schema.Struct({ at: Schema.Tuple([integer, integer, integer]), fix })).check(
      Schema.isMaxLength(14)
    ),
  }),
  Schema.TaggedStruct('Unplug', { circuit }),
])
export type FitCommand = typeof FitCommand.Type
