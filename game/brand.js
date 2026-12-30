;(() => {
  'use strict'
  const palette = {
    jobs: [
      'oklch(82.88% 0.158 77.6)',
      'oklch(70.15% 0.1991 43.3)',
      'oklch(58.76% 0.1976 35.5)',
      'oklch(87.24% 0.1208 79.8)',
      'oklch(76.24% 0.1514 45.9)',
      'oklch(84.28% 0.088 11.2)',
    ],
    shop: [
      'oklch(84.21% 0.2144 132.9)',
      'oklch(71.76% 0.1673 157.5)',
      'oklch(50.88% 0.1023 168.6)',
      'oklch(93.59% 0.1739 127.2)',
      'oklch(84.97% 0.1494 164.4)',
      'oklch(83.58% 0.1025 229.8)',
    ],
    body: [
      'oklch(75.59% 0.1462 22.1)',
      'oklch(64.27% 0.2395 14.7)',
      'oklch(50.51% 0.1922 358.1)',
      'oklch(90.93% 0.1028 86.6)',
      'oklch(76.92% 0.1475 1.2)',
      'oklch(75.7% 0.1571 305.4)',
    ],
    info: [
      'oklch(81.43% 0.1326 221.7)',
      'oklch(61.97% 0.2082 255.8)',
      'oklch(46.79% 0.2249 270.4)',
      'oklch(92.15% 0.0874 202)',
      'oklch(78.6% 0.1208 240.5)',
      'oklch(76.43% 0.1249 284.1)',
    ],
    fun: [
      'oklch(70.92% 0.1851 16.5)',
      'oklch(58.49% 0.2217 11.9)',
      'oklch(38.99% 0.1555 340.2)',
      'oklch(84.47% 0.0861 33.1)',
      'oklch(72.94% 0.1783 3.3)',
      'oklch(88.94% 0.1031 326.4)',
    ],
    bank: [
      'oklch(84.59% 0.1527 85.7)',
      'oklch(66.9% 0.1303 73.9)',
      'oklch(39.61% 0.0928 49.8)',
      'oklch(93.86% 0.0876 92.7)',
      'oklch(82.85% 0.1244 64.2)',
      'oklch(78.25% 0.1145 22)',
    ],
  }
  let serial = 0
  const path = (d, c, attr = '') => '<path fill="' + c + '" d="' + d + '" ' + attr + '/>'
  const star = (x, y, r) =>
    '<path transform="translate(' +
    x +
    ' ' +
    y +
    ') scale(' +
    r +
    ')" fill="#fffbec" d="M0-5Q.3-.3 4 0 .3.3 0 5-.3.3-4 0-.3-.3 0-5Z"/>'
  const line = (d, c, w) =>
    '<path d="' +
    d +
    '" stroke="' +
    c +
    '" fill="none" stroke-width="' +
    w +
    '" stroke-linecap="round" stroke-linejoin="round"/>'
  const grad = (id, stops, attr = 'x1="0" y1="0" x2=".5" y2="1"') =>
    '<linearGradient ' +
    attr +
    ' id="' +
    id +
    '">' +
    stops.map((c, i) => '<stop offset="' + i / (stops.length - 1) + '" stop-color="' + c + '"/>').join('') +
    '</linearGradient>'
  const pixel = {
    jobs: '<path d="M4 8h1V6h9v2h3v2h2v2h1v5H4v-2H3v-2h2v-2H4Z" fill="#ff9951"/><path d="M5 6h9v1H5zM2 9h6v1H2zM1 12h5v1H1zM14 9h2v1h1v1h1v2h-4zM10 8h2v2h-1v1h2v1h-1v1h-1v1H9v-2H8v-1h1V9h1Z" fill="#fff5cd"/><path d="M4 15h16v2H4Z" fill="#db5325"/><path d="M5 16h1v-1h3v1h1v3H9v1H6v-1H5zm9 0h1v-1h3v1h1v3h-1v1h-3v-1h-1Z" fill="#0c192c"/><path d="M7 17h1v1H7zm9 0h1v1h-1zM19 14h1v1h-1z" fill="white"/>',
    shop: '<path d="M9 9V5h1V4h4v1h1v4h-2V6h-2v3Z" fill="#edf9d7"/><path d="M6 8h12v2h1v5h1v3h-1v1H5v-1H4v-3h1v-5h1Z" fill="#41c583"/><path d="M6 8h12v2H6zm0 2h1v5H6Z" fill="#c3f78b"/><path d="M19 15h1v3h-1v1H5v-1h13v-3zM8 11h2v2H8zm6 0h2v2h-2zm-5 3h1v1h4v-1h1v2h-1v1h-4v-1H9Z" fill="#133747"/>',
    body: '<path d="M4 8h1V6h2V5h3v1h1v1h2V6h1V5h3v1h2v2h1v5h-1v1h-1v1h-1v1h-1v1h-2v2h-1v1h-2v-1h-1v-2H8v-1H7v-1H6v-1H5v-1H4Z" fill="#f94a63"/><path d="M12 19v-2h2v-1h2v-2h2v-2h2v1h-1v1h-1v1h-1v1h-1v1h-2v2Z" fill="#9d2252"/><path fill="#ffabb0" d="M6 8h1V7h2v1H8v1H7v1H6Z"/><path d="M3 12h6v-2h1V9h1v2h1v2h1v-2h2v1h6v1h-7v2h-2v-1h-1v-2h-1v1H3Z" fill="white"/>',
    info: '<path d="M12 6h2V5h3v1h2v2h1v3h-1v1h-6v-2h-1Z" fill="#ffc652"/><path d="M15 3h1v2h-1zm5 3h2v1h-2zm-9-2h2v1h-2z" fill="#fff1a7"/><path d="M4 13h1v-1h2V9h1V8h5v1h1v2h2v1h2v1h2v4h-2v1H5v-1H4Z" fill="#70caff"/><path d="M4 13h1v-1h2V9h1V8h5v1h1v2h2v1h1v2h-1v2H4Z" fill="#ecfbff"/><path d="M7 19h4v1H7zm6 0h2v1h-2z" fill="#91d4ff"/>',
    fun: '<path fill="#a4df78" d="M12 7V5h1V4h4v2h-1v1h-2v1h-2Z"/><path d="M4 11h1V9h2V8h4v1h2V8h4v1h2v2h1v4h-1v2h-1v2h-2v1h-3v-1h-2v1H8v-1H6v-2H5v-2H4Z" fill="#ff4261"/><path d="M16 18h1v-2h1v-4h2v3h-1v2h-1v2h-2v1h-3v-1h3Z" fill="#ac194d"/><path d="M7 11v-1h2v1H8v1H7zm4 0h1v1h2v1h1v1h-1v1h-2v1h-1Z" fill="#fff8dc"/>',
    bank: '<path d="M4 9h2V8h2V7h2V6h1V5h2v1h1v1h2v1h2v1h2v2H4Zm2 3h2v5H6zm5 0h2v5h-2zm5 0h2v5h-2zM4 18h16v2H4Z" fill="#f7b357"/><path d="M4 9h16v1H4zm2 3h1v5H6zm5 0h1v5h-1zm5 0h1v5h-1zM4 18h16v1H4Z" fill="#ffefb3"/><path fill="#673d2a" d="M11 7h2v2h-2z"/>',
  }
  function retro(k) {
    return (
      '<svg width="100%" height="100%" shape-rendering="crispEdges" viewBox="0 0 24 24">' +
      path('M3 0h18v1h2v2h1v18h-1v2h-2v1H3v-1H1v-2H0V3h1V1h2Z', '#060b17') +
      path('M3 1h18v1h1v1h1v17h-1v1h-1v1H3v-1H2v-1H1V3h1V2h1Z', '#394964') +
      path('M3 1h18v1H3zM2 2h1v1H2zM1 3h1v13H1Z', '#8193ab') +
      path('M3 3h18v17H3Z', '#19253a') +
      path('M4 4h16v8h-2v1h-7v1H4Z', '#233350') +
      path('M4 4h2v1H4zM3 20h18v1H3Z', '#55667c') +
      pixel[k] +
      '</svg>'
    )
  }
  function mark(k, { ink, side, lit, cut, light, rank }) {
    const shine = rank === 3
    const plus = rank === 1
    if (k === 'jobs') {
      const wheel = (x) =>
        '<circle cx="' +
        x +
        '" cy="46" r="5.1" fill="' +
        side +
        '"/><circle cx="' +
        x +
        '" cy="46" r="2.45" fill="' +
        cut +
        '"/>'
      return (
        '<g class="br-motion">' +
        path('M15 19q1-5 6-5h21q4 0 3.1 4l-4.5 22H11l1-6h9l1-3H8l1-5h19l1-3H14Z', ink) +
        path('M32 14h10q4 0 3.1 4L40.6 40H18Z', lit, 'opacity=".5"') +
        path('M44 22h6q2 0 3.5 2L59 34l-1 7q0 3-3 3H12q-3 0-2.1-3l.4-2h29Z', side) +
        path('M47 26h3l4 8h-9Z', cut) +
        path('M34 17 23 28h6l-3 9 12-12h-6Z', cut) +
        wheel(21) +
        wheel(49) +
        '</g>' +
        line('M8 19h2M4 28h1M6 36h2', light, 2.5)
      )
    }
    if (k === 'shop') {
      return (
        '<g class="br-motion">' +
        line('M21 27v-5a11 11 0 1 1 22 0v5', side, 4.4) +
        path('M12 25q.3-3 4-3h32q4 0 4 3l2 22q.4 6-6 6H16q-6 0-6-6Z', ink) +
        path('m47 22 3 27-3 4h2q6 0 5-6l-2-22q0-3-4-3Z', side) +
        path('M13 25q.2-3 3-3h32l.3 3-35 11Z', lit, 'opacity=".52"') +
        line('M23 38q9 13 18 0M22 32v1m20-1v1', cut, 3.6) +
        '</g>' +
        path('M31 22C21 23 16 17 16 10q13 0 15 12Z', plus ? light : shine ? '#cef9ab' : '#97dc22') +
        path('M31 22q0-13 14-14 0 14-14 14Z', plus ? '#e4ffc1' : shine ? '#8effc1' : '#06a852')
      )
    }
    if (k === 'body') {
      return (
        '<g class="br-motion">' +
        path('M32 55C26 51 9 38 9 25 9 11 23 6 32 17 41 6 55 11 55 25 55 38 38 51 32 55Z', ink) +
        path('M32 55Q10 40 9 26C11 36 37 38 52 16 63 31 42 48 32 55Z', side) +
        path('M14 19q8-12 18 0-12-3-19 8-1-4 1-8Z', lit, 'opacity=".65"') +
        '</g>' +
        '<g class="br-ecg">' +
        line('M12 31h10l5-9 7 19 5-13 3 3h10', cut, 3.3) +
        '</g>'
      )
    }
    if (k === 'info') {
      return (
        '<g class="br-motion"><circle cx="42" cy="22" r="12" fill="' +
        (plus ? '#ffdf57' : shine ? '#ffcf68' : '#ffb20e') +
        '"/>' +
        star(20, 15, 0.94) +
        star(52, 38, 0.55) +
        '</g>' +
        path('M16 46C4 45 4 29 15 28 18 13 38 13 41 28 55 23 62 46 48 46Z', side) +
        path('M14 46C4 45 4 29 15 28 18 13 38 13 41 28 26 24 23 41 14 46Z', ink) +
        path('M16 43q16 0 22-10c4-7 15-3 15 5q-10-4-16 5-6 10-19 8Z', lit) +
        line('M38 51h8', ink, 3.4)
      )
    }
    if (k === 'fun') {
      return (
        '<g class="br-motion">' +
        path('M32 19C11 9 3 29 15 48q5 8 13 5 4-2 8 0 8 3 13-5C61 29 53 9 32 19Z', ink) +
        path('M15 48q5 8 13 5 4-2 8 0 8 3 13-5c8-13 7-23 1-28q2 25-35 28Z', side) +
        path('M15 31q0-10 11-9-8 3-11 9Z', lit, 'opacity=".78"') +
        path('M29 26q-2-1-2 2v14q0 3 2 2l12-7q3-2 0-4Z', cut) +
        '</g>' +
        path('M31 16Q31 6 45 6q-1 11-14 10Z', plus ? '#e8ffab' : shine ? '#bcffd7' : '#63bc4a')
      )
    }
    return (
      path('M11 21 32 9l21 12v7L32 17 11 28Z', ink) +
      path('M32 9 53 21v7L32 17Z', side) +
      '<g class="br-motion">' +
      path('M16 28 25 23h22v6L28 41h20l-8 6H17v-6l19-12H16Z', ink) +
      path('M16 28 25 23h22L36 29H16Z', lit, 'opacity=".7"') +
      path('m28 41 19-12v-6L17 41Z', side) +
      '</g>' +
      path('M12 50h40v5H12Z', side)
    )
  }
  function icon(k, tier = 0) {
    const [a, b, c, d, e, f] = palette[k]
    const base =
      '<i class="hs-icon br br-' +
      k +
      ' br-tier' +
      tier +
      '" data-brand="' +
      k +
      '" data-rank="' +
      tier +
      '" aria-hidden="true" style="--br-a:' +
      a +
      ';--br-b:' +
      b +
      ';--br-c:' +
      c +
      ';--br-d:' +
      d +
      ';--br-e:' +
      e +
      ';--br-f:' +
      f +
      '">'
    if (!tier) return base + retro(k) + '</i>'
    const id = 'br' + ++serial
    const ink = tier === 1 ? ['#ffffff', '#fffcf6'] : tier === 2 ? [a, b, c] : ['#ffffff', d, e, f]
    const side = tier === 1 ? ['#ffffff', '#f1f1ff'] : tier === 2 ? [b, c] : [e, f, '#bfdbff']
    const lit = tier === 2 ? a : '#fff'
    const cut = tier === 1 ? b : tier === 2 ? '#ffffff' : '#181928'
    const light = tier === 1 ? '#fff' : tier === 2 ? b : d
    return (
      base +
      '<svg viewBox="0 0 64 64" class="br-seal"><defs>' +
      grad(id, ink) +
      grad(id + 'b', side, 'x1=".1" y1="1" x2=".92" y2=".18"') +
      '</defs><g class="br-stamp">' +
      mark(k, { ink: 'url(#' + id + ')', side: 'url(#' + id + 'b)', lit, cut, light, rank: tier }) +
      '</g></svg>' +
      (tier === 3
        ? '<svg class="br-glint" viewBox="0 0 24 24">' + star(13, 12, 1.8) + star(5, 18, 0.74) + '</svg>'
        : '') +
      '</i>'
    )
  }
  const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('')
  const image = (name, body) =>
    '<svg aria-hidden="true" viewBox="0 0 340 188" preserveAspectRatio="xMaxYMid slice" class="br-film br-' +
    name +
    '">' +
    body +
    '</svg>'
  function postcard(clip, movie) {
    const city = repeat(14, (i) => {
      const x = 120 + i * 17,
        h = 8 + ((i * 7 + clip.id) % 19) * 2,
        y = 139 - h
      return (
        path('M' + x + ' ' + y + 'h' + (12 + (i % 8)) + 'v' + h + 'h-22Z', '#292e50') +
        repeat(3, (j) =>
          path(
            'M' + (x + 3 + j * 4) + ' ' + (y + 4 + ((j * 5) % 7)) + 'h2v2h-2Z',
            (i + j) % 3 ? '#ffcf8c' : '#7184b2'
          )
        )
      )
    })
    const lights = repeat(20, (i) =>
      path(
        'M' + (150 + ((i * 13) % 185)) + ' ' + (142 + ((i * 16) % 42)) + 'h' + (3 + (i % 8)) + 'v1h-5Z',
        i % 2 ? '#ffc57e6d' : '#bbdae34c'
      )
    )
    if (!movie)
      return image(
        'letter',
        '<circle cx="272" cy="63" r="36" fill="#ffddaa25"/><circle cx="272" cy="63" r="29" fill="#ffe5be"/>' +
          '<g class="br-drift">' +
          path('M196 57h58l9 2h26l-16 3h-72Zm83 22h42l9-3h14v6h-59Z', '#fff2d5ad') +
          '</g>' +
          path('M138 120q34-43 73-27l18-5 35 11 38-24 49 3v79H121Z', '#a47593') +
          path('M137 98l53 10 17-8 14 4 17 12 15-2 73-26 18 2v80H110Z', '#59557e') +
          city +
          path('M90 139h250v50H90Z', '#232549') +
          lights +
          '<g class="br-mail">' +
          path('M223 57 302 25 262 80l-10-13-11 5 1-11Z', '#fffdf1') +
          path('M241 72l1-11 60-36-51 42Z', '#ccb9bf') +
          path('M241 72l10-5-4-4Z', '#705579') +
          line('M164 78q20-19 37-9t18-5', '#fff2ca94', 1.2) +
          '</g>' +
          path('M132 185h26v-7h70v-6h64v-9h48v25H130Z', '#161d36') +
          line('M195 187v-24l145-15m-107 11v18m39-22v19m38-24v17', '#171831', 3.5)
      )
    const carton = clip.title === '箱底'
    const foreground = carton
      ? path('M228 112l32-24 49 14 1 41-34 17-48-19Z', '#ad482a') +
        path('M228 112l32-24 49 14-33 19Z', '#623436') +
        path('M276 121l33-19 1 41-34 17Z', '#783322') +
        path('m228 112 47 9-9 14-55-8Zm48 9 33-19 13 11-32 21Z', '#ffc078') +
        line('m243 142 20 6', '#ffbd67', 3) +
        '<g class="br-cup">' +
        line('M241 149q11 2 7 7l-4 3', '#e4edef', 3.2) +
        path('M223 154l15-9 11 16-17 9q-7-4-9-16Z', '#b3e8f1') +
        line('M241 145l10 15', '#fb5e46', 4) +
        path('M223 154l15-9 4 6-17 8Z', '#fffaec') +
        '</g>'
      : line('M234 83 343 51M234 88l90-29', '#301f32', 1.1) +
        path('M200 154h142v33H200Z', '#321c32') +
        path('M225 131h67v23h-68Zm6-21h41v8h13v13h-56Z', '#b33d2f') +
        path('M232 116h19v12h-19Zm22 0h12v12h-12Zm18 4h10v8h-10Z', '#ffb478') +
        '<circle cx="239" cy="154" r="7" fill="#211931"/><circle cx="275" cy="154" r="7" fill="#211931"/>'
    return image(
      'reel',
      '<circle cx="275" cy="68" r="53" fill="#ffb357"/><circle cx="275" cy="68" r="44" fill="#ffdd8e"/>' +
        path('M177 96q38 1 60-11l25 4 47-16 31 6v63H178Z', '#b84335') +
        path('M174 125h9V71h21V60h12V49h20v67h8V89h9v28h37V87h17V50h34v88H171Z', '#70323a') +
        path('M179 126h161v63H172Z', '#5e2433') +
        path('M297 117 200 185h126l2-70Z', '#fa9d5994') +
        line('M179 61h161M183 78h158M203 72V30M299 39V97', '#341d32', 2) +
        path('M190 60h25v86h-25Zm117 6h21v87h-21Z', '#401f32') +
        path('M190 61h24v5h-24Zm120 14h18v6h-18Z', '#ff8b51') +
        foreground +
        repeat(14, (i) => path('M' + i * 26 + ' 9h12v6h-12Z', '#fce0c130'))
    )
  }
  function finance() {
    return image(
      'bridge',
      '<g opacity=".78" stroke-width=".9" stroke="#ffebbe" fill="none">' +
        repeat(
          19,
          (i) =>
            '<path d="M120 ' +
            (137 + i * 4) +
            'Q209 ' +
            (20 + i * 7) +
            ' 257 ' +
            (49 + i * 5) +
            'T354 ' +
            (50 + i * 3) +
            '"/>'
        ) +
        '<path d="M143 155 354 92m-93 29V43h6v76m43-15V58h5v44" stroke-width="2.3"/>' +
        repeat(14, (i) => '<path d="M265 51 ' + (198 + i * 8) + ' ' + (138 - i * 2.45) + '"/>') +
        '</g>' +
        path('M164 174h22v-8h35v-18h9v11h40v-9h27v-9h9v-6h6v-7h24v-8h4v68H160Z', '#501f274e')
    )
  }
  function skyline(a, dark) {
    return image(
      'weather',
      '<circle cx="263" cy="63" r="32" fill="' +
        (dark ? '#cbdeff' : '#ffe8b6') +
        '"/>' +
        (dark ? '<circle cx="274" cy="55" r="27" fill="#6174a4"/>' : '') +
        (a.sky === '晴'
          ? ''
          : '<g class="br-drift">' +
            path('M169 66q16-11 30-5 13-21 30-8 11-18 30-11 17 3 20 16 30-10 47 14l20-3v30H161Z', '#e9f2fca1') +
            '</g>') +
        path('M0 149 86 126 175 138 239 95 282 105 324 71 361 82v120H0Z', '#657ca3') +
        path('M134 151 246 129 266 134 315 116 349 99v95H126Z', '#405880') +
        path('M0 173h163v-8h43v-8h7v-32h7v31h35v-6h19v-6h11v-33h3v30h17v-10h5v-2h13v5h20v55H0Z', '#1f3b62') +
        line('M210 120h23m-18 0 2-6 16 6m49-13h11m-11-8h11', '#14385b', 1.6) +
        (a.precip > 0
          ? '<g class="br-flakes">' +
            repeat(28, (i) =>
              path('M' + (100 + ((i * 37) % 240)) + ' ' + (((i * 23) % 192) - 10) + 'l-1 3 2-1Z', '#fff')
            ) +
            '</g>'
          : '')
    )
  }
  function pass(tier) {
    const gid = 'ticket-shine-' + ++serial
    const color = tier === 1 ? '#83ceff' : tier === 2 ? '#4777af' : 'url(#' + gid + ')'
    const fill = grad(
      gid,
      ['#aeffe3', '#8e8dde', '#f8f4bb', '#a6f2ff', '#eba4ff'],
      'x1="0" y1="0" x2="1" y2=".3"'
    )
    const pattern =
      tier === 1
        ? repeat(
            18,
            (i) => '<path d="M-8 ' + (98 - i * 5) + 'Q27 ' + (17 + i * 3) + ' 58 ' + (12 + i * 4) + 'T132 16"/>'
          )
        : tier === 2
          ? repeat(
              18,
              (i) => '<ellipse cx="48" cy="43" rx="49" ry="20" transform="rotate(' + i * 10 + ' 48 43)"/>'
            )
          : repeat(
              27,
              (i) =>
                '<path transform="rotate(' +
                i * 13.33 +
                ' 47 46)" d="M9 45q4-18 29-29 19-8 36 6 9 43-10 50T9 45Z"/>'
            )
    return (
      '<svg class="br-filigree" viewBox="0 0 107 90" aria-hidden="true" fill="none"><defs>' +
      fill +
      '</defs>' +
      '<g stroke="' +
      color +
      '" stroke-width=".8">' +
      pattern +
      '</g></svg>'
    )
  }

  globalThis.Brand = Object.freeze({ icon, pass, postcard, finance, skyline })
})()
