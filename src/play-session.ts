import type { WorldState, OpenSlot, StartSettings } from './state'
import type { createVenueViews } from './venue-views'

export type PlaySession = {
  readonly current: WorldState | null
  readonly slot: OpenSlot
  readonly cfg: { sound: boolean; still: boolean; big: boolean; neutral: boolean }
  readonly onStreet: boolean
  readonly path: readonly string[]
  readonly openingTerms: Required<StartSettings> & { seed: string }
  readonly windowDays: number
  readonly inspectDay: number | null
  readonly venueViews: ReturnType<typeof createVenueViews>
  playing(): WorldState
  get(): string
  feedback(value: string): void
}
