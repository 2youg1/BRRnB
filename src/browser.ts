import { createAmbient } from './ambient.ts'
import { FilmGPU } from './film-gpu.ts'
import { createFoley } from './foley.ts'
import { createRime } from './rime.ts'
import { Scenes } from './scenes.ts'
export class BrowserGame extends Scenes {
  readonly FilmGPU = FilmGPU
  readonly animateCity: ReturnType<typeof createAmbient> = createAmbient(this)
  readonly Foley: ReturnType<typeof createFoley> = createFoley(this)
  readonly Rime: ReturnType<typeof createRime> = createRime(this)
}
