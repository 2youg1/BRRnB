import { D } from './calendar.ts'
import { cellCm, interior } from './cargo-space.ts'
import { powerStatus, preheat } from './vehicle-power.ts'
import {
  clamped,
  counter,
  delivers,
  fits,
  hoisted,
  mobile,
  mounts,
  seals,
  type BayState as State,
  type Services,
  type Site,
  type Stage,
  type Ticket,
  type WorkOrder,
} from './power-bay-order.ts'

export function site(s: State, p: Pick<Ticket, 'a'>): Site[] {
  switch (p.a) {
    case 'cell':
      return ['wall', 'tail']
    case 'remount':
      return [s.retrofit?.rail === 'tail' ? 'wall' : 'tail']
    case 'floor':
      return ['floor']
    case 'pane':
      return ['glass']
    case 'seal':
      return ['tail']
    case 'liner':
    case 'fan':
      return ['roof']
    default:
      return ['wall']
  }
}
export const tol = (p: Pick<Ticket, 'a'>) => (p.a === 'pane' ? 4 : 6)
export const columns = (s: State, p: Ticket) =>
  mobile(p.a) || p.side === 'tail' || (!mounts(p.a) && s.retrofit?.rail === 'tail') ? 2 : 3

const bendAllowance = 2
function routeIssue(broken: number[], cable: string, row: number) {
  const x = cable.length
  if (x >= broken.length) return '线头已入座。'
  if (broken[x] === row) return ['扣里有锈，软线会磨破。', '这里挨着风叶。', '门锁要从这里过去。'][row]
  const path = [1, ...Array.from(cable, Number), row, 1]
  if (Math.abs(row - path[x]) > 1) return '折角太急，换一层线扣。'
  const turns = path.slice(1).reduce((n, v, i) => n + Math.abs(v - path[i]), 0)
  return turns > bendAllowance ? '线已经绷直了，退一扣。' : ''
}

export function createBench(deps: Services) {
  const draw = (s: State, p: Ticket, tag: string) =>
    deps.stream(s.seed, 'powerbay.' + tag, p.loc, p.a, p.lot, Math.floor(p.at / D))(1000000)
  function quote(s: State, a: string, distance: WorkOrder['distance'] = 10) {
    if (a === 'cabin') return deps.energy.offer(s, 'cabin', distance)
    if (a === 'fan') return deps.air.kit(s)
    if (a === 'measure')
      return {
        a,
        name: '实车放样',
        min: 0,
        fee: 0,
        detail: '从前挡板量到尾门内沿。',
        reason: deps.model(s) === 'none' ? '没有车。' : '',
      }
    return deps.retrofit.offer(s, a)
  }
  const length = (s: State) => interior(s.bed, s.locker, deps.model(s)).length * cellCm
  const measured = (s: State, p: WorkOrder) => Math.abs(p.cm - length(s)) <= 2
  function consignment(s: State, p: Ticket) {
    if (!delivers(p.a)) return draw(s, p, 'tag')
    const { order, pack } = powerStatus(s)
    const receipt = (id?: string) => s.l.entries.find((row) => row.id === id)
    function source(id?: string) {
      const invoice = receipt(id)?.housePower
      return invoice && 'source' in invoice ? invoice.source : undefined
    }
    let key = order?.id
    if (p.a === 'return') key = source(p.paid ? source(p.paid) : pack?.id)
    else if (p.paid && (p.a === 'collect' || p.a === 'cancel')) key = source(p.paid)
    const row = key ? receipt(key) : undefined
    const invoice = row?.housePower ?? quote(s, p.a)
    if (!invoice || !('ready' in invoice) || !invoice.ready) return draw(s, p, 'tag')
    return deps.stream(
      s.seed,
      'powerbay.package',
      invoice.zone,
      invoice.ready,
      invoice.kind,
      row?.at ?? p.at
    )(880)
  }
  function stock(s: State, p: Ticket) {
    if (fits(p.a)) return { title: '厢长适配', value: length(s) + ' cm', options: ['260 cm', '280 cm', '320 cm'] }
    if (p.a === 'service')
      return {
        title: '滤盒印字',
        value: s.retrofit?.fresh ? '防霜芯' : '旧机芯',
        options: ['防霜芯', '旧机芯', '风机网'],
      }
    const n = consignment(s, p) % 880
    const value = 'Z' + (100 + n)
    const options = ['Z' + (101 + n), 'Z' + (110 + n)]
    options.splice(draw(s, p, 'ticket') % 3, 0, value)
    const title =
      p.a === 'collect' ? '提货联' : p.a === 'return' ? '回收联' : p.a === 'cancel' ? '原订单' : '发运签'
    return { title, value, options }
  }
  function rating(s: State, p: Ticket) {
    if (p.a === 'charge') return preheat(s).min ? 1 : deps.delay(s) ? 2 : 3
    if (p.a === 'cabin') return 2
    if (p.a === 'unit' || p.a === 'unit-new') return [300, 330, 375].indexOf(deps.air.heat(s, p.at)) + 1
    return 3
  }
  function obstacles(s: State, p: Ticket) {
    const seed = draw(s, p, 'channel')
    return Array.from({ length: columns(s, p) }, (_, i) => Math.floor(seed / 3 ** i) % 3)
  }
  function wiring(s: State, p: Ticket) {
    const broken = obstacles(s, p)
    const pad = draw(s, p, 'oxidation') % 3
    return { columns: broken.length, broken, pad, limit: broken.length + bendAllowance, set: rating(s, p) }
  }
  const route = (s: State, p: WorkOrder, row: number) => routeIssue(obstacles(s, p), p.cable, row)
  function cableIssue(s: State, p: Ticket, cable: string) {
    const broken = obstacles(s, p)
    for (let i = 0; i < cable.length; i++) {
      const reason = routeIssue(broken, cable.slice(0, i), Number(cable[i]))
      if (reason) return reason
    }
    return ''
  }
  function span(s: State, p: Ticket) {
    const model = deps.model(s)
    return (model === 'insulated' ? 25 : model === 'long' ? 55 : 40) + 5 * (draw(s, p, 'clamp') % 4)
  }
  const tight = (s: State, p: WorkOrder) => Math.abs(p.bolt - span(s, p)) <= tol(p)
  function marks(s: State, p: Ticket) {
    const i = draw(s, p, 'seam') % 4
    return [i, (i + 1 + (draw(s, p, 'edge') % 3)) % 4]
  }
  function stage(s: State, p = s.retrofitShift): Stage {
    if (!p) return 'door'
    if (p.done) return 'receipt'
    const { a } = p
    if (a === 'measure' || fits(a)) {
      if (!measured(s, p)) return 'measure'
      if (a === 'measure') return 'sample'
    }
    if (!mobile(a)) {
      if (!p.match) return 'stock'
      if (fits(a) && !p.side) return 'mount'
      if (hoisted(a) && !p.lifted) return 'lift'
      if (!p.paid) return 'slip'
      if (counter(a)) return 'receipt'
      if (clamped(a) && !tight(s, p)) return 'bolt'
      if (seals(a)) return 'seal'
    }
    if (!p.clean) return 'probe'
    if (p.cable.length < columns(s, p)) return 'wire'
    if (!p.test) return 'dial'
    return p.paid ? 'flow' : 'slip'
  }
  return { quote, length, stock, wiring, route, span, marks, stage, tight, measured, rating, cableIssue }
}
export type Bench = ReturnType<typeof createBench>
