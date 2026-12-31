import type { Bedding } from './handling'

export type Point = readonly [x: number, y: number, z: number]
export type Fitting = Readonly<{ x: number; z: number; length: number; width: number }>
export type Furniture = Readonly<{
  length: number
  width: number
  height: number
  bed: Bedding
  bedding: Fitting | null
  locker: Fitting | null
  rack: Fitting | null
  battery: 'none' | 'socket' | 'pack'
  heater: 'none' | 'off' | 'on'
  damp: boolean
  curtain: boolean
}>
export interface Builder {
  block(
    x: number,
    y: number,
    z: number,
    length: number,
    height: number,
    width: number,
    color: number,
    bevel?: number
  ): void
  tube(a: Point, b: Point, radius: number, color: number, sides?: number): void
  beam(a: Point, b: Point, thickness: number, depth: number, color: number): void
  quad(a: Point, b: Point, c: Point, d: Point, color: number): void
}
