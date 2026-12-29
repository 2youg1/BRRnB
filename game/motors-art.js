;(() => {
  'use strict'
  const ink = '#122036',
    dusk = '#334762',
    mint = '#94e9d5',
    red = '#df614d',
    cream = '#ffdfa2',
    ice = '#d0e6df'
  const rect = (x, y, w, h, c, r = 0) =>
    '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + r + '" fill="' + c + '"/>'
  const path = (d, c, stroke = 'none', width = 1) =>
    '<path d="' + d + '" fill="' + c + '" stroke="' + stroke + '" stroke-width="' + width + '"/>'
  const line = (d, c, width = 2) => path(d, 'none', c, width)
  const circle = (x, y, r, c, edge = 'none', w = 1) =>
    '<circle cx="' +
    x +
    '" cy="' +
    y +
    '" r="' +
    r +
    '" fill="' +
    c +
    '" stroke="' +
    edge +
    '" stroke-width="' +
    w +
    '"/>'
  const place = (x, y, k, body, attr = '') =>
    '<g transform="translate(' + x + ' ' + y + ') scale(' + k + ')" ' + attr + '>' + body + '</g>'
  const label = (x, y, t, size, c = cream) =>
    '<text font-size="' +
    size +
    '" x="' +
    x +
    '" y="' +
    y +
    '" fill="' +
    c +
    '" text-anchor="middle" font-weight="bold">' +
    t +
    '</text>'
  const many = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('')
  const turn = (a, x, y, t) => '<g transform="rotate(' + a + ' ' + x + ' ' + y + ')">' + t + '</g>'
  const svg = (name, body, h = 360) =>
    '<svg viewBox="0 0 600 ' +
    h +
    '" role="img" aria-label="' +
    name +
    '" xmlns="http://www.w3.org/2000/svg">' +
    body +
    '</svg>'
  const gradient = (id, a, b, type = 'linearGradient') =>
    '<' +
    type +
    ' id="mx-' +
    id +
    '" ' +
    (type === 'linearGradient' ? 'x1="0" x2="0" y1="0" y2="1"' : '') +
    '><stop stop-color="' +
    a +
    '"/><stop offset="1" stop-color="' +
    b +
    '"/></' +
    type +
    '>'
  function sky(s) {
    const dark = s.t % 86400 < 7 * 3600 || s.t % 86400 > 17 * 3600
    const snow = W.forecast(s).storm
    const east = s.loc === 4
    return (
      '<defs>' +
      gradient(
        'sky',
        dark ? '#14233c' : snow ? '#6a8496' : '#447a9c',
        dark ? '#63506c' : snow ? '#f5e3bd' : '#f2c296'
      ) +
      gradient('glass', '#456883', '#1c2d45') +
      gradient('ice', '#a2bac7', '#4b687f') +
      gradient('lamp', '#fff7c5b0', '#f9bd6900', 'radialGradient') +
      '</defs>' +
      rect(0, 0, 600, 360, 'url(#mx-sky)') +
      circle(420, 65, 31, dark ? '#d5dce7' : '#fff2ce') +
      many(17, (i) => {
        const x = i * 39 - 18,
          y = 54 + ((i * 31) % 70)
        return (
          rect(x, y, 36, 195, '#586681') +
          rect(x + 4, y - 4, 14, 6, '#586681') +
          many(
            4,
            (j) =>
              rect(x + 5 + j * 8, y + 10, 4, 9, (j + i) % 4 ? dusk : cream) +
              rect(x + 5 + j * 8, y + 30, 4, 9, ink)
          )
        )
      }) +
      line('M-20 149L610 97', dusk, 9) +
      line('M-20 146L610 94', ice, 3) +
      line('M130 140V213M375 119V199M546 105V185', dusk, 11) +
      (east
        ? '<g class="mx-train">' +
          many(4, (i) =>
            place(
              60 + i * 124,
              112 - i * 10,
              1,
              turn(
                -5,
                0,
                0,
                rect(0, 0, 122, 24, ice, 3) +
                  rect(0, 16, 122, 5, red) +
                  many(6, (j) => rect(6 + 19 * j, 4, 15, 9, dusk))
              )
            )
          ) +
          '</g>'
        : path('M419 153L458 46H466L481 153H467L460 72L431 153Z', dusk) +
          line('M388 55L547 39M461 47L478 26L538 39M523 41V75h6', dusk, 3) +
          circle(477, 24, 3, red)) +
      rect(0, 182, 600, 185, 'url(#mx-ice)') +
      path('M0 193L333 166L600 177V194L426 202L389 217L0 236Z', ice) +
      many(16, (i) => rect((i * 317) % 565, 222 + ((i * 33) % 131), 8 + i * 4, 2, '#aec6d3')) +
      line('M67 360L352 195M84 362L356 195M581 360L427 194M555 360L414 194', '#223c5066', 5) +
      many(18, (i) => rect(33 * i, 149, 4, 36, dusk) + rect(33 * i - 2, 148, 7, 2, ice)) +
      line('M0 160H600M0 172H600', dusk, 4) +
      path('M0 42Q328 92 600 8M0 49Q285 80 600 9', 'none', ink, 2) +
      many(17, (i) =>
        place(
          20 + i * 35,
          43 + i * 3.3 - i * i * 0.32,
          1,
          path('M0 0L26 0L18 20Z', [red, ice, '#f9b644'][i % 3]),
          'class="mx-flag" style="animation-delay:-' + i * 0.18 + 's"'
        )
      ) +
      many(2, (i) =>
        place(
          i ? 548 : 38,
          i ? 30 : 16,
          1,
          rect(0, 0, 6, 169, ink) +
            rect(-17, 0, 40, 10, dusk) +
            rect(-11, 9, 28, 5, cream) +
            circle(3, 15, 47, 'url(#mx-lamp)')
        )
      ) +
      (snow ? path('M0 230L600 182V215L0 262Z', '#edf3f675') : '')
    )
  }
  function snow(s) {
    return (
      '<g class="mx-snow">' +
      many(W.forecast(s).storm ? 90 : 28, (i) =>
        rect((i * 173) % 599, (i * 91) % 347, 2 + (i % 3), 2 + (i % 2), '#f0f9f6ba')
      ) +
      '</g>'
    )
  }
  function face(s, coat = red) {
    const skin = '#dd996e',
      cap = s.loc === 4 ? '#d19b46' : '#427b80'
    return (
      path('M-68 71L-60 26L-45 17L-25 13L-24 3H24V12L58 26L72 76V93H-72Z', ink) +
      path('M-64 72L-55 30L-33 20L-9 30L21 24L31 16L54 29L66 71L59 93H-57Z', coat) +
      path('M-44 20L-27 18L-22 92L-40 90ZM23 19L36 21L43 92H26Z', dusk) +
      line('M-62 44L-43 47M40 47L61 44M-58 52L-46 54M41 54L62 53', cream, 5) +
      rect(-4, 27, 6, 66, ink) +
      rect(3, 44, 19, 13, cream) +
      rect(7, 47, 11, 3, ink) +
      path('M-33 4L-30 -35L-16 -51H14L29 -38L34 2L22 18L6 27L-15 21Z', ink) +
      rect(-24, -33, 49, 47, skin, 7) +
      rect(-17, 9, 32, 11, skin, 4) +
      rect(6, -30, 17, 34, '#f5bb89', 2) +
      rect(-27, -21, 6, 15, skin) +
      rect(-21, -2, 10, 5, '#cc6b5b') +
      rect(14, -4, 10, 5, '#cc6b5b') +
      rect(-15, -19, 12, 4, ink) +
      rect(8, -20, 10, 4, ink) +
      '<g class="mx-blink">' +
      rect(-11, -13, 4, 6, ink) +
      rect(11, -13, 4, 6, ink) +
      '</g>' +
      path('M1 -10H5L9 -1H0Z', '#b56751') +
      path('M-12 6L-7 1H10L17 6H8L2 4L-4 7Z', ink) +
      rect(-6, 9, 14, 2, '#9e5343') +
      rect(-30, -46, 59, 21, cap, 6) +
      rect(-32, -32, 64, 9, ink) +
      rect(-31, -35, 61, 8, cap) +
      many(6, (i) => rect(-24 + i * 9, -43, 3, 8, '#19304955')) +
      rect(-8, -37, 18, 9, cream) +
      label(1, -30, '北', 8, ink) +
      rect(-36, -24, 11, 26, dusk, 3) +
      rect(25, -25, 10, 26, dusk, 3) +
      rect(-35, -20, 6, 15, '#627c89') +
      path('M-29 10L-12 16H13L28 10L31 22L1 33L-32 21Z', '#7e4141') +
      line('M-26 15L1 25L26 15', '#efa762', 3)
    )
  }
  function wheel(x, y) {
    return place(
      x,
      y,
      1,
      circle(0, 0, 39, ink, '#0b1827', 4) +
        many(22, (i) => turn((i * 360) / 22, 0, 0, rect(-2, -39, 4, 6, '#354657'))) +
        circle(0, 0, 29, '#1a2736', '#425268', 2) +
        circle(0, 0, 23, '#97a7ad', '#5b6474', 3) +
        circle(0, 0, 18, '#566473') +
        many(6, (i) => turn(i * 60, 0, 0, circle(0, -13, 4, ink) + rect(-1, -11, 3, 3, ice))) +
        circle(0, 0, 8, dusk, '#93a8b5', 2) +
        circle(0, 0, 4, ice)
    )
  }
  function van(p, d, stage = '') {
    const cab = '#' + p.cab,
      box = '#' + p.box,
      stripe = '#' + p.stripe
    const roof = p.type === 'long' ? 45 : p.type === 'insulated' ? 62 : 74
    const tint = p.drive === 'electric' ? mint : '#f8bb69'
    const cargo = p.type === 'insulated'
    const year = d?.code || '1926'
    return (
      path('M29 274L81 257H556L577 273L540 288L110 300Z', '#24324580') +
      rect(54, 219, 489, 48, ink, 5) +
      rect(202, 238, 154, 25, dusk) +
      rect(207, 243, 144, 16, '#556675') +
      many(5, (i) => rect(222 + i * 23, 246, 12, 10, ink)) +
      path('M52 236V174L68 160L110 97L133 82L224 83L237 100V234H187L170 219H103L83 238Z', cab, ink, 5) +
      path('M70 165L112 99H131L99 164Z', ink) +
      path('M80 157L114 105H122L95 157Z', 'url(#mx-glass)') +
      path('M103 164L134 96H213V168Z', ink) +
      path('M115 156L140 104H206V160Z', 'url(#mx-glass)') +
      path('M128 142L144 107H179L143 140ZM157 142L191 107H197L166 142Z', '#b9e1e253') +
      path('M161 158L171 135H195V158Z', dusk) +
      path('M117 87L133 79H220L230 87Z', ice) +
      line('M112 164V183M215 93V226H189M78 169H108L101 202', ink, 2) +
      rect(64, 183, 29, 36, ink, 3) +
      rect(68, 187, 20, 13, cream) +
      rect(69, 203, 18, 8, red) +
      rect(43, 224, 46, 20, dusk, 3) +
      rect(48, 229, 26, 5, ice) +
      rect(49, 243, 35, 6, ink) +
      rect(100, 145, 13, 38, ink, 4) +
      rect(102, 144, 15, 21, '#617c8e', 3) +
      rect(112, 166, 15, 4, ink) +
      rect(118, 184, 92, 19, stripe) +
      rect(173, 177, 24, 7, ink) +
      rect(191, 167, 17, 9, cream) +
      line('M209 174l5 7', red, 2) +
      rect(233, roof, 309, 229 - roof, box, 4) +
      line('M233 226V' + roof + 'H542V232H233Z', ink, 5) +
      path('M228 ' + roof + 'l13 -8H344l26 4h154l16 4v4H230Z', ice) +
      rect(238, roof + 7, 297, 8, '#fffedd53') +
      rect(233, 197, 308, 29, '#23345033') +
      rect(236, 169, 301, 18, stripe) +
      rect(237, 190, 290, 4, stripe) +
      many(
        5,
        (i) =>
          rect(244 + i * 58, roof + 16, 5, 150 - roof, '#39425628') +
          rect(248 + i * 58, roof + 16, 2, 150 - roof, '#fff8cc52')
      ) +
      (d?.patch
        ? path('M271 115H353L396 145V197H365L344 193H298L267 176Z', '#ede2bd33') +
          line('M250 152H306L320 159H394L402 152H498', '#f9f3d07f', 3) +
          many(11, (i) => rect(326 + i * 5, 187 + ((17 * i) % 16), 2, 3, ice))
        : line('M248 152H499', '#f9f8e068', 3)) +
      (cargo
        ? rect(213, 63, 31, 49, dusk, 4) +
          rect(215, 66, 23, 39, ice, 2) +
          many(5, (i) => rect(218, 70 + i * 6, 17, 3, dusk))
        : '') +
      many(2, (i) => rect(261, roof + 23 + 22 * i, 28, 9, tint) + rect(265, roof + 25 + 22 * i, 15, 5, ink)) +
      (p.drive === 'electric'
        ? path('M155 171L140 194H150L141 211L164 187H153L162 171Z', tint)
        : rect(142, 178, 14, 22, tint) + rect(144, 181, 10, 7, dusk)) +
      turn(
        -5,
        436,
        108,
        rect(403, 89, 64, 36, stripe) + rect(407, 92, 57, 28, box) + label(436, 114, '北泽', 20, stripe)
      ) +
      rect(517, roof + 13, 13, 153, ink) +
      rect(520, roof + 13, 6, 153, ice) +
      line('M534 ' + (roof + 6) + 'L' + (534 - (d?.seam || 2)) + ' 217', ink, 3) +
      many(2, (i) => rect(509, 110 + i * 62, 32, 13, dusk) + rect(512, 111 + i * 62, 24, 7, ice)) +
      rect(534, 207, 12, 33, red) +
      rect(535, 210, 8, 12, cream) +
      rect(491, 242, 64, 15, dusk) +
      many(5, (i) => rect(260 + i * 45, 210, 32, 5, i % 2 ? red : ice)) +
      line('M93 245Q132 167 183 245M389 245Q430 167 476 245', ink, 10) +
      wheel(138, 256) +
      wheel(433, 256) +
      '<g opacity=".55">' +
      many(44, (i) => rect(52 + ((i * 113) % 482), 214 + ((i * 23) % 19), 2 + (i % 4), 2, '#694f43')) +
      '</g>' +
      (stage === 'list' ? rect(372, 137, 99, 32, cream, 2) + label(422, 159, '寄 售', 20, ink) : '') +
      label(136, 230, year, 7, ice)
    )
  }
  function lobby(s, p) {
    const open = Motors.opens(s)
    const hut =
      rect(282, 69, 299, 186, ink) +
      rect(287, 77, 289, 165, '#3b6269') +
      many(15, (i) => rect(295 + i * 19, 78, 4, 161, '#264857')) +
      rect(307, 114, 180, 95, ink) +
      rect(314, 122, 165, 80, open ? '#d99156' : dusk) +
      rect(317, 125, 154, 12, open ? cream : '#445669') +
      rect(354, 116, 7, 91, ink) +
      rect(429, 116, 7, 91, ink) +
      many(5, (i) => rect(321 + i * 28, 168, 14, 24, i % 2 ? '#83463c' : '#e1c895')) +
      rect(500, 109, 57, 131, ink) +
      rect(506, 115, 45, 119, dusk) +
      rect(511, 120, 35, 52, open ? '#c88a55' : '#41546d') +
      rect(511, 185, 13, 6, '#e1af6f') +
      rect(279, 194, 225, 18, '#df9d57') +
      rect(271, 61, 315, 23, ink) +
      rect(273, 58, 311, 8, ice) +
      rect(319, 44, 182, 48, red, 4) +
      rect(326, 49, 169, 37, '#8f3e3c', 3) +
      label(410, 76, '北 泽 寄 售', 23, cream) +
      turn(-7, 531, 155, rect(505, 136, 54, 32, cream, 3) + label(532, 158, open ? '开门' : '明早', 18, dusk))
    return svg(
      '雪地里的寄售场，铁皮棚前一壶热茶',
      sky(s) +
        hut +
        place(-64, 66, 0.77, van(p)) +
        (open ? place(411, 198, 1.7, face(s)) : '') +
        path('M0 304L600 273V360H0Z', ink) +
        path('M0 309L600 278V360H0Z', '#89554a') +
        line('M0 330L600 298M0 358L600 324', '#563d3b', 3) +
        turn(
          -7,
          301,
          314,
          rect(206, 289, 137, 57, '#463334') +
            rect(210, 286, 132, 54, cream) +
            rect(255, 280, 45, 10, dusk) +
            label(276, 312, '收  车  簿', 15, ink) +
            line('M227 319H323M227 329H323', '#9a7652')
        ) +
        many(3, (i) => place(365 + 42 * i, 322 - i * 3, 0.66, turn(i * 33, 0, 0, key(i)))) +
        place(
          535,
          265,
          1,
          rect(-32, -48, 63, 94, red, 7) +
            rect(-24, -55, 45, 13, ink, 4) +
            rect(-30, -39, 59, 10, cream) +
            rect(-29, 22, 56, 14, cream) +
            line('M-27 -26H-49V12H-26', dusk, 9) +
            rect(-17, -14, 33, 22, '#ae4236') +
            label(0, 2, '慢', 17, cream)
        ) +
        rect(86, 264, 73, 65, ice, 4) +
        rect(93, 270, 59, 8, '#8f5639') +
        line('M89 282H66V309H89', ice, 9) +
        label(123, 309, '劳模', 20, red) +
        (open
          ? '<g class="mx-steam">' +
            line('M114 260q-13 -9 5 -17t-3 -17M134 263q13 -13 2 -18t-4 -17', '#fbffecbb', 4) +
            '</g>'
          : '') +
        snow(s)
    )
  }
  function key(i) {
    return (
      rect(-4, 2, 9, 37, cream) +
      rect(3, 26, 6, 6, cream) +
      rect(2, 36, 9, 5, cream) +
      circle(0, 0, 16, dusk, ink, 3) +
      circle(0, 0, 6, ink) +
      line('M4 -8q15 -14 21 0', red, 3) +
      rect(19, -12, 21, 34, [cream, mint, '#e99166'][i], 3) +
      circle(30, -7, 2, ink) +
      label(30, 14, i + 1, 15, ink)
    )
  }
  function yard(s, d, photo = false) {
    const u = s.motorsShift,
      p = d.p
    const [x, y] = photo ? [51, 72] : Motors.spots[u.spot] || [16, 46]
    const mark = photo
      ? '<path d="M-62 -20V-44H-35M35 -44H62V-20M-62 20V44H-35M35 44H62V20M-9 0H9M0 -9V9" stroke="#fff7c7" stroke-width="5" fill="none"/>'
      : '<circle r="53" fill="none" stroke="#ffeab0" stroke-width="2"/><circle r="66" fill="url(#mx-lamp)"/>' +
        path('M34 34L68 44L131 132H87L32 60Z', dusk, ink, 4) +
        line('M36 55L61 39M45 67L70 49', cream, 5) +
        path('M68 85L100 65L124 87L146 136L102 162L64 111Z', '#ab6548', ink, 5) +
        line('M81 96L110 76M91 108L120 91', '#744639', 4)
    const mask =
      '<defs><mask id="mx-cut"><rect width="600" height="360" fill="white"/><g data-mx-move transform="translate(' +
      x * 6 +
      ' ' +
      y * 3.6 +
      ')">' +
      (photo ? rect(-64, -45, 128, 90, 'black') : circle(0, 0, 53, 'black')) +
      '</g></mask></defs>'
    const guide = Object.entries(photo ? Motors.frames : Motors.spots)
      .map(([k, [a, b]], i) => {
        const done = photo
          ? u.shots.includes(k)
          : k === 'plate'
            ? u.key
            : Object.hasOwn(Motors.depot(s, u.id).notes, k)
        return place(
          a * 6,
          b * 3.6,
          1,
          circle(0, 0, 14, ink, done ? mint : cream, 2) + label(0, 7, done ? '✓' : i + 1, 19, done ? mint : cream)
        )
      })
      .join('')
    return svg(
      photo ? '取景器，整车、驾驶室和门闩' : '手电从车身扫过，五处可细看',
      sky(s) +
        van(p, d) +
        snow(s) +
        mask +
        '<rect width="600" height="360" fill="' +
        (photo ? '#14243858' : '#101831a2') +
        '" mask="url(#mx-cut)"/>' +
        guide +
        '<g data-mx-move transform="translate(' +
        x * 6 +
        ' ' +
        y * 3.6 +
        ')">' +
        mark +
        '</g>'
    )
  }
  function closeup(d, spot) {
    const { p, plate, patch, code, seam } = d
    const text = '#' + p.box
    const object = {
      plate:
        rect(51, 19, 489, 110, '#839c9c', 4) +
        rect(60, 27, 471, 92, ice, 4) +
        many(4, (i) => circle(i % 2 ? 513 : 79, i < 2 ? 42 : 100, 5, dusk)) +
        label(163, 62, '车 架 尾 号', 21, dusk) +
        many(24, (i) => rect(101 + i * 5, 78, 2 + (i % 2), 23, ink)) +
        label(381, 96, plate, 61, ink) +
        line('M516 42q18 31 23 21l30 17', red, 5),
      tyre:
        circle(294, 529, 518, ink, '#426076', 8) +
        circle(294, 516, 406, '#667982', '#27354a', 14) +
        many(18, (i) => turn(-32 + i * 4, 294, 527, rect(292, 8, 13, 21, dusk))) +
        rect(175, 40, 249, 68, '#1d2d45', 17) +
        label(229, 85, 'DOT', 28, '#b7c8c4') +
        label(341, 88, code, 48, ice) +
        (Number(code.slice(2)) < 25 ? line('M91 75l14 11 -7 12 12 14M495 59l8 12 -6 14 17 9', '#aec4cb', 3) : ''),
      paint:
        rect(0, 0, 600, 150, text) +
        rect(360, 0, 22, 150, ink) +
        line(patch ? 'M-5 52H179L207 75H308L334 52H355M390 52H608' : 'M0 52H355M390 52H600', '#fffbda', 11) +
        (patch ? many(15, (i) => circle(356 + ((i * 7) % 24), 29 + ((i * 29) % 93), 2 + (i % 3), ice)) : '') +
        rect(74, 100, 173, 24, '#' + p.stripe),
      seam:
        rect(0, 0, 600, 150, text) +
        path('M253 0H268L' + (253 + seam * 5) + ' 150H253Z', ink) +
        rect(222, 30, 28, 76, dusk) +
        rect(303, 30, 28, 76, dusk) +
        line('M230 42H315V72H231', ice, 8) +
        label(127, 46, '上  3 mm', 27, ink) +
        label(450, 118, '下  ' + seam + ' mm', 27, ink) +
        many(15, (i) => rect(190 + i * 10, 128, 2, i % 5 ? 7 : 15, cream)),
      lining:
        rect(0, 0, 600, 150, '#b39d73') +
        many(10, (i) => rect(i * 68, 0, 3, 150, '#655146')) +
        (p.trim >= 52 ? path('M15 114L50 48L137 32L162 78L219 67L301 116L270 150H0Z', '#74594a') : '') +
        path('M600 0L432 9L347 44L302 122L600 148Z', dusk) +
        path('M433 11L347 45L299 122L420 80Z', ice) +
        (p.odor
          ? line(
              'M157 89q-19 -17 0 -38t-4 -44M194 114q-19 -17 0 -38t-5 -46M226 127q-19 -17 0 -38t-4 -46',
              '#d8d386',
              5
            )
          : ''),
    }
    return svg(d.details[spot][0] + '局部', rect(0, 0, 600, 150, dusk) + object[spot], 150)
  }
  function cone(x, y, k = 1) {
    return place(
      x,
      y,
      k,
      rect(-19, -3, 38, 6, ink) +
        path('M-13 -3L-4 -42H4L13 -3Z', red, ink, 2) +
        rect(-7, -29, 14, 7, ice) +
        rect(-10, -15, 20, 6, ice)
    )
  }
  function cockpit(s, d) {
    const t = s.motorsShift.trial
    const sign = Motors.courses(s, d.p.id)[t.road]
    const road = Object.hasOwn(Motors.depot(s, d.p.id).notes, 'motor') && t.notch === 2
    const motor = t.notch === 2
    const cm = motor ? mint : t.notch ? cream : dusk
    const ev = d.p.drive === 'electric'
    const gauge = (x, y, n) =>
      place(
        x,
        y,
        1,
        circle(0, 0, 52, ink, '#526274', 6) +
          many(13, (i) => turn(-125 + i * 21, 0, 0, rect(-1, -45, 2, i % 3 ? 5 : 9, cm))) +
          label(0, 28, n, 11, cm) +
          '<g class="' +
          (motor && !road ? 'mx-needle' : '') +
          '">' +
          turn(
            motor ? (n === 'km/h' ? (t.road && t.road < 4 ? -55 : -125) : d.noise === 'quiet' ? -57 : 15) : -125,
            0,
            0,
            line('M0 7V-37', red, 4)
          ) +
          '</g>' +
          circle(0, 0, 5, ice)
      )
    const wheel = turn(
      t.lane * 47,
      149,
      306,
      circle(149, 306, 82, 'none', ink, 25) +
        circle(149, 306, 82, 'none', '#3b4f65', 7) +
        path('M58 284L134 293H164L239 284L236 304L177 323L162 393H135L121 323L60 304Z', ink) +
        rect(112, 280, 73, 50, '#495b6b', 14) +
        rect(121, 287, 54, 35, dusk, 12) +
        line('M134 308L149 297L164 308', ice, 3) +
        rect(144, 222, 10, 13, cream)
    )
    const ignition = place(
      455,
      251,
      1,
      circle(0, 0, 83, ink, dusk, 5) +
        circle(0, 0, 62, '#5c7788', '#8ca8ad', 9) +
        circle(0, 0, 42, '#283948', ice, 5) +
        many(3, (i) => turn(-55 + i * 55, 0, 0, rect(-3, -78, 6, 13, t.notch === i ? red : ice))) +
        '<g data-mx-rotor transform="rotate(' +
        (-55 + t.notch * 55) +
        ')">' +
        rect(-12, -50, 24, 77, ink, 4) +
        rect(-4, -47, 8, 33, cream, 2) +
        circle(0, 0, 25, dusk, ink, 4) +
        rect(-22, -8, 44, 18, '#516477', 5) +
        circle(0, 0, 8, ink) +
        '</g>'
    )
    const obstacle = sign
      ? [-1, 0, 1]
          .map((n) => (n === sign[0] ? '' : cone(300 + 123 * n, 150, 1.2) + cone(300 + 92 * n, 117, 0.65)))
          .join('')
      : ''
    return svg(
      '副驾试车道。看路锥留的口，扶稳方向盘',
      sky(s) +
        path('M0 175L245 76H355L600 175V227H0Z', '#5b6d80') +
        path('M0 168L237 76H245L0 186ZM355 76H363L600 166V186Z', ice) +
        line('M207 188L279 81M393 188L322 81', '#d5c98c', 3) +
        (t.road === 1
          ? path('M160 108H453L480 122H123Z', cream) + many(13, (i) => rect(156 + i * 23, 110, 13, 9, ink))
          : '') +
        (t.road >= 3 ? path('M92 145H504L541 157H58Z', ice) : '') +
        '<g class="mx-cones">' +
        obstacle +
        '</g>' +
        path('M0 0H600V196L558 199L533 30H67L39 195H0Z', ink) +
        rect(245, 16, 105, 39, ink, 6) +
        rect(250, 21, 94, 29, '#536f81') +
        path('M253 47L276 28H298L318 48Z', '#b9c7cb') +
        rect(304, 25, 22, 22, ice) +
        rect(308, 27, 14, 7, dusk) +
        line('M149 185L300 112M319 183L454 126', ink, 5) +
        rect(0, 171, 600, 200, ink) +
        rect(0, 177, 600, 13, dusk) +
        path('M0 235L32 194H283L319 241V351H0Z', '#2a3b51') +
        (road
          ? gauge(82, 255, 'km/h') +
            gauge(216, 255, ev ? 'kW' : 'rpm') +
            wheel +
            rect(328, 194, 236, 91, dusk, 4) +
            label(444, 215, sign ? '回场试车  0' + (1 + t.road) : '回场', 15, ice) +
            label(
              445,
              245,
              sign ? (sign[1] === 'gas' ? '起步' : sign[1] === 'coast' ? '滑行' : '刹车') : 'P',
              24,
              cream
            ) +
            label(445, 271, ['0', '12', '5', '12', '0'][t.road] + ' km/h', 18, mint) +
            many(3, (i) => circle(357 + 36 * i, 323, 10, i === t.lane + 1 ? cream : dusk)) +
            rect(486, 299, 46, 46, ice, 2) +
            rect(488, 302, 42, 7, '#965f43') +
            label(508, 335, '茶', 20, red)
          : gauge(85, 246, 'km/h') +
            gauge(215, 246, ev ? 'kW' : 'rpm') +
            ignition +
            rect(60, 304, 173, 36, ink) +
            label(146, 329, t.notch ? d.p.km + ' km' : '— — —', 22, cm) +
            label(345, 213, '停', 17, ice) +
            label(455, 161, '通电', 18, cream) +
            label(560, 210, '启动', 17, cream) +
            (motor
              ? '<g class="mx-wave">' +
                line('M124 149h34l5 -7 9 7 18 -41 10 66 9 -26h15l7 -9 14 9h18l9 -38 7 62 11 -26h26', cm, 3) +
                '</g>'
              : '')) +
        (t.brake && !road ? rect(294, 297, 75, 28, red, 3) + label(331, 317, '刹车', 18, ice) : '')
    )
  }
  function desk(s, u) {
    const sale = !u.id
    const photo = sale ? null : Motors.detail(s, u.id)
    const active = s.loc === 4 ? '#357d85' : '#864c43'
    return svg(
      '铁皮棚内，柜台上的钥匙和单据',
      rect(0, 0, 600, 360, '#253951') +
        many(4, (i) => rect(11 + i * 146, 10, 138, 178, '#517585') + rect(19 + i * 146, 17, 122, 161, dusk)) +
        many(9, (i) => place(26 + i * 67, 49 + (i % 2) * 16, 0.96, key(i % 3))) +
        place(176, 127, 1.65, face(s, active)) +
        path('M0 206L600 153V360H0Z', ink) +
        path('M0 214L600 162V360H0Z', '#8e5b44') +
        many(5, (i) => line('M0 ' + (235 + i * 31) + 'l600 -52', '#563c3a', 4)) +
        turn(
          -8,
          194,
          250,
          rect(69, 217, 230, 98, cream) +
            rect(82, 228, 198, 29, active) +
            label(180, 249, sale ? '寄 售 存 根' : '验 车 联', 20, cream) +
            label(182, 287, sale ? '旧车 ' + Garage.odometer(s) : '尾号 ' + photo.plate, 23, ink)
        ) +
        turn(
          4,
          423,
          267,
          rect(342, 194, 183, 134, ink, 6) +
            rect(350, 203, 166, 41, '#8fa89a', 5) +
            label(432, 233, sale ? '过 户' : '¥ ' + photo.p.price / 100, 27, ink) +
            many(12, (i) =>
              rect(354 + (i % 4) * 40, 255 + Math.floor(i / 4) * 22, 34, 17, i === 11 ? red : dusk, 3)
            )
        ) +
        place(308, 262, 1.55, turn(38, 0, 0, key(1))) +
        rect(551, 237, 29, 72, red, 3) +
        rect(536, 293, 55, 22, '#be664b', 2)
    )
  }
  globalThis.MotorsArt = Object.freeze({ lobby, yard, closeup, cockpit, desk, key })
})()
