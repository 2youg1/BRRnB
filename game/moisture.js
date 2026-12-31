;(() => {
  'use strict'
  const { createMoisture } = require('../src/moisture.ts')
  const { model, hasBed, openBed } = require('../src/moisture-model.ts')
  const rules = createMoisture({
    get air() {
      return CabinAir
    },
    get fabrics() {
      return Fabrics
    },
    effects: (s) => globalThis.Outfit?.effects(s),
    packed: (s) => !!globalThis.Provisions?.packed(s, 'd05'),
    disconnect: (s) => Charging.disconnect(s),
    weather: (s) => W.weather(s),
  })
  const { meter, canCharge } = rules
  function view(s, { row, label, note, line }) {
    const c = meter(s)
    const buttons = c.actions
      .map((o) => row('cabin:' + o.id, o.title, o.detail, (o.fee ? '¥' + o.fee + ' · ' : '') + o.min + '分'))
      .join('')
    if (model(s) === 'none')
      return (
        label('手机接口') +
        line('充电口', c.socket) +
        buttons +
        (c.fault ? note('新湾数码 09:00–20:00 可检修。') : '')
      )
    const gear = Fabrics.gear(s)
    const parts = [
      gear.mesh && '隔潮网垫在下面',
      gear.cloth && '吸水布挂在门边',
      gear.pouch && '手机装了防潮袋',
    ].filter(Boolean)
    return (
      label('后视镜温湿表') +
      line('厢内空气', c.temp.toFixed(1) + '℃ · ' + Math.round(c.rh) + '%') +
      line('窗玻璃', c.window) +
      (s.door >= 4 ? note('尾门锁舌松了。') : '') +
      line('内饰软包', c.soft) +
      (hasBed(s) ? line(Fabrics.bed(s).name + (openBed(s) ? '' : ' · 收起'), c.bed) : '') +
      (Fabrics.coat(s).warmth ? line(Fabrics.coat(s).name, c.coat) : '') +
      line('手机', c.socket) +
      (parts.length ? note(parts.join('，') + '。') : '') +
      (!canCharge(s)
        ? note(c.fault ? '接口自检没过。新湾数码检修柜台 09:00–20:00 开放。' : '接口有水，暂时不能插线。')
        : '') +
      label('收拾车厢') +
      buttons +
      (hasBed(s) && c.bedding >= 1
        ? note('雨棚晾绳 08:00–16:00。烘被柜台 · 沿河老城 07:00–19:00 或东站广场 06:00–21:00，东站停水时歇业。')
        : '')
    )
  }

  globalThis.Moisture = { ...rules, view }
})()
