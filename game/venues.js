;(() => {
  'use strict'
  const { registerVenues } = require('../src/venues.ts')
  const registry = registerVenues(globalThis)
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
  globalThis.Venues = Object.freeze({ ...registry, site, locations, hours })
})()
