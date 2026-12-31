import W from '../game/world.js'
import '../game/slot.js'

const { WorldSeed, Slot } = globalThis as typeof globalThis & { WorldSeed: unknown; Slot: unknown }

export { W, WorldSeed, Slot }
