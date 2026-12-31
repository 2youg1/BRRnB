import {
  decode,
  encode,
  full,
  independentBackup,
  reference,
  validId,
  type Journal,
  type Snapshot,
} from './save-journal.ts'

export { snapshot } from './save-journal.ts'

export const key = 'shangnanze.2030.game.2'
export const backup = key + '.prev'
const pending = backup + '.import'
const directory = key + '.journals.'
type Disk = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> & Partial<Pick<Storage, 'key' | 'length'>>
type SaveMode = 'save' | 'fresh' | 'repair'
export class SaveConflict extends Error {}

export function readSnapshot(disk: Disk, text: string | null) {
  return decode(text, (id) => disk.getItem(directory + id))
}

function collect(disk: Disk, reserved: Journal | null = null) {
  if (typeof disk.key !== 'function' || !disk.length) return
  const candidates: string[] = []
  for (let i = 0; i < disk.length; i++) {
    const name = disk.key(i)
    if (name?.startsWith(directory) && validId(name.slice(directory.length))) candidates.push(name)
  }
  if (!candidates.length) return
  const keep = new Set([key, backup, pending].map((name) => reference(disk.getItem(name))))
  if (reserved) keep.add(reserved.id)
  for (const name of candidates) if (!keep.has(name.slice(directory.length))) disk.removeItem(name)
}

export function watches(expected: Snapshot, name: string | null) {
  return name === key || name === null || (!!expected.journal && name === directory + expected.journal.id)
}

export function matches(disk: Disk, expected: Snapshot) {
  const { text, journal } = expected
  return disk.getItem(key) === text && (!journal || disk.getItem(directory + journal.id) === journal.text)
}

function quota(error: unknown) {
  return !!error && typeof error === 'object' && 'name' in error && error.name === 'QuotaExceededError'
}

function stage(disk: Disk, next: Snapshot, state: unknown) {
  const { journal } = next
  if (!journal) return { staged: false, next }
  const name = directory + journal.id
  const stored = disk.getItem(name)
  if (stored === journal.text) return { staged: false, next }
  if (stored === null) {
    try {
      disk.setItem(name, journal.text)
      return { staged: true, next }
    } catch (error) {
      if (!quota(error)) throw error
    }
  }
  return { staged: false, next: full(state) }
}

function commit(disk: Disk, expected: Snapshot, next: Snapshot) {
  const { text, journal } = next
  if (
    !text ||
    disk.getItem(key) !== expected.text ||
    (journal && disk.getItem(directory + journal.id) !== journal.text)
  )
    throw new SaveConflict()
  disk.setItem(key, text)
}

function retry(disk: Disk, expected: Snapshot, next: Snapshot, prior: string) {
  if (!matches(disk, expected) || disk.getItem(backup) !== prior) throw new SaveConflict()
  const id = reference(prior)
  const saved = id && disk.getItem(directory + id)
  disk.removeItem(backup)
  try {
    if (id && id !== next.journal?.id) collect(disk, next.journal)
    commit(disk, expected, next)
  } catch (error) {
    if (!matches(disk, expected) || disk.getItem(backup) !== null) throw new SaveConflict()
    collect(disk)
    if (id && saved && disk.getItem(directory + id) === null) disk.setItem(directory + id, saved)
    disk.setItem(backup, prior)
    throw error
  }
}

function rotate(disk: Disk, previous: string | null, mode: SaveMode) {
  if (mode === 'fresh') {
    disk.removeItem(backup)
    disk.removeItem(pending)
  } else if (mode === 'save' && previous) {
    try {
      disk.setItem(backup, previous)
    } catch {
      disk.removeItem(backup)
      return false
    }
  }
  return true
}

function savePrimary(disk: Disk, expected: Snapshot, next: Snapshot, prior: string | null, mode: SaveMode) {
  try {
    commit(disk, expected, next)
  } catch (error) {
    if (!quota(error) || mode !== 'save' || !prior) throw error
    retry(disk, expected, next, prior)
  }
}

export function writeSnapshot(disk: Disk, expected: Snapshot, state: unknown, mode: SaveMode) {
  if (!matches(disk, expected)) throw new SaveConflict()
  const canCollect = typeof disk.key === 'function' && typeof disk.length === 'number'
  const proposed = mode === 'save' && canCollect ? encode(state, expected) : full(state)
  if (proposed.text === expected.text && mode !== 'fresh') return { next: expected, backed: true }
  const prior = disk.getItem(backup)
  const { staged, next } = stage(disk, proposed, state)
  try {
    savePrimary(disk, expected, next, prior, mode)
  } catch (error) {
    if (staged) collect(disk)
    throw error
  }
  try {
    if (disk.getItem(key) !== next.text) throw new SaveConflict()
    const backed = rotate(disk, expected.text, mode)
    if (!backed || mode !== 'save' || staged || reference(prior) !== (next.journal?.id ?? null)) collect(disk)
    return { next, backed }
  } catch (error) {
    if (error instanceof SaveConflict) throw error
    return { next, backed: false }
  }
}

export function clearCopies(disk: Disk) {
  disk.removeItem(backup)
  disk.removeItem(pending)
  collect(disk)
}

export function recover(disk: Disk, valid: (text: string | null) => boolean) {
  const main = disk.getItem(key)
  let previous = disk.getItem(backup)
  const prior = disk.getItem(pending)
  if (prior !== null) {
    if ((main === previous || !valid(previous)) && valid(prior)) {
      if (disk.getItem(key) !== main || disk.getItem(backup) !== previous) throw new SaveConflict()
      disk.setItem(backup, prior)
      previous = prior
    }
    if (disk.getItem(pending) === prior) disk.removeItem(pending)
  }
  const twin = independentBackup(main, previous)
  if (twin && valid(twin)) {
    if (disk.getItem(key) !== main || disk.getItem(backup) !== previous) throw new SaveConflict()
    disk.setItem(backup, twin)
  }
  collect(disk)
}

type ImportStatus = 'saved' | 'cleanup' | 'backup' | 'blocked' | 'quota' | 'conflict'

export function replaceSnapshot(
  disk: Disk,
  expected: Snapshot,
  prior: string | null,
  next: string,
  verified: boolean
): ImportStatus {
  const old = expected.text
  const keep = verified && old !== null && old !== next && old !== prior
  let staged = false,
    swapped = false,
    committing = false
  function cleanup() {
    if (staged && disk.getItem(pending) === prior) disk.removeItem(pending)
  }
  try {
    if (!matches(disk, expected) || disk.getItem(backup) !== prior || disk.getItem(pending) !== null)
      throw new SaveConflict()
    if (keep && prior !== null) {
      disk.setItem(pending, prior)
      staged = true
      if (disk.getItem(pending) !== prior) throw new Error()
    }
    if (!matches(disk, expected) || disk.getItem(backup) !== prior) throw new SaveConflict()
    if (keep) {
      disk.setItem(backup, old)
      swapped = true
      if (!matches(disk, expected) || disk.getItem(backup) !== old) throw new SaveConflict()
    }
    committing = true
    if (old !== next) disk.setItem(key, next)
    if (disk.getItem(key) !== next) throw new SaveConflict()
  } catch (error) {
    const conflict = error instanceof SaveConflict
    try {
      if (swapped && disk.getItem(key) === old && disk.getItem(backup) === old) {
        if (prior === null) disk.removeItem(backup)
        else disk.setItem(backup, prior)
      }
      cleanup()
    } catch {
      return conflict ? 'conflict' : 'backup'
    }
    if (conflict) return 'conflict'
    if (quota(error)) return verified ? 'backup' : 'quota'
    return keep && !committing ? 'backup' : 'blocked'
  }
  try {
    cleanup()
    collect(disk)
    return 'saved'
  } catch {
    return 'cleanup'
  }
}
