;(() => {
  'use strict'

  const stock = {
    jacket: ['加绒外套', 169, 'coat', '聚酯纤维抓绒 · 网眼里布', 270, 5, 0.8, 1.6, 0.36, 0.36],
    quilted: ['旧式棉袄', 89, 'coat', '纯棉面布 · 棉絮填充 · 双排扣', 530, 7, 1.72, 0.43, 0.88, 0.61],
    wool: ['海员短呢', 289, 'coat', '羊毛 80% · 锦纶 20% · 开衩下摆', 470, 6, 1.02, 0.68, 0.32, 0.67],
    down: ['轻型羽绒服', 375, 'coat', '鸭绒填充 · 锦纶压线 · 无帽', 135, 9, 0.99, 0.37, 0.95, 0.51],
    shell: ['码头连帽衫', 199, 'coat', '涂层涤纶 · 热封接缝 · 薄网衬', 155, 2, 0.28, 1.9, 0.21, 0.98],
    bag: ['化纤睡袋', 145, 'roll', '涤纶中空棉 · 双向拉链', 230, 6, 0.7, 1.5, 0.32, 0.73],
    mat: ['厚床垫和棉被', 360, 'upright', '纯棉布套 · 棉花絮片', 610, 12, 1.62, 0.49, 0.88, 0.64],
    flat: ['侧翻床和薄被', 465, 'folded', '羊毛混纺 · 悬空床板', 360, 9, 1.08, 0.78, 0.35, 0.6],
    duvet: ['羽绒睡袋', 445, 'roll', '鸭绒填充 · 防钻绒面料', 175, 14, 0.96, 0.4, 0.94, 0.77],
    felt: ['厚垫与羊毛毡', 335, 'upright', '羊毛毡 · 可拆单层毯', 580, 10, 1.1, 0.67, 0.26, 0.6],
  }
  const samples = Object.fromEntries(
    Object.entries(stock).map(([id, [name, price, form, tag, bulk, warmth, uptake, drying, loss, wind]]) => [
      id,
      { id, name, price, form, tag, bulk, warmth, uptake, drying, loss, wind },
    ])
  )
  const bare = { id: 'none', name: '无', warmth: 0, uptake: 1, drying: 1, loss: 0, wind: 0, bulk: 0 }
  const accessories = {
    pouch: ['卷口防潮袋', 46, '透明夹网布 · 双重封边'],
    cloth: ['擦水布', 12, '超细纤维 · 蜂窝纹'],
    mesh: ['架空隔潮网', 75, '聚丙烯 · 三维编织'],
  }
  const catalog = Object.fromEntries(
    Object.values(samples).map((x) => [x.id, [x.name, x.price, x.form === 'coat' ? 'coat' : 'bed', x.form]])
  )
  for (const [id, [name, price]] of Object.entries(accessories)) catalog[id] = [name, price, 'gear', 1]
  const depot = [
    ['cloth', 'quilted'],
    ['shell', 'pouch', 'cloth'],
    ['quilted', 'wool', 'felt', 'mesh', 'cloth'],
    ['down', 'duvet', 'pouch', 'shell'],
    ['quilted', 'mesh', 'cloth', 'pouch'],
    ['felt', 'cloth', 'mesh'],
    ['shell', 'wool', 'cloth', 'pouch'],
    ['duvet', 'down', 'wool'],
    ['quilted', 'wool', 'cloth'],
    ['felt', 'quilted', 'down', 'duvet'],
    ['down', 'pouch', 'cloth'],
    ['mesh', 'shell', 'pouch'],
  ]
  const gear = (s) => Object.fromEntries(Object.keys(accessories).map((k) => [k, !!s.gear?.[k]]))
  const coat = (s) => (s.items?.jacket ? samples[s.attire || 'jacket'] : bare)
  const layout = { bag: 'roll', mat: 'upright', flat: 'folded' }
  function bed(s) {
    const form = layout[s.bed] || s.bed
    const current = samples[s.bedding]
    const x = current?.form === form ? current : samples[{ roll: 'bag', upright: 'mat', folded: 'flat' }[form]]
    return !x ? bare : layout[s.bed] ? x : { ...x, warmth: 0 }
  }
  const owns = (s, k) =>
    Object.hasOwn(accessories, k)
      ? !!s.gear?.[k]
      : samples[k]?.form === 'coat'
        ? coat(s).id === k || Object.hasOwn(s.rack || {}, k)
        : bed(s).id === k
  function change(s, id) {
    const worn = coat(s)
    const wet = s.rack?.[id] || 0
    s.rack ||= {}
    if (worn !== bare) s.rack[worn.id] = s.physio?.wet || 0
    delete s.rack[id]
    s.items.jacket = true
    s.attire = id
    if (s.physio) s.physio.wet = wet
  }
  function buy(s, id) {
    const x = samples[id]
    if (!x) {
      s.gear ||= {}
      s.gear[id] = true
    } else if (x.form === 'coat') change(s, id)
    else {
      s.bed = x.form
      s.bedding = id
      delete s.items.bag
      if (s.cabin) s.cabin.bedding = 0
    }
  }
  function valid(s) {
    return (
      (!s.attire || (s.items.jacket && samples[s.attire]?.form === 'coat')) &&
      (!s.bedding || bed(s).id === s.bedding) &&
      Object.entries(s.rack || {}).every(
        ([id, wet]) =>
          samples[id]?.form === 'coat' && coat(s).id !== id && Number.isFinite(wet) && wet >= 0 && wet <= 100
      ) &&
      Object.entries(s.gear || {}).every(([id, yes]) => Object.hasOwn(accessories, id) && yes === true)
    )
  }
  function tag(id) {
    const x = samples[id]
    return x ? x.tag + ' · ' + x.bulk + ' g/m²' : accessories[id]?.[2] || ''
  }
  function wardrobe(s, { label, line, row, note }) {
    const worn = coat(s),
      cover = bed(s)
    return (
      (worn === bare ? '' : label('身上') + line(worn.name, tag(worn.id))) +
      (cover === bare ? '' : line(cover.name, tag(cover.id))) +
      Object.keys(s.gear || {})
        .map((id) => line(accessories[id][0], tag(id)))
        .join('') +
      (Object.keys(s.rack || {}).length
        ? label('衣架') +
          note('换下的衣物留在车厢。潮衣得晾一晾。') +
          Object.entries(s.rack)
            .map(([id, wet]) =>
              row(
                'wear:' + id,
                samples[id].name,
                tag(id) + ' · ' + (wet > 55 ? '湿重' : wet > 15 ? '有潮气' : '摸着干爽'),
                '换穿 5 分钟'
              )
            )
            .join('')
        : '')
    )
  }
  function airing(s) {
    for (const id of Object.keys(s.rack || {})) {
      const humid = Math.min(1, (s.cabin?.bedding || 0) / 100)
      s.rack[id] *= Math.exp(-0.058 * samples[id].drying * (1 - 0.8 * humid))
    }
  }
  globalThis.Fabrics = { coat, bed, gear, owns, buy, catalog, depot, valid, tag, change, wardrobe, airing }
})()
