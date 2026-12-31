import { createSignal } from 'solid-js'

import { levels, type BodyLog } from './body-log'

const tracks = {
  fatigue: ['疲劳', 'sleepy', 'intake'],
  sleepy: ['困意', 'fatigue', 'chill'],
  chill: ['寒意', 'wet', 'debt'],
  wet: ['衣湿', 'chill', 'load'],
  debt: ['热债', 'intake', 'wet'],
  thirst: ['口渴', 'fatigue', 'intake'],
  intake: ['饮食', 'debt', 'thirst'],
  load: ['受冻', 'debt', 'chill'],
} as const
type Metric = keyof typeof tracks
const keys = Object.keys(tracks) as Metric[]
const colors = ['#ffb188', '#8cdaff', '#83e5c6']

export function timeCursor(rows: readonly { t: number }[]) {
  const last = rows.length - 1
  const [cursor, seek] = createSignal(last)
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
  return { cursor, seek, nearest, move }
}

export function BodyTimeline(props: { log: BodyLog }) {
  const rows = props.log
  const last = rows.length - 1
  const { cursor, nearest, move } = timeCursor(rows)
  const point = () => rows[cursor()]
  const [tab, select] = createSignal<Metric>('fatigue')
  const [highlight, focus] = createSignal(0)
  const field = (lane: number) => (lane === 0 ? tab() : lane === 1 ? tracks[tab()][1] : tracks[tab()][2])
  const name = (lane: number) => tracks[field(lane)][0]
  const stamp = () => (cursor() === last ? '此刻' : point().at.slice(-5))
  const reading = (lane: number) => {
    const grade = point()[field(lane)]
    return grade === undefined ? '缺录' : levels[grade]
  }
  const change = (lane: number) => {
    const previous = rows[cursor() - 1]
    const key = field(lane)
    const value = point()[key]
    const before = previous?.[key]
    if (value === undefined || before === undefined || point().t - previous.t > 3600) return '—'
    return value === before ? '持平' : value > before ? '加重' : '减轻'
  }
  const x = (i: number) => 44 + (246 * (rows[i].t - rows[0].t)) / (rows[last].t - rows[0].t)
  const y = (lane: number, grade: number) => 38 + lane * 47 - grade * 8
  function path(lane: number) {
    const key = field(lane)
    return rows
      .map((r, i) => {
        const grade = r[key]
        if (grade === undefined) return ''
        const linked = i && rows[i - 1][key] !== undefined && r.t - rows[i - 1].t <= 3600
        return (linked ? 'L' : 'M') + x(i) + ' ' + y(lane, grade)
      })
      .join(' ')
  }
  return (
    <section class="compare" aria-label="身体记录对照">
      <div class="uKicker">
        <span>身体记录对照</span>
        <time>{point().at}</time>
      </div>
      <div class="uRead" aria-live="polite">
        <strong>{reading(highlight())}</strong>
        <b>
          {name(highlight())} · {stamp()}
        </b>
      </div>
      <div class="uSegments" role="group" aria-label="选择对照项目">
        {keys.map((key) => (
          <button
            type="button"
            aria-pressed={tab() === key ? 'true' : 'false'}
            onClick={() => {
              select(key)
              focus(0)
            }}
          >
            {tracks[key][0]}
          </button>
        ))}
      </div>
      {last > 0 ? (
        <div class="uGraph">
          <svg viewBox="0 0 300 154" aria-hidden="true">
            <path d={'M' + x(cursor()) + ' 3V136'} stroke="#edfbff" stroke-opacity=".65" />
            {colors.map((color, i) => (
              <g opacity={highlight() === i ? 1 : 0.74}>
                {[0, 2, 4].map((v) => (
                  <path
                    d={'M44 ' + y(i, v) + 'H290'}
                    stroke="currentColor"
                    opacity=".27"
                    stroke-dasharray="2 4"
                  />
                ))}
                <text x="2" y={y(i, 2) + 4} font-size="13" fill={color}>
                  {name(i)}
                </text>
                <path
                  d={path(i)}
                  stroke={color}
                  stroke-width="2.2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  fill="none"
                  pathLength="1"
                  class="uDraw"
                />
                {rows.map((r, j) => {
                  const value = () => r[field(i)]
                  return (
                    value() !== undefined && (
                      <circle
                        cx={x(j)}
                        cy={y(i, value()!)}
                        r={cursor() === j ? 4.5 : 2.8}
                        fill={color}
                        stroke="#162538"
                        stroke-width="1.4"
                      />
                    )
                  )
                })}
              </g>
            ))}
            <text x="44" y="152" font-size="11" fill="#c7d8e6">
              {rows[0].at.slice(-5)}
            </text>
            <text x="290" y="152" font-size="11" fill="#c7d8e6" text-anchor="end">
              此刻
            </text>
          </svg>
          <input
            type="range"
            min={rows[0].t}
            max={rows[last].t}
            step={1}
            aria-label="身体记录时点"
            aria-valuetext={point().at + ' ' + name(highlight()) + ' ' + reading(highlight())}
            value={point().t}
            onInput={(e) => nearest(e.currentTarget.valueAsNumber)}
            onKeyDown={move}
          />
        </div>
      ) : (
        <p>下一次整点记录后可对照。</p>
      )}
      <div class="uDelta" role="group" aria-label="较上条记录">
        {colors.map((color, i) => (
          <button
            type="button"
            onClick={() => focus(i)}
            aria-pressed={highlight() === i ? 'true' : 'false'}
            style={{ color }}
          >
            <span>{name(i)}</span>
            <strong>{reading(i)}</strong>
            <small>{change(i)}</small>
          </button>
        ))}
      </div>
      <p>
        {point().zone} · {point().place}
        <br />
        室外 {point().temp}°　体感 {point().feel}°
      </p>
    </section>
  )
}
