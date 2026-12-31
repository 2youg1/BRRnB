import { game } from '../src/main.ts'
import { drivingInput } from './driving-input.ts'
import type { WorldState } from '../src/core'
import { Shell } from '../src/shell'

const modules = Object.entries(game).filter(([name]) => /^[A-Z]/.test(name))
Object.assign(globalThis, Object.fromEntries(modules), {
  CampRoom: game.CampRoom,
  Radio: game.Radio,
  drivingInput: (state: WorldState) => drivingInput(game, state),
  htmlText: game.htmlText,
  animateCity: game.animateCity,
  Shell,
})
