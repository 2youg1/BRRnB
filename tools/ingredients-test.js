'use strict'
const assert = require('node:assert/strict')
require('../game/ingredients.js')
const { Ingredients: I } = globalThis
const baseBread = I.of('红豆面包')
assert.ok(baseBread.红豆 > 0 && baseBread.甜面包 > 0)
const parts = (ids) => I.of('这份菜叫什么不影响原料', { ingredients: ids })
const original = Object.freeze(['f48', 'f43', 'f20', 'f14'])
const cooked = parts(original)
assert.ok(cooked.大米 > 0 && cooked.豆腐 > 0 && cooked.甜椒 > 0)
for (const moduleName of ['power', 'cargo', 'ledger', 'incidents', 'world'])
  require('../game/' + moduleName + '.js')
const { Provisions: P, Shangnanze, Metabolism: M } = globalThis
const food = (id) => I.of('', P.item(id))
const exceptions = new Set([
  'f32',
  'd41',
  'd42',
  'd43',
  'd44',
  's18',
  'v01',
  'v02',
  'v03',
  'v04',
  'v05',
  'v06',
  'v49',
  'v50',
  'v51',
  'v61',
  'v62',
])
const gramTotal = (values) => Object.values(values).reduce((sum, g) => sum + g, 0)
let count = 0
for (const e of P.all) {
  const { name, grams, id } = e
  const values = I.of(name, e)
  assert.deepEqual(values, I.of(name), id)
  assert.deepEqual(values, parts([id]), id)
  assert.deepEqual(values, I.of('重新起名', { id }), id)
  assert.deepEqual(Object.keys(values), Object.keys(values).sort(), id)
  if (!e.nutrients || exceptions.has(id)) {
    assert.deepEqual(values, {}, id)
    continue
  }
  count++
  const total = gramTotal(values)
  assert.ok(total > 0 && total <= grams, id)
  for (const [key, g] of Object.entries(values)) {
    assert.match(key, /^\p{Script=Han}+$/u)
    assert.ok(Number.isFinite(g) && g > 0, id)
    assert.ok(!(I.staple(key) && I.seasoning(key)), key)
  }
  const half = I.of(name, { ...e, grams: grams / 2 })
  assert.equal(gramTotal(half), total / 2, id)
}
assert.equal(count, 580 - exceptions.size)
for (const [name] of Shangnanze.stalls) assert.ok(gramTotal(I.of(name)) > 0, name)
const traditional = [
  '红豆面包',
  '热汤面',
  '鱼丸汤面',
  '便当',
  '海带炖肉',
  '蒸鱼配蔬菜',
  '豆腐鸡蛋饭',
  '酸菜白肉',
  '鸡肉焗饭',
  '三色盖饭',
  '鸡蛋焖饭',
  '海带豆干烩饭',
  '萝卜蛋花汤',
  '双蛋煎饭',
  '海带萝卜汤',
  '苹果杂粮粥',
  '海带萝卜拌菜',
  '茶叶蛋',
  '小苹果',
  '热苹果水',
]
for (const name of traditional) {
  assert.ok(M.profile(name), name)
  assert.ok(gramTotal(I.of(name)) > 0, name)
}
assert.deepEqual(I.of('便当'), I.of('封装便当'))
assert.deepEqual(I.of('炒面'), I.of('', { id: 't01', name: '炒面', grams: 385 }))
assert.ok(I.of('炒面').白面 > 0)
assert.deepEqual(I.of('红豆面包'), baseBread)
assert.ok(!I.staple('甜面包') && !I.staple('方便面饼'))
for (const k of ['大米', '白面', '土豆', '全麦', '荞麦', '糙米', '杂粮', '红薯']) assert.ok(I.staple(k), k)
for (const k of ['咖喱', '火鸡辣酱', '花椒', '辣椒', '番茄酱', '蒜']) assert.ok(I.seasoning(k), k)
for (const id of ['f88', 'b11', 'b31', 'n20']) assert.ok(food(id).咖喱, id)
assert.ok(I.of('咖喱鸡排饭').咖喱 && I.of('咖喱土豆盖饭').咖喱)
for (const id of ['f33', 'f09', 'b01', 'b06', 's116']) assert.ok(food(id).鸡肉, id)
for (const id of ['f35', 'b02', 's09', 'n09']) assert.ok(food(id).牛肉, id)
for (const id of ['f24', 'b08', 'b28', 'n10', 'n25']) assert.ok(food(id).香菇, id)
assert.ok(!food('s143').牛肉)
for (const id of ['n01', 'n02', 'n03', 'n04']) assert.ok(food(id).方便面饼 && food(id).火鸡辣酱, id)
assert.ok(!food('n01').鸡肉)
for (const id of ['v10', 'v11', 'v12', 'v13', 'v45', 'v73', 'v74', 'v75'])
  assert.ok(food(id).奶茶 && !food(id).咖啡, id)
for (const id of ['s23', 'v31', 'v32', 'v33', 'v34', 'v46', 'v85', 'v86', 'v87', 'v88', 'v89'])
  assert.ok(food(id).咖啡 && !food(id).奶茶, id)
assert.ok(!food('v77').奶茶)
assert.ok(food('v77').甜茶 && food('v07').甜茶 && food('v63').甜茶)
assert.ok(food('v52').运动饮料 && food('v29').燕麦浆 && !food('v29').牛奶)
assert.ok(food('f89').蒜 && food('f89').辣椒)
for (const id of ['n24', 'n33', 'n48', 'n58']) assert.ok(!food(id).牛肉, id)
assert.ok(food('n24').牛肉风味酱 && food('n22').牛肉 && food('n22').牛肉汤)
assert.ok(food('n12').方便面饼 && food('n12').鸡蛋)
assert.ok(food('s53').糖浆 && food('s53').糯米)
assert.ok(food('v76').豆浆 && !food('v76').奶茶)
assert.ok(gramTotal(food('f43')) + gramTotal(food('f45')) < 3)
assert.ok(gramTotal(food('f44')) < 5)
assert.deepEqual(parts(original), cooked)
assert.deepEqual(parts(original.toReversed()), cooked)
assert.deepEqual(I.of('红豆面包', { id: 'f30', ingredients: ['f48', 'f14', 'f20', 'f43'] }), cooked)
assert.deepEqual(parts(['f35', 'f12', 'f35']), {
  牛肉: food('f35').牛肉 * 2 + food('f12').牛肉,
  卤汁: food('f12').卤汁,
})
assert.deepEqual(parts(['f48', 'v01', 'd44']), food('f48'))
assert.deepEqual(parts(['???', '__proto__', null]), {})
assert.deepEqual(I.of('constructor'), {})
assert.deepEqual(I.of('不存在的食物'), {})
assert.deepEqual(I.of('大米', { id: 'f48', grams: 0 }), {})
const copy = food('f35')
copy.牛肉 = -1
assert.ok(food('f35').牛肉 > 0)
console.log(
  'Ingredients',
  count,
  'flavoured portions,',
  exceptions.size,
  'neutral portions, street meals and recipe ordering passed'
)
