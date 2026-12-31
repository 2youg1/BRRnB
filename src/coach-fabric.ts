import { bedding } from './bedding.ts'
import { mattressFabric } from './mattress-fabric.ts'
import { quiltCut, printStyle } from './quilt-profile.ts'

const motif: Record<ReturnType<typeof printStyle>, number> = {
  stripe: 0,
  check: 1,
  snow: 2,
  leaf: 3,
  wave: 4,
  diamond: 5,
  twill: 6,
  flower: 7,
  herring: 8,
  band: 9,
  dot: 10,
  window: 11,
  star: 12,
  vine: 13,
  damask: 14,
  rosette: 15,
  cable: 16,
  nordic: 17,
  pine: 18,
  scales: 19,
  wheat: 20,
  hydrangea: 21,
  rings: 22,
  chrysanthemum: 23,
  basket: 24,
  houndstooth: 25,
}
const yarn = bedding.map((item) => {
  const rgb = Number.parseInt(item.second, 16)
  const dye = [16, 8, 0].map((shift) => (((rgb >> shift) & 255) / 255).toFixed(4))
  return 'vec4(' + dye.join(',') + ',' + item.gloss + ')'
})
const cut = bedding.map(
  (item) =>
    'vec4(' +
    quiltCut(item)
      .map((n) => n.toFixed(3))
      .join(',') +
    ')'
)
const value = bedding.map((item) => {
  const rgb = Number.parseInt(item.main, 16)
  return ([16, 8, 0].reduce((sum, k) => sum + ((rgb >> k) & 255), 0) / 255).toFixed(4)
})
const baffles = `
const vec4 cut[${bedding.length}]=vec4[](${cut.join(',')});
mat2 stitchGrid(vec4 style) {
 vec2 grid=abs(style.xy)*.5;
 return style.x<0.?mat2(grid.x,grid.x,grid.y,-grid.y):mat2(grid.x,0.,0.,grid.y);
}
vec2 stitchCell(mat2 grid,vec2 uv,vec4 style){
 return grid*(uv+1.)+.5*vec2(equal(style.xy,vec2(0.)));
}
`
export const quiltVertex = `
${baffles}
void quiltShape(inout vec3 p,inout vec3 n,vec3 size,int i){
 vec4 style=cut[i];
 mat2 grid=stitchGrid(style);
 vec2 t=3.14159265*stitchCell(grid,position.xz,style);
 vec2 c=cos(t);
 vec2 c5=c*c*c*c*c;
 vec2 pressed=c5*c;
 float relief=style.z*(1.-.42*smoothstep(.043,.08,size.y));
 float height=relief*(.29-.64*(pressed.x+pressed.y)+.32*pressed.x*pressed.y);
 vec2 slope=transpose(grid)*(relief*18.849556*(.64-.32*pressed.yx)*sin(t)*c5);
 float w=clamp((position.y+.48)/1.22,0.,1.);
 float face=w*w*(3.-2.*w);
 float scaled=1.+height*6.*w*(1.-w)/1.22;
 n.xz=n.xz*scaled-face*slope*n.y;
 p.y+=size.y*face*height;
 float level=center.y+columnY.y*p.y;
 if(columnY.y>.99 && level<.018){
   float compression=.013/(.031-level);
   p.y=(.005+.013*compression-center.y)/columnY.y;
   n.xz*=compression*compression;
 }
}
`
export const coachFabric = `
${baffles}
const float shadeValue[${bedding.length}]=float[](${value.join(',')});
const vec4 thread[${bedding.length}]=vec4[](${yarn.join(',')});
const int motif[${bedding.length}]=int[](${bedding.map((item) => motif[printStyle(item)]).join(',')});
float ink(float distanceToLine, float width, float aa) {
 return 1.-smoothstep(width-aa,width+aa,abs(distanceToLine));
}
float design(int k, vec2 uv) {
 vec2 p=fract(uv)-.5;
 vec2 d=abs(p);
 float width=min(.14,.012+length(fwidth(uv))*.38);
 if(k==0) return ink(d.y,.085,width)+.62*ink(d.y-.181,.019,width);
 if(k==1) return .42*ink(d.x,.129,width)+.42*ink(d.y,.129,width)+.4*ink(min(abs(d.x-.23),abs(d.y-.23)),.025,width);
 if(k==2){
   vec2 r=abs(mat2(.707,-.707,.707,.707)*p);
   return max(ink(min(min(d.x,d.y),min(r.x,r.y)),.032,width)*ink(length(p),.324,width),ink(length(d-.42),.044,width));
 }
 if(k==3){
   float stem=.09*sin(6.283*uv.x);
   float leaf=length(vec2((d.x-.225)*.63,(p.y-stem)*sign(p.x)-.17-(d.x-.225)*.82));
   return max(ink(p.y-stem,.017,width),ink(leaf,.118,width));
 }
 if(k==4) return ink(abs(fract(uv.y+.14*sin(uv.x*6.283))-.5)-.11,.05,width);
 if(k==5) return ink(d.x+d.y-.5,.038,width)+.45*ink(length(p),.055,width);
 if(k==6) return ink(fract((uv.y+uv.x)*2.)-.5,.145,width*2.);
 if(k==7 || k==15){
   float radius=length(p);
   float angle=atan(p.y,p.x+.00001);
   float edge=.263+.088*cos((k==7?5.:8.)*angle);
   float bloom=smoothstep(.086,.098+width,radius)*ink(radius,edge,width);
   vec2 leaf=d-.345;
   float bud=length(vec2(leaf.x+leaf.y,(leaf.x-leaf.y)*.57));
   return max(ink(radius,.062,width)+bloom,ink(bud,.078,width)*.7);
 }
 if(k==8) return ink(fract((uv.y+d.x)*2.)-.5,.135,width*2.);
 if(k==9) return ink(d.x,.153,width)+ink(d.x-.252,.026,width);
 if(k==11) return ink(min(d.x,d.y),.039,width)+.68*ink(min(abs(d.x-.166),abs(d.y-.166)),.015,width);
 if(k==12){
   float star=d.x+d.y+12.*d.x*d.y;
   return max(ink(star,.4,width*2.),ink(length(d-.36),.046,width));
 }
 if(k==13){
   float curl=p.y-.212*cos(6.283*uv.x);
   vec2 leaf=vec2((d.x-.225)*.65,(p.y+.12)*sign(p.x)-.16-(d.x-.225)*.7);
   float buds=length(vec2(p.x-.063,p.y+.316));
   return max(ink(curl,.024,width),max(ink(length(leaf),.119,width),ink(buds,.063,width)));
 }
 if(k==14) {
   float bud=d.x+d.y+4.*d.x*d.y;
   return max(ink(d.x+d.y-.5,.028,width),ink(bud-.263,.061,width)+ink(length(p),.063,width));
 }
 if(k==16) {
   float cable=.213*sin(6.283*uv.y);
   return max(ink(d.x-abs(cable),.053,width),ink(d.x-.416,.02,width));
 }
 if(k==17) {
   float petal=max(max(d.x,d.y),.707*(d.x+d.y));
   float valley=min(min(d.x,d.y),.707*abs(d.x-d.y));
   float flower=ink(petal+valley,.452,width)*smoothstep(.13,.18+width,d.x+d.y);
   return max(flower,ink(length(p+.416),.053,width));
 }
 if(k==18) {
   float y=(.439-p.y)*4.;
   float tiers=clamp(.086*y+.096*fract(y),.005,.384);
   float pine=ink(d.x,tiers,width)*ink(p.y-.06,.38,width);
   float trunk=ink(d.x,.047,width)*ink(p.y+.34,.11,width);
   return max(max(pine,trunk),ink(length(p-vec2(-.33,.32)),.059,width));
 }
 if(k==19){
   vec2 strip=uv*vec2(1.,2.);
   float x=fract(strip.x+.5*mod(floor(strip.y),2.))-.5;
   float y=.5*(1.-fract(strip.y));
   float r=length(vec2(x,y));
   return max(ink(r-.5,.033,width),max(ink(r-.333,.033,width),ink(r-.166,.033,width)));
 }
 if(k==20){
   float row=fract((p.y+.334)*4.)-.5;
   float leaf=length(vec2((d.x-.167)*.87,(row-(d.x-.167)*3.)*.23));
   float grain=ink(leaf,.084,width)*ink(p.y+.093,.249,width);
   float stalk=ink(d.x,.024,width)*ink(p.y+.086,.35,width);
   return max(max(stalk,grain),ink(length(vec2(p.x, .55*(p.y-.337))),.084,width));
 }
 if(k==21){
   vec2 leaf=d-.207;
   float petal=.113+.049*cos(4.*atan(leaf.y,leaf.x+.00001));
   return max(ink(length(leaf),petal,width),ink(length(p),.069,width));
 }
 if(k==22) return ink(min(abs(length(d)-.5),abs(length(d-.5)-.5)),.038,width);
 if(k==23){
   float r=length(p);
   float petal=abs(sin(6.*atan(p.y,p.x+.00001)))*r;
   float ring=ink(r-.29,.164,width);
   return max(ring*ink(petal,.079,width*2.),ink(r,.078,width));
 }
 if(k==24){
   vec2 basket=fract(uv*2.)-.5;
   float threadAxis=p.x*p.y>0.?basket.x:basket.y;
   return ink(fract(threadAxis*3.+.5)-.5,.29,width*4.)*ink(max(abs(basket.x),abs(basket.y)),.435,width*2.);
 }
 if(k==25){
   float twill=ink(fract((uv.x+uv.y)*2.+.25)-.5,.245,width*2.);
   vec2 v=smoothstep(vec2(-width),vec2(width),p);
   return mix(mix(1.,twill,v.x),mix(twill,0.,v.x),v.y);
 }
 return ink(length(p),.143,width);
}
${mattressFabric}
vec3 jacquard(vec3 base,vec2 uv,vec2 cloth,int i,bool cover,float grain,float flake,float rim) {
 if(!cover)return mattressFinish(base,uv,cloth,i,grain,flake,rim);
 vec4 yarn=thread[i];
 vec4 style=cut[i];
 vec2 bend=pow(abs(uv),vec2(9.,7.));
 vec2 cell=cloth*style.w*(1.+style.z*vec2(.09,.32)*(bend-1.));
 int k=motif[i];
 float dye=design(k,cell);
 vec2 joint=stitchCell(stitchGrid(style),uv,style);
 vec2 d=abs(fract(joint+.5)-.5);
 float s=min(d.x,d.y);
 float edge=1.-max(abs(uv.x),abs(uv.y));
 float aa=clamp(length(fwidth(joint))*.25,.004,.1);
 float seam=ink(s,.011,aa);
 float dent=ink(s,.043,aa+.025);
 float tuft=ink(length(d),.052,aa);
 float run=(uv.x+uv.y)*71.;
 float dash=mix(step(.48,fract(run)),.44,smoothstep(.3,.72,fwidth(run)));
 float dry=clamp(dot(base,vec3(1.))/shadeValue[i],.42,1.);
 vec3 second=yarn.rgb*(.88+.12*grain)*dry;
 vec3 result=mix(base,second,clamp(dye,0.,1.)*.93);
 float band=uv.x+.873+.009*sin(uv.y*7.);
 vec3 trim=mix(base,second,.89);
 float bindAA=clamp(.4*length(fwidth(uv)),.002,.039);
 result=mix(result,trim,1.-smoothstep(.018,.032,band));
 result=mix(result,base,ink(band+.024,.012,bindAA));
 result=mix(result,trim*1.1,ink(band-.057,.009,bindAA));
 result=mix(result,second*.9,1.-smoothstep(.019,.038,edge));
 float piping=ink(edge-.046,.005,bindAA);
 float rough=1.-yarn.a;
 float warp=sin(cloth.y*690.)*sin(cloth.x*580.);
 float weave=warp*(1.-smoothstep(.001,.005,length(fwidth(cloth))));
 float nap=.94+.13*flake+rough*(.26*(grain-.5)+.11*weave);
 float shadow=1.-.22*seam-(.07+.18*style.z)*dent-.13*tuft-.21*piping;
 float stitch=max(max(seam,piping),ink(band-.004,.006,bindAA));
 vec3 threadLight=mix(result,vec3(1.,.95,.86),.44);
 vec3 fabric=mix(result*shadow,threadLight,.68*dash*stitch);
 return fabric*nap+rim*rim*yarn.a*dry*vec3(.3,.35,.39);
}
`
