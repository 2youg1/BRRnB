import { isMove } from './handling.ts'
import type { VenueKey } from './venues'

type Field<T> = (value: unknown) => value is T
type ArgumentsOf<T extends readonly Field<unknown>[]> = T extends readonly [
  Field<infer Head>,
  ...infer Tail extends readonly Field<unknown>[],
]
  ? undefined extends Head
    ? [Head?, ...ArgumentsOf<Tail>]
    : [Head, ...ArgumentsOf<Tail>]
  : []

type Numeric = number | `${number}`
type Scalar = string | number
type Ticket = {
  items: Record<string, number>
  coupon?: boolean
  express?: boolean
  plate?: string
  stamp?: string
}

const text = (v: unknown): v is string => typeof v === 'string'
const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const numeric = (v: unknown): v is Numeric =>
  finite(v) || (text(v) && /^-?\d+$/.test(v) && Number.isFinite(Number(v)))
const scalar = (v: unknown): v is Scalar => text(v) || finite(v)
const optional =
  <T>(check: Field<T>) =>
  (v: unknown): v is T | null | undefined =>
    v == null || check(v)
const record = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && Object.getPrototypeOf(v) === Object.prototype
const question = (v: unknown): v is { text: string; id?: string } =>
  record(v) &&
  text(v.text) &&
  (v.id === undefined || text(v.id)) &&
  Object.keys(v).every((k) => k === 'text' || k === 'id')
const ticket = (v: unknown): v is Ticket =>
  record(v) &&
  record(v.items) &&
  Object.values(v.items).every(finite) &&
  (v.coupon === undefined || typeof v.coupon === 'boolean') &&
  (v.express === undefined || typeof v.express === 'boolean') &&
  (v.plate === undefined || text(v.plate)) &&
  (v.stamp === undefined || text(v.stamp)) &&
  Object.keys(v).every((k) => ['items', 'coupon', 'express', 'plate', 'stamp'].includes(k))
const order = (v: unknown): v is Ticket | Scalar => scalar(v) || ticket(v)
const subscription = (v: unknown): v is Numeric | { tier: Numeric; days?: number } =>
  numeric(v) ||
  (record(v) &&
    numeric(v.tier) &&
    (v.days === undefined || finite(v.days)) &&
    Object.keys(v).every((k) => k === 'tier' || k === 'days'))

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
  move: [isMove],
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
  [K in CommandName]: [command: K, ...args: ArgumentsOf<(typeof commands)[K]>]
}[CommandName]

export function isWorldCommand(value: unknown): value is WorldCommand {
  if (!Array.isArray(value) || !text(value[0]) || !Object.hasOwn(commands, value[0])) return false
  const fields = commands[value[0] as CommandName]
  if (value.length > fields.length + 1) return false
  return fields.every((check, i) => check(value[i + 1]))
}
