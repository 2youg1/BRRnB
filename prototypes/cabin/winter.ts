import { cabinFilm } from './film.ts'
import { acoustics } from './acoustics.ts'
import { vaporShader } from '../../src/cabin/effects.ts'
import { animateScene } from '../../src/cabin/motion.ts'
import { fabricShader } from '../../src/cabin/textiles.ts'
import { shadowShader, shadows } from './lighting.ts'
import { stretch } from './pull.ts'
import { createWorkshop } from './workshop.ts'
import {
  buildGeometry,
  kinds,
  clamp,
  vec,
  sub,
  dot,
  norm,
  cross,
  yAxis,
  mapPoint,
  type Point,
} from '../../src/cabin/shapes.ts'
import { buildBody, type Solid } from '../../src/cabin/body.ts'
import {
  lighting,
  drinkLight,
  xyz,
  dx as gridX,
  dz as gridZ,
  dy as gridY,
  base,
} from '../../src/cabin/fittings.ts'
import * as V from '../../src/cabin/layout.ts'
import { element as $ } from './hud.ts'

declare const GPUTextureUsage: Readonly<
  Record<'TEXTURE_BINDING' | 'RENDER_ATTACHMENT' | 'COPY_DST', GPUTextureUsageFlags>
>
declare const GPUBufferUsage: Readonly<Record<'UNIFORM' | 'COPY_DST' | 'VERTEX' | 'STORAGE', GPUBufferUsageFlags>>
type Camera = { at: [number, number, number]; yaw: number; pitch: number; fov: number; r: number }
type Preview = [eye: Point, target: Point, fov: number, description: string]
let film: Awaited<ReturnType<typeof cabinFilm>>
const canvas = $<HTMLCanvasElement>('view')
const sound = acoustics($('ambience'))
const PI = Math.PI,
  sin = Math.sin,
  cos = Math.cos
const motion = matchMedia('(prefers-reduced-motion: reduce)')
const artURL = '../../game/art/title-empty.png'
const leaves = [1, 1, 0],
  desired = [1, 1, 0]
let harbor: GPUTexture,
  sampler: GPUSampler,
  busy = false,
  active = 'inside',
  cam: Camera,
  device: GPUDevice,
  ctx: GPUCanvasContext,
  pipe: GPURenderPipeline,
  post: GPURenderPipeline,
  geometry: GPUBuffer,
  instances: GPUBuffer,
  uni: GPUBuffer,
  binding: GPUBindGroup,
  postBind: GPUBindGroup,
  targets: GPUTexture[] = [],
  depth: GPUTextureView,
  colour: GPUTextureView,
  attr: GPUTextureView,
  dirty = true,
  shapeDirty = true,
  lost = false
const shared = `
struct Frame {
 eye:vec4f, right:vec4f, up:vec4f, forward:vec4f, opts:vec4f, dims:vec4f, lamp:vec4f, heater:vec4f, motion:vec4f,cup:vec4f,wet:vec4f
}
@group(0) @binding(0) var<uniform> f:Frame;
fn hash(p:vec2f)->f32{
 var v=fract(p.xyx*vec3f(.1031,.1030,.0973));
 v+=dot(v,v.yzx+33.33);
 return fract((v.x+v.y)*v.z);
}
fn noise(p:vec2f)->f32{
 let i=floor(p);let q=fract(p);let t=q*q*(3.-2.*q);
 return mix(mix(hash(i),hash(i+vec2f(1,0)),t.x),mix(hash(i+vec2f(0,1)),hash(i+1.),t.x),t.y);
}
`
let lightPass: Awaited<ReturnType<typeof shadows>>, prepass: GPURenderPipeline, preBind: GPUBindGroup
const vertexBuffer: GPUVertexBufferLayout = {
  arrayStride: 24,
  attributes: [
    { shaderLocation: 0, format: 'float32x3', offset: 0 },
    { shaderLocation: 1, format: 'float32x3', offset: 12 },
  ],
}
const mainSource =
  shared +
  `
struct Part{ x:vec4f,y:vec4f,z:vec4f,p:vec4f,c:vec4f }
@group(0) @binding(1) var<storage,read> part:array<Part>;
${shadowShader}
struct V{
 @builtin(position) @invariant pos:vec4f,
 @location(0) world:vec3f,
 @location(1) n:vec3f,
 @location(2) tex:vec3f,
 @location(3) coord:vec3f,
 @location(4) @interpolate(flat) paint:vec4f,
 @location(5) @interpolate(flat) origin:vec3f
}
@vertex fn vs(@location(0) pt:vec3f,@location(1) normal:vec3f,@builtin(instance_index) i:u32)->V{
 let o=part[i];
 let b=mat3x3f(o.x.xyz,o.y.xyz,o.z.xyz);
 let size=vec3f(o.x.w,o.y.w,o.z.w);
 let r=o.p.w;
 let local=(size-r)*pt+normal*r;
 var p=o.p.xyz+b*local;
 var n=b*select(normal,normal/size,o.c.w==31.||o.c.w==32.);
 if(o.c.w==33.){
  let c=cos(f.motion.y);
  let s=sin(f.motion.y);
  let tilt=mat3x3f(vec3f(c,s,0.),vec3f(-s,c,0.),vec3f(0.,0.,1.));
  let arm=vec3f(.052032,-.017822,0.);
  p=o.p.xyz+b*(tilt*(local+arm)-arm);
  n=b*tilt*normal;
 }
 let v=p-f.eye.xyz;
 let z=dot(v,f.forward.xyz);
 var out:V;
 out.pos=vec4f(dot(v,f.right.xyz)*f.right.w,dot(v,f.up.xyz)*f.up.w+f.forward.w*z,z*1.0001-.018,z);
 out.world=p;out.n=n;out.tex=local;out.coord=local/size;out.paint=o.c;out.origin=o.p.xyz;
 return out;
}
struct GBuffer{@location(0) colour:vec4f,@location(1) attrs:vec4f}
@group(0) @binding(2) var landscape:texture_2d<f32>;
@group(0) @binding(3) var linearSampler:sampler;
fn road(dir:vec3f)->vec3f{
 let u=vec2f(.209+.218*dir.z,.328-.674*dir.y);
 return textureSampleLevel(landscape,linearSampler,clamp(u,vec2f(.006),vec2f(.519,.95)),0.).xyz;
}
@fragment fn fs(v:V)->GBuffer{
 let p=v.world;
 let n=normalize(v.n);
 let eye=normalize(f.eye.xyz-p);
 let view=-eye;
 let uv=v.coord;
 let tag=i32(v.paint.w);
 var c=v.paint.xyz;
 let left=f.opts.x;
 let right=f.opts.y;
 let hatch=f.opts.z;
 let open=.5*(left+right);

 let side=abs(n.z)>.71;
 let flat=abs(n.y)>.78;
 let floorPlate=tag==2;
 let sheet=tag==1;
 let glass=tag==11;
 let area=select(select(p.zy+vec2f(floor(p.x*.5)*2.23),p.xy+floor(p.z*.5)*vec2f(12.219,8.),side),p.xz+floor(p.y-.02)*vec2f(-3.25,.829),flat);
 let local=area+vec2f(.274,.814)*dot(v.origin,vec3f(.635,1.292,.654));
 let grain=hash(floor((area+dot(p,n)*vec2f(.51,.239))*607.));
 let flake=noise(area*83.);
 let stain=noise(area*7.6);
 let rust=noise(area*31.+(flake-.5)*1.2);
 let high=noise(area*247.);
 let m=stain*.40+rust*.27+flake*.20+high*.13;
 let streaks=noise(area*vec2f(88.,3.6)+.14*flake);
 let edge=max(max(abs(uv.x),abs(uv.y)),abs(uv.z));
 let edges=dot(abs(uv),vec3f(1.))-edge-min(abs(uv.x),min(abs(uv.y),abs(uv.z)));
 let nearBase=1.-smoothstep(.04,.39,p.y);
 let age=select(0.,.07*nearBase,sheet||tag==8);
 let scratch=noise(vec2f(area.x*4.,(area.y-.012*area.x)*354.));
 let chip=smoothstep(.735,.791,m+.07*streaks+age+select(.0,.084,edges>.95));
 let wear=clamp(.81+.25*stain+.19*flake+.1*(streaks-.5)+.1*(high-.6)+.078*(grain-.51),.63,1.24);
 c*=wear;
 if(tag==1||tag==4||tag==8||tag==6){
  let drips=noise(area*vec2f(47.,1.18));
  c*=1.-.145*smoothstep(.46,.78,.61*drips+.39*streaks);
  c=mix(c,vec3f(.22,.177,.165)+.108*high,.31*smoothstep(.651,.724,m+age));
  c=mix(c,mix(vec3f(.164,.105,.092),vec3f(.537,.307,.155),rust),chip*select(1.,.25,f.dims.z>.5));
  c*=1.-.18*smoothstep(.77,.98,scratch)*smoothstep(.31,.72,stain);
  c+=.12*smoothstep(.91,.97,scratch)*smoothstep(.4,.69,flake);
 }
 var spec=0.;
 if(floorPlate){
  let u=vec2f((p.z+p.x)*21.,(p.x-p.z)*21.);
  let grid=fract(u)-.5;
  let g=select(grid,grid.yx,(i32(floor(u.x)+floor(u.y))&1)==0);
  let ridge=abs(g.x)*3.1+abs(g.y);
  let pressed=1.-smoothstep(.29,.415,ridge);
  let sheen=pressed*(.13-g.x*4.-g.y*.46);
  let scraped=noise(vec2f(p.x*1.6,p.z*132.+sin(p.x*1.7)*.35));
  let track=(1.-smoothstep(.042,.112,abs(abs(p.z)-.355)))*(.52+.48*scraped);
  c*=.81+.19*scraped+.43*(flake-.5)+.38*(stain-.45);
  c+=vec3f(.17,.175,.175)*track;
  c=mix(c,vec3f(.164,.118,.083),smoothstep(.726,.821,m+.12*(1.-streaks)));
  c+=vec3f(sheen*(1.-.64*track));
  spec=.75+.56*pressed+.94*track;
 }
 if(tag==3){
  c*=.795+.192*grain+.13*stain+.09*sin(area.x*483.);
 }
 ${fabricShader}
 if(tag==20){
  let uvq=area*6.8;
  let grid=abs(fract(vec2f(uvq.x+uvq.y,uvq.x-uvq.y))-.5);
  let seam=smoothstep(.443,.49,max(grid.x,grid.y));
  c*=.55+.36*flake+.31*grain+.36*stain-.28*seam;
  c+=vec3f(.135,.145,.158)*smoothstep(.66,1.,rust);
 }
 if(tag==21||tag==22){
  c*=.8+.34*grain+.33*(m-.5)+.1*sin(area.x*800.)*sin(area.y*770.);
  if(tag==22){
   let band=abs(fract(area*4.4)-.5);
   c=mix(c,c*vec3f(.43,.52,.53),.8*(1.-smoothstep(.056,.065,min(band.x,band.y))));
   c+=vec3f(.17,.15,.12)*(1.-smoothstep(.005,.014,min(abs(band.x-.095),abs(band.y-.095))));
  }
 }
 if(tag==24){c*=.67+.32*noise(area*vec2f(3.4,205.))+.19*grain+.14*stain;}
 let inside=tag>=20||tag==1||tag==2||tag==6||tag==7||tag==12;
 let cab=tag==3||tag==15;
 let frame=tag==6;
 let lengthIn=max(0.,1.31-p.x);

 let center=vec3f(1.35,1.25,0.);
 let dir=normalize(center-p);
 let rim=1.-abs(dot(n,eye));
 let toward=max(0.,dot(dir,n));
 let lightR=mix(left,right,smoothstep(-.48,.48,p.z));
 let back=1.-smoothstep(.08,.85,lengthIn);
 let door=mix(open,lightR,.66*back);
 let spill=hatch*(1.-smoothstep(.06,1.7,p.x+1.29))*(1.-smoothstep(.12,.94,abs(p.z)));
 var col=vec3f(0.);
 if(inside){
  let x=max(0.,p.x+1.245);
  let y=min(p.y,1.784-p.y);
  let z=.817-abs(p.z);
  let sideAO=select(1.,.56+.44*smoothstep(-.02,.126,z),flat||abs(n.x)>.85);
  let floorAO=select(.57+.43*smoothstep(.0,.139,y),1.,flat);
  let forwardAO=select(1.,.59+.41*smoothstep(.0,.158,x),flat||side);
  let ao=sideAO*floorAO*forwardAO;
  let w=door*(.265+.82/(.78+lengthIn*lengthIn*.82));
  let indirect=vec3f(.075,.115,.186)+w*vec3f(.304,.418,.661)+vec3f(.38,.313,.245)*spill;
  let blue=vec3f(.61,.749,.98);
  let sky=blue*w*(.16+.41*toward);
  let bounce=vec3f(.22,.323,.46)*max(0.,-n.y)*w;
  let panel=select(1.,.87+.13*smoothstep(.0,.05,abs(dot(n,eye))),sheet);
  col=c*(indirect+sky+bounce)*ao*panel;
  let ray=reflect(view,n);
  let hit=p+ray*max(.0,(1.337-p.x)/max(.001,ray.x));
  let rough=.032+.163*lengthIn;
  let mask=(1.-smoothstep(.68-rough,.76+rough,abs(hit.z)))*smoothstep(.0,.12,ray.x);
  let refl=mask*smoothstep(-.21,.61,hit.y)*(1.-smoothstep(1.51-rough,1.91+rough,hit.y));
  let shine=select(.099,.244,sheet||frame)+spec*.14;
  col+=refl*door*blue*shine*(.32+.47*rim+.35*high+.23*(stain-.5))*ao;
  let stripe=pow(max(.0,1.-abs(hit.z-.043)*2.3),3.)*mask*door;
  col+=vec3f(.115,.087,.093)*stripe*(.25+.37*high)*smoothstep(.1,.52,ray.x);
  if(sheet){
   let height=select(abs(p.z)-.8,-p.x-1.3,p.x< -1.291&&abs(p.z)<.8);
   col*=1.-.23*smoothstep(.002,.021,height);
   col+=blue*door*.063*rim*rim;
  }
  let strip=abs(p.z-p.x*.405-.184);
  col+=vec3f(.127,.072,.033)*smoothstep(.1,.29,right)*(1.-smoothstep(.011,.15,strip))*max(.0,1.-lengthIn*.64)*(.28+.72*high);
  col*=1.-.22*(1.-smoothstep(.0,.032,y));
  if(floorPlate){
   let glint=abs(p.z-.31-.066*sin(p.x*.85))+.07*(high-.5)+.18*(m-.46);
   col+=vec3f(.195,.123,.081)*door*(1.-smoothstep(.04,.249,glint))*max(.0,.69-lengthIn*.36);
  }
 }else if(cab){
  col=c*(vec3f(.163,.219,.301)+max(.0,n.y)*vec3f(.22,.29,.52)+max(.0,-n.x)*vec3f(.14,.19,.24));
 }else{
  let key=max(0.,dot(n,normalize(vec3f(-.27,.68,.733))));
  let moon=max(0.,dot(n,normalize(vec3f(.85,.54,-.56))));
  col=c*(vec3f(.194,.267,.418)+vec3f(.373,.485,.709)*key+vec3f(.514,.412,.42)*moon);
  let shine=pow(max(0.,dot(n,normalize(eye+normalize(vec3f(-.323,.87,.57))))),42.);
  col+=vec3f(.37,.5,.72)*(.081*rim*rim+.33*shine)*select(.28,1.,tag==4||tag==8);
  if(tag==5||tag==18){col=c*select(.94,.56,tag==5);}
  if(glass){
   col=road(normalize(reflect(view,n)))*.53+vec3f(.014,.038,.085)+.045*grain;
   if(f.eye.x> -2.87&&f.eye.x<1.31&&abs(f.eye.z)<.8){
    col=road(view)*.89+.056*high;
   }
  }
 }
 if(inside){
  let warm=f.lamp.xyz-p;
  let hot=f.heater.xyz-p;
  var fromDoor=1.;
  var fromLamp=1.;
  if(f.dims.z>.5||open>.001){fromDoor=visibility(p,n,0);}
  if(f.lamp.w>.001){fromLamp=visibility(p,n,1);}
  let lamp=f.lamp.w*(.21+.79*fromLamp)*(.29+.83*max(0.,dot(n,normalize(warm))))/(.49+dot(warm,warm)*2.31);
  let stove=f.heater.w*(.17+.83*max(0.,dot(n,normalize(hot))))/(.52+dot(hot,hot)*4.9);
  let metal=sheet||frame||floorPlate;
  let specLobe=pow(max(.0,dot(n,normalize(eye+normalize(warm)))),select(9.,32.,metal));
  let viewRim=pow(1.-abs(dot(eye,n)),3.);
  let lampColor=vec3f(1.,.632,.313);
  let stoveColor=vec3f(1.,.365,.092);
  col*=1.-.59*open*(1.-fromDoor);
  let tungsten=lamp*lampColor*1.25+stove*stoveColor*.94;
  col+=c*tungsten*(.93+.07*high);
  col+=lamp*specLobe*lampColor*select(.035,.16+.22*high,metal);
  col+=c*viewRim*(.07+.09*open)*vec3f(.78,.86,1.);
  if(floorPlate||sheet){
   let l=reflect(-eye,n);
   let reflection=pow(max(0.,dot(normalize(warm),l)),8.)*(.046+.1*high);
   col+=reflection*lamp*lampColor;
  }
  if(f.opts.w>0.){
   col+=c*vec3f(.07,.115,.22)*smoothstep(5.5,8.,f.opts.w)*(.48+.52*smoothstep(-1.2,1.3,p.x));
   if(sheet||frame){
    let drops=smoothstep(.66,.78,noise(area*vec2f(164.,36.))*.62+.38*noise(area*vec2f(145.,5.6)));
    col+=vec3f(.15,.22,.31)*f.dims.w*(.15+1.22*drops)*(.45+grain);
   }
  }
  if(f.dims.z>.5){
   let keyLight=normalize(beams[0].origin.xyz-p);
   let softbox=clamp(dot(n,keyLight),.0,1.);
   let light=vec3f(.3,.356,.438)+fromDoor*(.16+.63*softbox)*vec3f(.91,.98,1.);
   let gloss=pow(max(0.,dot(n,normalize(eye+keyLight))),12.);
   let cool=c*light+fromDoor*gloss*select(.037,.157*high,metal);
   col=mix(col,cool,.805)+c*tungsten*.295+vec3f(.07,.084,.1)*viewRim;
   if(sheet){col*=.72+.17*max(.0,n.x)+.14*softbox;}
   if(floorPlate){col*=.84+.09*softbox;}

  }
 }
 if(tag==31||tag==21){
  let damp=f.wet.w*(1.-smoothstep(.08,.43,length(p.xz-f.wet.xz)+.112*(stain-.5)+.073*(flake-.5)));
  col=mix(col,col*vec3f(.49,.58,.64)+vec3f(.015,.025,.032),damp);
 }
 if(tag==34||tag==35){
  let specular=pow(max(.0,dot(n,normalize(eye+normalize(f.lamp.xyz-p)))),52.);
  let strip=pow(1.-abs(dot(eye,n)),2.);
  let lustre=select(.16,.51,tag==35);
  col+=vec3f(1.,.77,.47)*specular*f.lamp.w*lustre;
  col+=vec3f(.64,.78,.92)*strip*lustre*(.18+open*.69+.28*f.dims.z);
 }
 if(tag==23){col=c*vec3f(2.1,1.31,.975);}
 if(tag==27){col=c*.68;}
 if(tag==28){col=c*1.08;}
 return GBuffer(vec4f(max(col,vec3f(.002)),select(0.,1.,tag==23)),vec4f(n,dot(p-f.eye.xyz,f.forward.xyz)));
}

`
const postSource =
  shared +
  `
@group(0) @binding(1) var colorTex:texture_2d<f32>;
@group(0) @binding(2) var dataTex:texture_2d<f32>;
@vertex fn vs(@builtin(vertex_index) i:u32)->@builtin(position) vec4f{
 let xy=vec2f(f32((i<<1u)&2u),f32(i&2u));
 return vec4f(xy*2.-1.,0.,1.);
}
fn ray(uv:vec2f)->vec3f{
 return f.forward.xyz+(uv.x*2.-1.)/f.right.w*f.right.xyz+(1.-uv.y*2.-f.forward.w)/f.up.w*f.up.xyz;
}
@group(0) @binding(3) var horizon:texture_2d<f32>;
@group(0) @binding(4) var skySampler:sampler;
fn outside(dir:vec3f)->vec3f{
 let p=normalize(dir);
 let u=abs(.524-abs(.524-(.287+.096*p.x+.326*p.z)));
 let t=vec2f(u,.377-.682*p.y);
 let v=textureSampleLevel(horizon,skySampler,clamp(t,vec2f(.002),vec2f(.524,.879)),0.).xyz;
 let mist=.24*smoothstep(-.23,.01,p.y);
 let haze=vec3f(.27,.38,.61);
 var color=mix(v,haze,mist);
 let d=(-.762-f.eye.y)/min(-.0001,p.y);
 if(d>0.&&d<50.){
  let world=f.eye.xyz+p*d;
  let dist=max(abs(world.xz+vec2f(.821,.0))-vec2f(1.92,.676),vec2f(.0));
  let shadow=exp(-2.12*dot(dist,dist));
  let o=world.xz;
  let grit=noise(o*161.);
  let track=smoothstep(.067,.16,abs(abs(world.z)-.785));
  let ice=noise(o*vec2f(1.07,3.65))* .23+noise(o*19.)*.17+.1*grit+.5*noise(o*.88);
  let trail=(.7+.3*cos(o.x*125.))*track;
  var snow=mix(vec3f(.057,.081,.154),vec3f(.384,.51,.76),smoothstep(.449,.53,ice+.052*trail));
  snow*=.79+.15*grit+.25*track;
  if(ice<.389){snow+=vec3f(.195,.13,.093)*smoothstep(.47,.584,noise(o*vec2f(7.,.83)))*grit;}
  snow*=1.-.852*shadow;
  color=mix(snow,color,smoothstep(6.,12.,d));
 }
 if(p.y>.84){color=mix(color,vec3f(.06,.123,.258),smoothstep(.84,1.,p.y));}
 return color;
}

${vaporShader}
fn snowLayer(dir:vec3f,depth:f32,plane:f32,seed:f32)->f32{
 if(abs(dir.x)<.003){return 0.;}
 let d=(plane-f.eye.x)/dir.x;
 if(d<=.12||d>=depth){return 0.;}
 let pos=f.eye.xyz+dir*d;
 let t=f.motion.x;
 let p=(pos.zy+vec2f(-.33*t+.044*sin(t*1.65+seed),t*(.61+seed*.029)))*(3.5+.2*seed)+vec2f(seed,1.74*seed);
 let id=floor(p);
 let a=hash(id+15.4);
 let center=.17+.66*vec2f(hash(id+7.11),hash(id));
 let offset=fract(p)-center;
 let size=.011+.014*a+min(d*.002,.023);
 let dist=length(vec2f(offset.x+.425*offset.y,offset.y*.65));
 let fade=1.-smoothstep(6.,11.,d);
 return (1.-smoothstep(.22*size,size,dist))*fade*smoothstep(-.76,-.5,pos.y)*(.14+.46*a);
}
fn filtered(uv:vec2f,pix:vec2i,base:vec3f)->vec3f{
 let lum=vec3f(.26,.62,.12);
 let north=textureLoad(colorTex,pix+vec2i(0,1),0).rgb;
 let south=textureLoad(colorTex,pix-vec2i(0,1),0).rgb;
 let west=textureLoad(colorTex,pix+vec2i(1,0),0).rgb;
 let east=textureLoad(colorTex,pix-vec2i(1,0),0).rgb;
 let a=dot(north,lum);let b=dot(south,lum);
 let c=dot(west,lum);let d=dot(east,lum);let y=dot(base,lum);
 let span=max(y,max(max(a,b),max(c,d)))-min(y,min(min(a,b),min(c,d)));
 if(span<max(.095,.21*y)){return base;}
 let tangent=vec2f(b-a,c-d);
 let off=.78*tangent/((length(tangent)+.025)*f.dims.xy);
 let blur=textureSampleLevel(colorTex,skySampler,uv+off,0.).rgb+textureSampleLevel(colorTex,skySampler,uv-off,0.).rgb;
 return mix(base,.39*blur+.055*(north+south+west+east),.62*smoothstep(.09,.31,span));
}
@fragment fn fs(@builtin(position) loc:vec4f)->@location(0) vec4f{
 let pix=vec2i(loc.xy);
 let size=f.dims.xy;
 let uv=loc.xy/size;
 let a=textureLoad(dataTex,pix,0);
 let c=textureLoad(colorTex,pix,0);
 let vign=dot(uv-.5,uv-.5);
 let dir=ray(uv);
 var result:vec3f;
 if(a.w<.005){
   if(f.dims.z>.5){
    let falloff=1.-smoothstep(.0,.34,vign);
    let halo=exp(-6.*dot(uv-vec2f(.36,.27),uv-vec2f(.36,.27)));
    result=vec3f(.025,.036,.046)+vec3f(.045,.064,.079)*falloff+vec3f(.042,.067,.08)*halo;
    if(f.motion.z>.5&&dir.y<-.025){
      let mat=f.eye.xyz+dir*((-.171-f.eye.y)/dir.y);
      let dist=max(vec2f(0.),abs(mat.xz)-vec2f(1.265,.777));
      let ground=dot(dist,dist);
      let shine=exp(-ground*.88);
      let grain=noise(mat.xz*2.4)*.6+.4*noise(mat.xz*38.);
      result+=(vec3f(.058,.078,.092)+.058*grain)*shine;
      result*=1.-.64*exp(-ground*13.)-.31*exp(-ground*176.);
    }
   }else{result=outside(dir);}
 }else{
  let here=dir*a.w;
  let radius=clamp(.064*f.up.w*size.y/a.w,3.,62.);
  var ao=0.;
  var halo=vec3f(0.);
  var rot=vec2f(.6,.8);
  for(var i=0;i<12;i++){
    let r=(f32(i)+.5)/12.;
    let delta=vec2i(rot*(1.+r*r*radius));
    let st=pix+delta;
    let b=textureLoad(dataTex,st,0);
    let other=ray((vec2f(st)+.5)/size)*b.w;
    let d=other-here;
    let l=length(d);
    if(b.w>.001&&l>.001){
     ao+=max(0.,dot(a.xyz,d)/l-.115)*max(0.,1.-l*5.5);
    }
    let glow=textureLoad(colorTex,st,0);
    halo+=max(vec3f(0.),glow.xyz-1.)*glow.w;
    rot=vec2f(-.73737*rot.x-.67549*rot.y,.67549*rot.x-.73737*rot.y);
  }
  let base=filtered(uv,pix,c.xyz);
  result=base*(1.-min(.58,ao*.131)*(1.-c.w))+.045*halo;
  result=mix(result,1.-.21*exp(-4.76*(result-.79)),step(vec3f(.79),result));
 }
 if(f.dims.z<.5){
   let depth=select(a.w,80.,a.w<.005);
   let snow=snowLayer(dir,depth,2.02,1.)+snowLayer(dir,depth,3.37,4.2)+snowLayer(dir,depth,5.88,6.71);
   result=mix(result,vec3f(.74,.85,1.),min(.66,snow));
 }
 if(f.cup.w>.001){
  let vapor=steam(dir,select(a.w,80.,a.w<.005));
  result=mix(result,mix(vec3f(.65,.74,.8),vec3f(1.,.875,.695),f.lamp.w),vapor);
 }
 result=pow(max(vec3f(.0),result),vec3f(1.043))*(1.-vign*.47);
 let shadow=1.-smoothstep(.0,.56,dot(result,vec3f(.212,.715,.073)));
 result+=shadow*vec3f(.003,.008,.013);
 result=mix(result,floor(result*128.+hash(floor(loc.xy*.68)))/128.,.21);
 result+=vec3f((hash(loc.xy)-.5)*.009);
 return vec4f(result,1.);
}
`
let ranges: ReturnType<typeof buildGeometry>['ranges'],
  parts: ReturnType<typeof buildBody>['parts'],
  solids: Solid[] = []
function uploadGeometry() {
  const mesh = buildGeometry()
  ranges = mesh.ranges
  geometry = device.createBuffer({
    size: mesh.vertices.byteLength,
    usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
  })
  device.queue.writeBuffer(geometry, 0, mesh.vertices)
}
async function startGPU() {
  if (!isSecureContext) throw Error('请用 HTTPS 或 localhost 打开。')
  if (!navigator.gpu) throw Error('浏览器没有提供 WebGPU。')
  const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' })
  if (!adapter) throw Error('浏览器没有找到可用的 WebGPU 适配器。')
  device = await adapter.requestDevice()
  device.lost.then((info) => fail(Error('图形设备已断开。' + info.message)), fail)
  device.onuncapturederror = (e) => fail(e.error)
  const context = canvas.getContext('webgpu')
  if (!(context instanceof GPUCanvasContext)) throw Error('无法创建 WebGPU 画布。')
  ctx = context
  const format = navigator.gpu.getPreferredCanvasFormat()
  ctx.configure({ device, format, alphaMode: 'opaque' })
  film = await cabinFilm(device, format, ctx, () => work.scene, motion)
  const module = async (code: string) => {
    const m = device.createShaderModule({ code })
    const report = await m.getCompilationInfo()
    const error = report.messages.find((v) => v.type === 'error')
    if (error) throw Error(error.lineNum + ' ' + error.message)
    return m
  }
  const first = await module(mainSource),
    second = await module(postSource)
  prepass = await device.createRenderPipelineAsync({
    layout: 'auto',
    vertex: { module: first, entryPoint: 'vs', buffers: [vertexBuffer] },
    primitive: { topology: 'triangle-list' },
    depthStencil: { depthWriteEnabled: true, depthCompare: 'less', format: 'depth24plus' },
  })
  pipe = await device.createRenderPipelineAsync({
    layout: 'auto',
    vertex: { module: first, entryPoint: 'vs', buffers: [vertexBuffer] },
    fragment: {
      module: first,
      entryPoint: 'fs',
      targets: [{ format: 'rgba16float' }, { format: 'rgba16float' }],
    },
    primitive: { topology: 'triangle-list' },
    depthStencil: { depthWriteEnabled: false, depthCompare: 'equal', format: 'depth24plus' },
  })
  post = await device.createRenderPipelineAsync({
    layout: 'auto',
    vertex: { module: second, entryPoint: 'vs' },
    fragment: { module: second, entryPoint: 'fs', targets: [{ format }] },
  })
  const art = new Image()
  art.src = artURL
  await art.decode()
  harbor = device.createTexture({
    size: [art.naturalWidth, art.naturalHeight],
    format: 'rgba8unorm',
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT,
  })
  device.queue.copyExternalImageToTexture({ source: art }, { texture: harbor }, [
    art.naturalWidth,
    art.naturalHeight,
  ])
  sampler = device.createSampler({ magFilter: 'linear', minFilter: 'linear' })
  uploadGeometry()
  uni = device.createBuffer({ size: 176, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST })
  instances = device.createBuffer({ size: 80 * 12500, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST })
  lightPass = await shadows(device, first, vertexBuffer, instances)
  preBind = device.createBindGroup({
    layout: prepass.getBindGroupLayout(0),
    entries: [
      { binding: 0, resource: { buffer: uni } },
      { binding: 1, resource: { buffer: instances } },
    ],
  })
  binding = device.createBindGroup({
    layout: pipe.getBindGroupLayout(0),
    entries: [
      { binding: 0, resource: { buffer: uni } },
      { binding: 1, resource: { buffer: instances } },
      { binding: 2, resource: harbor.createView() },
      { binding: 3, resource: sampler },
      ...lightPass.entries,
    ],
  })
  resize()
}
function resize() {
  if (!device || !post || lost) return
  const ratio = Math.min(
    2,
    devicePixelRatio * 1.25,
    Math.sqrt(2350000 / (canvas.clientWidth * canvas.clientHeight))
  )
  const w = (canvas.width = Math.max(1, Math.round(canvas.clientWidth * ratio))),
    h = (canvas.height = Math.max(1, Math.round(canvas.clientHeight * ratio)))
  for (const t of targets) t.destroy()
  targets = []
  function target(format: GPUTextureFormat) {
    const t = device.createTexture({
      size: [w, h],
      format,
      usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
    })
    targets.push(t)
    return t.createView()
  }
  film.resize(target)
  depth = target('depth24plus')
  colour = target('rgba16float')
  attr = target('rgba16float')
  postBind = device.createBindGroup({
    layout: post.getBindGroupLayout(0),
    entries: [
      { binding: 0, resource: { buffer: uni } },
      { binding: 1, resource: colour },
      { binding: 2, resource: attr },
      { binding: 3, resource: harbor.createView() },
      { binding: 4, resource: sampler },
    ],
  })
  dirty = true
}
function fail(err: unknown) {
  console.error(err)
  lost = true
  $('boot').hidden = false
  $('headline').textContent = '货厢未能打开'
  $('progress').textContent =
    '请通过本地服务或 HTTPS 访问，确认已载入上南泽港口原画，并使用支持 WebGPU 的浏览器。'
  $('errorcode').textContent = String(
    err && typeof err === 'object' && 'message' in err ? err.message : err
  ).slice(0, 350)
  $('retry').hidden = false
}
function upload() {
  const data = kinds.flatMap((k) => parts[k])
  if (data.length > 250000 || !data.every(Number.isFinite)) throw Error('车厢几何数据异常。')
  device.queue.writeBuffer(instances, 0, new Float32Array(data))
}
function drawAll(pass: GPURenderPassEncoder) {
  pass.setVertexBuffer(0, geometry)
  let first = 0
  for (const name of kinds) {
    const count = parts[name].length / 20
    if (count) pass.draw(ranges[name][1], count, ranges[name][0], first)
    first += count
  }
}
function render() {
  const { eye, dir, right, up, kx, ky, offset } = camera()
  const repaint = shapeDirty || harborVisible !== eye[0] < 6.43
  if (repaint) {
    assemble()
    upload()
    shapeDirty = false
    harborVisible = eye[0] < 6.43
  }
  const boots = V.one(work.scene.current, 'boots')
  const wet = boots ? [...xyz(V.pos(boots)), work.scene.water.byBed / 100] : [0, 0, 0, 0]
  device.queue.writeBuffer(
    uni,
    0,
    new Float32Array([
      ...eye,
      1,
      ...right,
      kx,
      ...up,
      ky,
      ...dir,
      offset,
      clamp((leaves[0] - 0.11) / 0.31, 0, 1),
      clamp((leaves[1] - 0.11) / 0.31, 0, 1),
      leaves[2],
      work.scene.hour,
      canvas.width,
      canvas.height,
      +work.open,
      (work.scene.state?.damp || 0) / 100,
      ...lighting(work.scene),
      snowTime,
      fanAngle,
      +work.scene.overview,
      +!!work.scene.state,
      ...drinkLight(work.scene),
      ...wet,
    ])
  )
  const cmd = device.createCommandEncoder()
  if (repaint) lightPass.paint(cmd, work.scene, lighting(work.scene), drawAll)
  const attach = (view: GPUTextureView): GPURenderPassColorAttachment => ({
    view,
    loadOp: 'clear',
    clearValue: [0, 0, 0, 0],
    storeOp: 'store',
  })
  const mask = cmd.beginRenderPass({
    colorAttachments: [],
    depthStencilAttachment: { view: depth, depthClearValue: 1, depthLoadOp: 'clear', depthStoreOp: 'store' },
  })
  mask.setPipeline(prepass)
  mask.setBindGroup(0, preBind)
  drawAll(mask)
  mask.end()
  const pass = cmd.beginRenderPass({
    colorAttachments: [attach(colour), attach(attr)],
    depthStencilAttachment: { view: depth, depthReadOnly: true },
  })
  pass.setPipeline(pipe)
  pass.setBindGroup(0, binding)
  drawAll(pass)
  pass.end()
  const out = cmd.beginRenderPass({ colorAttachments: [attach(film.input())] })
  out.setPipeline(post)
  out.setBindGroup(0, postBind)
  out.draw(3)
  out.end()
  film.paint(cmd)
  device.queue.submit([cmd.finish()])
  dirty = false
}
function assemble() {
  if (work.open) {
    const scene = work.scene
    const short = scene.short
    const label = $('shortage')
    label.hidden = !short
    if (short) {
      const time = recoil < 0 ? (settled ? 2 : -1) : (performance.now() - recoil) / 1000
      scene.loose = stretch(short, time)
      const { eye, dir, right, up, kx, ky } = workCamera()
      const p = sub(xyz(scene.loose.goal), eye)
      const z = Math.max(0.2, dot(p, dir))
      label.textContent = '差 ' + Math.max(1, Math.round(short.short * 5)) + ' cm · 拽一下'
      label.style.left =
        clamp(
          ((1 + (dot(p, right) * kx) / z) * canvas.clientWidth) / 2 + (dot(p, right) > 0 ? 96 : -96),
          74,
          canvas.clientWidth - 74
        ) + 'px'
      label.style.top =
        clamp(((1 - (dot(p, up) * ky) / z) * canvas.clientHeight) / 2 - 63, 55, canvas.clientHeight - 70) + 'px'
    } else recoil = -1
    const az = sin(benchYaw),
      ac = cos(benchYaw)
    scene.wallNear = ac < -0.09 ? 'L' : ac > 0.09 ? 'R' : null
    scene.frontVisible = az > 0.08
  }
  const body = buildBody(work.scene, { leaves, active, dock: !work.open && camera().eye[0] < 6.43 })
  parts = body.parts
  solids = body.solids
}
let harborVisible = true
const previews: Record<string, Preview> = {
  starter: [
    [-0.429, -0.211, 1.777],
    [-0.896, -0.354, 0.68],
    0.944,
    '原车 · 驾驶室后方的左侧车架。启动电瓶供起动和车载设备使用。',
  ],
  outlet: [
    [-2.056, 0.663, 0.124],
    [-2.591, 0.412, 0.03],
    0.93,
    '原车 · 中控台下方。样车设有 12 V 低压口，货厢里没有生活插座。',
  ],
  portable: [
    [0.22, 0.774, 0.38],
    [-1.01, 0.228, -0.523],
    0.933,
    '试放 · 独立储能箱。插口在箱子上，搬走就还出这块地。',
  ],
  house: [
    [-0.195, -0.174, -1.796],
    [-0.679, -0.347, -0.853],
    0.995,
    '改装预览 · 另一侧车架上的驻车电池箱。工坊先装空座，电池另买或租用。',
  ],
  sockets: [
    [-0.32, 0.925, 0.04],
    [-0.91, 0.717, -0.745],
    0.951,
    '改装预览 · 前壁旁的取电面板。接驻车电池后才供电，空座本身不储电。',
  ],
}
function setMode(k: string) {
  const scene = work.scene
  const busy = scene.current.items.length > 0 || scene.current.pack || scene.cages.length > 0
  for (const id of ['portable', 'house', 'sockets']) $(id).hidden = busy
  const bed = V.one(scene.current, 'mat')
  $('pillow').hidden = !bed || bed.fold || !!scene.cages.length
  if (k === 'pillow' && $('pillow').hidden) k = 'inside'
  if (k === 'pillow' && bed) {
    const flip = bed.turn === 2
    cam = {
      at: xyz([bed.u + (flip ? 31 : 5), bed.v + 7, bed.z + 6.6]),
      yaw: flip ? -PI / 2 : PI / 2,
      pitch: 0.155,
      fov: 1.284,
      r: 1,
    }
  }
  active = k
  const info = previews[k]
  if (k === 'inside') cam = { at: [1.211, 1.09, 0.052], yaw: -1.549, pitch: -0.126, fov: 1.18, r: 1 }
  if (k === 'rear') cam = { at: [-0.796, 1.153, -0.115], yaw: 1.613, pitch: -0.087, fov: 1.102, r: 1 }
  if ((k === 'inside' || k === 'rear') && work.scene.cages.length) {
    cam.at[1] = 1.38
    cam.pitch = -0.24
  }
  if (k === 'orbit') cam = { at: [-0.48, 0.44, 0], yaw: 1.029, pitch: 0.26, fov: 0.623, r: 1 }
  if (info) {
    const [eye, target, fov, description] = info
    const d = norm(sub(target, eye))
    cam = { at: [...eye], yaw: Math.atan2(d[0], -d[2]), pitch: Math.asin(d[1]), fov, r: 1 }
    $('explain').textContent = description
  }
  $('doors').hidden = !!info
  $('electric').hidden = !info
  $('electricView').setAttribute('aria-pressed', String(!!info))
  for (const id of ['inside', 'rear', 'pillow', 'orbit', ...Object.keys(previews)])
    $(id).setAttribute('aria-pressed', String(k === id))
  dirty = shapeDirty = true
}
function updateDoors() {
  $('left').textContent = desired[1] ? '收左扇' : '开左扇'
  $('right').textContent = desired[0] ? '收右扇' : '开右扇'
  $('front').textContent = desired[2] ? '关前门' : '开前门'
  $('front').setAttribute('aria-label', desired[2] ? '关上驾驶舱门' : '打开驾驶舱门')
  $('toggle').textContent = desired[0] === 1 && desired[1] === 1 ? '关尾门' : '贴边全开'
}
const square = 0.11 + 0.89 / 3
function command(which: string) {
  sound.play('gate', which === 'left' ? -0.54 : which === 'right' ? 0.54 : 0)
  if (which === 'front') {
    if (previews[active]) setMode('inside')
    if (active !== 'orbit' && cam.at[0] < -1.151 && cam.at[0] > -1.621 && desired[2])
      cam.at[0] = cam.at[0] < -1.39 ? -1.635 : -1.119
    desired[2] = 1 - desired[2]
  } else if (which === 'right') {
    desired[0] = desired[0] ? 0 : 1
    if (!desired[0]) desired[1] = 0
  } else if (which === 'left') {
    desired[1] = desired[1] ? 0 : 1
    if (desired[1]) desired[0] = 1
  } else if (which === 'square') {
    desired[0] = desired[1] = square
  } else {
    desired[0] = desired[1] = desired[0] === 1 && desired[1] === 1 ? 0 : 1
  }
  if (motion.matches) leaves.splice(0, 3, ...desired)
  updateDoors()
  work.refresh()
  dirty = shapeDirty = true
}
function animate(dt: number) {
  const rate = [0.89, 0.89, 1.72]
  for (let i = 0; i < 3; i++) {
    if (leaves[i] === desired[i]) continue
    if (i === 1 && desired[1] > leaves[1] && leaves[0] < 0.286) continue
    if (i === 0 && desired[0] === 0 && leaves[1] > 0.001 && leaves[0] <= 0.293) continue
    const amount = rate[i] * dt
    const delta = desired[i] - leaves[i]
    leaves[i] = Math.abs(delta) <= amount ? desired[i] : leaves[i] + Math.sign(delta) * amount
    if (leaves[i] === desired[i]) sound.play('door', [0.41, -0.41, 0][i])
    dirty = shapeDirty = true
  }
}
function rotate(dx: number, dy: number) {
  cam.yaw -= dx
  cam.pitch = clamp(cam.pitch + (active === 'orbit' ? dy : -dy), active === 'orbit' ? -0.1 : -1.48, 1.51)
  dirty = true
}
function zoom(amount: number) {
  if (work.open) {
    orient(null, 0, 0, amount)
    return
  }
  if (active === 'orbit') cam.r = clamp(cam.r * Math.exp(amount), 0.578, 2.1)
  else cam.fov = clamp(cam.fov * Math.exp(amount), 0.428, 1.82)
  dirty = true
}
function slide(dx: number, dz: number, lift = 0) {
  const { dir, right, up } = camera()
  if (active === 'orbit') {
    cam.at = vec(vec(cam.at, right, dx), up, dz)
    cam.at = mapPoint(cam.at, (x, i) => clamp(x, [-1.24, -0.35, -0.57][i], [0.6, 1.53, 0.57][i]))
  } else if (!previews[active]) {
    const p = vec(vec(cam.at, right, dx), norm([dir[0], 0, dir[2]]), dz)
    p[0] = clamp(p[0], -2.367, 1.211)
    const cabin = cam.at[0] < -1.39
    const through = leaves[2] > 0.968 && desired[2] && Math.abs(cam.at[2]) < 0.15
    if (!through) p[0] = cabin ? Math.min(p[0], -1.654) : Math.max(-1.161, p[0])
    const slim = p[0] < -1.16
    const reach = slim ? 0.137 : 0.683
    const next: Camera['at'] = [p[0], clamp(p[1] + lift, 0.39, slim ? 1.403 : 1.646), clamp(p[2], -reach, reach)]
    const objects = work.scene.current.items
      .filter((o) => o.t !== 'quilt')
      .map(V.volume)
      .concat(work.scene.cages)
    const occupied = ([x, y, z]: Point) =>
      objects.some((v) =>
        V.hits(v, { x: x / gridX + 24, y: 14 - z / gridZ, z: 3, w: 4, d: 4, h: Math.max(1, y / gridY - 2) })
      )
    if (!occupied(next) || occupied(cam.at)) cam.at = next
  }
  dirty = true
}
for (const k of ['inside', 'rear', 'pillow', 'orbit', ...Object.keys(previews)]) $(k).onclick = () => setMode(k)
for (const k of ['left', 'right', 'toggle', 'front', 'square']) $(k).onclick = () => command(k)
$('electricView').onclick = () => setMode(previews[active] ? 'inside' : 'starter')
$('return').onclick = () => setMode('inside')
const instructions = $<HTMLDialogElement>('instructions')
$('help').onclick = () => instructions.showModal()
$('close-instructions').onclick = () => instructions.close()
$('retry').onclick = () => location.reload()
function camera() {
  if (work.open) return workCamera()
  const { at, yaw, pitch, r, fov } = cam
  const outside = active === 'orbit'
  const offset = outside ? 0.016 : 0
  const ky = 1 / Math.tan(fov / 2),
    kx = (ky * canvas.height) / canvas.width
  const dir: Point = outside
    ? [-sin(yaw) * cos(pitch), -sin(pitch), -cos(yaw) * cos(pitch)]
    : [sin(yaw) * cos(pitch), sin(pitch), -cos(yaw) * cos(pitch)]
  const right = norm(cross(dir, yAxis)),
    up = cross(right, dir)
  const fit = Math.max(1.94 * ky, 3.32 * kx) + 1.08
  const eye = outside ? vec(at, dir, -fit * r) : at
  return { eye, dir, right, up, kx, ky, offset }
}
function pick(x: number, y: number) {
  const { dir, eye, right, up, kx, ky, offset } = camera()
  if (shapeDirty) {
    assemble()
    shapeDirty = true
  }
  const v = vec(
    vec(dir, right, ((x / canvas.clientWidth) * 2 - 1) / kx),
    up,
    (1 - (y / canvas.clientHeight) * 2 - offset) / ky
  )
  let nearest = 180,
    hit = null
  for (const item of solids) {
    const d = sub(eye, item.p)
    let near = 0.018,
      far = nearest
    for (let i = 0; i < 3; i++) {
      const u = dot(d, item.axes[i]),
        w = dot(v, item.axes[i]),
        r = item.half[i]
      if (Math.abs(w) < 1e-7) {
        if (Math.abs(u) > r) {
          far = -1
          break
        }
      } else {
        const a = (-r - u) / w,
          b = (r - u) / w
        near = Math.max(near, Math.min(a, b))
        far = Math.min(far, Math.max(a, b))
        if (near > far) break
      }
    }
    if (near <= far) {
      nearest = near
      hit = { key: item.handle, p: vec(eye, v, near) }
    }
  }
  return hit
}

function tap(x: number, y: number) {
  if (document.body.classList.contains('still')) {
    document.body.classList.remove('still')
    return
  }
  const hit = pick(x, y)
  if (hit?.key?.startsWith('obj')) {
    const id = +hit.key.slice(3)
    if (!work.toggle(id)) work.show('parts', id)
  } else if (hit?.key) document.getElementById(hit.key)?.click()
}
const fingers = new Map<number, ReturnType<typeof point>>()
let dragged = false
const point = (e: PointerEvent) => ({ x: e.clientX, y: e.clientY })
function pair() {
  const [a, b] = [...fingers.values()]
  return [(a.x + b.x) / 2, (a.y + b.y) / 2, Math.max(1, Math.hypot(a.x - b.x, a.y - b.y))]
}
canvas.oncontextmenu = (e) => e.preventDefault()
canvas.onpointerdown = (e) => {
  if (work.open) {
    work.down(e)
    return
  }
  canvas.setPointerCapture(e.pointerId)
  fingers.set(e.pointerId, point(e))
  dragged = fingers.size > 1 || e.button !== 0
}
canvas.onpointermove = (e) => {
  if (work.open) {
    work.drag(e)
    return
  }
  const p = fingers.get(e.pointerId)
  if (!p) return
  if (fingers.size > 1) {
    const a = pair()
    fingers.set(e.pointerId, point(e))
    const b = pair()
    zoom(Math.log(a[2] / b[2]))
    slide((a[0] - b[0]) * 0.004 * cam.r, (b[1] - a[1]) * 0.004 * cam.r)
    return
  }
  const dx = e.clientX - p.x,
    dy = e.clientY - p.y
  if (!dragged && Math.hypot(dx, dy) < 4) return
  dragged = true
  fingers.set(e.pointerId, point(e))
  if (e.buttons & 6) slide(-dx * 0.006 * cam.r, dy * 0.006 * cam.r)
  else rotate(dx * 0.005, dy * 0.005)
}
canvas.onpointerup = (e) => {
  if (work.open) {
    work.drag(e, true)
    return
  }
  if (fingers.has(e.pointerId) && !dragged) tap(e.clientX, e.clientY)
  fingers.delete(e.pointerId)
}
canvas.onpointercancel = canvas.onlostpointercapture = (e) => {
  fingers.delete(e.pointerId)
  work.cancel(e.pointerId)
}
canvas.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault()
    zoom(clamp(e.deltaY * (e.deltaMode === 0 ? 0.001 : 0.027), -0.28, 0.28))
  },
  { passive: false }
)
window.addEventListener('keydown', (e) => {
  if (
    $('film-box').matches(':popover-open') ||
    instructions.open ||
    !$('boot').hidden ||
    e.ctrlKey ||
    e.metaKey ||
    e.altKey
  )
    return
  const key = e.key.toLowerCase(),
    dx = active === 'orbit' ? 1 : -1
  if (e.target instanceof HTMLInputElement) return
  if (work.open) {
    work.key(key, e)
    return
  }
  if (key === 'b' && !e.repeat) {
    work.show()
    e.preventDefault()
    return
  }
  if (key === ' ' && e.target instanceof HTMLButtonElement) return
  const keys: Record<string, () => void> = {
    arrowleft: () => rotate(0.092 * dx, 0),
    arrowright: () => rotate(-0.092 * dx, 0),
    arrowup: () => rotate(0, active === 'orbit' ? 0.082 : -0.082),
    arrowdown: () => rotate(0, active === 'orbit' ? -0.082 : 0.082),
    a: () => slide(-0.089, 0),
    d: () => slide(0.089, 0),
    w: () => slide(0, 0.089),
    s: () => slide(0, -0.089),
    q: () => slide(0, 0, -0.09),
    e: () => slide(0, 0, 0.09),
    '=': () => zoom(-0.1),
    '+': () => zoom(-0.1),
    '-': () => zoom(0.1),
    r: () => setMode(active),
    h: () => {
      if (!e.repeat) document.body.classList.toggle('still')
    },
    f: () => {
      if (!e.repeat) command('front')
    },
    ' ': () => {
      if (!e.repeat) command('toggle')
    },
    escape: () => {
      document.body.classList.remove('still')
      setMode('inside')
    },
  }
  if (Object.hasOwn(keys, key)) {
    keys[key]()
    e.preventDefault()
  }
})
let lastTime = 0
let snowTime = 0,
  fanAngle = 0,
  lastEffect = 0
function tick(t: number) {
  if (lost) return
  if (!motion.matches && !document.hidden && t - lastEffect > 32) {
    const dt = clamp((t - lastEffect) * 0.001, 0, 0.1)
    const fan = work.scene.energy.working
    const snow = !work.open && (active === 'orbit' || (leaves[0] + leaves[1] > 0.15 && camera().dir[0] > -0.6))
    const steam = work.scene.water.serving && work.scene.water.tea > 31
    if (fan || snow || steam) {
      if (fan) fanAngle = (fanAngle + dt * 6.7) % (2 * PI)
      if (snow || steam) snowTime += dt
      dirty = true
    }
    lastEffect = t
  }
  if (work.scene.clip) {
    animateScene(work.scene, motion.matches ? Infinity : t)
    dirty = shapeDirty = true
  }
  if (recoil >= 0) {
    if (t - recoil > 1610 || !work.open) {
      recoil = -1
      settled = true
    }
    shapeDirty = dirty = true
  }
  animate(Math.min(0.08, (t - lastTime) * 0.001))
  lastTime = t
  if (cam && dirty) sound.mix(work.scene, leaves, active === 'orbit', camera().right[0])
  if (!busy && (dirty || film.ready(t)))
    try {
      if (dirty) render()
      else film.refresh()
      busy = true
      device.queue.onSubmittedWorkDone().then(() => (busy = false), fail)
    } catch (e) {
      fail(e)
      return
    }
  requestAnimationFrame(tick)
}
async function init() {
  await startGPU()
  if (demo) {
    const caption = document.querySelector('header small')
    if (caption) caption.textContent = '上南泽　/　昼夜试映'
    const title = document.querySelector('header h1')
    if (title) title.textContent = '改装短厢'
    work.sleep()
    leaves.splice(0, 3, ...desired)
  } else setMode('inside')
  updateDoors()
  render()
  await device.queue.onSubmittedWorkDone()
  if (lost) return
  $('boot').hidden = true
  window.addEventListener('resize', () => {
    resize()
    dirty = true
  })
  requestAnimationFrame(tick)
}
let viewingAll = false
let benchYaw = 0,
  benchPitch = 1.22,
  benchR = 1,
  benchTarget: Point = [0, 0.22, 0]
function orient(face: V.FitFace | 'C' | null, x = 0, y = 0, wheel = 0) {
  if (face) {
    viewingAll = face === 'C'
    benchYaw = face === 'C' ? 2.42 : face === 'L' ? PI : face === 'F' ? 0.105 : 0
    benchPitch = face === 'C' ? 0.445 : face === 'T' ? -1.533 : face === 'F' ? 1.24 : 0.127
    benchR = 1
    benchTarget =
      face === 'C'
        ? [0.04, 0.79, 0.01]
        : V.wall(face)
          ? [0, 0.845, face === 'L' ? 0.733 : -0.733]
          : [0, face === 'F' ? 0.114 : 1.68, 0]
  } else {
    const side = [sin(benchYaw) > 0.08, cos(benchYaw) > 0.09, cos(benchYaw) < -0.09]
    benchYaw -= x * 0.007
    if (
      viewingAll &&
      (side[0] !== sin(benchYaw) > 0.08 || side[1] !== cos(benchYaw) > 0.09 || side[2] !== cos(benchYaw) < -0.09)
    )
      shapeDirty = true
    benchPitch = clamp(benchPitch + y * 0.007, viewingAll ? 0.075 : -1.566, 1.566)
    benchR = clamp(benchR * Math.exp(wheel), 0.52, 2)
  }
  dirty = true
}
function workCamera() {
  const a = benchYaw,
    b = benchPitch
  const dir: Point = [-sin(a) * cos(b), -sin(b), -cos(a) * cos(b)]
  const right = norm(cross(dir, yAxis)),
    up = cross(right, dir)
  const ky = viewingAll ? 3.25 : 2.68,
    kx = (ky * canvas.height) / canvas.width
  const pad = work.scene.cages.length || work.scene.rolling?.length ? 0.38 : 0
  const distance = viewingAll
    ? Math.max(1.73 * kx, 1.42 * ky) + 1.14
    : Math.max(1.47 * kx, 1.17 * ky) + 0.425 + pad
  const eye = vec(
    !viewingAll && pad && work.scene.face === 'F' ? [0, 0.49, 0] : benchTarget,
    dir,
    -distance * benchR
  )
  return { eye, dir, right, up, kx, ky, offset: 0 }
}
function look(face: V.FitFace, e: PointerEvent, z: number, clip = false): [number, number] | null {
  const { eye, dir, right, up, kx, ky } = workCamera()
  const ray = vec(
    vec(dir, right, ((e.clientX / canvas.clientWidth) * 2 - 1) / kx),
    up,
    (1 - (e.clientY / canvas.clientHeight) * 2) / ky
  )
  const axis = V.wall(face) ? 2 : 1
  if (Math.abs(ray[axis]) < 0.004) return null
  const p0 = xyz(V.facePoint(face, 0, 0))
  const t = (p0[axis] + (face === 'F' ? z * gridY : 0) - eye[axis]) / ray[axis]
  if (t < 0) return null
  const p = vec(eye, ray, t),
    u = p[0] / gridX + 26,
    v = axis === 2 ? (p[1] - base) / gridY : 16 - p[2] / gridZ
  const h = V.height(face)
  if (!clip && (u < -0.5 || u > 52.5 || v < -0.5 || v > h + 0.5)) return null
  return [clamp(u, 0, 52), clamp(v, 0, h)]
}
let recoil = -1,
  settled = false
const demo = location.hash === '#overnight'
const work = createWorkshop({
  demo,
  sound: sound.play,
  tug(held = false, released = false) {
    if (!held) sound.play('tug')
    recoil = motion.matches || held ? -1 : performance.now() - (released ? 140 : 0)
    settled = false
    dirty = shapeDirty = true
  },
  canvas,
  look,
  pick,
  resize,
  orient,
  leaves: desired,
  lying: () => active === 'pillow',
  change: () => {
    recoil = -1
    settled = false
    dirty = shapeDirty = true
  },
  doors: (opened) => {
    if (typeof opened === 'boolean' && desired[0] !== +opened) sound.play('gate')
    desired.splice(0, 3, ...(Array.isArray(opened) ? opened : [+opened, +opened, 0]))
    if (motion.matches) leaves.splice(0, 3, ...desired)
    updateDoors()
  },
  inside: (night) => {
    setMode('inside')
    if (night) {
      const p = work.scene.current
      const lamp = V.one(p, 'lamp'),
        bed = V.one(p, 'mat')
      const left = lamp && V.wall(lamp.f) ? lamp.f === 'L' : bed && bed.v < 10
      const s = left ? 1 : -1
      cam = { at: [1.181, 0.884, -0.47 * s], yaw: -PI / 2 - 0.674 * s, pitch: -0.125, fov: 1.242, r: 1 }
    }
  },
})

init().catch(fail)
