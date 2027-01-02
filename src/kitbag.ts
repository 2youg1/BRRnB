import type { WorldCommand } from './commands'
import { boxed, reachableFlask } from './luggage.ts'
import { clock, day, when, minute, end, officeLeft } from './calendar.ts'
import { spread } from './handling.ts'
import type { WorldState as State, WorldEvent } from './state'
import type { GarageApi } from './garage'
import type { MoistureApi } from './moisture'
import type { AskDeskApi } from './assistant'
import type { LocalHeatApi } from './local-heat'
import type { CabinAirApi } from './cabin-air'
import type { ReposeApi } from './repose'
import type { EnergyApi } from './energy'
import type { WinterApi } from './winter'
import type { InnApi } from './inn'
import type { MetabolismApi } from './metabolism'
import type { HabitsApi } from './habits'
import type { Hydration } from './hydration'
import type { ExposureApi } from './exposure'
import type { ParkingApi } from './parking-rules'
import type { RetrofitApi } from './retrofit'
import type { createProvisions } from './provisions'
import type { PhysiologyApi } from './physiology'
import type { createPantry } from './pantry'
import type { AdmissionApi } from './admission'
import type { FrostApi } from './frost'
import type { RhinitisApi } from './rhinitis'
import type { createStalls } from './stalls'
import type { PurseApi } from './purse'

import type { ChargingApi } from './charging'
import type { FabricsApi } from './fabrics'
import type { WorldSeed } from './seeds'
import type { LinqinApi } from './linqin'
import type { createPlatform } from './platform'
import type { StreetsideApi } from './streetside'
type Plan = Extract<ReturnType<ReposeApi['plan']>, { kind: string }>
type Offer = ReturnType<WinterApi['quote']>
type Choice = { go: string; title: string; detail?: string; value?: string; reason?: string }
type Ui = {
  act: (go: string, title: string, cls?: string, extra?: string) => string
  row: (go: string, title: string, detail?: string, amount?: string, ico?: string, cls?: string) => string
  note: (text: string) => string
  I: (key: string) => string
  fee: (n: number) => string
  cash: (n: number) => string
  timeLeft: (n: number) => string
  line: (label: string, text: string) => string
  label: (label: string, text?: string) => string
  town: { curtain(): string; parcel(s: State): string }
  heroPhoto(): string
  foodBag(): string
  odorText(): string
  cabinLink(): string
  soup(): string
  dealer(): string
  shelterRows(): string
}
import type { World } from './world'
type Services = {
  Garage: GarageApi
  Moisture: MoistureApi
  AskDesk: AskDeskApi
  LocalHeat: LocalHeatApi
  CabinAir: CabinAirApi
  Repose: ReposeApi
  Energy: EnergyApi
  Winter: WinterApi
  Inn: InnApi
  Metabolism: Pick<MetabolismApi, 'intoxicated' | 'fullness' | 'flaskWater' | 'intakeFeeling'> & {
    liquid(entry: { kind: string; group: string }): boolean
    milliliters(entry: { group: string; water?: number; grams: number }): number
  }
  Habits: HabitsApi
  Hydration: typeof Hydration
  Exposure: ExposureApi
  Parking: ParkingApi
  Retrofit: RetrofitApi & { link(s: State, ui: Ui): string }
  Provisions: ReturnType<typeof createProvisions>
  Physiology: PhysiologyApi
  Pantry: ReturnType<typeof createPantry>
  Admission: AdmissionApi
  Frost: FrostApi
  Rhinitis: RhinitisApi
  Stalls: ReturnType<typeof createStalls>
  Purse: PurseApi
  Desk: { icon(key: string): string }
  Charging: ChargingApi
  Fabrics: FabricsApi
  WorldSeed: typeof WorldSeed
  Linqin: LinqinApi
  Platform: ReturnType<typeof createPlatform>
  Streetside: StreetsideApi
  Avenue: { cat: string }
  CatView: { link(s: State, ui: Ui): string }
  CheckupView: { link(s: State, ui: Ui): string }
  Logbook: { skyline(s: State, y: number, night: boolean): string }
  Complications?: { panel(s: State, ui: Ui): string }
  Shangnanze: { rooms: Record<number, unknown>; lodging(z: number): string }
  htmlText(value: string): string
  W: Pick<
    World,
    | 'zones'
    | 'offices'
    | 'shop'
    | 'daylight'
    | 'weather'
    | 'sleepPlan'
    | 'lodging'
    | 'winter'
    | 'road'
    | 'bedName'
    | 'condition'
    | 'feelings'
    | 'digital'
    | 'power'
    | 'level'
  >
}
export function createKitbag(services: Services) {
  const titles = {
    rest: '在哪儿睡',
    care: '补给与休息',
    quick: '随身',
    habits: '散心与烟酒',
    time: '打发时间',
    items: '随身物品',
    winter: '集体宿舍与急转床',
  }
  const handles = (type: string): type is keyof typeof titles => Object.hasOwn(titles, type)
  const officeName = (key: string) => {
    const catalog: Readonly<Record<string, readonly [string, ...unknown[]]>> = services.W.offices
    return catalog[key]?.[0]
  }
  const C = () => services.Shangnanze
  const name = (z: number) => services.W.zones[z][0]
  const car = (s: State) => services.Garage.model(s) !== 'none'
  const repeat = (n: number, build: (i: number) => string) =>
    Array.from({ length: n }, (_, i) => build(i)).join('')
  const block = (x: number, y: number, w: number, h: number, color: string) =>
    '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + color + '"/>'
  const path = (d: string, color: string) => '<path d="' + d + '" fill="' + color + '"/>'
  const group = (x: number, y: number, html: string, cls = '') =>
    '<g class="' + cls + '" transform="translate(' + x + ' ' + y + ')">' + html + '</g>'
  const art = (w: number, h: number, html: string, cls = '') =>
    '<svg class="kb-art ' +
    cls +
    '" viewBox="0 0 ' +
    w +
    ' ' +
    h +
    '" shape-rendering="crispEdges" aria-hidden="true">' +
    html +
    '</svg>'
  const ink = '#142035',
    frost = '#dae5df',
    slate = '#314562',
    oak = '#9e5844',
    tan = '#e0a36e',
    mint = '#7eccc4',
    light = '#ffdc8d'
  const bed = (x: number, y: number, w: number, c: string) =>
    group(
      x,
      y,
      block(0, 6, w, 12, ink) +
        block(2, 8, w - 4, 7, '#cfb9a4') +
        block(1, 8, w - 2, 4, frost) +
        block(4, 3, 19, 7, '#9c9d9a') +
        block(5, 2, 17, 5, '#efe3cb') +
        block(7, 3, 8, 2, '#ffffe8') +
        block(23, 2, w - 23, 14, ink) +
        block(24, 1, w - 27, 13, c) +
        block(27, 0, w - 33, 3, tan) +
        repeat(
          Math.max(1, Math.floor((w - 30) / 11)),
          (i) => block(28 + i * 11, 2, 2, 12, '#ffedc13b') + block(31 + i * 11, 2, 1, 12, '#3b274480')
        ) +
        block(25, 8, w - 28, 1, '#ffe4a479') +
        block(25, 10, w - 28, 2, '#48293654')
    )
  function street(s: State, w: number, h: number) {
    const early = services.W.daylight(s),
      sky = services.W.weather(s).sky,
      wet = sky.includes('雨'),
      snow = sky.includes('雪')
    const air = early ? '#86b2cc' : '#1e3459'
    const homes = repeat(16, (i) => {
      const n = 7 + ((i * 13) % 21)
      const tone = early ? (i % 3 ? '#536879' : '#677e90') : i % 2 ? '#344964' : '#2a4057'
      return group(
        i * 15,
        h - n,
        block(0, 0, 16, n, tone) +
          block(0, 0, 16, 1, frost) +
          block(3, -3, 5, 3, tone) +
          repeat(3, (k) =>
            repeat(Math.floor(n / 5), (j) =>
              block(2 + k * 5, j * 5 + 3, 2, 2, (i * 13 + j * 2 + k) % 4 === 0 ? light : slate)
            )
          )
      )
    })
    const flakes =
      wet || snow
        ? '<g class="kb-sleet">' +
          repeat(70, (i) => block(3 + ((i * 67) % w), ((i * 17) % h) - 9, 1, wet ? 3 : 1, frost)) +
          '</g>'
        : ''
    return (
      block(0, 0, w, h, air) +
      block(0, h - 24, w, 24, early ? '#c7cdd1' : '#564b66') +
      block(147, 4, 9, 9, light) +
      block(145, 6, 13, 5, light) +
      homes +
      flakes
    )
  }
  function cabin(s: State) {
    const early = services.W.daylight(s)
    const wall =
      street(s, 216, 51) +
      block(0, 48, 216, 16, slate) +
      block(167, 18, 2, 31, ink) +
      block(158, 18, 11, 2, ink) +
      block(157, 20, 5, 1, light) +
      block(0, 46, 216, 2, frost) +
      block(0, 49, 216, 2, '#8798a8') +
      block(10, 52, 188, 1, '#bacbc8')
    if (!car(s))
      return art(
        216,
        64,
        wall +
          block(25, 19, 4, 41, ink) +
          block(92, 19, 4, 41, ink) +
          block(19, 17, 84, 4, ink) +
          block(21, 15, 80, 2, frost) +
          block(29, 22, 60, 3, light) +
          block(31, 29, 19, 13, tan) +
          block(33, 31, 14, 1, oak) +
          block(33, 34, 9, 1, oak) +
          block(47, 48, 40, 5, oak) +
          block(49, 52, 3, 7, ink) +
          block(82, 52, 3, 7, ink) +
          block(62, 36, 8, 7, ink) +
          block(64, 38, 6, 4, tan) +
          block(61, 42, 10, 8, slate) +
          block(65, 50, 8, 2, ink) +
          block(71, 51, 2, 8, ink) +
          block(106, 53, 110, 1, frost)
      )
    const meter = services.Moisture.meter(s)
    const crystals = meter.water >= 1 ? Math.round((31 * services.Moisture.frozen(meter)) / meter.water) : 0
    const condensation =
      meter.water >= 1
        ? repeat(2, (j) =>
            group(
              16 + j * 92,
              7,
              block(0, 26, 89, 9, '#b4e5e931') +
                repeat(31, (i) => {
                  const y = 14 + ((i * 7 + j) % 19)
                  const x = 2 + ((i * 23 + j * 15) % 85)
                  return (i * 17 + j * 7) % 31 < crystals
                    ? block(x, y + 1, 3, 1, '#defdf9a8') + block(x + 1, y, 1, 3, '#defdf9a8')
                    : block(x, y, 1, 2, '#defdf9a8') + block(x, y + 2, 1, 1, '#49778788')
                }),
              'kb-glass-wet'
            )
          )
        : ''
    const vent = group(
      200,
      17,
      block(0, 0, 15, 14, slate) +
        block(1, 1, 13, 12, ink) +
        repeat(4, (i) => block(2, 2 + i * 3, 11, meter.vent ? 1 : 3, meter.vent ? '#a5ced1' : '#62748a')) +
        block(10, 15, 4, 2, meter.vent ? mint : '#7e8791')
    )
    const side =
      block(0, 0, 216, 6, ink) +
      block(5, 4, 206, 3, slate) +
      block(0, 0, 16, 64, ink) +
      block(199, 0, 17, 64, ink) +
      block(105, 5, 3, 40, ink) +
      block(16, 42, 185, 7, ink) +
      block(19, 43, 179, 1, '#78818b') +
      block(1, 48, 215, 16, '#263448') +
      repeat(14, (i) => block(i * 16 + 2, 49, 1, 16, '#435267'))
    const shade = s.curtain?.hung ? 87 : 22
    const curtain = (x: number, c: string) =>
      group(
        x,
        5,
        block(0, 0, shade, 38, c) +
          repeat(Math.floor(shade / 6), (i) => block(1 + 6 * i, 1, 3, 35, '#17263e70')) +
          block(0, 31, shade, 2, '#bb8e61') +
          block(0, 35, shade, 1, '#dec397')
      )
    const berth = spread(s.bed)
      ? bed(65, 40, 106, '#486384')
      : block(132, 33, 32, 18, ink) +
        block(135, 35, 26, 17, '#5b7281') +
        block(122, 48, 47, 9, slate) +
        block(123, 48, 44, 2, '#92a2a4')
    const bag =
      s.bed === 'roll'
        ? block(17, 41, 46, 17, ink) +
          block(19, 39, 42, 17, oak) +
          block(21, 41, 38, 3, tan) +
          block(26, 39, 4, 17, ink) +
          block(49, 39, 4, 17, ink) +
          block(26, 47, 4, 3, frost) +
          block(49, 47, 4, 3, frost)
        : block(17, 38, 37, 21, ink) +
          block(18, 39, 35, 16, '#5e826f') +
          block(20, 42, 31, 11, '#385d58') +
          block(24, 40, 3, 15, tan) +
          block(44, 40, 3, 15, tan) +
          block(33, 46, 8, 5, frost)
    const hanging =
      block(50, 4, 1, 6, ink) +
      block(46, 9, 9, 3, ink) +
      block(44, 12, 13, 3, oak) +
      '<g class="kb-glow">' +
      block(45, 15, 11, 2, light) +
      block(48, 17, 5, 1, '#fff3cb') +
      block(41, 14, 19, 8, '#faaf571c') +
      '</g>'
    return art(
      216,
      64,
      wall +
        condensation +
        side +
        vent +
        curtain(13, slate) +
        curtain(201 - shade, slate) +
        berth +
        bag +
        (s.cat?.phase === 'home' && !s.parking?.hold ? group(27, 22, services.Avenue.cat) : '') +
        hanging +
        (early ? '' : block(0, 0, 216, 64, '#25173220')) +
        block(0, 60, 216, 4, ink) +
        block(0, 60, 216, 1, '#6b6969')
    )
  }
  function dorm(s: State) {
    const wall =
      street(s, 216, 64) +
      block(0, 0, 88, 64, '#473f3d') +
      block(128, 0, 88, 64, '#473f3d') +
      block(89, 0, 38, 3, ink) +
      block(89, 37, 38, 6, frost) +
      block(107, 3, 2, 37, ink) +
      block(89, 21, 38, 2, ink) +
      block(88, 43, 40, 21, slate) +
      block(89, 44, 37, 2, '#988477')
    const rails = (x: number) =>
      group(
        x,
        1,
        repeat(
          2,
          (i) =>
            bed(1, 5 + i * 29, 74, i ? '#376f68' : '#a34e3a') +
            block(1, 21 + i * 29, 78, 4, ink) +
            block(0, 23 + i * 29, 77, 1, '#6d8996')
        ) +
          block(0, 0, 3, 63, ink) +
          block(76, 0, 3, 63, ink) +
          block(60, 14, 2, 48, ink) +
          repeat(6, (i) => block(61, i * 8 + 15, 16, 2, ink))
      )
    const radiator =
      block(94, 47, 27, 13, ink) +
      repeat(7, (i) => block(95 + i * 4, 48, 2, 11, '#ad9b86')) +
      '<g class="kb-steam">' +
      repeat(3, (i) => block(99 + i * 8, 39, 1, 6, frost) + block(100 + i * 8, 37, 1, 3, frost)) +
      '</g>'
    return art(216, 64, wall + rails(4) + rails(133) + radiator + block(0, 60, 216, 4, ink))
  }
  function wash() {
    const tiles =
      block(0, 0, 99, 60, '#87b7b3') +
      repeat(8, (i) => block(12 * i, 0, 1, 59, '#60928f')) +
      repeat(6, (i) => block(0, 10 * i, 99, 1, '#5c8b8b'))
    const mirror =
      block(8, 4, 36, 28, slate) +
      block(10, 6, 32, 24, '#477686') +
      path('M10 21l15-15h6L10 27ZM14 30L38 6h3L17 30Z', '#70a4ad')
    const soap =
      block(71, 26, 12, 21, slate) +
      block(73, 28, 8, 17, light) +
      block(75, 21, 4, 6, '#e4ceaf') +
      block(71, 19, 10, 3, ink) +
      block(74, 34, 6, 7, frost)
    const tap =
      block(17, 26, 6, 20, ink) +
      block(18, 27, 3, 15, '#d3dbcb') +
      block(18, 25, 14, 4, ink) +
      block(20, 26, 11, 2, '#cbd6cb') +
      block(29, 28, 3, 3, ink) +
      '<g class="kb-drip">' +
      block(30, 32, 1, 4, '#efffff') +
      block(29, 35, 3, 2, mint) +
      '</g>'
    const towel =
      block(49, 6, 45, 4, ink) +
      block(52, 9, 18, 23, '#e9ded0') +
      block(55, 9, 2, 21, '#c8cfcd') +
      block(52, 26, 18, 2, '#9d584e')
    return art(
      99,
      60,
      tiles +
        mirror +
        towel +
        soap +
        tap +
        block(0, 43, 99, 17, slate) +
        block(9, 46, 49, 8, ink) +
        block(15, 48, 38, 5, '#7ea6a8') +
        block(3, 54, 93, 4, frost)
    )
  }
  function dial(minute: number) {
    const to = (pos: number, length: number) =>
      [26 + Math.sin(pos) * length, 26 - Math.cos(pos) * length].map(Math.round)
    const hand = (n: number, period: number, length: number, width: number, c: string) => {
      const [x, y] = to((n / period) * 2 * Math.PI, length)
      return '<path d="M26 26L' + x + ' ' + y + '" stroke="' + c + '" stroke-width="' + width + '" />'
    }
    const marks = repeat(12, (i) => {
      const [x, y] = to((i / 6) * Math.PI, 20)
      return block(x - 1, y - 1, 2, 2, ink)
    })
    return art(
      52,
      52,
      '<circle cx="26" cy="26" r="25" fill="#f2e5c6" stroke="#5b757b" stroke-width="2"/>' +
        marks +
        hand(minute, 720, 11, 3, ink) +
        hand(minute, 60, 17, 2, ink) +
        block(25, 25, 3, 3, oak),
      'kb-dial'
    )
  }
  const bar = (title: string, side = '') =>
    '<div class="kb-bar"><b>' + title + '</b><span>' + side + '</span></div>'
  const surface = (kind: string, body: string) => '<section class="kb kb-' + kind + '">' + body + '</section>'
  const dept = (heading: string, body: string, cls = '') =>
    body ? '<section class="kb-block ' + cls + '">' + heading + body + '</section>' : ''
  const ready = (s: State) =>
    s.mode === 'city' && !(s.bench || s.shift || s.journey || s.cooking || s.vendor?.shift)
  function dialIcon(index: number) {
    const a = '#83dec6',
      b = '#a3cede',
      c = '#f8c17a'
    if (index === 0)
      return art(
        18,
        16,
        block(2, 9, 14, 5, c) +
          block(3, 10, 12, 3, ink) +
          repeat(5, (i) => block(4 + i * 2.4, 10, 1, 3, c)) +
          path('M4 8V6H3V3H4V1H6V4H5V6H6V8ZM9 8V6H8V3H9V1H11V4H10V6H11V8ZM14 8V6H13V3H14V1H16V4H15V6H16V8Z', c)
      )
    if (index === 1)
      return art(
        18,
        16,
        repeat(
          4,
          (i) => '<g transform="rotate(' + 90 * i + ' 9 8)">' + path('M8 6H6V4H5V2H7V1H11V3H10V6Z', b) + '</g>'
        ) + block(8, 7, 2, 2, frost)
      )
    return art(
      18,
      16,
      block(1, 3, 15, 10, a) +
        block(16, 6, 2, 4, a) +
        block(2, 4, 13, 8, ink) +
        path('M9 5H12L9 8H12L7 12H6L8 9H5Z', a)
    )
  }
  function fold(key: string, initial: boolean) {
    const selector = 'details[data-kb-fold="' + key + '"]'
    const old = typeof document === 'undefined' ? null : document.querySelector<HTMLDetailsElement>(selector)
    const previous = old?.open && old.contains(document.activeElement) ? document.activeElement : null
    const action =
      (previous && previous instanceof HTMLElement && previous.dataset.go) ||
      (old?.closest('[inert]') ? old.dataset.kbAction : '')
    if (action) {
      queueMicrotask(() => {
        const now = document.querySelector<HTMLDetailsElement>(selector)
        if (!now?.open || now.closest('[inert]') || !document.activeElement?.closest('.sheet header')) return
        const paired: Record<string, string> = {
          'heatkit:buy:bottle': 'heatkit:fill:shop',
          'heatkit:buy:palm': 'heatkit:palm:eco',
          'heatkit:liner:on': 'heatkit:liner:off',
          'heatkit:liner:off': 'heatkit:liner:on',
        }
        const next =
          now.querySelector<HTMLElement>('button[data-go="' + action + '"]') ||
          (paired[action] && now.querySelector<HTMLElement>('button[data-go="' + paired[action] + '"]')) ||
          now.querySelector<HTMLElement>('summary')
        if (!next) return
        next.focus({ preventScroll: true })
        if (next.matches(':focus-visible')) next.scrollIntoView({ block: 'nearest' })
      })
    }
    return (
      '<details data-kb-fold="' +
      key +
      '"' +
      (action ? ' data-kb-action="' + action + '"' : '') +
      ((old?.open ?? initial) ? ' open' : '') +
      '>'
    )
  }
  function selectControl(event: KeyboardEvent) {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    const node = event.target
    if (!(node instanceof HTMLElement)) return
    const fold = node.closest<HTMLDetailsElement>('details[data-kb-fold]')
    if (!fold || fold.closest('[inert]')) return
    if (node.tagName === 'SUMMARY' && (event.key === 'ArrowRight' || event.key === 'ArrowLeft')) {
      fold.open = event.key === 'ArrowRight'
      event.preventDefault()
      return
    }
    if (!fold.open || !['ArrowUp', 'ArrowDown'].includes(event.key)) return
    const list = [...fold.querySelectorAll<HTMLElement>('summary,button:not(:disabled)')]
    const next = list[list.indexOf(node) + (event.key === 'ArrowDown' ? 1 : -1)]
    if (next) {
      event.preventDefault()
      next.focus()
    }
  }
  function choice(ui: Pick<Ui, 'act'>, entry: Choice) {
    const { go, title, detail, value, reason } = entry
    const text =
      '<span><b>' +
      title +
      '</b>' +
      (reason || detail ? '<small>' + (reason || detail) + '</small>' : '') +
      '</span>'
    if (reason) return '<div class="kb-locked">' + text + '</div>'
    const cost = value ? '<strong>' + value + '</strong>' : '<strong aria-hidden="true">›</strong>'
    const accent = ['air:away', 'heatkit:stop:all', 'nav:checkup'].includes(go)
    return ui.act(go, text + cost, 'kb-air-action' + (accent ? ' kb-release' : ''))
  }
  function signal(notice?: string) {
    return notice ? '<span class="kb-air-news" role="status">' + notice + '</span>' : ''
  }
  function critical(ui: Pick<Ui, 'act'>, action: Choice | false | undefined, notice?: string) {
    return action ? '<div class="kb-critical">' + signal(notice) + choice(ui, action) + '</div>' : ''
  }
  function pouchArt(active: boolean) {
    return art(
      40,
      29,
      block(3, 25, 34, 2, '#311f27') +
        group(
          1,
          0,
          path('M7 1H16V6H19V9H21V24H19V26H3V24H1V9H3V6H7Z', ink) +
            block(8, 2, 7, 4, oak) +
            block(8, 2, 7, 1, light) +
            block(5, 7, 12, 17, '#b04736') +
            block(2, 10, 18, 13, '#b04736') +
            block(4, 8, 14, 14, '#d86a43') +
            repeat(4, (i) => block(5 + i * 3, 10, 1, 11, tan)) +
            block(4, 9, 2, 3, '#ffc489') +
            block(8, 6, 7, 1, '#572a2e')
        ) +
        group(
          15,
          6,
          path('M4 0H16V2H19V5H21V18H19V21H3V19H0V4H2V2H4Z', ink) +
            block(4, 2, 12, 17, '#afc4b7') +
            block(2, 5, 17, 11, '#afc4b7') +
            block(3, 3, 14, 13, '#f2e2b8') +
            block(5, 3, 9, 2, '#fff8df') +
            block(1, 8, 19, 6, '#496773') +
            block(2, 9, 17, 3, '#59818b') +
            block(8, 8, 5, 5, ink) +
            block(9, 9, 3, 3, active ? light : '#7fa8ac') +
            block(6, 17, 8, 1, '#7c8483')
        ),
      'kb-pouch-icon'
    )
  }
  function lookup(s: State, ui: Pick<Ui, 'act'>, topic: string) {
    if (!ready(s)) return ''
    const { note, ask } = services.AskDesk.sources(s, topic)
    if (!note && !ask) return ''
    return (
      '<div class="kb-reference">' +
      (note ? ui.act(note.go, '<i aria-hidden="true"></i>' + note.title, 'kb-clipping') : '') +
      (ask ? ui.act(ask.go, '<i aria-hidden="true"></i>' + ask.title, 'kb-query') : '') +
      '</div>'
    )
  }
  function warmers(s: State, ui: Pick<Ui, 'act'>, key = 'counter') {
    if (!services.LocalHeat || s.mode !== 'city') return ''
    const { label, notice, level = 0, actions = [] } = services.LocalHeat.options(s)
    const active = actions.some((v) => v.go === 'heatkit:stop:all')
    const clinic = level === 2 && key !== 'care' && actions.find((v) => v.go === 'nav:checkup')
    const rows = actions.filter((v) => v.go !== 'nav:checkup')
    const head =
      '<span class="kb-heat-head">' +
      pouchArt(active) +
      '<span><b>随身暖具</b><small>' +
      label +
      '</small></span><em></em></span>'
    return (
      '<section class="kb-heat kb-air-' +
      level +
      '">' +
      critical(ui, clinic, notice) +
      fold('heat-' + key, false) +
      '<summary>' +
      head +
      (clinic ? '' : signal(notice)) +
      '</summary>' +
      '<div class="kb-air-actions">' +
      rows.map((v) => choice(ui, v)).join('') +
      '</div>' +
      lookup(s, ui, 'warmers') +
      '</details></section>'
    )
  }
  function controls(s: State, ui: Pick<Ui, 'act'>, open = false) {
    if (!car(s) || !services.CabinAir) return ''
    const panel = services.CabinAir.panel(s)
    if (!panel) return ''
    const { heater, vent, supply, metrics = [], actions = [], notice, level = 0 } = panel
    const alert = signal(notice)
    const display = [
      ['暖器', heater],
      ['风口', vent],
      ['电源', supply],
    ]
      .map(
        ([name, value], i) =>
          '<span><small>' + dialIcon(i) + name + '</small><b>' + (value || '—') + '</b></span>'
      )
      .join('')
    const meters = metrics.length
      ? '<dl class="kb-air-readings">' +
        metrics.map((v) => '<div><dt>' + v.name + '</dt><dd>' + v.value + '</dd></div>').join('') +
        '</dl>'
      : ''
    const away = level === 2 && actions.find((v) => v.go === 'air:away')
    const options = actions
      .filter((v) => v !== away)
      .map((v) => choice(ui, v))
      .join('')
    const head =
      '<span class="kb-air-head"><i></i><b>驻车暖控</b><span>' +
      (level >= 2 ? '警报' : level === 1 ? '留意' : '') +
      '</span><em></em></span>'
    return (
      '<section class="kb-console kb-air-' +
      level +
      (panel.spinning ? ' kb-spinning' : '') +
      '">' +
      critical(ui, away, notice) +
      fold(open ? 'air-cabin' : 'air-rest', open) +
      '<summary>' +
      head +
      (level && !away ? alert : '') +
      '<span class="kb-air-strip">' +
      display +
      '</span></summary>' +
      '<div class="kb-air-body">' +
      (level ? '' : alert) +
      meters +
      '<div class="kb-air-actions">' +
      options +
      '</div>' +
      lookup(s, ui, 'air') +
      '</div></details></section>'
    )
  }
  function moveHint(s: State, p: Plan) {
    if (p.kind !== 'rough' || p.parkingIssue) return ''
    if (p.parking?.yard && p.parking.movement) return p.parking.movement.text
    return (
      '若被劝离，另花 ' + services.Repose.moveMinutes + ' 分钟。' + (services.Energy.relocation(s)?.text ?? '')
    )
  }
  function rest(s: State, ui: Ui, a: string) {
    const { row, note, fee, timeLeft, act } = ui
    if (s.loaded) return row('nav:job', '先交货', s.job?.name)
    if (s.bench || s.shift) return row('nav:shift', '回到当班', '先交还工牌，再找地方睡。')
    const presets = [0, ...services.Repose.presets]
    const minutes = presets.includes(+a) && +a ? +a : undefined
    const suffix = minutes ? ':' + minutes : ''
    const plans: Record<string, Plan> = {}
    const read = (kind: string) => {
      const cached = plans[kind]
      if (cached) return cached
      const plan = services.W.sleepPlan(s, kind, 0, minutes)
      if (!('kind' in plan)) throw new Error(plan.issue)
      plans[kind] = plan
      return plan
    }
    const local = services.W.lodging(s),
      winter = services.W.winter(s)
    const paid = services.Winter.held(s)
    const here = services.Winter.current(s)
    const limits = new Set()
    const roomTime =
      here && here.kind !== 'hotel'
        ? [60, 180, 360]
            .map((min) => {
              const until = Math.min(s.t + min * 60, here.until, end)
              if (limits.has(until) || until <= s.t) return ''
              limits.add(until)
              return act(
                'room:' + min,
                '<b>' +
                  timeLeft((until - s.t) / 60) +
                  '</b><span>' +
                  clock(until) +
                  (until === here.until ? ' 退房' : '') +
                  '</span>',
                'kb-depart'
              )
            })
            .join('')
        : ''
    const offer = paid && services.Winter.quote(s, paid.kind, 0, paid.zone)
    const receipt =
      paid && offer && 'name' in offer
        ? dept(
            bar('房卡 · ' + offer.name, when(paid.until) + ' 退房'),
            here
              ? here.kind === 'hotel'
                ? row('nav:inn', '凭卡回房', '开门歇脚或到前台续住、退房', '进店', 'hotel')
                : '<div class="kb-hold"><span>醒着歇一会儿</span><div>' + roomTime + '</div></div>'
              : row('nav:area:' + paid.zone, '回住处', name(paid.zone), '', 'pin'),
            'kb-keycard'
          )
        : ''
    const shelter = services.Winter.emergency(s)
    const climate = services.W.weather(s).sky
    const header = '<div class="kb-window">' + cabin(s) + bar(name(s.loc), climate) + '</div>'
    const keys = presets
      .map((n) => {
        const selected = n === (minutes || 0)
        const text = n === 0 ? '自然醒' : n === 90 ? '90 分钟' : n / 60 + ' 小时'
        return act(
          'nav:rest' + (n ? ':' + n : ''),
          '<i></i>' + text,
          'kb-preset' + (selected ? ' chosen' : ''),
          'aria-pressed="' + selected + '"'
        )
      })
      .join('')
    const setting = minutes ? '定时 · ' + timeLeft(minutes) : '自然醒'
    const reading =
      '<div class="kb-sleep-face">' +
      dial(minute(s)) +
      '<div><span>现在　' +
      clock(s.t) +
      '</span><strong>' +
      setting +
      '</strong></div><b>' +
      services.Repose.drive(s).feel +
      '</b></div>'
    const guidance = [services.Repose.here(s, here?.kind), car(s) && !here && services.Moisture.meter(s).window]
      .filter(Boolean)
      .join(' · ')
    const alarm =
      '<section class="kb-alarm">' +
      reading +
      '<div class="kb-presets" role="group" aria-label="想睡多久">' +
      keys +
      '</div>' +
      '<div class="kb-bedtime">' +
      guidance +
      '</div></section>'
    const option = (kind: string, what: string) => {
      const p = read(kind)
      const reason = p.issue || p.parkingIssue || (p.stay && !p.stay.open ? p.stay.reason : '')
      if (reason) return note(what + ' · ' + reason) + (p.parkingIssue ? services.Energy.link(s, ui) : '')
      const detail = [p.notice, moveHint(s, p)].filter(Boolean).join(' · ')
      return row(
        'sleep:' + kind + suffix,
        what,
        detail,
        p.parking?.due ? '欠 ' + fee(p.parking.due / 100) : p.stay?.covered ? '已付' : fee(p.fee),
        kind === 'heat' ? 'jacket' : 'night'
      )
    }
    const roomChoice = (kind: string, offer: Offer) => {
      if (!('name' in offer)) return note(offer.reason)
      if (kind === 'hotel')
        return row(
          'sleep:hotel' + suffix,
          offer.name,
          offer.open
            ? (offer.covered
                ? '凭卡回房 · ' + when(offer.until) + ' 退房'
                : '24 小时 · 房卡押 ¥' + services.Inn.bond + ' · 木牌免押') + ' · 床头调闹钟'
            : offer.reason,
          offer.covered ? '回房' : offer.open ? '¥' + offer.fee + ' · 看房' : '前台',
          'hotel'
        )
      if (!offer.open) return note(offer.name + ' · ' + offer.reason)
      const sleep = option(kind, offer.name)
      if (offer.covered) return sleep
      return sleep + row('winter:rent:' + kind, '只办入住', '24 小时 · 可外出再回来', fee(offer.fee), 'night')
    }
    const lodging = C().rooms[s.loc] ? roomChoice('hotel', local) : ''
    const active = winter.open
      ? roomChoice('berth', services.Winter.quote(s, 'berth')) +
        (winter.indoors.supplement && s.heat ? option('quilt', '宿舍 · 自备暖贴') : '')
      : ''
    const refuge = shelter.open
      ? shelter.zone === s.loc
        ? option('refuge', '急转床')
        : row(
            'nav:area:' + shelter.zone,
            '急转床 · ' + name(shelter.zone),
            '全季两次 · 含停车',
            fee(shelter.price),
            'snow'
          )
      : ''
    const agency = dept('', refuge + active + services.Winter.link(s, ui), 'kb-bunks')
    const wake: Record<string, string> = {
      insomnia: '翻来覆去，没睡着',
      noise: '被外面的声音吵醒',
      relocate: '敲窗挪车',
      patrol: '值班员敲窗清场',
      alarm: '闹钟响了',
      natural: '自己醒来',
      checkout: '到点退房',
      winter: '冬天尽头',
      cold: '被冷醒',
      air: '值守员或设备示警',
      urge: '被尿憋醒',
    }
    const dream = s.dream
    const last =
      dream && wake[dream.reason]
        ? '<div class="kb-last-sleep"><span>上回' +
          (dream.minutes ? '睡了 ' + timeLeft(dream.minutes) : '') +
          '</span><b>' +
          wake[dream.reason] +
          '</b></div>'
        : ''
    const beforeBed =
      (services.Metabolism.intoxicated(s)
        ? row('nav:quick:water', '找水喝', services.Habits.sensation(s), '', 'cup')
        : '') + (services.Hydration.sensation(s) ? services.Exposure.toiletLink(s, ui) : '')
    const beginning =
      header +
      (s.cat?.phase === 'home' ? services.CatView.link(s, ui) : '') +
      controls(s, ui) +
      warmers(s, ui, 'rest') +
      alarm +
      last +
      beforeBed
    const rooms = dept(bar('本区住处', here ? '已入住' : '含停车'), lodging, 'kb-night')
    if (!car(s)) {
      const nearby = Object.keys(C().rooms)
        .map(Number)
        .filter((z) => z !== s.loc && services.W.lodging(s, z).open)
        .map((z) => ({ z, r: services.W.road(s, s.loc, z) }))
        .sort((a, b) => a.r.min - b.r.min)
        .map(({ z, r }) =>
          row(
            'nav:area:' + z,
            C().lodging(z),
            name(z) + ' · ' + timeLeft(r.min) + ' · 路耗 ' + fee(r.energy?.total ?? r.fee),
            fee(services.W.lodging(s, z).price),
            'hotel'
          )
        )
        .join('')
      return (
        beginning +
        services.Parking.claim(s, ui) +
        rooms +
        agency +
        receipt +
        dept(bar('附近空房', '按路程排列'), nearby || note('附近暂无空房。')) +
        ui.dealer()
      )
    }
    const normal = option('park', read('park').fee ? '车内 · 收费泊位' : '车内 · 已有泊位')
    const warm = s.heat && !((s.packUntil ?? 0) > s.t) ? option('heat', '泊位 · 自备暖贴') : ''
    const rough = read('rough').parking
    const short = !services.Parking.canPay(s, read('park').fee * 100)
    const emergency =
      short && rough.issue && !read('stranded').parkingIssue ? option('stranded', '街边 · 应急留宿') : ''
    const unpaid = short && !read('lot').parkingIssue ? option('lot', '场内 · 欠费留车') : ''
    const night =
      emergency +
      unpaid +
      normal +
      warm +
      option('rough', rough.yard && rough.name ? rough.name : '路边 · 不办夜泊')
    const prices = dept(bar(services.W.bedName(s), '暖贴 × ' + s.heat), night, 'kb-night')
    const front = dept(bar('车内避寒', '保持清醒'), ui.shelterRows(), 'kb-knobs')
    const indoors = here?.kind === 'hotel' ? rooms + agency : agency + rooms
    const choices = here ? indoors + prices : prices + rooms + agency
    const equipment =
      row('nav:parking', '停车', services.Parking.summary(s), '', 'truck') +
      row('nav:cargo', '整理货厢', ui.odorText(), '', 'truck') +
      services.Retrofit.link(s, ui) +
      ui.cabinLink() +
      ui.town.curtain()
    return beginning + choices + receipt + front + dept(bar('车上准备'), equipment, 'kb-gear')
  }
  function habits(s: State, { row, note, fee }: Ui) {
    const stock = s.habits?.stock || 0
    const issue = services.Habits.smokeIssue(s)
    const mood = s.blue >= 6 ? '心里堵得慌' : s.blue >= 3 ? '提不起劲' : s.blue ? '有点闷' : '心里平静'
    const pause =
      s.walked !== day(s)
        ? row('walk', '独自走一段', '留点时间，换换心情。街上有风。', '45 分钟', 'clock')
        : note('今天已经在附近走过一圈了。')
    const smoke = stock
      ? issue
        ? note(issue)
        : row('habit:smoke', '到街边抽一支', '风口正对着街。', '5 分钟')
      : row(
          'habit:buy',
          '买一盒烟',
          services.Habits.pack + ' 支装 · 街边烟摊 · 5 分钟',
          fee(services.Habits.price)
        )
    const bars = Object.entries(services.Habits.bars)
      .map(([z, name]) =>
        +z === s.loc
          ? row('nav:bar', name, '鸡尾酒 · 吧台招工', '进店', 'cup')
          : row('nav:area:' + z, name, '查看去处和路费', '', 'pin')
      )
      .join('')
    return (
      dept(
        bar('心情', mood),
        note(services.Habits.symptom(s) || services.Repose.drive(s).feel) +
          pause +
          row('nav:time', '去街上晃悠', '在本区走走再回来', '', 'street')
      ) +
      dept(bar('口袋里的烟盒', '余 ' + stock + ' 支'), smoke) +
      dept(bar('酒吧', '18:00–02:00'), bars + row('nav:pantry', '翻翻食袋', '商超买的酒也放在这里。', '', 'cup'))
    )
  }
  const senses: Record<string, [string, string, string]> = {
    food: ['饥饿', 'food', '吃点东西'],
    water: ['口渴', 'cup', '喝水与如厕'],
    sleep: ['困意', 'night', '找地方睡'],
    fatigue: ['疲劳', 'body', '歇一会儿'],
  }
  const brief: Record<string, string> = {
    胃里饿得疼: '饿得胃疼',
    嘴唇有点干: '嘴唇发干',
    打了个哈欠: '打哈欠',
    几乎睁不开眼: '睁不开眼',
    想坐一会儿: '想坐会儿',
  }
  function feelings(s: State, { act, I }: Pick<Ui, 'act' | 'I'>, active?: string) {
    const readings = services.W.condition(s)
    const urgent = services.Hydration.urge(s) >= 75 && ready(s) && !s.loaded
    const buttons = Object.entries(senses).map(([id, [name, icon, action]]) => {
      const rec = readings.find((r) => r.name === name)
      if (!rec) return ''
      const { level, reading, detail } = rec
      if (urgent && id === 'water' && level < 3)
        return act(
          'nav:quick:water',
          I('cup') + '<span>尿急</span>',
          'urgent',
          (active ? 'aria-pressed="' + (active === id) + '" ' : '') +
            'aria-label="尿急，' +
            reading +
            '，喝水与如厕" title="' +
            detail +
            ' ' +
            services.Hydration.sensation(s) +
            '"'
        )
      return act(
        'nav:quick:' + id,
        I(icon) + '<span>' + (brief[reading] || reading) + '</span>',
        level >= 3 ? 'urgent' : level >= 2 ? 'uneasy' : '',
        (active ? 'aria-pressed="' + (active === id) + '" ' : '') +
          'aria-label="' +
          name +
          '，' +
          reading +
          '，' +
          action +
          '" title="' +
          detail +
          ' ' +
          action +
          '"'
      )
    })
    const group = '<nav class="feelings" aria-label="身体感受">' + buttons.join('') + '</nav>'
    if (active) return group
    const top = readings.find((r) => Object.values(senses).some(([name]) => name === r.name))
    if (!top) return group
    if (urgent && top.level < 3)
      return (
        group +
        act(
          'nav:quick:water',
          I('cup') + '尿急' + I('arrow'),
          'feel-summary urgent',
          'aria-label="尿急，喝水与如厕"'
        )
      )
    const hint = Object.entries(senses).find(([, [name]]) => top.name === name)
    if (!hint) return group
    const [key, [, icon]] = hint
    const text = top.level ? brief[top.reading] || top.reading : '身体感受'
    return (
      group +
      act(
        'nav:quick:' + key,
        I(top.level ? icon : 'body') + text + I('arrow'),
        'feel-summary' + (top.level >= 3 ? ' urgent' : top.level >= 2 ? ' uneasy' : ''),
        'aria-label="身体感受，' + top.reading + '"'
      )
    )
  }
  function feedback(old: State, s: State, [cmd, id, action]: WorldCommand) {
    if (s.mode !== 'city' || s.failure || s.waterpostShift) return ''
    if ((cmd === 'care' && id === 'toilet') || (cmd === 'ration' && id === 'd21')) return '小腹轻松了。'
    const item = cmd === 'ration' && action === 'eat' ? services.Provisions.item(id) : null
    if (item && (item.alcohol || services.Provisions.powderWater(item))) return ''
    const cup = cmd === 'care' && (id === 'water' || id === 'sip')
    if (cup || (item && services.Metabolism.liquid(item))) {
      const ml = cup
        ? id === 'water'
          ? services.Exposure.cup
          : services.Metabolism.flaskWater
        : item && services.Provisions.plainWater(item)
          ? services.Metabolism.milliliters(services.Provisions.portion(old, item))
          : 0
      const thirst = services.W.condition(s).find((r) => r.name === '口渴')
      if (!thirst) return ''
      const feeling =
        services.Metabolism.intakeFeeling(s) ||
        (thirst.level >= 2 ? '还是有点渴。' : thirst.level ? '嗓子润了些。' : '嘴里润了，不渴了。')
      return ml ? '喝了 ' + ml + ' mL，' + feeling : feeling
    }
    return (s.metabolism?.serial ?? 0) > (old.metabolism?.serial || 0) ? services.Metabolism.fullness(s) : ''
  }
  function quick(s: State, id: string, ui: Ui) {
    const [name, , title] = senses[id]
    const feel = services.W.condition(s).find((r) => r.name === name)
    if (!feel) return [title, '']
    const care = services.Exposure.choices(s)
    const pick = (...keys: string[]) =>
      care
        .filter(([k]) => keys.includes(k))
        .map(([k, label, min, fee, icon, detail]) =>
          ui.row(
            'care:' + k,
            label,
            k === 'rest' ? '' : detail,
            (fee ? ui.fee(fee) + ' · ' : '') + min + ' 分钟',
            icon
          )
        )
        .join('')
    let body
    if (id === 'sleep' || id === 'fatigue') {
      const bed = ui.row('nav:rest', '找地方睡', '', '', 'night')
      const pause =
        pick('rest') +
        services.Physiology.buttons(s, {
          row: (go, label, info, price, icon) =>
            ['tend:look', 'tend:stretch'].includes(go)
              ? ui.row(go, label, '', info.split(' · ').at(-1), icon)
              : '',
        })
      body = id === 'sleep' ? bed + pause : pause + bed
    } else {
      const water = id === 'water'
      const groups: string[][] = [[], []]
      for (const item of services.Provisions.bag(s)) {
        const drink = item.kind === 'drink' || item.group === '饮料'
        if (item.alcohol || drink !== water || (!drink && !['snack', 'meal'].includes(item.kind))) continue
        const action = item.actions.find((a) => a.go === 'ration:' + item.id + ':eat')
        if (!action) continue
        const first = water ? services.Provisions.plainWater(item) : item.kind === 'snack'
        const detail = action.reason || (water && first ? action.title : item.condition)
        groups[first ? 0 : 1].push(
          ui.row(
            action.go,
            services.htmlText(item.name) + ' × ' + item.qty,
            detail,
            action.minutes + ' 分钟',
            water ? 'cup' : 'food'
          )
        )
      }
      const pantry = s.pantry
      const sides =
        !water && pantry && !s.bench && !s.shift
          ? Object.entries(services.Pantry.pick)
              .map(([key, item]) => {
                const qty = services.Pantry.stock(pantry, key, s.t)
                return key !== 'meal' && qty
                  ? ui.row('pantry:eat:' + key, item.name + ' × ' + qty, '', '5 分钟', 'food')
                  : ''
              })
              .join('')
          : ''
      const held =
        pick(water ? 'sip' : 'bread') +
        groups[0].join('') +
        sides +
        groups[1].join('') +
        (water ? '' : pick('meal'))
      const nearby = water ? pick('water', 'refill', 'toilet') : pick('snack', 'aid')
      const feeling = services.Metabolism.intakeFeeling(s)
      const record = water
        ? ui.note(
            [
              '今天喝了约 ' + Math.round(services.Hydration.intake(s)) + ' mL',
              feeling,
              services.Hydration.sensation(s),
            ]
              .filter(Boolean)
              .join(' · ')
          )
        : feeling
          ? ui.note(feeling)
          : ''
      body =
        record +
        (held || ui.note(water ? '手边没带水。' : '手边没带吃的。')) +
        dept(bar('附近', ''), nearby) +
        ui.foodBag()
    }
    return [
      title,
      surface('quick', feelings(s, ui, id) + dept(bar(name, feel.reading), ui.note(feel.detail)) + body),
    ]
  }
  function care(s: State, ui: Ui) {
    const { row, note } = ui
    const urgent: string[] = [],
      water: string[] = [],
      food: string[] = [],
      clothes: string[] = [],
      calm: string[] = []
    const gate = services.Admission.breakPlan(s)
    if (gate.open === false) clothes.push(note(gate.reason || gate.text))
    const last = s.history.at(-1)
    const collect = (id: string, title: string, detail = '', amount = '', ico = '') => {
      if (id === 'care:warm' && gate.open === false) return ''
      const kind = id.split(':')[1]
      const group = ['clinic', 'shelter', 'boost', 'cell', 'benefits'].includes(kind)
        ? urgent
        : ['sip', 'refill', 'water', 'toilet'].includes(kind)
          ? water
          : ['snack', 'aid', 'meal', 'bread'].includes(kind)
            ? food
            : ['warm', 'dry', 'rinse'].includes(kind)
              ? clothes
              : calm
      const match = detail?.match(/ · (\d+) 分钟$/)
      const text = match ? detail.slice(0, match.index) : detail
      const done = last?.at === s.t && (last.title === title || (kind === 'dry' && last.title === '借门厅晾衣'))
      const time = match ? '<span class="kb-min">' + match[1] + ' 分钟</span>' : ''
      const stamp = done ? '<i class="kb-recent">刚刚</i>' : ''
      group.push(
        row(
          id,
          title + stamp,
          text,
          time + (amount === '¥0' ? '' : '<span>' + amount + '</span>'),
          ico,
          done ? 'kb-used' : ''
        )
      )
      return ''
    }
    services.Exposure.view(s, { row: collect, label: () => '', note: () => '' })
    services.Physiology.buttons(s, { row: collect })
    const alert = services.Frost.alert(s) || services.Exposure.warning(s)
    const symptom =
      s.rhinitis && s.rhinitis.burden >= 33 && services.Frost.sensation(s) < 3
        ? services.Rhinitis.symptom(s.rhinitis)
        : services.Exposure.status(s)
    const start =
      '<div class="kb-enamel">' +
      ui.act(
        'nav:vitals',
        ui.heroPhoto() + '<span><b>身体观察　' + clock(s.t) + '</b><small>' + symptom + '</small></span>',
        'mood'
      ) +
      wash() +
      '</div>'
    const tray = (title: string, side: string, choices: string[]) => dept(bar(title, side), choices.join(''))
    const actions = dept(
      '',
      (alert && !symptom.includes(alert) ? note(alert) : '') +
        urgent.join('') +
        services.CheckupView.link(s, ui) +
        services.Rhinitis.link(s, ui),
      'kb-attend'
    )
    const waterbody = tray(
      '饮水与如厕',
      reachableFlask(s)?.sips ? '壶里还剩 ' + s.flask?.sips + ' 杯' : '',
      water
    )
    const warmth = tray('暖身与洗漱', '', clothes)
    const snacks = dept(bar('吃点东西', ''), food.join('') + ui.foodBag(), 'kb-food')
    const recovery = services.Complications?.panel(s, ui) || ''
    const triage =
      recovery && !services.Frost.canShelter(s) ? recovery + start + actions : start + actions + recovery
    return (
      triage +
      (ready(s) && !s.job && !s.loaded
        ? dept(
            '',
            row(
              'nav:habits',
              '散心与烟酒',
              services.Habits.symptom(s) || '独自走走 · 街边烟摊 · 酒吧',
              '',
              'night'
            )
          )
        : '') +
      (services.Frost.sensation(s) > 0 || services.AskDesk.sources(s, 'cold').note ? lookup(s, ui, 'cold') : '') +
      warmers(s, ui, 'care') +
      (services.Frost.alert(s) ? warmth + waterbody : waterbody + warmth) +
      snacks +
      tray('歇一会儿', '', calm)
    )
  }
  function belongings(s: State, ui: Ui) {
    const { row, note, cash, I } = ui
    const office = s.mode === 'office'
    const all = Object.keys(s.items).filter((k) => k !== 'bag' && (!s.attire || k !== 'jacket'))
    const route: string[] = [],
      loose: [string, string][] = []
    for (const k of all) {
      if (!office && k === 'book')
        route.push(row('nav:stalls', '旧城年鉴', services.Stalls.hint(s) || '夹页里的早市和夜摊', '', 'list'))
      else if (!office && k === 'bank') {
        const link = services.Purse.cellLink(row, s)
        if (link) route.push(link)
        else loose.push([officeName(k) || '旧充电宝', services.Desk.icon(k)])
      } else if (!office && k === 'flask')
        route.push(
          boxed(s, 'flask')
            ? row('nav:cargo', '保温壶', '扣在周转箱里', '', 'cup')
            : row('nav:care', '保温壶', s.flask?.sips ? '剩 ' + s.flask?.sips + ' 杯' : '空壶', '', 'cup')
        )
      else loose.push([officeName(k) || services.W.shop[k]?.[0] || k, services.Desk.icon(k)])
    }
    if (s.bed !== 'removed') loose.unshift([services.W.bedName(s), I('bag')])
    if (s.liner) loose.push(['防水内衬', I('check')])
    loose.push([car(s) ? '手机、证件、车钥匙' : '手机、证件', I('phone')])
    const pouch =
      '<div class="kb-pouch"><div class="kb-loop" aria-hidden="true"></div>' +
      bar(office ? '工位纸箱' : car(s) ? '随车物品' : '物品与寄存', office ? '十点封门' : name(s.loc)) +
      '<div class="kb-loose">' +
      loose.map(([title, icon]) => '<div>' + icon + '<span>' + title + '</span></div>').join('') +
      '</div></div>'
    if (office) return note('十点封门。还剩 ' + officeLeft(s) + ' 分钟。') + pouch
    const person = ui.act(
      'nav:vitals',
      ui.heroPhoto() + '<span><b>享平</b><small>' + services.W.feelings(s) + '</small></span>',
      'kb-owner'
    )
    const wallet = ui.act(
      'nav:wallet',
      '<span><b>钱包</b><small>现钞 ' +
        cash(services.Purse.notes(s)) +
        '</small></span><span>电子 ' +
        cash(services.W.digital(s)) +
        '</span>',
      'kb-wallet'
    )
    const pack = person + wallet + '<div class="kb-stitch"></div>'
    const warm = services.Frost.canShelter(s) ? services.Frost.banner(s, ui) : ''
    const paths = warm + services.Admission.ticket(s, ui) + ui.town.parcel(s) + services.CatView.link(s, ui)
    const keys =
      row('nav:dispatch', '劳务与回执', '工牌、衣着与投递地址', '', 'list') +
      row('nav:care', '补给与休息', '', '', 'cup') +
      route.join('') +
      (car(s) ? services.Energy?.link(s, ui) || '' : '') +
      ui.cabinLink() +
      row(
        'nav:battery',
        s.borrowedPower ? '共享充电宝' : '给手机充电',
        s.borrowedPower ? '待归还 · 已计 ¥' + services.Charging.status(s)?.fee : '共享充电宝 · 自备电源',
        '',
        'battery'
      )
    const eats =
      (s.meals ? row('eat:meals', '打开便当', '15 分钟', '', 'food') : '') +
      (s.items.food ? row('eat:food', '吃面包', '15 分钟', '', 'food') : '')
    return (
      '<div class="kb-wallet-slot">' +
      pack +
      '</div>' +
      dept('', paths, 'kb-notes') +
      warmers(s, ui, 'items') +
      dept(bar('外袋'), ui.foodBag() + eats + ui.soup(), 'kb-food') +
      dept(bar('内袋'), keys) +
      pouch +
      dept(
        bar('衣物与寝具'),
        (services.Fabrics.wardrobe(s, ui) || ui.line('外套和铺盖', '没带')) +
          lookup(s, ui, (s.physio?.wet ?? 0) > 15 ? 'damp' : 'clothes'),
        'kb-fabric'
      )
    )
  }
  function crossing(s: State, event: WorldEvent) {
    const night = !services.W.daylight(s)
    const wind = services.W.weather(s)
    const rng = services.WorldSeed.stream(s.seed, 'view.crossing', s.loc, day(s))
    const shade = night ? '#0c1929' : '#263d4d'
    const pale = night ? '#8196a4' : '#d8e3e5'
    const road = night ? '#1a3449' : '#667d8d'
    const lightOn = night || wind.visibility < 2 || wind.precip > 0
    const yellow = lightOn ? '#ffe4a1' : '#9eaeb6'
    const sky = services.Logbook.skyline(s, 51, night)
    const windows = repeat(9, (i) => block(i * 9, 0, 7, 5, rng(4) === 1 ? light : '#8baebb'))
    const car = group(
      -84,
      39,
      block(0, 4, 86, 12, slate) +
        block(2, 1, 81, 15, shade) +
        block(3, 1, 79, 1, pale) +
        block(5, 4, 76, 7, slate) +
        group(5, 5, windows) +
        block(2, 12, 82, 2, tan) +
        block(83, 13, 3, 1, yellow) +
        repeat(2, (i) => group(12 + 57 * i, 15, block(0, 0, 6, 3, ink) + block(1, 1, 4, 1, slate))),
      'kb-crossing-bus'
    )
    const pole = (x: number, y: number) =>
      group(
        x,
        y,
        block(0, 0, 2, 40, shade) +
          block(1, 0, 10, 1, shade) +
          block(7, 1, 5, 2, yellow) +
          block(7, 1, 1, 2, shade) +
          block(0, 25, 2, 3, tan)
      )
    const person = (x: number, coat: string, side: number) =>
      group(
        x,
        44,
        block(-1, 22, 15, 2, '#10213870') +
          block(3, 13, 3, 9, ink) +
          block(7, 13, 3, 9, ink) +
          block(2, 21, 4, 2, shade) +
          block(7, 21, 5, 2, shade) +
          block(2, 6, 9, 11, shade) +
          block(3, 7, 7, 9, coat) +
          block(side ? 2 : 10, 8, 2, 7, ink) +
          block(4, 1, 6, 6, ink) +
          block(side ? 3 : 7, 3, 3, 3, '#deb48c') +
          block(3, 0, 7, 3, coat) +
          block(3, 6, 8, 2, '#c58553') +
          group(
            side ? -2 : 11,
            12,
            block(1, 0, 3, 3, shade) + block(0, 2, 5, 6, pale) + block(0, 4, 5, 1, '#a46846')
          )
      )
    const snow =
      wind.precip > 0
        ? '<g class="kb-sleet">' +
          repeat(66, () => block(rng(192), rng(85) - 12, 1, wind.temp > 1 ? 3 : 1, frost)) +
          '</g>'
        : ''
    const postcard = art(
      192,
      73,
      sky +
        block(0, 46, 192, 11, road) +
        block(0, 47, 192, 1, pale) +
        repeat(7, (i) => block(2 + i * 33, 52, 19, 1, '#bbcfcf')) +
        car +
        block(0, 56, 192, 17, pale) +
        block(0, 57, 192, 2, slate) +
        repeat(10, (i) => block(i * 21, 61, 1, 12, night ? '#6a8499' : '#b6c8cd')) +
        pole(23, 18) +
        pole(145, 18) +
        person(106, slate, 0) +
        person(126, night ? '#83433c' : '#a95f44', 1) +
        snow +
        block(0, 0, 47, 4, shade) +
        block(0, 4, 41, 3, slate) +
        block(7, 4, 5, 69, shade) +
        block(6, 23, 8, 11, oak) +
        block(8, 25, 4, 7, light) +
        block(163, 5, 29, 8, shade) +
        block(172, 9, 2, 64, shade) +
        block(157, 13, 35, 1, yellow) +
        block(183, 10, 9, 63, shade) +
        block(0, 69, 192, 4, shade) +
        block(0, 67, 48, 2, slate) +
        block(7, 66, 38, 2, shade) +
        block(26, 66, 2, 7, shade) +
        block(155, 65, 37, 5, shade) +
        block(173, 64, 19, 2, slate),
      'kb-snapshot'
    )
    return (
      '<figure class="kb-crossing" aria-live="polite">' +
      postcard +
      '<figcaption><small>' +
      name(s.loc) +
      '　／　' +
      services.htmlText(event.title.slice('出门走走 · '.length)) +
      '</small><p>' +
      services.htmlText(event.text) +
      '</p></figcaption></figure>'
    )
  }
  function time(s: State, ui: Ui) {
    const walked = s.history
      .slice()
      .reverse()
      .find((e) => e.at === s.t && e.title.startsWith('出门走走 · '))
    const ticket = services.Admission.ticket(s, ui)
    const now = minute(s)
    const hours =
      '<div class="kb-clock">' +
      dial(now) +
      '<div><span>' +
      name(s.loc) +
      '</span><strong>' +
      clock(s.t) +
      '</strong></div></div>'
    const detail = services.Frost.alert(s) || services.Frost.notice(s)
    const screen = services.W.power(s).usable > 0 && ready(s) && !s.loaded
    const phone = screen
      ? services.W.level(s, 'fun')
        ? services.Linqin.targets(s)
            .map((r) =>
              ui.row('stream:' + r.key + ':' + r.id, r.label, '林檎短剧 · 自动连播', clock(r.at), 'phone')
            )
            .join('') + ui.row('app:fun', '刷一会儿短剧', '林檎短剧 · 可设置停播时刻', '', 'phone')
        : ui.row('nav:plan:fun', '林檎短剧', '查看订阅套餐', '', 'phone')
      : ''
    const readyOrder = services.Platform.orders(s).some((q) => q.zone === s.loc && q.action === 'collect')
    return (
      hours +
      (walked ? crossing(s, walked) : '') +
      (readyOrder && services.W.power(s).usable
        ? ui.row('nav:aisle:orders', '取件通知', '有订单已送到本区', '', 'food')
        : '') +
      (ticket ? dept('', ticket) : '') +
      dept('', (detail ? ui.note(detail) : '') + services.Frost.banner(s, ui), 'kb-attend') +
      (ready(s) && !s.loaded
        ? (phone ? dept(bar('手机'), phone) : '') +
          dept(bar('街上晃悠', s.inside ? '离开楼内' : '步行往返'), services.Streetside.wander(s, ui)) +
          dept(bar('散心'), services.Streetside.options(s, ui)) +
          ui.row('nav:trade:' + s.loc, '本区招工纸', '核对登记时段与余岗', '', 'factory')
        : s.loaded && !s.bench
          ? ui.row('nav:job', '手上这单', s.job?.name)
          : ui.row('nav:shift', '回到当班', '先交手头的活。'))
    )
  }
  if (typeof document !== 'undefined') document.addEventListener('keydown', selectControl)
  function view(s: State, type: keyof typeof titles, a: string, _b: string, ui: Ui) {
    if (type === 'quick') return quick(s, a, ui)
    if (type === 'habits') {
      const panel = !ready(s) || s.job || s.loaded ? ui.note('先交班，把手上的单子处理完。') : habits(s, ui)
      return [titles[type], surface(type, panel)]
    }
    const title = type === 'items' && s.mode === 'office' ? '离职箱' : titles[type]
    const body =
      type === 'items'
        ? belongings(s, ui)
        : type === 'rest'
          ? rest(s, ui, a)
          : type === 'care'
            ? care(s, ui)
            : type === 'time'
              ? time(s, ui)
              : dorm(s) + services.Winter.view(s, ui)
    return [title, surface(type, body)]
  }
  return Object.freeze({
    handles,
    view,
    feelings,
    feedback,
    moveHint,
    console: controls,
    warmers,
    lookup,
  })
}
