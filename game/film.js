;(() => {
  'use strict'
  const defaults = Object.freeze({ day: 72, night: 84 })
  const storageKey = 'shangnanze.film.1'
  const strength = (v, fallback) => (Number.isFinite(v) && v >= 0 && v <= 100 ? Math.round(v) : fallback)
  const settings = (cfg) => ({
    day: strength(cfg?.day, defaults.day),
    night: strength(cfg?.night, defaults.night),
  })
  function load() {
    try {
      return settings(JSON.parse(localStorage.getItem(storageKey)))
    } catch {
      return settings()
    }
  }
  function save(cfg) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(settings(cfg)))
    } catch {
      return false
    }
    return true
  }
  function smooth(start, end, t) {
    const x = Math.min(1, Math.max(0, (t - start) / (end - start)))
    return x * x * (3 - 2 * x)
  }
  function profile(minute, prefs = defaults, cold = 0) {
    const m = ((minute % 1440) + 1440) % 1440
    const night = 1 - smooth(300, 420, m) + smooth(990, 1170, m)
    return weighted(night, prefs, [0, 0.16, 0.35, 0.63, 1][cold] || 0)
  }
  function weighted(night, prefs, frost) {
    const dark = ((1 - night) * prefs.day) / 100
    const snow = (night * prefs.night) / 100
    const amount = dark + snow
    return { night, blend: amount ? snow / amount : night, amount, frost }
  }
  function transition(start, end, prefs, fraction) {
    const t = smooth(0, 1, fraction)
    return weighted(
      start.night + (end.night - start.night) * t,
      prefs,
      start.frost + (end.frost - start.frost) * t
    )
  }
  function between(a, b, t) {
    return 'color-mix(in oklch, ' + a + ', ' + b + ' ' + (t * 100).toFixed(3) + '%)'
  }
  function timeLabel(m) {
    const n = Math.round(m + 1440) % 1440
    return [Math.floor(n / 60), n % 60].map((v) => String(v).padStart(2, '0')).join(':')
  }
  function controls(prefs) {
    return [
      ['day', '白天 · 暗红'],
      ['night', '夜晚 · 雪线'],
    ]
      .map(
        ([key, title]) =>
          '<label class="film-fader"><span>' +
          title +
          '</span><input type="range" min="0" max="100" step="1" aria-label="' +
          title +
          '强度" data-film="' +
          key +
          '" value="' +
          prefs[key] +
          '"><output>' +
          prefs[key] +
          '%</output></label>'
      )
      .join('')
  }
  function adjust(input, prefs) {
    const key = input.dataset.film
    if (key !== 'day' && key !== 'night') return false
    prefs[key] = strength(input.valueAsNumber, defaults[key])
    input.nextElementSibling.textContent = prefs[key] + '%'
    save(prefs)
    return true
  }
  globalThis.Film = Object.freeze({
    defaults,
    load,
    save,
    settings,
    profile,
    transition,
    between,
    timeLabel,
    controls,
    adjust,
  })
})()
