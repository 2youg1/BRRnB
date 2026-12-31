import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import type { WorldState as State } from '../src/core'
const { Blocks, TowerArt } = runtime

const { W } = runtime
const fresh = () => W.step(W.create(2030), 'leave').s
const hubs = Object.keys(Blocks.hubs).map(Number)
assert.equal(hubs.length, 8)
const stories = new Set()
let checks = 0
for (const z of hubs) {
  const h = Blocks.hubs[z]
  assert.equal(h.floors.length, 5)
  for (const s of [fresh(), W.create(2030, 'ice')]) {
    s.loc = z
    const before = JSON.stringify(s)
    for (const f of h.floors) {
      const art = TowerArt.view(s, z, f.id)
      assert.match(art, /data-house="\d+"/)
      assert.match(art, /ta-pass ta-idle/)
      assert.ok(art.includes('ta-person'))
      assert.equal((art.match(/<g /g) || []).length, (art.match(/<\/g>/g) || []).length)
      assert.doesNotMatch(art, /undefined|NaN|Infinity|data-go=/)
      stories.add(art)
      checks++
    }
    s.loc = 0
    assert.ok(!TowerArt.view(s, z, 1).includes('ta-person'))
    s.loc = z
    assert.equal(JSON.stringify(s), before)
  }
}
assert.equal(stories.size, checks)
const s = fresh()
s.loc = 8
function change(state: State, id: number, how: string, mode: string) {
  const before = JSON.stringify(state)
  const f = Blocks.plan(state, 8, id, how === 'stairs')
  assert.ok(!f.reason)
  TowerArt.depart(state, id, how)
  assert.equal(JSON.stringify(state), before)
  const result = W.step(state, 'floor', id, how)
  assert.ok(!result.error, result.error)
  const next = result.s
  assert.equal((next.t - state.t) / 60, f.travel)
  assert.equal(Blocks.here(next, 8), id)
  assert.ok(TowerArt.view(next, 8, id).includes('ta-pass ta-' + mode))
  assert.ok(TowerArt.view(next, 8, id).includes('ta-pass ta-idle'))
  return next
}
const hall = change(s, 1, 'lift', 'entry')
const up = change(hall, 4, 'lift', 'lift')
const down = change(up, 1, 'stairs', 'stairs')
assert.ok(Blocks.plan(down, 8, 3).reason)
TowerArt.depart(down, 3, 'lift')
assert.ok(W.step(down, 'floor', '3', 'lift').error)
assert.ok(TowerArt.view(down, 8, 3).includes('ta-pass ta-idle'))
const goods = change(down, 0, 'lift', 'goods')
TowerArt.depart(goods, 2, 'lift')
assert.ok(TowerArt.view(down, 8, 2).includes('ta-pass ta-idle'))
queueMicrotask(() => {
  assert.ok(TowerArt.view(W.step(goods, 'floor', '2', 'lift').s, 8, 2).includes('ta-pass ta-idle'))
  console.log(
    'Tower · ' +
      checks +
      ' zone / floor / weather checks, on-site entry, lift, stairs, freight, staff access and stale transitions verified'
  )
})
