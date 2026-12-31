import type { WorldState as State, WorldEvent, WorldCommand as Command } from '../src/core'
import { runtime } from './game.ts'
const { Ledger, Teller, W } = runtime
function handles(s: State, ...[cmd, a]: Command) {
  return (
    (cmd === 'wallet' && ['draw', 'deposit'].includes(a)) ||
    (cmd === 'civic' && a === 'desk') ||
    ((cmd === 'borrow' || cmd === 'repay') && ['desk', 'local'].includes(a))
  )
}
function command(s: State, ...[cmd, a, b]: Command): Command {
  if (cmd !== 'wallet' && cmd !== 'borrow' && cmd !== 'repay' && cmd !== 'civic') throw Error('没有这项柜台服务')
  const p = s.tellerShift
  const input = (k: string, n?: number | string): Command =>
    n === undefined ? ['teller', k] : ['teller', k, String(n)]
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
  if (p.entry !== undefined) throw Error('交易已经完成')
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
function play(s: State, ...args: Command) {
  if (!handles(s, ...args)) return W.step(s, ...args)
  const events: WorldEvent[] = []
  for (let i = 0; i < 160; i++) {
    const r = W.step(s, ...command(s, ...args))
    events.push(...r.events)
    if (r.error || r.s.mode !== 'city' || !r.s.tellerShift) return { ...r, events }
    s = r.s
  }
  throw Error('还没拿到泽行回单')
}
export { handles, command, play }
