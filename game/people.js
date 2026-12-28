;(() => {
  'use strict'

  if (typeof require === 'function') {
    if (!globalThis.Shangnanze) require('./city.js')
    if (!globalThis.Blocks) require('./blocks.js')
    if (!globalThis.People) require('./voices.js')
    if (!globalThis.ShortA) require('./short-a.js')
    if (!globalThis.ShortB) require('./short-b.js')
    if (!globalThis.Errands) require('./errands.js')
    if (!globalThis.Echoes) require('./echoes.js')
  }

  if (!globalThis.DistrictPeople) require('./district-people.js')
  const streets = Shangnanze.streets
  const commands = ['meet', 'pass', 'drop']
  const all = People.map((p, zone) => ({ ...p, kind: 'long', id: zone, zone, place: streets[zone][p.site] }))
  const shorts = [...ShortA, ...ShortB].sort((a, b) => a.zone - b.zone || a.site - b.site)
  for (const p of shorts) all.push({ ...p, kind: 'short', id: all.length })
  for (const p of Errands) all.push({ ...p, kind: 'errand', id: all.length })
  for (const p of DistrictPeople)
    all.push({ kind: 'short', ...p, place: streets[p.zone][p.site], id: all.length })
  function index(n) {
    if (typeof n === 'string' && /^\d+$/.test(n)) n = Number(n)
    return Number.isSafeInteger(n) ? n : -1
  }
  const known = (s, p) => s.faces?.[p.id] || []
  const length = (p) => p.chapters?.length ?? 1
  const source = new Map(all.filter((p) => p.relay).map((p) => [p.relay.to, p]))
  function holding(s, p) {
    if (!p?.relay || s.sent?.[p.id] != null) return ''
    const past = known(s, p)
    if (past.length !== length(p)) return ''
    return p.chapters.at(-1).choices[past.at(-1).index].keepsake || ''
  }
  function script(p, past) {
    if (past.length >= length(p)) return null
    if (p.kind === 'errand') {
      const reply = '收下了' + p.parcel + '。三天内送到' + W.zones[p.to][0] + '的' + streets[p.to][p.stop] + '。'
      return {
        title: p.title,
        body: p.body,
        choices: [
          { label: p.accept, min: 10, reply, cost: 0 },
          { label: p.decline, min: 3, reply: p.bye, cost: 0 },
        ],
      }
    }
    const { title, body, choices } = p.chapters?.[past.length] ?? p
    return { title, body: Array.isArray(body) ? body[past.at(-1).index] : body, choices }
  }
  const onShift = (s, p) => W.minute(s) >= p.start * 60 && W.minute(s) < p.finish * 60
  function blocked(s, p, open) {
    if (s.loc !== p.zone) return '先到' + W.zones[p.zone][0] + '的' + streets[p.zone][p.site] + '。'
    if (s.loaded) return '手里的货还没签收。'
    if (!open) return p.name + '在 ' + W.hm(p.start * 60) + '–' + W.hm(p.finish * 60) + ' 这段时间在。'
    return Blocks.door(s, p)
  }
  function person(s, id) {
    const p = all[index(id)]
    if (!p) return null
    const past = known(s, p),
      chapter = past.length,
      scene = script(p, past)
    const next = !scene ? null : !chapter ? 1 : Math.floor(past.at(-1).at / W.D) + 1 + p.chapters[chapter].days
    const open = onShift(s, p)
    const reason = !scene
      ? '这段故事已经讲完了。'
      : next > W.day(s)
        ? '最早第 ' + next + ' 天再来。'
        : blocked(s, p, open)
    const from = source.get(p.id)
    const relays = holding(s, from) ? [from.id] : []
    return { ...p, chapter, next, open, scene, reason, relays, keepsake: holding(s, p) }
  }
  function identity(s, id) {
    const p = all[index(id)]
    if (!p) return null
    const owner = source.get(p.id)
    const met = !!known(s, p).length || (owner && s.sent?.[owner.id] != null)
    const introduced = !!holding(s, owner)
    const local = p.zone === s.loc
    const present = local && onShift(s, p) && !Blocks.door(s, p)
    return {
      met: !!met,
      local,
      present,
      introduced,
      name: met || introduced ? p.name : '',
      role: p.role,
      zone: p.zone,
      site: p.site,
      id: p.id,
    }
  }
  function expire(s, note) {
    const parcel = s.parcel
    if (!parcel || s.t < parcel.until) return
    const p = all[parcel.id]
    known(s, p)[0].status = 'expired'
    s.parcel = null
    note(s, '捎带到期 · ' + p.name, p.parcel + '没赶上交接，对方另找了人。')
  }
  function meet(s, p, b, api) {
    const { assert, pay, advance, note, pleasant } = api
    assert(!p.reason, p.reason)
    const i = index(b),
      choice = p.scene.choices[i]
    assert(choice, '没有这项回答。')
    const { cost, min, needs, effect, reply } = choice
    if (needs) assert(s.items[needs], '得先带上' + W.offices[needs][0] + '。')
    const take = p.kind === 'errand' && i === 0
    if (take) assert(!s.parcel, '一次只能帮一个人捎东西。')
    assert(s.t + min * 60 <= W.end, '来不及说完这段话了。')
    if (cost) pay(s, p.name + ' · ' + p.scene.title, cost)
    advance(s, min)
    if (s.failure) return
    const entry = { at: s.t, index: i, reply }
    if (p.kind === 'errand') {
      entry.status = take ? 'carrying' : 'declined'
      if (take) s.parcel = { id: p.id, until: s.t + 3 * W.D }
    }
    s.faces ??= {}
    s.faces[p.id] ??= []
    s.faces[p.id].push(entry)
    if (effect === 'meal') Pantry.add(s, 1, 'gift')
    if (effect === 'heat') s.heat++
    if (effect === 'work') s.effort = (s.effort || 0) + min
    if (effect === 'warm') s.warmUntil = Math.max(s.warmUntil, s.t + W.H)
    if (effect === 'rest') {
      s.relax = Math.max(s.relax, 30)
      pleasant(s)
    }
    note(s, p.name + ' · ' + p.scene.title, reply)
  }
  function pass(s, p, api) {
    const { assert, advance, note } = api
    assert(p.keepsake, '手里没有这件东西。')
    const recipient = person(s, p.relay.to)
    const reason = blocked(s, recipient, recipient.open)
    assert(!reason, reason)
    assert(s.t + 10 * 60 <= W.end, '来不及递交了。')
    advance(s, 10)
    if (s.failure) return
    s.sent ??= {}
    s.sent[p.id] = s.t
    note(s, recipient.name + ' · ' + p.keepsake, p.relay.reply)
  }
  function drop(s, p, api) {
    const { assert, timed, L, advance, note } = api
    assert(s.parcel?.id === p.id && p.kind === 'errand', '没有接下这件托付。')
    assert(s.loc === p.to, '要送到' + W.zones[p.to][0] + '的' + streets[p.to][p.stop] + '。')
    assert(!s.loaded, '手里的货还没签收。')
    assert(s.t + p.min * 60 <= Math.min(s.parcel.until, W.end), '来不及在期限前交接了。')
    const entry = known(s, p)[0]
    s.parcel = null
    timed(s, 'workMinutes', p.min)
    if (s.failure) {
      entry.status = 'expired'
      return
    }
    entry.status = 'done'
    assert(L.earn(s.l, 'parcel' + p.id, p.parcel, p.pay * 100, s.t))
    advance(s, 0)
    note(s, p.name + ' · 捎到', p.reply)
  }
  function act(s, cmd, a, b, api) {
    const p = person(s, a)
    api.assert(p && commands.includes(cmd), '没找到要见的人。')
    if (cmd === 'meet') meet(s, p, b, api)
    if (cmd === 'pass') pass(s, p, api)
    if (cmd === 'drop') drop(s, p, api)
  }

  globalThis.Faces = { all, person, identity, act, expire, commands }
  if (typeof module !== 'undefined' && module.exports) module.exports = globalThis.Faces
})()
