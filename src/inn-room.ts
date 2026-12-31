import { roomText, type VenuePage, type Confirmation } from './venue-views.ts'
import type { WorldCommand } from './commands'
import * as time from './calendar.ts'
import { CampPixel } from './camp-pixel.ts'
import { element, canvas as findCanvas, closest } from './room-elements.ts'
import type { WorldEvent } from './state'
import type { InnApi, InnRoom } from './inn'
import type { State, Frame, Profile, Details, Item, Hand, InnArtApi } from './inn-art'
import { Hydration } from './hydration.ts'
type Ui = {
  act: (key: string, title: string, cls: string, extra?: string) => string
  cash: (amount: number) => string
}
type Press = {
  el: HTMLElement
  item: Item
  id: number
  start: { x: number; y: number }
  moved?: boolean
  command?: string
}
type Dependencies = {
  Inn: InnApi
  InnArt: InnArtApi
  W: { weather(s: State): { temp: number; sky: string } }
  Repose: { presets: readonly number[]; drive(s: State): { feel: string } }
  Shangnanze: { lodging(z: number): string }
  StreetCat: { home(s: State): boolean }
  Winter: {
    current(s: State): { kind: string } | null
  }
  Purse: { notes(s: State): number; chargeable(s: State): boolean }
  Parking: { impounded(s: State): boolean; due(s: State): number }
  Habits: { sensation(s: State): string }
  Metabolism: { intoxicated(s: State): boolean }
  htmlText: (v: string) => string
}
export function createInnRoom(deps: Dependencies) {
  const { InnArt: art, htmlText } = deps
  const pages: Record<string, string> = {
    chamber: '客房',
    bed: '床边',
    glass: '窗台',
    sink: '盥洗室',
    lamp: '床头',
    phone: '内线电话',
    lobby: '大堂',
    album: '留念簿',
    desk: '钥匙柜',
    ledger: '登记台',
    renew: '续住',
    hall: '二楼走廊',
    counter: '大堂',
    receipt: '收条',
  }
  let renewing = false,
    giving = false,
    next: Frame | null = null,
    tried = 0,
    number = -1,
    focusX = 300,
    sit = 30,
    stop = () => {}
  const cotton = [
    '被脚摸着有点潮，指腹一压，湿痕又深了一圈。',
    '浆得太挺了，折痕能夹住一根铅笔。',
    '枕套刚晒过。缝里还留着两颗草籽。',
    '旧被子续了新棉花，薄的那头绣了个小太阳。',
  ]
  const chatter = [
    '“给您留把梳子？上个客人带走了梳子，给我们留了把车钥匙。”',
    '“延退得续整天。您要是只差五分钟，我帮您拎包。”',
    '“客房的座机只能打到我这儿。按外线，还是我。”',
    '“别被那声敲门吓着。对面关门，咱们这边的猫眼就掉下来。”',
    '“一人一壶白开水。上回有个师傅用它暖手，早上又送回来一壶。”',
    '“要一早走，千万别把木牌拴裤腰上。三楼那把差点跟着客人上了船。”',
  ]
  const voices = [
    '有人把账本垫在桌脚底下。拿走一看，扉页写着“收支平衡”。',
    '柜台上的小闹钟停了，秒针还在原地使劲。',
    '一只手套挂在失物招领处，里面塞着另一只手套的照片。',
    '楼上有人挪椅子。听这动静，是一桌八仙都到齐了。',
    '一阵风钻进来，留言簿往前翻了几个月。',
  ]
  const margins: Record<number, string> = {
    2: '借我一床印花被的船工，今天又让人捎来一只枕头。',
    7: '值夜员说灯塔换了盏灯。我算了八秒，它还是认得我。',
    8: '昨天雪地里画的起跑线，今早有只鸟帮我抢跑了。',
    10: '一架夜航的飞机照进屋里，墙上我的影子也靠窗坐了。',
    12: '旧雪杖换成了晾衣杆。它陪袜子在窗沿站了一夜。',
    14: '洗衣绳上的手套被冻成了拳头。日出时，它先松开了手。',
    16: '一大清早，新娘自己把车开出了站。新郎在副座上捧着花。',
    19: '下夜班的人刚躺下，值夜员就给门铃裹了两层棉袄。',
    20: '问过老校工才知道，钟楼没慢。下课铃一直早五分钟。',
    22: '寒假到了，那个蓝箱子原来是给外出的孩子寄棉被的。',
  }
  const cards = [
    '上次我把闹钟对到五点，隔壁按掉了。',
    '后来呢？后来床单上这条河，就成了我家的路。',
    '记得带走充电线。桌上这根是我第三回住这间留下的。',
    '我把「请勿打扰」挂在里头。好几天没跟自己吵过架了。',
    '窗外有人给雪人递烟。雪人没接，他也戒了。',
    '我住进来时只多带了一双袜子。走的时候也没少。',
  ]
  const label = (n: number) => (n === 0 ? '自然醒' : n === 90 ? '90 分钟' : n / 60 + ' 小时')
  const setting = (r: InnRoom) =>
    r.alarm === null
      ? '闹铃未定'
      : typeof r.alarm === 'object'
        ? time.clock(r.alarm.at) + ' 响铃'
        : label(r.alarm)
  const passage = (p: Profile) =>
    p.side === 0
      ? p.bus + ' · ' + time.hm(p.min) + ' 头班，窗下就能看见站牌。'
      : p.side === 1
        ? '共用一道隔墙。节目单上，' + p.tv + '播到 ' + time.hm(p.show % 1440) + '。'
        : '楼上是水箱，开龙头先等一阵。窗扣有点松。'
  let say = '',
    reset = false,
    motion = '',
    serial = 0,
    post = false,
    album = false,
    leaf = -1
  function enter() {
    say = motion = ''
    reset = true
    serial = 0
    renewing = giving = false
    sit = 30
    tried = 0
    number = -1
    focusX = 300
    post = album = false
    leaf = -1
  }
  function select(s: State, a: string, b: string) {
    const r = s.innRoom
    if (a === 'album' || a === 'close') {
      album = a === 'album'
      leaf = -1
      say = ''
    }
    if (a === 'leaf' && album) {
      leaf = +b
      say = ''
    }
    if (a === 'extend') say = chatter[1]
    if (a === 'clerk') say = chatter[(s.loc + time.day(s) + serial++) % chatter.length]
    if (a === 'log') say = voices[(s.loc + time.day(s) + serial++) % voices.length]
    if (a === 'card') say = passage(deps.Inn.profileHere(s))
    if (a === 'photo') say = deps.Inn.profileHere(s).vista
    if (a === 'clock') say = '按住表盘，把红针拨到想起床的时刻。每五分钟一格。'
    if (a === 'shelf') say = '晒透的床单绣着小太阳。换一套要七分钟。'
    if (a === 'duck')
      say = deps.StreetCat.home(s)
        ? '小黄毛自己挑了靠暖气的位置。看来它也懂行。'
        : '拎起来才知道是拖鞋。两只都是左脚。'
    if (a === 'drawer') {
      post = !post
      say = post ? cards[deps.Inn.profileHere(s).story] : '抽屉合到最后，卡在一张旧邮票上。'
    }
    if (a === 'window') say = r?.curtain ? '厚帘子把玻璃捂得严严实实。' : deps.Inn.profileHere(s).vista
    if (a === 'cancel') say = '手松开了，东西还在原处。'
    if (a === 'renew') {
      const q = deps.Inn.offer(s)
      if (!q.open) say = q.reason
      else {
        renewing = true
        say = '续住按原到期时的房价算。旧卡还能接着用。'
      }
    }
    if (a === 'back') {
      renewing = false
      giving = false
      say = '钥匙还在手里。'
    }
    if (a === 'give') {
      giving = !giving
      say = giving ? '交钥匙就退房。剩余房费不退，车位交回。' : '先不退了。'
    }
    if (a === 'wire') say = '碰一下插座，看试电灯亮不亮。再把插头拉过去。'
    if (a === 'pot') say = '往杯里倒，一次半杯。按住壶嘴，拖到杯口。'
    if (a === 'strip') say = '观察窗下飘动的纸条，把胶带拖到那道缝上。'
    if (a === 'mirror')
      say = r?.washed ? '指尖划出一行歪字。“水一热，心事也化了一半。”' : '哈气蒙住了镜子。右下角好像有人写过字。'
    if (a === 'sit') {
      sit = sit === 30 ? 60 : sit === 60 ? 180 : sit === 180 ? 360 : 30
      say = '想就在这儿坐 ' + sit + ' 分钟。'
    }
    if (a === 'rest') say = '这头的白线已经压到刻度上。'
    if (a === 'dial') {
      number = +b
      const p = deps.Inn.profileHere(s)
      const live = deps.Inn.noise(s, s.t)
      if (!s.innShift || s.innShift.stage === 'receipt' || !r || !live) return
      const replies: Record<string, string> = {
        0: '“' + (r.hush > s.t ? '隔壁已经关了。' : '我在楼下听着呢。您那边还有什么声音？') + '”',
        1: '“您住 ' + p.num + ' 房。有人把一枚留念章忘在床头柜，我用绳子给拴住了。”',
        2: '“本地时间 ' + time.clock(s.t) + '，房里 ' + deps.Inn.ambient(s).temp + ' 度。”',
        3: live.tag + '。' + passage(p),
        9: cards[(p.story + serial++) % cards.length],
      }
      say = !s.innShift.receiver ? '先拿起听筒。' : replies[b] || '电话里传来长长的忙音。'
    }
    motion = a
  }
  function after(old: State, s: State, args: WorldCommand, events: readonly WorldEvent[]) {
    const c = s.innShift
    if (!c) return
    const r = s.innRoom
    const a = roomText(args[1]),
      b = roomText(args[2])
    tried = 0
    number = a === 'call' ? 0 : -1
    motion = a
    renewing = giving = false
    reset =
      c.stage !== old.innShift?.stage ||
      (c.stage !== 'receipt' && old.innShift?.stage !== 'receipt' && c.page !== old.innShift?.page)
    if (reset) post = false
    say = ''
    if (c.stage === 'receipt') {
      say = events.find((e) => e.title.endsWith(' · 退房'))?.text || ''
      return
    }
    if (c.stage === 'desk') {
      if (a === 'listen') say = passage(deps.Inn.profile(s, c.side, s.t))
      if (a === 'flip' && c.read) say = '背面有指甲划过的印子，压在退房时刻上。'
      return
    }
    if (!r) return
    const p = deps.Inn.profileHere(s)
    if (a === 'receiver') say = c.receiver ? '嘟——听筒的另一头有人挪了一下椅子。' : '挂好听筒。'
    if (a === 'strip') say = events.at(-1)?.text || ''
    if (a === 'door') say = '咔哒。屋里有股晒棉花的味道。' + (deps.StreetCat.home(s) ? '小黄毛先挤了进来。' : '')
    if (a === 'inspect') say = r.linen ? '床单换好了，还有点热。' : cotton[p.fabric]
    if (a === 'tuck')
      say = deps.Inn.aligned(s)
        ? '两道绣线都合上了。被子平展得像张新信纸。'
        : r.ends[+b[0]] === p.marks[+b[0]]
          ? '压好了，这头不再翘。'
          : '拉偏了一格，绣线跟床沿还没对上。'
    if (a === 'pillow') say = b === 'wall' ? '头靠走廊这面墙。能听见楼道的脚步声。' : '躺下正好能看见窗外。'
    if (a === 'seal')
      say = r.sealed
        ? deps.Inn.draft(s)
          ? '扣紧了。下面还有一点风在往屋里钻。'
          : '一推一扣，窗缝里的哨音停了。'
        : '窗玻璃轻轻一颤，冷风进来了。'
    if (a === 'curtain') say = r.curtain ? '外头的灯光被挡严了。' : '拉开两片绒布。' + p.vista
    if (a === 'valve')
      say =
        deps.Inn.ambient(s).severity === 3
          ? '拧了半圈，管子还是凉的。'
          : ['手掌下的水声渐渐停了。', '管里有一点水声。', '阀门开足了，回水管当当响了两声。'][r.valve]
    if (a === 'probe') say = deps.Inn.socket(s, +b) || '面板压得牢，试电灯亮了。'
    if (a === 'plug') say = r.plug >= 0 ? '手机振了一下，亮出一节小闪电。' : '拔出充电线。'
    if (a === 'tap') say = deps.Inn.supply(s).reason || '手背试过了，温度刚好。'
    if (a === 'pour') say = '咕嘟。搪瓷杯里有 ' + r.cup + ' 毫升。'
    if (a === 'alarm') say = '喀哒。' + setting(r) + '。'
    if (['wash', 'drink', 'call', 'toilet', 'sit', 'linen', 'renew', 'stamp'].includes(a))
      say = events.at(-1)?.text || ''
    if (a === 'lights') say = events.find((e) => e.title.includes('醒来') || e.title === '没睡着')?.text || ''
    if (a === 'wool') say = r.wool ? '盖上了，毛毯的分量一直压到脚背。' : '把毛毯卷起来搁在床尾。'
  }
  function view(s: State, { act, cash }: Ui): VenuePage {
    const c = s.innShift,
      r = s.innRoom
    const scene = !c
      ? album
        ? 'album'
        : 'lobby'
      : c.stage === 'room'
        ? c.page
        : c.stage === 'desk' && c.read
          ? 'ledger'
          : c.stage === 'counter' && renewing
            ? 'renew'
            : c.stage
    const room = c?.stage === 'room'
    const p =
      c?.stage === 'desk' && c.side >= 0
        ? deps.Inn.profile(s, c.side, s.t)
        : c && r && c.stage !== 'desk'
          ? deps.Inn.profileHere(s)
          : null
    const held = deps.Winter.current(s)?.kind === 'hotel'
    const q = deps.Inn.quote(s)
    const hot: Details = {
      book: [],
      count: 0,
      doors: [],
      money: '手头 ' + cash(s.l.cash),
      tried,
      number,
      offer: q,
      held,
      price: q.covered ? '已登记' : q.open ? '¥' + q.rate + ' / 日' : '暂不接客',
      custody: deps.Parking.impounded(s) ? '取车另办日票' : deps.Parking.due(s) ? '未缴留车费' : '',
    }
    const title = deps.Shangnanze.lodging(s.loc)
    const items: Item[] = []
    let guide = '',
      line = '',
      back = '',
      backLabel = '',
      marks = ''
    const hit = (
      k: string,
      label: string,
      x: number,
      y: number,
      w: number,
      h: number,
      tool = '',
      active = false
    ) => {
      items.push({
        key: k.startsWith('@') ? 'innview:' + k.slice(1) : 'inn:' + k,
        label,
        x,
        y,
        w,
        h,
        tool,
        active,
      })
    }
    const sign = (code: string, label: string) => {
      back = code
      backLabel = label
    }
    const flip = scene === 'ledger' || scene === 'renew'
    const out = () => hit('leave', r ? '外出留房' : '走出旅店', 0, 45, 77, 237)
    if (scene === 'album') {
      const stamps = deps.Inn.souvenirs(s)
      hot.book = Object.keys(deps.Inn.windows).map((v, i) => {
        const zone = +v
        const ticket = stamps
          .slice()
          .reverse()
          .find((row) => row.stay.zone === zone)
        const name = deps.Shangnanze.lodging(zone)
        const date = ticket?.innStamp ? time.when(ticket.innStamp).split(' ')[0] : ''
        const room = ticket
          ? deps.Inn.profile({ ...s, loc: zone }, ticket.inn?.side ?? 2, ticket.stay.start).num
          : 0
        const x = i < 5 ? 110 : 327,
          y = 98 + (i % 5) * 40
        hit(
          '@leaf:' + zone,
          name + (date ? ' · ' + date + ' ' + room + ' 室' : ' · 未盖章'),
          x - 10,
          y - 19,
          193,
          38
        )
        return { name, date, zone, room, x, y, selected: leaf === zone }
      })
      const chosen = hot.book.find((q) => q.selected)
      hot.count = hot.book.filter((q) => q.date).length
      line = chosen
        ? chosen.date
          ? margins[chosen.zone]
          : deps.Inn.windows[chosen.zone][4]
        : hot.count === 10
          ? '十枚章都齐了。值夜员给本子换了根红丝带。'
          : '封面缝着一句话。“在陌生的地方，也给自己留一盏灯。”'
      guide = chosen?.date
        ? chosen.name + ' · ' + chosen.date + ' · ' + chosen.room + ' 室'
        : '床头抽屉里有留念章。点点地名，翻看各店的窗景。'
      sign('innview:close', '合上本子')
    } else if (scene === 'lobby') {
      const show = q.covered ? '按铃领回钥匙，留房到 ' + time.when(q.until) : '按一下黄铜铃，看看能住哪间'
      guide = s.loaded ? '先把货交完。' : q.open ? show : q.reason
      line = q.covered
        ? '“回来了。出门前那盏灯还给您留着。”'
        : q.open
          ? '“夜里也办入住。三楼不用押金，办好能住满一天。”'
          : '值夜员指了指柜台上的告示。'
      hit('@clerk', '跟值夜员说话', 237, 66, 124, 133)
      hit('@album', '翻开旅店留念簿', 160, 199, 117, 62)
      hit('bell', q.covered ? '取回钥匙' : '按铃看房', 278, 185, 73, 104, 'bell', q.open)
      hit('@log', '看看失物招领', 407, 47, 162, 129)
      hit('@extend', '问能否延退', 415, 197, 132, 48)
    } else if (scene === 'desk' && c?.stage === 'desk') {
      guide = p ? '点值夜员打听动静，或翻过手里的房牌' : '从柜台的木钩上挑一把钥匙'
      line = p
        ? c.heard
          ? passage(p)
          : p.name +
            '。' +
            (p.deposit ? '办卡押金 ¥' + p.deposit + '，还卡原路退。' : '木牌免押，出门交给前台保管。')
        : '“二楼暖，三楼能看得远。想听听晚上什么动静，尽管问。”'
      for (let i = 0; i < 3; i++) {
        const a = deps.Inn.profile(s, i, s.t)
        hit(
          'look:' + i,
          a.num + ' · ' + a.name + ' · ' + (a.deposit ? '押金 ¥' + a.deposit : '免押'),
          art.hook(i) - 56,
          47,
          112,
          164,
          'key',
          !p || c.side === i
        )
      }
      hit(p ? 'listen' : '@clerk', p ? '听听楼里动静' : '问值夜员', 22, 82, 139, 211, '', !!p && !c.heard)
      if (p) hit('flip', '翻面看房价和退房时间', 237, 212, 194, 81, 'flip', true)
      hit('leave', '暂不登记', 457, 243, 111, 51)
    } else if (flip && p) {
      if (scene === 'renew') hot.offer = deps.Inn.offer(s)
      const quote = hot.offer
      const total = quote.fee + (scene === 'ledger' ? p.deposit : 0)
      const mobile = deps.Purse.chargeable(s)
      const funds = mobile ? s.l.cash : deps.Purse.notes(s)
      if (!mobile) hot.money = '现钞 ' + cash(funds)
      const due = total * 100 - funds
      guide = !quote.open
        ? quote.reason
        : due > 0
          ? (mobile ? '还差 ' : '付款码没亮，现钞还差 ') +
            cash(due) +
            (scene === 'ledger' && p.deposit && due <= p.deposit * 100 ? '，可换免押木牌。' : '。')
          : '拖钢笔横划签名线，或点签字处支付 ¥' + total
      line =
        '房费 ¥' +
        quote.fee +
        ' · ' +
        (scene === 'renew' ? '原钥匙留用' : p.deposit ? '押金 ¥' + p.deposit + ' 原路退' : '免押金') +
        ' · ' +
        hot.money
      hit(
        scene === 'ledger' ? 'sign:' + p.num : 'renew',
        '签名支付 ¥' + total,
        324,
        168,
        174,
        118,
        'sign',
        quote.open && due <= 0
      )
      hit(
        scene === 'ledger' ? 'flip' : '@back',
        scene === 'ledger' ? '放下账本重新挑房' : '不续了',
        7,
        237,
        77,
        53
      )
    } else if (scene === 'hall' && p && r) {
      hot.doors = Array.from({ length: 3 }, (_, i) => p.num + i - ((p.num + s.loc) % 3))
      line = (p.deposit ? '门卡' : '木牌') + '背面写着 ' + time.when(r.until) + ' 退房。' + passage(p)
      guide = '拿着 ' + p.num + ' 号钥匙，拖到门锁或点门进入'
      hot.doors.forEach((n, i) => hit('door:' + n, '开 ' + n + ' 室门', art.gate(i) - 58, 54, 116, 177, ''))
      hit('counter', '到前台退房或续住', 24, 240, 149, 54)
      hit('leave', '下楼外出，保留房间', 416, 240, 158, 54)
      hit('@card', '核对房号 ' + p.num, 268, 216, 64, 78, 'fob')
    } else if (scene === 'counter' && p && r) {
      line =
        (r.ticket ? '退押金 ¥' + deps.Inn.bond + '。' : '木牌免押。') + '提前退房不退剩余房费，交回院内车位。'
      if (hot.custody) line = (r.ticket ? '原路退押。' : '木牌免押。') + '不退剩余房费。' + hot.custody + '。'
      guide = giving ? '点还卡槽退房，或点钥匙收回' : '还卡请把钥匙拖入槽里，续住请翻登记簿'
      hit('@clerk', '向值夜员打听', 217, 65, 157, 130)
      hit('@renew', '问续住价，再决定', 154, 194, 113, 93)
      hit('hall', '回楼上', 315, 249, 92, 42)
      hit(giving ? 'return:' + p.num : '@give', '还卡退房', 418, 189, 146, 100, 'slot', giving)
      hit('@give', '交回 ' + p.num + ' 室钥匙', 269, 217, 48, 81, 'fob')
      out()
    } else if (scene === 'receipt' && c?.stage === 'receipt') {
      const ticket = s.l.entries
        .slice()
        .reverse()
        .find((row) => row.innOut === c.id)
      const bill = s.l.entries
        .slice()
        .reverse()
        .find((row) => row.id === c.id)
      if (!bill || !ticket) throw new Error('没有找到退房收条。')
      hot.side = bill.inn?.side ?? 2
      hot.room = deps.Inn.profile(s, hot.side).num
      hot.receipt = ticket.amount ? '原路退押 ' + cash(ticket.amount) : '已还木牌'
      line = '本期房费 ' + cash(-bill.amount) + '。' + hot.receipt + '。' + hot.money
      guide = '拿好退房收条，推门回到街上'
      hit('leave', '拿好退房收条离店', 246, 178, 137, 112, '', true)
      out()
    } else if (room && p && r) {
      const ready = deps.Inn.aligned(s)
      const feel = deps.Inn.ambient(s)
      const sound = deps.Inn.noise(s, s.t)
      if (!sound) throw new Error('房卡已失效。')
      const issue = deps.Inn.issue(s)
      const recent =
        s.dream?.kind === 'hotel' && s.dream.at === s.t
          ? s.history
              .slice()
              .reverse()
              .find((e) => e.at === s.t && (e.title.includes('醒来') || e.title === '没睡着'))?.text
          : ''
      const waking = recent && (r.alarm === null || s.dream?.reason === 'urge')
      const wakeGuide =
        waking &&
        (s.dream?.reason === 'noise'
          ? !p.side
            ? '想接着睡，先扣窗拉帘，或挪枕头到靠墙这头。'
            : p.side === 1
              ? '内线拨 0 找前台，或把枕头换到靠窗那头。'
              : '看看暖气和窗缝，想补觉可以再定闹铃。'
          : s.dream?.reason === 'cold'
            ? '去看看哪条窗缝灌风，或在床架上找条毛毯。'
            : s.dream?.reason === 'urge'
              ? '右手边是卫生间。回来想补觉可以再定闹铃。'
              : '从走廊回前台退房，也能留着钥匙外出。')
      hot.temp = feel.temp
      hot.urge = Hydration.sensation(s)
      if (scene !== 'chamber') sign('inn:page:chamber', '回客房')
      if (scene === 'chamber') {
        line = recent || sound.tag + '。' + p.vista
        guide = wakeGuide || (issue ? issue + ' 走近床铺、窗户或床头。' : '想睡了就去床头拉灯绳。')
        hit('hall', '到走廊 · 出门或退房', 13, 54, 85, 172)
        hit('page:bed', '掀被子，铺床，换床单', 108, 126, 159, 131, '', !ready || !r.pillow)
        hit('page:glass', '查风口，调暖气，坐一会儿', 334, 41, 149, 172)
        hit('page:sink', '热水澡，喝水，上厕所', 494, 54, 98, 178, '', Hydration.urge(s) > 76)
        hit('page:lamp', '定闹钟，接充电线，关灯', 265, 73, 37, 88, '', !!r.pillow)
        hit('page:phone', '拿起座机，找前台', 303, 115, 52, 46, '', sound.tag.startsWith('隔壁'))
        hit('page:lamp', '看床头柜', 270, 162, 77, 66)
        hit('@photo', '看看墙上合影', 176, 60, 76, 54)
        hit('@duck', deps.StreetCat.home(s) ? '摸摸小黄毛' : '瞧瞧拖鞋', 346, 216, 111, 48)
      }
      if (scene === 'bed') {
        line = r.linen
          ? '新床单还有烘干机的热乎气。'
          : r.inspected
            ? cotton[p.fabric]
            : '被脚压着一张小票，盖着洗衣房的红章。'
        guide = !r.inspected
          ? '往上掀开被面，摸摸棉花'
          : !ready
            ? '白线对准青色刻度。拖动被角，也可以点床沿刻度。'
            : !r.pillow
              ? '拖枕头靠墙或靠窗，也能点左右两边'
              : '枕头靠' + (r.pillow === 'wall' ? '走廊' : '窗子') + '。' + sound.tag
        if (!r.inspected) hit('inspect', '掀开被面', 146, 115, 299, 147, 'fold', true)
        else {
          for (let i = 0; i < 2; i++) {
            const current = r.ends[i],
              target = p.marks[i]
            const x = i ? 445 : 145
            const t = i ? '右被角' : '左被角'
            for (let j = 0; j <= 4; j++) {
              const currentGrip = j === current
              const help = j === target ? ' · 青色刻度' : ''
              hit(
                currentGrip ? '@rest' : 'tuck:' + i + '.' + j,
                t + ' · 第' + (j + 1) + '格' + help,
                x - 22,
                art.hem(j) - 6.5,
                44,
                23,
                currentGrip ? 'grip' + i : 'slot' + i
              )
            }
            marks +=
              '<i class="ih-mark-' +
              i +
              '" style="left:' +
              x / 6 +
              '%;top:' +
              (art.hem(target) + 5) / 3.6 +
              '%"></i>'
          }
          if (!r.linen) {
            hit('@shelf', '翻找备用床单', 488, 80, 97, 28)
            if ((!p.fabric && !ready) || motion === 'linen')
              guide = '要换床单，挑绣着小太阳的那床。也能直接理被角。'
            for (let i = 0; i < 3; i++) {
              const pattern = i === p.fold ? '绣着小太阳' : i === p.wet ? '角上有蓝印' : '短了一截'
              hit(
                r.rejected & (1 << i) ? '@shelf' : 'linen:' + i,
                pattern + ' · 拿到床上试试',
                488,
                108 + i * 19,
                97,
                19,
                'sheets'
              )
            }
          }
          hit('wool', (r.wool ? '收起' : '盖上') + '毛毯 · 2 分', 488, 178, 97, 93, 'sheets')
          if (ready) {
            hit('pillow:wall', '靠走廊 · 离窗远', 151, 65, 140, 64, 'head')
            hit('pillow:window', '靠窗 · 离隔墙远', 292, 65, 145, 64, 'head')
          }
        }
      }
      if (scene === 'glass') {
        line = sound.tag + '。' + (r.curtain ? '窗帘沉甸甸地垂下来。' : p.vista)
        hot.frost = deps.W.weather(s).temp < -10
        hot.sit = sit
        guide = r.curtain
          ? '拉开帘子可以检查窗缝。'
          : !r.sealed
            ? '先把中间的窗扣扳平。'
            : deps.Inn.draft(s)
              ? '窗下有一条纸在抖。把封窗胶条拖过去。'
              : '屋里 ' + feel.temp + ' 度。试试红阀门，或拢起厚帘子。'
        hit('curtain', r.curtain ? '拉开厚帘' : '拉上厚帘', 59, 26, r.curtain ? 234 : 59, 181, 'curtain')
        hit(
          'curtain',
          r.curtain ? '拉开厚帘' : '拉上厚帘',
          r.curtain ? 302 : 486,
          26,
          r.curtain ? 234 : 59,
          181,
          'curtain'
        )
        if (!r.curtain) {
          hit('seal', r.sealed ? '松开窗扣' : '扣紧窗户', 260, 103, 80, 68, 'seal', !r.sealed)
          hit('@window', '隔窗看远处', 135, 42, 323, 58)
          for (let i = 0; i < 4; i++) hit('strip:' + i, '贴胶条 · 1 分', 120 + i * 105, 173, 36, 38)
        }
        hit('@strip', '拖胶条封住漏风的缝', 19, 215, 102, 69, 'tape')
        hit('valve:' + ((r.valve + 1) % 3), '拖动圈阀调暖气', 397, 221, 57, 65, 'valve')
        hit('@sit', '拨一拨想坐多久', 162, 235, 84, 50)
        hit('sit:' + sit, '看窗外 ' + sit + ' 分钟', 247, 235, 121, 50)
      }
      if (scene === 'sink') {
        const water = (hot.water = deps.Inn.supply(s))
        line =
          recent ||
          [
            hot.urge,
            water.reason || '水温正合适。',
            deps.Metabolism.intoxicated(s) ? deps.Habits.sensation(s) : '',
          ]
            .filter(Boolean)
            .join('　')
        guide = r.washed
          ? '浴巾还在滴水。水壶里剩 ' + r.jug + ' 毫升。'
          : '左右拧混水阀，试好温度拿浴巾。水壶里剩 ' + r.jug + ' 毫升。'
        if (waking && s.dream?.reason === 'urge') guide = wakeGuide || ''
        hit('tap:' + ((r.tap + 1) % 9), '调水温 · ← →', 61, 131, 213, 51, 'tap')
        hit(
          'wash',
          '拿浴巾冲澡 · ' + water.minutes + ' 分',
          310,
          31,
          88,
          108,
          'shower',
          !water.reason && !r.washed
        )
        hit('pour:125', '倒半杯', 338, 124, 127, 162, 'pot')
        hit('pour:250', '倒满杯', 474, 265, 102, 28)
        hit('drink', r.cup ? '喝 ' + r.cup + ' ml · 1 分' : '端起水杯', 486, 190, 88, 72, 'cup')
        hit('toilet', '上厕所 · 5 分', 449, 38, 116, 83, '', Hydration.urge(s) > 75)
        hit('@mirror', '擦擦镜子', 63, 23, 212, 98)
      }
      if (scene === 'phone') {
        hot.receiver = c.receiver
        line = sound.tag + '。' + passage(p)
        guide = c.receiver ? '按座机数字拨号。前台是 0。' : '拿起左边的听筒。纸上记着内线号码。'
        hit(
          'receiver',
          c.receiver ? '放下听筒' : '拿起听筒',
          c.receiver ? 9 : 66,
          80,
          49,
          199,
          'receiver',
          !c.receiver
        )
        for (let i = 1; i <= 12; i++) {
          const [x, y] = art.dial(i)
          const call = c.receiver && i === 11 && sound.tag.startsWith('隔壁')
          hit(
            call ? 'call' : '@dial:' + (i === 11 ? 0 : i),
            call ? '向前台反映电视声 · 3 分' : '拨 ' + (i === 11 ? 0 : i),
            x - 19,
            y - 17,
            38,
            34,
            '',
            call
          )
        }
      }
      if (scene === 'lamp') {
        hot.display =
          r.alarm && typeof r.alarm === 'object'
            ? time.minute({ t: r.alarm.at })
            : (Math.floor((time.minute(s) + (r.alarm || c.minutes || 480)) / 5) * 5) % 1440
        hot.story = cards[p.story]
        hot.drawer = post
        line =
          recent ||
          [
            deps.Repose.drive(s).feel,
            setting(r),
            hot.urge,
            deps.Metabolism.intoxicated(s) ? deps.Habits.sensation(s) : '',
            s.job ? '留单到 ' + time.when(s.job.deadline) : '',
          ]
            .filter(Boolean)
            .join(' · ')
        guide = r.alarm === null ? '拨表针定钟点，或按下面的发条钮选睡多久' : issue || '往下拉灯绳就睡。'
        if (waking && r.alarm === null) guide = wakeGuide || ''
        if (post) {
          guide = r.stamp ? '已收入前台的留念簿。点抽屉合上。' : '抽屉深处拴着枚纪念章，按在纸上试试。'
          if (!r.stamp) hit('stamp', '按纪念章 · 1 分', 36, 213, 186, 67, 'stamp')
        } else {
          for (let i = 0; i < 2; i++) {
            const checked = !!(r.probes & (1 << i))
            hit(
              r.plug === i
                ? 'plug:off'
                : checked && !deps.Inn.socket(s, i) && r.plug < 0
                  ? 'plug:' + i
                  : 'probe:' + i,
              (i ? '桌边' : '床头') +
                (r.plug === i
                  ? ' · 拔线'
                  : checked && deps.Inn.socket(s, i)
                    ? ' · 停用'
                    : checked
                      ? ' · 接线'
                      : ' · 检查插座'),
              50 + i * 99,
              53,
              94,
              93
            )
          }
          hit(r.plug >= 0 ? 'plug:off' : '@wire', r.plug >= 0 ? '拔线' : '拖线到插座', 31, 149, 125, 108, 'wire')
        }
        hit('@drawer', post ? '合上抽屉' : '拉开抽屉', 22, 267, 182, 32, 'drawer')
        hit('@clock', '拨针 · 每格五分钟', 284, 58, 194, 187, 'dial', r.alarm === null)
        for (const [i, n] of [0, ...deps.Repose.presets].entries())
          hit('alarm:' + n, label(n), 247 + i * 43, 249, 41, 39, '', r.alarm === null && !!n && n === c.minutes)
        hit('lights', '拉灯绳 · ' + setting(r), 525, 133, 65, 155, 'cord', !issue)
      }
    }
    const stage = scene === next?.scene
    if (!stage) {
      const first = items.find((q) => q.active)
      focusX = first ? first.x + first.w / 2 : 300
      if (scene === 'ledger' || scene === 'renew') focusX = 406
    }
    if (scene === 'bed' && p && r?.inspected) {
      focusX = r.ends[0] !== p.marks[0] ? 158 : r.ends[1] !== p.marks[1] ? 430 : 294
    }
    if (scene === 'album') focusX = (hot.book.find((q) => q.selected)?.x ?? 110) + 86
    if (scene === 'desk' && p) focusX = 339
    if (scene === 'hall' && p) focusX = art.gate(hot.doors.indexOf(p.num))
    if (scene === 'chamber' && r?.pillow) focusX = 304
    if (scene === 'lamp' && r?.alarm !== null) focusX = 502
    if (scene === 'lamp' && post) focusX = 142
    next = { s, scene, items, hot, model: p, motion, stage }
    const controls = items
      .map((q, i) =>
        act(
          q.key,
          '',
          'ih-hit' + (q.tool ? ' ih-tool ih-' + q.tool : ''),
          'aria-label="' +
            htmlText(q.label) +
            '" data-object="' +
            i +
            '" style="left:' +
            q.x / 6 +
            '%;top:' +
            q.y / 3.6 +
            '%;width:' +
            q.w / 6 +
            '%;height:' +
            q.h / 3.6 +
            '%"'
        )
      )
      .join('')
    const cur =
      room && p ? p.num + ' 室 · ' + pages[scene] : scene === 'hall' && p?.side === 2 ? '三楼走廊' : pages[scene]
    const info =
      room && r
        ? '室温 ' + hot.temp + '°C · ' + time.when(r.until) + ' 退房'
        : deps.W.weather(s).sky + ' ' + deps.W.weather(s).temp + '°C · ' + hot.money
    const sky =
      '<div class="ih-watch"><time>' +
      time.clock(s.t) +
      '</time><b>' +
      title +
      '</b><span>' +
      cur +
      '</span><small>' +
      info +
      '</small></div>'
    const voice =
      '<div class="ih-voice" role="status"><p>' +
      htmlText(say || line) +
      '</p><strong>' +
      htmlText(guide) +
      '</strong></div>'
    const world =
      '<div class="ih-scroll"><div class="ih-world"><canvas aria-hidden="true"></canvas><div class="ih-scene">' +
      marks +
      controls +
      '</div></div></div>'
    const navigation =
      (back ? act(back, '‹ ' + backLabel, 'ih-back') : '') +
      '<div class="ih-sweep"><button aria-label="向左看" type="button">‹</button><button aria-label="向右看" type="button">›</button></div>'
    return [
      title,
      '<div class="ih-room ih-' +
        scene +
        '">' +
        world +
        sky +
        voice +
        navigation +
        '<span class="ih-point" hidden></span></div>',
    ]
  }

  function mount(same: boolean, still: boolean) {
    stop()
    const room = document.querySelector<HTMLElement>('.ih-room')
    if (!room || !next) return
    const snapshot = next
    const { s, scene, items, hot, model: p } = snapshot
    const r = s.innRoom
    const find = (selector: string) => element(room, selector)
    const canvas = findCanvas(room, 'canvas'),
      stage = find('.ih-scene'),
      world = find('.ih-world'),
      frame = find('.ih-scroll')
    const tip = find('.ih-point'),
      panels = find('.ih-sweep'),
      arrows = panels.querySelectorAll('button')
    const animate = !still && !matchMedia('(prefers-reduced-motion: reduce)').matches
    const events = new AbortController()
    const on = <K extends keyof HTMLElementEventMap>(
      el: HTMLElement,
      type: K,
      listener: (e: HTMLElementEventMap[K]) => void
    ) => el.addEventListener(type, listener, { signal: events.signal })
    let scale = 1,
      release: Press | null = null,
      cancelClick = false,
      hand: Hand | null = null,
      tick = 0,
      clock: ReturnType<typeof setInterval> | undefined,
      paint: ReturnType<InnArtApi['paint']> | undefined,
      active = true
    const show = (text: string | null | undefined, clientX: number, clientY: number) => {
      tip.hidden = !text
      if (!text) return
      tip.textContent = text
      const y = clientY - tip.offsetHeight - 16
      tip.style.top = Math.round(y < 65 ? clientY + 21 : y) + 'px'
      tip.style.left =
        Math.round(Math.max(5, Math.min(room.clientWidth - tip.offsetWidth - 5, clientX - tip.offsetWidth / 2))) +
        'px'
    }
    const observe = () => {
      arrows[0].disabled = frame.scrollLeft < 2
      arrows[1].disabled = frame.scrollLeft + frame.clientWidth > frame.scrollWidth - 2
      focusX = 300 + (frame.scrollLeft + (frame.clientWidth - world.clientWidth) / 2) / scale
    }
    const center = (x: number, glide = false) => {
      const target = (world.clientWidth - frame.clientWidth) / 2 + (x - 300) * scale
      frame.scrollTo({ left: target, behavior: glide && animate ? 'smooth' : 'instant' })
      observe()
    }
    const draw = () => paint?.(tick, hand)
    const street = CampPixel.image(s.loc)
    const fresh = () => {
      if (!active || !room.isConnected) return
      paint = art.paint(canvas, s, snapshot, street)
      draw()
    }
    const resize = () => {
      const w = frame.clientWidth,
        h = frame.clientHeight
      if (!h || !w) return
      scale = h / 360
      const logical = Math.max(600, Math.ceil(w / scale / 2) * 2)
      world.style.width = logical * scale + 'px'
      stage.style.width = 600 * scale + 'px'
      canvas.width = logical
      panels.hidden = world.clientWidth <= w + 24
      center(focusX)
      fresh()
    }
    resize()
    if (!street.complete) on(street, 'load', fresh)
    if (!document.fonts.check('12px "Fusion Pixel SC"'))
      document.fonts.load('12px "Fusion Pixel SC"').then(fresh, fresh)
    const observer = new ResizeObserver(() => {
      if (
        Math.abs(frame.clientHeight - 360 * scale) >= 1 ||
        Math.abs(Math.max(frame.clientWidth, 600 * scale) - world.clientWidth) > 2
      )
        resize()
    })
    observer.observe(frame)
    if (animate) {
      room.classList.add('ih-live')
      if (!same || reset || !next.stage) world.classList.add('ih-enter')
      if (motion) room.classList.add('ih-do-' + motion)
      clock = setInterval(() => {
        if (!room.isConnected) return stop()
        if (document.hidden || room.closest('[inert]')) return
        tick++
        draw()
      }, 85)
    }
    const fire = (el: HTMLElement, key: string) => {
      if (!el?.isConnected || room.closest('[inert]')) return
      const was = el.dataset.go
      el.dataset.go = key
      el.click()
      el.dataset.go = was
    }
    const at = (e: PointerEvent) => {
      const box = stage.getBoundingClientRect()
      return { x: (e.clientX - box.left) / scale, y: (e.clientY - box.top) / scale }
    }
    const clamp = (x: number, n: number) => Math.min(n, Math.max(0, Math.round(x)))
    function trace(e: PointerEvent) {
      if (!release) return
      const { item, start } = release
      const part = item.tool,
        cur: Hand = at(e),
        dx = cur.x - start.x,
        dy = cur.y - start.y
      if (!release.moved && Math.hypot(dx, dy) < 5) return
      release.moved = true
      let action = '',
        description = item.label
      hand = cur
      const target = items.find(
        (q) => q !== item && cur.x >= q.x && cur.y >= q.y && cur.x <= q.x + q.w && cur.y <= q.y + q.h
      )
      if (part === 'fob' && p) {
        if (scene === 'counter') {
          if (target?.tool === 'slot') action = 'inn:return:' + p.num
        } else if (target?.key.startsWith('inn:door:')) action = target.key
        description =
          action && target ? target.label : '拖到' + (scene === 'counter' ? '还卡槽' : p.num + ' 室门锁')
        for (const el of stage.querySelectorAll<HTMLElement>('.ih-hit'))
          el.classList.toggle('ih-target', !!action && items[Number(el.dataset.object)] === target)
      }
      if (part === 'sign') {
        action =
          Math.abs(dx) >= 41 && cur.x >= 315 && cur.x <= 520 && cur.y >= 160 && cur.y <= 300 ? item.key : ''
        description = action ? '松手签字付款' : '在纸上横划签名'
        hand.ghost = ({ path }) =>
          path(
            '#22374c',
            start.x,
            start.y,
            start.x + dx * 0.3,
            start.y - 8,
            start.x + dx * 0.6,
            cur.y + 2,
            cur.x,
            cur.y
          )
      }
      if (r && p && part.startsWith('grip')) {
        const i = Number(part.at(-1)),
          pos = clamp(r.ends[i] + dy / 23, 4)
        const y = art.hem(pos) + 5
        const x = i ? 445 : 145
        if (pos !== r.ends[i]) action = 'inn:tuck:' + i + '.' + pos
        description = pos === p.marks[i] ? '对准了' : pos < p.marks[i] ? '再往下' : '再往上'
        hand.x = x
        hand.y = y
        hand.ghost = ({ R, path, box }) => {
          const b = art.hem(r.ends[1 - i]) + 5
          for (let i = 0; i < 5; i++) path(i === 2 ? '#9b3241' : '#fff6ba', x, y + i, 590 - x, b + i)
          box(x - 9, y - 11, 19, 23, pos === p.marks[i] ? '#486c67' : '#9c2f37')
          R(x - 6, y - 1, 12, 2, '#fff3b7')
        }
      }
      if (part === 'head') {
        if (cur.y < 160) action = 'inn:pillow:' + (cur.x < 292 ? 'wall' : 'window')
        description = cur.x < 292 ? '靠墙' : '靠窗'
        hand.ghost = ({ box }) => box(cur.x - 53, cur.y - 26, 106, 51, '#f6dbad')
      }
      if (part === 'wire') {
        if (cur.x > 40 && cur.x < 242 && cur.y < 150 && cur.y > 40) action = 'inn:plug:' + (cur.x < 147 ? 0 : 1)
        description = action ? '插上电源' : '拖到通电的插座'
        hand.ghost = ({ path, box }) => {
          for (let i = 0; i <= 3; i++)
            path(i === 3 ? '#637874' : '#142331', 65, 211 + i, cur.x - 9, cur.y + 18 + i, cur.x, cur.y + i)
          box(cur.x - 14, cur.y - 9, 28, 17, '#466877')
        }
      }
      if (r && part === 'tape') {
        const i = clamp((cur.x - 132) / 105, 3)
        if (!r.curtain && Math.abs(cur.y - 194) <= 35 && Math.abs(cur.x - (132 + i * 105)) < 45)
          action = 'inn:strip:' + i
        hand.ghost = ({ box }) => box(cur.x - 21, cur.y - 7, 44, 12, '#e2c58e')
      }
      if (r && part === 'tap') {
        const i = clamp((cur.x - 80) / 22, 8)
        action = 'inn:tap:' + i
        const trial = deps.Inn.supply({ ...s, innRoom: { ...r, tap: i } })
        description = trial.blocked ? '停热水' : trial.temperature + '°C · ' + (trial.reason || '正好')
        hand.x = 80 + i * 22
        hand.y = 160
        hand.ghost = ({ box }) => box(cur.x - 9, 145, 18, 32, trial.reason ? '#863c41' : '#509789')
      }
      if (part === 'valve') {
        const v = clamp(1 + (cur.x - 422) / 16, 2)
        action = 'inn:valve:' + v
        description = ['关阀', '半开', '开足'][v]
        hand.ghost = ({ path }) => path('#fff495', 422, 249, 422 + (v - 1) * 18, 231)
      }
      if (part === 'dial') {
        const hours = (Math.atan2(cur.x - art.clockX, art.clockY - cur.y) * 360) / Math.PI
        let t = (Math.round(hours / 5) * 5 + 720) % 720
        while (t <= time.minute(s)) t += 720
        hand.alarm = t % 1440
        description = time.hm(hand.alarm) + ' 响铃'
        action = 'inn:alarm:at' + hand.alarm
      }
      if (r && part === 'pot') {
        if (cur.x > 463 && cur.x < 583 && cur.y > 131 && cur.y < 259)
          action = 'inn:pour:' + (dy > 29 && !r.cup && r.jug >= 250 ? 250 : 125)
        description = action ? (action.endsWith('250') ? '倒满' : '倒半杯') : '向搪瓷杯倾斜'
        hand.ghost = ({ box, path }) => {
          box(cur.x - 51, cur.y - 34, 53, 77, '#345961')
          if (action) path('#cdeeff', cur.x + 3, cur.y, 520, 198)
        }
      }
      if (part === 'flip' && Math.abs(dx) + Math.abs(dy) > 16) action = item.key
      if (part === 'fold' && dy < -12) action = item.key
      if (r && part === 'curtain') {
        if (Math.abs(dx) > 12) action = item.key
        hand.shade = r.curtain
          ? Math.max(59, 243 - Math.round(Math.abs(dx)))
          : Math.min(243, 59 + Math.round(Math.abs(dx)))
      }
      if (part === 'seal' && Math.hypot(dx, dy) > 11) action = item.key
      if (part === 'cord' && dy > 14) action = item.key
      if (part === 'sheets') {
        if (dx < -30 && cur.x > 105 && cur.x < 447 && cur.y > 50 && cur.y < 320) action = item.key
        const wool = item.key === 'inn:wool'
        hand.ghost = ({ R, box }) => {
          box(cur.x - 62, cur.y - 21, 97, 39, wool ? '#235769' : '#f7ddb6')
          for (let j = 0; j < 3; j++) R(cur.x - 56, cur.y - 14 + j * 11, 84, 3, wool ? '#84acac' : '#d6ad88')
        }
      }
      if (part === 'shower' && dy > 13) action = item.key
      if (part === 'drawer' && Math.abs(dy) > 9) action = item.key
      if (part === 'receiver' && Math.abs(dx) + Math.abs(dy) > 10) action = item.key
      if (part === 'cup' && dy < -14) action = item.key
      if (part === 'key' && dy > 15) action = item.key
      if (part === 'bell' && dy > 4) action = item.key
      if (part === 'stamp' && Math.abs(dx) > 10) action = item.key
      if (cur.x < 0 || cur.x > 600 || cur.y < 0 || cur.y > 360) action = ''
      release.command = action
      show(description, e.clientX, e.clientY)
      draw()
    }
    const object = (e: Event) => closest(e.target, '[data-object]')
    on(stage, 'pointerdown', (e) => {
      const el = object(e)
      if (!el || !e.isPrimary || e.button !== 0 || release) return
      const item = items[Number(el.dataset.object)]
      cancelClick = false
      if (!item.tool) return
      release = { el, item, id: e.pointerId, start: at(e) }
      hand = at(e)
      draw()
      el.setPointerCapture(e.pointerId)
    })
    on(stage, 'pointermove', (e) => {
      if (release?.id === e.pointerId) trace(e)
      else if (e.pointerType === 'mouse') show(object(e)?.getAttribute('aria-label'), e.clientX, e.clientY)
    })
    on(stage, 'click', (e) => {
      if (!cancelClick || !e.detail) return
      e.preventDefault()
      e.stopPropagation()
      cancelClick = false
    })
    const cancel = () => {
      if (release) cancelClick = true
      hand = release = null
      tip.hidden = true
      for (const item of stage.querySelectorAll('.ih-target')) item.classList.remove('ih-target')
      draw()
    }
    function finish(e: PointerEvent) {
      if (release?.id !== e.pointerId) return
      const { el, moved, command } = release
      if (!moved && e.type === 'pointerup') release = null
      cancel()
      if (!moved || e.type !== 'pointerup') return
      e.preventDefault()
      fire(el, command || 'innview:cancel')
    }
    on(stage, 'pointerup', finish)
    on(stage, 'pointercancel', cancel)
    on(stage, 'lostpointercapture', cancel)
    on(stage, 'pointerleave', () => {
      if (!release) tip.hidden = true
    })
    window.addEventListener('blur', cancel, { signal: events.signal })
    window.addEventListener('pagehide', cancel, { signal: events.signal })
    document.addEventListener('freeze', cancel, { signal: events.signal })
    document.addEventListener('visibilitychange', cancel, { signal: events.signal })
    on(frame, 'scroll', observe)
    on(stage, 'focusin', (e) => {
      const el = object(e)
      if (!el || !el.matches(':focus-visible')) return
      const it = items[Number(el.dataset.object)]
      center(it.x + it.w / 2)
      const box = el.getBoundingClientRect()
      show(it.label, box.left + box.width / 2, box.top)
    })
    on(stage, 'focusout', () => {
      tip.hidden = true
    })
    for (let i = 0; i < 2; i++)
      on(arrows[i], 'click', () => center(focusX + ((i ? 1 : -1) * frame.clientWidth * 0.72) / scale, true))
    on(room, 'keydown', (e) => {
      if (e.defaultPrevented || e.altKey || e.metaKey || e.ctrlKey || !e.key.startsWith('Arrow')) return
      const el = object(e)
      if (!el) return
      const q = items[Number(el.dataset.object)]
      const dir = ['ArrowRight', 'ArrowDown'].includes(e.key) ? 1 : -1
      let command
      if (r && (q.tool.startsWith('grip') || q.tool === 'slot0' || q.tool === 'slot1')) {
        const i = Number(q.tool.at(-1)),
          value = r.ends[i] + dir
        if (value >= 0 && value <= 4) command = 'inn:tuck:' + i + '.' + value
      } else if (q.tool === 'dial' || q.key.startsWith('inn:alarm:')) {
        const adjustments: Record<string, number> = { ArrowLeft: -5, ArrowRight: 5, ArrowUp: 60, ArrowDown: -60 }
        const delta = adjustments[e.key]
        command = 'inn:alarm:at' + (((hot.display ?? 0) + 1440 + delta) % 1440)
      } else if (r && q.tool === 'tap') command = 'inn:tap:' + clamp(r.tap + dir, 8)
      else if (q.tool === 'head') command = 'inn:pillow:' + (dir === 1 ? 'window' : 'wall')
      else if (r && q.tool === 'valve') command = 'inn:valve:' + clamp(r.valve + dir, 2)
      else {
        const x = q.x + q.w / 2,
          y = q.y + q.h / 2
        const horizontal = ['ArrowLeft', 'ArrowRight'].includes(e.key)
        let distance = Infinity,
          choice
        for (let i = 0; i < items.length; i++) {
          const a = items[i]
          const dx = a.x + a.w / 2 - x,
            dy = a.y + a.h / 2 - y
          if ((horizontal ? dx : dy) * dir <= 0) continue
          const d = Math.hypot(dx, dy) + Math.abs(horizontal ? dy : dx) * 2
          if (d < distance) {
            distance = d
            choice = i
          }
        }
        if (choice !== undefined) stage.querySelector<HTMLElement>('[data-object="' + choice + '"]')?.focus()
      }
      e.preventDefault()
      if (command) fire(el, command)
    })
    stop = () => {
      active = false
      clearInterval(clock)
      observer.disconnect()
      events.abort()
    }
    reset = false
    motion = ''
  }
  function pause() {
    stop()
    stop = () => {}
    next = null
  }
  function confirm(s: State, a: string, b: string): Confirmation {
    if (a === 'door') tried = +b
    return null
  }
  return Object.freeze({ view, enter, after, select, mount, pause, confirm })
}
