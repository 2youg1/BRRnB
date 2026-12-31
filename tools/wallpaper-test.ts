import assert from 'node:assert/strict'
import { panels, type WallPad } from '../src/bedding.ts'
import { firstLayeredTag } from '../src/cabin/panels.ts'
import { xyz } from '../src/cabin/fittings.ts'
import { facePoint } from '../src/cabin/layout.ts'
import { coachModel, type CoachView } from '../src/coach-model.ts'
import { wallpaperArt } from '../src/wallpaper-art.ts'

const current = { items: [], links: {}, serial: 0, pack: false }
function faces(view: CoachView, wallPad?: WallPad) {
  const {
    parts: { box },
  } = coachModel({ current, wallPad }, view)
  const strips = []
  for (let i = 0; i < box.length; i += 20) {
    const tag = box[i + 19]
    assert.ok(Number.isFinite(tag))
    if (tag < 50 || tag >= 100) continue
    const reach = (component: number) =>
      Math.abs(box[i + component] * box[i + 3]) + Math.abs(box[i + component + 8] * box[i + 11])
    strips.push({
      tag: Math.floor(tag),
      x: box[i + 12],
      y: box[i + 13],
      z: box[i + 14],
      halfX: reach(0),
      halfY: box[i + 7],
      halfZ: reach(2),
    })
  }
  return strips
}

const truck = { mode: 'truck' } as const
assert.equal(faces(truck).length, 0)
assert.equal(new Set(panels.map(wallpaperArt)).size, panels.length)
const seen = new Set<number>()
const choices = (slot: 'warm' | 'sound') => [undefined, ...panels.filter((p) => p.slot === slot).map((p) => p.id)]
for (const sound of choices('sound'))
  for (const warm of choices('warm')) {
    if (!sound && !warm) continue
    const installed = { sound, warm, water: 0 }
    const shut = faces(truck, installed)
    const tag = Math.max(...shut.map((s) => s.tag))
    assert.equal(tag >= firstLayeredTag, !!(sound && warm))
    assert.ok(!seen.has(tag), '材质索引重复')
    seen.add(tag)
    for (const face of ['L', 'R'] as const) {
      const grid = xyz(facePoint(face, 0, 0))[2]
      const side = Math.sign(grid)
      const wall = shut.filter((p) => p.z * side > 0.75 && Math.abs(p.x) < 1.22)
      const wide = wall.filter((p) => p.halfX > 0.12 && p.halfY > 0.78)
      for (let cm = -120; cm <= 120; cm++)
        assert.ok(
          wide.some((p) => Math.abs(p.x - cm / 100) <= p.halfX + 0.00001),
          face + ' 壁未铺到 ' + cm + ' cm'
        )
      const work = faces({ mode: 'surface', face }, installed)
      assert.ok(work.length)
      assert.ok(
        [...wall, ...work].every((p) => p.z * side - p.halfZ > Math.abs(grid)),
        '贴材遮住安装格'
      )
      assert.ok(
        shut.some((p) => p.x < -1.26 && p.z * side > 0.45 && p.halfY > 0.78),
        '前隔板'
      )
      for (const y of [0.24, 0.9, 1.57])
        assert.ok(
          shut.some((p) => p.x > 1.28 && p.z * side > 0.12 && Math.abs(p.y - y) < 0.01),
          '尾门横梁间漏贴'
        )
    }
    const sliding = (p: (typeof shut)[number]) => p.halfY > 0.63 && p.x < -1.3
    assert.ok(shut.some((p) => sliding(p) && Math.abs(p.z) < 0.01))
    for (const water of [0, 30, 100]) {
      const moving = faces({ ...truck, leaves: [1, 1, 1] }, { ...installed, water })
      assert.equal(moving.length, shut.length)
      assert.equal(Math.max(...moving.map((s) => s.tag)), tag)
      assert.ok(
        moving.some((p) => sliding(p) && Math.abs(p.z) > 0.5),
        '前隔门未带走内衬'
      )
      assert.ok(!moving.some((p) => p.x > 1.28 && Math.abs(p.z) < 0.75), '尾门打开后遗留贴材')
    }
  }
console.log('墙贴样品、四壁覆盖、门板开合与改装净距通过')
