;(() => {
  'use strict'
  const space = 4294967296
  const canonical = /^BRR-(?:[0-9A-F]{4}-){3}[0-9A-F]{4}$/
  const valid = (seed) =>
    Number.isSafeInteger(seed) || (typeof seed === 'string' && seed.length === 23 && canonical.test(seed))
  const code = (seed) => (typeof seed === 'number' ? 'BRR-0-' + seed : seed)
  const hex = (word) => (word >>> 0).toString(16).toUpperCase().padStart(8, '0')
  const pack = (a, b) => 'BRR-' + (hex(a) + hex(b)).match(/.{4}/g).join('-')
  function mix(n) {
    n = Math.imul(n ^ (n >>> 16), 0x7feb352d)
    n = Math.imul(n ^ (n >>> 15), 0x846ca68b)
    return (n ^ (n >>> 16)) >>> 0
  }
  function fold(h, text) {
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
    return mix(h ^ text.length)
  }
  function parse(value = '') {
    if (valid(value)) return value
    if (typeof value !== 'string' || value.length > 48) throw Error('种子最多填写 48 字。')
    const text = value.normalize('NFKC').trim()
    if (!text) return pack(...globalThis.crypto.getRandomValues(new Uint32Array(2)))
    const key = text.toUpperCase()
    if (canonical.test(key)) return key
    const old = /^BRR-0-(-?(?:0|[1-9][0-9]*))$/.exec(key)
    if (old && Number.isSafeInteger(Number(old[1]))) return Number(old[1])
    if (key.startsWith('BRR-')) throw Error('世界编号不完整，请核对复制的内容。')
    const a = fold(0x811c9dc5, text)
    return pack(a, fold(0x9e3779b9 ^ a, text))
  }
  let active, hi, lo
  const channels = new Map()
  function words(seed, channel, keys) {
    if (active !== seed || active === undefined) {
      const digits = code(seed).slice(4).replaceAll('-', '')
      hi = parseInt(digits.slice(0, 8), 16)
      lo = parseInt(digits.slice(8), 16)
      active = seed
    }
    let domain = channels.get(channel)
    if (domain === undefined) {
      domain = fold(0x85ebca6b, channel)
      channels.set(channel, domain)
    }
    let a = mix(hi ^ domain)
    let b = mix(lo + domain)
    for (const key of keys) {
      const value =
        typeof key === 'number' && Number.isSafeInteger(key) && key >= 0 && key < space
          ? mix(key)
          : fold(0x165667b1, typeof key + ':' + String(key))
      a = mix(a ^ value)
      b = mix(b + value + 0x9e3779b9)
    }
    return [a, b]
  }
  const counter = (a, b, i) =>
    mix(mix(a + Math.imul(i, 0x9e3779b1)) ^ mix(0x27d4eb2f + b - Math.imul(i, 0x85ebca77)))
  function legacy(seed, key, channel, args) {
    switch (channel) {
      case 'weather.phase':
      case 'academy.rotation':
        return seed
      case 'city.freight':
      case 'blocks.meal':
      case 'winter.kitchen':
      case 'pantry.days':
        return seed + key
      case 'garage.vehicle':
        return mix(seed ^ Math.imul(key, 0x9e3779b1))
      case 'tasks.route': {
        let index = (seed || 0) + 17 * key
        for (const c of String(args[0])) index = (index * 31 + c.charCodeAt(0)) >>> 0
        return index
      }
      case 'assistant.review':
        seed ^= 0x2ce21547
        break
      case 'vendor.challenge':
        seed = args[0]
        break
    }
    let x = Math.imul(seed + 13331, key * 293 + 17)
    x = Math.imul(x ^ (x >>> 15), 0x45d9f3b)
    return (x ^ (x >>> 16)) >>> 0
  }
  function at(seed, index, channel = 'general', ...keys) {
    if (typeof seed !== 'string') return legacy(seed, index, channel, keys)
    const [a, b] = words(seed, channel, keys)
    return counter(a, b, index)
  }
  function legacyStream(seed, channel, keys) {
    let n
    if (channel === 'tasks.stage') {
      n = 517
      for (const c of [seed, ...keys].join('/')) n = Math.imul(n ^ c.charCodeAt(0), 16777619) >>> 0
    } else if (channel === 'incidents.major' || channel === 'incidents.minor') {
      n = Math.imul(seed ^ (channel === 'incidents.major' ? 0x5f6b23a1 : 0x4a8c27e3), 0x9e3779b1)
    } else return null
    return (size) => {
      n = (Math.imul(n, 1664525) + 1013904223) >>> 0
      return Math.floor((size * n) / space)
    }
  }
  function stream(seed, channel, ...keys) {
    if (typeof seed !== 'string') {
      const old = legacyStream(seed, channel, keys)
      if (old) return old
      seed = pack(0, seed)
    }
    const [a, b] = words(seed, channel, keys)
    let i = 0
    return (size) => Math.floor((size * counter(a, b, i++)) / space)
  }
  globalThis.WorldSeed = Object.freeze({ parse, code, valid, at, stream })
})()
