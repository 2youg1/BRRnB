'use strict'
const { runtime } = require('./game.ts')
const { Ledger, Teller, W } = runtime
function handles(s, cmd, a) {
  return (
    (cmd === 'wallet' && ['draw', 'deposit'].includes(a)) ||
    (cmd === 'civic' && a === 'desk') ||
    (['borrow', 'repay'].includes(cmd) && ['desk', 'local'].includes(a))
  )
}
function command(s, cmd, a, b) {
  const p = s.tellerShift
  const input = (k, n) => (n === undefined ? ['teller', k] : ['teller', k, String(n)])
  if (!p) return input('number', { wallet: 'atm', borrow: 'loan', repay: 'pay', civic: 'civic' }[cmd])
  if (p.stage === 'slot') return input('insert')
  if (p.stage === 'key') {
    if (p.kind === 'atm') return input('mode', a)
    const digits = String(b)
    return p.digits === digits ? input('enter') : input('digit', digits[p.digits.length])
  }
  if (p.stage === 'verify') return input(p.kind === 'deposit' ? 'book' : 'release')
  if (p.stage === 'cash') return input('cash')
  if (p.stage === 'crease') return input('flatten')
  if (p.stage === 'stub') return input('tear')
  if (p.stage === 'card') return input('take')
  if (p.stage === 'ticket') return input('window', Teller.number(s).window)
  if (p.stage === 'signed') return input('stamp')
  if (p.stage === 'sealed') return input('lodge')
  if (p.stage === 'desk') {
    if (!p.amount) return input('amount', b ?? Ledger.quote(s.l, s.t).available / 100)
    if (!p.matched) {
      const q = Teller.term(s, p)
      return input(
        'match',
        Teller.slips(s, p).findIndex((d) => d.at === q.at && d.amount === q.amount)
      )
    }
  }
  const { online, picked, target, usingCoins } = Teller.count(s, p)
  if (online && !p.scanned && picked === target) return input('scan')
  if (usingCoins && !p.coins) return input('coins')
  if (picked === target) return input(p.stage === 'sort' ? 'feed' : 'sign')
  const left = Teller.reserve(s, p).map((n, i) => n - p.tray[i])
  const index = left.findIndex((n, i) => n && Teller.notes[i] <= target - picked)
  return index < 0
    ? input(
        'split',
        left.findIndex((n) => n)
      )
    : input('push', index)
}
function play(s, ...args) {
  if (!handles(s, ...args)) return W.step(s, ...args)
  const events = []
  for (let i = 0; i < 160; i++) {
    const r = W.step(s, ...command(s, ...args))
    events.push(...r.events)
    if (r.error || r.s.mode !== 'city' || !r.s.tellerShift) return { ...r, events }
    s = r.s
  }
  throw Error('还没拿到泽行回单')
}
module.exports = { handles, command, play }
