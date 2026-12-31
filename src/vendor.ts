import { fitDeck } from './fit-space.ts'
import { split } from './platform-order.ts'
import { H, D, minute, day, when, hm } from './calendar.ts'
import { assertRule as assert } from './rejection.ts'
import {
  keys,
  known,
  isVendor,
  isBooking,
  type VendorBooking,
  type VendorTicket as Ticket,
  type VendorState,
  type Role,
} from './vendor-state.ts'
import type { State as KitchenState, Provisions } from './kitchen-state'
import type { DockVehicle } from './dock-state'
import type { StoreServices, StoreUi } from './grocer-state'
import type { createSupply } from './supply'
type Road = {
  fee: number
  km: number
  min: number
  notice?: string
  energy?: { total: number; delay: number; add: number }
}
type State = KitchenState & {
  vendor?: VendorState
  forecourtShift?: { booking?: VendorBooking; to?: number; route?: Road | null }
  tender?: string
}
type Entry = VendorState['book'][number]
type Step = { q: Ticket; picks: number[] }
export type VendorApi = {
  assert(condition: unknown, message: string): asserts condition
  advance(this: void, s: State, min: number): void
  note(this: void, s: State, title: string, message: string): void
  pay(this: void, s: State, title: string, amount: number, digital?: boolean): void
  energy(this: void, s: State, amount: number, app: string): void
  index(value: string): number
  timed(s: State, key: 'workMinutes', minutes: number): void
  L: { earn(l: State['l'], id: string, title: string, amount: number, at: number, advance: number): boolean }
}
type Api = VendorApi
type Ui = Omit<StoreUi, 'row'> & {
  row(this: void, id: string, title: string, text?: string, value?: string): string
  act(this: void, id: string, html: string, style: string): string
  primary(this: void, id: string, label: string): string
}
type Services = {
  Shangnanze: StoreServices['Shangnanze'] & { streets: readonly (readonly string[])[] }
  W: StoreServices['W'] & {
    weather(s: State): { storm: boolean; feel: number; gust: number }
    tired(s: State): boolean
    digital(s: State): number
    power(s: State): { usable: number }
    apps: Record<string, readonly [string, ...unknown[]]>
    level(s: State, app: string): number
    workSinceRest(s: State): number
    road(s: State, from: number, to: number, loaded: boolean): Road
  }
  Exposure: { warning(s: State): string }
  Metabolism: { locked(s: State): boolean; stop(s: State): string }
  Physiology: { workDelay(s: State): number }
  Workload: { penalty(s: State, key: string): number; permitted(s: State, key: string): string }
  Ledger: { network(s: State): { extra: number; limit: number } }
  Disruption: { grid(s: State, z: number): { power: number; water: number; fuel: number; road: number } }
  Winter: {
    kitchen(s: State, z: number): { reason: string; limited: boolean; price: number }
    serve(s: State): void
  }
  Purse: { chargeable(s: State): boolean }
  Supply: ReturnType<typeof createSupply>
  Provisions: Provisions
  Market: { signal(s: State, z: number): { rate: number; capacity: number } }
  Garage: {
    model(s: State): DockVehicle
    arrears(s: State): number
    drive(s: State, minutes: number, km?: number): void
  }
  Parking: { arrive(s: State, zone: number, api: Api): void; pass(s: State, name: string, cost: number): void }
  Dispatch: { block(s: State, z: number): unknown; hasAddress(s: State): boolean; dirty(s: State): boolean }
  Forecourt: { trip(s: State, k: 'freight', to: number, route: Road, api: Api): void }
  Energy: { burn(s: State, road: Road, api: Api): void }
  Hawker: {
    line(s: State, q: Ticket): { urgent: boolean; vessel: string }[]
    replay(s: State): { misses: number; refill: string }
    workValid(s: State, legacy: number): boolean
    restore(s: State, fresh: boolean): void
    service(refill: string): number
  }
  Aisle?: { dish(id: string): string }
}
const transaction = (s: State) => {
  const e = s.l.entries.at(-1)
  assert(e, '还没收到回单。')
  return e.id
}
export function createVendor(services: Services) {
  const roles: Record<Role, [string, string, string, number, number, string, string, string]> = {
    courier: ['骑手跑腿', 'shop', '取餐箱与借车码', 4, 12, '借站里的单车，同街拼送。', '车篮租金', '配送费'],
    freight: ['小货快运', 'jobs', '厢体查验与运单章', 12, 22, '用自己的车，落地交货。', '过路与绑带', '运费'],
    taxi: ['出租代班', 'jobs', '客运替班核验', 18, 35, '租站里的巡游车，原站交班。', '台班与油费', '车费'],
    noodles: ['街角炒面', 'shop', '共享厨房入场备案', 15, 25, '租一个灶眼，接同街的单。', '灶租与领料', '外送费'],
  }

  const stalls = ['早市', '午市', '晚市']
  const windows = [420, 660, 960, 1260]

  const history = (s: State) => s.vendor?.book || []
  const int = (v: number, lo = 0, hi = 1e8) => Number.isSafeInteger(v) && lo <= v && v <= hi

  const stage = (at: number) => windows.findIndex((a, i) => at % D >= 60 * a && at % D < 60 * windows[i + 1])
  const serial = (at: number) => Math.floor(at / D) * 3 + stage(at)
  const active = (s: State) => s.vendor?.shift
  const good = (r: Entry) => !r.drop && !r.misses
  const zone = (z: number) => services.W.zones[z][0]
  const stop = (z: number) => services.Shangnanze.streets[z][0]
  const noisy = (s: State) =>
    services.Exposure.warning(s) || (services.Metabolism.locked(s) ? services.Metabolism.stop(s) : '')
  const blank = (): VendorState => ({ cards: {}, book: [], shift: null })
  const token = (s: State, k: Role, t = s.t, z = s.loc) =>
    services.W.seedAt(s.seed, 4631000 + 128 * serial(t) + z * 4 + keys.indexOf(k), 'vendor.ticket')
  const paper = (k: Role) => roles[k][0] + ' · ' + roles[k][6]
  const cardName = (k: Role) => roles[k][0] + ' · ' + roles[k][2]
  const flag = (test: unknown, text: string) => (test ? text : '')
  const fare = (p: Ticket) =>
    split({
      kind: p.k === 'taxi' ? 'ride' : p.k === 'freight' ? 'haul' : 'meal',
      minutes: p.trip,
      grams: p.grams,
      litres: p.litres,
      subtotal: p.price,
      express: p.express,
    })
  const receipt = (p: Ticket) => {
    const unit = fare(p),
      n = p.n
    const gross = (p.k === 'noodles' ? unit.merchant : unit.rider) * n
    return {
      unit,
      gross,
      net: gross - p.fee,
      earnings: gross - (p.k === 'freight' ? p.base + (p.burn ?? p.fee - p.base) : p.fee),
      total: unit.total * n,
      merchant: unit.merchant * n,
      rider: unit.rider * n,
      platform: unit.platform * n,
    }
  }
  const spent = (q: Ticket, n: number = q.stages.length) => q.stages.slice(0, n).reduce((a, b) => a + b, 0)
  const inventory = (s: State, n: number) => {
    const dry = Math.min(n, services.Provisions.qty(s, 'f97'))
    const fresh = Math.min(n - dry, services.Provisions.qty(s, 'f07'))
    const qty = Math.min(
      dry + fresh,
      2 * services.Provisions.qty(s, 'f22'),
      2 * services.Provisions.qty(s, 'f44')
    )
    return {
      qty,
      goods: {
        f97: Math.min(dry, qty),
        f07: Math.max(0, qty - dry),
        f22: Math.ceil(qty / 2),
        f44: Math.ceil(qty / 2),
      },
    }
  }
  const items = (goods: Record<string, number>) =>
    Object.entries(goods)
      .filter(([, n]) => n)
      .map(([id, n]) => services.Provisions.item(id)?.name + '×' + n)
      .join('、')
  function status(s: State, k: Role) {
    const entries = history(s),
      same = entries.filter((r) => r.k === k)
    const last = entries.at(-1),
      back = entries.filter((r) => s.t - r.end < 48 * H)
    const clean = same.filter(good).length,
      words = same.filter((r) => r.drop || r.misses)
    const issue = back.filter((r) => !good(r))
    const recent = back.filter((r) => r.k === k && !good(r)).at(-1)
    const until = recent ? recent.end + (recent.drop ? 16 : 6) * H : 0
    const busy = entries.filter((r) => r.k === k && s.t - r.end < 72 * H && !r.drop).length
    const days = new Set(entries.filter((r) => !r.drop && r.k === k).map((r) => day({ t: r.at }))).size
    return {
      last,
      clean,
      errors: words.length,
      issue: issue.length,
      busy,
      days,
      until,
      ok: entries.some(good) || (s.punches || []).some((p) => p.gross > 0),
    }
  }
  function offer(s: State, k: Role, own = false) {
    const [name, app, card, price, min] = roles[k]
    const at = s.t,
      z = s.loc,
      slot = stage(at),
      clock = minute(s)
    const grid = services.Disruption.grid(s, z),
      net = services.Ledger.network(s),
      weather = services.W.weather(s)
    const id = token(s, k),
      t = status(s, k),
      first = !s.vendor?.cards[k]
    const courier = k === 'courier',
      cargo = k === 'freight',
      taxi = k === 'taxi',
      food = k === 'noodles'
    const rated = t.clean >= 2 && t.issue === 0 && t.busy < 4
    const driver = taxi || cargo
    const fatigue =
      services.Physiology.workDelay(s) +
      services.Workload.penalty(s, driver ? 'drive' : 'local') +
      (services.W.tired(s) ? 12 : 0)
    const jam = net.extra + (weather.storm && !food ? 10 : 0)
    const local = services.Market.signal(s, z)
    const slow = local.rate <= -15 || local.capacity < 0.65
    const kitchen = services.Winter.kitchen(s, z)
    const supply = services.Supply.quote(s, 'meals', 32, z)
    const peak = slot === 1 && id % 3 > 0
    const count = Math.min(
      5,
      Math.max(
        2,
        3 +
          (peak ? 1 : 0) +
          (rated ? 1 : 0) +
          (id % 4 === 0 ? 1 : 0) -
          (slow ? 1 : 0) -
          (t.issue || t.busy >= 4 ? 1 : 0)
      )
    )
    const q: Ticket = {
      k,
      at,
      z,
      to: z,
      trip: 24,
      grams: 385,
      litres: 1,
      n: count,
      price: 20 + kitchen.price,
      express: false,
      own: 0,
      bags: 0,
      fee: 0,
      base: 0,
      energy: 22 + net.extra * 2,
      stages: [0, 0, 0],
      cages: 0,
    }
    let access,
      details,
      stock = '',
      goods: Record<string, number> = {},
      full = ''
    if (courier || food) {
      const packs = inventory(s, count)
      q.own = food && own ? packs.qty : 0
      goods = q.own ? packs.goods : {}
      q.bags = Math.ceil((count - q.own) / 2)
      stock =
        flag(own && !q.own, '自备至少一份面、一份圆白菜和一小包酱油。') ||
        flag(q.bags > supply.stock, '店里原料只够做 ' + 2 * supply.stock + ' 份。')
      access =
        kitchen.reason ||
        flag(kitchen.limited, '水房限供，只开散客窗口。') ||
        flag(grid.water < 0.46 || grid.power < 0.43, '水电不稳，店里停接整批单。')
      full = [4, 5, 10, 12, 16, 17, 22].includes(z) ? '' : '20'
      if (courier) {
        q.express = rated && id % 3 === 1 && grid.road > 0.76 && !weather.storm
        if (q.express) {
          q.n = 2
          q.bags = 1
          stock = flag(!supply.stock, '店里原料售完。')
        }
        q.base = q.fee = 3
        q.stages = [11 + fatigue, 19 + 4 * q.n + jam, 5 + q.n * 2]
        q.energy += q.n * 6
        access ||= flag(
          grid.road < 0.42 || weather.feel <= -31 || weather.gust >= 19,
          '站里收回了单车，等风雪小些。'
        )
        details = (q.express ? '专送 · 同楼两单' : '拼送 · 顺街 ' + q.n + ' 单') + '，每单一份炒面。'
      } else {
        q.wok = true
        q.base = 5 + kitchen.price
        q.fee = q.base + Math.max(6, Math.ceil(supply.price / 5)) * (count - q.own) + q.own
        q.stages = [20 + 2 * q.own + fatigue, 10 + 10 * count + jam, 15 + count * 3]
        q.energy += q.n * 4
        details = '炒面 ' + count + ' 份，各装一盒。'
      }
    } else {
      q.n = 1
      q.price = 0
      q.grams = q.litres = 0
      const closure = (!cargo && grid.fuel < 0.34) || grid.road < 0.36 || weather.feel <= -43
      access = flag(closure, '车队暂停出车，晚些再看。')
      if (cargo) {
        const routes = services.Shangnanze.network(services.W.zones, weather.storm)[z]
        const targets = routes.map((r, i) => ({ i, min: r.min })).filter((r) => r.min >= 22 && r.min <= 58)
        const r = targets[(id >>> 8) % targets.length] || {
          i: (z + 1) % services.W.zones.length,
          min: routes[(z + 1) % services.W.zones.length].min,
        }
        const road = services.W.road(s, z, r.i, true)
        q.to = r.i
        q.km = road.km
        q.trip = r.min
        q.cages = rated && id & 1 ? 2 : 1
        q.grams = q.cages * 18000
        q.litres = q.cages * 76
        q.base = 3 * q.cages
        q.fee = q.base + road.fee
        q.fuel = road.fee
        q.burn = road.energy?.total ?? road.fee
        q.stages = [16 + 6 * q.cages + fatigue, 10 + jam, road.min + 9 * q.cages]
        q.energy += 25
        const van = services.Garage.model(s)
        access ||=
          flag(van === 'none', '要用自己的厢车。') ||
          flag(s.door >= 4, '尾门卡不住，修好锁扣再验车。') ||
          flag(s.odor >= 2, '车厢有味，先清洗。') ||
          flag(
            !fitDeck(van, s.bed, s.locker, q.cages, s.retrofit?.rail, s.fitout).fits,
            '要空出 ' + q.cages + ' 个货笼。'
          ) ||
          access ||
          flag(services.Disruption.grid(s, q.to).road < 0.36, '对面路口拦着，收货点暂停卸货。')
        details =
          stop(z) +
          ' → ' +
          zone(q.to) +
          ' · ' +
          stop(q.to) +
          '，' +
          q.cages +
          ' 笼 · ' +
          q.grams / 1000 +
          ' kg。' +
          (road.notice || '')
      } else {
        q.trip = 26 + ((id >>> 7) % 19) + (rated ? 5 : 0)
        q.base = 7
        q.fee = q.base + Math.ceil(q.trip / 8) + (grid.fuel < 0.55 ? 4 : 0)
        q.energy += 28
        q.stages = [16 + fatigue, 9 + q.trip + jam, 12 + Math.ceil(q.trip / 4)]
        details = '本区巡游 · ' + stop(z) + '发车，计价 ' + q.trip + ' 分，空车交回原站。'
      }
    }
    const mins = spent(q),
      money = receipt(q),
      paid = s.vendor?.cards[k]
    const common =
      flag(s.mode !== 'city', '先交还工牌。') ||
      flag(active(s), '先交回手里的平台单。') ||
      flag(s.job || s.shift || s.loaded || s.parcel || s.bench || s.journey, '先交手上的货、委托或工单。') ||
      flag(!services.W.level(s, app), '需开通' + services.W.apps[app][0] + '。') ||
      flag(s.l.bill?.arrears, '上期手机账单还没补扣。') ||
      flag(services.Dispatch.block(s, z), '本区有退件，去劳务窗口复核。') ||
      flag(!courier && !services.Dispatch.hasAddress(s), '到劳务窗口补回执地址。') ||
      flag((food || taxi) && services.Dispatch.dirty(s), '查衣着，先把这身送洗。') ||
      flag(taxi && !t.ok, '替班登记要一张准时回单，正班的工钱记录也认。') ||
      flag(taxi && services.W.tired(s), '困得睁不开眼，站里不派车。') ||
      flag(cargo && services.Garage.arrears(s) > 0, '车款已逾期，补缴后恢复货运。') ||
      flag(cargo && services.Garage.model(s) === 'none', '要用自己的厢车。') ||
      noisy(s) ||
      services.Workload.permitted(s, driver ? 'drive' : 'local')
    const payIssue = (fee: number, energy: number) =>
      flag(
        services.W.digital(s) < fee * 100,
        '电子余额还差 ¥' + ((fee * 100 - services.W.digital(s)) / 100).toFixed(2) + '。'
      ) ||
      flag(fee * 100 > net.limit, '弱网单笔限 ¥' + net.limit / 100 + '，换个区再试。') ||
      flag(services.W.power(s).usable + 1e-6 < energy + 9 + net.extra, '电量不足以亮码接单，先充电。')
    const sign =
      flag(!first, '已经登记。') ||
      common ||
      flag(clock < 420 || clock + min > 1260, '办证时间 07:00 至 21:00。') ||
      payIssue(price, 12 + net.extra)
    const slotUsed = t.last && serial(t.last.at) === serial(at)
    const fuel = q.fuel || 0
    const paperFuel =
      fuel && (s.tender === 'paper' || !services.Purse.chargeable(s)) ? Math.min(s.l.notes ?? 0, fuel * 100) : 0
    const paidOnline = q.fee - fuel
    const energy = q.energy + (9 + net.extra) * (fuel * 100 > paperFuel ? 2 : 1)
    const reason =
      common ||
      flag(first, '先办' + card + '。') ||
      flag(slot < 0, '派单时间 07:00 至 21:00。') ||
      flag(
        slotUsed,
        '这个时段已有领单记录。' + (slot === 2 ? '明早七点再看。' : '下一批 ' + hm(windows[slot + 1]) + '。')
      ) ||
      flag(t.last && t.last.end + 1200 > s.t, '交接清点到 ' + (t.last ? when(t.last.end + 1200) : '') + '。') ||
      flag(t.until > s.t, '复核上次差错，' + when(t.until) + ' 后再派这行的单。') ||
      flag(t.issue >= 2 && !courier, '近两天有两次异常，暂时只派骑手单。') ||
      flag(services.W.workSinceRest(s) > 240, '上一班还没歇过来，先睡一觉。') ||
      flag(t.busy >= 5, '三天的同工种轮次已领完，可以换行。') ||
      access ||
      stock ||
      flag(full && clock + mins > 1200, '本区厨房 20:00 收火，来不及交餐。') ||
      flag(clock + mins > 1350, '平台 22:30 交班，剩下时间不够。') ||
      flag(s.l.cash < q.fee * 100, '垫款不足。') ||
      flag(services.W.digital(s) < q.fee * 100 - paperFuel, '电子余额不够垫付，补给站可以先用现钞。') ||
      payIssue(paidOnline, energy - 9 - net.extra)
    return {
      k,
      name,
      app,
      card,
      price,
      min,
      paid,
      sign,
      reason,
      slot,
      details,
      q,
      mins,
      money,
      goods,
      t,
      slow,
      rated,
      energy,
      extra: net.extra,
    }
  }
  type Offer = ReturnType<typeof offer>
  const callers = {
    courier: [
      ['电梯坏了，别上来，我在楼下晾衣架旁边。', '女人拿一只空饭盒下来换。她说，前天也是你吧。'],
      ['别拍门牌。前几天查到我住店里了。', '帘子底下伸出一只沾着蓝漆的手，手心里有一颗糖。'],
      ['要两双筷子。', '门里空荡荡的。门口坐着师徒俩，轮流抱着一只电暖手袋。'],
      ['送值班亭，灯没亮，人在。', '玻璃上哈出一块圆。饭盒递进去的时候，那块圆慢慢大了。'],
      ['放架子第二层。请把我的名字朝里。', '架上已经有六个同样的白袋子，都是名字朝里。'],
    ],
    freight: [
      ['杂耍团的旧凳，到了放在室内。', '仓里排了半屋子凳子，空出来的地方刚好够一个人翻跟头。'],
      ['小号校服。要换学校的名字了。', '师傅剪掉第一行绣字，底下还有一行，颜色浅得多。'],
      ['请留好旧挂钟的纸壳。', '揭开防尘罩，十二根秒针各走各的。'],
      ['是拆迁户的信箱，号牌不能混。', '门卫拣出一扇歪的，看了看，掏出钥匙试了一下。'],
      ['旧戏院的散场灯，一对一对装。', '通电试了一盏。「出口」两字亮起来，正对着水泥墙。'],
    ],
    taxi: [
      ['到站别急着开后备厢，我没带行李。', '他下车，扶着车门等了一会儿。以前有人来接的，他说。'],
      ['后座能坐两个吗？我带了幅画。', '画和人各系一根安全带。红灯的时候，画像也看着倒数。'],
      ['可以不开收音机吗？', '她一路背算式，到站正好背完。车门一关，世界又响起来。'],
      ['不走高架，想看一眼老厂。', '拆得只剩一截烟囱。他说这下终于看得见河了。'],
      ['车开到有路灯的地方就行。', '车窗外有两把一模一样的雨伞。接人的那把始终没打开。'],
    ],
    noodles: [
      ['有一份不要葱，进直播间前吃。', '骑手把那一袋挂在手腕上。一路过去，一次也没放下。'],
      ['麻烦筷子多装一双，我们俩轮班。', '一双用原来的纸套，另一双拿收银小票包了，油没蹭上去。'],
      ['给师傅那份多留点锅巴。', '后厨的人拿锅铲敲了两下锅边。那圈焦边整块滑进纸盒。'],
      ['别写生日快乐。', '店里没人说话。最后一袋打了双结，像系了小小的蝴蝶结。'],
      ['送维修班，不要一次性餐具了。', '传菜窗外排着几个搪瓷盆，底下都用钉子划了姓。'],
    ],
  }
  const caller = (s: State, q: Ticket) => callers[q.k][(token(s, q.k, q.at, q.z) >>> 13) % 5]
  function challenge(s: State, shift: Step | null | undefined = active(s)) {
    if (!shift) return null
    const { q, picks } = shift,
      step = picks.length
    const id = token(s, q.k, q.at, q.z),
      hash = services.W.seedAt(s.seed, 625 + step, 'vendor.challenge', id)
    const digit = 10 + (hash % 87),
      pin = 1100 + ((hash >>> 8) % 8700),
      low = 2 + ((hash >>> 16) % 4)
    const sheet = (title: string, hint: string, choices: (string | number)[][], ok: string, error: string) => {
      const right = (hash >>> 19) % 3
      const turn = choices.map((_, i) => choices[(i - right + 3) % 3])
      return { step, title, hint, choices: turn, right, ok, error, minutes: q.stages[step] }
    }
    const mark = (prefix: string, n: number) => [0, 1, -1].map((v) => [prefix + (n + v), '尾号'])
    const addr = services.Shangnanze.streets[q.z]
    if (q.k === 'courier') {
      if (step === 0)
        return sheet(
          '餐架上还差这一袋',
          '屏幕亮着 ' + pin + '，袋口要有封贴。',
          [
            ['#' + pin, '封贴平整'],
            ['#' + (pin - 1), '封贴平整'],
            ['#' + pin, '封贴断开'],
          ],
          '袋子比想的要热。',
          '店员敲了敲玻璃，重新核了袋号。'
        )
      if (step === 1)
        return sheet(
          '先拐去哪里',
          '三个路口，先去还剩时间最少的一处。',
          [
            [addr[1], low + ' 分'],
            [addr[2], low + 6 + ' 分'],
            [addr[3], low + 2 + ' 分'],
          ],
          '到路口时行人灯刚好转绿。',
          '第一袋在门房晾了半天。'
        )
      return sheet(
        '举手的是哪一位',
        '末单备注「外套' + ['灰', '蓝', '黄'][id % 3] + '色，取餐码 ' + digit + '」。',
        [
          [['灰衣', '蓝衣', '黄衣'][id % 3], digit],
          [['灰衣', '蓝衣', '黄衣'][id % 3], digit + 1],
          [['蓝衣', '黄衣', '灰衣'][id % 3], digit],
        ],
        '对方报完数字，腾手接过。',
        '同一串数有两人答应，打了个电话才对上。'
      )
    }
    if (q.k === 'freight') {
      if (step === 0)
        return sheet(
          '推哪一车上尾板',
          '蓝联 ' + digit + ' 发往' + zone(q.to) + '，共 ' + q.cages + ' 笼。',
          [
            [zone(q.to), digit + ' · ' + q.cages + ' 笼'],
            [zone(q.to), digit + ' · ' + (3 - q.cages) + ' 笼'],
            [zone(q.z), digit + ' · ' + q.cages + ' 笼'],
          ],
          '验收员撕下蓝联。',
          '笼车在地秤上转了一圈，又退了回来。'
        )
      if (step === 1)
        return sheet(
          '关门前贴封签',
          '出门联盖了 ' + pin + ' 号章，取同号封签。',
          mark('封 ', pin),
          '条码压在门缝正中。',
          '封签号和出门联不同，补领了一次。'
        )
      return sheet(
        '进场排队',
        '地磅指示「空载通道临时关闭」。带货，从排队最短的重车道进。',
        [
          ['重车道', low + ' 辆'],
          ['重车道', low + 3 + ' 辆'],
          ['空车道', '0 辆'],
        ],
        '后视镜里，栏杆慢慢落下。',
        '倒回通道口，队伍已经往前挪了一截。'
      )
    }
    if (q.k === 'taxi') {
      if (step === 0)
        return sheet(
          '调度室领钥匙',
          '交班牌写的是泽 T' + pin + '，找同号钥匙。',
          mark('T', pin),
          '钥匙柄上缠着两圈白胶布。',
          '值班员扫了一眼钥匙，又开了一次柜门。'
        )
      if (step === 1)
        return sheet(
          '接到乘客',
          '约在' + addr[2] + '，乘客手机尾号 ' + digit + '。',
          [
            [addr[2], digit],
            [addr[1], digit],
            [addr[2], digit - 1],
          ],
          '行李放好。后窗雾气还没散。',
          '找错了人，绕去街角又接了一次。'
        )
      const before = 1000 + (id % 800),
        after = before + q.trip
      return sheet(
        '交班前核表',
        '接班时计时器是 ' + before + '，交班时是 ' + after + '。补上这趟的计费分钟。',
        [
          [q.trip + ' 分', '司机联'],
          [q.trip - 2 + ' 分', '司机联'],
          [q.trip + 3 + ' 分', '司机联'],
        ],
        '收银机咬住纸头，滋地吐出一截。',
        '账上差一笔，陪会计翻完这一摞。'
      )
    }
    if (step === 0) {
      const first = 1 + (id % (q.n - 1))
      return sheet(
        '锅台分两拨',
        '接了 ' + q.n + ' 份，第一锅已分 ' + first + ' 盒。第二锅备几份？',
        [
          [q.n - first + ' 份', '第二锅'],
          [q.n - first + 1 + ' 份', '第二锅'],
          [q.n - first + 2 + ' 份', '第二锅'],
        ],
        '每盒都有一点焦边。',
        '锅边多出一捧面，又给下一个灶分过去。'
      )
    }
    if (step === 1)
      return sheet(
        '给特别备注贴签',
        caller(s, q)[0] + ' 这一份是 ' + digit + ' 号，单独装袋。',
        [
          ['#' + digit, '单装'],
          ['#' + (digit - 1), '单装'],
          ['#' + digit, '合装'],
        ],
        '纸袋上画了一个小圆。',
        '骑手拿手机逐字对了一遍，拆袋重装。'
      )
    const each = fare(q).merchant
    return sheet(
      '档口日结',
      '一盒结 ¥' + each + '。师傅把计算器拿走了，替他填上 ' + q.n + ' 盒的结款。',
      [
        ['¥' + each * q.n, '档口联'],
        ['¥' + each * (q.n - 1), '档口联'],
        ['¥' + each * (q.n + 1), '档口联'],
      ],
      '轰鸣的排气扇停了。',
      '退回重填，隔壁灶先下了班。'
    )
  }
  const calls = (s: State, r: Step) => {
    const { q, picks } = r
    return picks.map((i, n) => challenge(s, { q, picks: picks.slice(0, n) })?.right !== i)
  }
  const wait = 12
  const seal = (q: Ticket) =>
    Array.from(JSON.stringify(q))
      .reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261)
      .toString(36)
  const deposit = (q: Ticket) => paper(q.k) + ' · ' + seal(q)
  const charge = (q: Ticket) => q.fee - (q.fuel || 0)
  const result = (q: Ticket, misses: number) => Math.max(1, receipt(q).gross - Math.min(6, misses * 2))
  const wage = (q: Ticket) => 'stall' + serial(q.at)
  function finish(s: State, api: Api, drop = false, extra = 0) {
    const shift = active(s)
    assert(shift && s.vendor, '没有待交的工单。')
    const { q, txn } = shift,
      { k, at, z } = q
    const misses = Math.min(3, calls(s, shift).filter(Boolean).length + extra)
    const amount = drop ? 0 : result(q, misses)
    s.vendor.book.push({
      k,
      at,
      z,
      end: s.t,
      txn,
      drop,
      misses,
      amount,
      q,
      ...(shift.ready ? { ready: shift.ready } : {}),
      ...(shift.refill ? { refill: shift.refill } : {}),
    })
    s.vendor.shift = null
    if (drop) {
      if (s.mode !== 'end')
        api.note(s, '转给下一位', '代班员接手' + roles[k][0] + '。已交费用和领用的原料不退，本时段没有工钱。')
      return
    }
    if (k === 'freight') {
      s.loc = q.to
      s.door++
      services.Garage.drive(s, Math.max(1, q.stages[2] - q.cages * 9), q.km)
      services.Parking.arrive(s, z, api)
    }
    if (!s.workDays.includes(day(s))) s.workDays.push(day(s))
    assert(
      api.L.earn(
        s.l,
        wage(q),
        services.W.apps[roles[k][1]][0] + ' · ' + roles[k][0],
        amount * 100,
        s.t,
        Math.min(amount, charge(q)) * 100
      ),
      '回单已经过账。'
    )
    api.note(
      s,
      '签收 · ' + roles[k][0],
      caller(s, q)[1] +
        (misses ? ' 代班帮工分走 ¥' + (receipt(q).gross - amount) + '。' : '') +
        ' 应结 ¥' +
        amount +
        '，先期已付 ¥' +
        q.fee +
        '。'
    )
    api.advance(s, 0)
  }
  function finishNoodles(s: State, api: Api, drop: boolean, extra?: number, refill?: string) {
    const shift = active(s)
    assert(shift?.q.k === 'noodles', '没有要交的炒面。')
    if (extra === undefined) {
      const r = services.Hawker.replay(s)
      extra = r.misses
      refill = r.refill
    }
    if (refill === 'cup' || refill === 'flask') shift.refill = refill
    delete s.hawkerShift
    finish(s, api, drop, extra)
  }
  function bookTruck(s: State, route: Road, api: Api) {
    const o = offer(s, 'freight')
    assert(!o.reason, o.reason)
    const q = o.q
    assert(route.energy && q.to === s.forecourtShift?.to && route.fee === q.fuel, '平台已换单。')
    q.stages[2] -= route.energy.delay
    api.pay(s, deposit(q), charge(q), true)
    api.energy(s, q.energy, o.app)
    return { q, txn: transaction(s) }
  }
  function collectTruck(s: State, api: Api) {
    assert(s.vendor && s.forecourtShift?.route && s.forecourtShift.booking, '平台已换单。')
    const { route, booking } = s.forecourtShift
    services.Energy.burn(s, route, api)
    services.Parking.pass(s, paper('freight'), charge(booking.q))
    s.vendor.shift = { ...booking, ready: s.t, picks: [] }
    api.note(
      s,
      '小货快运 · 已领单',
      '绑带锁紧，开往' + zone(booking.q.to) + '。先期已付 ¥' + booking.q.fee + '。'
    )
  }
  function act(s: State, a: string, k: string, api: Api) {
    const { energy, note, pay, advance } = api
    const current = active(s)
    if (current) {
      assert(current.q.k !== 'noodles', '炒面要在灶前交餐。')
      if (a === 'drop' && k === 'yes') return finish(s, api, true)
      assert(a === 'choose', '先把手里的单交回。')
      const check = challenge(s),
        index = api.index(k),
        { q } = current
      assert(check && int(index, 0, 2), '请核对手边的单据。')
      const reason = noisy(s)
      assert(!reason, reason)
      const miss = index !== check.right,
        minutes = check.minutes + (miss ? wait : 0)
      const final = check.step === 2,
        truck = q.k === 'freight'
      s.labor = truck
        ? final
          ? 'drive'
          : 'outside'
        : q.k === 'courier'
          ? 'outside'
          : q.k === 'taxi' && check.step === 1
            ? 'drive'
            : 'inside'
      api.timed(s, 'workMinutes', minutes)
      delete s.labor
      current.picks.push(index)
      s.effort = (s.effort || 0) + Math.ceil(minutes * (truck || q.k === 'courier' ? 1 : 0.8))
      if (s.mode === 'end') return finish(s, api, true)
      note(s, check.title, miss ? check.error + ' 多用 ' + wait + ' 分，帮工分 ¥2。' : check.ok)
      if (final) finish(s, api)
      return
    }
    assert(known(k), '这单已交。')
    assert(!s.job && !s.loaded && !s.shift && !s.bench && !s.journey, '先完成手里的工作。')
    assert(a === 'card' || a === 'start' || (a === 'pantry' && k === 'noodles'), '工单类型不符。')
    const o = offer(s, k, a === 'pantry')
    s.vendor ??= blank()
    s.inside = null
    if (a === 'card') {
      assert(!o.sign, o.sign)
      pay(s, cardName(k), o.price, true)
      energy(s, 12 + o.extra, o.app)
      s.vendor.cards[k] = transaction(s)
      advance(s, o.min)
      note(s, o.name + ' · 已登记', o.card + '办妥，本季通用。')
      return
    }
    assert(!o.reason, o.reason)
    const { q } = o
    if (k === 'freight') {
      const route = services.W.road(s, s.loc, q.to, true)
      if (route.energy?.add) return services.Forecourt.trip(s, k, q.to, route, api)
      services.Energy.burn(s, route, api)
    }
    pay(s, deposit(q), charge(q), true)
    const txn = transaction(s)
    energy(s, q.energy, o.app)
    services.Parking.pass(s, paper(k), charge(q))
    if (q.bags) services.Supply.remove(s, 'meals', s.loc, q.bags, 'sold')
    if (k === 'noodles') {
      services.Winter.serve(s)
      for (const [id, n] of Object.entries(o.goods))
        for (let i = 0; i < n; i++) assert(services.Provisions.take(s, id), '备菜数量有变。')
    }
    s.vendor.shift = { q, txn, picks: [] }
    if (k === 'noodles') services.Hawker.restore(s, true)
    note(
      s,
      o.name + ' · 已领单',
      o.details + (q.own ? ' 带来 ' + items(o.goods) + '。' : '') + ' 预付 ¥' + q.fee + '。'
    )
  }
  function valid(s: State) {
    if (s.vendor === undefined) return true
    try {
      if (!isVendor(s.vendor)) return false
      const { cards, book, shift } = s.vendor
      if (!Object.keys(cards).length) return false
      const rows = new Map(s.l.entries.map((e) => [e.id, e]))
      for (const [k, txn] of Object.entries(cards)) {
        const e = rows.get(txn)
        if (!known(k) || !e || e.amount !== -100 * roles[k][3] || e.label !== cardName(k) || e.at > s.t)
          return false
      }
      const qOK = (q: Ticket, txn: string) => {
        if (q.at > s.t || stage(q.at) < 0 || q.own > q.n || (q.fuel ?? 0) >= q.fee) return false
        const row = rows.get(txn),
          card = rows.get(cards[q.k])
        return (
          card &&
          card.at + roles[q.k][4] * 60 <= q.at &&
          row &&
          row.label === deposit(q) &&
          row.at === q.at &&
          row.amount === -100 * charge(q) &&
          (q.k === 'freight' ? q.to !== q.z && q.n === 1 && q.cages > 0 : q.to === q.z)
        )
      }
      const booking = s.forecourtShift?.booking
      if (booking && (!isBooking(booking) || !qOK(booking.q, booking.txn) || booking.q.k !== 'freight'))
        return false
      const validStart = (r: { ready?: number; q: Ticket; at?: number }) =>
        r.ready === undefined ||
        (r.q.k === 'freight' && int(r.ready, r.at ?? r.q.at, s.t) && r.ready <= r.q.at + D)
      let before = -1,
        end = -1200
      for (const b of book) {
        const q = b.q
        if (
          !qOK(q, b.txn) ||
          !validStart(b) ||
          (b.refill !== undefined &&
            (!q.wok ||
              q.k !== 'noodles' ||
              b.refill !== services.Hawker.line(s, q).find((g) => g.urgent)?.vessel)) ||
          b.k !== q.k ||
          b.at !== q.at ||
          b.z !== q.z ||
          !int(b.end, q.at, s.t) ||
          before >= serial(q.at) ||
          end + 1200 > q.at
        )
          return false
        if (b.drop) {
          if (b.amount !== 0 || rows.has(wage(q))) return false
        } else {
          const e = rows.get(wage(q))
          if (
            !e ||
            e.at !== b.end ||
            e.kind !== 'wage' ||
            b.amount !== result(q, b.misses) ||
            b.amount * 100 !== e.amount ||
            b.end !==
              (b.ready ?? q.at) +
                60 * (spent(q) + b.misses * wait + (b.refill ? services.Hawker.service(b.refill) : 0))
          )
            return false
        }
        before = serial(q.at)
        end = b.end
      }
      if (shift === null) return true
      const { q, txn, picks } = shift
      return !!(
        s.mode === 'city' &&
        !s.loaded &&
        !s.job &&
        !s.shift &&
        !s.bench &&
        !s.journey &&
        !s.parcel &&
        qOK(q, txn) &&
        q.z === s.loc &&
        before < serial(q.at) &&
        end + 1200 <= q.at &&
        !rows.has(wage(q)) &&
        validStart(shift) &&
        shift.refill === undefined &&
        (q.k === 'noodles'
          ? services.Hawker.workValid(s, calls(s, shift).filter(Boolean).length)
          : s.t ===
            (shift.ready ?? q.at) + 60 * (spent(q, picks.length) + calls(s, shift).filter(Boolean).length * wait))
      )
    } catch {
      return false
    }
  }
  function art(k: Role, z: number) {
    if (k === 'noodles' && services.Aisle?.dish) return services.Aisle.dish('t' + z + '1')
    const wheels =
      '<path fill="#131b2c" d="M6 18h8v8H6zm22 0h8v8h-8z"/><path fill="#bacad9" d="M8 20h4v4H8zm22 0h4v4h-4z"/>'
    const shade = '<path fill="#33475c" d="M1 25h39v2H1z"/>'
    const shape = {
      courier:
        '<path fill="#ef8061" d="M5 6h13v11H5z"/><path fill="#ffe0a1" d="M4 5h15v3H4zm5 5h6v2H9z"/><path fill="#161d2b" d="M17 14h7v2h-7zm9-7h5v3h-5z"/><path fill="#a8e2d7" d="M7 17h14v3h4v-3h2V9h4v8h3v2h-6v4H15v-4H7z"/><path fill="#ffd867" d="M31 10h3v3h-3z"/>',
      freight:
        '<path fill="#82cbd0" d="M2 4h21v16H2z"/><path fill="#4d7894" d="M4 6h2v11H4zm5 0h2v11H9zm5 0h2v11h-2zm5 0h2v11h-2z"/><path fill="#ea7754" d="M24 9h9v4h3v3h3v5H24z"/><path fill="#f8c877" d="M24 8h9v2h-9zm12 9h3v2h-3z"/><path fill="#243c55" d="M26 11h6v5h-6z"/><path fill="#e7e6d7" d="M2 3h21v2H2zM2 19h23v2H2z"/>',
      taxi: '<path fill="#ffd057" d="M2 15h6v-3h3V9h17v3h3v3h7v2h2v5H2zM16 5h7v3h-7z"/><path fill="#b76b42" d="M2 17h37v2H2z"/><path fill="#233854" d="M12 11h6v4h-8v-2h2zm8 0h7v2h2v2h-9z"/><path fill="#fff1b0" d="M16 5h7v1h-7zm-5 4h16v1H11zm25 7h4v2h-4z"/>',
      noodles:
        '<path fill="#ffe3a1" d="M7 11h26v4H7zM13 8h15v4H13z"/><path fill="#e9754f" d="M5 14h31v3h-3v3h-4v3H13v-3H9v-3H5z"/><path fill="#b4c4cf" d="M12 24h17v2H12z"/><path fill="#97d7b4" d="M13 10h4v2h-4zm11 1h5v2h-5z"/>',
    }
    return (
      '<svg aria-hidden="true" shape-rendering="crispEdges" viewBox="0 0 42 29">' +
      shade +
      shape[k] +
      (k === 'noodles' ? '' : wheels) +
      '</svg>'
    )
  }
  const price = (n: number) => (n < 0 ? '−' : '') + '¥' + Math.abs(Math.round(n * 100) / 100)
  const distance = (q: Ticket) =>
    q.k === 'freight'
      ? '至' + zone(q.to)
      : q.k === 'taxi'
        ? '计价 ' + q.trip + ' 分'
        : (q.express ? '专送' : '拼送') + ' × ' + q.n
  function slip(q: Ticket, misses = 0, paid = false) {
    const { gross } = receipt(q)
    const cargo = q.k === 'freight',
      food = q.k === 'noodles',
      bike = q.k === 'courier'
    const row = (a: string, b: string, cl = '') =>
      '<div class="vd-pair ' + cl + '"><span>' + a + '</span><b>' + b + '</b></div>'
    const used = q.burn ?? q.fee - q.base
    const cost = cargo ? q.base + used : q.fee
    const amount = result(q, misses),
      cut = gross - amount
    const owner = food ? '后厨留联' : bike ? '配送员联' : '司机存根'
    const batch = (q.z + 1).toString().padStart(2, '0') + ' / ' + when(q.at)
    const unit = food ? '出餐结价' : bike ? '每单报酬' : cargo ? '运单报酬' : '台班报酬'
    return (
      '<div class="vd-slip"><div class="vd-reference"><b>' +
      owner +
      '</b><time>' +
      batch +
      '</time></div>' +
      row(
        food ? '炒面 · 装盒' : bike ? '炒面 · ' + (q.express ? '专送' : '拼送') : cargo ? zone(q.to) : '本区巡游',
        food || bike ? q.n + (food ? ' 份' : ' 单') : cargo ? q.cages + ' 笼' : q.trip + ' 分'
      ) +
      row(unit, price(gross / q.n)) +
      (cut ? row('帮工分走', price(-cut)) : '') +
      row(paid ? '本次应结' : '预计应结', price(amount), 'vd-top') +
      (cargo
        ? row('绑带与交接', price(-q.base)) + row('油电与路桥折价', price(-used))
        : row(roles[q.k][6], price(-q.fee))) +
      row('余款' + (q.own ? ' · 未计自备料' : ''), price(amount - cost), 'vd-sum vd-top') +
      (cargo ? row('现金流 · 预付后', price(amount - q.fee)) : '') +
      '<div class="vd-perf"><i aria-hidden="true"></i><small>不含登记费及银行代扣</small></div></div>'
    )
  }
  function header(s: State, q: Ticket) {
    return (
      '<div class="vd-head"><div><small>' +
      zone(q.z) +
      ' ／ ' +
      (stalls[stage(q.at)] || '收档') +
      '</small><b>' +
      roles[q.k][0] +
      '</b></div>' +
      art(q.k, q.z) +
      '</div>'
    )
  }
  const stops = {
    courier: ['取袋', '选路', '验码'],
    freight: ['装车', '封签', '进场'],
    taxi: ['领车', '接客', '核表'],
    noodles: ['下锅', '贴签', '日结'],
  }
  function strip(q: Ticket, i: number) {
    return (
      '<div class="vd-strip">' +
      stops[q.k]
        .map(
          (title, n) =>
            '<span class="' +
            (n < i ? 'vd-past' : n === i ? 'vd-present' : '') +
            '"' +
            (n === i ? ' aria-current="step"' : '') +
            '><i>' +
            (n < i ? '✓' : n + 1) +
            '</i>' +
            title +
            '</span>'
        )
        .join('') +
      '</div>'
    )
  }
  function vehicle(q: Ticket) {
    const text =
      q.k === 'freight'
        ? '自有车 · 绑带 ' +
          price(q.base) +
          '，补能与路桥 ' +
          price(q.fee - q.base) +
          '。结单后车辆留在' +
          zone(q.to) +
          '。'
        : q.k === 'taxi'
          ? '平台车 · 台班 ' + price(q.base) + '，含油结算另计 ' + price(q.fee - q.base) + '。不动自家油箱。'
          : q.k === 'courier'
            ? '站点单车 · 车篮租金 ' + price(q.fee) + '。自家车仍停在原处。'
            : '共享厨房 · 灶租 ' + price(q.base) + '，档口料钱 ' + price(q.fee - q.base) + '。'
    return '<div class="vd-machine">' + text + '</div>'
  }
  function overview(o: Offer) {
    const { money, q } = o
    const field = (k: string, v: string) => '<div><small>' + k + '</small><b>' + v + '</b></div>'
    return (
      '<div class="vd-rate">' +
      field('应结', price(money.gross)) +
      field('先垫', price(q.fee)) +
      field(q.k === 'freight' ? '扣能耗后' : '本批余', price(money.earnings)) +
      '</div>' +
      vehicle(q)
    )
  }
  function view(s: State, ui: Ui, k: string) {
    const { label, note, row, act, primary } = ui
    const now = active(s),
      b = history(s).at(-1)
    const panel = (html: string) =>
      '<div class="vd vd-' + (now?.q.k || (known(k) ? k : 'front')) + '">' + html + '</div>'
    if (now) {
      const { q, picks } = now,
        check = challenge(s),
        misses = calls(s, now).filter(Boolean).length
      assert(check, '请核对工单。')
      const warning = noisy(s),
        r = caller(s, q)
      return panel(
        header(s, q) +
          strip(q, picks.length) +
          '<div class="vd-stage"><small>第 ' +
          (picks.length + 1) +
          ' / 3 站　·　' +
          check.minutes +
          ' 分</small>' +
          '<strong>' +
          check.title +
          '</strong><p>' +
          check.hint +
          '</p>' +
          (warning
            ? note(warning + ' 这单请转给替班人。')
            : '<div class="vd-options">' +
              check.choices
                .map(([head, sub], i) =>
                  act('vendor:choose:' + i, '<b>' + head + '</b><small>' + sub + '</small>', 'vd-option')
                )
                .join('') +
              '</div>') +
          '<small>有误请帮工，分 ¥2，另用 ' +
          wait +
          ' 分。</small></div>' +
          '<div class="vd-say">' +
          r[0] +
          '</div>' +
          vehicle(q) +
          slip(q, misses) +
          row('vendor:drop:yes', '提前交回', '不结工钱，预付不退。手里这一行要等复核。', '弃单')
      )
    }
    if (!known(k)) {
      const slot = stage(s.t)
      return panel(
        '<div class="vd-board"><b>接活台</b><small>' +
          zone(s.loc) +
          ' ／ ' +
          (stalls[slot] || '收档') +
          '</small></div>' +
          '<div class="vd-clock">' +
          stalls
            .map(
              (name, i) =>
                '<span class="' + (slot === i ? 'vd-on' : '') + '">' + name + ' ' + hm(windows[i]) + '</span>'
            )
            .join('') +
          '</div>' +
          note('每个时段只派一批，21:00 收单。') +
          keys
            .map((key) => {
              const o = offer(s, key),
                text = o.paid ? o.reason || o.mins + ' 分 · ' + distance(o.q) : '先办' + o.card
              const tag = !o.paid ? '登记费' : o.reason ? '' : '预计余'
              const amount = !o.paid ? price(o.price) : o.reason ? '›' : price(o.money.earnings)
              return act(
                'nav:vendor:' + key,
                art(key, s.loc) +
                  '<span><b>' +
                  o.name +
                  '</b><small>' +
                  text +
                  '</small></span><em><small>' +
                  tag +
                  '</small>' +
                  amount +
                  '</em>',
                'vd-tile vd-' + key
              )
            })
            .join('') +
          (b
            ? label('最近一张回单') +
              note(when(b.end) + ' · ' + roles[b.k][0] + ' · ' + (b.drop ? '提前交回' : caller(s, b.q)[1])) +
              (b.drop ? note('已垫 ' + price(b.q.fee) + '，本次无结款。') : slip(b.q, b.misses, true))
            : '') +
          (history(s).length > 1
            ? label('接活存根') +
              history(s)
                .slice(-6, -1)
                .reverse()
                .map((x) => ui.line(when(x.end) + '　' + roles[x.k][0], x.drop ? '转出' : price(x.amount)))
                .join('')
            : '')
      )
    }
    const o = offer(s, k),
      { q, t, sign, reason, paid } = o
    const own = k === 'noodles' ? offer(s, k, true) : null
    const intro = header(s, q) + '<p class="vd-lead">' + o.details + '</p>' + overview(o)
    const progress =
      label('登记册') +
      ui.line(
        t.clean + ' 批准时　' + t.errors + ' 批复核',
        o.rated ? '优先派单' : t.busy >= 4 ? '轮换中' : '普通派单'
      )
    const app = !services.W.level(s, o.app)
      ? row('app:' + o.app, '打开' + services.W.apps[o.app][0], '接单需订阅，基础版可用。', '前往')
      : ''
    const purchase = paid
      ? ''
      : (sign ? note(sign) : primary('vendor:card:' + k, o.card + ' · ¥' + o.price + '　' + o.min + '分')) +
        note('本季一次登记。' + o.card + '收 ¥' + o.price + '，约 ' + o.min + ' 分。')
    const start = (order: Offer, bag: boolean) => {
      const p = order.q
      const title = bag ? '带料接单' : k === 'noodles' ? '档口领料' : '接下这批'
      return (
        (bag
          ? label('自带原料') +
            note(
              p.own
                ? items(order.goods) + '。备 ' + p.own + ' 份，每份另收 ¥1 油盐，缺的在档口补。'
                : '一份手擀面或细挂面配圆白菜和小包酱油。一份菜和酱油够分两盒。'
            )
          : '') +
        (bag && !p.own
          ? ''
          : (bag ? ui.line('带料后余 · 未计自备料', price(order.money.net)) : '') +
            (order.reason
              ? note(bag && reason === order.reason ? '' : order.reason)
              : primary('vendor:' + (bag ? 'pantry' : 'start') + ':' + k, title + ' · 预付 ' + price(p.fee))) +
            note('预计用时 ' + order.mins + ' 分钟。'))
      )
    }
    return panel(
      intro +
        progress +
        purchase +
        app +
        (paid ? start(o, false) + (own ? start(own, true) : '') : '') +
        '<div class="vd-say">' +
        caller(s, q)[0] +
        '</div>' +
        slip(q) +
        note('预付不退。转单或差错要复核，下一批可能减量。') +
        row('nav:vendor', '看其他工种')
    )
  }
  function link(s: State, ui: Ui) {
    const shift = active(s)
    return ui.row(
      'nav:vendor',
      shift ? '回到' + roles[shift.q.k][0] : '在平台谋生',
      shift ? '工单在手 · ' + challenge(s)?.title : '骑手跑腿、送货、出租代班或经营炒面档。',
      shift ? '当班' : '接活台'
    )
  }
  return Object.freeze({
    finishNoodles,
    caller,
    bookTruck,
    collectTruck,
    offer: (s: State, k: string, own = false) => (known(k) ? offer(s, k, own) : null),
    challenge,
    receipt,
    valid,
    act,
    view,
    link,
  })
}
