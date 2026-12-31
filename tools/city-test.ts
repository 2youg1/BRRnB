import { required } from './service.ts'
import { runtime } from './game.ts'
import { repair } from './play-service.ts'
import { dine } from './play-service.ts'
import assert from 'node:assert/strict'
import PlayWork from './play-work.ts'
import * as HotelService from './hotel-service.ts'
import * as BathService from './bath-service.ts'
import * as StudyService from './study-service.ts'
import type { WorldState, WorldCommand } from '../src/core'

const { Avenue, RoadArt } = runtime

const { W } = runtime
const { Winter, Ledger, Pressures, Shangnanze: city } = runtime
const districts = W.zones.map((_, i) => i)
const start = (seed = 2030) => act(W.create(seed), 'leave')
const drive = (s: WorldState, n: number) => (s.loc === n ? s : act(s, 'travel', n))
const outer = (j: NonNullable<WorldState['job']>) => j.type !== 'supply' && j.count && (j.from >= 6 || j.to >= 6)

function act(s: WorldState, ...args: WorldCommand) {
  const result = PlayWork(s, ...args)
  assert.equal(result.error, undefined, [W.when(s.t), s.loc, JSON.stringify(args), result.error].join(' '))
  assert.equal(result.s.failure, '')
  return result.s
}

function denied(s: WorldState, ...args: unknown[]) {
  const before = structuredClone(s)
  const result = Reflect.apply(PlayWork, undefined, [s, ...args]) as ReturnType<typeof PlayWork>
  assert.ok(result.error, 'unexpected success: ' + JSON.stringify(args))
  assert.deepEqual(result.events, [])
  assert.deepEqual(result.s, before)
  assert.deepEqual(s, before)
}

function roads() {
  assert.equal(districts.length, 24)
  const normal = start()
  const ice = W.create(2030, 'ice')
  assert.equal(W.forecast(normal).storm, false)
  assert.equal(W.forecast(ice).storm, true)
  for (const base of [normal, ice]) {
    for (const i of districts) {
      const s = drive(base, i)
      assert.equal(s.loc, i)
      denied(s, 'travel', i)
      for (const j of districts) {
        const leg = W.road(s, i, j)
        if (i === j) {
          assert.equal(leg.min, 0)
          assert.equal(leg.fee, 0)
          continue
        }
        const back = W.road(s, j, i)
        assert.ok(Number.isSafeInteger(leg.min) && leg.min > 0)
        assert.ok(Number.isSafeInteger(leg.fee) && leg.fee >= 0)
        assert.ok(leg.via)
        const graph = city.network(W.zones, W.forecast(s).storm)
        assert.equal(leg.via, back.via.split(' › ').reverse().join(' › '))
        assert.equal(leg.km, back.km)
        assert.equal(required(leg.energy).km, leg.km)
        assert.equal(leg.fee, required(leg.energy).purchase + required(leg.energy).toll)
        assert.equal(required(leg.energy).total, required(leg.energy).value + required(leg.energy).toll)
        assert.equal(leg.min - required(leg.energy).delay, back.min - required(back.energy).delay)
        for (const k of districts) assert.ok(graph[i][j].min <= graph[i][k].min + graph[k][j].min)
        const arrived = act(s, 'travel', j)
        assert.equal(arrived.loc, j)
        assert.equal(arrived.t, s.t + leg.min * 60)
        assert.equal(arrived.travelMinutes, s.travelMinutes + leg.min)
        assert.equal(arrived.l.cash, s.l.cash - leg.fee * 100)
        assert.equal(arrived.workMinutes, 0)
        assert.equal(
          required(arrived.tank).raw,
          required(leg.energy).from + required(leg.energy).add - required(leg.energy).used
        )
        assert.equal(required(arrived.garage).distance, (s.garage?.distance || 0) + leg.km)
      }
    }
  }
  for (const [i, j, before, after] of [
    [3, 9, '松岭盘山路', '内环 › 东山高架'],
    [3, 11, '跨湾大桥', '内环 › 南湾大道'],
    [0, 11, '北岸桥 › 南湾大道', '雪线支路 › 外环 6 段 › 铁路外环 › 南湾大道'],
  ] as const) {
    assert.equal(W.road(normal, i, j).via, before)
    assert.equal(W.road(ice, i, j).via, after)
    assert.ok(W.road(ice, i, j).min > W.road(normal, i, j).min)
  }
  for (const [i, j] of [
    [0, 4],
    [8, 9],
  ] as const) {
    const leg = W.road(normal, i, j)
    const snow = W.road(ice, i, j)
    assert.equal(snow.km, leg.km)
    assert.equal(snow.min - required(snow.energy).delay, leg.min - required(leg.energy).delay + 45)
    assert.equal(required(snow.energy).toll, required(leg.energy).toll + 9)
    assert.equal(snow.bridge, true)
  }
  denied(normal, 'travel', districts.length)
  console.log('Roads: 1104 trips in ordinary weather and freezing rain.')
}

function freight() {
  const names = new Set<string>()
  const ids = new Set()
  for (const seed of [2030, 2031]) {
    const base = start(seed)
    const season = new Set()
    for (let day = 1; day <= 100; day++) {
      const morning = { ...base, t: (day - 1) * W.D }
      const jobs = W.orders(morning)
      for (const job of jobs) {
        assert.ok(!season.has(job.id), 'duplicate order ' + job.id)
        season.add(job.id)
      }
      if ([72, 73].includes(day)) assert.equal(jobs.filter(outer).length, 0)
    }
    for (const job of W.orders(base).filter(outer)) {
      names.add(job.name)
      ids.add(job.id)
      const s = drive(base, job.from)
      const held = act(s, 'reserve', job.id)
      assert.equal(required(held.job).name, job.name)
      const loaded = act(held, 'load')
      assert.deepEqual(required(loaded.job?.route), W.road(held, job.from, job.to, true))
      assert.equal(loaded.l.cash, s.l.cash - (job.cost + required(loaded.job?.route).fee) * 100)
      const site = city.roles[s.loc].findIndex((_, i) => W.visitPlan(loaded, s.loc, i)?.open)
      assert.ok(site >= 0)
      denied(loaded, 'visit', s.loc, site)
      const paid = act(loaded, 'deliver')
      assert.equal(paid.loc, job.to)
      assert.equal(paid.loaded, false)
      assert.equal(paid.job, null)
      const stop = required(loaded.job?.route).energy.delay
      const load = W.loadMin(held, job)
      const haul = W.haulMinutes(loaded, required(loaded.job))
      assert.equal(Boolean(required(loaded.job).pumpTicket), stop > 0)
      assert.equal(loaded.workMinutes, stop + load)
      assert.equal(paid.workMinutes, stop + load + haul)
      assert.equal(paid.t - held.t, 60 * (stop + load + haul))
      assert.equal(paid.travelMinutes, s.travelMinutes)
      assert.equal(paid.l.cash, loaded.l.cash + (job.delay ? 0 : job.gross * 100))
      assert.equal(W.bills(paid), job.delay ? job.gross * 100 : 0)
      assert.equal(paid.odor, job.name === '冷冻海货' ? 1 : 0)
      assert.deepEqual(paid.done, [job.id])
      assert.ok(!W.orders(paid).some((j) => j.id === job.id))
      denied(paid, 'reserve', job.id)
    }
  }
  assert.equal(names.size, 24)
  assert.equal(ids.size, 24)
  const storm = new Set(
    [2030, 2031].flatMap((seed) =>
      W.orders(W.create(seed, 'ice'))
        .filter(outer)
        .map((j) => j.name)
    )
  )
  const cancelled = [...names].filter((name) => !storm.has(name))
  assert.deepEqual(cancelled.sort(), ['淡季撤床', '冷冻海货', '上门送装'].sort())
  console.log('Freight: 24 deliveries and two 100-day order calendars.')
}

function overnightAndRepairs() {
  const rooms: Record<number, number> = {
    2: 152,
    7: 128,
    8: 112,
    10: 188,
    12: 105,
    14: 104,
    16: 125,
    19: 138,
    20: 98,
    22: 158,
  }
  assert.deepEqual(city.rooms, rooms)
  for (const n of districts) {
    const s = { ...drive(start(), n), t: 20 * W.H }
    const storm = { ...drive(W.create(2030, 'ice'), n), t: 64 * W.D + 20 * W.H }
    assert.equal(W.restCost(s), city.parking[n])
    assert.equal(act(s, 'sleep', 'park').l.cash, s.l.cash - city.parking[n] * 100)
    for (const guest of [s, storm]) {
      const room = Winter.quote(guest, 'hotel')
      assert.ok('indoors' in room)
      const open =
        !!rooms[n] && room.indoors.severity !== 3 && (!W.forecast(guest).storm || [8, 10, 14, 19].includes(n))
      assert.equal(room.open, open)
      if (!open) {
        denied(guest, 'sleep', 'hotel')
        continue
      }
      const funded = structuredClone(guest)
      if (guest === storm) {
        assert.equal(room.low, -47)
        assert.equal(
          room.fee,
          Math.round(rooms[n] * Math.exp(31 / 13)) + room.indoors.price + (Pressures.has(guest, 'rent') ? 38 : 0)
        )
        denied(guest, 'sleep', 'hotel')
        assert.ok(Ledger.post(funded.l, 'room-fund', '测试补存', room.fee * 100, funded.t))
      } else assert.equal(room.fee, rooms[n])
      const sleep = (state: WorldState) => {
        const result = HotelService.play(state, 'sleep', 'hotel')
        assert.equal(result.error, undefined)
        assert.equal(result.s.failure, '')
        assert.ok('plan' in result && result.plan && 'fallen' in result.plan)
        return { s: result.s, plan: result.plan }
      }
      let { plan, s: stay } = sleep(funded)
      if (!plan.fallen) {
        assert.equal(required(stay.dream).reason, 'insomnia')
        assert.equal(required(stay.dream).minutes, 0)
        assert.equal(stay.nights, 0)
        assert.equal(stay.l.cash, funded.l.cash - room.fee * 100)
        const rested = act(stay, 'room', 180)
        const again = sleep(rested)
        plan = again.plan
        assert.ok(plan.fallen && required(plan.stay).covered)
        assert.equal(plan.fee, 0)
        stay = again.s
      }
      assert.equal(stay.l.cash, funded.l.cash - room.fee * 100)
      assert.equal(required(Winter.held(stay)).paid, room.fee)
      assert.equal(required(Winter.held(stay)).until, funded.t + W.D)
      assert.equal(required(stay.l.entries.at(-1)).label, city.lodging(n))
      assert.equal(stay.nights, 1)
      assert.equal(stay.cold, 0)
      if (required(stay.dream).reason === 'noise' || plan.broken) assert.equal(stay.rest, -1)
      else assert.equal(stay.rest, 1)
      assert.equal(required(stay.dream).kind, 'hotel')
      assert.ok(required(stay.dream).minutes > 0 && required(stay.dream).minutes <= plan.wish)
    }
    if (![0, 6].includes(n)) denied(storm, 'workshop', 'inspect')
  }
  for (const [n, fee, minutes, close] of [
    [0, 95, 35, 19],
    [6, 66, 70, 16],
  ] as const) {
    const truck = drive(W.create(2030, 'ice'), n)
    denied(truck, 'fix', 'shop')
    denied(truck, 'fix', 'self')
    const fixed = repair(truck)
    assert.equal(fixed.door, 0)
    assert.equal(fixed.t, truck.t + minutes * 60)
    assert.equal(fixed.l.cash, truck.l.cash - fee * 100)
    denied(fixed, 'workshop', 'inspect')
    denied({ ...truck, t: 64 * W.D + close * W.H }, 'workshop', 'inspect')
  }
  console.log('Services: 24 parking areas, 10 hotels and 2 repair shops.')
}

function visits() {
  const base = start()
  let meals = 0
  let breaks = 0
  for (const n of districts) {
    const s = drive(base, n)
    assert.equal(new Set(city.streets[n]).size, 6)
    assert.equal(city.roles[n].length, 6)
    const street = Avenue.view(n, city.streets[n], 3, s)
    assert.ok(street.includes('art/streets' + Math.floor(n / 4) + '.png'))
    assert.equal((street.match(/data-go="site:/g) || []).length, 6)
    assert.doesNotMatch(street, /undefined|NaN/)
    for (const high of [false, true]) {
      const art = RoadArt.view(s, {
        from: (n + 1) % districts.length,
        to: n,
        bus: n % 2 === 0,
        high,
        bridge: !!high,
      })
      assert.equal(art.includes('class="ra-police"'), high)
      assert.ok(art.includes(W.zones[n][0]))
      assert.doesNotMatch(art, /undefined|NaN/)
    }
    assert.ok(W.shopKeys(s).length)
    const local = required(W.orders(s).find((j) => j.type === 'local'))
    assert.deepEqual([local.open, local.close], city.shifts[n])
    const worked = act(act(act(s, 'reserve', local.id), 'load'), 'deliver')
    assert.equal(worked.loc, n)
    assert.equal(worked.l.cash, s.l.cash + local.gross * 100)
    const moved = drive(worked, (n + 1) % districts.length)
    assert.ok(!W.orders(moved).some((j) => j.type === 'local'))
    for (const [i, role] of city.roles[n].entries()) {
      const plan = required(W.visitPlan(s, n, i))
      if (!['meal', 'warm', 'read', 'show', 'board', 'bath'].includes(role)) {
        assert.equal(plan, undefined)
        denied(s, 'visit', n, i)
        continue
      }
      assert.equal(plan.name, city.streets[n][i])
      const t = W.D + plan.start * W.H
      const open = { ...s, t, lastRest: t, lastMeal: t - 3 * W.H, strain: 120 }
      denied({ ...open, loc: (n + 1) % districts.length }, 'visit', n, i)
      if (plan.start || plan.finish < 24) {
        denied({ ...open, t: t - 60 }, 'visit', n, i)
        denied({ ...open, t: W.D + plan.finish * W.H }, 'visit', n, i)
      }
      if (role === 'meal') {
        denied(open, 'visit', n, i)
        if (plan.start) denied({ ...open, t: t - 60 }, 'galley', 'order', 'local')
        if (plan.finish < 24) denied({ ...open, t: W.D + plan.finish * W.H }, 'galley', 'order', 'local')
      }
      if (role === 'bath') {
        denied(open, 'visit', n, i)
        denied({ ...open, t: t - 60 }, 'bath', 'tag', 0)
        denied({ ...open, t: W.D + plan.finish * W.H }, 'bath', 'tag', 0)
      }
      const next =
        role === 'meal'
          ? dine(open, 'local')
          : role === 'bath'
            ? BathService.visit(open, act)
            : role === 'read'
              ? StudyService.visit(open, act)
              : act(open, 'visit', `${n}`, `${i}`)
      assert.equal(required(next).l.cash, open.l.cash - plan.fee * 100)
      assert.equal(required(next).t, t + plan.min * 60)
      if (role === 'meal') {
        meals++
        assert.deepEqual([plan.title, plan.fee], city.stalls[n])
        const dining = required(next).t - Math.min(15, plan.min) * 60
        assert.equal(required(next).lastMeal, dining)
        assert.equal(required(required(next).eaten.at(-1)).at, dining)
        assert.equal(required(required(next).eaten.at(-1)).label, plan.title)
        assert.equal(required(next).breakDay, undefined)
      } else {
        breaks++
        assert.equal(required(next).breakDay, W.day(required(next)))
        assert.equal(required(next).warmUntil, required(next).t + W.H)
        assert.equal(required(next).strain, open.strain - plan.rest)
        assert.equal(required(next).relax, plan.rest)
        denied(required(next), 'visit', n, i)
      }
    }
  }
  const read = StudyService.visit(drive(base, 8), act)
  const lunch = dine(act(read, 'wait', 60), 'local')
  assert.ok(required(W.visitPlan(lunch, 8, 4)).open)
  denied(lunch, 'visit', 8, 4)
  denied(base, 'visit', -1, 0)
  denied(base, 'visit', districts.length, 1)
  denied(base, 'visit', 0, 6)
  denied(W.create(), 'visit', 0, 3)
  denied({ ...base, mode: 'end' }, 'visit', 0, 3)
  console.log(`Sites: 144 checked, including ${meals} food stalls and ${breaks} rest stops.`)
}

roads()
freight()
overnightAndRepairs()
visits()
console.log('City checks passed.')
