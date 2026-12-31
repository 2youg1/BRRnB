import type { VenuePage } from './venue-views'
import type { WorldCommand } from './commands'
import { required, type GarageState as State, type MotorsShift } from './garage-state.ts'
import type { MotorsApi } from './motors'
type Detail = ReturnType<MotorsApi['detail']>
import { canvas as findCanvas, element } from './room-elements.ts'
import { MotorsArt } from './motors-art.ts'
import { context2d } from './camp-pixel.ts'
import { day as dayOf, clock, when } from './calendar.ts'
import { revealSeconds } from './milk-sticker.ts'
import type { Cursor, DealerCheck, Ui } from './garage-state.ts'
import type { GarageApi } from './garage'
import type { MotorpoolApi } from './motorpool'
import type { MotorsCabApi, Clock } from './motors-cab'
import type { MotorsYardApi, Scan } from './motors-yard'
import type { WorldEvent } from './state'
type Dependencies = {
  Motors: MotorsApi
  MotorsCab: MotorsCabApi
  MotorsYard: MotorsYardApi
  Garage: GarageApi
  Motorpool: MotorpoolApi
  HousePower: { exitIssue(s: State): string }
  W: { zones: readonly (readonly [string, ...unknown[]])[]; forecast(s: State): { sky: string } }
  Foreman: { load(): Promise<boolean>; pose(name: string, time: number): number }
  htmlText: (t: string) => string
}

export function createMotorsRoom(deps: Dependencies) {
  const M = deps.Motors,
    A = deps.MotorsYard
  function trade(s: State, action: string, type?: string) {
    const q = deps.Garage.quote(s, action, type)
    return q?.gross !== undefined ? q : null
  }
  const spots: Record<string, number[]> = M.spots
  let objection: string,
    page: string,
    notice: WorldEvent | null,
    gossip: number,
    bid: number,
    hot: string[] | null,
    motion: string,
    firstLook = false,
    world: State,
    control: AbortController | null,
    stroke: string,
    frame: { x: number; y: number; zoom: number } | null,
    viewing: string,
    cancelGesture: (() => void) | null
  const clips = [
    ['老师傅', '“别问我这车一手几手。方向盘是两只手握的。”'],
    ['小卖部', '玻璃柜里摆着一排旧钥匙。每一把上都套了同样的兔子，只有耳朵的缺口不同。'],
    ['老师傅', '“验车那半壶茶不卖。跑一圈回来，杯子见底的，我都不敢卖他车。”'],
    ['失物招领', '一个单薄的棉手套。纸条写着“找了三年，现找另一只”。'],
  ]
  const mug = [
    '搪瓷杯底下写着“安全驾驶三十年”。最后一个字已经磨平了。',
    '摸着还有点烫手。杯把上系了圈毛线，跟师傅的围脖一个颜色。',
    '杯子底下压着张纸条。“茶水免费。杯子有主。”',
  ]
  const buyerTalk = [
    '“花盆要竖着放，过减速带您一般多快？”',
    '“最后一场收了灯，演员们还得指着这辆车回家。”',
    '“一百斤的书和一百斤的棉花，都是我一个人扛。”',
    '“不怕旧。去年那辆车，等我剥完一个橘子才打着火。”',
  ]
  const parts = ['整车', '驾驶室', '尾门']
  const yuan = (n: number) => '¥' + (n / 100).toLocaleString('zh-CN', { maximumFractionDigits: 2 })
  const flow = (n: number) => (n < 0 ? '付 ' : '收 ') + yuan(Math.abs(n))
  const btn = (a: string, title: string, cls = '', attr = '') =>
    '<button class="' + cls + '" data-go="' + a + '" ' + attr + '>' + title + '</button>'
  const go = (cmd: string, title: string, cls = '', attr = '') => btn('motors:' + cmd, title, cls, attr)
  const note = (text: string) => '<p>' + text + '</p>'
  const pageBtn = (id: string, title: string, cls = 'mx-link') => btn('motorsview:page:' + id, title, cls)
  const call = (name: string, text: string) =>
    '<div class="mx-caption" role="status"><b>' + name + '</b>' + text + '</div>'
  const depot = (s: State, u: MotorsShift) => required(M.depot(s, u.id))
  const surname = (p: Detail['p']) => ('who' in p && p.who?.name) || (p?.name ? '车主' : '老师傅')
  const stored = (s: State) => s.bed !== 'removed' || s.liner || s.items?.curtain
  const company = (s: State) => (M.desk(s) ? M.location(s) : deps.W.zones[s.loc][0] + ' · 看车点')
  const props = (id: string, name: string, cls = '') => btn(id, '<span>' + name + '</span>', 'mx-prop ' + cls)
  const thumb = (k: string) => '<canvas data-mx-print="' + k + '" aria-hidden="true"></canvas>'
  const plan = () => pageBtn('plans', '过户簿', 'mx-bound')
  const backToCar = () => pageBtn('scan', '回车边', 'mx-to-car')
  function enter(s: State) {
    const u = s.motorsShift
    gossip = dayOf(s) % clips.length
    notice = hot = null
    motion = ''
    firstLook = false
    stroke = ''
    bid = 200
    frame = null
    page = u?.id
      ? u.key && M.vehicle(s, u.id).checked === 2
        ? 'bargain'
        : u.spot &&
            (!M.reveal(u.spot, required(u.tool)) ||
              (u.spot === 'plate' ? !u.key : !Object.hasOwn(depot(s, u).notes, u.spot)))
          ? 'close'
          : 'scan'
      : 'lobby'
  }
  function lobby(s: State) {
    const id = M.meeting(s),
      p = id ? M.vehicle(s, id) : null
    const open = M.opens(s),
      desk = M.desk(s),
      obj = M.stop(s)
    const canSell = desk && !obj && deps.Garage.model(s) !== 'none'
    const ad = s.garage?.ad
    const sale = canSell ? trade(s, 'sell') : null
    const offer = canSell ? trade(s, 'offer') : null
    const waiting = deps.Garage.appointment(s)
    const idle =
      s.loc === 4
        ? '“车开进棚子，别把火车的汽笛听成发动机响。”'
        : '“看车翻寄售簿。想卖自己的，过秤估价还是拍照等人？”'
    const chat =
      hot ||
      (notice
        ? [deps.htmlText(notice.title), deps.htmlText(notice.text)]
        : !open
          ? ['铁门', '八点开场，下午六点收车。门上拴的铁丝请勿带走。']
          : obj
            ? ['师傅', obj]
            : p
              ? [surname(p), p.story]
              : waiting
                ? ['车主来信', '约在' + deps.W.zones[waiting.where][0] + '。' + when(waiting.until) + ' 前都在。']
                : [
                    '收车师傅',
                    deps.Garage.model(s) !== 'none'
                      ? idle
                      : stored(s)
                        ? '“行李还在架子上，买车后拿寄存联来取。”'
                        : '“随身包拿好。要找下辆车，就翻翻这本寄售簿。”',
                  ])
    const sign = '<strong class="mx-bay-sign">北 泽 寄 售</strong>'
    const van =
      open && !obj && p
        ? props('motors:meet:' + id, p.name + '　' + yuan(p.price) + '<i>拿手电看车</i>', 'mx-van')
        : open && sale
          ? props('motors:sell', deps.Garage.name(s) + '<i>车行收购 ' + yuan(sale.gross) + '</i>', 'mx-van')
          : ''
    return (
      sign +
      van +
      (open && ad && sale && !p ? go('cancel', '', 'mx-ad', 'aria-label="查看寄售卡"') : '') +
      (open ? props('motorsview:talk', '搭句话', 'mx-seller') + props('motorsview:cup', '茶缸', 'mx-mug') : '') +
      props('nav:motorpool', '北泽寄售簿<i>翻车源 · 约车主</i>', 'mx-catalog') +
      props('nav:garage', '车行账簿<i>车款 · 分期</i>', 'mx-accounts') +
      (open && sale
        ? props(ad ? 'motors:cancel' : 'motors:list', ad ? '撤下寄售卡' : '拍照挂牌', 'mx-camera')
        : '') +
      (offer && open
        ? props('motors:offer', deps.Garage.buyers[required(ad).who] + '出价 ' + yuan(offer.gross), 'mx-offer')
        : '') +
      call(chat[0], chat[1])
    )
  }
  function scan(s: State, u: MotorsShift, d: Detail | null) {
    const photo = !d
    const pins = photo
      ? ''
      : Object.entries(M.spots)
          .map(([k, [x, y]]) =>
            go(
              'light:' + x + '.' + y,
              '<span>' + d.details[k][0] + '</span>',
              'mx-pin',
              'style="left:' + x + '%;top:' + y + '%" aria-label="照' + d.details[k][0] + '"'
            )
          )
          .join('')
    const viewer =
      '<div class="mx-scope" data-mx-scan="' +
      (photo ? 'photo' : 'light') +
      '"><canvas aria-hidden="true"></canvas><span data-mx-sight></span>' +
      pins +
      '</div>'
    if (photo) {
      const next = !u.shots.includes('side')
        ? '整车'
        : u.shots.length < 2
          ? '驾驶室或尾门特写'
          : '夹一张特写到寄售卡上。'
      const film = u.shots
        .map((k) => {
          const shot = thumb(k) + '<span>' + parts[Object.keys(M.frames).indexOf(k)] + '</span>'
          const name = k === 'dash' ? '赶早市' : '跑长途'
          return k === 'side' || !u.shots.includes('side')
            ? '<span class="mx-print">' + shot + '</span>'
            : go('post:' + k, thumb(k) + '<span>' + name + ' · 挂牌</span>', 'mx-print')
        })
        .join('')
      return (
        viewer +
        call(
          '北泽照相铺',
          deps.htmlText(u.reply || '先拍整车，再拍驾驶室或尾门。') + '<em data-mx-hint>' + next + '</em>'
        ) +
        '<div class="mx-film">' +
        film +
        '</div><div class="mx-lens"><label>变焦 <output>1.0×</output><input type="range" min="100" max="220" step="2" value="100" aria-label="变焦"></label>' +
        go('photo', '快门', 'mx-shutter') +
        '<small>取景框可拖动或按方向键。拍照 5 分，挂牌 10 分，成交扣一成。</small></div>'
      )
    }
    const v = depot(s, u),
      p = d.p
    const missing = M.fields.find((k) => !Object.hasOwn(v.notes, k))
    const suggestion = !u.key
      ? '先找驾驶门边的铭牌，擦干净认尾号。'
      : p.checked === 2
        ? '“您说哪儿不对，咱们就到桌边谈。”'
        : missing
          ? '接下来看看' + d.details[missing][0] + '，试车得留个手记。'
          : '翻翻旧保养联。找着票就去试车。'
    const feedback = motion === 'match' || motion === 'mark' ? deps.htmlText(u.reply) : ''
    const hint = feedback + suggestion
    const paper = pageBtn(
      p.checked === 2 ? 'bargain' : 'paper',
      p.checked === 2 ? '带单子谈价' : '保养联 · 试车',
      'mx-bound'
    )
    return (
      viewer +
      call(surname(p), '<span data-mx-hint>' + hint + '</span>') +
      '<div class="mx-belt"><span class="mx-flash">拖手电照车身<br>也可以点部位</span>' +
      paper +
      (u.key ? plan() : '') +
      '</div>'
    )
  }
  function closeup(s: State, u: MotorsShift, d: Detail) {
    const k = u.spot,
      v = depot(s, u),
      info = d.details[k]
    const done = M.reveal(k, required(u.tool))
    const tag = u.key ? '钥匙尾号 ' + d.plate : '找对应的钥匙'
    const answer = !done
      ? '<span class="mx-help">手指拖动或轻点部位，键盘用方向键</span>'
      : k === 'plate'
        ? u.key
          ? '<span>' + tag + '</span>'
          : '<div class="mx-keys">' +
            d.hooks.map((digits, i) => go('match:' + i, digits, 'mx-hook')).join('') +
            '</div>'
        : '<div class="mx-memo"><small>手记 · ' +
          (Object.hasOwn(v.notes, k) ? '改记 1 分' : '2 分钟') +
          '</small>' +
          required(info[2])
            .map((option, j) =>
              go('mark:' + j, option, 'mx-pencil', v.notes[k] === j || v.proof.includes(k) ? 'disabled' : '')
            )
            .join('') +
          '</div>'
    return (
      '<div class="mx-bench"><button class="mx-probe" data-go="motors:probe" ' +
      (done ? 'disabled' : '') +
      ' aria-label="' +
      (u.tool?.sticker
        ? '灰毡下贴着个捧肚子的黄家伙，两只绿眼睛正看过来。喝完请把空瓶放回原处。'
        : M.tools[k][0]) +
      '"><canvas width="600" height="330"></canvas></button></div>' +
      call(info[0], done ? (motion === 'match' ? deps.htmlText(u.reply) : info[1]) : M.tools[k][0]) +
      '<div class="mx-answer">' +
      backToCar() +
      answer +
      '</div>'
    )
  }
  function volume(title: string, body: string, tail = '') {
    return '<section class="mx-binder"><h3>' + title + '</h3>' + body + tail + '</section>'
  }
  const ink = (text: string) => '<strong>' + text + '</strong>'
  const aside = (who: string, copy: string, items: string) =>
    '<div class="mx-right">' + call(who, copy) + items + '</div>'
  function papers(s: State, u: MotorsShift, d: Detail) {
    const v = depot(s, u),
      p = d.p,
      consigned = deps.Motorpool.is(p.id)
    const read = p.checked || v.paper
    const paid = consigned ? '调票 ¥8 · 9 分，连试车共 ¥36。' : '调票免费 · 6 分钟。'
    const slips = read
      ? note('保养存根　尾号 ' + d.plate) +
        ink(p.last.toLocaleString('zh-CN') + ' 公里') +
        note(p.clue) +
        note(p.story)
      : note('按钥匙牌找到存根，尾号 ' + (u.key ? d.plate : '还没核对') + '。' + paid) +
        '<div class="mx-stack">' +
        d.hooks
          .slice(1)
          .concat(d.hooks[0])
          .map((k, i) =>
            go(
              'ticket:' + k,
              ['保养厂存根', '冷车检查联', '冬季保养单'][i] + '<b>' + k + '</b>',
              'mx-slip',
              u.key ? '' : 'disabled'
            )
          )
          .join('') +
        '</div>'
    const left = M.fields.filter((k) => !Object.hasOwn(v.notes, k)).map((k) => d.details[k][0])
    const issue = M.driveStop(s)
    const permit = read && u.key && !left.length && !issue
    const advice = !u.key
      ? '“先找到驾驶门旁边的铭牌。”'
      : left.length
        ? '“还得看看' + left.join('、') + '。”'
        : issue || (!read ? '“旧票找到了再打火。”' : '“把杯子搁稳，拐弯别急。”')
    const terms =
      note('押 ¥100，原路退。完整复验另付 ¥' + (consigned ? 28 : 32) + '。') +
      note('试车约 21 分钟。18 点收车，没开完退押、留手记，不收复验费。')
    return (
      volume('车主手册　' + p.name, slips, terms) +
      aside(
        '老板',
        advice,
        '<div class="mx-work">' +
          backToCar() +
          (permit ? go('borrow', '拿钥匙 · 押 ¥100', 'mx-metal') : '') +
          (u.key ? plan() : '') +
          '</div>'
      )
    )
  }
  function report(p: Detail['p'], v: DealerCheck) {
    return (
      note(
        '表显 ' +
          p.km +
          ' 公里　动力余况 ' +
          Math.round(p.health * 100) +
          '%　磨耗 ' +
          Math.round(p.wear * 100) +
          '%'
      ) +
      note(
        (p.door >= 4 ? '锁扣回弹。' : '门扣合上。') +
          (p.odor ? '有积味。' : '无积味。') +
          (p.trim >= 52 ? '内衬留水印。' : '无水印。')
      ) +
      ('claim' in p && p.claim ? ink('挂牌自报 ' + p.claim + ' 分　复验 ' + p.actual + ' 分') : '') +
      (v.run
        ? note(
            v.run.spill
              ? '杯底留着一点茶叶渣。'
              : v.run.faults
                ? '双闪试过了。茶水也没洒。'
                : '归还时，师傅的热茶还满满一杯。'
          )
        : '')
    )
  }
  function bargain(s: State, u: MotorsShift, d: Detail) {
    const v = depot(s, u),
      p = d.p
    const agreed = ink('开价 ' + yuan(p.asking) + (p.concession ? '　现价 ' + yuan(p.price) : ''))
    const list = Object.entries(v.notes).map(([k, n]) => [
      k,
      d.details[k][0] + '　' + required(d.details[k][2])[n],
    ])
    const evidence = v.legacy
      ? note('旧验车单已经议过价。')
      : '<small>把记录指给车主看</small><div class="mx-evidence">' +
        list
          .concat([['report', '递上复验单']])
          .map(([k, txt]) =>
            go(
              'point:' + k,
              txt + (v.proof.includes(k) ? ' · 认下了' : ''),
              'mx-underline',
              v.proof.includes(k) ? 'disabled' : ''
            )
          )
          .join('') +
        '</div>'
    const counter = v.counter
      ? go('bid:' + v.counter / 100, '应下车主还价，抹 ' + yuan(v.counter), 'mx-counter')
      : ''
    const offer = v.legacy
      ? ''
      : '<div class="mx-bid"><label>抹零 <output>¥' +
        bid +
        '</output><input data-asking="' +
        p.asking +
        '" data-cut="' +
        v.cut / 100 +
        '" aria-label="照原价抹去" type="range" min="5" max="990" value="' +
        bid +
        '" step="5"></label>' +
        go(
          'bid:' + bid,
          '开口报 ' + yuan(p.asking - bid * 100),
          'mx-bid-now',
          bid * 100 <= v.cut ? 'disabled' : ''
        ) +
        counter +
        '</div>'
    return (
      volume('复验联　' + p.name, report(p, v) + agreed + evidence) +
      aside(
        '老板',
        deps.htmlText(u.reply || '“您看看，哪儿还要整备？”'),
        offer + '<div class="mx-work">' + backToCar() + plan() + '</div>'
      )
    )
  }
  function plans(s: State, u: MotorsShift, d: Detail) {
    const p = d.p,
      q = required(trade(s, 'buy', p.id)),
      owner = deps.Garage.model(s) !== 'none'
    const issue = s.job ? '手里还有一张货单，先送货或退单。' : deps.HousePower.exitIssue(s)
    let page =
      ink(p.name + '　' + yuan(q.price)) +
      note(
        owner
          ? '旧车收购 ' +
              yuan(q.gross) +
              '，扣搬运寄存 ' +
              yuan(q.transfer) +
              (q.old ? '、原车余款 ' + yuan(q.old) : '') +
              '。余油电和改装件随原车。'
          : stored(s)
            ? '凭寄存联取行李，装上新车。'
            : '取新车，随身包自己拿好。'
      )
    if (p.checked !== 2) page += note('未出复验联，按现状接车。日后整备自费。')
    if (issue) page += note(issue)
    else {
      page += go('review:buy', '现款　' + flow(q.cash), 'mx-underline') + note(deps.Garage.financing(s).note)
      for (const count of [2, 3, 4]) {
        const offer = trade(s, 'finance' + count, p.id)
        if (offer)
          page += go(
            'review:finance' + count,
            count + ' 期 + ' + yuan(offer.fee + offer.upfront) + '<b>首付 ' + yuan(-offer.cash) + '</b>',
            'mx-underline'
          )
      }
    }
    return (
      volume(owner ? '以旧换车' : '接新车', page) +
      aside(
        '老板',
        '“选一行，我把价款、车况和日子都写进过户单。”',
        '<div class="mx-work">' +
          backToCar() +
          pageBtn(p.checked === 2 ? 'bargain' : 'paper', p.checked === 2 ? '再谈谈' : '先试车', 'mx-bound') +
          '</div>'
      )
    )
  }
  function sale(s: State, u: MotorsShift) {
    const cancel = u.kind === 'cancel',
      offer = u.kind === 'offer',
      ad = s.garage?.ad
    const who = offer ? deps.Garage.buyers[required(ad).who] : '老板'
    const heading = deps.Garage.name(s) + '　' + deps.Garage.odometer(s) + ' 公里'
    if (cancel)
      return (
        volume(
          '寄售卡',
          ink(heading) + note('撤牌，已有报价也会取消。') + go('peel:card', '撕下寄售卡 · 5 分钟', 'mx-peel')
        ) + aside('中介', '“边上撕开个口，逆着风慢慢揭。”', '')
      )
    const q = required(trade(s, u.kind))
    const issue = s.job ? '手里有单，交付或退单后再办。' : deps.HousePower.exitIssue(s)
    const book =
      ink(heading) +
      note('收车价 ' + yuan(q.gross) + (q.commission ? '　平台扣 ' + yuan(q.commission) : '')) +
      note('搬运寄存 ' + yuan(q.transfer) + (q.old ? '　结清原车分期 ' + yuan(q.old) : '')) +
      ink('交割时' + flow(q.cash)) +
      note('交车后货厢不能过夜。工具、补给随身，固定件、余油电随车。') +
      note(issue || '请把随车的东西拿到柜台上来。')
    const words = offer ? buyerTalk[required(ad).who] : '“先看看折旧。您这车要是还在跑活儿，不着急卖。”'
    return (
      volume(offer ? '买家出价' : '车行收购 · 含车况折价', book) +
      aside(who, words, issue ? '' : go('review:' + u.kind, '摊开过户簿 · 分行李', 'mx-bound'))
    )
  }
  const goods = (title: string) =>
    '<canvas width="90" height="50" data-mx-goods="' + title + '" aria-hidden="true"></canvas>'
  function contract(s: State, u: MotorsShift, ui: Ui) {
    const [action, id] = u.order.split('-'),
      q = required(trade(s, action, id))
    const items = M.parcels(s, u),
      i = items.findIndex((_, index) => !u.sorted.includes(index))
    const cash = s.l.cash + q.cash
    const file = items
      .map(
        ([title, dest], j) =>
          '<span class="' +
          (u.sorted.includes(j) ? 'mx-filed' : '') +
          '">' +
          goods(title) +
          '<b>' +
          title +
          '</b>' +
          (u.sorted.includes(j) ? '<i>' + dest + '</i>' : '') +
          '</span>'
      )
      .join('')
    const copy = u.ink
      ? '<canvas class="mx-autograph" width="100" height="100" aria-label="签收留痕" data-mx-copy="' +
        u.ink +
        '"></canvas>'
      : ''
    const sheet =
      '<div class="mx-binder mx-bill">' +
      deps.Garage.confirm(s, q, ui, true) +
      '<div class="mx-file"><small>交接存根 · 随单留存</small><div>' +
      file +
      '</div>' +
      copy +
      '</div></div>'
    const line = u.ink
      ? go('sign:' + u.order, '盖章过户　' + flow(q.cash), 'mx-seal')
      : go('ink', '<canvas width="100" height="100"></canvas><small>从左向右签收　或按 →</small>', 'mx-line')
    const box =
      i >= 0
        ? '<div class="mx-luggage"><div class="mx-item" data-mx-item>' +
          goods(items[i][0]) +
          '<span>' +
          items[i][0] +
          '</span></div><div class="mx-crate">' +
          M.bins.map((name, n) => go('sort:' + i + '.' + n, '<span>' + name + '</span>', 'mx-bin')).join('') +
          '</div></div>'
        : cash < 0
          ? note('还差 ' + yuan(-cash) + '。')
          : '<div class="mx-ink"><b>' +
            flow(q.cash) +
            '　' +
            q.minutes +
            ' 分钟</b>' +
            (q.count
              ? note('签后余欠 ' + yuan(q.principal + q.fee))
              : note(u.id ? '盖章后按现状接手。' : '交车后，今晚得另找住处。')) +
            line +
            '</div>'
    const hint = i < 0 && !u.ink ? '“在黄纸上签收。核清价钱再盖章。”' : deps.htmlText(u.reply)
    return sheet + aside('办事员', hint, box + go('back', '收回清单，先不签', 'mx-to-car'))
  }
  function drawLine(root: HTMLElement) {
    const button = root.querySelector<HTMLElement>('.mx-line')
    if (!button) return
    const canvas = findCanvas(button, 'canvas'),
      hint = element(button, 'small')
    const ctx = MotorsArt.brush(canvas)
    let points: [number, number][] = []
    stroke = ''
    const clear = () => {
      points = []
      ctx.c.clearRect(0, 0, 100, 100)
      hint.textContent = '从左向右划线　或按 →'
      stroke = ''
    }
    const mark = (x: number, y: number) => {
      if (x < 0 || x > 100 || y < 0 || y > 100) return false
      const last = points.at(-1)
      const u = bound(x),
        v = bound(y)
      if (!last) {
        if (x > 32) return false
        points.push([u, v])
      } else {
        const dx = u - last[0],
          dy = v - last[1]
        if (Math.hypot(dx, dy) > 36) points.push([Math.round(last[0] + dx * 0.5), Math.round(last[1] + dy * 0.5)])
        if (Math.hypot(dx, dy) >= 2) points.push([u, v])
        if (points.length > 46) points = points.filter((_, i) => i % 2 === 0)
      }
      stroke = points.map((pt) => pt.join('.')).join('/')
      ctx.strip('#273f57', points.flat(), 2)
      hint.textContent = M.signed(stroke) ? '松手，留下签收线' : '沿签收线向右划'
      return true
    }
    gesture(button, mark, (ok) => {
      if (ok && M.signed(stroke)) button.click()
      else clear()
    })
    button.onclick = (e) => {
      if (e.detail || !M.signed(stroke)) {
        e.stopPropagation()
        hint.textContent = '从左向右划线　或按 →'
      }
    }
    button.onkeydown = (e) => {
      if (e.key === 'ArrowLeft') clear()
      if (e.key !== 'ArrowRight') return
      e.preventDefault()
      const at = points.length
      const x = 8 + at * 19
      mark(x, [48, 35, 59, 41, 53][at] || 50)
      if (M.signed(stroke)) button.click()
    }
  }
  function receipt(s: State) {
    const change =
      notice?.text || '交割 ' + flow(required(s.l.entries.findLast((entry) => entry.handover)).amount)
    const sold = deps.Garage.model(s) === 'none'
    const line =
      note(deps.htmlText(change)) +
      ink(
        sold ? (stored(s) ? '寄存联 · 行李还在架子上' : '随身包 · 已交还') : '新车钥匙　' + deps.Garage.name(s)
      ) +
      note('手里还剩 ' + yuan(s.l.cash)) +
      '<div class="mx-taken">' +
      goods(sold ? '随身包' : '新钥匙') +
      '<strong class="mx-stamp">交割完毕</strong></div>'
    return (
      volume('北泽寄售 · 成交联', line) +
      aside(
        '老板',
        sold ? '“存根别洗了。上回有人把字洗得只剩一个车字。”' : '“钥匙试着挂左边。右边兜里那串，是旧家的。”',
        pageBtn('lobby', sold ? (stored(s) ? '收好寄存联' : '带好随身包') : '收好新钥匙', 'mx-metal')
      )
    )
  }
  function owner(s: State, u: MotorsShift | undefined) {
    if (viewing === 'receipt') return 'sold'
    if (viewing === 'sale') return u?.kind === 'sell' ? 'welcome' : ''
    if (viewing === 'plans') return 'pitch'
    if (viewing === 'paper') return motion === 'ticket' ? 'inspect' : 'welcome'
    if (viewing !== 'bargain') return ''
    const v = depot(s, required(u))
    if (motion === 'return') return v.run?.spill ? 'tea' : 'welcome'
    if (motion === 'bid') return v.counter ? 'bid' : v.cut ? 'wink' : 'firm'
    if (motion === 'point') {
      if (!v.proof.includes(objection)) return 'firm'
      if (objection === 'paint' || objection === 'seam') return 'sweat'
      return objection === 'report' ? 'shock' : 'calm'
    }
    return v.cut ? 'wink' : 'inspect'
  }
  function portrait(root: HTMLElement, signal: AbortSignal) {
    const glass = root.querySelector<HTMLElement>('.mx-window')
    if (!glass) return () => {}
    const canvas = findCanvas(glass, 'canvas')
    const name = required(glass.dataset.mxFace)
    let before = -1
    const draw = (t: number) => {
      const frame = deps.Foreman.pose(name, t)
      const small = root.classList.contains('mx-thin')
      const ratio = root.clientWidth / root.clientHeight
      const factor = small ? 0.3 : Math.min(0.478, ratio * 0.41)
      const width = Math.round((362 * ratio * (small ? 1 : 0.492)) / factor)
      const height = Math.round((362 * (small ? 0.4 : 0.484)) / factor)
      if (frame === before && width === canvas.width && height === canvas.height) return
      canvas.width = width
      canvas.height = height
      if (A.lobbyWall(canvas, world, frame, small)) {
        before = frame
        glass.hidden = false
      }
    }
    void deps.Foreman.load().then((ready) => {
      if (ready && !signal.aborted) draw(0)
    })
    return draw
  }
  function view(s: State, ui: Ui): VenuePage {
    world = s
    const u = s.motorsShift
    if (u?.trial) return ['北泽试车道', '<div class="mx-room">' + deps.MotorsCab.html(s) + '</div>']
    const d = u?.id ? M.detail(s, u.id) : null
    viewing = !u
      ? motion === 'sign'
        ? 'receipt'
        : 'lobby'
      : u.order
        ? 'contract'
        : u.kind === 'list'
          ? 'photo'
          : !d
            ? 'sale'
            : page
    const desk = !['lobby', 'scan', 'photo', 'close'].includes(viewing)
    const who = owner(s, u)
    const charger = !u ? '' : go('leave', '放下东西　离场', 'mx-leave')
    const hdr =
      '<div class="mx-hud"><b>' +
      (d ? d.p.name + ' · ' + yuan(d.p.price) : company(s)) +
      '</b><span>' +
      clock(s.t) +
      '　' +
      deps.W.forecast(s).sky +
      '　' +
      yuan(s.l.cash) +
      '</span></div>'
    const body =
      viewing === 'receipt'
        ? receipt(s)
        : viewing === 'lobby'
          ? lobby(s)
          : viewing === 'contract'
            ? contract(s, required(u), ui)
            : viewing === 'sale'
              ? sale(s, required(u))
              : viewing === 'paper'
                ? papers(s, required(u), required(d))
                : viewing === 'bargain'
                  ? bargain(s, required(u), required(d))
                  : viewing === 'plans'
                    ? plans(s, required(u), required(d))
                    : viewing === 'close'
                      ? closeup(s, required(u), required(d))
                      : scan(s, required(u), d)
    return [
      '北泽寄售场',
      '<div class="mx-room mx-at-' +
        viewing +
        (desk ? ' mx-desk' : '') +
        '"><canvas class="mx-backdrop" aria-hidden="true"></canvas>' +
        (who
          ? '<div class="mx-window" data-mx-face="' +
            who +
            '" hidden><canvas width="362" height="362" aria-label="老板"></canvas></div>'
          : '') +
        hdr +
        charger +
        (desk ? '<div class="mx-deskflow">' + body + '</div>' : body) +
        '</div>',
    ]
  }
  function select(s: State, a: string, b: string) {
    if (a === 'page') page = b
    if (a === 'talk') hot = clips[gossip++ % clips.length]
    if (a === 'cup') hot = ['茶缸', mug[gossip++ % mug.length]]
    motion = a
  }
  function after(old: State, s: State, args: WorldCommand, events: readonly WorldEvent[]) {
    if (args[0] !== 'motors') return
    firstLook = !old.garage?.milkSticker && !!s.garage?.milkSticker
    motion = args[1]
    objection = String(args[2] ?? '')
    if (motion === 'meet') {
      page = 'scan'
      bid = 200
      hot = notice = null
    }
    if (motion === 'light') page = 'close'
    if (motion === 'mark' || (motion === 'match' && s.motorsShift?.key)) page = 'scan'
    if (motion === 'return') page = 'bargain'
    if (motion === 'list') frame = null
    if (!s.motorsShift) {
      hot = null
      notice =
        [...events].reverse().find((e) => /^(购入|换购|出售|撤下挂牌|寄售场 · 铁门边|车窗上)/.test(e.title)) ||
        null
    }
  }
  function value(s: State, a: string, b: string) {
    if (a === 'probe' || a === 'ink') return stroke
    if (a === 'photo' && frame) return [Math.round(frame.x), Math.round(frame.y), frame.zoom].join('.')
    return b
  }
  function gesture<T>(
    el: HTMLElement,
    paint: (x: number, y: number, e: PointerEvent, dx: number, dy: number) => T,
    finish: (result: T | undefined | null) => void
  ) {
    if (!el) return
    el.onpointerdown = (e) => {
      if (e.button !== 0 || !e.isPrimary) return
      e.preventDefault()
      el.setPointerCapture(e.pointerId)
      const box = el.getBoundingClientRect()
      function trace(ev: PointerEvent) {
        if (ev.pointerId !== e.pointerId) return
        const x = (100 * (ev.clientX - box.left)) / box.width,
          y = (100 * (ev.clientY - box.top)) / box.height
        return paint(x, y, ev, ev.clientX - e.clientX, ev.clientY - e.clientY)
      }
      const end = (ev: PointerEvent | null) => {
        if (ev && ev.pointerId !== e.pointerId) return
        el.onpointermove = el.onpointerup = el.onpointercancel = el.onlostpointercapture = null
        cancelGesture = null
        if (!ev && el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId)
        finish(ev?.type === 'pointerup' ? trace(ev) : null)
      }
      cancelGesture = () => end(null)
      el.onpointermove = trace
      el.onpointerup = el.onpointercancel = el.onlostpointercapture = end
      trace(e)
    }
  }
  const motions: Record<string, [number, number]> = {
    ArrowLeft: [-7, 0],
    ArrowRight: [7, 0],
    ArrowUp: [0, -7],
    ArrowDown: [0, 7],
  }
  const bound = (x: number) => Math.max(0, Math.min(100, Math.round(x)))
  function mountProbe(root: HTMLElement, reveal: boolean) {
    const u = required(world.motorsShift),
      k = u.spot,
      d = M.detail(world, u.id)
    const btn = required(root.querySelector<HTMLButtonElement>('.mx-probe')),
      canvas = findCanvas(btn, 'canvas')
    const paint = (t: Cursor) => {
      A.detail(d, k, t, canvas)
      const back = findCanvas(root, '.mx-backdrop')
      const ctx = context2d(back)
      ctx.imageSmoothingEnabled = false
      const scope = btn.getBoundingClientRect(),
        surf = root.getBoundingClientRect()
      const u = (scope.width / surf.width) * back.width,
        v = (scope.height / surf.height) * back.height
      const x = (back.width - u) / 2,
        y = ((scope.y - surf.y) / surf.height) * back.height
      ctx.drawImage(canvas, 0, 0, 600, 330, 0, 0, back.width, back.height)
      ctx.drawImage(canvas, 0, 0, 1, 330, 0, y, x + 1, v)
      ctx.drawImage(canvas, 599, 0, 1, 330, x + u - 1, y, x + 2, v)
      ctx.drawImage(canvas, 0, 0, 600, 1, x, 0, u, y + 2)
      ctx.drawImage(canvas, 0, 329, 600, 1, x, y + v - 1, u, back.height)
      ctx.fillStyle = '#07152a85'
      ctx.fillRect(0, 0, back.width, back.height)
    }
    if (reveal && u.tool?.sticker) {
      const label = u.tool
      paint(label)
      let done = false
      return (elapsed: number) => {
        if (!done) A.detail(d, k, label, canvas, elapsed)
        done = elapsed >= revealSeconds
      }
    }
    let tool: Cursor,
      points: string[] = []
    const init = () => {
      tool = { ...required(u.tool) }
      points = []
      paint(tool)
      stroke = tool.x + '.' + tool.y
    }
    init()
    if (btn.disabled) return
    const sample = (x: number, y: number) => {
      x = bound(x)
      y = bound(y)
      const dx = x - tool.x,
        dy = y - tool.y,
        steps = points.length ? Math.ceil(Math.hypot(dx, dy) / 6) : 1
      for (let j = 0; j < steps; j++) {
        const a = bound(x - (dx * (steps - j - 1)) / steps),
          b = bound(y - (dy * (steps - j - 1)) / steps)
        if (points.length >= 48) break
        M.stroke(k, tool, a, b)
        points.push(a + '.' + b)
        if (M.reveal(k, tool)) break
      }
      stroke = points.join('/')
      paint(tool)
    }
    gesture(
      btn,
      (x, y) => {
        const valid = x >= 0 && x <= 100 && y >= 0 && y <= 100
        if (valid && !M.reveal(k, tool)) sample(x, y)
        return valid
      },
      (stamp) => {
        if (stamp && points.length) btn.click()
        else init()
      }
    )
    btn.onclick = (e) => {
      if (e.detail) e.stopPropagation()
    }
    btn.onkeydown = (e) => {
      const move = motions[e.key]
      if (!move) return
      e.preventDefault()
      sample(tool.x + move[0], tool.y + move[1])
      if (M.reveal(k, tool)) btn.click()
    }
  }
  function mountScan(root: HTMLElement) {
    const scan = required(root.querySelector<Scan>('[data-mx-scan]'))
    const photo = scan.dataset.mxScan === 'photo'
    const hint = element(root, '[data-mx-hint]'),
      old = hint.textContent
    const u = required(world.motorsShift),
      d = photo ? null : M.detail(world, u.id)
    const shot = photo ? (frame ??= { x: 52, y: 46, zoom: 100 }) : null
    const paint = (x: number, y: number) => {
      x = bound(x)
      y = bound(y)
      if (shot) Object.assign(shot, { x, y })
      const hit = scan.aim(x, y, shot ? shot.zoom / 100 : 1)
      if (photo) {
        const focus = element(scan, '[data-mx-sight]').classList.contains('mx-found')
        const index = Object.keys(M.frames).indexOf(hit)
        hint.textContent = hit
          ? parts[index] +
            (u.shots.includes(hit)
              ? ' · 已夹在胶片架上'
              : focus
                ? ' · 合焦'
                : ' · 试试 ' + (M.lens[hit] / 100).toFixed(1) + '×')
          : '镜头没对上'
      } else hint.textContent = hit ? required(d).details[hit][0] + ' · 松手细看' : old
      return hit
    }
    gesture(
      scan,
      (x, y) => (x >= 0 && x <= 100 && y >= 0 && y <= 100 ? paint(x, y) : null),
      (hit) => {
        if (photo) return
        if (hit) element(scan, '[data-go="motors:light:' + spots[hit].join('.') + '"]').click()
        else hint.textContent = old
      }
    )
    if (shot) {
      const lens = required(root.querySelector<HTMLInputElement>('.mx-lens input'))
      scan.tabIndex = 0
      scan.setAttribute('aria-label', '用方向键移动取景框，回车按快门')
      scan.onkeydown = (e) => {
        if (e.key === 'Enter') {
          e.preventDefault()
          element(root, '.mx-shutter').click()
          return
        }
        const delta = motions[e.key]
        if (!delta) return
        e.preventDefault()
        paint(shot.x + delta[0], shot.y + delta[1])
      }
      lens.value = String(shot.zoom)
      const updateLens = () => {
        shot.zoom = +lens.value
        element(root, '.mx-lens output').textContent = (shot.zoom / 100).toFixed(1) + '×'
        paint(shot.x, shot.y)
      }
      lens.oninput = updateLens
      updateLens()
    } else {
      scan.addEventListener('pointermove', (e) => {
        if (e.buttons || e.pointerType !== 'mouse') return
        const box = scan.getBoundingClientRect()
        paint(((e.clientX - box.x) * 100) / box.width, ((e.clientY - box.y) * 100) / box.height)
      })
      scan.addEventListener('pointerleave', () => {
        hint.textContent = old
      })
      for (const pin of scan.querySelectorAll<HTMLElement>('.mx-pin'))
        pin.onfocus = () => {
          const [x, y] = required(pin.dataset.go).split(':')[2].split('.')
          paint(+x, +y)
        }
    }
  }
  function deskControls(root: HTMLElement) {
    drawLine(root)
    if (world.motorsShift?.order && ['sort', 'ink'].includes(motion)) {
      const sheet = element(root, '.mx-bill')
      sheet.scrollTop = sheet.scrollHeight
      const view = element(root, '.mx-deskflow')
      view.scrollTop = view.scrollHeight
    }
    const item = root.querySelector<HTMLElement>('[data-mx-item]')
    if (item) {
      const boxes = [...root.querySelectorAll('.mx-bin')]
      gesture(
        item,
        (x, y, e, dx, dy) => {
          item.style.pointerEvents = 'none'
          item.style.transform = 'translate(' + dx + 'px,' + dy + 'px)'
          const hit = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('.mx-bin')
          boxes.forEach((el) => el.classList.toggle('mx-drop', hit === el))
          return hit
        },
        (dest) => {
          item.style.pointerEvents = ''
          item.style.transform = ''
          boxes.forEach((el) => el.classList.remove('mx-drop'))
          dest?.click()
        }
      )
    }
    const slider = root.querySelector<HTMLInputElement>('.mx-bid input')
    if (slider) {
      const action = required(root.querySelector<HTMLButtonElement>('.mx-bid-now')),
        base = Number(slider.dataset.asking)
      slider.oninput = () => {
        bid = Number(slider.value)
        element(root, '.mx-bid output').textContent = '¥' + bid
        action.dataset.go = 'motors:bid:' + bid
        action.disabled = bid <= Number(slider.dataset.cut)
        action.textContent = '开口报 ' + yuan(base - bid * 100)
      }
    }
    const peel = root.querySelector<HTMLElement>('.mx-peel')
    if (peel) {
      gesture(
        peel,
        (x, y, e, dx) => {
          peel.style.clipPath = 'inset(0 0 0 ' + Math.min(90, Math.abs(dx / peel.offsetWidth) * 100) + '%)'
          return Math.abs(dx / peel.offsetWidth) > 0.45
        },
        (ok) => {
          peel.style.clipPath = ''
          if (ok) peel.click()
        }
      )
      peel.onclick = (e) => {
        if (e.detail) e.stopPropagation()
      }
      peel.textContent = '横向撕下 · 5 分钟'
    }
  }
  function pause() {
    control?.abort()
    control = cancelGesture = null
  }
  function touchRelease(root: HTMLElement, signal: AbortSignal) {
    let tap: { button: HTMLButtonElement; x: number; y: number } | null,
      disarmed = false
    const interrupt = () => {
      tap = null
      disarmed = true
      cancelGesture?.()
    }
    const capture = { signal, capture: true }
    window.addEventListener('blur', interrupt, { signal })
    window.addEventListener('pagehide', interrupt, { signal })
    document.addEventListener('visibilitychange', interrupt, { signal })
    document.addEventListener('freeze', interrupt, { signal })
    root.addEventListener(
      'pointerdown',
      () => {
        disarmed = false
      },
      capture
    )
    root.addEventListener(
      'click',
      (e) => {
        if (!disarmed || !e.detail) return
        e.stopPropagation()
        e.preventDefault()
      },
      capture
    )
    root.addEventListener(
      'touchstart',
      (e) => {
        const button = e.target instanceof Element ? e.target.closest<HTMLButtonElement>('button[data-go]') : null
        tap =
          !button ||
          button.disabled ||
          button.matches('.mx-peel,.mx-key,.mx-notch,.mx-probe,.mx-line') ||
          e.touches.length !== 1
            ? null
            : { button, x: e.touches[0].clientX, y: e.touches[0].clientY }
      },
      { signal, passive: true }
    )
    root.addEventListener(
      'touchcancel',
      () => {
        tap = null
      },
      { signal }
    )
    root.addEventListener(
      'touchend',
      (e) => {
        if (!tap || !e.cancelable || e.touches.length || e.changedTouches.length !== 1) return
        const { button, x, y } = tap,
          { clientX, clientY } = e.changedTouches[0]
        tap = null
        if (
          Math.hypot(x - clientX, y - clientY) > 14 ||
          !button.contains(document.elementFromPoint(clientX, clientY))
        )
          return
        e.preventDefault()
        button.click()
      },
      { signal, passive: false }
    )
  }
  function mount(same: boolean, still: boolean, clock: Clock) {
    pause()
    const root = document.querySelector<HTMLElement>('.mx-room')
    if (!root) return
    control = new AbortController()
    const { signal } = control
    touchRelease(root, signal)
    required(root.closest('.scroll')).scrollTop = 0
    root.classList.toggle('mx-still', still)
    void deps.Foreman.load()
    if (world.motorsShift?.trial) return deps.MotorsCab.mount(root, world, still, clock, signal)
    const canvas = findCanvas(root, '.mx-backdrop')
    const face = portrait(root, signal)
    const reveal = firstLook && !still && !matchMedia('(prefers-reduced-motion: reduce)').matches
    firstLook = false
    let paint: (t: number) => void,
      raf: number,
      prior = performance.now(),
      elapsed = 0
    const resize = () => {
      const { width, height } = root.getBoundingClientRect()
      const scale = Math.max(1, width / 818, height / 536)
      canvas.width = Math.round(width / scale)
      canvas.height = Math.round(height / scale)
      const small = width < height * 1.08
      root.classList.toggle('mx-thin', small)
      const u = world.motorsShift
      const no =
        (motion === 'sort' && u?.reply.includes('回来')) ||
        (motion === 'point' && !u?.reply.includes('认') && !u?.reply.includes('白纸')) ||
        (motion === 'bid' && u?.reply.includes('最多'))
      const look = no ? 'no' : ['point', 'bid', 'sort', 'ink', 'talk'].includes(motion) ? 'yes' : ''
      paint =
        viewing === 'close'
          ? (mountProbe(root, reveal) ?? (() => {}))
          : A.booth(world, root, canvas, small, viewing, look)
      paint(elapsed)
      face(elapsed)
      if (frame && viewing === 'photo')
        required(root.querySelector<Scan>('[data-mx-scan]')).aim(frame.x, frame.y, frame.zoom / 100)
    }
    resize()
    window.addEventListener('resize', resize, { signal })
    if (viewing === 'scan' || viewing === 'photo') mountScan(root)
    else if (viewing !== 'close') deskControls(root)
    if (still) return
    const run = (now: number) => {
      if (!root.isConnected || signal.aborted) return
      const interval = reveal && elapsed < revealSeconds ? 1000 / 30 : 105
      if (!document.hidden && now - prior > interval) {
        elapsed += Math.min(now - prior, 135) * 0.001
        paint(elapsed)
        face(elapsed)
        prior = now
      }
      raf = requestAnimationFrame(run)
    }
    raf = requestAnimationFrame(run)
    signal.addEventListener('abort', () => cancelAnimationFrame(raf), { once: true })
    if (
      !same ||
      [
        'page',
        'meet',
        'light',
        'review',
        'borrow',
        'return',
        'sign',
        'leave',
        'list',
        'sell',
        'cancel',
        'offer',
      ].includes(motion)
    )
      canvas.animate(
        [
          { transform: 'scale(1.075)', opacity: 0.67 },
          { transform: 'scale(1)', opacity: 1 },
        ],
        { duration: 295, easing: 'ease-out' }
      )
    if (motion === 'photo')
      root.animate([{ filter: 'brightness(2.1)' }, { filter: 'brightness(1)' }], { duration: 240 })
  }
  return Object.freeze({
    view,
    enter,
    select,
    value,
    after,
    confirm: () => null,
    mount,
    pause,
    continuous: true,
  })
}
export type MotorsRoomApi = ReturnType<typeof createMotorsRoom>
