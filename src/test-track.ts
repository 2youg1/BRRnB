import * as Schema from 'effect/Schema'
import type { Mutable } from 'effect/Types'
const gearSchema = Schema.Literals(['P', 'R', 'N', 'D'])
const footSchema = Schema.Literals(['b', 'c', 'g'])
const vehicle = Schema.Struct({
  gear: gearSchema,
  foot: footSchema,
  hit: Schema.Literals(['', 'wall', 'cone', 'snow']),
  x: Schema.Int,
  z: Schema.Int,
  speed: Schema.Int,
  heading: Schema.Int,
  wheel: Schema.Int,
  ticks: Schema.Int,
  spill: Schema.Int,
  faults: Schema.Int,
  blink: Schema.Int,
  bounce: Schema.Int,
})
export const isGear = Schema.is(gearSchema)
const isFoot = Schema.is(footSchema)
const isCar = Schema.is(vehicle)
export type TrackCar = Mutable<typeof vehicle.Type>
type Track = { car: TrackCar; road: number }
export function onTrack(t: { car?: TrackCar; road: number }): t is Track {
  return !!t.car
}
type Foot = TrackCar['foot']
type Course = ReturnType<typeof course>

const gate = 18500,
  hump = 31700,
  turn = 46700,
  bay = 68500
const lane = 1970,
  gap = 1210,
  edge = 4610
const step = 50
const limit = (n: number, min: number, max: number) => Math.max(min, Math.min(n, max))
const parked = (c: TrackCar) => Math.abs(c.z - bay) <= 1550 && Math.abs(c.x) <= 940 && Math.abs(c.heading) <= 125
const course = (
  p: { health: number; wear: number; drive: string; door: number },
  side: number,
  snow: boolean
) => ({
  side,
  lag: p.health < 0.69 || p.wear >= 0.48,
  heavy: p.drive !== 'electric',
  loose: p.door >= 4,
  snow,
})
function fresh(): TrackCar {
  return {
    gear: 'P',
    x: 0,
    z: 0,
    speed: 0,
    heading: 0,
    wheel: 0,
    foot: 'b',
    ticks: 0,
    hit: '',
    spill: 0,
    faults: 0,
    blink: 0,
    bounce: 0,
  }
}
const start = [0, gate + 700, hump + 700, turn + 700]
function recover(t: Track, route: Course) {
  const c = t.car
  c.hit = ''
  c.x = [0, route.side * lane, 0, -route.side * lane][t.road]
  c.z = start[t.road]
  c.heading = c.wheel = c.blink = 0
  c.foot = 'b'
  c.gear = 'P'
  return '副驾扶正车头，重新推 D 挡。'
}
function shift(t: Track, gear: TrackCar['gear']) {
  const c = t.car
  c.gear = gear
  if (gear === 'P' && t.road === 3 && parked(c)) {
    t.road = 4
    return c.spill
      ? '停车入位。师傅递过空杯子，“回头记得赔我一包茶叶。”'
      : '停车入位。师傅低头一看，“嚯，茶都没洒。”'
  }
  return {
    R: '看后视镜。慢慢退，注意车尾。',
    D: '前进挡。松刹，轻给油。',
    N: '空挡，车辆不会起步。',
    P: '驻车。踩刹车，再推 D 或 R 挡。',
  }[gear]
}
function parse(text: unknown) {
  if (typeof text !== 'string' || !/^[1-6],-?(?:0|[1-9]\d?|100),[gbc]$/.test(text)) return null
  const [n, w, p] = text.split(',')
  return isFoot(p) ? ([+n, +w || 0, p] as const) : null
}
function frame(t: Track, r: Course, wheel: number, foot: Foot) {
  const c = t.car
  const dt = c.gear === 'R' ? -1 : 1
  const power = c.gear === 'R' || c.gear === 'D'
  const thrust = (r.heavy ? 100 : 119) - (r.lag ? 15 : 0) - (r.snow ? 11 : 0)
  const grip = (r.snow ? 140 : 185) - (r.lag ? 15 : 0)
  const ceiling = c.gear === 'R' ? 2350 : r.lag ? 5200 : 5600
  c.foot = foot
  c.wheel = wheel
  c.speed = limit(c.speed + (foot === 'b' ? -grip : foot === 'g' && power ? thrust : -31), 0, ceiling)
  c.ticks++
  if (c.blink) c.blink--
  if (c.bounce) c.bounce--
  const dist = Math.round(c.speed / 20)
  c.heading += Math.round(((wheel * 4.6 - c.heading) * dist) / (r.snow ? 2650 : 2190))
  const x = c.x + dt * Math.round((c.heading * dist) / 1000)
  const z = c.z + dt * dist
  const first = t.road === 0 && z >= gate
  const last = t.road === 2 && z >= turn
  const crash =
    Math.abs(x) > edge
      ? 'snow'
      : z < start[t.road] - 1400 || z > 78000
        ? 'wall'
        : (first || last) && Math.abs(x - r.side * (first ? lane : -lane)) > gap
          ? 'cone'
          : ''
  if (crash) {
    c.hit = crash
    c.speed = 0
    c.foot = 'b'
    c.faults++
    return { cone: '碰倒路锥，师傅踩了副刹。', snow: '前轮压进雪堆。', wall: '师傅踩下副刹，快碰到护栏了。' }[
      crash
    ]
  }
  c.z = z
  c.x = x
  if (first || last) {
    t.road++
    c.blink = 34
    return first
      ? '前面减速带，收油，压到 10 公里以下。'
      : r.lag
        ? '给油有点迟滞。进白框，踩稳刹车再挂 P。'
        : '提速跟脚。进白框，踩稳刹车再挂 P。'
  }
  if (t.road === 1 && z >= hump) {
    t.road++
    c.bounce = 16
    if (Math.round(c.speed * 0.0036) > 10) {
      c.speed = 0
      c.spill = 1
      c.foot = 'b'
      c.faults++
      return '哐当！茶水溅上了玻璃。停车擦一擦。'
    }
    return r.loose ? '车尾传来两声哐啷，门闩跟着抖了两下。' : '轮子越过橡胶带。后桥一沉，又稳稳弹回来。'
  }
  return ''
}
function drive(t: Track, r: Course, frames: number, wheel: number, foot: Foot) {
  let reply = ''
  while (frames-- > 0 && !t.car.hit && t.car.spill !== 1) reply = frame(t, r, wheel, foot) || reply
  return reply
}
function valid(t: { road: number; car?: TrackCar }) {
  const c = t.car
  if (!isCar(c)) return false
  const n = (v: number, lo: number, hi: number) => lo <= v && v <= hi
  return (
    n(c.z, -1400, 78000) &&
    n(c.x, -edge, edge) &&
    n(c.speed, 0, c.gear === 'R' ? 2350 : 5600) &&
    n(c.wheel, -100, 100) &&
    n(c.heading, -460, 460) &&
    n(c.blink, 0, 34) &&
    n(c.bounce, 0, 16) &&
    n(c.spill, 0, 2) &&
    n(c.ticks, 0, 540000) &&
    n(c.faults, 0, Math.min(601, c.ticks)) &&
    Number.isSafeInteger(t.road) &&
    n(t.road, 0, 4) &&
    (t.road > 1 || !(c.spill || c.bounce)) &&
    c.z <= c.ticks * 280 &&
    c.z < [gate, hump, turn, 78001, 78001][t.road] &&
    (t.road === 4
      ? parked(c) && c.gear === 'P' && c.foot === 'b' && !c.hit && c.spill !== 1
      : c.z >= start[t.road] - 1400) &&
    ((!c.hit && c.spill !== 1) || (c.faults > 0 && !c.speed && c.foot === 'b')) &&
    (!(c.spill === 2) || c.faults > 0) &&
    (!c.speed || c.gear === 'R' || c.gear === 'D')
  )
}
export const TestTrack = Object.freeze({
  gate,
  hump,
  turn,
  bay,
  lane,
  gap,
  edge,
  step,
  parked,
  course,
  fresh,
  recover,
  shift,
  parse,
  drive,
  valid,
})

export type TestTrackApi = typeof TestTrack
