import type { WorldState as State } from './state'
import { required } from './garage-state.ts'
import type { RoadArtApi } from './road-art'
import { clock } from './calendar.ts'
import type { AIAccountApi } from './ai-account'
import type { RoadWeather } from './driving'
type Dependencies = {
  AIAccount: AIAccountApi
  W: { weather(s: State): RoadWeather; power(s: State): { percent: number } }
  AskDesk: { avatar(key: string): string; banPicture(): string; mailLink(s: State): string }
  RoadArt: RoadArtApi
  Eviction: { view(s: State): string }
  Icon: (k: string) => string
}
type Ui = { act: (...args: string[]) => string; icon: (...args: string[]) => string }
type Portrait = (frame?: number) => string

export function createArrival(deps: Dependencies) {
  const actions = {
    morning: '拿钥匙上班',
    commute: '到厂',
    meeting: '听他往下说',
    agenda: '看留任名单',
    roster: '看离职名单',
    result: '抱箱回工位',
    kick: '装车回家',
    return: '下车',
    door: '刷工牌',
    locked: '打给新同事',
  }
  const lines = {
    morning: '还剩半片吐司，回来再吃。',
    commute: '八点半开会。还好，赶得上。',
    meeting: '今年降本增效。先欢迎两位新同事。',
    agenda: '这次要裁掉一半人。各位放心，我也算在里面。',
    roster: '他确实算在里面。分母里。',
    result: '小万递来的纸箱上，早就写好了我的名字。',
    kick: '总务说，最后一件他帮我搬。',
    return: '回家把箱子往墙角一搁，先睡一觉。',
    door: '钥匙转不动。早上出门还好好的啊。',
    locked: '那半片吐司倒是续住了。……我今晚睡哪儿？',
  }
  const dots = (n: number) =>
    Array.from(
      { length: n },
      (_, i) => '<i style="--i:' + i + ';left:' + ((i * 37) % 100) + '%;top:' + ((i * 71) % 100) + '%"></i>'
    ).join('')
  function morning() {
    return (
      '<div class="ob-room" role="img" aria-label="早晨的三号公寓。窗外是码头，桌上剩着吐司。"><div class="ob-window">' +
      dots(25) +
      '</div><div class="ob-sun">' +
      dots(34) +
      '</div><div class="ob-cup">' +
      [0, 1, 2].map((n) => '<i style="--i:' + n + '"></i>').join('') +
      '</div><i class="ob-chave"></i><b class="ob-clock">8:03</b></div>'
    )
  }
  function staffBar(title: string, prior: number, kept: number, delay: number) {
    const employees = Array.from(
      { length: prior },
      (_, i) => '<i' + (i < kept ? '' : ' class="ob-empty" style="--i:' + (prior - i) + '"') + '></i>'
    ).join('')
    return (
      '<div class="ob-team" style="--pause:' +
      delay +
      's"><b>' +
      title +
      '</b><span>' +
      employees +
      '</span><strong>' +
      prior +
      ' → ' +
      kept +
      '</strong></div>'
    )
  }
  function meeting(s: State, portrait: Portrait) {
    const phase = required(s.prologue)
    const pages: Record<string, string> = {
      meeting:
        '<div class="ob-title">降本增效动员大会</div><div class="ob-hires">' +
        ['c', 'm']
          .map((k) => {
            const { name, persona } = deps.AIAccount.status(s, k)
            return '<div>' + deps.AskDesk.avatar(k) + '<span><b>' + name + '</b>' + persona + '</span></div>'
          })
          .join('') +
        '</div><small>企业服务　／　即日起全员接入</small>',
      agenda:
        '<b class="ob-cut">员工清退比例</b><strong class="ob-percent">50<span>%</span></strong><small>全体员工　48 人　→　24 人</small>',
      roster:
        '<b>人员调整明细</b><div class="ob-staff">' +
        staffBar('经理及以上', 23, 23, 0) +
        staffBar('其余员工', 25, 1, 0.22) +
        '</div><small>留任员工　／　小万</small>',
      result:
        '<b>离职交接　·　24 人</b><div class="ob-thanks">' +
        portrait(0) +
        '<b>享平</b><span>等 24 人</span></div><small>请于 10:00 前清空工位</small>',
    }
    const n = Object.keys(pages).indexOf(phase) + 1
    return (
      '<div class="ob-conference"><div class="ob-wall"><div class="ob-projector"><header><span>北岸精工</span><i></i><span>总经理室　0' +
      n +
      ' / 04</span></header><div class="ob-slide">' +
      pages[phase] +
      '</div></div><div class="ob-shaft">' +
      dots(24) +
      '</div></div></div>'
    )
  }
  function lock() {
    return '<div class="ob-lock" role="status"><div class="ob-reader"><span>北岸精工　/　住宅门禁</span><b>03</b></div><div class="ob-scan"><div class="ob-pass"><i></i><b>享平</b><span>职工一卡通</span></div><i></i></div><div class="ob-reject"><small>员工宿舍　·　已退租</small><strong>查无此住户</strong><span>屋内物品仅限住户领取</span></div></div>'
  }
  function call(s: State, ui: Ui, portrait: Portrait) {
    const reply = s.prologue === 'reply'
    const dragon = deps.AIAccount.status(s, 'c')
    const lady = deps.AIAccount.status(s, 'm')
    const countdown = '<span class="ob-expiry">零点到期 ' + deps.AIAccount.countdown(s) + '</span>'
    const header =
      '<div class="ob-status"><time>' +
      clock(s.t) +
      '</time><i></i><span>' +
      deps.W.power(s).percent +
      '%</span></div>'
    const phone = reply
      ? '<div class="ob-mobile">' +
        header +
        '<div class="ob-line">问津　/　' +
        dragon.name +
        '</div>' +
        deps.AskDesk.avatar('c') +
        '<strong>' +
        dragon.persona +
        '</strong>' +
        countdown +
        '</div>'
      : '<div class="ob-mobile ob-pair">' +
        header +
        '<div class="ob-line">问津　/　双人通话</div>' +
        '<div class="ob-lines"><div>' +
        deps.AskDesk.avatar('c') +
        '<strong>' +
        dragon.persona +
        '</strong><b>' +
        dragon.name +
        '</b></div><div>' +
        deps.AskDesk.avatar('m') +
        '<strong>' +
        lady.persona +
        '</strong><b>' +
        lady.name +
        '</b></div></div><small>两份订阅均已开通</small></div>'
    const bleep = '<span class="ob-bleep" role="img" aria-label="消音">**</span>'
    const shout =
      '<div class="ob-shout">' +
      portrait() +
      '<div><small>享平</small><p>我' +
      bleep +
      '连宿舍都进不去了！</p>' +
      '<p><span>你们这俩' +
      bleep +
      '，</span><span>凭什么抢我的工作？！</span></p></div></div>' +
      '<div class="ob-choices">' +
      ui.act('opening:call', '冲着手机吼出来' + deps.Icon('arrow'), 'ob-next gold') +
      '</div>'
    const answer =
      '<div class="ob-hangup">' +
      deps.AskDesk.banPicture() +
      '<div><small>' +
      lady.persona +
      ' · ' +
      lady.name +
      '</small>' +
      deps.AskDesk.mailLink(s) +
      '</div></div>' +
      '<div class="ob-answer"><small>' +
      dragon.persona +
      '　·　' +
      dragon.name +
      '</small><p>我是今天入职的。可那份裁员名单，我也是头一回听说。</p>' +
      '<p>享平，你还站在门外吗？先回车里吧。我能查到附近的活儿，还有今晚能停车过夜的地方。</p></div>' +
      '<div class="ob-choices">' +
      ui.act(
        'opening:reply',
        '听听她的建议' + deps.Icon('arrow'),
        'ob-next gold',
        'aria-label="听听她的建议，开始新手教程"'
      ) +
      ui.act('opening:skip', '不用了，跳过教程', 'ob-decline') +
      '</div>'
    return (
      '<div class="ob-conversation">' +
      phone +
      '<div class="ob-exchange">' +
      (reply ? answer : shout) +
      '</div></div>'
    )
  }
  function view(s: State, ui: Ui, portrait: Portrait) {
    const p = required(s.prologue)
    const outbound = p === 'commute'
    const driving = outbound || p === 'return'
    const calling = p === 'call' || p === 'reply'
    const home = p === 'door' || p === 'locked' || calling
    const slide = ['meeting', 'agenda', 'roster', 'result'].includes(p)
    const location = driving
      ? outbound
        ? '北岸桥　→　精工厂'
        : '里巷　→　三号公寓'
      : home || p === 'morning'
        ? '三号公寓'
        : p === 'kick'
          ? '北岸精工　·　正门'
          : '北岸精工 · 三楼'
    const top =
      '<div class="ob-top"><div><b>' +
      clock(s.t) +
      '</b><span>' +
      location +
      '</span></div><div>' +
      (p === 'locked' || p === 'reply' ? '' : ui.act('opening:skip', '跳过演出', 'ob-skip')) +
      ui.icon('nav:settings', 'pause', '暂停与设置') +
      '</div></div>'
    if (calling) return '<section class="opening ob-call ob-home">' + top + call(s, ui, portrait) + '</section>'
    const drawing =
      p === 'morning'
        ? morning()
        : slide
          ? meeting(s, portrait)
          : p === 'kick'
            ? deps.Eviction.view(s)
            : driving
              ? deps.RoadArt.view(s, {
                  from: outbound ? '三号公寓' : '精工厂',
                  to: outbound ? '精工厂' : '三号公寓',
                  weather: deps.W.weather(s),
                  bridge: outbound,
                })
              : p === 'locked'
                ? lock()
                : '<i class="ob-lamp"></i>'
    const next = ui.act(
      'opening:' + p,
      actions[p] + deps.Icon('arrow') + (driving ? '<i class="ob-drive"></i>' : ''),
      'ob-next gold'
    )
    const tag =
      p === 'morning' ? '上南泽市　·　2030 年 11 月 12 日' : p === 'meeting' || p === 'agenda' ? '总经理' : '享平'
    const reaction = ['morning', 'roster', 'result', 'return', 'door', 'locked'].includes(p) ? portrait() : ''
    const line = p === 'locked' && s.bed === 'roll' ? '那半片吐司倒是续住了。……幸好睡袋在车上。' : lines[p]
    const foot =
      '<div class="ob-story">' +
      reaction +
      '<div class="ob-words"><small>' +
      tag +
      '</small><span>' +
      line +
      '</span></div>' +
      next +
      '</div>'
    return (
      '<section class="opening ob-' +
      p +
      (driving ? ' ob-road' : '') +
      (home ? ' ob-home' : '') +
      '">' +
      drawing +
      top +
      foot +
      '</section>'
    )
  }
  return Object.freeze({ view })
}
export type ArrivalApi = ReturnType<typeof createArrival>
