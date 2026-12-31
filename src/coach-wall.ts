import { firstLayeredTag, warmTags } from './cabin/panels.ts'
export const coachWall = `
const int outerLining[${warmTags.length}]=int[](${warmTags.join(',')});
int wallLayers(inout int tag) {
  if(tag<${firstLayeredTag})return 0;
  int index=tag-${firstLayeredTag};
  tag=outerLining[index%${warmTags.length}];
  return 1+index/${warmTags.length};
}
vec3 wallFinish(vec3 c, inout vec3 n, int tag, int under, vec2 pad, vec2 wallPos, float water, float grain, float flake, float stain) {
  float pixel = length(fwidth(pad));
  float detail = 1.-smoothstep(.003,.013,pixel);
  vec2 slope = vec2(0.);
  if(under==1) {
    c*=.933+.067*cos(pad.x*116.);
    slope.x=.055*sin(pad.x*116.);
  }
  if(under==2)c*=1.-.14*ink(fract(pad.y*2.)-.5,.011,.008+pixel);
  if(under==3)c*=.968+.065*flake;
  if(under==4)c*=1.-.14*ink(fract(pad.x*4.)-.5,.012,.009+pixel);
  if(tag==50) {
    float pore=smoothstep(.65,.84,.57*grain+.43*flake);
    c*=.79+.22*flake+.18*grain-.31*pore;
  }
  if(tag==51 || tag==54 || tag==52){
    float gauge=tag==51?4.5:(tag==54?9.:15.);
    vec2 diamond=vec2(pad.x+pad.y,pad.x-pad.y)*gauge;
    vec2 seam=fract(diamond)-.5;
    float d=min(abs(seam.x),abs(seam.y));
    float aa=min(.135,.004+pixel*gauge*.53);
    float groove=ink(d,.026,aa);
    float threadMark=ink(d,.007,aa)*step(.43,fract(pad.y*182.))*detail;
    float tufts=ink(length(seam),.044,aa+.006);
    float relief=tag==51?.91:(tag==54?.49:.38);
    c*=.92+.15*grain-relief*(.34*groove+.22*tufts+.21*ink(d,.056,aa+.046)-.17*threadMark);
    vec2 bevel=sin(6.283*seam);
    slope+=relief*.15*vec2(bevel.x+bevel.y,bevel.x-bevel.y);
    if(tag==54)c*=.84+.14*flake+.18*noise(pad*vec2(248.,39.));
    if(tag==52){
      float fold=pad.y*149.+noise(pad*vec2(13.,9.))*4.;
      c*=.88+.22*flake+.16*sin(fold)*detail;
      slope+=vec2(.24*(stain-.5)+.16*(flake-.5),.14*cos(fold)*detail+.23*(grain-.5));
    }
  }
  if(tag==53 || tag==57){
    vec2 cell=pad*(tag==53?vec2(27.,30.):vec2(9.,11.));
    cell.x+=.5*mod(floor(cell.y),2.);
    vec2 pit=fract(cell)-.5;
    float d=tag==53?length(pit):max(abs(pit.x),dot(abs(pit),vec2(.5,.866)));
    float r=tag==53?.256:.121;
    float aa=min(.16,.018+pixel*(tag==53?13.:5.));
    float lip=ink(d-r,.025,aa);
    float dent=ink(d,r,aa);
    c*=.91+.18*grain-.41*dent+lip*(.05-pit.y*.87);
    slope-=pit*dent*.73;
    if(tag==57)c*=.75+.23*flake+.22*stain-.16*smoothstep(.71,.94,grain);
  }
  if(tag==55) {
    float joint=fract(pad.y*9.)-.5;
    c*=.89+.22*grain-.42*ink(joint,.036,.014+pixel*4.)+.26*ink(joint-.047,.012,.01+pixel*4.);
    slope.y=.09*sin(joint*6.283);
  }
  if(tag==56) {
    float herring=fract(pad.y*19.+abs(fract(pad.x*11.)-.5)*.72)-.5;
    c*=.7+.2*grain+.16*flake+.11*noise(pad*vec2(9.,61.))+.19*ink(herring,.065,.026+pixel*10.);
  }
  if(tag==58){
    vec2 cells=pad*vec2(35.,39.);
    cells.x+=.5*mod(floor(cells.y),2.);
    vec2 q=fract(cells)-.5;
    float radius=length(q);
    float aa=clamp(15.*pixel,.016,.17);
    float bubble=ink(radius,.385,aa);
    float rim=ink(radius-.38,.055,aa);
    float glint=ink(length(q-vec2(-.13,.18)),.112,aa);
    c*=.83+.22*bubble-.38*rim+.39*glint+.15*(grain-.5);
    slope+=q*bubble*(.37+.73*detail);
  }
  if(tag==59){
    vec2 panelEdge=abs(fract(pad*vec2(3.,4.))-.5);
    float edge=.5-max(panelEdge.x,panelEdge.y);
    float chamfer=ink(edge,.019,.012+pixel*2.);
    float cap=ink(edge-.028,.006,.005+pixel*2.);
    c*=.9+.13*grain+.09*flake-.45*chamfer+.25*cap;
    slope-=chamfer*vec2(.16,.09);
  }
  if(tag==60){
    float band=abs(fract(pad.y*2.3)-.5);
    float selvedge=ink(band-.013,.013,.004+pixel);
    float border=ink(band-.041,.006,.002+pixel);
    vec2 nap=pad*vec2(144.,241.);
    nap.x+=sin(nap.y*.52+stain*7.);
    float yarn=noise(nap);
    c*=.77+.29*grain+.18*flake+(yarn-.5)*.38*detail;
    c=mix(c,vec3(.91,.755,.57)*(.82+.25*yarn),.85*selvedge+.62*border);
  }
  if(tag==61){
    vec2 chip=pad*vec2(89.,119.);
    chip+=vec2(stain,flake)*.92;
    float grit=hash(floor(chip));
    float fleck=hash(floor(chip*.35));
    c*=.66+grain*.19+noise(chip*.49)*.21+fleck*.33+(grit-.5)*.71*detail;
    c*=1.-.4*step(.87,grit)*detail;
    slope+=.098*vec2(grit-.5,fleck-.5)*detail;
  }
  if(water>.02 && pad.y<.51) {
    float run=noise(wallPos*29.+pad.y*3.);
    float film=.107+water*(.024+.17*run+.067*stain+.054*flake)-pad.y;
    float soaked=smoothstep(-.023,.018,film)*smoothstep(.02,.46,water);
    float bead=smoothstep(.74,.89,.53*grain+.47*run);
    c=mix(c,c*vec3(.44,.53,.57)+bead*vec3(.31,.44,.53),soaked);
    c*=1.-.16*ink(film,.004,.004)*water;
  }
  n=normalize(n+vec3(n.z,0.,-n.x)*slope.x+vec3(0.,slope.y,0.));
  return c;
}
`
