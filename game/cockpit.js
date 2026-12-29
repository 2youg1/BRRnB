;(() => {
  'use strict'
  const ink = '#0c1428'
  const ice = '#bbd8ee'
  const sun = '#ffe89f'
  const red = '#ff7457'
  const many = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('')
  const rect = (x, y, w, h, c) =>
    '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + c + '"/>'
  const dot = (x, y, r, c) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + c + '"/>'
  const path = (d, c) => '<path d="' + d + '" fill="' + c + '"/>'
  const line = (d, c, w = 1) => '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="' + w + '"/>'
  const at = (x, y, body, scale = 1) =>
    '<g transform="translate(' + x + ' ' + y + ') scale(' + scale + ')">' + body + '</g>'
  const twice = (body) => body + '<g transform="translate(560 0) scale(-1 1)">' + body + '</g>'
  const layer = (type, body) => '<g class="dc-' + type + '">' + body + '</g>'
  const svg = (w, h, body) =>
    '<svg viewBox="0 0 ' + w + ' ' + h + '" aria-hidden="true" shape-rendering="crispEdges">' + body + '</svg>'
  function palette(q) {
    const dark = q.night
    const wet = q.w.storm || q.w.precip > 0
    return {
      high: dark ? '#0a153b' : wet ? '#3c607e' : '#609ccc',
      low: dark ? '#91557b' : wet ? '#c2d4e0' : '#ffe1ad',
      far: dark ? '#493d65' : wet ? '#8094ad' : '#819ec0',
      near: dark ? '#232648' : '#4d6888',
      deep: dark ? '#151b37' : '#344869',
      lit: dark ? '#ffd075' : '#dcecff',
      pane: dark ? '#494870' : '#8498b7',
      asphalt: dark ? '#101935' : wet ? '#324562' : '#364965',
      glare: dark ? '#7e709c' : '#97acc5',
      tree: dark ? '#0d253c' : '#284967',
    }
  }
  function sky(q, p, rand) {
    const gradient = (id, a, b) =>
      '<linearGradient id="dc-' +
      id +
      '" x2="0" y2="1"><stop stop-color="' +
      a +
      '"/><stop offset="1" stop-color="' +
      b +
      '"/></linearGradient>'
    return (
      '<defs>' +
      gradient('sky', p.high, p.low) +
      gradient('tarmac', p.glare, p.asphalt) +
      gradient('light', '#fff7cc05', '#ffeea648') +
      '<radialGradient id="dc-glow"><stop stop-color="#fff3b9"/><stop offset=".25" stop-color="#ffc36199"/><stop offset="1" stop-color="#ffb25b00"/></radialGradient></defs>' +
      rect(0, 0, 560, 132, 'url(#dc-sky)') +
      (q.night ? many(40, () => rect(rand(560), rand(70), 1, 1, '#e9f4ff')) : '') +
      (q.w.storm
        ? ''
        : dot(68, 52, 38, 'url(#dc-glow)') + dot(68, 52, q.night ? 9 : 15, q.night ? '#ecf5ff' : sun)) +
      many(16, () =>
        at(
          rand(580) - 35,
          14 + rand(70),
          path('M0 0h18v-4h13v-4h22v5h12v3h16v3H0Z', q.night ? '#b7b3df20' : '#f6f6ec50'),
          0.5 + rand(15) / 10
        )
      ) +
      path('M0 99L86 67L150 92L237 81L283 104L343 81L358 87L424 56L500 97L550 84L560 90V135H0Z', p.far) +
      path('M393 70L424 56L454 72L433 67L424 68L420 64L413 68L408 67Z', ice + '91')
    )
  }
  function blocks(q, p, rand) {
    const port = [0, 1, 5, 6, 13, 17, 18, 22].includes(q.zone)
    const slope = [8, 9, 12, 19, 20, 21].includes(q.zone)
    const low = port || slope || [2, 7, 14].includes(q.zone)
    let body = many(24, (i) => {
      const h = 12 + rand(low ? 25 : 49)
      return rect(i * 25, 119 - h, 24, h, p.near) + rect(i * 25 + 3, 115 - h, 6, 4, p.near)
    })
    for (let x = -14; x < 560;) {
      const w = 18 + rand(30),
        h = 15 + rand(low ? 25 : 64)
      const tone = rand(2) ? p.deep : p.near
      body +=
        rect(x, 122 - h, w, h, tone) +
        rect(x + 3, 119 - h, w / 2, 3, tone) +
        rect(x - 1, 120 - h, w + 2, 2, ice) +
        rect(x + w - 7, 122 - h, 7, h, '#0b1a384a')
      for (let y = 128 - h; y < 117; y += 9)
        for (let a = x + 3; a < x + w - 5; a += 7) {
          const lit = rand(6) < (q.night ? 2 : 1)
          body += rect(a, y, 4, 4, lit ? p.lit : p.pane)
          if (lit && q.night) body += dot(a + 2, y + 2, 5, '#ffbd6b33')
        }
      x += w + 4
    }
    if (port)
      body += at(
        64,
        119,
        line('M0 0V-69H4V0M-15 -58H76L0 -69L-15 -58M60 -58V-30', p.deep, 3) +
          rect(-12, -54, 18, 9, p.deep) +
          rect(-7, -52, 9, 4, p.lit) +
          rect(50, -32, 22, 8, red) +
          dot(1, -71, 2, red)
      )
    if (q.zone === 7 || q.zone === 19)
      body += at(
        473,
        115,
        path('M-10 0L-5 -52H5L10 0Z', ice) +
          rect(-8, -34, 16, 12, red) +
          rect(-8, -58, 16, 8, ink) +
          rect(-5, -56, 10, 5, sun) +
          dot(0, -54, 25, 'url(#dc-glow)')
      )
    if (slope)
      body += many(25, () =>
        at(
          rand(560),
          120,
          path('M-10 0L-6 -9H-10L-4 -18H-7L0 -36L7 -18H4L10 -9H6L10 0Z', p.tree) +
            path('M-6 -20L0 -36L6 -20L0 -25Z', ice),
          0.4 + rand(10) / 10
        )
      )
    if (/桥|江|湾/.test(q.road))
      body += twice(
        line('M36 117L105 55L175 122M94 121V64M116 121V68M133 121V84M151 121V100', p.deep, 2) +
          rect(100, 51, 10, 71, p.deep) +
          rect(102, 51, 2, 65, p.pane) +
          dot(105, 50, 2, red) +
          rect(0, 106, 208, 6, p.deep) +
          rect(0, 105, 210, 2, ice)
      )
    return body
  }
  const lamp = (n) =>
    rect(-2, -73, 4, 75, ink) +
    rect(0, -73, 1, 75, ice) +
    path('M-2 -73L11 -81H32V-78H12L2 -71Z', ink) +
    rect(21, -79, 14, 4, ink) +
    rect(23, -78, 11, 2, sun) +
    (n ? dot(29, -77, 25, 'url(#dc-glow)') : '')
  function road(q, p, rand) {
    const wet = q.w.storm || q.w.precip > 0 || q.night
    const split = q.kind === 'sign'
    const dash = many(5, (i) => {
      const a = [0.035, 0.1, 0.22, 0.41, 0.72][i]
      return layer('dash', at(280 - 67 * a, 112 + 130 * a, path('M0 0L6 0L-9 32H-16Z', '#fff3c1'), a + 0.06))
    })
    const fence =
      rect(0, 116, 560, 9, p.deep) +
      rect(0, 114, 560, 3, ice) +
      twice(path('M237 114L0 185V122Z', ice) + path('M233 115L0 165V157Z', p.deep))
    return (
      fence +
      rect(0, 124, 560, 136, p.near) +
      path('M262 112H298L593 257H-33Z', 'url(#dc-tarmac)') +
      many(64, () => rect(rand(560), 127 + rand(101), rand(23) + 3, 1, rand(2) ? '#dbe9ff19' : '#0a19302e')) +
      twice(
        (split
          ? path('M0 120H242L226 139H0Z', p.glare) + rect(0, 139, 221, 4, ice)
          : path('M0 160L254 113L0 199Z', ice) +
            path('M0 164L248 114L0 183Z', p.deep) +
            line('M0 166L251 114', p.glare, 3) +
            line('M0 181L253 114', red, 2)) +
          many(6, (i) => {
            const a = [0.055, 0.11, 0.19, 0.32, 0.54, 0.86][i]
            const x = 280 - 299 * a - 11
            const y = 113 + 129 * a
            return (
              layer('pole', at(x, y, lamp(q.night) + rect(-2, -4, 7, 4, '#ffba4a'), a + 0.09)) +
              (wet
                ? at(x + 23 * a, y, path('M-4 0H6L-9 36H-15Z', '#ffba4566') + path('M2 0H4L-12 30H-14Z', sun), a)
                : '')
            )
          }) +
          path('M0 253L260 112H262L16 253Z', sun) +
          dash +
          path('M66 257L214 157L275 156L269 257Z', 'url(#dc-light)') +
          (wet ? many(9, () => at(99 + rand(153), 135 + rand(94), path('M0 0h4l-22 14h-4Z', '#ffeed322'))) : '')
      ) +
      (q.night && !q.c.beam ? rect(0, 95, 560, 115, '#060e252e') : '') +
      (q.c.beam ? path('M15 253L201 96H359L545 253Z', '#fffec330') : '')
    )
  }
  function van(color, front = false) {
    const light = front ? sun : '#ff604a'
    return (
      rect(-17, -9, 7, 13, ink) +
      rect(10, -9, 7, 13, ink) +
      rect(-18, -20, 36, 19, ink) +
      rect(-15, -27, 30, 25, ink) +
      rect(-14, -26, 28, 24, color) +
      rect(-12, -24, 24, 11, '#1e3554') +
      path('M-11 -23H2L-7 -14H-11Z', '#688ab2') +
      rect(-17, -17, 34, 13, color) +
      rect(-17, -17, 34, 3, '#ffffff40') +
      rect(-15, -10, 7, 4, light) +
      rect(8, -10, 7, 4, light) +
      rect(-5, -7, 10, 4, '#f7e9c4') +
      rect(-17, -3, 34, 2, '#8697ae') +
      dot(-12, -8, 9, light + '45') +
      dot(12, -8, 9, light + '45')
    )
  }
  function pedestrian(color, scarf) {
    return (
      path('M-4 -14H5L9 1H5L0 -8L-5 0H-10Z', ink) +
      path('M-6 -29H5L9 -12H-8Z', color) +
      rect(-6, -38, 11, 10, '#e6b582') +
      rect(-7, -42, 12, 7, ink) +
      rect(-8, -37, 14, 3, ink) +
      rect(-7, -31, 14, 5, scarf) +
      rect(-14, -29, 8, 4, scarf) +
      rect(6, -20, 10, 13, sun) +
      rect(-5, -22, 5, 2, '#fff6b490')
    )
  }
  function hazards(q) {
    const cone =
      path('M-8 0L-2 -23H2L8 0Z', '#ff753d') +
      rect(-4, -13, 8, 4, '#fff9df') +
      rect(-6, -6, 12, 3, '#fff9df') +
      rect(-10, -2, 20, 4, ink)
    if (q.kind === 'cross')
      return (
        many(11, (i) =>
          at(
            280 + 31 * (i - 5),
            159,
            path('M-9 0H9L' + (16 + 7 * (i - 5)) + ' 21H' + (-10 + 7 * (i - 5)) + 'Z', ice)
          )
        ) +
        at(
          q.c.brake ? 453 : 268,
          168,
          layer(
            q.c.brake ? 'away' : 'walking',
            pedestrian('#e96b49', sun) + at(-28, -2, pedestrian('#32717c', '#ff8f52'), 0.86)
          )
        ) +
        at(
          391,
          147,
          rect(-2, -76, 4, 76, ink) +
            rect(-8, -76, 16, 31, ink) +
            dot(0, -69, 5, q.c.brake ? '#673e42' : red) +
            dot(0, -54, 5, q.c.brake ? '#63ffb2' : '#2b5365')
        )
      )
    const cones = many(5, (i) => at(196 + i * 21, 181 - i * 8, cone, 1.15 - 0.14 * i))
    const block = !q.blocked
      ? ''
      : q.blocked === 'left'
        ? cones
        : '<g transform="translate(560 0) scale(-1 1)">' + cones + '</g>'
    if (q.kind === 'hole')
      return q.unlit
        ? ''
        : block +
            at(
              280,
              170,
              path('M-42 0L-36 -7L-15 -8L-5 -14L21 -12L32 -7L45 -4L41 3L10 9L-12 6L-26 10Z', ink) +
                path('M-24 2L-12 -4L3 -6L28 -2L17 2Z', '#537493') +
                line('M-37 1L-58 4L-61 9M9 8L31 14L28 17L53 23', ink, 2)
            )
    if (q.kind === 'merge')
      return (
        block +
        at(
          280,
          145,
          rect(-18, -14, 36, 11, ink) +
            rect(-16, -3, 3, 8, ink) +
            rect(13, -3, 3, 8, ink) +
            many(4, (i) => at(i * 9 - 17, -13, path('M0 0H5L1 8H-3Z', sun))) +
            dot(-16, -18, 4, red) +
            dot(16, -18, 4, red)
        )
      )
    return (
      twice(at(206, 168, line('M-12 22L10 0H-16L-2 -7M-16 0L-9 8', ice, 5))) +
      path('M273 190L276 170H267L280 157L293 170H284L287 190Z', ice)
    )
  }
  function glass(q, rand) {
    const veil =
      (q.fog || q.spray ? rect(0, 0, 560, 240, q.fog ? '#deecf4a8' : '#7593b588') : '') +
      (q.fog ? many(40, () => dot(rand(560), rand(258), 14 + rand(40), '#e5f3ff2b')) : '') +
      (q.spray || q.w.precip > 0 || q.w.storm
        ? layer(
            q.w.storm ? 'rain' : 'snow',
            many(q.spray ? 170 : 46, () =>
              at(
                rand(640),
                rand(410) - 155,
                q.w.storm ? line('M0 0L-5 14', '#cbeeff99', 2) : dot(0, 0, rand(2) + 1, '#fffaffbb')
              )
            )
          )
        : '') +
      (q.spray
        ? many(82, () => at(rand(560), rand(236), dot(0, 0, 3, '#153b696e') + rect(-1, 0, 2, 2, ice)))
        : '')
    return (
      veil +
      twice(
        path('M0 0H25L41 148L78 230H0Z', ink) +
          path('M6 2H15L29 170H10Z', '#24364e') +
          path('M0 0H282V6L110 9L22 16Z', ink)
      ) +
      path('M0 222L124 210L280 204L440 210L560 222V255H0Z', ink) +
      path('M0 227L124 214L280 209L440 215L560 227V255H0Z', '#263954') +
      at(200, 216, layer('wiper', line('M0 0L70 -21H151', ink, 4) + rect(41, -24, 122, 4, ink))) +
      at(332, 216, layer('wiper', line('M0 0L59 -15H131', ink, 3) + rect(26, -19, 120, 4, ink))) +
      many(28, (i) => rect(167 + i * 8, 218 + Math.abs(14 - i) / 3, 5, 4, ink))
    )
  }
  function windshield(s, q, motion) {
    const rand = WorldSeed.stream(s.seed, 'journey.glass', q.started, q.zone, q.c.step, Number(q.c.missed))
    const p = palette(q)
    const landscape =
      sky(q, p, rand) +
      blocks(q, p, rand) +
      road(q, p, rand) +
      at(270, 124, van('#c2c3c3'), 0.35) +
      at(316, 134, van('#eb8558'), 0.52) +
      layer('hazards', hazards(q))
    const post = motion?.moved ? layer('recent', hazards(motion.prior)) : ''
    const passing = motion?.passed
      ? at(
          motion.prior.c.mirror === 'left' ? 200 : 360,
          145,
          layer('overtake', van(vehicle(motion.prior.passing)))
        )
      : ''
    const stopper =
      motion?.key === 'brake' && motion.prior.kind === 'cross'
        ? at(
            268,
            168,
            layer('crossing', pedestrian('#e96b49', sun) + at(-28, -2, pedestrian('#32717c', '#ff8f52'), 0.86))
          )
        : ''
    return svg(560, 231, layer('approach', landscape) + post + passing + stopper + glass(q, rand))
  }
  const vehicle = (type) => (type === '黄顶出租' ? '#ffc244' : type === '送餐车' ? '#7fdbc9' : '#cedce4')
  function mirror(q, side, motion) {
    const active = q.c.mirror === side
    const left = side === 'left'
    const name = left ? '左镜' : '右镜'
    const key = left ? 'Q' : 'E'
    const color = vehicle(q.passing)
    const p = palette(q)
    const street =
      rect(0, 0, 105, 52, p.high) +
      rect(0, 14, 105, 15, p.near) +
      rect(0, 21, 105, 31, p.asphalt) +
      many(8, (i) => rect(1 + i * 14, 9 + (i % 3) * 3, 10, 9, p.deep) + rect(i * 14 + 5, 14, 2, 3, p.lit)) +
      path('M50 21H52L14 52H9Z M66 21H67L92 52H87Z', ice) +
      (active && q.passing
        ? at(66, 34, layer('near', van(color, true)), 1.04)
        : active
          ? ''
          : at(56, 26, layer('following', van('#729eb6', true)), 0.48)) +
      (active && motion?.passed ? at(66, 34, layer('exit', van(vehicle(motion.prior.passing), true))) : '') +
      path('M0 0H22L9 44L11 52H0Z', ink) +
      path('M0 9H16L8 42H0Z', '#657b98') +
      path('M79 0H90L52 52H41Z', '#deecff22')
    return button(
      left ? 'lmirror' : 'rmirror',
      svg(105, 52, left ? street : '<g transform="translate(105 0) scale(-1 1)">' + street + '</g>') +
        '<span>' +
        name +
        ' <kbd>' +
        key +
        '</kbd></span>',
      'mirror ' +
        (left ? 'dc-port' : 'dc-starboard') +
        (active ? ' dc-seen' : '') +
        (active && motion?.key === (left ? 'lmirror' : 'rmirror') ? ' dc-glance' : ''),
      false,
      '查看' + name
    )
  }
  function board(q) {
    if (q.obscured) return ''
    if (q.kind === 'sign')
      return (
        '<div class="dc-signs">' +
        q.signs
          .map((name, i) => '<span><b>' + ['←', '↑', '→'][i] + '</b> ' + htmlText(name) + '</span>')
          .join('') +
        '</div>'
      )
    const words = q.kind === 'merge' ? '车道收窄' : q.kind === 'cross' ? '人行横道' : '路面破损'
    return '<div class="dc-signs dc-caution"><span>' + words + '</span></div>'
  }
  const button = (key, body, cls = '', disabled = false, label = '') =>
    '<button type="button" data-go="drive:' +
    key +
    '" class="dc-' +
    cls +
    '"' +
    (disabled ? ' disabled' : '') +
    (label ? ' aria-label="' + label + '" title="' + label + '"' : '') +
    '>' +
    body +
    '</button>'
  function message(q) {
    if (q.fog) return '前窗内侧起雾，路牌糊成一片。'
    if (q.spray) return '玻璃外侧全是雨点和雪粒。'
    if (q.unlit) return '近光照不到坑沿。远处没有来车。'
    const mark = q.blocked ? (q.blocked === 'left' ? '左' : '右') + '侧摆着锥桶' : '两边都能借道'
    const mirror = q.c.mirror ? q.side + '镜里' + (q.passing ? q.passing + '正贴着车身超车。' : '空了。') : ''
    if (q.caution)
      return (
        (q.kind === 'cross' ? '斑马线上还有行人。' : q.gust ? '桥上横风，风袋拉直了。' : '路面结冰，限速慢行。') +
        mirror
      )
    if (q.kind === 'sign')
      return (
        (q.c.missed ? '回线出口' : '前方路口') +
        ' · 往' +
        q.goal +
        (q.wide ? '。' + (mirror || '货厢挡眼，转弯前看侧镜。') : '')
      )
    if (q.kind === 'cross') return '斑马线上没人了，只有直行道。'
    return (q.kind === 'hole' ? '中间有坑，' : '前面并道，') + mark + '。' + mirror
  }
  function wheel() {
    const rim =
      '<g shape-rendering="geometricPrecision">' +
      dot(80, 80, 79, ink) +
      dot(80, 80, 75, '#6c7b8a') +
      dot(80, 81, 71, '#1a2b40') +
      dot(80, 80, 59, ink) +
      path('M24 68H136V93L95 98L89 147H71L65 98L24 93Z', '#3a4b61') +
      dot(80, 80, 29, '#50657b') +
      dot(80, 80, 26, '#223047') +
      many(24, (i) => '<g transform="rotate(' + i * 15 + ',80,80)">' + rect(79, 10, 2, 6, '#758ca1') + '</g>') +
      rect(76, 6, 8, 13, sun) +
      path('M63 82L80 70L97 82L80 91Z', '#abcdde') +
      path('M71 82L80 76L89 82L80 85Z', ink) +
      '</g>'
    return (
      '<div class="dc-wheel" role="group" aria-label="拖动方向盘或按方向键">' +
      svg(160, 160, rim) +
      button('left', '←', 'turn dc-left', false, '向左打轮') +
      button('ahead', '↑', 'turn dc-ahead', false, '直行') +
      button('right', '→', 'turn dc-right', false, '向右打轮') +
      '</div>'
    )
  }
  function view(s, q, motion) {
    const c = q.c
    const stuck = s.bench ? Exposure.warning(s) : Frost.impaired(s)
    const toggle = (id, key, label, disabled, lit = false) =>
      button(id, '<kbd>' + key + '</kbd>' + label, 'key' + (lit ? ' dc-lit' : ''), disabled)
    const vent = (id, name, cost, key) => {
      const on = c[id] > s.t
      return button(
        id,
        '<span><kbd>' +
          key +
          '</kbd>' +
          name +
          '</span><small>' +
          (on ? '送风中' : cost.available ? cost.text : '余量不足') +
          '</small>',
        'air' + (on ? ' dc-lit' : ''),
        on || !cost.available
      )
    }
    const meta = htmlText(q.road) + '　' + q.w.sky + ' ' + Math.round(q.w.temp) + '°'
    const moving = motion?.moved
      ? ' dc-moving dc-' + motion.key + (motion.prior.kind === 'sign' ? ' dc-bend' : '')
      : ''
    const flick =
      motion?.key === 'blade'
        ? ' dc-swept'
        : motion?.key === 'brake'
          ? ' dc-braking'
          : motion?.key === 'cloth'
            ? ' dc-wiped'
            : ''
    const strain = q.tipsy ? ' dc-tipsy' : ''
    const notice = message(q)
    return (
      '<div class="dc-cab' +
      moving +
      flick +
      strain +
      '">' +
      '<div class="dc-screen"><div class="dc-pane" role="img" aria-label="' +
      htmlText(notice + q.signs.map((v, i) => ['，向左', '，直行', '，向右'][i] + v).join('')) +
      '">' +
      windshield(s, q, motion) +
      board(q) +
      '</div>' +
      (stuck ? '' : mirror(q, 'left', motion) + mirror(q, 'right', motion)) +
      '</div><div class="dc-meter"><span>' +
      meta +
      '</span><span>余 ' +
      q.available +
      '</span></div>' +
      (stuck
        ? ''
        : '<div class="dc-look" aria-live="polite">' +
          htmlText(notice) +
          '</div>' +
          '<div class="dc-console"><div class="dc-stalk">' +
          toggle('blade', 'W', c.blade ? '间歇' : '雨刷', c.blade, c.blade) +
          toggle('cloth', 'C', '擦窗', !q.fog) +
          '</div>' +
          wheel() +
          '<div class="dc-stalk">' +
          toggle('beam', 'F', '闪灯', !q.unlit || q.fog || q.spray, c.beam) +
          toggle('brake', '↓', c.brake ? '已慢' : '刹车', c.brake, c.brake) +
          '</div></div>' +
          '<div class="dc-wind">' +
          vent('demist', '前窗除雾', q.fan, 'D') +
          vent('warm', '脚边暖风', q.warm, 'H') +
          '</div>' +
          (q.report ? '<div class="dc-log" role="status">' + q.report + '</div>' : '')) +
      '</div>'
    )
  }
  const keys = {
    arrowleft: 'left',
    arrowup: 'ahead',
    arrowright: 'right',
    arrowdown: 'brake',
    q: 'lmirror',
    e: 'rmirror',
    w: 'blade',
    c: 'cloth',
    f: 'beam',
    d: 'demist',
    h: 'warm',
  }
  const press = (root, id) => root.querySelector('button[data-go="drive:' + id + '"]:enabled')
  const present = (root) => root?.offsetWidth && !root.closest('[inert]')
  const doc = globalThis.document
  doc?.addEventListener('keydown', (e) => {
    if (
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey ||
      e.metaKey ||
      e.defaultPrevented ||
      e.isComposing ||
      e.target.matches?.('input,textarea,select')
    )
      return
    const root = doc.querySelector('.dc-cab')
    const id = keys[e.key.toLowerCase()]
    if (!id || !present(root)) return
    e.preventDefault()
    if (!e.repeat) press(root, id)?.click()
  })
  doc?.addEventListener('pointerdown', (e) => {
    const wheel = e.target.closest?.('.dc-wheel')
    const hit = wheel || e.target.closest?.('.dc-pane')
    if (!hit || e.button !== 0 || !e.isPrimary || !present(hit)) return
    const root = hit.closest('.dc-cab')
    const capture = e.target.closest('button') || hit
    capture.setPointerCapture(e.pointerId)
    const opts = new AbortController()
    const drag = (ev) => {
      if (ev.pointerId !== e.pointerId) return
      const dx = ev.clientX - e.clientX,
        dy = ev.clientY - e.clientY
      const swiped = Math.abs(dx) > Math.max(23, hit.clientWidth * 0.145)
      const direction = swiped ? (dx < 0 ? 'left' : 'right') : dy < -25 ? 'ahead' : dy > 25 ? 'brake' : ''
      const key = wheel ? direction : swiped ? (press(root, 'cloth') ? 'cloth' : 'blade') : ''
      if (wheel) wheel.style.setProperty('--dc-rotate', Math.max(-90, Math.min(90, dx * 1.15)) + 'deg')
      for (const btn of root.querySelectorAll('.dc-choice')) btn.classList.remove('dc-choice')
      const choice = key && press(root, key)
      if (ev.type === 'pointermove') {
        if (choice) choice.classList.add('dc-choice')
        return
      }
      opts.abort()
      if (wheel) wheel.style.removeProperty('--dc-rotate')
      if (ev.type !== 'pointerup' || !present(hit) || !choice) return
      ev.preventDefault()
      choice.click()
    }
    for (const event of ['pointermove', 'pointerup', 'pointercancel', 'lostpointercapture'])
      capture.addEventListener(event, drag, { signal: opts.signal })
  })
  globalThis.Cockpit = Object.freeze({ view })
})()
