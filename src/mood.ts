import { D, H, period, minute } from './calendar.ts'
import type { WorldState } from './state'
export function pleasant(s: WorldState) {
  const morning = period(s) + (minute(s) < 360 ? -D : 0) + 6 * H
  if ((s.brightAt ?? -D) < morning) s.blue = Math.max(0, (s.blue || 0) - 3)
  s.brightAt = s.t
}
