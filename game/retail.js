;(() => {
  'use strict'
  const { checkClearance } = require('../src/fitout.ts')
  const stores = ['shop', 'mart', 'depot']
  const hand = 6
  const cart = 24
  const local = (id) => stores.includes(id)
  const limit = (p) => (p.handle === 'hand' ? hand : cart)
  const count = (p) => p.items.reduce((n, line) => n + line.qty, 0)
  const pocket = (id) => (id === 'coldbag' ? 'bag' : id === 'drybox' ? 'box' : '')
  const goods = (s) => W.shopKeys(s).concat('coldbag', 'drybox')
  const store = (s, id = s.retailShift?.store) =>
    id === 'depot'
      ? {
          id,
          name: Shangnanze.streets[s.loc][Shangnanze.roles[s.loc].indexOf('shop')] || '街坊门市',
          min: 10,
          hours: '全天',
          open: true,
          finish: 24,
        }
      : Grocer.channels(s).find((v) => v.id === id)
  function depot(s, id) {
    if (!goods(s).includes(id)) return null
    const gear = pocket(id)
    const parcel = gear && Pantry.gear[gear]
    const [name, , field, units] = parcel ? [parcel.name, 0, gear, 1] : W.shop[id]
    const q = parcel ? { price: parcel.price, stock: 1 } : Supply.shop(s, id)
    const bed = field === 'bed'
    const vehicle = bed || ['liner', 'tool', 'curtain', 'drybox'].includes(id)
    let reason = (gear ? s.pantry?.[gear] : W.owned(s, id)) ? '已经备好了。' : ''
    if (id === 'drybox' && Garage.model(s) === 'none') reason = '干燥箱要固定在车上。'
    if (vehicle && s.loaded) reason = '先卸货，车里才能腾出空位。'
    if (vehicle && s.parking?.hold) reason = '车还在停车场，先补缴取车。'
    if (!q.stock) reason = '这批已经卖完了。'
    const detail =
      parcel?.desc ||
      (id === 'meals' ? Pantry.tag(s) : Fabrics.tag(id)) ||
      {
        tool: '装有棘轮和扳手，提回车尾。',
        liner: '给货厢添一道防水层。',
        gloves: '加厚掌心，握得住铁把手。',
        curtain: '按车窗量。带回去再挂。',
        heat: '和零卖的暖贴放在一起。',
      }[id]
    const warning =
      bed && s.bed !== 'removed' ? '回收原有的' + W.bedName(s) : field === 'coat' ? '当场换上，收好旧衣' : ''
    return {
      name,
      id,
      reason,
      price: q.price,
      stock: reason ? 0 : Math.min(q.stock, ['meals', 'heat'].includes(id) ? cart : 1),
      field,
      units,
      detail,
      warning,
      gear,
      bed,
      vehicle,
      kind: 'bundle',
      origin: q.origin || '门市部',
      grams: id === 'meals' ? Provisions.mass('meal') * 2 : id === 'heat' ? 180 : 0,
    }
  }
  const product = (s, id, shop = s.retailShift.store) =>
    shop === 'depot' ? depot(s, id) : Grocer.quote(s, shop, id)
  const catalogs = new Map()
  function shelves(s, shop = s.retailShift.store) {
    if (shop === 'depot') return [{ name: '门市提货', ids: goods(s) }]
    const key = s.loc + '/' + shop
    if (!catalogs.has(key)) {
      const map = new Map(Sections.departments.map((name) => [name, []]))
      for (const item of Grocer.list(s, shop)) map.get(Sections.section(item).department).push(item.id)
      const front = ['v01', 's18', 'v03', 'n01', 'n02', 'b19', 'd06', 'd89', 'd90', 'b32']
      const sort = (id) => (front.includes(id) ? front.indexOf(id) : 100)
      const racks = [...map]
        .filter(([, ids]) => ids.length)
        .map(([name, ids]) => ({
          name,
          ids: ids.sort(
            (a, b) =>
              sort(a) - sort(b) ||
              Sections.section(a).aisle.localeCompare(Sections.section(b).aisle, 'zh-CN', { sensitivity: 'base' })
          ),
        }))
      catalogs.set(key, racks)
    }
    return catalogs.get(key)
  }
  const rackOf = (s, id) => shelves(s).findIndex((r) => r.ids.includes(id))
  function markdown(s, q) {
    if (!q || q.days < 2 || !q.days || q.days > 7 || q.stock < 2 || q.price < 2) return 0
    if (s.grocer?.day === W.day(s) && s.grocer.marked?.[q.key]) return 0
    if (q.kind !== 'meal' && (Grocer.stockCode(q) + s.loc + W.day(s)) % 3) return 0
    return Math.max(1, Math.floor(q.price * 0.78))
  }
  const cost = (s, q, red) => (red ? markdown(s, q) : q.price)
  function packed(p, i) {
    return p.bags.findIndex((b) => b.includes(i))
  }
  function classify(id) {
    const q = Provisions.item(id)
    const dept = Sections.section(id)?.department
    const cold = dept === '速冻' || /冷冻|冷柜|鲜鱼|冷藏/.test(q?.group)
    const soft =
      !cold &&
      (dept === '面包熟食' || /蛋|西红柿|草莓|豆腐|桃子/.test(q?.name) || q?.kind === 'meal' || id === 'meals')
    const heavy = !soft && (q?.grams >= 400 || ['tool', 'drybox', 'flat', 'mat', 'felt'].includes(id))
    return { cold, soft, heavy }
  }
  function fit(p, index, bag) {
    const { cold, soft, heavy } = classify(p.items[index].id)
    if (cold && !bag) return '冷货放右边的保冷袋。'
    const prior = p.bags[bag].map((i) => classify(p.items[i].id))
    if (prior.some((v) => v.soft) && heavy) return '底下的软货会压扁。先提出来，重的垫底。'
    if ((soft && prior.some((v) => v.cold)) || (cold && prior.some((v) => v.soft)))
      return '结霜的和软食分开放，免得沾水。'
    return ''
  }
  function reverse(line) {
    return (
      line.red ||
      line.id === 'b32' ||
      classify(line.id).cold ||
      ['drybox', 'flat', 'mat', 'felt'].includes(line.id)
    )
  }
  function queues(s) {
    const rush = [7, 8, 12, 17, 18].includes(Math.floor(W.minute(s) / 60)) || W.forecast(s).storm
    const draw = WorldSeed.stream(
      s.seed,
      'retail.lanes',
      s.loc,
      W.day(s),
      Math.floor(W.minute(s) / 20),
      s.retailShift.store
    )
    const lanes = [0, 1].map((_, i) => {
      const customers = Array.from({ length: draw(3) + Number(rush) }, () => 1 + draw(i ? 5 : 9))
      const loose = customers.reduce((sum, n) => sum + n, 0)
      return { customers, mins: 1 + customers.length + Math.floor(loose / 5) }
    })
    const fast = Math.min(...lanes.map((l) => l.mins))
    for (const lane of lanes) lane.delay = lane.mins - fast
    return lanes
  }
  function request(p) {
    const items = {},
      marked = {}
    for (const line of p.items) {
      items[line.id] = (items[line.id] || 0) + line.qty
      if (line.red) marked[line.id] = true
    }
    return { items, coupon: p.coupon, marked }
  }
  const credit = (p) => (p.handle ? 1 : 0) + (p.stage === 'till' ? 1 : 0)
  function capacity(s, items) {
    const pantry = { ...s.pantry }
    for (const { id } of items) {
      if (id === 'd03' || id === 'coldbag') pantry.bag = true
      if (id === 'd04' || id === 'drybox') pantry.box = true
    }
    return Provisions.capacity({ ...s, pantry })
  }
  function quote(s, p = s.retailShift) {
    const req = request(p)
    if (p.store !== 'depot') {
      return Grocer.basket(s, p.store, req.items, p.coupon, false, { marked: req.marked, spent: credit(p) })
    }
    const lines = p.items.map(({ id, qty }) => {
      const item = depot(s, id)
      return { ...item, qty, amount: item.price * qty }
    })
    const total = lines.reduce((sum, q) => sum + q.amount, 0)
    const min = 10 + 2 * Math.max(0, lines.length - 1) - credit(p)
    let reason = ''
    let beds = 0
    for (const q of lines) {
      if (q.reason || q.qty > q.stock) reason ||= q.reason || '柜台只剩 ' + q.stock + ' 件。'
      if (q.bed && ++beds > 1) reason ||= '车里只放得下一张床。'
      if (q.id === 'heat') reason ||= Provisions.canReceive(s, [{ id: 'd06', qty: q.qty * 3 }])
      if (q.id === 'meals' && Provisions.payload(s) + q.grams * q.qty > capacity(s, lines))
        reason ||= '食袋装不下了。'
    }
    if (!lines.length) reason = '购物篮还是空的。'
    if (s.t + min * 60 > W.end) reason ||= '冬季结束前来不及取货。'
    if (s.l.cash < total * 100) reason ||= '余额不足，交易未完成。'
    if (W.power(s).usable < 9 + Ledger.network(s).extra && (s.l.notes || 0) < total * 100)
      reason ||= '现金不够，手机电量也不足。'
    return { lines, total, subtotal: total, min, reason, count: count(p), discount: 0 }
  }
  function deliver(s, q, api) {
    api.counter(s, q.lines.length === 1 ? q.lines[0].name : store(s).name, q.total)
    for (const row of q.lines)
      if (['heat', 'meals'].includes(row.id)) Supply.remove(s, row.id, s.loc, row.qty, 'sold')
    const hasCar = Garage.model(s) !== 'none'
    if (hasCar && q.lines.some((l) => l.vehicle)) api.advance(s, q.min)
    else api.indoors(s, q.min)
    if (s.failure) return
    for (const { gear } of q.lines) if (gear) Pantry.ensure(s)[gear] = true
    for (const { id, gear, field, qty, units, name, vehicle } of q.lines) {
      if (Object.hasOwn(Fabrics.catalog, id)) {
        const problem = Fabrics.buy(s, id)
        api.assert(!problem, problem)
      } else if (id === 'liner') s.liner = true
      else if (field === 'meals') Pantry.add(s, qty * units, 'local')
      else if (field === 'heat') s.heat += qty * units
      else if (!gear) s.items[field] = true
      if (id === 'tool') {
        s.locker = 'rear'
        checkClearance(s)
      }
      api.note(
        s,
        '取货单',
        name + (qty > 1 ? ' × ' + qty : '') + (hasCar && vehicle ? '已送到车上。' : '已收好。')
      )
    }
  }
  function base(s, id) {
    return {
      store: id,
      zone: s.loc,
      stage: 'door',
      handle: '',
      rack: -1,
      items: [],
      bags: [[], []],
      held: -1,
      read: false,
      flip: false,
      coupon: false,
    }
  }
  function resetTill(p) {
    p.bags = [[], []]
    p.held = -1
    p.read = p.flip = false
  }
  const full = (p) => p.bags[0].length + p.bags[1].length === p.items.length && p.items.length > 0
  function move(s, min, api) {
    const d = W.day(s)
    api.indoors(s, min)
    const p = s.retailShift
    if (!Grocer.coupon(s)) p.coupon = false
    if (!store(s).open || (p.items.length && W.day(s) !== d)) {
      Object.assign(p, base(s, p.store))
      api.note(s, '交班盘点', '这篮留在柜台，钱还没付。')
    }
  }
  function act(s, a, b, api) {
    const p = s.retailShift
    const { assert } = api
    if (a === 'door') {
      assert(!p && local(b) && store(s, b), '这儿没有那家店。')
      s.retailShift = base(s, b)
      return
    }
    assert(p && p.zone === s.loc, '先到店里。')
    if (a === 'leave') {
      assert(!p.items.length || p.stage === 'receipt' || b === 'return', '还有没付款的货。先交还整篮。')
      delete s.retailShift
      return
    }
    assert(p.stage !== 'receipt', '小票已经打出来了。')
    const shop = store(s)
    assert(shop.open, shop.reason)
    const i = api.index(b)
    if (a === 'take') {
      assert(p.stage === 'door' && ['hand', 'wheel'].includes(b), '只用一只篮。')
      p.handle = b
      p.stage = p.store === 'depot' ? 'rack' : 'floor'
      if (p.stage === 'rack') p.rack = 0
      move(s, 1, api)
      return
    }
    assert(p.handle, '先取一只篮。')
    if (a === 'back') {
      assert(['rack', 'queue', 'till'].includes(p.stage), '已经在过道上。')
      resetTill(p)
      p.stage = p.store === 'depot' ? 'rack' : 'floor'
      return
    }
    if (a === 'coupon') {
      assert(p.stage === 'till', '到收银台再递券。')
      assert(p.store !== 'depot' && Grocer.coupon(s), '没有可用的购物券。')
      p.coupon = !p.coupon
      return
    }
    if (a === 'queue') {
      assert(['floor', 'rack'].includes(p.stage) && p.items.length, '购物篮还是空的。')
      p.stage = 'queue'
      return
    }
    if (a === 'join') {
      assert(p.stage === 'queue' && (i === 0 || i === 1), '先去收银处。')
      const lane = queues(s)[i]
      p.stage = 'till'
      move(s, 1 + lane.delay, api)
      return
    }
    if (p.stage === 'till') {
      if (a === 'lift') {
        assert(i >= 0 && i < p.items.length && packed(p, i) === -1 && !p.read, '手里这件还没装袋。')
        p.held = i === p.held ? -1 : i
        p.flip = false
        return
      }
      if (a === 'aside') {
        assert(p.held >= 0 && p.read, '手里还没有扫过的货。')
        p.held = -1
        p.read = p.flip = false
        return
      }
      if (a === 'unpack') {
        assert(i >= 0 && i <= 1 && p.bags[i].length && p.held < 0, '手要先空出来。')
        p.held = p.bags[i].pop()
        p.flip = reverse(p.items[p.held])
        p.read = true
        return
      }
      if (a === 'turn') {
        assert(p.held >= 0 && !p.read, '先拿起一件。')
        p.flip = !p.flip
        return
      }
      if (a === 'scan') {
        assert(p.held >= 0 && !p.read, '先拿没扫过的货。')
        assert(reverse(p.items[p.held]) === p.flip, '只照到了配料表。翻过来找条码。')
        p.read = true
        return
      }
      if (a === 'bag') {
        assert(p.read && (i === 0 || i === 1), '还没听见滴声。先扫条码。')
        const reason = fit(p, p.held, i)
        assert(!reason, reason)
        p.bags[i].push(p.held)
        p.held = -1
        p.read = p.flip = false
        return
      }
      if (a === 'pay') {
        assert(full(p), '带上还有货没扫或没装袋。')
        const q = quote(s)
        assert(!q.reason, q.reason)
        assert(i === q.total, '金额有变，先对一下收银屏。')
        if (p.store === 'depot') deliver(s, q, api)
        else {
          const req = request(p)
          Grocer.act(s, 'grocer', p.store, req, api, { spent: credit(p), marked: req.marked })
        }
        if (s.mode === 'city') {
          p.stage = 'receipt'
          p.slip = {
            paid: q.total,
            discount: q.discount,
            lines: q.lines.map(({ id, qty, amount }) => [id, qty, amount]),
          }
        }
        return
      }
      assert(false, '先把收银台的篮子拿回来。')
    }
    if (a === 'drop') {
      assert(i >= 0 && i < p.items.length, '没找到这件货。')
      if (!--p.items[i].qty) p.items.splice(i, 1)
      if (!p.items.length) {
        p.coupon = false
        if (p.stage === 'queue') p.stage = p.store === 'depot' ? 'rack' : 'floor'
      }
      return
    }
    if (a === 'swap') {
      assert(p.handle === 'hand' && p.stage !== 'queue', '推车已经在手边。')
      p.handle = 'wheel'
      move(s, 1, api)
      return
    }
    if (a === 'go') {
      assert(p.stage === 'floor' && shelves(s)[i], '摊头上找不到这排货。')
      const detour = p.rack >= 0 && !p.items.some((line) => rackOf(s, line.id) === p.rack)
      p.stage = 'rack'
      p.rack = i
      if (detour) move(s, 1, api)
      return
    }
    assert(
      p.stage === 'rack' && ['pick', 'red'].includes(a) && typeof b === 'string' && rackOf(s, b) === p.rack,
      '先把篮子推到这排货架。'
    )
    assert(count(p) < limit(p), p.handle === 'hand' ? '手篮满了，换辆推车吧。' : '一车最多 24 件。')
    const q = product(s, b)
    const red = a === 'red'
    const line = p.items.find((v) => v.id === b && v.red === red)
    const selected = p.items.filter((v) => v.id === b).reduce((sum, v) => sum + v.qty, 0)
    assert(q?.stock > selected, q?.reason || '这一格空了。')
    if (red) assert(markdown(s, q) && !line, '红签那一件已经取走了。')
    if (line) line.qty++
    else p.items.push({ id: b, red, qty: 1 })
  }
  function valid(s) {
    const p = s.retailShift
    if (p === undefined) return true
    if (
      !p ||
      s.mode !== 'city' ||
      s.loc !== p.zone ||
      s.journey ||
      s.shift ||
      s.cooking ||
      s.bench ||
      s.vendor?.shift ||
      !local(p.store) ||
      !store(s, p.store) ||
      !['door', 'floor', 'rack', 'queue', 'till', 'receipt'].includes(p.stage) ||
      (p.stage === 'door' ? p.handle !== '' : !['hand', 'wheel'].includes(p.handle)) ||
      !Number.isInteger(p.rack) ||
      p.rack < -1 ||
      p.rack >= shelves(s).length ||
      ![p.read, p.flip, p.coupon].every((x) => typeof x === 'boolean') ||
      (p.store === 'depot' && (p.coupon || p.stage === 'floor')) ||
      !Array.isArray(p.items) ||
      p.items.length > cart ||
      !Array.isArray(p.bags) ||
      p.bags.length !== 2 ||
      !p.bags.every((b) => Array.isArray(b) && b.length <= p.items.length) ||
      !Number.isInteger(p.held) ||
      p.held < -1 ||
      p.held >= p.items.length ||
      (p.held === -1 && (p.read || p.flip)) ||
      (p.stage !== 'till' && p.held !== -1)
    )
      return false
    if (
      !p.items.every(
        (v) =>
          v &&
          typeof v.id === 'string' &&
          rackOf(s, v.id) !== -1 &&
          typeof v.red === 'boolean' &&
          Number.isSafeInteger(v.qty) &&
          v.qty >= 1 &&
          (!v.red ||
            (v.qty === 1 &&
              p.store !== 'depot' &&
              Provisions.item(v.id)?.days >= 2 &&
              Provisions.item(v.id)?.days <= 7))
      )
    )
      return false
    if (new Set(p.items.map((l) => l.id + '/' + l.red)).size !== p.items.length || count(p) > limit(p))
      return false
    const placed = p.bags.flat()
    if (
      (placed.length && !['till', 'receipt'].includes(p.stage)) ||
      new Set(placed).size !== placed.length ||
      !placed.every((i) => Number.isInteger(i) && i >= 0 && i < p.items.length && i !== p.held)
    )
      return false
    for (let b = 0; b < 2; b++)
      if (p.bags[b].some((i, j) => fit({ ...p, bags: { [b]: p.bags[b].slice(0, j) } }, i, b))) return false
    if (p.stage === 'door' && (p.items.length || p.rack !== -1 || p.coupon)) return false
    if (p.rack === -1 && (p.items.length || p.stage === 'rack')) return false
    if (['queue', 'till', 'receipt'].includes(p.stage) && !p.items.length) return false
    if (p.stage !== 'receipt') return p.slip === undefined && (!p.read || reverse(p.items[p.held]) === p.flip)
    const q = p.slip
    const { items } = request(p)
    return (
      !!q &&
      full(p) &&
      Number.isSafeInteger(q.paid) &&
      q.paid > 0 &&
      q.discount === (p.coupon ? 6 : 0) &&
      Array.isArray(q.lines) &&
      q.lines.length === Object.keys(items).length &&
      new Set(q.lines.map((v) => v?.[0])).size === q.lines.length &&
      q.lines.every(
        (v) =>
          Array.isArray(v) &&
          v.length === 3 &&
          typeof v[0] === 'string' &&
          items[v[0]] === v[1] &&
          Number.isSafeInteger(v[2]) &&
          v[2] > 0
      ) &&
      q.lines.reduce((n, line) => n + line[2], 0) === q.paid + q.discount
    )
  }
  globalThis.Retail = Object.freeze({
    store,
    local,
    product,
    shelves,
    rackOf,
    markdown,
    cost,
    capacity,
    quote,
    queues,
    fit,
    packed,
    classify,
    reverse,
    count,
    limit,
    full,
    act,
    valid,
  })
})()
