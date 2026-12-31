import type { WorldState as State, Seed, SeedApi } from './state'
import { officeClosing, officeStart, minute } from './calendar.ts'
type Dependencies = {
  W: { seedAt: SeedApi['at']; offices: Record<string, readonly [unknown, unknown, number, string, ...unknown[]]> }
}

export function createCheckout(deps: Dependencies) {
  const shared = ['locker', 'tools', 'box']
  const staff = [
    ['小吴', 'tools', 'liner', 'cloth'],
    ['阿徐', 'locker', 'scarf', 'jacket'],
    ['老关', 'tools', 'tool', 'mesh'],
    ['方姐', 'box', 'towel', 'book'],
    ['小邓', 'box', 'flask', 'curtain'],
    ['大周', 'locker', 'gloves', 'bag'],
  ]
  function order(seed: Seed) {
    const draw = (key: number) => deps.W.seedAt(seed, 609031 + key, 'office.staff')
    const seats = staff.map((_, id) => id).sort((a, b) => draw(a) - draw(b))
    const keys = Object.keys(deps.W.offices).filter((k) => shared.includes(deps.W.offices[k][3]))
    const duration = officeClosing - officeStart
    let when = 10 + (draw(12) % 7)
    const queue = []
    for (const id of seats) {
      if (when >= duration - 2) break
      const [name, where, first, second] = staff[id]
      const choices = keys
        .map((k, i) => {
          const home = deps.W.offices[k][3] === where
          const preference = k === first ? 26 : k === second ? 14 : 0
          const rank = (draw(40 + 20 * id + i) % 100) + (home ? 47 : 0) + preference
          return { k, rank }
        })
        .sort((a, b) => b.rank - a.rank)
        .map((v) => v.k)
      queue.push({ id, name, choices, when })
      when += 8 + (draw(18 + id) % 6)
    }
    return queue
  }
  function queueAt(s: State, reserved: string[], elapsed: number) {
    const gone = new Set(reserved)
    const queue = []
    for (const person of order(s.seed)) {
      const key = person.choices.find((k) => !gone.has(k))
      if (!key) break
      const { id, name, when } = person
      const left = when - elapsed
      queue.push({ id, name, key, group: deps.W.offices[key][3], left, taken: left <= 0 })
      gone.add(key)
    }
    return queue
  }
  function coworkers(s: State) {
    if (s.mode !== 'office' || s.prologue) return []
    return queueAt(s, Object.keys(s.items), minute(s) - officeStart)
  }
  const missing = (s: State, key: string) => coworkers(s).find((w) => w.key === key && w.taken)
  function valid(s: State) {
    if (s.mode !== 'office' || s.prologue) return true
    const names = Object.keys(s.items)
    const elapsed = minute(s) - officeStart
    const prior = s.legacyPacked ?? 0
    const offset = s.packingCarry ?? 0
    if (offset !== 0 && offset !== 4) return false
    if (!Number.isSafeInteger(prior) || prior < 0 || prior > names.length || (prior > 0 && s.started !== 34200))
      return false
    const cost = names.slice(prior).reduce((t, k) => t + deps.W.offices[k][2], 0)
    if (cost > elapsed || (cost + offset !== elapsed && s.started !== 34200)) return false
    const packed = names.slice(0, prior)
    let at = elapsed - cost - offset
    for (const key of names.slice(prior)) {
      if (queueAt(s, packed, at).some((w) => w.key === key && w.taken)) return false
      packed.push(key)
      at += deps.W.offices[key][2]
    }
    return true
  }
  return Object.freeze({ coworkers, missing, valid })
}
export type CheckoutApi = ReturnType<typeof createCheckout>
