import type { WorldState as State } from './state'
import type { MetabolismApi } from './metabolism'
import type { createGrocer } from './grocer'
import type { createTrades } from './trades'
import type { createProvisions } from './provisions'
type GrocerApi = ReturnType<typeof createGrocer>
type TradesApi = ReturnType<typeof createTrades>
type ProvisionsApi = ReturnType<typeof createProvisions>
import { required } from './garage-state.ts'
import type { AIAccountApi } from './ai-account'
import type { Freight } from './work-state'
import type { Good } from './grocer-state'
import { Hydration } from './hydration.ts'
import { moveLabel } from './handling.ts'
import { reachableFlask } from './luggage.ts'
import { Icon } from './icons.ts'
type Choice = (id: string, label: string) => string
type Demo = (s: State, pick: string | undefined, choice: Choice) => string[]
type Dependencies = {
  Metabolism: MetabolismApi
  Grocer: GrocerApi
  Trades: TradesApi
  Provisions: ProvisionsApi
  AIAccount: AIAccountApi
  Garage: { model(s: State): string }
  Parking: { summary(s: State): string }
  W: { zones: readonly (readonly [string, ...unknown[]])[]; orders(s: State): Freight[] }
  Aisle: { art(item: Good): string }
  Cargo: { own(s: State): string }
  AskDesk: { expression(key: string, index: number): string }
}

export function createFirstNight(deps: Dependencies) {
  const pages: [string, string, string, Demo][] = [
    ['认认路', 'phone', '地图 → 选街区　街边 → 看本区', orient],
    ['赚第一笔', 'street', '街边 → 今日工单', work],
    ['逛便利店', 'street', '街边 → 街坊采买 → 小卖部', shop],
    ['吃饭喝水', 'pack', '随身 → 食袋与日用', eat],
    ['找公厕', 'street', '街边 → 街边公厕', toilet],
    ['旧货交易', 'street', '东站广场或红砖里 → 街边 → 旧货市场', trade],
    ['布置车厢', 'truck', '货厢 → 工具袋 / 行车簿', arrange],
    ['找地方睡', 'night', '睡觉 → 选时长 → 选落脚处', sleep],
  ]
  const product = (id: string) => {
    const item = required(deps.Provisions.item(id))
    return deps.Aisle.art(item) + '<span>' + item.name + '</span>'
  }
  function orient(s: State, pick: string | undefined, choice: Choice) {
    const car = deps.Garage.model(s) !== 'none'
    return [
      car
        ? '先看看车还能停多久。点「街边」，往下翻到「停车」，临停和夜泊分开算。'
        : '点「街边」看附近的店。想去远一点的地方，先在地图上点街区看路程。',
      choice('map', Icon('pin') + deps.W.zones[s.loc][0]) +
        (car ? choice('parking', Icon('truck') + '停车') : '') +
        choice('wallet', Icon('wallet') + '钱包') +
        choice('ask', Icon('phone') + '问津'),
      pick === 'map'
        ? '带「在此」的地方就是你脚下这条街。点别的街区只看路线，选好再出发。'
        : pick === 'parking'
          ? deps.Parking.summary(s)
          : pick === 'ask'
            ? '打开「手机 → 问津」，点「找超市」填好问题。发送要花时间和电量。收到地址，点「标在地图」。'
            : pick === 'wallet'
              ? '点右上角的余额。现钞和电子余额分开记，工钱还没到账就去翻「随车票夹」。'
              : '在地图上切换「招工」「饭摊」「泊位」比价。小屏先点「更多」。' +
                (deps.AIAccount.countdown(s)
                  ? '手机上的倒计时是我的订阅，今晚零点到期。'
                  : '想问路，打开问津，选一位已订阅的助手。'),
    ]
  }
  function work(s: State, pick: string | undefined, choice: Choice) {
    const list = deps.W.orders(s).filter((j) => j.from === s.loc && !j.pro)
    const local = list.find((j) => !j.count)
    const haul = list.find((j) => j.count)
    const job = pick === 'haul' ? haul : pick === 'local' ? local : undefined
    const quote = job && deps.Trades.freight(s, job)
    const pay = quote ? '预计净增 ¥' + quote.net + '，' + quote.payday + '。' : ''
    return [
      (deps.Garage.model(s) !== 'none' ? '「今日工单」在停车栏下面。' : '在「街边」往下翻到「今日工单」。') +
        '写着「现场」就留在本区干，写着几笼就得开车送。',
      choice('local', Icon('list') + (local?.name || '现场示例')) +
        choice('haul', Icon('truck') + (haul?.name || '货运示例')),
      pay +
        (pick === 'haul'
          ? (job?.cost ? '要先垫 ¥' + job.cost + '。' : '') + '留单后去装货台验厢，装好再出发。'
          : pick === 'local'
            ? '「留单」只占个名额。到了地方，点「到场登记」，再点「开工」。'
            : '点开工单，先看「预计到账」。明天才到的钱，今晚付不了车位费。'),
    ]
  }
  function shop(s: State, pick: string | undefined, choice: Choice) {
    const meal = required(deps.Grocer.quote(s, 'shop', 'b19'))
    const water = required(deps.Grocer.quote(s, 'shop', 'v01'))
    const lunch = s.items.food ? '你带了红豆面包。' : s.meals ? '你还有便当。' : ''
    return [
      (lunch ? lunch + '缺什么再买。' : '') + '进店点「提手篮」，输入品名查货。货架亮了就点开，把东西拖进篮子。',
      choice('meal', product(meal.id) + '¥' + meal.price) +
        choice('water', product(water.id) + '¥' + water.price),
      pick === 'meal'
        ? '点饭盒看日期。红签那盒便宜，标期也短。想放几天，可以「拿后排」。'
        : pick === 'water'
          ? '在「查货」旁输入「小瓶纯净水」。拿错了就点手篮，再点那瓶水放回去。'
          : '去收银台选队伍。拿起一件，看不到条码就点「翻面」。扫条码、装袋，付完钱再「提袋出店」。',
    ]
  }
  function waterAmount() {
    const bottle = required(deps.Provisions.item('v01'))
    return deps.Metabolism.milliliters({ ...bottle, nutrients: required(bottle.nutrients) })
  }
  function eat(s: State, pick: string | undefined, choice: Choice) {
    const packed = [s.items.food && '「吃面包」', s.meals && '「打开便当」'].filter(Boolean).join('或')
    return [
      (packed ? '点「随身」，在外袋选' + packed + '。' : '结完账还没吃上饭呢。点「随身」，翻到「食袋与日用」。') +
        (reachableFlask(s)?.sips
          ? '壶里还有水，点「保温壶」再选「拧开保温壶」。'
          : packed
            ? '买来的吃喝在「食袋与日用」里。'
            : ''),
      choice('meal', product('b19')) + choice('water', product('v01')),
      pick === 'meal'
        ? '打开饭盒的详情，选「打开便当」。出门前看一眼标期，先吃快到期的那盒。'
        : pick === 'water'
          ? '点水瓶，再点「喝 ' + waterAmount() + ' mL」。没带水也能到街边的公共饮水点接。'
          : '回到地图，点面包看有什么能吃，点水杯找水喝。小屏上先点身体状况那一栏。',
    ]
  }
  function toilet(s: State, pick: string | undefined, choice: Choice) {
    const { fee, minutes } = Hydration.toilet
    return [
      '每条街都有公厕。没带零钱也行，闸机认付款码。',
      choice('hook', Icon('pack') + '挂包') +
        choice('fare', Icon('wallet') + '备 ¥' + fee) +
        choice('gate', '推闸' + Icon('arrow')),
      pick === 'hook'
        ? '找亮着空灯的挂钩，把包挂上。再找闸机上的黄槽。'
        : pick === 'fare'
          ? '选零钱或付款码，再点黄槽。闸还没推开，点一次黄槽就能取回。'
          : pick === 'gate'
            ? '推闸才扣 ¥' + fee + '，用时 ' + minutes + ' 分钟。出来依次点皂液、水嘴、暖风，拿包出门。'
            : '把包挂在空钩上，零钱或付款码对准黄槽，再推闸。出来记得取包。',
    ]
  }
  function trade(s: State, pick: string | undefined, choice: Choice) {
    return [
      '看中一件旧货，先看摊在哪儿。东站约的人，去红砖里可等不到。',
      choice('buy', Icon('box') + '买件旧货') + choice('sell', Icon('wallet') + '卖掉闲置'),
      pick === 'buy'
        ? '早六点到晚十点能联系卖家。「九成新」是卖家自己写的，验货另收费。'
        : pick === 'sell'
          ? '从右边的包里挑一件，解开搭扣放上秤。拖游砣，让指针回到绿线，再压秤闩。'
          : '买东西先点「联系卖家」，记下见面时间。想卖东西就到摊前，交货前看清「净收」。',
    ]
  }
  function arrange(s: State) {
    if (s.parking?.hold)
      return ['车还留在停车场。', Icon('truck'), '点「货厢」查停车场的位置，回原街区补缴取车。']
    if (deps.Garage.model(s) === 'none')
      return ['车不在手边，先看看寄存的东西。', deps.Cargo.own(s), '今晚想找间房，去「睡觉」查附近空房。']
    const bed = s.loaded
      ? '货还在车上，等卸完再挪铺盖。'
      : s.bed === 'removed'
        ? '车里没铺盖。今晚要睡车里，停稳后选「放倒座椅」。'
        : s.bed === 'roll'
          ? '睡袋还卷着呢。白天拉货要留出过道，晚上停好车再铺也行。'
          : '铺盖和货笼得挤同一块地板。要装货，先看看尾门那头留了多宽。'
    return [
      bed,
      '<div class="fn-van">' + deps.Cargo.own(s) + '</div>',
      s.bed !== 'removed' && !s.loaded
        ? '点「工具袋」，在寝具旁选「' + moveLabel(s, 'bed') + '」。点「行车簿」看车厢尺寸。'
        : '进货厢点「行车簿」看尺寸。图左是车头，右边是尾门。',
    ]
  }
  function sleep(s: State, pick: string | undefined, choice: Choice) {
    const car = deps.Garage.model(s) !== 'none'
    const alarm = choice('alarm', Icon('clock') + '闹钟')
    const duration = '「90 分钟」是睡多久。想睡到自己醒，就选「自然醒」。安顿和入睡还要另留时间。'
    if (!car)
      return [
        '车不在手边。点「睡觉」，往下翻到「附近空房」。',
        alarm,
        pick === 'alarm' ? duration : '空房按路程远近排。点开看路线，到了再去前台办入住。',
      ]
    return [
      '点气温看夜里的预报。车位费不含供暖。' +
        (s.heat && (s.packUntil ?? 0) <= s.t
          ? '带了暖贴，可以选「泊位 · 自备暖贴」。'
          : '想住屋里，留意宿舍回执上哪天才能入住。'),
      alarm + choice('park', Icon('truck') + '倒车') + choice('bed', Icon('night') + '躺下'),
      pick === 'park'
        ? '点白线里的空位。红尾灯朝下，沿两道黄虚线倒车。车身摆直就回正，车头也进线后拉手刹。'
        : pick === 'bed'
          ? '停稳后安顿铺盖或放倒座椅，再选枕头朝哪边。最后核对费用，确认躺下才付钱。'
          : pick === 'alarm'
            ? duration
            : '想睡车里，先看泊位收多少钱。选好泊位，倒车入线，拉手刹，再安顿铺盖。',
    ]
  }
  function view(s: State, key: string, { act }: { act: (...args: string[]) => string }) {
    const [, index, picked] = key.split(':')
    const page = +index
    const [title, icon, route, demo] = pages[page]
    const next = pages[page + 1]
    const choice = (id: string, label: string) =>
      act('guide:' + page + ':' + id, label, 'fn-pick', 'aria-pressed="' + (id === picked) + '"')
    const [speech, controls, hint] = demo(s, picked, choice)
    const header =
      '<header><span>第一夜　' +
      (page + 1) +
      ' / ' +
      pages.length +
      '</span><h2>' +
      title +
      '</h2>' +
      act('back', '跳过教程', 'fn-skip') +
      '</header>' +
      '<div class="fn-meter" aria-hidden="true">' +
      pages.map((_, i) => '<i' + (i <= page ? ' class="lit"' : '') + '></i>').join('') +
      '</div>'
    const body =
      '<div class="fn-talk">' +
      deps.AskDesk.expression('c', [13, 0, 3, 5, 1, 2, 14, 9][page]) +
      '<div><b>大白龙 <small>CloseSI</small></b><p>' +
      speech +
      '</p></div></div>' +
      '<section class="fn-demo" data-dock="' +
      icon +
      '"><strong>' +
      Icon(icon) +
      route +
      '</strong><div class="fn-choices">' +
      controls +
      '</div><p role="status">' +
      hint +
      '</p></section>' +
      '<p class="fn-note">' +
      (page === 6 ? '车厢预览' : '点选项看示例') +
      ' · 不花钱，不占时间' +
      (!next ? ' · 设置里可重看' : '') +
      '</p>'
    const tail =
      '<footer>' +
      (page ? act('guide:' + (page - 1), Icon('back') + '上一步', 'fn-prev') : '') +
      act(next ? 'guide:' + (page + 1) : 'close', (next ? next[0] : '回到地图') + Icon('arrow'), 'fn-next gold') +
      '</footer>'
    return { title: '第一夜 · ' + title, header, body, tail }
  }
  return Object.freeze({ view })
}
export type FirstNightApi = ReturnType<typeof createFirstNight>
