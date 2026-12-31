const settings = ['off', 'night', 'auto'] as const
type Setting = (typeof settings)[number]

type Gauge = {
  mode: Setting
  power: number
  capacity: number
  reserve: number
  protection: boolean
  locked: boolean
}

export function heaterPanel({ mode, power, capacity, reserve, protection, locked }: Gauge) {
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
  const positions = settings.map((id) => ({
    id,
    selected: mode === id,
    disabled: locked || id === mode || (id !== 'off' && !live),
  }))
  return { mode, meter, lamp, positions }
}
