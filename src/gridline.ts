import type { WorldState as State } from './state'
import type { DisruptionApi } from './disruption'
import type { LibraryApi } from './library'
import { day as dayOf, date, D } from './calendar.ts'
import { closest } from './room-elements.ts'
import { AtlasArt, type Point } from './atlas-art.ts'
type Dependencies = {
  Disruption: DisruptionApi
  Library: LibraryApi
  W: { zones: readonly (readonly [string, ...unknown[]])[]; instrument(s: State, name: string): number }
  Icon: (name: string) => string
}
type Period = { s: State; tier: number; z: number; d: number }
export function createGridline(deps: Dependencies) {
  const tag = (action: string, content: string, cls: string, attrs = '') =>
    '<button type="button" class="' + cls + '" data-gl="' + action + '" ' + attrs + '>' + content + '</button>'
  const nav = (id: string, title: string, icon: string) =>
    '<button class="gl-nav" data-go="' + id + '">' + deps.Icon(icon) + title + deps.Icon('arrow') + '</button>'
  const place = (z: number) => deps.W.zones[z][0]
  const low = (n: number) => (n < 0.38 ? 3 : n < 0.55 ? 2 : n < 0.75 ? 1 : 0)
  const gauge = ['平稳', '偏紧', '吃紧', '告急']
  const colors = ['#77ead5', '#fcd27d', '#ff895f', '#ff6372']
  const fields = {
    water: ['供水', '水塔', 'u07'],
    power: ['电网', '变电站', 'u04'],
    signal: ['信号', '通信塔', 'u05'],
    heatSupply: ['供暖', '换热站', 'u01'],
    industry: ['生产', '工厂', 'u06'],
    fuel: ['燃料', '储罐', 'u15'],
    essentials: ['物资', '配给仓', 'u12'],
    road: ['公路', '公路桥', 'm08'],
    rail: ['铁路', '货运站', 'u11'],
  }
  type Metric = keyof typeof fields
  type Model = Period & {
    start: number
    metric: Metric
    city: boolean
    report: ReturnType<DisruptionApi['report']>
  }
  const isMetric = (v: string): v is Metric => Object.hasOwn(fields, v)
  const dayLabel = (s: State, d: number) =>
    d === dayOf(s) ? '今天' : d === dayOf(s) + 1 ? '明天' : date((d - 1) * D).md
  const glyphs = new Map<Metric, string>()
  const shape = (fill: string, d: string, cls = '') =>
    '<path fill="' + fill + '" d="' + d + '" class="' + cls + '"/>'
  const line = (stroke: string, d: string, w = 1, cls = '') =>
    '<path d="' + d + '" stroke="' + stroke + '" stroke-width="' + w + '" fill="none" class="' + cls + '"/>'
  const repeat = (n: number, fn: (i: number) => string) => Array.from({ length: n }, (_, i) => fn(i)).join('')
  const svg = (cls: string, size: string, content: string) =>
    '<svg class="' + cls + '" viewBox="0 0 ' + size + '" aria-hidden="true">' + content + '</svg>'
  function facility(key: Metric) {
    if (glyphs.has(key)) return glyphs.get(key)
    const snow = '#e8f3f2',
      ice = '#a1c2d6',
      steel = '#69889e',
      grey = '#44637b',
      navy = '#192d4d',
      ink = '#081c32'
    const red = '#da6648',
      rust = '#953e39',
      tan = '#ffe08a',
      amber = '#ff9b44',
      blue = '#419cdd',
      teal = '#259592',
      aqua = '#87ffe5'
    const box = (c: string, x: number, y: number, w: number, h: number) =>
      shape(c, 'M' + x + ' ' + y + 'h' + w + 'v' + h + 'h-' + w + 'z')
    const lamp = (x: number, y: number, w: number, h: number, c: string = tan) =>
      '<g class="gl-lit">' + box(c, x, y, w, h) + '</g>'
    const cabin = (
      x: number,
      y: number,
      w: number,
      h: number,
      a: string = steel,
      b: string = grey,
      roof: string = ice
    ) => {
      const p = x + w
      return (
        box(a, x, y, w, h) +
        shape(b, 'M' + p + ' ' + y + 'l8 -4v' + h + 'l-8 4z') +
        shape(roof, 'M' + x + ' ' + y + 'l8 -4h' + w + 'l-8 4z') +
        box(snow, x, y, w, 2)
      )
    }
    const windows = (x: number, y: number, n: number, color: string = tan) =>
      repeat(n, (i) => box(ink, x + i * 6, y, 4, 6) + lamp(x + 1 + i * 6, y + 1, 2, 3, i % 4 === 3 ? ice : color))
    const stack = (x: number, y: number, h: number) => {
      const a = y - h
      return (
        box(steel, x, a, 8, h) +
        box(ice, x, a, 3, h) +
        box(navy, x + 7, a, 2, h) +
        repeat(2, (i) => box(red, x, a + i * 10, 7, 5) + box(rust, x + 5, a + i * 10, 3, 5)) +
        box(snow, x - 1, a - 1, 11, 2) +
        box(ink, x + 1, a, 7, 1) +
        '<g class="gl-steam">' +
        box(ice, x + 3, a - 5, 4, 3) +
        box(ice, x + 5, a - 8, 6, 3) +
        box(snow, x + 8, a - 11, 8, 3) +
        '</g>'
      )
    }
    const round = (x: number, y: number, h: number, c: string, shadow: string) => {
      const lid = (cy: number, color: string) =>
        '<ellipse cx="' + x + '" cy="' + cy + '" rx="11" ry="4" fill="' + color + '"/>'
      return (
        lid(y, shadow) +
        box(c, x - 11, y - h, 22, h) +
        box(shadow, x + 4, y - h, 7, h) +
        box(snow, x - 9, y - h, 2, h - 1) +
        lid(y - h, snow) +
        lid(y - h + 1, ice)
      )
    }
    const piers = repeat(3, (i) => box(steel, 12 + i * 26, 33, 5, 17) + box(grey, 17 + i * 26, 35, 3, 15))
    const deck =
      shape('#0a1d30', 'M4 50l18-9h52l7 7v4l-18 9H12l-8-5z') +
      shape('#325475', 'M5 50l18-9h48l8 7-16 8H13z') +
      box('#52788a', 14, 56, 49, 2)
    let form = ''
    if (key === 'water')
      form =
        line(steel, 'M23 50 26 22H52L56 50M27 28 51 47M53 28 29 47', 4) +
        round(39, 28, 17, blue, navy) +
        box(snow, 28, 17, 22, 2) +
        box(snow, 40, 8, 5, 2) +
        shape(snow, 'M39 16l4 6v3l-2 2h-4l-2-2v-3z') +
        box(aqua, 38, 21, 2, 3) +
        line(ice, 'M33 35v9h10v5h21', 3) +
        line(aqua, 'M45 47H63', 1)
    if (key === 'power')
      form =
        cabin(16, 34, 45, 17) +
        windows(21, 40, 6) +
        repeat(2, (i) => {
          const x = i * 29
          return (
            '<g transform="translate(' +
            x +
            ' 0)">' +
            line(ink, 'M18 38 25 7H29L36 38M14 16H40M11 24H43', 4) +
            line(ice, 'M18 38 25 7H29L36 38M14 16H40M11 24H43M22 17 34 32M32 17 20 32', 1.8) +
            box(amber, 25, 6, 5, 3) +
            box(blue, 12, 24, 4, 5) +
            box(blue, 38, 24, 4, 5) +
            '</g>'
          )
        }) +
        line(tan, 'M3 19Q10 21 15 16Q28 24 41 16Q56 24 69 16Q76 20 82 18', 1.4) +
        shape(amber, 'M43 25 32 37H40L36 47 49 33H41Z')
    if (key === 'signal')
      form =
        cabin(18, 38, 35, 13, grey, navy, ice) +
        windows(21, 42, 5, aqua) +
        line(ink, 'M31 40 40 10H44L54 40', 6) +
        line(ice, 'M31 40 40 10H44L54 40M34 29L48 21M35 23L50 30', 2) +
        box(red, 39, 7, 6, 6) +
        lamp(40, 8, 3, 3, snow) +
        line(aqua, 'M34 6q-6 5 0 10M50 6q6 5 0 10M28 2Q18 11 28 20M56 2Q66 11 56 20', 2, 'gl-signal') +
        line(snow, 'M42 16V33', 2) +
        box(amber, 39, 23, 6, 4)
    if (key === 'heatSupply')
      form =
        stack(51, 44, 32) +
        stack(62, 46, 24) +
        cabin(14, 23, 34, 27, red, rust, '#ffa471') +
        windows(18, 28, 5) +
        box(rust, 18, 39, 14, 11) +
        box(ink, 20, 40, 9, 10) +
        shape(amber, 'M21 49V43L24 45 26 40 28 46V49Z', 'gl-lit') +
        line(ice, 'M39 47V39H57V34H71M39 47H71', 3) +
        line(amber, 'M39 47H71', 1.8)
    if (key === 'industry')
      form =
        stack(18, 40, 28) +
        stack(59, 44, 25) +
        cabin(11, 31, 53, 21, steel, navy, ice) +
        repeat(
          3,
          (i) =>
            '<g transform="translate(' +
            i * 17 +
            ' 0)">' +
            shape(snow, 'M11 33 27 21V33Z') +
            shape(grey, 'M11 34 27 24V34Z') +
            box(blue, 22, 29, 4, 4) +
            '</g>'
        ) +
        windows(15, 37, 8) +
        box(ink, 33, 44, 13, 8) +
        box(amber, 34, 45, 11, 2)
    if (key === 'fuel')
      form =
        round(23, 44, 24, ice, grey) +
        round(54, 40, 26, teal, navy) +
        box(red, 12, 27, 22, 4) +
        box(ice, 43, 22, 22, 4) +
        round(40, 47, 17, steel, grey) +
        box(amber, 29, 36, 22, 3) +
        line(ice, 'M51 43H64V28M28 37H20V49H10', 3) +
        box(red, 59, 29, 11, 3)
    if (key === 'essentials')
      form =
        cabin(13, 28, 49, 22, blue, navy, ice) +
        shape(snow, 'M12 28 33 16H62L71 25 62 28Z') +
        shape(steel, 'M12 28 33 19 53 28Z') +
        box(navy, 23, 32, 24, 18) +
        box(ice, 24, 32, 22, 4) +
        windows(49, 32, 2) +
        repeat(4, (i) =>
          cabin(20 + (i % 3) * 13, 46 - Math.floor(i / 3) * 8, 12, 8, i % 2 ? red : amber, rust, tan)
        )
    if (key === 'road')
      form =
        box(blue, 8, 45, 66, 6) +
        piers +
        box(steel, 4, 31, 76, 6) +
        box(ice, 5, 29, 75, 3) +
        line('#ffe7ac', 'M8 31Q24 22 26 9Q41 34 58 9Q60 23 77 30', 2) +
        repeat(2, (i) => box(red, 24 + 32 * i, 8, 5, 36) + box(snow, 24 + 32 * i, 8, 5, 3)) +
        '<g class="gl-car">' +
        box(amber, 31, 24, 12, 6) +
        box(snow, 31, 23, 7, 4) +
        box(ink, 33, 29, 3, 2) +
        box(ink, 39, 29, 3, 2) +
        '</g>'
    if (key === 'rail')
      form =
        box(grey, 5, 45, 74, 4) +
        box(snow, 8, 43, 68, 2) +
        line(steel, 'M13 44V12H68V44M13 20H68', 3) +
        line(tan, 'M14 15H66', 1) +
        '<g class="gl-train">' +
        cabin(14, 27, 48, 13, ice, navy, snow) +
        box(red, 14, 35, 46, 4) +
        windows(21, 29, 6, aqua) +
        box(ink, 17, 40, 39, 3) +
        box(tan, 59, 35, 4, 3) +
        '</g>'
    const result = svg('gl-facility', '84 62', deck + form)
    glyphs.set(key, result)
    return result
  }
  const cables: [Metric, Metric, string][] = [
    ['power', 'water', 'M270 60H90'],
    ['power', 'signal', 'M270 60H450'],
    ['power', 'heatSupply', 'M270 60H186L165 81V144L132 177H90'],
    ['power', 'industry', 'M270 60V177'],
    ['power', 'rail', 'M270 60H342L366 84V243L414 291H450'],
    ['fuel', 'power', 'M450 177H410L385 152V98L346 60H270'],
    ['fuel', 'heatSupply', 'M450 177H399L363 134H163L120 177H90'],
    ['road', 'fuel', 'M270 291V265L294 241H408L450 199V177'],
    ['rail', 'fuel', 'M450 291V177'],
    ['industry', 'essentials', 'M270 177H215L178 214V259L146 291H90'],
    ['rail', 'essentials', 'M450 291V326L424 352H116L90 326V291'],
  ]
  const areas = Object.keys(fields).filter(isMetric)
  const access = (s: State, tier: number) =>
    Number.isInteger(tier) ? Math.max(0, Math.min(3, tier, deps.W.instrument(s, 'info'))) : 0
  const validZone = (z: number) => Number.isInteger(z) && z >= 0 && z < deps.W.zones.length
  const values = (m: Period, z = m.z, d = m.d) => deps.Disruption.grid(m.s, z, d)
  const days = (m: Period) =>
    Array.from({ length: Math.min(101 - dayOf(m.s), [1, 3, 3, 5][m.tier]) }, (_, i) => dayOf(m.s) + i)
  const weakest = (m: Period, z = m.z) => {
    const v = values(m, z)
    return areas.reduce<Metric>((a, b) => (v[a] <= v[b] ? a : b), 'heatSupply')
  }
  const grade = (v: number) => '<em style="--tone:' + colors[low(v)] + '">' + gauge[low(v)] + '</em>'
  const today = (m: Period, d = m.d) => dayOf(m.s) === d
  const circle = (x: number, y: number, r: number, c: string, attrs = '') =>
    '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + c + '" ' + attrs + '/>'
  const grid = repeat(10, (i) => line('#b2e3ec12', 'M' + i * 60 + ' 0V360M0 ' + i * 42 + 'H540', 1))
  function network(m: Model) {
    const v = values(m)
    const wires = cables
      .map(([from, to, d]) => {
        const active = m.metric === from || m.metric === to
        const value = Math.min(v[from], v[to])
        const c = colors[low(value)]
        return (
          '<g opacity="' +
          (active ? '1' : '.29') +
          '" style="--speed:' +
          (1.2 + (1 - value) * 4).toFixed(1) +
          's">' +
          line('#081427', d, 8) +
          line(c, d, active ? 3 : 2) +
          line('#eefffb', d, 3, active ? 'gl-flow' : 'gl-pipe') +
          '</g>'
        )
      })
      .join('')
    const nodes = areas
      .map((k, i) => {
        const selected = m.metric === k
        const n = low(v[k])
        const status = '<span><b>' + fields[k][0] + '</b><i>' + gauge[n] + '</i></span>'
        return tag(
          'node:' + k,
          facility(k) + status,
          'gl-node',
          'aria-pressed="' + selected + '" style="--tone:' + colors[n] + ';--lag:-' + i * 0.37 + 's"'
        )
      })
      .join('')
    return '<div class="gl-system">' + svg('gl-wires', '540 360', grid + wires) + nodes + '</div>'
  }
  const plot = (z: number) => {
    const [x, y] = AtlasArt.places[z]
    return [Math.round(24 + (x - 120) * 0.443), Math.round(28 + (y - 140) * 0.43)]
  }
  function map(m: Model) {
    const colorsOf = deps.W.zones.map((_, z) => colors[low(values(m, z)[m.metric])])
    const { pair, depot, rail, peers } = deps.Disruption.links(m.z)
    const links = ['water', 'signal', 'industry', 'power'].includes(m.metric)
      ? [pair, ...peers]
      : m.metric === 'road' || m.metric === 'essentials'
        ? [depot]
        : m.metric === 'fuel'
          ? [rail, depot]
          : m.metric === 'rail'
            ? [rail]
            : [pair]
    const xform = ([x, y]: Point) => Math.round(24 + (x - 120) * 0.443) + ',' + Math.round(28 + (y - 140) * 0.43)
    const all = AtlasArt.roads.map((v) => line('#42657c', 'M' + v.map(xform).join('L'), 2)).join('')
    const river = line(
      '#1c5476',
      'M' + Array.from({ length: 40 }, (_, i) => xform([i * 36, AtlasArt.river(i * 36)])).join('L'),
      17
    )
    const route = [...new Set(links)]
      .map((k) => {
        const [a, b] = plot(k),
          [x, y] = plot(m.z)
        const d = 'M' + a + ' ' + b + 'L' + x + ' ' + y
        return line('#081427', d, 8) + line(colorsOf[k], d, 4) + line('#e3ffff', d, 3, 'gl-flow')
      })
      .join('')
    const places = deps.W.zones
      .map((_, z) => {
        const [x, y] = plot(z)
        const active = z === m.z
        const name = place(z)
        const style = 'left:' + x / 5.4 + '%;top:' + y / 3.6 + '%;--tone:' + colorsOf[z]
        const level = gauge[low(values(m, z)[m.metric])]
        return tag(
          'zone:' + z,
          '<b>' + String(z + 1).padStart(2, '0') + '</b>',
          'gl-marker',
          'aria-label="' +
            name +
            '，' +
            fields[m.metric][0] +
            level +
            '" aria-pressed="' +
            active +
            '" style="' +
            style +
            '" title="' +
            name +
            ' · ' +
            level +
            '"'
        )
      })
      .join('')
    return '<div class="gl-city">' + svg('gl-wires', '540 360', grid + river + all + route) + places + '</div>'
  }
  function linksFor(m: Model) {
    const links = deps.Disruption.links(m.z)
    const items: [string, number, Metric][] = [
      ['供热支路', links.pair, 'heatSupply'],
      ['调货仓', links.depot, m.metric === 'essentials' ? 'industry' : 'road'],
      ['铁路枢纽', links.rail, 'rail'],
    ]
    return (
      '<div class="gl-routes">' +
      items
        .map(([role, z, k]) => {
          const label = '<span>' + role + '</span><b>' + place(z) + '</b>'
          return m.tier >= 2
            ? tag('link:' + z + ':' + k, label + grade(values(m, z)[k]), 'gl-related')
            : '<div>' + label + '</div>'
        })
        .join('') +
      '</div>'
    )
  }
  function causes(m: Model) {
    const { pair, rail, depot } = deps.Disruption.links(m.z)
    return {
      demand: '天冷时供热需求上升，电网和燃料储备会一起吃紧。',
      water: '泵站靠电运转。换热站抢修期间，供水也会受影响。',
      power: '电网负荷随气温降低而上升。燃料储备、相邻街区和' + place(pair) + '的供电都会影响这里。',
      signal: '基站要持续供电。即使电网恢复，通信也可能晚一步跟上。',
      heatSupply: '和' + place(pair) + '共用供暖支路。电力、燃料不足或换热站抢修都会拖慢升温。',
      industry: '车间要用电，负荷升高时产出下降。工厂的减产会逐渐传到货架。',
      fuel: '来料走铁路和公路。' + place(rail) + '的列车和' + place(depot) + '的货车都关系到后续供暖。',
      essentials: '本地生产、' + place(depot) + '的仓源和铁路到货共同补库存。各店实际余量另看价签。',
      road: '留意' + place(depot) + '方向。降雪、阵风和支线减班都会压低运输能力。',
      rail: '接驳' + place(rail) + '。牵引用电、风雪和枢纽积压都影响到货。',
    }[m.metric]
  }
  function forecast(m: Model) {
    const series = days(m)
    if (series.length < 2) return ''
    const points = series.map((d, i) => [
      Math.round((264 * (i + 0.5)) / series.length),
      Math.round(69 - 55 * values(m, m.z, d)[m.metric]),
    ])
    const path = 'M' + points.map((pair) => pair.join(' ')).join('L')
    const backdrop = repeat(3, (i) => line('#638ba64b', 'M6 ' + (14 + i * 27) + 'H258', 1))
    const dots = points
      .map(([x, y], i) => {
        const value = values(m, m.z, series[i])[m.metric]
        const c = colors[low(value)]
        return circle(x, y, series[i] === m.d ? 6 : 4, c) + circle(x, y, 2, '#0c2039')
      })
      .join('')
    const [x, y] = points[series.indexOf(m.d)]
    const guide = line('#91e9d9aa', 'M' + x + ' 5V79', 1.5) + circle(x, y, 10, '#d9f7ff13', 'stroke="#d9f7ff99"')
    const wave =
      '<svg class="gl-spark" viewBox="0 0 264 80" preserveAspectRatio="none" aria-hidden="true">' +
      backdrop +
      guide +
      shape('#72dfc321', path + 'V74H' + points[0][0] + 'Z') +
      line('#8edccb', path, 2.4) +
      dots +
      '</svg>'
    return (
      '<div class="gl-plot">' +
      wave +
      '<span>' +
      series
        .map((d) =>
          tag(
            'day:' + d,
            dayLabel(m.s, d),
            'gl-date',
            'aria-pressed="' +
              (d === m.d) +
              '" aria-label="' +
              dayLabel(m.s, d) +
              '，' +
              gauge[low(values(m, m.z, d)[m.metric])] +
              '"'
          )
        )
        .join('') +
      '</span></div>'
    )
  }
  function notices(m: Model) {
    const news = m.report.filter((r) => r.zone === m.z && (r.day === m.d || today(m)))
    if (!news.length) return ''
    return (
      '<div class="gl-news">' +
      news
        .map(
          (r) => '<p><b>' + dayLabel(m.s, r.day) + ' · ' + r.title.split(' · ').at(-1) + '</b>' + r.text + '</p>'
        )
        .join('') +
      '</div>'
    )
  }
  function summary(m: Model) {
    const v = values(m)[m.metric]
    const book = deps.Library.reference(m.s, fields[m.metric][2])
    const previous = m.d > 1 ? values(m, m.z, m.d - 1)[m.metric] : v
    const change = v - previous
    const trend = Math.abs(change) < 0.04 ? '持平' : change > 0 ? '回升' : '下降'
    return (
      '<article class="gl-reading" style="--tone:' +
      colors[low(v)] +
      '">' +
      '<div class="gl-what" aria-live="polite" aria-atomic="true">' +
      facility(m.metric) +
      '<span><small>' +
      dayLabel(m.s, m.d) +
      ' · ' +
      fields[m.metric][1] +
      '</small><strong>' +
      fields[m.metric][0] +
      gauge[low(v)] +
      '</strong></span>' +
      (m.d > 1 ? '<b>' + trend + '</b>' : '') +
      '</div>' +
      forecast(m) +
      (m.tier ? '<p>' + causes(m) + '</p>' : '') +
      notices(m) +
      (m.tier ? linksFor(m) : '') +
      '<div class="gl-navs">' +
      (book ? nav(book.go, book.title, 'list') : '') +
      '</div>' +
      '</article>'
    )
  }
  function navigation(m: Model) {
    const zones = m.tier < 2 ? [m.s.loc] : deps.W.zones.map((_, i) => i)
    const option = (z: number) =>
      String(z + 1).padStart(2, '0') +
      '　' +
      place(z) +
      (m.city ? ' · ' + gauge[low(values(m, z)[m.metric])] : '')
    const select =
      zones.length > 1
        ? '<select aria-label="查看街区">' +
          zones
            .map(
              (z) => '<option value="' + z + '"' + (m.z === z ? ' selected' : '') + '>' + option(z) + '</option>'
            )
            .join('') +
          '</select>'
        : '<strong>' + place(m.z) + '</strong>'
    const scope = ['街口实况', '本区三日', '全城三日', '全城五日'][m.tier]
    const label =
      '<span><b>' +
      scope +
      '</b><small>' +
      date((m.d - 1) * D).md +
      (today(m) ? ' · 今日' : ' · 预计') +
      '</small></span>'
    const toggle = m.tier >= 2 ? tag('mode', m.city ? '看街区' : '看全城', 'gl-switch') : ''
    return '<div class="gl-top">' + label + select + toggle + '</div>'
  }
  function display(m: Model) {
    const demand = values(m).demand
    const load = demand > 0.8 ? '高峰' : demand > 0.57 ? '偏高' : demand > 0.35 ? '平常' : '较低'
    const decoder =
      '<span>' +
      gauge.map((name, i) => '<i style="--tone:' + colors[i] + '">' + name + '</i>').join('') +
      '</span>'
    const choose = m.city
      ? '<select class="gl-picker" aria-label="比较项目">' +
        areas
          .map(
            (k) =>
              '<option value="' + k + '" ' + (k === m.metric ? 'selected' : '') + '>' + fields[k][0] + '</option>'
          )
          .join('') +
        '</select>'
      : ''
    const legend = '<div class="gl-key">' + decoder + (choose || '<b>热负荷 ' + load + '</b>') + '</div>'
    const drawing = '<div class="gl-diagram">' + (m.city ? map(m) : network(m)) + legend + '</div>'
    const controls =
      '<div class="gl-navs">' +
      nav('nav:area:' + m.z, place(m.z), 'pin') +
      (m.tier < 2 ? nav('nav:plan:info', '沧讯套餐', 'info') : nav('nav:supply', '进货簿', 'list')) +
      '</div>'
    return (
      navigation(m) +
      '<div class="gl-stage">' +
      drawing +
      '<div class="gl-output">' +
      summary(m) +
      controls +
      '</div></div>'
    )
  }
  let current: Model | undefined
  function view(s: State, ui: unknown, tier = 0, z = s.loc) {
    tier = access(s, tier)
    if (tier < 2 || !validZone(z)) z = s.loc
    if (!current || s !== current.s || current.tier !== tier || current.start !== z) {
      current = {
        s,
        tier,
        z,
        start: z,
        metric: 'heatSupply',
        d: dayOf(s),
        report: deps.Disruption.report(s, tier, z),
        city: false,
      }
      current.metric = weakest(current)
    }
    return '<section class="gl" aria-label="市政调度">' + display(current) + '</section>'
  }
  function change(root: Element | null, action: string, fromSelect = false) {
    const [cmd, k, metric] = action.split(':')
    const m = current
    if (!m || !root || m.tier !== access(m.s, m.tier)) return
    if (cmd === 'day' && days(m).includes(+k)) m.d = +k
    else if (cmd === 'mode' && m.tier >= 2) m.city = !m.city
    else if ((cmd === 'zone' || cmd === 'link') && m.tier >= 2 && validZone(+k)) {
      m.z = +k
      if (cmd === 'link' && isMetric(metric)) m.metric = metric
      m.report = deps.Disruption.report(m.s, m.tier, m.z)
    } else if (cmd === 'node' && isMetric(k)) m.metric = k
    else return
    root.innerHTML = display(m)
    const replacement = [...root.querySelectorAll<HTMLElement>('[data-gl]')].find(
      (el) => el.dataset.gl === action
    )
    const currentSelect =
      cmd === 'zone'
        ? root.querySelector<HTMLElement>('.gl-top select')
        : cmd === 'node'
          ? root.querySelector<HTMLElement>('.gl-picker')
          : null
    const selected = root.querySelector<HTMLElement>(
      '[aria-pressed="true"].gl-node,[aria-pressed="true"].gl-marker'
    )
    const focus = fromSelect || cmd === 'link' ? currentSelect || selected : replacement || selected
    focus?.focus({ preventScroll: true })
    if (cmd === 'link') focus?.scrollIntoView({ block: 'nearest' })
  }
  if (typeof document !== 'undefined') {
    document.addEventListener(
      'keydown',
      (event) => {
        const target = closest(event.target, '.gl-node,.gl-marker,.gl-date')
        if (
          !target ||
          event.isComposing ||
          event.altKey ||
          event.ctrlKey ||
          event.metaKey ||
          target.closest('[inert]')
        )
          return
        const root = target.closest('.gl')
        if (!root) return
        const nodes = target.matches('.gl-node')
        const group = nodes ? '.gl-node' : target.matches('.gl-date') ? '.gl-date' : '.gl-marker'
        const all = [...root.querySelectorAll<HTMLElement>(group)]
        const i = all.indexOf(target)
        const move: Record<string, number> = {
          ArrowLeft: i - 1,
          ArrowRight: i + 1,
          ArrowUp: i - (nodes ? 3 : 1),
          ArrowDown: i + (nodes ? 3 : 1),
          Home: 0,
          End: all.length - 1,
        }
        if (!Object.hasOwn(move, event.key)) return
        event.preventDefault()
        all[move[event.key]]?.click()
      },
      true
    )
    document.addEventListener('click', (event) => {
      const target = closest(event.target, '[data-gl]')
      const root = target?.closest('.gl')
      if (root && target?.dataset.gl && current && !root.closest('[inert]')) change(root, target.dataset.gl)
    })
    document.addEventListener('change', (event) => {
      const target = closest(event.target, '.gl select')
      if (!(target instanceof HTMLSelectElement) || !current || target.closest('[inert]')) return
      change(target.closest('.gl'), (target.matches('.gl-picker') ? 'node:' : 'zone:') + target.value, true)
    })
  }
  function card(s: State, tier: number) {
    tier = access(s, tier)
    const m = { s, tier, z: s.loc, d: dayOf(s) }
    const key = weakest(m)
    const news = deps.Disruption.report(s, tier).at(0)
    const text = news
      ? dayLabel(s, news.day) + ' · ' + news.title
      : place(s.loc) + ' · ' + fields[key][0] + gauge[low(values(m)[key])]
    const label = ['街口实况', '本区三日', '全城三日', '全城五日'][tier]
    return (
      '<button data-go="nav:grid:' +
      s.loc +
      ':info" class="gl-card">' +
      facility(key) +
      '<span><b>城市运行 · ' +
      label +
      '</b><small>' +
      text +
      '</small></span>' +
      deps.Icon('arrow') +
      '</button>'
    )
  }
  return Object.freeze({ view, card })
}
export type GridlineApi = ReturnType<typeof createGridline>
