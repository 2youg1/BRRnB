declare const GPUTextureUsage: Readonly<
  Record<'TEXTURE_BINDING' | 'COPY_DST' | 'RENDER_ATTACHMENT', GPUTextureUsageFlags>
>

export const frames = [
  { title: '港口', src: '../../game/art/title-port.png' },
  { title: '车站', src: '../../game/art/title-empty.png' },
  { title: '全城', src: '../../game/art/city.png' },
  { title: '工位', src: '../../game/art/office.png' },
  { title: '空厢', src: './stills/empty-bay.png' },
  { title: '过夜', src: './stills/cabin-midnight.png' },
  { title: '朝外', src: './stills/open-door.png' },
  { title: '枕边', src: './stills/from-bed.png' },
  { title: '车尾', src: './stills/ajar-van.png' },
]

export function element(id: string) {
  const el = document.getElementById(id)
  if (!el) throw Error('找不到控件 #' + id)
  return el
}

export function tag<K extends keyof HTMLElementTagNameMap>(name: K, parent: ParentNode = document) {
  const el = parent.querySelector(name)
  if (!el) throw Error('找不到 ' + name)
  return el
}

export function frameButtons(container: HTMLElement, choose: (index: number) => void) {
  return frames.map(({ title, src }, i) => {
    const button = document.createElement('button')
    const label = document.createElement('span')
    label.textContent = title
    button.append(label)
    button.style.backgroundImage = 'url(' + src + ')'
    button.onclick = () => choose(i)
    container.append(button)
    return button
  })
}

export function configure(canvas: HTMLCanvasElement, device: GPUDevice, format: GPUTextureFormat) {
  const ctx = canvas.getContext('webgpu')
  if (!(ctx instanceof GPUCanvasContext)) throw Error('无法创建 WebGPU 画布。')
  ctx.configure({ device, format, alphaMode: 'opaque' })
  return ctx
}

export function upload(device: GPUDevice, image: HTMLImageElement) {
  const size = [image.naturalWidth, image.naturalHeight]
  const texture = device.createTexture({
    size,
    format: 'rgba8unorm',
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT,
  })
  device.queue.copyExternalImageToTexture({ source: image }, { texture }, size)
  return texture
}

export function message(error: unknown) {
  return String(error && typeof error === 'object' && 'message' in error ? error.message || error : error)
}
