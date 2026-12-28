;(() => {
  'use strict'

  function outcome(s, api, labor, hours) {
    const copy = structuredClone(s)
    copy.inside = labor ? null : { zone: copy.loc }
    if (labor) copy.labor = labor
    const samples = []
    function take() {
      const f = Physiology.fatigue(copy)
      samples.push({
        at: api.clock(copy.t),
        fatigue: Math.round(f.fatigue),
        sleepy: Math.round(f.sleepy),
        chill: Math.round(copy.chill || 0),
        ...Exposure.indicators(copy),
      })
    }
    take()
    let until = ''
    for (let i = 0; i < hours && copy.mode === 'city'; i++) {
      if (labor && Exposure.warning(copy)) {
        until = api.clock(copy.t) + ' 要中断。' + Exposure.warning(copy)
        break
      }
      Frost.turn(copy)
      api.advance(copy, 60, labor ? 'workMinutes' : undefined)
      take()
    }
    const rows = api
      .condition(copy, 3)
      .concat(Metabolism.observe(copy), Rhinitis.observe(copy))
      .sort((a, b) => b.level - a.level)
    const f = Physiology.fatigue(copy)
    const alert = copy.failure ? '这段时间身体可能撑不住。' : until || rows.find((r) => r.level >= 3)?.detail
    return {
      samples,
      until: api.clock(copy.t),
      alert,
      wet: Math.round(copy.physio?.wet || 0),
      chill: Math.round(copy.chill || 0),
      fatigue: Math.round(f.fatigue),
      sleepy: Math.round(f.sleepy),
    }
  }
  function lodging(s, api, vent) {
    const copy = structuredClone(s)
    const c = Moisture.ensure(copy, api)
    c.vent = vent
    const plan = Repose.project(copy, api, 480)
    return {
      water: Math.round(c.water),
      frost: Math.round(Moisture.frozen(c)),
      wet: Math.round(c.bedding),
      penalty: Moisture.penalty(copy),
      cold: plan.cold,
      interruption: plan.airWake || '',
      airRisk: copy.ending === 'air',
      at: api.clock(copy.t),
      failed: !!copy.failure,
    }
  }
  function project(s, k, api) {
    if (api.instrument(s, k) !== 3) return null
    if (k === 'body') {
      const hours = Math.min(4, Math.floor((api.end - s.t) / 3600))
      if (!hours) return null
      const outside = outcome(s, api, 'outside', hours)
      const inside = outcome(s, api, 'inside', hours)
      const rest = outcome(s, api, null, hours)
      const advice =
        outside.alert ||
        inside.alert ||
        (Metabolism.strain(s) > 0.23 ? Metabolism.advice(s) : '') ||
        (outside.wet > inside.wet + 9
          ? '接露天班前把干衣服留在车上，收工先换衣。'
          : outside.chill > inside.chill + 15
            ? '两处工时相同。今天选室内，可以少挨一阵冷风。'
            : outside.fatigue > rest.fatigue + 20
              ? '下一班会明显消耗余力。把赶路和吃饭的时间留出来。'
              : '暂时没有突出的负担。开班前看看能在哪里接水。')
      return { hours, outside, inside, rest, advice }
    }
    if (k !== 'info' || Garage.model(s) === 'none') return null
    const open = lodging(s, api, true),
      shut = lodging(s, api, false)
    const advice =
      CabinAir.warning(s, 480) ||
      (open.airRisk || shut.airRisk
        ? '货棚排烟有危险。离车求助，另找泊位。'
        : open.interruption ||
          shut.interruption ||
          (open.failed || shut.failed
            ? '先照顾身体，恢复后再看泊位。'
            : shut.cold
              ? '这套铺盖挡不住后半夜的冷。看看供暖余电和附近的空房。'
              : open.cold
                ? '留缝会多散热。换处背风的泊位，先检查暖器和排风。'
                : open.water + 10 < shut.water
                  ? '留缝能减少窗边的水和霜。收车前摸一摸被角。'
                  : '两种做法的水霜总量相近。留意排风和窗槽。'))
    return { open, shut, advice }
  }
  function view(s, k, { label, line, note }) {
    if (k !== 'info') return ''
    const p = W.project(s, k)
    if (!p) return ''
    let html =
      label('Ultra　·　车宿推演') +
      note('按当前铺法试睡八小时。遇到警报或停热提前结束，未计车声和挪车。') +
      line('风口', '水 / 霜（克） · 寝具')
    for (const [name, r] of [
      ['关闭', p.shut],
      ['留缝', p.open],
    ]) {
      html += line(
        name + ' · ' + r.at + (r.interruption ? ' 中断' : r.cold ? ' 易冻醒' : ''),
        r.water - r.frost + ' / ' + r.frost + '　' + Moisture.dryName(r.wet)
      )
    }
    html += line('留缝时', ['没有穿堂风', '有点漏风', '风往里灌', '很难挡住风'][p.open.penalty])
    return '<div class="prediction">' + html + note(p.advice) + '</div>'
  }
  globalThis.Projection = { project, view }
})()
