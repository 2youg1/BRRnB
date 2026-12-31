;(() => {
  'use strict'
  const saves = require('../src/save-store.ts')
  const { key, backup } = saves
  const limit = 3000000
  const preference = 'shangnanze.2030.pref.1'
  const unavailable = '本机无法保存。离开前请在设置里导出存档。'
  const conflict = '另一个窗口已更新进度。本页已暂停写入，请先导出这份存档。'
  const damaged = '本机存档无法读取。可以在设置中载入备份。'
  const recovery = '主存档损坏，已读取最近可用的进度。'
  const delayedClear = '已放弃本局，旧副本将在下次打开时清理。'
  const abandonedDraft = '本页进度已放弃。本机存储不可用，原有副本未作更改。'
  const backupFailed = '备用副本未能完整更新，当前进度已保存。'
  const invalid = '这份存档缺少必要记录，或记录之间对不上。'
  const blocked = '本机无法保存，未载入新档。可先导出当前进度，允许本机存储后再试。'
  const noBackup = '无法为当前进度保留备份，未载入新档。请先导出当前进度，腾出存储空间再试。'
  const unreadable = (reason) => ({ state: null, reason })
  function read(text) {
    if (typeof text !== 'string') return unreadable('请选择游戏导出的 JSON 存档。')
    if (text.length > limit || new TextEncoder().encode(text).byteLength > limit)
      return unreadable('文件超过 3 MB，请选择游戏导出的存档。')
    if (!text.trim()) return unreadable('存档是空的，请重新选择文件。')
    let raw
    try {
      raw = JSON.parse(text.charCodeAt(0) === 0xfeff ? text.slice(1) : text)
    } catch {
      return unreadable('读不到完整的 JSON 存档，请检查文件是否完整。')
    }
    return restore(raw)
  }
  function restore(raw) {
    if (!raw || Array.isArray(raw) || typeof raw !== 'object' || !Number.isInteger(raw.schema_version))
      return unreadable('没有找到游戏存档的版本信息。')
    if (raw.schema_version > 1) return unreadable('这份存档来自更新的游戏版本，请更新游戏后再载入。')
    if (raw.schema_version !== 1) return unreadable('当前游戏无法读取这个版本的存档。')
    try {
      const state = W.restore(raw)
      if (!state || !W.validSave(state) || !Ledger.intact(state.l, state.seq)) return unreadable(invalid)
      Charging.check(state)
      return { state, reason: '' }
    } catch {
      return unreadable(invalid)
    }
  }
  const decode = (text) => read(text).state
  function resident(disk, text) {
    return restore(saves.readSnapshot(disk, text)?.raw).state
  }
  function exportText(state, share = false) {
    if (!share) return JSON.stringify(state)
    const copy = { ...state }
    delete copy.chats
    return JSON.stringify(copy)
  }
  function recover(disk) {
    saves.recover(disk, (text) => !!resident(disk, text))
  }
  function open(store = () => localStorage) {
    let expected = saves.snapshot(null),
      verified = false,
      available = false,
      unsaved = false,
      suspended = false,
      issue = '',
      value = null
    function failed(error) {
      if (error instanceof saves.SaveConflict) suspended = true
      issue = suspended ? conflict : unavailable
      return false
    }
    function load() {
      try {
        const disk = store()
        const text = disk.getItem(key)
        expected = saves.snapshot(text)
        if (text === 'null') {
          available = true
          try {
            saves.clearCopies(disk)
          } catch {
            issue = delayedClear
          }
          return
        }
        const record = saves.readSnapshot(disk, text)
        value = restore(record?.raw).state
        if (value) expected = saves.snapshot(text, record.journal)
        verified = !!value
        available = true
        recover(disk)
        if (value) return
        const spare = resident(disk, disk.getItem(backup))
        const fallback = spare || (!text && resident(disk, disk.getItem('beicang.2030.game.2')))
        if (fallback) {
          value = fallback
          if (!write(fallback)) return
          if (spare) issue = recovery
        } else if (text !== null) issue = damaged
      } catch (error) {
        failed(error)
      }
    }
    function write(state, fresh = false) {
      value = state
      unsaved = true
      if (suspended || (!available && expected.text !== null)) return false
      try {
        const disk = store()
        const mode = fresh ? 'fresh' : verified ? 'save' : 'repair'
        const { next, backed } = saves.writeSnapshot(disk, expected, state, mode)
        if (next !== expected || issue !== backupFailed) issue = backed ? '' : backupFailed
        expected = next
        verified = true
        available = true
        unsaved = false
        return true
      } catch (error) {
        return failed(error)
      }
    }
    function abandon() {
      if (!value || value.mode === 'end' || suspended) return false
      if (!available) {
        value = null
        unsaved = false
        issue = abandonedDraft
        return true
      }
      try {
        const disk = store()
        if (!saves.matches(disk, expected)) return failed(new saves.SaveConflict())
        disk.setItem(key, 'null')
        expected = saves.snapshot('null')
        saves.clearCopies(disk)
        issue = ''
      } catch {
        if (expected.text !== 'null') {
          issue = '未能清空当前存档，本局仍可继续。'
          return false
        }
        issue = delayedClear
      }
      value = null
      verified = unsaved = false
      return true
    }
    function replaceImport(state) {
      const reject = (reason) => ({ ok: false, reason })
      let incoming, next
      try {
        const checked = read(exportText(state))
        if (!checked.state) return reject(checked.reason)
        incoming = checked.state
        next = exportText(incoming)
      } catch {
        return reject(invalid)
      }
      if (!available) return reject(blocked)
      if (suspended) return reject(conflict)
      try {
        const disk = store()
        if (!saves.matches(disk, expected)) throw new saves.SaveConflict()
        if (unsaved) return reject('当前进度还没有保存，未载入新档。请先导出并保存当前进度。')
        recover(disk)
        const prior = disk.getItem(backup)
        if (!verified && resident(disk, prior)) throw new saves.SaveConflict()
        if (verified) {
          const saved = resident(disk, expected.text)
          if (!saved) return reject(noBackup)
          if (expected.journal && exportText(saved) === next) {
            value = incoming
            return { ok: true, reason: '' }
          }
        }
        const status = saves.replaceSnapshot(disk, expected, prior, next, verified)
        if (status === 'conflict') throw new saves.SaveConflict()
        if (status === 'quota') return reject('本机存储空间不足，未载入新档。请腾出空间后再试。')
        if (status === 'backup') return reject(noBackup)
        if (status === 'blocked') return reject(blocked)
        expected = saves.snapshot(next)
        verified = true
        value = incoming
        issue = status === 'cleanup' ? '新进度已保存，临时备份将在下次打开时清理。' : ''
        return { ok: true, reason: '' }
      } catch (error) {
        if (!(error instanceof saves.SaveConflict)) return reject(blocked)
        failed(error)
        return reject(issue)
      }
    }
    function preferences() {
      try {
        const disk = store()
        const raw = JSON.parse(disk.getItem(preference) || disk.getItem('beicang.2030.pref.1') || '{}')
        return Object.fromEntries(
          ['sound', 'still', 'big', 'neutral']
            .filter((k) => typeof raw?.[k] === 'boolean')
            .map((k) => [k, raw[k]])
        )
      } catch {
        return {}
      }
    }
    function configure(settings) {
      try {
        store().setItem(preference, JSON.stringify(settings))
      } catch {
        return
      }
    }
    function changed(event) {
      if (!saves.watches(expected, event.key)) return false
      try {
        if (saves.matches(store(), expected)) return false
      } catch {
        return false
      }
      failed(new saves.SaveConflict())
      return true
    }
    load()
    return {
      get value() {
        return value
      },
      get notice() {
        return issue
      },
      write,
      abandon,
      replaceImport,
      preferences,
      configure,
      changed,
    }
  }
  globalThis.Slot = Object.freeze({ open, decode, read, exportText, limit })
})()
