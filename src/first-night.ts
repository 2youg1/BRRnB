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
import { Icon } from './icons.ts'
type Choice = (id: string, label: string) => string
type Demo = (s: State, pick: string | undefined, choice: Choice) => string[]
type Dependencies = {
  Metabolism: MetabolismApi
  Grocer: GrocerApi
  Trades: TradesApi
  Provisions: ProvisionsApi
  AIAccount: AIAccountApi
  W: { zones: readonly (readonly [string, ...unknown[]])[]; orders(s: State): Freight[] }
  Aisle: { art(item: Good): string }
  Cargo: { own(s: State): string }
  AskDesk: { expression(key: string, index: number): string }
}

export function createFirstNight(deps: Dependencies) {
  const pages: [string, string, string, Demo][] = [
    ['认认路', 'phone', '地图 → 选街区　手机 → 问津', orient],
    ['赚第一笔', 'street', '街边 → 今日工单', work],
    ['逛便利店', 'street', '街边 → 街坊采买 → 小卖部', shop],
    ['吃饭喝水', 'pack', '随身 → 食袋与日用', eat],
    ['找公厕', 'street', '街边 → 街边公厕', toilet],
    ['旧货交易', 'street', '东站广场或红砖里 → 街边 → 旧货市场', trade],
    ['布置车厢', 'truck', '货厢 → 铺开过夜 / 收起铺盖', arrange],
    ['找地方睡', 'night', '睡觉 → 定好闹钟 → 选落脚处', sleep],
  ]
  const product = (id: string) => {
    const item = required(deps.Provisions.item(id))
    return deps.Aisle.art(item) + '<span>' + item.name + '</span>'
  }
  function orient(s: State, pick: string | undefined, choice: Choice) {
    return [
      '先坐好，暖暖手。咱们只拿今天举个例子，去哪儿、怎么过，都听你的。',
      choice('map', Icon('pin') + deps.W.zones[s.loc][0]) +
        choice('wallet', Icon('wallet') + '钱包') +
        choice('ask', Icon('phone') + '问津'),
      pick === 'map'
        ? '在地图上切换招工、饭摊或泊位，点街区看车程和路耗。出发前再看一眼天气。'
        : pick === 'ask'
          ? '手机 → 问津，问我「附近有超市吗？」在答复里点「标在地图」。发消息要花时间和电量。'
          : pick === 'wallet'
            ? '点上方余额，分清手里的现钞、手机里的钱和还没到账的工钱。点气温看天气。'
            : '点街区看路线，确认后再出发。' +
              (deps.AIAccount.countdown(s)
                ? '不认路就问我。手机上的倒计时，就是我今晚还能陪你的时间。'
                : '想问路，打开问津，选一位已订阅的助手。'),
    ]
  }
  function work(s: State, pick: string | undefined, choice: Choice) {
    const list = deps.W.orders(s).filter((j) => j.from === s.loc && !j.pro)
    const local = list.find((j) => !j.count)
    const haul = list.find((j) => j.count)
    const job = pick === 'haul' ? haul : local
    const quote = job && deps.Trades.freight(s, job)
    const pay = quote ? '预计净增 ¥' + quote.net + (pick ? '，' + quote.payday : '') + '。' : ''
    return [
      '先看工钱是现结，还是过几天到账。想在附近挣一笔，可以挑写着「现场」的活。',
      choice('local', Icon('list') + (local?.name || '现场班')) +
        choice('haul', Icon('truck') + (haul?.name || '跑货运')),
      pay +
        (pick === 'haul'
          ? '看垫付和结算日，留单后验厢装货，按路线送到再交付。'
          : '留单 → 到场登记 → 开工。照工牌做完手上的活，再看钱包。'),
    ]
  }
  function shop(s: State, pick: string | undefined, choice: Choice) {
    const meal = required(deps.Grocer.quote(s, 'shop', 'b19'))
    const water = required(deps.Grocer.quote(s, 'shop', 'v01'))
    return [
      '便利店就在这条街。提个手篮，用货架索引找饭和水，拖进篮子就行。',
      choice('meal', product(meal.id) + '¥' + meal.price) +
        choice('water', product(water.id) + '¥' + water.price),
      pick === 'meal'
        ? '点包装能看日期。红签便宜，得早点吃完。去收银台排队，拿起商品、翻到条码那一面。'
        : pick === 'water'
          ? '瓶子也要扫。条码划过红线，装袋，核对金额后用现钞或付款码结账，提袋出店。'
          : '去收银台排队。每件都要拿起、翻到条码面、扫过红线、装袋。付款后提袋出店。',
    ]
  }
  function waterAmount() {
    const bottle = required(deps.Provisions.item('v01'))
    return deps.Metabolism.milliliters({ ...bottle, nutrients: required(bottle.nutrients) })
  }
  function eat(s: State, pick: string | undefined, choice: Choice) {
    const packed = s.items.food ? '你还装了面包，先吃那个也行。' : s.meals ? '你车上也有便当。' : ''
    return [
      '结了账，饭还在袋子里。点开饭盒，吃完再拧开水瓶。' + packed,
      choice('meal', product('b19')) + choice('water', product('v01')),
      pick === 'meal'
        ? '打开饭盒的详情，选「打开便当」。出门前看一眼标期，先吃快到期的那盒。'
        : pick === 'water'
          ? '点水瓶，再点「喝 ' + waterAmount() + ' mL」。没带水也能到街边的公共饮水点接。'
          : '点饭盒，选「打开便当」。再点水瓶，选要喝的那一份。地图上点面包或水杯，也能找吃喝。',
    ]
  }
  function toilet(s: State, pick: string | undefined, choice: Choice) {
    const { fee, minutes } = Hydration.toilet
    return [
      '……这个也要我说吗？每条街都有公厕，回「街边」找就行。口袋里留两块钱。',
      choice('hook', Icon('pack') + '挂包') +
        choice('fare', Icon('wallet') + '备 ¥' + fee) +
        choice('gate', '推闸' + Icon('arrow')),
      pick === 'hook'
        ? '找亮着空灯的挂钩，把包挂上。再找闸机上的黄槽。'
        : pick === 'fare'
          ? '选零钱或付款码，再点黄槽。闸还没推开，点一次黄槽就能取回。'
          : pick === 'gate'
            ? '推闸才扣 ¥' + fee + '，用时 ' + minutes + ' 分钟。洗好手，别忘了拿包。'
            : '把包挂在空钩上，零钱或付款码对准黄槽，再推闸。开车送货前先去一趟吧。',
    ]
  }
  function trade(s: State, pick: string | undefined, choice: Choice) {
    return [
      '车里缺东西，去旧货市场看看也行。卖家说「九成新」，我建议你亲眼看一眼。',
      choice('buy', Icon('box') + '买件旧货') + choice('sell', Icon('wallet') + '卖掉闲置'),
      pick === 'buy'
        ? '早六点到晚十点能联系卖家。记下见面的街区和时间，带上验货费再出发。'
        : pick === 'sell'
          ? '把能收的物件带到秤前，先看成色、净收和结算方式，愿意再卖。'
          : '点「联系卖家」，按约定的时间去摊位看货。验货另收费，看好再交接。',
    ]
  }
  function arrange(s: State) {
    return [
      '从「我的货厢」看车。图左是车头，右边是尾门。',
      '<div class="fn-van">' + deps.Cargo.own(s) + '</div>',
      '地板上的一道刻线是二十厘米。',
    ]
  }
  function sleep(s: State, pick: string | undefined, choice: Choice) {
    return [
      '点气温看看夜里有多冷，再定闹钟。车位费不含供暖。没铺盖，放倒座椅也能歇。',
      choice('alarm', Icon('clock') + '90 分钟') + choice('park', Icon('truck') + '车内泊位'),
      pick === 'park'
        ? '车尾朝下，盯着两道黄虚线倒车。车身摆直就回正，进线后拉手刹，再选铺盖或座椅。'
        : pick === 'alarm'
          ? '「90 分钟」是小睡，也可以选自然醒。先看好明早的工单，留点赶路时间。'
          : '选车位，倒进白线，摆正拉手刹。安顿好再确认躺下。……明早，先给自己找口热的。',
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
      '<p class="fn-note">点按看示例 · 不扣钱，不走时' +
      (!next ? ' · 设置里可重看' : '') +
      '</p>'
    const tail =
      '<footer>' +
      (page ? act('guide:' + (page - 1), Icon('back') + '上一步', 'fn-prev') : '') +
      act(next ? 'guide:' + (page + 1) : 'close', (next ? next[0] : '我自己来') + Icon('arrow'), 'fn-next gold') +
      '</footer>'
    return { title: '第一夜 · ' + title, header, body, tail }
  }
  return Object.freeze({ view })
}
export type FirstNightApi = ReturnType<typeof createFirstNight>
