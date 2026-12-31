import assert from 'node:assert/strict'
import * as Cargo from '../../src/cargo-space.ts'
import * as V from '../../src/cabin/layout.ts'
import { wiring, span } from '../../src/cabin/spans.ts'
import { stretch } from './pull.ts'
import { bill, readInventory, scrap } from './materials.ts'
import {
  type Movement,
  folded,
  foldPath,
  foldFrame,
  foldRoom,
  hinge,
  animateScene,
  playback,
} from '../../src/cabin/motion.ts'
import { initial, drink, validWater, center, distance } from '../../src/cabin/routine.ts'

function present<T>(value: T | null | undefined) {
  assert.ok(value != null)
  return value
}

function overnight(...args: Parameters<typeof V.night>) {
  const result = V.night(...args)
  assert.ok(result.timeline, result.error)
  return result
}
const add = (s: V.FitPlan, t: V.FitType, f: V.FitFace = 'L', props: Partial<V.FitItem> = {}) =>
  V.put(s, { ...V.create(s, t, f), ...props })
const make = (...types: V.FitType[]) => types.reduce((s, t) => add(s, t), V.empty())
const wire = (s: V.FitPlan, key: V.FitCircuit, opt: Partial<V.FitLink> = {}) => ({
  ...s,
  links: { ...s.links, [key]: { ...wiring(key), ...opt } },
})
const issue = (s: V.FitPlan, k: V.FitCircuit, opt: Partial<V.FitLink>) =>
  V.route(s, k, { ...wiring(k), ...opt }).error
const blank = V.empty()
assert.equal(V.cargo(blank).capacity, 4)
for (const u of [null, 0, 44]) {
  const cell = u === null ? blank : add(blank, 'cell', 'F', { u, v: 24 })
  const locker = u === null ? 'none' : u === 0 ? 'front' : 'rear'
  const plan = Cargo.plan('removed', locker, 4)
  const actual = V.cargo(cell)
  assert.equal(actual.capacity, plan.capacity)
  assert.deepEqual(
    actual.cages,
    plan.cages.map(({ x, y, w, h }) => ({ x: x * 4, y: y * 4, w: w * 4, d: h * 4, z: 0, h: 22 }))
  )
  if (u !== null) assert.equal(actual.blockers[0].tail, u === 44)
}
const duct = (z: number, error = ''): Parameters<typeof V.stock>[0] => [
  {
    key: 'duct',
    name: '风管',
    length: 32,
    pts: [
      [52, 0, z],
      [52, 32, z],
    ],
    error,
  },
]
assert.equal(V.cargo(blank, duct(22.75)).capacity, 4)
assert.equal(V.cargo(blank, duct(22.74)).capacity, 0)
assert.equal(V.cargo(blank, duct(22, '无效')).capacity, 4)
assert.equal(V.cargo(blank, duct(22)).blockers.length, 1)
assert.equal(V.validate(make(...V.names.filter((t) => t !== 'deck'))), '')
assert.match(V.validate(Object.assign({ ...blank }, { links: { light: { pins: [] } } })), /固定扣/)
assert.match(V.validate(add(blank, 'quilt', 'T', { a: 52, b: 35, u: 0, v: 0 })), /伸出/)
assert.match(
  V.validate(add(add(blank, 'quilt', 'T', { a: 52, b: 32, u: 0, v: 0 }), 'quilt', 'L', { a: 25, b: 20 })),
  /只够/
)
assert.match(V.validate(add(make('mat'), 'cell', 'F', { u: 8, v: 6 })), /床面|占了/)
assert.match(V.validate(add(blank, 'mat', 'F', { turn: 1 })), /伸出/)
assert.equal(V.validate(add(blank, 'mat', 'F', { turn: 1, fold: true })), '')
const deck = make('deck')
const loft = add(deck, 'mat', 'F', { z: 14 })
assert.equal(V.validate(loft), '')
assert.match(V.validate(V.remove(loft, 1)), /支撑/)
const raised = V.put(loft, { ...present(V.item(loft, 1)), v: 23 })
assert.equal(present(V.item(raised, 2)).z, 24)
assert.match(V.validate(raised), /床面/)
assert.equal(present(V.item(loft, 2)).z, 14)
const stack = add(add(add(blank, 'deck', 'L', { v: 11 }), 'bin', 'F', { u: 7, v: 3, z: 12 }), 'cell', 'F', {
  u: 7,
  v: 3,
  z: 19,
})
assert.equal(V.validate(stack), '')
const moved = V.put(stack, { ...present(V.item(stack, 1)), f: 'R', u: 6 })
assert.equal(V.validate(moved), '')
assert.deepEqual(V.volume(present(V.one(moved, 'cell'))), { x: 9, y: 19, z: 19, w: 8, d: 8, h: 9 })
assert.equal(V.cargo(add(blank, 'deck', 'L', { v: 22 })).capacity, 4)
assert.ok(V.cargo(add(blank, 'deck', 'L', { v: 21 })).capacity < 4)
const loose = make('mat', 'cell', 'bin')
const copy = structuredClone(loose)
assert.equal(V.cargo(loose).capacity, 0)
const stowed = present(V.stow(loose))
assert.ok(stowed.plan)
assert.equal(stowed.capacity, 3)
assert.equal(stowed.plan.items.length, 3)
assert.equal(present(V.one(stowed.plan, 'mat')).fold, true)
assert.deepEqual(copy, loose)
const cages = V.cargo(stowed.plan).cages
for (let i = 0; i < cages.length; i++) {
  for (let j = 0; j < i; j++) assert.equal(V.hits(cages[i], cages[j]), false)
  for (const o of stowed.plan.items) assert.equal(V.hits({ ...cages[i], w: 52 - cages[i].x }, V.volume(o)), false)
}
const mats = make('quilt', 'mat')
assert.equal(overnight(mats).against, true)
assert.equal(overnight(V.put(mats, { ...present(V.one(mats, 'mat')), turn: 2 })).against, false)
assert.equal(overnight(add(mats, 'quilt', 'F')).under, true)
assert.ok(V.night(stowed.plan).error)
const light = make('cell', 'lamp')
const run = V.route(light, 'light')
assert.equal(run.error, '')
assert.ok(run.drop != null && run.drop > 0)
assert.ok(present(V.route(light, 'light', { ...wiring('light'), gap: 4 }).drop) < run.drop)
assert.equal(V.route(light, 'light', { ...wiring('light'), rigid: true }).drop, 0)
assert.match(issue(light, 'light', { gap: 23, fix: 'tape' }), /承不住/)
assert.equal(issue(light, 'light', { gap: 6, fix: 'tape' }), '')
const wall = add(blank, 'quilt', 'L', { u: 8, v: 5, a: 4, b: 8 })
const anchors: [number, number, number][] = [
  [0, 0, 10],
  [10, 0, 10],
  [20, 0, 10],
]
assert.match(span(wall, 'light', wiring('light'), anchors).error, /隔热毯/)
assert.equal(
  span(wall, 'light', { ...wiring('light'), pins: [{ at: [10, 0, 10], fix: 'clip' }] }, anchors).error,
  ''
)
assert.ok(
  V.stock([
    {
      ...run,
      clamps: Array.from({ length: 25 }, () => ({
        kind: 'tape',
        at: [0, 0, 0],
        load: 0,
        issue: '',
        pinIndex: -1,
        axis: [1, 0, 0],
      })),
    },
  ]).error
)
const intake = make('fan', 'vent', 'cell', 'inlet')
for (const fix of ['tape', 'cloth', 'electric', 'clip'] as const) assert.ok(issue(intake, 'duct', { fix }))
for (const fix of ['bracket', 'clamp'] as const) assert.equal(issue(intake, 'duct', { fix }), '')
const exhaust = wire(wire(intake, 'motor'), 'duct')
assert.equal(V.condition(exhaust).working, true)
assert.equal(V.condition(exhaust, [0, 1, 0]).working, false)
assert.equal(V.condition(exhaust, [1, 0, 0]).working, true)
assert.match(present(V.night(add(exhaust, 'mat'), 'L').error), /尾气/)
assert.equal(V.condition(exhaust, [0, 0, 0], 'R').working, true)
const strip = wire(make('cell', 'strip', 'lamp'), 'light', { feed: 'strip' })
assert.equal(V.condition(strip).light, false)
const fed = wire(strip, 'supply')
assert.equal(V.condition(fed).light, true)
assert.equal(V.condition(V.remove(fed, 1)).light, false)
assert.equal(V.remove(fed, 2).links.light, undefined)
const cross = add(make('cell'), 'lamp', 'R')
const viaRoof = V.route(cross, 'light', {
  ...wiring('light'),
  fix: 'clip',
  pins: [{ at: [20, 16, 34], fix: 'clip' }],
})
assert.equal(viaRoof.error, '')
assert.ok(present(viaRoof.clamps).some((p) => p.pinIndex === 0))
assert.match(
  issue(cross, 'light', {
    pins: [
      { at: [0, 0, 34], fix: 'clip' },
      { at: [52, 0, 0], fix: 'clip' },
      { at: [0, 0, 34], fix: 'clip' },
    ],
    fix: 'clip',
  }),
  /还差/
)
const rig = { ...make('mat', 'quilt', 'cell', 'strip', 'lamp', 'heater', 'fan', 'vent', 'inlet'), pack: true }
const built = (Object.keys(V.circuits) as V.FitCircuit[]).reduce(
  (s, k) => wire(s, k, ['light', 'motor'].includes(k) ? { feed: 'strip' } : {}),
  rig
)
assert.equal(V.validate(built), '')
assert.ok(V.routes(built).every((r) => !r.error))
const night = overnight(built)
assert.equal(night.timeline.length, 9)
assert.equal(night.wh, 30)
assert.equal(night.timeline[0].lit, true)
assert.equal(night.timeline[1].lit, false)
assert.equal(night.timeline[8].warm, false)
assert.ok(night.damp < overnight(mats).damp)
assert.ok(night.hours[2] > overnight(mats).hours[2])
assert.deepEqual(overnight(structuredClone(built)), night)
assert.equal(V.validate(JSON.parse(JSON.stringify(built)) as V.FitPlan), '')
console.log('车厢通过空间、堆叠、承重、布线、进排风、过夜及收车装货检查')

const pack = make('cell')
const tooFar = add(pack, 'strip', 'L', { u: 14, v: 22 })
const supply = V.route(tooFar, 'supply')
const far = { ...supply, clamps: present(supply.clamps), short: present(supply.short) }
assert.match(far.error, /10 厘米/)
assert.equal(V.condition(wire(tooFar, 'supply')).strip, false)
assert.equal(V.circuits.supply[3], 30)
for (const t of [-1, 0, 0.14, 0.24, 0.48, 0.64, 1.5] as const) {
  const { points } = stretch(far, t)
  const length = points.reduce(
    (sum, p, i) => sum + (i ? Math.hypot(...p.map((x, k) => x - points[i - 1][k])) : 0),
    0
  )
  assert.ok(length <= 30.00001 && length > 29.999)
}
assert.notDeepEqual(stretch(far, 0.14).tip, stretch(far, 0.27).tip)
const exact = add(add(blank, 'cell', 'F', { u: 30, v: 3 }), 'strip', 'L', { u: 8, v: 28 })
assert.ok(Math.abs(V.route(exact, 'supply').length - 30) < 1e-6)
assert.equal(V.route(exact, 'supply').error, '')
assert.equal(V.route(add(pack, 'strip', 'L', { u: 18, v: 22 }), 'supply').error, '')
assert.match(V.validate(add(tooFar, 'strip', 'R')), /多余/)
const receipt = {
  schema_version: 1,
  t: 70,
  hero: '享平',
  provisions: { goods: { d91: { qty: 1 }, d76: { qty: 2 }, d93: { qty: 1 } } },
}
const owned = readInventory(receipt)
assert.equal(bill(blank, owned).byId.d76.amount, '4.8 m')
const pets = readInventory({ ...receipt, provisions: { goods: { d89: { qty: 2 }, d90: { qty: 1 } } } })
assert.equal(pets.d91, 0)
assert.equal(pets.d92, 0)
assert.equal(bill(make('strip'), owned).byId.d91.left, 0)
assert.equal(bill(blank, owned).byId.d91.left, 1)
assert.ok(bill(make('strip'), readInventory({ ...receipt, provisions: null })).message)
assert.throws(() => readInventory({ ...receipt, provisions: { goods: { d76: { qty: -1 } } } }))
const electrical = V.routes(wire(light, 'light'))
assert.deepEqual(scrap({}, electrical, electrical), {})
const used = scrap({}, electrical, [])
assert.equal(used.electric, present(electrical[0].clamps).length)
assert.equal(bill(blank, null, [], used).byId.d92.left, 20 - used.electric)
assert.deepEqual(scrap({}, V.routes(wire(intake, 'duct')), []), {})
console.log('背包通过库存、损耗、插排线长与回弹检查')

const setMode = (s: V.FitPlan, t: V.FitType, mode: number) => V.put(s, { ...present(V.one(s, t)), mode })
const cut = setMode(built, 'strip', 0)
assert.equal(V.condition(cut).light, false)
assert.equal(V.condition(cut).working, false)
assert.equal(V.condition(cut).heat, true)
assert.equal(V.condition(cut).load, 0)
assert.equal(V.condition(wire(cut, 'light', { fix: 'clip' })).light, true)
assert.match(V.validate(setMode(built, 'lamp', 2)), /开关/)
const eco = overnight(setMode(built, 'heater', 1))
assert.equal(present(eco.timeline.at(-1)).warm, true)
assert.ok(eco.pack > 500 && night.pack < 18)
assert.ok(eco.hours[1] < night.hours[1])
assert.equal(night.steps.length, 97)
const changed = overnight(built, 'none', {
  12: { modes: { heater: 0 } },
  18: { doors: [1, 1, 0] },
  19: { doors: [0, 0, 0] },
})
assert.deepEqual(changed.steps.slice(0, 12), night.steps.slice(0, 12))
assert.equal(changed.steps[12].warm, false)
assert.equal(changed.steps[12].pack, changed.steps[96].pack)
assert.equal(changed.steps[18].fan, false)
assert.equal(changed.steps[19].fan, true)
assert.ok(changed.steps[19].temp < changed.steps[18].temp)
const wet = add(add(add(built, 'boots', 'F', { u: 25, v: 15 }), 'flask'), 'mug')
assert.equal(V.validate(wet), '')
assert.ok(present(overnight(wet).steps.at(-1)).water.byBed > 10)
assert.equal(
  present(overnight(V.put(wet, { ...present(V.one(wet, 'boots')), v: 23 })).steps.at(-1)).water.byBed,
  0
)
const mug = overnight(wet, 'none', { 0: { drinks: ['fill'] }, 5: { drinks: ['sip'] } })
assert.equal(mug.steps[0].water.serving, 250)
assert.equal(mug.steps[5].water.serving, 125)
assert.equal(mug.steps[5].water.left, 250)
assert.ok(mug.steps[5].water.tea < mug.steps[0].water.tea)
assert.ok(
  present(mug.steps.at(-1)).water.wet < present(overnight(setMode(wet, 'heater', 0)).steps.at(-1)).water.wet
)
assert.equal(mug.steps[0].water.heat, 74)
const cup = initial()
assert.equal(validWater(cup), true)
assert.equal(drink(cup, 'fill'), '')
assert.ok(drink(cup, 'fill'))
assert.ok(drink(cup, 'sip'))
assert.equal(cup.serving, 250)
for (const action of ['empty', 'fill', 'empty'] as const) assert.equal(drink(cup, action), '')
assert.ok(drink(cup, 'fill'))
assert.equal(cup.left, 0)
assert.ok(V.validate({ ...wet, water: { ...cup, left: 999 } }))
const tray = add(add(add(blank, 'bin', 'F', { u: 4, v: 16 }), 'mug', 'F', { u: 5, v: 18, z: 7 }), 'flask', 'F', {
  u: 10,
  v: 18,
  z: 7,
})
const tray2 = V.put(tray, { ...present(V.one(tray, 'bin')), u: 30 })
for (const t of ['flask', 'mug'] as const)
  assert.equal(present(V.one(tray2, t)).u - present(V.one(tray, t)).u, 26)
assert.ok(distance([11, 8, 6], center(V.volume(present(V.one(tray, 'mug'))))) < 15)
assert.ok(distance([11, 8, 6], center(V.volume(present(V.one(tray2, 'mug'))))) > 15)
const mat = present(V.one(built, 'mat'))
assert.deepEqual(folded(folded(mat)), mat)
assert.equal(folded({ ...mat, turn: 2 }).u, mat.u + 24)
const jam = add(built, 'bin', 'F', { u: 6, v: 16 })
const ids = new Set<number>()
assert.equal(foldRoom(jam, mat, ids), null)
assert.ok(ids.has(present(V.one(jam, 'bin')).id) && ids.has(present(V.one(jam, 'heater')).id))
const packed = present(present(V.stow(built)).plan)
const path = present(foldPath(built, packed))
assert.equal(path.lane.v, 3)
for (let step = 0; step <= 40; step++) {
  const a = foldFrame(path, step / 40)
  const b = foldFrame(present(foldPath(packed, built)), 1 - step / 40)
  assert.ok(Math.abs(a.piece.u - b.piece.u) < 0.0001 && Math.abs(a.amount - b.amount) < 0.0001)
}
for (const i of [1, 2]) assert.ok(Math.abs(hinge(i, 1).x) < 0.001)
const shot: Movement & { water: ReturnType<typeof initial> } = {
  current: packed,
  open: true,
  water: initial(),
}
playback({ current: built }, shot, 'preview', 0)
assert.ok(animateScene(shot, 700))
assert.ok(present(shot.moving?.get(mat.id)).amount > 0)
assert.equal(animateScene(shot, 3000), false)
assert.ok(!shot.clip && !present(shot.moving).size)
console.log('开关、分档供暖、开门失温、湿靴、倒水、床头取物、翻折避让和时间回溯通过')

const rotatedCell = (set: number) => V.put(tooFar, { ...present(V.one(tooFar, 'cell')), turn: set })
for (const [turn, port] of [
  [0, [45, 10, 9]],
  [1, [44, 5, 9]],
  [2, [49, 4, 9]],
  [3, [50, 9, 9]],
] as const) {
  assert.deepEqual(V.route(rotatedCell(turn), 'supply').pts[0], port)
}
const insulatedCup = add(wet, 'quilt', 'F', { u: 8, v: 16, a: 5, b: 4 })
assert.equal(V.validate(insulatedCup), '')
const measureTemp = (s: V.FitPlan) => overnight(s, 'none', { 0: { drinks: ['fill'] } }).steps[4].water.tea
assert.ok(measureTemp(insulatedCup) > measureTemp(wet))
const conserve: Parameters<typeof V.night>[2] = {
  0: { drinks: ['fill'] },
  4: { drinks: ['sip'], doors: [1, 1, 0], modes: { heater: 1 } },
  6: { drinks: ['sip'], doors: [0, 0, 0] },
}
const repeat = overnight(wet, 'none', conserve)
assert.deepEqual(repeat, overnight(wet, 'none', structuredClone(conserve)))
assert.equal(repeat.steps[4].water.serving, 125)
assert.equal(repeat.steps[6].water.serving, 0)
assert.equal(repeat.steps[6].water.left, 250)
assert.equal(repeat.steps[6].watts, 114)
console.log('储能箱四向插口、保温层、分时饮水及物资守恒检查通过')
