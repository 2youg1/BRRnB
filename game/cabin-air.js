;(() => {
  'use strict'
  function panel(s) {
    const vent = s.cabin?.vent ? '留缝' : '关闭'
    const heater = s.retrofit?.installed?.unit
      ? { off: '关机', night: '仅睡时', auto: '自动' }[s.retrofit.mode]
      : '未安装'
    const supply = s.retrofit?.installed?.cell ? HousePower.status(s).name || '电源座' : '无电源座'
    return {
      heater,
      vent,
      supply,
      notice: '',
      level: 0,
      metrics: [],
      actions: [{ go: 'nav:retrofit', title: '驻车改造', detail: '暖器和驻车电池', value: '查看' }],
    }
  }
  globalThis.CabinAir = Object.freeze({ panel })
})()
