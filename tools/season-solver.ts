import assert from 'node:assert/strict'
import type { Task } from '../src/tasks'
type Prompt = Pick<Task, 'mode' | 'prompt' | 'ref' | 'items'>
type Card = Task['items'][number]
type Predicate = (card: Card) => boolean
export default function solve({ mode, prompt: p, ref: r, items: a }: Prompt): number {
  const nums = (s: string) => (s.match(/-?\d+(?:\.\d+)?/g) || []).map(Number)
  const get = (s: string) => nums(s)[0],
    time = (s: string) => get(s) * 60 + nums(s)[1] + (s.includes('次日') ? 1440 : 0)
  const val = (x: Card) => {
    assert.ok(typeof x.n === 'number', mode)
    return x.n
  }
  const pick = (fn: Predicate) => a.findIndex(fn)
  const by = (fn: (card: Card) => number, cond: Predicate = () => true) =>
    a.indexOf(a.filter(cond).sort((x, y) => fn(x) - fn(y))[0])
  const code = (n: Card['n']) => {
    if (Array.isArray(n)) return n.join(',')
    assert.ok(typeof n !== 'object', mode)
    return String(n)
  }
  const eq = (n: Card['n']) => pick((x) => code(x.n) === code(n))
  const rev = (s: string) => [...s].reverse().join('')
  const L = r && 'label' in r ? r.label : ''
  const n = r && 'n' in r ? r.n : undefined
  switch (mode) {
    case 'gauge':
    case 'coldbox': {
      const [lo, hi] = nums(L)
      return pick((x) => (get(x.label) >= lo && get(x.label) <= hi) !== p.includes('超出'))
    }
    case 'scale':
    case 'topup':
      assert.ok(r && 'hint' in r, mode)
      return eq(get(L) - get(r.hint))
    case 'linen':
    case 'clasp':
    case 'emptycage':
    case 'defect':
      return pick((x) => !!x.n)
    case 'window':
      assert.ok(r && 'labels' in r, mode)
      return eq(r.row[4 - r.row.indexOf(-1)])
    case 'pair':
      assert.ok(r && 'hint' in r, mode)
      return pick((x) => x.label !== L && x.hint === r.hint)
    case 'dispatch':
      return by(
        (x) => time(x.hint) * (p.includes('最早') ? 1 : -1),
        (x) => p.includes('去' + x.label + '的车')
      )
    case 'rubbing': {
      assert.ok(typeof n === 'string', mode)
      const rows = n.match(/.../g)
      assert.ok(rows, mode)
      return eq((p.includes('上下') ? rows.reverse() : rows.map(rev)).join(''))
    }
    case 'banquet': {
      const side = p.match(/主桌(.)边/)
      assert.ok(side, mode)
      return pick((x) => x.label === '主桌') + [-1, 1, -3, 3]['左右上下'.indexOf(side[1])]
    }
    case 'paper':
    case 'bands':
    case 'padding':
      assert.ok(n !== undefined, mode)
      return eq(n)
    case 'snow':
      return pick((x) => x.aria.includes('校车') && x.aria.includes('雪堆'))
    case 'tags':
      return pick((x) => x.label + ' · ' + code(x.n) === L)
    case 'lights':
      assert.ok(r && 'aim' in r, mode)
      return r.aim - r.step
    case 'transfer':
      return by(val, (x) => val(x) >= time(L) + get(p))
    case 'bundle':
      return eq(get(L) - get(p))
    case 'rosette':
    case 'rotatebox':
      assert.ok(typeof n === 'number', mode)
      return eq((n + (p.includes('逆') ? 3 : 1)) % 4)
    case 'voucher':
      return eq(get(L) - nums(p).reduce((a, v) => a + v, 0))
    case 'seats':
      return pick((x) => (p.includes('左') ? code(x.n).slice(0, 2) : code(x.n).slice(2)) === '00')
    case 'formation': {
      const [x, y, z] = nums(L)
      return pick((v) => v.label === (p.includes('另一头') ? [z, y, x] : [z, x, y]).join(' · '))
    }
    case 'porthole':
      return pick((x) => code(x.n).split('1').length - 1 === get(p) + (p.includes('多') ? 1 : -1))
    case 'bookcart': {
      const [u, v] = L.split(' – ').map(time)
      return pick((x) => val(x) >= u && val(x) + get(p) <= v)
    }
    case 'slides':
      return pick((x) => get(x.label) === get(L) && x.n === nums(L)[1] + (p.includes('前') ? -1 : 1))
    case 'orchard':
      return by((x) => code(x.n).split('1').length * (p.includes('果酱') ? -1 : 1))
    case 'letters':
      return pick((x) => x.label === (p.includes('背贴') ? rev(L) : L))
    case 'entry':
      return pick((x) => L === x.label + ' · A ' + code(x.n))
    case 'patrol':
      return pick((x) => !!x.n && !p.includes(x.label))
    case 'keys':
      assert.ok(r && 'row' in r, mode)
      return r.row.findIndex((item) => item === '空')
    case 'manifest':
    case 'collection':
      return pick((x) => x.label + ' · ' + x.hint === L)
    case 'switchyard':
      assert.ok(n && typeof n === 'object' && 'ties' in n, mode)
      return n.ties.reduce((col, bar) => (col === bar ? col + 1 : col === bar + 1 ? col - 1 : col), n.start)
    case 'clearance':
      return by(val, (x) => val(x) >= get(L))
    case 'checkpoint':
      return by(
        (x) => time(x.hint),
        (x) => L.startsWith(x.label) && time(x.hint) >= time(L)
      )
    case 'unload':
      return pick((x) => code(x.n).includes('0'.repeat(get(L))))
    case 'shelffit':
      assert.ok(Array.isArray(n), mode)
      return eq(n.map((n) => 4 - n))
    case 'batching':
      return by(
        (x) => get(x.hint),
        (x) => x.label === L
      )
    case 'barcode':
      assert.ok(typeof n === 'string', mode)
      return eq(rev(n))
    case 'shortlist':
      return pick((x) => !nums(L).includes(val(x)))
    case 'count':
      return eq(get(p))
    case 'lots':
      return by((x) => val(x) * (p.includes('大到小') ? -1 : 1))
    case 'rack':
      return pick((x) => p.includes(x.label + x.hint))
    case 'park':
      assert.ok(r && 'closed' in r, mode)
      return 2 - r.row.indexOf(get(p))
    case 'dock':
      assert.ok(r && 'crate' in r, mode)
      return eq(r.crate)
    case 'sign':
      return pick((x) => x.label === L)
  }
  throw Error('unknown task ' + mode)
}
