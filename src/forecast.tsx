import { createMemo, createSignal } from 'solid-js'

const measures = [
  ['fatigue', '疲劳'],
  ['sleepy', '困意'],
  ['chill', '寒意'],
  ['wet', '衣湿'],
  ['debt', '热债'],
  ['thirst', '口渴'],
  ['intake', '饮食'],
  ['load', '受冻'],
] as const
type Metric = (typeof measures)[number][0]
type Sample = { at: string } & Record<Metric, number>
type Curve = { samples: Sample[]; until: string; alert?: string }
export type Forecast = { hours: number; outside: Curve; inside: Curve; rest: Curve; advice: string }

export function intensity(n: number) {
  return n < 5 ? '很轻' : n < 30 ? '轻微' : n < 55 ? '明显' : n < 80 ? '较重' : '很重'
}

export function ForecastView(props: { data: Forecast }) {
  const forecast = props.data
  const scenarios = [forecast.outside, forecast.inside, forecast.rest]
  const names = ['露天', '室内', '歇脚']
  const accents = ['#ff9a76', '#82daff', '#6be5c7']
  const [tab, select] = createSignal(0)
  const [at, seek] = createSignal(forecast.hours)
  const captions: Partial<Record<Metric, string>> = {
    debt: '保暖储备缺口，越高越难留住暖意。',
    thirst: '不额外补水时的口渴程度。',
    intake: '饮食对回暖的影响程度。',
    load: '全身受冻风险会随时间累积。',
  }
  const field = (): Metric => measures[tab()][0]
  const [highlight, focus] = createSignal(-1)
  const x = (n: number) => 25 + (266 * n) / forecast.hours
  const ceiling = createMemo(() =>
    Math.max(20, Math.ceil(Math.max(...scenarios.flatMap((s) => s.samples.map((v) => v[field()]))) / 20) * 20)
  )
  const y = (value: number) => 112 - (value * 100) / ceiling()
  const toggle = (i: number) => focus(highlight() === i ? -1 : i)
  const point = (i: number) => scenarios[i].samples[Math.min(at(), scenarios[i].samples.length - 1)]
  const now = () => scenarios[0].samples[0][field()]
  const paths = createMemo(() =>
    scenarios.map(({ samples }) => samples.map((v, i) => (i ? 'L' : 'M') + x(i) + ' ' + y(v[field()])).join(' '))
  )
  const stamp = () => scenarios.find((r) => r.samples[at()])?.samples[at()].at || '本次推演已停止'
  return (
    <div class="prediction compare">
      <div class="uKicker">
        <span>{forecast.hours} 小时推演</span>
        <time>{stamp()}</time>
      </div>
      <div class="uRead">
        <strong>{intensity(now())}</strong>
        <b>{measures[tab()][1]} · 此刻</b>
      </div>
      <div class="uSegments" role="group" aria-label="比较身体变化">
        {measures.map((row, i) => (
          <button type="button" aria-pressed={tab() === i ? 'true' : 'false'} onClick={() => select(i)}>
            {row[1]}
          </button>
        ))}
      </div>
      <div class="uGraph">
        <svg viewBox="0 0 300 135" aria-hidden="true">
          {[0, 0.25, 0.5, 0.75, 1].map((fraction) => (
            <g>
              <path
                d={'M25 ' + y(ceiling() * fraction) + 'H291'}
                stroke="currentColor"
                opacity=".2"
                stroke-dasharray="2 4"
              />
              <text x="17" y={y(ceiling() * fraction) + 3} font-size="10" fill="#bdd1e9" text-anchor="end">
                {fraction === 1 ? '重' : fraction === 0 ? '轻' : ''}
              </text>
            </g>
          ))}
          {[2, 1, 0].map((i) => (
            <g opacity={highlight() === -1 || highlight() === i ? 1 : 0.21}>
              <path
                d={paths()[i]}
                stroke={accents[i]}
                stroke-width="2.5"
                stroke-linecap="round"
                stroke-linejoin="round"
                fill="none"
                pathLength="1"
                class="uDraw"
              />
              {scenarios[i].samples.map((p, t) => (
                <circle
                  cx={x(t)}
                  cy={y(p[field()])}
                  r={t === at() ? 4 : 2}
                  fill={accents[i]}
                  stroke="#182538"
                  stroke-width="1.3"
                />
              ))}
            </g>
          ))}
          <path d={'M' + x(at()) + ' 6V114'} stroke="#edfbff" stroke-width=".8" stroke-opacity=".65" />
          {scenarios[2].samples.map((p, i) => (
            <text
              x={x(i)}
              y="131"
              font-size="10"
              fill="#c7d8e6"
              text-anchor={i === 0 ? 'start' : i === forecast.hours ? 'end' : 'middle'}
            >
              {i === 0 ? '现在' : p.at}
            </text>
          ))}
        </svg>
        <input
          type="range"
          min={0}
          max={forecast.hours}
          step={1}
          aria-label="情境时点"
          aria-valuetext={stamp()}
          value={at()}
          onInput={(e) => seek(e.currentTarget.valueAsNumber)}
        />
      </div>
      <div class="uDelta" aria-live="polite">
        {scenarios.map((c, i) => (
          <button
            type="button"
            onClick={() => toggle(i)}
            aria-pressed={highlight() === i ? 'true' : 'false'}
            style={{ color: accents[i] }}
          >
            <span>{names[i]}</span>
            <strong>{at() >= c.samples.length ? '—' : intensity(point(i)[field()])}</strong>
            <small>
              {at() >= c.samples.length
                ? c.until + ' 中断'
                : point(i)[field()] === now()
                  ? '持平'
                  : point(i)[field()] > now()
                    ? '加重'
                    : '减轻'}
            </small>
          </button>
        ))}
      </div>
      <p>
        {captions[field()] || ''}
        {scenarios[highlight()]?.alert || forecast.advice}
      </p>
    </div>
  )
}
