import type { CabinAirApi } from './cabin-air'
import { boxOnline, heating } from './fit-energy.ts'
import { types } from './cabin/layout.ts'
import { unit, type Fitting, type Furniture } from './coachwork.ts'
import { layers, panel, wallHeight } from './bedding.ts'
import type { DockBoard, DockBox, DockDeck, DockKit, DockVehicle } from './dock-state'
import { slack } from './dock-rules.ts'
import { installedRail, mountedPack, type VehiclePowerState } from './vehicle-power.ts'
import { fitDeck, type FitPlan } from './fit-space.ts'
import { cellCm } from './cargo-space.ts'

type Vehicle = Exclude<DockVehicle, 'none'>
export type Paint = Readonly<{
  cab: string
  box: string
  stripe: string
  style: number
  type: Vehicle
  drive: 'petrol' | 'electric'
}>
type Deck = Pick<DockDeck, 'length' | 'width' | 'bed' | 'locker' | 'rack'>
export type Load = Readonly<{
  number: number
  tag: string
  at: Fitting
  strapped: boolean
  loose: boolean
  id: number
}>
type Conditions = Readonly<{ night: boolean; snow: boolean }>
export type Survey = Readonly<{
  description: string
  dimensions: string
  layout: Deck
  freight: readonly Load[]
}>
export type CabinContents = Readonly<{
  flask: boolean
  cup: boolean
  bag: boolean
  stove: boolean
  powerBox: boolean
  extractor: boolean
  curtainRoll: boolean
  mesh: boolean
}>
export type Truck = Furniture &
  Conditions &
  Readonly<{
    fitout?: FitPlan
    motor: ReturnType<CabinAirApi['motor']>
    dampness: number
    portable: boolean
    grade: { amount: number; blend: number; frost: number }
    contents: CabinContents
    badge: string
    emblem: string
    paint: Paint
    floor: boolean
    seal: boolean
    window: boolean
    lining: boolean
    liner: boolean
    mat: boolean
    kit: DockKit[2] | null
    freight: readonly Load[]
  }>
export type Order = { name: string; count: number; loaded: boolean; destination: string }
export const meters = (cells: number) => cells * unit
const fitting = (r: DockBox): Fitting => ({
  x: meters(r.x),
  z: meters(r.y),
  length: meters(r.w),
  width: meters(r.h),
})
const names = {
  bag: '睡袋',
  roll: '卷好的睡袋',
  flat: '侧翻床',
  folded: '收起的侧翻床',
  mat: '厚床垫',
  upright: '立起的厚床垫',
  removed: '',
}

export function survey(s: VehiclePowerState, vehicle: Vehicle, board: DockBoard | null): Survey {
  const rail = installedRail(s)
  const layout: Deck = board?.plan ?? fitDeck(vehicle, s.bed, s.locker, 0, rail ?? undefined, s.fitout)
  const dimensions = `${layout.length * cellCm} × ${layout.width * cellCm} cm`
  const box = s.locker === 'none' ? '' : s.locker === 'front' ? '工具箱靠车头' : '工具箱靠尾门'
  const props = [
    s.linen ? layers(s.linen).name + (s.bed === 'mat' ? '' : ' · 收起') : names[s.bed],
    box,
    layout.rack ? '电源尾架 · 40 × 40 厘米' : '',
  ]
  if (s.wallPad)
    for (const id of [s.wallPad.sound, s.wallPad.warm]) {
      const item = panel(id)
      if (item) props.push('四壁满贴 · ' + item.name)
    }
  if (s.fitout) props.push(...s.fitout.items.filter((o) => o.t !== 'mat').map((o) => types[o.t].name))
  const freight: Load[] = []
  const tags: string[] = []
  if (board)
    for (const [id, slot] of board.boxes.entries()) {
      if (!slot) continue
      const { tag, number } = board.plan.load[id]
      const strapped = board.bands[id] >= 0
      freight.push({ number, tag, at: fitting(slot), strapped, loose: strapped && slack(board, id), id })
      tags.push(`${number} 号笼（${tag}），距前壁 ${slot.x * cellCm} 厘米，距左壁 ${slot.y * cellCm} 厘米`)
    }
  const description = ['货厢净地板 ' + dimensions, ...props, '已装' + freight.length + '笼', ...tags]
    .filter(Boolean)
    .join('，')
  return { description, dimensions, layout, freight }
}

export function truck(
  s: VehiclePowerState,
  paint: Paint,
  weather: Conditions,
  board: DockBoard | null,
  badge: string,
  emblem: string,
  grade: Truck['grade'],
  motor: Truck['motor']
): Truck {
  const { layout, freight } = survey(s, paint.type, board)
  const parts = s.retrofit?.installed
  return {
    ...weather,
    head: s.campShift?.rest === 'bed' ? s.campShift.head || undefined : undefined,
    fitout: s.fitout,
    linen: s.linen,
    wallPad: s.wallPad,
    grade,
    dampness: Math.min(1, (s.cabin?.water ?? 0) / 100),
    portable: boxOnline(s),
    motor,
    contents: {
      cup: !!s.items?.cup,
      flask: !!s.items?.flask,
      bag: !!s.pantry?.bag,
      stove: !!s.provisions?.goods?.d13?.qty,
      powerBox: !!s.provisions?.goods?.d17?.qty,
      extractor: !!s.cabinAir && s.cabinAir.fan !== 'none',
      curtainRoll: !!s.curtain && !s.curtain.hung,
      mesh: !!s.gear?.mesh,
    },
    paint,
    badge,
    emblem,
    length: meters(layout.length),
    width: meters(layout.width),
    height: wallHeight(paint.type),
    bed: s.bed,
    bedding: layout.bed && fitting(layout.bed),
    locker: layout.locker && fitting(layout.locker),
    rack: layout.rack ? fitting(layout.rack) : null,
    battery: !parts?.cell ? 'none' : mountedPack(s) ? 'pack' : 'socket',
    heater: !parts?.unit ? 'none' : heating(s) ? 'on' : 'off',
    damp: !!s.cabin?.bedding,
    curtain: !!s.curtain?.hung,
    floor: !!parts?.floor,
    seal: !!parts?.seal,
    lining: !!parts?.liner,
    window: !!parts?.pane,
    liner: s.liner,
    mat: !!board?.mat,
    kit: board?.plan.kit[2] ?? null,
    freight,
  }
}
