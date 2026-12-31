import { D, H, end, clock, minute as minuteOfDay, day as today } from './calendar.ts'
import { assertRule as assert } from './rejection.ts'
import type { SeedApi } from './state'
import type {
  WorkState as State,
  AcademyPunch,
  AcademyShift,
  WorkUi as Ui,
  WorkApi as Api,
  WorkServices,
  Listing,
  Review,
} from './work-state'
type Services = WorkServices & {
  WorldSeed: SeedApi
  Dispatch: { batch(s: State, z: number, kind: string): Listing; explain(item: Listing): string }
  Admission: {
    site(
      s: State,
      j: { zone: number; start: number; finish: number; listing: Listing; academy: boolean; until: number }
    ): Review
    card(q: Review): string
  }
}
export function createAcademy(services: Services) {
  const name = 'A·1 学院夜班保安'
  const zone = 8
  const site = 3
  const start = 20
  const finish = 22
  const commands = ['academy', 'patrol']
  const base = 176
  const overtime = 24
  const patrols = [
    [
      '无人看台',
      '田径场的电子计时牌还在走。跑道上有一行脚印，从终点线出发，绕过主席台，在离起点三步的地方断了。',
      '把时间记到巡更簿上',
      '天亮，体育老师拿铅笔补上了最后三步。“这是我的脚印。孩子给我买了计步器，差三步就达标。”',
      '等早班来，一起找最后三步',
      '看台底下藏着一块练跳远用的软垫。垫子一掀，两串猫爪印并排冲过终点。',
    ],
    [
      '黑板值日',
      '一楼教室黑板上写着“今天还剩”。粉笔断在最后一笔，底下的数字已经擦得只剩一层白雾。',
      '把断粉笔收进盒里',
      '校工打开门，小半截粉笔正好滚到手里。他在那行字下边写了个大大的“早”。',
      '和早班校工一起擦黑板',
      '第一遍用湿布，第二遍用干布。天快亮时，旧字又透了出来。“今天还剩三个橘子，在讲台底下。”',
    ],
    [
      '迟到的春天',
      '校门口有个退回的包裹，外头画了朵向日葵。寄件日期是去年三月，收件人一栏只有“高一春游筹备组”。',
      '搁在收发室的旧件格',
      '你往里推了推，里头还有张去年的郊游合影。一排雨伞下面，人人举着一朵纸花。',
      '陪早班核对去年班级册',
      '教务员认得那朵花。“升高二了。”她换了张新标签，在春游两个字上画了把小小的伞。',
    ],
    [
      '按分钟收费的月亮',
      '天文台的圆顶安安静静。门口的电子牌亮着“本月观星时长已用完”。你把脸贴到门卫室玻璃上，刚好看见整座山。',
      '在窗边接着写巡夜记录',
      '巡更簿上原本只留了晴、阴、雨、雪四个方格。你在最后一格旁边添了一枚圆圈。',
      '陪早班拆旧海报，露出西窗',
      '西窗的玻璃比东窗厚一点。月亮快落下去的时候，山尖上多出一个极淡的重影。两个月亮，账单还是零。',
    ],
    [
      '半份广播',
      '操场喇叭发出一声很轻的咳嗽。值班室的旧收音机收到一小段校庆录音，念到第一届毕业生名单就回到开头。',
      '按下停机键，登记故障',
      '天一亮，维修单上多了一行字。“机器没坏，磁带就这么长。另一半名单在背面。”',
      '留到晨播员到岗，帮着翻面',
      '背面先响起几秒钟掌声。第一位毕业生的名字刚念完，门外来送牛奶的人应了一声“到”。',
    ],
    [
      '小卖部的吊秤',
      '门卫室的暖水壶旁有一张便条。“替我看看秤还在不在。”从这里望过去，小卖部已经拆成一片平地。',
      '在便条上画一张现状图',
      '早班把那张图折起来，夹到旧通讯录里。夹页上印着五位数的电话号码。',
      '等老师傅来，陪他走一圈',
      '他从梧桐树后摸到一只锈钩子。那台秤以前挂在这儿，放学时也给孩子们称书包。',
    ],
    [
      '雪地里的合影',
      '校史墙上的毕业照少了一个人。仔细一看，原来有个人站得太靠边，被铝框压住了半张脸。照片上每个人都穿着厚棉袄。',
      '记下相框的编号',
      '清早，档案老师拿尺来量。你一指照片，她就笑了。“怪不得我妈一直说，没看见我。”',
      '等档案老师来，一起把照片移正',
      '照片平移了两厘米。最左边多出一位穿棉袄的姑娘，最右边少了半根烟囱。',
    ],
    [
      '风从哪一年吹来',
      '一只细长的纸飞机落在门卫室窗台上。纸背印着一道地理题，问冬季盛行风向。备选答案有四个，它一个也没圈。',
      '夹进巡更簿的空白页',
      '交班时你把簿子合上，又把翘起来的机翼理平。纸尖正指着窗外的西北角。',
      '陪早班把操场上的纸飞机收齐',
      '一共七架，全是同一道题。叠法各有不同。老师傅把它们排在暖气片上，像一支正在候飞的小机队。',
    ],
  ]
  const secret = [
    '第零节课',
    '你的笔落进值班桌的夹层。摸出来时，多了一份手抄课表。第一栏写着“第零节，放学以后”，任课人有早班门卫、送菜师傅，还有一位没填名字的司机。',
    '在司机那一栏写“认路”',
    '早班把小纸条收好。几天的巡更记录合在一起，倒真像一张从山顶一路开回港口的地图。',
    '等早班到，讲一遍空车怎么回家',
    '老师傅听完，在课表上写了两个字，“随车”。门口的校车正好打着火，挡风玻璃上慢慢擦出两道扇形。',
  ]
  const records = (s: State) => (s.punches || []).filter((p): p is AcademyPunch => !!p.academy && p.zone === zone)
  const scene = (p: { episode: number }) => (p.episode === patrols.length ? secret : patrols[p.episode])
  function episode(s: State, done: number) {
    if ((done + 1) % 9 === 0) return patrols.length
    return (
      ((services.WorldSeed.at(s.seed, 0, 'academy.rotation') >>> 0) + done - Math.floor(done / 9)) %
      patrols.length
    )
  }

  function canDoze(s: State) {
    const p = records(s).at(-1)
    return (
      !!p &&
      s.mode === 'city' &&
      !s.shift &&
      !s.loaded &&
      p.day + 1 === today(s) &&
      s.t >= p.at &&
      s.lastRest < p.at &&
      minuteOfDay(s) >= 360 &&
      minuteOfDay(s) < 840 &&
      s.t + 6 * H <= end
    )
  }

  function plan(s: State) {
    const day = today(s)
    const done = records(s).length
    const minute = minuteOfDay(s)
    const first = (day * D + H / 2 - s.t) / 60
    const weather = services.W.forecast(s).storm ? 18 : 0
    const early = Math.floor(Math.max(0, finish * 60 - Math.max(start * 60, minute)) / 30) * 8
    const pay = base + early + weather
    const listing = services.Dispatch.batch(s, zone, 'academy')
    const review = services.Admission.site(s, {
      zone,
      start,
      finish,
      listing,
      academy: true,
      until: day * D + 6.5 * H,
    })
    return {
      name,
      zone,
      site,
      start,
      finish,
      day,
      listing,
      done,
      first,
      early,
      weather,
      pay,
      review,
      reason: review.reason,
    }
  }

  function act(s: State, cmd: string, a: string | number | null, b: string | null, api: Api) {
    const { index } = api
    if (cmd === 'academy') {
      const j = plan(s)
      assert(!j.reason, j.reason)
      if (j.review.energy) api.energy(s, j.review.energy, 'work')
      s.inside = null
      s.shift = { academy: true, zone, day: j.day, pay: j.pay, weather: j.weather, episode: episode(s, j.done) }
      api.work(s, j.first, cmd, a)
      return
    }
    const p = s.shift
    const pick = a == null ? -1 : index(a)
    assert(cmd === 'patrol' && p?.academy && p.zone === zone && s.loc === zone, '今晚没有领到这张夜班工牌。')
    assert(pick === 0 || pick === 1, '请在巡更簿上选一种交接方式。')
    assert(s.t >= p.day * D + H / 2 && !(s.punches || []).some((q) => q.day === p.day), '这张夜班工牌已经过期。')
    assert(scene(p) && p.pick === undefined, '值班簿上没有待填的交班栏。')
    p.pick = pick
    api.work(s, 330 + 30 * pick, cmd, a)
    return
  }
  const offer = (s: State, pick: number) => {
    assert(s.shift?.academy, '没有学院工牌。')
    return services.Bench.pay(s, s.shift.pay + pick * overtime).gross
  }
  function complete(s: State, cmd: string, a: string | number, b: string | null, api: Api) {
    const { advance, note, L } = api
    const p = s.shift
    assert(p?.academy && p.zone === zone, '没有学院工牌。')
    if (s.failure) {
      s.shift = null
      return
    }
    const event = scene(p)
    if (cmd === 'academy') {
      s.warmUntil = Math.max(s.warmUntil, s.t + H / 2)
      note(s, '夜巡 · ' + event[0], event[1])
      return
    }
    const pick = p.pick
    assert(cmd === 'patrol' && (pick === 0 || pick === 1), '交班栏尚未填好。')
    const { gross, text } = services.Bench.pay(s, p.pay + pick * overtime)
    s.shift = null
    s.rest = -1
    s.effort = (s.effort || 0) + 205 + pick * 58 + (p.weather ? 36 : 0)
    s.workDays ??= []
    if (!s.workDays.includes(p.day)) s.workDays.push(p.day)
    s.punches ??= []
    s.punches.push({ zone, academy: true, day: p.day, at: s.t, pick, gross, episode: p.episode })
    assert(L.earn(s.l, 'shift-' + p.day, name, gross * 100, s.t), '这张工牌已经报过账了。')
    advance(s, 0)
    note(
      s,
      '交班 · ' + event[0],
      event[pick ? 5 : 3] +
        text +
        ' 夜班 ¥' +
        gross +
        ' 已结。' +
        (canDoze(s) ? '可以找个安静的地方补一觉了。' : '')
    )
  }

  const boxes = (n: number, f: (i: number) => string) => Array.from({ length: n }, (_, i) => f(i)).join('')
  function gate(s: State, night: boolean) {
    const dark = '#101d34'
    const gold = '#ffc063'
    const sky = night ? '#162348' : '#354f79'
    const rect = (x: number, y: number, w: number, h: number, c: string) =>
      '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + c + '"/>'
    const school =
      rect(20, 20, 231, 44, dark) +
      rect(19, 20, 233, 2, '#dce8ea') +
      boxes(3, (r) =>
        boxes(19, (i) =>
          rect(
            24 + 12 * i,
            26 + r * 12,
            8,
            7,
            (i + r * 5 + today(s)) % 11 === 0 || (!night && (i + 3 * r) % 4 === 0) ? gold : '#375371'
          )
        )
      )
    const tower =
      rect(76, 8, 29, 56, '#3f3650') +
      rect(75, 7, 31, 3, '#d5e6f1') +
      rect(79, 13, 23, 22, dark) +
      '<circle cx="90" cy="24" r="9" fill="#fff4ce"/>' +
      '<path d="M90 24V17" transform="rotate(' +
      (minuteOfDay(s) % 60) * 6 +
      ' 90 24)" stroke="' +
      dark +
      '"/>' +
      '<path d="M90 24V19" transform="rotate(' +
      Math.floor(minuteOfDay(s) / 2) +
      ' 90 24)" stroke="' +
      dark +
      '" stroke-width="2"/>'
    const room =
      rect(194, 42, 79, 33, '#443451') +
      rect(199, 47, 68, 22, dark) +
      rect(200, 48, 65, 17, gold) +
      boxes(4, (i) => rect(209 + i * 16, 48, 2, 18, '#74413d')) +
      rect(190, 38, 88, 5, dark) +
      rect(190, 38, 88, 2, '#e4edf4') +
      rect(243, 56, 6, 9, dark) +
      rect(244, 54, 4, 2, dark) +
      rect(252, 61, 4, 4, '#845044')
    const sign =
      rect(12, 40, 53, 32, dark) +
      rect(11, 40, 55, 3, '#e1edf6') +
      '<text x="38" y="61" fill="#ffe6ac" font-size="16" text-anchor="middle" font-weight="bold">A·1</text>'
    return (
      '<svg aria-hidden="true" viewBox="0 0 284 78" style="display:block;width:100%" shape-rendering="crispEdges">' +
      rect(0, 0, 284, 78, sky) +
      '<circle cx="231" cy="11" r="6" fill="#ffe59e"/>' +
      boxes(19, (i) => rect((i * 113) % 284, (i * 47) % 20, 1, 1, '#c2daf3')) +
      school +
      tower +
      rect(0, 62, 284, 16, '#839fbf') +
      rect(0, 71, 284, 2, '#d9edff') +
      boxes(44, (i) => rect(6 * i, 50, 2, 22, dark)) +
      rect(0, 49, 232, 2, dark) +
      rect(0, 57, 232, 1, dark) +
      sign +
      room +
      rect(171, 36, 2, 36, dark) +
      rect(166, 34, 12, 8, dark) +
      rect(168, 35, 8, 6, gold) +
      boxes(13, (i) => rect(6 + i * 21, 73 + (i % 4), 9, 1, '#c2daed')) +
      '</svg>'
    )
  }

  function rest(s: State, { row }: Ui) {
    if (!canDoze(s)) return ''
    return row('nav:rest:360', '夜班后补觉', '先选地方再躺下，可另改时长。', '6 小时', 'night')
  }

  function view(s: State, ui: Ui) {
    const { line, row, primary, note, label, timeLeft, fee, travel } = ui

    const h = minuteOfDay(s) / 60
    const art = gate(s, h < 6 || h >= 18)
    if (s.shift?.academy) {
      const p = s.shift
      const event = scene(p)
      return (
        art +
        line('A·1 高中', clock(s.t) + ' 夜巡') +
        label(event[0]) +
        note(event[1]) +
        note(services.Bench.notice(s)) +
        row('patrol:0', event[2], clock(s.t + 330 * 60) + ' 交班', fee(offer(s, 0))) +
        row('patrol:1', event[4], clock(s.t + 360 * 60) + ' 延时交班', fee(offer(s, 1))) +
        note('两种班次都在交班时结清。白天补觉也要安排停车。')
      )
    }
    const j = plan(s)
    const previous = records(s).at(-1)
    const last = previous && scene(previous)
    const summary =
      art +
      label('A·1 学院 · 高中部') +
      note('校车站背后的小门留着一道光。值班簿上的名字换过三种笔迹，最下边一行等你来签。') +
      line('替班登记', '20:00 — 22:00') +
      line('交班现结', '06:00 · ' + fee(base) + ' 起') +
      note('从签字起算，22 点前每满半小时补 ¥8。冻雨夜另补 ¥18。零点半巡校，中途休息或返工，交班时间顺延。')
    if (s.loc !== zone) {
      const road = services.W.road(s, s.loc, zone)
      const begin = Math.max(1200, minuteOfDay(s) + road.min)
      const pay = base + Math.floor(Math.max(0, 1320 - begin) / 30) * 8
      const timing =
        begin >= 1320
          ? '今天来不及接班。'
          : '准点交班，路耗后约 ¥' + (pay - (road.energy?.total ?? road.fee)) + '，冻雨补贴另计。'
      return (
        summary +
        line('到校单程 ' + timeLeft(road.min), '出发需付 ' + fee(road.fee)) +
        note(timing + '门卫室当面点名，工牌和夜巡装备到校核。') +
        travel(zone)
      )
    }
    const invitation = j.reason
      ? ''
      : line('今夜值守', timeLeft(j.first + 330) + ' · ' + fee(j.pay)) +
        (j.weather ? note('冻雨。门卫室暖气开到早上六点。') : '') +
        primary('academy', '签字接班')
    const journal = last
      ? label('上回交班 · ' + last[0]) + note(last[previous?.pick ? 5 : 3]) + line('已值夜班', j.done + ' 次')
      : ''
    return (
      summary +
      services.Admission.card(j.review) +
      (j.listing.open ? note(services.Dispatch.explain(j.listing)) : '') +
      invitation +
      rest(s, ui) +
      journal
    )
  }

  const valid = (p: AcademyShift) =>
    p.zone === zone && Number.isInteger(p.episode) && !!scene(p) && Number.isInteger(p.pay) && p.pay >= base
  return Object.freeze({ valid, commands, plan, offer, canDoze, act, finish: complete, view, rest })
}
