;(() => {
  'use strict'
  const kinds = [
    ['post', /邮局|劳务窗口|派工联|代收信箱|改收信地址/],
    ['haven', /避寒站|避寒点|避寒亭/],
    ['dorm', /集体宿舍|冬季宿舍|冬季床位/],
    ['vet', /宠物医院|动物医院|兽医|宠物诊所/],
    ['clinic', /医院|门诊|药房|诊所/],
    ['salvage', /旧货摊|回收站|旧货市场|寄卖摊/],
    ['mart', /超市|大卖场|商超/],
    ['bar', /酒吧|鸡尾酒吧/],
    ['toilet', /公厕|厕所|卫生间|洗手间/],
    ['water', /饮水点|饮水处|接水点|哪里接水|哪儿接水|接杯水/],
    ['shop', /便利店|小卖部|杂货店/],
    ['market', /菜市场?|早市/],
    ['hotel', /旅馆|酒店|旅店|招待所/],
    ['meal', /食堂|饭馆|饭摊|餐厅|面馆|汤面铺/],
    ['wash', /洗衣店|洗衣房/],
    ['bath', /澡堂|浴场/],
    ['bank', /银行/],
    ['library', /图书馆/],
    ['repair', /修车厂|汽修店/],
    ['walk', /拍照|散心|步道|海堤|观景台|公园/],
  ]
  let index
  function catalog() {
    if (index) return index
    index = new Map()
    W.zones.forEach(([district], zone) => {
      const names = new Set()
      function add(key, name, kind, go) {
        if (!name || names.has(name)) return
        names.add(name)
        const id = key + '-' + zone
        index.set(id, Object.freeze({ id, zone, district, name, kind, go }))
      }
      for (const [kind, name] of Object.entries(Grocer.stores(zone))) add(kind, name, kind, 'nav:aisle:' + kind)
      if (Post.name(zone)) add('post', Post.name(zone), 'post', 'nav:post')
      if (Salvage.local(zone)) add('salvage', Salvage.title(zone), 'salvage', 'nav:salvage')
      if (Habits.bars[zone]) add('bar', Habits.bars[zone].split(' · ').at(-1), 'bar', 'nav:bar')
      if (!Shangnanze.roles[zone].includes('meal')) add('noodles', district + '汤面铺', 'meal', 'nav:galley')
      add('toilet', district + '公厕', 'toilet', 'care:toilet')
      add('haven', district + '避寒站', 'haven', 'nav:winter')
      if (Winter.title(zone)) add('dorm', Winter.title(zone), 'dorm', 'nav:winter')
      add('water', district + '公共饮水点', 'water', 'care:water')
      const clinic = Clinic.address(zone)
      if (clinic) add('clinic', clinic.name, 'clinic', 'nav:outpatient')
      const vet = StreetCat.clinics[zone]
      if (vet) add('vet', vet.name, 'vet', 'nav:vet:' + zone)
      Shangnanze.streets[zone].forEach((name, i) => {
        const role = Shangnanze.roles[zone][i]
        const kind = name.includes('图书馆')
          ? 'library'
          : role === 'fix'
            ? 'repair'
            : role === 'shop'
              ? 'site'
              : role
        const room = Venues.site(zone, i)
        add('site' + i, name, kind, room ? 'nav:' + room.id : 'nav:building:' + zone + ':' + i)
      })
    })
    return index
  }
  const get = (id) => typeof id === 'string' && catalog().get(id)
  function search(s, question) {
    const q = question.replace(/[？?！!。，,·\s]/g, '').replace(/[吗呢呀啊]$/, '')
    const intent =
      /怎么走|怎么去|怎么到|在哪|哪里有|哪儿有|哪有|有没有|本区|这个街区|这片|这里|哪家|导航|标[注记]|地图|寻路|指路|附近|最近的|带我去|想去|找[个一下家到]|地址|位置|^去|^找/.test(
        q
      )
    const kind = kinds.find(([, pattern]) => pattern.test(q))
    if (!intent && !kind && q.length < 3) return null
    if (!intent && q.length > 12) return null
    if (/多少钱|价格|售价|怎么买|哪里买|哪里能买|哪儿买|保质|库存|运费|送达|配送|有货|便宜/.test(q)) return null
    const places = Array.from(catalog().values())
    const exact = places.find((p) =>
      intent ? q.includes(p.name.replaceAll('·', '')) : q === p.name.replaceAll('·', '')
    )
    if (exact) return [exact]
    if (!kind || (!intent && !q.endsWith(q.match(kind[1])[0]))) return null
    const district = W.zones.findIndex(([name]) => q.includes(name))
    const local = /本区|这个街区|这片|这里/.test(q)
    let matches = places.filter((p) => p.kind === kind[0])
    if (district >= 0 || local) matches = matches.filter((p) => p.zone === (district >= 0 ? district : s.loc))
    else {
      const short = matches.filter(
        (p) => q.includes(p.district.slice(0, 2)) || (p.district === '沿河老城' && q.includes('老城'))
      )
      if (short.length) matches = short
    }
    return matches
      .map((p) => ({ p, min: W.road(s, s.loc, p.zone, !!s.loaded).min }))
      .sort((a, b) => a.min - b.min || a.p.zone - b.p.zone)
      .slice(0, 3)
      .map(({ p }) => p)
  }
  function directions(s, q) {
    const results = search(s, q)
    if (!results) return null
    const best = results[0]
    if (!best) return { id: '', chat: false, text: '这个街区没查到。', suggestions: [], links: [] }
    const nearby = best.zone === s.loc
    const r = W.road(s, s.loc, best.zone, !!s.loaded)
    const text = nearby
      ? best.name + '就在' + best.district + '。'
      : best.name +
        '在' +
        best.district +
        '，' +
        (r.walk ? '步行' : r.bus ? '坐公交' : '开车') +
        '约 ' +
        r.min +
        ' 分钟。'
    return {
      id: '',
      chat: false,
      text,
      places: results.map((p) => p.id),
      suggestions: [],
      links: results.map((p) => ({ title: p.name, go: 'nav:mark:' + p.id })),
    }
  }
  function available(s, id) {
    return (
      !!get(id) &&
      W.power(s).usable > 0 &&
      Object.entries(s.chats || {}).some(
        ([k, rows]) => AIAccount.status(s, k).active && rows.some((r) => r.places?.includes(id))
      )
    )
  }
  globalThis.Places = Object.freeze({ get, directions, available })
})()
