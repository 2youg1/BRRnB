import { H } from './calendar.ts'
import { spent, plate, door } from './pickup.ts'
import type { WorldState as State } from './state'
import type { Order } from './platform-state.ts'

export type Product = {
  id: string
  name: string
  grams: number
  litres?: number
  kind?: string
  group?: string
  supply?: string
  days?: number
}
export type PackedLine = Product & Order['lines'][number]
type Fare = Partial<
  Pick<Order, 'subtotal' | 'minutes' | 'grams' | 'litres' | 'express' | 'pack' | 'discount'>
> & {
  kind?: Order['kind'] | 'ride' | 'haul'
}

const whole = (v: number) => Math.max(0, Math.round(v || 0))
const decimal = (v: number) => Math.ceil(v * 10) / 10
export const beds: Record<string, readonly [number, number]> = {
  bag: [1720, 18],
  duvet: [1860, 16],
  mat: [8100, 96],
  felt: [7200, 80],
  flat: [20600, 154],
}
export const bulky = (id: string) => Object.hasOwn(beds, id)
export const receipt = (v: Pick<Order, 'id' | 'store'>) => '邻里购 #' + v.id + ' · ' + v.store
export const record = (v: Pick<Order, 'id'>, status: string) => '第 ' + v.id + ' 单' + status
export const source = (id: string) => Number(id.slice(1, -1))
export const variant = (id: string) => Number(id.slice(-1))
const floor = (value: number, size: number) => Math.max(0, Math.ceil(value / size))
export function split({
  kind = 'meal',
  subtotal = 0,
  minutes = 0,
  grams = 0,
  litres = 0,
  express = false,
  pack = 0,
  discount = 0,
}: Fare = {}) {
  subtotal = whole(subtotal)
  pack = whole(pack)
  minutes = whole(minutes)
  grams = whole(grams)
  litres = Math.max(0, litres || 0)
  const haul = kind === 'haul',
    ride = kind === 'ride',
    mart = kind === 'mart'
  const over = haul
    ? Math.max(floor(grams - 10000, 2000), floor(litres - 40, 10))
    : Math.max(floor(grams - 3000, 1500), floor(litres - 15, 6))
  const regular = ride
    ? 10 + Math.round(minutes * 1.2)
    : haul
      ? 14 + Math.round(minutes * 1.15) + over
      : (mart ? 12 : 8) + floor(minutes - 30, 15) * 2 + over * 3
  const fee = regular * (express ? 2 : 1)
  const commission = Math.ceil(subtotal / 3)
  const deliveryCommission = Math.ceil(fee / 2)
  const rider = fee - deliveryCommission
  const merchant = subtotal + pack - commission
  discount = Math.min(whole(discount), commission + fee - rider)
  const total = subtotal + pack + fee - discount
  const platform = total - rider - merchant
  return {
    subtotal,
    pack,
    discount,
    regular,
    fee,
    commission,
    deliveryCommission,
    merchant,
    rider,
    platform,
    total,
  }
}
export function volume(q: Product) {
  if (q.litres) return q.litres
  const kg = q.grams / 1000
  const factor =
    q.kind === 'drink'
      ? 1.2
      : q.kind === 'meal'
        ? 2.6
        : q.kind === 'snack' || q.kind === 'noodle'
          ? 6
          : q.kind === 'daily'
            ? ['衣着', '厨具', '容器'].includes(q.group ?? '')
              ? 6
              : 3
            : 2
  return Math.max(0.1, decimal(kg * factor))
}

export const weight = (list: readonly PackedLine[]) => list.reduce((sum, row) => sum + row.grams * row.qty, 0)

export function dimensions(kind: Order['kind'], lines: readonly PackedLine[]) {
  const grams = weight(lines)
  const litres = decimal(lines.reduce((sum, l) => sum + volume(l) * l.qty, 0))
  const large = litres > 34 || grams > 9000
  const handling = (kind === 'meal' ? 3 : 5) + Math.floor(grams / 2800) + Math.floor(litres / 14)
  return { grams, litres, large, handling }
}

export function expiry(kind: Order['kind'], lines: readonly PackedLine[], placed: number, due: number) {
  return kind === 'meal' ? placed + 6 * H : due + (lines.some((l) => l.days === 1) ? 8 : 16) * H
}

export function validTicket(s: State, r: Order, slots: Set<string>) {
  if (r.placed > s.t || r.due !== r.placed + r.min * 60 || r.expires <= Math.max(s.t, r.due)) return false
  if (r.hotUntil > r.due + H || (r.arrived && s.t < r.due)) return false
  if (r.plate !== undefined && (r.plate !== plate(r.zone) || r.slot === undefined)) return false
  if (r.slot !== undefined) {
    const key = door(r.zone, r.slot)
    if (r.slot >= 7 !== r.large || slots.has(key)) return false
    slots.add(key)
  }
  if (r.checked !== undefined && (r.checked > r.lines.length || s.t < r.due + spent(r))) return false
  if (r.lifted && (r.lines.length < 2 || r.checked !== r.lines.length - 1)) return false
  const paid = s.l.entries.some(
    (e) => e.label === receipt(r) && e.amount === -r.total * 100 && e.at === r.placed && e.channel === 'mobile'
  )
  return paid && !s.history.some((e) => e.title === record(r, '签收') || e.title === record(r, '弃取'))
}

function sameAmounts<T extends object>(computed: T, saved: T) {
  for (const key in computed) if (computed[key] !== saved[key]) return false
  return true
}

export function validContents(r: Order, lines: readonly PackedLine[]) {
  const meal = r.kind === 'meal'
  if (new Set(lines.map((l) => l.id)).size !== lines.length) return false
  if (meal && (!lines.some((l) => !l.supply) || lines.some((l) => source(l.id) !== r.from))) return false
  let count = 0,
    subtotal = 0,
    bed = 0
  for (const line of lines) {
    count += line.qty
    subtotal += line.price * line.qty
    if (bulky(line.id)) bed += line.qty
  }
  if (bed > 1 || count > (meal ? 8 : 24) || subtotal < (meal ? 18 : 100)) return false
  if (subtotal !== r.subtotal || r.discount > subtotal) return false
  if (r.expires !== expiry(r.kind, lines, r.placed, r.due)) return false
  const { grams, litres, large, handling } = dimensions(r.kind, lines)
  if (r.grams !== grams || r.litres !== litres || r.large !== large || r.handling !== handling) return false
  return sameAmounts(split(r), r)
}
