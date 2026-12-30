;(() => {
  'use strict'
  if (!globalThis.Mixology) require('./mixology.js')
  if (!globalThis.Workshop) require('./workshop.js')
  if (!globalThis.Galley) require('./galley.js')
  if (!globalThis.Laundry) require('./laundry.js')
  if (!globalThis.Dock) require('./dock.js')
  if (!globalThis.Airwave) require('./airwave.js')
  if (!globalThis.Camp) require('./camp.js')
  if (!globalThis.Inn) require('./inn.js')
  if (!globalThis.Forecourt) require('./forecourt.js')
  if (!globalThis.Motors) require('./motors.js')
  if (!globalThis.PowerBay) require('./power-bay.js')
  if (!globalThis.Transit) require('./transit.js')
  if (!globalThis.Pickup) require('./pickup.js')
  if (!globalThis.Retail) require('./retail.js')
  if (!globalThis.Produce) require('./produce.js')
  if (!globalThis.Stove) require('./stove.js')
  if (!globalThis.Hawker) require('./hawker.js')
  if (!globalThis.Mobile) require('./mobile.js')
  if (!globalThis.Bath) require('./bath.js')
  if (!globalThis.Waterpost) require('./waterpost.js')
  if (!globalThis.Teller) require('./teller.js')
  if (!globalThis.Outpatient) require('./outpatient.js')
  if (!globalThis.Salvage) require('./salvage.js')
  if (!globalThis.Lottery) require('./lottery.js')
  if (!globalThis.Hike) require('./hike.js')
  if (!globalThis.Study) require('./study.js')
  if (!globalThis.Post) require('./post.js')
  if (!globalThis.Haven) require('./haven.js')
  const rooms = new Map([
    [
      'haven',
      {
        rules: Haven,
        ownReceipt: true,
        view: () => HavenRoom,
        skin: 'haven',
        stop: '还在避寒站。请带好回执再走。',
      },
    ],
    [
      'study',
      {
        rules: Study,
        ownReceipt: true,
        view: () => StudyRoom,
        skin: 'study',
        stop: '先收好纸笔，把书放回架上。',
      },
    ],
    [
      'post',
      { rules: Post, ownReceipt: true, view: () => PostRoom, skin: 'post', stop: '先收好联单再离开窗口。' },
    ],
    [
      'hike',
      { rules: Hike, ownReceipt: true, view: () => HikeRoom, skin: 'hike', stop: '还在步道上，先走回街口。' },
    ],
    [
      'lottery',
      {
        rules: Lottery,
        ownReceipt: true,
        view: () => LotteryRoom,
        skin: 'lottery',
        stop: '手里还捏着票，先收好。',
      },
    ],
    [
      'salvage',
      {
        rules: Salvage,
        ownReceipt: true,
        view: () => SalvageRoom,
        skin: 'salvage',
        stop: '东西还在秤上，收好再走。',
      },
    ],
    [
      'outpatient',
      {
        rules: Outpatient,
        ownReceipt: true,
        view: () => OutpatientRoom,
        skin: 'outpatient',
        stop: '还在门诊。先收好病历再走。',
      },
    ],
    [
      'teller',
      {
        rules: Teller,
        ownReceipt: true,
        view: () => TellerRoom,
        skin: 'teller',
        stop: '还有东西在柜台上。请先带好卡和单据。',
      },
    ],
    [
      'mobile',
      { rules: Mobile, ownReceipt: true, view: () => MobileRoom, skin: 'mobile', stop: '手机和线还在台上。' },
    ],
    ['bath', { rules: Bath, view: () => BathRoom, skin: 'bath', stop: '腕上还挂着柜牌，先穿鞋交牌。' }],
    [
      'waterpost',
      {
        rules: Waterpost,
        ownReceipt: true,
        view: () => WaterpostRoom,
        skin: 'waterpost',
        stop: '先带好东西，从亭子出去。',
      },
    ],
    [
      'hawker',
      { rules: Hawker, view: () => HawkerRoom, skin: 'hawker', stop: '摊上还有热食，先把手上的活交了。' },
    ],
    ['produce', { rules: Produce, view: () => ProduceRoom, skin: 'produce', stop: '手里有菜，先回到市场口。' }],
    ['kitchen', { rules: Stove, view: () => StoveRoom, skin: 'scullery', stop: '锅还在灶上。' }],
    [
      'retrofit',
      { rules: PowerBay, view: () => PowerBayRoom, skin: 'powerbay', stop: '电源工单还在台上，先收好线。' },
    ],
    [
      'transit',
      {
        rules: Transit,
        ownReceipt: true,
        view: () => TransitRoom,
        skin: 'transit',
        stop: '还在路上，先回到街边。',
      },
    ],
    [
      'pickup',
      { rules: Pickup, ownReceipt: true, view: () => PickupRoom, skin: 'pickup', stop: '先把包裹放回柜里。' },
    ],
    ['retail', { rules: Retail, view: () => RetailRoom, skin: 'retail', stop: '还在店里，先送回购物篮。' }],
    ['inn', { rules: Inn, view: () => InnRoom, skin: 'inn', stop: '还在旅店。先从前台出去。' }],
    ['motors', { rules: Motors, view: () => MotorsRoom, skin: 'motors', stop: '先把车场钥匙放回去。' }],
    [
      'airwave',
      { rules: Airwave, ownReceipt: true, view: () => AirwaveRoom, skin: 'airwave', stop: '先把旧票夹好。' },
    ],
    ['camp', { rules: Camp, view: () => CampRoom, skin: 'camp', stop: '先把车停稳。' }],
    [
      'forecourt',
      { rules: Forecourt, view: () => ForecourtRoom, skin: 'forecourt', stop: '还在补给站，把枪挂回去再走。' },
    ],
    ['bar', { rules: Mixology, view: () => BarRoom, skin: 'tavern', stop: '先把围裙交回去。' }],
    ['workshop', { rules: Workshop, view: () => WorkshopRoom, skin: 'workshop', stop: '手里的工具还没收。' }],
    ['galley', { rules: Galley, view: () => GalleyRoom, skin: 'galley', stop: '先把灶上的活交了。' }],
    ['dock', { rules: Dock, view: () => DockRoom, skin: 'loadingbay', stop: '货还在台上，先把尾门这趟活交清。' }],
    ['laundry', { rules: Laundry, view: () => LaundryRoom, skin: 'laundry', stop: '这筐衣服还没交。' }],
  ])
  const keys = [...rooms.keys()]
  const get = (key) => rooms.get(key)
  const active = (s) => keys.find((key) => (key === 'kitchen' ? s?.cooking : s?.[key + 'Shift']))
  function valid(s) {
    let count = Number(!!s.cooking)
    for (const [key, room] of rooms) {
      if (s[key + 'Shift'] !== undefined && ++count > 1) return false
      if (!room.rules.valid(s)) return false
    }
    return true
  }
  function clear(s) {
    delete s.cooking
    for (const key of keys) delete s[key + 'Shift']
  }
  const locations = [
    { id: 'teller', zone: 3, site: 1, icon: 'wallet', desc: '周转柜 · 代收 · 全天自助', start: 9, finish: 17 },
    {
      id: 'workshop',
      zone: 0,
      site: 1,
      icon: 'tool',
      job: '修车',
      desc: '验车报价 · 工位招工',
      start: 7,
      finish: 19,
    },
    { id: 'galley', zone: 1, site: 1, icon: 'food', job: '煎鱼', desc: '双灶煎鱼 · 点饭或接单' },
    {
      id: 'laundry',
      zone: 2,
      site: 1,
      icon: 'jacket',
      job: '洗护',
      desc: '自助洗护 · 配袜熨衣',
      start: 7,
      finish: 19,
    },
    {
      id: 'laundry',
      zone: 4,
      site: 2,
      icon: 'jacket',
      job: '洗护',
      desc: '自助洗护 · 配袜熨衣',
      start: 6,
      finish: 21,
    },
    { id: 'workshop', zone: 6, site: 1, icon: 'tool', desc: '验车报价 · 尾门检修', start: 6, finish: 16 },
  ]
  function site(zone, i) {
    if (Shangnanze.roles[zone]?.[i] === 'read')
      return { id: 'study', zone, site: i, icon: 'list', desc: Study.sign(zone) }
    if (Shangnanze.roles[zone]?.[i] === 'walk')
      return { id: 'hike', zone, site: i, icon: 'street', desc: '走步道 · 观景台拍照' }
    if (Shangnanze.roles[zone]?.[i] === 'bath')
      return { id: 'bath', zone, site: i, icon: 'jacket', desc: '拿牌换鞋 · 工装随洗' }
    if (Shangnanze.roles[zone]?.[i] === 'hotel')
      return { id: 'inn', zone, site: i, icon: 'hotel', desc: '看房 · 入住 · 退房' }
    if (Shangnanze.roles[zone]?.[i] === 'meal' && zone !== 1)
      return { id: 'galley', zone, site: i, icon: 'food', desc: Shangnanze.stalls[zone][0] + ' · 汤面' }
    return locations.find((r) => r.zone === zone && r.site === i)
  }
  function hours(s, r) {
    if (r.id === 'study') return Study.hours(W.visitPlan(s, r.zone, r.site))
    if (r.id === 'hike') return '全天免费'
    if (r.id === 'bath') {
      const p = W.visitPlan(s, r.zone, r.site)
      return p.reason || W.hm(p.start * 60) + '–' + W.hm(p.finish * 60) + ' · ¥' + p.fee + ' · ' + p.min + ' 分钟'
    }
    if (r.id === 'inn') {
      const q = Winter.lodging(s, r.zone)
      return q.covered ? '房卡至 ' + W.when(q.until) : q.open ? '全天 · ¥' + q.rate + ' 起租 24 小时' : q.reason
    }
    if (r.id === 'laundry' && r.zone === 4 && W.forecast(s).washClosed) return '水管抢修 · 暂停营业'
    if (r.id === 'galley') {
      const kitchen = Winter.kitchen(s, r.zone)
      if (kitchen.locked) return kitchen.reason
      const v = W.visitPlan(s, r.zone, r.site)
      return (r.zone === 1 ? '铁板 ' : '招牌菜 ') + W.hm(v.start * 60) + '–' + W.hm(v.finish * 60)
    }
    return W.hm(r.start * 60) + '–' + W.hm(r.finish * 60)
  }
  globalThis.Venues = Object.freeze({ get, active, valid, clear, site, locations, hours })
})()
