import { BrowserGame } from './browser.ts'
import { bindBrowserControls } from './browser-controls.ts'
import { bindMotion } from './motion.ts'
import { bindVehicleLifecycle } from './vehicle-view.ts'
import { bindFilmLifecycle } from './film-scene.ts'
import { startGame } from './ui.ts'

export const game = new BrowserGame()
bindBrowserControls(game)
bindVehicleLifecycle()
bindFilmLifecycle()
bindMotion()
startGame(game)
