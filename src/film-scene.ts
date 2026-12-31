import { Film, type FilmProfile } from './film.ts'
import { FilmGPU } from './film-gpu.ts'
declare const GPUTextureUsage: Readonly<
  Record<'TEXTURE_BINDING' | 'COPY_DST' | 'RENDER_ATTACHMENT', GPUTextureUsageFlags>
>
type Renderer = { device: GPUDevice; format: GPUTextureFormat; draw: Awaited<ReturnType<typeof FilmGPU.create>> }
type Layer = {
  canvas: HTMLCanvasElement
  url: string
  src?: GPUTexture
  ctx?: GPUCanvasContext
  gpu?: Renderer
  view?: GPUTextureView
  key?: string
}
type Fade = { from: FilmProfile; start: number; duration: number }

const prefs = Film.load()
const layers = new Map<Element, Layer>()
let destination: FilmProfile,
  fade: Fade | null,
  pending = false
let renderer: Promise<Renderer | null> | undefined,
  frame: FilmProfile,
  queued = false,
  failed = false
async function init() {
  const adapter = await navigator.gpu?.requestAdapter()
  if (!adapter) return null
  const device = await adapter.requestDevice()
  const format = navigator.gpu.getPreferredCanvasFormat()
  const draw = await FilmGPU.create(device, format)
  void device.lost.then(disable)
  device.addEventListener('uncapturederror', disable)
  return { device, format, draw }
}
function release(host: Element) {
  const layer = layers.get(host)
  if (!layer) return
  layer.canvas.remove()
  layer.src?.destroy()
  layer.ctx?.unconfigure()
  layers.delete(host)
}
function disable(error: unknown = undefined) {
  if (error) console.warn(typeof error === 'object' && 'error' in error ? error.error || error : error)
  failed = true
  for (const host of layers.keys()) release(host)
}
function fit(canvas: HTMLCanvasElement, style: CSSStyleDeclaration) {
  const [x, y] = style.backgroundSize.split(' ')
  const px = style.backgroundPositionX
  const py = style.backgroundPositionY
  const cover = x === 'cover'
  Object.assign(canvas.style, {
    width: cover ? '100%' : x,
    height: cover ? '100%' : y || x,
    objectFit: cover ? 'cover' : 'fill',
    objectPosition: style.backgroundPosition,
    left: cover ? '0' : px,
    top: cover ? '0' : py,
    translate: cover ? 'none' : 'calc(-1 * ' + px + ') calc(-1 * ' + py + ')',
  })
}
async function attach(host: Element, layer: Layer) {
  const image = new Image()
  image.src = layer.url
  const [gpu] = await Promise.all([renderer, image.decode()])
  if (!gpu) {
    disable()
    return
  }
  if (layers.get(host) !== layer || !host.isConnected) return
  const { device, format } = gpu
  const canvas = layer.canvas
  canvas.width = image.naturalWidth
  canvas.height = image.naturalHeight
  const size = [canvas.width, canvas.height]
  const src = (layer.src = device.createTexture({
    size,
    format: 'rgba8unorm',
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT,
  }))
  device.queue.copyExternalImageToTexture({ source: image }, { texture: src }, size)
  const ctx = canvas.getContext('webgpu')
  if (!(ctx instanceof GPUCanvasContext)) {
    disable()
    return
  }
  layer.ctx = ctx
  ctx.configure({ device, format, alphaMode: 'opaque' })
  layer.gpu = gpu
  layer.view = src.createView()
  queue()
}
function queue() {
  if (!queued && !pending && !failed && frame) {
    queued = true
    requestAnimationFrame(paint)
  }
}
function paint(now: number) {
  queued = false
  if (failed) return
  if (fade) {
    const t = (now - fade.start) / fade.duration
    frame = t >= 1 ? destination : Film.transition(fade.from, destination, prefs, t)
    if (t >= 1) fade = null
  }
  let submitted
  const hosts = [...document.querySelectorAll('.ob-wall,.ob-room,.dsk-wall,.dsk-bench,.av-back')]
  const art = document.getElementById('art')
  if (art && !document.querySelector('.ob-wall,.ob-room,.ob-road')) hosts.push(art)
  for (const host of layers.keys()) if (!hosts.includes(host)) release(host)
  const key = [frame.amount, frame.blend, frame.frost].join('/')
  for (const host of hosts) {
    const style = getComputedStyle(host)
    const url = style.backgroundImage.match(/^url\("(.+)"\)$/)?.[1]
    if (!url || (!frame.amount && !frame.frost)) {
      release(host)
      continue
    }
    let layer = layers.get(host)
    if (layer?.url !== url) {
      release(host)
      const canvas = document.createElement('canvas')
      canvas.setAttribute('aria-hidden', 'true')
      canvas.className = 'film-art'
      layer = { canvas, url }
      layers.set(host, layer)
      renderer ??= init()
      attach(host, layer).catch(disable)
    }
    if (!layer.gpu || !layer.view || !layer.ctx) continue
    fit(layer.canvas, style)
    if (layer.key === key && layer.canvas.parentNode === host) continue
    const { device, draw } = layer.gpu
    const cmd = device.createCommandEncoder()
    draw(cmd, layer.view, layer.ctx.getCurrentTexture().createView(), frame)
    device.queue.submit([cmd.finish()])
    submitted = device.queue
    layer.key = key
    if (!layer.canvas.isConnected) host.prepend(layer.canvas)
  }
  if (fade) {
    if (submitted) {
      pending = true
      submitted.onSubmittedWorkDone().then(() => {
        pending = false
        queue()
      }, disable)
    } else queue()
  }
}
function update(time: number, cfg: { neutral?: boolean; still?: boolean }) {
  const cold = cfg.neutral ? 0 : Number(document.body.dataset.cold) || 0
  const next = Film.profile(time, cfg.neutral ? { day: 0, night: 0 } : prefs, cold)
  if (!frame || cfg.still || cfg.neutral || failed || !layers.size) {
    frame = next
    fade = null
  } else if (next.night !== destination.night || next.frost !== destination.frost) {
    fade = {
      start: performance.now(),
      from: frame,
      duration: 240 + 520 * Math.max(Math.abs(frame.night - next.night), Math.abs(frame.frost - next.frost)),
    }
  } else if (!fade) {
    frame = next
  }
  destination = next
  const n = next.night
  const twilight = 4 * n * (1 - n)
  const outside = Film.between('oklch(27% .054 249 / .13)', 'oklch(20.5% .067 261 / .58)', n)
  document.documentElement.style.setProperty(
    '--sky-light',
    Film.between(outside, 'oklch(48% .12 38 / .26)', twilight)
  )
  document.documentElement.style.setProperty('--evening', n.toFixed(4))
  queue()
}
export function bindFilmLifecycle() {
  window.addEventListener('resize', queue)
}
export const FilmScene = Object.freeze({ update, prefs })

export type FilmSceneApi = typeof FilmScene
