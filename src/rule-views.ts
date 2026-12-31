import type { Simulation } from './rules'
import type { WorldState as State } from './state'
import { model, hasBed, openBed } from './moisture-model.ts'
import { heaterModes } from './retrofit.ts'
import { interior, plan } from './cargo-space.ts'
import { survey, truck } from './vehicle.ts'
import { vehicleSlot } from './cargo.ts'
import { registerVenues } from './venues.ts'

type Counter = {
  row: (id: string, title: string, detail: string, value: string, icon?: string) => string
  label: (text: string) => string
  note: (text: string) => string
  line: (label: string, value: string) => string
}

export function createCargo(game: Simulation) {
  const manifest = (s: State) =>
    s.dockShift ? game.Dock.board(s) : s.loaded && s.job?.count ? game.Dock.manifest(s) : null
  const inspect = (s: State) => {
    const type = game.Garage.model(s)
    if (type === 'none') throw new Error('未持有车辆')
    return survey(s, type, manifest(s))
  }
  const rig = (s: State, board = manifest(s), weather = game.W.weather(s)) => {
    const paint = game.Motorpool.paintwork(s)
    if (!paint) throw new Error('未持有车辆')
    return truck(
      s,
      paint,
      { night: !game.W.daylight(s), snow: weather.sky.includes('雪') },
      board,
      game.Motorpool.badgeNumber(s),
      game.Motorpool.emblem(paint.style),
      game.views?.Film.profile(game.W.minute(s), game.views.Film.load()) ?? { amount: 0, blend: 0, frost: 0 },
      game.CabinAir.motor(s)
    )
  }
  function own(s: State) {
    if (game.Garage.model(s) === 'none') return '<p class="note">车已交割。寄存物品随下次提车取回。</p>'
    return vehicleSlot(inspect(s))
  }

  return { interior, plan, own, inspect, rig }
}

export function pickupLink(game: Simulation, s: State, ui: Pick<Counter, 'row'>) {
  if (game.Pickup.working(s)) return ''
  const orders = game.Pickup.local(s)
  const ready = orders.filter((q) => q.due <= s.t)
  const status = ready.length ? ready.length + ' 单待取' : orders.length ? '配送中' : '全天'
  return ui.row(
    'nav:pickup',
    '街角自提柜',
    game.Platform.position(s.loc) + ' ' + game.Pickup.plate(s.loc) + ' 号',
    status,
    'pin'
  )
}

export function retrofitLink(game: Simulation, s: State, ui: Pick<Counter, 'row'>) {
  const r = s.retrofit
  const q = game.HousePower.status(s)
  const pct = q.live && q.capacity ? Math.floor(((r?.power ?? 0) / q.capacity) * 100) + '%' : '未供电'
  const speed = r?.installed.unit
    ? heaterModes[r.mode] + ' · ' + pct
    : r
      ? Object.keys(r.installed).length + ' 件已装'
      : '隔热、驻车电暖'
  const headline = q.order
    ? game.W.when(q.order.ready) + ' 到货'
    : q.pack?.until
      ? game.W.when(q.pack.until) + ' 到期'
      : speed
  return game.Garage.model(s) === 'none' && !q.order && !q.deposit
    ? ''
    : ui.row('nav:retrofit', '驻车改造', headline, '车间', 'tool')
}

export function moistureView(game: Simulation, s: State, { row, label, note, line }: Counter) {
  const { meter, canCharge } = game.Moisture
  const c = meter(s)
  const buttons = c.actions
    .map((o) => row('cabin:' + o.id, o.title, o.detail, (o.fee ? '¥' + o.fee + ' · ' : '') + o.min + '分'))
    .join('')
  if (model(s) === 'none')
    return (
      label('手机接口') +
      line('充电口', c.socket) +
      buttons +
      (c.fault ? note('新湾数码 09:00–20:00 可检修。') : '')
    )
  const gear = game.Fabrics.gear(s)
  const parts = [
    gear.mesh && '隔潮网垫在下面',
    gear.cloth && '吸水布挂在门边',
    gear.pouch && '手机装了防潮袋',
  ].filter(Boolean)
  return (
    label('后视镜温湿表') +
    line('厢内空气', c.temp.toFixed(1) + '℃ · ' + Math.round(c.rh) + '%') +
    line('窗玻璃', c.window) +
    (s.door >= 4 ? note('尾门锁舌松了。') : '') +
    line('内饰软包', c.soft) +
    (c.wall ? line('四壁满贴', c.wall) : '') +
    (c.fabrics.length
      ? c.fabrics.map((x) => line(x.name + (openBed(s) ? '' : ' · 收起'), x.description)).join('')
      : hasBed(s)
        ? line(game.Fabrics.bed(s).name + (openBed(s) ? '' : ' · 收起'), c.bed)
        : '') +
    (game.Fabrics.coat(s).warmth ? line(game.Fabrics.coat(s).name, c.coat) : '') +
    line('手机', c.socket) +
    (parts.length ? note(parts.join('，') + '。') : '') +
    (!canCharge(s)
      ? note(c.fault ? '接口自检没过。新湾数码检修柜台 09:00–20:00 开放。' : '接口有水，暂时不能插线。')
      : '') +
    label('收拾车厢') +
    buttons +
    (hasBed(s) && c.bedding >= 1
      ? note('雨棚晾绳 08:00–16:00。烘被柜台 · 沿河老城 07:00–19:00 或东站广场 06:00–21:00，东站停水时歇业。')
      : '')
  )
}

type Site = {
  id: string
  zone: number
  site: number
  icon: string
  job?: string
  desc: string
  start?: number
  finish?: number
}
export function createVenues(game: Simulation) {
  const registry = registerVenues(game)
  const locations: Site[] = [
    { id: 'teller', zone: 3, site: 1, icon: 'wallet', desc: '周转柜 · 代收 · 全天自助', start: 9, finish: 17 },
    {
      id: 'workshop',
      zone: 0,
      site: 1,
      icon: 'tool',
      job: '修车',
      desc: '验车报价 · 工位招工',
      start: 7,
      finish: 19,
    },
    { id: 'galley', zone: 1, site: 1, icon: 'food', job: '煎鱼', desc: '双灶煎鱼 · 点饭或接单' },
    {
      id: 'laundry',
      zone: 2,
      site: 1,
      icon: 'jacket',
      job: '洗护',
      desc: '自助洗护 · 配袜熨衣',
      start: 7,
      finish: 19,
    },
    {
      id: 'laundry',
      zone: 4,
      site: 2,
      icon: 'jacket',
      job: '洗护',
      desc: '自助洗护 · 配袜熨衣',
      start: 6,
      finish: 21,
    },
    { id: 'workshop', zone: 6, site: 1, icon: 'tool', desc: '验车报价 · 尾门检修', start: 6, finish: 16 },
  ]
  function site(zone: number, i: number): Site | undefined {
    if (game.Shangnanze.roles[zone]?.[i] === 'read')
      return { id: 'study', zone, site: i, icon: 'list', desc: game.Study.sign(zone) }
    if (game.Shangnanze.roles[zone]?.[i] === 'walk')
      return { id: 'hike', zone, site: i, icon: 'street', desc: '走步道 · 观景台拍照' }
    if (game.Shangnanze.roles[zone]?.[i] === 'bath')
      return { id: 'bath', zone, site: i, icon: 'jacket', desc: '拿牌换鞋 · 工装随洗' }
    if (game.Shangnanze.roles[zone]?.[i] === 'hotel')
      return { id: 'inn', zone, site: i, icon: 'hotel', desc: '看房 · 入住 · 退房' }
    if (game.Shangnanze.roles[zone]?.[i] === 'meal' && zone !== 1)
      return { id: 'galley', zone, site: i, icon: 'food', desc: game.Shangnanze.stalls[zone][0] + ' · 汤面' }
    return locations.find((r) => r.zone === zone && r.site === i)
  }
  function hours(s: State, r: Site) {
    const visit = () => {
      const plan = game.W.visitPlan(s, r.zone, r.site)
      if (!plan) throw new Error('场所缺少时刻表')
      return plan
    }
    if (r.id === 'study') return game.Study.hours(visit())
    if (r.id === 'hike') return '全天免费'
    if (r.id === 'bath') {
      const p = visit()
      return (
        p.reason ||
        game.W.hm(p.start * 60) + '–' + game.W.hm(p.finish * 60) + ' · ¥' + p.fee + ' · ' + p.min + ' 分钟'
      )
    }
    if (r.id === 'inn') {
      const q = game.Winter.lodging(s, r.zone)
      return q.covered
        ? '房卡至 ' + game.W.when(q.until)
        : q.open
          ? '全天 · ¥' + q.rate + ' 起租 24 小时'
          : q.reason
    }
    if (r.id === 'laundry' && r.zone === 4 && game.W.forecast(s).washClosed) return '水管抢修 · 暂停营业'
    if (r.id === 'galley') {
      const kitchen = game.Winter.kitchen(s, r.zone)
      if (kitchen.locked) return kitchen.reason
      const v = visit()
      return (r.zone === 1 ? '铁板 ' : '招牌菜 ') + game.W.hm(v.start * 60) + '–' + game.W.hm(v.finish * 60)
    }
    if (r.start == null || r.finish == null) throw new Error('场所营业时间缺失')
    return game.W.hm(r.start * 60) + '–' + game.W.hm(r.finish * 60)
  }
  return Object.freeze({ ...registry, site, locations, hours })
}
