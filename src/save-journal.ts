const first = 'v1.0.'
const second = 'v1.1.'
const otherSide = (id?: string) => (id?.startsWith(first) ? second : first)
export const validId = (id: string) => /^v1\.[01]\.\d{1,10}\.\d{1,10}$/.test(id)
const header = /^\["([^"]{1,32})",/
const compactAt = 1536
const renewAfter = 256

type Columns = [unknown[], unknown[], unknown[]]
type Cell = string | number | boolean | null | { length: number | null; keys: string[]; values: Cell[] }
type Index = Cell[][]
type JournalState = { history: unknown[]; trail: unknown[]; l: { entries: unknown[] } }
export type Journal = { readonly id: string; readonly text: string; readonly base: Index }
export type Snapshot = { readonly text: string | null; readonly journal: Journal | null }

export const snapshot = (text: string | null, journal: Journal | null = null): Snapshot => ({ text, journal })

function record(s: unknown): s is Record<string, unknown> {
  return !!s && typeof s === 'object'
}

function journalState(s: unknown): s is JournalState {
  return (
    record(s) && Array.isArray(s.history) && Array.isArray(s.trail) && record(s.l) && Array.isArray(s.l.entries)
  )
}

function columns(s: unknown): s is Columns {
  return Array.isArray(s) && s.length === 3 && s.every(Array.isArray)
}

function capture(value: unknown): Cell {
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') return value
  if (!record(value)) return null
  const keys = Object.keys(value).filter((name) => value[name] !== undefined)
  return {
    length: Array.isArray(value) ? value.length : null,
    keys,
    values: keys.map((name) => capture(value[name])),
  }
}

function sameRow(row: unknown, saved: Cell): boolean {
  if (row === saved) return true
  if (!record(row) || !saved || typeof saved !== 'object') return false
  if ((Array.isArray(row) ? row.length : null) !== saved.length) return false
  let i = 0
  for (const name in row) {
    const value = row[name]
    if (value === undefined) continue
    if (name !== saved.keys[i] || !Object.hasOwn(row, name)) return false
    const old = saved.values[i++]
    if (value !== old && !sameRow(value, old)) return false
  }
  return i === saved.keys.length
}

function unchanged(parts: Columns, base: Index) {
  return base.every(
    (saved, column) =>
      saved.length <= parts[column].length && saved.every((row, i) => sameRow(parts[column][i], row))
  )
}

function replaceRows(state: JournalState, [history, trail, entries]: unknown[][]) {
  return { ...state, history, trail, l: { ...state.l, entries } }
}

function checksum(text: string) {
  let hash = 2166136261
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619)
  return text.length + '.' + (hash >>> 0)
}

function parse(text: string | null): unknown {
  if (!text) return null
  try {
    return JSON.parse(text.charCodeAt(0) === 0xfeff ? text.slice(1) : text)
  } catch {
    return null
  }
}

export function reference(text: string | null) {
  const id = text && header.exec(text)?.[1]
  return id && validId(id) ? id : null
}

const rows = (state: JournalState): Columns => [state.history, state.trail, state.l.entries]
const total = (parts: unknown[][]) => parts.reduce((n, part) => n + part.length, 0)
const index = (parts: Columns) => parts.map((part) => part.map(capture))

export function independentBackup(main: string | null, previous: string | null) {
  const id = reference(main)
  if (!id || !previous || reference(previous) !== id) return null
  return previous.replace(id, otherSide(id) + id.slice(first.length))
}

export function decode(text: string | null, load: (id: string) => string | null) {
  const raw = parse(text)
  if (!Array.isArray(raw)) return { raw, journal: null }
  const id = reference(text)
  const state: unknown = raw[1]
  if (!id || raw.length !== 2 || raw[0] !== id || !journalState(state)) return null
  const content = load(id)
  if (!content || id.slice(first.length) !== checksum(content)) return null
  const base = parse(content)
  if (!columns(base)) return null
  const tail = rows(state)
  return {
    raw: replaceRows(
      state,
      base.map((part, i) => part.concat(tail[i]))
    ),
    journal: { id, text: content, base: index(base) },
  }
}

export const full = (state: unknown) => snapshot(JSON.stringify(state))

export function encode(state: unknown, expected: Snapshot) {
  if (!journalState(state)) return full(state)
  const parts = rows(state)
  if (total(parts) < compactAt) return full(state)
  const old = expected.journal
  if (!old && JSON.stringify(state) === expected.text) return expected
  const reuse = old && total(parts) - total(old.base) <= renewAfter && unchanged(parts, old.base)
  const text = reuse ? old.text : JSON.stringify(parts)
  const base = reuse ? old.base : index(parts)
  const side = otherSide(old?.id)
  const id = side + (reuse ? old.id.slice(first.length) : checksum(text))
  const journal = { id, text, base }
  const tail = parts.map((part, i) => part.slice(base[i].length))
  const body = JSON.stringify(replaceRows(state, tail))
  const head = (name: string) => '["' + name + '",' + body + ']'
  if (reuse && head(old.id) === expected.text) return expected
  return snapshot(head(id), journal)
}
