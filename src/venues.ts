import type { WorldState } from './state'

const definitions = {
  haven: { module: 'Haven', stop: '还在避寒站。请带好回执再走。' },
  study: { module: 'Study', stop: '先收好纸笔，把书放回架上。' },
  post: { module: 'Post', stop: '先收好联单再离开窗口。' },
  hike: { module: 'Hike', stop: '还在步道上，先走回街口。' },
  lottery: { module: 'Lottery', stop: '手里还捏着票，先收好。' },
  salvage: { module: 'Salvage', stop: '东西还在秤上，收好再走。' },
  outpatient: { module: 'Outpatient', stop: '还在门诊。先收好病历再走。' },
  teller: { module: 'Teller', stop: '还有东西在柜台上。请先带好卡和单据。' },
  mobile: { module: 'Mobile', stop: '手机和线还在台上。' },
  bath: { module: 'Bath', stop: '腕上还挂着柜牌，先穿鞋交牌。' },
  waterpost: { module: 'Waterpost', stop: '先带好东西，从亭子出去。' },
  hawker: { module: 'Hawker', stop: '摊上还有热食，先把手上的活交了。' },
  produce: { module: 'Produce', stop: '手里有菜，先回到市场口。' },
  kitchen: { module: 'Stove', stop: '锅还在灶上。' },
  retrofit: { module: 'PowerBay', stop: '电源工单还在台上，先收好线。' },
  transit: { module: 'Transit', stop: '还在路上，先回到街边。' },
  pickup: { module: 'Pickup', stop: '先把包裹放回柜里。' },
  retail: { module: 'Retail', stop: '还在店里，先送回购物篮。' },
  inn: { module: 'Inn', stop: '还在旅店。先从前台出去。' },
  motors: { module: 'Motors', stop: '先把车场钥匙放回去。' },
  airwave: { module: 'Airwave', stop: '先把旧票夹好。' },
  camp: { module: 'Camp', stop: '先把车停稳。' },
  forecourt: { module: 'Forecourt', stop: '还在补给站，把枪挂回去再走。' },
  bar: { module: 'Mixology', stop: '先把围裙交回去。' },
  workshop: { module: 'Workshop', stop: '手里的工具还没收。' },
  galley: { module: 'Galley', stop: '先把灶上的活交了。' },
  dock: { module: 'Dock', stop: '货还在台上，先把尾门这趟活交清。' },
  laundry: { module: 'Laundry', stop: '这筐衣服还没交。' },
} as const

export type VenueKey = keyof typeof definitions
type Module = (typeof definitions)[VenueKey]['module']
type Occupancy = 'cooking' | `${VenueKey}Shift`
type State = WorldState & Partial<Record<Occupancy, unknown>>
export interface VenueRule {
  valid(state: State): boolean
  act(state: State, action: string, value: unknown, api: unknown): void
}

export const venueKeys = Object.freeze(Object.keys(definitions) as VenueKey[])
const field = (key: VenueKey): Occupancy => (key === 'kitchen' ? 'cooking' : `${key}Shift`)
const occupancy = venueKeys.map((key) => ({ key, property: field(key) }))

export function active(state: State | null | undefined) {
  if (state) for (const { key, property } of occupancy) if (state[property]) return key
  return undefined
}

export function registerVenues(host: Record<Module, VenueRule>) {
  const sites = new Map<string, { rules: VenueRule; stop: string }>()
  const checks = occupancy.map(({ key, property }) => {
    const { module: name, stop } = definitions[key]
    const rules = host[name]
    if (typeof rules?.act !== 'function' || typeof rules.valid !== 'function')
      throw Error('Missing rule for ' + key)
    sites.set(key, Object.freeze({ rules, stop }))
    return { property, rules }
  })

  function valid(state: State) {
    let occupied = false
    for (const { property, rules } of checks) {
      if (state[property] !== undefined) {
        if (occupied) return false
        occupied = true
      }
      if (!rules.valid(state)) return false
    }
    return true
  }

  function clear(state: State) {
    for (const { property } of occupancy) delete state[property]
    delete state.kitchenShift
  }

  return { keys: venueKeys, get: (key: string) => sites.get(key), active, valid, clear }
}
