import { bedHeight } from './bedding.ts'
import { end } from './calendar.ts'
import { cage as shape, blocks } from './cargo-space.ts'
import { dockActions } from './dock-state.ts'
import type {
  DockBoard,
  DockBox,
  DockCageAction,
  DockDeck,
  DockJob,
  DockKit,
  DockPlan,
  DockServices,
  DockStage,
  DockState,
  DockStep,
  DockTag,
  DockTurn,
  DockVehicle,
} from './dock-state'
import { deckConflict, fitDeck, refitDeck } from './fit-space.ts'
import { canRearrange, handlingMinutes, isMove, relocate } from './handling.ts'
import type { Gear } from './handling'
import { reject } from './rejection.ts'

export function guard(ok: unknown, reason = '这趟货和台账对不上。'): asserts ok {
  if (!ok) reject(reason)
}
export const nat = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0
export const handling = (count: number) => 7 + 9 * count
export const marks = ['左', '中', '右'] as const
const tags = ['一卸', '二卸', '三卸'] as const
const kinds = [
  '轴承',
  '冰鲜',
  '行李',
  '橱柜',
  '行李',
  '展板',
  '焊材',
  '床垫',
  '杂志',
  '空箱',
  '行李',
  '样机',
  '行包',
  '面粉',
  '旧衣',
  '票据',
  '座套',
  '工装',
  '胶条',
  '藤椅',
  '教材',
  '苹果',
  '温箱',
  '屏幕',
]
const kits: Record<string, DockKit> = {
  fish: ['冰筐', '冰盖', 'fish', '冰盖压着筐沿。蓝布会吸水，抬完摸摸底下。'],
  clean: ['床单', '枕套', 'linen', '上下各四包。洗净的和退回来的分开走。'],
  lock: ['铝箱', '封条', 'case', '核过箱号再贴封条。到站连笼交，别拆。'],
  move: ['家什', '护角', 'move', '一笼一块地。先扣好四个角，漆面怕刮。'],
  supply: ['补货箱', '周转筐', 'box', '批发库的大箱在下，小筐在上。按柜号交。'],
}
function kit(j: DockJob): DockKit {
  if (j.type === 'print') return ['印刷品纸箱', '防雨套', 'cover', '纸箱一碰水就塌。雨套的口得朝下。']
  if (j.type === 'icebox') return kits.fish
  if (j.type === 'move' && j.from === 3) return ['纸箱', '防雨套', 'cover', '纸箱一碰水就塌。雨套的口得朝下。']
  if (j.type === 'outer') {
    const name = kinds[j.from]
    const bag = [2, 4, 10, 12].includes(j.from)
    const soft = [7, 14, 16].includes(j.from)
    const sheet = [3, 5, 18, 19, 23].includes(j.from)
    const metal = [0, 6, 11, 15, 17].includes(j.from)
    if (bag) return [name, '小件袋', 'bag', '小包搁在上层，手柄都留在外头。']
    if (soft) return [name, '套布', 'linen', '每筐都要罩住。露个边，落地就蹭黑了。']
    if (sheet) return [name, '护角', 'move', '按号扣护角，立着的别放倒。']
    if (metal) return [name, '封条', 'case', '每箱都有对号的封条。收货台要验。']
    return [
      name,
      j.from === 13 ? '篷布' : '箱盖',
      j.from === 21 ? 'apple' : j.from === 13 ? 'cover' : 'box',
      '盖严了再上车，风口的雪往里灌。',
    ]
  }
  return Object.hasOwn(kits, j.type) ? kits[j.type] : kits.supply
}

type Floor = Pick<DockDeck, 'length' | 'width' | 'bed' | 'locker' | 'rack' | 'obstacles'>
type Placement = {
  boxes: readonly (DockBox | null)[]
  plan: Floor & { load: readonly Pick<DockTag, 'number'>[] }
}

const outside = '有一角还在车外。'
function inside({ length, width }: Floor, r: DockBox) {
  return r.x >= 0 && r.y >= 0 && r.x + r.w <= length && r.y + r.h <= width
}

export function tension(p: DockBoard, i: number) {
  const r = p.boxes[i]
  guard(r)
  const { number, ring } = p.plan.load[i]
  return (number + r.x + r.y + r.w + ring) % 3
}

export function slack(p: DockBoard, i: number) {
  return p.bands[i] !== p.plan.load[i].ring || (p.ratchet && p.teeth[i] !== tension(p, i))
}

export function snag(p: DockBoard) {
  let nearest = -1
  let edge = -1
  for (const [i, r] of p.boxes.entries()) {
    if (r && r.x + r.w > edge && slack(p, i)) {
      edge = r.x + r.w
      nearest = i
    }
  }
  return nearest
}

export function stage(p: DockBoard): DockStage {
  if (p.done) return 'done'
  if (p.jam >= 0) return 'jam'
  if (p.shut) return 'close'
  if (!p.open) return 'gate'
  const finish = p.ratchet ? 'shut' : 'close'
  if (p.drop) return p.landed < p.boxes.length ? 'land' : p.damp ? 'scrape' : p.mat ? 'roll' : finish
  if (!p.mat) return 'mat'
  if (p.tops.includes(false)) return 'stack'
  if (p.boxes.includes(null)) return 'push'
  return p.bands.includes(-1) || (p.ratchet && p.teeth.includes(-1)) ? 'tie' : finish
}

const known = new Set<string>(dockActions)
function isStep(row: unknown): row is DockStep {
  if (!Array.isArray(row)) return false
  const fields: readonly unknown[] = row
  const [action, value, delay] = fields
  if (typeof value !== 'string' || value.length > 12) return false
  if (action === 'move') return row.length === 3 && isMove(value) && nat(delay)
  return row.length === 2 && typeof action === 'string' && known.has(action)
}

type Result = [minutes: number, reply: string]
export function createDockRules(services: DockServices) {
  function makePlan(s: DockState, gear: Gear, vehicle: DockVehicle): DockPlan {
    const j = s.job
    guard(j)
    if (j.type === 'print')
      guard(j.from === 4 && j.to === 3 && j.count === 1 && /^(?:[1-9]\d?|100):print:4$/.test(j.id))
    else guard(j.count === 2 || j.count === 3)
    const draw = services.stream(s.seed, 'dock.tags', j.id, j.to)
    const start = 10 + draw(74)
    const rank = Array.from({ length: j.count }, (_, i) => i)
    for (let i = rank.length - 1; i > 0; i--) {
      const k = draw(i + 1)
      ;[rank[k], rank[i]] = [rank[i], rank[k]]
    }
    const offset = (draw(j.count) + 1) % j.count
    const load = rank.map((n, i) => ({
      rank: n,
      tag: tags[n],
      number: start + i * 5 + draw(4),
      ring: draw(3),
      lid: (i + offset) % j.count,
    }))
    const deck = fitDeck(vehicle, gear.bed, gear.locker, j.count, s.retrofit?.rail, s.fitout)
    const height = bedHeight(s.linen)
    const conflict = deckConflict(deck, gear.bed, height)
    guard(!conflict, conflict)
    const wet = j.rig?.wet ?? false
    return { ...deck, ...(height ? { bedHeight: height } : {}), load, kit: kit(j), wet, stain: draw(2) }
  }
  function fresh(s: DockState): DockBoard {
    guard(s.job)
    const { bed, locker } = s.job.rig || s
    const gear = { bed, locker }
    const vehicle = services.vehicle(s)
    const cfg = makePlan(s, gear, vehicle)
    const n = cfg.load.length
    if (n === 1 || cfg.obstacles) guard(s.job.rig)
    return {
      gear,
      vehicle,
      rail: s.retrofit?.rail,
      plan: cfg,
      boxes: Array<DockBox | null>(n).fill(null),
      tops: Array<boolean>(n).fill(false),
      bands: Array<number>(n).fill(-1),
      ratchet: !!s.job.rig,
      teeth: Array<number>(n).fill(-1),
      damp: cfg.wet,
      landed: 0,
      jam: -1,
      open: false,
      shut: false,
      mat: false,
      done: false,
      drop: false,
      spent: 0,
      reply: '',
    }
  }

  function blocked(p: Pick<Placement, 'boxes'>, i: number) {
    const r = p.boxes[i]
    guard(r)
    return p.boxes.findIndex((b) => b && b.x >= r.x + r.w && blocks(r, b))
  }

  function obstacle(p: Placement, r: DockBox) {
    const { bed, locker, rack, obstacles, load } = p.plan
    if (blocks(r, bed)) return '这边蹭着寝具了。'
    if (blocks(r, rack)) return '笼角撞在电源尾架上。'
    if (blocks(r, locker)) return '这条线上有工具箱，推不过去。'
    if (obstacles) for (const stop of obstacles) if (blocks(r, stop)) return '笼角碰到了' + stop.name + '。'
    const index = p.boxes.findIndex((box) => blocks(r, box))
    return index < 0 ? '' : load[index].number + ' 号笼挡着。'
  }

  function fit(p: Placement, r: DockBox) {
    return inside(p.plan, r) ? obstacle(p, r) : outside
  }

  function positions(p: Placement, turn: DockTurn) {
    const spots: DockBox[] = []
    const { w, h } = shape(0, 0, turn)
    for (let x = 0; x <= p.plan.length - w; x++) {
      for (let y = 0; y <= p.plan.width - h; y++) {
        const r = shape(x, y, turn)
        if (!obstacle(p, r)) spots.push(r)
      }
    }
    return spots
  }

  function apply(p: DockBoard, row: unknown): DockStep {
    guard(!p.done && isStep(row))
    const [minutes, reply] = change(p, row)
    p.spent += minutes
    p.reply = reply
    return row
  }

  function play(p: DockBoard, rows: unknown) {
    guard(Array.isArray(rows) && rows.length <= end / 60)
    for (const row of rows) apply(p, row)
  }

  function change(p: DockBoard, [action, value, delay]: DockStep): Result {
    const step = stage(p)
    const count = p.plan.load.length
    if (action === 'move') {
      guard(canRearrange(p, step), '这会儿腾不出手。')
      guard(delay === 0 || services.drawerDelay(delay))
      guard(value !== 'bed' || !p.plan.fittedMat, '三折床垫得回车厢里挪。')
      const gear = relocate(p.gear, value)
      const deck = refitDeck(p.vehicle, gear.bed, gear.locker, count, p.rail, p.plan)
      const conflict = deckConflict(deck, gear.bed, p.plan.bedHeight)
      guard(!conflict, conflict)
      Object.assign(p.plan, deck)
      p.gear = gear
      const moved =
        value === 'bed'
          ? services.bedName(gear.bed)
          : '工具箱搬到了' + (gear.locker === 'front' ? '车头' : '尾门')
      return [handlingMinutes(delay), moved + '。']
    }
    if (action === 'open') {
      guard(!value && step === 'gate', step === 'jam' ? '有东西抵住了锁舌。' : '门已经掀到头了。')
      p.open = true
      return [p.drop && count > 1 ? 4 * count - 6 : 2, '尾门撑住了。两根气撑里有一根慢半拍。']
    }
    if (action === 'wipe' || action === 'scrape') {
      const peel = action === 'scrape'
      guard(p.damp && step === (peel ? 'scrape' : 'mat'), '垫布下面没有积水。')
      guard(value === String(p.plan.stain), '刮板上没沾到水。')
      p.damp = false
      return peel ? [4, '撬开贴住的布角，把底下的水刮出车厢。'] : [1, '刮水板推到车外，鞋跟踩上去不打滑了。']
    }
    if (action === 'mat') {
      guard(!value && step === 'mat', '先腾出整块地板。')
      p.mat = true
      return [
        p.plan.wet ? 2 : 3,
        p.damp ? '垫布盖过了水印，鞋底下吱地响了一声。' : '防潮垫布拉平了。两边的钢轨都露在外面。',
      ]
    }
    if (action === 'roll') {
      guard(!value && step === 'roll', '还有货压着垫布。')
      p.mat = false
      return [count === 1 ? 1 : 3, '把布角从锁眼旁抽了出来，卷回门边。']
    }
    if (action === 'shut') {
      guard(!value && step === 'shut', p.drop ? '货还没有交清。' : '还有货没固定好。')
      p.open = false
      p.shut = true
      return [p.drop ? 2 : 1, '尾门抵住门框，锁舌还露着红漆。']
    }
    if (action === 'reopen') {
      guard(!value && p.shut && !p.drop, '这趟货已经卸完。')
      p.open = true
      p.shut = false
      return [2, '尾门重新架起来了，蹲下还能摸到织带。']
    }
    if (action === 'close') {
      guard(!value && step === 'close', p.drop ? '货还没有交清。' : '还有货没固定好。')
      p.done = true
      return [
        p.ratchet ? 1 : p.drop ? 3 : 2,
        p.drop ? '锁舌落好了。收货人伸手递过回单。' : '门闩落下，运单夹进遮阳板。',
      ]
    }
    return handleCage(p, step, action, value)
  }

  function handleCage(p: DockBoard, step: DockStage, action: DockCageAction, value: string): Result {
    const { load } = p.plan
    const count = load.length
    guard(/^[0-2](?:\.(?:0|[1-9]\d?)){0,3}$/.test(value))
    const [i, x, y, turn]: (number | undefined)[] = value.split('.').map(Number)
    guard(i !== undefined)
    const box = load[i]
    guard(box)
    const name = box.number + ' 号'
    if (action === 'stack') {
      guard(step === 'stack' && x !== undefined && x < count && y === undefined && !p.tops[i], '这笼已经齐了。')
      guard(load[x].lid === i, '上件的号码和笼签不同，拿错了。')
      p.tops[i] = true
      return [3, name + '的' + p.plan.kit[1] + '就位。']
    }
    if (action === 'push') {
      guard(
        step === 'push' && !p.boxes[i] && x !== undefined && y !== undefined && (turn === 0 || turn === 1),
        '还没腾出位置。'
      )
      const r = shape(x, y, turn)
      guard(inside(p.plan, r), outside)
      const why = obstacle(p, r)
      if (why) return [2, why + '货笼又退回了台边。']
      p.boxes[i] = r
      return [4, name + '推入货厢，' + (turn ? '横' : '纵') + '向落脚。']
    }
    const canTie = p.open && !p.drop && (step === 'tie' || step === 'shut' || step === 'close')
    if (action === 'tie') {
      guard(canTie && x !== undefined && x <= 2 && y === undefined && p.bands[i] !== x, '这道带子现在挂不上。')
      p.bands[i] = x
      if (p.ratchet) {
        p.teeth[i] = -1
        return [1, name + (x === box.ring ? '的挂钩进了白漆环。压下棘轮。' : '的织带绕偏了，挂钩没对上白漆。')]
      }
      return [2, name + (x === box.ring ? '的白线压住了刻口，带子绷紧了。' : '的织带还有余量，空出了一截白线。')]
    }
    if (action === 'cinch') {
      guard(
        p.ratchet && canTie && p.bands[i] >= 0 && x !== undefined && x <= 2 && y === undefined,
        '先把挂钩拉到环上。'
      )
      guard(x !== p.teeth[i], '棘爪就在这道齿上。')
      guard(x <= tension(p, i), '箱沿已经压弯。往回松一齿。')
      p.teeth[i] = x
      return [1, name + (slack(p, i) ? '的织带还有余量，手指能伸进去。' : '棘爪咬住，织带平平地贴在箱面上。')]
    }
    guard(x === undefined)
    if (action === 'nudge') {
      guard(step === 'jam' && p.jam === i, '先看清锁边的号码。')
      p.jam = -1
      return [5, '抵住' + name + '滑出来的箱角，腾出锁舌。']
    }
    if (action === 'pull') {
      guard(!p.drop && p.boxes[i], '推车上已经有这笼了。')
      guard(p.bands[i] === -1, '先松开这道织带。')
    } else if (action === 'free') {
      guard(p.open && p.boxes[i] && p.bands[i] !== -1 && !p.done, '这道带子已经收了。')
      p.bands[i] = p.teeth[i] = -1
      return [2, name + '的棘轮松了。带头卷回车帮。']
    } else {
      guard(step === 'land', '这会儿还不能交货。')
      guard(p.bands[i] === -1, '织带还绷着，先扳开棘轮。')
      guard(box.rank >= p.landed, '这笼已经交了。')
      if (action === 'park') guard(p.boxes[i], '已经在黄线里了。')
    }
    if (p.boxes[i]) {
      const front = blocked(p, i)
      guard(front < 0, (load[front]?.number || '') + ' 号挡在外边。')
    }
    if (action === 'land') {
      const due = load.find((b) => b.rank === p.landed)
      guard(due)
      guard(box === due, '收货人正等 ' + due.number + ' 号。别的先放黄线里。')
      p.landed++
      p.boxes[i] = null
      return [count === 1 ? 4 : 6, name + '交到收货台，' + (p.landed === count ? '最后一笼了。' : '换下一张签。')]
    }
    p.boxes[i] = null
    return [4, name + (p.drop ? '拉到黄线内暂放。' : '拉回推车。')]
  }

  return { shape, makePlan, fresh, blocked, fit, positions, apply, play }
}
