import { bedding } from './bedding.ts'
import { mattressCore } from './cabin/mattress.ts'

const quilting = bedding.map((item) => {
  if (item.slot !== 'mattress') return '0.'
  const mm = { foam: 1.7, latex: 2.3, gel: 1.2, coir: 1, coil: 4.1, pocket: 5.3, double: 6.5, hybrid: 5.8 }
  return ((item.id === 'mWash' ? 5 : mm[mattressCore(item.id)]) / 1000).toFixed(4)
})
export const mattressFabric = `
const float tuftDepth[${quilting.length}]=float[](${quilting.join(',')});
vec2 stitchGrid(vec2 cloth,int style) {
 vec2 cell=cloth*6.75;
 if (style==5 || style==8 || style==6) cell=mat2(.707,.707,-.707,.707)*cell;
 if (style==4) cell.y+=.13*sin(cell.x*5.1);
 return cell;
}
vec3 mattressNormal(vec3 normal,vec3 point,vec2 cloth,int i){
 vec2 grid=stitchGrid(cloth,motif[i]);
 vec2 groove=abs(fract(grid+.5)-.5);
 vec2 roll=smoothstep(vec2(.004),vec2(.28),groove);
 float h=tuftDepth[i]*(roll.x+roll.y)*.65;
 vec3 dx=dFdx(point),dy=dFdy(point);
 vec3 u=cross(dy,normal),v=cross(normal,dx);
 float area=dot(dx,u);
 float soft=1.-smoothstep(.04,.2,length(fwidth(grid)));
 vec3 slope=dFdx(h)*u+dFdy(h)*v;
 return normalize(normal-soft*sign(area)*slope/max(abs(area),1.e-8));
}
vec3 mattressFinish(vec3 base,vec2 uv,vec2 cloth,int i,float grain,float flake,float rim) {
 vec4 threadColor=thread[i];
 int style=motif[i];
 vec2 tile=cloth*(style==9?6.5:style==10?13.5:9.5);
 float dye=design(style,tile);
 vec3 linen=mix(base,threadColor.rgb,clamp(dye,0.,1.)*(.61+.08*grain));
 vec2 cell=stitchGrid(cloth,style);
 vec2 fold=abs(fract(cell+.5)-.5);
 float joint=min(fold.x,fold.y);
 float aa=min(.09,length(fwidth(cell))*.35);
 float seam=1.-smoothstep(.004,.023+aa,joint);
 float puff=smoothstep(.005,.14,joint);
 float tuft=1.-smoothstep(.018,.056+aa,length(fold));
 float dash=step(.46,fract((cell.x+cell.y)*16.))*(1.-smoothstep(.015,.08,aa));
 float nap=.94+.13*flake+(1.-threadColor.a)*(.24*(grain-.5));
 float piping=1.-smoothstep(.006,.026,abs(max(abs(uv.x),abs(uv.y))-.896));
 float face=1.-smoothstep(.935,1.,max(abs(uv.x),abs(uv.y)));
 float relief=(style==5 || style==8 || style==1)?.131:.075;
 linen*=nap*(1.-relief*(1.-puff)-.17*seam-.22*tuft-.14*piping);
 linen=mix(linen,base,face*seam*dash*.46);
 return linen+threadColor.a*rim*rim*vec3(.25,.28,.34);
}
`
