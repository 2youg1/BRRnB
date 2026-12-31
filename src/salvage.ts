import { assertRule as assert } from './rejection.ts'
import { end } from './calendar.ts'
import {
  receiptEntry,
  isSlip,
  isSalvage,
  type SalvageShift,
  type Trade,
  type Slip,
  type State,
  type Transfer,
} from './resale-state.ts'
import type { StoreUi } from './grocer-state'
import type { SeedApi } from './state'
import type { Provisions } from './kitchen-state'
import type { createResale } from './resale'
type Api = Transfer & { advance(this: void, s: State, minutes: number): void }
type Resale = ReturnType<typeof createResale>
type Services = {
  W: { seedAt: SeedApi['at'] }
  Provisions: Provisions
  Resale: Resale
  Purse: { paperPart(s: State, money: number): number; chargeable(s: State): boolean }
}
type Offer = ReturnType<Resale['offers']>[number]
type Checked = Extract<Offer, { checked: true }>
const current = (s: State) => {
  const v = s.salvageShift
  assert(v, '先把东西搬到秤边。')
  return v
}
export function createSalvage(services: Services) {
  const local = (z: number) => z === 4 || z === 14
  const title = (z: number) => (z === 4 ? '东站旧货摊 · 回收站' : '红砖里旧货摊')
  const link = (s: State, ui: Pick<StoreUi, 'row'>) =>
    ui.row(
      'nav:salvage',
      title(s.loc),
      '寄卖、修补 08–18 时' + (s.loc === 4 ? ' · 全天收工具箱 ¥90' : ''),
      '进摊',
      'tool'
    )
  const int = (n: number, a: number, b: number) => Number.isSafeInteger(n) && n >= a && n <= b
  const amount = (b: string) => (typeof b === 'string' && /^(0|[1-9]\d{0,4})$/.test(b) ? +b : -1)
  const minutes = { tool: 15, sell: 16, repair: 32, inspect: 12, buy: 10 }
  const elapsed = (v: Trade) => (v.checked ? 12 : v.pinned ? 3 : Number(v.unpacked))
  const left = (v: Trade, kind: Slip) => minutes[kind] - (v.checked ? 0 : elapsed(v))
  const empty: Pick<Trade, 'slip' | 'price' | 'seal' | 'money' | 'fix'> = {
    slip: '',
    price: 0,
    seal: false,
    money: false,
    fix: 0,
  }
  function toolbox(s: State) {
    if (!s.items.tool || !['front', 'rear'].includes(s.locker)) return null
    return {
      id: 'tool' as const,
      name: '车用工具箱',
      offer: 90,
      reason: s.loc !== 4 ? '东站夜秤全天收工具箱。' : s.loaded ? '货笼压着，卸完再来。' : '',
      service: '整箱回收，扳手、钳子和油都得在。',
    }
  }
  const mine = (s: State) => [toolbox(s), ...services.Resale.inventory(s)].filter((q) => q !== null)
  const find = (s: State, ref: string): Item | null | undefined =>
    ref === 'tool'
      ? toolbox(s)
      : /^d\d\d$/.test(ref)
        ? services.Resale.assess(s, ref)
        : services.Resale.offers(s, ref).find((q) => q.key === ref)
  type Item = Offer | NonNullable<ReturnType<typeof toolbox>> | NonNullable<ReturnType<Resale['assess']>>
  const trade = (q: Item) => (q.id === 'tool' ? 'tool' : 'key' in q ? 'buy' : 'sell')
  function issue(s: State, q: Item | null | undefined, min: number) {
    if (!q) return '货架上找不到这件。'
    if (q.reason) return q.reason
    if (s.t + min * 60 > end) return '来不及在入春前办完。'
    if ('key' in q) return services.Resale.appointment(s, q, min)
    if (q.id === 'tool') return ''
    return services.Resale.open(s, min) ? '' : '收货修补 08–18 时，请留足办理时间。'
  }
  function startIssue(s: State, q: Item | null | undefined) {
    if (!q) return '找不到这件旧物。'
    if ('key' in q) return issue(s, q, !q.checked && q.required ? 12 : 10)
    if (q.id === 'tool') return issue(s, q, 15)
    if (!q.offer && q.service) return q.reason || '这件不收，也修不了。'
    return issue(s, q, q.offer ? 16 : 32)
  }
  const pairs = new Set(['d12', 'd40', 'd45', 'd46', 'd48', 'd50', 'd53', 'd54'])
  const split: Record<string, [string, string][]> = {
    tool: [
      ['wrench', '扳手'],
      ['pliers', '钳子'],
      ['oil', '机油'],
    ],
    d11: [
      ['d11', '饭盒'],
      ['lid', '盒盖'],
    ],
    d13: [
      ['d13', '锅体'],
      ['lid', '锅盖'],
      ['cord', '电源线'],
    ],
    d14: [
      ['d14', '锅身'],
      ['lid', '锅盖'],
    ],
    d17: [
      ['d17', '储能箱'],
      ['cord', '充电线'],
    ],
    d20: [
      ['d20', '调料盒'],
      ['lid', '盒盖'],
    ],
    d33: [
      ['stick', '第一双'],
      ['stick', '第二双'],
    ],
    d87: [
      ['d33', '筷子'],
      ['spoon', '勺子'],
    ],
  }
  type Markable = Pick<Item, 'id' | 'name'> & ({ checked?: false } | { checked: true; condition: number })
  function marks(s: State, q: Markable) {
    const id = q.id
    const parts =
      split[id] ||
      (pairs.has(id)
        ? [
            [id, '左只'],
            [id, '右只'],
          ]
        : [[id, q.name]])
    const serial = services.W.seedAt(s.seed, id === 'tool' ? 702 : 800 + Number(id.slice(1)), 'salvage.die')
    const grams = id === 'tool' ? 1300 + (serial % 5) * 100 : services.Provisions.item(id)?.grams
    assert(grams, '找不到这件旧物。')
    const unit = [2, 5, 10, 20, 50, 100, 200].find((u) => grams <= 22 * u)
    assert(unit, '这件太重了。')
    const total = Math.round(grams / unit)
    const weights =
      parts.length === 1
        ? [total]
        : parts.length === 2
          ? [Math.round(total * (pairs.has(id) || id === 'd33' || id === 'd87' ? 0.5 : 0.76))]
          : [Math.floor(total * (id === 'tool' ? 0.4 : 0.62)), Math.floor(total * (id === 'tool' ? 0.3 : 0.2))]
    if (weights.length < parts.length) weights.push(total - weights.reduce((a, b) => a + b, 0))
    const fabric =
      ['d07', 'd12', 'd18', 'd24', 'd34', 'd40', 'd68', 'd70', 'd73', 'd74', 'd75'].includes(id) ||
      services.Resale.category(id) === 2
    const face = (serial >>> 9) % 2 ? (1 as const) : (0 as const)
    const shift = (serial >>> 19) % 3
    const tags = ['泽', '桥', '山', '海', '北', '东']
    return {
      parts,
      weights,
      grams,
      total,
      unit,
      all: (1 << parts.length) - 1,
      fabric,
      face,
      code: tags[(serial >>> 15) % tags.length] + String(100 + (serial % 900)),
      shift,
      spot: q.checked ? (q.condition + shift) % 3 : -1,
    }
  }
  type Marks = ReturnType<typeof marks>
  const load = (m: Marks, v: Trade) => m.weights.reduce((n, g, i) => (v.pan & (1 << i) ? n + g : n), 0)
  const balanced = (m: Marks, v: Trade) => v.pan === m.all && v.tick === m.total
  const ready = (v: Trade) => v.clean === 7
  const claimable = (q: Item): q is Checked =>
    'checked' in q && q.checked && q.shown > q.condition + 5 && q.asking >= 5
  const counter = '再商量一下价钱。'
  function prices(q: Item, v: Trade) {
    const buy = 'key' in q
    const tag = buy ? q.asking : q.offer
    const revised =
      buy && claimable(q) && v.proof
        ? Math.min(
            q.fee,
            Math.floor(tag * 0.2),
            Math.max(0, Math.ceil(((q.shown - q.condition - 5) * tag) / 130))
          )
        : 0
    const limit = buy ? tag - revised : ready(v) ? tag : Math.max(1, Math.floor(tag * 0.76))
    const low = Math.max(1, Math.floor(tag * 0.68))
    const high = buy || q.id === 'tool' ? tag : Math.ceil(tag * 1.21)
    return { tag, limit, low, high, buy }
  }
  function plan(s: State, v: Trade, q: Item, slip: Slip, price: number) {
    if (slip === 'inspect') {
      if (!('key' in q) || q.checked) return '这件不用再验。'
      if (!ready(v)) return '验货条要拓出全号，擦干净再来。'
      if (price !== q.fee) return '验货费对不上。'
    } else if (slip === 'repair') {
      if (!('repair' in q)) return 'service' in q ? q.service : '这件不收修。'
      if (q.service) return q.service
      if (!ready(v)) return '先把印记擦出来，看看配什么件。'
      if (price !== q.repair) return '修补费对不上。'
    } else {
      if (slip !== trade(q)) return '拿错联了。'
      if ('key' in q && q.required && !q.checked) return '这件要先验货，出条才能卖。'
      if (!('key' in q) && !q.offer) return '这件只收修。'
      if (q.id === 'tool' && !ready(v)) return '整套得看厂印，先擦出来。'
      const { low, high, buy, limit } = prices(q, v)
      if (!int(price, low, high) || (q.id === 'tool' && price !== 90)) return '开价超出算盘了。'
      if (buy ? price < limit : price > limit) return counter
    }
    return issue(s, q, left(v, slip))
  }
  function bill(s: State, v: SalvageShift = current(s)) {
    const { gross, fee, net } = services.Resale.settlement(v.price * 100)
    const receive = ['sell', 'tool'].includes(v.slip)
    const money = v.slip === 'sell' ? net : gross
    const paper = receive ? money : services.Purse.paperPart(s, money)
    return { gross, fee: v.slip === 'sell' ? fee : 0, net: money, receive, paper, scan: money - paper }
  }
  function shortage(s: State, due: ReturnType<typeof bill>) {
    if (due.receive) return ''
    return due.net > s.l.cash
      ? '钱不够。钱和单子都可以拿回去。'
      : due.scan && !services.Purse.chargeable(s)
        ? '手机亮不了码，现钞也不够。'
        : ''
  }
  const coupling = (marks: Marks, i: number) => (i + marks.shift) % 3
  function act(s: State, a: string, b: string, api: Api) {
    const { advance } = api
    const v = s.salvageShift
    assert(local(s.loc), '去东站或红砖里的摊上。')
    if (a === 'fetch') {
      assert(!v && typeof b === 'string', '先收回台上的东西。')
      const why = startIssue(s, find(s, b))
      assert(!why, why)
      s.salvageShift = {
        zone: s.loc,
        at: s.t,
        ref: b,
        unpacked: false,
        pan: 0,
        tick: 0,
        pinned: false,
        face: 0,
        clean: 0,
        proof: false,
        checked: false,
        bargain: 0,
        ...empty,
      }
      return
    }
    assert(v && v.zone === s.loc, '先把东西搬到秤边。')
    if (a === 'leave' || a === 'back') {
      delete s.salvageShift
      return
    }
    assert(v.receipt === undefined, '已经钱货两清了。')
    const q = find(s, v.ref)
    assert(q && !q.reason, q?.reason || '没找着那一件。')
    const m = marks(s, q)
    if (!v.unpacked) {
      assert(a === 'unpack', '先解开搭扣。')
      v.unpacked = true
      advance(s, 1)
      return
    }
    if (!v.pinned) {
      const i = amount(b)
      if (a === 'scoop') {
        assert(typeof b === 'string' && /^[012]{2,3}$/.test(b), '先拢好两件。')
        for (const ch of b) {
          const bit = 1 << Number(ch)
          assert(bit <= m.all && !(v.pan & bit), '手里没拢到这些。')
          v.pan |= bit
        }
      } else if (a === 'part' || a === 'take') {
        assert(int(i, 0, m.parts.length - 1), '查查包里的件数。')
        const bit = 1 << i
        assert(a === 'part' ? !(v.pan & bit) : v.pan & bit, '这件已经挪过了。')
        v.pan ^= bit
      } else if (a === 'slide') {
        assert(int(i, 0, 25) && i !== v.tick, '秤砣还在原处。')
        v.tick = i
      } else {
        assert(a === 'pin', '秤还没压平。')
        assert(v.pan === m.all, '包里还有东西，得一起称。')
        assert(balanced(m, v), v.tick < m.total ? '秤盘沉了，游砣往右拨。' : '游砣太远，往左收一点。')
        v.pinned = true
        if ('checked' in q && q.checked) {
          v.clean = 7
          v.face = m.face
          v.proof = claimable(q) && !!s.resale?.circled?.includes(q.key)
        }
        advance(s, 2)
      }
      return
    }
    if (!v.slip) {
      if (a === 'flip') {
        v.face = v.face === 1 ? 0 : 1
        return
      }
      if (a === 'circle') {
        assert(claimable(q) && ready(v) && !v.proof && m.face === v.face, '货得先验清，印记朝上。')
        assert(
          amount(b) === m.spot,
          m.fabric ? '这段针脚还连着。看看旁边的断线。' : '这道是浅擦痕。斜着看，找磨断的地方。'
        )
        v.proof = true
        v.bargain = 0
        assert(s.resale, '还没验过这件。')
        ;(s.resale.circled ??= []).push(q.key)
        return
      }
      if (a === 'wipe') {
        assert(v.face === m.face && typeof b === 'string' && /^[012]{1,3}$/.test(b), '这面没摸到印记，翻过来看。')
        const clean = [...b].reduce((n, c) => n | (1 << Number(c)), v.clean)
        assert(clean !== v.clean, '这儿已经擦干净了。')
        v.clean = clean
        v.bargain = 0
        return
      }
      const slip = a === 'bid' ? trade(q) : b
      assert(a === 'bid' || (a === 'ticket' && ['inspect', 'repair'].includes(b)), '先找摊主开条。')
      assert(isSlip(slip), '先找摊主开条。')
      const price =
        a === 'bid' ? amount(b) : slip === 'inspect' && 'fee' in q ? q.fee : 'repair' in q ? q.repair : 0
      const error = plan(s, v, q, slip, price)
      if (error === counter) {
        assert(price !== v.bargain, '刚才谈过这个数了。')
        v.bargain = price
        return
      }
      assert(!error, error)
      Object.assign(v, { slip, price, bargain: 0 })
      return
    }
    if (a === 'undo') {
      Object.assign(v, empty)
      return
    }
    const error = plan(s, v, q, v.slip, v.price)
    assert(!error, error)
    const due = bill(s)
    if (v.slip === 'repair' && v.fix !== 7) {
      assert(a === 'mend' && typeof b === 'string' && /^[012]{2}$/.test(b), '先对好断口。')
      const i = Number(b[0])
      assert(!(v.fix & (1 << i)) && coupling(m, i) === Number(b[1]), '两头纹路对不上，换个眼。')
      v.fix |= 1 << i
      return
    }
    if (!v.seal) {
      assert(a === 'seal' && amount(b) === due.net, '在写明实收实付的地方盖章。')
      v.seal = true
      return
    }
    if (!v.money) {
      assert(a === 'money' && amount(b) === due.net, '钱放在两人中间再交货。')
      const unavailable = shortage(s, due)
      assert(!unavailable, unavailable)
      v.money = true
      return
    }
    assert(a === 'give' && b === v.ref, '这件还没交到对方手里。')
    const duration = left(v, v.slip)
    services.Resale.transfer(s, api)
    if (v.slip === 'inspect') {
      Object.assign(v, empty, { checked: true, bargain: 0 })
    } else {
      const row = s.l.entries.at(-1)
      assert(row, '还没拿到联单。')
      s.salvageShift = {
        zone: v.zone,
        id: q.id,
        slip: v.slip,
        price: v.price,
        receipt: row.id,
        at: s.t,
      }
    }
    advance(s, duration)
  }
  function valid(s: State) {
    const v = s.salvageShift
    if (v === undefined) return true
    if (
      !isSalvage(v) ||
      !local(s.loc) ||
      v.zone !== s.loc ||
      s.mode !== 'city' ||
      s.journey ||
      s.shift ||
      s.bench ||
      s.vendor?.shift ||
      s.inside
    )
      return false
    if (v.at > s.t) return false
    if (v.receipt !== undefined) {
      if (Object.keys(v).length !== 6) return false
      const e = receiptEntry(s, v.receipt)
      const due = bill(s)
      if (
        !e ||
        e.at !== v.at ||
        e.amount !== (due.receive ? due.net : -due.net) ||
        ![minutes[v.slip], minutes[v.slip] - 3].includes((s.t - v.at) / 60)
      )
        return false
      if (v.slip === 'tool')
        return (
          s.loc === 4 &&
          v.id === 'tool' &&
          e.label === '旧工具箱转卖' &&
          !s.items.tool &&
          s.locker === 'none' &&
          v.price === 90
        )
      if (services.Resale.category(v.id) < 0) return false
      const name = services.Provisions.item(v.id)?.name
      if (!name) return false
      if (v.slip === 'sell')
        return !services.Provisions.has(s, v.id) && e.label.startsWith('转卖 · ' + name + ' · ')
      const q = services.Resale.assess(s, v.id)
      return (
        !!q &&
        (v.slip === 'repair'
          ? q.fixed && q.repair === v.price && e.label === '修补 · ' + name
          : q.paid === v.price && e.label === '二手 · ' + name)
      )
    }
    if (Object.keys(v).length !== 17 || v.at + elapsed(v) * 60 !== s.t) return false
    const q = find(s, v.ref)
    if (!q || q.reason || startIssue({ ...s, t: v.at }, q)) return false
    const m = marks(s, q)
    if (
      (v.pinned && 'checked' in q && q.checked && !ready(v)) ||
      v.proof !== (v.pinned && claimable(q) && !!s.resale?.circled?.includes(q.key))
    )
      return false
    if (v.pan > m.all || (!v.unpacked && (v.pan || v.tick)) || (v.pinned && !balanced(m, v))) return false
    if (!v.pinned && (v.slip || v.checked || v.clean || v.face || v.bargain)) return false
    if (
      v.checked &&
      (!ready(v) ||
        !('checked' in q) ||
        !q.checked ||
        !s.l.entries.some(
          (e) => e.label === '摊位验货 · ' + q.name && e.amount === -q.fee * 100 && e.at === v.at + 180
        ))
    )
      return false
    if (v.bargain && (v.slip || plan(s, v, q, trade(q), v.bargain) !== counter)) return false
    if (!v.slip) return !v.fix && !v.price && !v.money && !v.seal
    if (plan(s, v, q, v.slip, v.price) || (v.money && (!v.seal || shortage(s, bill(s))))) return false
    return v.slip === 'repair' ? !v.seal || v.fix === 7 : !v.fix
  }
  return Object.freeze({
    local,
    title,
    link,
    mine,
    find,
    trade,
    marks,
    load,
    balanced,
    prices,
    claimable,
    issue,
    startIssue,
    plan,
    bill,
    coupling,
    left,
    act,
    valid,
  })
}
