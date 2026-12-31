export function acoustics(button: HTMLElement) {
  let context: AudioContext,
    master: GainNode,
    buffer: AudioBuffer,
    wind: ReturnType<typeof texture>,
    blower: ReturnType<typeof texture>,
    crack: ReturnType<typeof texture>
  let on = false,
    source = '',
    ambient = '',
    lastHandle = -2
  function texture(hz: number, q: number, gain: number, pan = 0, loop = false) {
    const signal = context.createBufferSource()
    signal.buffer = buffer
    signal.loop = loop
    const filter = context.createBiquadFilter(),
      level = context.createGain(),
      ear = context.createStereoPanner()
    filter.type = 'bandpass'
    filter.frequency.value = hz
    filter.Q.value = q
    level.gain.value = gain
    ear.pan.value = pan
    signal.connect(filter).connect(level).connect(ear).connect(master)
    return { signal, hz: filter.frequency, pan: ear.pan, level: level.gain }
  }
  function init() {
    context = new AudioContext()
    master = context.createGain()
    master.gain.value = 0.45
    master.connect(context.destination)
    buffer = context.createBuffer(1, context.sampleRate * 6, context.sampleRate)
    const samples = buffer.getChannelData(0)
    for (let j = 0; j < samples.length; j++) samples[j] = Math.random() * 2 - 1
    wind = texture(248, 1.1, 0, 0, true)
    blower = texture(189, 2.6, 0, 0, true)
    crack = texture(1183, 3.2, 0, 0, true)
    wind.signal.start()
    blower.signal.start(0, 2.4)
    crack.signal.start(0, 4.3)
  }
  function paint() {
    button.setAttribute('aria-pressed', String(on))
    button.title = on ? '静音' : '开启环境声'
    button.setAttribute('aria-label', button.title)
  }
  async function toggle() {
    if (!on) {
      if (!context) init()
      try {
        await context.resume()
      } catch {
        return
      }
      source = ambient = ''
      on = true
      paint()
      play('click')
    } else {
      on = false
      paint()
      await context.suspend()
    }
  }
  button.addEventListener('click', () => void toggle())
  document.addEventListener('visibilitychange', () => {
    if (on && context) (document.hidden ? context.suspend() : context.resume()).catch(() => {})
  })
  function play(action: string, pan = 0) {
    if (!on || document.hidden) return
    const time = context.currentTime
    function sound(delay: number, seconds: number, hz: number, q: number, gain: number, tail = hz, rise = 0.004) {
      const node = texture(hz, q, 0.0001, pan)
      const start = time + delay
      node.level.setValueAtTime(0.0001, start)
      node.level.linearRampToValueAtTime(gain, start + rise)
      node.level.exponentialRampToValueAtTime(0.0001, start + seconds)
      node.hz.setValueAtTime(hz, start)
      node.hz.exponentialRampToValueAtTime(tail, start + seconds)
      node.signal.start(start, Math.random() * 3)
      node.signal.stop(start + seconds + 0.01)
    }
    if (action === 'door' || action === 'gate') {
      sound(0, 0.22, 197, 2, 0.71, 116)
      sound(0.033, 0.14, 746, 3, 0.28, 420)
      sound(0.061, 0.11, 2100, 2, 0.13)
      if (action === 'gate') sound(0.077, 0.65, 530, 2, 0.125, 216, 0.145)
    } else if (action === 'fabric' || action === 'fold') {
      for (const t of action === 'fold' ? [0, 0.29, 0.62] : [0]) {
        sound(t, 0.31, 1450, 0.9, 0.145, 410, 0.061)
        sound(t + 0.17, 0.21, 137, 1.1, 0.33, 106)
      }
    } else if (action === 'tug') {
      if (time - lastHandle < 0.1) return
      lastHandle = time
      sound(0, 0.16, 2400, 3, 0.168, 530)
      sound(0.14, 0.32, 610, 12, 0.34, 103)
      sound(0.339, 0.12, 170, 2, 0.26, 97)
    } else if (action === 'pour') {
      sound(0.03, 0.17, 2101, 19, 0.29, 1178)
      sound(0.567, 0.79, 1114, 0.94, 0.14, 860, 0.375)
      for (let j = 0; j < 16; j++) sound(0.604 + j * 0.031, 0.077, 800 + Math.random() * 650, 9, 0.16, 1400)
      sound(1.45, 0.09, 432, 1, 0.29, 191)
    } else if (action === 'sip') {
      sound(0, 0.35, 820, 0.6, 0.095, 450, 0.145)
      sound(0.225, 0.09, 741, 3, 0.14, 270)
    } else if (action === 'tape') {
      sound(0, 0.24, 1982, 1.3, 0.24, 3159, 0.09)
      for (let i = 0; i < 7; i++) sound(0.02 * i, 0.036, 2233, 1.11, 0.17)
    } else if (action === 'load' || action === 'unload') {
      sound(0, 0.91, 175, 1.8, 0.45, 118, 0.4)
      for (let i = 0; i < 6; i++) sound(0.096 * i, 0.072, 440 + 120 * Math.random(), 1.7, 0.14)
    } else if (action === 'click') {
      sound(0, 0.05, 3146, 1.3, 0.2, 1275)
      sound(0.031, 0.078, 560, 2.1, 0.35, 310)
    } else if (action === 'place') {
      sound(0, 0.115, 175, 1, 0.49, 107)
      sound(0.028, 0.105, 498, 1.7, 0.36, 281)
    }
  }
  function mix(
    scene: { open: boolean; energy: { working?: boolean } },
    doors: readonly number[],
    exterior: boolean,
    pan: number
  ) {
    if (!on || document.hidden) return
    const call = (param: AudioParam, n: number, t = 0.13) => param.setTargetAtTime(n, context.currentTime, t)
    const open = exterior ? 1 : Math.min(1, (doors[0] + doors[1]) * 0.72 + doors[2] * 0.17)
    const amount = scene.open ? 0.14 : 1
    const key = [Math.round(open * 30), amount, Math.round(pan * 20)].join('/')
    if (key !== ambient) {
      call(wind.hz, 145 + open * 287)
      call(wind.level, (0.043 + open * 0.115) * amount)
      call(wind.pan, exterior ? 0 : pan * 0.54)
      call(crack.level, (0.005 + 0.054 * open) * amount)
      call(crack.pan, pan * 0.8)
      ambient = key
    }
    const level = scene.energy.working
    const next = [level, amount].join('/')
    if (next !== source) {
      call(blower.level, level ? 0.105 * amount : 0, 0.34)
      call(blower.hz, level ? 242 : 116, 0.28)
      source = next
    }
  }
  paint()
  return { play, mix }
}
