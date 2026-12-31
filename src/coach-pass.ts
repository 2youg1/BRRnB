import { Engine } from '@babylonjs/core/Engines/engine.js'
import { Constants } from '@babylonjs/core/Engines/constants.js'
import '@babylonjs/core/Engines/Extensions/engine.multiRender.js'
import { Buffer, VertexBuffer } from '@babylonjs/core/Buffers/buffer.js'
import { Texture } from '@babylonjs/core/Materials/Textures/texture.js'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture.js'
import { ThinTexture } from '@babylonjs/core/Materials/Textures/thinTexture.js'
import type { Effect } from '@babylonjs/core/Materials/effect.js'
import type { RenderTargetWrapper } from '@babylonjs/core/Engines/renderTargetWrapper.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { coachMeshes } from './coach-mesh'
import { coachKinds, type CoachModel, type CoachKind } from './coach-model'
import { vertex, surface, cast, occlusion, depth, screen, resolve, frameFields, inputs } from './coach-light'
import type { Truck } from './vehicle'
import type { Point } from './coachwork'

export type Frame = {
  eyePos: Point
  viewRight: Point
  viewUp: Point
  viewForward: Point
  kx: number
  ky: number
  shiftX: number
  shiftY: number
  background: 0 | 1 | 2
  ortho: boolean
  open: boolean
  overview: boolean
  left: number
  right: number
  hatch: number
  hour: number
  damp: number
  snow: boolean
  lamp: number[]
  cup: number[]
  wet: number[]
  key: Point
  length: number
  width: number
  grade: { amount: number; blend: number; frost: number }
  seconds: number
  motor: Truck['motor']
}
const beamFields = ['keyLightPos', 'keyRight', 'keyTop', 'keyDirection', 'lampRight', 'lampTop', 'lampDirection']
const white = { r: 1, g: 1, b: 1, a: 1 },
  clear = { r: 0, g: 0, b: 0, a: 0 }
type Instances = { count: number; size: number; buffer: Buffer; attributes: Record<string, VertexBuffer> }
function shapes(engine: Engine) {
  const batches = new Map<CoachKind, Instances>()
  const bases = new Map<CoachKind, { vertices: Buffer; index: ReturnType<Engine['createIndexBuffer']> }>()
  function upload({ parts }: CoachModel) {
    for (const kind of coachKinds) {
      const data = parts[kind]
      let batch = batches.get(kind)
      if (!data.length) {
        if (batch) batch.count = 0
        continue
      }
      if (!batch || batch.size < data.length) {
        batch?.buffer.dispose()
        let geometry = bases.get(kind)
        if (!geometry) {
          const mesh = coachMeshes.get(kind)!
          geometry = {
            vertices: new Buffer(engine, mesh.vertices, false, 6),
            index: engine.createIndexBuffer(mesh.indices),
          }
          bases.set(kind, geometry)
        }
        const size = Math.ceil(data.length / 160) * 160
        const buffer = new Buffer(engine, new Float32Array(size), true, 20, false, true)
        const attributes: Record<string, VertexBuffer> = {
          position: geometry.vertices.createVertexBuffer('position', 0, 3),
          normal: geometry.vertices.createVertexBuffer('normal', 3, 3),
        }
        for (const [i, name] of inputs.slice(2).entries())
          attributes[name] = buffer.createVertexBuffer(name, 4 * i, 4, 20, true)
        batch = { count: 0, size, buffer, attributes }
        batches.set(kind, batch)
      }
      batch.buffer.updateDirectly(data, 0)
      batch.count = data.length / 20
    }
  }
  function draw(effect: Effect, interactive: boolean) {
    for (const [kind, batch] of batches) {
      if (!batch.count) continue
      const { full, indices } = coachMeshes.get(kind)!
      engine.bindBuffers(batch.attributes, bases.get(kind)!.index, effect)
      engine.drawElementsType(
        Constants.MATERIAL_TriangleFillMode,
        interactive ? full : 0,
        interactive ? indices.length - full : full,
        batch.count
      )
    }
    engine.unbindInstanceAttributes()
  }
  function dispose() {
    for (const batch of batches.values()) batch.buffer.dispose()
    for (const { vertices, index } of bases.values()) {
      vertices.dispose()
      engine._releaseBuffer(index)
    }
  }
  return { upload, draw, dispose }
}
function spot(effect: Effect, key: 'lamp' | 'key', p: Vector3, to: Vector3, angle: number) {
  const dir = to.subtract(p).normalize()
  const right = Vector3.Cross(dir, Math.abs(dir.y) > 0.96 ? Vector3.Forward() : Vector3.Up()).normalize()
  effect.setVector3(key + 'Right', right.scale(angle))
  effect.setVector3(key + 'Top', Vector3.Cross(right, dir).scale(angle))
  effect.setVector3(key + 'Direction', dir)
}
function decals({ paint, badge, emblem }: Truck) {
  const sheet = document.createElement('canvas')
  sheet.width = 512
  sheet.height = 256
  const ctx = sheet.getContext('2d')
  if (!ctx) throw new Error('无法绘制车身标志')
  ctx.fillStyle = '#f2eee1'
  ctx.fillRect(0, 0, 512, 128)
  ctx.fillStyle = '#' + paint.stripe
  ctx.save()
  ctx.translate(18, 21)
  ctx.scale(8.6, 8.6)
  ctx.fill(new Path2D(emblem))
  ctx.restore()
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = 'bold 82px sans-serif'
  ctx.fillStyle = '#23374a'
  ctx.fillText(badge, 345, 67, 278)
  ctx.fillStyle = paint.drive === 'electric' ? '#337755' : '#255693'
  ctx.fillRect(0, 128, 512, 128)
  ctx.font = 'bold 99px sans-serif'
  ctx.fillStyle = '#f4ecd5'
  ctx.fillText(badge, 256, 198, 461)
  return new Uint8Array(ctx.getImageData(0, 0, 512, 256).data.buffer)
}

export function engineFor(canvas: HTMLCanvasElement) {
  return new Engine(canvas, false, {
    alpha: true,
    premultipliedAlpha: false,
    stencil: false,
    preserveDrawingBuffer: true,
    audioEngine: false,
    adaptToDeviceRatio: false,
  })
}

export function coachPass(engine: Engine, onLoad: () => void) {
  if (engine.webGLVersion < 2) throw Error('车辆需要 WebGL 2')
  const caps = engine.getCaps()
  const low = !(caps.textureHalfFloatRender && caps.textureHalfFloatLinearFiltering)
  const shadowSize = Math.min(1024, caps.maxTextureSize)
  const map = () =>
    engine.createRenderTargetTexture(shadowSize, {
      generateMipMaps: false,
      samplingMode: Texture.NEAREST_SAMPLINGMODE,
    })
  const key = map(),
    lamp = map()
  const texture = (rt: RenderTargetWrapper, i = 0) => {
    const image = new ThinTexture(rt.textures?.[i] ?? null)
    image.wrapU = image.wrapV = Texture.CLAMP_ADDRESSMODE
    return image
  }
  const studioMap = texture(key),
    lampMap = texture(lamp)
  let mrt: RenderTargetWrapper | undefined
  let colorTex: ThinTexture, dataTex: ThinTexture
  const f = low ? Constants.TEXTURETYPE_UNSIGNED_BYTE : Constants.TEXTURETYPE_HALF_FLOAT
  const screenBuffer = () => new VertexBuffer(engine, [-1, -1, 3, -1, -1, 3], 'position', false, false, 2)
  let batch = shapes(engine)
  const triangle = { position: screenBuffer() }
  const labels = RawTexture.CreateRGBATexture(new Uint8Array(512 * 256 * 4), 512, 256, engine, true, false)
  const harbor = new Texture('art/title-empty.png', engine, true, false, Texture.BILINEAR_SAMPLINGMODE, onLoad)
  harbor.wrapU = harbor.wrapV = Texture.CLAMP_ADDRESSMODE
  const uniforms = frameFields.concat(beamFields)
  const pre = engine.createEffect({ vertexSource: vertex, fragmentSource: occlusion }, inputs, uniforms)
  const light = engine.createEffect({ vertexSource: vertex, fragmentSource: surface }, inputs, uniforms, [
    'studioMap',
    'lampMap',
    'landscape',
    'labels',
  ])
  const shadow = engine.createEffect({ vertexSource: cast, fragmentSource: depth }, inputs, [...uniforms, 'slot'])
  const post = engine.createEffect({ vertexSource: screen, fragmentSource: resolve }, ['position'], frameFields, [
    'colorTex',
    'dataTex',
    'horizon',
  ])
  const passes = [pre, shadow, light, post]
  let plate = '',
    dirty = true,
    shadowScale = 1
  let model: CoachModel | undefined
  function size(width: number, height: number) {
    if (mrt && mrt.width === width && mrt.height === height) return
    engine.setSize(width, height)
    engine.setViewport({ x: 0, y: 0, width: 1, height: 1 })
    mrt?.dispose()
    mrt = engine.createMultipleRenderTarget(
      { width, height },
      {
        generateMipMaps: false,
        textureCount: 2,
        types: [f, f],
        samplingModes: [Texture.BILINEAR_SAMPLINGMODE, Texture.NEAREST_SAMPLINGMODE],
      }
    )
    colorTex = texture(mrt)
    dataTex = texture(mrt, 1)
  }
  function setup(e: Effect, p: Frame, w: number, h: number) {
    engine.enableEffect(e)
    e.setFloat4('eyePos', ...p.eyePos, 1)
    e.setFloat4('viewRight', ...p.viewRight, p.kx)
    e.setFloat4('viewUp', ...p.viewUp, p.ky)
    e.setFloat4('viewForward', ...p.viewForward, 0)
    e.setFloat4('opts', p.left, p.right, p.hatch, p.hour)
    e.setFloat4('dims', w, h, +p.open, p.damp)
    e.setFloat4('lampPos', p.lamp[0], p.lamp[1], p.lamp[2], p.lamp[3])
    e.setFloat4('heaterPos', p.lamp[4], p.lamp[5], p.lamp[6], p.lamp[7])
    e.setFloat4('motion', p.seconds, p.motor, +p.overview, shadowScale)
    e.setFloat4('cup', p.cup[0], p.cup[1], p.cup[2], p.cup[3])
    e.setFloat4('wet', p.wet[0], p.wet[1], p.wet[2], p.wet[3])
    e.setFloat4('planar', p.shiftX, p.shiftY, p.background, +p.ortho)
    e.setFloat4('body', p.length, p.width, +p.snow, p.open ? -0.112 : 0.36)
    e.setFloat4('look', p.grade.blend, p.grade.amount, p.grade.frost, +low)
    if (e === post || e === pre) return
    const studio = new Vector3(...p.key)
    e.setVector3('keyLightPos', studio)
    spot(e, 'key', studio, new Vector3(0, 0.68, 0), p.open ? 1.17 : 0.81)
    spot(e, 'lamp', Vector3.FromArray(p.lamp), new Vector3(0, 0.54, 0), 0.365)
  }
  function render(w: number, h: number, truck: Truck, geometry: CoachModel, p: Frame, interactive: boolean) {
    for (const effect of passes) {
      if (effect.isReady()) continue
      const error = effect.getCompilationError()
      if (error) throw Error(error)
      return false
    }
    size(w, h)
    if (!mrt) return false
    const id = truck.badge + truck.paint.stripe + truck.paint.style
    if (id !== plate) {
      labels.update(decals(truck))
      plate = id
    }
    if (model !== geometry || dirty) {
      batch.upload(geometry)
      model = geometry
      dirty = true
    }
    engine.setState(false)
    engine.setDepthBuffer(true)
    engine.setDepthFunctionToLessOrEqual()
    engine.depthCullingState.depthMask = true
    if (dirty || (!interactive && shadowScale < 1)) {
      shadowScale = interactive ? 0.5 : 1
      const side = shadowScale * shadowSize
      setup(shadow, p, w, h)
      for (const [i, target] of [key, lamp].entries()) {
        engine.bindFramebuffer(target, 0, side, side, true)
        engine.clear(white, true, true, false)
        if (i === 0 || p.lamp[3]) {
          shadow.setInt('slot', i)
          batch.draw(shadow, interactive)
        }
        engine.unBindFramebuffer(target)
      }
      dirty = false
    }
    engine.bindFramebuffer(mrt, 0, w, h, true)
    engine.bindAttachments(engine.buildTextureLayout([true, true]))
    engine.clear(clear, true, true, false)
    setup(pre, p, w, h)
    engine.setColorWrite(false)
    batch.draw(pre, interactive)
    engine.setColorWrite(true)
    engine.setDepthWrite(false)
    setup(light, p, w, h)
    light.setTexture('studioMap', studioMap)
    light.setTexture('lampMap', lampMap)
    light.setTexture('landscape', harbor.isReady() ? harbor : labels)
    light.setTexture('labels', labels)
    batch.draw(light, interactive)
    engine.setDepthWrite(true)
    engine.unBindMultiColorAttachmentFramebuffer(mrt, true)
    engine.restoreDefaultFramebuffer()
    engine.setDepthBuffer(false)
    setup(post, p, w, h)
    post.setTexture('colorTex', colorTex)
    post.setTexture('dataTex', dataTex)
    post.setTexture('horizon', harbor.isReady() ? harbor : labels)
    engine.bindBuffers(triangle, null, post)
    engine.drawArraysType(Constants.MATERIAL_TriangleFillMode, 0, 3)
    return true
  }
  engine.onContextRestoredObservable.add(() => {
    batch.dispose()
    triangle.position.dispose()
    batch = shapes(engine)
    triangle.position = screenBuffer()
    model = undefined
    plate = ''
    onLoad()
  })
  function dispose() {
    batch.dispose()
    triangle.position.dispose()
    labels.dispose()
    harbor.dispose()
    key.dispose()
    lamp.dispose()
    mrt?.dispose()
    for (const e of passes) e.dispose()
    engine.dispose()
  }
  return { render, dispose }
}
