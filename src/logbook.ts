import { moveLabel, spread } from './handling.ts'
import { cargoBay, type Item } from './cargo.ts'
import { htmlText } from './markup.ts'
import { Shangnanze } from './city.ts'
import { clock, minute } from './calendar.ts'
import { zones } from './zones.ts'
import type { WorldState as State } from './state'
import type { World } from './world'
import type { SimulationServices } from './services'
import type { Survey } from './vehicle'
import type { AirwaveApi } from './airwave'
import type { MotorpoolApi } from './motorpool'
type Ui = {
  fee: (v: number) => string
  row: (id: string, title: string, detail?: string, amount?: string, icon?: string) => string
  note: (text: string) => string
  label: (name: string) => string
  line: (label: string, value: string) => string
  act: (id: string, title: string, cls?: string, attrs?: string) => string
  primary: (go: string, title: string) => string
  car: () => boolean
  dealer: () => string
  cabinLink: () => string
  foodBag: () => string
  doorText: () => string
  odorText: () => string
  town: { curtain(): string }
  cat: string
  back: boolean
}
type CabinUi = Pick<Ui, 'row' | 'note' | 'label' | 'line' | 'act'>
type Services = { Moisture: { view(s: State, ui: CabinUi): string } } & Pick<
  SimulationServices,
  'Garage' | 'Parking' | 'Moisture' | 'Fabrics'
> & {
    W: Pick<World, 'seedAt' | 'bedName'>
    Airwave: AirwaveApi
    Motorpool: MotorpoolApi
    Cargo: { inspect(s: State): Survey & { layout: { fittedMat?: boolean } } }
    Retrofit: { link(s: State, ui: Ui): string }
    Kitbag?: {
      lookup(s: State, ui: CabinUi, topic: string): string
      console(s: State, ui: CabinUi, open: boolean): string
    }
  }
export function createLogbook(services: Services) {
  const rect = (x: number, y: number, w: number, h: number, color: string) =>
    '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="#' + color + '"/>'
  const path = (d: string, color: string) => '<path d="' + d + '" fill="#' + color + '"/>'
  const repeat = (n: number, fn: (i: number) => string) => Array.from({ length: n }, (_, i) => fn(i)).join('')
  const group = (name: string, content: string) => '<g class="lb-' + name + '">' + content + '</g>'
  const area = (s: State) => zones[s.loc][0]
  const plate = (s: State, title: string, mark: string) =>
    '<div class="lb-band"><div><small>' +
    area(s) +
    ' ／ ' +
    clock(s.t) +
    '</small><b>' +
    title +
    '</b></div><span>' +
    mark +
    '</span></div>'
  const metric = (name: string, value: string, alert = false) =>
    '<div' + (alert ? ' class="lb-amber"' : '') + '><small>' + name + '</small><b>' + value + '</b></div>'
  const stats = (items: string[]) => '<div class="lb-values">' + items.join('') + '</div>'
  const garment = (_s: State, name: string, value: string, wet: number) =>
    '<div class="lb-wet"><span>' +
    name +
    '</span><i><i style="width:' +
    Math.min(100, Math.round(wet)) +
    '%"></i></i><b>' +
    value +
    '</b></div>'
  function cargo(s: State, ui: Ui) {
    const { car, dealer, cabinLink, foodBag, doorText, odorText, town, row, note, primary } = ui
    if (s.parking?.hold) return '<div class="lb">' + services.Parking.claim(s, ui) + foodBag() + '</div>'
    if (!car())
      return (
        '<div class="lb"><div class="lb-panel">' +
        plate(s, '交车寄存', '无车') +
        note('物件随下次交车取回，手边的东西仍能用。') +
        '</div>' +
        dealer() +
        cabinLink() +
        foodBag() +
        '</div>'
      )
    const count = s.job?.count || 0
    const survey = services.Cargo.inspect(s)
    const { layout } = survey
    const rear = s.locker === 'rear'
    const moves: Item[] = []
    if (!s.loaded && layout.bed) {
      moves.push({
        key: 'bed',
        name: htmlText(services.W.bedName(s)),
        action: moveLabel(s, 'bed'),
      })
    }
    if (!s.loaded && layout.locker) {
      moves.push({
        key: 'locker',
        name: '工具箱 · ' + (rear ? '尾门' : '车头'),
        action: moveLabel(s, 'locker'),
      })
    }
    const controls = s.loaded
      ? row('nav:job', count ? '查看出车单' : htmlText(s.job?.name), '出车单夹在遮阳板上')
      : !layout.bed && !layout.fittedMat
        ? note('空地板，车里没有寝具。')
        : ''
    const condition =
      '<div class="lb-exam"><p class="' +
      (s.door >= 4 ? 'lb-fault' : '') +
      '"><b>尾门</b>' +
      doorText() +
      '</p><p class="' +
      (s.odor ? 'lb-fault' : '') +
      '"><b>车厢</b>' +
      odorText() +
      '</p>' +
      (s.liner ? '<p><b>防潮</b>防水内衬已固定</p>' : '') +
      '</div>'
    const service = s.loaded
      ? ''
      : (s.odor
          ? row('air', '开门通风', s.odor > 1 ? '关了门，腥味又漫上来。' : '地板上留着水印。', '30 分钟')
          : '') +
        (s.door
          ? [0, 6].includes(s.loc)
            ? row('nav:workshop', Shangnanze.streets[s.loc][1], '请师傅看看尾门', '进店', 'tool')
            : row('nav:area:0', '找师傅修尾门', '北岸工业园 · 老周汽修', '看街区', 'tool') +
              row('nav:area:6', '码头修造厂', '北海造船港', '看街区', 'tool')
          : '') +
        (s.odor && [2, 4].includes(s.loc)
          ? row('nav:laundry', '送洗垫布', '带着车厢垫布去洗衣房', '进店', 'jacket')
          : '')
    const details =
      ui.cat +
      controls +
      (s.job && !s.loaded ? primary('nav:job', '返回运单') : '') +
      condition +
      service +
      cabinLink() +
      town.curtain() +
      services.Retrofit.link(s, ui) +
      dealer()
    const truck = cargoBay({
      survey,
      time: clock(s.t),
      place: area(s),
      model: services.Garage.name(s),
      mark: services.Motorpool.badgeNumber(s),
      back: ui.back,
      order:
        count && s.job
          ? { name: htmlText(s.job.name), count, loaded: s.loaded, destination: zones[s.job.to][0] }
          : null,
      moves,
      details,
    })
    return '<div class="cg-layout">' + truck + '</div>'
  }
  function skyline(s: State, y: number, night: boolean) {
    const seed = (i: number) => services.W.seedAt(s.seed, s.loc * 1739 + i + 113000, 'view.window', s.loc, i)
    const lamp = night ? 'e3ac69' : 'd3e2df'
    const shapes = repeat(17, (i) => {
      const x = i * 12 - 2,
        h = 8 + (seed(i) % 22),
        w = 9 + (seed(i + 100) % 6)
      return (
        rect(x, y - h, w, h, night ? (i % 2 ? '30465b' : '243c54') : i % 2 ? '6d8b9f' : '628299') +
        rect(x, y - h, w, 1, night ? '587690' : 'a6bfce') +
        repeat(Math.floor(h / 5), (j) =>
          repeat(2, (l) =>
            rect(
              x + 2 + 4 * l,
              y - h + 3 + j * 5,
              2,
              2,
              seed(i * 207 + j * 2 + l + 215) % 4 === 1 ? lamp : night ? '1b3348' : '4b6a84'
            )
          )
        )
      )
    })
    const smoke = night ? '64859d' : 'bfd3d8'
    const shape = s.loc % 4
    return (
      rect(0, 0, 192, y, night ? '163049' : '8fabb9') +
      rect(0, y - 22, 192, 22, night ? '35586e' : 'c4d1ce') +
      (night ? repeat(13, (i) => rect((i * 137 + s.loc) % 192, 1 + (seed(i + 30) % 13), 1, 1, 'b0cede')) : '') +
      (shape === 0
        ? path('M10 ' + y + 'v-36h3v36h7v-30h4v30z', '324a61') +
          rect(10, y - 32, 3, 3, 'db9269') +
          rect(20, y - 27, 4, 3, 'db9269') +
          group(
            'vapor',
            repeat(5, (i) => rect(11 + i * 3, y - 38 - Math.min(4, i), 3 + i, 2, smoke))
          )
        : shape === 1
          ? path('M128 ' + y + 'v-34h3v4h31v2h-5v13h-1v-13h-25v28z', '354a62') + rect(153, y - 16, 5, 3, 'd8ac6b')
          : shape === 2
            ? rect(48, y - 35, 15, 35, '4d6981') +
              rect(51, y - 39, 9, 4, '708b9d') +
              rect(55, y - 42, 1, 8, '7d9bb0')
            : rect(110, y - 40, 18, 40, '435f77') + repeat(7, (i) => rect(112, y - 37 + i * 5, 13, 1, lamp))) +
      shapes
    )
  }
  function windowArt(s: State, c: ReturnType<Services['Moisture']['meter']>) {
    const night = minute(s) >= 1080 || minute(s) < 360
    const ice = services.Moisture.frozen(c)
    const water = services.Moisture.liquid(c)
    const wet = c.water >= 1
    const ink = '101f32',
      steel = '466077'
    const droplets =
      water >= 1
        ? group(
            'drops',
            repeat(Math.min(53, Math.ceil(water * 0.67) + 5), (i) => {
              const x = 11 + ((i * 127) % 169),
                y = 8 + ((i * 89) % 33)
              return (
                '<g>' + rect(x, y, 1, 3 + (i % 3), '9bbccc') + rect(x, y + 2 + (i % 3), 2, 1, 'd8eef0') + '</g>'
              )
            })
          )
        : ''
    const frost =
      ice >= 1
        ? group(
            'frost',
            repeat(Math.min(56, Math.ceil(ice * 0.65) + 4), (i) => {
              const x = 9 + ((i * 61 + 18) % 170)
              const y = 46 - Math.floor((((i * 67 + 3) % 113) / 113) * Math.min(37, 8 + ice / 2))
              return path('M' + x + ' ' + y + 'h2v-2h1v2h2v1h-2v2h-1v-2h-2z', 'e0eef1')
            }) +
              repeat(52, (i) => {
                const height = 1 + ((i * 31) % 7) * Math.min(1, ice / 80) + ice / 16
                return (
                  rect(8 + i * 3.35, 54 - height, 4, height, 'c0d5de') +
                  rect(8 + i * 3.35, 54 - height, 3, 1, 'e9f2f0')
                )
              })
          )
        : ''
    const scarf = repeat(5, (i) => rect(9 + i * 4, 58, 3, 11, '6a4947') + rect(9 + i * 4, 63, 3, 1, 'e8b36e'))
    const vent = repeat(5, (i) => rect(148 + i * 6, 58, 4, 6, c.vent ? '99cad3' : ink))
    const wind = c.vent
      ? group(
          'breeze',
          repeat(3, (i) => path('M' + (148 + i * 7) + ' 53h-4v-2h2v-3h-3v-2h5v3h-1v2h1z', 'a3dee6'))
        )
      : ''
    return (
      '<svg class="lb-pane" role="img" aria-label="' +
      c.window +
      '，' +
      (c.vent ? '通风口留缝' : '通风口关闭') +
      '" viewBox="0 0 192 72" shape-rendering="crispEdges">' +
      skyline(s, 47, night) +
      rect(0, 47, 192, 8, '7892a3') +
      rect(0, 48, 192, 2, 'c4d5d8') +
      path('M8 35h175v3H8z', '425f78') +
      repeat(9, (i) => rect(9 + i * 22, 36, 2, 18, '445f74')) +
      (wet ? '<g opacity=".8">' + droplets + frost + '</g>' : '') +
      rect(0, 0, 192, 5, steel) +
      rect(0, 0, 192, 2, ink) +
      rect(0, 4, 192, 1, 'b8c9d2') +
      rect(0, 0, 7, 58, steel) +
      rect(185, 0, 7, 58, steel) +
      rect(6, 5, 2, 50, ink) +
      rect(183, 5, 2, 50, ink) +
      rect(119, 5, 4, 51, ink) +
      rect(120, 5, 1, 50, '7999ab') +
      path('M7 53h49l54-30 1 2-53 31H7z', ink) +
      rect(48, 51, 12, 3, steel) +
      rect(0, 54, 192, 18, ink) +
      rect(0, 55, 192, 2, '496375') +
      rect(7, 58, 24, 11, 'ac6b55') +
      scarf +
      rect(35, 61, 23, 9, '254055') +
      rect(37, 62, 19, 2, '6f8ca3') +
      rect(142, 57, 39, 9, steel) +
      vent +
      wind +
      rect(113, 51, 16, 18, 'a87553') +
      rect(115, 52, 11, 14, 'd9a361') +
      rect(113, 50, 16, 2, 'f9daa0') +
      rect(128, 54, 4, 10, '9c7153') +
      rect(129, 55, 2, 7, ink) +
      rect(0, 69, 192, 3, steel) +
      '</svg>'
    )
  }
  function cabin(s: State, ui: CabinUi) {
    const { label, note, row } = ui
    if (services.Garage.model(s) === 'none')
      return services.Moisture.view(s, ui) + services.Fabrics.wardrobe(s, ui)
    const c = services.Moisture.meter(s),
      gear = services.Fabrics.gear(s)
    const cover = services.Fabrics.bed(s),
      coat = services.Fabrics.coat(s)
    const parts = [
      gear.mesh && '隔潮网垫在下面',
      gear.cloth && '吸水布挂在门边',
      gear.pouch && '手机装了防潮袋',
    ].filter(Boolean)
    const control = (id: string) => {
      const v = c.actions.find((a) => a.id === id)
      return v ? row('cabin:' + id, v.title, v.detail, (v.fee ? '¥' + v.fee + ' · ' : '') + v.min + ' 分') : ''
    }
    const cloth =
      garment(s, '内饰软包', c.soft, c.trim) +
      (c.fabrics.length
        ? c.fabrics
            .map((x) => garment(s, x.name + (spread(s.bed) ? '' : ' · 收起'), x.description, x.wet))
            .join('')
        : s.bed !== 'removed'
          ? garment(s, cover.name + (spread(s.bed) ? '' : ' · 收起'), c.bed, c.bedding)
          : '') +
      (coat.warmth ? garment(s, coat.name, c.coat, s.physio?.wet || 0) : '') +
      garment(s, '手机', c.socket, c.port)
    return (
      '<div class="lb">' +
      (services.Kitbag?.console(s, ui, true) || '') +
      '<div class="lb-panel">' +
      plate(s, '后视镜温湿表', c.vent ? '风口开' : '风口关') +
      windowArt(s, c) +
      (services.Airwave.parked(s)
        ? row('airwave:enter:cabin', '遮阳板下的旧票夹', services.Airwave.label(s), '', 'sound')
        : '') +
      stats([
        metric('厢内', c.temp.toFixed(1) + '℃'),
        metric('湿度', Math.round(c.rh) + '%'),
        metric('窗面', c.window),
        metric('门锁', s.door >= 4 ? '压不紧' : s.door >= 2 ? '卡涩' : '合拢'),
      ]) +
      '</div>' +
      control('wipe') +
      (services.Kitbag?.lookup(s, ui, 'glass') || '') +
      label('潮气') +
      '<div class="lb-rack">' +
      cloth +
      '</div>' +
      (parts.length ? note(parts.join('，') + '。') : '') +
      (c.wall ? ui.line('四壁满贴', c.wall) : '') +
      control('drain') +
      control('air') +
      (s.bed !== 'removed' && c.bedding >= 1 && [2, 4].includes(s.loc)
        ? row('nav:laundry', '去洗衣房烘被', cover.name, '进店', 'jacket')
        : '') +
      (s.bed !== 'removed' && c.bedding >= 1
        ? note('雨棚晾绳 08:00–16:00。沿河洗护 07:00–19:00 烘被，东站 06:00–21:00，停水时歇业。')
        : '') +
      (!services.Moisture.canCharge(s)
        ? note(c.fault ? '自检没过。晾干后再自检，或去新湾数码检修。' : '接口有水，暂时不能插线。')
        : '') +
      control('port') +
      control('repair') +
      services.Fabrics.wardrobe(s, ui) +
      (s.bed !== 'removed' ? services.Kitbag?.lookup(s, ui, 'bedding') || '' : '') +
      '</div>'
    )
  }
  return Object.freeze({ cargo, cabin, skyline })
}
