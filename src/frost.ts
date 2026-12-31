import { H } from './calendar.ts'
import type { WorldState } from './state'
import type { PhysiologyState } from './physiology'
import type { Weather } from './climate'
type State = WorldState & {
  frost?: FrostState
  physio?: PhysiologyState
  warming?: boolean | string
  parked?: boolean
  recline?: boolean
  walking?: string
  reading?: boolean
  freezing?: boolean
  lodging?: string
  sleepQuality?: number
  bedComfort?: number
}
export type FrostState = ReturnType<typeof initial>
type Conditions = Pick<Weather, 'temp' | 'feel' | 'precip'> & { rh?: number }
type Events = {
  weather?(s: State, at: number): Conditions
  temperature?(s: State): number
  forecast?(s: State): { storm: boolean }
  note?(s: State, title: string, text: string): void
}
type Heat = { palm: number; bonus: number }
type Ui = { row: (cmd: string, title: string, text: string, fee: string, icon: string) => string }
type Dependencies = {
  W?: Events
  Physiology?: { fatigue(s: State): { fatigue: number } }
  Metabolism?: { warm?(s: State): number; thermal?(s: State): number }
  Outfit?: { effects(s: State): { gloves: boolean; warm: number } }
  Winter?: { utility(s: State): { cold: number } }
  Moisture?: { coat(s: State): number }
  LocalHeat?: { relief(s: State, start?: number): Heat }
  Fabrics?: { coat(s: State): { wind: number } }
  Conditioning?: { healing(s: State): number; warmth(s: State): number }
  Benefits?: { reason(s: State): string }
  Admission?: { breakPlan(s: State): { open: boolean; where: string; fee: number; reason: string } }
}
const clamp = (x: number) => Math.min(100, Math.max(0, x))
const rank = (x: number, a: number, b: number, c: number, d: number) =>
  x >= d ? 4 : x >= c ? 3 : x >= b ? 2 : x >= a ? 1 : 0
const initial = (at: number) => ({
  at,
  load: 0,
  residual: 0,
  numb: 0,
  bite: 0,
  seen: false,
  damp: 0,
  flare: 0,
  pernio: 0,
})
const state = (s: State) => s.frost || initial(s.t)
const level = (s: State) => rank(state(s).load, 14, 34, 60, 84)
const severe = new WeakSet<State>()
const impaired = (s: State) => level(s) >= 3 || state(s).numb >= 80
const body = ['暖意还在', '后背发冷', '肩膀打颤', '走路打晃', '脚下没了实感']
const fingers = ['指尖灵活', '指尖刺痛', '指尖发麻', '指尖发白，像是冻伤', '手指僵白，疑似冻伤']
const patches = ['没有红肿', '潮冷反复', '手背发痒，像是冻疮', '手背红肿，像是冻疮', '手背又肿又痛，像是冻疮']
const biteLevel = (f: FrostState) =>
  f.bite > 0 ? (f.bite >= 72 ? 4 : 3) : f.numb >= 47 ? 2 : f.numb >= 20 ? 1 : 0
const patchLevel = (f: FrostState) =>
  f.pernio > 0 ? (f.pernio >= 70 ? 4 : f.pernio >= 38 ? 3 : 2) : f.flare || f.damp >= 16 ? 1 : 0
const shelterTime = 120
const canShelter = (s: State) => impaired(s) || (state(s).bite > 0 && !state(s).seen)

function turn(s: State) {
  if (level(s) >= 3) severe.add(s)
  else severe.delete(s)
}

function valid(s: State) {
  const f = s.frost
  if (f === undefined) return true
  return (
    !!f &&
    Number.isInteger(f.at) &&
    f.at >= 0 &&
    f.at <= s.t &&
    Number.isInteger(f.flare) &&
    (f.flare === 0 || (f.flare > f.at && f.flare <= f.at + 3 * H)) &&
    typeof f.seen === 'boolean' &&
    (!f.seen || f.bite > 0) &&
    (f.residual === undefined || (Number.isFinite(f.residual) && f.residual >= 0 && f.residual <= 100)) &&
    (['load', 'numb', 'bite', 'damp', 'pernio'] as const).every(
      (k) => Number.isFinite(f[k]) && f[k] >= 0 && f[k] <= 100
    )
  )
}

function environment(s: State) {
  if (s.parked && !s.asleep && !s.recline) return 'vehicle'
  if (s.warming || s.mode === 'office' || s.reading) return 'inside'
  if (s.walking) return s.walking
  if (s.asleep || s.recline) return s.freezing ? 'coldBed' : 'bed'
  if (s.labor) return s.labor
  return s.inside ? 'inside' : 'street'
}

function weather(s: State, api: Events, at: number) {
  const w = api.weather?.(s, at)
  if (w) return w
  const temp = api.temperature?.(s) ?? 0
  return { temp, feel: temp, precip: api.forecast?.(s)?.storm ? 1.5 : 0 }
}

export function createFrost(deps: Dependencies) {
  function strain(s: State) {
    const hungry = Math.min(1, (s.empty || 0) / 32 + (s.t - (s.lastMeal ?? s.t) >= 24 * H ? 0.6 : 0))
    const fatigue = deps.Physiology?.fatigue(s).fatigue || 0
    const depleted = 1 - (s.thermalReserve ?? 1)
    return (
      0.4 * hungry +
      0.003 * fatigue +
      0.42 * depleted ** 2 +
      0.43 * (deps.Metabolism?.thermal?.(s) || 0) +
      0.05 * Math.min(4, s.cold || 0)
    )
  }

  function rates(s: State, w: Conditions, mode: string, benefit?: Heat | null) {
    const wet = (s.physio?.wet || 0) / 100
    const gear = deps.Outfit?.effects(s)
    const gloves = !!s.items?.gloves || gear?.gloves
    if (mode === 'inside') {
      if (s.warming === 'shelter') return { load: -42, numb: -64, damp: 0 }
      const loss =
        s.mode === 'city' && Number.isInteger(s.loc) && !s.parked && deps.Winter ? deps.Winter.utility(s).cold : 0
      return { load: -20 + 5 * loss, numb: -64 + 13 * loss, damp: 0 }
    }
    if (mode === 'bed')
      return { load: s.lodging === 'hotel' ? -16 * (s.sleepQuality ?? 1) ** 2 : -8, numb: -28, damp: 0 }
    if (mode === 'coldBed') {
      const peak = Math.max(0, -w.temp - 32) ** 2
      const cover = s.lodging === 'rough' ? 1 : 0.68
      const shortfall = Math.max(0, -(s.bedComfort ?? 0) - 8)
      const hard = Math.max(0, -w.temp - 24)
      const drain = Math.min(30, (0.036 * hard + 0.012 * shortfall) * shortfall) * (1 + strain(s))
      return { load: 0.09 * peak * cover + drain, numb: drain > 7 ? drain * 0.48 : -5, damp: 0 }
    }
    const coat = deps.Moisture?.coat(s) ?? (s.items?.jacket ? 5 : 0)
    if (mode === 'drive') {
      const cabin = s.cabin?.temp ?? w.temp
      const loss = Math.max(0, -cabin - 12) * 0.27 + (s.door >= 4 ? 2 : 0) + wet * 3
      return { load: Math.min(6, loss - 6 - 0.55 * coat), numb: -12, damp: 0 }
    }
    if (mode === 'vehicle') {
      const comfort = s.bedComfort ?? Math.min(w.temp + 9, s.cabin?.temp ?? w.temp + 2) + coat
      const short = Math.max(0, -comfort - 5)
      const wind = Number(s.door >= 4 || s.cabin?.vent)
      const skin = Math.max(0, -w.temp - 23)
      const loss = 0.42 * short + 0.033 * short ** 2 + wind * 1.4
      return {
        load: loss > 0 ? loss * (1 + strain(s)) : -Math.min(9, 2 + 0.6 * (comfort + 5)),
        numb: short > 0 ? short * (0.38 + skin * 0.019) * (gloves ? 0.54 : 1) : -23,
        damp: 0,
      }
    }
    const local = benefit ?? deps.LocalHeat?.relief(s)
    const cover = mode === 'porch'
    const rain = cover ? 0 : Math.min(1, (w.precip || 0) / 1.5)
    const wind = Math.min(1, (deps.Fabrics?.coat(s).wind || 0) + (s.items?.scarf ? 0.19 * (1 - 0.58 * wet) : 0))
    const open = mode === 'outside' ? 1 : mode === 'walk' ? 0.66 : cover ? 0.32 : 0.86
    const feel = cover ? w.temp + 0.25 * ((w.feel ?? w.temp) - w.temp) : (w.feel ?? w.temp)
    const chill = Math.max(0, w.temp - feel) * (1 - 0.72 * wind)
    const pressure =
      -w.temp -
      (gear?.warm || 0) +
      chill +
      6 * rain +
      8 * wet -
      1.65 * coat -
      (gloves ? 1 : 0) -
      (s.items?.scarf ? 1.4 * (1 - wet) : 0) -
      0.46 * (local?.bonus || 0)
    const deficit = Math.max(0, pressure - 3)
    const peak = Math.max(0, -w.temp - 32) ** 2
    const loss = 0.25 * deficit + 0.0045 * deficit ** 2 + 0.155 * peak
    const exposure = cover ? Math.min(0.63, open + peak / 960) : open
    const load = loss ? loss * exposure * (1 + strain(s)) : -Math.min(5, Math.max(0, 3 - pressure))
    const skin = w.temp < 0 ? 0.018 * Math.max(0, -feel - 7) ** 2 + 0.56 * peak : 0
    const numb = skin
      ? skin * exposure * (1 - 0.24 * (local?.palm || 0)) * (gloves ? 0.43 : 1) * (1 + 0.5 * wet + 0.18 * rain)
      : -6
    const damp =
      w.temp >= 0 && w.temp < 13
        ? open *
          (gloves ? 0.48 : 1) *
          (1 - w.temp / 13) *
          (1.2 + 5 * rain + 7 * wet + Math.max(0, (w.rh || 0) - 70) * 0.085)
        : 0
    return { load, numb, damp }
  }

  function risk(s: State, api: Events = deps.W || {}, mode = environment(s)) {
    const r = rates(s, weather(s, api, s.t), mode)
    return Math.max(rank(r.load, 0.5, 3, 9, 19), rank(r.numb, 2, 7, 15, 32), r.damp > 5 ? 2 : 0)
  }

  function sensation(s: State, api: Events = deps.W || {}) {
    const f = state(s)
    const sheltered = s.warming || s.inside || s.labor === 'inside' || s.mode === 'office'
    const recent = !sheltered && s.warmUntil > s.t
    const r = rates(s, weather(s, api, s.t), environment(s))
    const onset = Math.min(24, Math.max(0, r.load) * 2.8) * (recent ? 0.32 : 1)
    const wet = (s.physio?.wet || 0) * (sheltered ? 0.05 : 0.19)
    const cost = 1 - (s.thermalReserve ?? 1)
    const feel = Math.max(
      f.load,
      0.64 * f.load +
        0.37 * f.numb +
        0.31 * (s.chill || 0) +
        cost * 18 +
        wet +
        onset -
        (deps.Metabolism?.warm?.(s) || 0)
    )
    return rank(feel, 9, 26, 50, 76)
  }

  function notice(s: State, api: Events = deps.W || {}, mode = environment(s)) {
    const grade = risk(s, api, mode)
    if (mode === 'drive' && grade) return '方向盘还是冰的。'
    if (grade < 3) return ''
    return grade === 4 ? '风刮过脸，像被砂纸蹭了一下。' : '袖口一直往里灌风。'
  }

  function hand(s: State) {
    const f = state(s)
    return (
      (s.items?.gloves || deps.Outfit?.effects(s)?.gloves ? 0.75 : 1) *
      (1 + 0.004 * f.bite + 0.0025 * f.pernio + 0.0025 * (f.residual || 0))
    )
  }

  function skin(s: State, f: FrostState, r: ReturnType<typeof rates>, mode: string, dt: number, api: Events) {
    const sheltered = mode === 'bed' || mode === 'inside'
    const recovery = deps.Conditioning?.healing(s) ?? 1
    const oldBite = f.bite
    const dose = f.numb + r.numb * dt * (r.numb > 0 ? 1 + 0.22 * (deps.Conditioning?.warmth(s) ?? 0) : 1)
    f.numb = clamp(dose)
    if (f.numb >= 100 && r.numb > 0) {
      f.bite = clamp(Math.max(45, f.bite) + (dose - 100) * 0.25)
      f.seen = false
      if (!oldBite) api.note?.(s, '指尖发白', '拉链头从手里滑了好几回。')
      else if (oldBite < 72 && f.bite >= 72) api.note?.(s, '手指愈发僵硬', '拇指连纸边也掀不起来了。')
    } else if (f.bite && f.seen && !f.numb && r.load <= 0 && mode !== 'coldBed') {
      f.bite = clamp(f.bite - dt * recovery * (sheltered ? 0.64 : 0.25))
      if (!f.bite) {
        f.seen = false
        api.note?.(s, '换下护指', '两根指头又能把车钥匙从口袋里夹出来了。')
      }
    }
    f.damp = clamp(f.damp + dt * (r.damp || (sheltered ? -0.65 : -0.25)))
    if (!f.flare && f.damp >= 33) {
      f.damp -= 33
      f.flare = s.t + 3 * H
    }
    if (f.pernio && !r.damp && r.load <= 0 && mode !== 'coldBed') {
      const drying = 1 - (0.65 * (s.physio?.wet || 0)) / 100
      f.pernio = clamp(f.pernio - dt * recovery * (sheltered ? 0.36 : 0.14) * drying)
    }
    if (f.flare && s.t >= f.flare) {
      const before = patchLevel(f)
      f.flare = 0
      f.pernio = clamp(Math.max(42, f.pernio + 28))
      if (patchLevel(f) > before)
        api.note?.(
          s,
          '手背发痒',
          before < 2
            ? '在风口只觉得袖子发凉。隔了几个钟头，手背才鼓起几处发痒的红斑。'
            : '红肿又起来了，袖口蹭到都会痛。'
        )
    }
  }

  function afterCold(f: FrostState, r: ReturnType<typeof rates>, mode: string, dt: number) {
    const recovery = mode === 'bed' ? 15 : mode === 'inside' ? 18 : 36
    const pressure = Math.max(0, r.load - 7) + Math.max(0, r.numb - 16) * 0.23
    const before = f.residual || 0
    const loss = Math.exp(-dt / recovery)
    const target = pressure * recovery * 0.3
    f.residual = clamp(before * loss + target * (1 - loss))
    const mean = target + ((before - target) * recovery * (1 - loss)) / dt
    const tired = clamp(mean - 12) / 88
    if (tired > 0) {
      if (r.load > 0) r.load *= 1 + 0.47 * tired
      else if (mode !== 'bed') r.load *= 1 - 0.33 * tired
      r.numb *= r.numb > 0 ? 1 + 0.46 * tired : 1 - 0.36 * tired
    }
    return before < 35 && f.residual >= 35
  }
  function advance(s: State, api: Events, seconds: number) {
    if (!(seconds > 0) || s.failure || s.frost?.at === s.t) return
    const f = (s.frost ||= initial(Math.max(0, s.t - seconds)))
    const start = Math.max(f.at, s.t - seconds)
    if (start >= s.t) return
    const dt = (s.t - start) / H
    const before = level(s)
    const oldNumb = f.numb
    const mode = environment(s)
    const outdoor = !['inside', 'drive', 'bed', 'coldBed', 'vehicle'].includes(mode)
    const benefit = outdoor ? deps.LocalHeat?.relief(s, start) : null
    const r = rates(s, weather(s, api, Math.floor((start + s.t) / 2)), mode, benefit)
    const repeated = afterCold(f, r, mode, dt)
    const target = 24 + 7 * Math.min(4, s.cold || 0)
    const night = mode === 'coldBed' ? Math.max(0, target - f.load) * (1 - Math.exp(-0.13 * dt)) : 0
    const next = f.load + night + r.load * dt
    const danger =
      next >= 100 && (severe.has(s) || (mode === 'coldBed' && (s.bedComfort ?? 0) < -17)) && r.load > 0
    f.load = clamp(next)
    f.at = s.t
    skin(s, f, r, mode, dt, api)
    if (s.physio && !s.asleep) {
      const shiver = r.load > 0 ? Math.min(4, r.load * 0.05 + 0.00035 * f.load ** 2) : 0
      const pain = (s.labor ? 1 : 0.25) * (0.023 * f.bite + 0.012 * f.pernio)
      s.physio.reserve = clamp(s.physio.reserve - dt * (shiver + pain))
    }
    const after = level(s)
    if (after < 3) severe.delete(s)
    else if (s.t % H === 0 && before >= 3) severe.add(s)
    if (danger) {
      s.ending = 'frost'
      s.failure =
        mode === 'coldBed'
          ? s.asleep
            ? '窗上的冰又结厚了一层。这一回，你没能醒来。'
            : '玻璃蒙了一层白。你想坐起来，胳膊却没能撑住。'
          : mode === 'drive'
            ? '暖风吹出来之前，你已经没力气握住方向盘。车停在路肩，双闪一直亮着。'
            : '寒意压过了最后一点力气。你一直没能躲进暖屋，倒在了风里。'
      api.note?.(s, '失温', s.failure)
    } else if (!s.asleep) {
      if (after > before && after >= 2) api.note?.(s, body[after], alert(s))
      else if (repeated) api.note?.(s, '又冷下来了', '手背刚有了点知觉，碰到车钥匙又开始发木。')
      else if (oldNumb < 47 && f.numb >= 47 && !f.bite) api.note?.(s, '指尖发麻', '扣子捏在手里，却摸不清边。')
    }
    return benefit?.bonus || 0
  }

  function shelter(s: State) {
    const f = state(s)
    f.seen = f.bite > 0
    s.thermalReserve = Math.max(s.thermalReserve ?? 1, 0.7)
  }

  function summary(s: State) {
    const f = state(s)
    const parts = [body[level(s)]]
    if (f.bite || f.numb >= 20) parts.push(f.seen ? '冻伤恢复中' : fingers[biteLevel(f)])
    if (!f.bite && f.numb < 20 && f.residual >= 35) parts.push('手指还不太听使唤')
    if (f.pernio) parts.push(patches[patchLevel(f)])
    return parts.join('，') + '。'
  }

  function alert(s: State) {
    const f = state(s)
    if (level(s) >= 2 || (f.bite && !f.seen) || f.numb >= 47 || f.pernio >= 38) return summary(s)
    return ''
  }

  function condition(s: State) {
    const f = state(s)
    const row = (name: string, level: number, reading: string, score: number, detail: string) => ({
      name,
      level,
      reading,
      score,
      detail,
      history: [],
    })
    return [
      row(
        '全身失温风险',
        level(s),
        body[level(s)],
        f.load,
        level(s) >= 3
          ? deps.Benefits?.reason(s)
            ? '到私营急诊站，或补缴后去避寒点。'
            : '脚步发飘。避寒点有值守员，可以求助。'
          : '按近期受寒和衣物情况估算，不能代替体温测量。'
      ),
      row(
        '指尖受冻',
        biteLevel(f),
        f.seen ? '冻伤恢复中' : fingers[biteLevel(f)],
        f.bite || f.numb,
        f.bite
          ? f.seen
            ? '处理伤处时嘱咐过，这几天尽量在暖和的地方做事。'
            : deps.Benefits?.reason(s)
              ? '私营急诊站还在接诊。'
              : '指尖发白又发僵，避寒点有值守员接应。'
          : '结合近期受冷情况和指尖感觉估算。'
      ),
      row(
        '手背湿冷',
        patchLevel(f),
        patches[patchLevel(f)],
        f.pernio || f.damp,
        f.pernio ? '手背有红斑，袖口蹭着不舒服。单凭量表无法判断是不是冻疮。' : '根据近期潮冷暴露估算。'
      ),
    ]
  }

  function banner(s: State, { row }: Ui) {
    const text = alert(s)
    if (!text) return ''
    if (canShelter(s) && deps.Benefits?.reason(s))
      return s.journey
        ? row('care:clinic', '去私营急诊站', '市民服务暂停 · 自费处置 105 分钟', '¥186', 'jacket')
        : row('nav:care', '私营急诊站', '市民服务暂停 · 自费处置', '', 'jacket')
    if (canShelter(s))
      return row('care:shelter', '去避寒点求助', '有人值守 · ' + shelterTime + ' 分钟', '¥0', 'jacket')
    if (!s.journey && (level(s) >= 2 || state(s).numb >= 47)) {
      const gate = deps.Admission?.breakPlan(s)
      if (gate?.open === false) return row('nav:rest', '换个地方避风', gate.reason, '', 'jacket')
      return row(
        'care:warm',
        '进' + (gate?.where || '门厅') + '暖一暖',
        '避风暖手 · 35 分钟',
        '¥' + (gate?.fee || 0),
        'jacket'
      )
    }
    return ''
  }

  return Object.freeze({
    environment,
    turn,
    valid,
    advance,
    level,
    impaired,
    sensation,
    summary,
    alert,
    banner,
    notice,
    condition,
    risk,
    hand,
    shelter,
    shelterTime,
    canShelter,
  })
}
export type FrostApi = ReturnType<typeof createFrost>
