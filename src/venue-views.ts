import type { WorldCommand } from './commands'
import type { WorldEvent, WorldState } from './state'
import { active, venueKeys, type VenueKey } from './venues.ts'

type Scene = WorldState & {
  bench?: unknown
  shift?: unknown
  retrofitShift?: { from: 'air' | 'retrofit' | 'energy' }
  hikeShift?: { from: boolean }
  transitShift?: { kind: string }
  mobileShift?: { plan: string }
  outpatientShift?: { origin: string }
  havenShift?: { focus: number }
  airwaveShift?: { from: 'radio' | 'cabin' }
  campShift?: { kind: string; minutes?: number }
}

type Clock = (ms: number) => WorldState | boolean
type Dispatch = (action: string) => void
interface Controller {
  enter(state: WorldState): void
  view(state: WorldState, ui: unknown): [string, string]
  mount(same: boolean, still: boolean, clock: Clock, send: Dispatch): void
  pause?(): void
  after(previous: WorldState, state: WorldState, args: WorldCommand, events: WorldEvent[]): void
  select(state: WorldState, action: string, value: string): void
  confirm?(state: WorldState, action: string, value: string): [string, string, string] | null
  value?(state: WorldState, action: string, value: string): string
  reject?(reason: string): boolean
  readonly continuous?: boolean
}
type RoomName = `${Capitalize<Exclude<VenueKey, 'kitchen' | 'retrofit'>> | 'Stove' | 'PowerBay'}Room`
type Host = Record<RoomName, Controller> & {
  Study: { exit(s: Scene, where: unknown): string[] }
  Hike: { urgent(s: Scene): boolean }
  Airwave: { parked(s: Scene): boolean }
  Mobile: { service(shift: { plan: string }): boolean }
  Camp: { ticket(kind: string): boolean }
}

type Leaving = { old: Scene; state: Scene; args: WorldCommand; area: string }
type Exit = (turn: Leaving) => string[] | undefined
type Descriptor = {
  room: Controller
  skin?: string
  ownReceipt?: true
  exit?: Exit
  afterTravel?: Exit
}

const street: Exit = ({ area }) => [area]
const counter =
  (key: 'post' | 'teller' | 'salvage'): Exit =>
  ({ args, area }) => [args[1] === 'leave' ? area : key]

function haven({ old, args, area }: Leaving) {
  switch (args[2]) {
    case 'news':
      return ['winter']
    case 'area':
      return [old.havenShift ? 'area:' + old.havenShift.focus : area]
    case 'mail':
      return ['dispatch']
    case 'civic':
      return ['benefits']
    case 'care':
      return ['care']
    case 'inn':
      return ['inn']
    default:
      return [area]
  }
}

function outpatient({ old, args, area }: Leaving) {
  if (old.outpatientShift?.origin === 'file') return ['checkup']
  if (old.outpatientShift?.origin === 'nose') return ['nose']
  return [args[1] === 'collect' ? 'outpatient' : area]
}

function descriptors(host: Host): Record<VenueKey, Descriptor> {
  return {
    haven: { room: host.HavenRoom, ownReceipt: true, exit: haven },
    study: { room: host.StudyRoom, ownReceipt: true, exit: ({ old, args }) => host.Study.exit(old, args[2]) },
    post: { room: host.PostRoom, ownReceipt: true, exit: counter('post') },
    hike: {
      room: host.HikeRoom,
      ownReceipt: true,
      exit: ({ state, old, area }) => [
        host.Hike.urgent(state) ? 'care' : old.hikeShift?.from ? 'time:street' : area,
      ],
    },
    lottery: { room: host.LotteryRoom, ownReceipt: true, exit: street },
    salvage: { room: host.SalvageRoom, ownReceipt: true, exit: counter('salvage') },
    outpatient: { room: host.OutpatientRoom, ownReceipt: true, exit: outpatient },
    teller: { room: host.TellerRoom, ownReceipt: true, exit: counter('teller') },
    mobile: {
      room: host.MobileRoom,
      ownReceipt: true,
      exit: ({ old, state, area }) => {
        if (state.bench || state.shift || !old.mobileShift) return
        return [host.Mobile.service(old.mobileShift) ? area : 'battery']
      },
    },
    bath: { room: host.BathRoom, exit: street },
    waterpost: { room: host.WaterpostRoom, ownReceipt: true, exit: () => [] },
    hawker: { room: host.HawkerRoom },
    produce: { room: host.ProduceRoom, exit: ({ args, area }) => [args[2] === 'pantry' ? 'pantry' : area] },
    kitchen: { room: host.StoveRoom, skin: 'scullery' },
    retrofit: {
      room: host.PowerBayRoom,
      skin: 'powerbay',
      exit: ({ old, area }) => {
        const from = old.retrofitShift?.from
        return [from === 'air' ? 'cabin' : (from ?? area)]
      },
    },
    transit: {
      room: host.TransitRoom,
      ownReceipt: true,
      exit: ({ old, state, args, area }) => {
        if (old.transitShift?.kind === 'stroll') return ['time:street']
        if (old.loc === state.loc && args[1] === 'leave') return [area]
      },
    },
    pickup: {
      room: host.PickupRoom,
      ownReceipt: true,
      exit: ({ args, area }) => [args[1] === 'sign' ? 'pantry' : area],
    },
    retail: {
      room: host.RetailRoom,
      exit: ({ args, area }) => [args[2] === 'pantry' ? 'pantry' : args[2] === 'cat' ? 'cat:food' : area],
    },
    inn: { room: host.InnRoom, exit: street },
    motors: { room: host.MotorsRoom },
    airwave: {
      room: host.AirwaveRoom,
      ownReceipt: true,
      exit: ({ state, old, area }) => [
        old.airwaveShift && host.Airwave.parked(state) ? old.airwaveShift.from : area,
      ],
    },
    camp: {
      room: host.CampRoom,
      exit: ({ old, args }) => {
        const shift = old.campShift
        if (shift && host.Camp.ticket(shift.kind)) return ['parking']
        if (args[0] !== 'camp') return []
        return [shift?.minutes ? 'rest:' + shift.minutes : 'rest']
      },
    },
    forecourt: { room: host.ForecourtRoom, afterTravel: ({ state }) => [state.job ? 'job' : 'energy'] },
    bar: { room: host.BarRoom, skin: 'tavern' },
    workshop: { room: host.WorkshopRoom },
    galley: { room: host.GalleyRoom },
    dock: { room: host.DockRoom, skin: 'loadingbay', afterTravel: ({ state }) => (state.job ? ['job'] : []) },
    laundry: { room: host.LaundryRoom },
  }
}

export function createVenueViews(host: Host) {
  const panels = descriptors(host)
  const registry = new Map<string, Descriptor>()
  for (const key of venueKeys) {
    const panel = panels[key]
    for (const method of ['view', 'enter', 'mount', 'after', 'select'] as const)
      if (typeof panel.room?.[method] !== 'function') throw Error('Missing ' + key + '.' + method)
    registry.set(key, Object.freeze({ skin: key, ...panel }))
  }
  const get = (key: string | undefined) => (key === undefined ? undefined : registry.get(key))
  function destination(old: Scene, state: Scene, args: WorldCommand) {
    const from = get(active(old))
    const turn = { old, state, args, area: 'area:' + state.loc }
    const target = from?.exit?.(turn)
    if (target) return target
    if (old.journey || old.loc !== state.loc) return ['curb']
    if (state.bench || state.shift) return ['shift']
    return from?.afterTravel?.(turn)
  }

  let revision = 0
  function pause(key: string) {
    get(key)?.room.pause?.()
    revision++
  }
  function mount(
    panel: Descriptor,
    same: boolean,
    still: boolean,
    blocked: boolean,
    clock: Clock,
    send: Dispatch
  ) {
    const token = ++revision
    panel.room.mount(
      same,
      still,
      (ms) => !blocked && revision === token && clock(ms),
      (action) => {
        if (!blocked && revision === token) send(action)
      }
    )
  }
  return { get, destination, pause, mount }
}
