;(() => {
  'use strict'
  const key = 'shangnanze.2030.game.2'
  const backup = key + '.prev'
  const preference = 'shangnanze.2030.pref.1'
  const unavailable = '本机无法保存。离开前请在设置里导出存档。'
  const conflict = '另一个窗口已更新进度。本页已暂停写入，请先导出这份存档。'
  const damaged = '本机存档无法读取。可以在设置中载入备份。'
  const recovery = '主存档损坏，已读取最近可用的进度。'
  function decode(text) {
    if (!text) return null
    try {
      const state = W.restore(JSON.parse(text))
      return state && W.validSave(state) ? state : null
    } catch {
      return null
    }
  }
  function open(store = () => localStorage) {
    let expected = null,
      verified = false,
      available = false,
      issue = '',
      value = null
    function load() {
      try {
        const disk = store()
        expected = disk.getItem(key)
        available = true
        value = decode(expected)
        verified = !!value
        if (value) return
        const spare = decode(disk.getItem(backup))
        const fallback = spare || (!expected && decode(disk.getItem('beicang.2030.game.2')))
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
        issue = ''
        return true
      } catch {
        issue = unavailable
        return false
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
      preferences,
      configure,
      changed,
    }
  }
  globalThis.Slot = Object.freeze({ open, decode })
})()
