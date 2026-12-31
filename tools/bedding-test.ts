import assert from 'node:assert/strict'
import { runtime } from './game.ts'
import { required, sleepPlan } from './service.ts'
import { command, play } from './retail-service.ts'
import { play as camp } from './camp-driver.ts'
import {
  bedding,
  panels,
  textiles,
  installed,
  wallEffect,
  wallQuote,
  panel,
  isolationLimit,
} from '../src/bedding.ts'
import { conditions, upholstery, density } from '../src/moisture-model.ts'
import { assemble, cabinScene } from '../src/coach-parts.ts'
import type { WorldState, WorldCommand } from '../src/core'

const { W, Fabrics, Slot, Retail, Moisture, Cargo } = runtime
const start = W.step(W.create(2030, 'easy'), 'leave').s
start.loc = 4
assert.ok(W.validSave(start))
const step = (s: WorldState, ...cmd: WorldCommand) => {
  const before = structuredClone(s)
  const r = W.step(s, ...cmd)
  assert.equal(r.error, undefined, JSON.stringify(cmd) + ' ' + r.error)
  assert.deepEqual(before, s)
  assert.ok(W.validSave(r.s), JSON.stringify(cmd))
  return r.s
}
function geometry(s: WorldState, head: 'front' | 'rear' = 'front') {
  const truck = { ...Cargo.rig(s), head }
  const view = { mode: 'truck' } as const
  return assemble(truck, cabinScene(truck, view), view, { open: 0, mat: 0, latch: 0 }).parts
}
function buy(s: WorldState, ...ids: string[]) {
  const items = Object.fromEntries(ids.map((id) => [id, panel(id) ? 15 : 1]))
  return order(s, items)
}
function order(s: WorldState, items: Record<string, number>) {
  const q = { store: 'depot', items }
  for (let i = 0; i < 60; i++) {
    s = step(s, ...command(s, q))
    if (!s.retailShift) return s
    if (s.retailShift.stage === 'receipt') s = required(Slot.read(Slot.exportText(s)).state)
  }
  throw Error('收银台没有结清')
}
assert.equal(new Set(textiles.map((x) => x.id)).size, textiles.length)
for (const [slot, count] of [
  ['quilt', 25],
  ['mattress', 14],
  ['sound', 4],
  ['warm', 8],
] as const)
  assert.equal(textiles.filter((x) => x.slot === slot).length, count)
for (const item of textiles) {
  const r = play(start, 'buy', item.id)
  assert.equal(r.error, undefined, item.id)
  assert.equal(start.l.cash - r.s.l.cash, Math.round(item.price * 100))
  assert.ok(W.validSave(r.s))
  if ('cm' in item) {
    assert.ok(installed(r.s, item.id))
    assert.equal(Retail.product(r.s, item.id, 'depot')?.stock, 0)

    const opened = step(r.s, 'move', 'bed')
    const parts = geometry(opened)
    const material = (item.slot === 'quilt' ? 100 : 200) + bedding.indexOf(item)
    const mesh = item.slot === 'quilt' ? parts.cover : parts.box
    const index = mesh.findIndex((tag, k) => k % 20 === 19 && tag === material)
    assert.ok(index >= 0, item.id)
    if (item.slot === 'quilt') {
      assert.ok(geometry(opened, 'rear').cover[0] < 0, item.id)
      const layers = item.fill.includes('+') ? 2 : 1
      assert.equal(mesh.length, layers * 20)
      const cm = (mesh[7] + (mesh[27] ?? 0)) * 200
      assert.ok(Math.abs(cm - item.cm) < 0.002, item.id + ' ' + cm)
    } else assert.ok(Math.abs(mesh[index - 12] * 200 - item.cm) < 0.001, item.id)
    assert.ok(Moisture.warmth(opened) > 0)
    assert.equal(Moisture.warmth(r.s), 0)
  } else {
    assert.equal(r.s.wallStock?.[item.id], 1)
    assert.equal(wallEffect(r.s.wallPad, item.slot), 0)
    assert.equal(W.step(r.s, 'cabin', 'line', item.id).s, r.s)
    const further = order(r.s, { [item.id]: 14 })
    assert.equal(further.wallPad, undefined)
    assert.equal(start.l.cash - further.l.cash, Math.round(wallQuote(item).price * 100))
    const fitted = step(further, 'cabin', 'line', item.id)
    assert.equal(fitted.t - further.t, 3600)
    assert.ok(installed(fitted, item.id))
    assert.equal(fitted.wallStock, undefined)
    assert.equal(Retail.product(fitted, item.id, 'depot')?.stock, 0)
    const b = geometry(fitted).box
    const faces = []
    for (let i = 0; i < b.length; i += 20)
      if (b[i + 19] >= 50 && b[i + 19] < 100) faces.push({ x: b[i + 12], z: b[i + 14] })
    assert.ok(faces.some((p) => p.z < -0.75) && faces.some((p) => p.z > 0.75), item.id)
    assert.ok(faces.some((p) => p.x < -1.26) && faces.some((p) => p.x > 1.28), item.id)
    assert.equal(wallQuote(item).units, 15)
    assert.equal(wallQuote(item, 'long').units, 20)
    assert.equal(wallQuote(item, 'long').min, 80)
  }
}
const empty = step(step(start, 'retail', 'door', 'depot'), 'retail', 'take', 'hand')
const overstock = { ...empty, wallStock: { wIvory: Number.MAX_SAFE_INTEGER } }
assert.ok(W.validSave(overstock))
assert.equal(Retail.product(overstock, 'wIvory', 'depot')?.stock, 0)
assert.equal(W.step(overstock, 'retail', 'pick', 'wIvory').s, overstock)
assert.ok(Fabrics.buy(overstock, 'wIvory'))
assert.equal(overstock.wallStock.wIvory, Number.MAX_SAFE_INTEGER)
for (const [id, total] of [
  ['qSand', 39.99],
  ['bag', 145],
] as const) {
  const q = { store: 'depot', items: { [id]: 1 } }
  let s = start
  for (let i = 0; i < 30 && command(s, q)[1] !== 'pay'; i++) s = step(s, ...command(s, q))
  assert.equal(Retail.quote(s).total, total)
  assert.equal(W.step(s, 'retail', 'pay', total + 0.01).s, s)
  assert.equal(W.step(s, 'retail', 'pay', ' ' + total).s, s)
  const paid = step(s, 'retail', 'pay', total)
  assert.deepEqual(paid, step(s, 'retail', 'pay', String(total)))
  if (id === 'qSand') {
    const slip = required(paid.retailShift?.slip)
    slip.paid = slip.lines[0][2] = 0.01
    assert.ok(!W.validSave(paid))
  }
}
const single = step(empty, 'retail', 'pick', 'qSand')
const duplicate = step(single, 'retail', 'pick', 'qCotton')
assert.match(Retail.quote(duplicate).reason, /一件/)
assert.ok(Retail.quote(step(single, 'retail', 'pick', 'mat')).reason)
assert.equal(Retail.product({ ...start, loaded: true }, 'aLight', 'depot')?.stock, 0)
const one = step(empty, 'retail', 'pick', 'wIvory')
const cut = step(one, 'retail', 'cut', 'wIvory')
assert.equal(Retail.quote(cut).total, 526.65)
assert.equal(cut.retailShift?.items[0].qty, 15)
assert.equal(Retail.quote(cut).count, 1)
assert.equal(W.step(cut, 'retail', 'cut', 'wIvory').s, cut)
assert.equal(W.step(cut, 'retail', 'cut', 'qCotton').s, cut)
assert.equal(step(cut, 'retail', 'drop', '0').retailShift?.items[0].qty, 14)
const install = (s: WorldState, t: 'mat' | 'deck', v: number, z = 0) =>
  step(s, 'fitout', { _tag: 'Install', t, f: t === 'mat' ? 'F' : 'L', u: t === 'mat' ? 3 : 2, v, z, turn: 0 })
const snug = install(install(buy(start, 'mFoam', 'qArctic', 'shelf'), 'mat', 1), 'deck', 18)
assert.equal(snug.fitout?.items.length, 2)
const firstPad = buy(snug, 'mDouble', 'qSand')
const firstQuilt = buy(snug, 'qSand', 'mDouble')
assert.deepEqual(firstPad.linen, firstQuilt.linen)
assert.equal(firstPad.l.cash, firstQuilt.l.cash)
assert.equal(snug.l.cash - firstPad.l.cash, 153899)
const deep = step(buy(start, 'mDouble', 'shelf'), 'move', 'bed')
const high = install(install(deep, 'deck', 15), 'mat', 1, 16)
assert.equal(high.fitout?.items.length, 2)
assert.equal(W.step(high, 'move', 'bed').s, high)
const crowded = install(deep, 'deck', 9)
assert.ok(!crowded.fitout?.items.length)
const material = buy(start, 'qSand', 'mDouble', 'aWave', 'wIvory')
const full = step(step(material, 'cabin', 'line', 'aWave'), 'cabin', 'line', 'wIvory')
const spare = step(order(full, { aButyl: 16 }), 'cabin', 'line', 'aButyl')
assert.deepEqual(spare.wallStock, { aButyl: 1 })
assert.equal(spare.wallPad?.warm, 'wIvory')
assert.equal(spare.wallPad?.sound, 'aButyl')
const off = step(spare, 'cabin', 'strip', 'aButyl')
assert.equal(off.t - spare.t, 1800)
assert.equal(off.wallPad?.sound, undefined)
assert.equal(off.wallPad?.warm, 'wIvory')
assert.equal(step(off, 'cabin', 'strip', 'wIvory').wallPad, undefined)
assert.equal(W.step(off, 'cabin', 'strip', 'aButyl').s, off)
assert.ok(!W.validSave({ ...spare, wallStock: { aButyl: 1.5 } }))
assert.ok(!W.validSave({ ...spare, wallStock: { qSand: 14 } }))
assert.ok(!W.validSave({ ...spare, wallStock: { wGray: -1 } }))
assert.equal(start.l.cash - full.l.cash, 254564)
assert.equal(full.bed, 'upright')
const laid = step(full, 'move', 'bed')
const fitted = step(laid, 'fitout', { _tag: 'Install', t: 'mat', f: 'F', u: 3, v: 1, z: 0, turn: 0 })
assert.equal(fitted.fitout?.items[0].t, 'mat')
assert.equal(geometry(fitted).cover[19], 100)
const folded = step(fitted, 'move', 'bed')
assert.equal(folded.fitout?.items[0].fold, true)
assert.ok(geometry(folded).cover.length)
const spread = step(folded, 'move', 'bed')
const damp = structuredClone(spread)
const air = Moisture.ensure(damp, W)
air.bedding = required(damp.linen).base = 56
const swapped = buy(damp, 'qTwin')
assert.deepEqual(swapped.fitout, spread.fitout)
assert.equal(swapped.linen?.mattress, 'mDouble')
const counter = structuredClone(damp)
assert.equal(Fabrics.buy(counter, 'qTwin'), '')
assert.equal(counter.linen?.base, 56)
assert.ok(required(swapped.linen).base > 0)
assert.equal(swapped.linen?.top, 0)
assert.equal(geometry(swapped).cover.length, 40)
assert.deepEqual(swapped.wallPad, spread.wallPad)
assert.ok(!W.validSave({ ...swapped, linen: { ...swapped.linen, quilt: 'mCoir' } }))
assert.ok(!W.validSave({ ...swapped, wallPad: { sound: 'wFoil', water: 0 } }))
assert.ok(!W.validSave({ ...swapped, wallPad: { sound: 'aWave', water: 101 } }))
const legacy = buy(swapped, 'bag')
assert.equal(legacy.linen, undefined)
assert.equal(legacy.bedding, 'bag')
assert.equal(legacy.fitout, undefined)
assert.equal(W.step(laid, 'cabin', 'drain').s, laid)
const wet = structuredClone(laid)
const c = Moisture.ensure(wet, W)
const weather = { ...W.weather(wet), temp: -8, precip: 0, wind: 0, uv: 0 }
c.temp = 10
c.vapor = density(c.temp) * 0.98
const dry = wallEffect(wet.wallPad, 'sound')
const warm = conditions(wet, c, weather, 180)
assert.ok(warm.target > conditions({ ...wet, wallPad: undefined }, c, weather, 180).target)
for (let i = 0; i < 12; i++)
  upholstery(wet, c, weather, warm, { mesh: false, packed: false, part: Fabrics.bed(wet) })
assert.ok(required(wet.wallPad).water > 65)
assert.ok(c.trim > 0)
assert.ok(wallEffect(wet.wallPad, 'sound') < dry)
assert.ok(geometry(wet).ball.length > geometry(laid).ball.length)
assert.ok(required(wet.linen).base > required(wet.linen).top)
const copy = structuredClone(wet)
sleepPlan(wet, 'park', 0, 360)
assert.deepEqual(wet, copy)
const late = { ...wet, t: 100 * W.D - 60 }
assert.equal(W.step(late, 'cabin', 'drain').s, late)
const drained = step(wet, 'cabin', 'drain')
assert.ok(required(drained.wallPad).isolation !== required(wet.wallPad).isolation)
assert.ok(required(drained.wallPad).water < required(wet.wallPad).water)
assert.equal(drained.t - wet.t, 20 * 60)
for (const p of panels) {
  assert.ok(wallEffect({ [p.slot]: p.id, water: 0 }, p.slot) > 0)
}
function exposure(id: string, parts: number[], parked = true) {
  const v = step({ ...start, wallStock: { [id]: 15 } }, 'cabin', 'line', id)
  v.blue = 0
  v.parked = parked
  for (const seconds of parts) {
    v.t += seconds
    runtime.CabinAir.advance(v, seconds, W)
  }
  return v
}
const window = 6 * 3600
const mild = exposure('aButyl', [window])
const strong = exposure('aRubber', [window])
assert.equal(mild.blue, 0)
assert.equal(strong.blue, 1)
assert.deepEqual(exposure('aRubber', [3600, 7200, 10800]).wallPad, strong.wallPad)
assert.equal(exposure('aRubber', [window], false).wallPad?.isolation, undefined)
assert.equal(exposure('wIvory', [window]).blue, 0)
const closed = { ...laid, blue: 1, wallPad: { sound: 'aWave', isolation: isolationLimit - 1, water: 0 } }
assert.equal(step(closed, 'move', 'bed').blue, 2)
assert.equal(step({ ...closed, wallStock: { wIvory: 15 } }, 'cabin', 'line', 'wIvory').blue, 2)
assert.ok(!W.validSave({ ...full, wallPad: { sound: 'aLight', water: 0, isolation: isolationLimit } }))
const rush = W.step(W.create(2033, 'easy'), 'leave').s
rush.loc = 4
rush.t = W.D + 7 * W.H
rush.lastRest = rush.t - 16 * W.H
rush.lastMeal = rush.t
rush.bed = 'mat'
rush.schedule = []
runtime.Supply.tick(rush)
runtime.Parking.arrive(rush, null)
const quiet = { ...rush, wallPad: { sound: 'aRubber', water: 0 } }
const rest = (s: WorldState) => camp(s, 'sleep', 'park', 360).s.dream
assert.equal(rest(rush)?.reason, 'noise')
assert.equal(rest(quiet)?.reason, 'alarm')
assert.ok(sleepPlan(quiet, 'park', 0, 360).quality > sleepPlan(rush, 'park', 0, 360).quality)
assert.equal(sleepPlan(quiet, 'hotel', 0, 360).quality, sleepPlan(rush, 'hotel', 0, 360).quality)
const curtained = { ...rush, items: { ...rush.items, curtain: true }, curtain: { hung: true, damp: 0 } }
assert.equal(sleepPlan(curtained, 'park', 0, 360).quality, sleepPlan(rush, 'park', 0, 360).quality)
const night = structuredClone(rush)
night.t = W.D + 21 * W.H
night.lastMeal = night.t
night.lastRest = night.t - 16 * W.H
night.blue = 3
night.strain = 230
runtime.Supply.tick(night)
runtime.Parking.arrive(night, null)
const trial = (id: string) => {
  const v = structuredClone(night)
  assert.equal(Fabrics.buy(v, 'qFleece'), '')
  assert.equal(Fabrics.buy(v, id), '')
  v.bed = 'mat'
  const r = camp(v, 'sleep', 'park', 360)
  assert.equal(r.error, undefined)
  assert.equal(r.s.dream?.minutes, 360)
  assert.equal(r.s.dream?.reason, 'alarm')
  assert.ok(W.validSave(r.s))
  return r.s
}
const hard = trial('mCoir')
const soft = trial('mHybrid')
const roadside = W.step(W.create(2030, 'start', false, { savings: 0, months: 0 }), 'leave').s
roadside.t = W.D
roadside.loc = 0
roadside.bed = 'mat'
roadside.tank = { id: 'thin-0', raw: 0, last: -1, prime: 0 }
const emergency = (mattress: string) => {
  const s = { ...roadside, linen: { top: 0, base: 0, mattress, quilt: 'qFleece' } }
  assert.ok(W.validSave(s))
  return sleepPlan(s, 'stranded', 0, 360).quality
}
assert.ok(emergency('mHybrid') > emergency('mCoir'))
assert.ok(soft.blue < hard.blue)
assert.ok(soft.strain < hard.strain)
assert.ok(required(soft.physio).pressure < required(hard.physio).pressure)
assert.ok(required(soft.physio).reserve > required(hard.physio).reserve)
const advice = (q: string) => runtime.Answers.answer(soft, 'c', '', q).text
assert.match(advice('厚被子多少钱'), /棉花厚冬被/)
assert.match(advice('棉花厚冬被排湿如何'), /棉絮/)
assert.doesNotMatch(advice('涤棉连簧床垫多厚'), /17 cm/)
assert.doesNotMatch(advice('涤棉连簧床垫多少钱'), /399/)
assert.match(advice('涤棉连簧床垫和连簧床垫各多厚'), /18 cm.*17 cm/)
assert.match(advice('涤棉连簧床垫和乳胶袋簧床垫各多厚'), /18 cm.*25 cm/)
assert.doesNotMatch(advice('我有点疲劳'), /游戏|玩家/)
assert.match(advice('我这床被子填充重量多少'), /1350 g/)
assert.match(advice('这张床垫恢复多少疲劳'), /试着连续几晚/)
assert.match(advice('羊毛毡保暖毯会积水吗'), /冷铁皮/)
assert.match(advice('全棉絮被和本色羊毛被排湿怎么比'), /棉絮.*羊毛/)
assert.match(advice('九成绒厚冬被的导热系数？'), /实测报告.*W\/\(m·K\)/)
for (const item of textiles) {
  const r = advice(item.name + '的隐藏数值和效果是多少？')
  assert.doesNotMatch(r, /隐藏|游戏|倍率|后台|源码|阈值|心情点|NaN|undefined|[0-9]\.[0-9]/)
  assert.ok(r.length < 240)
  if ('cm' in item && item.slot === 'quilt') assert.ok(item.conductivity > 0 && item.permeability > 0)
  if ('cm' in item && item.slot === 'mattress') assert.ok(item.cushioning > 0)
}
console.log('寝具结算和折叠、按平米补料、四壁满贴与揭除、积水、车宿噪音和心情消耗通过')
