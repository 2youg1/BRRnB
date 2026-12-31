import { dryLinen, piece, panel, dampSeam } from './bedding.ts'
import { H, end } from './calendar.ts'
import { assertRule } from './rejection.ts'
import type { Cabin, CabinActions, CabinClock, CabinState as State, CabinWeather } from './cabin-air-state'
import type { CabinAirApi } from './cabin-air'
import {
  bedLoss,
  canCharge,
  clamp,
  conditions,
  connector,
  density,
  deposit,
  dryName,
  exchangeAir,
  frozen,
  hasBed,
  humidity,
  initial,
  inVan,
  liquid,
  model,
  openBed,
  penalty,
  readings,
  upholstery,
  valid,
  wet,
  wipe,
  type Fabric,
} from './moisture-model.ts'

type Dependencies = {
  air: Pick<CabinAirApi, 'advance' | 'fan'>
  fabrics: {
    gear(s: State): { mesh: boolean; pouch: boolean; cloth: boolean }
    coat(s: State): Fabric
    bed(s: State): Fabric
  }
  effects(s: State): { trim: number; glass: number } | undefined
  packed(s: State): boolean
  disconnect(s: State): void
  weather(s: State): CabinWeather
}

function ensure(s: State, api: CabinClock) {
  return (s.cabin ||= initial(api.weather(s)))
}

function pane(c: Cabin) {
  if (c.water < 1) return '玻璃干净'
  const ice = frozen(c)
  const drops = liquid(c)
  if (ice >= 1 && drops >= 1) return drops >= 85 ? '霜下的水沿窗槽往下淌' : '窗角的霜边挂着水珠'
  if (ice > drops) return ice < 55 ? '窗角结霜' : '内侧结了一层白霜'
  return drops < 30 ? '玻璃起雾' : drops < 85 ? '窗上挂着水珠' : '水沿窗槽往下淌'
}

const socket = (c: Cabin) =>
  c.fault ? '接口自检失败' : c.blocked || c.port >= 50 ? '充电口已断开' : c.port >= 24 ? '充电口沾水' : '接口正常'
function summary(s: State) {
  const c = s.cabin
  if (model(s) === 'none') return '手机' + (c ? socket(c) : '接口正常') + '。'
  if (!c) return '车窗干净，通风口关着。'
  return (
    [
      pane(c),
      c.vent ? '风口开着' : '风口关着',
      c.port >= 24 || !canCharge(s)
        ? socket(c)
        : hasBed(s)
          ? '寝具' + dryName(c.bedding)
          : '内饰' + dryName(c.trim),
    ].join('，') + '。'
  )
}

function services(s: State) {
  const h = (s.t / H) % 24
  return { air: h >= 8 && h < 16, repair: s.loc === 3 && h >= 9 && h < 20 }
}

function dryPort(c: Cabin) {
  c.port = 0
  c.blocked = false
  c.fault = false
}

type Maintenance = 'drain' | 'vent' | 'wipe' | 'air' | 'port' | 'repair'
type Option = [id: Maintenance, title: string, detail: string, min: number, fee?: number, error?: string]

export function createMoisture(deps: Dependencies) {
  function warmth(s: State) {
    if (model(s) === 'none' || !openBed(s)) return 0
    if (!s.linen) return bedLoss(deps.fabrics.bed(s), s.cabin?.bedding || 0)
    const q = piece(s.linen.quilt),
      m = piece(s.linen.mattress)
    return (q ? bedLoss(q, s.linen.top) : 0) + (m ? bedLoss(m, s.linen.base) : 0)
  }
  const coat = (s: State) => bedLoss(deps.fabrics.coat(s), wet(s))
  function sorption(s: State) {
    const part = deps.fabrics.coat(s)
    const trapped = inVan(s) && s.cabin ? clamp((humidity(s.cabin) - 60) / 40, 1) : 0
    return { uptake: part.uptake, drying: part.drying * (1 - 0.62 * trapped) }
  }
  function tick(s: State, api: CabinClock) {
    if (s.t % H || s.cabin?.at === s.t) return
    const c = ensure(s, api)
    const previous = { ...c }
    const water = s.wallPad?.water ?? 0
    const w = api.weather(s)
    const parked = model(s) !== 'none'
    if (parked && s.cabinAir?.at !== s.t) deps.air.advance(s, H, api)
    const site = s.parking?.hold ? api.weather(s, s.t, s.parking.zone) : w
    const gear = deps.fabrics.gear(s)
    const p = parked ? conditions(s, c, site, 0, deps.air.fan(s)) : null
    c.at = s.t
    if (p)
      upholstery(s, c, site, p, {
        mesh: gear.mesh,
        part: deps.fabrics.bed(s),
        packed: !!hasBed(s) && deps.packed(s),
        gear: deps.effects(s),
      })
    connector(s, c, w, !!p?.sleep, gear.pouch)
    const { note } = api
    if (!note) return
    const notify = (title: string, body: string) => note(s, title, body)
    if (water < 65 && (s.wallPad?.water ?? 0) >= 65) notify('四壁满贴', '下沿鼓起了一个水囊，往软包上滴水。')
    if (c.fault && !previous.fault) notify('接口自检失败', '插头接上又断了。手机屏幕上亮着检修标志。')
    else if (c.blocked && !previous.blocked && !c.fault)
      notify('充电口受潮', '接口旁亮了水滴灯。有线充电已断开，门厅有晾手机的通风架。')
    else if (!c.blocked && previous.blocked && !c.fault) notify('水滴灯熄了', '充电口又能接线了。')
    else if (c.port >= 24 && previous.port < 24)
      notify('口袋里潮了', '手机边框沾着细小的水珠。再湿下去，充电口就要断开了。')
    if (s.parking?.hold) return
    if (c.bedding >= 30 && previous.bedding < 30)
      notify('被窝不再蓬松', '靠车底的那一面沉了，身子压上去有股凉气。')
    if (c.trim >= 52 && previous.trim < 52)
      notify('门边的水印', '侧板软包按下去慢慢弹回来，摸过的地方留下了指印。')
  }
  function options(s: State, c: Cabin) {
    const service = services(s)
    const { cloth } = deps.fabrics.gear(s)
    const rows: Option[] = [
      [
        'drain',
        '揭开墙贴排水',
        cloth ? '用吸水布压干下沿，再贴回去。' : '掀开下沿，沥水后擦净压缝。',
        cloth ? 10 : 20,
        0,
        !s.wallPad || s.wallPad.water < 5 ? '接缝还是干的。' : '',
      ],
      [
        'vent',
        c.vent ? '关上通风口' : '打开通风口',
        c.vent ? '把通风口的拨片合上。' : '常开至手动关闭。不能防止一氧化碳中毒。',
        5,
      ],
      [
        'wipe',
        '擦净窗槽',
        frozen(c) >= 1
          ? cloth
            ? '刮掉浮霜，用吸水布擦净窗框。'
            : '折起旧报纸刮去大半浮霜。'
          : cloth
            ? '吸水布连窗框一块擦干。'
            : '用旧报纸吸去大半水迹。',
        cloth ? 5 : 15,
        0,
        c.water < 1 ? '窗上没有积水。' : '',
      ],
      [
        'air',
        '把寝具搭到雨棚下',
        '雨棚晾绳 08:00–16:00 开放。',
        60,
        0,
        !hasBed(s) || c.bedding < 1 ? '没有要晾的寝具。' : !service.air ? '雨棚的晾绳已收起。' : '',
      ],
      [
        'port',
        c.fault ? '晾干手机并自检' : '把手机留在干燥处',
        '拔掉线，放在门厅通风架上。',
        c.fault ? 120 : 60,
        0,
        c.port < 1 && !c.fault ? '手机没有受潮。' : '',
      ],
      [
        'repair',
        '新湾数码检修',
        '清理接口，做一次通电检查。',
        25,
        28,
        !c.fault ? '接口自检正常。' : !service.repair ? '新湾数码早九点开门，晚八点打烊。' : '',
      ],
    ]
    return rows
      .filter(([id]) => model(s) !== 'none' || id === 'port' || id === 'repair')
      .map(([id, title, detail, min, fee = 0, error = '']) => ({ id, title, detail, min, fee, error }))
  }

  function use(s: State, cmd: string, id: unknown, _b: unknown, api: CabinActions) {
    const c = s.cabin || initial(api.weather(s))
    const action = options(s, c).find((o) => o.id === id)
    assertRule(
      cmd === 'cabin' && action,
      model(s) === 'none' ? '车已经交了，只能照看随身的手机。' : '车上没有这项操作。'
    )
    assertRule(!action.error, action.error)
    if (action.id === 'drain') assertRule(s.t + action.min * 60 <= end, '冬季结束前来不及排水。')
    if (action.fee) api.pay(s, action.title, action.fee)
    s.cabin = c
    const a = action.id
    if (a === 'vent') c.vent = !c.vent
    if (a === 'port' || a === 'repair') deps.disconnect(s)
    const w = api.weather(s)
    api.advance(s, action.min)
    if (s.failure) return
    api.note(s, action.title, finish(s, c, a, w))
  }

  function finish(s: State, c: Cabin, a: Maintenance, w: CabinWeather): string {
    if (a === 'vent') return c.vent ? '一丝风从窗边钻进来。' : '拨片合上，风声小了。'
    if (a === 'wipe') {
      const cloth = deps.fabrics.gear(s).cloth
      const icy = frozen(c) >= 1
      wipe(c, cloth ? c.water : c.water * 0.72)
      c.trim = clamp(c.trim - (cloth ? 12 : 3))
      return icy
        ? cloth
          ? '擦去碎霜，窗槽也见底了。'
          : '碎霜落在报纸上，窗角还有一点白。'
        : cloth
          ? '布角拧出一股水，窗槽也见底了。'
          : '报纸湿透了，边角还留着一点水。'
    }
    if (a === 'drain' && s.wallPad) {
      s.wallPad.water = clamp(s.wallPad.water - (deps.fabrics.gear(s).cloth ? 94 : 65))
      return '把下沿压回铁皮上。' + dampSeam(s.wallPad.water) + '。'
    }
    if (a === 'air') {
      const sunlight = clamp(w.uv / 3, 1)
      const rate = 9 + 21 * sunlight + Math.min(7, w.wind)
      c.bedding = s.linen ? dryLinen(s, rate) : clamp(c.bedding - rate * deps.fabrics.bed(s).drying)
      return '拍了拍被角，收回车里。摸上去' + dryName(c.bedding) + '。'
    }

    dryPort(c)
    return a === 'repair' ? '柜台递来一张自检回单。充电口恢复正常。' : '水滴灯熄了，接口自检通过。'
  }
  function meter(s: State) {
    const c = s.cabin || initial(deps.weather(s))
    return {
      ...c,
      frost: frozen(c),
      ...readings(c),
      window: pane(c),
      socket: socket(c),
      soft: dryName(c.trim),
      bed: dryName(c.bedding),
      wall: s.wallPad
        ? [panel(s.wallPad.sound)?.name, panel(s.wallPad.warm)?.name, dampSeam(s.wallPad.water)]
            .filter(Boolean)
            .join(' · ')
        : '',
      fabrics: s.linen
        ? [piece(s.linen.quilt), piece(s.linen.mattress)]
            .filter((item) => item !== undefined)
            .map((item) => {
              const wet = item.slot === 'quilt' ? (s.linen?.top ?? 0) : (s.linen?.base ?? 0)
              return { name: item.name, description: dryName(wet), wet }
            })
        : [],
      coat: dryName(wet(s)),
      actions: options(s, c).filter((o) => !o.error),
    }
  }
  return {
    tick,
    initial,
    frozen,
    liquid,
    wipe,
    deposit,
    humidity,
    density,
    pane,
    inVan,
    conditions,
    exchangeAir,
    ensure,
    meter,
    dryName,
    valid,
    warmth,
    coat,
    sorption,
    penalty,
    dryPort,
    canCharge,
    use,
    summary,
  }
}
export type MoistureApi = ReturnType<typeof createMoisture>
