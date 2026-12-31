import { assertRule } from './rejection.ts'
import { isPickup, type Order } from './platform-state.ts'
import type { createPlatform, ReceiptApi } from './platform'
import type { WorldState as State, SeedApi } from './state'

type LockerOrder = Pick<Order, 'id' | 'zone' | 'large' | 'slot'>
type Handling = Pick<Order, 'handling' | 'lines' | 'checked' | 'lifted'>
type PickupServices = {
  W: { seedAt: SeedApi['at'] }
  Platform: Pick<ReturnType<typeof createPlatform>, 'orders' | 'drop' | 'collect'>
}

export const plate = (zone: number) => String(12 + zone * 3)
export const label = (slot: number) => 'ABC'[Math.floor((slot - 1) / 3)] + (((slot - 1) % 3) + 1)
export const door = (zone: number, slot: number) => plate(zone) + '-' + label(slot)
const part = (v: Handling) => Math.min(20, Math.floor((v.handling * 30) / (v.lines.length + 1)))
export const spent = (v: Handling) => (v.checked === undefined ? 0 : (1 + v.checked) * part(v))
export const remaining = (v: Handling) => v.handling * 60 - spent(v)
const covered = (q: Handling) => q.lines.length > 1 && q.checked === q.lines.length - 1 && !q.lifted
const working = (s: State) => !!(s.shift || s.bench || s.vendor?.shift || s.journey)

export function slots(s: State, pending: readonly LockerOrder[], seedAt: SeedApi['at']) {
  const taken = new Map<number, number>()
  const used = new Set<string>()
  for (const v of pending) {
    if (v.slot === undefined) continue
    taken.set(v.id, v.slot)
    used.add(door(v.zone, v.slot))
  }
  for (const v of pending) {
    if (v.slot !== undefined) continue
    const first = v.large ? 7 : 1
    const count = v.large ? 3 : 6
    const draw = seedAt(s.seed, 894000 + v.zone * 17 + v.id, 'pickup.door')
    for (let i = 0; i < count; i++) {
      const slot = first + ((draw + i) % count)
      const key = door(v.zone, slot)
      if (used.has(key)) continue
      taken.set(v.id, slot)
      used.add(key)
      break
    }
  }
  return taken
}

function valid(s: State) {
  const p = s.pickupShift
  if (p === undefined) return true
  if (!isPickup(p) || s.mode !== 'city' || s.inside || working(s) || p.zone !== s.loc) return false
  return !!s.platform?.orders.some((q) => q.id === p.id && q.zone === s.loc && q.due <= s.t)
}

export function createPickup(services: PickupServices) {
  const local = (s: State) => services.Platform.orders(s).filter((q) => q.zone === s.loc)
  function act(s: State, action: string, b: unknown, api: ReceiptApi) {
    const p = s.pickupShift
    if (action === 'leave') {
      assertRule(p, '已经在街口了。')
      delete s.pickupShift
      return
    }
    assertRule(typeof b === 'string', '这张取件联不在本柜。')
    const id = b.split('.')[0]
    const q = local(s).find((v) => String(v.id) === id)
    assertRule(q && (!p || p.id === q.id), '这张取件联不在本柜。')
    if (action === 'drop') {
      assertRule(b === id, '请核对弃单号码。')
      services.Platform.drop(s, q, api)
      delete s.pickupShift
      return
    }
    assertRule(q.due <= s.t, '货还在路上。')
    if (action === 'open') {
      assertRule(!p, '手里还有一件。')
      assertRule(b === id + '.' + q.slot, '柜号对不上。看取件联右上角。')
      assertRule(!q.reason, q.reason)
      s.pickupShift = { id: q.id, zone: s.loc, stage: 'open' }
      return
    }
    assertRule(p, '先核对柜号开门。')
    if (action === 'pull') {
      assertRule(p.stage === 'open' && b === id, '包裹已经在台上了。')
      p.stage = 'bench'
      return
    }
    assertRule(p.stage === 'bench', '先把包裹提到台上。')
    assertRule(!q.reason, q.reason)
    const row = s.platform?.orders.find((v) => v.id === q.id)
    assertRule(row, '这张小票已经结清了。')
    if (action === 'tear') {
      assertRule(row.checked === undefined && b === id, '封条已经撕开了。')
      api.advance(s, part(row) / 60, 'handling')
      if (!s.failure) row.checked = 0
      return
    }
    assertRule(row.checked !== undefined, '封条还没撕开。')
    if (action === 'lift') {
      assertRule(covered(row) && b === id, '先点清上面这层。')
      row.lifted = true
      return
    }
    if (action === 'pack') {
      const item = row.lines[row.checked]
      assertRule(!covered(row), '这格是空的。底下好像还压着东西。')
      assertRule(item && b === id + '.' + item.id, '和圈里的货名对不上。再看看包装。')
      api.advance(s, part(row) / 60, 'handling')
      if (!s.failure) {
        row.checked++
        delete row.lifted
      }
      return
    }
    assertRule(action === 'sign' && b === id && row.checked === row.lines.length, '还有东西没点清。')
    services.Platform.collect(s, q, api)
    delete s.pickupShift
  }
  return {
    plate,
    label,
    working,
    local,
    slots: (s: State, pending: readonly LockerOrder[]) => slots(s, pending, services.W.seedAt),
    spent,
    remaining,
    covered,
    act,
    valid,
  }
}
