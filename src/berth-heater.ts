import type { RetrofitOffer } from './retrofit'
import type { HeaterMode } from './vehicle-power'

const settings = ['off', 'night', 'auto'] as const satisfies readonly HeaterMode[]

type Gauge = {
  mode: HeaterMode
  power: number
  capacity: number
  reserve: number
  protection: boolean
  locked: boolean
}

export function heaterPanel(
  { mode, power, capacity, reserve, protection, locked }: Gauge,
  quote: (id: HeaterMode) => Pick<RetrofitOffer, 'name' | 'reason'>
) {
  const connected =
    Number.isSafeInteger(power) &&
    Number.isSafeInteger(capacity) &&
    capacity > 0 &&
    power >= 0 &&
    power <= capacity &&
    Number.isSafeInteger(reserve) &&
    reserve >= 0
  const live = connected && reserve > 0 && !protection
  const meter = connected ? Math.floor((power / capacity) * 100) + '%' : '—'
  const lamp = !connected || (!reserve && !power) ? '断电' : !live ? '保护' : ''
  const positions = settings.map((id) => {
    const { name, reason } = quote(id)
    return {
      id,
      name,
      selected: mode === id,
      disabled: locked || id === mode || (id !== 'off' && !live) || !!reason,
    }
  })
  return { mode, meter, lamp, positions, name: positions.find(({ selected }) => selected)?.name ?? '关机' }
}
