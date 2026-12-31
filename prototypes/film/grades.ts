export const looks = [
  ['01', '海峡', '敦刻尔克', 'Channel'],
  ['02', '雪线', '荒野猎人', 'Snowline'],
  ['03', '钠灯', '银翼杀手 2049', 'Sodium'],
  ['04', '暗红', '新蝙蝠侠', 'Nocturne'],
  ['05', '麦尘', '星际穿越', 'Dust'],
  ['06', '荧绿', '黑客帝国', 'Phosphor'],
  ['07', '夜驶', '亡命驾驶', 'Freeway'],
  ['08', '锈蓝', '疯狂的麦克斯：狂暴之路', 'Oxide'],
  ['09', '银盐', '奥本海默', 'Silver'],
] as const
export const n = 33
const saturate = (x: number) => Math.max(0, Math.min(x, 1))
const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4))
const srgb = (x: number) => (x < 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055)
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const ramp = (a: number, b: number, t: number) => {
  const x = saturate((t - a) / (b - a))
  return x * x * (3 - 2 * x)
}
const curve = (x: number, p: readonly number[]) => {
  const scaled = saturate(x) * (p.length - 1),
    i = Math.min(p.length - 2, Math.floor(scaled)),
    t = scaled - i
  const a = p[i],
    b = p[i + 1],
    u = i === 0 ? b - a : (b - p[i - 1]) / 2,
    v = i + 2 === p.length ? b - a : (p[i + 2] - a) / 2
  return mix(a, b, t * t * (3 - 2 * t)) + t * (1 - t) * ((1 - t) * u - t * v)
}
const scales = [
  [0.05, 0.142, 0.267, 0.394, 0.532, 0.646, 0.751, 0.858, 0.964],
  [0.027, 0.121, 0.239, 0.377, 0.536, 0.676, 0.805, 0.908, 0.987],
  [0.066, 0.134, 0.218, 0.341, 0.501, 0.681, 0.798, 0.88, 0.954],
  [0.04, 0.098, 0.188, 0.293, 0.443, 0.634, 0.797, 0.917, 0.992],
  [0.115, 0.191, 0.288, 0.41, 0.548, 0.689, 0.813, 0.912, 0.963],
  [0.037, 0.11, 0.231, 0.352, 0.485, 0.631, 0.739, 0.861, 0.972],
  [0.039, 0.128, 0.228, 0.344, 0.488, 0.655, 0.795, 0.904, 0.991],
  [0.05, 0.123, 0.234, 0.371, 0.533, 0.703, 0.832, 0.912, 0.973],
  [0.018, 0.114, 0.241, 0.357, 0.491, 0.66, 0.811, 0.93, 0.991],
]
function grade(r: number, g: number, b: number, k: number) {
  r = lin(r)
  g = lin(g)
  b = lin(b)
  const x = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const y = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const z = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  const light = 0.2104542553 * x + 0.793617785 * y - 0.0040720468 * z
  const a = 1.9779984951 * x - 2.428592205 * y + 0.4505937099 * z
  const c = 0.0259040371 * x + 0.7827717662 * y - 0.808675766 * z
  const cold = ramp(0.005, 0.109, -c)
  const fire = ramp(0.002, 0.086, c + 0.23 * a)
  const middle = ramp(0.05, 0.4, light) * (1 - ramp(0.65, 1, light))
  const dark = ramp(0, 0.17, light) * (1 - ramp(0.24, 0.69, light))
  const high = ramp(0.54, 0.93, light)
  const base = curve(light, scales[k])
  const neutral = 1 - ramp(0.02, 0.13, Math.hypot(a, c))
  const earth = ramp(0.005, 0.11, c) * ramp(-0.035, 0.045, a)
  const red = ramp(0.045, 0.18, a) * ramp(0.001, 0.071, c)
  const sky = ramp(0.004, 0.065, -c) * ramp(0.16, 0.6, light)
  const warmLight = ramp(0.024, 0.125, c) * ramp(0.45, 0.83, light)
  const pale = ramp(0.77, 1, light)
  let l = base,
    u: number,
    v: number
  if (k === 0) {
    const chroma = 0.475 + 0.266 * fire - 0.109 * cold
    l += 0.012 * sky + 0.022 * warmLight - 0.009 * earth + 0.006 * dark
    u = a * chroma - 0.009 * dark - 0.012 * sky - 0.01 * middle + 0.001 * high + 0.013 * earth
    v = c * chroma - 0.003 * dark + 0.003 * middle + 0.023 * high - 0.014 * pale + 0.012 * fire
  } else if (k === 1) {
    const chroma = 0.32 - 0.105 * cold + 0.335 * fire
    l += 0.019 * dark + 0.071 * sky + 0.014 * warmLight - 0.015 * earth - 0.03 * sky * high
    u =
      a * chroma + 0.001 * cold * middle - 0.006 * middle - 0.014 * dark - 0.002 * neutral * high + 0.012 * earth
    v =
      c * chroma -
      0.013 * middle -
      0.024 * dark -
      0.006 * high +
      0.011 * fire * middle +
      0.02 * warmLight +
      0.011 * pale
  } else if (k === 2) {
    const sodium = ramp(0.2, 0.76, light) * (0.54 + 0.46 * fire)
    l += warmLight * 0.018 + 0.009 * high + 0.025 * sky + 0.013 * dark
    u = 0.272 * a - 0.006 * dark - 0.019 * middle + 0.072 * sodium + 0.02 * fire * middle - 0.026 * pale
    v = 0.23 * c - 0.007 * dark + 0.011 * middle + 0.095 * sodium + 0.013 * fire - 0.044 * pale
  } else if (k === 3) {
    l += 0.038 * dark + 0.022 * warmLight + 0.022 * red - 0.012 * sky
    u =
      a * (0.33 + 0.41 * fire) +
      0.003 * dark -
      0.012 * middle -
      0.012 * high +
      0.024 * fire * middle +
      0.022 * warmLight +
      0.02 * red
    v =
      c * (0.31 + 0.26 * fire) -
      0.005 * dark +
      0.013 * middle +
      0.023 * warmLight +
      0.014 * fire +
      0.023 * high -
      0.016 * pale
  } else if (k === 4) {
    const dust = 0.4 + 0.25 * fire
    l += 0.019 * sky + 0.019 * warmLight - 0.009 * earth + 0.012 * middle
    u = a * dust + 0.004 * dark + 0.008 * middle + 0.012 * high - 0.01 * pale
    v = c * dust + 0.009 * dark + 0.039 * middle + 0.041 * high - 0.021 * pale
  } else if (k === 5) {
    const tint = (dark * 0.26 + middle * 0.52 + high * 0.63) * (1 - 0.52 * fire - 0.28 * warmLight)
    l += 0.01 * dark - 0.016 * red + 0.017 * warmLight
    u = (0.31 + 0.36 * fire) * a - 0.054 * tint - 0.006 * dark + 0.009 * earth + 0.014 * pale + 0.005 * warmLight
    v = (0.28 + 0.28 * fire) * c + 0.045 * tint - 0.007 * dark + 0.015 * fire - 0.018 * pale
  } else if (k === 6) {
    const tail = ramp(0.01, 0.1, a) * ramp(0.25, 0.72, light)
    const neon = 0.42 + 0.18 * cold + 0.37 * fire
    l += 0.039 * tail + 0.02 * sky + 0.026 * warmLight - 0.014 * dark
    u = a * neon + 0.001 * dark + 0.012 * middle + 0.009 * high + 0.028 * tail + 0.02 * sky - 0.01 * pale
    v = c * neon - 0.018 * dark - 0.019 * middle - 0.006 * high - 0.031 * tail + 0.01 * pale + 0.027 * warmLight
  } else if (k === 7) {
    const oxide = 0.81 + 0.29 * fire
    l += 0.024 * warmLight + 0.028 * sky - 0.006 * dark + 0.013 * red
    u = a * oxide - 0.019 * dark - 0.026 * cold - 0.025 * middle + 0.053 * earth + 0.015 * high - 0.016 * pale
    v = c * (oxide - 0.37 * cold) - 0.017 * dark - 0.014 * middle + 0.068 * high + 0.028 * earth - 0.061 * pale
  } else {
    l += 0.022 * dark + 0.044 * warmLight + 0.017 * earth - 0.027 * sky + 0.011 * neutral * middle
    u = 0
    v = 0
  }
  for (let i = 0; ; i++) {
    const p = (l + 0.3963377774 * u + 0.2158037573 * v) ** 3
    const q = (l - 0.1055613458 * u - 0.0638541728 * v) ** 3
    const t = (l - 0.0894841775 * u - 1.291485548 * v) ** 3
    const result = [
      4.0767416621 * p - 3.3077115913 * q + 0.2309699292 * t,
      -1.2684380046 * p + 2.6097574011 * q - 0.3413193965 * t,
      -0.0041960863 * p - 0.7034186147 * q + 1.707614701 * t,
    ]
    if (i === 13 || (Math.min(...result) >= 0 && Math.max(...result) <= 1))
      return result.map((x) => saturate(srgb(x)))
    u *= 0.86
    v *= 0.86
  }
}
let data: Float32Array | undefined
export function tables() {
  if (!data) {
    data = new Float32Array(n * n * n * 4 * looks.length)
    let offset = 0
    for (let k = 0; k < looks.length; k++)
      for (let b = 0; b < n; b++)
        for (let g = 0; g < n; g++)
          for (let r = 0; r < n; r++) {
            const triplet = grade(r / (n - 1), g / (n - 1), b / (n - 1), k)
            for (const v of triplet) data[offset++] = v
            data[offset++] = 1
          }
  }
  return data
}
export function cube(k: number, amount = 1) {
  const N = n ** 3,
    offset = N * 4 * k,
    t = tables()
  const lines = [
    'TITLE "BRRnB ' + looks[k][3] + ' sRGB ' + Math.round(amount * 100) + '%"',
    'LUT_3D_SIZE ' + n,
    'DOMAIN_MIN 0.0 0.0 0.0',
    'DOMAIN_MAX 1.0 1.0 1.0',
  ]
  for (let i = 0; i < N; i++) {
    const rgb = []
    for (let j = 0; j < 3; j++)
      rgb.push(mix((Math.floor(i / n ** j) % n) / (n - 1), t[offset + 4 * i + j], amount).toFixed(7))
    lines.push(rgb.join(' '))
  }
  return lines.join('\n') + '\n'
}
