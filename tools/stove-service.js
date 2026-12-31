'use strict'
const { runtime } = require('./game.ts')
const { Kitchen, Stove, W } = runtime
const go = (a, b = '') => ['kitchen', a, String(b)]
function handles(s, cmd, a) {
  return (
    (cmd === 'kitchen' && ['start', 'wash', 'reheat', 'charge'].includes(a)) ||
    (cmd === 'platform' && a === 'reheat')
  )
}
function first(s, cmd, a, b) {
  if (a === 'charge') return go('dock', Kitchen.charge(s).fee)
  if (a === 'wash') return go('soak', Kitchen.wash(s).fee)
  if (a === 'reheat') return go('steam', (cmd === 'platform' ? 'p' : 'k') + b)
  const [mode, ...ids] = b.split('-')
  return go(
    'hire',
    [mode, ...ids.map((id) => s.pantry?.lots.find((l) => l.key === id && l.until > s.t)?.id || 0)].join('-')
  )
}
function command(s, ...args) {
  const q = s.cooking
  if (!q) return first(s, ...args)
  const p = Stove.replay(q)
  if (p.cell) return p.fed ? go('seal', q.id) : p.plugged ? go('feed', q.id) : go('plug')
  if (p.wash) {
    if (!p.wet) return go('wet')
    for (let i = 0; i < 4; i++) if (!(p.brushed & (1 << i))) return go('rub', i)
    return go('seal', q.id)
  }
  if (p.steam) {
    const i = p.slots.findIndex((v) => v < 2)
    if (i !== -1) return go(p.slots[i] ? 'load' : 'vent', i)
    if (!p.water) return go('pour', p.mark)
    if (!p.left) return p.covered ? go('cover') : go('seal', q.id)
    if (Stove.canTurn(p, q)) return p.covered ? go('cover') : go('turn')
    if (!p.covered) return go('cover')
    if (!p.fire) return go('flame', 1)
    return go('watch', Math.min(5, p.left))
  }
  const block = Stove.block(p)
  if (p.covered) return go('cover')
  if (block) return block.knife && !block.cut ? go('cut', 'thin') : go('drop', block.i)
  if (p.dirty) return go('scour')
  const tray = Stove.at(p, 'tray')
  const waiting =
    tray.every((l) => l.delicate) && !p.tap && Stove.at(p, 'pot').some((l) => Stove.need(l) - l.cooked > 7)
  if (tray.length && !waiting) {
    const l = tray.find((v) => v.oil) || tray.find((v) => !v.delicate) || tray[0]
    if (l.oil) return go('oil', l.e.grams - l.poured)
    return go(l.rinse ? 'rinse' : l.knife ? 'board' : 'drop', l.i)
  }
  if (!p.lined) return go('line')
  if (!p.water && !p.pan) return go('pour', p.mark)
  const pot = Stove.at(p, 'pot')
  if (!pot.length) return go('seal', q.id)
  if (pot.every(Stove.ready) && p.stirred) return p.fire ? go('flame', 0) : go('pack', 'all')
  if (!p.left) return go('extend')
  if (!p.fire) return go('flame', p.tap ? 1 : 2)
  return go('stir')
}
function visit(s, step, ...args) {
  for (let i = 0; i < 100; i++) {
    const action = command(s, ...args)
    s = step(s, ...action)
    if (!s || s.mode !== 'city' || !s.cooking) return s
  }
  throw Error('锅还在冒气')
}
function play(s, ...args) {
  if (s.cooking || !handles(s, ...args)) return W.step(s, ...args)
  const events = []
  let result
  visit(
    s,
    (before, ...cmd) => {
      result = W.step(before, ...cmd)
      events.push(...result.events)
      return result.error ? null : result.s
    },
    ...args
  )
  return { ...result, events }
}
module.exports = { handles, first, command, visit, play }
