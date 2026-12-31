import type { Trace } from './replay.mts'
import type { WorldState } from '../src/core.ts'

declare const W: typeof import('../src/core.ts').W
declare const Slot: typeof import('../src/core.ts').Slot
declare function compareWorld(n: number, text: string): Promise<void>

type Sample = [step: number, slotWrite: number]
function metric(rows: Sample[], index: 0 | 1) {
  const data = rows.map((row) => row[index]).sort((a, b) => a - b)
  if (!data.length) return { n: 0 }
  const at = (i: number) => Number(data[i].toFixed(2))
  return {
    n: data.length,
    median_ms: at(Math.floor(data.length / 2)),
    p95_ms: at(Math.ceil(data.length * 0.95) - 1),
  }
}

async function replayInBrowser({ commands, seed, ends, paced }: Trace & { paced: boolean }) {
  const total = commands.length
  const mid = Math.floor(total / 2)
  const width = Math.min(200, Math.floor(total / 4))
  const timings: Record<string, Sample[]> = { early: [], middle: [], late: [] }
  const slot = Slot.open()
  let state: WorldState = W.begin(seed, 'start')
  let checked = 0,
    reads = 0
  for (const [index, [args, expected]] of commands.entries()) {
    const n = index + 1
    const group =
      index < width
        ? 'early'
        : index >= total - width
          ? 'late'
          : index >= mid && index < mid + width
            ? 'middle'
            : null
    if (group && paced) await new Promise(requestAnimationFrame)
    const start = performance.now()
    const result = W.step(state, ...args)
    const step = performance.now() - start
    if (result.error && result.s !== state) throw Error('State changed after rejection at ' + n)
    state = result.s
    const actual = [result.error ?? null, state.t, state.loc, state.l.cash, state.seq, result.events.length]
    if (JSON.stringify(actual) !== JSON.stringify(expected))
      throw Error('Input ' + n + ' ' + JSON.stringify({ args, expected, actual }))
    if (group && !result.error) {
      const t = performance.now()
      if (!slot.write(state) || slot.notice) throw Error('Write ' + n + ' ' + slot.notice)
      timings[group].push([step, performance.now() - t])
      if (timings[group].length === 1 || timings[group].length % 50 === 0 || ends[n] || n === total) {
        const reopened = Slot.open()
        if (reopened.notice || !reopened.value || Slot.exportText(reopened.value) !== Slot.exportText(state))
          throw Error('Reload ' + n + ' ' + reopened.notice)
        reads++
      }
    }
    if (ends[n] || n <= 24) {
      await compareWorld(n, Slot.exportText(state))
      checked++
    }
  }
  const samples = Object.fromEntries(
    Object.entries(timings).map(([name, rows]) => [name, { step: metric(rows, 0), slotWrite: metric(rows, 1) }])
  )
  return { commands: total, checked, reads, samples }
}

Object.assign(globalThis, { replayInBrowser })
