import * as Schema from 'effect/Schema'
import * as Option from 'effect/Option'
import { FitCommand } from './fit-command.ts'
import { isMove } from './handling.ts'
import type { VenueKey } from './venues'

const text = Schema.String
const finite = Schema.Finite
const integerText = Schema.declare<`${number}`>(
  (v): v is `${number}` => typeof v === 'string' && /^-?\d+$/.test(v) && Number.isFinite(Number(v))
)
const numeric = Schema.Union([finite, integerText])
const scalar = Schema.Union([text, finite])
const optional = <T extends Schema.Top>(field: T) => Schema.optional(Schema.NullOr(field))
const plain = Schema.makeFilter((v: object) => Object.getPrototypeOf(v) === Object.prototype)
const question = Schema.Struct({ text, id: Schema.optional(text) }).check(plain)
const ticket = Schema.Struct({
  items: Schema.Record(text, finite).check(plain),
  coupon: Schema.optional(Schema.Boolean),
  express: Schema.optional(Schema.Boolean),
  plate: Schema.optional(text),
  stamp: Schema.optional(text),
}).check(plain)
const order = Schema.Union([scalar, ticket])
const subscription = Schema.Union([
  numeric,
  Schema.Struct({ tier: numeric, days: Schema.optional(finite) }).check(plain),
])

const action = [text, optional(scalar)] as const
const selection = [numeric, optional(scalar)] as const

const venueActions = {
  airwave: action,
  bar: action,
  bath: action,
  camp: action,
  dock: action,
  forecourt: action,
  galley: action,
  haven: action,
  hawker: action,
  hike: action,
  inn: action,
  kitchen: action,
  laundry: action,
  lottery: action,
  mobile: action,
  motors: action,
  outpatient: action,
  pickup: action,
  post: action,
  produce: action,
  retail: action,
  retrofit: action,
  salvage: action,
  study: action,
  teller: action,
  transit: action,
  waterpost: action,
  workshop: action,
} as const satisfies Record<VenueKey, typeof action>

const commands = {
  opening: [optional(text)],
  take: [text],
  leave: [],
  mark: [text],
  wait: [numeric],
  walk: [optional(text)],
  travel: [numeric],
  drive: [text],
  floor: selection,
  tenant: [numeric],
  visit: [numeric, numeric],
  meet: [numeric, numeric],
  pass: selection,
  drop: selection,
  resolve: action,
  academy: [optional(scalar)],
  patrol: [numeric],
  clockin: [numeric],
  clockout: [numeric],
  badge: [optional(scalar)],
  task: [numeric],
  retire: [],
  dispatch: action,
  reserve: action,
  replyJob: [],
  cancel: [],
  load: [],
  deliver: [],
  warm: [],
  record: [],
  handset: [text],
  listen: [text],
  open: [text],
  stream: action,
  openStream: action,
  subscribe: [text, subscription],
  ask: [text, question],
  aiAppeal: [finite],
  aiPlan: [text],
  borrow: action,
  repay: action,
  wallet: action,
  civic: [text],
  charge: [scalar],
  fastCharge: [text, numeric],
  bankPlug: [text],
  replace: [],
  permit: [],
  stealth: [],
  reclaim: [],
  garage: action,
  energy: action,
  cabin: action,
  air: [optional(text), optional(scalar)],
  heatkit: action,
  move: [Schema.declare(isMove)],
  fitout: [FitCommand],
  curtain: [text],
  shelter: [text],
  room: [optional(scalar)],
  sleep: action,
  care: action,
  checkup: action,
  tend: action,
  rhinitis: [text],
  habit: action,
  cat: [text],
  wear: [text],
  eat: [text],
  ration: action,
  pantry: action,
  buy: action,
  sell: [optional(text)],
  resale: action,
  vendor: action,
  stall: action,
  platform: [text, optional(order)],
  grocer: [text, ticket],
  read: [text],
  winter: action,
  scratch: [scalar],
  ...venueActions,
} as const

export type CommandName = keyof typeof commands
export type WorldCommand = {
  [K in CommandName]: [command: K, ...args: Schema.Tuple<(typeof commands)[K]>['Type']]
}[CommandName]

const decoders = new Map(
  Object.entries(commands).map(
    ([name, fields]) =>
      [name, Schema.decodeUnknownOption(Schema.Tuple(fields), { onExcessProperty: 'error' })] as const
  )
)

export function isWorldCommand(value: unknown): value is WorldCommand {
  if (!Array.isArray(value) || typeof value[0] !== 'string') return false
  const decode = decoders.get(value[0])
  return !!decode && Option.isSome(decode(value.slice(1)))
}

export const WorldCommandSchema = Schema.declare<WorldCommand>(isWorldCommand)
