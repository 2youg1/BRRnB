import { looks, cube } from './grades.js'
import { printing } from './print.js'
import { frames as src, titles as names } from './frames.js'
const $ = (id) => document.getElementById(id)
const main = document.querySelector('main')
const canvas = $('screen'),
  player = $('player')
let device,
  ctx,
  pipeline,
  format,
  view,
  current,
  loaded = -1
let stack = false
let mode = 'grid',
  wiping = 0.5,
  pick = 0,
  frame = 0,
  token = 0
const modes = document.querySelectorAll('[data-mode]')
function mark(el, value) {
  el.setAttribute('aria-pressed', String(value))
}
const on = (id) => $(id).getAttribute('aria-pressed') === 'true'
function caption(k) {
  const [index, title, brief] = looks[k]
  return '<i>' + index + '</i><b>' + title + '</b><small>参考《' + brief + '》</small>'
}
function arrange() {
  if (!current) return
  stack = matchMedia('(max-width:520px) and (orientation:portrait)').matches && mode === 'grid'
  main.classList.toggle('stack', stack)
  const ratio = current.width / current.height / (stack ? 9 : 1)
  const w = Math.floor(stack ? main.clientWidth : Math.min(main.clientWidth, main.clientHeight * ratio))
  if (w <= 0) return
  player.style.width = w + 'px'
  player.style.height = Math.round(w / ratio) + 'px'
  const scale = Math.min(2, window.devicePixelRatio, 2800 / w, (7600 * ratio) / w)
  canvas.width = Math.round((w * scale) / 3) * 3
  canvas.height = Math.round((w * scale) / ratio / 9) * 9
  render()
}
const reduce = matchMedia('(prefers-reduced-motion: reduce)')
let pending = false,
  settle = 0
function render() {
  if (!current) return
  const encoder = device.createCommandEncoder()
  pipeline(encoder, canvas, ctx, view, {
    grid: mode === 'grid' ? (stack ? 2 : 1) : 0,
    split: mode === 'wipe' ? wiping : 0,
    k: pick,
    amount: +$('amount').value / 100,
    glow: on('halation'),
    grain: on('grain'),
    adapt: on('adapt'),
    quiet: reduce.matches,
  })
  device.queue.submit([encoder.finish()])
  if (on('adapt') && !reduce.matches && !pending && performance.now() < settle) {
    pending = true
    device.queue.onSubmittedWorkDone().then(
      () =>
        setTimeout(() => {
          pending = false
          render()
        }, 36),
      fail
    )
  }
}
function show() {
  $('panes').hidden = mode !== 'grid'
  $('single').hidden = mode !== 'single'
  $('split').hidden = mode !== 'wipe'
  $('after').textContent = looks[Math.max(pick, 0)][1]
  $('single').innerHTML = pick < 0 ? '<b>原画</b>' : caption(pick)
  $('download').disabled = pick < 0
  $('download').textContent = mode === 'grid' ? '导出 ' + looks[Math.max(pick, 0)][1] + ' ↓' : '导出 LUT ↓'
  if (stack !== (matchMedia('(max-width:520px) and (orientation:portrait)').matches && mode === 'grid')) arrange()
  for (const el of modes) mark(el, el.dataset.mode === mode)
  for (const el of $('grades').children) mark(el, +el.dataset.k === pick)
  for (const el of $('panes').children) el.classList.toggle('active', +el.dataset.k === pick)
  for (const [k, el] of [...$('frames').children].entries()) mark(el, k === frame)
  $('bar').style.left = wiping * 100 + '%'
  $('split').setAttribute('aria-valuenow', String(Math.round(wiping * 100)))
  $('pct').textContent = $('amount').value + '%'
  render()
}
function choose(k) {
  pick = k
  if (mode === 'grid' || k === -1) mode = 'single'
  show()
}
async function changeFrame(k) {
  frame = k
  if (!device || !pipeline) return
  const request = ++token
  if (loaded === k) {
    show()
    return
  }
  const img = new Image()
  img.src = src[k]
  await img.decode()
  if (request !== token) return
  const tex = device.createTexture({
    size: [img.naturalWidth, img.naturalHeight],
    format: 'rgba8unorm',
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT,
  })
  device.queue.copyExternalImageToTexture({ source: img }, { texture: tex }, [tex.width, tex.height])
  current?.destroy()
  current = tex
  loaded = k
  view = current.createView()
  if (!reduce.matches) settle = performance.now() + 2900
  arrange()
  show()
  $('loading').hidden = true
}
function fail(error) {
  $('loading').hidden = false
  $('loading').textContent = '需要支持 WebGPU 的浏览器。' + String(error?.message || error).slice(0, 200)
  console.error($('loading').textContent)
}
async function start() {
  const adapter = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' })
  if (!adapter) throw Error('没有可用的图形适配器。')
  device = await adapter.requestDevice()
  device.onuncapturederror = (e) => fail(e.error)
  device.lost.then(fail)
  ctx = canvas.getContext('webgpu')
  format = navigator.gpu.getPreferredCanvasFormat()
  ctx.configure({ device, format, alphaMode: 'opaque' })
  pipeline = await printing(device, format)
  await changeFrame(frame)
  new ResizeObserver(arrange).observe(main)
}
for (let i = -1; i < looks.length; i++) {
  const btn = document.createElement('button')
  btn.dataset.k = i
  btn.textContent = i < 0 ? '原画' : looks[i][1]
  btn.title = i < 0 ? '0 · 原画' : i + 1 + ' · 参考《' + looks[i][2] + '》'
  btn.onclick = () => choose(i)
  $('grades').append(btn)
  if (i < 0) continue
  const pane = document.createElement('button')
  pane.dataset.k = i
  pane.innerHTML = caption(i)
  pane.onclick = () => choose(i)
  $('panes').append(pane)
}
for (let i = 0; i < src.length; i++) {
  const btn = document.createElement('button')
  btn.innerHTML = '<span>' + names[i] + '</span>'
  btn.style.backgroundImage = 'url(' + src[i] + ')'
  btn.onclick = () => changeFrame(i).catch(fail)
  $('frames').append(btn)
}
for (const el of modes)
  el.onclick = () => {
    mode = el.dataset.mode
    if (pick < 0) pick = 0
    show()
  }
for (const id of ['halation', 'grain', 'adapt'])
  $(id).onclick = () => {
    mark($(id), !on(id))
    render()
  }
$('amount').oninput = show
const split = $('split')
const set = (x) => {
  wiping = Math.min(0.995, Math.max(0.005, x))
  show()
}
function position(e) {
  const rect = player.getBoundingClientRect()
  set((e.clientX - rect.left) / rect.width)
}
split.onpointerdown = (e) => {
  split.setPointerCapture(e.pointerId)
  position(e)
}
split.onpointermove = (e) => {
  if (split.hasPointerCapture(e.pointerId)) position(e)
}
split.ondblclick = () => set(0.5)
window.onkeydown = (e) => {
  if (e.target.tagName === 'INPUT') return
  if (e.key === 'Escape') {
    mode = 'grid'
    pick = Math.max(0, pick)
    show()
  }
  if (/^[0-9]$/.test(e.key)) choose(+e.key - 1)
  if (['ArrowLeft', 'ArrowRight'].includes(e.key)) {
    const d = e.key === 'ArrowLeft' ? -1 : 1
    if (e.target === split) set(wiping + 0.025 * d)
    else changeFrame((frame + d + src.length) % src.length).catch(fail)
    e.preventDefault()
  }
}
$('download').onclick = () => {
  if (pick < 0) return
  const link = document.createElement('a')
  const url = URL.createObjectURL(
    new Blob([cube(pick, +$('amount').value / 100)], { type: 'application/octet-stream' })
  )
  link.href = url
  link.download = 'BRRnB-' + looks[pick][3] + '-' + $('amount').value + '-sRGB.cube'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}
show()
start().catch(fail)
