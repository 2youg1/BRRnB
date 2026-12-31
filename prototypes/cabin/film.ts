import { Film } from '../../src/film.ts'
import { FilmGPU } from '../../src/film-gpu.ts'
import { element as id } from './hud.ts'
export async function cabinFilm(
  device: GPUDevice,
  format: GPUTextureFormat,
  ctx: GPUCanvasContext,
  scene: () => { state?: object; hour: number },
  motion: MediaQueryList
) {
  const prefs = Film.load()
  const draw = await FilmGPU.create(device, format)
  const at = id<HTMLInputElement>('film-hour'),
    follow = id<HTMLInputElement>('film-follow'),
    label = id('film-time'),
    off = id('film-original')
  let view: GPUTextureView,
    dirty = false,
    until = 0,
    last = 0
  id('film-faders').innerHTML = Film.controls(prefs)
  function current() {
    const s = scene()
    return s.state ? (1320 + Math.round(s.hour * 60)) % 1440 : 1080
  }
  function sync() {
    if (follow.checked && +at.value !== current()) at.value = String(current())
    if (label.textContent !== Film.timeLabel(+at.value)) label.textContent = Film.timeLabel(+at.value)
  }
  function input(e: Event) {
    if (e.target === at) follow.checked = false
    if (e.target instanceof HTMLInputElement && e.target.dataset.film) Film.adjust(e.target, prefs)
    sync()
    dirty = true
  }
  id('film-box').addEventListener('input', input)
  id('film-box').addEventListener('beforetoggle', sync)
  off.onclick = () => {
    off.setAttribute('aria-pressed', String(off.getAttribute('aria-pressed') !== 'true'))
    dirty = true
  }
  id('film-default').onclick = () => {
    Object.assign(prefs, Film.defaults)
    Film.save(prefs)
    id('film-faders').innerHTML = Film.controls(prefs)
    off.setAttribute('aria-pressed', 'false')
    follow.checked = true
    sync()
    dirty = true
  }
  function finish(cmd: GPUCommandEncoder) {
    const profile = Film.profile(+at.value, prefs)
    draw(cmd, view, ctx.getCurrentTexture().createView(), profile, {
      still: motion.matches,
      split: off.getAttribute('aria-pressed') === 'true' ? 1 : 0,
    })
    dirty = false
    last = performance.now()
  }
  return {
    resize(target: (format: GPUTextureFormat) => GPUTextureView) {
      view = target(format)
    },
    input: () => view,
    paint(cmd: GPUCommandEncoder) {
      sync()
      finish(cmd)
      until = last + 2700
    },
    ready(t: number) {
      return dirty || (!motion.matches && !document.hidden && t - last >= 55 && t < until)
    },
    refresh() {
      const cmd = device.createCommandEncoder()
      finish(cmd)
      device.queue.submit([cmd.finish()])
    },
  }
}
