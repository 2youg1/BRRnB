import type { MetabolismState } from './metabolism'

const clip = (x: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x))
const scale = (x: number, lo: number, hi: number) => clip((x - lo) / (hi - lo))
const baseline = 65
const fatAtStart = 13
const lean = (p: MetabolismState) => p.leanDelta ?? p.delta * 0.35
const fat = (p: MetabolismState) => p.delta - lean(p)
const lost = (p: MetabolismState) => scale((p.usualDelta ?? p.delta) - p.delta, 0.4, 2.8)
const short = (p: MetabolismState) => scale(-(p.balance ?? 0), 300, 1150)
const weak = (p: MetabolismState) => scale(-lean(p), 0.9, 4.5)
const heavy = (p: MetabolismState) => scale(p.delta, 2.5, 16)
const light = (p: MetabolismState) => scale(-fat(p), 1.8, 6.5)
const drive = (p: MetabolismState) =>
  0.16 * scale(p.demand ?? 2200, 2250, 3350) + 0.17 * short(p) + 0.17 * lost(p)
const effort = (p: MetabolismState, motion = 49) =>
  0.16 * heavy(p) * (1 - 0.35 * scale(motion, 12, 55)) + 0.09 * weak(p)
function hourly(p: MetabolismState, base: number, moving: boolean) {
  const rest = (4.5 * fat(p) + 22 * lean(p)) / 24
  const motion = moving ? (Math.max(0, base - 95) * p.delta) / baseline : 0
  const saving = 3 * lost(p) * short(p)
  return base + rest + motion - saving
}
function advance(p: MetabolismState, h: number, absorbed: number, spent: number) {
  const net = absorbed - spent
  const change = -Math.expm1(-h / 24)
  const buffer = p.balance ?? 0
  const release = buffer * change + net * (1 - (24 * change) / h)
  p.balance = clip(buffer + net - release, -12000, 24000)
  const demand = p.demand ?? 2200
  p.demand = demand + ((spent * 24) / h - demand) * change
  const usual = p.usualDelta ?? p.delta
  p.usualDelta = usual + (p.delta - usual) * -Math.expm1(-h / (24 * 21))
  const protein = p.proteinDebt || 0
  const partition = release < 0 ? 0.72 + 0.28 * protein : 0.72 - 0.5 * protein
  const ratio = (10.4 * partition) / Math.max(3, fatAtStart + fat(p))
  const kg = (release * (1 + ratio)) / (9440 + 1820 * ratio)
  const next = clip(p.delta + kg, -12, 22)
  p.leanDelta = clip(lean(p) + ((next - p.delta) * ratio) / (1 + ratio), -9, 10)
  p.delta = next
}
const valid = (p: MetabolismState) =>
  (p.balance === undefined || (Number.isFinite(p.balance) && p.balance <= 24000 && p.balance >= -12000)) &&
  (p.demand === undefined || (Number.isFinite(p.demand) && p.demand >= 0 && p.demand <= 12000)) &&
  (p.usualDelta === undefined || (Number.isFinite(p.usualDelta) && p.usualDelta >= -12 && p.usualDelta <= 22)) &&
  (p.leanDelta === undefined || (Number.isFinite(p.leanDelta) && p.leanDelta >= -9 && p.leanDelta <= 10))

export const BodyMass = Object.freeze({ advance, drive, effort, fat, heavy, hourly, light, valid, weak })
