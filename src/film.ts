import * as Schema from 'effect/Schema'
export type FilmPreferences = { day: number; night: number }
const intensity = Schema.is(Schema.Finite.check(Schema.isBetween({ minimum: 0, maximum: 100 })))
export type FilmProfile = ReturnType<typeof profile>

const defaults = Object.freeze({ day: 72, night: 84 })
const storageKey = 'shangnanze.film.1'
const strength = (v: unknown, fallback: number) => (intensity(v) ? Math.round(v) : fallback)
const settings = (cfg?: unknown) => {
  if (!cfg || typeof cfg !== 'object') return { ...defaults }
  return {
    day: strength('day' in cfg ? cfg.day : undefined, defaults.day),
    night: strength('night' in cfg ? cfg.night : undefined, defaults.night),
  }
}
function load() {
  try {
    return settings(JSON.parse(localStorage.getItem(storageKey) ?? 'null'))
  } catch {
    return settings()
  }
}
function save(cfg: unknown = undefined) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(settings(cfg)))
  } catch {
    return false
  }
  return true
}
function smooth(start: number, end: number, t: number) {
  const x = Math.min(1, Math.max(0, (t - start) / (end - start)))
  return x * x * (3 - 2 * x)
}
function profile(minute: number, prefs: FilmPreferences = defaults, cold = 0) {
  const m = ((minute % 1440) + 1440) % 1440
  const night = 1 - smooth(300, 420, m) + smooth(990, 1170, m)
  return weighted(night, prefs, [0, 0.16, 0.35, 0.63, 1][cold] || 0)
}
function weighted(night: number, prefs: FilmPreferences, frost: number) {
  const dark = ((1 - night) * prefs.day) / 100
  const snow = (night * prefs.night) / 100
  const amount = dark + snow
  return { night, blend: amount ? snow / amount : night, amount, frost }
}
function transition(start: FilmProfile, end: FilmProfile, prefs: FilmPreferences, fraction: number) {
  const t = smooth(0, 1, fraction)
  return weighted(start.night + (end.night - start.night) * t, prefs, start.frost + (end.frost - start.frost) * t)
}
function between(a: string, b: string, t: number) {
  return 'color-mix(in oklch, ' + a + ', ' + b + ' ' + (t * 100).toFixed(3) + '%)'
}
function timeLabel(m: number) {
  const n = Math.round(m + 1440) % 1440
  return [Math.floor(n / 60), n % 60].map((v) => String(v).padStart(2, '0')).join(':')
}
function controls(prefs: FilmPreferences) {
  return (
    [
      ['day', '白天 · 暗红'],
      ['night', '夜晚 · 雪线'],
    ] as const
  )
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
function adjust(input: HTMLInputElement, prefs: FilmPreferences) {
  const key = input.dataset.film
  if (key !== 'day' && key !== 'night') return false
  prefs[key] = strength(input.valueAsNumber, defaults[key])
  if (input.nextElementSibling) input.nextElementSibling.textContent = prefs[key] + '%'
  save(prefs)
  return true
}
export const Film = Object.freeze({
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

export type FilmApi = typeof Film
