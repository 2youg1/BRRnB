;(() => {
  'use strict'

  const design = 5000
  const original = 1000
  const unitsPerMah = 240000
  const idlePerSecond = (unitsPerMah * 15) / 3600
  const wearPerThousand = 3
  const units = (mah) => Math.round(mah * unitsPerMah)
  const mah = (value) => value / unitsPerMah

  function battery(capacity) {
    return { capacity, charge: capacity, cycles: 0, fullCharges: 0, remainder: 0 }
  }

  function create() {
    return battery(original)
  }

  function replace(p) {
    return Object.assign(p, battery(design))
  }

  function available(p, tempC = 20) {
    if (!Number.isFinite(tempC)) throw new RangeError('手机温度无效')
    const fraction = Math.min(0.34, Math.max(0, (5 - tempC) * 0.008))
    const reserve = Math.round(units(p.capacity) * fraction)
    return Math.max(0, units(p.charge) - reserve)
  }

  function info(p, tempC) {
    const usable = available(p, tempC)
    const percent = usable ? Math.max(1, Math.round((100 * usable) / units(p.capacity))) : 0
    return {
      design,
      capacity: p.capacity,
      charge: p.charge,
      health: (p.capacity * 100) / design,
      percent,
      usable: mah(usable),
      locked: mah(units(p.charge) - usable),
      cycles: p.cycles,
      fullCharges: p.fullCharges,
    }
  }

  function use(p, amount, tempC) {
    if (!Number.isFinite(amount) || amount < 0) return false
    const cost = units(amount)
    if ((amount > 0 && !cost) || cost > available(p, tempC)) return false
    p.charge = mah(units(p.charge) - cost)
    return true
  }

  function idle(p, seconds, tempC) {
    if (!Number.isSafeInteger(seconds) || seconds < 0) throw new RangeError('待机时长无效')
    const spent = Math.min(available(p, tempC), seconds * idlePerSecond)
    p.charge = mah(units(p.charge) - spent)
    return mah(spent)
  }

  function fill(p, percent = 100) {
    if (!Number.isInteger(percent) || percent <= 0 || percent > 100) return false
    const capacity = units(p.capacity)
    const charge = units(p.charge)
    if (charge >= Math.round((capacity * percent) / 100)) return false
    const budget = capacity * 1000 + charge * wearPerThousand + p.remainder
    const nextCapacity = Math.min(capacity - 1, Math.round((budget * 100) / (100000 + percent * wearPerThousand)))
    const nextCharge = Math.round((nextCapacity * percent) / 100)
    if (nextCharge <= charge) return false
    p.remainder = budget - nextCapacity * 1000 - nextCharge * wearPerThousand
    p.capacity = mah(nextCapacity)
    p.charge = mah(nextCharge)
    p.cycles++
    if (percent === 100) p.fullCharges++
    return true
  }

  function topUp(p, mahIn) {
    if (!Number.isSafeInteger(mahIn) || mahIn < 1) return false
    if (p.charge + mahIn >= p.capacity) return fill(p)
    const wear = units(mahIn) * wearPerThousand - p.remainder
    const next = units(p.capacity) - Math.round(wear / 1000)
    if (next <= units(p.charge + mahIn)) return fill(p)
    p.remainder = Math.round(wear / 1000) * 1000 - wear
    p.capacity = mah(next)
    p.charge = mah(units(p.charge) + units(mahIn))
    p.cycles++
    return true
  }
  const warmed = (s) => s.mode === 'office' || s.warmUntil > s.t
  const insulation = (s) => 1.4 * (globalThis.Moisture?.coat(s) ?? (s.items?.jacket ? 5 : 0))
  const valid = (s) =>
    s.handset === undefined ||
    (!!s.handset &&
      Number.isSafeInteger(s.handset.at) &&
      s.handset.at >= 0 &&
      s.handset.at <= s.t &&
      Number.isFinite(s.handset.temp) &&
      s.handset.temp >= -65 &&
      s.handset.temp <= 65)

  function surroundings(s, outside) {
    if (warmed(s)) return [18, 0]
    if (s.labor === 'drive') {
      const draft = (s.door >= 4 ? 3 : 0) + (s.cabin?.vent ? 2 : 0)
      const cabin = s.cabin?.temp ?? outside
      return [Math.max(8, Math.min(19, outside + 21)) - draft, cabin < 0 ? 23 : 13]
    }
    if (s.asleep || s.parked) {
      if (s.lodging === 'hotel') return [18, 14]
      const cabin = s.cabin?.temp ?? outside
      const covered = s.asleep ? !s.freezing : s.warming
      const heat = s.lodging === 'heat' ? 7 : s.lodging === 'berth' ? 39 : 0
      const layers = insulation(s) + (globalThis.Moisture?.warmth(s) || 0) * 0.6
      const target = cabin + layers + heat
      return [Math.min(18, covered ? Math.max(8, target) : target), 32]
    }
    if (s.warming || s.reading || s.labor === 'inside' || (!s.labor && s.inside)) return [18, 14]
    const coat = insulation(s)
    return [Math.min(32, outside + coat), 14 + coat * 1.45]
  }

  function temperature(s, outside) {
    if (warmed(s)) return 18
    const current = s.handset?.at === s.t ? s.handset.temp : outside(s) + insulation(s)
    return Math.round(current * 10) / 10
  }

  function advance(s, seconds, outside, drain = 1) {
    const air = outside(s)
    const [target, tau] = surroundings(s, air)
    let temp = warmed(s) ? 18 : s.handset?.at === s.t ? s.handset.temp : air + insulation(s)
    let dt
    for (let passed = 0; passed < seconds; passed += dt) {
      dt = Math.min(seconds - passed, 300 - ((s.t + passed) % 300))
      const half = tau ? Math.exp(-dt / (120 * tau)) : 0
      const middle = target + (temp - target) * half
      idle(s.p, dt * drain, middle)
      temp = target + (middle - target) * half
    }
    s.handset = { at: s.t + seconds, temp }
  }

  function context(s) {
    if (s.warmUntil > s.t) return '暖意能留到 ' + W.clock(s.warmUntil) + ' 左右，之后机身会慢慢变凉。'
    const temp = temperature(s, W.temperature)
    const [target] = surroundings(s, W.temperature(s))
    if (target - temp >= 3) return '机身还凉着。留在暖处，等电量慢慢回到屏幕上。'
    if (temp - target >= 3) return '机身还留着余温。再吹一阵冷风，可用电量会往下掉。'
    return temp < 5 ? '进屋、坐进开着暖风的驾驶室，或把手机放进内袋。' : '现在能用上电芯里的全部余电。'
  }

  const api = Object.freeze({
    create,
    info,
    use,
    idle,
    fill,
    topUp,
    replace,
    valid,
    temperature,
    advance,
    context,
  })
  globalThis.Power = api
  if (typeof module !== 'undefined' && module.exports) module.exports = api
})()
