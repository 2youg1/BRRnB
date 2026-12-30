import '../../game/film.js'
import '../../game/film-gpu.js'
import { frames, titles } from './frames.js'
const $ = (id) => document.getElementById(id)
const all = (q) => Array.from(document.querySelectorAll(q))
const figs = all('figure')
const main = document.querySelector('main')
const clock = document.querySelector('time')
const mark = (el, on) => el.setAttribute('aria-pressed', String(on))
const prefs = Film.load()
let current = 0,
  mode = matchMedia('(min-width:1000px)').matches ? 'time' : 'solo',
  minute = 1080,
  wiping = 0.5,
  run = false
let device,
  src,
  view,
  panes,
  stamp = 0,
  queued = false,
  busy = false,
  dirty = false,
  serial = 0
const center = () => mode !== 'time' && mode !== 'intensity'
function size() {
  if (!src) return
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
    el.querySelector('figcaption').hidden = center()
  })
}
function paint() {
  queued = false
  if (!src || busy || !dirty || document.hidden) return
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
    const caption = figs[i].querySelector('figcaption')
    caption.innerHTML = '<b>' + name + '</b> ' + pct
    const pane = panes[i]
    const split = mode === 'wipe' ? wiping : 0
    const key = [serial, p.blend, p.amount, split].join('/')
    if (key === pane.key) continue
    const cmd = device.createCommandEncoder()
    pane.draw(cmd, view, pane.ctx.getCurrentTexture().createView(), p, { split })
    device.queue.submit([cmd.finish()])
    sent = true
    pane.key = key
  }
  if (sent) {
    busy = true
    device.queue.onSubmittedWorkDone().then(() => {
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
  $('time').value = minute
  $('time').setAttribute('aria-valuetext', clock.textContent)
  $('amount').textContent = '强度 ' + Math.round(p.amount * 100) + '%'
  $('wipe').setAttribute('aria-valuenow', Math.round(wiping * 100))
  $('wipe').querySelector('i').style.left = wiping * 100 + '%'
  request()
}
function show(m) {
  mode = m
  main.classList.toggle('multi', !center())
  $('wipe').hidden = mode !== 'wipe'
  all('nav button').forEach((b) => mark(b, b.dataset.mode === m))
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
function set(m) {
  pause()
  minute = (1440 + m) % 1440
  update()
}
function play(now) {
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
$('time').oninput = (e) => set(+e.target.value)
$('faders').innerHTML = Film.controls(prefs)
$('faders').oninput = (e) => {
  if (Film.adjust(e.target, prefs)) update()
}
$('reset').onclick = () => {
  Object.assign(prefs, Film.defaults)
  Film.save(prefs)
  $('faders').innerHTML = Film.controls(prefs)
  wiping = 0.5
  set(1080)
}
for (const b of all('[data-t]')) b.onclick = () => set(+b.dataset.t)
for (const b of all('[data-mode]')) b.onclick = () => show(b.dataset.mode)
function slide(n) {
  wiping = Math.max(0, Math.min(1, n))
  update()
}
const wipe = $('wipe')
function position(e) {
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
  if (e.target.tagName === 'INPUT' || e.ctrlKey || e.altKey || e.metaKey) return
  if (e.key === 'Escape') {
    show('solo')
    pause()
  }
  if (e.key === ' ' && e.target.tagName !== 'BUTTON') {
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
async function scene(i) {
  if (!panes) return
  const token = ++serial
  const img = new Image()
  img.src = frames[i]
  await img.decode()
  if (token !== serial) return
  src?.destroy()
  const size = [img.naturalWidth, img.naturalHeight]
  src = device.createTexture({
    size,
    format: 'rgba8unorm',
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT,
  })
  device.queue.copyExternalImageToTexture({ source: img }, { texture: src }, size)
  view = src.createView()
  panes.forEach((p) => {
    p.canvas.width = src.width
    p.canvas.height = src.height
    p.key = null
  })
  current = i
  all('#views button').forEach((b, k) => mark(b, k === i))
  $('status').hidden = true
  show(mode)
}
function fail(e) {
  pause()
  $('status').hidden = false
  $('status').textContent = '请使用支持 WebGPU 的浏览器。' + String(e?.message || e).slice(0, 150)
}
async function start() {
  const adapter = await navigator.gpu?.requestAdapter()
  if (!adapter) throw Error('需要 WebGPU。')
  device = await adapter.requestDevice()
  const format = navigator.gpu.getPreferredCanvasFormat()
  device.onuncapturederror = (e) => fail(e.error)
  device.lost.then(fail)
  const draw = await FilmGPU.create(device, format)
  panes = figs.map((el) => {
    const canvas = el.querySelector('canvas')
    const ctx = canvas.getContext('webgpu')
    ctx.configure({ device, format, alphaMode: 'opaque' })
    return { canvas, ctx, draw }
  })
  await scene(current)
  new ResizeObserver(size).observe(main)
}
for (const [i, t] of titles.entries()) {
  const b = document.createElement('button')
  b.innerHTML = '<span>' + t + '</span>'
  b.style.backgroundImage = 'url(' + frames[i] + ')'
  b.onclick = () => scene(i).catch(fail)
  $('views').append(b)
}
start().catch(fail)
