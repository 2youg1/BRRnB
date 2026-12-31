import { game } from '../src/main.ts'
import { Shell } from '../src/shell'

const modules = Object.entries(game).filter(([name]) => /^[A-Z]/.test(name))
Object.assign(globalThis, Object.fromEntries(modules), {
  CampRoom: game.CampRoom,
  Radio: game.Radio,
  htmlText: game.htmlText,
  animateCity: game.animateCity,
  Shell,
})
