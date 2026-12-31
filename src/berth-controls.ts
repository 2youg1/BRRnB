import { clock } from './calendar.ts'
import { meter } from './cabin-instruments.ts'
import { spread } from './handling.ts'
import type { heaterPanel } from './berth-heater'
import type { WorldState } from './state'
import type { MoistureApi } from './moisture'
import type { StationReading } from './weather-report'

type Controls = (id: string, body: string, css: string, attrs?: string) => string
type Panel = ReturnType<typeof heaterPanel>
type Rest = Pick<WorldState, 't' | 'bed' | 'items' | 'linen'> & {
  campShift: NonNullable<WorldState['campShift']>
}
type WindowReading = Pick<ReturnType<MoistureApi['meter']>, 'window' | 'vent' | 'bed'>
type Report = Pick<StationReading, 'sky' | 'dir' | 'temp' | 'wind'>
type Curtain = { owned: boolean; hung: boolean }
const pressed = (on: boolean) => `aria-pressed="${on}"`

export function berthClock(t: number, name: string, code: string, weather: Report) {
  const { sky, temp, dir, wind } = weather
  return `<div class="cp-station">
    ${meter(clock(t), code)}
    <div class="cp-stub"><b>${name}</b><span>${sky}　${temp}℃　${dir} ${wind} m/s</span></div>
  </div>`
}

function switches(panel: Panel, act: Controls) {
  const keys = panel.positions
    .map(({ id, name, selected, disabled }) =>
      act(
        'camp:heater:' + id,
        '<span></span>' + name,
        'cp-rocker',
        pressed(selected) + (disabled ? ' disabled' : '')
      )
    )
    .join('')
  return `<div class="cp-panel" role="group" aria-label="驻车电暖器">
    <b>驻车电暖器</b>
    <samp aria-label="驻车电量 ${panel.meter}">${panel.meter}</samp>
    ${panel.lamp ? '<em>' + panel.lamp + '</em>' : ''}
    ${act('campview:heater', '收起', 'cp-fold')}
    <div class="cp-rockers">${keys}</div>
  </div>`
}

const cupHandle =
  '<svg viewBox="0 0 30 24" stroke="currentColor" fill="none" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="M3 5v13q0 3 3 3h12q3 0 3-3V5M21 7h3q4 0 4 4t-7 5M2 5c0-3 20-3 20 0S2 8 2 5Z"/></svg>'

export function bunk(
  s: Rest,
  act: Controls,
  reading: WindowReading,
  curtain: Curtain,
  heater: Panel | null,
  adjusting: boolean
) {
  if (heater && adjusting) return switches(heater, act)
  const { rest, head } = s.campShift
  const seat = rest === 'seat' || s.bed === 'removed'
  const ready = spread(s.bed)
  const hit = (id: string, part: string, label: string, attrs = '') =>
    act(id, `<i>${label}</i>`, 'cp-hit cp-' + part, attrs)
  const lay = seat ? 'seat' : ready ? 'spread' : 'lay'
  const label = seat
    ? '放倒座椅'
    : ready
      ? s.linen && !s.linen.quilt
        ? '铺平床垫'
        : '摊平被角'
      : '拉开铺盖 · 10 分'
  const mattress = rest
    ? hit('camp:head:front', 'front', '枕头靠车头', pressed(head === 'front')) +
      hit('camp:head:rear', 'rear', '枕头靠尾门', pressed(head === 'rear'))
    : hit('camp:bed:' + lay, 'bed', label) + (lay === 'lay' ? hit('camp:bed:seat', 'seat', '放倒座椅') : '')
  const hook = curtain.owned
    ? hit('camp:drape', 'hook', curtain.hung ? '收保温帘' : '拉保温帘', pressed(curtain.hung))
    : ''
  const plate = heater
    ? hit(
        'campview:heater',
        'heater',
        '暖器 · ' + (heater.lamp || heater.name),
        `aria-label="驻车电暖器 · ${heater.lamp || heater.name}"`
      )
    : ''
  const cup = act(
    'campview:cup',
    cupHandle,
    'cp-cup',
    `aria-label="摸摸${s.items.cup ? '搪瓷杯' : '纸杯'}的杯沿"`
  )
  const trim = seat ? '驾驶座' : reading.bed
  const pane = `<div class="cp-thermo"><b>${seat ? reading.window : '尾门合上'}</b>　${reading.vent ? '风口开' : '风口关'} · ${trim}</div>`
  return mattress + hook + plate + cup + pane
}

export function pillowEnd(room: HTMLElement, x: number, y: number) {
  const distance = (side: string) => {
    const button = room.querySelector<HTMLElement>('.cp-' + side)!
    const rect = button.getBoundingClientRect()
    const cx = rect.x + rect.width / 2
    const cy = rect.y + rect.height / 2
    return Math.hypot(x - cx, y - cy)
  }
  return distance('front') < distance('rear') ? 'front' : 'rear'
}
