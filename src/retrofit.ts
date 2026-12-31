import { connections, heating, timerSeconds } from './fit-energy.ts'
import { checkClearance } from './fitout.ts'
import { assertRule } from './rejection.ts'
import { validate } from '../prototypes/cabin/layout.js'
import { H } from './calendar.ts'
import type { BatteryOffer, HousePowerApi } from './house-power.ts'
import {
  capacity,
  dockMinutes,
  docks,
  hasNewHeater,
  issue,
  powerStatus,
  preheat,
  shops,
  vehicleLot,
  workshopOpen,
  type BatteryRail,
  type HeaterMode,
  type RetrofitPart,
  type RetrofitState,
  type VehiclePowerState as State,
} from './vehicle-power.ts'

type Timing = { late?: number; heat?: boolean }
type Cabin = NonNullable<State['cabin']>
type ComfortProbe = Omit<State, 'heaterRun'> & { heaterRun?: { stop?: string } }
type Dependencies = {
  power: Pick<HousePowerApi, 'offer' | 'handles' | 'valid' | 'chargeIssue'>
  model(s: State): string
  temperature(s: State): number
  network(s: State): { delay: number; station: string; fee: number }
  air: {
    advance(s: State, elapsed: number): void
    heat(s: State, t: number): number
    comfort(s: ComfortProbe, t: number): number
    estimate(
      s: State,
      kind: string,
      minutes: number,
      heater: boolean,
      timing?: Timing
    ): {
      draw: number
      shortfall: string
    }
    blocked(s: State): string
    reserve(s: State): number
    reset(s: State): void
    swap(s: State): void
  }
  moisture: {
    wipe(c: Cabin, grams?: number): void
    frozen(c: Cabin): number
  }
}

type WorkshopAction = RetrofitPart | HeaterMode | 'service' | 'remount' | 'unit-new' | 'charge'
type WorkshopOffer = { a: WorkshopAction; name: string; fee: number; min: number; detail: string; reason: string }
export type RetrofitOffer = BatteryOffer | WorkshopOffer
export type HeaterPlan = {
  bonus: number
  draw: number
  text: string
  air: number
  heater: boolean
  shortfall?: string
}

const parts = {
  floor: ['隔热底板', 118, 95, '床脚与钢板之间垫一层硬毡。'],
  seal: ['尾门压条', 82, 55, '重做门框压条，锁扣另行检修。'],
  pane: ['夹层内窗', 95, 70, '原车窗内加一层透明板，沿窗槽压紧。'],
  liner: ['断桥衬条', 81, 55, '用衬条包住梁柱接缝和脚垫边。'],
  cell: ['驻车电源座（空座）', 109, 65, '只装接口，电池另计。可接固定暖器和排风设备。'],
  unit: ['翻修驻车电暖器', 122, 60, '靠铺位送暖。滤芯与进风格栅需要常清理。'],
} as const satisfies Record<RetrofitPart, readonly [string, number, number, string]>
export const heaterModes = { off: '关机', night: '仅睡时', auto: '昼夜随用' } as const satisfies Record<
  HeaterMode,
  string
>
const isPart = (key: string): key is RetrofitPart => Object.hasOwn(parts, key)
const isMode = (key: string): key is HeaterMode => Object.hasOwn(heaterModes, key)
const damp = (s: State) =>
  (s.cabin?.trim || 0) >= 52 || (s.cabin?.bedding || 0) >= 30 || (s.physio?.wet || 0) >= 45 || s.odor === 1
const issued = (s: State): RetrofitState => ({
  lot: vehicleLot(s),
  installed: {},
  power: 0,
  mode: 'off',
  ice: 0,
  lint: 0,
  at: -1,
})

export function createRetrofit(deps: Dependencies) {
  const air = (s: State) => (s.heaterRun && !s.heaterRun.stop ? deps.air.heat(s, s.t) * 0.46 : 0)
  function swap(s: State) {
    deps.air.swap(s)
    delete s.retrofit
    delete s.heaterRun
  }
  function startup(s: State, kind: string, wake: number) {
    const r = s.retrofit
    if (
      !r ||
      deps.model(s) === 'none' ||
      !['day', 'park', 'heat', 'rough', 'stranded', 'lot', 'doze'].includes(kind) ||
      !(wake > 0)
    )
      return null
    const active = r.mode === 'auto' || (kind !== 'day' && r.mode === 'night')
    const demand = !!(r.installed.unit && active && kind !== 'doze')
    const stop = !demand
      ? ''
      : s.heaterRun?.stop ||
        issue(s, wake) ||
        deps.air.blocked(s) ||
        (!deps.air.reserve(s) ? '暖器余电不足，未启动。' : '')
    return { r, heater: demand && !stop, stop }
  }
  function plan(s: State, kind: string, wake: number, _pack = false, timing?: Timing): HeaterPlan {
    const useFan = s.cabinAir && s.cabinAir.fan !== 'none'
    if (['hotel', 'berth', 'quilt', 'refuge'].includes(kind) && useFan && s.retrofit && wake > 0) {
      const { draw } = deps.air.estimate(s, kind, wake, false, timing)
      return {
        bonus: 0,
        draw,
        text: deps.air.reserve(s) > 0 ? '排风面板仍通电。' : '',
        air: 0,
        heater: false,
      }
    }
    const start = startup(s, kind, wake)
    if (!start) return { bonus: 0, draw: 0, text: '', air: 0, heater: false }
    const { r, heater, stop } = start
    const { draw, shortfall } =
      heater || useFan ? deps.air.estimate(s, kind, wake, heater, timing) : { draw: 0, shortfall: '' }
    const problem =
      s.door >= 3
        ? '尾门没压紧。'
        : s.cabin?.vent
          ? '通风口开着。'
          : damp(s)
            ? '车里摸着潮。'
            : r.ice >= 2
              ? '格栅积霜。'
              : ''
    const text = [stop, heater ? '暖器开关 · ' + heaterModes[r.mode] + '。' : '', problem]
      .filter(Boolean)
      .join('')
    const activeState = heater && !s.heaterRun ? { ...s, heaterRun: {} } : s
    const bonus = deps.air.comfort(activeState, s.t) - deps.temperature(s)
    return { draw, bonus, text, shortfall, heater, air: heater ? deps.air.heat(s, s.t) * 0.46 : 0 }
  }
  function enter(s: State, kind: string, wake: number) {
    if (s.heaterRun || !startup(s, kind, wake)?.heater) return
    s.heaterRun = { at: s.t, until: s.t + wake * 60 }
  }
  function finish(s: State) {
    const run = s.heaterRun
    if (!run) return
    if (run.at < s.t && !s.failure) deps.air.advance(s, s.t - run.at)
    delete s.heaterRun
  }
  function tick(s: State, api?: { note?(s: State, title: string, text: string): void }) {
    const r = s.retrofit
    if (!r || s.t % H || r.at === s.t || !s.cabin) return
    r.at = s.t
    const c = s.cabin
    if (r.installed.liner && c.trim > 0) c.trim = Math.max(0, c.trim - (s.parked || s.asleep ? 0.31 : 0.09))
    const running = heating(s)
    if (r.installed.pane && c.water > 30) deps.moisture.wipe(c, running ? 3 : 1)
    if (!r.installed.unit) return
    const before = r.ice
    const frost = deps.moisture.frozen(c)
    if (c.glass < 0 && frost >= (r.fresh ? 95 : 65) && !running && r.ice < 4) r.ice++
    else if ((c.glass > 2 || frost < 8) && r.ice) r.ice--
    if (before < 2 && r.ice === 2) api?.note?.(s, '窗槽积霜', '窗槽里的冰爬到了暖器格栅上。')
    if (before < 4 && r.ice === 4) api?.note?.(s, '暖器保护', '格栅冻住了，暖器保护灯亮了。')
  }
  function offer(s: State, a: string): RetrofitOffer | null {
    if (deps.power.handles(a)) return deps.power.offer(s, a)
    const r = s.retrofit
    const busy = s.loaded || s.job || s.shift || s.bench || s.journey
    const blocked = deps.model(s) === 'none' ? '车钥匙已经交了。' : busy ? '先把手里的工作交了。' : ''
    const shopError = !shops.includes(s.loc)
      ? '到北岸、东站、造船港或修造厂办理。'
      : !workshopOpen(s)
        ? '车间八点开门，十八点收工。'
        : ''
    if (a === 'unit-new' || isPart(a)) {
      const part = a === 'unit-new' ? 'unit' : a
      const [name, fee, min, detail] = parts[part]
      const reason =
        blocked ||
        (r?.installed[part]
          ? '这件已装好。'
          : part === 'unit' && !r?.installed.cell
            ? '先装驻车电源座。'
            : shopError)
      if (a === 'unit-new')
        return {
          a,
          name: '新驻车电暖器',
          fee: 280,
          min,
          detail: '防霜格栅，滤芯磨耗减少约三成。热量和耗电与翻修机相同。',
          reason,
        }
      return { a, name, fee, min, detail, reason }
    }
    if (a === 'remount' && r?.installed.cell)
      return {
        a,
        name: '电源座换位',
        fee: 0,
        min: 35,
        detail: '凭原座免费调位，工时 35 分钟。电池留用。',
        reason: blocked || shopError,
      }
    if (a === 'charge' && r?.installed.cell) {
      const cap = capacity(s)
      const due = Math.max(0, cap - r.power)
      const grid = deps.network(s)
      const warm = preheat(s)
      const min = dockMinutes(due, grid.delay, warm.min)
      const reason =
        blocked ||
        issue(s, min, true, true) ||
        (!due && !warm.min
          ? '电已充满。'
          : !docks.includes(s.loc)
            ? '本区没有车用充电位。'
            : deps.power.chargeIssue(s, min))
      return {
        a,
        name: '补足驻车电',
        fee: 3 + Math.ceil(due / 120) + grid.fee + warm.fee,
        min,
        detail:
          (warm.min ? '含回温 ' + warm.min + ' 分钟，费用 ¥' + warm.fee + '。' : '') +
          '补入 ' +
          (due / 200).toFixed(2) +
          ' kWh。' +
          grid.station,
        reason,
      }
    }
    if (a === 'service' && r?.installed.unit) {
      const reason = blocked || (!r.lint && !r.ice ? '格栅和滤芯刚清理过。' : '')
      return {
        a,
        name: '换滤芯、除霜',
        fee: 12,
        min: s.items.tool ? 20 : 40,
        detail: '换一块干滤芯，清掉格栅和窗槽积冰。',
        reason,
      }
    }
    if (isMode(a) && r?.installed.unit) {
      return {
        a,
        name: heaterModes[a],
        fee: 0,
        min: 0,
        detail: '',
        reason: blocked || (r.mode === a ? '已经在这个档位。' : ''),
      }
    }
    return null
  }
  function complete(s: State, a: WorkshopAction, rail?: BatteryRail) {
    const r = (s.retrofit ??= issued(s))
    if (a === 'unit-new') {
      r.fresh = true
      a = 'unit'
    }
    if (isPart(a)) {
      r.installed[a] = true
      if (a === 'cell') {
        r.power = 0
        r.rail = rail
      }
      if (a === 'unit') r.mode = 'night'
    } else if (a === 'remount') r.rail = rail
    else if (a === 'charge') {
      r.power = capacity(s)
      deps.air.reset(s)
    } else if (a === 'service') {
      r.ice = 0
      r.lint = 0
      if (s.cabinAir) s.cabinAir.filter = 0
      if (s.cabin) deps.moisture.wipe(s.cabin)
    } else {
      r.mode = a
      if (a === 'off') delete r.preheatUntil
    }
    if (s.fitout && (a === 'cell' || a === 'remount')) {
      s.fitout.pack = r.rail !== 'tail'
      assertRule(!s.fitout.links.heat || s.fitout.pack, '暖器专线还接在壁座上。')
      const problem = validate(s.fitout)
      assertRule(!problem, problem)
      checkClearance(s)
    }
  }
  function valid(s: State): boolean {
    if (s.heaterRun !== undefined || !deps.power.valid(s)) return false
    const r = s.retrofit
    if (r === undefined) return true
    const inRange = (v: number, limit: number) => Number.isSafeInteger(v) && v >= 0 && v <= limit
    return (
      !!r &&
      s.garage?.type !== 'none' &&
      r.lot === vehicleLot(s) &&
      !!r.installed &&
      typeof r.installed === 'object' &&
      !Array.isArray(r.installed) &&
      Object.keys(r.installed).length > 0 &&
      Object.entries(r.installed).every(([k, v]) => isPart(k) && v === true) &&
      (!r.installed.unit || r.installed.cell === true) &&
      typeof r.mode === 'string' &&
      isMode(r.mode) &&
      (r.installed.cell || r.power === 0) &&
      (r.preheatUntil === undefined ||
        (r.installed.unit === true &&
          !!s.fitout?.links.heat &&
          connections(s).heater &&
          inRange(r.preheatUntil, s.t + timerSeconds) &&
          r.preheatUntil > s.t)) &&
      (r.rail === undefined || (r.installed.cell === true && ['wall', 'tail'].includes(r.rail))) &&
      inRange(r.power, powerStatus(s).capacity) &&
      (r.fresh === undefined || (r.fresh === true && r.installed.unit === true && hasNewHeater(s))) &&
      inRange(r.lint, 2880) &&
      inRange(r.ice, 4) &&
      (r.at === -1 || (inRange(r.at, s.t) && r.at % H === 0)) &&
      (r.installed.unit || (r.mode === 'off' && !r.ice && !r.lint))
    )
  }
  return { plan, enter, finish, tick, swap, valid, offer, complete, air, damp }
}

export type RetrofitApi = ReturnType<typeof createRetrofit>
