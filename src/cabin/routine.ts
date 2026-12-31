export type Volume = { x: number; y: number; z: number; w: number; d: number; h: number }
export type Water = ReturnType<typeof initial>
export type Contents = Partial<Record<'mug' | 'flask' | 'heater' | 'boots' | 'mat', Volume>> & {
  insulated?: boolean
}
export const personal = ['mug', 'flask', 'boots']
export const sizes = { mug: 2, flask: 6, boots: 5 }
export const initial = () => ({ left: 500, serving: 0, heat: 74, tea: 0, wet: 82, melt: 100, byBed: 0 })
export const dryLabel = (n: number) =>
  n > 58 ? '靴里湿透' : n > 25 ? '靴里还潮' : n > 5 ? '鞋面半干' : '靴子干了'
export const sipLabel = (w: Water) =>
  w.serving ? (w.tea < 0.5 ? '结了冰' : w.tea > 56 ? '烫手' : w.tea > 33 ? '暖手' : '凉了') : '空碗'
export function validWater(w: Water) {
  return (
    w &&
    [0, 250, 500].includes(w.left) &&
    [0, 125, 250].includes(w.serving) &&
    w.serving + w.left <= 500 &&
    (['heat', 'tea', 'wet', 'melt', 'byBed'] as const).every(
      (k) => Number.isFinite(w[k]) && w[k] >= 0 && w[k] <= 100
    )
  )
}
export function drink(w: Water, action: string) {
  if (action === 'fill') {
    if (w.serving) return '碗里还有水'
    if (w.left < 250) return '保温瓶空了'
    w.left -= 250
    w.tea = w.heat
    w.serving = 250
  } else {
    if (!w.serving) return '碗空了'
    if (action === 'sip' && w.tea < 0.5) return '碗底冻住了'
    if (action === 'sip' && w.tea > 56) return '水还烫嘴'
    w.serving = action === 'empty' ? 0 : Math.max(0, w.serving - 125)
    if (!w.serving) w.tea = 0
  }
  return ''
}
export const center = (b: Volume) => [b.x + b.w / 2, b.y + b.d / 2, b.z + b.h / 2]
export const distance = (a: readonly number[], b: readonly number[]) => Math.hypot(...a.map((v, i) => v - b[i]))
export function tickWater(w: Water, things: Contents, temp: number, watts: number, fan: boolean) {
  const { mug, boots, heater, mat, flask } = things
  const warm = (o: Volume) =>
    heater && watts ? watts / 210 / (1 + (distance(center(o), center(heater)) / 17) ** 2) : 0
  if (flask) w.heat = Math.max(0, w.heat - 0.0045 * (w.heat - temp))
  let moisture = 0
  if (mug && w.serving) {
    const cold = mug.z === 0 && !things.insulated ? 1.29 : 1
    const speed = (fan ? 0.126 : 0.095) * cold * (w.serving < 250 ? 1.38 : 1)
    w.tea = Math.max(0, w.tea + (temp + warm(mug) * 7 - w.tea) * speed)
    if (w.tea > 32) moisture = 0.18
  }
  if (boots) {
    const radiant = warm(boots)
    const melt = Math.min(w.melt, Math.max(0, 0.83 * (temp + 3) + radiant * 14))
    w.melt -= melt
    const loss = Math.min(w.wet, 0.09 + Math.max(0, temp + 4) * 0.023 + (fan ? 0.39 : 0.02) + 1.93 * radiant)
    w.wet = Math.min(100, w.wet - loss + melt * 0.15)
    if (mat && boots.z === mat.z) {
      const gap = Math.hypot(
        Math.max(0, boots.x - mat.x - mat.w, mat.x - boots.x - boots.w),
        Math.max(0, boots.y - mat.y - mat.d, mat.y - boots.y - boots.d)
      )
      if (gap < 2) w.byBed = Math.min(100, w.byBed + melt * (2 - gap) * 0.46)
    }
    w.byBed = Math.max(0, w.byBed - (fan ? 0.32 : 0.018))
    moisture += loss * 0.45 + melt * 0.02
  }
  return moisture
}
