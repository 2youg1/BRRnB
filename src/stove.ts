import { reject } from './rejection.ts'
import { D, H, end as winterEnd, when } from './calendar.ts'
import {
  isMode,
  isCooking,
  type State,
  type CookMeal,
  type Cooking,
  type CookingApi as Api,
  type Facilities,
  type Mode,
  type Lunch,
} from './kitchen-state.ts'
import type { createKitchen } from './kitchen'
import type { createPlatform } from './platform'
import type { createPantry } from './pantry'
import type { Good, Lot } from './grocer-state'
type Services = Facilities & {
  Kitchen: ReturnType<typeof createKitchen>
  Platform: Pick<ReturnType<typeof createPlatform>, 'food'>
  Pantry: Pick<ReturnType<typeof createPantry>, 'byLabel' | 'condition'>
  Moisture: {
    ensure(s: State, api: Api): NonNullable<State['cabin']>
    deposit(c: NonNullable<State['cabin']>, amount: number): void
  }
}
type Part = {
  id: string
  i: number
  e: Good
  raw: boolean
  egg: boolean
  oil: boolean
  rinse: boolean
  knife: boolean
  delicate: boolean
  spice: boolean
  rice: boolean
  dense: boolean
  base: number
  where: 'tray' | 'block' | 'pot' | 'box'
  cut: '' | 'thin' | 'thick'
  clean: boolean
  poured: number
  cooked: number
  packed: number
}
type Cell = { cell: true; plugged: boolean; fed: boolean; used: number; singe: number; extra: number }
export type Pot = {
  cell?: false
  tap: boolean
  pan: boolean
  steam: boolean
  wash: boolean
  food: Part[]
  oil?: Part
  mark: number
  retain: number
  left: number
  used: number
  water: number
  drawn: number
  grease: number
  baseOil: number
  dirty: number
  lined: boolean
  covered: boolean
  fire: number
  heat: number
  singe: number
  stuck: number
  stirred: number
  spill: number
  overlap: number
  extra: number
  slots: number[]
  turned: boolean
  hot: number
  wet: boolean
  brushed: number
}
type Board = Cell | Pot
function assert(ok: unknown, text?: string): asserts ok {
  if (!ok) reject(text || '手里的东西放错了。')
}
export function createStove(services: Services) {
  const pace = 4200
  const int = (n: unknown, lo: number, hi: number) =>
    typeof n === 'number' && Number.isSafeInteger(n) && n >= lo && n <= hi

  const outside = (q: Cooking) => q.mode === 'pot' || q.mode === 'pan'
  const offset = (q: Cooking) => (q.prep || 0) + (q.stage ? Math.ceil((q.min - q.prep) / 2) : 0)
  const deadline = (q: Cooking) => q.start + (q.min + (q.extra || 0)) * 60
  const lots = (s: State) =>
    (s.pantry?.lots || [])
      .filter((l) => l.until > s.t && services.Kitchen.ingredients(services.Provisions.item(l.key)))
      .sort(services.Pantry.byLabel)
  const label = (l: Lot) =>
    [
      services.Provisions.item(l.key)?.name,
      '第 ' + l.id + ' 批 ×' + l.qty,
      l.red ? '临期签' : '',
      '标至 ' + when(l.printed),
      services.Pantry.condition(l),
    ]
      .filter(Boolean)
      .join(' · ')
  const byBatch = (s: State, selected: number[]) =>
    selected.map((id) => s.pantry?.lots.find((l) => l.id === id)?.key)
  const lunches = (s: State) => [
    ...services.Kitchen.boxes(s).map((r) => ({ ...r, key: 'k' + r.id })),
    ...services.Platform.food(s)
      .filter((r) => r.heat !== '小菜')
      .map((r) => ({ ...r, key: 'p' + r.id })),
  ]
  const source = (s: State, key: string): Lunch | undefined =>
    (key[0] === 'p' ? s.platform?.food : s.kitchen?.boxes)?.find((r) => String(r.id) === key.slice(1))
  function food(id: string, i: number, mode: Mode): Part {
    const e = services.Provisions.item(id)
    assert(e, '没有这样的食材。')
    const tap = mode === 'tap'
    const oil = ['f43', 'f85', 'f91', 'f200'].includes(id)
    const raw = e.group === '生鲜'
    const egg = raw && e.name.includes('蛋')
    const leaf = ['叶菜瓜果', '香辛料'].includes(e.group) || (e.group === '水果' && !/杯|片|盒/.test(e.name))
    const rice = e.group === '干粮' || id === 'f48'
    const dense = services.Kitchen.dry(e) || e.group === '冷冻'
    const root = /土豆|芋头|薯|藕|萝卜|南瓜|山药|笋/.test(e.name)
    const rinse = !tap && (leaf || rice || root) && !/末|丝/.test(e.name)
    const knife =
      !tap &&
      (leaf || (raw && !egg) || root || /豆腐|牛腱|火腿|鸡胸|豆干/.test(e.name)) &&
      !/末|丝|片|馅|圈|块|肉丸|豆腐泡|虾|蛋/.test(e.name)
    const delicate = leaf && !root
    const spice = services.Kitchen.flavor(e) && !knife
    const base = tap
      ? e.kind === 'drink'
        ? 2
        : 4
      : spice
        ? 1
        : dense
          ? 12
          : (raw && !egg) || root
            ? 9
            : delicate
              ? 3
              : 5
    const part = { id, i, e, raw, egg, oil, rinse, knife, delicate, spice, rice, dense, base }
    return { ...part, where: 'tray', cut: '', clean: false, poured: 0, cooked: 0, packed: -1 }
  }
  const need = (l: Part) => Math.max(1, l.base - Number(l.cut === 'thin') * (l.base > 5 ? 3 : 1))
  const ready = (l: Part) => l.cooked >= need(l)
  const floppy = (l: Part) => l.delicate && l.cooked > need(l) + 9
  const at = (p: Pot, where: Part['where']) => p.food.filter((l) => l.where === where)
  const block = (p: Pot) => p.food.find((l) => l.where === 'block')
  const pending = (l: Part) => (l.rinse && !l.clean ? '冲洗' : l.knife && !l.cut ? '切开' : '')
  function texture(l: Part) {
    if (l.where === 'box') return '盛好'
    if (l.where !== 'pot')
      return (
        pending(l) ||
        (l.cut === 'thin'
          ? '薄片'
          : l.cut
            ? '大块'
            : l.egg
              ? '磕蛋'
              : services.Kitchen.canned(l.e)
                ? '开罐'
                : l.clean
                  ? '洗净'
                  : '下料')
      )
    if (floppy(l)) return '发蔫'
    if (ready(l)) return l.rice ? '透亮' : l.delicate ? '碧绿' : l.spice ? '化开' : '熟了'
    if (l.cooked) return l.egg ? '流心' : l.dense ? '夹芯' : '半生'
    return l.egg ? '蛋清' : l.dense ? '还硬' : l.raw ? '还生' : '刚下'
  }
  function create(q: Cooking): Board {
    if (q.kind === 'cell') return { cell: true, plugged: false, fed: false, used: 0, singe: 0, extra: 0 }
    const tap = q.mode === 'tap',
      pan = q.mode === 'pan',
      steam = q.kind === 'steam',
      wash = q.kind === 'wash'
    const left = q.min - offset(q) - (q.kind ? 1 : 2)
    const foodRows = q.ids?.map((id, i) => food(id, i, q.mode)) || []
    const oil = foodRows.find((l) => l.oil)
    const retain = q.kind ? 0 : services.Kitchen.blend(q.ids, q.mode).water
    const mark = steam
      ? 150 + 50 * Math.ceil(q.count / 2)
      : tap
        ? Math.ceil(retain / 50) * 50
        : pan || wash
          ? 0
          : foodRows.some((l) => l.dense)
            ? 400
            : 300
    const p: Pot = {
      tap,
      pan,
      steam,
      wash,
      food: foodRows,
      oil,
      mark,
      retain,
      left,
      used: 0,
      water: 0,
      drawn: 0,
      grease: 0,
      baseOil: 0,
      dirty: 0,
      lined: (!q.kind && !!q.vessel) || tap,
      covered: false,
      fire: 0,
      heat: q.kind ? 18 : q.residual ? 36 : q.cold ? 4 : 18,
      singe: 0,
      stuck: 0,
      stirred: 0,
      spill: 0,
      overlap: 0,
      extra: 0,
      slots: Array<number>(q.count || 0).fill(0),
      turned: false,
      hot: 0,
      wet: false,
      brushed: 0,
    }
    if (q.stage) {
      p.water = p.drawn = mark
      p.heat = tap ? 87 : 82
      p.grease = p.baseOil = foodRows.reduce((n, r) => n + (r.oil ? r.e.grams : 0), 0)
      for (const l of foodRows) {
        l.where = 'pot'
        l.clean = true
        if (l.oil) l.poured = l.e.grams
        if (l.knife) l.cut = 'thick'
        l.cooked = Math.ceil(l.base / 2)
      }
    }
    return p
  }
  const loaded = (p: Pot) => p.slots.every((n) => n === 2)
  const middle = (q: Cooking) => Math.floor((q.min - 1) / 2)
  const canTurn = (p: Pot, q: Cooking) => !p.turned && p.used >= middle(q)
  const heatName = (p: Pot) =>
    p.singe >= 4
      ? '冒黑烟'
      : p.stuck >= 4
        ? '粘底'
        : p.pan && p.heat >= 98
          ? '油烟直冒'
          : !p.pan && !p.tap && p.heat >= 99
            ? p.covered
              ? '顶盖'
              : '翻滚'
            : p.heat >= 82
              ? p.pan
                ? '滋啦响'
                : '冒白汽'
              : p.heat >= 62
                ? p.pan
                  ? '油纹散开'
                  : '细泡'
                : p.heat >= 30
                  ? '温了'
                  : '冷锅'
  function minute(p: Pot, q: Cooking, turning: boolean) {
    p.used++
    p.left--
    if (p.steam) {
      p.hot++
      if (canTurn(p, q) || !p.left) p.fire = 0
      return
    }
    const breeze = !q.kind && outside(q) && !q.sheltered ? 2 : 0
    const rise = [0, 5, 11, 19][p.fire] + (p.covered ? 3 : 0) - breeze - Number(p.water > p.mark + 60) * 2
    const cap = [0, 78, 92, 112][p.fire] + Number(p.covered) * 4 - breeze
    if (p.tap) p.heat = Math.max(35, p.heat - (p.covered ? 2 : 4))
    else p.heat = p.heat > cap ? Math.max(cap, p.heat - (p.covered ? 6 : 11)) : Math.min(cap, p.heat + rise)
    const boiling = !p.tap && p.heat >= 99
    const dry = !p.pan && p.water < p.retain
    const pieces = at(p, 'pot')
    if (p.heat >= 63 && !dry) for (const l of pieces) l.cooked += boiling ? 2 : 1
    if (!p.pan && !p.tap && p.heat >= 80) {
      const loss = boiling ? (p.covered ? 24 : 19) : p.covered ? 1 : 3
      p.water = Math.max(0, p.water - loss)
      if (p.covered && boiling) p.spill++
    }
    if (turning || p.heat < 68) p.stuck = 0
    else if (p.pan || dry) p.stuck++
    const oil = p.baseOil >= 5
    if ((dry && p.heat >= 77) || (p.pan && boiling) || (p.pan && p.stuck > (oil ? 6 : 4))) p.singe++
    if (p.spill && p.spill % 3 === 0 && p.covered && boiling) p.singe++
    if (!p.left || p.singe >= 6) p.fire = 0
  }
  function spend(p: Pot, q: Cooking, n: number, turning = false) {
    for (let j = 0; j < n && p.left && p.singe < 6; j++) {
      if (p.steam && !p.fire) break
      minute(p, q, turning)
    }
  }
  const packIssue = (p: Pot, l: Part[]) => {
    if (p.covered) return '锅盖还没揭。'
    if (!p.lined) return '先把饭盒展开，衬好盒底。'
    if (!l.length) return '锅里还没有东西。'
    const unready = l.find((r) => !ready(r))
    if (unready) return unready.e.name + '没熟透。'
    if (at(p, 'pot').some((r) => r.raw && !ready(r))) return '锅里有没熟透的生鲜，先别盛。'
    if (p.water < p.retain) return '汤收干了，先补点水润开锅底。'
    if (!p.stirred) return p.tap ? '用筷子把底下的结团搅开。' : '锅底还粘着一层，先翻匀。'
    if (p.fire && l.length === at(p, 'pot').length && !at(p, 'tray').length && !block(p))
      return '盛最后一勺前，先关火。'
    return ''
  }
  const simmering = (p: Pot) =>
    p.fire &&
    !p.tap &&
    !p.pan &&
    !p.steam &&
    p.covered &&
    p.heat >= 62 &&
    p.heat < 99 &&
    p.water >= p.retain &&
    at(p, 'pot').length > 0
  function apply(p: Board, q: Cooking, a: string, b: string) {
    assert(typeof a === 'string' && typeof b === 'string' && b.length <= 12, '手里没拿稳。')
    if (p.cell) {
      if (a === 'plug' && !b) {
        assert(!p.plugged, '插头已经插好了。')
        p.plugged = true
      } else if (a === 'feed') {
        assert(p.plugged && !p.fed && b === String(q.id), '先插好电源线。')
        p.fed = true
        p.used = q.min
      } else assert(false, '充电座只接独立储能箱。')
      return
    }
    const index = /^[0-7]$/.test(b) ? Number(b) : -1
    const l = p.food[index]
    const board = block(p)
    const work = (minutes = 1) => {
      if (!p.fire) return
      const parallel = simmering(p)
      const before = p.used
      spend(p, q, minutes)
      if (parallel && p.heat < 99) p.overlap += p.used - before
    }
    if (p.wash) {
      if (a === 'wet' && !b) {
        assert(!p.wet, '已经泡开了。')
        p.wet = true
        p.used = 3
      } else if (a === 'rub') {
        assert(p.wet, '先打开龙头，把锅底泡软。')
        assert(index >= 0 && index < 4 && !(p.brushed & (1 << index)), '这边已经擦亮了。')
        p.brushed |= 1 << index
        p.used += Math.floor((q.min - 4) / 4)
      } else assert(false, '百洁布在水池边。')
      p.left = q.min - 1 - p.used
      return
    }
    if (a === 'pour') {
      const n = Number(b)
      assert(!p.covered, '盖子没揭开，水都要泼出来了。')
      assert(int(n, 50, 500) && n % 50 === 0 && String(n) === b, '量杯每小格 50 mL。')
      assert(p.drawn + n <= 500, '量杯没那么多水了。')
      assert(!p.pan || (n <= 100 && p.water + n <= 100), '炒锅只能沿锅边淋一点水。')
      if (p.pan) assert(!p.fire && p.heat < 63 && !p.grease, '锅热、有油，都别往里浇水。')
      p.water += n
      p.drawn += n
      p.heat = p.tap ? 96 : Math.max(7, p.heat - Math.floor(n / 22))
      if (p.tap && at(p, 'pot').length && p.left) p.fire = 1
      if (p.steam && p.water > p.mark + 50) p.water = p.mark + 50
    } else if (a === 'cover' && !b) {
      if (p.steam && !p.covered) assert(loaded(p), '蒸格还有空位，先放好盒饭。')
      if (p.steam && p.fire) assert(false, '先关气，等汽散开。')
      p.covered = !p.covered
    } else if (a === 'flame') {
      assert(index >= 0 && index <= 3 && index !== p.fire, '火已经在这一档。')
      assert(!index || p.left, '定时器跳了，火已经断了。')
      if (p.tap) assert(index <= 1 && p.drawn && at(p, 'pot').length, '先放料、注热水。')
      if (p.steam) {
        assert(index <= 1 && p.covered && loaded(p) && !canTurn(p, q), '看一下蒸笼的盖子和转盘。')
        assert(p.water >= p.mark, '先往底槽注水，水位还不到刻线。')
      }
      assert(!index || p.water || p.grease || at(p, 'pot').length, '空锅别干烧。')
      p.fire = index
    } else if (a === 'watch' || a === 'tick') {
      assert(p.left && p.fire, '火停了。')
      const n = Number(b)
      if (a === 'watch') assert(index >= 1 && index <= 5, '发条每次最多拧五分钟。')
      else assert(b === '1', '定时器卡住了。')
      spend(p, q, n)
    } else if (p.steam) {
      if (a === 'vent' || a === 'load') {
        const vent = a === 'vent'
        assert(
          index >= 0 && index < p.slots.length && p.slots[index] === (vent ? 0 : 1),
          vent ? '透气口已经揭开。' : '饭盒先揭开一角。'
        )
        assert(!p.covered, '先揭开蒸笼。')
        p.slots[index]++
      } else if (a === 'turn' && !b) {
        assert(canTurn(p, q), '先把第一面蒸热。')
        assert(!p.covered, '揭开蒸笼，戴上隔热手套转半圈。')
        p.turned = true
      } else assert(false, '看一下蒸格。')
    } else if (a === 'extend' && !b) {
      assert(!p.left && !p.extra && !p.tap, '这一轮还没收火，或已经续过了。')
      p.extra = p.left = 6
    } else if (a === 'rinse' || a === 'board') {
      assert(l && l.where === 'tray', '这份料不在盘子里。')
      assert(!board, '砧板上还有东西。')
      assert(p.dirty !== 2, '切过生鲜，先把砧板洗净。')
      if (a === 'rinse') {
        assert(l.rinse && !l.clean, '这份不用过水。')
        l.clean = true
      } else assert(l.knife && !l.rinse, '蔬菜和米要先过水。')
      l.where = 'block'
      work()
    } else if (a === 'cut') {
      assert(board?.knife && !board.cut && (b === 'thin' || b === 'thick'), '刀下没放整料。')
      board.cut = b
      p.dirty = board.raw ? 2 : 1
      work(b === 'thin' ? 2 : 1)
    } else if (a === 'scour' && !b) {
      assert(!board && p.dirty, '先把砧板上的料挪开。')
      p.dirty = 0
      work()
    } else if (a === 'drop' || a === 'oil') {
      const packet = a === 'oil' && /^([0-3])-([1-9]\d*)$/.exec(b)
      const part = packet ? p.food[+packet[1]] : a === 'oil' ? p.oil : l
      assert(a !== 'oil' || part?.oil, '手里这份不是油。')
      assert(!p.covered, '先揭盖，别往盖子上倒。')
      assert(part && ['block', 'tray'].includes(part.where), '这份料已经下锅。')
      assert(!pending(part), part.e.name + '还要' + pending(part) + '。')
      if (part.oil) {
        const left = part.e.grams - part.poured
        const amount = packet ? packet[2] : b
        const n = a === 'oil' ? Number(amount) : left
        assert(int(n, 1, left) && (a !== 'oil' || String(n) === amount), '油袋只剩 ' + left + ' 克。')
        if (!at(p, 'pot').length) p.baseOil += n
        p.grease += n
        part.poured += n
        if (part.poured < part.e.grams) return
        p.oil = p.food.find((v) => v.oil && v.poured < v.e.grams) || part
      }
      part.where = 'pot'
      if (p.tap && p.water && p.left) p.fire = 1
      if (!p.tap && part.dense) p.heat = Math.max(5, p.heat - 8)
      if (part.spice) part.cooked = 1
    } else if (a === 'stir' && !b) {
      assert(!p.covered && at(p, 'pot').length, '揭开锅盖再翻动锅里的料。')
      p.stirred++
      p.stuck = 0
      work(2)
    } else if (a === 'line' && !b) {
      assert(!p.lined, '盒底已经撑开。')
      p.lined = true
      work()
    } else if (a === 'pack') {
      const pieces = b === 'all' ? at(p, 'pot') : l?.where === 'pot' ? [l] : []
      const reason = packIssue(p, pieces)
      assert(!reason, reason)
      for (const part of pieces) {
        part.where = 'box'
        part.packed = p.used
      }
      if (at(p, 'pot').length) work()
    } else assert(false, '手边没有这样的东西。')
  }
  function replay(q: Cooking) {
    const p = create(q)
    for (const action of q.turns || []) {
      assert(action.length === 2, '锅灶记录缺了一页。')
      apply(p, q, ...action)
    }
    return p
  }
  function errors(p: Pot) {
    return (
      p.singe +
      Number(p.spill > 0) +
      Number(p.spill > 2) +
      Number(p.water > p.mark + 60) +
      Number(p.pan && !!p.oil && !p.baseOil) +
      Number(p.food.some(floppy)) +
      Number(p.stuck > 3)
    )
  }
  const saved = (p: Pot) => (p.extra || !p.overlap ? 0 : Math.min(4, p.left, p.overlap))
  function cooling(p: Pot) {
    return Math.max(0, ...p.food.map((l) => (l.packed < 0 ? 0 : p.used - l.packed)))
  }
  function taste(p: Pot) {
    if (p.singe) return '锅底发苦。撇开焦皮，剩下的都盛起来了。'
    if (p.spill) return '锅盖顶得直响，汤漫出去半圈。'
    if (p.water > p.mark + 60) return '多出来的汤沥掉了，味有点淡。'
    if (p.food.some(floppy)) return '菜叶煮得软塌塌的。夹起来还能看见筋。'
    if (p.pan && p.oil && !p.baseOil) return '油都浮在面上，筷子一夹就打滑。'
    if (cooling(p) > 6) return '先盛的那边已经不冒热气了。'
    if (p.tap) return '盖纸一折，刚好卡在杯沿。'
    if (p.food.some((l) => l.cut === 'thin')) return '片片都挂着汁儿。刚好铺满盒底。'
    if (p.pan) return '贴锅的那面金黄。铲子一推，整片就松开了。'
    return '掀开一条缝，热气扑到脸上。'
  }
  function open(s: State, a: string, b: string, api: Api): boolean {
    assert(!s.cooking && !s.labor && !s.vendor?.shift && !s.asleep, '先把手里的事忙完。')
    if (a === 'hire') {
      assert(
        typeof b === 'string' && /^(tap|van|pan|pot|bench)(-[1-9]\d{0,15}){1,4}$/.test(b),
        '把这一锅用的料放在托盘里。'
      )
      const [mode, ...ids] = b.split('-')
      assert(isMode(mode))
      services.Kitchen.start(s, mode, ids.map(Number), api)
      if (s.cooking) interrupted(s, s.cooking, api)
    } else if (a === 'dock') {
      const q = services.Kitchen.charge(s)
      assert(!q.reason, q.reason)
      assert(String(q.fee) === b, '先看充电座上标的价钱。')
      s.cooking = {
        kind: 'cell',
        mode: 'bench',
        zone: s.loc,
        start: s.t,
        id: ++services.Kitchen.ensure(s).serial,
        min: q.min,
        base: services.Provisions.ensure(s).cells,
        turns: [],
        clock: 0,
      }
    } else if (a === 'steam' || a === 'soak') {
      const wash = a === 'soak'
      const row = wash ? null : lunches(s).find((x) => x.key === b)
      const q = wash ? services.Kitchen.wash(s) : row?.reheat
      assert(q && !q.reason, q?.reason || '这份现在不能回热。')
      if (wash) assert(String(q.fee) === b, '看一下清洁剂的价钱。')
      if (q.fee) api.counter(s, wash ? '洗锅 · 清洁剂' : '共享灶 · 饭盒回热', q.fee)
      if (wash) {
        if ('soap' in q && q.soap) services.Provisions.take(s, 'd35')
        if ('paper' in q && q.paper) services.Provisions.take(s, 'd36')
        if ('scrub' in q && q.scrub) services.Resale.use(s, 'd34', api)
      }
      const kitchen = services.Kitchen.ensure(s)
      s.cooking = {
        ...(wash
          ? { kind: 'wash' as const }
          : { kind: 'steam' as const, key: b, count: row && 'qty' in row ? row.qty : 1 }),
        mode: 'bench',
        zone: s.loc,
        start: s.t,
        id: ++kitchen.serial,
        min: q.min,
        turns: [],
        clock: 0,
      }
    } else assert(false, '请把东西拿到灶台上。')
    return true
  }
  function interrupted(s: State, q: Cooking, api: Api) {
    if (!s.cooking) return true
    const grid = services.Disruption.grid(s)
    let why = ''
    if (q.kind === 'wash') {
      if (grid.water < 0.45) why = '水管只剩一线水。锅没洗完。'
    } else if (q.kind === 'steam' && (source(s, q.key)?.expires ?? 0) <= deadline(q))
      why = '这盒饭的标期撑不到铃响了。'
    else if (outside(q) && services.Kitchen.closure(s)) why = '风雪扑进灶位，炉子熄了。'
    else if (
      q.mode === 'bench' &&
      (grid.power < 0.42 ||
        grid.water < 0.48 ||
        services.Winter.kitchen(s).locked ||
        (q.kind === 'steam' && grid.fuel < 0.42))
    )
      why = '共享灶停供，锅凉了。'
    else if (
      q.mode === 'van' &&
      (s.parking?.hold ||
        services.Garage.model(s) === 'none' ||
        services.Moisture.liquid(s.cabin) >= 85 ||
        (s.cabin?.trim ?? 0) >= 70)
    )
      why = '车边断电，电煮锅停了。'
    if (why) {
      delete s.cooking
      api.note(s, '灶位停用', why)
    }
    return !!why
  }
  function advance(s: State, q: Cooking, min: number, api: Api) {
    if (!min) return
    if (q.kind === 'wash') api.advance(s, min, 'handling')
    else services.Kitchen.elapsed(s, min, q.mode, api)
    interrupted(s, q, api)
  }
  function extension(s: State, q: CookMeal) {
    const fuel = outside(q),
      cell = q.mode === 'van'
    const cost = fuel ? '燃料 8 格' : cell ? '储能 8 格' : '¥2'
    const end = deadline(q) + 360
    const reason =
      end > winterEnd || end >= q.limit || (!cell && end % D > (fuel ? 20 : 21) * H)
        ? '续火来不及收锅。'
        : fuel && (s.provisions?.fuel ?? 0) < 8
          ? '燃料不够。'
          : cell && (s.provisions?.cells ?? 0) < 8
            ? '储能不足。'
            : !fuel && !cell
              ? services.Kitchen.payment(s, 2)
              : ''
    return { reason, cost }
  }
  function close(s: State, q: Cooking, p: Board, api: Api) {
    if (p.cell) {
      assert(q.kind === 'cell' && p.fed, '按下开关，等表针走完再拔。')
      delete s.cooking
      api.note(s, '储能箱', '补了 ' + (services.Provisions.ensure(s).cells - q.base) + ' 格。与手机分开计电。')
      return
    }
    if (p.wash) assert(p.brushed === 15, '锅底还有油印。')
    else if (p.steam) assert(p.turned && !p.left && !p.covered && loaded(p), '等整笼热透，揭盖再取。')
    else {
      assert(!p.fire, '先关火。')
      assert(!p.dirty, '砧板还沾着菜汁，先洗干净。')
      assert(
        p.food.every((l) => l.where === 'box'),
        '还有料在外面。'
      )
    }
    if (q.mode === 'van') {
      if (!q.stage && p.used < Math.ceil((q.min - q.prep) / 2)) mist(s, p, api)
      if (p.left && !p.extra) mist(s, p, api)
    }
    advance(s, q, (deadline(q) - s.t) / 60 - saved(p), api)
    if (q.mode === 'van' && s.cooking) services.Kitchen.ensure(s).warm = s.t + 45 * 60
    if (!s.cooking) return
    if (q.kind === 'wash') {
      services.Kitchen.ensure(s).soil = 0
      api.note(s, '洗完了', '锅底露出一圈磨亮的金属。')
    } else if (q.kind === 'steam') {
      const row = source(s, q.key)
      if (row && row.expires > s.t) {
        row.reheated = s.t
        row.hotUntil = Math.min(row.expires, s.t + 20 * 60)
        api.note(s, '共享灶 · 饭盒回热', '盒盖又冒起水汽。小票上盖了「已回热」的章。')
      }
    } else services.Kitchen.finish(s, p, api)
    delete s.cooking
  }
  function work(s: State, a: string, b: string, api: Api): boolean {
    const q = s.cooking
    assert(q, '这次已经停下。')
    if (a === 'stop') {
      assert(b === String(q.id), '这次已经停下。')
      if (q.kind === 'cell') {
        const p = replay(q)
        if (p.cell && p.fed) close(s, q, p, api)
        else delete s.cooking
        return true
      }
      delete s.cooking
      api.advance(s, 2)
      api.note(s, '中途收锅', q.kind ? '已经付过的费用不退。' : '食材和已用的耗材都没有退回。')
      return true
    }
    const p = replay(q)
    if (a === 'seal') {
      assert(b === String(q.id), '这锅已经收了。')
      close(s, q, p, api)
      return true
    }
    assert(a !== 'tick' && (q.turns?.length || 0) < 192, '手里的活太杂，收锅再来。')
    if (!q.turns) {
      q.turns = []
      q.clock = 0
    }
    if (a === 'clock') {
      const ms = Number(b)
      assert(!p.cell && p.fire && int(ms, 1, pace) && String(ms) === b, '这灶没开火。')
      q.clock = (q.clock ?? 0) + ms
      if (q.clock < pace) return true
      q.clock -= pace
      a = 'tick'
      b = '1'
    }
    const before = p.used
    apply(p, q, a, b)
    if (a === 'extend') {
      assert(!q.kind)
      const plan = extension(s, q)
      assert(!plan.reason, plan.reason)
      if (outside(q)) services.Provisions.ensure(s).fuel -= 8
      else if (q.mode === 'van') services.Provisions.ensure(s).cells -= 8
      else api.counter(s, '共享灶 · 续火', 2)
      q.extra = 6
    }
    q.turns.push([a, b])
    if (p.cell) {
      if (a === 'feed') {
        const quote = services.Kitchen.charge(s)
        assert(!quote.reason, quote.reason)
        api.counter(s, '独立储能箱 · 充电', quote.fee)
        api.advance(s, q.min)
        if (s.cooking) services.Provisions.ensure(s).cells += quote.qty
      }
      return true
    }
    const half = Math.ceil((q.min - (q.prep ?? 0)) / 2)
    if (q.mode === 'van' && !q.stage && before < half && p.used >= half) mist(s, p, api)
    advance(s, q, p.used - before, api)
    if (!s.cooking) return true
    if (q.mode === 'van' && !p.left && before !== p.used) {
      mist(s, p, api)
      interrupted(s, q, api)
    }
    if (p.singe >= 6) {
      delete s.cooking
      api.note(s, '这锅没成', '焦味钻进袖口。锅底一层黑，食材已经清掉。')
    }
    return true
  }
  function mist(s: State, p: Pot, api: Api) {
    const c = services.Moisture.ensure(s, api)
    c.temp = Math.min(70, c.temp + 1.25)
    services.Moisture.deposit(c, (c.vent ? 2 : 6) + Math.min(4, p.spill))
    c.trim = Math.min(100, c.trim + (c.vent ? 1 : 3))
    services.Kitchen.ensure(s).warm = s.t + 45 * 60
  }
  function valid(s: State): boolean {
    if (s.kitchenShift !== undefined) return false
    const q = s.cooking
    if (!q || (q.kind === undefined && q.turns === undefined)) return true
    if (
      !isCooking(q) ||
      !q.turns ||
      q.turns.length > 192 ||
      !int(q.clock, 0, pace - 1) ||
      q.zone !== s.loc ||
      q.id !== s.kitchen?.serial ||
      !int(q.start, 0, s.t) ||
      deadline(q) > winterEnd
    )
      return false
    if (q.kind !== undefined) {
      if (
        q.mode !== 'bench' ||
        q.stage !== undefined ||
        q.ids !== undefined ||
        q.prep !== undefined ||
        q.extra !== undefined
      )
        return false
      if (q.kind === 'steam') {
        if (
          typeof q.key !== 'string' ||
          !/^[pk][1-9]\d*$/.test(q.key) ||
          !int(q.count, 1, 8) ||
          q.min !== 7 + 3 * (q.count - 1)
        )
          return false
        const row = source(s, q.key)
        if (
          !row ||
          row.hotUntil > q.start ||
          row.reheated !== undefined ||
          ('qty' in row ? row.qty : 1) !== q.count ||
          deadline(q) >= row.expires
        )
          return false
        if (
          'sku' in row
            ? Number(row.sku.slice(-1)) >= 2
            : services.Kitchen.blend(row.ids, row.mode).kind === 'drink'
        )
          return false
      } else if (q.kind === 'cell') {
        if (
          !int(q.base, 0, 359) ||
          !services.Provisions.has(s, 'd17') ||
          q.key !== undefined ||
          q.count !== undefined ||
          ![35, 38, 41, 43, 44, 49, 50, 53, 58, 65, 68, 73].includes(q.min) ||
          q.clock
        )
          return false
      } else if (
        q.kind !== 'wash' ||
        ![10, 13, 16, 19].includes(q.min) ||
        !s.kitchen?.soil ||
        q.count !== undefined
      )
        return false
    } else {
      if (
        q.count !== undefined ||
        !Array.isArray(q.ids) ||
        q.ids.length > 4 ||
        (q.batches === undefined) !== (q.sheltered === undefined) ||
        deadline(q) >= q.limit
      )
        return false
      if (
        q.batches !== undefined &&
        (!Array.isArray(q.batches) ||
          q.batches.length !== q.ids.length ||
          new Set(q.batches).size !== q.ids.length ||
          !q.batches.every((n) => int(n, 1, s.pantry?.serial ?? 0)) ||
          typeof q.sheltered !== 'boolean' ||
          q.stage ||
          q.score ||
          q.last)
      )
        return false
    }
    try {
      const p = replay(q)
      if (
        p.cell &&
        (q.kind !== 'cell' ||
          s.provisions?.cells !== (p.fed ? Math.min(360, q.base + 180) : q.base) ||
          (!p.fed && q.min !== services.Kitchen.charge(s).min))
      )
        return false
      return p.singe < 6 && (q.extra ?? 0) === p.extra && s.t === q.start + (offset(q) + p.used) * 60
    } catch {
      return false
    }
  }
  const act = (s: State, a: string, b: string, api: Api) => services.Kitchen.act(s, 'kitchen', a, b, api)
  return Object.freeze({
    lots,
    label,
    byBatch,
    lunches,
    source,
    at,
    block,
    need,
    ready,
    pending,
    floppy,
    texture,
    replay,
    deadline,
    extension,
    heatName,
    canTurn,
    loaded,
    errors,
    cooling,
    saved,
    simmering,
    taste,
    packIssue,
    open,
    work,
    act,
    valid,
    pace,
  })
}
