import { bodyLog } from './body-log.ts'
import { density, humidity as humidityOf } from './moisture-model.ts'
import type { WorldState } from './state'
import type { MoistureApi } from './moisture'
interface State extends WorldState {
  parking?: { zone?: number; hold?: unknown }
  workZone?: number
  transit?: boolean
}
type Dependencies = {
  Garage: { model(s: State): string }
  Moisture: Pick<MoistureApi, 'pane'>
  CabinAir: { warning(s: State): string }
}

export function createProjection(deps: Dependencies) {
  function air(temp: number, humidity: number) {
    const temperature = Number(temp.toFixed(1))
    const rh = Math.round(humidity)
    const grams = (density(temperature) * rh) / 100
    return { temperature, rh, vapor: grams.toFixed(grams < 1 ? 2 : 1) }
  }

  function cabin(s: State, weather: { temp: number; rh: number }, at: string) {
    const c = s.cabin
    if (
      !c ||
      deps.Garage.model(s) === 'none' ||
      s.parking?.hold ||
      (s.parking && s.parking.zone !== s.loc) ||
      s.inside ||
      s.bench ||
      s.shift ||
      s.workZone != null ||
      s.journey ||
      s.transit ||
      s.vendor?.shift
    )
      return null
    return {
      at,
      outside: air(weather.temp, weather.rh),
      inside: air(c.temp, humidityOf(c)),
      window: deps.Moisture.pane(c),
      vent: c.vent,
      notice: deps.CabinAir.warning(s),
    }
  }

  function view(report: ReturnType<typeof cabin>) {
    if (!report) return ''
    const { at, outside, inside, window, vent, notice } = report
    const row = (name: string, sample: ReturnType<typeof air>) =>
      '<tr><th scope="row">' +
      name +
      '</th><td>' +
      sample.temperature.toFixed(1) +
      '°</td><td>' +
      sample.rh +
      '%</td><td>' +
      sample.vapor +
      '</td></tr>'
    return (
      '<section class="air-report" aria-label="车内外温湿度对照"><div class="uKicker"><span>沧讯 · 车内外温湿度</span><time>' +
      at +
      '</time></div><table><thead><tr><th scope="col">此刻</th><th scope="col">气温</th><th scope="col">湿度</th><th scope="col">水汽</th></tr></thead><tbody>' +
      row('车内', inside) +
      row('街区', outside) +
      '</tbody></table><p>' +
      window +
      '，风口' +
      (vent ? '开着' : '关着') +
      '。</p>' +
      (notice ? '<p class="air-notice">' + notice + '</p>' : '') +
      '<small>水汽含量（克/立方米）按后视镜温湿表与街区实况估算。</small></section>'
    )
  }

  return { bodyLog, cabin, view }
}
export type ProjectionApi = ReturnType<typeof createProjection>
