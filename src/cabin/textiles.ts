import type { Point, Quad, Section, Corner } from './shapes'
const { sin, cos, PI, abs, exp, sqrt, pow } = Math
const diff = (a: Point, b: Point) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]] as const
const normal = (a: Point, b: Point) => {
  const n = a.map((_, i) => a[(i + 1) % 3] * b[(i + 2) % 3] - a[(i + 2) % 3] * b[(i + 1) % 3])
  const len = Math.hypot(...n) || 1
  return [n[0] / len, n[1] / len, n[2] / len] as const
}
function form(pillow: boolean, x: number, z: number, sign: number): Point {
  const h = sqrt(Math.max(0, 1 - x ** (pillow ? 6 : 18))) * sqrt(Math.max(0, 1 - z ** (pillow ? 6 : 12)))
  const u = x + 0.012 * sin(5 * z + 0.7) + 0.006 * sin(12 * z + 4 * x)
  const v = z + 0.023 * cos(6 * x + 3 * z) + 0.006 * sin(21 * x)
  if (pillow) {
    const trough = 0.19 * exp(-8 * x * x - 10 * z * z)
    const pleats =
      sin(23 * u + sin(3 * v) * 2) * pow(abs(z), 4) * 0.065 + sin(27 * v - 3 * u) * pow(abs(x), 3) * 0.048
    return [
      u * (1 - 0.045 * z ** 8),
      sign * (h * (1 - trough + pleats)) + 0.038 * cos(7 * u + 3 * v),
      v * (1 - 0.047 * x ** 6),
    ]
  }
  const wave =
    0.13 * sin(14 * x - 6 * z) +
    0.057 * sin(33 * x + 11 * z + 0.37 * cos(z * 13)) +
    0.12 * cos(12 * z - 5 * x) +
    0.08 * sin(17 * x + 3 * z)
  const stitch =
    pow(abs(cos(x * PI * 4 + 0.15 * sin(z * 3))), 17) * 0.21 + pow(abs(sin(z * PI * 2.5 + x * 0.24)), 16) * 0.19
  const crease = exp(-300 * (x + 0.21 + 0.34 * z + 0.036 * cos(z * 8)) ** 2) * 0.26
  const hem = exp(-410 * (x + 0.88 + 0.018 * z) ** 2)
  const drape = pow(abs(z), 7) * 1.55 + 0.54 * pow(Math.max(0, x), 16)
  const top = 1 + wave - stitch - crease + 0.74 * hem
  return [
    u * (1 - 0.014 * z ** 8),
    h * (sign > 0 ? top : -0.71) - drape + 0.12 * sin(11 * x) * abs(z) ** 4,
    v * (1 - 0.012 * x ** 6),
  ]
}
export function blankets(section: Section, quad: Quad, coarse = false) {
  for (const pillow of [true, false])
    section(pillow ? 'pillow' : 'cover', () => {
      const w = pillow ? (coarse ? 12 : 42) : coarse ? 30 : 110,
        d = pillow ? (coarse ? 12 : 46) : coarse ? 18 : 66
      const point = (i: number, j: number, k: number) =>
        form(pillow, sin(PI * (i / w - 0.5)), sin(PI * (j / d - 0.5)), k)
      for (const sign of [1, -1]) {
        const grid = Array.from({ length: w + 1 }, (_, i) =>
          Array.from({ length: d + 1 }, (_, j): Corner => {
            const l = point(Math.max(0, i - 1), j, sign),
              r = point(Math.min(w, i + 1), j, sign)
            const u = point(i, Math.max(0, j - 1), sign),
              v = point(i, Math.min(d, j + 1), sign)
            const n = normal(diff(v, u), diff(r, l))
            return [point(i, j, sign), [sign * n[0], sign * n[1], sign * n[2]]]
          })
        )
        for (let i = 0; i < w; i++)
          for (let j = 0; j < d; j++) quad(grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1])
      }
    })
}
export const fabricShader = `
 if(tag==31||tag==32){
  let x=uv.x+.014*sin(uv.z*4.+uv.x*2.);
  let y=uv.z+.02*sin(uv.x*9.1);
  let fuzz=.91+.15*grain+.2*(stain-.5)+.15*(high-.5);
  c*=fuzz;
  if(tag==31){
   let q=abs(fract(vec2f(x*4.,y*2.5+.5))-.5);
   let stitch=1.-smoothstep(.0,.028,.5-max(q.x,q.y));
   let seam=(1.-smoothstep(.0,.016,.5-max(q.x,q.y)))*step(.59,fract((x+y)*92.));
   let binding=1.-smoothstep(-.025,.005,x+.805);
   let edge=1.-smoothstep(.018,.031,1.-max(abs(x),abs(y)));
   let check=abs(fract(vec2f(x*2.,y*1.0)+.52)-.5);
   let band=1.-smoothstep(.05,.062,min(check.x,check.y));
   c=mix(c,vec3f(.31,.23,.213)*fuzz,band*.64);
   c+=vec3f(.127,.098,.076)*(1.-smoothstep(.003,.012,min(abs(check.x-.086),abs(check.y-.086))));
   c*=1.-.24*stitch;
   c=mix(c,vec3f(.64,.434,.27)*fuzz,binding);
   c=mix(c,vec3f(.249,.205,.162),edge*.88);
   c+=vec3f(.17,.138,.104)*seam;
  }else{
   c*=.82+.15*smoothstep(.004,.023,abs(abs(x)-.81));
   c+=.09*step(.978,fract((x-.1*y)*39.));
   c+=.075*step(.99,fract(y*48.));
  }
 }
`
