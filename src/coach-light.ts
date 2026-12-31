import { coachMaterial } from './coach-material'
import { quiltVertex } from './coach-fabric.ts'

export const frameFields = [
  'eyePos',
  'viewRight',
  'viewUp',
  'viewForward',
  'opts',
  'dims',
  'lampPos',
  'heaterPos',
  'motion',
  'cup',
  'wet',
  'planar',
  'body',
  'look',
]
export const inputs = ['position', 'normal', 'columnX', 'columnY', 'columnZ', 'center', 'tint']
const frame = frameFields.map((k) => 'uniform vec4 ' + k + ';').join('\n')
const beam = `
uniform vec3 keyLightPos;
uniform vec3 keyRight;
uniform vec3 keyTop;
uniform vec3 keyDirection;
uniform vec3 lampRight;
uniform vec3 lampTop;
uniform vec3 lampDirection;
vec4 projectSpot(vec3 p,int i){
 vec3 v=p-(i==0?keyLightPos:lampPos.xyz);
 vec3 x=i==0?keyRight:lampRight;
 vec3 y=i==0?keyTop:lampTop;
 vec3 z=i==0?keyDirection:lampDirection;
 float d=dot(v,z);
 return vec4(dot(v,x),dot(v,y),d-.086,d);
}
`
const head = `#version 300 es
precision highp float;
precision highp int;
`
const shape = `
in vec3 position;
in vec3 normal;
in vec4 columnX;
in vec4 columnY;
in vec4 columnZ;
in vec4 center;
in vec4 tint;
${quiltVertex}
vec3 localVertex(vec3 size,out vec3 n){
 vec3 local=motion.w<1.?size*position:(size-center.w)*position+normal*center.w;
 n=normal;
 if(tint.w>=100. && tint.w<200.)quiltShape(local,n,size,int(tint.w)-100);
 return local;
}
`
const outputs = `
vec3 worldPos;
vec3 axis;
vec3 localPos;
vec3 wear;
vec4 colorTag;
vec3 origin;
`
const varyings = (direction: 'in' | 'out') =>
  outputs
    .trim()
    .split('\n')
    .map((s) => (s.endsWith('origin;') || s.endsWith('colorTag;') ? 'flat ' : '') + direction + ' ' + s)
    .join('\n')
export const vertex =
  head +
  frame +
  shape +
  varyings('out') +
  `
invariant gl_Position;
void main(){
 mat3 basis=mat3(columnX.xyz,columnY.xyz,columnZ.xyz);
 vec3 size=vec3(columnX.w,columnY.w,columnZ.w);
 vec3 n;
 vec3 local=localVertex(size,n);
 if(tint.w==31.||tint.w==32.||(tint.w>=100.&&tint.w<200.))n/=size;
 wear=local/size;
 localPos=local;
 worldPos=center.xyz+basis*local;
 axis=basis*n;
 colorTag=tint;
 origin=center.xyz;
 vec3 v=worldPos-eyePos.xyz;
 float z=dot(v,viewForward.xyz);
 float w=planar.w>.5?1.:z;
 float depth=planar.w>.5?z*.048-1.:z*1.0002-.036;
 gl_Position=vec4(dot(v,viewRight.xyz)*viewRight.w+planar.x*w,dot(v,viewUp.xyz)*viewUp.w+planar.y*w,depth,w);
}
`
export const cast =
  head +
  frame +
  shape +
  beam +
  `
uniform int slot;
void main(){
 if(tint.w==33.||tint.w==27.||tint.w==28.||tint.w==23.) { gl_Position=vec4(2.,2.,2.,1.);return; }
 vec3 size=vec3(columnX.w,columnY.w,columnZ.w);
 vec3 n;
 vec3 local=localVertex(size,n);
 vec3 p=center.xyz+mat3(columnX.xyz,columnY.xyz,columnZ.xyz)*local;
 gl_Position=projectSpot(p,slot);
}
`
export const occlusion =
  head +
  `
layout(location=0) out vec4 blank;
layout(location=1) out vec4 normalBlank;
void main(){ blank=vec4(0.);normalBlank=vec4(0.); }
`
export const depth =
  head +
  `
out vec4 rawDepth;
void main(){
 float z=min(.99999994,gl_FragCoord.z);
 vec3 d=fract(z*vec3(1.,255.,65025.));
 rawDepth=vec4(d.xy-d.yz/255.,d.z,1.);
}
`
const shadow = `
uniform sampler2D studioMap;
uniform sampler2D lampMap;
float visibility(vec3 p,vec3 n,int i){
 vec3 d=(i==0?keyLightPos:lampPos.xyz)-p;
 float angle=max(0.,dot(normalize(d),n));
 float off=(.0026+.006*(1.-angle))*max(.37,length(d))*(1.+.3*float(i));
 vec4 c=projectSpot(p+n*off,i);
 float extent=max(abs(c.x),abs(c.y));
 if(c.w<=.06||extent>=c.w)return 1.;
 vec2 center=vec2(.5)+.5*c.xy/c.w;
 float distance=1.-.043/c.w-.043*off/(c.w*c.w)-.000055;
 float radius=(i==1?1.52:2.35)/float(textureSize(studioMap,0).x);
 float lit=0.;
 vec2 a=vec2(1.,0.);
 int taps=motion.w<1.?3:9;
 for(int j=0;j<taps;j++){
  vec2 uv=(center+radius*a*sqrt((.5+float(j))/float(taps)))*motion.w;
  vec3 sampleZ=i==0?textureLod(studioMap,uv,0.).rgb:textureLod(lampMap,uv,0.).rgb;
  lit+=step(distance,dot(sampleZ,vec3(1.,1./255.,1./65025.)));
  a=vec2(a.x*(-.737)-a.y*.675,a.x*.675-a.y*.737);
 }
 return mix(lit/float(taps),1.,smoothstep(.91,1.,extent/c.w));
}
`
export const surface =
  head +
  frame +
  varyings('in') +
  beam +
  shadow +
  `
uniform sampler2D landscape;
uniform sampler2D labels;
layout(location=0) out vec4 light;
layout(location=1) out vec4 dataOut;
` +
  coachMaterial +
  `
void main(){
 vec3 n=normalize(axis);
 vec4 pigment=colorTag;
 if(pigment.w>39.5&&pigment.w<41.5){
   bool plate=pigment.w>40.5;
   float direction=planar.w>.5?-.5:.5;
   vec2 uv=plate?vec2(.5+direction*wear.z*sign(worldPos.x),.75-.25*wear.y):vec2(.5+direction*wear.x*sign(worldPos.z),.25-.25*wear.y);
   pigment=vec4(texture(labels,uv).rgb,8.);
 }
 light=shade(worldPos,n,localPos,wear,pigment,origin);
 dataOut=vec4(n,dot(worldPos-eyePos.xyz,viewForward.xyz));
 if(look.w>.5){
  dataOut=vec4(n*.5+.5,dataOut.w/32.);
  light.rgb*=.5;
 }
}
`
export const screen =
  head +
  `
in vec2 position;
void main(){gl_Position=vec4(position,0.,1.);}
`
export const resolve =
  head +
  frame +
  `
uniform sampler2D colorTex;
uniform sampler2D dataTex;
uniform sampler2D horizon;
out vec4 finalColor;
float hash(vec2 p){
 vec3 v=fract(p.xyx*vec3(.1031,.103,.0973));
 v+=dot(v,v.yzx+33.33);
 return fract((v.x+v.y)*v.z);
}
float noise(vec2 p) {
 vec2 i=floor(p),q=fract(p);
 vec2 t=q*q*(3.-2.*q);
 return mix(mix(hash(i),hash(i+vec2(1,0)),t.x),mix(hash(i+vec2(0,1)),hash(i+1.),t.x),t.y);
}
vec3 ray(vec2 uv){
 return viewForward.xyz+(uv.x*2.-1.-planar.x)/viewRight.w*viewRight.xyz+(uv.y*2.-1.-planar.y)/viewUp.w*viewUp.xyz;
}
vec3 relative(vec2 uv,float depth){
 vec3 d=ray(uv);
 return planar.w>.5?d+viewForward.xyz*(depth-1.):d*depth;
}
vec4 colorAt(vec2 p){
 vec4 c=textureLod(colorTex,p,0.);
 if(look.w>.5)c.rgb*=2.;
 return c;
}
vec4 dataAt(vec2 p){
 vec4 a=textureLod(dataTex,p,0.);
 return look.w>.5?vec4(a.xyz*2.-1.,a.w*32.):a;
}
vec3 filtered(vec2 uv,vec3 base){
 vec3 lum=vec3(.26,.62,.12);
 vec2 dx=vec2(1./dims.x,0.),dy=vec2(0.,1./dims.y);
 vec3 north=colorAt(uv+dy).rgb,south=colorAt(uv-dy).rgb,west=colorAt(uv+dx).rgb,east=colorAt(uv-dx).rgb;
 float a=dot(north,lum),b=dot(south,lum),c=dot(west,lum),d=dot(east,lum),y=dot(base,lum);
 float span=max(y,max(max(a,b),max(c,d)))-min(y,min(min(a,b),min(c,d)));
 if(span<max(.095,.21*y))return base;
 vec2 tangent=vec2(b-a,c-d);
 vec2 off=.78*tangent/((length(tangent)+.025)*dims.xy);
 vec3 blur=colorAt(uv+off).rgb+colorAt(uv-off).rgb;
 return mix(base,.39*blur+.055*(north+south+west+east),.62*smoothstep(.09,.31,span));
}

vec3 outside(vec3 dir){
 vec3 p=normalize(dir);
 float u=abs(.524-abs(.524-(.287+.096*p.x+.326*p.z)));
 vec2 t=vec2(u,.377-.682*p.y);
 vec3 v=textureLod(horizon,clamp(t,vec2(.002),vec2(.524,.879)),0.).rgb;
 float mist=.24*smoothstep(-.23,.01,p.y);
 vec3 color=mix(v,vec3(.27,.38,.61),mist);
 float d=(-.762-eyePos.y)/min(-.0001,p.y);
 if(d>0.&&d<50.){
  vec3 world=eyePos.xyz+p*d;
  vec2 dist=max(abs(world.xz+vec2(.821,.0))-vec2(1.92,.676),vec2(.0));
  float shadow=exp(-2.12*dot(dist,dist));
  vec2 o=world.xz;
  float grit=noise(o*161.);
  float track=smoothstep(.067,.16,abs(abs(world.z)-.785));
  float ice=noise(o*vec2(1.07,3.65))*.23+noise(o*19.)*.17+.1*grit+.5*noise(o*.88);
  float trail=(.7+.3*cos(o.x*125.))*track;
  vec3 snow=mix(vec3(.057,.081,.154),vec3(.384,.51,.76),smoothstep(.449,.53,ice+.052*trail));
  snow*=.79+.15*grit+.25*track;
  if(ice<.389)snow+=vec3(.195,.13,.093)*smoothstep(.47,.584,noise(o*vec2(7.,.83)))*grit;
  color=mix(snow*(1.-.852*shadow),color,smoothstep(6.,12.,d));
 }
 if(p.y>.84)color=mix(color,vec3(.06,.123,.258),smoothstep(.84,1.,p.y));
 return color;
}
float steam(vec3 r,float depth){
 vec3 v=cup.xyz-eyePos.xyz;
 float d=dot(v,r)/dot(r,r);
 if(d<.04||depth<d-.03)return 0.;
 vec3 along=normalize(r),side=cross(along,vec3(0,1,0));
 float b=max(.08,length(side));
 float y=dot(r*d-v,normalize(cross(side,along)))/b;
 if(y<0.||y>.32)return 0.;
 float x=dot(r*d-v,side)/b;
 float drift=sin(y*20.-motion.x*2.2)*(.0025+y*.052)-.29*y*y;
 vec2 p=vec2(x-drift,y-.076*motion.x);
 float wisps=noise(p*vec2(55.,14.)+1.32*noise(p*vec2(23.,16.)));
 float plume=1.-smoothstep(.0,.035+.19*y,abs(p.x));
 return cup.w*plume*smoothstep(.0,.022,y)*(1.-smoothstep(.06,.28,y))*(.022+.35*smoothstep(.26,.83,wisps))*min(1.,b*2.);
}
float snowLayer(vec3 dir,float depth,float plane,float seed){
 if(abs(dir.x)<.003)return 0.;
 float d=(plane-eyePos.x)/dir.x;
 if(d<=.12||d>=depth)return 0.;
 vec3 pos=eyePos.xyz+dir*d;
 float t=motion.x;
 vec2 p=(pos.zy+vec2(-.33*t+.044*sin(t*1.65+seed),t*(.61+seed*.029)))*(3.5+.2*seed)+vec2(seed,1.74*seed);
 vec2 id=floor(p);
 float a=hash(id+15.4);
 vec2 center=.17+.66*vec2(hash(id+7.11),hash(id));
 vec2 offset=fract(p)-center;
 float size=.011+.014*a+min(d*.002,.023);
 float dist=length(vec2(offset.x+.425*offset.y,offset.y*.65));
 return (1.-smoothstep(.22*size,size,dist))*(1.-smoothstep(6.,11.,d))*smoothstep(-.76,-.5,pos.y)*(.14+.46*a);
}
vec3 develop(vec3 rgb,float vign);
void main(){
 vec2 xy=gl_FragCoord.xy,uv=xy/dims.xy;
 vec4 a=dataAt(uv),c=colorAt(uv);
 float vign=dot(uv-.5,uv-.5);
 vec3 dir=ray(uv),result;
 if(a.w<.005){
   if(planar.z>.5){
    vec3 q=eyePos.xyz+relative(uv,0.);
    vec2 ground=(q+viewForward.xyz*((-.75-q.y)/min(-.01,viewForward.y))).xz;
    vec2 d=max(vec2(0.),abs(ground+vec2(.75,0.))-vec2(body.x*.5+.69,body.y*.47));
    float opacity=planar.z>1.5?0.:.69*exp(-dot(d,d)*14.);
    finalColor=vec4(.017,.031,.067,opacity);return;
   }
   if(dims.z>.5){
    float falloff=1.-smoothstep(.0,.34,vign);
    vec2 delta=uv-vec2(.36,.73);
    float halo=exp(-6.*dot(delta,delta));
    result=vec3(.025,.036,.046)+vec3(.045,.064,.079)*falloff+vec3(.042,.067,.08)*halo;
    if(motion.z>.5&&dir.y<-.025){
      vec3 mat=eyePos.xyz+dir*((-.171-eyePos.y)/dir.y);
      vec2 dist=max(vec2(0.),abs(mat.xz)-body.xy*.49);
      float ground=dot(dist,dist);
      float shine=exp(-ground*.88);
      float grain=noise(mat.xz*2.4)*.6+.4*noise(mat.xz*38.);
      result+=(vec3(.058,.078,.092)+.058*grain)*shine;
      result*=1.-.64*exp(-ground*13.)-.31*exp(-ground*176.);
    }
   }else result=outside(dir);
 }else{
  vec3 here=relative(uv,a.w);
  float radius=clamp(.064*viewUp.w*dims.y/(planar.w>.5?1.:a.w),3.,62.);
  float ao=0.;
  vec3 halo=vec3(0.);
  vec2 rot=vec2(.6,.8);
  int taps=motion.w<1.?4:12;
  for(int i=0;i<taps;i++){
    float r=(float(i)+.5)/float(taps);
    vec2 st=uv+trunc(rot*(1.+r*r*radius))/dims.xy;
    vec4 b=dataAt(st);
    vec3 d=relative(st,b.w)-here;
    float l=length(d);
    if(b.w>.001&&l>.001)ao+=max(0.,dot(a.xyz,d)/l-.115)*max(0.,1.-l*5.5);
    vec4 glow=colorAt(st);
    halo+=max(vec3(0.),glow.xyz-1.)*glow.w;
    rot=vec2(-.73737*rot.x-.67549*rot.y,.67549*rot.x-.73737*rot.y);
  }
  vec3 base=filtered(uv,c.xyz);
  float weight=12./float(taps);
  ao*=weight;
  halo*=weight;
  result=base*(1.-min(.58,ao*.131)*(1.-c.w))+.045*halo;
  result=mix(result,1.-.21*exp(-4.76*(result-.79)),step(vec3(.79),result));
 }
 float depth=a.w<.005?80.:a.w;
 if(body.z>.5&&dims.z<.5&&planar.z<.5){
   float snow=snowLayer(dir,depth,2.02,1.)+snowLayer(dir,depth,3.37,4.2)+snowLayer(dir,depth,5.88,6.71);
   result=mix(result,vec3(.74,.85,1.),min(.66,snow));
 }
 if(cup.w>.001)result=mix(result,mix(vec3(.65,.74,.8),vec3(1.,.875,.695),lampPos.w),steam(dir,depth));
 result=pow(max(vec3(.0),result),vec3(1.043))*(1.-vign*.47);
 result+=(1.-smoothstep(.0,.56,dot(result,vec3(.212,.715,.073))))*vec3(.003,.008,.013);
 result=mix(result,floor(result*128.+hash(floor(xy*.68)))/128.,.21);
 result+=vec3((hash(xy)-.5)*.009);
 finalColor=vec4(develop(max(result,vec3(0.)),vign),1.);
}
const float tau=6.28318530718;
vec3 oklab(vec3 rgb){
 vec3 x=mix(rgb/12.92,pow((rgb+.055)/1.055,vec3(2.4)),greaterThan(rgb,vec3(.04045)));
 vec3 lms=pow(vec3(dot(x,vec3(.41222147,.53633254,.05144599)),
                   dot(x,vec3(.2119035,.68069955,.10739696)),
                   dot(x,vec3(.08830246,.28171884,.6299787))),vec3(1./3.));
 return vec3(dot(lms,vec3(.21045426,.79361779,-.00407205)),
              dot(lms,vec3(1.9779985,-2.4285922,.45059371)),
              dot(lms,vec3(.02590404,.78277177,-.80867577)));
}
vec3 polar(vec3 lab){
 float c=length(lab.yz);
 float h=0.;
 if(c>.00001){h=atan(lab.z,lab.y);}
 return vec3(lab.x,c,h);
}
vec3 blendLCH(vec3 a,vec3 b,float t){
 if(t<=0.){return a;}
 if(t>=1.){return b;}
 float arc=tau*(fract((b.z-a.z)/tau+.5)-.5);
 float neutral=1.-smoothstep(.00001,.012,min(a.y,b.y));
 float follow=t*b.y/max(.000001,mix(a.y,b.y,t));
 float progress=mix(t,follow,neutral);
 float hue=a.z+arc*progress;
 float opposite=smoothstep(1.28,2.95,abs(arc));
 float chroma=mix(a.y,b.y,t)*(1.-opposite*4.*progress*(1.-progress));
 return vec3(mix(a.x,b.x,t),chroma,hue);
}
vec3 toLinear(float l,vec2 ab){
 vec3 a=l+vec3(.39633778,-.10556135,-.08948418)*ab.x+vec3(.21580376,-.06385417,-1.29148555)*ab.y;
 vec3 x=a*a*a;
 return vec3(dot(x,vec3(4.07674166,-3.30771159,.23096993)),
              dot(x,vec3(-1.268438,2.6097574,-.3413194)),
              dot(x,vec3(-.00419609,-.70341861,1.7076147)));
}
bool inGamut(vec3 c){return all(greaterThanEqual(c,vec3(-.000001)))&&all(lessThanEqual(c,vec3(1.000001)));}
vec3 display(vec3 lch){
 float l=clamp(lch.x,0.,1.);
 vec2 ab=lch.y*vec2(cos(lch.z),sin(lch.z));
 vec3 x=toLinear(l,ab);
 if(!inGamut(x)){
   float lo=0.; float hi=1.;
   for(int i=0;i<8;i++){
     float c=(lo+hi)*.5;
     if(inGamut(toLinear(l,ab*c))){lo=c;}else{hi=c;}
   }
   x=toLinear(l,ab*lo);
 }
 x=clamp(x,0.,1.);
 return mix(x*12.92,1.055*pow(x,vec3(1./2.4))-.055,greaterThan(x,vec3(.0031308)));
}

float curve(float l,float p[9]){
 float z=clamp(l,0.,1.)*8.;
 int i=min(7,int(z));
 float t=z-float(i);
 float a=p[i],b=p[i+1];
 float u=i==0?b-a:.5*(b-p[max(0,i-1)]);
 float v=i==7?b-a:.5*(p[min(8,i+2)]-a);
 return mix(a,b,t*t*(3.-2.*t))+t*(1.-t)*((1.-t)*u-t*v);
}
vec3 palette(vec3 rgb){
 vec3 lab=oklab(rgb);
 vec3 raw=polar(lab);
 float l=lab.x;float a=lab.y;float b=lab.z;
 float cold=smoothstep(.005,.109,-b);
 float fire=smoothstep(.002,.086,b+.23*a);
 float mid=smoothstep(.05,.4,l)*(1.-smoothstep(.65,1.,l));
 float dark=smoothstep(0.,.17,l)*(1.-smoothstep(.24,.69,l));
 float high=smoothstep(.54,.93,l);
 float neutral=1.-smoothstep(.02,.13,raw.y);
 float earth=smoothstep(.005,.11,b)*smoothstep(-.035,.045,a);
 float red=smoothstep(.045,.18,a)*smoothstep(.001,.071,b);
 float sky=smoothstep(.004,.065,-b)*smoothstep(.16,.6,l);
 float warm=smoothstep(.024,.125,b)*smoothstep(.45,.83,l);
 float pale=smoothstep(.77,1.,l);
 float dayL=curve(l,float[9](.04,.098,.188,.293,.443,.634,.797,.917,.992));
 vec3 day=polar(vec3(
  dayL+.038*dark+.022*warm+.022*red-.012*sky,
  a*(.33+.41*fire)+.003*dark-.012*mid-.012*high+.024*fire*mid+.022*warm+.02*red,
  b*(.31+.26*fire)-.005*dark+.013*mid+.023*warm+.014*fire+.023*high-.016*pale));
 float nightL=curve(l,float[9](.027,.121,.239,.377,.536,.676,.805,.908,.987));
 float chroma=.32-.105*cold+.335*fire;
 vec3 night=polar(vec3(
  nightL+.019*dark+.071*sky+.014*warm-.015*earth-.03*sky*high,
  a*chroma+.001*cold*mid-.006*mid-.014*dark-.002*neutral*high+.012*earth,
  b*chroma-.013*mid-.024*dark-.006*high+.011*fire*mid+.02*warm+.011*pale));
 vec3 tuned=blendLCH(day,night,look.x);
 float gray=(1.-smoothstep(.003,.035,raw.y))*4.*look.x*(1.-look.x);
 vec3 tone=vec3(tuned.x,tuned.y*(1.-.7*gray),tuned.z);
 vec3 result=blendLCH(raw,tone,look.y);
 if(look.z>0.){
   float f=look.z*(1.-.38*warm);
   result=vec3(result.x*(1.-.107*f),result.y*(1.-.6*f),result.z+.276*f);
 }
 return display(result);
}

vec3 develop(vec3 rgb,float vign){
 if(look.y<=0.&&look.z<=0.)return rgb;
 float gain=exp2(body.w*look.y*.77);
 vec3 exposed=rgb*gain/(1.+rgb*(gain-1.));
 float vignette=mix(.138,.096,look.x)*smoothstep(.062,.54,vign);
 return palette(exposed)*(1.-look.y*vignette);
}
`
