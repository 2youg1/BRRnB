import type { WorldState as State } from './state'
import { required } from './garage-state.ts'
import type { GarageApi } from './garage'
import type { WinterApi } from './winter'
import type { FrostApi } from './frost'
import type { StreetCatApi } from './street-cat'
import type { RoadArtApi } from './road-art'
import type { createGalley } from './galley'
type GalleyApi = ReturnType<typeof createGalley>
import { Shangnanze } from './city.ts'
import { clock } from './calendar.ts'
import { WorldSeed } from './seeds.ts'
import { closest, element } from './room-elements.ts'
import type { createJourney } from './journey'
type View = Parameters<Parameters<typeof createJourney>[0]['Curb']['view']>
type Ui = View[1] & { destination?: (zone: number) => string }
type Dependencies = {
  Garage: GarageApi
  Winter: WinterApi
  Frost: FrostApi
  StreetCat: StreetCatApi
  RoadArt: RoadArtApi
  Galley: GalleyApi
  W: {
    zones: readonly (readonly [string, ...unknown[]])[]
    bowlPrice(s: State): number
    temperature(s: State): number
  }
  Parking: {
    canBuy(s: State): boolean
    dayRate(s: State): number
    hours(s: State): number
    summary(s: State): string
    canStealth(s: State): boolean
  }
  CatView: { link(s: State, ui: Ui, show: boolean): string; vetLink(s: State, ui: Ui, z: number): string }
  htmlText: (v: unknown) => string
}

export function createCurb(deps: Dependencies) {
  const ink = '#10192d'
  const steel = '#5a7583'
  const metal = '#9caeb0'
  const snow = '#d7e3d6'
  const cream = '#ffe9b3'
  const orange = '#d95831'
  const wood = '#754331'
  const gold = '#eea952'
  const dark = '#283549'
  const light = '#acedd9'
  const make = (n: number, fn: (i: number) => string) => Array.from({ length: n }, (_, i) => fn(i)).join('')
  const r = (x: number, y: number, w: number, h: number, c: string) =>
    '<path fill="' + c + '" d="M' + x + ' ' + y + 'h' + w + 'v' + h + 'H' + x + 'Z"/>'
  const inked = (x: number, y: number, w: number, h: number, c: string) =>
    r(x - 1, y - 1, w + 2, h + 2, ink) + r(x, y, w, h, c)
  const icon = (body: string) =>
    '<svg class="cb-prop" aria-hidden="true" viewBox="0 0 96 68" shape-rendering="crispEdges">' + body + '</svg>'
  const pine = (x: number, y: number, w: number, h: number) =>
    inked(x, y, w, h, wood) +
    r(x, y, w, 1, '#cf8755') +
    r(x + 1, y + 1, 1, h - 2, '#a56843') +
    r(x, y + h - 2, w, 2, '#45252b')
  const snowcap = (x: number, y: number, w: number) =>
    r(x, y, w, 2, metal) +
    r(x + 2, y - 2, w - 5, 3, snow) +
    r(x + 3, y - 3, 5, 2, snow) +
    r(x + w - 16, y - 3, 10, 1, snow)
  function meter() {
    return icon(
      r(23, 65, 56, 3, ink) +
        inked(36, 38, 24, 27, steel) +
        r(40, 42, 5, 23, metal) +
        r(53, 42, 6, 23, dark) +
        inked(26, 9, 44, 40, dark) +
        r(26, 9, 4, 39, metal) +
        r(30, 9, 3, 38, steel) +
        inked(33, 11, 31, 33, '#386569') +
        inked(35, 13, 27, 17, '#234873') +
        r(43, 15, 3, 13, cream) +
        r(45, 15, 8, 3, cream) +
        r(51, 18, 4, 5, cream) +
        r(45, 22, 8, 2, cream) +
        r(37, 33, 8, 8, ink) +
        r(38, 34, 6, 5, '#933f2c') +
        r(39, 34, 4, 3, orange) +
        r(49, 33, 11, 3, ink) +
        r(49, 33, 11, 1, metal) +
        '<g class="cb-chit">' +
        r(50, 35, 9, 8, cream) +
        r(51, 37, 6, 1, wood) +
        r(51, 39, 4, 1, wood) +
        '</g>' +
        r(30, 48, 34, 2, steel) +
        snowcap(25, 8, 46) +
        r(68, 14, 2, 22, steel) +
        r(35, 64, 26, 2, ink)
    )
  }
  function cone() {
    return icon(
      inked(12, 58, 72, 6, '#953d30') +
        r(13, 58, 70, 2, '#ec8240') +
        r(8, 64, 81, 3, ink) +
        make(20, (i) => {
          const w = 3 + i
          const c = i < 4 || (i >= 9 && i <= 12) || i > 16
          return (
            r(46 - w, 18 + 2 * i, 2 * w + 4, 2, ink) +
            r(48 - w, 18 + 2 * i, 2 * w, 2, c ? orange : snow) +
            r(49 - w, 18 + 2 * i, 3, 2, c ? '#ffb053' : '#fff8cd') +
            r(44 + w, 18 + 2 * i, 4, 2, c ? '#9c382b' : metal)
          )
        }) +
        inked(43, 14, 10, 4, orange) +
        inked(45, 10, 6, 4, steel) +
        '<g class="cb-beacon">' +
        inked(42, 2, 12, 9, '#ac3229') +
        r(44, 0, 8, 6, '#e7522b') +
        r(45, 3, 5, 4, '#ffc442') +
        r(45, 3, 3, 2, cream) +
        '</g>' +
        r(68, 56, 4, 2, snow) +
        snowcap(11, 60, 16)
    )
  }
  function sign() {
    return icon(
      inked(44, 11, 9, 57, steel) +
        r(45, 11, 2, 57, metal) +
        r(51, 19, 2, 49, dark) +
        pine(10, 11, 67, 21) +
        pine(18, 36, 60, 18) +
        snowcap(9, 10, 69) +
        r(11, 13, 64, 15, '#285658') +
        r(17, 16, 26, 2, '#8cc7b7') +
        r(17, 20, 21, 2, '#77a99f') +
        r(17, 24, 24, 1, light) +
        r(50, 19, 17, 3, cream) +
        make(5, (i) => r(62 + 2 * i, 14 + i, 2, 13 - i * 2, cream)) +
        r(23, 39, 49, 12, '#974b36') +
        make(3, (i) => r(28 + i * 14, 42, 9, 2, gold) + r(28 + i * 14, 46, 6, 2, cream)) +
        r(14, 15, 1, 1, snow) +
        r(73, 25, 1, 1, snow) +
        r(20, 43, 1, 2, ink) +
        r(75, 43, 1, 2, ink)
    )
  }
  function cart(open: boolean) {
    const steam = make(
      3,
      (i) =>
        '<g class="cb-steam" style="--delay:-' +
        i * 460 +
        'ms">' +
        make(6, (n) => r(35 + i * 9 + ((n + i) % 3), 32 - n * 3, 3, 4, '#f8ecda77')) +
        '</g>'
    )
    return icon(
      r(9, 65, 79, 3, ink) +
        pine(15, 10, 4, 54) +
        pine(77, 10, 4, 54) +
        pine(11, 48, 74, 17) +
        make(7, (i) => r(14 + i * 10, 50, 2, 13, '#4b2827') + r(16 + i * 10, 50, 1, 13, '#b97044')) +
        (open
          ? '<g class="cb-lantern">' +
            inked(20, 15, 9, 20, '#c04731') +
            r(22, 14, 5, 23, wood) +
            r(20, 20, 9, 11, '#f17332') +
            r(21, 20, 3, 10, cream) +
            '</g>' +
            r(38, 44, 20, 3, ink) +
            make(
              5,
              (i) =>
                r(28 + 2 * i, 34 + i * 2, 40 - 4 * i, 2, ink) +
                r(30 + 2 * i, 34 + i * 2, 36 - 4 * i, 2, i === 2 ? '#387188' : snow)
            ) +
            inked(28, 32, 39, 3, cream) +
            r(31, 32, 32, 2, '#b86221') +
            r(35, 32, 9, 1, light) +
            '<path fill="' +
            gold +
            '" d="M55 32L74 16H77L58 32ZM59 32L75 20H78L62 32Z"/>' +
            steam
          : make(7, (i) => r(19, 15 + 4 * i, 58, 4, dark) + r(19, 15 + 4 * i, 58, 1, steel))) +
        pine(8, 45, 80, 4) +
        pine(9, 6, 78, 6) +
        make(8, (i) => inked(8 + i * 10, 8, 9, 7, i % 2 ? '#81342e' : orange) + r(8 + i * 10, 9, 9, 1, gold)) +
        snowcap(6, 5, 84) +
        r(21, 55, 9, 3, cream) +
        r(64, 55, 9, 3, cream)
    )
  }
  function parcel() {
    return icon(
      pine(14, 22, 68, 41) +
        pine(13, 28, 70, 5) +
        pine(13, 54, 70, 7) +
        r(16, 34, 63, 1, '#492b28') +
        r(18, 43, 54, 1, '#9f6049') +
        inked(24, 20, 4, 44, metal) +
        inked(67, 20, 4, 44, metal) +
        inked(32, 13, 32, 30, cream) +
        r(35, 15, 26, 3, gold) +
        make(4, (i) => r(36, 21 + i * 4, 8 + i * 5, 1, wood)) +
        r(51, 32, 10, 8, orange) +
        r(53, 34, 6, 4, cream) +
        r(55, 35, 2, 2, orange) +
        r(38, 12, 18, 3, ink) +
        r(40, 10, 14, 3, steel) +
        r(43, 9, 8, 2, metal) +
        snowcap(9, 64, 79)
    )
  }
  function keys() {
    return icon(
      inked(18, 56, 61, 7, wood) +
        pine(22, 49, 53, 6) +
        snowcap(33, 65, 40) +
        inked(29, 19, 15, 13, gold) +
        r(31, 21, 11, 9, dark) +
        r(28, 21, 15, 6, ink) +
        inked(36, 31, 4, 17, metal) +
        r(34, 39, 7, 3, steel) +
        r(33, 44, 8, 2, snow) +
        inked(45, 25, 21, 22, '#8e342a') +
        r(47, 28, 16, 15, orange) +
        r(51, 31, 9, 2, cream) +
        r(50, 36, 8, 2, cream) +
        r(50, 40, 5, 1, cream) +
        inked(37, 8, 18, 12, steel) +
        r(40, 10, 13, 8, ink) +
        r(38, 7, 15, 1, snow) +
        r(53, 18, 2, 10, metal)
    )
  }
  function walker() {
    const pants = '#313951'
    const leg = (x: number, side: string) =>
      '<g class="cb-leg cb-' +
      side +
      '">' +
      inked(x, 36, 6, 13, pants) +
      r(x + 1, 38, 2, 9, '#4f6171') +
      r(x, 41, 4, 2, dark) +
      inked(x, 48, 7, 4, '#794530') +
      r(x + 5, 50, 4, 2, '#8f5941') +
      r(x - 1, 52, 11, 2, ink) +
      '</g>'
    return (
      '<svg class="cb-walker" viewBox="0 0 38 56" shape-rendering="crispEdges" aria-hidden="true">' +
      r(5, 53, 29, 3, '#0b18297a') +
      r(9, 53, 18, 2, '#0a1727b5') +
      '<g class="cb-step">' +
      leg(18, 'far') +
      leg(10, 'near') +
      '<g class="cb-body">' +
      inked(13, 19, 13, 15, '#16213c') +
      inked(9, 23, 18, 15, '#293650') +
      r(8, 26, 2, 10, '#546385') +
      r(14, 24, 8, 9, '#3b4760') +
      r(18, 34, 8, 1, ink) +
      r(24, 22, 1, 16, steel) +
      r(12, 37, 12, 1, '#40516a') +
      r(20, 28, 3, 1, '#8490a1') +
      inked(8, 17, 15, 6, pants) +
      r(7, 18, 12, 2, '#6c7283') +
      inked(12, 6, 15, 12, '#dfa375') +
      r(18, 17, 9, 3, '#bd795c') +
      r(24, 9, 3, 5, '#ffd9a7') +
      r(27, 13, 3, 2, '#f8b477') +
      r(15, 16, 5, 3, '#8f5b48') +
      r(22, 10, 4, 1, '#603d32') +
      r(24, 12, 2, 2, ink) +
      r(24, 16, 3, 1, '#74342d') +
      r(10, 4, 20, 5, ink) +
      r(12, 2, 16, 5, '#4b3632') +
      r(16, 1, 10, 2, '#382627') +
      r(9, 8, 9, 7, '#332931') +
      r(12, 14, 3, 4, '#382727') +
      r(10, 7, 4, 5, '#65483b') +
      r(12, 5, 8, 3, '#936145') +
      r(15, 3, 7, 1, '#d49b64') +
      r(20, 7, 4, 3, '#583932') +
      r(26, 5, 4, 3, '#7c5140') +
      r(28, 7, 3, 3, '#4b322d') +
      r(16, 11, 4, 4, '#fabc8d') +
      r(17, 12, 2, 2, '#b77550') +
      inked(16, 21, 11, 3, '#a0422f') +
      r(18, 21, 7, 1, gold) +
      r(12, 21, 6, 5, dark) +
      r(23, 24, 4, 4, '#7e4536') +
      '<g class="cb-arm">' +
      inked(11, 24, 6, 11, '#263754') +
      r(10, 25, 2, 8, '#5c7190') +
      r(12, 27, 4, 1, '#62718d') +
      r(12, 32, 5, 2, '#414f68') +
      r(13, 35, 6, 4, ink) +
      r(14, 35, 4, 2, '#a67951') +
      '</g>' +
      '<g class="cb-breath">' +
      r(29, 15, 3, 2, '#ebfffe87') +
      r(31, 13, 4, 3, '#ecfaff53') +
      '</g>' +
      '</g></g></svg>'
    )
  }
  function paving(s: State) {
    const random = WorldSeed.stream(s.seed, 'view.snowbank', s.loc)
    return (
      '<svg class="cb-paving" aria-hidden="true" viewBox="0 0 480 100" preserveAspectRatio="none" shape-rendering="crispEdges">' +
      r(0, 0, 480, 100, '#28394c') +
      make(6, (j) =>
        make(10, (i) => {
          const x = i * 56 - (j % 2) * 26
          return (
            r(x, 3 + j * 17, 55, 16, ['#4b5663', '#495868', '#435467'][random(3)]) +
            r(x, 3 + j * 17, 55, 1, '#708292') +
            r(x, 4 + j * 17, 1, 14, '#617788')
          )
        })
      ) +
      r(0, 1, 480, 3, '#9daeb8') +
      make(74, () =>
        r(random(480), random(5), random(19) + 2, random(5) + 1, random(3) ? '#b0cad6' : '#e2e9df')
      ) +
      make(500, () => r(random(480), random(100), 1 + random(3), 1, random(2) ? '#05132744' : '#bfd6e43d')) +
      r(0, 75, 480, 25, '#0f192987') +
      r(0, 75, 480, 1, '#758295') +
      make(23, (i) => r(6 + i * 22, 77, 9, 1, gold)) +
      '</svg>'
    )
  }
  function post(id: string, title: string, detail: string, svg: string, kind = '') {
    const inner = svg + '<span>' + deps.htmlText(title) + '</span>' + (kind === 'cb-walk' ? walker() : '')
    const data = 'class="cb-object ' + kind + '" data-look="' + deps.htmlText(detail) + '"'
    return id
      ? '<button type="button" ' +
          data +
          ' data-go="' +
          deps.htmlText(id) +
          '" aria-label="' +
          deps.htmlText(title + '，' + detail) +
          '">' +
          inner +
          '</button>'
      : '<div ' + data + '>' + inner + '</div>'
  }
  function view(s: State, ui: Ui, art: View[2], ledger: string, parking: View[4]) {
    const { fee } = ui
    const zone = s.loc
    const bus = deps.Garage.model(s) === 'none'
    const appointed = deps.Garage.appointment(s)?.where === zone
    const place = deps.W.zones[zone][0]
    const kitchen = deps.Winter.kitchen(s)
    const markers =
      (ui.destination?.(zone) || '') +
      deps.Frost.banner(s, ui) +
      ledger +
      (ui.destination
        ? (deps.StreetCat.street(s) === zone ? deps.CatView.link(s, ui, true) : '') +
          deps.CatView.vetLink(s, ui, zone)
        : '')
    const street = post(
      'nav:area:' + zone,
      '沿街看看',
      place + ' · ' + Shangnanze.neighborhood[zone],
      sign(),
      'cb-walk'
    )
    const slip = appointed
      ? deps.Garage.visit(s, {
          row: (id, title, detail, val) => post(id, val, title + '　' + detail, keys(), 'cb-keys'),
        })
      : ''
    const job = s.job?.from === zone ? post('nav:job', '去报到', s.job.name, parcel(), 'cb-package') : ''
    const payable = deps.Parking.canBuy(s)
    const dayPass = bus
      ? ''
      : payable
        ? post(
            'permit',
            '日票 ' + fee(deps.Parking.dayRate(s)),
            deps.Parking.hours(s) + ' 小时 · 登记后在本区可以重返，留宿另计。',
            meter(),
            'cb-ticket'
          )
        : post('nav:parking', '停车登记', deps.Parking.summary(s), meter(), 'cb-ticket')
    const free =
      !bus && deps.Parking.canStealth(s) ? post('stealth', '找个空当', parking.text, cone(), 'cb-backstreet') : ''
    const food = post(
      kitchen.open ? 'nav:galley' : '',
      kitchen.open ? required(deps.Galley.shop(s).split(' · ').at(-1)) : '已收摊',
      kitchen.open ? '汤面 ' + fee(deps.W.bowlPrice(s)) + ' · ' + deps.Galley.shop(s) : kitchen.reason,
      cart(kitchen.open),
      'cb-counter'
    )
    const foot = bus ? Shangnanze.neighborhood[zone] : deps.Parking.summary(s)
    const sky = art.weather
    const at = place + '　' + clock(s.t)
    const weather = sky.sky + '　' + deps.W.temperature(s) + '°C'
    return (
      '<main class="cb-town" aria-label="' +
      deps.htmlText(at) +
      '">' +
      '<div class="cb-name"><b>' +
      deps.htmlText(at) +
      '</b><span>' +
      deps.htmlText(weather) +
      '</span></div>' +
      '<div class="cb-road">' +
      art.film +
      '</div>' +
      (markers ? '<aside class="cb-notices">' + markers + '</aside>' : '') +
      '<div class="cb-sidewalk">' +
      paving(s) +
      '<div class="cb-stores">' +
      dayPass +
      free +
      street +
      slip +
      job +
      food +
      '</div>' +
      '<div class="cb-legend" role="status" aria-live="polite">' +
      deps.htmlText(foot) +
      '</div></div>' +
      '</main>'
    )
  }
  const narrow = globalThis.matchMedia?.('(max-width: 680px) and (max-aspect-ratio: 4/5)')
  function fitMap(map: Element | null) {
    const pocket = map?.querySelector('template')?.content
    if (!map || !pocket || !narrow || map.classList.contains('cb-portrait') === narrow.matches) return
    const current = required(map.querySelector('svg'))
    current.replaceWith(required(pocket.firstElementChild))
    pocket.append(current)
    map.classList.toggle('cb-portrait', narrow.matches)
  }
  narrow?.addEventListener('change', () => {
    for (const map of document.querySelectorAll('.curbside .ra-chart')) fitMap(map)
  })
  function mount() {
    const site = document.querySelector('.stage.curbside .cb-town')
    if (!site) return
    const strip = element(site, '.cb-stores')
    const info = element(site, '.cb-legend')
    const detail = info.textContent
    const person = element(strip, '.cb-walker')
    const approach = (read: HTMLElement | null) => {
      if (!read || person.parentElement === read) return
      const before = person.getBoundingClientRect()
      person
        .getAnimations()
        .filter((a) => a.id === 'walk')
        .forEach((a) => a.cancel())
      read.append(person)
      const after = person.getBoundingClientRect()
      const x = before.left - after.left,
        y = before.top - after.top
      const moving = element(person, '.cb-step')
      moving.classList.toggle('cb-left', x > 0)
      if (document.body.classList.contains('still') || matchMedia('(prefers-reduced-motion: reduce)').matches)
        return
      const time = Math.min(890, Math.round(Math.hypot(x, y) * 0.85 + 110))
      const travel = person.animate([{ translate: x + 'px ' + y + 'px' }, { translate: '0px 0px' }], {
        id: 'walk',
        duration: time,
        easing: 'steps(' + Math.max(4, Math.round(time / 24)) + ')',
      })
      person.classList.add('cb-moving')
      travel.onfinish = () => person.classList.remove('cb-moving')
    }
    const focus = (item: EventTarget | null) => {
      const read = closest(item, '[data-look]')
      approach(read)
      info.textContent = read?.dataset.look || detail
    }
    strip.addEventListener('pointerover', (e) => focus(e.target))
    strip.addEventListener('focusin', (e) => focus(e.target))
    strip.addEventListener('pointerleave', () =>
      focus(site.contains(document.activeElement) ? document.activeElement : null)
    )
    strip.addEventListener('focusout', (e) => focus(e.relatedTarget))
    strip.addEventListener('pointerdown', (e) => focus(e.target))
    const btn = (i: number) => site.querySelector<HTMLElement>('.ra-modes [data-ra-mode="' + i + '"]')
    const front = () => required(btn(0)).getAttribute('aria-pressed') === 'true'
    const pocket = element(site, '.ra-modes')
    element(pocket, '.ra-replay').remove()
    for (const [i, word] of ['回到街口', '摊开路线', '看货厢'].entries()) {
      const b = btn(i)
      if (!b) continue
      element(b, 'span').textContent = word
      b.setAttribute('aria-label', word)
    }
    let last: HTMLElement | undefined
    pocket.addEventListener('click', (e) => {
      const key = closest(e.target, '[data-ra-mode]')
      if (!key) return
      e.stopPropagation()
      site.classList.add('cb-settled')
      const back = key === btn(0)
      if (!back) last = key
      if (key === btn(1)) fitMap(site.querySelector('.ra-chart'))
      deps.RoadArt.select(required(key.closest('.ra-film')), key)
      for (const layer of site.querySelectorAll<HTMLElement>('.cb-notices, .cb-sidewalk')) layer.inert = !back
      const target = back ? last : btn(0)
      target?.focus({ preventScroll: true })
    })
    const sheet = required(site.closest<HTMLElement>('.stage'))
    sheet.addEventListener('keydown', (e) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.isComposing || sheet.inert) return
      if (!front()) return
      const dir = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
      if (!dir) return
      const items = [...strip.querySelectorAll('button')]
      const at = e.target instanceof HTMLButtonElement ? items.indexOf(e.target) : -1
      const next =
        at < 0
          ? items.find((el) => el.classList.contains('cb-walk'))
          : items[(at + dir + items.length) % items.length]
      e.preventDefault()
      next?.focus()
    })
  }
  function back() {
    const button = document.querySelector<HTMLButtonElement>(
      '.stage.curbside [data-ra-mode="0"][aria-pressed="false"]'
    )
    if (!button) return false
    button.click()
    return true
  }
  return Object.freeze({ view, mount, back })
}
export type CurbApi = ReturnType<typeof createCurb>
