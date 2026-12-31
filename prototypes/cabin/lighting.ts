import type { CabinDrawing } from '../../src/cabin/fittings.ts'
declare const GPUTextureUsage: Readonly<Record<'TEXTURE_BINDING' | 'RENDER_ATTACHMENT', GPUTextureUsageFlags>>
declare const GPUBufferUsage: Readonly<Record<'UNIFORM' | 'COPY_DST', GPUBufferUsageFlags>>
export const shadowShader = `
struct Spot{
 origin:vec4f, right:vec4f, top:vec4f, direction:vec4f
}
@group(0) @binding(4) var<uniform> beams:array<Spot,2>;
@group(0) @binding(5) var shadowDepth:texture_depth_2d_array;
@group(0) @binding(6) var shadowSampler:sampler_comparison;
override beamIndex:u32=0u;

fn project(spot:Spot,q:vec3f)->vec4f{
 let v=q-spot.origin.xyz;
 let d=dot(v,spot.direction.xyz);
 return vec4f(dot(v,spot.right.xyz),dot(v,spot.top.xyz),d-.043,d);
}
@vertex fn castShadow(@location(0) pt:vec3f,@location(1) normal:vec3f,@builtin(instance_index) i:u32)->@builtin(position) vec4f{
 let o=part[i];
 if(o.c.w==33.||o.c.w==27.||o.c.w==28.||o.c.w==23.){return vec4f(2.,2.,2.,1.);}
 let p=o.p.xyz+mat3x3f(o.x.xyz,o.y.xyz,o.z.xyz)*((vec3f(o.x.w,o.y.w,o.z.w)-o.p.w)*pt+normal*o.p.w);
 return project(beams[beamIndex],p);
}
fn visibility(q:vec3f,n:vec3f,index:i32)->f32{
 let spot=beams[index];
 let d=spot.origin.xyz-q;
 let angle=max(0.,dot(normalize(d),n));
 let off=(.0026+.006*(1.-angle))*max(.37,length(d))*(1.+.3*f32(index));
 let c=project(spot,q+n*off);
 if(c.w<=.06||max(abs(c.x),abs(c.y))>=c.w){return 1.;}
 let center=.5+vec2f(.5,-.5)*c.xy/c.w;
 let depth=c.z/c.w-.043*off/(c.w*c.w);
 let px=1./vec2f(textureDimensions(shadowDepth));
 let radius=px*select(2.35,1.52,index==1);
 var lit=0.;
 var a=vec2f(1.,0.);
 for(var j=0;j<9;j++){
  let p=center+radius*a*sqrt((.5+f32(j))/9.);
  lit+=textureSampleCompareLevel(shadowDepth,shadowSampler,p,index,depth);
  a=vec2f(a.x*(-.737)-a.y*.675,a.x*.675-a.y*.737);
 }
 let border=max(abs(c.x),abs(c.y))/c.w;
 return mix(lit/9.,1.,smoothstep(.91,1.,border));
}
`
function unit(p: readonly number[]) {
  const d = Math.hypot(...p) || 1
  return p.map((x) => x / d)
}
function cross(a: readonly number[], b: readonly number[]) {
  return a.map((_, i) => a[(i + 1) % 3] * b[(i + 2) % 3] - a[(i + 2) % 3] * b[(i + 1) % 3])
}
function spot(p: readonly number[], to: readonly number[], angle: number) {
  const dir = unit(to.map((x, i) => x - p[i]))
  const right = unit(cross(dir, Math.abs(dir[1]) > 0.96 ? [0, 0, 1] : [0, 1, 0]))
  return [...p, 1, ...right.map((v) => v * angle), 0, ...cross(right, dir).map((v) => v * angle), 0, ...dir, 0]
}
const studio = {
  L: [1.18, 2.8, -2.4],
  R: [-1.3, 2.8, 2.3],
  F: [-1.9, 3.2, 0.97],
  T: [1.1, -1.9, 0.8],
}
export async function shadows(
  device: GPUDevice,
  module: GPUShaderModule,
  buffer: GPUVertexBufferLayout,
  instances: GPUBuffer
) {
  const two = [0, 1]
  const views = device.createBuffer({ size: 128, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST })
  const map = device.createTexture({
    size: [1280, 1280, 2],
    format: 'depth24plus',
    usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
  })
  const layers = two.map((i) => map.createView({ dimension: '2d', baseArrayLayer: i, arrayLayerCount: 1 }))
  const sampler = device.createSampler({ compare: 'less-equal', minFilter: 'linear', magFilter: 'linear' })
  const pipes = await Promise.all(
    two.map((i) =>
      device.createRenderPipelineAsync({
        layout: 'auto',
        vertex: { module, entryPoint: 'castShadow', constants: { beamIndex: i }, buffers: [buffer] },
        primitive: { topology: 'triangle-list' },
        depthStencil: {
          depthWriteEnabled: true,
          depthCompare: 'less',
          format: 'depth24plus',
          depthBias: 1,
          depthBiasSlopeScale: 1.3,
        },
      })
    )
  )
  const bindings = pipes.map((pipe) =>
    device.createBindGroup({
      layout: pipe.getBindGroupLayout(0),
      entries: [
        { binding: 1, resource: { buffer: instances } },
        { binding: 4, resource: { buffer: views } },
      ],
    })
  )
  return {
    entries: [
      { binding: 4, resource: { buffer: views } },
      { binding: 5, resource: map.createView({ dimension: '2d-array' }) },
      { binding: 6, resource: sampler },
    ],
    paint(
      cmd: GPUCommandEncoder,
      scene: CabinDrawing,
      source: readonly number[],
      draw: (pass: GPURenderPassEncoder) => void
    ) {
      const studioPos = scene.overview ? [1.94, 3.23, scene.wallNear === 'R' ? 1.99 : -1.99] : studio[scene.face]
      const key = scene.open
        ? spot(studioPos, [0, 0.68, 0], 1.17)
        : spot([2.57, 1.48, -0.34], [-0.3, 0.65, 0.09], 0.81)
      const lamp = spot(source.slice(0, 3), [0, 0.54, 0], 0.365)
      device.queue.writeBuffer(views, 0, new Float32Array([...key, ...lamp]))
      for (const i of two) {
        if (i === 1 && !source[3]) continue
        const pass = cmd.beginRenderPass({
          colorAttachments: [],
          depthStencilAttachment: {
            view: layers[i],
            depthClearValue: 1,
            depthLoadOp: 'clear',
            depthStoreOp: 'store',
          },
        })
        pass.setPipeline(pipes[i])
        pass.setBindGroup(0, bindings[i])
        draw(pass)
        pass.end()
      }
    },
  }
}
