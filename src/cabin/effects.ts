import type { Point, Quad, Section, Corner } from './shapes'
import type { Primitives } from './body'
import type { Water } from './routine'
type Drinkware = Water & { fill?: number; open?: boolean }
export function enamel(section: Section, quad: Quad) {
  section('enamel', () => {
    const profile = [
      [0, -0.98, 0, -1],
      [0.74, -0.98, 0, -1],
      [0.82, -0.95, 0.65, -0.7],
      [0.88, -0.81, 1, -0.12],
      [0.99, 0.9, 1, -0.04],
      [1, 0.98, 0.6, 0.8],
      [0.971, 1, 0, 1],
      [0.944, 0.941, -1, 0.08],
      [0.827, -0.76, -1, 0.09],
      [0.753, -0.88, -0.43, 1],
      [0, -0.88, 0, 1],
    ]
    const point = (i: number, j: number): Corner => {
      const a = (i * Math.PI) / 24,
        [r, y, xN, yN] = profile[j]
      return [
        [r * Math.cos(a), y, r * Math.sin(a)],
        [xN * Math.cos(a), yN, xN * Math.sin(a)],
      ]
    }
    for (let j = 0; j < profile.length - 1; j++)
      for (let i = 0; i < 48; i++) quad(point(i, j), point(i + 1, j), point(i + 1, j + 1), point(i, j + 1))
  })
}
export function possessions({
  box,
  tube,
  ball,
  rod,
  part,
  rotY,
  rotZ,
}: Pick<Primitives, 'box' | 'tube' | 'ball' | 'rod' | 'part' | 'rotY' | 'rotZ'>) {
  const iron = '4c524d',
    silver = 'b7b6ab',
    ink = '252c31',
    khaki = 'c6b591'
  function loop(r: number, y: number, size: number, c: string, t: number) {
    const at = (i: number): Point => [r * Math.cos((i * Math.PI) / 22), y, r * Math.sin((i * Math.PI) / 22)]
    for (let i = 0; i < 44; i++) rod(at(i), at(i + 1), size, c, t)
  }
  function cup(water: Drinkware) {
    part('enamel', 0, 0.047, 0, 0.124, 0.093, 0.124, 'd2c7ad', 34)
    loop(0.061, 0.092, 0.0027, '213d57', 6)
    loop(0.058, 0.068, 0.0017, '3c535b', 6)
    loop(0.049, 0.006, 0.0023, '413b31', 6)
    const pt = (i: number): Point => [
      0.053 + 0.034 * Math.sin((Math.PI * i) / 15),
      0.051 + 0.026 * Math.cos((Math.PI * i) / 15),
      0,
    ]
    for (let i = 0; i < 15; i++) rod(pt(i), pt(i + 1), 0.0059, 'c0b59c', 34)
    for (const i of [0, 15]) ball(...pt(i), 0.022, 0.014, 0.015, iron, 6)
    if (water.serving && water.fill !== 0) {
      const full = water.serving === 250
      const y = 0.012 + (full ? 0.062 : 0.029) * (water.fill ?? 1)
      tube(0, y, 0, 0.05 + y * 0.08, 0.003, water.tea < 0.5 ? 'a6c8da' : '7e562e', 35)
      loop(0.049 + y * 0.08, y + 0.001, 0.0009, 'd7bd82', 6)
    }
  }
  function flask(w: Drinkware) {
    tube(0, 0.113, 0, 0.053, 0.213, '588084', 34)
    tube(0, 0.009, 0, 0.054, 0.017, ink, 6)
    tube(0, 0.02, 0, 0.0535, 0.007, iron, 6)
    tube(0, 0.212, 0, 0.054, 0.016, '2d4042', 6)
    if (!w.open) {
      tube(0, 0.244, 0, 0.051, 0.055, 'bbb098', 34)
      tube(0, 0.273, 0, 0.048, 0.006, silver, 6)
      tube(0, 0.276, 0, 0.04, 0.002, khaki, 6)
      loop(0.053, 0.198, 0.0016, silver, 6)
      loop(0.051, 0.226, 0.0015, iron, 6)
      for (let i = 0; i < 32; i++) {
        const a = (i * Math.PI) / 16
        box(0.051 * Math.cos(a), 0.239, 0.051 * Math.sin(a), 0.002, 0.017, 0.003, '908776', 6, 0.0005, rotY(-a))
      }
    } else {
      tube(0, 0.224, 0, 0.032, 0.024, silver, 6)
      tube(0, 0.236, 0, 0.027, 0.003, ink, 6)
    }
    box(0, 0.137, -0.052, 0.039, 0.051, 0.003, khaki, 21, 0.001)
    for (let i = 0; i < 4; i++)
      box(-0.003, 0.145 - i * 0.007, -0.054, i % 2 ? 0.015 : 0.025, i ? 0.0015 : 0.006, 0.001, iron, 6)
    for (let i = 0; i < 3; i++) rod([0.049, 0.194, -0.012], [0.054, 0.176 + i * 0.008, 0.012], 0.002, '6b6954', 6)
    rod([0.052, 0.19, 0], [0.066, 0.103, 0.014], 0.005, ink, 21)
    rod([0.052, 0.182, 0], [0.067, 0.105, 0.014], 0.004, ink, 21)
  }
  function boots(water: Drinkware) {
    const wet = water.wet / 100,
      snow = water.melt / 100,
      mud = '453326'
    for (const sign of [-1, 1]) {
      const z = sign * 0.076
      const off = sign * 0.014
      const leather = wet > 0.37 ? '4f3729' : '775037'
      const edge = 'ad8758'
      for (let j = -4; j <= 4; j++)
        box(0.028 * j + off, 0.009, z, 0.016, 0.016, 0.099, ink, 6, 0.003, rotY(sign * 0.04))
      box(off, 0.026, z, 0.271, 0.031, 0.123, '1d2225', 6, 0.014)
      box(off, 0.041, z, 0.268, 0.01, 0.12, '876849', 6, 0.005)
      ball(0.044 + off, 0.073, z, 0.192, 0.079, 0.119, leather, 21)
      box(-0.041 + off, 0.077, z, 0.159, 0.074, 0.115, leather, 21, 0.033)
      box(-0.066 + off, 0.133, z, 0.113, 0.145, 0.112, mud, 21, 0.032, rotZ(-0.068))
      tube(-0.064 + off, 0.203, z, 0.059, 0.034, '72553d', 21)
      tube(-0.064 + off, 0.221, z, 0.048, 0.006, '211e1b', 21)
      loopAt(-0.064 + off, 0.222, z)
      box(-0.017 + off, 0.146, z, 0.027, 0.1, 0.06, ink, 21, 0.007, rotZ(-0.3))
      for (let j = 0; j < 6; j++) {
        const p = (i: number): Point => [off + 0.047 - (0.068 * i) / 5, 0.098 + (0.081 * i) / 5, z]
        const [x, y] = p(j)
        for (const k of [-1, 1]) {
          ball(x, y, z + k * 0.035, 0.012, 0.012, 0.012, '826b48', 6)
          if (j < 5) rod([x, y, z + k * 0.035], [p(j + 1)[0], p(j + 1)[1], z - k * 0.035], 0.0028, edge, 21)
        }
      }
      for (let j = 0; j < 11 * snow; j++)
        ball(
          -0.109 + j * 0.021 + off,
          0.039 + Math.cos(j * 7) * 0.014,
          z + sign * 0.058,
          0.026,
          0.015 + 0.018 * snow,
          0.011,
          'b5b5ac',
          21
        )
      if (wet > 0.08) ball(off, 0.001, z, 0.302 * wet, 0.004, 0.17, '30291f', 35)
    }
    function loopAt(x: number, y: number, z: number) {
      const p = (i: number): Point => [
        x + 0.054 * Math.cos((i * Math.PI) / 9),
        y,
        z + 0.054 * Math.sin((i * Math.PI) / 9),
      ]
      for (let i = 0; i < 18; i++) rod(p(i), p(i + 1), 0.006, '998166', 21)
    }
  }
  return (type: string, w: Drinkware) => (type === 'boots' ? boots(w) : type === 'mug' ? cup(w) : flask(w))
}
export const vaporShader = `
fn steam(ray:vec3f,depth:f32)->f32{
 let v=f.cup.xyz-f.eye.xyz;
 let d=dot(v,ray)/dot(ray,ray);
 if(d<.04||depth<d-.03){return 0.;}
 let up=vec3f(0.,1.,0.);
 let along=normalize(ray);
 let side=cross(along,up);
 let r=max(.08,length(side));
 let y=dot(ray*d-v,normalize(cross(side,along)))/r;
 if(y<0.||y>.32){return 0.;}
 let x=dot(ray*d-v,side)/r;
 if(abs(x)>.2){return 0.;}
 let t=f.motion.x;
 let drift=sin(y*20.-t*2.2)*(.0025+y*.052)-.29*y*y;
 let p=vec2f(x-drift,y-.076*t);
 let wisps=noise(p*vec2f(55.,14.)+1.32*noise(p*vec2f(23.,16.)));
 let plume=1.-smoothstep(.0,.035+.19*y,abs(p.x));
 return f.cup.w*plume*smoothstep(.0,.022,y)*(1.-smoothstep(.06,.28,y))*(.022+.35*smoothstep(.26,.83,wisps))*min(1.,r*2.);
}
`
