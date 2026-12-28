import { createSignal } from 'solid-js'

import { ForecastView, type Forecast } from './forecast'

const pairs = [
  ['wet', '衣湿', '湿衣在风里更难保暖。'],
  ['thirst', '口渴', '追踪饮水前后的口渴程度。'],
  ['intake', '饮食', '能量、糖原、酒精和维生素储备都会影响回暖。'],
  ['load', '受冻', '全身受冻风险反映近期的寒冷暴露。'],
] as const
type HeatKey = (typeof pairs)[number][0]
type HeatPoint = {
  t: number
  at: string
  zone: string
  place: string
  temp: number
  feel: number
  debt: number
} & Record<HeatKey, number>
type HeatLog = { rows: HeatPoint[]; last: string | null }
function Warmth(props: { source: HeatLog; ultra: boolean }) {
  const rows = props.source.rows,
    last = rows.length - 1
  const [cursor, seek] = createSignal(last)
  const ranked = pairs.map(([k]) => rows[last][k])
  const [metric, pick] = createSignal(ranked.indexOf(Math.max(...ranked)))
  const point = () => rows[cursor()]
  const field = () => pairs[metric()][0]
  const stamp = () => point().at + (cursor() === last ? ' · 此刻' : '')
  const gap = () => Number((point().feel - point().temp).toFixed(1))
  const change = () => (cursor() ? point().debt - rows[cursor() - 1].debt : null)
  const delta = () => {
    const diff = change()
    if (diff === null) return ''
    return diff === 0 ? '持平' : (diff > 0 ? '+' : '') + diff
  }
  const x = (i: number) => (last ? 11 + (258 * (rows[i].t - rows[0].t)) / (rows[last].t - rows[0].t) : 140)
  const max = () => Math.max(20, Math.ceil(Math.max(...rows.map((r) => Math.max(r.debt, r[field()]))) / 20) * 20)
  const y = (v: number) => 98 - (82 * v) / max()
  const line = (k: HeatKey | 'debt') =>
    rows.map((r, i) => (i && r.t - rows[i - 1].t <= 3600 ? 'L' : 'M') + x(i) + ' ' + y(r[k])).join(' ')
  const text = () => stamp() + '　热债 ' + point().debt + '　' + pairs[metric()][1] + ' ' + point()[field()]
  function nearest(t: number) {
    let i = 0
    for (let j = 1; j <= last; j++) if (Math.abs(rows[j].t - t) < Math.abs(rows[i].t - t)) i = j
    seek(i)
  }
  function move(e: KeyboardEvent) {
    const indexes: Record<string, number> = {
      Home: 0,
      End: last,
      ArrowRight: cursor() + 1,
      ArrowUp: cursor() + 1,
      ArrowLeft: cursor() - 1,
      ArrowDown: cursor() - 1,
      PageUp: last,
      PageDown: 0,
    }
    if (!Object.hasOwn(indexes, e.key)) return
    e.preventDefault()
    seek(Math.max(0, Math.min(last, indexes[e.key])))
  }
  return (
    <details class="ht" open={!props.ultra}>
      <summary>
        <span class="ht-mark" aria-hidden="true">
          <svg viewBox="0 0 60 60">
            <circle cx="30" cy="30" r="24" fill="none" stroke="#ffffff1f" stroke-width="6" />
            <circle
              class="ht-arc"
              cx="30"
              cy="30"
              r="24"
              fill="none"
              stroke="currentColor"
              stroke-width="6"
              stroke-linecap="round"
              pathLength="100"
              transform="rotate(-90 30 30)"
              stroke-dasharray="100"
              stroke-dashoffset={100 - point().debt}
            />
            <path
              d="M30 14C34 23 43 26 41 35C40 41 35 45 30 45C24 45 18 41 18 34C18 31 19 27 23 24L25 29Q30 23 30 14Z"
              fill="currentColor"
            />
            <path d="M31 29Q34 32 35 37A5 5 0 0 1 25 37Q25 35 31 29Z" fill="#382a37" />
          </svg>
        </span>
        <span class="ht-name">
          <b>
            热债 <strong>{point().debt}</strong>
            <small> / 100</small>
          </b>
          <small>{stamp()}</small>
        </span>
        <span class="ht-delta" title="较上次记录">
          {delta()}
        </span>
        <span class="ht-caret" aria-hidden="true">
          ›
        </span>
      </summary>
      <div class="ht-open">
        <p>热债越高，身上的暖意越难留住。</p>
        <div class="ht-location">
          <b>
            {point().zone} · {point().place}
          </b>
          <small>室外</small>
        </div>
        <div class="ht-shift">
          <span>
            气温<b>{point().temp}°</b>
          </span>
          <span>
            风寒
            <b>
              {gap() > 0 ? '+' : ''}
              {gap()}°
            </b>
          </span>
          <span>
            体感<b>{point().feel}°</b>
          </span>
        </div>
        <div class="ht-metrics" role="group" aria-label="与热债对照">
          {pairs.map(([k, name], i) => (
            <button type="button" aria-pressed={i === metric() ? 'true' : 'false'} onClick={() => pick(i)}>
              <span>{name}</span>
              <b>{point()[k]}</b>
            </button>
          ))}
        </div>
        {last > 0 ? (
          <div class="ht-run">
            <div class="ht-legend">
              <span>热债</span>
              <span>{pairs[metric()][1]}</span>
              <small>0–{max()}</small>
              <time>{point().at.slice(-5)}</time>
            </div>
            <div class="ht-graph">
              <svg viewBox="0 0 280 112" preserveAspectRatio="none" aria-hidden="true">
                {[0, 25, 50, 75, 100].map((v) => (
                  <path
                    d={'M10 ' + y((v * max()) / 100) + 'H270'}
                    stroke="currentColor"
                    opacity=".23"
                    stroke-dasharray="2 3"
                  />
                ))}
                <path d={'M' + x(cursor()) + ' 6V105'} stroke="white" stroke-opacity=".5" />
                <path d={line('debt')} fill="none" stroke="#ffbc86" stroke-width="2.8" stroke-linejoin="round" />
                <path d={line(field())} fill="none" stroke="#89e0f1" stroke-width="2" stroke-dasharray="4 3" />
                {rows.map((p, i) => (
                  <g>
                    <circle cx={x(i)} cy={y(p.debt)} r={cursor() === i ? 5 : 3} fill="#ffbc86" stroke="#251e2d" />
                    <circle
                      cx={x(i)}
                      cy={y(p[field()])}
                      r={cursor() === i ? 3.4 : 2}
                      stroke="#1e2d3c"
                      fill="#89e0f1"
                    />
                  </g>
                ))}
              </svg>
              <input
                type="range"
                aria-label="回看热债"
                min={rows[0].t}
                max={rows[last].t}
                step="1"
                value={point().t}
                aria-valuetext={text()}
                onInput={(e) => nearest(e.currentTarget.valueAsNumber)}
                onKeyDown={move}
              />
            </div>
            <div class="ht-labels">
              <button type="button" onClick={() => seek(0)}>
                {rows[0].at.slice(-5)}
              </button>
              <small>末次整点 {props.source.last?.slice(-5)}</small>
              <button type="button" onClick={() => seek(last)}>
                此刻
              </button>
            </div>
          </div>
        ) : (
          <div class="ht-wait">记录满两个时点后显示变化。</div>
        )}
        <p>{pairs[metric()][2]}</p>
        <button type="button" class="ht-food" data-go="nav:diet:body">
          饮食与饮水记录 <span aria-hidden="true">›</span>
        </button>
      </div>
    </details>
  )
}

type Measure = {
  name: string
  level: number
  reading: string
  detail: string
  value?: string
  history?: number[]
}
export type VitalsModel = {
  heat?: HeatLog | null
  forecast?: Forecast
  rows: Measure[]
  conditions: Measure[]
  tier: number
  stamp: string
  tip: string
  photo: string
}
function Gauge(props: { data: Measure; graded?: boolean }) {
  const r = props.data
  const [expanded, setExpanded] = createSignal(false)
  const history = r.history
  return (
    <div class={'gauge g' + r.level}>
      <button
        type="button"
        aria-expanded={expanded() ? 'true' : 'false'}
        onClick={() => setExpanded(!expanded())}
      >
        <span>{r.name}</span>
        {props.graded && (
          <span class="bands" aria-label={'关注程度 ' + (r.level + 1) + ' / 5'}>
            {Array.from({ length: 5 }, (_, i) => (
              <i class={i <= r.level ? 'on' : ''} />
            ))}
          </span>
        )}
        <strong>{r.value || r.reading}</strong>
        <i class="toggle" aria-hidden="true">
          ›
        </i>
      </button>
      {expanded() && (
        <div class="fieldNote">
          {history && history.length > 1 && (
            <div class="trace">
              <span>过去 {history.length - 1} 小时</span>
              <div>
                {history.map((level, i) => (
                  <i
                    class={'g' + level}
                    style={{ height: 4 + level * 4 + 'px' }}
                    title={i === history.length - 1 ? '刚才' : history.length - i - 1 + ' 小时前'}
                  />
                ))}
              </div>
              <span>最近</span>
            </div>
          )}
          <p>
            {r.value && <b>{r.reading}　</b>}
            {r.detail}
          </p>
        </div>
      )}
    </div>
  )
}
export function Vitals(props: { model: VitalsModel }) {
  const m = props.model
  const [attention, setAttention] = createSignal(false)
  const elevated = m.rows.filter((r) => r.level > 1)
  return (
    <section class="vitals" aria-label="身体观察">
      <div class="healthDate">
        <b>{['随车手记', '知身 · Plus', '知身 · Pro', '知身 · Ultra'][m.tier]}</b>
        <time>{m.stamp}</time>
      </div>
      {m.heat && m.tier >= 2 && <Warmth source={m.heat} ultra={m.tier === 3} />}
      {m.forecast && <ForecastView data={m.forecast} />}
      {!m.forecast && (
        <div class="bodySignal">
          <span class="xp-inset" innerHTML={m.photo} />
          <p>{m.tip}</p>
        </div>
      )}
      <h3>
        身体 · {m.rows.length} 项
        {m.tier >= 2 && elevated.length > 0 && (
          <button
            type="button"
            class="healthFilter"
            aria-pressed={attention() ? 'true' : 'false'}
            onClick={() => setAttention(!attention())}
          >
            {attention() ? '显示全部' : '只看提醒 ' + elevated.length}
          </button>
        )}
      </h3>
      {() => (attention() ? elevated : m.rows).map((r) => <Gauge data={r} graded={m.tier > 0} />)}
      <h3>周围环境</h3>
      {m.conditions.map((r) => (
        <Gauge data={r} graded={m.tier > 0} />
      ))}
    </section>
  )
}
