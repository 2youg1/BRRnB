import { required } from './service.ts'
import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import type { WorldState } from '../src/core'

const { Gridline } = runtime

const { W } = runtime
const { Disruption: D, Grocer, Market, Dispatch, Supply } = runtime
const base = W.step(W.create(2030), 'leave').s
const at = (s: WorldState, d: number, z = s.loc) => ({ ...s, loc: z, t: (d - 1) * W.D + 10 * W.H })
const all = (s: WorldState, d: number) => W.zones.map((_, z) => D.grid(s, z, d))
const levels = [
  'power',
  'industry',
  'water',
  'signal',
  'rail',
  'road',
  'fuel',
  'essentials',
  'heatSupply',
] as const
const mean = (v: number[]) => v.reduce((sum, x) => sum + x, 0) / v.length

function timeline() {
  const rows = { heat: 0, freight: 0 }
  const durations = { heat: [0, 0, 0], freight: [0, 0, 0] }
  const peaks: number[][] = []
  const seeds = 32
  const coldPlaces = [2, 7, 8, 10, 14, 19]
  const seen = new Set()
  const routes = new Set()
  let closures = 0
  for (let seed = 2030; seed < 2030 + seeds; seed++) {
    const s = { ...base, seed }
    const peak = W.forecast(s, 1).coldest
    const locked = Array.from({ length: 9 }, (_, i) => all(s, peak - 4 + i))
    const fuel = locked.map((v) => mean(v.map((q) => q.fuel)))
    const power = locked.map((v) => mean(v.map((q) => q.power)))
    const after = all(s, peak + 10)
    assert.ok(mean(after.map((q) => q.fuel)) > Math.min(...fuel))
    assert.ok(mean(after.map((q) => q.power)) > Math.min(...power))
    peaks.push([fuel.indexOf(Math.min(...fuel)) - 4, power.indexOf(Math.min(...power)) - 4])
    for (let d = 1; d <= 100; d++) {
      const day = at(s, d)
      let offline = 0
      for (let z = 0; z < W.zones.length; z++) {
        const net = D.grid(day, z)
        for (const k of ['demand', ...levels] as const) assert.ok(net[k] >= 0 && net[k] <= 1)
        if (net.power < 0.38) offline++
        const listing = Dispatch.batch(day, z)
        if (listing.notice.includes('供电吃紧')) closures++
        const rate = Market.quote(day, z, 100)
        assert.ok(rate.slowdown >= 0 && rate.slowdown <= 12)
        for (const type of ['heat', 'freight'] as const) {
          const p = D[type](day, z)
          if (!p.level) continue
          assert.ok(p.days >= 1 && p.days <= 3)
          assert.ok(p.reason)
          if (type === 'heat') seen.add(z)
          else routes.add(z)
          if (p.start !== d) continue
          rows[type]++
          durations[type][p.days - 1]++
          assert.ok(D[type](s, z, d - 1).lead)
          assert.equal(D[type](s, z, p.end + 1).level, 0)
          if (p.end < 100) assert.ok(D[type](s, z, p.end + 1).recovering, [seed, type, z, d, p.end].join('/'))
          assert.ok(W.forecast(s, d).low <= -15)
          const yesterday = at(s, d - 1, z)
          assert.ok(
            D.report(yesterday, 0).some((v) => v.day === d && v.zone === z && v.type === type && !v.level)
          )
          assert.ok(D.report(yesterday, 1).every((v) => v.zone === z))
          assert.ok(
            D.report(yesterday, 2).some(
              (v) => v.day === d && v.zone === z && v.type === type && v.level === p.level
            )
          )
        }
      }
      assert.ok(offline < 24)
      assert.ok(coldPlaces.filter((z) => !D.heat(day, z).level).length >= 4)
    }
  }
  assert.ok(closures > 0 && seen.size >= 20 && routes.size >= 18)
  assert.ok(Object.values(durations).every((a) => a.every((v) => v > 0)))
  console.log({
    seeds,
    rows,
    durations,
    closures,
    coverage: [seen.size, routes.size],
    lag: peaks[0].map((_, n) => mean(peaks.map((r) => r[n]))),
  })
}

function feedback() {
  const s = base,
    peak = W.forecast(s).coldest
  assert.ok(all(s, 1).every((v) => v.power === 1 && v.fuel === 1))
  assert.deepEqual(D.project(s, 2, all(s, 1)), all(s, 2))
  const before = all(s, peak - 1)
  const actual = all(s, peak)
  assert.deepEqual(D.project(s, peak, before), actual)
  const alternate = before.map((r) => ({ ...r, rail: 0.25, road: 0.25 }))
  const blocked = D.project(s, peak, alternate)
  const tomorrow = D.project(s, peak + 1, actual)
  const delayed = D.project(s, peak + 1, blocked)
  for (let z = 0; z < 24; z++) {
    const link = D.links(z)
    assert.equal(D.links(link.pair).pair, z)
    assert.equal(new Set(link.peers).size, 3)
    assert.ok(!link.peers.includes(z))
    assert.equal(blocked[z].power, actual[z].power)
    assert.ok(blocked[z].fuel <= actual[z].fuel)
    assert.ok(delayed[z].power <= tomorrow[z].power)
  }
  assert.ok(delayed.some((v, z) => v.power < tomorrow[z].power - 0.05 && v.industry < tomorrow[z].industry))
  const rich = {
    ...base,
    l: { ...base.l, cash: 99999999 },
    items: { tool: true },
    heat: 120,
    bed: 'mat' as const,
    loc: 9,
  }
  assert.deepEqual(all(rich, peak), actual)
  const forced = before.map((r) => ({ ...r, fuel: 0.25 }))
  const shortfall = D.project(s, peak, forced)
  for (const k of ['industry', 'power', 'water', 'signal', 'essentials'] as const)
    assert.ok(shortfall.some((v, z) => v[k] < actual[z][k]))
  console.log('Counterfactuals: constrained links reduce reserves first, next-day electricity later.')
}

function shelves() {
  const day = W.forecast(base).coldest
  const s = structuredClone(at(base, day))
  const z = W.zones.findIndex((_, i) => D.freight(s, i).level === 2)
  assert.ok(z >= 0)
  s.loc = z
  s.pressureTable = []
  required(s.supply).bins.fill(0)
  required(s.supply).transit = []
  required(s.supply).day = day - 1
  Supply.tick(s)
  assert.ok(Supply.valid(s))
  assert.ok(required(s.supply).transit.every((r) => r.to !== z))
  assert.ok(required(Supply.quote(s, 'heat', 72).surge) >= 0.8)
  assert.ok(required(Supply.quote(at(s, day + 4), 'heat', 72).surge) < 0.35)
  assert.ok(required(Grocer.quote(s, 'shop', 'n01')).price > 3)
  const notice = Supply.view(s, { line: (k, v) => k + v, note: (v) => v, label: (v) => v, row: () => '' })
  assert.ok(notice.includes(D.freight(s).reason))
  const known = structuredClone(base)
  let d = 1,
    zone = -1
  for (; d < 100; d++) {
    const t = at(known, d)
    if (W.forecast(t).low <= -36) continue
    zone = W.zones.findIndex((_, i) => D.freight(t, i).level)
    if (zone >= 0) break
  }
  assert.ok(zone >= 0)
  const r = at(known, d, zone)
  Supply.tick(r)
  const first = Supply.shop(r, 'meals', true)
  assert.equal(first.stock, 1)
  Supply.remove(r, 'meals', 5, 1, 'sold', true)
  assert.equal(Supply.shop(r, 'meals', true).stock, 0)
  assert.equal(required(Grocer.quote(r, 'online', 'b01')).stock, 0)
  assert.ok(Supply.valid(r))
  console.log('Stock: interrupted dispatch, shared rationing, in-world notice, price surge and recovery.')
}
function publication() {
  const ui = {
    line: (a: string, b: string) => a + b,
    note: (t: string) => t,
    label: (t: string) => t,
    fee: (v: number) => '¥' + v,
    row: (...t: unknown[]) => t.join(' '),
  }
  const s = structuredClone(base)
  required(s.supply).transit = [
    { key: 'heat', from: 5, to: s.loc, qty: 19, due: 3 },
    { key: 'fruit', from: 9, to: 17, qty: 37, due: 4 },
  ]
  const read = (tier: number) => ({
    ...s,
    subs: Object.fromEntries(['shop', 'info', 'jobs'].map((k) => [k, { tier, until: s.t + W.D }])),
  })
  const open = read(2),
    full = read(3),
    off = { ...full, p: { ...full.p, charge: 0 } }
  for (const state of [s, off, { ...full, subs: { info: { tier: 3, until: s.t } } }]) {
    const panel = Gridline.view(state, ui, 3)
    assert.match(panel, /街口实况/)
    assert.equal(required(panel.match(/class="gl-node"/g)).length, 9)
    assert.doesNotMatch(panel, /gl-routes|gl-plot|共用供暖支路|负荷升高|机理/)
    const book = panel.match(/data-go="nav:hub:8:4"[^>]*>.*?西山馆 · ([UM]\d\d)/)
    assert.ok(book)
    const id = book[1].toLowerCase()
    const known = Gridline.view({ ...state, pages: { [id]: state.t } }, ui, 3)
    assert.ok(known.includes('data-go="nav:leaf:' + id + '"'))
    assert.doesNotMatch(known, /gl-routes|gl-plot/)
  }
  assert.match(Gridline.view(read(1), ui, 1), /gl-routes/)
  assert.doesNotMatch(Gridline.view(full, ui, 0), /gl-routes|gl-plot/)
  for (const state of [s, read(1), off]) {
    const html = Supply.view(state, ui)
    assert.doesNotMatch(html, /玩家|加价 [0-9]+%|本站在途|其他线路|× 37|× 19|预计 .*到/)
    assert.equal(Supply.arrival(state, { next: required(s.supply).transit[0] }), '')
    assert.doesNotMatch(Market.bulletin(state, ui), /NaN|undefined|百分点|减产 −/)
    const panel = Gridline.view(state, ui, 3, 19)
    assert.doesNotMatch(panel, /查看街区|看全城|全城五日/)
    assert.match(panel, /电网/)
    assert.doesNotMatch(Gridline.card(state, 3), /全城五日/)
  }
  assert.match(Supply.view(open, ui), /本站在途.*× 19/)
  assert.doesNotMatch(Supply.view(open, ui), /其他线路|× 37/)
  assert.match(Supply.view(full, ui), /其他线路.*× 37/)
  assert.match(Gridline.view(full, ui, 3, 19), /全城五日/)
  assert.match(Gridline.view(open, ui, 3, 19), /全城三日/)
  const booked = Object.assign(
    { ...off },
    { job: { type: 'supply', from: 9, to: 17, qty: 37, gross: 173, name: '苹果补货' } }
  )
  assert.match(Supply.view(booked, ui), /手中运单.*苹果补货.*37 组.*¥173/)
  for (let day = 10; day < 100; day++) {
    const state = at(s, day)
    for (const tier of [0, 1])
      assert.ok(D.report(state, tier, 13).every((n) => n.zone === s.loc && !n.text.includes('预计到')))
  }
  console.log('Publication: local notices, contracted loads, subscriptions, grid charts and dead battery passed.')
}
publication()
feedback()
shelves()
timeline()
