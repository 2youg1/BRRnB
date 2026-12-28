;(() => {
  'use strict'
  const key = 'shangnanze.2030.game.2'
  const backup = key + '.prev'
  const pending = backup + '.import'
  const limit = 3000000
  const preference = 'shangnanze.2030.pref.1'
  const unavailable = '本机无法保存。离开前请在设置里导出存档。'
  const conflict = '另一个窗口已更新进度。本页已暂停写入，请先导出这份存档。'
  const damaged = '本机存档无法读取。可以在设置中载入备份。'
  const recovery = '主存档损坏，已读取最近可用的进度。'
  const invalid = '这份存档缺少必要记录，或记录之间对不上。'
  const blocked = '本机无法保存，未载入新档。可先导出当前进度，允许本机存储后再试。'
  const noBackup = '无法为当前进度保留备份，未载入新档。请先导出当前进度，腾出存储空间再试。'
  const unreadable = (reason) => ({ state: null, reason })
  function parse(text, limited) {
    if (typeof text !== 'string') return unreadable('请选择游戏导出的 JSON 存档。')
    if (limited && (text.length > limit || new TextEncoder().encode(text).byteLength > limit))
      return unreadable('文件超过 3 MB，请选择游戏导出的存档。')
    if (!text.trim()) return unreadable('存档是空的，请重新选择文件。')
    let raw
    try {
      raw = JSON.parse(text.charCodeAt(0) === 0xfeff ? text.slice(1) : text)
    } catch {
      return unreadable('读不到完整的 JSON 存档，请检查文件是否完整。')
    }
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
  const read = (text) => parse(text, true)
  const decode = (text) => read(text).state
  const resident = (text) => parse(text, false).state
  function exportText(state, share = false) {
    if (!share) return JSON.stringify(state)
    const copy = { ...state }
    delete copy.chats
    return JSON.stringify(copy)
  }
  function recover(disk) {
    const prior = disk.getItem(pending)
    if (prior === null) return
    const old = disk.getItem(key)
    const previous = disk.getItem(backup)
    if ((old === previous || !resident(previous)) && resident(prior)) disk.setItem(backup, prior)
    disk.removeItem(pending)
  }
  function open(store = () => localStorage) {
    let expected = null,
      verified = false,
      available = false,
      unsaved = false,
      issue = '',
      value = null
    function load() {
      try {
        const disk = store()
        expected = disk.getItem(key)
        available = true
        if (expected === 'null') return
        value = resident(expected)
        verified = !!value
        recover(disk)
        if (value) return
        const spare = resident(disk.getItem(backup))
        const fallback = spare || (!expected && resident(disk.getItem('beicang.2030.game.2')))
        if (fallback) {
          value = fallback
          if (!write(fallback)) return
          if (spare) issue = recovery
        } else if (expected !== null) issue = damaged
      } catch {
        issue = unavailable
      }
    }
    function write(state, fresh = false) {
      value = state
      unsaved = true
      try {
        const disk = store()
        const old = disk.getItem(key)
        if (old !== expected || (!available && old !== null)) {
          issue = conflict
          return false
        }
        const next = JSON.stringify(state)
        if (next !== old) {
          try {
            disk.setItem(key, next)
          } catch (e) {
            if (e?.name !== 'QuotaExceededError' || !verified || !disk.getItem(backup)) throw e
            disk.removeItem(backup)
            disk.setItem(key, next)
          }
          const previous = verified && !fresh ? old : null
          expected = next
          verified = true
          available = true
          unsaved = false
          try {
            if (previous) disk.setItem(backup, previous)
            else if (fresh) disk.removeItem(backup)
          } catch {
            try {
              disk.removeItem(backup)
            } catch {
              issue = '备用副本写入失败，当前进度已保存。'
              return true
            }
          }
        }
        unsaved = false
        issue = ''
        return true
      } catch {
        issue = unavailable
        return false
      }
    }
    function abandon() {
      if (!value || value.mode === 'end') return false
      try {
        const disk = store()
        if (disk.getItem(key) !== expected) {
          issue = conflict
          return false
        }
        disk.setItem(key, 'null')
        expected = 'null'
        available = true
        disk.removeItem(backup)
        disk.removeItem(pending)
      } catch {
        if (available && expected !== 'null') {
          issue = '未能清空当前存档，本局仍可继续。'
          return false
        }
      }
      value = null
      verified = unsaved = false
      issue = available ? '' : unavailable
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
      let disk, old, prior
      try {
        disk = store()
        old = disk.getItem(key)
        if (old !== expected) return reject(conflict)
        if (unsaved) return reject('当前进度还没有保存，未载入新档。请先导出并保存当前进度。')
        recover(disk)
        prior = disk.getItem(backup)
        if (!verified && resident(prior)) return reject(conflict)
        if (verified && !resident(old)) return reject(noBackup)
      } catch {
        return reject(blocked)
      }
      const savePrior = verified && old !== null && old !== next && old !== prior
      let reason = savePrior ? noBackup : blocked
      let staged = false,
        swapped = false
      function cleanup() {
        if (staged && disk.getItem(pending) === prior) disk.removeItem(pending)
      }
      try {
        if (savePrior) {
          if (prior !== null) {
            disk.setItem(pending, prior)
            staged = true
            if (disk.getItem(pending) !== prior) throw Error(noBackup)
          }
          if (disk.getItem(key) !== old || disk.getItem(backup) !== prior) throw Error(conflict)
          disk.setItem(backup, old)
          swapped = true
          if (disk.getItem(backup) !== old) throw Error(noBackup)
        }
        if (disk.getItem(key) !== old || disk.getItem(backup) !== (savePrior ? old : prior)) throw Error(conflict)
        reason = blocked
        if (old !== next) disk.setItem(key, next)
      } catch (error) {
        if (error?.message === conflict) reason = conflict
        else if (error?.name === 'QuotaExceededError')
          reason = value ? noBackup : '本机存储空间不足，未载入新档。请腾出空间后再试。'
        if (savePrior) {
          try {
            if (swapped && disk.getItem(key) === old && disk.getItem(backup) === old) {
              if (prior === null) disk.removeItem(backup)
              else disk.setItem(backup, prior)
            }
            cleanup()
          } catch {
            if (reason !== conflict) reason = noBackup
          }
        }
        return reject(reason)
      }
      expected = next
      verified = true
      value = incoming
      issue = ''
      try {
        cleanup()
      } catch {
        issue = '新进度已保存，临时备份将在下次打开时清理。'
      }
      return { ok: true, reason: '' }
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
      if (event.key !== key && event.key !== null) return false
      try {
        if (store().getItem(key) === expected) return false
      } catch {
        return false
      }
      issue = conflict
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
