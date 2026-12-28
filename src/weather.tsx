import { createMemo, createSignal } from 'solid-js'

export type Reading = {
  at: number
  temp: number
  feel: number
  wind: number
  dir: string
  gust: number
  rh: number
  pressure: number
  uv: number
  dew: number
  precip: number
  visibility: number
  sky: string
  trend: number
  shelter: string
  stamp: string
  regime?: string
  degrees?: number
  stationPressure?: number
  cloud?: number
}

type WeatherModel = { current: Reading; points: Reading[]; tier: number; zone: string }
type Channel = 'temp' | 'feel' | 'wind' | 'gust' | 'rh' | 'precip' | 'pressure' | 'uv' | 'visibility' | 'dew'
type Mode = {
  source: Channel
  label: string
  unit: string
  decimals: number
  comparison?: 'feel' | 'gust'
}

const modes: Mode[] = [
  { source: 'temp', label: '气温', unit: '°C', decimals: 1, comparison: 'feel' },
  { source: 'wind', label: '风速', unit: 'm/s', decimals: 1, comparison: 'gust' },
  { source: 'rh', label: '湿度', unit: '%', decimals: 0 },
  { source: 'precip', label: '降水', unit: 'mm/h', decimals: 1 },
  { source: 'pressure', label: '气压', unit: 'hPa', decimals: 1 },
  { source: 'uv', label: '紫外线', unit: '', decimals: 1 },
  { source: 'visibility', label: '能见度', unit: 'km', decimals: 1 },
  { source: 'dew', label: '露点', unit: '°C', decimals: 1 },
]
const number = (n: number, decimals = 1) => n.toFixed(decimals).replace(/\.0$/, '').replace(/^-0$/, '0')
const value = (n: number, mode: Mode) => number(n, mode.decimals) + (mode.unit ? ' ' + mode.unit : '')
const change = (n: number) => (n > 0 ? '+' : '') + number(n)
const clock = (r: Reading) => r.stamp.slice(-5)
const tick = (n: number) => Array.from({ length: n }, (_, i) => i)
const angles: Record<string, number> = {
  北: 0,
  东北: 45,
  东: 90,
  东南: 135,
  南: 180,
  西南: 225,
  西: 270,
  西北: 315,
}
const bearing = (s: string) => angles[s.replace(/风$/, '')] ?? 0

function outlook(r: Reading) {
  if (r.temp <= -35) return ['极寒', '暂停露天作业。']
  if (r.sky.includes('冻雨')) return ['冻雨', '挡风玻璃挂冰，动身前给绕路和除冰留些时间。']
  if (r.feel <= -20) return ['严寒', '风刮得手指发僵。露天活中间找地方暖暖手，过夜前看看取暖包。']
  if (r.gust >= 13) return ['阵风', '空旷处风急，开尾门前先收好手里的单子。']
  if (r.sky.includes('雪')) return ['降雪', '雪往车里飘。晾帘子要久一些，装卸时留意地上的湿印。']
  if (r.feel <= -10) return ['风寒', '到了背风处才好伸手。手机放进内袋，夜里记得把床铺开。']
  if (r.temp <= 0) return ['低温', '车窗边冷，手机在外面放久了，可用的电会变少。']
  return ['街面', '风没那么硬了。要出远门，先看看返程时的天色。']
}

function Windrose(props: { reading: Reading }) {
  const angle = () => props.reading.degrees ?? bearing(props.reading.dir)
  return (
    <div class="wx-vane">
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle cx="60" cy="60" r="46" fill="#091f30" stroke="#48677a" stroke-width=".7" />
        <circle cx="60" cy="60" r="33" fill="none" stroke="#4e7081" stroke-dasharray="1 5" />
        {tick(48).map((i) => (
          <path
            d={i % 6 ? 'M60 17v3' : 'M60 15v7'}
            stroke={i % 6 ? '#527687' : '#9edaca'}
            stroke-width={i % 6 ? '1' : '1.8'}
            transform={'rotate(' + i * 7.5 + ' 60 60)'}
          />
        ))}
        <g class="wx-cardinal" text-anchor="middle" fill="#b5cfe4">
          <text x="60" y="10">
            北
          </text>
          <text x="113" y="64">
            东
          </text>
          <text x="60" y="118">
            南
          </text>
          <text x="7" y="64">
            西
          </text>
        </g>
        <g class="wx-swivel" style={{ transform: 'rotate(' + angle() + 'deg)' }}>
          <path d="M39 19Q60 9 81 19L72 34Q60 28 48 34Z" fill="#ffc16b" opacity=".18" />
          <path d="M50 18L60 36L70 18L60 22Z" fill="#ffc16b" />
        </g>
        <text class="wx-speed" x="60" y="63" text-anchor="middle" fill="#fff6dc">
          {number(props.reading.wind)}
        </text>
        <text x="60" y="76" font-size="10" text-anchor="middle" fill="#98d8cd">
          m/s
        </text>
      </svg>
      <span>{props.reading.dir}</span>
    </div>
  )
}

function Horizon(props: { reading: Reading }) {
  const wet = () => /[雨雪]/.test(props.reading.sky)
  const night = () => clock(props.reading) < '06:00' || clock(props.reading) >= '18:00'
  return (
    <svg class="wx-harbor" viewBox="0 0 108 88" aria-hidden="true">
      <circle cx="66" cy="38" r="31" fill="#2f6072" opacity=".55" />
      <circle cx="66" cy="38" r="29" stroke="#628695" fill="none" stroke-dasharray="1 4" />
      <circle cx="66" cy="38" r="20" fill={night() ? '#cee3da' : wet() ? '#abc9db' : '#ffc575'} />
      {night() && <circle cx="74" cy="33" r="16" fill="#285068" />}
      <g class="wx-air" fill="none" stroke="#9ce0d6" stroke-width="1.4" stroke-linecap="round">
        <path d="M12 28h29a5 5 0 1 0-5-5M2 34h32M19 40h34a5 5 0 1 1-5 5" />
      </g>
      <path d="M9 70h15V55h7v-7h12v10h6v-5h8v9h31V51h7v17h9v9H9Z" fill="#1e425b" />
      <path d="M0 77h12V62h6v9h12V60h8v7h14v11h22l3-36h10l3 36h18v8H0Z" fill="#081d30" />
      <path d="M75 42h14L82 35ZM74 52h16v3H74Z" fill="#f69859" />
      <path d="M79 44h6v6h-6ZM32 62h2v3h-2Zm4 0h1v3h-1ZM24 59h2v4h-2Zm4 0h1v4h-1Z" fill="#ffcf7d" />
      <path d="M79 44L21 36v14h58Z" fill="#ffcb72" opacity=".14" />
      <path d="M12 80h14m8 2h22m17-2h18m-12 3h5" stroke="#78b8bd" />
      {wet() && (
        <g class="wx-flurry" fill="#e0f7ff">
          {tick(16).map((i) => (
            <rect x={8 + ((i * 31) % 94)} y={2 + ((i * 17) % 59)} width="1.7" height="2" />
          ))}
        </g>
      )}
    </svg>
  )
}

function plot(samples: Reading[], mode: Mode) {
  const first = samples.map((r) => r[mode.source])
  const compare = mode.comparison
  const second = compare ? samples.map((r) => r[compare]) : []
  const readings = first.concat(second)
  const unit = mode.source === 'pressure' || mode.source === 'rh' ? 1 : 0.5
  const low = Math.floor(Math.min(...readings) / unit) * unit
  const high = Math.ceil(Math.max(...readings) / unit) * unit
  const min = mode.source === 'precip' || mode.source === 'uv' ? 0 : low
  const max = Math.max(high, min + unit)
  const y = (v: number) => Math.round(1000 - (860 * (v - min)) / (max - min)) / 10
  const start = samples[0].at
  const elapsed = samples[samples.length - 1].at - start || 1
  const x = (i: number) => Math.round((3000 * (samples[i].at - start)) / elapsed) / 10
  const points = (values: number[]) => values.map((v, i) => x(i) + ',' + y(v)).join(' ')
  return { max, min, x, y, main: points(first), other: points(second) }
}

export function Weather(props: { model: WeatherModel }) {
  const [cursor, select] = createSignal(0)
  const [field, switchTo] = createSignal(0)
  const paid = () => props.model.tier >= 1
  const plus = () => props.model.tier >= 2
  const archive = () => props.model.tier === 2
  const last = () => (paid() ? props.model.points.length : 0)
  const at = () => Math.min(cursor(), last())
  const point = (i: number) => (i > 0 ? props.model.points[i - 1] : props.model.current)
  const extreme = (peak: boolean) => {
    let result = 0
    for (let i = 1; i <= last(); i++) {
      if (peak ? point(i).gust > point(result).gust : point(i).temp < point(result).temp) result = i
    }
    return result
  }
  const current = () => point(at())
  const risk = () => outlook(current())
  const channel = () => modes[field() < (plus() ? 8 : 4) ? field() : 0]
  const graph = createMemo(() =>
    plot(paid() ? [props.model.current, ...props.model.points] : [props.model.current], channel())
  )
  const ticks = () =>
    tick(Math.min(4, last() + 1)).map((i) => Math.round((i * last()) / Math.min(3, last() || 1)))
  const go = (i: number) => select(Math.max(0, Math.min(i, last())))
  function tune(stamp: number) {
    let best = 0
    for (let i = 1; i <= last(); i++) {
      if (Math.abs(stamp - point(i).at) < Math.abs(stamp - point(best).at)) best = i
    }
    go(best)
  }
  function nudge(event: KeyboardEvent) {
    const step: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: 1,
      ArrowDown: -1,
      PageUp: 4,
      PageDown: -4,
    }
    if (!step[event.key]) return
    event.preventDefault()
    go(at() + step[event.key])
  }
  const stamp = (index: number) => (archive() ? point(0).at - point(index).at : point(index).at)
  return (
    <section class="wx" aria-label={props.model.zone + '气象站'}>
      <div class="wx-head">
        <span class="wx-name">
          <i />
          {props.model.zone}
        </span>
        <span class="wx-when">
          {at() ? (archive() ? '回看' : '预报') : '实况'}　{current().stamp}
        </span>
      </div>
      <div class="wx-summary">
        <div class="wx-reading">
          <div class="wx-temp">
            {number(current().temp)}
            <small>°C</small>
          </div>
          <div class="wx-sky">
            <b>{current().sky}</b>
            {paid() && <span>体感 {number(current().feel)}°</span>}
          </div>
        </div>
        {paid() ? <Windrose reading={current()} /> : <Horizon reading={current()} />}
      </div>
      <div class="wx-advice">
        <b>{risk()[0]}</b>
        <span>{risk()[1]}</span>
      </div>
      {paid() && (
        <>
          <div class="wx-loc">
            {current().regime && <b>{current().regime}</b>}
            {current().shelter}
          </div>
          {last() > 0 && (
            <div class="wx-plot">
              <div class="wx-switch" role="group" aria-label="选择气象指标">
                {modes.slice(0, plus() ? 8 : 4).map((m, i) => (
                  <button
                    type="button"
                    aria-pressed={m === channel() ? 'true' : 'false'}
                    onClick={() => switchTo(i)}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              <div class="wx-quick">
                <button
                  type="button"
                  onClick={() => {
                    switchTo(0)
                    go(extreme(false))
                  }}
                >
                  最低 {number(point(extreme(false)).temp)}°
                </button>
                <button
                  type="button"
                  onClick={() => {
                    switchTo(1)
                    go(extreme(true))
                  }}
                >
                  阵风峰值 {number(point(extreme(true)).gust)} m/s
                </button>
              </div>
              <div class={channel().source === 'temp' ? 'wx-channel wx-effect' : 'wx-channel'} aria-live="polite">
                <span>
                  <i />
                  {channel().label} <b>{value(current()[channel().source], channel())}</b>
                </span>
                {channel().source === 'temp' && (
                  <span class="wx-drop">
                    风寒差<b>{change(Number((current().feel - current().temp).toFixed(1)))} °C</b>
                  </span>
                )}
                {channel().comparison && (
                  <span class="wx-other">
                    <i />
                    {channel().comparison === 'feel' ? '体感' : '阵风'}{' '}
                    <b>{value(current()[channel().comparison!], channel())}</b>
                  </span>
                )}
              </div>
              <div class="wx-graph">
                <div class="wx-axis">
                  <span>{number(graph().max)}</span>
                  <span>{number(graph().min)}</span>
                </div>
                <div class="wx-track">
                  <svg viewBox="0 0 300 112" preserveAspectRatio="none" aria-hidden="true">
                    {tick(7).map((i) => (
                      <line x1={50 * i} y1="6" x2={50 * i} y2="106" stroke="#26475b" stroke-dasharray="1 4" />
                    ))}
                    {tick(3).map((i) => (
                      <line x1="0" x2="300" y1={14 + 43 * i} y2={14 + 43 * i} stroke="#34566b" />
                    ))}
                    {graph().min < 0 && graph().max > 0 && (
                      <line
                        x1="0"
                        x2="300"
                        y1={graph().y(0)}
                        y2={graph().y(0)}
                        stroke="#8498a9"
                        stroke-dasharray="5 4"
                      />
                    )}
                    {props.model.tier === 3 && (
                      <defs>
                        <linearGradient id="skyfill" x1="0" x2="0" y1="0" y2="1">
                          <stop stop-color="#6fe2ff" stop-opacity=".48" />
                          <stop offset="1" stop-color="#6585ff" stop-opacity="0" />
                        </linearGradient>
                      </defs>
                    )}
                    <polygon
                      points={'0,105 ' + graph().main + ' 300,105'}
                      fill={props.model.tier === 3 ? 'url(#skyfill)' : '#61e3cb'}
                      opacity={props.model.tier === 3 ? 1 : 0.08}
                    />
                    {channel().comparison && <polyline class="wx-line wx-dashed" points={graph().other} />}
                    <polyline class="wx-line wx-solid" points={graph().main} />
                    <line
                      x1={graph().x(at())}
                      x2={graph().x(at())}
                      y1="1"
                      y2="111"
                      stroke="#e5ffff"
                      opacity=".7"
                    />
                  </svg>
                  <i
                    class="wx-probe"
                    style={{
                      left: graph().x(at()) / 3 + '%',
                      top: graph().y(current()[channel().source]) / 1.12 + '%',
                    }}
                  />
                  <input
                    aria-label={archive() ? '回看时点' : '预报时点'}
                    type="range"
                    min={stamp(0)}
                    max={stamp(last())}
                    step="1"
                    value={stamp(at())}
                    aria-valuetext={
                      current().stamp +
                      ' ' +
                      channel().label +
                      value(current()[channel().source], channel()) +
                      (channel().source === 'temp' ? ' 体感 ' + current().feel + ' °C' : '')
                    }
                    onKeyDown={nudge}
                    onInput={(e) =>
                      tune(
                        archive() ? point(0).at - e.currentTarget.valueAsNumber : e.currentTarget.valueAsNumber
                      )
                    }
                  />
                </div>
              </div>
              <div class="wx-stops">
                {ticks().map((i) => (
                  <button type="button" aria-pressed={i === at() ? 'true' : 'false'} onClick={() => go(i)}>
                    {i ? clock(point(i)) : '此刻'}
                    {i > 0 && <small>{point(i).stamp.slice(0, 5)}</small>}
                  </button>
                ))}
              </div>
              <div class="wx-cursor">
                <button type="button" aria-label="前一时点" disabled={at() === 0} onClick={() => go(at() - 1)}>
                  ‹
                </button>
                <button type="button" class="wx-reset" onClick={() => go(0)}>
                  {current().stamp}
                  <small>{at() ? '回到实况' : archive() ? '六小时回看' : '预报'}</small>
                </button>
                <button
                  type="button"
                  aria-label="后一时点"
                  disabled={at() === last()}
                  onClick={() => go(at() + 1)}
                >
                  ›
                </button>
              </div>
            </div>
          )}
          <div class="wx-stats">
            <div>
              <span>阵风</span>
              <b>{number(current().gust)} m/s</b>
            </div>
            <div>
              <span>相对湿度</span>
              <b>{number(current().rh, 0)}%</b>
            </div>
            <div>
              <span>降水</span>
              <b>{number(current().precip)} mm/h</b>
            </div>
            {plus() && (
              <>
                <div>
                  <span>紫外线指数</span>
                  <b>{number(current().uv)}</b>
                </div>
                <div>
                  <span>能见度</span>
                  <b>{number(current().visibility)} km</b>
                </div>
                <div>
                  <span>露点</span>
                  <b>{number(current().dew)}°C</b>
                </div>
              </>
            )}
          </div>
          {plus() && (
            <div class="wx-pressure">
              <span>
                海平面气压 <b>{number(current().pressure)} hPa</b>
              </span>
              <span>
                近 3 小时 <b>{change(current().trend)} hPa</b>
              </span>
              {current().stationPressure !== undefined && (
                <span>
                  本站气压 <b>{number(current().stationPressure!)} hPa</b>
                </span>
              )}
              {current().cloud !== undefined && (
                <span>
                  云量 <b>{number(current().cloud!, 0)}%</b>
                </span>
              )}
            </div>
          )}
        </>
      )}
    </section>
  )
}
