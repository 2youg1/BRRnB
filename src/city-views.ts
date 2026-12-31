import type { BrowserGame } from './browser'
import type { PlaySession } from './play-session'
import type { Freight } from './work-state'
import { cash, fee, act, icon, row, tag, line, note, label, primary, money, timeLeft } from './ui-kit.ts'
export function createCityViews(game: BrowserGame, session: PlaySession) {
  const {
    Avenue,
    CatView,
    Charging,
    Clinic,
    Disruption,
    Energy,
    Exposure,
    Fabrics,
    Galley,
    Garage,
    Grocer,
    Habits,
    Handset,
    HousePower,
    Hydration,
    Kitbag,
    Kitchen,
    Ledger,
    LocalHeat,
    Logbook,
    Lottery,
    Moisture,
    Motors,
    Outpatient,
    Pantry,
    Parking,
    Pickup,
    Places,
    Post,
    Provisions,
    Purse,
    Retail,
    Retrofit,
    Rhinitis,
    Salvage,
    Shangnanze,
    Solvency,
    Stalls,
    StreetCat,
    Supply,
    Town,
    Venues,
    W,
    Winter,
    Workdesk,
    htmlText,
  } = game

  const { when, day, clock, minute, road, power, level, zones, shop, owned, shopKeys, service, hm, D, H } = W
  const playing = () => session.playing()
  const feedback = (value: string) => session.feedback(value)
  const battery = () => {
    const s = playing()
    if (s.phoneOff) return '<span>关机</span>'
    const v = power(s).percent
    return '<span class="meter ' + (v < 20 ? 'low' : '') + '"><i style="--p:' + v + '%"></i>' + v + '%</span>'
  }
  const ui = { act, icon, row, label, note, tag, primary, line, travel, timeLeft, fee, feedback, haulLine }
  const town = Town.create(playing, ui)
  const ribbonLink = () => row('nav:ribbon', '行车纸带', '逐日查看时间与收支', '', 'list')
  function carBill() {
    const s = playing()
    const owing = Garage.arrears(s)
    const bill = Garage.schedule(s).find((r) => r.left)
    return bill
      ? row(
          'nav:garage',
          owing ? '车款逾期 · 暂停周转' : '车款 · 第 ' + bill.number + ' 期',
          when(Garage.due(s)) + (owing ? ' 再扣' : ' 代扣'),
          cash(owing || bill.left),
          'truck'
        )
      : ''
  }
  function bank() {
    const s = playing()
    const l = s.l,
      q = Ledger.quote(l, s.t),
      c = l.contract
    const bill = Ledger.nextBill(l)
    if (l.debt && c)
      return (
        Solvency.link(s, ui) +
        (bill ? line('手机账单 · ' + when(bill.due), cash(bill.amount)) : '') +
        note(
          '合同本金 ' +
            cash(c.principal) +
            '，固定利息 ' +
            cash(c.interest) +
            '。劳动收入到账代扣 25%，' +
            when(l.maturity) +
            ' 起代扣 40%，直至清偿。'
        ) +
        (level(s, 'bank') === 1 ? '' : row('repay:app', '提前结清', '固定利息不退', cash(l.debt)))
      )
    if (level(s, 'bank') === 1) return ''
    if (Garage.arrears(s)) return carBill()
    if (Solvency.freeze(s)) return Solvency.link(s, ui) + note(Solvency.freeze(s))
    const { rate } = q
    if (!q.available || rate === null) return note(q.reason || '本日暂无可用额度。')
    const amounts = Ledger.amounts(l, s.t)
    return (
      label('周转款 · 28 天') +
      (q.limited ? note(q.limited) : '') +
      amounts
        .map((n) =>
          row(
            'loan:app' + (n === q.available ? '' : ':' + n / 100),
            '借 ' + cash(n),
            '首期 ' + when(Ledger.firstBill(s.t)),
            '利息 ' + cash(Ledger.interest(n, rate))
          )
        )
        .join('')
    )
  }
  const job = (j: Parameters<typeof Workdesk.job>[2], reserved: boolean, remote = '') =>
    Workdesk.job(playing(), ui, j, reserved, remote)
  function haulLine(j: Freight) {
    const s = playing()
    const q = j.route || road(s, j.from, j.to, true)
    return q.energy
      ? line(q.energy.km + ' 公里 · ' + q.energy.usage + ' ' + q.energy.unit, '路耗约 ¥' + q.energy.total) +
          (q.fee ? line(s.loaded ? '已预付' : '出发前需付', fee(q.fee)) : '')
      : ''
  }
  function buyRows(list: readonly string[]) {
    const s = playing()
    return (
      (list.some((k) => shop[k][3] === 'quilt')
        ? row(
            'nav:aisle:depot',
            '单人铺与厢壁贴材',
            '被芯、床垫、隔音棉和保暖毯 · 进店看货架索引',
            '门市',
            'shop'
          )
        : '') +
      list
        .filter((k) => !['quilt', 'mattress', 'sound', 'warm'].includes(String(shop[k][3])))
        .filter((k) => !owned(s, k))
        .map((k) => {
          const [name, , , qty] = shop[k]
          const q = Supply.shop(s, k, false)
          if (k === 'heat' && typeof qty === 'number') {
            const limit = Provisions.canReceive(s, [{ id: 'd06', qty }])
            if (limit) return line(name, limit)
          }
          if (!q.stock) return line(name, q.reason || ['售罄', Supply.arrival(s, q)].filter(Boolean).join(' · '))
          const detail = [
            k === 'meals' ? Pantry.tag(s, 'local') : Fabrics.tag(k),
            Number.isFinite(q.stock) ? '余 ' + q.stock + ' 组' : '',
          ]
            .filter(Boolean)
            .join(' · ')
          return row('buy:' + k + ':local', name, detail, fee(q.price))
        })
        .join('')
    )
  }
  const soup = () =>
    row(
      'nav:galley',
      Galley.shop(playing()),
      Winter.kitchen(playing()).reason ||
        (playing().loc === 1 ? '鱼丸汤面' : '热汤面') + ' · ' + fee(W.bowlPrice(playing())),
      '进店',
      'food'
    )
  const C = Shangnanze
  const lodging = (n: number) => {
    const s = playing()
    if (!C.rooms[n]) return ''
    const quote = W.lodging(s, n)
    return row(
      'nav:inn',
      C.lodging(n),
      quote.reason,
      quote.covered ? '已入住' : quote.open ? fee(quote.fee) : '',
      'night'
    )
  }
  const powerBankLink = () => {
    const s = playing()
    const r = Charging.status(s)
    if (r) return row('charge:return', '归还充电宝', '已计 ¥' + r.fee, '退 ¥' + r.refund, 'battery')
    const q = Charging.tariff(s)
    return row(
      'charge:street',
      '共享充电宝',
      Charging.shared + ' W · 每半小时 ¥' + q.rate,
      q.extra ? '加收 ¥' + q.extra : '可用现金',
      'battery'
    )
  }
  const car = () => Garage.model(playing()) !== 'none'
  const secondhand = () => Workdesk.resaleLink(playing(), ui)
  const dealer = () =>
    row(
      'nav:garage',
      '二手车行',
      Garage.name(playing()) + (Garage.debt(playing()) ? ' · 余欠 ' + cash(Garage.debt(playing())) : ''),
      '',
      'truck'
    )
  const cookLink = () => {
    const s = playing()
    const count = Kitchen.boxes(s).length
    return row(
      'nav:kitchen',
      count ? '灶上与饭盒' : '做一顿饭',
      count ? '自制餐 · ' + count + ' 份' : '找热水 · 借灶 · 自炊',
      '',
      'food'
    )
  }
  const foodBag = () =>
    row(
      'nav:pantry',
      '食袋与日用',
      [Pantry.summary(playing()), Provisions.summary(playing())].filter(Boolean).join(' · '),
      '',
      'food'
    ) + Stalls.link(playing(), ui)
  const markets = () =>
    Workdesk.markets(playing(), ui) +
    row(
      'nav:aisle:depot',
      (Retail.store(playing(), 'depot')?.name ?? '街坊门市') + ' · 门市提货',
      '全天 · ' +
        shopKeys(playing())
          .slice(0, 3)
          .map((k) => shop[k][0])
          .join('、') +
        '等',
      '进店',
      'shop'
    )
  const supplyLink = () => row('nav:supply', '进货簿', zones[playing().loc][0], '', 'list')
  const provisions = () =>
    foodBag() +
    supplyLink() +
    Pantry.counter(playing(), ui) +
    (Grocer.channels(playing()).some((v) => ['shop', 'mart'].includes(v.id) && !v.reason)
      ? Kitbag.warmers(playing(), ui)
      : '')
  function shelterRows() {
    const s = playing()
    const option = (kind: string, title: string) => {
      const q = W.shelter(s, kind === 'heat')
      if (q.ticket?.issue) return note(q.ticket.issue)
      const cost = q.fee ? ' · 泊位 ¥' + q.fee : ''
      return row('shelter:' + kind, title, q.text + cost, timeLeft(q.min), kind === 'heat' ? 'jacket' : 'truck')
    }
    return option('plain', '留在车里') + (!LocalHeat.patchIssue(s) ? option('heat', '拆一片暖贴') : '')
  }
  function travel(n: number): string {
    const s = playing()
    const r = road(s, s.loc, n)
    const text = r.energy ? r.energy.km + ' 公里 · 路耗约 ¥' + r.energy.total : fee(r.fee)
    return (
      line(r.via, timeLeft(r.min) + ' · ' + text) +
      (r.energy && r.fee ? line('出发前需付', fee(r.fee)) : '') +
      (r.notice ? note(r.notice) : '') +
      (s.job && !s.loaded && s.job.from === n ? note('运单登记截止 ' + clock(s.job.deadline)) : '') +
      (s.loaded && s.job
        ? row('nav:job', '先送货', s.job.name)
        : (r.energy?.add && s.l.cash < r.fee * 100
            ? row('nav:energy', '出车费不够', '到补给站看看预算和换油班', '进站', 'truck')
            : '') +
          primary(
            'travel:' + n,
            (r.walk ? '步行去' : r.bus ? '乘公交去' : r.energy?.add ? '先补给，再开往' : '开往') + zones[n][0]
          ))
    )
  }
  const jobBoard = (n: number, freight = false) => Workdesk.board(playing(), ui, n, freight)
  function facility(n: number, i: number) {
    const s = playing()
    const key = C.roles[n][i],
      here = s.loc === n
    const room = Venues.site(n, i)
    if (room)
      return here
        ? room.id === 'workshop'
          ? Retrofit.link(s, ui)
          : ''
        : line(room.desc, Venues.hours(s, room)) + travel(n)
    const v = W.visitPlan(s, n, i)
    const range = (a: number, b: number) => hm(a * 60) + ' — ' + hm(b * 60)
    const spec: Record<string, [description: string, start: number, finish: number]> = {
      jobs: ['现场零工与当日货单', ...C.shifts[n]],
      freight: ['货运窗口 · 当日货单', 6, 21],
      charge: ['共享充电宝 · 可用现金', 0, 24],
      shop: [
        '商店 · ' +
          shopKeys({ ...s, loc: n })
            .filter((k) => !['quilt', 'mattress', 'sound', 'warm'].includes(String(shop[k][3])))
            .map((k) => shop[k][0])
            .join('、'),
        0,
        24,
      ],
      hotel: ['住宿 · 24 小时 ¥' + W.lodging(s, n).price, 0, 24],
      sell: ['回收车用工具箱 · ¥90', 0, 24],
      battery: ['更换电池 · ¥499 · 90 分钟', 9, 20],
    }
    if (!v && !Object.hasOwn(spec, key)) return ''
    const [desc, start, finish] = v
      ? [v.title + ' · ' + fee(v.fee) + ' · ' + timeLeft(v.min), v.start, v.finish]
      : spec[key]
    const hours = start === 0 && finish === 24 ? '全天' : range(start, finish)
    if (v?.reason) return note(desc + '　' + v.reason) + (here ? '' : travel(n))
    if (!here) return line(desc, hours) + travel(n)
    if (!service(s, n, start, finish) && key !== 'jobs') {
      const openAt = s.t - (s.t % D) + start * H + (minute(s) >= finish * 60 ? D : 0)
      return (
        note(desc + '　' + hours) +
        (openAt > s.t && openAt < W.end && !s.loaded
          ? (level(s, 'fun') && power(s).usable
              ? row('stream:at:' + openAt, '刷到开门', '林檎短剧 · 自动连播', when(openAt), 'phone')
              : '') + row('nav:time', '街上晃悠', '走一圈再回来', '', 'street')
          : '')
      )
    }
    if (v)
      return (
        line('营业时间', hours) +
        (!v.meal && day(s) === s.breakDay
          ? note('今天的空当已经用掉了。')
          : row(
              'visit:' + n + ':' + i,
              v.title,
              timeLeft(v.min) + (v.meal ? ' · 趁热吃' : ' · 暖手机，缓解疲劳'),
              fee(v.fee)
            ))
      )
    switch (key) {
      case 'jobs':
      case 'freight':
        return jobBoard(n, key === 'freight')
      case 'shop':
        return markets() + buyRows(shopKeys(s)) + provisions()
      case 'hotel':
        return lodging(n)
      case 'sell':
        return Salvage.link(s, ui)
      case 'battery':
        return row('replace', '新湾数码 · 交机检测', '换电池 ¥499 · 接口检修 ¥28', '进店', 'battery')
      case 'charge':
        return powerBankLink()
    }
  }
  function destination(n: number): string {
    const s = playing()
    const place = s.waypoint && Places.get(s.waypoint)
    if (!place || place.zone !== n) return ''
    const address = htmlText(place.name)
    const hours =
      place.kind === 'post'
        ? Post.hours(n)
        : place.kind === 'haven'
          ? '值守员全天在岗'
          : place.kind === 'dorm'
            ? '登记 06:00—18:00'
            : place.kind === 'vet'
              ? StreetCat.clinics[n].hours
              : place.kind === 'clinic'
                ? Outpatient.hours(s, n)
                : place.kind === 'bar'
                  ? '18:00–02:00'
                  : place.kind === 'toilet'
                    ? '全天开放 · ' + fee(Hydration.toilet.fee)
                    : place.kind === 'water'
                      ? '全天开放 · 免费接杯水'
                      : Grocer.channels({ ...s, loc: n }).find(
                          (c) => c.id === place.kind && place.go === 'nav:aisle:' + c.id
                        )?.hours
    const link =
      n !== s.loc
        ? line(address, hours) + travel(n)
        : place.kind === 'toilet'
          ? Exposure.toiletLink(s, ui) || line(address, hours)
          : place.kind === 'water'
            ? Exposure.waterLink(s, ui) || line(address, hours)
            : row(place.go, address, hours, '前往', 'pin')
    return '<div class="am-address">' + link + act('unmark', '移除标记') + '</div>'
  }
  function area(n: number, selected = -1) {
    const s = playing()
    const [name, , , , desc] = zones[n],
      sites = C.streets[n],
      here = n === s.loc,
      store = sites[C.roles[n].indexOf('shop')]
    const door = (i: number) => {
      const room = here && Venues.site(n, i)
      if (!room || (selected === -1 && s.waypoint === 'site' + i + '-' + n)) return ''
      return row(
        'nav:' + room.id,
        sites[i],
        Venues.hours(s, room) + ' · ' + room.desc,
        room.id === 'hike' ? '上步道' : '进店',
        room.icon
      )
    }
    const street =
      '<div class="street-meta"><span>' +
      C.neighborhood[n] +
      '</span><time>' +
      (here ? '所在街区' : '泊位 ' + fee(Parking.nightRate({ ...s, loc: n }))) +
      '　' +
      clock(s.t) +
      '</time></div>' +
      Avenue.view(n, sites, selected, s) +
      '<div class="site-grid">' +
      sites
        .map((title, i) => act('site:' + i, '<i>' + (i + 1) + '</i>' + title, i === selected ? 'chosen' : ''))
        .join('') +
      '</div>'
    if (selected >= 0)
      return (
        street +
        (here && n === 4 && selected === 3 ? Lottery.link(s, ui) : '') +
        (here && { 3: 0, 9: 4, 19: 0 }[n] === selected ? Outpatient.link(s, ui) : '') +
        (here && s.rhinitis && n === 19 && selected === 0 ? Rhinitis.link(s, ui) : '') +
        (here && C.roles[n][selected] === 'jobs' ? Post.link(s, ui) : '') +
        door(selected) +
        town.frontage(n, selected) +
        facility(n, selected) +
        row('site:all', '返回街区总览', name, '', 'back')
      )
    const marked = destination(n)
    if (!here)
      return (
        marked + street + note(desc) + CatView.vetLink(s, ui, n) + (marked ? '' : travel(n)) + town.frontage(n)
      )
    const specific = C.roles[n]
      .map((key, i) =>
        ['fix', 'repair', 'battery', 'hotel', 'bank', 'sell'].includes(key) ? facility(n, i) : ''
      )
      .join('')
    return (
      marked +
      street +
      Pickup.link(s, ui) +
      (s.waypoint !== 'post-' + n ? Post.link(s, ui) : '') +
      CatView.link(s, ui, true) +
      CatView.vetLink(s, ui, n) +
      Parking.claim(s, ui) +
      (car() && !s.parking?.hold
        ? row('nav:energy', '沿街补给站', '全天自助 · 92 号油与直流快充', '进站', 'truck')
        : '') +
      (s.waypoint !== 'haven-' + n && s.waypoint !== 'dorm-' + n ? Winter.link(s, ui) : '') +
      sites.map((_, i) => door(i)).join('') +
      (HousePower.shops.includes(n) && !s.parking?.hold ? Retrofit.link(s, ui) : '') +
      (Habits.bars[n] && s.waypoint !== 'bar-' + n
        ? row('nav:bar', Habits.bars[n], '18:00–02:00 · 鸡尾酒与吧台招工', '进店', 'cup')
        : '') +
      (n === 3 ? '' : row('nav:teller', Purse.cashpoint(s).name, '现金存取 · 专项代收', '进门', 'wallet')) +
      (s.waypoint === 'toilet-' + n ? '' : Exposure.toiletLink(s, ui)) +
      (s.waypoint === 'water-' + n ? '' : Exposure.waterLink(s, ui)) +
      (Clinic.site(s) && s.waypoint !== 'clinic-' + n ? Outpatient.link(s, ui) : '') +
      Motors.link(s, ui) +
      (s.rhinitis && Rhinitis.clinic(s, n) ? Rhinitis.link(s, ui) : '') +
      row('nav:grid:' + n, '街区公报', Disruption.report(s, 0, n)[0]?.title || '供热 · 水电 · 交通', '', 'list') +
      (n === 0 ? row('porch', '三号公寓', '北岸里巷', '', 'pin') : '') +
      town.frontage(n) +
      markets() +
      (car() ? Energy.link(s, ui) + row('nav:parking', '停车', Parking.summary(s), '', 'truck') : '') +
      jobBoard(n) +
      label('附近') +
      ([0, 4].includes(n) ? dealer() : '') +
      (n === 14 ? Salvage.link(s, ui) : '') +
      ([4, 14].includes(n) ? secondhand() : '') +
      (n === 4 ? Lottery.link(s, ui) : '') +
      specific +
      (C.roles[n].includes('meal') || s.waypoint === 'noodles-' + n ? '' : soup()) +
      powerBankLink() +
      label(store) +
      buyRows(shopKeys(s)) +
      provisions()
    )
  }
  const doorText = () =>
    playing().door >= 4
      ? '合到一半又弹开'
      : playing().door >= 2
        ? '锁舌有点涩'
        : playing().door
          ? '落锁有一声轻响'
          : '锁扣严丝合缝'
  const odorText = () =>
    playing().odor >= 2 ? '垫布里渗出鱼腥味' : playing().odor ? '地板上有一圈潮印' : '干燥，无异味'
  const cargo = () =>
    Logbook.cargo(playing(), {
      ...ui,
      back: session.path.length > 1,
      cat: CatView.link(playing(), ui),
      car,
      dealer,
      cabinLink,
      foodBag,
      doorText,
      odorText,
      town,
    })
  const cabinLink = () =>
    !playing().loaded
      ? row('nav:cabin', car() ? '车窗与寝具' : '手机维护', Moisture.summary(playing()), '', 'truck')
      : ''
  const handset = () => Handset.view(playing(), { ...ui, cabinLink, bank, cash, money })
  return {
    area,
    cabinLink,
    car,
    carBill,
    cargo,
    cookLink,
    dealer,
    destination,
    foodBag,
    handset,
    job,
    lodging,
    odorText,
    ribbonLink,
    shelterRows,
    soup,
    supplyLink,
    town,
    travel,
    ui,
    battery,
  }
}
export type CityViews = ReturnType<typeof createCityViews>
