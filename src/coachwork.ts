import { cellCm, clearanceCm } from './cargo-space.ts'
import type { Bedding } from './handling'

export type Point = readonly [x: number, y: number, z: number]
export type Fitting = Readonly<{ x: number; z: number; length: number; width: number }>
export type Furniture = import('./bedding').Textiles &
  Readonly<{
    length: number
    width: number
    height: number
    bed: Bedding
    head?: 'front' | 'rear'
    bedding: Fitting | null
    locker: Fitting | null
    rack: Fitting | null
    battery: 'none' | 'socket' | 'pack'
    heater: 'none' | 'off' | 'on'
    damp: boolean
    curtain: boolean
  }>
export interface Builder {
  handle: string
  cloth(
    kind: 'cover' | 'pillow',
    point: Point,
    size: Point,
    color: number,
    standing?: boolean,
    tag?: number
  ): void
  block(
    x: number,
    y: number,
    z: number,
    length: number,
    height: number,
    width: number,
    color: number,
    bevel?: number,
    tag?: number
  ): void
  tube(a: Point, b: Point, radius: number, color: number, sides?: number): void
  beam(a: Point, b: Point, thickness: number, depth: number, color: number): void
  quad(a: Point, b: Point, c: Point, d: Point, color: number): void
}

export type SceneView = 'home' | 'passage' | 'gate' | 'deck' | 'shed' | 'street' | 'camp'
export type Carry = { id: number; x: number; z: number; width: number; length: number; scale: number }
export type Motion = Readonly<{ open: number; mat: number; latch: number; carry?: Carry; lift?: Point }>
export interface VehicleRenderer {
  mount(
    host: HTMLElement,
    truck: import('./vehicle').Truck,
    view: SceneView,
    still: boolean,
    yard?: import('./dock-view').YardView,
    unavailable?: () => void
  ): () => void
  change(next: Motion): void
  dispose(): void
}
export type Contact = ReturnType<typeof import('./angles').cast>
export type ContactPoint = Contact['at']
export type CabinStage = HTMLElement & {
  preview?: import('./fit-space').FitItem
  hand?: {
    point(hit: Contact): void
    hold(hit: Contact, pointer: PointerEvent): boolean
    turn(): void
    lift(): void
    project(): void
  }
  view?: {
    find(handle: string): ContactPoint | undefined
    face(handle: string): ContactPoint | undefined
    aim(): void
  }
}
export type EngineScript = HTMLScriptElement & { buildVehicle?: () => VehicleRenderer }

export const unit = cellCm / 100
export const cageHeight = clearanceCm / 100
