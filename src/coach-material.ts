import { coachWall } from './coach-wall.ts'
import { coachFabric } from './coach-fabric.ts'
export const coachMaterial = `
${coachFabric}
float hash(vec2 p) {
  vec3 v = fract(p.xyx * vec3(.1031, .1030, .0973));
  v += dot(v, v.yzx + 33.33);
  return fract((v.x + v.y) * v.z);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 q = fract(p);
  vec2 t = q * q * (3. - 2. * q);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), t.x),
             mix(hash(i + vec2(0., 1.)), hash(i + 1.), t.x), t.y);
}

${coachWall}
vec3 road(vec3 dir) {
  vec2 u = vec2(.209 + .218 * dir.z, .328 - .674 * dir.y);
  return textureLod(landscape, clamp(u, vec2(.006), vec2(.519, .95)), 0.).xyz;
}

vec4 shade(vec3 p, vec3 n, vec3 tex, vec3 coord, vec4 paint, vec3 origin) {
  n = normalize(n);
  vec3 eye = normalize(eyePos.xyz - p);
  vec3 viewRay = -eye;
  vec3 uv = coord;
  int tag = int(paint.w);
  vec3 c = paint.xyz;
  float leftDoor = opts.x;
  float rightDoor = opts.y;
  float hatch = opts.z;
  float opening = .5 * (leftDoor + rightDoor);

  bool side = abs(n.z) > .71;
  bool isFlat = abs(n.y) > .78;
  bool floorPlate = tag == 2;
  bool sheet = tag == 1;
  bool glass = tag == 11;
  vec2 area = isFlat
    ? p.xz + floor(p.y - .02) * vec2(-3.25, .829)
    : side ? p.xy + floor(p.z * .5) * vec2(12.219, 8.)
           : p.zy + vec2(floor(p.x * .5) * 2.23);
  vec2 local = area + vec2(.274, .814) * dot(origin, vec3(.635, 1.292, .654));
  float grain = hash(floor((area + dot(p, n) * vec2(.51, .239)) * 607.));
  float flake = noise(area * 83.);
  float stain = noise(area * 7.6);
  float rust = noise(area * 31. + (flake - .5) * 1.2);
  float fine = noise(area * 247.);
  float m = stain * .40 + rust * .27 + flake * .20 + fine * .13;
  float streaks = noise(area * vec2(88., 3.6) + .14 * flake);
  float edge = max(max(abs(uv.x), abs(uv.y)), abs(uv.z));
  float edges = dot(abs(uv), vec3(1.)) - edge - min(abs(uv.x), min(abs(uv.y), abs(uv.z)));
  float nearBase = 1. - smoothstep(.04, .39, p.y);
  float age = sheet || tag == 8 ? .07 * nearBase : 0.;
  float scratch = noise(vec2(area.x * 4., (area.y - .012 * area.x) * 354.));
  float chip = smoothstep(.735, .791, m + .07 * streaks + age + (edges > .95 ? .084 : .0));
  float wear = clamp(.81 + .25 * stain + .19 * flake + .1 * (streaks - .5)
                     + .1 * (fine - .6) + .078 * (grain - .51), .63, 1.24);
  c *= wear;
  if (tag == 1 || tag == 4 || tag == 8 || tag == 6) {
    float drips = noise(area * vec2(47., 1.18));
    c *= 1. - .145 * smoothstep(.46, .78, .61 * drips + .39 * streaks);
    c = mix(c, vec3(.22, .177, .165) + .108 * fine, .31 * smoothstep(.651, .724, m + age));
    c = mix(c, mix(vec3(.164, .105, .092), vec3(.537, .307, .155), rust), chip * (dims.z > .5 ? .25 : 1.));
    c *= 1. - .18 * smoothstep(.77, .98, scratch) * smoothstep(.31, .72, stain);
    c += .12 * smoothstep(.91, .97, scratch) * smoothstep(.4, .69, flake);
  }

  float spec = 0.;
  if (floorPlate) {
    vec2 u = vec2((p.z + p.x) * 21., (p.x - p.z) * 21.);
    vec2 grid = fract(u) - .5;
    vec2 g = (int(floor(u.x) + floor(u.y)) & 1) == 0 ? grid.yx : grid;
    float ridge = abs(g.x) * 3.1 + abs(g.y);
    float pressed = 1. - smoothstep(.29, .415, ridge);
    float sheen = pressed * (.13 - g.x * 4. - g.y * .46);
    float scraped = noise(vec2(p.x * 1.6, p.z * 132. + sin(p.x * 1.7) * .35));
    float track = (1. - smoothstep(.042, .112, abs(abs(p.z) - .355))) * (.52 + .48 * scraped);
    c *= .81 + .19 * scraped + .43 * (flake - .5) + .38 * (stain - .45);
    c += vec3(.17, .175, .175) * track;
    c = mix(c, vec3(.164, .118, .083), smoothstep(.726, .821, m + .12 * (1. - streaks)));
    c += vec3(sheen * (1. - .64 * track));
    spec = .75 + .56 * pressed + .94 * track;
  }
  if (tag == 3) {
    c *= .795 + .192 * grain + .13 * stain + .09 * sin(area.x * 483.);
  }

  if(tag>=100){
    bool quilt=tag<200;
    int idx=quilt?tag-100:tag-200;
    vec2 clothUV=quilt?uv.xz*vec2(.62,.35):(abs(uv.y)>.953?tex.xz:(abs(uv.x)>.953?tex.zy:tex.xy));
    if(!quilt)n=mattressNormal(n,p,clothUV,idx);
    c=jacquard(c,uv.xz,clothUV,idx,quilt,grain,flake,1.-abs(dot(eye,n)));
  }
  bool foil=false;
  if(tag>=50 && tag<100){
    vec2 pad=vec2(tex.x,p.y);
    int under=wallLayers(tag);
    foil=tag==52 || tag==58;
    c=wallFinish(c,n,tag,under,pad,p.xz,fract(paint.w)*2.,grain,flake,stain);
    if(foil)spec=.89+.47*flake;
  }
  if (tag == 31 || tag == 32) {
    float x = uv.x + .014 * sin(uv.z * 4. + uv.x * 2.);
    float y = uv.z + .02 * sin(uv.x * 9.1);
    float fuzz = .91 + .15 * grain + .2 * (stain - .5) + .15 * (fine - .5);
    c *= fuzz;
    if (tag == 31) {
      vec2 q = abs(fract(vec2(x * 4., y * 2.5 + .5)) - .5);
      float stitch = 1. - smoothstep(.0, .028, .5 - max(q.x, q.y));
      float seam = (1. - smoothstep(.0, .016, .5 - max(q.x, q.y))) * step(.59, fract((x + y) * 92.));
      float bindingBand = 1. - smoothstep(-.025, .005, x + .805);
      float hem = 1. - smoothstep(.018, .031, 1. - max(abs(x), abs(y)));
      vec2 check = abs(fract(vec2(x * 2., y * 1.0) + .52) - .5);
      float band = 1. - smoothstep(.05, .062, min(check.x, check.y));
      c = mix(c, vec3(.31, .23, .213) * fuzz, band * .64);
      c += vec3(.127, .098, .076) * (1. - smoothstep(.003, .012, min(abs(check.x - .086), abs(check.y - .086))));
      c *= 1. - .24 * stitch;
      c = mix(c, vec3(.64, .434, .27) * fuzz, bindingBand);
      c = mix(c, vec3(.249, .205, .162), hem * .88);
      c += vec3(.17, .138, .104) * seam;
    } else {
      c *= .82 + .15 * smoothstep(.004, .023, abs(abs(x) - .81));
      c += .09 * step(.978, fract((x - .1 * y) * 39.));
      c += .075 * step(.99, fract(y * 48.));
    }
  }
  if (tag == 20) {
    vec2 uvq = area * 6.8;
    vec2 grid = abs(fract(vec2(uvq.x + uvq.y, uvq.x - uvq.y)) - .5);
    float seam = smoothstep(.443, .49, max(grid.x, grid.y));
    c *= .55 + .36 * flake + .31 * grain + .36 * stain - .28 * seam;
    c += vec3(.135, .145, .158) * smoothstep(.66, 1., rust);
  }
  if (tag == 21 || tag == 22) {
    c *= .8 + .34 * grain + .33 * (m - .5) + .1 * sin(area.x * 800.) * sin(area.y * 770.);
    if (tag == 22) {
      vec2 band = abs(fract(area * 4.4) - .5);
      c = mix(c, c * vec3(.43, .52, .53), .8 * (1. - smoothstep(.056, .065, min(band.x, band.y))));
      c += vec3(.17, .15, .12) * (1. - smoothstep(.005, .014, min(abs(band.x - .095), abs(band.y - .095))));
    }
  }
  if (tag == 36) {
    float radius = length(uv.xz);
    float reveal = 1. - smoothstep(.84, 1., radius);
    float drift = motion.x * 29. + 1.8 * radius;
    float blades = cos(6. * (atan(uv.z, uv.x) - drift));
    float blur = motion.y >= 10. ? .024 : .15;
    float sweep = clamp(.36 / max(.18, radius) + blades * blur, 0., 1.);
    c = mix(vec3(.026, .03, .036), c * .93, reveal * sweep);
  }
  if (tag == 24) {
    c *= .67 + .32 * noise(area * vec2(3.4, 205.)) + .19 * grain + .14 * stain;
  }

  bool inside = tag >= 20 || tag == 1 || tag == 2 || tag == 6 || tag == 7 || tag == 12;
  bool cab = tag == 3 || tag == 15;
  bool frame = tag == 6;
  float lengthIn = max(0., 1.31 - p.x);
  vec3 center = vec3(1.35, 1.25, 0.);
  vec3 dir = normalize(center - p);
  float rim = 1. - abs(dot(n, eye));
  float toward = max(0., dot(dir, n));
  float lightR = mix(leftDoor, rightDoor, smoothstep(-.48, .48, p.z));
  float back = 1. - smoothstep(.08, .85, lengthIn);
  float door = mix(opening, lightR, .66 * back);
  float spill = hatch * (1. - smoothstep(.06, 1.7, p.x + 1.29)) * (1. - smoothstep(.12, .94, abs(p.z)));
  vec3 col = vec3(0.);

  if (inside) {
    float x = max(0., p.x + 1.245);
    float y = min(p.y, 1.784 - p.y);
    float z = .817 - abs(p.z);
    float sideAO = isFlat || abs(n.x) > .85 ? .56 + .44 * smoothstep(-.02, .126, z) : 1.;
    float floorAO = isFlat ? 1. : .57 + .43 * smoothstep(.0, .139, y);
    float forwardAO = isFlat || side ? .59 + .41 * smoothstep(.0, .158, x) : 1.;
    float ao = sideAO * floorAO * forwardAO;
    float w = door * (.265 + .82 / (.78 + lengthIn * lengthIn * .82));
    vec3 indirect = vec3(.075, .115, .186) + w * vec3(.304, .418, .661) + vec3(.38, .313, .245) * spill;
    vec3 blue = vec3(.61, .749, .98);
    vec3 sky = blue * w * (.16 + .41 * toward);
    vec3 bounce = vec3(.22, .323, .46) * max(0., -n.y) * w;
    float panel = sheet ? .87 + .13 * smoothstep(.0, .05, abs(dot(n, eye))) : 1.;
    col = c * (indirect + sky + bounce) * ao * panel;
    vec3 ray = reflect(viewRay, n);
    vec3 hit = p + ray * max(.0, (1.337 - p.x) / max(.001, ray.x));
    float rough = .032 + .163 * lengthIn;
    float mask = (1. - smoothstep(.68 - rough, .76 + rough, abs(hit.z))) * smoothstep(.0, .12, ray.x);
    float refl = mask * smoothstep(-.21, .61, hit.y) * (1. - smoothstep(1.51 - rough, 1.91 + rough, hit.y));
    float shine = (sheet || frame ? .244 : .099) + spec * .14;
    col += refl * door * blue * shine * (.32 + .47 * rim + .35 * fine + .23 * (stain - .5)) * ao;
    float stripe = pow(max(.0, 1. - abs(hit.z - .043) * 2.3), 3.) * mask * door;
    col += vec3(.115, .087, .093) * stripe * (.25 + .37 * fine) * smoothstep(.1, .52, ray.x);
    if (sheet) {
      float height = p.x < -1.291 && abs(p.z) < .8 ? -p.x - 1.3 : abs(p.z) - .8;
      col *= 1. - .23 * smoothstep(.002, .021, height);
      col += blue * door * .063 * rim * rim;
    }
    float strip = abs(p.z - p.x * .405 - .184);
    col += vec3(.127, .072, .033) * smoothstep(.1, .29, rightDoor) * (1. - smoothstep(.011, .15, strip))
      * max(.0, 1. - lengthIn * .64) * (.28 + .72 * fine);
    col *= 1. - .22 * (1. - smoothstep(.0, .032, y));
    if (floorPlate) {
      float glint = abs(p.z - .31 - .066 * sin(p.x * .85)) + .07 * (fine - .5) + .18 * (m - .46);
      col += vec3(.195, .123, .081) * door * (1. - smoothstep(.04, .249, glint)) * max(.0, .69 - lengthIn * .36);
    }
  } else if (cab) {
    col = c * (vec3(.163, .219, .301) + max(.0, n.y) * vec3(.22, .29, .52) + max(.0, -n.x) * vec3(.14, .19, .24));
  } else {
    float key = max(0., dot(n, normalize(vec3(-.27, .68, .733))));
    float moon = max(0., dot(n, normalize(vec3(.85, .54, -.56))));
    col = c * (vec3(.194, .267, .418) + vec3(.373, .485, .709) * key + vec3(.514, .412, .42) * moon);
    float shine = pow(max(0., dot(n, normalize(eye + normalize(vec3(-.323, .87, .57))))), 42.);
    col += vec3(.37, .5, .72) * (.081 * rim * rim + .33 * shine) * (tag == 4 || tag == 8 ? 1. : .28);
    if (tag == 5 || tag == 18) {
      col = c * (tag == 5 ? .56 : .94);
    }
    if (glass) {
      col = road(normalize(reflect(viewRay, n))) * .53 + vec3(.014, .038, .085) + .045 * grain;
      if (eyePos.x > -2.87 && eyePos.x < 1.31 && abs(eyePos.z) < .8) {
        col = road(viewRay) * .89 + .056 * fine;
      }
    }
  }

  if (inside) {
    vec3 warm = lampPos.xyz - p;
    vec3 hot = heaterPos.xyz - p;
    float fromDoor = 1.;
    float fromLamp = 1.;
    if (dims.z > .5 || opening > .001) {
      fromDoor = visibility(p, n, 0);
    }
    if (lampPos.w > .001) {
      fromLamp = visibility(p, n, 1);
    }
    float lamp = lampPos.w * (.21 + .79 * fromLamp) * (.29 + .83 * max(0., dot(n, normalize(warm))))
      / (.49 + dot(warm, warm) * 2.31);
    float stove = heaterPos.w * (.17 + .83 * max(0., dot(n, normalize(hot)))) / (.52 + dot(hot, hot) * 4.9);
    bool metal = sheet || frame || floorPlate || foil;
    float specLobe = pow(max(.0, dot(n, normalize(eye + normalize(warm)))), metal ? 32. : 9.);
    float viewRim = pow(1. - abs(dot(eye, n)), 3.);
    vec3 lampColor = vec3(1., .632, .313);
    vec3 stoveColor = vec3(1., .365, .092);
    col *= 1. - .59 * opening * (1. - fromDoor);
    vec3 tungsten = lamp * lampColor * 1.25 + stove * stoveColor * .94;
    col += c * tungsten * (.93 + .07 * fine);
    col += lamp * specLobe * lampColor * (metal ? .16 + .22 * fine : .035);
    col += c * viewRim * (.07 + .09 * opening) * vec3(.78, .86, 1.);
    if (floorPlate || sheet || foil) {
      vec3 l = reflect(-eye, n);
      float reflection = pow(max(0., dot(normalize(warm), l)), 8.) * (.046 + .1 * fine);
      col += reflection * lamp * lampColor * (foil ? 2.4 : 1.);
    }
    if (opts.w > 0. && (opening > .001 || hatch > .001 || dims.z > .5)) {
      col += c * vec3(.07, .115, .22) * max(max(door,spill),dims.z) * smoothstep(5.5, 8., opts.w) * (.48 + .52 * smoothstep(-1.2, 1.3, p.x));
      if (sheet || frame) {
        float drops = smoothstep(.66, .78, noise(area * vec2(164., 36.)) * .62 + .38 * noise(area * vec2(145., 5.6)));
        col += vec3(.15, .22, .31) * dims.w * (.15 + 1.22 * drops) * (.45 + grain);
      }
    }
    if (dims.z > .5) {
      vec3 keyLight = normalize(keyLightPos - p);
      float softbox = clamp(dot(n, keyLight), .0, 1.);
      vec3 light = vec3(.3, .356, .438) + fromDoor * (.16 + .63 * softbox) * vec3(.91, .98, 1.);
      float gloss = pow(max(0., dot(n, normalize(eye + keyLight))), 12.);
      vec3 cool = c * light + fromDoor * gloss * (metal ? .157 * fine : .037);
      col = mix(col, cool, .805) + c * tungsten * .295 + vec3(.07, .084, .1) * viewRim;
      if (sheet) {
        col *= .72 + .17 * max(.0, n.x) + .14 * softbox;
      }
      if (floorPlate) {
        col *= .84 + .09 * softbox;
      }
    }
  }

  if(tag>=100) {
    float sheen=thread[tag>=200?tag-200:tag-100].a;
    float glint=max(max(door,spill),dims.z)*pow(max(0.,dot(n,normalize(eye+normalize(keyLightPos-p)))),28.);
    col+=sheen*glint*vec3(.21,.21,.19);
  }
  if (tag == 31 || tag == 21 || tag>=100) {
    float damp = wet.w * (1. - smoothstep(.08, .43, length(p.xz - wet.xz) + .112 * (stain - .5) + .073 * (flake - .5)));
    col = mix(col, col * vec3(.49, .58, .64) + vec3(.015, .025, .032), damp);
  }
  if (tag == 34 || tag == 35) {
    float specular = pow(max(.0, dot(n, normalize(eye + normalize(lampPos.xyz - p)))), 52.);
    float strip = pow(1. - abs(dot(eye, n)), 2.);
    float lustre = tag == 35 ? .51 : .16;
    col += vec3(1., .77, .47) * specular * lampPos.w * lustre;
    col += vec3(.64, .78, .92) * strip * lustre * (.18 + opening * .69 + .28 * dims.z);
  }
  if (tag == 23) {
    col = c * vec3(2.1, 1.31, .975);
  }
  if (tag == 27) {
    col = c * .68;
  }
  if (tag == 28) {
    col = c * 1.08;
  }
  return vec4(max(col, vec3(.002)), tag == 23 ? 1. : 0.);
}
`
