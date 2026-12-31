import { Film } from '../../src/film.ts'
import { FilmGPU } from '../../src/film-gpu.ts'
import { frames, element as $, tag, frameButtons, configure, upload, message } from './frames.ts'

type Mode = 'time' | 'intensity' | 'solo' | 'wipe'
type Pane = { canvas: HTMLCanvasElement; ctx: GPUCanvasContext; key?: string }
type Renderer = { device: GPUDevice; panes: Pane[]; draw: Awaited<ReturnType<typeof FilmGPU.create>> }
const figs = [...document.querySelectorAll('figure')]
const main = tag('main')
const clock = tag('time')
const time = tag('input')
const modes = document.querySelectorAll<HTMLButtonElement>('button[data-mode]')
const mark = (el: Element, on: boolean) => el.setAttribute('aria-pressed', String(on))
const prefs = Film.load()
let current = 0,
  mode: Mode = matchMedia('(min-width:1000px)').matches ? 'time' : 'solo',
  minute = 1080,
  wiping = 0.5,
  run = false
let renderer: Renderer | undefined
let source: { texture: GPUTexture; view: GPUTextureView } | undefined
let stamp = 0,
  queued = false,
  busy = false,
  dirty = false,
  serial = 0
const center = () => mode !== 'time' && mode !== 'intensity'
function size() {
  if (!source) return
  const src = source.texture
  const stack = getComputedStyle(main).flexDirection === 'column'
  const cols = !stack && !center() ? 3 : 1,
    rows = stack && !center() ? 3 : 1
  const r = src.width / src.height
  const w = Math.floor(
    Math.min((main.clientWidth - 4 * (cols - 1)) / cols, (r * (main.clientHeight - 2 * (rows - 1))) / rows)
  )
  figs.forEach((el, i) => {
    el.hidden = center() && i !== 1
    el.style.width = w + 'px'
    el.style.height = Math.round(w / r) + 'px'
    tag('figcaption', el).hidden = center()
  })
}
function paint() {
  queued = false
  if (!source || !renderer || busy || !dirty || document.hidden) return
  const { device, draw, panes } = renderer
  dirty = false
  const base = Film.profile(minute, prefs)
  const original = Film.profile(minute, { day: 0, night: 0 })
  const full = Film.profile(minute, { day: 100, night: 100 })
  const profiles =
    mode === 'time' ? [Film.profile(720, prefs), base, Film.profile(1320, prefs)] : [original, base, full]
  let sent = false
  for (let i = 0; i < 3; i++) {
    if (figs[i].hidden) continue
    const p = profiles[i]
    const pct = Math.round(100 * p.amount) + '%'
    const name =
      mode === 'time'
        ? ['12:00  暗红', Film.timeLabel(minute) + '  试映', '22:00  雪线'][i]
        : ['原画', '当前设置', '满强度'][i]
    const caption = tag('figcaption', figs[i])
    caption.innerHTML = '<b>' + name + '</b> ' + pct
    const pane = panes[i]
    const split = mode === 'wipe' ? wiping : 0
    const key = [serial, p.blend, p.amount, split].join('/')
    if (key === pane.key) continue
    const cmd = device.createCommandEncoder()
    draw(cmd, source.view, pane.ctx.getCurrentTexture().createView(), p, { split })
    device.queue.submit([cmd.finish()])
    sent = true
    pane.key = key
  }
  if (sent) {
    busy = true
    void device.queue.onSubmittedWorkDone().then(() => {
      busy = false
      if (dirty) request()
    }, fail)
  }
}
function request() {
  dirty = true
  if (!queued && !busy) {
    queued = true
    requestAnimationFrame(paint)
  }
}
function update() {
  const p = Film.profile(minute, prefs)
  clock.textContent = Film.timeLabel(minute)
  time.value = String(minute)
  time.setAttribute('aria-valuetext', clock.textContent)
  $('amount').textContent = '强度 ' + Math.round(p.amount * 100) + '%'
  $('wipe').setAttribute('aria-valuenow', String(Math.round(wiping * 100)))
  tag('i', wipe).style.left = wiping * 100 + '%'
  request()
}
function show(m: Mode) {
  mode = m
  main.classList.toggle('multi', !center())
  $('wipe').hidden = mode !== 'wipe'
  modes.forEach((b) => mark(b, b.dataset.mode === m))
  size()
  update()
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) request()
})
function pause() {
  run = false
  mark($('auto'), false)
  $('auto').textContent = '播放一天'
}
function set(m: number) {
  pause()
  minute = (1440 + m) % 1440
  update()
}
function play(now: number) {
  if (!run) return
  const dt = Math.max(0, Math.min(0.2, (now - stamp) / 1000))
  stamp = now
  if (!document.hidden) {
    const mid = Film.profile(minute).night
    minute = (minute + dt * (mid === 0 || mid === 1 ? 102 : 25)) % 1440
    update()
  }
  requestAnimationFrame(play)
}
$('auto').onclick = () => {
  if (run) return pause()
  run = true
  stamp = performance.now()
  mark($('auto'), true)
  $('auto').textContent = '暂停'
  requestAnimationFrame(play)
}
time.oninput = () => set(time.valueAsNumber)
$('faders').innerHTML = Film.controls(prefs)
$('faders').oninput = (e) => {
  if (e.target instanceof HTMLInputElement && Film.adjust(e.target, prefs)) update()
}
$('reset').onclick = () => {
  Object.assign(prefs, Film.defaults)
  Film.save(prefs)
  $('faders').innerHTML = Film.controls(prefs)
  wiping = 0.5
  set(1080)
}
for (const b of document.querySelectorAll<HTMLButtonElement>('button[data-t]'))
  b.onclick = () => set(Number(b.dataset.t))
for (const b of modes)
  b.onclick = () => {
    const next = b.dataset.mode
    if (next === 'time' || next === 'intensity' || next === 'solo' || next === 'wipe') show(next)
  }
function slide(n: number) {
  wiping = Math.max(0, Math.min(1, n))
  update()
}
const wipe = $('wipe')
function position(e: PointerEvent) {
  const rect = wipe.getBoundingClientRect()
  slide((e.clientX - rect.left) / rect.width)
}
wipe.onpointerdown = (e) => {
  wipe.setPointerCapture(e.pointerId)
  position(e)
}
wipe.onpointermove = (e) => {
  if (wipe.hasPointerCapture(e.pointerId)) position(e)
}
wipe.ondblclick = () => slide(0.5)
window.onkeydown = (e) => {
  if (e.target instanceof HTMLInputElement || e.ctrlKey || e.altKey || e.metaKey) return
  if (e.key === 'Escape') {
    show('solo')
    pause()
  }
  if (e.key === ' ' && !(e.target instanceof HTMLButtonElement)) {
    e.preventDefault()
    $('auto').click()
  }
  if (['ArrowLeft', 'ArrowRight'].includes(e.key)) {
    const d = e.key === 'ArrowLeft' ? -1 : 1
    if (e.target === wipe) slide(wiping + 0.025 * d)
    else set(minute + d * (e.shiftKey ? 60 : 5))
    e.preventDefault()
  }
}
async function scene(i: number) {
  if (!renderer) return
  const token = ++serial
  const img = new Image()
  img.src = frames[i].src
  await img.decode()
  if (token !== serial) return
  const texture = upload(renderer.device, img)
  source?.texture.destroy()
  source = { texture, view: texture.createView() }
  renderer.panes.forEach((p) => {
    p.canvas.width = texture.width
    p.canvas.height = texture.height
    p.key = undefined
  })
  current = i
  buttons.forEach((b, k) => mark(b, k === i))
  $('status').hidden = true
  show(mode)
}
function fail(e: unknown) {
  pause()
  $('status').hidden = false
  $('status').textContent = '请使用支持 WebGPU 的浏览器。' + message(e).slice(0, 150)
}
async function start() {
  const adapter = await navigator.gpu?.requestAdapter()
  if (!adapter) throw Error('需要 WebGPU。')
  const device = await adapter.requestDevice()
  const format = navigator.gpu.getPreferredCanvasFormat()
  device.addEventListener('uncapturederror', (e) => fail(e.error))
  void device.lost.then(fail)
  const draw = await FilmGPU.create(device, format)
  const panes = figs.map((el) => {
    const canvas = tag('canvas', el)
    return { canvas, ctx: configure(canvas, device, format) }
  })
  renderer = { device, draw, panes }
  await scene(current)
  new ResizeObserver(size).observe(main)
}
const buttons = frameButtons($('views'), (i) => {
  void scene(i).catch(fail)
})
void start().catch(fail)
