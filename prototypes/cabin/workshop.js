import { playback, folded, foldPath, foldRoom } from '../../src/cabin/motion.ts'
import { personal, initial, drink, center, distance, dryLabel, sipLabel } from '../../src/cabin/routine.ts'
import { shopIds } from './materials.js'
import { controls, icon } from './hud.js'
import { tray } from './bag.js'
import { bill, readInventory, scrap } from './materials.js'
import * as V from '../../src/cabin/layout.ts'
import { wiring } from '../../src/cabin/spans.ts'
const $ = (id) => document.getElementById(id)
const btn = (code, text, cl = '') =>
  '<button data-do="' + code + '" class="' + cl + '">' + icon(code) + text + '</button>'
const yes = (b) => (b ? 'act' : '')
const storage = 'brrnb.cabin.lab.4'
const fresh = () => ({ plan: V.empty(), memory: null, loaded: 0, spent: {} })

function check(plan) {
  const error = V.validate(plan)
  if (error) return error
  const lines = V.routes(plan)
  return lines.find((l) => l.error)?.error || ''
}
function overnight() {
  let plan = V.empty()
  for (const t of [
    'mat',
    'cell',
    'quilt',
    'lamp',
    'heater',
    'strip',
    'inlet',
    'fan',
    'vent',
    'bin',
    'boots',
    'flask',
    'mug',
  ]) {
    const item = V.create(plan, t, 'L')
    if (t === 'bin') Object.assign(item, { u: 6, v: 18 })
    if (t === 'flask' || t === 'mug') Object.assign(item, { u: t === 'mug' ? 11 : 7, v: 20, z: 7 })
    plan = V.put(plan, item)
  }
  plan.pack = true
  for (const id of Object.keys(V.circuits)) plan.links[id] = wiring(id)
  plan.links.light.feed = 'strip'
  plan.links.motor.feed = 'strip'
  const error = check(plan)
  if (error) throw Error(error)
  return { ...fresh(), plan }
}
function restore() {
  try {
    const value = JSON.parse(localStorage.getItem(storage))
    if (
      value &&
      value.spent &&
      Object.values(value.spent).every((n) => Number.isSafeInteger(n) && n >= 0) &&
      !check(value.plan) &&
      (!value.memory || !check(value.memory)) &&
      Number.isInteger(value.loaded) &&
      value.loaded >= 0 &&
      value.loaded <= V.cargo(value.plan).capacity
    )
      return value
  } catch {}
  return fresh()
}
export function createWorkshop({
  demo = false,
  canvas,
  change,
  pick,
  inside,
  resize,
  leaves,
  doors,
  look,
  orient,
  tug,
  lying,
  sound,
}) {
  controls()
  let saved = demo ? overnight() : restore(),
    panel = 'parts',
    face = 'F',
    editing = null,
    circuit = '',
    choice = null,
    packing = null,
    notice = '',
    reset = false
  let tick = 0,
    trial = null,
    inventory = null,
    own = false,
    info = '',
    free = false
  let blockers = [],
    overview = false,
    returnPanel = 'parts',
    toastHandle
  let open = false,
    snapshot,
    selected = 3,
    fumes = 'none',
    local = true,
    handle = null,
    focusPin = -1,
    hover = [26, 16]
  const past = [],
    future = []
  const plan = () => saved.plan
  function save() {
    if (demo) return
    try {
      localStorage.setItem(storage, JSON.stringify(saved))
      local = true
    } catch {
      local = false
    }
  }
  function clean() {
    blockers = []
    editing = null
    circuit = ''
    choice = null
    packing = null
    reset = false
    notice = ''
    focusPin = -1
    info = ''
    free = false
  }
  function commit(state, note) {
    const lines = V.routes(state.plan)
    if (state.spent === saved.spent) state.spent = scrap(saved.spent, V.routes(plan()), lines)
    const error = check(state.plan) || bill(state.plan, own ? inventory : null, lines, state.spent).message
    if (error) {
      notice = error
      return
    }
    past.push(saved)
    if (past.length > 60) past.shift()
    future.length = 0
    saved = state
    clean()
    save()
    notice = note
  }
  function moveHistory(back) {
    const stack = back ? past : future
    if (stack.length) {
      ;(back ? future : past).push(saved)
      saved = stack.pop()
      clean()
      save()
      if (own && bill(plan(), inventory, undefined, saved.spent).message) {
        own = false
        notice = '恢复的布置需要借料，已切回工坊试装。'
      }
      if (saved.loaded) panel = 'cargo'
    }
  }
  function useFace(f) {
    overview = false
    face = f
    hover = [26, 16]
    orient(f)
  }
  function show(tab = 'parts', id = 0) {
    open = true
    trial = null
    tick = 0
    clean()
    document.body.classList.remove('still')
    document.body.classList.add('building')
    panel = saved.loaded ? 'cargo' : tab
    useFace(panel === 'links' ? 'L' : 'F')
    if (!id && panel !== 'links') {
      overview = true
      orient('C')
    }
    if (id && !saved.loaded && V.item(plan(), id)) pickItem(V.item(plan(), id))
    resize()
    render(true)
    canvas.focus({ preventScroll: true })
  }
  function close(night = false) {
    handle = null
    touches.clear()
    trial = night ? V.night(plan(), fumes) : null
    clean()
    open = false
    document.body.classList.remove('building')
    if (night) doors(false)
    inside(night)
    resize()
    render()
    canvas.focus({ preventScroll: true })
  }
  function pickItem(o) {
    if (saved.loaded) {
      notice = '先卸货再挪动。'
      panel = 'cargo'
      return
    }
    clean()
    panel = 'parts'
    returnPanel = personal.includes(o.t) ? 'daily' : 'parts'
    editing = { ...o }
    free = o.t === 'strip' && !!V.item(plan(), o.id) && !plan().links.supply
    if (overview && o.f === 'F') face = 'F'
    else if (face !== o.f || overview) useFace(o.f)
  }
  function create(t) {
    if (saved.loaded) {
      panel = 'cargo'
      notice = '请先卸货。'
      return
    }
    const s = plan(),
      kind = V.types[t]
    const items = s.items.filter((x) => x.t === t)
    if (items.length >= kind.limit) {
      if (kind.limit === 1) pickItem(items[0])
      else notice = kind.name + '已用完'
      return
    }
    if (own && ['strip', 'cell', 'mug', 'flask'].includes(t) && !inventory[shopIds[t]]) {
      notice = '包里没有' + kind.name
      return
    }
    const o = V.create(s, t, face)
    if (['mug', 'flask'].includes(t)) {
      for (const box of s.items.filter((x) => x.t === 'bin')) {
        const b = V.volume(box)
        const trial = { ...o, u: b.x + (t === 'mug' ? 5 : 1), v: b.y + 2, z: b.z + b.h }
        if (!V.validate(V.put(s, trial))) {
          Object.assign(o, trial)
          break
        }
      }
    }
    if (V.validate(V.put(s, o))) {
      const [w, h] = V.footprint(o)
      const points = []
      for (let a = 0; a <= 52 - w; a++)
        for (let b = 0; b <= V.height(o.f) - h; b++) points.push([a, b, Math.hypot(a - o.u, b - o.v)])
      points.sort((a, b) => a[2] - b[2])
      for (const [u, v] of points) {
        const candidate = { ...o, u, v }
        if (!V.validate(V.put(s, candidate))) {
          Object.assign(o, candidate)
          break
        }
      }
    }
    pickItem(o)
  }
  function tryPlan() {
    if (editing) {
      const next = V.put(plan(), editing)
      if (editing.t === 'strip' && V.one(next, 'cell')) {
        if (free) delete next.links.supply
        else next.links.supply ??= wiring('supply')
      }
      return next
    }
    if (circuit) return { ...plan(), links: { ...plan().links, [circuit]: choice } }
    return packing || plan()
  }
  function movingDrink(before, after) {
    const a = V.one(before, 'mug'),
      b = V.one(after, 'mug')
    return a && b && ['u', 'v', 'z'].some((k) => a[k] !== b[k]) && (!editing || editing.t !== 'mug')
  }
  function summary() {
    const current = tryPlan(),
      error = V.validate(current)
    const energy = V.condition(current, leaves, fumes)
    const state = trial?.steps?.[tick]
    if (state) {
      energy.strip = state.strip
      energy.watts = state.warm ? state.watts : 0
      energy.light = state.lit
      energy.heat = state.warm
      energy.working = state.fan
    }
    const lines = energy.lines
    const bad = lines.find((l) => l.error)
    const spent = current === plan() ? saved.spent : scrap(saved.spent, V.routes(plan()), lines)
    const contents = bill(current, own ? inventory : null, lines, spent)
    const jam = !error && foldPath(plan(), current) === null
    const carry = plan().water?.serving && movingDrink(plan(), current)
    const status =
      error ||
      (carry ? '碗里还有水，先喝完或倒掉' : '') ||
      (jam ? '床垫翻折时会撞到上方，旁边也挪不开' : '') ||
      (bad ? (bad.short ? bad.error : bad.name + ' · ' + bad.error) : contents.message)
    const short = lines.find((l) => l.short > 0)
    const freight = V.cargo(current, lines)
    const howMany = saved.loaded || (open && panel === 'cargo' ? selected : 0)
    return {
      open,
      overview,
      blockers,
      current,
      contents,
      short,
      face,
      editing,
      circuit,
      choice,
      focusPin,
      state,
      hour: tick / 12,
      water: state?.water || current.water || initial(),
      energy,
      freight,
      status,
      cages: freight.cages.slice(0, howMany),
      ghost: !saved.loaded,
      hover: circuit ? V.facePoint(face, ...hover) : null,
    }
  }
  function feedback() {
    const p = snapshot.energy
    const clock = $('clock')
    clock.hidden = !snapshot.state
    if (snapshot.state) {
      const s = snapshot.state
      $('night-info').textContent =
        String((22 + Math.floor(tick / 12)) % 24).padStart(2, '0') +
        ':' +
        String((tick % 12) * 5).padStart(2, '0') +
        '  ·  ' +
        s.temp +
        '°C' +
        (V.one(plan(), 'cell') ? '  ·  储能 ' + s.wh + ' Wh' : '') +
        (plan().pack ? '  ·  驻车 ' + s.pack + ' Wh' : '')
      $('hour').value = tick
      const mug = V.one(plan(), 'mug'),
        boots = V.one(plan(), 'boots'),
        flask = V.one(plan(), 'flask'),
        w = s.water
      $('daily-info').textContent = [
        mug && w.serving ? sipLabel(w) + ' ' + Math.round(w.tea) + '°C · ' + w.serving + ' ml' : '',
        flask ? '壶里 ' + w.left + ' ml' : '',
        boots ? dryLabel(w.wet) : '',
        w.byBed > 15 ? '被角洇湿' : '',
      ]
        .filter(Boolean)
        .join('　')
      $('tea').hidden = !mug
      $('tea').textContent = w.serving ? '喝一口' : '倒水'
      $('tea').disabled = !w.serving && (!flask || !w.left)
      $('morning').textContent = tick < 96 ? '到清晨' : '去装货'
    }
    if (snapshot.state?.outside) $('daily-info').textContent = '风里有邻车尾气'
    const info = [
      saved.loaded ? saved.loaded + ' 笼在车上' : '',
      p.light ? '检修灯已亮' : '',
      p.heat ? '暖器 ' + p.watts + ' W' : '',
      V.one(saved.plan, 'fan') ? p.issue || '排风中' : '',
    ].filter(Boolean)
    $('readout').textContent = info.join('　·　')
    $('readout').hidden = !info.length || !!snapshot.state
  }
  const previousMarkup = new Map()
  function paint(id, html) {
    if (previousMarkup.get(id) === html) return
    $(id).innerHTML = html
    previousMarkup.set(id, html)
  }
  function render(top = false, action = '') {
    const previous = snapshot
    snapshot = summary()
    if (action && !matchMedia('(prefers-reduced-motion: reduce)').matches)
      playback(previous, snapshot, action, performance.now())
    if (action === 'pour' && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const a = V.one(plan(), 'flask'),
        b = V.one(plan(), 'mug')
      if (a && b && canPour(a, b)) snapshot.clip = { pour: true, duration: 1680, start: performance.now() }
    }
    change()
    if (!open) {
      feedback()
      return
    }
    const { current, freight, status, contents } = snapshot
    const el = $('desk'),
      before = top ? 0 : el.scrollLeft
    const focus = document.activeElement?.dataset?.do
    paint(
      'faces',
      btn('full', '全厢', yes(overview)) +
        Object.entries(V.faces)
          .map(([f, n]) => btn('face-' + f, n, yes(!overview && face === f)))
          .join('')
    )
    paint(
      'tabs',
      Object.entries({
        parts: '背包',
        daily: '随身',
        links: '走线',
        goods: '工具袋',
        rest: '过夜',
        cargo: '装货',
      })
        .map(([tab, n]) =>
          btn(
            'tab-' + tab,
            n,
            yes(tab === (editing ? returnPanel : panel) || (tab === 'parts' && panel === 'installed'))
          )
        )
        .join('')
    )
    $('store').textContent = demo && !own ? '试映' : local ? (own ? '自备' : '试装') : '未存'
    const o = editing
    const spot = o
      ? '　·　离前壁 ' + o.u * 5 + ' cm　' + (V.wall(o.f) ? '离地 ' : '离左壁 ') + o.v * 5 + ' cm'
      : ''
    paint(
      'measure',
      '<span class="ticks" aria-hidden="true">' +
        [1, 2, 3, 4].map((i) => '<i class="' + (i <= freight.capacity ? 'lit' : '') + '"></i>').join('') +
        '</span>' +
        (status
          ? '位置待调整'
          : saved.loaded
            ? '已装 ' + saved.loaded + ' / ' + freight.capacity + ' 笼'
            : '可装 ' + freight.capacity + ' / 4 笼') +
        spot
    )
    $('undo').disabled = !past.length
    $('redo').disabled = !future.length
    const view = tray(snapshot, {
      base: plan(),
      panel,
      packing,
      loaded: saved.loaded,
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
      memory: saved.memory,
    })
    paint(
      'caption',
      '<b>' +
        view.title +
        '</b><span class="' +
        (view.fault ? 'warn' : '') +
        '">' +
        (view.fault || view.hint) +
        '</span>'
    )
    $('caption').hidden = !(view.fault || view.hint)
    paint('desk', view.html)
    paint('commit', view.actions)
    if (focus)
      $('work')
        .querySelector('[data-do="' + focus + '"]')
        ?.focus({ preventScroll: true })
    el.scrollLeft = before
    if (top) el.scrollTop = 0
  }
  function addPin() {
    if (choice.pins.length >= 14) {
      notice = '这一路最多手放 14 个固定点'
      return
    }
    choice.pins.push({ at: V.facePoint(face, ...hover), fix: choice.fix })
    focusPin = choice.pins.length - 1
  }
  function adjustDraft(field, by) {
    if (circuit && field === 'gap') {
      choice.gap = V.limit(choice.gap + by * 2, 0, 60)
      return
    }
    if (!editing) return
    const o = editing,
      deck = o.t === 'deck'
    if (field === 'a' || field === 'b') {
      const range = deck ? (field === 'a' ? [8, 44] : [5, 16]) : [2, field === 'a' ? 52 : V.height(o.f)]
      o[field] = V.limit(o[field] + by, ...range)
    } else o[field] += by
    V.bound(o)
  }
  function flash(text) {
    const el = $('feeling')
    el.textContent = text
    el.hidden = false
    clearTimeout(toastHandle)
    toastHandle = setTimeout(() => (el.hidden = true), 2050)
  }
  function canPour(a, b) {
    const start = V.volume(a),
      cup = V.volume(b)
    const u = Math.min(start.x, cup.x),
      v = Math.min(start.y, cup.y)
    const top = Math.max(start.z, cup.z) + 11
    return (
      top <= 34 &&
      !plan().items.some(
        (o) =>
          o.id !== a.id &&
          o.id !== b.id &&
          o.t !== 'quilt' &&
          V.hits(V.volume(o), {
            x: u - 1,
            y: v - 1,
            z: Math.max(start.z, cup.z) + 1,
            w: Math.max(start.x + start.w, cup.x + cup.w) - u + 2,
            d: Math.max(start.y + start.d, cup.y + cup.d) - v + 2,
            h: 10,
          })
      )
    )
  }
  function tea(request) {
    const s = plan(),
      mug = V.one(s, 'mug'),
      flask = V.one(s, 'flask'),
      bed = V.one(s, 'mat')
    if (!mug) {
      flash('没放碗')
      return
    }
    const water = { ...snapshot.water }
    const what = request || (water.serving ? 'sip' : 'fill')
    if (what === 'fill' && !flask) {
      flash('没放保温瓶')
      return
    }
    if (!open && lying() && bed) {
      const head = [bed.u + (bed.turn === 2 ? 29 : 7), bed.v + 7, bed.z + 6]
      for (const obj of what === 'fill' ? [mug, flask] : [mug]) {
        const gap = distance(head, center(V.volume(obj))) - 15
        if (gap > 0) {
          flash(V.title(obj) + '够不到 · 差 ' + Math.ceil(gap * 5) + ' cm')
          return
        }
      }
    }
    if (what === 'fill' && !water.serving && water.left && V.volume(mug).z > 26) {
      flash('碗上方的空隙太小')
      return
    }
    const error = drink(water, what)
    if (error) {
      flash(error)
      return
    }
    if (trial) {
      const prev = trial.actions[tick] || {}
      const actions = { ...trial.actions, [tick]: { ...prev, drinks: [...(prev.drinks || []), what] } }
      for (const k of Object.keys(actions))
        if (+k > tick && actions[k].drinks) actions[k] = { ...actions[k], drinks: [] }
      trial = V.night(s, fumes, actions)
    } else {
      commit({ ...saved, plan: { ...s, water }, memory: null }, '')
    }
    sound(what === 'fill' ? 'pour' : 'sip')
    render(false, what === 'fill' ? 'pour' : '')
    flash(
      what === 'fill'
        ? '倒了 250 ml · 壶里还剩 ' + water.left + ' ml'
        : what === 'empty'
          ? '碗空了'
          : water.serving
            ? '还剩半碗'
            : '喝完了'
    )
  }
  function toggle(id) {
    const s = plan(),
      o = V.item(s, id)
    if (o?.t === 'mug' || o?.t === 'flask') {
      tea(o.t === 'flask' ? 'fill' : undefined)
      return true
    }
    if (o?.t === 'boots') {
      flash(dryLabel(snapshot.water.wet))
      return true
    }
    if (!o || !Object.hasOwn(V.levels, o.t)) return false
    const circuit = { lamp: 'light', fan: 'motor', heater: 'heat', strip: 'supply' }[o.t]
    if (!s.links[circuit]) return false
    const t = o.t
    sound('click')
    const mode = V.cycle(t, snapshot.state?.modes[t] ?? V.setting(o))
    if (trial) {
      const actions = {
        ...trial.actions,
        [tick]: { ...trial.actions[tick], modes: { ...trial.actions[tick]?.modes, [t]: mode } },
      }
      trial = V.night(s, fumes, actions)
    } else commit({ ...saved, plan: V.put(s, { ...o, mode }) }, '')
    render()
    return true
  }
  function blockedFold(next) {
    const s = plan()
    if (foldPath(s, next) !== null) return false
    const source = V.one(s, 'mat').fold ? next : s
    const ids = new Set()
    foldRoom(source, V.one(source, 'mat'), ids)
    blockers = [...ids].filter((id) => V.item(source, id))
    const names = [...new Set(blockers.map((id) => V.title(V.item(source, id))))]
    notice = names.length ? '翻折受阻 · ' + names.join('、') : '上方没有翻折空间'
    return true
  }
  function run(code) {
    const [cmd, p] = code.split('-'),
      s = plan(),
      o = editing
    notice = ''
    blockers = []
    const oldSaved = saved
    const connector = circuit && choice.fix
    const before = [panel, circuit, o?.id, !!packing]
    if (cmd !== 'reset') reset = false
    if (cmd === 'back') {
      close()
      return
    }
    if (cmd === 'tug') {
      tug()
      return
    }
    if (cmd === 'installed') {
      clean()
      panel = 'installed'
    }
    if (cmd === 'info') info = p
    if (cmd === 'switch' && o && Object.hasOwn(V.levels, o.t)) o.mode = V.cycle(o.t, V.setting(o))
    if (cmd === 'free') free = !free
    if (cmd === 'import') {
      $('receipt-file').click()
      return
    }
    if (cmd === 'forget') {
      inventory = null
      own = false
    }
    if (cmd === 'owned' || cmd === 'loan') {
      const error = bill(s, cmd === 'owned' ? inventory : null, undefined, saved.spent).message
      if (error) notice = error
      else own = cmd === 'owned' && !!inventory
    }
    if (cmd === 'sleep') {
      close(true)
      return
    }
    if (cmd === 'tab') {
      clean()
      panel = p
      if (p === 'cargo') {
        useFace('F')
        overview = true
        orient('C')
      }
      if (p === 'links') useFace('L')
    }
    if (cmd === 'undo' || cmd === 'redo') moveHistory(cmd === 'undo')
    if (cmd === 'home') orient(overview ? 'C' : face)
    if (cmd === 'full') {
      overview = true
      orient('C')
    }
    if (cmd === 'face') {
      if (o && !V.types[o.t].faces.includes(p))
        notice = '安装面可选 ' + [...V.types[o.t].faces].map((f) => V.faces[f]).join('、')
      else {
        useFace(p)
        if (o) {
          o.f = p
          V.bound(o)
        }
      }
    }
    if (cmd === 'drink') {
      tea(p)
      return
    }
    if (cmd === 'cancel') {
      if (o) panel = returnPanel
      clean()
    }
    const homePanel = returnPanel
    if (cmd === 'apply' && !snapshot.status && (o || circuit))
      commit({ ...saved, plan: tryPlan(), memory: null }, '')
    if (cmd === 'new') create(p)
    if (cmd === 'edit') pickItem(V.item(s, +p))
    if (cmd === 'take' && o.t === 'mug' && s.water?.serving) notice = '碗里还有水'
    else if (cmd === 'take') commit({ ...saved, plan: V.remove(s, o.id), memory: null }, '')
    if (cmd === 'pack') {
      const next = structuredClone(s)
      next.pack = !s.pack
      if (!next.pack) delete next.links.heat
      commit({ ...saved, plan: next, memory: null }, '')
    }
    if (cmd === 'reset') {
      if (reset) commit(fresh(), '')
      else reset = true
    }
    if (cmd === 'minus' || cmd === 'plus') adjustDraft(p, cmd === 'plus' ? 1 : -1)
    if (cmd === 'level') o.z = +p
    if (cmd === 'turn' || cmd === 'head' || cmd === 'fold') {
      if (cmd === 'fold') {
        const after = folded(o)
        if (!blockedFold(V.put(s, after))) Object.assign(o, after)
      } else o.turn = (o.turn + (cmd === 'head' || (o.t === 'mat' && !o.fold) ? 2 : 1)) % 4
      V.bound(o)
    }
    if (cmd === 'wire') {
      circuit = p
      choice = structuredClone(s.links[p] || wiring(p))
      if (!s.links[p] && V.one(s, 'strip') && (p === 'light' || p === 'motor')) choice.feed = 'strip'
      useFace(V.one(s, V.circuits[p][1])?.f || 'L')
    }
    if (cmd === 'unplug') {
      const next = structuredClone(s)
      delete next.links[circuit]
      commit({ ...saved, plan: next, memory: null }, '')
    }
    if (cmd === 'feed') choice.feed = p
    if (cmd === 'hard' || cmd === 'soft') choice.rigid = cmd === 'hard'
    if (cmd === 'fix' && p !== 'screw') {
      if (focusPin >= 0) choice.pins[focusPin].fix = p
      else choice.fix = p
    }
    if (cmd === 'pin') focusPin = p === 'all' ? -1 : +p
    if (cmd === 'addpin') addPin()
    if (cmd === 'unpin') {
      choice.pins.splice(focusPin, 1)
      focusPin = -1
    }
    if (cmd === 'clear') {
      choice.pins = []
      focusPin = -1
    }
    if (cmd === 'wind') fumes = p
    if (cmd === 'count') selected = +p
    if (cmd === 'preview' && s.water?.serving) notice = '碗里还有水'
    else if (cmd === 'preview') {
      const test = V.stow(s)
      if (test) {
        if (!blockedFold(test.plan)) packing = test.plan
      } else notice = '找不到放齐散件的办法，先手动挪开一件。'
    }
    if (cmd === 'stow' && packing && !snapshot.status)
      commit({ ...saved, plan: packing, memory: saved.memory || s }, '')
    if (cmd === 'load' && !s.water?.serving && snapshot.freight.capacity >= selected) {
      commit({ ...saved, loaded: selected }, '')
      doors(true)
    }
    if (cmd === 'unload') {
      commit({ ...saved, loaded: 0 }, '')
      doors(true)
    }
    if (cmd === 'restore' && saved.memory) {
      if (foldPath(s, saved.memory) === null) {
        notice = '这里没法把床垫翻开'
        render()
        return
      }
      commit({ ...saved, plan: saved.memory, memory: null }, '')
      panel = 'parts'
    }
    if (cmd === 'switch' || cmd === 'fix' || cmd === 'hard' || cmd === 'soft' || cmd === 'pack') sound('click')
    if ((cmd === 'fold' && !notice) || (cmd === 'preview' && packing)) sound('fold')
    if (oldSaved !== saved) {
      if ((cmd === 'apply' || cmd === 'take') && o) panel = homePanel
      if (cmd === 'load' || cmd === 'unload') sound(cmd)
      if (cmd === 'apply' || cmd === 'take') {
        const soft = o?.t === 'mat'
        const tape = o?.t === 'quilt' || ['cloth', 'electric', 'tape'].includes(connector)
        sound(soft ? 'fabric' : tape ? 'tape' : 'place')
      }
    }
    render(
      before.some((v, i) => v !== [panel, circuit, editing?.id, !!packing][i]),
      cmd
    )
  }
  const touches = new Map()
  const gesture = () => {
    const [a, b] = [...touches.values()]
    return [(a.x + b.x) / 2, (a.y + b.y) / 2, Math.max(1, Math.hypot(a.x - b.x, a.y - b.y))]
  }
  function down(e) {
    const x = e.clientX,
      y = e.clientY,
      id = e.pointerId
    touches.set(id, { x, y })
    canvas.setPointerCapture(id)
    canvas.focus({ preventScroll: true })
    if (touches.size > 1) {
      handle = null
      return
    }
    const hit = e.button === 0 ? pick(x, y)?.key : ''
    const savedObj =
      !editing && !circuit && !packing && !saved.loaded && hit?.startsWith('obj')
        ? V.item(plan(), Number(hit.slice(3)))
        : null
    const o = editing || savedObj
    const p = look(o?.f || face, e, o?.z || 0, !!savedObj)
    const [w, d] = o ? V.footprint(o) : [0, 0]
    const inBox =
      o && p && (hit === 'obj' + o.id || (p[0] >= o.u && p[0] <= o.u + w && p[1] >= o.v && p[1] <= o.v + d))
    let mode =
      e.button !== 0 || (!p && o)
        ? 'orbit'
        : savedObj
          ? 'grab'
          : !o
            ? 'select'
            : inBox
              ? 'move'
              : o.t === 'quilt'
                ? 'crop'
                : 'place'
    if (circuit && (hit?.startsWith('fix') || hit?.startsWith('pin'))) mode = 'pin'
    if (hit === 'plug' && snapshot.short) mode = 'plug'
    handle = {
      mode,
      x,
      y,
      id,
      hit,
      savedObj,
      first: p,
      offset: inBox ? [p[0] - o.u, p[1] - o.v] : [w / 2, d / 2],
      moved: false,
    }
  }
  function focusMount(code) {
    if (code.startsWith('pin')) return Number(code.slice(3))
    const list = snapshot.energy.lines.find((l) => l.key === circuit)?.clamps || []
    const i = Number(code.slice(3)),
      c = list[i]
    if (!c) return -1
    if (c.pinIndex >= 0) return c.pinIndex
    if (choice.pins.length >= 14) {
      notice = '这一路最多手放 14 个固定点'
      return -1
    }
    const index = list.slice(0, i).filter((p) => p.pinIndex >= 0).length
    choice.pins.splice(index, 0, { at: c.at.map(Math.round), fix: c.kind === 'screw' ? choice.fix : c.kind })
    return index
  }
  function drag(e, up = false) {
    const id = e.pointerId
    if (touches.size > 1 && touches.has(id)) {
      if (up) touches.delete(id)
      else {
        const a = gesture()
        touches.set(id, { x: e.clientX, y: e.clientY })
        const b = gesture()
        orient(null, b[0] - a[0], b[1] - a[1], Math.log(a[2] / b[2]))
      }
      return
    }
    if (up) touches.delete(id)
    if (!handle || handle.id !== id) return
    const h = handle,
      dx = e.clientX - h.x,
      dy = e.clientY - h.y
    if (!h.moved && Math.hypot(dx, dy) >= 4) h.moved = true
    if (!up && !h.moved) return
    if (h.mode === 'grab') {
      if (!h.moved) {
        handle = null
        run('edit-' + h.savedObj.id)
        return
      }
      const o = h.savedObj
      clean()
      panel = 'parts'
      returnPanel = personal.includes(o.t) ? 'daily' : 'parts'
      editing = { ...o }
      free = o.t === 'strip' && !plan().links.supply
      face = o.f
      h.mode = 'move'
      h.justGrabbed = true
    }
    const o = editing
    if (h.mode === 'orbit' || (h.mode === 'select' && h.moved)) {
      orient(null, dx, dy)
      h.x = e.clientX
      h.y = e.clientY
    } else if (h.mode === 'plug') {
      if (!up) tug(true)
    } else if (h.mode === 'pin' && circuit) {
      if (h.index === undefined) {
        focusPin = h.index = focusMount(h.hit)
        render()
      }
      if (h.moved && h.index >= 0) {
        const q = look(face, e, 0, true)
        if (q) {
          const p = choice.pins[h.index],
            point = V.facePoint(face, ...q.map(Math.round))
          if (p && point.some((v, i) => v !== p.at[i])) {
            p.at = point
            notice = ''
            render()
          }
        }
      }
    } else if (h.mode === 'select') {
      if (up && circuit && h.first) {
        hover = h.first.map(Math.round)
        run('addpin')
      }
    } else if (o) {
      const q = look(face, e, o.z, true)
      if (q) {
        const stamp = () => [o.u, o.v, o.a, o.b, o.z].join()
        const before = stamp()
        if (h.mode === 'crop' && h.moved) {
          const [a, b] = h.first.map(Math.round),
            [x, y] = q.map(Math.round)
          o.u = Math.min(x, a)
          o.v = Math.min(y, b)
          o.a = Math.max(2, Math.abs(x - a))
          o.b = Math.max(2, Math.abs(y - b))
        } else {
          o.u = q[0] - h.offset[0]
          o.v = q[1] - h.offset[1]
        }
        V.bound(o)
        if (before !== stamp() || h.justGrabbed) {
          h.justGrabbed = false
          notice = ''
          render()
        }
      }
    }
    if (up) {
      handle = null
      if (snapshot.short) tug(false, h.mode === 'plug' && h.moved)
    }
  }
  function key(k, e) {
    const focused = e.target.tagName === 'BUTTON'
    if (k === 'escape') editing || circuit || packing ? run('cancel') : close()
    else if (k === 'b' && !e.repeat) close()
    else if (k === 'enter' && !focused && !snapshot.status) run('apply')
    else if (k === 'r' && editing && V.movable(editing.t)) run('turn')
    else if (k === 'p' && circuit) run('addpin')
    else if (k === 'z') run('undo')
    else if (k === 'y') run('redo')
    else if (k === '-' || k === '=' || k === '+') orient(null, 0, 0, k === '-' ? 0.1 : -0.1)
    else if (k.startsWith('arrow')) {
      const dx = Number(k === 'arrowright') - Number(k === 'arrowleft'),
        dy = Number(k === 'arrowup') - Number(k === 'arrowdown')
      const du = face === 'L' ? -dx : dx,
        dv = face === 'T' ? -dy : dy
      if (editing) {
        editing.u += du
        editing.v += dv
        V.bound(editing)
        render()
      } else if (circuit) {
        hover = [V.limit(hover[0] + du, 0, 52), V.limit(hover[1] + dv, 0, V.height(face))]
        render()
      } else orient(null, dx * 17, -dy * 17)
    } else return
    e.preventDefault()
  }
  $('receipt-file').onchange = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    e.target.value = ''
    try {
      if (file.size > 8000000) throw Error()
      inventory = readInventory(JSON.parse(await file.text()))
      const miss = bill(plan(), inventory, undefined, saved.spent).message
      own = !miss
      notice = miss ? '仍用试装包，' + miss : ''
    } catch {
      notice = '无法读取。请选正式游戏导出的 JSON 存档。'
    }
    render(true)
  }
  $('build').onclick = () => show()
  $('hour').oninput = () => {
    tick = +$('hour').value
    if (trial) doors(trial.steps[tick].doors)
    render()
  }
  $('tea').onclick = () => tea()
  $('morning').onclick = () => {
    if (tick === 96) show('cargo')
    else {
      tick = 96
      if (trial) doors(trial.steps[tick].doors)
      render()
    }
  }
  $('stop').onclick = () => {
    trial = null
    tick = 0
    render()
  }
  let stockDrag = null
  $('work').addEventListener('pointerdown', (e) => {
    const code = e.target.closest('button')?.dataset.do
    if (code?.startsWith('new-') || code?.startsWith('edit-'))
      stockDrag = { code, x: e.clientX, y: e.clientY, id: e.pointerId }
  })
  window.addEventListener('pointermove', (e) => {
    if (!stockDrag || e.pointerId !== stockDrag.id) return
    if (stockDrag.y - e.clientY < 10 || e.clientY >= canvas.clientHeight) return
    const action = stockDrag.code
    stockDrag = null
    run(action)
    if (!editing) return
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const [w, d] = V.footprint(editing)
    handle = { mode: 'place', id: e.pointerId, moved: true, offset: [w / 2, d / 2], x: e.clientX, y: e.clientY }
    canvas.setPointerCapture(e.pointerId)
    drag(e)
  })
  for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, () => (stockDrag = null))
  $('work').onclick = (e) => {
    const b = e.target.closest('button')
    if (b?.dataset.do) run(b.dataset.do)
  }
  render()
  return {
    show,
    sleep: () => close(true),
    toggle,
    down,
    drag,
    key,
    refresh() {
      if (trial) {
        const actions = { ...trial.actions, [tick]: { ...trial.actions[tick], doors: [...leaves] } }
        trial = V.night(plan(), fumes, actions)
      }
      render()
    },
    get open() {
      return open
    },
    get scene() {
      return snapshot
    },
    cancel(id) {
      touches.delete(id)
      if (handle?.id !== id) return
      handle = null
    },
  }
}
