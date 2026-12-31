import clipmorning from '../game/art/foley/morning.mp3' with { type: 'base64' }
import clipoffice from '../game/art/foley/office.mp3' with { type: 'base64' }
import clipcommute from '../game/art/foley/commute.mp3' with { type: 'base64' }
import clipreturn from '../game/art/foley/return.mp3' with { type: 'base64' }
import clipclick from '../game/art/foley/click.mp3' with { type: 'base64' }
import clipshutter from '../game/art/foley/shutter.mp3' with { type: 'base64' }
import clipslide from '../game/art/foley/slide.mp3' with { type: 'base64' }
import cliptape from '../game/art/foley/tape.mp3' with { type: 'base64' }
import clipdrop from '../game/art/foley/drop.mp3' with { type: 'base64' }
import clipstamp from '../game/art/foley/stamp.mp3' with { type: 'base64' }
import clipthrow from '../game/art/foley/throw.mp3' with { type: 'base64' }
import clipstep from '../game/art/foley/step.mp3' with { type: 'base64' }
import clipsnow from '../game/art/foley/snow.mp3' with { type: 'base64' }
import cliplock from '../game/art/foley/lock.mp3' with { type: 'base64' }
import cliprattle from '../game/art/foley/rattle.mp3' with { type: 'base64' }
import clippaper from '../game/art/foley/paper.mp3' with { type: 'base64' }
import clipshut from '../game/art/foley/shut.mp3' with { type: 'base64' }
import type { WorldState as State } from './state'
import type { createMixology } from './mixology'
import type { createGalley } from './galley'
import type { LaundryApi } from './laundry'
import type { CampApi } from './camp'
import type { MotorsApi } from './motors'
type Dependencies = {
  AudioContext?: typeof AudioContext
  Rhinitis?: { pending(s: State): unknown }
  Coda?: { key(s: State): string }
  Platform: { arrival(old: State, s: State): unknown }
  Bath: { profile(s: State): { repair: boolean } | undefined }
  Mixology: Pick<ReturnType<typeof createMixology>, 'cupRecipe' | 'beverage'>
  Galley: Pick<ReturnType<typeof createGalley>, 'replay' | 'current'>
  Camp: Pick<CampApi, 'track'>
  Laundry: Pick<LaundryApi, 'machine'>
  Driving: { active(s: State): unknown }
  Motorpool: { paintwork(s: State): { drive?: string } | undefined | null }
  Motors: Pick<MotorsApi, 'detail'>
}
const samples = {
  morning: clipmorning,
  office: clipoffice,
  commute: clipcommute,
  return: clipreturn,
  click: clipclick,
  shutter: clipshutter,
  slide: clipslide,
  tape: cliptape,
  drop: clipdrop,
  stamp: clipstamp,
  throw: clipthrow,
  step: clipstep,
  snow: clipsnow,
  lock: cliplock,
  rattle: cliprattle,
  paper: clippaper,
  shut: clipshut,
}
type Sound = keyof typeof samples
const hasSample = (key: string): key is Sound => Object.hasOwn(samples, key)
type Voice = [sample: Sound, gain: number, pitch: number, at: number, duration: number]
export function createFoley(deps: Dependencies) {
  const buffers = new Map<Sound, Promise<AudioBuffer | null>>()
  let context: AudioContext | undefined,
    master: GainNode | undefined,
    channel: GainNode | null = null,
    playing = '',
    station = '',
    ambient: { bus: GainNode; source: AudioBufferSourceNode } | null = null,
    paused = false,
    enabled = false
  let cueGroup = 0,
    lastTouch = -Infinity,
    lastBrowse = -Infinity,
    lastError = -Infinity,
    uiSerial = 0
  let uiBus: GainNode | null = null,
    uiGroup = 0,
    volumePref = 0.42,
    releasing: GainNode[] = []
  function cutTail() {
    for (const bus of releasing) bus.disconnect()
    releasing = []
  }

  function init() {
    const Audio = deps.AudioContext
    if (context || !Audio) return
    try {
      context = new Audio({ latencyHint: 'interactive' })
      master = context.createGain()
      master.connect(context.destination)
    } catch {
      context = undefined
    }
  }
  function buffer(ctx: AudioContext, id: Sound) {
    const cached = buffers.get(id)
    if (cached) return cached
    const bytes = Uint8Array.from(atob(samples[id]), (s) => s.charCodeAt(0))
    const track = ctx.decodeAudioData(bytes.buffer).catch(() => null)
    buffers.set(id, track)
    return track
  }
  function fade(bus: GainNode | null) {
    if (!bus) return
    const now = bus.context.currentTime
    bus.gain.cancelScheduledValues(now)
    bus.gain.setTargetAtTime(0, now, 0.021)
    setTimeout(() => bus.disconnect(), 168)
  }
  function group(master: GainNode) {
    const bus = master.context.createGain()
    bus.connect(master)
    return bus
  }
  function play(id: Sound, delay = 0, volume = 0.65, rate = 1, offset = 0, length = 0, gesture = false) {
    const ctx = context
    if (!ctx || !master || !enabled || paused) return
    const bus = gesture ? (uiBus ??= group(master)) : channel
    if (!bus) return
    const at = ctx.currentTime + delay + 0.026
    const turn = gesture ? uiGroup : cueGroup
    void buffer(ctx, id).then((track) => {
      if (
        !track ||
        turn !== (gesture ? uiGroup : cueGroup) ||
        !enabled ||
        paused ||
        volumePref <= 0 ||
        (gesture && ctx.currentTime - at > (id === 'paper' ? 0.72 : 0.26))
      )
        return
      const source = ctx.createBufferSource()
      const gain = ctx.createGain()
      source.buffer = track
      source.playbackRate.value = rate
      source.connect(gain).connect(bus)
      gain.gain.value = volume
      const begin = Math.max(at, ctx.currentTime)
      const end = Math.min(track.duration - offset, length || Infinity) / rate
      if (offset > 0) {
        gain.gain.setValueAtTime(0, begin)
        gain.gain.linearRampToValueAtTime(volume, begin + 0.005)
      }
      if (length) gain.gain.setTargetAtTime(0, begin + Math.max(0.01, end - 0.06), 0.014)
      source.start(begin, offset, end * rate)
      source.onended = () => gain.disconnect()
    })
  }
  function bed(id: Sound | '', ctx: AudioContext, master: GainNode) {
    if (id === station) return
    if (ambient) {
      const a = ambient
      fade(a.bus)
      a.source.stop(ctx.currentTime + 0.18)
      ambient = null
    }
    station = id
    if (!id) return
    void buffer(ctx, id).then((track) => {
      if (!track || station !== id || ambient) return
      const bus = group(master)
      bus.gain.value = 0
      bus.gain.setTargetAtTime(id === 'morning' ? 0.7 : 0.5, ctx.currentTime, 0.24)
      const source = ctx.createBufferSource()
      source.buffer = track
      source.loop = true
      source.connect(bus)
      source.start()
      ambient = { bus, source }
    })
  }
  function animate(phase: string, items: State['items'], still: boolean) {
    if (phase === 'ticket1') play('paper', still ? 0 : 0.19, 0.32, 1.1, 0, 0.72)
    if (phase === 'ticket2') {
      play('paper', 0, 0.43, 0.9)
      if (!still) play('paper', 0.42, 0.19, 1.53, 0, 0.72)
    }
    if (phase === 'commute' || phase === 'return') play(phase, 0, 0.83)
    if (['meeting', 'agenda', 'roster', 'result'].includes(phase))
      play(phase === 'agenda' ? 'shutter' : 'click', 0, 0.72)
    if (phase === 'result' && !still) {
      play('paper', 0.47, 0.36, 1.04)
      play('paper', 0.82, 0.27, 1.32)
    }
    if (phase === 'door') play('snow', 0, 0.38)
    if (phase === 'call') play('click', 0, 0.42)
    if (phase === 'reply') play('click', 0, 0.65)
    if (phase === 'locked') {
      play('lock', 0, 0.86)
      if (!still) play('rattle', 0.55, 0.75)
    }
    if (phase === 'kick') {
      if (still) {
        play('drop')
        return
      }
      play('tape', 0.19, 0.68)
      play('stamp', 0.52, 0.75)
      play('slide', 0.85, 0.52, 1.25, 0, 0.97)
      play('drop', 1.2, 1, 0.81)
      play('paper', 1.36, 0.66, 1.6)
      play(items.cup ? 'click' : 'tape', 1.67, 0.42, 1.4)
      play('step', 1.78, 0.59, 1.13)
      play('snow', 1.96, 0.63, 1.21)
      play('step', 2.15, 0.52, 1.26)
      play('throw', 2.06, 0.67, 1.78)
      play('click', 2.38, 0.35, 1.46)
      play('click', 2.59, 0.17, 1.75)
      play('slide', 2.72, 0.76, 1, 2.71)
      play('shut', 3.02, 0.76, 1.5)
      play('slide', 3.56, 0.39, 1.45, 0, 0.41)
      play('paper', 3.65, 0.68, 2.12, 0, 0.77)
      play('slide', 4.01, 0.43, 1.27, 2.75)
    }
  }
  function sync(s: State | null | undefined, on: boolean, volume: number, still: boolean) {
    const showing = s?.mode === 'city' && s.rhinitis?.scene && deps.Rhinitis?.pending(s) ? s.rhinitis.scene : 0
    const phase =
      s?.mode === 'office'
        ? s.prologue || 'office'
        : showing
          ? 'ticket' + showing
          : s?.mode === 'city'
            ? 'street'
            : ''
    const active = on && volume > 0 && (!!phase || !s)
    if (active && s) init()
    volumePref = on ? volume : 0
    if (!context || !master) return
    if (!on || volume <= 0 || s?.mode !== 'end') cutTail()
    if (!active && !enabled && !playing) return
    if (s?.mode === 'end' && enabled && on && volume > 0) {
      const release = deps.Coda?.key(s) === 'spring' ? 0.19 : 0.11
      cueGroup++
      uiGroup++
      const old = [channel, uiBus, ambient?.bus].filter((bus) => bus != null)
      const at = context.currentTime
      const source = ambient?.source
      station = ''
      ambient = channel = uiBus = null
      playing = ''
      enabled = false
      for (const bus of old) {
        bus.gain.cancelScheduledValues(at)
        bus.gain.setTargetAtTime(0, at, release)
      }
      if (source) source.stop(at + release * 6)
      releasing = old
      setTimeout(() => {
        if (releasing === old) cutTail()
      }, release * 6100)
      return
    }
    if (!active) hush()
    enabled = active
    volumeMix(active ? volume : 0)
    if (active && !paused && context.state !== 'running') context.resume().catch(() => {})
    const id = active ? phase : ''
    if (id === playing) return
    cueGroup++
    fade(channel)
    channel = active ? group(master) : null
    playing = id
    bed(
      id === 'morning'
        ? 'morning'
        : ['meeting', 'agenda', 'roster', 'result', 'office'].includes(id)
          ? 'office'
          : '',
      context,
      master
    )
    if (!id || !s) return
    animate(phase, s.items, still)
    if (id === 'morning' || id === 'office')
      for (const k of Object.keys(samples)) if (hasSample(k)) void buffer(context, k)
  }
  function pause(hold: boolean) {
    if (!context || paused === hold) return
    paused = hold
    if (hold) {
      cutTail()
      hush()
      context.suspend().catch(() => {})
    }
    if (!hold && enabled) context.resume().catch(() => {})
  }
  function pack(k: string, leaving: readonly { id: number }[] = []) {
    if (playing !== 'office') return
    for (const [i, p] of leaving.slice(-2).entries()) {
      play('paper', 0.08 + i * 0.41, 0.17, 1 + p.id * 0.083, 0, 0.62)
      play('step', 0.6 + i * 0.41, 0.22, 1.12 - p.id * 0.035)
    }
    const soft = ['scarf', 'jacket', 'towel', 'bag', 'gloves', 'cloth', 'mesh', 'curtain'].includes(k)
    if (k === 'coin') play('click', 0.23, 0.7, 1.62)
    else if (['slip', 'book'].includes(k)) play('paper', 0.04, 0.56, 1.5)
    else if (soft) play('snow', 0.28, 0.27, 0.94)
    else play(k === 'tool' ? 'throw' : 'drop', k === 'tool' ? 0 : 0.29, 0.49, k === 'bank' ? 1.3 : 1)
  }
  function hush() {
    uiGroup++
    if (uiBus) uiBus.disconnect()
    uiBus = null
  }
  const gestures = {
    page: ['paper', 0.29, 1.24, 0.675, 0.32],
    pencil: ['paper', 0.29, 1.73, 0.073, 0.18],
    fold: ['paper', 0.36, 1.06, 0.676, 0.53],
    punch: ['stamp', 0.18, 1.18, 0.021, 0.26],
    clasp: ['lock', 0.24, 1.53, 0.09, 0.27],
    latch: ['shut', 0.29, 1.12, 0.1, 0.29],
    tap: ['click', 0.15, 1.44, 0.053, 0.15],
    dial: ['click', 0.15, 1.71, 0.069, 0.135],
    pocket: ['tape', 0.095, 1.52, 0.055, 0.18],
    canvas: ['snow', 0.075, 1.42, 0.094, 0.27],
    bench: ['slide', 0.12, 1.72, 0.083, 0.32],
    hand: ['drop', 0.085, 1.33, 0.063, 0.22],
    step: ['step', 0.1, 1.33, 0.044, 0.32],
    mist: ['snow', 0.058, 0.94, 0.109, 0.46],
    pin: ['rattle', 0.082, 1.55, 0.056, 0.18],
    motor: ['lock', 0.27, 1.08, 0.084, 0.51],
  } satisfies Record<string, Voice>
  type Tone = keyof typeof gestures
  type Cues = Record<string, Tone>
  function cueIndex(groups: Partial<Record<Tone, string>>) {
    const index = new Map<string, Tone>()
    for (const [tone, names] of Object.entries(groups)) {
      if (!isTone(tone)) continue
      for (const name of names.split(' ')) index.set(name, tone)
    }
    return index
  }
  function isTone(value: string): value is Tone {
    return Object.hasOwn(gestures, value)
  }
  function gesture(tone: Tone, delay = 0, weight = 1, rate = 1) {
    const [id, gain, pitch, at, len] = gestures[tone]
    play(id, delay, gain * weight, pitch * rate, at, len, true)
  }
  const browse = {
    page: 'winter lottery jobs dispatch job vendor shift history sleeve books library leaves garage motorpool resale bedroom office storage cargo ledger timelog report schedule receipt shelf pages calendar envelope drawer notebook career rates market',
    pencil:
      'atlas ribbon contacts people weather map building jobsheet area task recruitment floor hub library catalog all duties floorplan stalls meals',
    canvas:
      'retrofit wear fabrics bedding cabin closet pantry goods equipment care tools laundry cart bag stocked supply sleep',
    latch: 'curb energy shelter parking motel station hotel inn journey',
    mist: 'rest',
    pocket: 'items',
    dial: 'time',
    hand: 'kitchen cooker food shop field meal grocer aisle',
    tap: 'settings save load archive export import',
  }
  const surfaces = cueIndex(browse)
  function shakeTin(still: boolean, preview: boolean) {
    if (still || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      gesture('pin')
      return
    }
    const beats = [0.25, 0.36, 0.47, 0.59, 0.78, 0.9, 1.04, 1.2, 1.35, 1.46]
    beats.forEach((t, i) => play('rattle', t, i % 3 === 1 ? 0.09 : 0.135, 1.3 + (i % 3) * 0.28, 0, 0.17, preview))
    play('drop', 1.53, 0.16, 0.83, 0, 0.23, preview)
  }
  function touch(value: unknown, s: State | null | undefined, still = false) {
    if (!volumePref || paused || typeof value !== 'string') return
    const [k, a] = value.split(':')
    let tone: Tone | undefined
    if (k === 'start') tone = 'page'
    else if (k === 'contract') tone = a === 'months' ? 'punch' : 'pencil'
    else if (k === 'begin' || k === 'ice') tone = 'fold'
    else if (k === 'continue') tone = 'clasp'
    else if (k === 'lotteryview')
      tone = a === 'lamp' ? 'clasp' : a === 'bird' ? 'pin' : a === 'hold' ? 'pocket' : 'page'
    else if (k === 'tellerview') tone = a === 'bird' ? 'punch' : 'page'
    else if (k === 'coach')
      tone =
        a === 'tools'
          ? 'clasp'
          : a === 'book'
            ? 'page'
            : a === 'keys'
              ? 'tap'
              : a === 'heat'
                ? 'dial'
                : a === 'wire'
                  ? 'pin'
                  : a === 'lift'
                    ? 'canvas'
                    : 'hand'
    else if (k === 'forecourtview') tone = a === 'gear' ? 'dial' : 'pencil'
    else if (k === 'laundryview') {
      tone = ['brush', 'spray', 'wring'].includes(a)
        ? 'mist'
        : ['dial', 'heat', 'soap', 'dryer', 'speed', 'duck'].includes(a)
          ? 'dial'
          : ['peg', 'span', 'grab', 'tape', 'number'].includes(a)
            ? 'clasp'
            : ['sort', 'slot', 'move', 'lift'].includes(a)
              ? 'canvas'
              : 'page'
    } else if (k === 'galleyview') tone = a === 'say' ? 'pocket' : a === 'hold' ? 'pin' : 'page'
    else if (k === 'barview')
      tone = a === 'bell' ? 'pin' : a === 'demo' ? 'bench' : a === 'measure' ? 'tap' : 'page'
    else if (k === 'nav') tone = a === 'bar' ? 'latch' : surfaces.get(a)
    else if (['site', 'local', 'visit', 'atlas', 'chooseFloor', 'ribbon'].includes(k)) tone = 'pencil'
    else if (k === 'filter') tone = a === 'scrape' ? 'pencil' : a === 'reveal' ? 'punch' : 'tap'
    else if (['still', 'neutral', 'large', 'full', 'export', 'import'].includes(k)) tone = 'tap'
    if (!tone || s?.prologue || (s?.rhinitis?.scene && deps.Rhinitis?.pending(s))) return
    if (!context) init()
    if (!context) return
    if (!enabled && !s) {
      enabled = true
      volumeMix(volumePref)
    }
    if (!enabled) return
    if (context.state !== 'running') context.resume().catch(() => {})
    const now = context.currentTime
    const form = ['begin', 'ice', 'start', 'contract'].includes(k)
    if (
      !form &&
      !(k === 'filter' && ['scrape', 'reveal'].includes(a)) &&
      (now - lastBrowse < (k === 'filter' ? 0.27 : 0.19) || now - lastTouch < 0.22)
    )
      return
    if (k === 'contract' && now - lastBrowse < 0.095) return
    lastBrowse = now
    const pitch = [1, 1.046, 0.971, 1.03, 0.988][uiSerial++ % 5]
    gesture(tone, 0, (form ? 1 : 0.69) * (still ? 0.83 : 1), pitch)
    if (k === 'begin' && !still) gesture('pin', 0.13, 0.63, 0.83)
    if (k === 'barview' && a === 'demo') shakeTin(still, true)
  }
  function reject(args: readonly unknown[], s: State | null | undefined, still = false) {
    if (!enabled || !context || paused || volumePref <= 0 || s?.prologue || args?.[0] === 'take') return
    const now = context.currentTime
    if (now - lastError < 0.56) return
    lastError = now
    gesture('tap', 0, 0.82, 0.7)
    if (!still) gesture('pocket', 0.089, 0.67, 0.84)
  }
  const actions = {
    punch: 'clockin academy patrol load permit badge winter',
    clasp: 'clockout reserve book deliver drop pass locker replace bankPlug fastCharge',
    page: 'read meet record resolve tenant civic retire leave export',
    fold: 'wallet borrow repay buy charge grocer benefits claim',
    bench: 'move retrofit cabin repair wash mend',
    step: 'walk floor',
    mist: 'air sleep shelter stealth warm',
    canvas: 'wear curtain tend care dress',
    hand: 'eat pantry ration stall platform kitchen',
    pencil: 'task cancel wait dispatch',
  }
  const marks = cueIndex(actions)
  function action(old: State, s: State, args: readonly unknown[], still = false) {
    if (!enabled || paused || playing !== 'street' || s?.mode !== 'city' || !context || volumePref <= 0) return
    const [cmd, rawKey, rawValue] = args
    if (typeof cmd !== 'string') return
    const key = typeof rawKey === 'string' ? rawKey : ''
    const value = typeof rawValue === 'string' ? rawValue : ''
    if (deps.Platform.arrival(old, s)) {
      gesture('pin', 0.04, 1.3)
      gesture('pin', 0.21, 1.2, 1.32)
    }
    const pick = (cues: Cues, fallback: Tone) => cues[key] ?? fallback
    const pocket = cmd === 'rhinitis' && key === 'pocket'
    const now = context.currentTime
    const payment = cmd === 'aiPlan' || cmd === 'subscribe'
    const knock = cmd === 'bath' && key === 'wet' && deps.Bath.profile(old)?.repair
    if (!pocket && !payment && !knock && now - lastTouch < (cmd === 'task' ? 0.135 : 0.115)) return
    if (pocket) {
      play('paper', 0.02, 0.29, 1.32, 0, 0.76)
      if (!still) play('drop', 0.31, 0.13, 1.4)
    } else if (payment) {
      play('click', 0.029, 0.14, 1.35, 0, 0.2)
    } else if (cmd === 'study') {
      gesture(
        pick(
          { stack: 'step', pull: 'bench', clip: 'fold', choose: 'pin', write: 'pencil', leave: 'clasp' },
          'page'
        )
      )
    } else if (cmd === 'haven') {
      const cue: Cues = {
        enter: 'step',
        arrive: 'step',
        page: 'bench',
        pack: 'fold',
        queue: 'page',
        lane: 'step',
        stamp: 'punch',
        pay: 'fold',
        cut: 'punch',
        pin: 'pin',
        alarm: 'dial',
        timer: 'dial',
        spread: 'canvas',
        blind: 'bench',
        lights: 'tap',
        leave: 'step',
      }
      gesture(cue[key] || 'hand')
    } else if (cmd === 'mobile') {
      const cue: Cues = {
        door: 'step',
        dial: 'dial',
        probe: 'clasp',
        wire: 'clasp',
        loosen: 'clasp',
        reel: 'fold',
        slot: 'latch',
        seat: 'latch',
        sign: 'pencil',
        pay: 'pin',
        pull: 'latch',
        part: 'clasp',
        stop: 'pin',
        leave: 'fold',
      }
      gesture(cue[key] || 'hand')
      if (!still && (key === 'seat' || key === 'part')) gesture('pin', 0.115, 0.6, 1.3)
    } else if (cmd === 'produce') {
      const cues: Cues = {
        enter: 'step',
        stall: 'step',
        slide: 'dial',
        zero: 'pin',
        pan: 'bench',
        flip: 'page',
        tie: 'canvas',
        bag: 'hand',
        bid: 'pencil',
        pay: 'fold',
        tag: 'punch',
        undo: 'latch',
      }
      gesture(cues[key] || 'pocket')
      if (key === 'tag' && !still) gesture('pin', 0.08, 0.7, 1.35)
    } else if (cmd === 'transit') {
      const cues: Cues = {
        step: 'step',
        light: 'pin',
        tap: 'punch',
        bell: 'dial',
        roll: 'motor',
        out: 'step',
        cross: 'canvas',
        drop: 'latch',
        hail: 'latch',
        line: 'page',
      }
      gesture(cues[key] || 'pocket')
      if (key === 'bell' && !still) gesture('pin', 0.12, 1, 1.45)
    } else if (cmd === 'heatkit') {
      const sound: Cues = {
        patch: 'pocket',
        stop: 'canvas',
        fill: 'hand',
        buy: 'fold',
        liner: 'canvas',
        power: 'pin',
        palm: 'tap',
      }
      gesture(sound[key] || 'pocket')
    } else if (cmd === 'air' && key) {
      gesture(key === 'fit' ? 'bench' : key === 'vent' ? 'latch' : key === 'away' ? 'motor' : 'pin')
    } else if (cmd === 'retrofit') {
      gesture(
        pick(
          {
            pick: 'hand',
            take: 'hand',
            tape: 'pocket',
            place: 'bench',
            jack: 'motor',
            check: 'pencil',
            sign: 'punch',
            ratchet: 'pin',
            brush: 'canvas',
            turn: 'dial',
            clip: 'clasp',
            test: 'motor',
            feed: 'mist',
            leave: 'fold',
          },
          'tap'
        )
      )
    } else if (cmd === 'pickup') {
      gesture(
        pick(
          {
            open: 'latch',
            pull: 'bench',
            tear: 'fold',
            lift: 'page',
            pack: 'pocket',
            sign: 'punch',
            leave: 'step',
          },
          'dial'
        )
      )
    } else if (cmd === 'retail') {
      const sound: Cues = {
        door: 'latch',
        take: 'clasp',
        go: 'step',
        back: 'step',
        pick: 'bench',
        red: 'bench',
        drop: 'hand',
        queue: 'step',
        join: 'step',
        lift: 'hand',
        turn: 'fold',
        scan: 'pin',
        bag: 'canvas',
        coupon: 'page',
        pay: 'punch',
        leave: 'latch',
      }
      gesture(sound[key] || 'pocket', 0, 0.92, key === 'scan' ? 1.6 : 1)
      if (key === 'pay' && !still) gesture('page', 0.21)
    } else if (cmd === 'forecourt') {
      const sound: Cues = {
        bay: 'motor',
        back: 'step',
        roll: 'motor',
        latch: 'dial',
        wipe: 'hand',
        open: 'latch',
        close: 'latch',
        hold: 'punch',
        sort: 'bench',
        read: 'page',
        pick: 'pin',
        unplug: 'clasp',
        connect: 'clasp',
        insert: 'clasp',
        leave: 'motor',
        hang: 'latch',
        flow: 'mist',
        reset: 'dial',
      }
      gesture(sound[key] || 'tap')
      if (key === 'flow' && !still) gesture('clasp', 0.17, 0.83, 1.2)
    } else if (cmd === 'energy' && key === 'fill') {
      play('lock', 0, 0.17, 1.3, 0, 0.46)
      if (!still) play('click', 0.48, 0.12, 0.92)
    } else if (cmd === 'energy' && key === 'cabin') {
      gesture('pin', 0.025, 0.85, 0.72)
    } else if (cmd === 'energy' && key === 'shift') {
      gesture('bench', 0.03, 0.91, 0.78)
    } else if (cmd === 'energy' && key === 'prime') {
      gesture('tap', 0, 0.87, 0.81)
    } else if (cmd === 'bar' || (cmd === 'habit' && key === 'bar')) {
      const drink = key === 'watch' && old.barShift ? deps.Mixology.beverage(old.barShift.id) : undefined
      const mix = drink ? deps.Mixology.cupRecipe(drink).mix : key === 'mix' ? value : ''
      if (mix === 'shake') {
        shakeTin(still, false)
      } else if (key === 'ice' || key === 'turn') {
        const strong = key === 'ice' || value.endsWith('.2')
        play('rattle', 0, strong ? 0.115 : 0.07, key === 'ice' ? 1.6 : 1.25, 0, strong ? 0.23 : 0.13)
        if (strong && !still) play('rattle', 0.14, 0.07, 1.65, 0, 0.17)
      } else if (key === 'spill') play('drop', 0, 0.18, 0.8)
      else if (key === 'wipe' || key === 'prepare') gesture(value === 'screen' ? 'latch' : 'canvas')
      else if (['gauge', 'adjust', 'pour'].includes(key) || mix === 'build') play('drop', 0, 0.12, 1.32)
      else if (key === 'sip' || key === 'savor') gesture('pin', 0, 0.62, 0.83)
      else if (key === 'return') gesture('clasp')
      else gesture(mix ? 'pin' : key === 'finish' ? 'clasp' : 'hand')
    } else if (cmd === 'workshop') {
      if (key === 'verify') gesture('latch')
      else if (key === 'authorize') gesture('motor')
      else if (key === 'test') gesture('clasp')
      else if (key === 'dial') gesture('dial')
      else if (key === 'take' || key === 'collect') gesture('page')
      else gesture('pin', 0, 1.2, 0.9)
    } else if (cmd === 'hawker') {
      if (key === 'flip' || key === 'soy' || key === 'splash') {
        gesture('bench', 0, 1.1, 1.24)
        if (!still) gesture('mist', 0.15, 1.45, 1.24)
      } else if (key === 'fire') gesture('dial')
      else if (['water', 'press', 'drain', 'ladle'].includes(key)) gesture('hand', 0, 1.06, 1.13)
      else if (['sleeve', 'wrap', 'flap'].includes(key)) gesture('canvas')
      else if (['hand', 'collect', 'box', 'nest'].includes(key)) gesture('hand')
      else gesture(key === 'order' ? 'pin' : 'clasp')
    } else if (cmd === 'galley') {
      if (key === 'lay' || key === 'flip' || key === 'lift') {
        gesture('bench', 0, 1.2, key === 'lift' ? 1.2 : 0.96)
        if (key === 'lift' || key === 'flip') gesture('pin', still ? 0 : 0.24, 0.74, 1.36)
      } else if (key === 'fire') gesture('dial')
      else if (key === 'cut' || key === 'shell') {
        gesture('clasp', 0, 0.95, 1.14)
        if (!still) gesture('clasp', 0.095, 0.83, 1.21)
      } else if (key === 'pass' || key === 'seat') play('step', 0, 0.21, 1.18, 0.1, 0.53)
      else if (key === 'stumble') play('rattle', 0, 0.29, 1.17, 0, 0.25)
      else if (key === 'serve' || key === 'collect' || key === 'rice' || key === 'lid') gesture('hand')
      else if (key === 'clean' || key === 'wipe' || key === 'glaze') gesture('canvas')
      else if (key === 'tea') gesture('hand', 0, 0.82, 1.2)
      else gesture(key === 'take' || key === 'order' ? 'pencil' : 'tap')
      if (
        !still &&
        s.galleyShift &&
        'steps' in s.galleyShift &&
        !['clock', 'pass', 'stumble', 'wipe'].includes(key)
      ) {
        const ticket = deps.Galley.current(s)
        const stove = ticket && deps.Galley.replay(s.galleyShift, ticket)
        if (stove?.pans.some(Boolean)) {
          const hot = stove.fire !== 'even'
          gesture('mist', key === 'flip' ? 0.19 : 0.04, hot ? 1.8 : 1.3, 1.37)
          gesture('mist', key === 'flip' ? 0.33 : 0.21, hot ? 1.4 : 1.05, 1.07)
          play('rattle', 0.06, 0.056, 1.96, 0.05, 0.19)
        }
      }
    } else if (cmd === 'dock') {
      if (['open', 'shut', 'reopen', 'close'].includes(key)) gesture('latch')
      else if (['mat', 'roll', 'wipe', 'scrape'].includes(key)) gesture('canvas')
      else if (['free', 'tie', 'cinch'].includes(key)) gesture('clasp')
      else if (key === 'water') gesture('hand')
      else if (key === 'stack') gesture('bench')
      else gesture('hand')
    } else if (cmd === 'outpatient') {
      gesture(
        pick(
          {
            ticket: 'punch',
            transfer: 'punch',
            attach: 'pin',
            pin: 'pin',
            door: 'step',
            pay: 'clasp',
            mark: 'pencil',
            memory: 'punch',
            unwrap: 'fold',
            reverse: 'fold',
            pack: 'canvas',
            give: 'punch',
            collect: 'pocket',
            leave: 'step',
          },
          'dial'
        )
      )
    } else if (cmd === 'bath') {
      const cues: Cues = {
        tag: 'pin',
        punch: 'punch',
        boots: 'latch',
        borrow: 'pin',
        float: 'mist',
        return: 'clasp',
        fan: 'motor',
        hang: 'canvas',
        dress: 'canvas',
        red: 'bench',
        blue: 'bench',
        left: 'fold',
        right: 'fold',
      }
      if (['wet', 'sweep', 'scoop', 'dump', 'dip'].includes(key)) play('drop', 0, 0.19, 1.2)
      else gesture(cues[key] || 'dial')
      if (knock) {
        gesture('latch', 0.08, 1.5, 0.67)
        gesture('latch', 0.31, 1.4, 0.62)
      }
    } else if (cmd === 'teller') {
      const cues: Cues = {
        number: 'pin',
        window: 'page',
        sign: 'pencil',
        amount: 'pencil',
        stamp: 'punch',
        match: 'clasp',
        cancel: 'page',
        take: 'pocket',
        insert: 'clasp',
        feed: 'motor',
        cash: 'pocket',
        tear: 'page',
        book: 'latch',
        lodge: 'latch',
        digit: 'dial',
        mode: 'dial',
        scan: 'pin',
        leave: 'step',
        release: 'motor',
      }
      gesture(cues[key] || 'fold')
    } else if (cmd === 'waterpost') {
      if (key === 'hands' || key === 'pour') play('drop', 0, 0.19, key === 'pour' ? 1.2 : 1.5)
      else if (key === 'push') {
        gesture('latch')
        if (!still) gesture('step', 0.12)
      } else if (key === 'serve') gesture(s.waterpostShift?.kind === 'water' ? 'hand' : 'clasp')
      else
        gesture(
          pick(
            { hook: 'canvas', fare: 'pin', leave: 'step', walk: 'step', place: 'bench', wipe: 'canvas' },
            'pocket'
          )
        )
    } else if (cmd === 'inn') {
      if (key === 'listen') {
        if (s.innShift && 'side' in s.innShift && !s.innShift.side) play('commute', 0, 0.06, 0.89, 0, 0.85)
        else {
          gesture('mist', 0, 1.3, 0.72)
          gesture('pin', 0.27, 0.5, 0.66)
        }
      } else if (['bell', 'call', 'return'].includes(key)) gesture('pin', 0, 1.55, 1.31)
      else if (['alarm', 'valve', 'tap'].includes(key)) gesture('dial')
      else if (['seal', 'plug', 'probe'].includes(key)) gesture('clasp')
      else if (['door', 'hall', 'leave'].includes(key)) gesture('latch')
      else if (['tuck', 'linen', 'wool', 'curtain', 'pillow', 'inspect'].includes(key)) gesture('canvas')
      else if (['pour', 'wash', 'toilet'].includes(key)) play('drop', 0, 0.13, 1.2)
      else if (key === 'drink') gesture('hand')
      else if (key === 'sign' || key === 'renew') gesture('pencil')
      else if (key === 'lights' && s.dream?.reason === 'alarm') {
        gesture('pin')
        gesture('pin', 0.19)
      } else gesture('page')
    } else if (cmd === 'camp') {
      if (key === 'roll') {
        const bump = s.campShift && deps.Camp.track(s).bump
        if (bump) gesture('latch')
        else play('commute', 0, 0.045, 1.12, 0, 0.21)
      } else if (key === 'brake' || key === 'stay') gesture('clasp')
      else if (key === 'listen') gesture('motor')
      else if (key === 'wipe') gesture('mist')
      else if (key === 'vent' || key === 'steer' || key === 'heater') gesture('dial')
      else if (key === 'leave') gesture('latch')
      else gesture('canvas')
    } else if (cmd === 'laundry') {
      if (key === 'load') gesture('latch')
      else if (key === 'coin') gesture('pin')
      else if (key === 'spin') {
        const m = s.laundryShift?.job === 'self' ? deps.Laundry.machine(s, s.laundryShift) : null
        if (m?.stage === 'spin') {
          gesture('bench', 0, 1.2, 0.77)
          if (!still) gesture('latch', 0.167, 0.82, 0.83)
        } else gesture('motor')
      } else if (key === 'rub' || key === 'scrub') {
        if (value?.[0] === '1') play('drop', 0, 0.146, 1.17)
        else gesture(value?.[0] === '2' ? 'mist' : 'canvas')
      } else if (key === 'lint') gesture('clasp')
      else if (key === 'wash' || key === 'dry') gesture('motor', 0, 0.85, s.loc === 4 ? 1.165 : 0.86)
      else if (key === 'press') gesture('mist')
      else if (key === 'clip' || key === 'hang') gesture('clasp')
      else if (key === 'probe') gesture('dial')
      else if (key === 'stamp') gesture('punch')
      else gesture('canvas')
    } else if (cmd === 'kitchen') {
      if (['pour', 'rinse', 'scour', 'flush', 'wet'].includes(key)) play('drop', 0, 0.19, 1.18)
      else if (key === 'cut') {
        gesture('bench', 0, 1, 1.15)
        if (value === 'thin' && !still) gesture('bench', 0.11, 0.92, 1.33)
      } else if (['flame', 'watch'].includes(key)) gesture('dial')
      else if (['cover', 'pack', 'seal', 'turn'].includes(key)) gesture('latch')
      else if (['rub', 'stir'].includes(key)) gesture('canvas')
      else if (key !== 'clock') gesture('hand')
    } else if (cmd === 'travel' && s.journey && !s.journey.bus) {
      play('shut', 0, 0.19, 0.94)
      if (!still) play('commute', 0.13, 0.12, 0.96, 0, 2.5)
    } else if (cmd === 'drive' && ((old.journey && !old.journey.bus) || deps.Driving.active(old))) {
      if (key === 'blade' || key === 'cloth') gesture('canvas')
      else if (key === 'demist' || key === 'warm') gesture('motor')
      else if (key === 'brake') gesture('bench', 0, 1, 0.75)
      else if (key === 'left' || key === 'right') {
        gesture('tap')
        if (!still) gesture('tap', 0.21, 0.88, 0.8)
      } else if (key === 'gas' || key === 'coast')
        gesture(
          deps.Motorpool.paintwork(s)?.drive === 'electric' ? 'pin' : 'motor',
          0,
          key === 'gas' ? 0.42 : 0.22,
          1.1
        )
      else gesture('dial')
    } else if (cmd === 'travel' || cmd === 'drive') {
      gesture(cmd === 'travel' ? 'page' : 'latch')
    } else if (cmd === 'motors') {
      if (key === 'turn' && value === '2' && old.motorsShift) {
        const detail = deps.Motors.detail(s, old.motorsShift.id)
        gesture(detail.p.drive === 'electric' ? 'pin' : 'motor')
        if (detail.noise === 'knock') {
          gesture('latch', 0.16, 0.84, 0.64)
          gesture('latch', 0.31, 0.84, 0.64)
        } else if (detail.noise === 'fan') {
          gesture('motor', 0.12, 1.32, 0.58)
          gesture('motor', 0.41, 0.71, 0.52)
        }
      } else if (key === 'clock') {
        const before = old.motorsShift?.trial,
          now = s.motorsShift?.trial
        if (!before?.car || !now?.car) return
        if (now.car.hit || now.car.spill === 1) gesture('bench', 0, 1.3, 0.75)
        else if (now.road > before.road) gesture(now.road === 2 ? 'latch' : 'pin')
        else if (now.car.foot !== before.car.foot && now.car.foot !== 'c')
          gesture(now.car.foot === 'g' ? 'motor' : 'clasp', 0, 0.66, 0.89)
      } else if (key === 'gear') gesture('latch')
      else if (key === 'wipe') gesture('canvas')
      else if (['sign', 'photo', 'post'].includes(key)) gesture('punch')
      else if (['turn', 'light'].includes(key)) gesture('dial')
      else if (['review', 'ticket', 'sort', 'peel', 'back'].includes(key)) gesture('page')
      else if (['mark', 'listen', 'point', 'bid'].includes(key)) gesture('pencil')
      else gesture('pin')
    } else if (cmd === 'airwave') {
      gesture(
        pick({ enter: 'clasp', leave: 'fold', dial: 'dial', record: 'pin', write: 'pencil', send: 'tap' }, 'page')
      )
    } else if (cmd === 'hike') {
      if (key === 'snap') play('shutter', 0, 0.42)
      else gesture(key === 'move' ? 'step' : key === 'glass' ? 'dial' : key === 'leave' ? 'canvas' : 'clasp')
    } else if (cmd === 'salvage') {
      if (key === 'wipe') gesture('canvas')
      else if (key === 'slide') gesture('dial')
      else if (key === 'pin' || key === 'seal') gesture('punch')
      else if (key === 'money' || key === 'ticket' || key === 'bid') gesture('page')
      else if (key === 'part' || key === 'mend' || key === 'scoop') gesture('pin')
      else if (key === 'circle') gesture('pencil')
      else if (key === 'give' || key === 'unpack') gesture('clasp')
      else gesture('fold')
    } else if (cmd === 'garage' || cmd === 'resale') {
      if (key === 'contact') {
        gesture('dial')
        if (!still) gesture('tap', 0.128, 0.67, 0.88)
      } else if (['sell', 'offer', 'buy', 'finance', 'finance2', 'finance3', 'finance4'].includes(key)) {
        gesture(cmd === 'garage' ? 'motor' : 'clasp')
      } else if (['inspect', 'check'].includes(key)) {
        gesture('punch')
        if (cmd === 'garage' && !still) gesture('pin', 0.21, 0.83, 0.82)
      } else if (key === 'papers' || key === 'review' || key === 'list') gesture('page')
      else if (key === 'repay' || key === 'arrears' || key === 'repair') gesture('fold')
      else if (key === 'cancel') gesture('pencil')
      else return
    } else if (cmd === 'lottery') {
      gesture(
        pick(
          {
            choose: 'clasp',
            pay: 'pocket',
            change: 'pin',
            rub: 'pencil',
            mark: 'pencil',
            tool: 'pin',
            claim: 'punch',
          },
          'page'
        )
      )
    } else if (cmd === 'vendor') {
      if (key === 'card') gesture('punch')
      else if (key === 'choose') gesture(s.vendor?.shift ? 'pin' : 'clasp')
      else gesture(key === 'drop' ? 'pencil' : 'page')
    } else if (cmd === 'post')
      gesture(
        pick(
          {
            pick: 'page',
            queue: 'clasp',
            lift: 'fold',
            wheel: 'dial',
            stamp: 'punch',
            tear: 'fold',
            leave: 'latch',
          },
          'pencil'
        )
      )
    else if ((cmd === 'task' && !s.bench) || (cmd === 'deliver' && !s.bench)) gesture('clasp')
    else if (cmd === 'task') gesture((old.bench?.task?.stage ?? 0) % 2 ? 'pin' : 'pencil', 0, 0.86)
    else if (cmd === 'curtain' || (cmd === 'move' && key !== 'locker')) gesture('canvas')
    else {
      const tone = marks.get(cmd)
      if (!tone) return
      gesture(tone, 0, still ? 0.8 : 1, [1, 0.98, 1.031][uiSerial++ % 3])
    }
    lastTouch = now
  }
  function volumeMix(volume: number) {
    volumePref = volume
    if (!context || !master) return
    if (volume <= 0) {
      cutTail()
      hush()
    }
    const now = context.currentTime
    master.gain.cancelScheduledValues(now)
    if (!enabled || volume <= 0) master.gain.setValueAtTime(0, now)
    else master.gain.setTargetAtTime(Math.min(1, volume), now, 0.017)
  }
  return Object.freeze({ sync, pause, pack, action, volumeMix, touch, reject })
}
export type FoleyApi = ReturnType<typeof createFoley>
