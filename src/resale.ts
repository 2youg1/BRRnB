import { inUse } from './fitout.ts'
import { assertRule as assert } from './rejection.ts'
import { day, minute, D, H, end } from './calendar.ts'
import {
  receiptEntry,
  isResale,
  type State,
  type Transfer,
  type ResaleState,
  type Display,
  type Note,
} from './resale-state.ts'
import type { Good } from './grocer-state'
import type { SeedApi } from './state'
import type { Provisions } from './kitchen-state'
type Services = {
  W: {
    seedAt: SeedApi['at']
    road(s: State, from: number, to: number): { min: number }
    power(s: State): { usable: number }
  }
  Provisions: Provisions
  Platform?: { orders(s: State): readonly { items: Record<string, number> }[] }
  Ledger: { network(s: State): { extra: number } }
  Teller: { receive(s: State, label: string, bills: number[]): void }
  Salvage: { valid(s: State): boolean; title(zone: number): string }
  Workdesk?: { depot(s: State, id: string): string }
  Aisle?: { art(v: Good, detail: boolean): string }
}
type Api = Note & {
  advance(this: void, s: State, minutes: number): void
  energy(s: State, amount: number, app: string): void
}
type Ui = {
  act(this: void, key: string, title: string, style: string): string
  note(this: void, text: string): string
  travel(this: void, zone: number): string
  feedback?: (effect: string) => void
}
type Grade = { id: string; quality: number; fixed: boolean }
type Item = { id: string; name: string }
type Restore = { history: { title: string; text: string }[] }
export function createResale(services: Services) {
  const itemById = (id: string) => {
    const v = services.Provisions.item(id)
    assert(v, '找不到这件旧物。')
    return v
  }
  const traders = [
    '装潢队阿熊',
    '纪姨旧货',
    '西山收纳所',
    '齐家小铺',
    '小彭拆车件',
    '朱工转让',
    '顺路捎一件',
    '码头老金',
    '电修小刘',
    '小薛衣箱',
    '白塔杂件',
    '早班车大姐',
    '一粒扣子',
    '琴姐翻新铺',
    '桥南小张',
    '童师傅',
  ]
  const racks = [
    ['d08', 'd13', 'd15', 'd17', 'd80', 'd83'],
    ['d11', 'd14', 'd18', 'd19', 'd20', 'd32', 'd87', 'd88'],
    ['d45', 'd46', 'd47', 'd48', 'd49', 'd50', 'd51', 'd52', 'd53', 'd54', 'd55', 'd56'],
    [
      'd07',
      'd12',
      'd24',
      'd27',
      'd39',
      'd40',
      'd68',
      'd69',
      'd70',
      'd73',
      'd74',
      'd75',
      'd78',
      'd79',
      'd86',
      'd33',
      'd34',
    ],
  ]
  const stock = racks.flat()
  const sealed = ['d17', 'd55', 'd83', 'd86']
  const quality = ['批次偏软', '常规货', '加固件']
  const captions = [
    ['换了车，带不走。', '家里还有一套，出这套。', '放在店里当备用的。', '箱子没了，见面拿货。'],
    ['合租散伙，一人分了一箱。', '换了住处，有地方开伙了。', '摆摊剩下的，单出。', '搬家，锅碗分开卖。'],
    ['去年冬天买的，自用。', '工服统一发了，腾个地方。', '打包搬家，按件拿。', '寄在老家刚取回来。'],
    ['随车杂物，清一下后厢。', '给铺子腾地方。', '家里重了，出一件。', '先约好，我从楼上拿下来。'],
  ]
  const faultNames = [
    ['手柄轴套松旷', '锅把卡口松', '支架关节磨偏', '储能衰减', '开关接触不稳', '电芯衰减'],
    ['折线发白开裂', '锅底不平', '扣片缺角', '铰链偏斜', '封边起翘', '碗底磨薄', '盒扣松脱', '齿轮有豁口'],
    [
      '足跟塌陷',
      '袜跟磨薄',
      '侧缝脱线',
      '弹力变弱',
      '压胶起翘',
      '绑带龟裂',
      '耳片填充结团',
      '针脚松脱',
      '掌心磨薄',
      '指缝脱胶',
      '内胆老化',
      '内芯塌边',
    ],
    [
      '起绒层磨秃',
      '袜口松弛',
      '吸水层打结',
      '刷毛松动',
      '刮边变形',
      '掌心脱线',
      '织带抽丝',
      '转轴不稳',
      '网眼抽线',
      '涂层磨净',
      '纤维成团',
      '夹层起泡',
      '刷头松脱',
      '铲刃卷边',
      '封条发硬',
      '筷身起刺',
      '擦面脱层',
    ],
  ]
  const stalls = [
    ['东站', '行李桥下', '东广场旧报亭', '红棚北排'],
    ['红砖里', '锅炉房旧门', '钟楼侧门', '南排长凳'],
  ]
  const number = (n: number, min: number, max: number) => Number.isSafeInteger(n) && n >= min && n <= max
  const period = (s: State) => Math.floor((day(s) - 1) / 4)
  const seed = (s: State, k: number) => services.W.seedAt(s.seed, 3850000 + k, 'resale.stall')
  function settlement(gross: number) {
    if (!Number.isSafeInteger(gross) || gross < 0) throw Error('成交额应按分填写。')
    const fee = Math.round(gross / 10)
    return { gross, fee, net: gross - fee }
  }
  const money = (n: number) => '¥' + (n / 100).toFixed(n % 100 ? 2 : 0)
  type Account = ReturnType<typeof settlement>
  const receipt = ({ gross, fee, net }: Account) =>
    '成交 ' + money(gross) + '，手续费 ' + money(fee) + '，转卖到账 ' + money(net) + '。'
  const place = (s: State) => [4, 14].includes(s.loc)
  const open = (s: State, minutes = 0) =>
    place(s) && minute(s) >= 480 && (s.t % D) + minutes * 60 <= 18 * H && s.t + minutes * 60 <= end
  const current = (s: State): ResaleState =>
    s.resale || { goods: {}, bought: [], checked: [], contacts: [], cycle: period(s) }
  function ensure(s: State) {
    const p = (s.resale ??= current(s))
    if (p.cycle !== period(s)) {
      p.cycle = period(s)
      p.checked = []
      delete p.circled
      p.contacts = []
      delete p.legacy
      p.bought = []
      delete p.focus
    }
    return p
  }
  function seller(s: State, lot: number, cycle = 0) {
    const id = seed(s, cycle * 500 + lot) % traders.length
    const raw = seed(s, 80000 + id)
    const score = 60 + (raw % 40)
    const history = 7 + ((raw >>> 9) % 196)
    const note =
      score >= 92
        ? '近几笔验货都对得上。'
        : score >= 80
          ? '上周退过一回差价。'
          : score >= 70
            ? '旧损常得当面追问。'
            : '几次没写清翻修记录。'
    return { id, name: traders[id], score, history, note }
  }
  function claim(s: State, lot: number, actual: number, cycle = 0) {
    const { score } = seller(s, lot, cycle)
    const spread = (seed(s, 50000 + cycle * 500 + lot) % 101) / 100
    return Math.max(0, Math.min(100, Math.round(actual + spread * (100 - score) * 1.13 - 2)))
  }
  const category = (id: string) => racks.findIndex((rack) => rack.includes(id))
  const possible = (q: Grade) => q.quality > 0 && !sealed.includes(q.id) && !q.fixed
  const wear = (q: Grade) => [9, 5, 3][q.quality] + Number(category(q.id) === 0)
  const report = (q: Grade) =>
    quality[q.quality] + ' · ' + (possible(q) ? '可修一次' : q.fixed ? '修过了' : '不收修')
  const signs = [
    ['外壳只有浅划痕', '外壳多处掉漆', '壳缝有些松', '外壳已经开裂'],
    ['边沿还很平整', '握处磨得发亮', '磕碰的地方有些变形', '边口已经豁了'],
    ['缝线还齐整', '边缝起毛', '几处线脚松了', '接缝磨穿了'],
    ['只有浅浅的擦痕', '边角磨白', '边角有些起皮', '边缘已经磨破'],
  ]
  const surface = (q: { condition: number; id: string }) => {
    const n = q.condition
    if (!n) return '已经破损，收起后报废'
    if (n === 100) return '看不出使用痕迹'
    return signs[category(q.id)][n > 75 ? 0 : n > 45 ? 1 : n > 20 ? 2 : 3]
  }
  const sample = (s: State, cycle: number, id: string, salt: number) =>
    seed(s, 200000 + cycle * 1600 + stock.indexOf(id) * 32 + salt)
  function lots(s: State, k: number, cycle: number, legacy = false) {
    const rack = racks[k]
    if (legacy) {
      const first = (seed(s, 95000 + k) % rack.length) + cycle * 3
      return [0, 1, 2].map((i) => rack[(first + i) % rack.length])
    }
    return [...rack].sort((a, b) => sample(s, cycle, a, 1) - sample(s, cycle, b, 1)).slice(0, 3)
  }
  function listing(s: State, id: string, cycle: number, legacy = false) {
    const line = itemById(id)
    const k = category(id)
    const lot = 100 + stock.indexOf(id)
    const key = String(cycle * 1000 + lot)
    const vendor = seller(s, lot, cycle)
    const roll = (salt: number) => sample(s, cycle, id, salt)
    const draw = seed(s, 100000 + cycle * 500 + lot)
    const visible = 12 + (draw % 81)
    const claimValue = claim(s, lot, visible, cycle)
    const shown = legacy ? claimValue : Math.max(10, Math.round(claimValue / 10) * 10)
    const variance = legacy ? 0 : ((roll(2) % 17) - 8) * 0.01
    const asking = Math.min(
      line.price - 1,
      Math.max(2, Math.round(line.price * (0.27 + shown * 0.0046 + (vendor.score - 75) * 0.002 + variance)))
    )
    const meeting = seed(s, 311000 + cycle * 20 + vendor.id)
    const zone = meeting % 2 ? 14 : 4
    const start = 8 + ((meeting >>> 5) % 3)
    const finish = 15 + ((meeting >>> 8) % 4)
    const where = stalls[Number(zone === 14)][1 + ((meeting >>> 12) % 3)]
    const fee = Math.min(12, 1 + Math.ceil(line.price * 0.05))
    const required = k === 0 || sealed.includes(id)
    const damaged = !legacy && roll(3) % 100 < 9 + Math.floor((100 - vendor.score) * 0.67)
    const grade = (draw >>> 10) % 100
    const batch = damaged || grade < 23 ? 0 : grade < 75 ? 1 : 2
    const fixed = (draw >>> 18) % 5 === 0 && !sealed.includes(id)
    const condition = Math.max(5, visible - (damaged ? 10 + (roll(4) % 23) : 0))
    const defect = damaged ? faultNames[k][racks[k].indexOf(id)] : ''
    const story = captions[k][roll(5) % captions[k].length]
    return {
      id,
      key,
      vendor,
      shown,
      asking,
      settlement: settlement(asking * 100),
      fee,
      name: line.name,
      retail: line.price,
      required,
      story,
      zone,
      start,
      finish,
      where,
      condition,
      quality: batch,
      fixed,
      defect,
    }
  }
  function listings(s: State, ref?: string) {
    const p = current(s),
      cycle = period(s)
    const same = p.cycle === cycle
    const legacy = same && (p.legacy || !p.contacts)
    const arriving = new Set((services.Platform?.orders(s) || []).flatMap((order) => Object.keys(order.items)))
    const target = ref === undefined ? null : stock[Number(ref) - cycle * 1000 - 100]
    if (ref !== undefined && !target) return []
    return racks.flatMap((rack, k) =>
      !target || rack.includes(target)
        ? lots(s, k, cycle, legacy)
            .filter((id) => !target || id === target)
            .map((id) => {
              const q = listing(s, id, cycle, legacy)
              const gone = same && p.bought.includes(q.key)
              const checked = same && p.checked.includes(q.key)
              const contacted = checked || (same && !!p.contacts?.includes(q.key))
              const reason = gone
                ? '已售'
                : services.Provisions.canReceive(s, [{ id, qty: 1 }]) ||
                  (arriving.has(id) && '已有同款在路上。') ||
                  ''
              return { ...q, gone, checked, contacted, reason }
            })
        : []
    )
  }
  type Listing = ReturnType<typeof listings>[number]
  type Schedule = Pick<Listing, 'zone' | 'start' | 'finish' | 'required' | 'contacted'>
  type Owned = NonNullable<ReturnType<typeof assess>>
  type Offer = ReturnType<typeof visible>
  function visible(q: Listing) {
    const { settlement: _settlement, condition, quality, fixed, defect, where, ...common } = q
    if (q.checked) return { ...common, checked: true as const, condition, quality, fixed, defect, where }
    return { ...common, checked: false as const, ...(q.contacted ? { where } : {}) }
  }
  const offers = (s: State, ref?: string) => listings(s, ref).map(visible)
  const meeting = (q: Schedule) => stalls[Number(q.zone === 14)][0] + ' · ' + q.start + '–' + q.finish + ' 时'
  const inspectText = (q: Grade & { defect: string }) => (q.defect ? q.defect + '。' : '') + report(q) + '。'
  function contact(s: State, q: Schedule) {
    const signal = services.Ledger.network(s).extra
    const min = 5 + Math.floor(signal / 2),
      energy = 8 + signal
    const last = period(s) * 4 + 4
    const visit = (q.required ? 22 : 10) + (s.loc === q.zone ? 0 : services.W.road(s, s.loc, q.zone).min)
    const reason = q.contacted
      ? '已经约过这件。'
      : s.t + (min + visit) * 60 > Math.min(end, (last - 1) * D + q.finish * H)
        ? '这批来不及交接了。'
        : minute(s) < 360 || minute(s) + min > 1320
          ? '卖家 06–22 时接听。'
          : services.W.power(s).usable < energy
            ? '电量不足，暂时联系不上。'
            : s.l.bill?.arrears
              ? '先在钱包补交通信费。'
              : ''
    return { reason, min, energy }
  }
  function appointment(s: State, q: Schedule, min: number) {
    return !q.contacted
      ? '先联系卖家，约好见面。'
      : s.loc !== q.zone
        ? '约在' + meeting(q) + '。'
        : minute(s) < q.start * 60 || (s.t % D) + min * 60 > q.finish * H || s.t + min * 60 > end
          ? '见面时间 ' + q.start + '–' + q.finish + ' 时，留出 ' + min + ' 分钟。'
          : ''
  }
  const active = (s: State, id: string) =>
    inUse(s, id) ? Infinity : Math.max(s.outfit?.until[id] || 0, s.provisions?.timers[id] || 0)
  function assess(s: State, id: string) {
    if (!stock.includes(id) || !services.Provisions.has(s, id)) return null
    const item = itemById(id)
    const q = current(s).goods[id] || { condition: 100, quality: 2, fixed: false, paid: item.price }
    const offer = Math.max(
      0,
      Math.min(
        Math.floor(q.paid * 0.67),
        Math.floor((item.price * (0.15 + 0.08 * q.quality) * q.condition) / 100)
      )
    )
    const repair = Math.ceil(item.price * 0.19) + 2
    const locked = active(s, id) > s.t
    const occupied = s.kitchen?.boxes?.some(
      (v) =>
        v.bowl === id || ((id === 'd13' || id === 'd14') && v.vessel && (v.mode === 'van') === (id === 'd13'))
    )
    const reason = occupied
      ? '还盛着一份饭。'
      : locked
        ? '正在使用，暂时交不出来。'
        : !q.condition
          ? '已经报废。'
          : ''
    const service = reason || (!possible({ ...q, id }) ? '不收修。' : q.condition > 66 ? '暂时不用修。' : '')
    return {
      ...q,
      id,
      name: item.name,
      offer,
      settlement: settlement(offer * 100),
      repair,
      reason,
      service,
      locked,
    }
  }
  const inventory = (s: State) => stock.map((id) => assess(s, id)).filter((q) => q !== null)
  function tip(s: State, id: string) {
    const q = assess(s, id)
    return q ? surface(q) + '。' : ''
  }
  function discard(s: State, id: string, api: Note) {
    if (!services.Provisions.remove(s, id)) return
    if (s.resale) delete s.resale.goods[id]
    api.note(s, '用到头了', itemById(id).name + ' · 这件已报废。')
  }
  function use(s: State, id: string, api: Note, key = '') {
    if (key === 'lamp') id = 'd80'
    if (key === 'store' || key === 'plug') id = 'd83'
    if (key === 'eat' && services.Provisions.item(id)?.group === '罐头') id = 'd88'
    const q = assess(s, id)
    if (!q) return
    const p = ensure(s)
    const condition = Math.max(0, q.condition - wear(q))
    p.goods[id] = { condition, quality: q.quality, paid: q.paid, fixed: q.fixed }
    if (!condition && !q.locked) discard(s, id, api)
    else if (!condition) api.note(s, '最后一回', q.name + ' · 这次用完就得扔掉。')
    else if (q.condition > 20 && condition <= 20)
      api.note(
        s,
        '磨损明显',
        q.name + ' · ' + surface({ id, condition }) + '。' + (possible(q) ? '旧货摊可以修。' : '这款不收修。')
      )
  }
  function tick(s: State, api: Note) {
    if (!s.resale) return
    for (const [id, q] of Object.entries(s.resale.goods)) {
      if (!q.condition && active(s, id) <= s.t) discard(s, id, api)
    }
  }
  function act(s: State, cmd: string, a: string, b: string, api: Api) {
    if (cmd !== 'resale') return false
    const { advance, note } = api
    assert(a === 'contact' && typeof b === 'string', '请到旧货摊当面看货。')
    const p = ensure(s)
    const q = listings(s, b).find((row) => row.key === b)
    assert(q && !q.reason, q?.reason || '这一批已经换走了。')
    const cost = contact(s, q)
    assert(!cost.reason, cost.reason)
    api.energy(s, cost.energy, 'call')
    if (!p.contacts) {
      p.contacts = [...p.checked]
      p.legacy = true
    }
    p.contacts.push(q.key)
    p.focus = q.key
    advance(s, cost.min)
    note(
      s,
      q.vendor.name + ' · ' + q.name,
      meeting(q) +
        '。在' +
        q.where +
        '见。' +
        (q.required ? '带好验货费 ¥' + q.fee + '。' : '带来当面交接，验不验你定。')
    )
    return true
  }
  function transfer(s: State, api: Transfer) {
    const { pay, counter, note } = api
    assert(
      s.salvageShift &&
        s.salvageShift.receipt === undefined &&
        s.salvageShift.seal &&
        s.salvageShift.money &&
        services.Salvage.valid(s),
      '货和联单没对齐。'
    )
    const { ref, slip, price } = s.salvageShift
    const p = ensure(s)
    const display = (id: string, condition: number) => {
      const sale = s.l.entries.at(-1)
      assert(sale, '还没拿到联单。')
      const shelves = (p.shelves ??= {})
      shelves[s.loc] = { id, condition, receipt: sale.id }
    }
    if (slip === 'tool') {
      services.Teller.receive(s, '旧工具箱转卖', [0, 0, 0, 9])
      display('tool', 58)
      delete s.items.tool
      s.locker = 'none'
      note(s, '旧货摊', '对方数了九张十元。工具箱搬走了。')
    } else if (slip === 'inspect' || slip === 'buy') {
      const q = listings(s, ref).find((row) => row.key === ref)
      assert(q && !q.reason, q?.reason || '这一批已经换走了。')
      if (slip === 'inspect') {
        assert(!q.checked, '拿过验货条了。')
        counter(s, '摊位验货 · ' + q.name, q.fee)
        p.checked.push(q.key)
        p.focus = q.key
      } else {
        assert(!q.required || q.checked, '这件得先当面验货。')
        counter(s, '二手 · ' + q.name, price)
        p.bought.push(q.key)
        services.Provisions.receive(s, itemById(q.id), 1)
        if (q.id === 'd17') services.Provisions.ensure(s).cells = 0
        p.goods[q.id] = { condition: q.condition, quality: q.quality, paid: price, fixed: q.fixed }
        p.focus = q.id
      }
      const measured = '自报 ' + q.shown + '，实测 ' + q.condition + '。' + inspectText(q)
      note(
        s,
        slip === 'inspect' ? '验货条 · ' + q.name : '交接 · ' + q.name,
        (slip === 'inspect' || q.checked ? measured : '没验就收了，拆包时再看成色。') +
          (slip === 'buy' ? '买入价 ' + money(price * 100) + '。' : '')
      )
    } else {
      const q = assess(s, ref)
      assert(q && !q.reason, q?.reason || '这件不在身上。')
      if (slip === 'repair') {
        assert(!q.service, q.service)
        counter(s, '修补 · ' + q.name, q.repair)
        const condition = Math.min(92, q.condition + 32)
        p.goods[ref] = { condition, quality: q.quality, paid: q.paid, fixed: true }
        p.focus = ref
        note(s, '修补 · ' + q.name, '成色回到 ' + condition + '，这件不能再修。')
      } else {
        assert(slip === 'sell' && q.offer, '收货人不接这件。')
        assert(services.Provisions.remove(s, ref), '物品对不上。')
        delete p.goods[ref]
        delete p.focus
        const account = settlement(price * 100)
        pay(s, '转卖 · ' + q.name + ' · 已扣 ' + money(account.fee), -account.net / 100)
        display(ref, q.condition)
        note(s, '收货条', q.name + ' · ' + receipt(account))
      }
    }
  }
  function validDisplay(s: State, zone: string, d: Display) {
    if (!['4', '14'].includes(zone)) return false
    const e = receiptEntry(s, d.receipt)
    if (!e || e.amount <= 0) return false
    if (d.id === 'tool') return zone === '4' && e.label === '旧工具箱转卖'
    return stock.includes(d.id) && e.label.startsWith('转卖 · ' + itemById(d.id).name + ' · ')
  }
  function valid(s: State) {
    const p = s.resale
    if (p === undefined) return true
    if (!isResale(p) || p.cycle > period(s)) return false
    if (p.shelves !== undefined && Object.entries(p.shelves).some(([zone, d]) => !validDisplay(s, zone, d)))
      return false
    for (const list of [p.checked, p.bought, ...(p.contacts === undefined ? [] : [p.contacts])]) {
      if (
        list.some(
          (v) => typeof v !== 'string' || String(+v) !== v || !number(+v - p.cycle * 1000, 100, 99 + stock.length)
        )
      )
        return false
    }
    if (p.circled?.some((k) => !p.checked.includes(k))) return false
    if (p.contacts) {
      const live = new Set(
        racks
          .flatMap((_, k) => lots(s, k, p.cycle, p.legacy))
          .map((id) => String(p.cycle * 1000 + 100 + stock.indexOf(id)))
      )
      if (p.contacts.some((v) => !live.has(v)) || p.checked.some((v) => !p.contacts?.includes(v))) return false
      if (!p.legacy && p.bought.some((v) => !p.contacts?.includes(v))) return false
    }
    for (const [id, q] of Object.entries(p.goods)) {
      if (!stock.includes(id) || !services.Provisions.has(s, id) || q.paid > itemById(id).price) return false
      if (q.condition === 0 && active(s, id) <= s.t) return false
    }
    return true
  }
  const figure = (q: Item) =>
    '<span class="rs-object">' + (services.Aisle?.art(itemById(q.id), true) || '') + '</span>'
  const racksTitle = ['电器', '炊具', '衣物', '日用', '修卖']
  let feedback: Ui['feedback']
  function bind() {
    document.addEventListener(
      'click',
      (event) => {
        if (!(event.target instanceof Element)) return
        const el = event.target.closest('.resale')
        if (!el || el.closest('[inert]')) return
        const button = event.target.closest<HTMLElement>('[data-rs-jump]')
        const detail = event.target.closest('.rs-card summary')
        if (detail) feedback?.('filter:resale')
        if (button) {
          const target = el.querySelector<HTMLElement>('[data-rs-rack="' + button.dataset.rsJump + '"]')
          if (!target) return
          feedback?.('filter:resale')
          target.scrollIntoView({ block: 'start' })
          const node = target.querySelector('summary') || target
          node.focus({ preventScroll: true })
          return
        }
        const action = event.target.closest('button[data-go^="resale:"]')
        if (!action) return
        const prior = action.closest<HTMLElement>('.rs-rack')?.dataset.rsRack
        requestAnimationFrame(() => {
          if (el.isConnected || document.querySelector('.confirm')) return
          const panel = document.querySelector('.sheet .resale')
          if (!panel || panel.closest('[inert]')) return
          const entry =
            panel.querySelector<HTMLElement>('.rs-card[open]') ||
            panel.querySelector<HTMLElement>('[data-rs-rack="' + prior + '"]')
          if (!entry) return
          entry.scrollIntoView({ block: 'start' })
          const next = entry.querySelector('summary') || entry
          next.focus({ preventScroll: true })
        })
      },
      true
    )
  }
  function view(s: State, ui: Ui) {
    const { act, note, travel } = ui
    feedback = ui.feedback
    const slots = offers(s)
    const mine = inventory(s)
    const focus = current(s).focus
    const last = Math.min(100, period(s) * 4 + 4)
    const visit = (ref: string, label: string) => act('nav:salvage:' + ref, label, 'rs-button rs-pay')
    const clip = (q: Item, right: string, detail: string) =>
      '<summary>' +
      figure(q) +
      '<span class="rs-cap"><b>' +
      q.name +
      '</b><small>' +
      detail +
      '</small></span><strong>' +
      right +
      '</strong></summary>'
    const gauge = (n: number) => '<span class="rs-gauge"><i style="width:' + n + '%"></i></span>'
    const wrap = (key: string, title: string, info: string, buttons: string) =>
      '<details class="rs-card"' +
      (focus === key ? ' open' : '') +
      '>' +
      title +
      '<div class="rs-info">' +
      info +
      (buttons ? '<div class="rs-line">' + buttons + '</div>' : '') +
      '</div></details>'
    const settlementLine = (q: Account) =>
      '<div class="rs-receipt"><span>成交 <b>' +
      money(q.gross) +
      '</b></span><span>手续费 10% <b>−' +
      money(q.fee) +
      '</b></span><span>净收 <b>' +
      money(q.net) +
      '</b></span></div>'
    const buy = (q: Offer) => {
      const who = q.vendor
      const text =
        (q.checked
          ? '<em>实测 ' + q.condition + '</em>'
          : q.contacted
            ? '<em>已约</em>'
            : '自述 ' + q.shown / 10 + ' 成') +
        ' · ' +
        meeting(q)
      const title = clip(q, q.gone ? '已售' : '¥' + q.asking, text)
      const facts = q.checked
        ? '<div class="rs-result"><b>验货条</b><span>自述 ' +
          q.shown +
          '　实测 ' +
          q.condition +
          '</span>' +
          gauge(q.condition) +
          '<p>' +
          inspectText(q) +
          '</p></div>'
        : '<p>“' + q.story + '”　' + (q.required ? '需现场验货。' : '可不验货直接收下，拆封后不退。') + '</p>'
      const info =
        '<div class="rs-vendor"><b>' +
        who.name +
        '</b><span>信用 ' +
        who.score +
        ' · ' +
        who.history +
        ' 笔</span></div><p>' +
        who.note +
        '</p>' +
        facts +
        '<p>新品参考 ¥' +
        q.retail +
        (q.id === 'd17' ? ' · 储能箱空电交接' : '') +
        '</p>'
      if (q.reason) return wrap(q.key, title, info + '<p>' + q.reason + '</p>', '')
      if (!q.contacted) {
        const call = contact(s, q)
        return wrap(
          q.key,
          title,
          info + '<p>验货 ¥' + q.fee + ' · 12 分钟</p>' + (call.reason ? '<p>' + call.reason + '</p>' : ''),
          call.reason
            ? ''
            : act('resale:contact:' + q.key, '联系卖家 · ' + call.min + ' 分钟', 'rs-button rs-dial')
        )
      }
      const place = '<p class="rs-meet">' + q.where + '　' + meeting(q) + '</p>'
      if (s.loc !== q.zone) return wrap(q.key, title, info + place + travel(q.zone), '')
      const route = appointment(s, q, q.required && !q.checked ? 12 : 10)
      const check = q.checked ? '' : '验货 ¥' + q.fee + ' · 12 分钟。'
      const sale = '交接 ¥' + q.asking + ' · 10 分钟。'
      return wrap(
        q.key,
        title,
        info + place + '<p>' + check + sale + route + '</p>',
        route ? '' : visit(q.key, '到摊位看货')
      )
    }
    const sell = (q: Owned) => {
      const title = clip(q, q.offer ? '净收 ' + money(q.settlement.net) : '不收', surface(q))
      const info =
        '<p>' + (q.service || '摊主接修。每件只修一次。') + '</p>' + (q.offer ? settlementLine(q.settlement) : '')
      const repair = q.service ? '' : '<p>修补 ¥' + q.repair + ' · 32 分钟</p>'
      const extra = ['d17', 'd83'].includes(q.id) ? '<p>电量随货交出，不另计价。</p>' : ''
      const sale = !q.reason && q.offer ? '<p>卖出净收至多 ' + money(q.settlement.net) + ' · 16 分钟</p>' : ''
      return wrap(
        q.id,
        title,
        info + extra + repair + sale,
        place(s) && (repair || sale) ? visit(q.id, '带到秤前') : ''
      )
    }
    const head =
      '<div class="rs-banner">' +
      (services.Workdesk?.depot(s, 'resale') || '') +
      '<div><b>东站旧市 × 红砖里</b><span>挂至第 ' +
      last +
      ' 天</span></div></div>'
    const locations = place(s)
      ? visit('', services.Salvage.title(s.loc)) +
        (open(s, 10) ? '' : note(s.loc === 4 ? '夜秤只收车用工具箱。' : '摊主收工了。明早八点再来。'))
      : mine.length || s.items.tool
        ? '<details class="rs-away"><summary>去收货摊卖出或修补</summary>' + travel(4) + travel(14) + '</details>'
        : ''
    const buttons =
      '<div class="rs-index">' +
      racksTitle.map((n, i) => '<button data-rs-jump="' + i + '">' + n + '</button>').join('') +
      '</div>'
    const group = (k: number, desc: string, body: string) =>
      '<section class="rs-rack" data-rs-rack="' +
      k +
      '" tabindex="-1"><div class="rs-sign"><b>' +
      racksTitle[k] +
      '</b><span>' +
      desc +
      '</span></div>' +
      body +
      '</section>'
    const market = racks
      .map((_, k) =>
        group(
          k,
          ['当面验过再付', '可当面查损耗', '问清翻修记录', '按件交接'][k],
          slots
            .filter((q) => category(q.id) === k)
            .map(buy)
            .join('')
        )
      )
      .join('')
    const owned = group(
      4,
      '收货修补 08–18 时',
      locations + (mine.length ? mine.map(sell).join('') : note('带旧锅、衣物或电器来估价。'))
    )
    const rules =
      '<div class="rs-rules"><span>06–22 时联系卖家，再到场验货。</span><span>成色是卖家的说法。验货单另付。</span></div>'
    return (
      '<div class="resale">' +
      head +
      buttons +
      rules +
      act('nav:motorpool', '<span>二手车市</span><small>车源与挂牌价 ›</small>', 'rs-motors') +
      market +
      owned +
      '</div>'
    )
  }
  function restore(s: Restore) {
    if (!Array.isArray(s.history)) return
    for (const line of s.history) {
      if (typeof line?.title !== 'string' || typeof line.text !== 'string') continue
      if (line.title.startsWith('交接 · ') || line.title.startsWith('验货条 · ')) {
        line.text = line.text
          .replace(/成交 (¥[\d.]+)，手续费 ¥[\d.]+，卖家实收 ¥[\d.]+。$/, '买入价 $1。')
          .replace(/余 \d+ 次 · /, '')
          .replace('，损耗偏快。', '。')
          .replace('拆包后再看余次。', '拆包时再看成色。')
      }
      if (line.title === '快磨穿了') line.text = line.text.replace('还够用两次。', '磨损明显。')
    }
  }
  return Object.freeze({
    bind,
    restore,
    settlement,
    seller,
    claim,
    offers,
    inventory,
    assess,
    tip,
    use,
    tick,
    act,
    contact,
    appointment,
    open,
    transfer,
    report,
    surface,
    category,
    valid,
    view,
  })
}
