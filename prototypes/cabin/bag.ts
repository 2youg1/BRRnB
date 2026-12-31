import type { WorkshopScene } from './workshop.ts'
import type { Inventory } from './materials.ts'
import { art } from '../../src/aisle-art.ts'
import { personal, dryLabel, sipLabel } from '../../src/cabin/routine.ts'
import { icon } from './hud.ts'
import * as V from '../../src/cabin/layout.ts'
import { fasteners, profile } from '../../src/cabin/spans.ts'
import { shopIds, fastenerEntries, fastenerIds, supplies } from './materials.ts'

type TrayState = {
  base: V.FitPlan
  panel: string
  packing: V.FitPlan | null
  loaded: number
  own: boolean
  inventory: Inventory | null
  focusPin: number
  selected: number
  fumes: string
  reset: boolean
  notice: string
  info: string
  contents: WorkshopScene['contents']
  free: boolean
  memory: V.FitPlan | null
}
const drawings: Record<string, string> = {}
function draw(type: string) {
  if (drawings[type]) return drawings[type]
  const shop = shopIds[type] || fastenerIds[type] || (Object.hasOwn(supplies, type) ? type : null)
  if (shop) return (drawings[type] = art({ id: shop }, true))
  const dark = '#131928',
    iron = '#455471',
    silver = '#c0cad6',
    tan = '#bd8051',
    amber = '#edad53',
    white = '#ffefce',
    ink = '#20293b'
  let body = ''
  function box(x: number, y: number, w: number, h: number, c: string, border = true) {
    if (border)
      body +=
        '<rect x="' +
        (x - 1) +
        '" y="' +
        (y - 1) +
        '" width="' +
        (w + 2) +
        '" height="' +
        (h + 2) +
        '" fill="' +
        dark +
        '"/>'
    body += '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + c + '"/>'
  }
  const path = (d: string, c: string, w: number) => {
    body += '<path d="' + d + '" stroke="' + c + '" stroke-width="' + w + '" fill="none"/>'
  }
  const ring = (x: number, y: number, r: number, c: string) => {
    body += '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + c + '"/>'
  }
  if (type === 'boots') {
    for (const x of [3, 19]) {
      box(x + 4, 4, 9, 18, '79563e')
      box(x + 3, 4, 11, 4, '42342c')
      box(x + 1, 16, 12, 7, '865b38')
      box(x, 20, 14, 4, '5a4336')
      box(x, 24, 14, 3, iron)
      for (let j = 0; j < 3; j++) box(x + 3, 9 + 3 * j, 6, 1, 'ddb78b', false)
    }
  } else if (type === 'lamp') {
    box(13, 2, 10, 5, silver)
    box(10, 7, 16, 18, amber)
    box(12, 8, 12, 14, white, false)
    for (let x = 13; x < 25; x += 4) box(x, 7, 1, 16, tan, false)
    box(8, 6, 20, 3, iron)
    box(8, 22, 20, 5, iron)
    box(11, 24, 6, 1, amber, false)
  } else if (type === 'deck') {
    for (const x of [7, 25]) {
      box(x, 6, 3, 21, silver)
      path('M' + x + ' 26l6 -8', iron, 3)
    }
    box(2, 11, 32, 7, tan)
    box(3, 11, 30, 2, '#ebc594', false)
    box(9, 15, 13, 1, '#8e5535', false)
  } else if (type === 'pack') {
    box(4, 8, 28, 20, iron)
    box(7, 5, 5, 4, silver)
    box(24, 5, 5, 4, '#cd523c')
    box(6, 14, 24, 11, ink)
    box(8, 18, 7, 2, white, false)
    box(21, 18, 7, 2, amber, false)
    box(24, 15, 2, 8, amber, false)
  } else if (type === 'heater') {
    box(3, 7, 30, 20, '#847d6b')
    box(5, 10, 20, 14, dark)
    for (let y = 12; y < 24; y += 4) box(6, y, 18, 2, '#ff7d32', false)
    box(28, 9, 3, 4, white)
    box(28, 16, 3, 3, iron)
  } else if (['fan', 'vent', 'inlet'].includes(type)) {
    box(6, 4, 24, 24, iron)
    box(7, 5, 22, 21, '#97a1ab', false)
    box(9, 7, 18, 17, ink)
    if (type === 'fan') {
      ring(18, 15, 9, dark)
      for (let i = 0; i < 4; i++)
        body +=
          '<path d="M18 15l-6 -4l4 -4l3 1z" transform="rotate(' + i * 90 + ' 18 15)" fill="' + silver + '"/>'
      ring(18, 15, 3, amber)
    } else
      for (let i = 0; i < 4; i++)
        type === 'vent' ? box(9, 8 + i * 4, 18, 2, tan, false) : box(10 + 4 * i, 7, 2, 17, silver, false)
  } else {
    const color =
      { light: amber, heat: '#c95337', supply: '#efdeaa', motor: '#60b4bd', duct: '#a1aeca' }[type] || silver
    for (let i = 0; i < 3; i++) {
      ring(15, 14 + i * 3, 10, dark)
      ring(15, 14 + i * 3, 9, color)
      ring(15, 14 + i * 3, 6, dark)
      ring(15, 14 + i * 3, 5, ink)
    }
    path('M15 9C35 10 16 23 31 22', dark, 6)
    path('M15 9C35 10 16 23 31 22', color, 3)
    box(26, 19, 6, 6, iron)
    box(33, 20, 2, 1, white, false)
    box(33, 23, 2, 1, white, false)
  }
  return (drawings[type] =
    '<svg class="al-print" viewBox="0 0 36 32" shape-rendering="crispEdges" aria-hidden="true">' +
    body +
    '</svg>')
}

const yes = (b: boolean) => (b ? 'act' : '')
const btn = (code: string, text: string, cl = '', disabled = false) =>
  '<button data-do="' +
  code +
  '" class="' +
  cl +
  '"' +
  (disabled ? ' disabled' : '') +
  '>' +
  icon(code) +
  text +
  '</button>'
const meter = (n: number) => (n / 20).toFixed(2) + ' m'
const cm = (n: number) => n * 5 + ' cm'
const desc = (title: string, caption = '') =>
  '<div class="palm"><b>' + title + '</b><small>' + caption + '</small></div>'
const row = (...a: string[]) => '<div class="buttons">' + a.join('') + '</div>'
const group = (...a: string[]) => '<div class="satchel">' + a.join('') + '</div>'
function slot(action: string, type: string, name: string, qty: string, ratio = 1, picked = false, extra = '') {
  const empty = ratio <= 0
  return (
    '<button data-do="' +
    action +
    '" class="slot ' +
    (empty ? 'drained ' : '') +
    yes(picked) +
    '" title="' +
    name +
    '　' +
    qty +
    (extra ? ' · ' + extra : '') +
    '"><span class="pixel">' +
    draw(type) +
    '</span><strong>' +
    qty +
    '</strong><span class="slotname">' +
    name +
    '</span><i style="--fill:' +
    V.limit(100 * ratio, 0, 100) +
    '%"></i></button>'
  )
}
function hand(type: string, title: string, note: string) {
  return '<div class="holding"><span class="pixel">' + draw(type) + '</span>' + desc(title, note) + '</div>'
}
const metric = (a: string, n: string) =>
  btn('minus-' + a, '−', 'round') + '<b class="numeric">' + n + '</b>' + btn('plus-' + a, '＋', 'round')
export function tray(scene: WorkshopScene, ui: TrayState) {
  const { current, freight, energy, status, editing: o, circuit, choice } = scene
  const {
    base,
    panel,
    packing,
    loaded,
    own,
    inventory,
    focusPin,
    selected,
    fumes,
    reset,
    notice,
    info,
    contents,
    free,
  } = ui
  const parts = contents.byId
  let html = '',
    actions = '',
    hint = '',
    title = '',
    fault = notice || status
  if (loaded && panel !== 'goods' && panel !== 'cargo') {
    html = desc(loaded + ' 笼在车上', '卸下货笼才有地方施工。')
    actions = btn('tab-cargo', '查看货物', 'gold')
  } else if (panel === 'daily') {
    const w = scene.water,
      mug = V.one(current, 'mug'),
      flask = V.one(current, 'flask')
    const labels = {
      mug: w.serving ? w.serving + ' ml' : sipLabel(w),
      flask: w.left + ' ml',
      boots: dryLabel(w.wet),
    }
    html = group(
      ...personal
        .filter((t): t is V.FitType => Object.hasOwn(V.types, t))
        .map((t) => {
          const active = V.one(current, t)
          const count = t === 'boots' ? 1 : Math.min(1, parts[shopIds[t]].total)
          return slot(
            active ? 'edit-' + active.id : 'new-' + t,
            t,
            V.types[t].name,
            active ? (active.z ? '离地 ' + active.z * 5 + ' cm' : V.faces[active.f]) : '×' + count,
            active ? 0 : count
          )
        })
    )
    html += desc(
      '保温瓶 · ' + w.left + ' ml',
      w.serving ? '碗里 ' + labels.mug + '　' + Math.round(w.tea) + '°C' : '搪瓷小碗 · 空'
    )
    if (mug && flask && !w.serving) actions += btn('drink-fill', '倒一碗', 'gold', !w.left)
    if (mug && w.serving) actions += btn('drink-empty', '倒掉') + btn('drink-sip', '喝一口', 'gold', w.tea > 56)
    if (V.one(current, 'boots')) html += desc(labels.boots, w.melt > 1 ? '鞋底沾雪' : '')
    title = '随身'
  } else if (panel === 'parts') {
    if (!o) {
      html = group(
        ...[...V.names.filter((t) => !personal.includes(t)), 'pack' as const].map((t) => {
          const pack = t === 'pack',
            q = t === 'quilt',
            type = pack ? { name: '驻车电池', limit: 1 } : V.types[t]
          const n = pack ? Number(current.pack) : current.items.filter((x) => x.t === t).length
          const count = t === 'strip' || t === 'cell' ? parts[shopIds[t]].total : type.limit
          const left = Math.max(0, count - n)
          const extra = t === 'strip' ? '1.5 m' : t === 'cell' ? '180 Wh' : ''
          const label = q
            ? ((2000 - V.area(current)) / 400).toFixed(2) + ' m²'
            : (extra ? extra + '　' : '') + '×' + left
          return slot(
            pack ? 'pack' : 'new-' + t,
            t,
            type.name,
            label,
            q ? Math.min(left, 1 - V.area(current) / 2000) : left / Math.max(1, count),
            false,
            n ? '已用 ' + n + ' 件' : ''
          )
        })
      )
      title = own ? '自备背包' : '试装背包'
      hint = ''
      if (current.items.length || current.pack) actions += btn('reset', reset ? '确认重开' : '重开试装')
      actions += btn('installed', '车上 ' + (current.items.length + Number(current.pack)) + ' 件')
    } else {
      const existing = V.item(base, o.id),
        [w, d] = V.dimensions(o)
      const dim = w * 5 + ' × ' + d * 5 + ' cm'
      const needed = energy.lines.find((l) => l.key === 'supply')?.length
      const note =
        o.t === 'quilt'
          ? '还剩 ' + Math.max(0, (2000 - V.area(current)) / 400).toFixed(2) + ' m²'
          : o.t === 'strip'
            ? needed
              ? '用线 ' + meter(needed) + ' / 1.50 m'
              : '自带 1.50 m 软线'
            : dim
      const handle = hand(o.t, V.title(o), note)
      const a = []
      if (o.t === 'deck' || o.t === 'quilt') {
        a.push(row(metric('a', '长 ' + cm(w)), metric('b', (o.t === 'deck' ? '深 ' : '宽 ') + cm(d))))
        hint = o.t === 'quilt' ? ((o.a * o.b) / 400).toFixed(2) + ' m²' : ''
      } else if (V.movable(o.t)) {
        if (o.t !== 'mat' || o.fold) a.push(btn('turn', '旋转'))
        if (o.t === 'mat') a.push(btn('head', '床头换向'), btn('fold', o.fold ? '铺开' : '折三层'))
        const levels = V.supports(base, o)
        if (levels.length > 1 || o.z)
          for (const z of levels) a.push(btn('level-' + z, z ? '架高 ' + cm(z) : '落地', yes(o.z === z)))
        hint =
          o.t === 'mat'
            ? '床头靠' + ['前壁', '左壁', '尾门', '右壁'][o.turn] + '　·　' + (o.fold ? '折好厚 30 cm' : '已铺开')
            : o.z
              ? '离地 ' + cm(o.z)
              : ''
      } else if (o.t === 'strip') {
        const feed = energy.lines.find((l) => l.key === 'supply')
        if (V.one(current, 'cell')) a.push(btn('free', free ? '拉线去接' : '暂不插电', yes(free)))
        if (feed?.short) a.push(btn('tug', '再拽一下', 'pull'))
        hint = feed?.length
          ? '走线 ' +
            meter(feed.length) +
            '　·　' +
            (feed.short ? '插头够不到了' : '余线 ' + meter(30 - feed.length))
          : '未插电'
      }
      const level = V.setting(o)
      if (level !== undefined) {
        a.push(
          btn(
            'switch',
            o.t === 'heater' ? ['关闭', '低档 · 114 W', '高档 · 210 W'][level] : level ? '开' : '关',
            yes(level > 0)
          )
        )
      }
      html = handle + row(...a)
      title = '手里拿着'
      if (existing) actions += btn('take', '收回背包')
      actions +=
        btn('cancel', '放回') +
        btn('apply', existing ? '放好' : o.t === 'quilt' ? '贴上' : '放在这里', 'gold', !!status)
    }
  } else if (panel === 'installed') {
    title = '已装上车'
    hint = ''
    html = group(
      ...current.items.map((o) => slot('edit-' + o.id, o.t, V.title(o), V.faces[o.f])),
      current.pack ? slot('pack', 'pack', '驻车电池', '车架') : ''
    )
    if (!current.items.length && !current.pack) html = desc('空货厢', '整个空间都留给你。')
    actions = btn('tab-parts', '打开背包', 'gold')
  } else if (panel === 'links') {
    if (!circuit) {
      title = '随设备的线管'
      hint = energy.issue || '排风通畅　·　储能箱出力 ' + energy.load + ' W'
      html = group(
        ...Object.entries(V.circuits).map(([k, [, to, name, max]]) => {
          const l = energy.lines.find((o) => o.key === k)
          const enough = V.one(current, to)
          return slot(
            'wire-' + k,
            k,
            name,
            l
              ? current.links[l.key]?.feed === 'strip' && !energy.strip
                ? '未供电'
                : '已接'
              : enough
                ? meter(max)
                : '缺设备',
            l ? 0 : enough ? 1 : 0
          )
        })
      )
      actions = btn('tab-goods', '打开工具袋')
    } else {
      const k = circuit,
        l = energy.lines.find((r) => r.key === k),
        max = V.circuits[k][3]
      if (!l || !choice) throw Error('没有正在编辑的线路')
      const pins = choice.pins,
        pin = pins[focusPin],
        used = l.length || 0
      const mount = l.clamps?.find((c) => c.pinIndex === focusPin)
      const spec = profile(k, choice.rigid)
      const lead = k === 'supply'
      const feed = k === 'light' || k === 'motor'
      html = hand(k, spec.name, meter(used) + ' / ' + meter(max))
      html += group(
        ...fastenerEntries
          .filter(([id]) => (choice.rigid ? id === 'screw' : id !== 'screw'))
          .map(([id, code]) => {
            const b = parts[code]
            return slot(
              'fix-' + id,
              id,
              fasteners[id].name,
              b.amount,
              b.left / Math.max(1, b.total),
              id === (choice.rigid ? 'screw' : pin?.fix || choice.fix),
              b.note
            )
          })
      )
      const changes = []
      if (feed)
        changes.push(
          btn(
            'feed-' + (choice.feed === 'strip' ? 'cell' : 'strip'),
            choice.feed === 'strip' ? '接储能箱' : '接插排'
          )
        )
      if (!lead)
        changes.push(
          btn(choice.rigid ? 'soft' : 'hard', choice.rigid ? '换软段' : k === 'duct' ? '换硬管' : '套硬槽')
        )
      if (pin) changes.push(btn('pin-all', '改整段'))
      if (pins.length) changes.push(btn('unpin', '退一扣'), btn('clear', '清空'))
      if (l.short) changes.push(btn('tug', '再拽一下', 'pull'))
      html +=
        '<div class="fitting">' +
        row(metric('gap', choice.gap ? '间距 ' + cm(choice.gap) : lead && !pins.length ? '直接拉线' : '仅转角')) +
        row(...changes) +
        '</div>'
      title = pin ? '第 ' + (focusPin + 1) + ' 个扣' : l.name
      hint =
        (l.clamps?.length || 0) +
        ' 处固定　·　下垂 ' +
        Math.round((l.drop || 0) * 5) +
        ' cm' +
        (pin && mount
          ? '　·　承重 ' + mount.load + ' g / ' + fasteners[choice.rigid ? 'screw' : pin.fix].load + ' g'
          : '')
      if (base.links[k]) actions += btn('unplug', '拆线')
      actions += btn('cancel', '放回') + btn('apply', k === 'duct' ? '接好风管' : '接好线路', 'gold', !!status)
    }
  } else if (panel === 'goods') {
    title = own ? '自备工具袋' : '试装工具袋'
    html = group(
      ...contents.parts
        .filter((p) => !['d17', 'd91', 'd10', 'd32'].includes(p.id))
        .map((p) => {
          const tool = !p.kind
          const n = tool ? '×' + p.total : p.amount
          return slot(
            'info-' + p.id,
            p.id,
            p.name,
            n,
            tool ? Number(p.total > 0) : p.left / Math.max(1, p.total),
            info === p.id,
            p.note
          )
        })
    )
    const item = parts[info]
    hint = item
      ? item.name + '　·　' + item.note + (item.kind ? '　·　用掉 ' + (item.total - item.left) + ' 处' : '')
      : inventory
        ? '已读入自备物资'
        : ''
    if (inventory) actions += btn('forget', '移除') + btn(own ? 'loan' : 'owned', own ? '用试装包' : '用自备包')
    actions += btn('import', inventory ? '换存档' : '读入存档', 'gold')
  } else if (panel === 'rest') {
    const p = V.condition(current, [0, 0, 0], fumes),
      n = V.night(current, fumes)
    title = '22:00 — 06:00'
    const wind = row(
      ...['none', 'L', 'R'].map((f, i) =>
        btn('wind-' + f, ['无尾气', '左侧尾气', '右侧尾气'][i], yes(fumes === f))
      )
    )
    html = desc('关门试住', p.issue || '进排风通畅') + wind
    if (n.hours) {
      html +=
        '<div class="strip">' +
        n.hours
          .map((v, i) => '<span>' + v + '°<small>' + String((i + 23) % 24).padStart(2, '0') + '</small></span>')
          .join('') +
        '</div>'
      html += desc('天亮还剩 ' + (n.wh + n.pack) + ' Wh', n.notes.at(-1))
      hint = n.notes.slice(0, -1).join('')
    } else fault = n.error
    actions = btn('sleep', '关门试住', 'gold', !!n.error)
  } else if (panel === 'cargo') {
    title = loaded ? '已装 ' + loaded + ' 笼' : packing ? '收车预演' : '从尾门试推'
    if (!loaded) {
      html =
        desc('明早拉几笼', '每笼 80 × 120 × 110 cm') +
        row(...[1, 2, 3, 4].map((n) => btn('count-' + n, n + ' 笼', yes(selected === n))))
      if (packing) {
        html += desc('装货空间　' + V.cargo(base).capacity + ' → ' + freight.capacity + ' 笼', '')
        actions = row(btn('cancel', '取消'), btn('stow', '照此收车', 'gold', !!status))
      } else {
        html += row(
          btn('preview', '预演收车', '', !current.items.length),
          ui.memory ? btn('restore', '照旧铺回') : ''
        )
        if (current.water?.serving) fault = '碗里还有水'
        actions = btn(
          'load',
          '装上 ' + selected + ' 笼',
          'gold',
          freight.capacity < selected || !!current.water?.serving
        )
      }
      hint =
        freight.capacity >= selected
          ? '空位 ' + freight.capacity + ' 笼'
          : '还差 ' +
            (selected - freight.capacity) +
            ' 笼。路上有' +
            [...new Set(freight.blockers.map((o) => o.name))].join('、')
    } else {
      html = desc('货物已就位', '80 × 120 × 110 cm　× ' + loaded)
      actions = btn('unload', '卸下 ' + loaded + ' 笼', 'gold')
      hint = ''
    }
  }
  return { html, actions, title, hint, fault }
}
