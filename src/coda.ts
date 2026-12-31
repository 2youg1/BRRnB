import { clock, day, date as calendarDate, end } from './calendar.ts'
import { htmlText } from './markup.ts'
import type { WorldState as State } from './state'
import type { GarageApi } from './garage'
import type { ParkingApi } from './parking-rules'
import type { BenefitsApi } from './benefits'
type Dependencies = {
  W: { zones: readonly (readonly [string, ...unknown[]])[] }
  Garage: Pick<GarageApi, 'position' | 'arrears'>
  Parking: Pick<ParkingApi, 'due'>
  Benefits: Pick<BenefitsApi, 'status'>
  StreetCat: {
    home(s: State): boolean
    parted(s: State): boolean
    days(s: State): number
    afterword(s: State): string
  }
}
type Ui = {
  line(this: void, label: string, text: string): string
  cash(this: void, n: number): string
  timeLeft(this: void, minutes: number): string
  town: { memories(): string }
  ribbonLink(this: void): string
  note(this: void, text: string): string
  act(this: void, go: string, text: string, cls: string): string
  I(this: void, name: string): string
}
const plates = {
  lost: ['末班车', '扶梯到了头，伞还一把一把往上来。', 70],
  frost: ['窗花', '对楼的灯亮了，隔着一层白。', 74],
  hunger: ['空碗', '筷子横在碗沿。灯还亮着。', 75],
  fatigue: ['换班', '汽笛响过了。椅背上搭着一副手套。', 75],
  air: ['空班', '那顶帽子还在座位上。货棚又叫了一遍车号。', 67],
  health: ['候诊', '叫号器又往前跳了一位。', 72],
  dui: ['靠边停车', '红蓝灯熄了。末班车从岗亭旁边开过去。', 70, 'lost'],
  crash: ['刹车灯', '路口恢复了通行。急诊室的灯还亮着。', 72, 'health'],
  spring: ['雨水', '河面开始走冰。杯子还烫。', 75],
} satisfies Record<string, [title: string, description: string, focus: number, art?: string]>
type Ending = keyof typeof plates
const known = (name: unknown): name is Ending => typeof name === 'string' && Object.hasOwn(plates, name)
export function createCoda(deps: Dependencies) {
  function key(s: State): Ending {
    if (known(s.ending)) return s.ending
    const text = s.failure
    if (!text) return 'spring'
    if (/工单|到期的账|周转|破产|欠款|债务|资不抵债/.test(text)) return 'lost'
    if (/一氧化碳|废气中毒/.test(text)) return 'air'
    if (/病|伤|酸痛|连日受寒、缺觉/.test(text)) return 'health'
    if (/饥|饿|吃饱|进食|没吃/.test(text)) return 'hunger'
    if (/睡|合眼|劳累|过劳|疲|缺觉|休息/.test(text)) return 'fatigue'
    return 'frost'
  }
  const balances = (s: State) => {
    const assets = deps.Garage.position(s)
    const unpaid = deps.Benefits.status(s).balance * 100
    const parking = deps.Parking.due(s)
    return { ...assets, unpaid, parking, total: assets.net - unpaid - parking, overdue: deps.Garage.arrears(s) }
  }
  function book(s: State, { line, cash, timeLeft, town, ribbonLink, note }: Ui) {
    const v = balances(s)
    const net = (v.total < 0 ? '−' : '') + cash(Math.abs(v.total))
    const money = (n: number, sign?: string) => (n ? (sign || '') + cash(n) : cash(0))
    return (
      '<details class="cd-book"><summary><b>冬季结账</b><em>净结余</em><strong>' +
      net +
      '</strong><i></i></summary>' +
      '<div class="cd-paper"><h2>收支留底</h2>' +
      line('可用余额', cash(v.cash)) +
      line('待结工钱', money(v.pending, '＋')) +
      line('车行快收净价', money(v.vehicle, '＋')) +
      line('周转款余欠', money(v.turnover, '−')) +
      line('未清车款', money(v.car, '−')) +
      (v.overdue ? line('其中到期未缴', cash(v.overdue)) : '') +
      line('欠缴专项扣除', money(v.unpaid, '−')) +
      (v.parking ? line('停车场欠费', money(v.parking, '−')) : '') +
      '<div class="cd-net">' +
      line('净结余', net) +
      '</div>' +
      note(
        '余额加上车行快收净价与待结款，减去未清周转款、车款和到期未缴的专项扣除和停车费。' +
          (v.vehicle ? '车辆只计估价，未成交。' : '')
      ) +
      '<h2>这一冬</h2>' +
      line('入睡', s.nights + ' 次') +
      line('有收入的工作日', s.workDays.length + ' 天') +
      line('出工', timeLeft(s.workMinutes)) +
      line('空驶', timeLeft(s.travelMinutes)) +
      line('已完成', s.done.length + ' 单') +
      (deps.StreetCat.home(s) || deps.StreetCat.parted(s)
        ? line('和小黄毛同行', deps.StreetCat.days(s) + ' 天') + note(deps.StreetCat.afterword(s))
        : '') +
      town.memories() +
      ribbonLink() +
      '</div></details>'
    )
  }
  function view(s: State, ui: Ui) {
    const { act, I } = ui
    const k = key(s)
    const [name, image] = plates[k]
    const t = Math.min(s.t, end - 60)
    const stamp = calendarDate(t)
    const loc = s.workZone ?? s.loc
    const detail = k === 'spring' ? '你在上南泽过完了一百天。' : s.failure
    const head =
      '<header class="cd-meta"><span>上南泽市</span><i></i><span>' +
      deps.W.zones[loc][0] +
      '</span><b>第 ' +
      day({ t }) +
      ' 天</b></header>'
    const date = '<time>' + stamp.year + ' 年 ' + stamp.md + (k === 'spring' ? '' : '　' + clock(t)) + '</time>'
    const actions =
      '<nav aria-label="冬末"><div>' +
      act('nav:history', I('list') + '翻看日记', 'cd-diary') +
      act('home', '回到标题' + I('arrow'), 'cd-home') +
      '</div></nav>'
    return (
      '<article class="coda cd-' +
      k +
      '" aria-label="冬末"><div class="cd-inner">' +
      head +
      '<div class="cd-print">' +
      date +
      '<h1>' +
      name +
      '</h1><p class="cd-image">' +
      image +
      '</p></div>' +
      '<p class="cd-cause">' +
      htmlText(detail || '') +
      '</p>' +
      book(s, ui) +
      actions +
      '</div></article>'
    )
  }
  let active: { key: Ending; focus: number } | null = null
  function mount(s: State, still: boolean) {
    const k = key(s)
    const art = document.getElementById('art')
    if (!art) return
    if (active?.key === k) return
    const src = 'art/last-' + (plates[k][3] || k) + '.png'
    const token = { key: k, focus: plates[k][2] }
    active = token
    art.dataset.last = k
    art.style.setProperty('--cd-focus', token.focus + '%')
    art.style.setProperty('--cd-image', 'url("' + src + '")')
    const image = new Image()
    image.fetchPriority = 'high'
    image.src = src
    const show = () => {
      if (token === active) art.removeAttribute('data-unlit')
    }
    const fallback = () => {
      if (token !== active) return
      art.style.removeProperty('--cd-image')
      show()
    }
    if (image.decode) {
      if (!still) art.setAttribute('data-unlit', '')
      image.decode().then(show, fallback)
    } else image.onerror = fallback
  }
  function clear() {
    if (!active) return
    active = null
    const art = document.getElementById('art')
    if (!art) return
    art.style.removeProperty('--cd-image')
    art.style.removeProperty('--cd-focus')
    art.removeAttribute('data-last')
    art.removeAttribute('data-unlit')
  }
  return Object.freeze({ known, key, balances, view, mount, clear, current: () => active })
}
