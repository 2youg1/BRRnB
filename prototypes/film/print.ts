import { tables, n, looks } from './grades.ts'
declare const GPUBufferUsage: Readonly<
  Record<'UNIFORM' | 'COPY_DST' | 'STORAGE' | 'COPY_SRC', GPUBufferUsageFlags>
>
declare const GPUTextureUsage: Readonly<Record<'TEXTURE_BINDING' | 'COPY_DST', GPUTextureUsageFlags>>
type PrintOptions = {
  k: number
  amount?: number
  grid?: 0 | 1 | 2
  split?: number
  glow?: boolean
  grain?: boolean
  adapt?: boolean
  quiet?: boolean
}
const shader = `
struct Settings {
 wh:vec2f, grid:f32,wipe:f32,
 k:f32, strength:f32, glow:f32, grain:f32,
 dt:f32, time:f32, adapt:f32, quiet:f32
}
@group(0) @binding(0) var src:texture_2d<f32>;
@group(0) @binding(1) var look:texture_3d<f32>;
@group(0) @binding(2) var sampling:sampler;
@group(0) @binding(3) var<uniform> f:Settings;
@group(0) @binding(4) var<storage,read_write> adapt:vec4f;
@group(0) @binding(5) var<storage,read> meter:vec4f;
@vertex fn vs(@builtin(vertex_index) i:u32)->@builtin(position) vec4f{
 let xy=vec2f(f32((i<<1u)&2u),f32(i&2u));
 return vec4f(xy*2.-1.,0.,1.);
}
fn pixel(uv:vec2f)->vec3f {
 return textureSampleLevel(src,sampling,uv,0.).rgb;
}
const luma=vec3f(.2126,.7152,.0722);
var<workgroup> totals:array<vec4f,128>;
@compute @workgroup_size(128) fn readScene(@builtin(local_invocation_index) idx:u32){
 var sum=vec4f(0.);
 for(var i=0u;i<8u;i++){
  let j=idx+128u*i;
  let uv=(vec2f(f32(j%32u),f32(j/32u))+.5)/32.;
  let c=pixel(uv);
  let y=dot(c,luma);
  let w=(1.-min(.88,1.65*dot(uv-.5,uv-.5)))*(.11+.89*smoothstep(.035,.19,y))*(1.-.76*smoothstep(.68,.96,y));
  sum+=vec4f(log2(.04+y)*w,w,smoothstep(.72,.99,y),smoothstep(.035,.165,c.r-c.b)*smoothstep(.33,.69,y));
 }
 totals[idx]=sum;
 workgroupBarrier();
 for(var step=64u;step>0u;step=step>>1u){
  if(idx<step){totals[idx]+=totals[idx+step];}
  workgroupBarrier();
 }
 if(idx==0u){
  let m=totals[0];
  let avg=exp2(m.x/m.y)-.04;
  let hot=m.z/1024.;
  let warm=m.w/1024.;
  var ev=clamp(log2(.342/max(.035,avg))*.49-.52*hot,-.45,.42);
  ev*=smoothstep(.018,.14,avg);
  let state=vec4f(ev,warm,hot,1.);
  let rate=select(1.26,3.9,ev<adapt.x);
  let fraction=select(1.-exp(-rate*max(.001,f.dt)),1.,adapt.w<.5||f.quiet>.5);
  adapt=mix(adapt,state,fraction);
 }
}
fn random(pos:vec2f)->f32{
 var p=fract(pos.xyx*vec3f(.1031,.1030,.0973));
 p+=dot(p,p.yzx+33.33);
 return fract((p.x+p.y)*p.z);
}
@fragment fn fs(@builtin(position) xy:vec4f)->@location(0) vec4f{
 let uv=xy.xy/f.wh;
 var k=f.k;
 var pos=uv;
 var loc=xy.xy;
 if(f.grid>.5){
   let div=select(vec2f(3.,3.),vec2f(1.,9.),f.grid>1.5);
   let quadrant=floor(uv*div);
   k=quadrant.x+div.x*quadrant.y;
   pos=fract(uv*div);
   loc=pos*f.wh/div;
 }
 let raw=pixel(pos);
 if(k<0.||uv.x<f.wipe||f.strength<.0001){return vec4f(raw,1.);}
 let j=i32(k);
 let dims=vec2f(textureDimensions(src));
 let pixelSize=dims.x/1580./dims;
 let y=dot(raw,luma);
 var halo=vec3f(0.);
 var mean=0.;
 var dir=vec2f(.992,.127);
 let radius=array<f32,9>(12.,16.,34.,23.,26.,13.,39.,19.,12.)[j];
 for(var i=0;i<16;i++){
  let t=(f32(i)+.5)/16.;
  let c=pixel(pos+dir*pixelSize*(1.15+t*t*radius));
  let n=dot(c,luma);
  mean+=n/16.;
  let w=smoothstep(.5,.94,n+.12*max(.0,c.r-c.b))*(1.-.72*t);
  halo+=c*c*w/10.24;
  dir=vec2f(-.73737*dir.x-.67549*dir.y,.67549*dir.x-.73737*dir.y);
 }
 let m=meter.xyz*f.adapt;
 let local=clamp(y-mean,-.088,.088);
 let definition=array<f32,9>(.12,.136,.06,.088,.047,.15,.065,.2,.195)[j];
 let gradeInput=clamp(raw+local*definition,vec3f(0.),vec3f(1.));
 let gain=exp2(m.x*.77);
 let adjusted=gradeInput*gain/(1.+gradeInput*(gain-1.));
 let lutUV=(adjusted*32.+vec3f(.5,.5,33.*k+.5))/vec3f(textureDimensions(look));
 var color=textureSampleLevel(look,sampling,lutUV,0.).rgb;
 let h=dot(color,luma);
 let hot=smoothstep(.075,.36,raw.r-raw.b)*smoothstep(.24,.7,y);
 let warmth=array<f32,9>(.04,.105,.068,.14,.032,.01,.075,.095,0.)[j]*hot;
 color+=vec3f(.58,.245,.028)*warmth*(1.-color);
 if(f.glow>.5){
   let tint=array<vec3f,9>(vec3f(.095,.061,.041),vec3f(.16,.091,.055),vec3f(.32,.149,.045),vec3f(.44,.075,.045),vec3f(.16,.119,.066),vec3f(.085,.147,.082),vec3f(.395,.138,.293),vec3f(.25,.115,.073),vec3f(.096))[j];
   color+=halo*tint*(1.-color)*(.85+.55*smoothstep(.004,.08,m.y));
 }
 if(j==8){color=vec3f(dot(color,luma));}
 let vig=array<f32,9>(.064,.096,.059,.138,.073,.107,.122,.093,.114)[j];
 color*=1.-vig*smoothstep(.062,.54,dot(pos-.5,pos-.5));
 if(f.grain>.5){
   let point=floor(loc/max(1.,f.wh.x/(1720.*select(1.,3.,f.grid==1.))));
   let seed=select(floor(f.time*18.),0.,f.quiet>.5);
   let base=point+vec2f(seed*3.17,seed*7.97);
   let grain=random(base)+random(base+23.756)-1.;
   color+=grain*array<f32,9>(.019,.023,.022,.031,.024,.023,.015,.018,.034)[j]*(.19+.81*4.*h*(1.-h));
 }
 return vec4f(mix(raw,color,f.strength),1.);
}
`
export async function printing(device: GPUDevice, format: GPUTextureFormat) {
  const module = device.createShaderModule({ code: shader })
  const error = (await module.getCompilationInfo()).messages.find((e) => e.type === 'error')
  if (error) throw Error(error.lineNum + ' ' + error.message)
  const pipeline = await device.createRenderPipelineAsync({
    layout: 'auto',
    vertex: { module, entryPoint: 'vs' },
    fragment: { module, entryPoint: 'fs', targets: [{ format }] },
  })
  const measure = await device.createComputePipelineAsync({
    layout: 'auto',
    compute: { module, entryPoint: 'readScene' },
  })
  const uniform = device.createBuffer({ size: 48, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST })
  const history = device.createBuffer({ size: 16, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC })
  const linear = device.createSampler({ magFilter: 'linear', minFilter: 'linear' })
  const lut = device.createTexture({
    size: [n, n, n * looks.length],
    dimension: '3d',
    format: 'rgba16float',
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
  })
  device.queue.writeTexture(
    { texture: lut },
    new Float16Array(tables()),
    { bytesPerRow: n * 8, rowsPerImage: n },
    [n, n, n * looks.length]
  )
  let source: GPUTextureView | undefined,
    graphics: GPUBindGroup,
    compute: GPUBindGroup,
    last = 0
  function input(view: GPUTextureView) {
    if (view === source) return
    source = view
    const base = [
      { binding: 0, resource: source },
      { binding: 2, resource: linear },
      { binding: 3, resource: { buffer: uniform } },
    ]
    graphics = device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: [
        ...base,
        { binding: 1, resource: lut.createView() },
        { binding: 5, resource: { buffer: history } },
      ],
    })
    compute = device.createBindGroup({
      layout: measure.getBindGroupLayout(0),
      entries: [...base, { binding: 4, resource: { buffer: history } }],
    })
  }
  return (
    encoder: GPUCommandEncoder,
    canvas: HTMLCanvasElement,
    ctx: GPUCanvasContext,
    view: GPUTextureView,
    { k, amount = 1, grid = 0, split = 0, glow = true, grain = true, adapt = true, quiet = false }: PrintOptions
  ) => {
    input(view)
    const now = performance.now() * 0.001
    const dt = Math.min(0.12, Math.max(0.001, now - last))
    last = now
    device.queue.writeBuffer(
      uniform,
      0,
      new Float32Array([
        canvas.width,
        canvas.height,
        grid,
        split,
        k,
        amount,
        +glow,
        +grain,
        dt,
        now % 8192,
        +adapt,
        +quiet,
      ])
    )
    const read = encoder.beginComputePass()
    read.setPipeline(measure)
    read.setBindGroup(0, compute)
    read.dispatchWorkgroups(1)
    read.end()
    const pass = encoder.beginRenderPass({
      colorAttachments: [
        {
          view: ctx.getCurrentTexture().createView(),
          loadOp: 'clear',
          clearValue: [0, 0, 0, 1],
          storeOp: 'store',
        },
      ],
    })
    pass.setPipeline(pipeline)
    pass.setBindGroup(0, graphics)
    pass.draw(3)
    pass.end()
  }
}
