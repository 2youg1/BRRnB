import { one, routes, stock } from '../../src/cabin/layout.ts'

export const supplies = {
  d10: ['保温瓶', '只', null, 1],
  d32: ['搪瓷小碗', '只', null, 1],
  d17: ['储能箱', '台', null, 1],
  d91: ['带线插排', '块', null, 1],
  d76: ['普通胶带', '卷', 'tape', 24],
  d92: ['电工胶带', '卷', 'electric', 20],
  d93: ['加厚布基胶带', '卷', 'cloth', 16],
  d77: ['小捆扎带', '组', 'tie', 6],
  d98: ['螺钉', '包', 'screw', 36],
  d99: ['线卡', '包', 'clip', 30],
  d100: ['金属管箍', '对', 'clamp', 2],
  d101: ['管托架', '副', 'bracket', 1],
  d94: ['两用螺丝刀', '把'],
  d95: ['尖嘴钳', '把'],
  d96: ['钢卷尺', '把'],
  d97: ['小锤', '把'],
}
export const shopIds = {
  mug: 'd32',
  flask: 'd10',
  cell: 'd17',
  strip: 'd91',
  mat: 'mat',
  bin: 'd04',
  quilt: 'd75',
}
export const roll = (kind) => ['tape', 'electric', 'cloth'].includes(kind)
export const fastenerIds = Object.fromEntries(
  Object.entries(supplies)
    .filter(([, p]) => p[2])
    .map(([id, p]) => [p[2], id])
)
export function readInventory(s) {
  if (s?.schema_version !== 1 || s.hero !== '享平' || !Number.isSafeInteger(s.t)) throw Error()
  const goods = s.provisions?.goods ?? {}
  if (typeof goods !== 'object' || Array.isArray(goods)) throw Error()
  const owned = {}
  for (const id of Object.keys(supplies)) {
    const n = Object.hasOwn(goods, id) ? goods[id]?.qty : 0
    if (!Number.isSafeInteger(n) || n < 0 || n > 10000) throw Error()
    owned[id] = id === 'd10' && s.items?.flask ? Math.max(1, n) : n
  }
  return owned
}
export function scrap(used, before, after) {
  const waste = { ...used }
  const mounts = (lines) =>
    lines.flatMap((l) =>
      (l.clamps || [])
        .filter((c) => roll(c.kind) || c.kind === 'tie')
        .map((c) => [c.kind, l.key, ...c.at.map((v) => Math.round(v * 100))].join('/'))
    )
  const kept = mounts(after)
  for (const k of mounts(before)) {
    const i = kept.indexOf(k)
    if (i >= 0) kept.splice(i, 1)
    else {
      const kind = k.split('/')[0]
      waste[kind] = (waste[kind] || 0) + 1
    }
  }
  return waste
}
export function bill(s, inventory, lines = routes(s), spent = {}) {
  const { counts } = stock(lines)
  counts.screw = (counts.screw || 0) + (counts.clamp || 0) + (counts.bracket || 0)
  const tools = {
    d10: !!one(s, 'flask'),
    d32: !!one(s, 'mug'),
    d17: !!one(s, 'cell'),
    d91: !!one(s, 'strip'),
    d94: !!counts.screw,
    d95: lines.some((l) => l.key !== 'duct' && l.key !== 'supply'),
    d96: lines.some((l) => l.key !== 'supply') || !!one(s, 'deck') || !!one(s, 'quilt'),
    d97: !!counts.clip,
  }
  const parts = Object.entries(supplies).map(([id, [name, unit, kind, size = 1]]) => {
    const used = kind ? counts[kind] || 0 : Number(tools[id])
    const gone = spent[kind] || 0
    const have = inventory ? inventory[id] : id === 'd100' ? 4 : id === 'd101' ? 3 : 1
    const total = have * size
    const left = total - used - gone
    const missing = Math.max(0, -left)
    const label = (n) => (roll(kind) ? (n * 0.1).toFixed(1) + ' m' : '×' + n)
    const amount = label(Math.max(0, left))
    const note = kind
      ? roll(kind)
        ? '每处剪下 10 cm，拆除后作废'
        : kind === 'tie'
          ? '每组 6 条，拆除后作废'
          : '拆下可收回'
      : id === 'd91'
        ? '三位 · 自带 1.50 m 软线'
        : id === 'd17'
          ? '180 Wh 独立电源'
          : '可重复使用'
    return {
      id,
      name,
      kind,
      unit,
      have,
      used,
      total,
      left,
      missing,
      note,
      amount,
      shortage: name + ' ' + label(missing),
    }
  })
  const short = parts.filter((p) => p.missing)
  const message = short.length ? '包里还缺 ' + short.map((p) => p.shortage).join('、') : ''
  return { parts, short, message, byId: Object.fromEntries(parts.map((p) => [p.id, p])) }
}
