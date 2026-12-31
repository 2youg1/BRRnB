import type { GarageState as State, Ui, Actions, Cursor, MotorsShift, DealerCheck, Body } from './garage-state'
import type { SeedApi } from './state'
import type { GarageApi } from './garage'
import type { MotorpoolApi } from './motorpool'
import { required, recentPurchase } from './garage-state.ts'
import { onTrack, isGear, TestTrack } from './test-track.ts'
import { assertRule } from './rejection.ts'
type Dependencies = {
  WorldSeed: SeedApi
  Garage: GarageApi
  Motorpool: MotorpoolApi
  W: { forecast(s: State): { sky: string; storm: boolean } }
  Parking: { impounded(s: State): boolean; arrive(s: State, target: null, api: Actions): void }
  Frost: { impaired(s: State): boolean }
  Metabolism: { locked(s: State): boolean }
  Solvency: { deadline(s: State): number }
}
const milkVan = 'm15'
type Detail = Record<string, [string, string, string[], boolean] | [string, string]>

type Settlement = Pick<Actions, 'assert' | 'note' | 'L'>
export function createMotors(deps: Dependencies) {
  const desk = (s: State) => s.loc === 0 || s.loc === 4
  const opens = (s: State) => s.t % 86400 >= 28800 && s.t % 86400 < 64800
  const stop = (s: State) =>
    s.parking?.hold || deps.Parking.impounded(s)
      ? '原车还在保管点，取车后再来。'
      : s.loaded
        ? '先把货交给收货人。'
        : ''
  const meeting = (s: State) => {
    const x = deps.Garage.appointment(s)
    return x?.where === s.loc ? x.id : ''
  }
  const location = (s: State) => (s.loc === 4 ? '东站棚场' : '北岸车行')
  function link(s: State, ui: Ui) {
    if (s.parking?.hold || (!desk(s) && !meeting(s))) return ''
    return ui.row(
      'nav:motors',
      desk(s) ? location(s) + ' · 寄售场' : '北泽寄售 · 见卖家',
      (meeting(s) ? '看车 · 试开 · 议价' : '挂牌 · 收购 · 换车') + '　08:00–18:00',
      opens(s) ? '进场' : '已收车',
      'truck'
    )
  }
  const depot = (s: State, id: string) => s.garage?.checks?.[id]
  const isBody = (id: string): id is Body => Object.hasOwn(deps.Garage.fleet, id)
  function vehicle(s: State, id: string) {
    const p = deps.Motorpool.card(s, id)
    if (p) return p
    assertRule(isBody(id))
    const v = deps.Garage.stock(s, id)
    return {
      ...v,
      ...required(deps.Motorpool.batch(id)),
      id,
      name: deps.Garage.fleet[id].name,
      story: deps.Garage.fleet[id].seller,
      clue: deps.Garage.fleet[id].tag,
      last: v.receipt,
      checked: s.garage?.checked.includes(id) ? 2 : 0,
    }
  }
  const serial = (s: State, id: string) => (isBody(id) ? s.garage?.sales[id] || 0 : 0)
  const int = (v: number, low: number, high: number) => Number.isSafeInteger(v) && v >= low && v <= high
  const unique = (array: (string | number)[], keys: (string | number)[]) =>
    Array.isArray(array) &&
    array.length <= keys.length &&
    array.every((k, i) => keys.includes(k) && array.indexOf(k) === i)
  const near = (p: ReturnType<typeof vehicle>) => p.health < 0.69 || p.wear >= 0.48
  const tag = (n: number) => String(n).padStart(2, '0')
  function detail(s: State, id: string) {
    const p = vehicle(s, id)
    const rand = deps.WorldSeed.stream(s.seed, 'motors.bay', id, serial(s, id))
    const year = 2030 - (p.wear >= 0.5 ? 7 : 1) - rand(3)
    const code = tag(1 + rand(51)) + tag(year % 100)
    const patch = rand(4) === 0 || p.door >= 4 || p.trim >= 52
    const plate = String(1030 + rand(8800))
    const key = rand(3)
    const hooks = [0, 1, 2].map((i) => (Number(plate) + (i - key) * 10).toString())
    const side = rand(2) ? 1 : -1
    const seam = (p.door >= 4 ? 8 : p.door >= 2 ? 5 : 3) + rand(2)
    const noise = near(p) ? (p.drive === 'electric' ? 'fan' : 'knock') : 'quiet'
    const curl =
      p.drive === 'electric' ? '嗒。继电器合上，风扇转得很匀。' : '突、突、突。水杯里的波纹一圈套一圈。'
    const details: Detail = {
      plate: ['铭牌', '右铆钉下面压着半根红线。车架尾号 ' + plate + '。'],
      tyre: [
        '前胎',
        '胎侧四位压印 ' +
          code +
          '，前两位是周，后两位是年份。' +
          (year < 2025 ? '胶边有一圈小裂口。' : '胶边还有几根毛刺。'),
        ['近几年换的', '用了五年以上'],
        year < 2025,
      ],
      paint: [
        '旧漆',
        patch ? '门中间的倒影拐了个弯，胶条上有细碎的白漆点。' : '灯管的倒影从头到尾连成一条直线，胶条乌黑。',
        ['漆面平顺', '补过漆'],
        patch,
      ],
      seam: [
        '尾门缝',
        '上沿 3 毫米，下沿 ' +
          seam +
          ' 毫米。' +
          (p.door >= 4 ? '门闩合上又弹开了。' : '关上时，听见一声清脆的响。'),
        ['一扣就合', '锁扣回弹'],
        p.door >= 4,
      ],
      lining: [
        '内衬',
        (p.trim >= 52 ? '手背压出一圈水。' : '指节敲在夹板上，声音很脆。') +
          (p.odor ? '掀开垫布，一股陈腥味冲出来。' : '鼻子贴近只闻见一点橡胶味。'),
        ['没有积味水印', '潮湿或有积味'],
        p.trim >= 52 || !!p.odor,
      ],
      motor: [
        '冷启动',
        noise === 'quiet'
          ? curl
          : noise === 'knock'
            ? '突、嗒嗒、突。油门松开，金属声又响了。'
            : '嗒。冷却风扇忽快忽慢，仪表灯跟着发颤。',
        ['运转平顺', '有异响'],
        noise !== 'quiet',
      ],
    }
    const sticker = id === milkVan && (!s.garage?.milkSticker || s.motorsShift?.tool?.sticker === true)
    return { p, plate, hooks, key, side, seam, patch, code, noise, details, sticker }
  }
  const spots = { plate: [33, 48], tyre: [23, 72], paint: [56, 44], seam: [89, 53], lining: [72, 30] }
  const fields = ['tyre', 'paint', 'seam', 'lining']
  function locate(value: unknown, photo = false) {
    if (typeof value !== 'string' || !/^\d{1,3}\.\d{1,3}$/.test(value)) return ''
    const [x, y] = value.split('.').map(Number)
    return (
      Object.entries(photo ? frames : spots).find(
        ([, [a, b]]) => Math.hypot(x - a, (y - b) * 0.6) <= (photo ? 9 : 8)
      )?.[0] || ''
    )
  }
  const tools: Record<string, [string, number, number, number]> = {
    plate: ['沿铆钉之间擦开污泥。', 23, 47, 31],
    tyre: ['顺着轮胎边沿，用粉笔轻擦四位压印。', 22, 61, 15],
    paint: ['从左边斜照胶条，灯管的倒影移到门中间时停下。', 16, 53, 2],
    seam: ['从门把顶端往下压，听锁舌有没有回弹。', 68, 27, 2],
    lining: ['从下沿向上掀开灰毡，看看夹板下面。', 49, 81, 2],
  }
  const cursor = (k: string) => ({ x: tools[k][1], y: tools[k][2], progress: 0 })
  const reveal = (k: string, tool: Cursor) => tool.progress === tools[k][3]
  function stroke(k: string, tool: Cursor, x: number, y: number) {
    tool.x = x
    tool.y = y
    if (reveal(k, tool)) return
    if (k === 'plate' || k === 'tyre') {
      const stamp =
        k === 'plate'
          ? [
              [28, 47],
              [39, 47],
              [50, 47],
              [61, 47],
              [72, 47],
            ]
          : [
              [29, 57],
              [42, 50],
              [55, 45],
              [68, 44],
            ]
      for (const [j, [a, b]] of stamp.entries())
        if (Math.abs(x - a) <= 9 && Math.abs(y - b) <= 14) tool.progress |= 1 << j
    }
    if (k === 'paint' && y >= 25 && y <= 73) {
      if (x < 35) tool.progress = 1
      if (x >= 45 && x <= 62 && tool.progress === 1) tool.progress = 2
    }
    if (k === 'seam' && Math.abs(x - 68) <= 13) {
      if (y < 42) tool.progress = 1
      if (y > 60 && tool.progress === 1) tool.progress = 2
    }
    if (k === 'lining' && x >= 22 && x <= 76) {
      if (y > 65) tool.progress = 1
      if (y < 40 && tool.progress === 1) tool.progress = 2
    }
  }
  function examine(u: MotorsShift, text: string, details: Detail, api: Actions) {
    api.assert(u.spot && typeof text === 'string' && text.length < 440, '手电没有对准车。')
    const pieces = text.split('/')
    api.assert(pieces.length <= 48, '慢一点，手电没跟上。')
    for (const sample of pieces) {
      api.assert(/^\d{1,3}\.\d{1,3}$/.test(sample), '手在车外。')
      const [x, y] = sample.split('.').map(Number)
      api.assert(x <= 100 && y <= 100, '手在车外。')
      stroke(u.spot, required(u.tool), x, y)
    }
    u.reply = reveal(u.spot, required(u.tool)) ? details[u.spot][1] : tools[u.spot][0]
  }
  const marked = (v: DealerCheck) => fields.every((f) => Object.hasOwn(v.notes, f))
  function newCheck(s: State, id: string) {
    const p = vehicle(s, id)
    const checks = (required(s.garage).checks ??= {})
    checks[id] ??= { serial: serial(s, id), legacy: p.checked === 2, notes: {}, proof: [], cut: 0, counter: 0 }
  }
  function discount(s: State, id: string, cap: number) {
    const v = depot(s, id)
    return !v || v.legacy ? cap : Math.min(v.cut, cap)
  }
  function ceiling(p: ReturnType<typeof vehicle>) {
    if (p.checked !== 2) return 0
    if ('claim' in p) {
      const gap = p.claim - p.actual
      const n = gap < 10 ? 0 : Math.min(9, Math.floor(gap / 4))
      return Math.min(p.asking - 500000, Math.round((p.asking * n) / 100000) * 1000)
    }
    const issues = Number(p.door >= 4) + Number(p.trim >= 52) + Number(p.odor > 0) + Number(near(p))
    return Math.min(p.asking - 500000, issues * 11500)
  }
  function maximum(p: ReturnType<typeof vehicle>, v: DealerCheck) {
    const cap = ceiling(p)
    if (!v.proof.length) return 0
    const issue = near(p) || p.door >= 4 || p.trim >= 52 || p.odor || p.wear >= 0.5
    return !issue || v.proof.length > 1 ? cap : Math.floor(cap / 2000) * 1000
  }
  function concession(d: ReturnType<typeof detail>, k: string) {
    if (k === 'tyre') return '“' + d.code + '……我光顾着看胎纹了。这一对得换，我认。”'
    if (k === 'paint') return '“那块？准是压线喷的。怪我没问细，这儿我认。”'
    if (k === 'seam') return '“您轻点摔。下边开到了' + d.seam + '毫米，锁舌得调，我认。”'
    if (k === 'lining')
      return d.p.odor
        ? '“别往外抖了。还说柠檬片管用呢，清洗钱我认。”'
        : '“这里冻得硬邦邦的，开了暖风才渗水。这个我认。”'
    if (k === 'motor')
      return d.noise === 'fan'
        ? '“风扇忽快忽慢，连灯都跟着闪。您耳朵真好，我认。”'
        : '“凉车就这么响，我听着也犯怵。行，异响我认。”'
    return '“行，白纸黑字。咱们谈谈零头。”'
  }
  function argue(s: State, u: MotorsShift, a: string, b: string, api: Actions) {
    const v = required(depot(s, u.id))
    const d = detail(s, u.id),
      { p, details } = d
    api.assert(p.checked === 2 && !v.legacy, '车主只认验车单。')
    if (a === 'point') {
      api.assert(b === 'report' || Object.hasOwn(v.notes, b), '笔记本上没有这一项。')
      api.assert(!v.proof.includes(b), '车主已经认下这条了。')
      const match = b === 'report' ? !!ceiling(p) : v.notes[b] === 1 && details[b][3]
      if (match) {
        v.proof.push(b)
        u.reply = concession(d, b)
      } else
        u.reply =
          b === 'report'
            ? '“复验跟我报的没差多少，真不能再少了。”'
            : v.notes[b] === 0
              ? '“您自己还在这条上写了「' + required(details[b][2])[0] + '」。再看看？”'
              : '“再看看笔记，这条可不能往我车上安。”'
    } else {
      const cut = Number(b) * 100
      api.assert(
        typeof b === 'string' && /^[1-9]\d{0,2}$/.test(b) && cut > v.cut && cut % 500 === 0,
        '得另报个价。'
      )
      const max = maximum(p, v)
      if (!max || max <= v.cut) {
        u.reply = v.proof.length
          ? v.cut
            ? '“这一条已经算进去了。”'
            : '“纸上是这么写的。可当初开价就已经让了。”'
          : '“要抹这么多，拿张单子给我看看？”'
      } else if (cut > max) {
        v.counter = max
        u.reply = '“把我这壶茶也算上？最多给您抹 ¥' + max / 100 + '。”'
      } else {
        v.cut = cut
        v.counter = 0
        u.reply = '“抹掉 ¥' + cut / 100 + '。先写在您那联上。”'
        api.note(s, '车主改价 · ' + p.name, '要价改为 ¥' + (p.asking - cut) / 100 + '。')
      }
    }
    api.advance(s, 1)
  }

  const deposit = 10000
  const driveStop = (s: State) =>
    deps.Metabolism.locked(s)
      ? '喝过酒，车主收起了试车钥匙。'
      : deps.Frost.impaired(s)
        ? '手冻得握不住方向盘，先去暖暖。'
        : ''
  function bond(s: State, u: MotorsShift, api: Actions) {
    api.pay(s, '试车保证金', deposit / 100)
    const row = required(s.l.entries.at(-1))
    row.motorKey = u.id
    u.trial = { bond: row.id, brake: false, notch: 0, road: 0 }
  }
  function refund(s: State, u: MotorsShift, api: Settlement) {
    const old = s.l.entries.find((row) => row.id === u.trial?.bond)
    api.assert(
      old?.motorKey === u.id &&
        old.amount === -deposit &&
        api.L.post(
          s.l,
          'motors/return/' + old.id,
          '退还试车保证金',
          deposit,
          s.t,
          -(old.notes || 0),
          old.channel
        ),
      '钥匙牌和押金联没对上。'
    )
    api.note(s, '试车钥匙', '保证金 ¥100 已原路退回。')
  }
  function service(s: State, title: string, api: Actions) {
    const { id, trial } = required(s.motorsShift)
    assertRule(trial)
    const refund = required(s.l.entries.at(-1))
    const cost = deps.Motorpool.is(id) ? 2800 : 3200
    const cash = Math.min(refund.notes || 0, cost)
    const channel = cash === cost ? 'paper' : cash ? 'mix' : 'mobile'
    api.assert(
      refund.id === 'motors/return/' + trial.bond &&
        api.L.post(s.l, 'motors/check/' + trial.bond, title, -cost, s.t, -cash, channel),
      '没对上押金联，复验还没有结账。'
    )
    required(s.l.entries.at(-1)).motorService = { id, serial: serial(s, id) }
  }
  function route(s: State, id: string) {
    const { p, side } = detail(s, id)
    const snow = deps.W.forecast(s)
    return TestTrack.course(p, side, snow.sky === '小雪' || snow.storm)
  }
  function track(s: State, u: MotorsShift, a: string, b: string, api: Actions) {
    const t = required(u.trial),
      c = t.car
    api.assert(onTrack(t) && c && t.road < 4, '先记下启动的动静，停稳以后再交钥匙。')
    const old = t.road,
      faults = c.faults,
      elapsed = Math.floor(c.ticks / 900)
    if (c.hit) {
      api.assert(a === 'recover', '按下双闪，等师傅帮你挪车。')
      u.reply = TestTrack.recover(t, route(s, u.id))
    } else if (c.spill === 1) {
      api.assert(a === 'wipe', '玻璃上都是水珠，拨一下雨刷。')
      c.spill = 2
      u.reply = '刮片擦过玻璃，杯子终于放稳了。'
    } else if (a === 'gear') {
      api.assert(isGear(b), '挡位不对。')
      api.assert(!c.speed && c.foot === 'b', '踩刹车停稳，再换挡。')
      u.reply = TestTrack.shift(t, b)
    } else {
      const input = TestTrack.parse(b)
      api.assert(a === 'clock' && input, '试车操作没对上。')
      u.reply = TestTrack.drive(t, route(s, u.id), ...input) || u.reply
    }
    const time = (t.road - old) * 3 + c.faults - faults + Math.floor(c.ticks / 900) - elapsed
    if (time) api.advance(s, time)
  }
  function trial(s: State, u: MotorsShift, a: string, b: string, api: Actions) {
    const t = u.trial
    const v = required(depot(s, u.id))
    const problem = driveStop(s)
    api.assert(!problem, problem)
    if (a === 'borrow') {
      const p = vehicle(s, u.id)
      api.assert(
        !t && u.key && marked(v) && p.checked < 2 && (v.paper || p.checked === 1),
        '先对好钥匙、旧票和车身记录。'
      )
      bond(s, u, api)
      u.reply = '“踩住刹车，先通电。听一听，凉车不会哄人。”'
      return
    }
    api.assert(t, '先领一把试车钥匙。')
    if (a === 'brake') {
      api.assert(!t.brake && t.notch < 2, '脚已经踩稳。')
      t.brake = true
      return
    }
    if (a === 'turn') {
      api.assert(t.brake, '钥匙拧不动，先踩住刹车。')
      api.assert(t.notch < 2 && Number(b) === t.notch + 1 && ['1', '2'].includes(b), '先转到通电挡，等仪表自检。')
      t.notch++
      if (t.notch === 2) {
        delete v.notes.motor
        u.reply = '“暖风先别开，听听动静。”'
        api.advance(s, 3)
      } else u.reply = '仪表一排小灯依次熄灭。'
      return
    }
    api.assert(t.notch === 2, '还没启动。')
    if (a === 'listen') {
      api.assert(!t.car && ['0', '1'].includes(b), '已经离开冷车位。')
      t.car = TestTrack.fresh()
      v.notes.motor = +b
      u.reply = '教练把装着茶水的杯子扣进杯架，示意看路。'
      return
    }
    api.assert(v.notes.motor !== undefined, '先记下冷启动的动静。')
    if (a === 'return') {
      api.assert(t.road === 4 && t.car && TestTrack.valid(t), '车还没停回白线里。')
      refund(s, u, api)
      if (deps.Motorpool.is(u.id)) deps.Motorpool.inspect(s, 'check', u.id, api)
      else deps.Garage.act(s, 'garage', 'inspect', u.id, api)
      v.run = { faults: t.car.faults, ticks: t.car.ticks, spill: !!t.car.spill }
      delete u.trial
      u.reply = t.car.spill
        ? '“刚沏的一杯……先把复验单拿好。我去拿抹布。”'
        : t.car.faults
          ? '“路锥我扶好了，您也把这联收好。有什么不对的就指出来。”'
          : '“好手艺。热茶一滴没洒，您看看单子，咱们谈价。”'
      api.advance(s, 6)
      return
    }
    track(s, u, a, b, api)
  }
  const frames = { side: [52, 46], dash: [21, 40], latch: [87, 54] }
  const lens: Readonly<Record<string, number>> = Object.freeze({ side: 100, dash: 162, latch: 208 })
  function focus(k: string, zoom: number) {
    return lens[k] - zoom
  }
  const captions = ['赶早市 · 看驾驶室', '跑长途 · 看货厢门']
  const sale = (s: State, u: MotorsShift) => !u.id || deps.Garage.model(s) !== 'none'
  function parcels(s: State, u: MotorsShift) {
    const keep = u.id ? '装新车' : '寄存'
    const list = []
    if (sale(s, u)) {
      list.push(['钥匙和油电', '交车'])
      if (s.retrofit) list.push(['改装件', '交车'])
    }
    if (s.bed !== 'removed' || s.liner || s.items?.curtain) list.push(['铺盖和厢布', keep])
    list.push([s.items?.tool ? '工具箱和随身包' : '随身包', '带走'])
    if (u.id) list.push(['新钥匙', '带走'])
    return list
  }
  function ready(s: State, action: string, id?: string) {
    const u = s.motorsShift
    if (!u || u.trial || u.loc !== s.loc || !opens(s) || stop(s)) return false
    if (action === 'list') return u.kind === 'list' && u.shots.includes('side') && u.shots.includes(u.target)
    if (action === 'cancel') return u.kind === 'cancel' && u.peeled === true
    const q = s.garage?.review
    return (
      !!q &&
      u.order === q.id &&
      u.id === (id || '') &&
      (u.id ? u.key : u.kind === action) &&
      u.sorted.length === parcels(s, u).length &&
      signed(u.ink)
    )
  }
  function enter(s: State, kind: string, id: string, api: Actions) {
    api.assert(
      s.mode === 'city' && !s.motorsShift && ['meet', 'list', 'sell', 'offer', 'cancel'].includes(kind),
      '先把车场这边的事办完。'
    )
    const issue = stop(s)
    api.assert(!issue, issue)
    const g = deps.Garage.ensure(s)
    if (kind === 'meet') {
      api.assert(typeof id === 'string' && id && deps.Garage.here(s, id), deps.Garage.reason(s, id))
      newCheck(s, id)
    } else {
      api.assert(desk(s) && opens(s), '北岸、东站两处车行每天 08:00–18:00 受理。')
      api.assert(deps.Garage.model(s) !== 'none' && (kind !== 'list' || !g.ad), '车已挂牌，或手上没有车。')
      api.assert(kind !== 'cancel' || g.ad, '没有在售的车。')
      if (['sell', 'offer'].includes(kind)) api.assert(deps.Garage.quote(s, kind), '这张出价单已经过期。')
    }
    g.review = null
    s.motorsShift = {
      kind,
      id: kind === 'meet' ? id : '',
      loc: s.loc,
      lot: g.lot,
      at: s.t,
      key: false,
      spot: '',
      tool: null,
      reply: '',
      shots: [],
      target: '',
      sorted: [],
      ink: '',
      order: '',
    }
  }
  function leave(s: State, api: Settlement, text: string) {
    const u = required(s.motorsShift)
    if (u.trial) refund(s, u, api)
    if (s.garage) s.garage.review = null
    delete s.motorsShift
    if (text) api.note(s, '寄售场 · 铁门边', text)
  }
  function signed(text: string) {
    if (typeof text !== 'string' || text.length > 392) return false
    const path = text.split('/')
    if (path.length < 3 || path.length > 48 || path.some((v) => !/^\d{1,3}\.\d{1,3}$/.test(v))) return false
    const points = path.map((v) => v.split('.').map(Number))
    return (
      points[0][0] <= 32 &&
      points[points.length - 1][0] >= 68 &&
      points.every(([x, y]) => x <= 100 && y <= 100) &&
      points.some(([x]) => x > 32 && x < 68)
    )
  }
  function handover(s: State, u: MotorsShift, a: string, b: string, api: Actions) {
    if (a === 'review') {
      api.assert(!u.order && (u.id ? u.key && /^(buy|finance[234]?)$/.test(b) : u.kind === b), '还没对好钥匙牌。')
      u.order = b + (u.id ? '-' + u.id : '')
      deps.Garage.act(s, 'garage', 'review', u.order, api)
      u.reply = '“行李分清了再签。手套箱里那袋糖是哪年的？”'
      return
    }
    api.assert(u.order && s.garage?.review?.id === u.order, '核价单失效了，重新核一下。')
    if (a === 'back') {
      s.garage.review = null
      u.sorted = []
      u.ink = ''
      u.order = ''
      u.reply = '合同翻了个面，笔还放在桌上。'
      return
    }
    const items = parcels(s, u)
    if (a === 'sort') {
      const [slot, box] = typeof b === 'string' ? b.split('.') : []
      api.assert(/^[0-4]\.[0-3]$/.test(b) && items[+slot] && !u.sorted.includes(+slot), '这件东西已不在桌上。')
      const [title, destination] = items[+slot]
      if (bins[+box] !== destination) u.reply = title + '又被推了回来。“这件要' + destination + '。”'
      else {
        u.sorted.push(+slot)
        u.reply = title + ' · ' + destination + '。'
      }
      return
    }
    if (a === 'ink') {
      api.assert(u.sorted.length === items.length && !u.ink && signed(b), '签收线从左画到右，交接完了再落笔。')
      u.ink = b
      u.reply = '“两联都写上了。盖下章，这车就换主了。”'
      return
    }
    const [action, id] = u.order.split('-')
    api.assert(a === 'sign' && b === u.order && ready(s, action, id), '签字前，得先把东西分清。')
    deps.Garage.act(s, 'garage', action, id, api)
    deps.Parking.arrive(s, null, api)
  }
  const bins = ['带走', '交车', '寄存', '装新车']
  function advertise(s: State, u: MotorsShift, a: string, b: string, api: Actions) {
    if (u.kind === 'cancel') {
      api.assert(a === 'peel' && b === 'card', '撕下前挡玻璃上的寄售卡。')
      u.peeled = true
      deps.Garage.act(s, 'garage', 'cancel', undefined, api)
      return
    }
    if (a === 'photo') {
      api.assert(typeof b === 'string' && /^\d{1,3}\.\d{1,3}\.\d{3}$/.test(b), '拨一下镜头的变焦环。')
      const [x, y, zoom] = b.split('.')
      const f = locate(x + '.' + y, true)
      if (!f) {
        u.reply = '镜头里只有半辆车。把取景框拉到要拍的地方。'
        return
      }
      const difference = focus(f, Number(zoom))
      if (Math.abs(difference) > 14) {
        u.reply = difference > 0 ? '景太远，细节糊成一团。拨到长焦。' : '车头车尾要进框。把焦距调短些。'
        return
      }
      api.assert(!u.shots.includes(f), '这一张已经夹好了。')
      u.shots.push(f)
      u.reply = ['整车', '驾驶室', '尾门'][Object.keys(frames).indexOf(f)] + '拍好了，照片在显影。'
      api.advance(s, 5)
      return
    }
    api.assert(
      a === 'post' && ['dash', 'latch'].includes(b) && u.shots.includes('side') && u.shots.includes(b),
      '挂牌卡要附整车照和对应的特写。'
    )
    u.target = b
    deps.Garage.act(s, 'garage', 'list', undefined, api)
  }
  function act(s: State, a: string, b: string, api: Actions) {
    const u = s.motorsShift
    if (!u) return enter(s, a, b, api)
    if (a === 'leave')
      return leave(
        s,
        api,
        u.trial
          ? '把钥匙放回原钩，没做完的复验不收费。'
          : '风把小旗子吹得啪啪响。门口一排车，挡风玻璃上都夹着价签。'
      )
    api.assert(u.loc === s.loc && !stop(s) && opens(s), '铁门已经关上了。')
    if (u.kind === 'list' || u.kind === 'cancel') return advertise(s, u, a, b, api)
    if (u.trial) return trial(s, u, a, b, api)
    if (u.order || a === 'review' || !u.id) return handover(s, u, a, b, api)
    const v = required(depot(s, u.id))
    const { p, key, details, plate } = detail(s, u.id)
    if (a === 'light') {
      const spot = locate(b)
      api.assert(spot, '光照到了空地。试试靠近车身。')
      u.spot = spot
      u.tool = cursor(spot)
      u.reply = tools[spot][0]
      return
    }
    if (a === 'probe') {
      examine(u, b, details, api)
      if (u.id === milkVan && u.spot === 'lining' && !s.garage?.milkSticker) {
        const tool = required(u.tool)
        if (reveal(u.spot, tool)) {
          required(s.garage).milkSticker = true
          tool.sticker = true
        }
      }
      return
    }
    if (a === 'match') {
      api.assert(
        u.spot === 'plate' && reveal(u.spot, required(u.tool)) && ['0', '1', '2'].includes(b),
        '先找到车门边的铭牌。'
      )
      api.assert(!u.key, '已经领到这辆车的钥匙。')
      u.key = key === +b
      u.reply = u.key ? '尾号 ' + plate + ' 对上了。车主把钥匙留在台面。' : '红绳系错了一把，尾号对不上。'
      return
    }
    if (a === 'mark') {
      api.assert(
        fields.includes(u.spot) && reveal(u.spot, required(u.tool)) && ['0', '1'].includes(b),
        '灯下没看清。'
      )
      api.assert(!v.proof.includes(u.spot), '车主已经签认这条了。')
      api.assert(v.notes[u.spot] !== +b, '这一条已经记过。')
      const first = !Object.hasOwn(v.notes, u.spot)
      v.notes[u.spot] = +b
      u.reply = '记下了 · ' + required(details[u.spot][2])[+b] + '。'
      api.advance(s, first ? 2 : 1)
      return
    }
    if (a === 'ticket') {
      api.assert(u.key && !v.paper && !p.checked, '先核对铭牌，这车只调一次票。')
      api.assert(b === plate, '这是旁边那台车的旧票。再核一遍尾号。')
      if (deps.Motorpool.is(u.id)) deps.Motorpool.inspect(s, 'papers', u.id, api)
      else v.paper = true
      u.reply = '保养单上写着 ' + p.last + ' 公里。' + p.clue
      api.advance(s, deps.Motorpool.is(u.id) ? 9 : 6)
      return
    }
    if (a === 'borrow') return trial(s, u, a, b, api)
    api.assert(a === 'point' || a === 'bid', '车主摆摆手。')
    return argue(s, u, a, b, api)
  }
  function handoff(s: State, id: string) {
    const p = vehicle(s, id)
    const n = deps.WorldSeed.stream(s.seed, 'motors.weathering', id, serial(s, id))
    const days = 2 + n(4)
    const under = detail(s, id)
    if (n(5) > (under.patch || near(p) ? 1 : 0)) return null
    if (p.door < 4 && (under.patch || p.door >= 2)) return { at: s.t + days * 86400, part: 'seal' }
    if (!p.odor) return { at: s.t + days * 86400, part: 'floor' }
    return null
  }
  function tick(s: State, api: Settlement) {
    const u = s.motorsShift
    const endTrial =
      u?.trial &&
      (driveStop(s) ||
        (s.shortSince !== undefined && s.t >= deps.Solvency.deadline(s) ? '清算时间到了，先收回钥匙。' : ''))
    if (
      u &&
      (s.failure ||
        s.t >= 100 * 86400 ||
        !opens(s) ||
        endTrial ||
        stop(s) ||
        (u.id && meeting(s) !== u.id) ||
        (u.kind === 'offer' && !deps.Garage.quote(s, 'offer')) ||
        (u.kind === 'cancel' && !s.garage?.ad))
    ) {
      leave(
        s,
        api,
        (endTrial || '场里吹了收车哨。') + (u.trial ? '押金已退。' : '') + '查过的票、记下的车况都收在夹子里。'
      )
    }
    const fault = s.garage?.seep
    if (!fault || fault.at > s.t || s.parking?.hold || s.workshopShift || s.laundryShift) return
    delete s.garage?.seep
    if (fault.part === 'seal' && s.door < 4) {
      s.door = 4
      api.note(s, '门边一块旧漆', '漆皮和底下那片锈一起脱落了。锁扣跟着歪了半寸，门关好又弹开。')
    }
    if (fault.part === 'floor' && !s.odor) {
      s.odor = 2
      api.note(s, '地板夹层', '一片冻在底下的旧毡子化了，厢里又潮又腥。车主当初塞的柠檬片还在。')
    }
  }
  function validChecks(s: State) {
    const g = s.garage
    if (g?.milkSticker !== undefined && g.milkSticker !== true) return false
    if (g?.seep !== undefined) {
      const bill = recentPurchase(s.l.entries)
      if (
        !bill?.handover?.bay ||
        g.type === 'none' ||
        !g.seep ||
        !['floor', 'seal'].includes(g.seep.part) ||
        !int((g.seep.at - bill.at) / 86400, 2, 5)
      )
        return false
    }
    const checks = g?.checks
    if (checks === undefined) return true
    if (!checks || typeof checks !== 'object' || Array.isArray(checks)) return false
    for (const [id, v] of Object.entries(checks)) {
      if (
        (!deps.Motorpool.is(id) && !['long', 'thin', 'insulated'].includes(id)) ||
        !v ||
        v.serial !== serial(s, id) ||
        typeof v.legacy !== 'boolean' ||
        !v.notes ||
        typeof v.notes !== 'object' ||
        Array.isArray(v.notes) ||
        !unique(v.proof, [...fields, 'motor', 'report']) ||
        !int(v.cut, 0, 99900) ||
        v.cut % 500 ||
        !int(v.counter, 0, 99900)
      )
        return false
      const { p, details } = detail(s, id)
      if (
        v.run !== undefined &&
        (!v.run ||
          p.checked !== 2 ||
          v.legacy ||
          !int(v.run.ticks, 240, 540000) ||
          !int(v.run.faults, 0, 601) ||
          typeof v.run.spill !== 'boolean')
      )
        return false
      if (v.paper !== undefined && (v.paper !== true || deps.Motorpool.is(id))) return false
      for (const [spot, n] of Object.entries(v.notes))
        if (![...fields, 'motor'].includes(spot) || !int(n, 0, 1)) return false
      if (v.legacy && (p.checked !== 2 || v.cut || v.counter || v.proof.length)) return false
      if (
        !v.legacy &&
        p.checked === 2 &&
        (!v.run || !marked(v) || v.notes.motor === undefined || (!deps.Motorpool.is(id) && !v.paper))
      )
        return false
      if (
        v.proof.some(
          (k) => p.checked !== 2 || (k === 'report' ? !ceiling(p) : v.notes[k] !== 1 || !details[k][3])
        )
      )
        return false
      const max = maximum(p, v)
      if (v.cut > max || (v.counter && (v.counter > max || v.counter <= v.cut))) return false
    }
    return true
  }
  function valid(s: State) {
    const u = s.motorsShift
    let pending = null,
      returned = null
    for (const e of s.l.entries) {
      if (e.id.startsWith('motors/check/') || e.motorService !== undefined) {
        if (
          !returned ||
          e.id !== 'motors/check/' + returned.id ||
          !e.motorService ||
          e.motorService.id !== returned.motorKey
        )
          return false
        const { id, serial: batch } = e.motorService
        const active = serial(s, id)
        const cost = deps.Motorpool.is(id) ? 2800 : 3200
        if (
          !int(batch, 0, active) ||
          e.amount !== -cost ||
          (e.notes || 0) !== -Math.min(-(returned.notes || 0), cost)
        )
          return false
        if (batch === active && (!depot(s, id) || depot(s, id)?.legacy || vehicle(s, id).checked !== 2))
          return false
        if (deps.Motorpool.is(id) && (e.motorCheck?.id !== id || e.motorCheck.level !== 2)) return false
      }
      returned = null
      if (e.label === '试车保证金' && e.motorKey === undefined) return false
      if (e.motorKey !== undefined) {
        if (
          pending ||
          e.amount !== -deposit ||
          !int(e.notes || 0, -deposit, 0) ||
          e.label !== '试车保证金' ||
          (!deps.Motorpool.is(e.motorKey) && !['long', 'thin', 'insulated'].includes(e.motorKey))
        )
          return false
        pending = e
      } else if (e.id.startsWith('motors/return/')) {
        if (
          !pending ||
          e.id !== 'motors/return/' + pending.id ||
          e.amount !== deposit ||
          (e.notes || 0) !== -(pending.notes || 0) ||
          e.channel !== pending.channel
        )
          return false
        returned = pending
        pending = null
      }
    }
    if (!validChecks(s) || !!pending !== !!u?.trial) return false
    if (u === undefined) return true
    if (
      !u ||
      s.mode !== 'city' ||
      s.inside ||
      s.bench ||
      s.shift ||
      s.cooking ||
      s.journey ||
      s.vendor?.shift ||
      !s.garage ||
      !int(u.at, 0, s.t) ||
      Math.floor(u.at / 86400) !== Math.floor(s.t / 86400) ||
      u.at % 86400 < 28800 ||
      !opens(s) ||
      stop(s) ||
      u.loc !== s.loc ||
      u.lot !== s.garage.lot ||
      typeof u.id !== 'string' ||
      typeof u.reply !== 'string' ||
      u.reply.length > 200 ||
      typeof u.key !== 'boolean' ||
      !['', ...Object.keys(spots)].includes(u.spot) ||
      (u.spot
        ? !u.tool ||
          !int(u.tool.x, 0, 100) ||
          !int(u.tool.y, 0, 100) ||
          !int(u.tool.progress, 0, tools[u.spot][3])
        : u.tool !== null) ||
      (u.tool?.sticker !== undefined &&
        (u.tool.sticker !== true ||
          !s.garage.milkSticker ||
          u.id !== milkVan ||
          u.spot !== 'lining' ||
          !reveal('lining', u.tool))) ||
      !unique(u.shots, Object.keys(frames)) ||
      u.target !== '' ||
      u.peeled !== undefined ||
      !unique(
        u.sorted,
        parcels(s, u).map((_, i) => i)
      ) ||
      (u.ink !== '' && (!u.order || !signed(u.ink) || u.sorted.length !== parcels(s, u).length)) ||
      (u.order
        ? s.garage.review?.id !== u.order || (u.id ? !u.key || !u.order.endsWith('-' + u.id) : u.kind !== u.order)
        : u.order !== '' || !!s.garage.review || u.sorted.length)
    )
      return false
    if (u.kind !== 'meet')
      return (
        desk(s) &&
        deps.Garage.model(s) !== 'none' &&
        u.id === '' &&
        !u.key &&
        !u.spot &&
        !u.trial &&
        (u.kind === 'list'
          ? !s.garage.ad
          : !u.shots.length &&
            (u.kind === 'cancel'
              ? !!s.garage.ad
              : ['sell', 'offer'].includes(u.kind) && !!deps.Garage.quote(s, u.kind)))
      )
    const v = depot(s, u.id)
    if (!u.id || meeting(s) !== u.id || !v || u.shots.length) return false
    const t = u.trial
    if (t === undefined) return true
    const p = vehicle(s, u.id)
    return !!(
      t &&
      pending &&
      t.bond === pending.id &&
      pending.motorKey === u.id &&
      pending.at >= u.at &&
      !u.order &&
      u.key &&
      marked(v) &&
      (p.checked === 1 || v.paper) &&
      p.checked < 2 &&
      typeof t.brake === 'boolean' &&
      int(t.notch, 0, 2) &&
      (t.notch === 0 || t.brake) &&
      (t.car === undefined
        ? t.road === 0 && (t.notch < 2 || v.notes.motor === undefined)
        : t.notch === 2 && v.notes.motor !== undefined && TestTrack.valid(t))
    )
  }
  return Object.freeze({
    desk,
    opens,
    meeting,
    location,
    link,
    stop,
    driveStop,
    deposit,
    detail,
    vehicle,
    depot,
    spots,
    fields,
    tools,
    reveal,
    stroke,
    marked,
    frames,
    focus,
    locate,
    lens,
    captions,
    bins,
    parcels,
    route,
    discount,
    ready,
    signed,
    service,
    handoff,
    tick,
    act,
    valid,
  })
}
export type MotorsApi = ReturnType<typeof createMotors>
