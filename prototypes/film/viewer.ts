import { looks, cube } from './grades.ts'
import { printing } from './print.ts'
import { frames, element as $, tag, frameButtons, configure, upload, message } from './frames.ts'
type Mode = 'grid' | 'wipe' | 'single'
type Renderer = { device: GPUDevice; ctx: GPUCanvasContext; pipeline: Awaited<ReturnType<typeof printing>> }
const main = tag('main')
const canvas = tag('canvas', main)
const player = $('player')
const amount = tag('input')
const downloadButton = $('download')
if (!(downloadButton instanceof HTMLButtonElement)) throw Error('找不到导出按钮。')
const download = downloadButton
let renderer: Renderer | undefined
let current: { texture: GPUTexture; view: GPUTextureView; index: number } | undefined
let stack = false
let mode: Mode = 'grid',
  wiping = 0.5,
  pick = 0,
  frame = 0,
  token = 0
const modes = document.querySelectorAll<HTMLButtonElement>('button[data-mode]')
function mark(el: Element, value: boolean) {
  el.setAttribute('aria-pressed', String(value))
}
const on = (id: string) => $(id).getAttribute('aria-pressed') === 'true'
function caption(k: number) {
  const [index, title, brief] = looks[k]
  return '<i>' + index + '</i><b>' + title + '</b><small>参考《' + brief + '》</small>'
}
function arrange() {
  if (!current) return
  stack = matchMedia('(max-width:520px) and (orientation:portrait)').matches && mode === 'grid'
  main.classList.toggle('stack', stack)
  const ratio = current.texture.width / current.texture.height / (stack ? 9 : 1)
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
  if (!current || !renderer) return
  const { device, pipeline, ctx } = renderer
  const encoder = device.createCommandEncoder()
  pipeline(encoder, canvas, ctx, current.view, {
    grid: mode === 'grid' ? (stack ? 2 : 1) : 0,
    split: mode === 'wipe' ? wiping : 0,
    k: pick,
    amount: amount.valueAsNumber / 100,
    glow: on('halation'),
    grain: on('grain'),
    adapt: on('adapt'),
    quiet: reduce.matches,
  })
  device.queue.submit([encoder.finish()])
  if (on('adapt') && !reduce.matches && !pending && performance.now() < settle) {
    pending = true
    void device.queue.onSubmittedWorkDone().then(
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
  download.disabled = pick < 0
  download.textContent = mode === 'grid' ? '导出 ' + looks[Math.max(pick, 0)][1] + ' ↓' : '导出 LUT ↓'
  if (stack !== (matchMedia('(max-width:520px) and (orientation:portrait)').matches && mode === 'grid')) arrange()
  for (const el of modes) mark(el, el.dataset.mode === mode)
  for (const el of $('grades').children) mark(el, Number(el.getAttribute('data-k')) === pick)
  for (const el of $('panes').children) el.classList.toggle('active', Number(el.getAttribute('data-k')) === pick)
  for (const [k, el] of buttons.entries()) mark(el, k === frame)
  $('bar').style.left = wiping * 100 + '%'
  $('split').setAttribute('aria-valuenow', String(Math.round(wiping * 100)))
  $('pct').textContent = amount.value + '%'
  render()
}
function choose(k: number) {
  pick = k
  if (mode === 'grid' || k === -1) mode = 'single'
  show()
}
async function changeFrame(k: number) {
  frame = k
  if (!renderer) return
  const request = ++token
  if (current?.index === k) {
    show()
    return
  }
  const img = new Image()
  img.src = frames[k].src
  await img.decode()
  if (request !== token) return
  const texture = upload(renderer.device, img)
  current?.texture.destroy()
  current = { texture, view: texture.createView(), index: k }
  if (!reduce.matches) settle = performance.now() + 2900
  arrange()
  show()
  $('loading').hidden = true
}
function fail(error: unknown) {
  $('loading').hidden = false
  $('loading').textContent = '需要支持 WebGPU 的浏览器。' + message(error).slice(0, 200)
  console.error($('loading').textContent)
}
async function start() {
  const adapter = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' })
  if (!adapter) throw Error('没有可用的图形适配器。')
  const device = await adapter.requestDevice()
  device.addEventListener('uncapturederror', (e) => fail(e.error))
  void device.lost.then(fail)
  const format = navigator.gpu.getPreferredCanvasFormat()
  const ctx = configure(canvas, device, format)
  renderer = { device, ctx, pipeline: await printing(device, format) }
  await changeFrame(frame)
  new ResizeObserver(arrange).observe(main)
}
for (let i = -1; i < looks.length; i++) {
  const btn = document.createElement('button')
  btn.dataset.k = String(i)
  btn.textContent = i < 0 ? '原画' : looks[i][1]
  btn.title = i < 0 ? '0 · 原画' : i + 1 + ' · 参考《' + looks[i][2] + '》'
  btn.onclick = () => choose(i)
  $('grades').append(btn)
  if (i < 0) continue
  const pane = document.createElement('button')
  pane.dataset.k = String(i)
  pane.innerHTML = caption(i)
  pane.onclick = () => choose(i)
  $('panes').append(pane)
}
const buttons = frameButtons($('frames'), (i) => {
  void changeFrame(i).catch(fail)
})
for (const el of modes)
  el.onclick = () => {
    const next = el.dataset.mode
    if (next !== 'grid' && next !== 'wipe' && next !== 'single') return
    mode = next
    if (pick < 0) pick = 0
    show()
  }
for (const id of ['halation', 'grain', 'adapt'])
  $(id).onclick = () => {
    mark($(id), !on(id))
    render()
  }
amount.oninput = show
const split = $('split')
const set = (x: number) => {
  wiping = Math.min(0.995, Math.max(0.005, x))
  show()
}
function position(e: PointerEvent) {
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
  if (e.target instanceof HTMLInputElement) return
  if (e.key === 'Escape') {
    mode = 'grid'
    pick = Math.max(0, pick)
    show()
  }
  if (/^[0-9]$/.test(e.key)) choose(+e.key - 1)
  if (['ArrowLeft', 'ArrowRight'].includes(e.key)) {
    const d = e.key === 'ArrowLeft' ? -1 : 1
    if (e.target === split) set(wiping + 0.025 * d)
    else void changeFrame((frame + d + frames.length) % frames.length).catch(fail)
    e.preventDefault()
  }
}
download.onclick = () => {
  if (pick < 0) return
  const link = document.createElement('a')
  const url = URL.createObjectURL(
    new Blob([cube(pick, amount.valueAsNumber / 100)], { type: 'application/octet-stream' })
  )
  link.href = url
  link.download = 'BRRnB-' + looks[pick][3] + '-' + amount.value + '-sRGB.cube'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}
show()
void start().catch(fail)
