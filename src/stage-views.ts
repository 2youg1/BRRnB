import type { WorldState as State } from './state'
import type { Issue } from './incidents'
import { missedCall } from './freight-call.ts'
import type { BrowserGame } from './browser'
import type { PlaySession } from './play-session'
import type { CityViews } from './city-views'
import { cash, fee, act, icon, row, tag, line, note, label, primary, timeLeft } from './ui-kit.ts'
export function createStageViews(game: BrowserGame, session: PlaySession, cityViews: CityViews) {
  const {
    AIAccount,
    Academy,
    Arrival,
    Atlas,
    CatView,
    Coda,
    Desk,
    Exposure,
    Expressions,
    Faces,
    Frost,
    Incidents,
    Kitbag,
    Masthead,
    Pressures,
    Rhinitis,
    Trades,
    W,
    Icon: I,
  } = game
  const { when, day, clock, date, power, hm } = W
  const holidays: Readonly<Partial<Record<number, string>>> = W.holidays
  const { cfg, slot } = session
  const { ui, town, ribbonLink, battery } = cityViews
  const heroPhoto = (id?: number, role?: Parameters<typeof Expressions.photo>[2]) =>
    Expressions.photo(session.playing(), id, role)
  function card() {
    const s = session.playing()
    const observation =
      s.rhinitis && s.rhinitis.burden >= 33 && Frost.sensation(s) < 3
        ? Rhinitis.symptom(s.rhinitis)
        : Exposure.status(s)
    return act(
      'nav:vitals',
      heroPhoto() + '<span><b>享平　·　' + clock(s.t) + '　身体观察</b><small>' + observation + '</small></span>',
      'mood'
    )
  }
  function title() {
    return (
      '<div class="corner controls">' +
      icon('sound', cfg.sound ? 'sound' : 'mute', cfg.sound ? '关闭音乐' : '开启音乐') +
      icon('full', 'full', '全屏') +
      '</div>' +
      Masthead.view(slot.value, { act, I })
    )
  }
  function hud(s: State) {
    const today = day(s)
    const m = date(s.t),
      w = W.weather(s)
    return (
      '<div class="hud"><div class="hudblock">' +
      (s.mode === 'office' ? '<button class="calendar" data-go="nav:history">' : '<div class="calendar">') +
      '<b class="watch">' +
      clock(s.t) +
      '</b><span class="date">' +
      m.md +
      ' ' +
      m.week +
      '<br>第 ' +
      today +
      ' 天 ' +
      (holidays[today] || '') +
      '</span>' +
      (s.mode === 'office' ? '</button>' : '</div>') +
      act(
        'nav:weather',
        I(w.sky === '晴' ? 'sun' : w.sky === '多云' ? 'cloud' : 'snow') +
          '<span>' +
          Math.round(w.temp) +
          '°C<small>' +
          w.sky +
          '</small></span>',
        'temp',
        'aria-label="街区气象"'
      ) +
      '</div>' +
      '<div class="rightside">' +
      act(s.mode === 'city' ? 'nav:wallet' : 'nav:receipts', I('wallet') + cash(s.l.cash), 'money') +
      (s.mode === 'city' ? act('nav:phone', battery(), 'money') : '') +
      icon('nav:settings', 'pause', '暂停与设置') +
      '</div></div>'
    )
  }
  function porch() {
    const s = session.playing()
    if (s.prologue) return Arrival.view(s, ui, heroPhoto)
    return (
      '<div class="porch-line">' +
      icon('nav:radio', 'sound', '车载电台') +
      act('depart', I('back') + '离开', 'glass') +
      '</div>'
    )
  }
  function office() {
    const s = session.playing()
    return (
      hud(s) +
      Desk.view(s, ui) +
      Arrival.scene(s, heroPhoto, Object.keys(s.items)) +
      '<div class="leave">' +
      act('nav:items', '离职箱 ' + I('box'), 'glass') +
      act('leave', '封箱离开 ' + I('arrow'), 'gold') +
      '</div></div>'
    )
  }
  const stationIcon =
    '<svg viewBox="0 0 24 24" class="icon" aria-hidden="true" fill="currentColor"><path d="M3 9h3v7H3zM8 4h3v17H8zM13 7h3v11h-3zM18 10h3v5h-3z"/></svg>'
  function incident(s: State, e: Issue) {
    let text = e.body
    if (!e.major) {
      const checkIn = e.type === 'paper' ? Incidents.paper(s) : null
      text += checkIn
        ? ' 首次装货或理货多等 ' + e.delay + ' 分钟，持工牌签到只需 ' + checkIn.delay + ' 分钟。'
        : ' 额外用时 ' + e.delay + ' 分钟。'
    }
    const remedy =
      e.type === 'tire'
        ? row('workshop:call:' + e.key, e.remedy, '联系流动师傅 · 共 ' + e.min + ' 分钟', fee(e.price), 'tool')
        : row('resolve:' + e.key + ':cash', e.remedy, e.min + ' 分钟', fee(e.price))
    const repair =
      e.major && e.tool ? row('resolve:' + e.key + ':self', '自己动手修理', '工具箱 · 155 分钟', '', 'tool') : ''
    return (
      '<article>' +
      label(e.title) +
      tag(e.major ? date(e.at).md + ' 起' : '今天') +
      note(text) +
      remedy +
      repair +
      '</article>'
    )
  }
  function incidents(list?: readonly Issue[]) {
    const s = session.playing()
    return (
      Pressures.view(s, ui) +
      (list ?? W.issues(s)).map((e) => incident(s, e)).join('') +
      primary('close', '先这样过')
    )
  }
  function currentTask(s: State) {
    if (s.bench || s.shift) {
      const name = s.bench?.job.name || (s.shift?.academy ? Academy.plan(s).name : Trades.all[s.loc].name)
      return act('nav:shift', I('clock') + name + ' · 继续当班' + I('arrow'), 'activejob')
    }
    if (s.job) {
      const instruction = s.loaded
        ? '去交付'
        : missedCall(s, power(s).usable)
          ? '未接来电'
          : hm(s.job.close * 60) + ' 前到场'
      return act('nav:job', I('box') + s.job.name + '　' + instruction + I('arrow'), 'activejob')
    }
    if (s.parcel) {
      const face = Faces.all[s.parcel.id]
      if (face?.kind === 'errand')
        return act(
          'nav:person:' + s.parcel.id,
          I('box') + face.parcel + ' · ' + when(s.parcel.until) + ' 前',
          'activejob'
        )
    }
    return CatView.map(s, ui)
  }
  function city() {
    const s = session.playing()
    const left = !s.phoneOff && power(s).usable && AIAccount.countdown(s)
    const since = s.t - W.D
    const unread =
      Pressures.recent(s, Math.max(0, since)) ||
      W.pressures(s).some((e) => e.at > since) ||
      W.issues(s).some((e) => e.at > since)
    return (
      hud(s) +
      '<div class="field-tools">' +
      Kitbag.feelings(s, { act, I }) +
      Atlas.key('pin') +
      act('nav:maptools', I('list') + '更多' + (unread ? '<i class="journal-dot"></i>' : ''), 'map-more') +
      '</div>' +
      Atlas.view(s) +
      '<div class="bottom">' +
      currentTask(s) +
      '<div class="dock">' +
      [
        ['area:' + s.loc, 'street', '街边'],
        ['cargo', 'truck', '货厢'],
        ['phone', 'phone', '手机'],
        ['items', 'pack', '随身'],
        ['rest', 'night', '睡觉'],
      ]
        .map(([a, i, t]) =>
          act(
            'nav:' + a,
            I(i) +
              '<span>' +
              t +
              '</span>' +
              (a === 'phone' && left ? '<time class="ai-remaining">' + left + '</time>' : ''),
            'dockbtn',
            a === 'phone' && left
              ? 'aria-label="手机，CloseSI 距零点到期还有 ' + left + '" title="大白龙 · 距零点到期 ' + left + '"'
              : ''
          )
        )
        .join('') +
      '</div></div>' +
      '<div class="radiolink">' +
      act('nav:radio', stationIcon + '<span id="playing">车载电台</span>', 'radioBtn') +
      '</div>' +
      '<div class="cornerTools">' +
      Atlas.key() +
      icon('nav:time', 'street', '打发时间') +
      act(
        'nav:history',
        I('list') + (unread ? '<i class="journal-dot"></i>' : ''),
        'icon-btn',
        'aria-label="日记" title="日记"'
      ) +
      '</div>'
    )
  }
  function ending() {
    const s = session.playing()
    return Coda.view(s, { act, line, I, cash, timeLeft, town, ribbonLink, note })
  }
  return { card, city, ending, heroPhoto, incidents, office, porch, title }
}
export type StageViews = ReturnType<typeof createStageViews>
