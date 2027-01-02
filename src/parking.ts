type Pose = { x: number; y: number; a: number }
type Vehicle = { width: number; length: number; front: number; rear: number; radius: number }
type Bay = { width: number; sign: number; turn: number; ticks: number; lead: number }
type Ramp = ReturnType<typeof shape>
type Contact = 'stop' | 'left' | 'right' | 'lane' | ''
type Motion = { car: Pose; bump: Contact }

function shape<T extends Bay>(truck: Vehicle, slot: T) {
  const { sign, turn, ticks, lead } = slot
  const angle = sign * turn * 0.16
  const head = truck.front + 74
  const step = truck.radius * 0.16
  const center = -sign * truck.radius * (1 - Math.cos(angle)) - step * lead * Math.sin(angle)
  const line = lead ? head + (lead * step + truck.rear) * Math.cos(angle) : 0
  const target = truck.radius * Math.sin(Math.abs(angle)) + (ticks - turn) * step + lead * step * Math.cos(angle)
  const rearLine = head + target + truck.rear + 37
  const lip = rearLine - truck.length - 105
  return {
    ...truck,
    slot,
    head,
    step,
    rearLine,
    line,
    lip,
    initial: { x: center, y: head, a: angle },
  }
}
function wheels(p: Pose, angle: number, distance: number, radius: number) {
  const k = angle / (2 * radius)
  const a = p.a + k * distance
  const x = p.x + (k ? (Math.cos(p.a) - Math.cos(a)) / k : Math.sin(a) * distance)
  const y = p.y + (k ? (Math.sin(a) - Math.sin(p.a)) / k : Math.cos(a) * distance)
  return { x, y, a }
}
export function corners(g: Vehicle, p: Pose) {
  const e = Math.cos(p.a)
  const n = Math.sin(p.a)
  const point = (x: number, y: number) => ({ x: p.x + x * e + y * n, y: p.y + y * e - x * n })
  const r = g.width / 2
  return [point(-r, -g.front), point(r, -g.front), point(r, g.rear), point(-r, g.rear)]
}
function clearance(g: Ramp, p: Pose) {
  const edges = corners(g, p)
  const xs: number[] = []
  for (let i = 0; i < 4; i++) {
    const a = edges[i],
      b = edges[(i + 1) % 4]
    if (a.y >= g.lip) xs.push(a.x)
    if (a.y < g.lip !== b.y < g.lip) xs.push(a.x + (b.x - a.x) * ((g.lip - a.y) / (b.y - a.y)))
  }
  const y = edges.map((e) => e.y)
  const front = Math.min(...y)
  const back = g.rearLine - Math.max(...y)
  const left = g.slot.width / 2 + Math.min(...xs)
  const right = g.slot.width / 2 - Math.max(...xs)
  const bump: Contact =
    back < 4
      ? 'stop'
      : left < 4
        ? 'left'
        : right < 4
          ? 'right'
          : front < 2 || Math.abs(p.a) > 1.1 || Math.abs(p.x) > 382
            ? 'lane'
            : ''
  const issue =
    back > 74 || front < g.lip
      ? '车头还在过道上。'
      : Math.abs(p.a) > 0.091
        ? '车身还斜在白线里。'
        : Math.min(left, right) < 15
          ? '车门贴着旁边的车打不开。'
          : ''
  return { frontEdge: front, back, left, right, bump, issue }
}
function roll(g: Ramp, p: Pose, input: number): Motion {
  const direction = Math.sign(input)
  const steer = ((Math.abs(input) - 1) % 5) - 2
  const dist = (direction * g.step) / (Math.abs(input) > 5 ? 4 : 1)
  let car = p
  for (let j = 1; j <= 16; j++) {
    const next = wheels(p, steer, (dist * j) / 16, g.radius)
    const { bump } = clearance(g, next)
    if (bump) return { car, bump }
    car = next
  }
  return { car, bump: '' }
}
export function trackVehicle<T extends Bay>(vehicle: Vehicle, slot: T, moves: readonly number[]) {
  const g = shape(vehicle, slot)
  let result: Motion = { car: g.initial, bump: '' }
  for (const input of moves) result = roll(g, result.car, input)
  const { car, bump } = result
  const mark = g.line ? g.line - car.y - g.rear * Math.cos(car.a) : 0
  return { ...g, car, mark, ...clearance(g, car), bump }
}

export function guideRails(vehicle: Vehicle, car: Pose, steer: number) {
  const left = [],
    right = []
  for (let i = 0; i <= 16; i++) {
    const pose = wheels(car, steer, i * 18, vehicle.radius)
    const [, , rearRight, rearLeft] = corners(vehicle, pose)
    left.push(rearLeft)
    right.push(rearRight)
  }
  return [left, right]
}

type Sighting = Pick<
  ReturnType<typeof trackVehicle>,
  'car' | 'line' | 'mark' | 'lip' | 'frontEdge' | 'back' | 'left' | 'right' | 'bump'
>

const contact = {
  stop: '挡车器紧挨着后轮。',
  left: '左边的护柱贴到车旁了。',
  right: '右边的护柱贴到车旁了。',
  lane: '车头贴着过道的栏杆。',
}

function distance(cm: number) {
  if (!Number.isFinite(cm)) return '过道'
  if (cm < 12) return '紧贴'
  if (cm < 30) return '约一掌'
  if (cm < 70) return '约半米'
  if (cm < 130) return '约一米'
  return '一米外'
}

export function mirrorReadings(q: Sighting, curb = false) {
  const tilt = Math.abs(q.car.a)
  const direction = q.car.a < 0 ? '左' : '右'
  const heading = tilt < 0.04 ? '近乎平行' : '车尾' + (tilt < 0.24 ? '偏' : '斜向') + direction
  const nose = q.frontEdge < q.lip ? '车头还在过道。' : curb ? '车头进了路边空地。' : '车头进了白线。'
  const cross =
    !q.line || q.mark < -18
      ? ''
      : curb
        ? q.mark > 18
          ? '车尾还没到路边暗缝。'
          : '车尾压着路边暗缝。'
        : q.mark > 18
          ? '车尾还没到青线。'
          : '车尾压着青线。'
  return {
    left: distance(q.left),
    right: distance(q.right),
    rear: distance(q.back),
    heading,
    text: q.bump
      ? curb
        ? contact[q.bump].replace('挡车器', '路缘石').replace('护柱', '障碍物').replace('栏杆', '路沿')
        : contact[q.bump]
      : cross || nose,
  }
}
