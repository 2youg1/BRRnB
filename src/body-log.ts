export type HeatPoint = {
  t: number
  at: string
  zone: string
  place: string
  temp: number
  feel: number
  debt: number
  wet: number
  thirst: number
  intake: number
  load: number
}

type Observation = { name: string; level: number; history?: readonly number[] }
export const levels = ['很轻', '轻微', '明显', '较重', '很重'] as const
function grade(value: number) {
  return value < 5 ? 0 : value < 30 ? 1 : value < 55 ? 2 : value < 80 ? 3 : 4
}

export const intensity = (value: number) => levels[grade(value)]

export function bodyLog(
  points: readonly HeatPoint[],
  measuredAt: number | undefined,
  observations: readonly Observation[]
) {
  const fatigue = observations.find((row) => row.name === '疲劳')
  const sleepy = observations.find((row) => row.name === '困意')
  const chill = observations.find((row) => row.name === '日间受寒')
  return points.map(({ t, at, zone, place, temp, feel, debt, wet, thirst, intake, load }, i) => {
    function read(row: Observation | undefined) {
      if (i === points.length - 1) return row?.level
      if (!row?.history || measuredAt === undefined || measuredAt < t) return undefined
      const index = row.history.length - 1 - (measuredAt - t) / 3600
      return row.history[index]
    }
    return {
      t,
      at,
      zone,
      place,
      temp,
      feel,
      fatigue: read(fatigue),
      sleepy: read(sleepy),
      chill: read(chill),
      wet: grade(wet),
      debt: grade(debt),
      thirst: grade(thirst),
      intake: grade(intake),
      load: grade(load),
    }
  })
}

export type BodyLog = ReturnType<typeof bodyLog>
