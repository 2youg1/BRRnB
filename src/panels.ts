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
    Study,
    Trades,
    W,
    Workdesk,
    Icon,
  } = game
  const I = Icon
  const { when, day, clock, date, power, level, zones, apps, orders, shop, H } = W
  const { playing, cfg, slot, venueViews, get } = session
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
    battery,
  } = cityViews
  const { card, heroPhoto, incidents } = stages
  function deck() {
    return { s: session.current, saved: slot.value, cfg, act, row, primary, icon, I, when, storage: slot.notice }
  }
  function instrumentLinks(k: 'info' | 'body', source: string) {
    const s = playing()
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
    const action =
      own && s.mode === 'city' && !s.bench && !s.shift && session.path.at(-2) !== 'care'
        ? row('nav:care', '补给与休息', '喝水 · 暖手 · 活动肩背 · 晾衣')
        : ''
    return (
      (tier === 3 ? (own ? '' : Projection.view(W.project(s, k))) + Library.excerpt(s, k) : '') + action + link
    )
  }
  function instruments(key: string) {
    const s = session.current
    if (!s) return {}
    const [view, k] = key.split(':')
    if (view === 'shelf' || view === 'pages') {
      const catalog = Library.model(s, view === 'pages')
      if (catalog.notes) catalog.clippings = Study.notes(s, ui)
      return { catalog }
    }
    if (view !== 'vitals' && view !== 'weather') return {}
    const tier = k ? W.instrument(s, k) : 0
    if (view === 'vitals') {
      const rows = W.measurements(s, tier)
      const tip =
        Frost.alert(s) || (rows[0].level >= 3 ? rows[0].reading + '。' + rows[0].detail : Exposure.status(s))
      return {
        vitals: {
          tier,
          heat: tier >= 2 ? Exposure.series(s) : null,
          photo: heroPhoto(),
          log: tier === 3 ? W.project(s, 'body') : null,
          stamp: when(s.t),
          rows,
          conditions: W.environment(s, tier),
          tip,
        },
      }
    }
    const labelTime = (at: number) => date(at).md.replace('月', '.').replace('日', '') + ' ' + clock(at)
    const stamp = (p) => ({ ...p, stamp: labelTime(p.at) })
    return {
      weather: {
        tier,
        current: stamp(W.weather(s)),
        points:
          tier === 3
            ? W.outlook(s, 2).map((p) => ({ ...stamp(p), issuedAt: labelTime(p.issued) }))
            : tier === 2
              ? Array.from({ length: Math.min(6, Math.floor(s.t / H)) }, (_, i) =>
                  stamp(W.weather(s, s.t - (i + 1) * H))
                )
              : [],
        zone: zones[s.loc][0],
      },
    }
  }
  function pane() {
    const [type, a, b] = get().split(':')
    if (type === 'setup') return ['新的冬天', Benefits.opening(session.openingTerms, ui)]
    if (type === 'settings') return ['游戏设置', ConsoleDeck.settings(deck())]
    if (type === 'credits') return ['BRR&B', ConsoleDeck.credits(deck())]
    const s = playing()
    if (Kitbag.handles(type))
      return Kitbag.view(s, type, a, b, {
        ...ui,
        card,
        heroPhoto,
        cash,
        foodBag,
        cabinLink,
        town,
        soup,
        shelterRows,
        dealer,
        odorText,
        I,
      })
    if (Folio.handles(type))
      return Folio.view(s, type, a, b, {
        ...ui,
        card,
        ribbonLink,
        incidents,
        town,
        supplyLink,
        cash,
        money,
        heroPhoto,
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
        return [s.journey.bus ? '途中' : '驾驶室', Journey.view(s, ui)]
      case 'curb':
        return ['街口', Journey.curb(s, { ...ui, destination })]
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
        return ['食袋与日用', cookLink() + Aisle.bag(s, ui) + Pantry.view(s, ui)]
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
        return ['门诊存根', Rhinitis.clip(s, ui)]
      case 'checkup':
        return ['门诊与化验', CheckupView.view(s, ui)]
      case 'nose':
        return ['随诊卡', Rhinitis.view(s, ui)]
      case 'ribbon':
        return ['行车纸带', Ribbon.view(s, session.windowDays, session.inspectDay || day(s))]
      case 'hub':
        return [Blocks.hubs[a].name, town.hub(+a, +b)]
      case 'dispatch':
        return ['劳务与回执', Workdesk.dispatch(s, ui)]
      case 'jobs':
        return ['全城招工纸', Workdesk.jobs(s, ui)]
      case 'trade':
        return [Trades.all[a].name, Workdesk.trade(s, ui, +a)]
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
        return [C.streets[a][b], area(+a, +b)]
      case 'cargo':
        return ['我的货厢', (car() && !s.parking?.hold ? '' : CatView.link(s, ui)) + cargo()]
      case 'phone':
        return ['', handset().phone()]
      case 'plans':
        return ['订阅中心', handset().plans()]
      case 'plan':
        return ['订阅套餐', handset().plan(a, +b)]
      case 'app':
        return [apps[a][1], power(s).usable ? handset().appPage(a) : handset().phone()]
      case 'battery':
        return ['电池与充电', handset().batteryPage(a, b)]
      case 'wallet':
        return [
          '钱包',
          Purse.view(s, { ...ui, cash, links: Solvency.link(s, ui) + carBill() + handset().walletLinks() }),
        ]
      case 'order':
        return [
          '招工单',
          job(
            orders(s).find((j) => j.id === a.replaceAll('-', ':')),
            false,
            b
          ),
        ]
      case 'job':
        return ['手上这单', job(s.job, true)]
      case 'radio':
        return ['车载电台', (!session.onStreet && Airwave.parked(s) ? AirwaveRoom.link(s) : '') + Radio.render()]
    }
    return ['', '']
  }
  return { pane, instruments }
}
