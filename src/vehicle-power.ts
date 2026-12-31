import { D, minute } from './calendar.ts'
import type { LedgerEntry, LedgerState, WorldState } from './state'

export type BatteryRail = 'wall' | 'tail'
export type RetrofitPart = 'floor' | 'seal' | 'pane' | 'liner' | 'cell' | 'unit'
export type HeaterMode = 'off' | 'night' | 'auto'
export type RetrofitState = {
  lot: number
  installed: Partial<Record<RetrofitPart, true>>
  rail?: BatteryRail
  power: number
  mode: HeaterMode
  preheatUntil?: number
  fresh?: true
  ice: number
  lint: number
  at: number
}

export type BatteryKind = 'new' | 'used' | 'rent'
export type OrderKind = BatteryKind | 'upgrade'
export type BatteryPack = { id: string; at: number; until: number } & (
  { kind: BatteryKind; zone: number } | { kind: 'legacy'; zone: null }
)
export type BatteryOrder = {
  id: string
  kind: OrderKind
  zone: number
  ready: number
  at: number
  until: number
  paid: number
  total: number
  deposit: number
}

export type BatteryInvoice = { lot: number; zone: number } & (
  | { action: 'order'; kind: OrderKind; ready: number }
  | { action: 'collect'; kind: OrderKind; source: string }
  | { action: 'cancel'; kind: OrderKind; source: string }
  | { action: 'return'; kind: 'rent'; source: string; desk: boolean }
)
export type PowerEntry = LedgerEntry & {
  housePower?: BatteryInvoice
  handover?: { price: number; from: string; to: string }
}
export type VehicleLedger = Omit<LedgerState, 'entries'> & { entries: PowerEntry[] }

export interface VehiclePowerState extends WorldState {
  l: VehicleLedger
  garage?: WorldState['garage'] & { lot?: number; type?: string }
  retrofit?: RetrofitState
  retrofitShift?: { a: string; paid?: string }
  cabin?: { vent: boolean; water: number; frost?: number; glass: number; trim: number; bedding: number }
  cabinAir?: { cell: number; fan: 'none' | 'off' | 'auto' | 'low' | 'high'; filter: number }
  physio?: { wet: number }
  heaterRun?: { at: number; until: number; stop?: string }
  parked?: boolean
  warming?: boolean
}

export const shops = Object.freeze([0, 4, 6, 18])
export const docks = Object.freeze([0, 4, 5, 6, 8, 10, 12, 13, 16, 17, 18, 21, 22])
export const plans = {
  new: { name: '新驻车电池', capacity: 1800, total: 4890, paid: 500, deposit: 0 },
  used: { name: '翻新驻车电池', capacity: 1440, total: 2480, paid: 250, deposit: 0 },
  rent: { name: '租用驻车电池', capacity: 1800, total: 1960, paid: 180, deposit: 1200 },
  upgrade: { name: '翻新换新', capacity: 1800, total: 3890, paid: 500, deposit: 0 },
} as const
export const dockMinutes = (due: number, delay: number, warm: number) => 10 + Math.ceil(due / 36) + delay + warm
export const pickupMinutes = (kind: OrderKind) => (kind === 'upgrade' ? 85 : 65)
export const vehicleLot = (s: VehiclePowerState) => s.garage?.lot || 0
export const workshopOpen = (s: Pick<WorldState, 't'>) => minute(s) >= 480 && minute(s) < 1080
export const handedOver = (r: PowerEntry) =>
  r.handover && (r.handover.price > 0 || r.handover.from !== r.handover.to) ? r.handover : null

export function orderOf(r: PowerEntry, e: BatteryInvoice & { action: 'order' }): BatteryOrder {
  const { kind, zone, ready } = e
  const { total, paid, deposit } = plans[kind]
  return { id: r.id, kind, zone, ready, at: r.at, until: ready + 5 * D, paid, total, deposit }
}

export function packOf(r: PowerEntry, { kind, zone }: BatteryInvoice & { action: 'collect' }): BatteryPack {
  const at = r.at + pickupMinutes(kind) * 60
  return { id: r.id, kind: kind === 'upgrade' ? 'new' : kind, zone, at, until: kind === 'rent' ? at + 30 * D : 0 }
}

export function hasNewHeater(s: VehiclePowerState) {
  const rows = s.l.entries
  for (let i = rows.length - 1; i >= 0; i--) {
    const row = rows[i]
    if (handedOver(row)) return false
    if (row.label === '车厢 · 新驻车电暖器' && row.amount === -28000) return true
  }
  return false
}

function stock(s: VehiclePowerState) {
  let pack: BatteryPack | null = null
  let order: BatteryOrder | null = null
  const rows = s.l?.entries || []
  for (let i = rows.length - 1; i >= 0; i--) {
    const row = rows[i]
    if (handedOver(row)) break
    const record = row.housePower
    if (!record) {
      if (row.label === '车厢 · 驻车电源座' && row.amount === -10900 && s.retrofit?.installed?.cell) {
        pack = { id: row.id, kind: 'legacy', at: row.at, zone: null, until: 0 }
        break
      }
      continue
    }
    if (record.lot !== vehicleLot(s)) break
    if (record.action === 'collect') {
      pack = packOf(row, record)
      break
    }
    if (record.action === 'return') break
    if (record.action === 'order') {
      order = orderOf(row, record)
      if (record.kind !== 'upgrade') break
    } else {
      if (record.kind !== 'upgrade') break
      while (i > 0 && rows[i].id !== record.source) i--
    }
  }
  return { order, pack }
}

export function powerStatus(s: VehiclePowerState) {
  const { order, pack } = stock(s)
  const live = !!pack && pack.at <= s.t && (!pack.until || s.t < pack.until)
  const capacity = !pack ? 0 : pack.kind === 'legacy' ? 1800 : plans[pack.kind]?.capacity || 1800
  const deposit = pack?.kind === 'rent' ? plans.rent.deposit : 0
  return { pack, order, live, capacity, deposit }
}

export type PowerStatus = ReturnType<typeof powerStatus>

export function installedRail(s: Pick<VehiclePowerState, 'retrofit'>): BatteryRail | null {
  if (!s.retrofit?.installed?.cell) return null
  return s.retrofit.rail ?? 'wall'
}

export function mountedPack(s: VehiclePowerState): BatteryPack | null {
  if (!installedRail(s)) return null
  const { pack } = stock(s)
  return pack && pack.at <= s.t ? pack : null
}

export function capacity(s: VehiclePowerState) {
  if (!installedRail(s)) return 0
  const q = powerStatus(s)
  return q.live ? q.capacity : 0
}

export function preheat(s: VehiclePowerState) {
  const temp = s.cabinAir?.cell ?? 20
  const min = temp < 15 ? Math.ceil(((20 - temp) * capacity(s)) / 1800) : 0
  return { min, fee: Math.ceil(min / 15) }
}

export function issue(s: VehiclePowerState, minutes = 0, charging = false, dock = false) {
  const { pack } = stock(s)
  if (!pack) return '电源座还空着，先领取驻车电池。'
  if (pack.until && (s.t >= pack.until || s.t + minutes * 60 + Number(charging) > pack.until))
    return '租期不够，先归还电池。'
  if (charging && !dock && (s.cabinAir?.cell ?? 20) < 5) return '驻车电芯低于 5℃，外放保护已启动。'
  return ''
}

export function exitIssue(s: VehiclePowerState) {
  const { order, pack } = stock(s)
  return order ? '还有电池预订单，先取货或撤单。' : pack?.kind === 'rent' ? '先退还租用的电池，结清押金。' : ''
}
