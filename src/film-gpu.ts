import type { FilmProfile } from './film'
declare const GPUTextureUsage: Readonly<Record<'TEXTURE_BINDING' | 'STORAGE_BINDING', GPUTextureUsageFlags>>
declare const GPUBufferUsage: Readonly<Record<'UNIFORM' | 'COPY_DST' | 'STORAGE', GPUBufferUsageFlags>>
type Binding = [number, GPUBindingResource]
type Source = { meter: GPUBindGroup; image: GPUBindGroup; last: number }
type Options = { split?: number; meter?: boolean; still?: boolean }

const code = `
struct Grade { blend:f32, amount:f32, frost:f32, split:f32, dt:f32, meter:f32, still:f32, padding:f32 }
@group(0) @binding(0) var<uniform> grade:Grade;
@group(0) @binding(1) var outputTable:texture_storage_3d<rgba16float,write>;
@group(0) @binding(2) var table:texture_3d<f32>;
@group(0) @binding(3) var linear:sampler;
@group(0) @binding(4) var src:texture_2d<f32>;
@group(0) @binding(5) var<storage,read_write> history:vec2f;
@group(0) @binding(6) var<storage,read> meter:vec2f;
const tau=6.28318530718;
fn oklab(rgb:vec3f)->vec3f{
 let x=select(rgb/12.92,pow((rgb+.055)/1.055,vec3f(2.4)),rgb>.04045*vec3f(1.));
 let lms=pow(vec3f(dot(x,vec3f(.41222147,.53633254,.05144599)),
                   dot(x,vec3f(.2119035,.68069955,.10739696)),
                   dot(x,vec3f(.08830246,.28171884,.6299787))),vec3f(1./3.));
 return vec3f(dot(lms,vec3f(.21045426,.79361779,-.00407205)),
              dot(lms,vec3f(1.9779985,-2.4285922,.45059371)),
              dot(lms,vec3f(.02590404,.78277177,-.80867577)));
}
fn polar(lab:vec3f)->vec3f{
 let c=length(lab.yz);
 var h=0.;
 if(c>.00001){h=atan2(lab.z,lab.y);}
 return vec3f(lab.x,c,h);
}
fn blendLCH(a:vec3f,b:vec3f,t:f32)->vec3f{
 if(t<=0.){return a;}
 if(t>=1.){return b;}
 let arc=tau*(fract((b.z-a.z)/tau+.5)-.5);
 let neutral=1.-smoothstep(.00001,.012,min(a.y,b.y));
 let follow=t*b.y/max(.000001,mix(a.y,b.y,t));
 let progress=mix(t,follow,neutral);
 let hue=a.z+arc*progress;
 let opposite=smoothstep(1.28,2.95,abs(arc));
 let chroma=mix(a.y,b.y,t)*(1.-opposite*4.*progress*(1.-progress));
 return vec3f(mix(a.x,b.x,t),chroma,hue);
}
fn toLinear(l:f32,ab:vec2f)->vec3f{
 let a=l+vec3f(.39633778,-.10556135,-.08948418)*ab.x+vec3f(.21580376,-.06385417,-1.29148555)*ab.y;
 let x=a*a*a;
 return vec3f(dot(x,vec3f(4.07674166,-3.30771159,.23096993)),
              dot(x,vec3f(-1.268438,2.6097574,-.3413194)),
              dot(x,vec3f(-.00419609,-.70341861,1.7076147)));
}
fn inGamut(c:vec3f)->bool{return all(c>=vec3f(-.000001))&&all(c<=vec3f(1.000001));}
fn display(lch:vec3f)->vec3f{
 let l=clamp(lch.x,0.,1.);
 let ab=lch.y*vec2f(cos(lch.z),sin(lch.z));
 var x=toLinear(l,ab);
 if(!inGamut(x)){
   var lo=0.; var hi=1.;
   for(var i=0;i<8;i++){
     let c=(lo+hi)*.5;
     if(inGamut(toLinear(l,ab*c))){lo=c;}else{hi=c;}
   }
   x=toLinear(l,ab*lo);
 }
 x=saturate(x);
 return select(x*12.92,1.055*pow(x,vec3f(1./2.4))-.055,x>vec3f(.0031308));
}
fn curve(l:f32,p:array<f32,9>)->f32{
 let z=saturate(l)*8.;
 let i=min(7,i32(z));
 let t=z-f32(i);
 let a=p[i]; let b=p[i+1];
 let u=select(.5*(b-p[max(0,i-1)]),b-a,i==0);
 let v=select(.5*(p[min(8,i+2)]-a),b-a,i==7);
 return mix(a,b,t*t*(3.-2.*t))+t*(1.-t)*((1.-t)*u-t*v);
}
fn palette(rgb:vec3f)->vec3f{
 let lab=oklab(rgb);
 let raw=polar(lab);
 let l=lab.x;let a=lab.y;let b=lab.z;
 let cold=smoothstep(.005,.109,-b);
 let fire=smoothstep(.002,.086,b+.23*a);
 let mid=smoothstep(.05,.4,l)*(1.-smoothstep(.65,1.,l));
 let dark=smoothstep(0.,.17,l)*(1.-smoothstep(.24,.69,l));
 let high=smoothstep(.54,.93,l);
 let neutral=1.-smoothstep(.02,.13,raw.y);
 let earth=smoothstep(.005,.11,b)*smoothstep(-.035,.045,a);
 let red=smoothstep(.045,.18,a)*smoothstep(.001,.071,b);
 let sky=smoothstep(.004,.065,-b)*smoothstep(.16,.6,l);
 let warm=smoothstep(.024,.125,b)*smoothstep(.45,.83,l);
 let pale=smoothstep(.77,1.,l);
 let dayL=curve(l,array<f32,9>(.04,.098,.188,.293,.443,.634,.797,.917,.992));
 let day=polar(vec3f(
  dayL+.038*dark+.022*warm+.022*red-.012*sky,
  a*(.33+.41*fire)+.003*dark-.012*mid-.012*high+.024*fire*mid+.022*warm+.02*red,
  b*(.31+.26*fire)-.005*dark+.013*mid+.023*warm+.014*fire+.023*high-.016*pale));
 let nightL=curve(l,array<f32,9>(.027,.121,.239,.377,.536,.676,.805,.908,.987));
 let chroma=.32-.105*cold+.335*fire;
 let night=polar(vec3f(
  nightL+.019*dark+.071*sky+.014*warm-.015*earth-.03*sky*high,
  a*chroma+.001*cold*mid-.006*mid-.014*dark-.002*neutral*high+.012*earth,
  b*chroma-.013*mid-.024*dark-.006*high+.011*fire*mid+.02*warm+.011*pale));
 let look=blendLCH(day,night,grade.blend);
 let gray=(1.-smoothstep(.003,.035,raw.y))*4.*grade.blend*(1.-grade.blend);
 let tone=vec3f(look.x,look.y*(1.-.7*gray),look.z);
 var result=blendLCH(raw,tone,grade.amount);
 if(grade.frost>0.){
   let f=grade.frost*(1.-.38*warm);
   result=vec3f(result.x*(1.-.107*f),result.y*(1.-.6*f),result.z+.276*f);
 }
 return display(result);
}
@compute @workgroup_size(4,4,4)
fn bake(@builtin(global_invocation_id) p:vec3u){
 let size=textureDimensions(outputTable);
 if(any(p>=size)){return;}
 let rgb=vec3f(p)/vec3f(size-1u);
 textureStore(outputTable,p,vec4f(palette(rgb),1.));
}
const luma=vec3f(.2126,.7152,.0722);
var<workgroup> totals:array<vec2f,128>;
@compute @workgroup_size(128)
fn measure(@builtin(local_invocation_index) idx:u32){
 var sum=vec2f(0.);
 for(var i=0u;i<8u;i++){
  let j=idx+128u*i;
  let uv=(vec2f(f32(j%32u),f32(j/32u))+.5)/32.;
  let y=dot(textureSampleLevel(src,linear,uv,0.).rgb,luma);
  let w=(1.-min(.88,1.65*dot(uv-.5,uv-.5)))*(.11+.89*smoothstep(.035,.19,y))*(1.-.76*smoothstep(.68,.96,y));
  sum+=vec2f(log2(.04+y)*w,w);
 }
 totals[idx]=sum;
 workgroupBarrier();
 for(var step=64u;step>0u;step=step>>1u){
  if(idx<step){totals[idx]+=totals[idx+step];}
  workgroupBarrier();
 }
 if(idx==0u){
  let avg=exp2(totals[0].x/totals[0].y)-.04;
  let ev=clamp(log2(.342/max(.035,avg))*.49,-.45,.42)*smoothstep(.018,.14,avg);
  let rate=select(1.26,3.9,ev<history.x);
  let t=select(1.-exp(-rate*grade.dt),1.,history.y<.5||grade.still>.5);
  history=vec2f(mix(history.x,ev,t),1.);
 }
}
@vertex fn vs(@builtin(vertex_index) i:u32)->@builtin(position) vec4f{
 let xy=vec2f(f32((i<<1u)&2u),f32(i&2u));
 return vec4f(xy*2.-1.,0.,1.);
}
@fragment fn fs(@builtin(position) xy:vec4f)->@location(0) vec4f{
 let dims=vec2f(textureDimensions(src));
 let uv=xy.xy/dims;
 let raw=textureLoad(src,vec2i(xy.xy),0).rgb;
 if(uv.x<grade.split||(grade.amount==0.&&grade.frost==0.)){return vec4f(raw,1.);}
 let gain=exp2(meter.x*grade.meter*grade.amount*.77);
 let input=raw*gain/(1.+raw*(gain-1.));
 let n=f32(textureDimensions(table).x);
 let uvw=(input*(n-1.)+.5)/n;
 var color=textureSampleLevel(table,linear,uvw,0.).rgb;
 let vignette=mix(.138,.096,grade.blend)*smoothstep(.062,.54,dot(uv-.5,uv-.5));
 color*=1.-grade.amount*vignette;
 return vec4f(color,1.);
}
`

async function create(device: GPUDevice, format: GPUTextureFormat) {
  const module = device.createShaderModule({ code, label: 'OKLCH' })
  const make = (entryPoint: string) =>
    device.createComputePipelineAsync({ layout: 'auto', compute: { module, entryPoint } })
  const [bake, measure, print] = await Promise.all([
    make('bake'),
    make('measure'),
    device.createRenderPipelineAsync({
      layout: 'auto',
      vertex: { module, entryPoint: 'vs' },
      fragment: { module, entryPoint: 'fs', targets: [{ format }] },
    }),
  ])
  const size = 33
  const lut = device.createTexture({
    size: [size, size, size],
    format: 'rgba16float',
    dimension: '3d',
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.STORAGE_BINDING,
  })
  const table = lut.createView()
  const uniform = device.createBuffer({ size: 32, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST })
  const sampler = device.createSampler({ magFilter: 'linear', minFilter: 'linear' })
  const bind = (pipeline: GPUComputePipeline | GPURenderPipeline, entries: Binding[]) =>
    device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: [
        { binding: 0, resource: { buffer: uniform } },
        ...entries.map(([binding, resource]) => ({ binding, resource })),
      ],
    })
  const baker = bind(bake, [[1, table]])
  const sources = new WeakMap<GPUTextureView, Source>()
  function bindings(view: GPUTextureView) {
    const existing = sources.get(view)
    if (existing) return existing
    const history = device.createBuffer({ size: 8, usage: GPUBufferUsage.STORAGE })
    const base: Binding[] = [
      [3, sampler],
      [4, view],
    ]
    const state = {
      meter: bind(measure, [...base, [5, { buffer: history }]]),
      image: bind(print, [...base, [2, table], [6, { buffer: history }]]),
      last: 0,
    }
    sources.set(view, state)
    return state
  }
  let lastKey: string | undefined
  function draw(
    encoder: GPUCommandEncoder,
    view: GPUTextureView,
    target: GPUTextureView,
    profile: Pick<FilmProfile, 'amount' | 'blend' | 'frost'>,
    { split = 0, meter = true, still = true }: Options = {}
  ) {
    const source = bindings(view)
    const now = performance.now()
    const dt = Math.min(0.2, Math.max(0.001, (now - source.last) * 0.001))
    source.last = now
    const { blend, amount, frost } = profile
    const key = [blend, amount, frost].join('/')
    device.queue.writeBuffer(uniform, 0, new Float32Array([blend, amount, frost, split, dt, +meter, +still, 0]))
    if (key !== lastKey) {
      const pass = encoder.beginComputePass()
      pass.setPipeline(bake)
      pass.setBindGroup(0, baker)
      const n = Math.ceil(size / 4)
      pass.dispatchWorkgroups(n, n, n)
      pass.end()
      lastKey = key
    }
    if (meter && amount > 0) {
      const pass = encoder.beginComputePass()
      pass.setPipeline(measure)
      pass.setBindGroup(0, source.meter)
      pass.dispatchWorkgroups(1)
      pass.end()
    }
    const pass = encoder.beginRenderPass({
      colorAttachments: [{ view: target, loadOp: 'clear', clearValue: [0, 0, 0, 1], storeOp: 'store' }],
    })
    pass.setPipeline(print)
    pass.setBindGroup(0, source.image)
    pass.draw(3)
    pass.end()
  }
  return draw
}
export const FilmGPU = Object.freeze({ create })

export type FilmGPUApi = typeof FilmGPU
