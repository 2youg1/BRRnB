import type { Catalog } from './shelf'
import type { VitalsModel } from './vitals'
import type { WeatherModel } from './weather'
import { hasApp } from './subscriptions.ts'
import type { BrowserGame } from './browser'
import type { PlaySession } from './play-session'
import type { CityViews } from './city-views'
import type { StageViews } from './stage-views'
import { cash, act, icon, row, note, primary, money } from './ui-kit.ts'
export function createPanels(game: BrowserGame, session: PlaySession, cityViews: CityViews, stages: StageViews) {
  const {
    Academy,
    Airwave,
    AirwaveRoom,
    Aisle,
    AskDesk,
    Atlas,
    Bench,
    Benefits,
    Blocks,
    CatView,
    CheckupView,
    Complications,
    ConsoleDeck,
    Desk,
    Driving,
    Energy,
    Exposure,
    Folio,
    Frost,
    Garage,
    Gridline,
    Journey,
    Kitbag,
    Library,
    Logbook,
    MealChart,
    Motorpool,
    Pantry,
    Parking,
    Physiology,
    Projection,
    Purse,
    Radio,
    Resale,
    Rhinitis,
    Ribbon,
    Solvency,
    Shangnanze,
    Study,
    Trades,
    W,
    Workdesk,
    Icon,
  } = game
  const I = Icon
  const { when, day, clock, date, power, level, zones, apps, orders, H } = W
  const { slot, venueViews } = session
  const {
    area,
    cabinLink,
    car,
    carBill,
    cargo,
    cookLink,
    dealer,
    destination,
    foodBag,
    handset,
    job,
    odorText,
    ribbonLink,
    shelterRows,
    soup,
    supplyLink,
    town,
    ui,
  } = cityViews
  const { card, heroPhoto, incidents } = stages
  const curbUi = { ...ui, destination }
  const shared = { ...ui, card, heroPhoto, cash, town }
  function deck() {
    return {
      s: session.current,
      saved: slot.value,
      cfg: session.cfg,
      act,
      row,
      primary,
      icon,
      I,
      when,
      storage: slot.notice,
    }
  }
  function instrumentLinks(k: 'info' | 'body', source: string) {
    const s = session.playing()
    const own = k === 'body',
      tier = source ? W.instrument(s, k) : 0
    const warning = s.bench || s.shift || s.mode !== 'city'
    const link = warning
      ? ''
      : source
        ? row('nav:plan:' + k, '管理套餐', apps[k][0] + ' · 订阅与升级')
        : power(s).usable
          ? row(
              'app:' + k,
              level(s, k) ? '连接' + apps[k][0] : '查看' + apps[k][0] + '套餐',
              level(s, k) ? '已订阅' : apps[k][5],
              '',
              k
            )
          : note('手机没电了。')
    const projected = !own && tier === 3 ? W.project(s, k) : null
    const action =
      own && s.mode === 'city' && !s.bench && !s.shift && session.path.at(-2) !== 'care'
        ? row('nav:care', '补给与休息', '喝水 · 暖手 · 活动肩背 · 晾衣')
        : ''
    return (
      (tier === 3
        ? (own || Array.isArray(projected) ? '' : Projection.view(projected)) + Library.excerpt(s, k)
        : '') +
      action +
      link
    )
  }
  function instruments(key: string): { catalog?: Catalog; weather?: WeatherModel; vitals?: VitalsModel } {
    const s = session.current
    if (!s) return {}
    const [view, k] = key.split(':')
    if (view === 'shelf' || view === 'pages') {
      const catalog: Catalog = Library.model(s, view === 'pages')
      if (catalog.notes) catalog.clippings = Study.notes(s, ui)
      return { catalog }
    }
    if (view !== 'vitals' && view !== 'weather') return {}
    const tier = k ? W.instrument(s, k) : 0
    if (view === 'vitals') {
      const rows = W.measurements(s, tier)
      const log = tier === 3 ? W.project(s, 'body') : null
      const tip =
        Frost.alert(s) || (rows[0].level >= 3 ? rows[0].reading + '。' + rows[0].detail : Exposure.status(s))
      return {
        vitals: {
          tier,
          heat: tier >= 2 ? Exposure.series(s) : null,
          photo: heroPhoto(),
          log: Array.isArray(log) ? log : null,
          stamp: when(s.t),
          rows,
          conditions: W.environment(s, tier),
          tip,
        },
      }
    }
    const labelTime = (at: number) => date(at).md.replace('月', '.').replace('日', '') + ' ' + clock(at)
    const stamp = <T extends { at: number }>(p: T) => ({ ...p, stamp: labelTime(p.at) })
    const current = stamp(W.weather(s))
    const zone = zones[s.loc][0]
    if (tier === 3) {
      const points = W.outlook(s, 2).map((p) => ({ ...stamp(p), issuedAt: labelTime(p.issued) }))
      return { weather: { tier, current, zone, points } }
    }
    if (tier === 2) {
      const points = Array.from({ length: Math.min(6, Math.floor(s.t / H)) }, (_, i) =>
        stamp(W.weather(s, s.t - (i + 1) * H))
      )
      return { weather: { tier, current, zone, points } }
    }
    return { weather: { tier: tier === 1 ? 1 : 0, current, zone, points: [] } }
  }
  const hasTicket = (state: ReturnType<PlaySession['playing']>): state is Parameters<typeof Rhinitis.clip>[0] =>
    !!state.rhinitis
  function pane(): string[] {
    const [type, a, b] = session.get().split(':')
    if (type === 'setup') return ['新的冬天', Benefits.opening(session.openingTerms, ui)]
    if (type === 'settings') return ['游戏设置', ConsoleDeck.settings(deck())]
    if (type === 'credits') return ['BRR&B', ConsoleDeck.credits(deck())]
    const s = session.playing()
    if (Kitbag.handles(type))
      return Kitbag.view(s, type, a, b, {
        ...shared,
        foodBag,
        cabinLink,
        soup,
        shelterRows,
        dealer,
        odorText,
        I,
      })
    if (Folio.handles(type))
      return Folio.view(s, type, a, b, {
        ...shared,
        ribbonLink,
        incidents,
        supplyLink,
        money,
      })
    const venue = venueViews.get(type)
    if (venue) return venue.room.view(s, { ...ui, I, cash })
    switch (type) {
      case 'assistant':
        return power(s).usable ? ['问津', AskDesk.view(s, ui, a)] : ['', handset().phone()]
      case 'aiMail':
        return power(s).usable ? ['邮件', AskDesk.mailbox(s, a === 'latest')] : ['', handset().phone()]
      case 'solvency':
        return ['清算单', Solvency.report(s, ui)]
      case 'benefits':
        return ['市民服务', Benefits.view(s, ui)]
      case 'journey':
        return [s.journey?.bus ? '途中' : '驾驶室', Journey.view(s, ui)]
      case 'curb':
        return ['街口', Journey.curb(s, curbUi)]
      case 'cat':
        return CatView.view(s, ui, a)
      case 'vet':
        return CatView.hospital(s, ui, +a)
      case 'parking':
        return ['停车', Parking.view(s, ui)]
      case 'energy':
        return ['补给站', Energy.view(s, ui)]
      case 'garage':
        return ['二手车行', Garage.view(s, ui)]
      case 'motorpool':
        return ['二手车市', Motorpool.view(s, ui, a)]
      case 'vendor':
        return ['平台接单', Workdesk.vendor(s, ui, a)]
      case 'resale':
        return ['旧货市场', Resale.view(s, ui)]
      case 'diet':
        return ['饮食记录', MealChart.view(s, ui, W.instrument(s, 'body'))]
      case 'grid':
        return ['城市运行', Gridline.view(s, ui, b === 'info' ? W.instrument(s, 'info') : 0, +a)]
      case 'pantry':
        return ['食袋与日用', cookLink() + Aisle.bag(s) + Pantry.view(s, ui)]
      case 'aisle':
        return [
          {
            shop: '便利店',
            mart: '超市',
            market: '菜市',
            online: '邻里购',
            takeout: '楼下外卖',
            orders: '我的订单',
          }[a] || '货架',
          Aisle.view(s, ui, a),
        ]
      case 'weather':
        return [
          a ? '沧讯 · ' + W.plans.info[level(s, 'info') - 1]?.name : '街区气象',
          (W.winter(s).alert ? row('nav:winter', '供暖消息', W.winter(s).alert, '', 'snow') : '') +
            row('nav:grid:' + s.loc + (a ? ':info' : ''), '城市运行', '供热 · 水电 · 交通', '', 'list') +
            instrumentLinks('info', a),
        ]
      case 'cabin':
        return [car() ? '车窗与寝具' : '手机维护', Logbook.cabin(s, ui)]
      case 'vitals':
        return ['身体观察', CheckupView.link(s, ui) + Rhinitis.link(s, ui) + instrumentLinks('body', a)]
      case 'ticket':
        return ['门诊存根', hasTicket(s) ? Rhinitis.clip(s, ui) : '']
      case 'checkup':
        return ['门诊与化验', CheckupView.view(s, ui)]
      case 'nose':
        return ['随诊卡', Rhinitis.view(s, ui)]
      case 'ribbon':
        return ['行车纸带', Ribbon.view(s, session.windowDays, session.inspectDay || day(s))]
      case 'hub':
        return [Blocks.hubs[+a].name, town.hub(+a, +b)]
      case 'dispatch':
        return ['劳务与回执', Workdesk.dispatch(s, ui)]
      case 'jobs':
        return ['全城招工纸', Workdesk.jobs(s, ui)]
      case 'trade':
        return [Trades.all[+a].name, Workdesk.trade(s, ui, +a)]
      case 'academy':
        return ['A·1 学院', Workdesk.academy(s, ui)]
      case 'shift':
        if (Driving.active(s)) return ['货运驾驶室', Bench.view(s, ui)]
        if (Bench.handoff(s)) return ['货运交接', Bench.view(s, ui, card())]
        return [
          '当班工牌',
          Workdesk.shift(
            s,
            ui,
            card() +
              (s.bench
                ? Bench.view(s, ui)
                : (s.shift?.academy ? Academy.view(s, ui) : town.shift()) +
                  (s.shift
                    ? Complications.panel(s, ui) +
                      Exposure.view(s, ui) +
                      Physiology.buttons(s, ui) +
                      row('retire', '提前收工', '放弃当班收入')
                    : ''))
          ),
        ]
      case 'drawer':
        return Desk.drawer(s, ui, a)

      case 'maptools':
        return [
          '地图与工具',
          Atlas.tools(s, ui) +
            row('nav:history', '日记', '', '', 'list') +
            row('nav:time', '打发时间', '街上晃悠 · 林檎短剧', '', 'street') +
            row('nav:radio', '车载电台', Radio.status().playing ? Radio.status().title : '', '', 'sound'),
        ]
      case 'atlas':
        return ['上南泽街区', Atlas.directory(s)]
      case 'area':
        return [zones[+a][0], area(+a)]
      case 'building':
        return [Shangnanze.streets[+a][+b], area(+a, +b)]
      case 'cargo':
        return ['我的货厢', (car() && !s.parking?.hold ? '' : CatView.link(s, ui)) + cargo()]
      case 'phone':
        return ['', handset().phone()]
      case 'plans':
        return ['订阅中心', handset().plans()]
      case 'plan':
        if (!hasApp(a)) return ['订阅中心', handset().plans()]
        return ['订阅套餐', handset().plan(a, +b)]
      case 'app':
        if (!hasApp(a)) return ['', handset().phone()]
        return [apps[a][1], power(s).usable ? handset().appPage(a) : handset().phone()]
      case 'battery':
        return ['电池与充电', handset().batteryPage(a, b)]
      case 'wallet':
        return [
          '钱包',
          Purse.view(s, { ...ui, cash, links: Solvency.link(s, ui) + carBill() + handset().walletLinks() }),
        ]
      case 'order': {
        const order = orders(s).find((j) => j.id === a.replaceAll('-', ':'))
        return ['招工单', order ? job(order, false, b) : note('本班已结束。')]
      }
      case 'job':
        return ['手上这单', s.job ? job(s.job, true) : note('本班已结束。')]
      case 'radio':
        return ['车载电台', (!session.onStreet && Airwave.parked(s) ? AirwaveRoom.link(s) : '') + Radio.render()]
    }
    return ['', '']
  }
  return { pane, instruments }
}
