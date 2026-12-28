;(() => {
  'use strict'

  const monthStarts = [1, 20, 51, 82]

  function picker(seed, stream) {
    let random = Math.imul(seed ^ stream, 0x9e3779b1)
    return (low, high) => {
      random = (Math.imul(random, 1664525) + 1013904223) >>> 0
      return low + Math.floor(((high - low + 1) * random) / 4294967296)
    }
  }

  function schedule(seed) {
    const pick = picker(seed, 0x5f6b23a1)
    const deck = ['plow', 'tire', 'pipes', 'check', 'grid', 'detour', 'screen', 'spill', 'ramp', 'kitchen']
    const count = pick(8, 9)
    let day = pick(4, 12)
    const targetEnd = pick(Math.max(82, day + (count - 1) * 10), 98)
    const result = []
    for (let i = 0; i < count; i++) {
      if (i) {
        const left = count - i - 1
        const nextMonth = monthStarts.find((d) => d > (result[i - 3]?.day ?? 0))
        const low = Math.max(day + 7, targetEnd - 17 * left, nextMonth)
        const high = Math.min(day + 17, targetEnd - 7 * left)
        day = pick(low, Math.max(low, high))
      }
      const [type] = deck.splice(pick(0, deck.length - 1), 1)
      result.push({ day, type })
    }
    return result
  }

  function weekly(seed) {
    const pick = picker(seed, 0x4a8c27e3)
    const types = ['van', 'water', 'line', 'lot', 'paper', 'drawer', 'road']
    const count = 14
    let day = pick(2, 7)
    const end = pick(94, 100)
    const result = []
    const deck = []
    for (let i = 0; i < count; i++) {
      if (i) {
        const left = count - i - 1
        day = pick(Math.max(day + 6, end - 9 * left), Math.min(day + 9, end - 6 * left))
      }
      if (!deck.length) deck.push(...types)
      const options = deck.filter((type) => type !== result.at(-1)?.type)
      const type = options[pick(0, options.length - 1)]
      deck.splice(deck.indexOf(type), 1)
      result.push({ day, type })
    }
    return result
  }

  const roadOnly = new Set(['plow', 'tire', 'check', 'detour', 'ramp', 'van', 'lot', 'drawer', 'road'])
  function applies(s, e) {
    return s.garage?.type !== 'none' || !roadOnly.has(e.type)
  }

  function paper(s) {
    if (!s.schedule || !W.extra(s, 'paper')) return null
    const issue = W.issues(s).find((e) => e.type === 'paper')
    return { ...issue, cmd: 'clockin', delay: Math.ceil(issue.delay / 15) * 5 }
  }

  function shift(s, z) {
    const queue = paper(s)?.delay || 0
    if (!s.schedule || !W.extra(s, 'spill')) return queue
    const trouble = W.issues(s).find((e) => e.type === 'spill')
    if (trouble.variant && Trades.all[z].load < 240) return queue
    return queue + Math.ceil(trouble.extra / 15) * 5
  }

  const api = Object.freeze({ schedule, weekly, applies, paper, shift })
  globalThis.Incidents = api
  if (typeof module !== 'undefined' && module.exports) module.exports = api
})()
