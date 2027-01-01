import { hasApp, type AppKey } from './subscriptions.ts'
import { Film } from './film.ts'
import { htmlText } from './markup.ts'
import { missedCall } from './freight-call.ts'
import { closest } from './room-elements.ts'
import type { WorldState as State } from './state'
import type { World } from './world'
import type { SimulationServices } from './services'
import type { createAisle } from './aisle'
import type { createMealChart } from './mealchart'
type Clip = ReturnType<SimulationServices['Nightmail']['preview']>
type Rental = ReturnType<SimulationServices['Charging']['status']>
type Quote = NonNullable<ReturnType<World['subscription']>>
type Series = readonly { value: number; label: string; range?: readonly number[] }[]
type Ui = {
  act: (id: string, label: string, cls?: string, attrs?: string) => string
  row: (id: string, title: string, detail?: string, amount?: string, icon?: string, cls?: string) => string
  line: (label: string, value: string) => string
  label: (text: string) => string
  note: (text: string) => string
  primary: (go: string, label: string) => string
  cabinLink: () => string
  cash: (n: number) => string
  fee: (n: number) => string
  money: (n: number) => string
  timeLeft: (n: number) => string
  bank(): string
}
type Link = { link(s: State, ui: Ui): string }
type Services = Pick<
  SimulationServices,
  | 'AIAccount'
  | 'AskDesk'
  | 'Charging'
  | 'Climate'
  | 'Garage'
  | 'Ledger'
  | 'Linqin'
  | 'Mobile'
  | 'Moisture'
  | 'Nightmail'
  | 'Outfit'
  | 'Platform'
  | 'Power'
  | 'Provisions'
  | 'Purse'
  | 'Trades'
  | 'Vendor'
> & {
  W: World
  Benefits?: Link
  Energy?: Link
  Gridline?: { card(s: State, tier: number): string }
  MealChart: ReturnType<typeof createMealChart>
  Aisle: ReturnType<typeof createAisle>
  Brand: {
    icon(k: string, tier: number): string
    finance(): string
    pass(tier: number): string
    postcard(clip: Clip, movie: boolean): string
    skyline(a: ReturnType<World['weather']>, dark: boolean): string
  }
}
type Drag = {
  bar: HTMLElement
  rect: DOMRect
  id: number
  x: number
  first: number
  anchor: number
  live: boolean
  current: number
}
export function createHandset(services: Services) {
  const dom = typeof document === 'undefined' ? null : document
  let serial = 0
  const list = (n: number, render: (i: number) => string) =>
    Array.from({ length: n }, (_, i) => render(i)).join('')
  const svg = (cls: string, box: string, body: string) =>
    '<svg class="' + cls + '" viewBox="0 0 ' + box + '" aria-hidden="true" fill="none">' + body + '</svg>'
  const marks: Record<string, string> = {
    card: '<rect x="5" y="14" width="54" height="36" rx="8" fill="#81ffe1"/><path d="M5 24h54v7H5Z" fill="#00685f"/><rect x="12" y="38" width="15" height="5" rx="2.5" fill="#094746"/>',
    stack:
      '<path d="M7 40l25 13 25-13M7 30l25 13 25-13" stroke="#9bdcff" stroke-linecap="round" stroke-linejoin="round" stroke-width="4.5"/><path d="M5 20l27-12 27 12-27 14Z" fill="white"/>',
  }
  const utility = (k: string) => '<i class="hs-icon hs-' + k + '">' + svg('hs-mark', '64 64', marks[k]) + '</i>'
  const glyph = (d: string, cls = '') =>
    svg(
      'hs-glyph ' + cls,
      '24 24',
      '<path d="' +
        d +
        '" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>'
    )
  const next = glyph('M9 5l7 7-7 7')
  const bolt = glyph('M14 2L4 14h7l-1 8 10-13h-7Z')
  const snow = glyph(
    'M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9 4l3 3 3-3M9 20l3-3 3 3M4 10l4-1-1-4m13 9-4 1 1 4M7 19l1-4-4-1M17 5l-1 4 4 1'
  )
  function harbor(s: State) {
    const hour = services.W.minute(s) / 60
    const night = hour < 6 || hour >= 18
    const phase = Film.profile(services.W.minute(s)).night
    const climate = services.W.weather(s)
    const cold = climate.temp <= -7
    const wet = climate.precip > 0
    const haze = Math.min(0.38, Math.max(0, (12 - climate.visibility) / 26))
    const veil = '<path d="M0 125H400V264H0Z" fill="url(#hsFog)" opacity="' + (haze + (cold ? 0.16 : 0)) + '"/>'
    const flakes = wet
      ? '<g class="hs-flurry" stroke="#fdffff" stroke-linecap="round">' +
        list(
          43,
          (i) =>
            '<path d="M' +
            ((i * 59) % 426) +
            ' ' +
            (12 + ((i * 31) % 218)) +
            'l-' +
            (climate.sky === '冻雨' ? 3 : 0.6) +
            ' ' +
            (climate.sky === '冻雨' ? 7 : 1) +
            '" stroke-width="' +
            ((i % 4) * 0.48 + 0.6) +
            '" opacity="' +
            (0.26 + (i % 6) * 0.1) +
            '"/>'
        ) +
        '</g>'
      : ''
    const breath = cold
      ? '<g class="hs-frostglass"><ellipse cx="0" cy="216" rx="103" ry="163" fill="url(#hsIce)"/><ellipse cx="400" cy="219" rx="131" ry="193" fill="url(#hsIce)"/></g>'
      : ''
    const morning = [
      'oklch(40.96% 0.1232 262.7)',
      'oklch(62.8% 0.0977 243.2)',
      'oklch(89.81% 0.0707 66.7)',
      'oklch(95.33% 0.0757 95.3)',
      'oklch(86.23% 0.08 45.8)',
      'oklch(58.6% 0.0779 233.2)',
    ]
    const twilight = [
      'oklch(30.25% 0.0766 277.8)',
      'oklch(54.43% 0.0776 305.9)',
      'oklch(81.57% 0.119 53.7)',
      'oklch(95.19% 0.0713 93.5)',
      'oklch(81.08% 0.1192 50.4)',
      'oklch(53.18% 0.0617 325.4)',
    ]
    const late = [
      'oklch(20.14% 0.0642 264)',
      'oklch(35.66% 0.1 266.6)',
      'oklch(56.39% 0.0926 274.3)',
      'oklch(98.01% 0.0457 100.5)',
      'oklch(57.54% 0.1282 284.8)',
      'oklch(32.5% 0.0969 268.8)',
    ]
    const [top, mid, low, light, tint, sea] = morning.map((color, i) =>
      phase < 0.5
        ? Film.between(color, twilight[i], phase * 2)
        : Film.between(twilight[i], late[i], phase * 2 - 1)
    )
    const crane =
      '<path d="M0 0h4v-44h-4Zm-8-40h19v5H-8Zm-5-7h56v2h-56Zm10 0 5-10 5 10Z"/><path d="M-12-47l14-10 31 10m-45 6 52-6m-47 47 9-15L11 0M33-46v22" fill="none" stroke="currentColor" stroke-width=".9"/>'
    const hills = [
      'M0 166l18 4 18 16 17-7 20 11 19-15 25 14 18-2 21 8 17-5 18 13 21-4 23 8 15-6 12 5 16-4 17-22 11 3 10-7 17 3 22-21 10-7 14 8 9-5 12 6v90H0Z',
      'M0 172l31 23 35-1 15 10 21-9 21 10 15-5 19 12 42-2 14 7 34 1 18-3 30-16 13 1 28-10 8 2 34-20 26-2v77H0Z',
      'M0 186l24 19 25 1 11 7 9-1 23 11 17-1 19 12 93-1 34-2 22-8 25-4 31-14 17 4 50-18v55H0Z',
    ]
    const x = night ? 304 : hour < 9 ? 84 : hour >= 15 ? 305 : 255 + (hour - 9) * 6
    const tower = list(40, (i) => {
      const h = 4 + ((i * 7) % 17) + (i % 5 === 0 ? 9 : 0)
      return (
        '<path d="M' +
        i * 10 +
        ' 242v-' +
        h +
        'h' +
        (5 + (i % 8)) +
        'v' +
        h +
        'Z" fill="' +
        (i % 2 ? '#2a4265' : '#234363') +
        '"/><path d="M' +
        (i * 10 + 1) +
        ' ' +
        (245 - h) +
        'h3" stroke="' +
        (i % 3 ? light : '#91c1d9') +
        '"/>'
      )
    })
    return (
      '<svg viewBox="0 0 400 360" preserveAspectRatio="none" class="hs-harbor" aria-hidden="true">' +
      '<defs><linearGradient id="hsFog" x2="0" y2="1"><stop stop-color="#b9cad9" stop-opacity="0"/><stop offset=".68" stop-color="#ebffff"/><stop offset="1" stop-color="#b9cad9" stop-opacity="0"/></linearGradient>' +
      '<radialGradient id="hsIce"><stop stop-color="#e4f7ff" stop-opacity=".82"/><stop offset=".56" stop-color="#a9cff3" stop-opacity=".22"/><stop offset="1" stop-color="#b9cad9" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="hsSky" x2="0" y2="1"><stop stop-color="' +
      top +
      '"/><stop offset=".39" stop-color="' +
      mid +
      '"/><stop offset=".60" stop-color="' +
      low +
      '"/><stop offset=".69" stop-color="' +
      sea +
      '"/><stop offset="1" stop-color="#0a172c"/></linearGradient><radialGradient id="hsSun"><stop stop-color="' +
      light +
      '" stop-opacity=".7"/><stop offset="1" stop-color="' +
      tint +
      '" stop-opacity="0"/></radialGradient></defs>' +
      '<path fill="url(#hsSky)" d="M0 0h400v360H0z"/><circle cx="' +
      x +
      '" cy="181" r="125" fill="url(#hsSun)"/><circle cx="' +
      x +
      '" cy="181" r="26" fill="' +
      light +
      '"/>' +
      (night
        ? list(
            40,
            (i) =>
              '<circle cx="' +
              ((i * 37) % 400) +
              '" cy="' +
              (((i * 17) % 134) + 20) +
              '" r="' +
              (0.45 + (i % 3) * 0.27) +
              '" fill="#d8f1ff" opacity=".' +
              ((i % 6) + 2) +
              '"/>'
          )
        : '') +
      (night
        ? '<circle cx="' +
          (x + 11) +
          '" cy="174" r="23" fill="#8a88bd"/><path d="M141 146l2 5 6 2-6 2-2 5-2-5-6-2 6-2Z" fill="white" opacity=".7"/>'
        : '') +
      '<g class="hs-mist" fill="' +
      light +
      '" opacity=".27"><path d="M0 132h35l26 4h49l-17 3H0ZM186 167h48l15-2h46l30 5H219Zm110-31 50-5h54v7h-85ZM15 164h98l23 3H62Z"/></g>' +
      hills
        .map(
          (d, i) =>
            '<path d="' +
            d +
            '" opacity="' +
            [0.37, 0.65, 1][i] +
            '" fill="' +
            ['#967c95', '#59648b', '#344c71'][i] +
            '"/>'
        )
        .join('') +
      veil +
      '<g opacity=".85">' +
      tower +
      '</g><path d="M0 242h400" stroke="' +
      low +
      '" stroke-width="1.5"/>' +
      '<g class="hs-rays" transform="translate(' +
      x +
      ' 243)" fill="' +
      light +
      '">' +
      list(
        32,
        (i) =>
          '<rect x="' +
          ((i % 7) * 5 - 21) +
          '" y="' +
          i * 1.55 +
          '" width="' +
          ((i % 5) * 5 + 2) +
          '" height=".75" opacity="' +
          (0.8 - i * 0.023) +
          '"/>'
      ) +
      '</g>' +
      '<g color="#122842" fill="currentColor"><g transform="translate(43 239) scale(1.21)">' +
      crane +
      '</g><g transform="translate(81 238) scale(.73)">' +
      crane +
      '</g><path d="M0 217h23v16h66v5h26v8H0ZM307 238h14v-6h20v-5h13v-7h16v-8h30v39h-93Z"/><path d="M337 236q5-24 7-51h4l5 51Z"/><path d="M338 186h15l-8-6Zm1 7h14v4h-14Z"/></g>' +
      '<path fill="' +
      light +
      '" d="M343 187h5v5h-5ZM13 227h8v3h-8Zm56 8h13v2H69Zm298-10h3v3h-3Zm10 0h10v3h-10Z"/><path class="hs-beacon" d="M344 188 170 170v29l174-7Z" fill="' +
      light +
      '" opacity=".17"/>' +
      '<g class="hs-skiff"><path d="M145 251h41l-6 6h-29Zm11-6h11v7h-11Zm-2-2h14v2h-14Z" fill="#0f213c"/><path d="M152 253h29M160 247h4" stroke="#fff1ae" stroke-width="1.3"/><path d="M136 257h17m-7 3h34" stroke="#e7edff" opacity=".48"/></g>' +
      (night || wet
        ? ''
        : '<g class="hs-birds" stroke="#273656" fill="none" stroke-width="1.5" stroke-linecap="round"><path d="M97 160q5-2 9 3 2-5 7-5m5-6q3-1 6 3 3-4 7-4m-45 19q3-1 5 1 3-3 5-3"/></g>') +
      '<g stroke="#b7d7ef" opacity=".25">' +
      list(
        29,
        (i) =>
          '<path d="M' + ((i * 97) % 400) + ' ' + (246 + ((i * 19) % 50)) + 'h' + (4 + (i % 10) * 1.5) + '"/>'
      ) +
      '</g>' +
      breath +
      flakes +
      '</svg>'
    )
  }

  function aura() {
    return svg(
      'hs-aura',
      '146 126',
      list(
        22,
        (i) =>
          '<path d="M6 97Q31 12 95 11Q141 33 117 76Q88 119 6 97Z" transform="rotate(' +
          (i * 5 - 61) +
          ' 80 59)" stroke="oklch(86% .105 ' +
          (176 + i * 7.4) +
          ')" stroke-width="1.6" opacity=".78"/>'
      )
    )
  }
  function ring(percent: number, icon: string) {
    return (
      '<span class="hs-ring">' +
      svg(
        'hs-ringchart',
        '48 48',
        '<circle cx="24" cy="24" r="20" stroke="currentColor" stroke-opacity=".2" stroke-width="4"/><circle cx="24" cy="24" r="20" pathLength="100" stroke="currentColor" stroke-linecap="round" stroke-width="4" stroke-dasharray="' +
          percent +
          ' 100" transform="rotate(-90 24 24)"/>'
      ) +
      icon +
      '</span>'
    )
  }
  function view(s: State, ui: Ui) {
    const {
      when,
      day,
      clock,
      date,
      forecast,
      phoneTemp,
      power,
      level,
      zones,
      apps,
      orders,
      service,
      planPrice,
      D,
      H,
    } = services.W
    const { act, row, line, note, primary, cabinLink, cash, money } = ui
    const logo = (k: string, tier = level(s, k)) => (marks[k] ? utility(k) : services.Brand.icon(k, tier))
    const p = power(s)
    const network = services.Ledger.network(s)
    const paymentCost = 19 + network.extra
    const remaining = (t: number) => {
      const days = Math.floor(t / D),
        hours = Math.floor((t % D) / H)
      if (days) return days + ' 天' + (hours ? ' ' + hours + ' 小时' : '')
      if (hours) return hours + ' 小时'
      return '不足一小时'
    }
    const walletLinks = () => [services.Benefits, services.Energy].map((v) => v?.link?.(s, ui) || '').join('')
    const barrier = (q: Quote) =>
      q.amount > network.limit
        ? '弱网限 ' + cash(network.limit)
        : q.amount > electronic
          ? '电子余额不足'
          : s.l.bill?.arrears
            ? '账单欠付'
            : p.usable < paymentCost
              ? '可用电量不足'
              : ''
    function overhang(q: Quote) {
      if (q.overhang <= 0) return ''
      const ratio = 100 * Math.max(0, Math.min(1, (q.seconds - q.overhang) / Math.max(q.seconds, 1)))
      return (
        '<span class="hs-tail"><span>冬季结束后还剩 ' +
        remaining(q.overhang) +
        '，本季用不到。</span><i aria-hidden="true" style="--hs-lived:' +
        ratio +
        '%"></i></span>'
      )
    }
    function confirm(k: AppKey, q: Quote) {
      const issue = barrier(q)
      const balance = electronic - q.amount
      const after = balance >= 0 ? '扣后余 ' + cash(balance) : '还差 ' + cash(-balance)
      const outside = overhang(q)
      const line = (label: string, b: string) =>
        '<span class="hs-proof"><span>' + label + '</span><b>' + b + '</b></span>'
      const details =
        (q.toll ? line('其中通道费', cash(q.toll)) : '') +
        line('电子余额 ' + cash(electronic), after) +
        line('有效至', when(q.until))
      const state = issue ? '<span class="hs-refuse">' + issue + ' · 无法扣款</span>' : ''
      return (
        '<section class="hs-bill hs-proof' +
        q.tier +
        '"><span class="hs-accept">' +
        logo(k, q.tier) +
        '<span><small>' +
        (q.upgrading ? '升级补差' : '本次扣款') +
        '</small><strong>' +
        cash(q.amount) +
        '</strong></span></span>' +
        details +
        state +
        '<small>' +
        outside +
        '到期停用，不自动续费。</small></section>'
      )
    }
    const electronic = services.W.digital(s)
    const bill = services.Ledger.nextBill(s.l)
    const urgent = bill && (bill.arrears > 0 || bill.due <= s.t + D)
    const billLabel = bill?.arrears ? '待补扣' : '手机账单'
    const detail = bill
      ? (bill.arrears ? '含欠款 ' + cash(bill.arrears) + ' · ' : '') + when(bill.due) + ' 从电子余额扣款'
      : ''
    const billLine = bill
      ? act(
          'nav:wallet',
          '<span><b>' +
            billLabel +
            '</b><small>' +
            detail +
            '</small></span><strong>' +
            cash(bill.amount) +
            '</strong>' +
            next,
          'hs-expense' + (urgent ? ' hs-due' : '')
        )
      : ''
    const keys = Object.keys(apps).filter(hasApp)
    const active = keys.filter((k) => level(s, k)).sort((a, b) => s.subs[a].until - s.subs[b].until)
    const first = active[0]
    const soon = first && s.subs[first].until <= s.t + D
    const badge = (k: AppKey, rank = level(s, k)) =>
      '<em class="hs-badge hs-b' +
      rank +
      '">' +
      (rank ? services.W.plans[k][rank - 1].name : s.subs[k] ? '已到期' : '未订阅') +
      '</em>'
    const tariff = services.W.pressures(s).find((e) => e.key === 'tariff')
    const quote = (k: AppKey, tier: number) => planPrice({ ...s, subs: {} }, k, tier)
    const total = active.reduce((sum, k) => sum + quote(k, level(s, k)), 0)
    const temp = phoneTemp(s)
    const low = p.percent <= 20
    const wet = !services.Moisture.canCharge(s)
    const state = wet
      ? '接口受潮'
      : !p.usable
        ? '电量不足'
        : s.borrowedPower
          ? services.Charging.connected(s)
            ? '借用中'
            : '未归还'
          : low
            ? '低电量'
            : p.locked >= 1
              ? '低温限电'
              : ''
    const title = (name: string, value = '') =>
      '<div class="hs-title"><h3>' + name + '</h3><span>' + value + '</span></div>'
    const envelope = (body: string, tier = 0, key = '') =>
      '<div class="hs-view hs-tier' + tier + ' hs-view-' + key + '">' + body + '</div>'
    const pocket = () => (temp < 5 ? row('warm', '放进内袋捂热', '20 分钟') : '')
    function status(key: string) {
      if (!p.usable) return '<div class="hs-status" aria-hidden="true"><div class="hs-island"><i></i></div></div>'
      const [view, k] = key.split(':')
      const tier = k && ['app', 'plan', 'weather', 'vitals'].includes(view) ? level(s, k) : 0
      const hour = services.W.minute(s) / 60
      const tone = hour < 6 || hour >= 18 ? 'night' : services.W.weather(s).temp <= -7 ? 'frost' : 'day'
      const home = key === 'phone'
      const pill = state
        ? act('nav:battery', (wet || low || s.borrowedPower ? bolt : snow) + state, 'hs-island hs-issue')
        : '<div class="hs-island" aria-hidden="true"><i></i></div>'
      const strength = 4 - [0, 2, 5, 8].indexOf(network.extra)
      const signal = svg(
        'hs-signal',
        '19 13',
        list(
          4,
          (i) =>
            '<rect x="' +
            i * 5 +
            '" y="' +
            (9 - i * 3) +
            '" width="3.5" height="' +
            (4 + i * 3) +
            '" fill="currentColor" opacity="' +
            (i < strength ? 1 : 0.28) +
            '" rx="1.25"/>'
        )
      )
      const cell =
        '<i class="hs-cell' +
        (low ? ' hs-low' : '') +
        '" style="--soc:' +
        p.percent +
        '%"><b>' +
        p.percent +
        '</b></i>'
      return (
        (home && p.usable ? harbor(s) : '') +
        '<div class="hs-status hs-tier' +
        tier +
        ' hs-tone-' +
        tone +
        '"><time>' +
        (home && p.usable ? zones[s.loc][0] : clock(s.t)) +
        '</time>' +
        pill +
        '<span aria-label="' +
        (network.text || '网络正常') +
        '，电量 ' +
        p.percent +
        '%">' +
        signal +
        (strength < 3 ? '弱网' : '5G') +
        cell +
        '</span></div>'
      )
    }
    function companion() {
      const providers = ['c', 'm'] as const
      const active = providers.filter((k) => services.AIAccount.status(s, k).active)
      const one = active.length === 1 ? services.AIAccount.status(s, active[0]) : null
      const left = services.AIAccount.countdown(s)
      const label = left
        ? '零点到期 ' + left
        : one
          ? '还剩 ' + Math.ceil((one.until - s.t) / services.W.D) + '天'
          : active.length
            ? '双订阅'
            : '选服务'
      const drawing = (one ? active : providers)
        .map((k) =>
          active.includes(k)
            ? services.AskDesk.expression(k, services.AskDesk.reaction(k, s.chats?.[k]?.at(-1)), 'hs-awake')
            : services.AskDesk.mascot(k, 'hs-awake')
        )
        .join('')
      return act(
        'nav:assistant',
        '<span class="hs-faces">' +
          drawing +
          '</span><span><b>问津</b><small>' +
          (one ? one.persona : '随身助手') +
          '</small></span><span class="hs-detail">' +
          label +
          '</span>' +
          next,
        'hs-assist' + (active.length ? ' hs-enabled' : '')
      )
    }
    function phone() {
      if (s.phoneOff)
        return envelope(
          '<div class="hs-dead"><b>手机已关机</b>' +
            note('按住侧键，等它重新亮起来。') +
            primary('handset:on', '开机 · 5 分钟') +
            row('nav:battery', '给手机充电', '查看手边的电源') +
            '</div>'
        )
      if (!p.usable)
        return envelope(
          '<div class="hs-dead">' +
            ring(0, bolt) +
            '<b>屏幕没有反应</b>' +
            note(services.Power.context(s)) +
            primary('nav:battery', s.borrowedPower ? '归还充电宝' : '借共享充电宝') +
            pocket() +
            '</div>'
        )
      const t = date(s.t)
      const missed = s.history
        .slice()
        .reverse()
        .find((e) => e.title === '跑一趟 · 未接来电' && s.t - e.at < D)
      const arrival = s.platform?.orders.find((q) => q.arrived && q.zone === s.loc)
      const letter = services.AIAccount.mail(s).at(-1)
      const weather = services.W.weather(s)
      const stamp =
        '<div class="hs-hour"><time>' +
        clock(s.t) +
        '</time><span>' +
        t.md +
        ' ' +
        t.week +
        '　' +
        weather.sky +
        ' ' +
        Math.round(weather.temp) +
        '°C</span></div>'
      const detail = soon ? apps[first][0] + ' 即将到期' : active.length ? active.length + ' 项在用' : ''
      const directory = act(
        'nav:plans',
        '<b>应用</b><small>' + detail + '</small><span>订阅中心' + next + '</span>',
        'hs-directory' + (soon ? ' hs-soon' : '')
      )
      const launch = keys
        .map((k, i) => {
          const l = level(s, k)
          const [name, purpose] = apps[k]
          const caption = l || s.subs[k] ? badge(k) : '<small>' + purpose + '</small>'
          return act(
            'app:' + k,
            logo(k) + '<span>' + name + '</span>' + caption,
            'hs-launch hs-paid' + l,
            'aria-label="' +
              name +
              '，' +
              purpose +
              '，' +
              (l ? services.W.plans[k][l - 1].name : '查看订阅套餐') +
              '" style="--slot:' +
              i +
              '"'
          )
        })
        .join('')
      const energy = act(
        'nav:battery',
        ring(p.percent, p.locked >= 1 ? snow : bolt) +
          '<span><small>' +
          (state || '电池') +
          '</small><b>' +
          p.percent +
          '%</b></span>',
        'hs-fuel' + (low ? ' hs-low' : '')
      )
      const wallet = act(
        'nav:wallet',
        glyph('M3 6h17v14H3zM3 6l14-3v3M20 11h-6v4h6') +
          '<span><small>电子余额</small><b>' +
          cash(electronic) +
          '</b></span>',
        'hs-wallet' + (urgent ? ' hs-alerting' : '')
      )
      const urgentBill = urgent
        ? act(
            'nav:wallet',
            '<span>' +
              billLabel +
              ' ' +
              cash(bill.amount) +
              '</span><strong>' +
              when(bill.due) +
              '</strong>' +
              next,
            'hs-urgent'
          )
        : ''
      const caller = missedCall(s, services.W.power(s).usable)
      return (
        '<div class="hs-home">' +
        stamp +
        (caller
          ? row('nav:job', '未接来电 · ' + htmlText(caller.name), clock(caller.time), '回拨', 'phone')
          : '') +
        (missed ? row('nav:history', missed.title, missed.text, '', 'phone') : '') +
        (arrival ? row('nav:aisle:orders', '取件通知', arrival.address, '查看', 'food') : '') +
        urgentBill +
        '<div class="hs-inbox">' +
        companion() +
        (letter
          ? act(
              'nav:aiMail',
              glyph('M3 5h18v14H3zM3 6l9 7 9-7') +
                '<span><b>邮件</b><small>Misanthropic</small></span><span class="hs-detail">' +
                (letter.delivered ? '申诉回复' : letter.sent !== undefined ? '已发送' : '停用通知') +
                '</span>' +
                next,
              'hs-assist hs-mail'
            )
          : '') +
        '</div>' +
        directory +
        '<div class="hs-grid">' +
        launch +
        '</div><div class="hs-dock">' +
        energy +
        wallet +
        '</div></div>'
      )
    }
    function plans() {
      const head =
        '<section class="hs-subs">' +
        aura() +
        '<small>七日续订估算</small><strong>¥' +
        total +
        '</strong><p>' +
        active.length +
        ' / ' +
        keys.length +
        ' 项在用　·　不自动续费</p></section>'
      const item = (k: AppKey) => {
        const l = level(s, k)
        const sub = s.subs[k]
        const minutes = l ? Math.ceil((sub.until - s.t) / 60) : 0
        const left = minutes > 1440 ? Math.floor(minutes / 1440) + ' 天' : ui.timeLeft(minutes)
        const expires = l ? when(sub.until) + ' 到期' : sub ? '上期 ' + when(sub.until) + ' 截止' : apps[k][1]
        const rate = l ? services.W.subscriptionTerm(s, k) + ' 天期' : '¥' + quote(k, 1) + ' 起'
        const meter = l
          ? '<i class="hs-progress"><i style="width:' +
            Math.min(100, minutes / (services.W.subscriptionTerm(s, k) * 14.4)) +
            '%"></i></i>'
          : ''
        return act(
          'nav:plan:' + k,
          logo(k) +
            '<span><b>' +
            apps[k][0] +
            (l || sub ? badge(k) : '') +
            '</b><small>' +
            expires +
            '</small>' +
            meter +
            '</span><span>' +
            rate +
            (l ? '<small>余 ' + left + '</small>' : '') +
            '</span>',
          'hs-subitem' + (l && minutes <= 1440 ? ' hs-soon' : '')
        )
      }
      const others = keys.filter((k) => !level(s, k))
      return envelope(
        head +
          (tariff ? note(tariff.text) : '') +
          billLine +
          act('nav:wallet', '<span>电子余额</span><b>' + cash(electronic) + '</b>' + next, 'hs-credit') +
          (first ? title('生效中', '按到期时间') + active.map(item).join('') : '') +
          (others.length ? title('可订阅', '7 天 · 30 天 · 90 天') + others.map(item).join('') : ''),
        0,
        'plans'
      )
    }
    function plan(k: AppKey, selection?: number) {
      const [name, group] = apps[k]
      const tier = level(s, k)
      const days =
        tier || !services.W.terms.some((t) => t.days === selection)
          ? services.W.subscriptionTerm(s, k)
          : selection
      const offers = services.W.plans[k].flatMap((item) => {
        const term = services.W.subscription(s, k, item.tier, days)
        return term ? [{ ...item, ...term }] : []
      })
      if (!offers.length) return plans()
      const q = offers[0]
      const expires = when(q.until)
      const top =
        '<div class="hs-brand">' +
        logo(k) +
        '<span><b>' +
        name +
        '</b><small>' +
        group +
        '</small></span>' +
        badge(k) +
        '</div>'
      const payment = act(
        'nav:wallet',
        '<span>电子余额</span><b>' + cash(electronic) + '</b>' + next,
        'hs-credit'
      )
      const button = tier ? primary('app:' + k, '打开' + name) : ''
      const picker = tier
        ? ''
        : '<div class="hs-period" role="group" aria-label="选择订阅期限" style="--hs-at:' +
          services.W.terms.findIndex((t) => t.days === days) +
          '">' +
          services.W.terms
            .map((t) =>
              act(
                'term:' + k + ':' + t.days,
                '<span><b>' + t.days + '</b> 天</span><small>' + t.label + '</small>',
                '',
                'aria-pressed="' + (t.days === days) + '"'
              )
            )
            .join('') +
          '</div>'
      const outside = overhang(q)
      const intro = tier
        ? days + ' 天期' + (tier < services.W.plans[k].length ? ' · 升级按剩余时间补差' : '')
        : '至 ' + expires
      const terms =
        '，到期停用。' +
        (q.toll && tier < 3 ? '含通道费 ' + cash(q.toll) + '。' : '') +
        (network.text ? network.text : '')
      const index =
        '<div class="hs-compare" role="group" aria-label="按档位查看套餐">' +
        offers
          .map((item) => {
            const i = item.tier
            const price = i === tier ? '使用中' : i < tier ? '已包含' : (tier ? '补 ' : '') + cash(item.amount)
            return (
              '<button type="button" data-hs-tier="' +
              i +
              '" aria-label="查看 ' +
              item.name +
              ' · ' +
              price +
              '"><b>' +
              item.name +
              '</b><span>' +
              price +
              '</span></button>'
            )
          })
          .join('') +
        '</div>'
      const cards = offers
        .map((item) => {
          const i = item.tier
          const available = i > tier
          const action = available
            ? (tier ? '补 ' : '订阅 ') + cash(item.amount)
            : i === tier
              ? '已开通'
              : '已包含'
          const limit = barrier(item)
          const status =
            i === tier
              ? when(q.until) + ' 到期'
              : available && limit
                ? limit
                : available && q.overhang
                  ? '本季 ' + remaining(q.seconds - q.overhang)
                  : !tier && item.saving
                    ? '可省 ' + cash(item.saving)
                    : i === 1
                      ? '基础服务'
                      : i === 2
                        ? '含 Plus 权益'
                        : '含 Pro 权益'
          const fee =
            item.overhang && available
              ? '均摊 ' + cash(item.average) + ' / 天'
              : (item.full % item.days ? '约 ' : '') + cash(item.average) + ' / 天'
          const inner =
            services.Brand.pass(i) +
            '<span class="hs-ticket">' +
            logo(k, i) +
            '<span class="hs-plan-title"><b>' +
            item.name +
            '</b><small>' +
            fee +
            '</small></span>' +
            '<span class="hs-rights">' +
            item.description +
            '</span></span>' +
            '<span class="hs-buy"><small>' +
            status +
            '</small><strong>' +
            action +
            (available ? next : '') +
            '</strong></span>'
          const cls = 'hs-plan hs-pack' + i
          if (i === tier) return '<section tabindex="-1" class="' + cls + ' hs-running">' + inner + '</section>'
          return available
            ? act('sub:' + k + ':' + i, inner, cls)
            : '<div tabindex="-1" class="' + cls + ' hs-owned">' + inner + '</div>'
        })
        .join('')
      return envelope(
        top +
          payment +
          button +
          picker +
          '<p class="hs-terms"><span class="hs-term-end">' +
          intro +
          terms +
          '</span>' +
          outside +
          '</p>' +
          index +
          cards +
          row('nav:plans', '全部订阅', '管理生效中的服务'),
        tier,
        'plan'
      )
    }
    function rentalCard(r: Rental) {
      const q = r || services.Charging.tariff(s)
      const lights = r ? Math.ceil((4 * r.left) / services.Charging.capacity) : 4
      const plugged = r?.plugged
      const caption = !r ? '随借随还' : plugged ? '正在充电' : r.left ? '已拔线' : '电已用尽'
      const panel =
        '<div class="hs-bank-body" aria-hidden="true"><div>' +
        list(4, (i) => '<i' + (i < lights ? ' class="lit"' : '') + '></i>') +
        '</div><span>' +
        bolt +
        '</span><small>' +
        services.Charging.shared +
        ' W</small></div>'
      const stamp = !r
        ? zones[s.loc][0]
        : zones[r.zone][0] + ' · ' + clock(r.at) + ' 借出 ' + services.Mobile.borrowed(s) + ' 号'
      const face =
        '<div class="hs-rent-face"><div><small>' +
        stamp +
        '</small><h3>余电<span>共享充电宝</span></h3><b>¥' +
        q.rate +
        '<small> ／ 30 分钟</small></b></div>' +
        panel +
        '</div>'
      const foot = !r
        ? '<span>不足半小时按半小时计</span><b>可用现金</b>'
        : '<span>' + caption + ' · ' + Math.ceil(r.elapsed / 60) + ' 分钟</span><b>已计 ¥' + r.fee + '</b>'
      const more = !r
        ? ''
        : '<div class="hs-rent-time"><span>' +
          (r.next ? '下一档 · ' + clock(r.next) + ' 之后' : '租金已封顶') +
          '</span><b>押金 ¥' +
          services.Charging.deposit +
          '</b></div>'
      return (
        '<section class="hs-rent' +
        (plugged ? ' hs-wired' : '') +
        '" aria-label="共享充电宝">' +
        face +
        '<div class="hs-rent-foot">' +
        foot +
        '</div>' +
        more +
        '</section>'
      )
    }
    function rental(slip: Rental) {
      const port = wet ? note('接口的水滴灯亮了。') + cabinLink() : ''
      if (slip) {
        const lead = slip.plugged
          ? row('bankPlug:off', '拔下充电线', '仍在计费', '1 分钟')
          : !wet && slip.left > 0 && p.charge < p.capacity
            ? row('bankPlug:on', '接回充电线', services.Charging.shared + ' W', '1 分钟')
            : ''
        return (
          rentalCard(slip) +
          row(
            'charge:return',
            '在这里归还',
            '原路退回 · ' + services.Charging.quote(s, 'return').duration + ' 分钟',
            '退 ¥' + slip.refund,
            '',
            'hs-handback'
          ) +
          lead +
          port
        )
      }
      if (wet) return port
      const q = services.Charging.quote(s, 'take')
      if (!('delay' in q && 'extra' in q)) return ''
      const delay =
        q.delay || q.extra
          ? note(
              [q.delay && '排队约 ' + q.delay + ' 分钟', q.extra && '本次加收 ¥' + q.extra]
                .filter(Boolean)
                .join(' · ')
            )
          : ''
      const take = !q.issue
        ? row(
            'charge:take',
            '带走充电',
            '押金 ¥' + services.Charging.deposit + ' · 异地可还',
            q.duration + ' 分钟',
            '',
            'hs-take'
          )
        : note(q.issue)
      const stay = [10, 80, 100]
        .map((v) => {
          const offer = services.Charging.short(s, v, true)
          if (offer.issue && !offer.dark) return ''
          if (v === 10 && !offer.dark && offer.minutes < 10) return ''
          const name =
            v === 10
              ? '只充 10 分钟'
              : v === 80
                ? '电芯目标 80%'
                : offer.dark || offer.limited
                  ? '尽量充满电芯'
                  : '电芯目标 100%'
          return act(
            'charge:' + v,
            '<span><b>' +
              name +
              '</b><small>' +
              (offer.dark ? '最长 ' : '共 ') +
              offer.duration +
              ' 分钟</small></span><strong>' +
              (offer.dark ? '至多 ' : '') +
              '¥' +
              offer.fee +
              '</strong>',
            'hs-rent-row'
          )
        })
        .join('')
      return (
        rentalCard(null) +
        delay +
        take +
        (stay ? title('原地租用', '免押 · 用完即还') + '<div class="hs-rent-options">' + stay + '</div>' : '')
      )
    }
    function ownSources() {
      if (wet || services.Charging.connected(s)) return ''
      const lines = []
      const spare = s.items.bank && services.Purse.cellLink(row, s)
      if (spare) lines.push(spare)
      if (services.Provisions.has(s, 'd83')) {
        for (const op of services.Outfit.actions(s, 'd83')) {
          if (!op.go.startsWith('ration:') || op.reason) continue
          lines.push(
            row(
              op.go,
              op.title,
              (op.dark ? '最长 ' : '') + op.minutes + ' 分钟',
              op.cost ? '¥' + op.cost : '',
              'battery'
            )
          )
        }
      }
      if (services.Garage.model(s) !== 'none')
        for (const k of ['house', 'box'] as const) {
          if (k === 'house' ? !s.retrofit?.installed?.cell : !services.Provisions.has(s, 'd17')) continue
          const offers = [80, 100].map((v) => [v, services.Charging.own(s, k, v, true)] as const)
          let shown = false
          for (const [v, q] of offers) {
            if (!q.dark && q.issue) continue
            const target = '电芯 ' + v + '%'
            lines.push(
              row(
                'fastCharge:' + k + ':' + v,
                q.name + ' · ' + target,
                services.Power.ceiling + ' W 快充 · ' + (q.dark ? '最长 ' : '') + q.minutes + ' 分钟',
                (q.dark ? '≤ ' : '') + q.cost
              )
            )
            shown = true
          }
          const full = offers[offers.length - 1][1]
          if (!shown && full.minutes) lines.push(note(full.issue))
        }
      if (services.Provisions.has(s, 'd08')) {
        const wind = services.Provisions.bag(s)
          .find((v) => v.id === 'd08')
          ?.actions.find((op) => op.go === 'ration:d08:wind')
        if (wind && !wind.reason) lines.push(row(wind.go, wind.title, wind.minutes + ' 分钟', '', 'battery'))
      }
      return lines.length ? title('自备电源') + lines.join('') : ''
    }
    function batteryHealth() {
      return (
        '<section class="hs-life">' +
        ring(p.health, bolt) +
        '<span><b>电池健康度 ' +
        p.health.toFixed(2) +
        '%</b><small>满充容量 ' +
        p.capacity.toFixed(1) +
        ' / ' +
        p.design +
        ' mAh</small></span></section>'
      )
    }
    function usagePage(period: string, app: string) {
      const pro = level(s, 'body') >= 2
      const week = pro && period === 'week'
      const range = week ? 'week' : 'today'
      let data = services.Power.report(s, week, pro ? app : '')
      const selected = pro ? data.apps.find((q) => q.id === app) : undefined
      if (pro && app && !selected) data = services.Power.report(s, week)
      const mah = (n: number) => Number(n.toFixed(2)) + ' mAh'
      const tabs = pro
        ? '<div class="hs-usage-tabs" role="group" aria-label="统计区间">' +
          ['today', 'week']
            .map((id, i) =>
              act(
                'nav:battery:' + id + (selected ? ':' + selected.id : ''),
                i ? '近七天' : '今天',
                '',
                'aria-pressed="' + (id === range) + '"'
              )
            )
            .join('') +
          '</div>'
        : ''
      const series = data.series.flatMap((r) =>
        r.value === null
          ? []
          : [
              {
                label: week ? date(r.at).md : clock(r.at),
                value: Number(r.value.toFixed(2)),
              },
            ]
      )
      const chart = pro
        ? '<section class="hs-usage-plot">' +
          '<b>' +
          (selected ? selected.name : '全部用电') +
          '</b> · ' +
          (week ? '按天' : '按小时') +
          plot(series, ' mAh', 'usage', '用电量') +
          '</section>'
        : ''
      const items = data.apps
        .map((q) => {
          const icon = Object.hasOwn(apps, q.id)
            ? logo(q.id)
            : q.id === 'ask'
              ? logo('stack')
              : q.id === 'wallet'
                ? logo('card')
                : ring(100, bolt)
          const fraction = pro ? '<small>' + q.percent.toFixed(1) + '%</small>' : ''
          const bar = pro ? '<i class="hs-progress"><i style="width:' + q.percent + '%"></i></i>' : ''
          const content = icon + '<span>' + q.name + bar + '</span><b>' + mah(q.amount) + fraction + '</b>'
          const on = q.id === selected?.id
          return pro
            ? act(
                'nav:battery:' + range + (on ? '' : ':' + q.id),
                content,
                'hs-usage-row',
                'aria-pressed="' + on + '"'
              )
            : '<div class="hs-usage-row">' + content + '</div>'
        })
        .join('')
      const info = pro && data.fg ? line('林檎短剧', '刷剧 ' + Math.floor(data.fg / 60) + ' 分钟') : ''
      const plan = pro ? '' : row('nav:plan:body', '知身 Pro', '近七天用量、分时曲线与应用占比', '查看套餐')
      return envelope(
        batteryHealth() +
          tabs +
          title(week ? '近七天用电' : '今日用电', mah(data.total)) +
          '<small>' +
          when(data.since) +
          ' 至今</small>' +
          chart +
          (items || note('暂无用电记录。')) +
          info +
          plan,
        0,
        'usage'
      )
    }
    function batteryPage(period = '', app = '') {
      if (period && p.usable) return usagePage(period, app)
      const split = (key: 'usable' | 'locked') => ((100 * p[key]) / p.capacity).toFixed(3) + '%'
      const charge = !p.usable
        ? note((s.phoneOff ? '手机已关机。' : '屏幕没亮。') + services.Power.context(s))
        : '<div class="hs-battery' +
          (low ? ' hs-low' : '') +
          '"><div class="hs-power-top"><strong>' +
          p.percent +
          '<small>%</small></strong><span>机身 ' +
          temp +
          '°C<br>剩余 ' +
          Math.floor(p.charge) +
          ' mAh</span></div>' +
          '<div class="hs-charge"><i style="width:' +
          split('usable') +
          '"></i><i style="width:' +
          split('locked') +
          '"></i></div>' +
          '<div class="hs-key"><span>可用 ' +
          Math.floor(p.usable) +
          ' mAh</span><span>低温锁定 ' +
          Math.round(p.locked) +
          ' mAh</span></div><p>' +
          services.Power.context(s) +
          '</p></div>'
      const slip = services.Charging.status(s)
      const refill = rental(slip)
      const personal = ownSources()
      const replace =
        s.loc === 3
          ? service(s, 3, 9, 20)
            ? row('replace', '新湾数码 · 到店检测', '换电芯 ¥499 · 90 分钟', '免检测费')
            : note('新湾数码 09:00 — 20:00')
          : row('nav:area:3', '新湾数码', '换电池 · 09:00 — 20:00', '¥499')
      const emergency = services.Purse.canBoost(s)
        ? row('nav:wallet', '钱包 · 插卡应急', '付款码无法点亮，可用银行卡应急充电')
        : ''
      const life = !p.usable
        ? ''
        : title('电芯状态') + batteryHealth() + line('充电记录', p.cycles + ' 次 · 充满 ' + p.fullCharges + ' 次')
      return envelope(
        charge +
          (s.phoneOff ? primary('handset:on', '开机 · 5 分钟') : '') +
          (p.usable
            ? row(
                'nav:battery:today',
                '电池健康与应用用量',
                '健康度 ' + Math.round(p.health) + '% · 今日用电明细',
                '',
                'battery'
              )
            : '') +
          (p.usable ? row('handset:off', '关机', '将无法接听来电和接收消息', '3 分钟', 'phone') : '') +
          pocket() +
          emergency +
          (slip ? refill + personal : personal + refill) +
          life +
          replace,
        0,
        'power'
      )
    }

    function plot(series: Series, unit: string, k: string, label: string) {
      const n = series.length
      const values = series.map((r) => r.value)
      const intervals = series.some((p) => p.range)
      const spans = series.map((p) => p.range || [p.value, p.value])
      const lo = Math.min(...spans.map((v) => v[0])),
        hi = Math.max(...spans.map((v) => v[1]))
      const money = k === 'bank'
      const bars = k === 'jobs'
      const fmt = (v: number) => (money ? cash(Math.round(v * 100)) : v + unit)
      const x = (i: number) => (n > 1 ? Math.round(12 + (276 * i) / (n - 1)) : 150)
      const y = (v: number) =>
        bars
          ? 95 - Math.round((79 * v) / (hi || 1))
          : hi === lo
            ? 54
            : Math.round(90 - (72 * (v - lo)) / (hi - lo))
      const pairs = values.map((v, i) => [x(i), y(v)])
      const caption = (i: number) =>
        series[i].label + ' · ' + (series[i].range ? '预报 ' + spans[i].join('～') + unit : fmt(values[i]))
      const initial = 0
      const stations = series
        .map((_, i) => {
          const dot =
            '<circle cx="' +
            x(i) +
            '" cy="' +
            y(values[i]) +
            '" r="' +
            (bars ? 0 : 2.8) +
            '" fill="currentColor" data-caption="' +
            caption(i) +
            '"/>'
          return (
            dot +
            (bars
              ? '<rect class="hs-rod" x="' +
                (x(i) - 10) +
                '" y="' +
                y(values[i]) +
                '" width="20" height="' +
                (96 - y(values[i])) +
                '" rx="4" fill="currentColor" data-lit="' +
                (i === initial) +
                '"/>'
              : '')
          )
        })
        .join('')
      const uid = 'hs-area-' + k + '-' + ++serial
      const coords = pairs
        .map(([x, y], i) => (money && i ? [x, pairs[i - 1][1], x, y].join(',') : [x, y].join(',')))
        .join(' ')
      const wash =
        '<defs><linearGradient id="' +
        uid +
        '" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".32"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs>'
      const intervalPath = () =>
        [
          ...spans.map(([low], i) => x(i) + ',' + y(low)),
          ...spans.map(([, high], i) => x(i) + ',' + y(high)).reverse(),
        ].join(' ')
      const area = intervals
        ? '<polygon points="' + intervalPath() + '" fill="currentColor" opacity=".24"/>'
        : wash + '<polygon points="12,101 ' + coords + ' 288,101" fill="url(#' + uid + ')"/>'
      const trail = bars
        ? ''
        : area +
          '<polyline points="' +
          coords +
          '" stroke="currentColor" stroke-width="2.3" stroke-linejoin="round" pathLength="1"/>'
      const zero =
        k === 'info' && lo < 0 && hi > 0
          ? '<path stroke="#cbe7fa" stroke-dasharray="4 3" d="M33 ' +
            y(0) +
            'H290"/><text x="5" y="' +
            (y(0) + 4) +
            '" font-size="11" fill="#cbe7fa">0°</text>'
          : ''
      const guide =
        '<path class="hs-ray" transform="translate(' +
        x(initial) +
        ' 0)" d="M0 5v95" stroke="#fff" opacity=".5"/>'
      const chart =
        '<path d="M12 16H288M12 54H288M12 94H288" stroke="currentColor" opacity=".2" stroke-dasharray="2 3"/>' +
        trail +
        zero +
        stations +
        guide +
        '<circle class="hs-seek" cx="' +
        x(initial) +
        '" cy="' +
        y(values[initial]) +
        '" r="6.3" fill="currentColor" stroke="#f7fcff" stroke-width="2.1"/>'
      const dates =
        '<div><small>' +
        series[0].label +
        '</small>' +
        (n > 5 ? '<small>' + series[Math.floor(n / 2)].label + '</small>' : '') +
        (n > 1 ? '<small>' + series[series.length - 1].label + '</small>' : '') +
        '</div>'
      const extent = intervals
        ? '色带为预报范围'
        : n === 1
          ? k === 'usage'
            ? '当前时段'
            : '仅今日'
          : hi === lo
            ? '持平'
            : money
              ? fmt(lo) + ' 至 ' + fmt(hi)
              : lo + ' 至 ' + fmt(hi)
      return (
        '<div class="hs-plot"><div><output>' +
        caption(initial) +
        '</output><small>' +
        extent +
        '</small></div>' +
        '<div class="hs-chart">' +
        svg('hs-series', '300 108', chart) +
        '<input type="range" min="0" max="' +
        (n - 1) +
        '" value="' +
        initial +
        '" step="1" aria-label="' +
        label +
        ' · 日期读数" aria-valuetext="' +
        caption(initial) +
        '"></div>' +
        dates +
        '</div>'
      )
    }

    function insight(k: string) {
      const reports = services.W.intel?.(s, k) || []
      if (!reports.length) return ''
      return (
        '<div class="hs-intel">' +
        reports
          .map(({ title, detail, value, go, series, unit }) => {
            const summary =
              '<span><b>' +
              title +
              '</b>' +
              (detail ? '<small>' + htmlText(detail) + '</small>' : '') +
              '</span>' +
              (value ? '<strong>' + value + '</strong>' : '')
            return (
              '<div class="hs-report">' +
              (go ? act(go, summary + next, 'hs-fact') : '<div class="hs-fact">' + summary + '</div>') +
              (series?.length ? plot(series, unit || '', k, title) : '') +
              '</div>'
            )
          })
          .join('') +
        '</div>'
      )
    }
    function jobs(tier: number) {
      const cards = orders(s)
        .filter((j) => j.count && (!j.pro || tier >= 2))
        .sort((a, b) => Number(b.from === s.loc) - Number(a.from === s.loc))
      const job = s.job ? row('nav:job', '进行中 · ' + s.job.name, '查看回执') : ''
      const dispatch = cards
        .map((j) => {
          const q = services.Trades.freight(s, j)
          const times =
            '<small>' +
            services.W.hm(j.open * 60) +
            '–' +
            services.W.hm(j.close * 60) +
            ' · 先付 ¥' +
            q.advance +
            '<br>' +
            q.payday +
            '</small>'
          const role = (j.from === s.loc ? ' hs-near' : '') + (j.delay ? '' : ' hs-cash')
          const route = '<span class="hs-route">' + zones[j.from][0] + next + zones[j.to][0] + '</span>'
          return act(
            'nav:order:' + j.id.replaceAll(':', '-') + ':remote',
            '<span><b>' +
              j.name +
              (j.pro ? '<em>专线</em>' : '') +
              '</b>' +
              route +
              times +
              '</span><strong>约 ¥' +
              q.net +
              '</strong>',
            'hs-consign' + role
          )
        })
        .join('')
      const heading = title('预计净增', cards.length + ' 单')
      const filters =
        '<div class="hs-filter" role="group" aria-label="筛选运单">' +
        [
          ['all', '全部', cards.length],
          ['near', '本区', cards.filter((j) => j.from === s.loc).length],
          ['cash', '现结', cards.filter((j) => !j.delay).length],
        ]
          .map(
            ([id, text, n]) =>
              '<button type="button" data-hs-filter="' +
              id +
              '" aria-pressed="' +
              (id === 'all') +
              '" ' +
              (!n ? 'disabled' : '') +
              '>' +
              text +
              ' · ' +
              n +
              '</button>'
          )
          .join('') +
        '</div>'
      const local = cards.filter((j) => j.from === s.loc)
      const later = cards.filter((j) => !j.delay)
      const summary = cards.length
        ? '<span><b>' +
          cards.length +
          '</b> 单在招</span><small>本区 ' +
          local.length +
          ' 单 · 现结 ' +
          later.length +
          ' 单</small>'
        : ''
      const link =
        !s.job && summary
          ? '<button type="button" class="hs-duty" data-hs-skip="orders">' +
            summary +
            '<strong>看运单' +
            next +
            '</strong></button>'
          : ''
      return (
        job +
        link +
        services.Vendor.link(s, ui) +
        insight('jobs') +
        (s.job ? '' : heading + (dispatch ? filters + dispatch : note('本班已收工，明天再来。')))
      )
    }
    function shop() {
      return services.Aisle.links(s) + services.Vendor.link(s, ui) + insight('shop')
    }
    function body(tier: number) {
      const e = s.eaten.at(-1)
      const record = e && e.at + 3 * H > s.t && !s.readings.some((r) => r.at === e.at)
      const observations = services.W.measurements(s, tier)
      const important = observations.reduce((a, b) => (a.level >= b.level ? a : b))
      const priority = important.level > 0 ? important.name + ' · ' + important.reading : '暂时没有异常'
      const status =
        '<span><small>身体量表 · ' +
        observations.length +
        ' 项</small><b>' +
        priority +
        '</b><small>' +
        ['', '基础观察', '读数与变化', '四小时推演'][tier] +
        '</small></span>'
      const glance =
        '<div class="hs-glance">' +
        observations
          .slice(0, 3)
          .map(
            (r) =>
              '<div><small>' +
              r.name +
              '</small><b>' +
              r.reading +
              '</b><span>' +
              list(5, (i) => '<i' + (i <= r.level ? ' class="g' + r.level + '"' : '') + '></i>') +
              '</span></div>'
          )
          .join('') +
        '</div>'
      const metrics = act(
        'nav:vitals:body',
        ring(
          (important.level + 1) * 20,
          svg(
            'hs-beat',
            '40 40',
            '<path d="M2 20h9l6-13 6 24 4-11h11" stroke="currentColor" stroke-linejoin="round" stroke-width="3"/>'
          )
        ) +
          status +
          next,
        'hs-body-summary'
      )
      const meals = services.MealChart.link(s, tier)
      const nights = s.sleep
        .slice(-3)
        .reverse()
        .map((r) => line(when(r.at), r.text))
        .join('')
      return (
        metrics +
        glance +
        meals +
        (record ? primary('record', '记下' + e.label) : '') +
        insight('body') +
        (tier >= 2 ? title('腕带同步', '近三次睡眠') + (nights || note('等待第一次同步。')) : '')
      )
    }
    function info(tier: number) {
      const w = forecast(s)
      const a = services.W.weather(s)
      const { days: dates, issued } = services.Climate.days(s, tier, a)
      const min = Math.min(...dates.map((d) => d.low))
      const range = Math.max(...dates.map((d) => d.high)) - min || 1
      const dark = services.W.minute(s) < 360 || services.W.minute(s) >= 1080
      const local = act(
        'nav:weather:info',
        services.Brand.skyline(a, dark) +
          '<span><b>' +
          zones[s.loc][0] +
          ' · ' +
          a.sky +
          '</b><strong>' +
          a.temp +
          '°</strong></span><span>街区气象<small>' +
          ['', '实况', '六小时回看', '三日预报'][tier] +
          '</small></span>' +
          next,
        'hs-local' + (dark ? ' hs-night' : '')
      )
      const daily = dates
        .map(
          ({ low, high }, i) =>
            '<div class="hs-daily"><span>' +
            (i ? date(s.t + i * D).week : '今天') +
            '　' +
            (i ? '预报' : '实测') +
            '</span><b>' +
            low +
            '°</b><i><i style="left:' +
            ((low - min) / range) * 100 +
            '%;width:' +
            ((high - low) / range) * 100 +
            '%"></i></i><b>' +
            high +
            '°</b></div>'
        )
        .join('')
      return (
        local +
        (services.Gridline?.card(s, tier) || '') +
        insight('info') +
        title('本区气温', issued === undefined ? '今日已观测' : clock(issued) + ' 发布') +
        daily +
        title('桥况快讯', clock(s.t)) +
        note(
          w.storm
            ? '北岸、跨湾两桥及松岭山路结冰，通行多用 45 分钟。部分车辆改走东站。'
            : '跨江大桥正常通行。渔港至城南沿线限速。'
        ) +
        (tier >= 2
          ? line('东站清洗点', w.washClosed ? '水管抢修 · 今日停业' : '06:00–21:00') +
            line('沿河招待所', (services.W.lodging?.(s, 2).open ?? !w.storm) ? '有空房' : '客满')
          : '')
      )
    }
    function feed() {
      const v = services.Linqin.peek(s)
      const part = v.stage
      const count = [3, 2, 1, 3][part]
      const clip =
        '<section class="hs-shorts" aria-live="polite">' +
        '<div class="hs-shot">' +
        services.Linqin.poster(v) +
        '<span>热榜 · ' +
        v.name +
        (v.cycle ? ' 第' + (v.cycle + 1) + '季' : '') +
        '</span>' +
        '<b>' +
        (!v.clip ? '开盖' : '反转') +
        '倒计时 <strong>' +
        count +
        '</strong> 秒</b></div>' +
        '<div class="hs-script"><strong>' +
        v.title +
        '</strong><p>' +
        v.text +
        '</p></div>' +
        '<div class="hs-autoplay"><span>自动连播</span><span>' +
        (v.seconds ? '已看 ' + Math.floor(v.seconds / 60) + ' 分钟' : '为你推荐') +
        '</span></div>' +
        '<div class="hs-reel-actions">' +
        act('close', '收起手机') +
        act('stream:next', v.action + next) +
        '</div></section>'
      const ready = services.Platform.orders(s)
        .filter((q) => q.zone === s.loc && q.action === 'collect')
        .map((q) => row('nav:aisle:orders', q.name + '已送达', when(q.due) + ' · ' + q.address, q.label, 'food'))
        .join('')
      const stops = services.Linqin.targets(s)
        .map((q) => row('stream:' + q.key + ':' + q.id, q.label, when(q.at), '定时停播', 'clock'))
        .join('')
      const timer =
        '<div class="hs-stop"><label for="lq-stop">停播时间</label><input type="time" id="lq-stop" value="' +
        clock(s.t + 1800) +
        '" required>' +
        act('stream:clock', '定时连播') +
        '</div>'
      return ready + clip + stops + timer
    }
    function fun(tier: number) {
      const letter = services.Nightmail.preview(s),
        film = services.Nightmail.preview(s, true)
      const archive = s.history.filter((r) => ['深夜短片', '林檎来信'].includes(r.title)).reverse()
      const clip = (r: Clip, movie: boolean) => {
        const energy = movie ? 195 : 95
        const viewing = movie ? '无声短片' : '林檎来信'
        const descriptor = movie ? '文字剧照 · ' + r.place : r.place + ' · ' + r.byline
        const short = p.usable < energy
        const bottom = short ? '电量不足 · 去充电' : (movie ? '60' : '30') + ' 分钟'
        return act(
          short ? 'nav:battery' : 'listen:' + (movie ? 'film' : 'read'),
          services.Brand.postcard(r, movie) +
            '<small>' +
            viewing +
            '</small><b>《' +
            r.title +
            '》</b><span>' +
            descriptor +
            '</span><strong>' +
            bottom +
            next +
            '</strong>',
          'hs-postcard' + (movie ? ' hs-movie' : '')
        )
      }
      const watched = archive[0]?.title === '深夜短片'
      const still = watched ? film : letter
      const screening =
        '<section class="hs-cinema" aria-hidden="true">' +
        services.Brand.postcard(still, watched) +
        '<small>' +
        date(s.t).md +
        ' · ' +
        (watched ? '深夜短片' : '林檎来信') +
        '</small><strong>《' +
        still.title +
        '》</strong></section>'
      const today =
        s.played === day(s)
          ? screening + note('本期已结束，明天见。')
          : title('每日订阅', tier >= 2 ? '任选一档' : '来信一封') +
            clip(letter, false) +
            (tier >= 2 ? clip(film, true) : '')
      const previous = archive
        .slice(0, tier === 3 ? archive.length : 3)
        .map(
          (r, i) =>
            '<details class="hs-letter"' +
            (i === 0 ? ' open' : '') +
            '><summary>' +
            r.title +
            ' · ' +
            when(r.at) +
            '</summary><p>' +
            r.text +
            '</p></details>'
        )
        .join('')
      return (
        feed() +
        today +
        insight('fun') +
        (archive.length ? title('收件箱', tier === 3 ? '全部已读' : '最近三期') + previous : '')
      )
    }
    function bank() {
      const l = s.l
      const top = act(
        'nav:wallet',
        services.Brand.finance() +
          '<span>电子余额' +
          next +
          '</span><strong>' +
          cash(electronic) +
          '</strong><small>纸币 ' +
          cash(l.notes || 0) +
          '　·　合计 ' +
          cash(l.cash) +
          '</small>',
        'hs-debit'
      )
      const dues = l.pending
        .map((r) => line(r.label + '<small>' + when(r.due) + '</small>', cash(r.amount)))
        .join('')
      const ledger = l.entries
        .slice()
        .reverse()
        .map((r) =>
          line(
            r.label + '<small>' + when(r.at) + '</small>',
            '<span class="' +
              (r.amount > 0 ? 'hs-positive' : '') +
              '">' +
              (r.amount ? money(r.amount) : '¥0') +
              '</span>'
          )
        )
        .join('')
      return (
        top +
        '<div class="hs-balances"><span>待结款<b>' +
        cash(services.W.bills(s)) +
        '</b></span><span>周转欠款<b>' +
        cash(l.debt) +
        '</b></span></div>' +
        (services.Garage.debt(s) ? line('车款余欠', cash(services.Garage.debt(s))) : '') +
        insight('bank') +
        walletLinks() +
        ui.bank() +
        (dues ? title('待入账') + dues : '') +
        title('收支流水') +
        row('nav:ribbon', '行车纸带', '逐日查看时间与收支') +
        (ledger || note('暂无收支记录。'))
      )
    }
    function appPage(k: AppKey) {
      const tier = level(s, k)
      if (!tier) return plan(k)
      const expiry = s.subs[k].until
      const brand = act(
        'nav:plan:' + k,
        logo(k) +
          '<span><b>' +
          apps[k][0] +
          badge(k) +
          '</b><small>' +
          when(expiry) +
          ' 到期</small></span><strong>管理</strong>',
        'hs-brand' + (expiry - s.t < D ? ' hs-soon' : '')
      )
      const upgrade = services.W.plans[k][tier]
      const upgradeLink = upgrade
        ? act(
            'nav:plan:' + k,
            '<span><b>升级至 ' + upgrade.name + '</b><small>' + upgrade.description + '</small></span>' + next,
            'hs-upgrade'
          )
        : ''
      return envelope(brand + { jobs, shop, body, info, fun, bank }[k](tier) + upgradeLink, tier, k)
    }
    return { phone, plans, plan, batteryPage, appPage, status, walletLinks, confirm, barrier }
  }
  dom?.addEventListener('click', (event) => {
    const skip = closest(event.target, '[data-hs-skip]')
    if (skip) {
      const target = skip.closest('.hs-view-jobs')?.querySelector('.hs-filter')
      target?.querySelector<HTMLElement>('[aria-pressed=true]')?.focus({ preventScroll: true })
      target?.scrollIntoView({ block: 'start', behavior: reduced() ? 'instant' : 'smooth' })
      return
    }
    const jump = closest(event.target, '[data-hs-tier]')
    if (jump) {
      const pane = jump.closest('.hs-view')
      const card = pane?.querySelector<HTMLElement>('.hs-plan.hs-pack' + jump.dataset.hsTier)
      if (!card) return
      const still =
        document.body.classList.contains('still') || matchMedia('(prefers-reduced-motion:reduce)').matches
      card.focus({ preventScroll: true })
      card.scrollIntoView({ block: 'center', behavior: still ? 'instant' : 'smooth' })
      return
    }
    const filter = closest(event.target, '[data-hs-filter]')
    if (!filter?.parentElement) return
    for (const option of filter.parentElement.children)
      option.setAttribute('aria-pressed', String(filter === option))
  })
  dom?.addEventListener('input', (event) => {
    const input = event.target
    if (!(input instanceof HTMLInputElement) || !input.matches('.hs-chart input')) return
    const plot = input.closest('.hs-plot')
    if (!plot) return
    const mark = plot.querySelectorAll<SVGElement>('[data-caption]')[input.valueAsNumber]
    const cursor = plot.querySelector('.hs-seek')
    if (!cursor || !mark?.dataset.caption) return
    for (const k of ['cx', 'cy']) cursor.setAttribute(k, mark.getAttribute(k) ?? '')
    plot.querySelector('.hs-ray')?.setAttribute('transform', 'translate(' + mark.getAttribute('cx') + ' 0)')
    plot
      .querySelectorAll<SVGElement>('.hs-rod')
      .forEach((el, i) => (el.dataset.lit = String(i === input.valueAsNumber)))
    const out = plot.querySelector('output')
    if (out) out.textContent = mark.dataset.caption
    input.setAttribute('aria-valuetext', mark.dataset.caption)
  })
  function seal(k: string, still = false) {
    const page = document.querySelector('.hs-view-plan')
    const stamp = page?.querySelector<HTMLElement>('.hs-brand .br[data-brand="' + k + '"]')
    if (!page || !stamp || stamp.dataset.rank === '0') return
    const scroll = page.closest('.scroll')
    if (scroll) scroll.scrollTop = 0
    if (still || reduced()) return
    page.classList.add('hs-printed')
  }
  const reduced = () =>
    document.body.classList.contains('still') || matchMedia('(prefers-reduced-motion:reduce)').matches
  const period = () => document.querySelector<HTMLElement>('.hs-period')
  const focusButton = (bar: HTMLElement | null) =>
    bar?.querySelector<HTMLButtonElement>('button[aria-pressed=true]')
  let drag: Drag | null = null
  function termStart() {
    const bar = period()
    if (!bar) return null
    const active = focusButton(bar)
    if (!active) return null
    const x = active.getBoundingClientRect().left
    const shift = parseFloat(getComputedStyle(bar, '::before').translate) || 0
    return { x: x + shift, top: bar.closest('.scroll')?.scrollTop || 0 }
  }
  function termEnd(before: ReturnType<typeof termStart>, still = false) {
    const bar = period()
    const button = focusButton(bar)
    if (!bar || !button) return
    const scroller = bar.closest('.scroll')
    if (before && scroller) scroller.scrollTop = before.top
    button.focus({ preventScroll: true })
    if (!before || still || reduced()) return
    const delta = before.x - button.getBoundingClientRect().left
    if (Math.abs(delta) > 0.4) {
      const back = Math.max(-2, Math.min(2, -delta * 0.022))
      bar.animate(
        [
          { translate: delta + 'px 0', easing: 'cubic-bezier(.16,.82,.34,1)' },
          { translate: back + 'px 0', offset: 0.76, easing: 'ease-in-out' },
          { translate: '0 0' },
        ],
        { duration: 338, pseudoElement: '::before' }
      )
    }
    for (const node of document.querySelectorAll('.hs-plan-title small,.hs-buy strong,.hs-term-end'))
      node.animate(
        [
          { opacity: 0.53, transform: 'translateY(3px)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 222, easing: 'cubic-bezier(.2,.72,.3,1)' }
      )
  }
  function scrub(e: PointerEvent) {
    if (!drag || e.pointerId !== drag.id) return
    const { bar, rect, anchor, first } = drag
    if (!bar.isConnected) {
      drag = null
      return
    }
    if (!drag.live) {
      if (Math.abs(e.clientX - drag.x) < 6) return
      drag.live = true
      bar.setPointerCapture(e.pointerId)
      for (const a of bar.getAnimations()) a.cancel()
    }
    const px = Math.max(first, Math.min(rect.right - (first - rect.left), e.clientX))
    bar.style.setProperty('--drag-x', px - anchor + 'px')
    const i = Math.max(0, Math.min(2, Math.floor(((px - rect.left) * 3) / rect.width)))
    bar.dataset.peek = String(i)
    drag.current = i
  }
  function finishScrub(e: PointerEvent) {
    if (!drag || e.pointerId !== drag.id) return
    const { bar, live, current } = drag
    drag = null
    if (!live || !bar.isConnected) return
    const choice = bar.children[current]
    if (e.type === 'pointerup' && choice !== focusButton(bar)) {
      const rect = bar.getBoundingClientRect()
      if (e.clientY >= rect.top - 20 && e.clientY <= rect.bottom + 20)
        if (choice instanceof HTMLElement) choice.click()
    }
    bar.style.removeProperty('--drag-x')
    delete bar.dataset.peek
  }
  dom?.addEventListener('pointerdown', (e) => {
    const bar = closest(e.target, '.hs-period')
    if (!bar || !e.isPrimary || e.button || bar.closest('[inert]')) return
    const rect = bar.getBoundingClientRect()
    const active = focusButton(bar)
    if (!active) return
    const item = active.getBoundingClientRect()
    drag = {
      live: false,
      current: 0,
      bar,
      rect,
      id: e.pointerId,
      x: e.clientX,
      first: bar.children[0].getBoundingClientRect().left + item.width / 2,
      anchor: item.left + item.width / 2,
    }
  })
  dom?.addEventListener('pointermove', scrub, { passive: true })
  for (const k of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
    dom?.addEventListener(k, finishScrub)
  dom?.addEventListener('keydown', (e) => {
    const bar = closest(e.target, '.hs-period')
    if (!bar || bar.closest('[inert]') || e.ctrlKey || e.altKey || e.metaKey) return
    const buttons = Array.from(bar.children).filter((v): v is HTMLButtonElement => v instanceof HTMLButtonElement)
    const active = focusButton(bar)
    if (!active) return
    const i = buttons.indexOf(active)
    const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: buttons.length - 1 }[e.key]
    if (to === undefined) return
    e.preventDefault()
    if (to !== i) buttons[to]?.click()
  })

  function transition(from: string, to: string, still = false) {
    if (still || reduced()) return
    if (from.split(':').slice(0, 2).join(':') === to.split(':').slice(0, 2).join(':')) return
    const pane = document.querySelector('.handset .scroll')
    if (!pane || to === 'phone') return
    pane.animate(
      [
        { opacity: 0.44, transform: 'scale(.982)' },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 210, easing: 'cubic-bezier(.18,.8,.27,1)' }
    )
  }
  return { view, seal, transition, termStart, termEnd }
}
