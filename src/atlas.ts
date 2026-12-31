import type { WorldState as State } from './state'
import { required } from './garage-state.ts'
import { Shangnanze as C } from './city.ts'
import type { Zone } from './districts'
import type { WinterApi } from './winter'
import type { DispatchApi } from './dispatch'
import type { GarageApi } from './garage'
import type { PlacesApi } from './places'
import type { createLottery } from './lottery'
import type { createSupply } from './supply'
import type { createTrades } from './trades'
type LotteryApi = ReturnType<typeof createLottery>
type SupplyApi = ReturnType<typeof createSupply>
type TradesApi = ReturnType<typeof createTrades>
import { AtlasArt as A, type Point } from './atlas-art.ts'
import { minute, hm, clock, when } from './calendar.ts'
import { element, closest } from './room-elements.ts'
import type { WorkRoad } from './work-state'
type Road = WorkRoad
type Dependencies = {
  Winter: WinterApi
  Dispatch: DispatchApi
  Garage: GarageApi
  Places: PlacesApi
  Supply: SupplyApi
  Trades: TradesApi
  Lottery: LotteryApi
  Faces: Pick<import('./people').FacesApi, 'all'>
  Parking: { nightRate(s: State): number }
  W: {
    zones: readonly Zone[]
    forecast(s: State): { storm: boolean; sky: string }
    road(s: State, from: number, to: number, loaded: boolean): Road
    daylight(s: State): boolean
    winter: WinterApi['status']
    visitPlan(s: State, z: number, i: number): { open: boolean; fee: number; title: string } | undefined
    bowlPrice(s: State, n: number): number
    instrument(s: State, name: string): number
  }
  Icon: (key: string) => string
  htmlText: (value: unknown) => string
}
type Ui = { act: (...a: string[]) => string; row: (...a: string[]) => string }
type Active = Pick<State, 'loc' | 'seed' | 'waypoint'> & {
  dusk: boolean
  cold: boolean
  close(): void
  adjust(key?: string, index?: string, keyboard?: boolean): void
  reduced(): boolean
  center(): Point
  arrival(from: number, to: number): void
}
type Rect = { x: number; y: number; width: number; height: number }
type Gesture = { middle: Point; origin: Point; scale: number; k: number }

export function createAtlas(deps: Dependencies) {
  const layers = [
    ['路程', 'pin'],
    ['招工', 'tool'],
    ['饭摊', 'food'],
    ['泊位', 'truck'],
    ['避寒', 'snow'],
  ]
  const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
  const num = (n: number) => String(n + 1).padStart(2, '0')
  const fee = (n: number) => '¥' + n
  const fare = (r: Road) => (r.energy ? '折 ' + fee(r.energy.total) : fee(r.fee))
  const here = (s: State, n: number) => s.loc === n
  function target(s: State) {
    if (s.job) return s.loaded ? s.job.to : s.job.from
    const sender = s.parcel && deps.Faces.all[s.parcel.id]
    return sender?.kind === 'errand' ? sender.to : null
  }
  const camera = { x: 0, y: 0, k: 1 }
  let active: Active | null = null
  let layer = 0
  let focus = -1

  const itinerary = (s: State, from: number, to: number) =>
    C.itinerary(C.network(deps.W.zones, deps.W.forecast(s).storm), from, to)

  function route(s: State, from: number, to: number) {
    const stops = itinerary(s, from, to)
    const points = [A.places[from]]
    for (let i = 1; i < stops.length; i++) points.push(...A.link(stops[i - 1], stops[i]).slice(1))
    return points
  }

  function food(s: State, n: number, r: Road) {
    if (minute(s) + r.min >= 1440)
      return { meal: '次日看告示', cost: null, mealIndex: -1, tip: '开灶时段看早上的牌子。', sign: '待贴' }
    const at = { ...s, loc: n, t: s.t + r.min * 60 }
    const q = deps.Winter.kitchen(at, n)
    if (q.open) {
      const index = C.roles[n].indexOf('meal')
      const counter = index < 0 ? null : deps.W.visitPlan(at, n, index)
      const meal = counter?.open ? counter.title : n === 1 ? '鱼丸汤面' : '热汤面'
      const cost = counter?.open ? counter.fee : deps.W.bowlPrice(at, n)
      const mealIndex = counter?.open ? index : -1
      const tip = q.limited ? '限供 · 本区每日一次' : '饭摊'
      return { meal, cost, mealIndex, tip, sign: (q.limited ? '限' : '') + fee(cost) }
    }
    const sign = q.locked ? '停火' : q.claimed ? '已兑' : '限时'
    if (!here(s, n) && deps.W.instrument(s, 'shop') < 3)
      return { meal: '到店查货', cost: null, mealIndex: -1, tip: q.reason, sign }
    const shop = C.roles[n].indexOf('shop')
    const rice = deps.Supply.local(at, 'meals', n)
    if (rice.soldHere && rice.stock)
      return { meal: '两份便当', cost: rice.price, mealIndex: shop, tip: q.reason, sign: '盒' + fee(rice.price) }
    const side = (['egg', 'veg', 'fruit'] as const).find((k) => deps.Supply.local(at, k, n).stock)
    return {
      meal: side ? '只剩配菜' : '暂无餐食',
      cost: null,
      mealIndex: side ? shop : -1,
      tip: q.reason,
      sign: side ? '配菜' : sign,
    }
  }

  function detail(s: State, n: number) {
    const r = deps.W.road(s, s.loc, n, !!s.loaded)
    const [name, icon] = deps.W.zones[n]
    const q = deps.Trades.trip(s, n, r)
    const labor:
      | (import('./work-state').Listing &
          Partial<Pick<ReturnType<DispatchApi['status']>, 'barred' | 'mail' | 'clothes'>>)
      | null = 'listing' in q.j ? q.j.listing : null
    const trade = deps.Trades.all[n]
    const { meal, cost, mealIndex, tip, sign } = food(s, n, r)
    const job = trade.name
    const stop = labor?.barred
      ? '暂停录用'
      : labor?.mail
        ? '补寄址'
        : labor?.clothes
          ? '需洗换'
          : !labor?.remaining
            ? '已满'
            : '待核'
    const parts = q.local && labor ? (labor.open ? '余 ' + labor.remaining + ' 班' : stop) : q.post?.label || ''
    const hours = hm(trade.start * 60) + ' — ' + hm(trade.finish * 60)
    const notice = q.local && labor ? labor.notice || hours : q.post ? q.stamp + ' · ' + hours : ''
    const winter = deps.W.winter(s, n)
    const shelter = winter.open ? '已启用' : winter.reserved ? '已登记' : winter.room ? '宿舍' : '—'
    const term = winter.open
      ? '可入住'
      : winter.reserved
        ? when(required(s.berth).ready) + ' 启用'
        : winter.reason || '登记 ' + fee(winter.price)
    const night = winter.night ? fee(winter.night) + '/24 小时' : ''
    const price = q.local || q.post ? q.pay : null
    const ETA = clock(s.t + r.min * 60)
    const arrival = (minute(s) + r.min >= 1440 ? '次日 ' : '') + ETA
    const suffix = here(s, n) ? '在此' : r.min + '分'
    const parking = deps.Parking.nightRate({ ...s, loc: n })
    const values = [suffix, parts || job, sign, fee(parking), shelter]
    const station = C.streets[n][trade.site]
    return {
      n,
      name,
      icon,
      r,
      arrival,
      values,
      parking,
      job,
      price,
      parts,
      notice,
      station,
      meal,
      cost,
      mealIndex,
      tip,
      winter,
      shelter,
      term,
      night,
      agency: !!deps.Dispatch.desk({ ...s, loc: n }),
    }
  }

  function highlight(s: State, n: number) {
    const d = detail(s, n)
    const local = here(s, n)
    const way = local ? '所在街区' : s.loaded ? '货运路段' : d.r.via
    const travel = local
      ? ''
      : (d.r.walk ? '步行 ' : d.r.bus ? '公交 ' : d.r.km + ' km · ') + d.r.min + '分 · ' + fare(d.r)
    const site = 'nav:area:' + n
    const cold = !!d.winter.alert
    const work = d.parts ? d.parts + ' · ' + d.notice : d.station
    const logo = d.icon
    const img =
      'background-image:url(art/streets' +
      Math.floor(n / 4) +
      '.png);background-position:' +
      (n % 2 ? '100%' : '0') +
      ' ' +
      (n % 4 >= 2 ? '100%' : '0')
    const row = (id: string, icon: string, text: string, sub: string, price = '') =>
      '<button class="am-item" data-go="' +
      id +
      '" title="' +
      deps.htmlText(sub) +
      '">' +
      deps.Icon(icon) +
      '<span>' +
      deps.htmlText(text) +
      '<small>' +
      deps.htmlText(sub) +
      '</small></span><b>' +
      deps.htmlText(price) +
      '</b></button>'
    const arrival = local ? '' : s.loaded ? '先交货' : d.arrival + ' 抵达'
    const command = local ? '走上街头' : '看街边'
    const meal = d.mealIndex >= 0 ? 'nav:building:' + n + ':' + d.mealIndex : site
    const notice = local ? 'nav:winter' : site
    const time = minute(s)
    const tone = time < 360 || time >= 1080 ? 'night' : time < 475 || time >= 975 ? 'gold' : 'day'
    const stall = n === deps.Lottery?.zone
    return (
      '<div class="am-thumb" data-sky="' +
      tone +
      '" aria-hidden="true" style="' +
      img +
      '">' +
      (stall ? deps.Lottery.sign(s) : '') +
      '</div>' +
      '<div class="am-name">' +
      deps.Icon(logo) +
      '<b>' +
      deps.htmlText(d.name) +
      '</b>' +
      (stall
        ? '<button class="lo-marker" data-go="nav:building:' +
          n +
          ':' +
          deps.Lottery.site +
          '">旧市彩票站</button>'
        : '') +
      '<small>' +
      num(n) +
      '</small></div>' +
      '<div class="am-trip"><span>' +
      deps.htmlText(way) +
      '</span><b>' +
      travel +
      '</b></div>' +
      (layer === 4 || (cold && layer === 0)
        ? row(notice, 'snow', d.winter.name || '无集体宿舍', d.term, d.night)
        : row('nav:trade:' + n, 'tool', d.job, work, d.price !== null ? fee(d.price) : '')) +
      (layer === 3
        ? row(
            local && deps.Garage.model(s) !== 'none' ? 'nav:parking' : site,
            'truck',
            '停车场',
            '过夜牌价',
            fee(d.parking)
          )
        : row(meal, 'food', d.meal, d.tip, d.cost === null ? '' : fee(d.cost))) +
      '<button data-go="' +
      site +
      '" class="am-enter">' +
      deps.Icon('street') +
      '<b>' +
      command +
      '</b><small>' +
      arrival +
      '</small>' +
      deps.Icon('arrow') +
      '</button>'
    )
  }

  function directory(s: State) {
    const list = deps.W.zones.map((_, n) => detail(s, n)).sort((a, b) => a.r.min - b.r.min || a.n - b.n)
    const rows = list.map((d) => {
      const sub =
        layer === 1
          ? d.job + ' · ' + (d.parts ? d.parts + ' · ' + d.notice : d.station)
          : layer === 2
            ? [d.meal, d.cost === null ? '' : fee(d.cost), d.tip === '饭摊' ? '' : d.tip]
                .filter(Boolean)
                .join(' · ')
            : layer === 3
              ? '泊位 ' + fee(d.parking)
              : layer === 4
                ? d.winter.name
                  ? d.winter.name + ' · ' + d.night + ' · ' + d.term
                  : '无集体宿舍'
                : d.r.via || C.neighborhood[d.n]
      const eta = here(s, d.n) ? '在此' : s.loaded ? '先交货' : d.arrival + ' 到'
      return (
        '<button data-go="nav:area:' +
        d.n +
        '" class="am-list-row">' +
        deps.Icon(d.icon) +
        '<span><b>' +
        deps.htmlText(d.name) +
        '</b><small>' +
        deps.htmlText(sub) +
        '</small></span><span>' +
        deps.htmlText(eta) +
        '<small>' +
        (here(s, d.n) ? '' : d.r.min + ' 分 · ' + fare(d.r)) +
        '</small></span></button>'
      )
    })
    const legend = [
      '按车程排列。选街区看六家店，决定出发前可先看车费。',
      '现场看余岗。跑一趟 Pro 和 Ultra 可用手机远查余岗。',
      '当天按抵达时间看饭价。「限」为限供热饭，「盒」为两份便当。次日看新告示，库存以到店为准。',
      '按街区列出整夜牌价，减免以停车场结算为准。',
      '全市六处集体宿舍。请在出发前确认登记和启用条件。',
    ][layer]
    const action = (cmd: string, icon: string, name: string) =>
      '<button data-go="nav:' + cmd + '">' + deps.Icon(icon) + name + '</button>'
    const actions = action('dispatch', 'tool', '劳务与回执') + action('winter', 'snow', '避寒登记')
    return (
      '<div class="atlas-index"><p>' +
      deps.htmlText(deps.W.zones[s.loc][0]) +
      '　·　' +
      clock(s.t) +
      '　·　' +
      layers[layer][0] +
      '</p>' +
      (actions ? '<div class="am-shortcuts">' + actions + '</div>' : '') +
      '<details><summary>读图与操作</summary><p>' +
      legend +
      '</p><p>拖动地图，双指或滚轮缩放。点街牌进街区，点空地看附近。琥珀线为预览，青绿为所在街区。' +
      (s.loaded ? '车上有货，先交货才能自由出发。' : '') +
      '</p>' +
      '<p>方向键换街区，回车查看。加减键缩放，Home 回到原地，M 打开全城。</p></details>' +
      rows.join('') +
      '</div>'
    )
  }

  function key(icon = 'list') {
    return (
      '<button class="change-map" data-go="atlas" aria-label="全部街区，按车程排序" title="全部街区 · M">' +
      deps.Icon(icon) +
      '<span>全城</span></button>'
    )
  }

  function pins(s: State) {
    const place = deps.Places.get(s.waypoint ?? '') || null
    const selected = target(s)
    return deps.W.zones
      .map(([name, icon], n) => {
        const label = n === selected ? (s.job ? (s.loaded ? '送达' : '开工') : '跑腿') : ''
        return (
          '<button class="pin' +
          (n === s.loc ? ' here' : '') +
          (label ? ' target' : '') +
          '" data-zone="' +
          n +
          '" data-go="nav:area:' +
          n +
          '">' +
          (n === s.loc
            ? '<span class="van">' + deps.Icon(deps.Garage.model(s) === 'none' ? 'pin' : 'truck') + '</span>'
            : '') +
          '<span class="sign">' +
          deps.Icon(icon) +
          '<b>' +
          deps.htmlText(name) +
          '</b><em></em></span>' +
          (place?.zone === n
            ? '<span class="am-destination">' + deps.Icon('pin') + deps.htmlText(place.name) + '</span>'
            : '') +
          '<i></i>' +
          (label ? '<small>' + label + '</small>' : '') +
          '</button>'
        )
      })
      .join('')
  }

  function tools(s: State, { act, row }: Ui) {
    const place = deps.Places.get(s.waypoint ?? '') || null
    const job = target(s)
    const layersMenu = layers
      .map(([name, icon], i) =>
        act('map:layer:' + i, deps.Icon(icon) + name, '', 'aria-pressed="' + (i === layer) + '"')
      )
      .join('')
    return (
      '<div class="am-toolbox"><div role="group" aria-label="地图图层">' +
      layersMenu +
      '</div><div>' +
      act('map:minus', '− 缩小') +
      act('map:home', deps.Icon('pin') + '回到原地') +
      act('map:plus', '＋ 放大') +
      '</div></div>' +
      (place
        ? row('map:waypoint', deps.htmlText(place.name), place.district, '定位', 'pin') +
          row('unmark', '移除标记', '', '', 'close')
        : '') +
      (job != null && job !== s.loc ? row('map:target', deps.W.zones[job][0], '', '定位委托', 'box') : '')
    )
  }
  const adjust = (key: string, value: string | undefined = undefined) => active?.adjust(key, value)
  function view(s: State) {
    const buttons = layers
      .map(
        ([text, icon], i) =>
          '<button data-layer="' +
          i +
          '" aria-pressed="' +
          (layer === i) +
          '">' +
          deps.Icon(icon) +
          '<span>' +
          text +
          '</span></button>'
      )
      .join('')
    const control = (action: string, text: string, icon: string) =>
      '<button data-camera="' + action + '" aria-label="' + text + '" title="' + text + '">' + icon + '</button>'
    const job = target(s)
    const place = deps.Places.get(s.waypoint ?? '') || null
    return (
      '<section class="board atlas" aria-label="上南泽市地图">' +
      '<div class="am-view" tabindex="-1" role="group" aria-label="街区，方向键移动，加减键缩放，Home 回到原地">' +
      '<svg class="am-guide" aria-hidden="true"><path/><path/><path/></svg>' +
      (place ? '<svg class="am-guide am-route" aria-hidden="true"><path/><path/><path/></svg>' : '') +
      pins(s) +
      '</div>' +
      '<div class="am-layers" role="group" aria-label="地图图层">' +
      buttons +
      '</div>' +
      '<div class="am-actions">' +
      control('plus', '放大', '+') +
      control('minus', '缩小', '−') +
      control('home', '回到所在街区', deps.Icon('pin')) +
      (place ? control('waypoint', '定位标记 · ' + deps.htmlText(place.name), deps.Icon('pin')) : '') +
      (job != null && job !== s.loc ? control('target', '定位目的地', deps.Icon('box')) : '') +
      '</div>' +
      '<aside class="am-card" aria-label="街区信息"></aside></section>'
    )
  }

  function hide(node: HTMLElement) {
    node.hidden = true
    node.removeAttribute('data-go')
    node.classList.remove('pin')
    node.classList.add('am-hidden')
  }

  function show(node: HTMLElement) {
    node.hidden = false
    node.dataset.go = 'nav:area:' + node.dataset.zone
    node.classList.remove('am-hidden')
    node.classList.add('pin')
  }

  function mount(state: State | null, prefs: { still?: boolean; big?: boolean } = {}) {
    const prior = active
    prior?.close()
    active = null
    if (!state) {
      document.getElementById('art')?.style.removeProperty('transform')
      document.body.removeAttribute('data-atlas-weather')
      focus = -1
      layer = 0
      return
    }
    const s = state
    const host = document.querySelector<HTMLElement>('.atlas.board')
    if (!host) return
    const board = host
    const block = required(board.closest<HTMLElement>('#scene'))
    const art = element(document, '#art')
    const view = element(board, '.am-view')
    const card = element(board, '.am-card')
    const goal = target(s)
    const place = deps.Places.get(s.waypoint ?? '') || null
    const winter = deps.W.winter(s)
    const frost = winter.stage === 'lock' || deps.W.forecast(s).storm
    document.body.dataset.atlasWeather = frost ? 'ice' : deps.W.forecast(s).sky
    const controller = new AbortController()
    function on<K extends keyof HTMLElementEventMap>(
      el: HTMLElement | Document | Window,
      key: K,
      fn: (e: HTMLElementEventMap[K]) => void,
      opts?: AddEventListenerOptions
    ): void
    function on(el: Window | Document, key: string, fn: () => void, opts?: AddEventListenerOptions): void
    function on(el: EventTarget, key: string, fn: EventListener, opts: AddEventListenerOptions = {}) {
      el.addEventListener(key, fn, { signal: controller.signal, ...opts })
    }
    const elements = Array.from(view.querySelectorAll<HTMLElement>('[data-zone]'))
    const live = elements.map((_, n) => detail(s, n))
    const reduced = () => prefs.still || matchMedia('(prefers-reduced-motion: reduce)').matches
    const pressed = new Map<number, Point>()
    let sizes: Point[] = [],
      occupied: Rect[] = [],
      frame = 0,
      dwell = 0,
      gesture: Gesture | null = null,
      dragged = false,
      skipClick = false
    let width = 0,
      height = 0,
      center: Point = prior?.center() || [0, 0],
      limit = 1,
      kMin = 1,
      kMax = 2
    let path: Point[] = []
    const same = prior && prior.loc === s.loc && prior.seed === s.seed
    const changedMark = prior?.waypoint !== s.waypoint
    if (!same || focus < 0 || changedMark) focus = place?.zone ?? s.loc
    const hasDock = () => card.offsetWidth > 0
    const pathNodes = view.querySelectorAll('.am-guide:not(.am-route) path')
    const routeNodes = view.querySelectorAll('.am-route path')
    const markedPath = place ? route(s, s.loc, place.zone) : []
    const trace = (points: Point[]) =>
      points.length > 1 ? 'M' + points.map((q) => screen(q).join(' ')).join(' L') : ''
    const screen = ([x, y]: Point): Point => [
      Math.round(camera.x + x * camera.k),
      Math.round(camera.y + y * camera.k),
    ]
    const world = ([x, y]: Point): Point => [(x - camera.x) / camera.k, (y - camera.y) / camera.k]
    const collisions = (p: Rect, q: Rect, gap: number) =>
      p.x < q.x + q.width + gap &&
      p.x + p.width + gap > q.x &&
      p.y < q.y + q.height + gap &&
      p.y + p.height + gap > q.y
    function move(x: number, y: number, k: number) {
      camera.k = clamp(k, kMin, kMax)
      camera.x = clamp(x, Math.min(0, width - A.width * camera.k), 0)
      camera.y = clamp(y, Math.min(0, height - A.height * camera.k), 0)
      if (A.width * camera.k < width) camera.x = (width - A.width * camera.k) * 0.5
      if (A.height * camera.k < height) camera.y = (height - A.height * camera.k) * 0.5
    }

    function draw() {
      if (controller.signal.aborted || !board.isConnected) return
      const { x, y, k } = camera
      art.style.transform = 'translate3d(' + Math.round(x) + 'px,' + Math.round(y) + 'px,0) scale(' + k + ')'
      const line = trace(path)
      if (place) {
        const marked = trace(markedPath)
        for (const el of routeNodes) el.setAttribute('d', marked)
      }
      for (const el of pathNodes) el.setAttribute('d', line)
      const activeNode =
        document.activeElement instanceof HTMLElement ? elements.indexOf(document.activeElement) : -1
      const protectedNode = activeNode >= 0 && elements[activeNode].matches(':focus-visible') ? activeNode : -1
      const slots = occupied.slice()
      const seen = new Set()
      for (const n of [protectedNode, focus, place?.zone, goal, s.loc, ...elements.keys()]) {
        if (n == null || n < 0 || n >= elements.length || seen.has(n)) continue
        seen.add(n)
        const el = elements[n]
        const [u, v] = screen(A.places[n])
        const [w, h] = sizes[n]
        const car = n === s.loc ? (width > 550 && height > 620 ? 43 : 34) : n === goal ? 18 : 0
        const rect = {
          x: clamp(Math.round(u - w * 0.5), 6, width - w - 6),
          y: v - h - car,
          width: w,
          height: h + car,
        }
        const out =
          u < 4 ||
          u > width - 4 ||
          v < 6 ||
          v > height - 8 ||
          rect.y < 5 ||
          slots.some((q) => collisions(q, rect, 5))
        if (out) {
          if (n === activeNode) view.focus({ preventScroll: true })
          if (!el.hidden) hide(el)
          continue
        }
        slots.push(rect)
        if (el.hidden) show(el)
        el.style.transform = 'translate3d(' + rect.x + 'px,' + (v - h) + 'px,0)'
        el.style.setProperty('--ap', clamp(u - rect.x, 8, w - 8) + 'px')
      }
    }

    function schedule() {
      if (!frame)
        frame = requestAnimationFrame(() => {
          frame = 0
          draw()
        })
    }

    function locate(n: number, zoom = camera.k) {
      const [x, y] = A.places[n]
      const k = clamp(zoom, kMin, kMax)
      move(center[0] - x * k, center[1] + (height < 620 ? 20 : 0) - y * k, k)
    }

    function measure(reset = false) {
      const before = world(center)
      const changed = width !== innerWidth || height !== innerHeight
      const follow = !elements[focus].hidden || focus === s.loc
      width = innerWidth
      height = innerHeight
      const aside = hasDock() ? Math.floor(card.offsetWidth * 0.84) : 0
      const mobile = width <= 550
      const room = width - aside
      center = [Math.round(room * 0.5), Math.round(height * 0.5)]
      kMin = Math.max(width / A.width, height / A.height, 0.55)
      kMax = Math.max(kMin * 2.2, 2.8)
      limit = clamp(Math.min(room / 780, height / 545), mobile ? 0.75 : 0.95, 2.8)
      const regions =
        '.hudblock,.rightside,.feelings,.field-tools,.am-layers,.am-actions,.am-card,.dock,.activejob,.change-map,.cornerTools,.radiolink'
      occupied = Array.from(block.querySelectorAll(regions))
        .map((el) => el.getBoundingClientRect())
        .filter((q) => q.width && q.height)
      for (const el of elements) if (el.hidden) show(el)
      sizes = elements.map((el) => [el.offsetWidth, el.offsetHeight])
      if (reset) {
        locate(focus, limit)
        if (!place && s.loc === 0 && goal == null && width > 760 && height > 630) {
          const k = camera.k
          move(center[0] - 610 * k, center[1] - 404 * k, k)
        }
      } else {
        const k = clamp(camera.k, kMin, kMax)
        move(center[0] - before[0] * k, center[1] - before[1] * k, k)
      }
      draw()
      if (changed && place && elements[place.zone].hidden) recenter(place.zone)
      else if (elements[focus].hidden && (reset || (changed && follow))) ensureVisible(focus)
    }

    function select(n: number, force = false) {
      if (n === focus && !force) return
      focus = n
      for (const [i, el] of elements.entries()) el.classList.toggle('am-selected', n === i)
      path = n === place?.zone ? [] : route(s, s.loc, n)
      card.innerHTML = highlight(s, n)
      schedule()
    }

    function updateLayer(index: number) {
      layer = index
      board.dataset.layer = String(layer)
      for (const b of board.querySelectorAll<HTMLElement>('[data-layer]'))
        b.setAttribute('aria-pressed', String(Number(b.dataset.layer) === index))
      elements.forEach((el, n) => {
        const d = live[n],
          value = d.values[layer]
        element(el, 'em').textContent = value
        el.title =
          d.name +
          ' · ' +
          (here(s, n)
            ? '所在街区'
            : s.loaded
              ? '先交货'
              : d.arrival + ' 到 · ' + fare(d.r) + (d.r.energy ? ' · 出发付 ' + fee(d.r.fee) : '')) +
          ' · ' +
          (layer === 2 ? d.meal + ' · ' + d.tip : d.job + (layer === 1 && d.notice ? ' · ' + d.notice : ''))
        el.setAttribute(
          'aria-label',
          d.name +
            '，' +
            layers[layer][0] +
            ' ' +
            value +
            (layer === 2 ? '，' + d.meal + '，' + d.tip : '') +
            (n === s.loc ? '，所在街区' : '') +
            (n === place?.zone ? '，标记 · ' + place.name : '')
        )
      })
      select(focus, true)
    }

    function ensureVisible(n: number) {
      const [x, y] = A.places[n]
      const k = camera.k
      const safe = clamp(
        Math.max(
          k,
          center[0] / x,
          (width - center[0]) / (A.width - x),
          center[1] / y,
          (height - center[1]) / (A.height - y)
        ),
        kMin,
        kMax
      )
      for (const factor of [k, safe]) {
        for (const dy of [0, 60, -48, 100]) {
          move(center[0] - x * factor, center[1] + dy - y * factor, factor)
          draw()
          if (!elements[n].hidden) return
        }
      }
    }

    function recenter(n: number, reset = false, keyboard = false) {
      if (view.contains(document.activeElement)) view.focus({ preventScroll: true })
      select(n)
      locate(n, reset ? limit : camera.k)
      draw()
      if (elements[n].hidden) ensureVisible(n)
      if (keyboard && !elements[n].hidden) elements[n].focus({ preventScroll: true })
    }

    function zoom(d: number, anchor = center) {
      const k = clamp(camera.k * d, kMin, kMax)
      const [a, b] = world(anchor)
      move(anchor[0] - a * k, anchor[1] - b * k, k)
      schedule()
    }

    function nearest(point: Point, vector: number[] | undefined = undefined) {
      let result = null,
        distance = Infinity
      for (const [i, [x, y]] of A.places.entries()) {
        const dx = x - point[0],
          dy = y - point[1]
        const d = Math.hypot(dx, dy)
        const p = vector ? (dx * vector[0] + dy * vector[1]) / d : 1
        if (!(p > 0.2)) continue
        const score = d / (p * p)
        if (score < distance) {
          distance = score
          result = i
        }
      }
      return result
    }

    function setup() {
      const list = Array.from(pressed.values())
      const middle: Point =
        list.length > 1 ? [(list[0][0] + list[1][0]) / 2, (list[0][1] + list[1][1]) / 2] : list[0]
      const scale = list.length > 1 ? Math.hypot(list[1][0] - list[0][0], list[1][1] - list[0][1]) : 0
      return { middle, scale }
    }

    function down(e: PointerEvent) {
      if (e.button !== 0) return
      if (!pressed.size) skipClick = dragged = false
      pressed.set(e.pointerId, [e.clientX, e.clientY])
      const initial = setup()
      gesture = { ...initial, k: camera.k, origin: world(initial.middle) }
      if (pressed.size > 1) dragged = true
    }

    function slide(e: PointerEvent) {
      if (!gesture || !pressed.has(e.pointerId)) return
      pressed.set(e.pointerId, [e.clientX, e.clientY])
      const p = setup()
      if (!dragged && Math.hypot(gesture.middle[0] - p.middle[0], gesture.middle[1] - p.middle[1]) < 6) return
      dragged = true
      view.setPointerCapture?.(e.pointerId)
      board.classList.add('am-grab')
      const k = clamp(gesture.scale ? (gesture.k * p.scale) / gesture.scale : gesture.k, kMin, kMax)
      const [a, b] = gesture.origin
      move(p.middle[0] - a * k, p.middle[1] - b * k, k)
      schedule()
    }

    function release(e: PointerEvent) {
      if (!gesture || !pressed.has(e.pointerId)) return
      pressed.delete(e.pointerId)
      if (pressed.size) {
        const initial = setup()
        gesture = { ...initial, k: camera.k, origin: world(initial.middle) }
      } else {
        skipClick = dragged
        board.classList.remove('am-grab')
        gesture = null
      }
    }

    function click(e: MouseEvent) {
      if (!(e.target instanceof Element)) return
      if (skipClick && e.detail && view.contains(e.target)) {
        e.preventDefault()
        e.stopPropagation()
        skipClick = false
        return
      }
      const btn = e.target.closest('button')
      if (!btn && view.contains(e.target)) {
        const n = nearest(world([e.clientX, e.clientY]))
        if (n != null) recenter(n)
        return
      }
      if (!btn) return
      if (btn.dataset.zone != null) select(Number(btn.dataset.zone))
      adjustView(btn.dataset.layer != null ? 'layer' : btn.dataset.camera, btn.dataset.layer, e.detail === 0)
    }

    function adjustView(k: string | undefined, index: string | undefined, keyboard = false) {
      if (k === 'layer') {
        updateLayer(Number(index))
        measure()
      }
      if (k === 'home') recenter(s.loc, true)
      if (k === 'waypoint' && place) recenter(place.zone, true, keyboard)
      if (k === 'target' && goal != null) recenter(goal)
      if (k === 'plus' || k === 'minus') zoom(k === 'plus' ? 1.22 : 1 / 1.22)
    }

    function keys(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      const dir = { ArrowDown: [0, 1], ArrowUp: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key]
      const button = closest(e.target, '[data-zone]')
      if (dir && (button || e.target === view)) {
        const n = nearest(A.places[button ? Number(button.dataset.zone) : focus], dir)
        if (n != null) recenter(n, false, true)
      } else if (e.key === 'Home') recenter(s.loc, true, true)
      else if (['+', '=', '-'].includes(e.key)) zoom(e.key === '-' ? 0.82 : 1.22)
      else return
      e.preventDefault()
    }

    updateLayer(layer)
    measure(!same || changedMark)
    if (same && elements[focus].hidden && focus === s.loc) recenter(s.loc)
    on(window, 'resize', () => measure())
    on(
      view,
      'wheel',
      (e) => {
        if (e.ctrlKey || e.metaKey) return
        e.preventDefault()
        zoom(Math.exp(clamp(-e.deltaY * (e.deltaMode ? 0.02 : 0.0018), -0.35, 0.35)), [e.clientX, e.clientY])
      },
      { passive: false }
    )
    on(view, 'pointerdown', down)
    on(view, 'pointermove', slide)
    on(window, 'pointerup', release)
    on(window, 'pointercancel', release)
    on(window, 'blur', () => {
      pressed.clear()
      gesture = null
      board.classList.remove('am-grab')
    })
    on(view, 'pointerover', (e) => {
      const btn = closest(e.target, '[data-zone]')
      clearTimeout(dwell)
      if (btn && !pressed.size && e.pointerType === 'mouse' && !card.contains(document.activeElement)) {
        dwell = window.setTimeout(() => {
          if (!controller.signal.aborted && !block.inert && btn.matches(':hover') && !pressed.size)
            select(Number(btn.dataset.zone))
        }, 105)
      }
    })
    on(view, 'pointerout', () => clearTimeout(dwell))
    on(view, 'focusin', (e) => {
      const btn = closest(e.target, '[data-zone]')
      if (btn) select(Number(btn.dataset.zone))
    })
    on(board, 'click', click, { capture: true })
    on(board, 'keydown', keys)
    const arrived = () => {
      if (!controller.signal.aborted) measure()
    }
    void document.fonts?.ready.then(arrived)
    active = {
      adjust: adjustView,
      reduced,
      center: () => center,
      loc: s.loc,
      seed: s.seed,
      waypoint: s.waypoint,
      dusk: !deps.W.daylight(s),
      cold: frost,
      close() {
        controller.abort()
        clearTimeout(dwell)
        cancelAnimationFrame(frame)
      },
      arrival(from, to) {
        if (reduced() || to !== s.loc) return
        const van = elements[to]?.querySelector('.van')
        if (!van?.animate || elements[to].hidden) return
        const a = screen(A.places[from]),
          b = screen(A.places[to])
        const x = clamp((a[0] - b[0]) * 0.25, -28, 28)
        van.animate(
          [{ translate: x + 'px -8px' }, { translate: '0px 1px', offset: 0.85 }, { translate: '0px 0px' }],
          { duration: 425, easing: 'ease-out' }
        )
      },
    }
  }

  function ride(from: number, to: number) {
    active?.arrival(from, to)
  }
  function paint(g: CanvasRenderingContext2D, t: number, sky: string) {
    if (active && !active.reduced()) A.paint(g, camera, t, active.dusk, sky, active.cold)
  }
  return { itinerary, route, detail, key, view, directory, mount, ride, paint, tools, adjust }
}
export type AtlasApi = ReturnType<typeof createAtlas>
