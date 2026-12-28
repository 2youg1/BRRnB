'use strict'
module.exports = ({ mode, prompt: p, ref: r, items: a }) => {
  const nums = (s) => (s.match(/-?\d+(?:\.\d+)?/g) || []).map(Number)
  const get = (s) => nums(s)[0],
    time = (s) => get(s) * 60 + nums(s)[1] + (s.includes('次日') ? 1440 : 0)
  const val = (x) => x.n,
    label = (x) => x.label
  const pick = (fn) => a.findIndex(fn)
  const by = (fn, cond = () => true) => a.indexOf(a.filter(cond).sort((x, y) => fn(x) - fn(y))[0])
  const eq = (n) => pick((x) => String(x.n) === String(n))
  const rev = (s) => [...s].reverse().join('')
  const L = r?.label || ''
  switch (mode) {
    case 'gauge':
    case 'coldbox': {
      const [lo, hi] = nums(L)
      return pick((x) => (get(x.label) >= lo && get(x.label) <= hi) !== p.includes('超出'))
    }
    case 'scale':
    case 'topup':
      return eq(get(L) - get(r.hint))
    case 'linen':
    case 'clasp':
    case 'emptycage':
    case 'defect':
      return pick((x) => !!x.n)
    case 'window':
      return eq(r.row[4 - r.row.indexOf(-1)])
    case 'pair':
      return pick((x) => x.label !== L && x.hint === r.hint)
    case 'dispatch':
      return by(
        (x) => time(x.hint) * (p.includes('最早') ? 1 : -1),
        (x) => p.includes('去' + x.label + '的车')
      )
    case 'rubbing': {
      const rows = r.n.match(/.../g)
      return eq((p.includes('上下') ? rows.reverse() : rows.map(rev)).join(''))
    }
    case 'banquet':
      return pick((x) => x.label === '主桌') + [-1, 1, -3, 3]['左右上下'.indexOf(p.match(/主桌(.)边/)[1])]
    case 'paper':
    case 'bands':
    case 'padding':
      return eq(r.n)
    case 'snow':
      return pick((x) => x.aria.includes('校车') && x.aria.includes('雪堆'))
    case 'tags':
      return pick((x) => x.label + ' · ' + x.n === L)
    case 'lights':
      return r.aim - r.step
    case 'transfer':
      return by(val, (x) => x.n >= time(L) + get(p))
    case 'bundle':
      return eq(get(L) - get(p))
    case 'rosette':
    case 'rotatebox':
      return eq((r.n + (p.includes('逆') ? 3 : 1)) % 4)
    case 'voucher':
      return eq(get(L) - nums(p).reduce((a, v) => a + v, 0))
    case 'seats':
      return pick((x) => (p.includes('左') ? x.n.slice(0, 2) : x.n.slice(2)) === '00')
    case 'formation': {
      const [x, y, z] = nums(L)
      return pick((v) => v.label === (p.includes('另一头') ? [z, y, x] : [z, x, y]).join(' · '))
    }
    case 'porthole':
      return pick((x) => x.n.split('1').length - 1 === get(p) + (p.includes('多') ? 1 : -1))
    case 'bookcart': {
      const [u, v] = L.split(' – ').map(time)
      return pick((x) => x.n >= u && x.n + get(p) <= v)
    }
    case 'slides':
      return pick((x) => get(x.label) === get(L) && x.n === nums(L)[1] + (p.includes('前') ? -1 : 1))
    case 'orchard':
      return by((x) => x.n.split('1').length * (p.includes('果酱') ? -1 : 1))
    case 'letters':
      return pick((x) => x.label === (p.includes('背贴') ? rev(L) : L))
    case 'entry':
      return pick((x) => L === x.label + ' · A ' + x.n)
    case 'patrol':
      return pick((x) => x.n && !p.includes(x.label))
    case 'keys':
      return r.row.indexOf('空')
    case 'manifest':
    case 'collection':
      return pick((x) => x.label + ' · ' + x.hint === L)
    case 'switchyard':
      return r.n.ties.reduce((col, bar) => (col === bar ? col + 1 : col === bar + 1 ? col - 1 : col), r.n.start)
    case 'clearance':
      return by(val, (x) => x.n >= get(L))
    case 'checkpoint':
      return by(
        (x) => time(x.hint),
        (x) => L.startsWith(x.label) && time(x.hint) >= time(L)
      )
    case 'unload':
      return pick((x) => x.n.includes('0'.repeat(get(L))))
    case 'shelffit':
      return eq(r.n.map((n) => 4 - n))
    case 'batching':
      return by(
        (x) => get(x.hint),
        (x) => x.label === L
      )
    case 'barcode':
      return eq(rev(r.n))
    case 'shortlist':
      return pick((x) => !nums(L).includes(x.n))
    case 'count':
      return eq(get(p))
    case 'lots':
      return by((x) => x.n * (p.includes('大到小') ? -1 : 1))
    case 'rack':
      return pick((x) => p.includes(x.label + x.hint))
    case 'park':
      return 2 - r.row.indexOf(get(p))
    case 'dock':
      return eq(r.crate)
    case 'sign':
      return pick((x) => label(x) === L)
  }
  throw Error('unknown task ' + mode)
}
