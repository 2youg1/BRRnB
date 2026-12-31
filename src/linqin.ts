import { H as hour, D, end, clock, period } from './calendar.ts'
import { WorldSeed } from './seeds.ts'
import { assertRule as assert } from './rejection.ts'
import type { WorldState as State } from './state'
import type { Order } from './platform-state'
import * as Schema from 'effect/Schema'

type Note = (s: State, title: string, text: string) => void
type Actions = { advance(this: void, s: State, minutes: number): void; index(value: unknown): number; note: Note }
type Dependencies = {
  W: { power(s: State): { percent: number; usable: number }; level(s: State, key: string): number }
  Frost: { canShelter(s: State): boolean }
  Streetside: { closing(s: State): number }
}
type FeedTarget = { key: 'due' | 'job'; id: number; at: number; label: string }
const shows: readonly [name: string, headline: string, intro: string, reveal: string, move: string][] = [
  [
    '开盖',
    '穷小子带盒饭进董事会，一掀盖全场跪了！',
    '注意看，这个男人叫小帅。请盯紧他的右手。',
    '盖子底下，竟然还有一层盖子！',
    '捏住盒饭的卡扣',
  ],
  [
    '车位大亨',
    '保安赶走穷司机，下一秒整座停车场跟他走了！',
    '他只是按了一下车钥匙。地库开始打双闪。',
    '那座停车场，也找不到车位。',
    '按下车钥匙',
  ],
  [
    '日结之王',
    '全城工资缩水一万倍，只有我的日结没变！',
    '别眨眼！他把工资条翻了个面。',
    '他今天轮休。',
    '翻开工资条',
  ],
  [
    '豪门拆迁',
    '被赶出公寓那天，我买下了整栋楼！',
    '看清楚了，这把钥匙全市只有两把。',
    '锁又换了。',
    '把钥匙插进锁眼',
  ],
  [
    '末日暖贴',
    '气温骤降九十九度，他有十万张暖贴！',
    '放大十倍，注意他背后的有效期。',
    '暖贴还在配送中。',
    '撕开第一张',
  ],
  [
    '失散的继承人',
    '董事长路边捡到一副手套，全城少爷连夜排队！',
    '这只手有五根手指。巧了，他也是。',
    '两只都是左手。',
    '伸出左手',
  ],
  [
    '满电战神',
    '全城只剩百分之一的电，他竟带着一根线！',
    '这根线的一头接着手机。另一头竟然……',
    '接着另一台没电的手机。',
    '拔下充电线',
  ],
  [
    '逆袭面馆',
    '面馆少给他一根面，他反手买断了全城小麦！',
    '别划走，这一碗他足足数了十八年。',
    '少的那根在碗底。',
    '举起筷子',
  ],
]
const actions = ['随便刷刷', '翻评论找结局', '一口气看完', '追下一季']
const progress = Schema.Struct({
  at: Schema.Int.check(Schema.isGreaterThanOrEqualTo(0)),
  seconds: Schema.Int.check(Schema.isGreaterThanOrEqualTo(0)),
  serial: Schema.Int.check(Schema.isGreaterThanOrEqualTo(0)),
  clip: Schema.Int.check(Schema.isBetween({ minimum: 0, maximum: shows.length - 1 })),
  echo: Schema.Boolean,
})
const isProgress = Schema.is(progress)
export type FeedProgress = import('effect/Types').DeepMutable<typeof progress.Type>
export function createLinqin(services: Dependencies) {
  const isOrder = (s: State, q: Order) => q.zone === s.loc && q.due > s.t
  function choose(s: State, serial: number) {
    if (s.platform?.orders.some((q) => q.kind === 'meal' && isOrder(s, q))) return 0
    if (!serial) return 0
    if ((s.punches?.at(-1)?.at ?? -Infinity) > s.t - 2 * hour) return 2
    if ((s.parking?.history?.at(-1)?.at ?? -Infinity) > s.t - hour) return 1
    if (services.W.power(s).percent <= 15) return 6
    return 1 + (WorldSeed.at(s.seed, serial, 'linqin.feed', s.loc) % (shows.length - 1))
  }
  function today(s: State) {
    const totals = [0, 0, 0]
    const d = Math.floor(s.t / D)
    for (const r of s.phoneUse?.hours || []) {
      const age = d - Math.floor(r.hour / 24)
      if (age >= 0 && age < 3) totals[age] += r.fg
    }
    return totals
  }
  function peek(s: State) {
    const f = s.linqin
    const fresh = !f || s.t - f.at >= 1800 || s.lastRest > f.at
    const serial = (f?.serial || 0) + Number(fresh && !!f?.seconds)
    const clip = fresh ? choose(s, serial) : f.clip
    const seconds = fresh ? 0 : f.seconds
    const stage = seconds >= hour ? 3 : seconds >= 1200 ? 2 : seconds >= 300 ? 1 : 0
    const [name, headline, intro, reveal, move] = shows[clip]
    const [now, yesterday, earlier] = today(s)
    const habit = !now && yesterday >= hour && earlier >= hour
    const pause = [(habit ? 20 : 5) * 60, 1200, hour, (Math.floor(seconds / hour) + 1) * hour][stage]
    const cycle = Math.floor(seconds / hour)
    const title = [
      headline,
      intro,
      '置顶 · 嫌慢的看这个！15 秒看完《' + name + '》全集（上）',
      [
        reveal,
        '重看才发现，主角根本没有' + move + '！',
        '当事人回应：我根本没去过上南泽。',
        '全网首发！逐帧拆解当事人的回应。',
      ][(cycle - 1) % 4],
    ][stage]
    const text = [
      habit ? '还没解锁，拇指先往上划了一下。' : '下半屏，那把刀已经开始切肥皂了。',
      '热评 · 结局我放置顶了，赞我送你上去。',
      '他终于要' + move + '了。下半屏的地毯已经洗完了。',
      '已为你跳过 ' + cycle * 240 + ' 段片头，节省 ' + cycle * 8 + ' 分钟。',
    ][stage]
    return { clip, serial, seconds, name, stage, title, text, pause, now, cycle, action: actions[stage] }
  }
  function targets(s: State) {
    const rows: FeedTarget[] = []
    for (const q of s.platform?.orders || [])
      if (isOrder(s, q))
        rows.push({ key: 'due', id: q.id, at: q.due, label: q.kind === 'meal' ? '刷到外卖送达' : '刷到包裹到站' })
    if (s.job && !s.loaded && s.job.from === s.loc) {
      const at = period(s) + s.job.open * hour
      if (at > s.t && at < s.job.deadline) rows.push({ key: 'job', id: 0, at, label: '刷到登记开始' })
    }
    return rows.sort((a, b) => a.at - b.at)
  }
  function play(s: State, mode: string, value: unknown, api: Actions) {
    const { advance, note } = api
    assert(services.W.level(s, 'fun') && !s.loaded, '需要有效的林檎订阅，并且手头没有待送的货。')
    assert(services.W.power(s).usable, '手机已经黑屏了。')
    const v = peek(s)
    const start = s.t
    const target =
      mode === 'next'
        ? start + v.pause - v.seconds
        : mode === 'at'
          ? api.index(value)
          : targets(s).find((q) => q.key === mode && q.id === api.index(value))?.at
    assert(
      target !== undefined &&
        Number.isSafeInteger(target) &&
        target > start &&
        target <= start + D &&
        (mode !== 'at' || (target % 60 === 0 && target <= end)),
      '请重新核对停播时间。'
    )
    const until = Math.min(target, services.Streetside.closing(s), s.subs.fun.until, end)
    assert(until > start, '这里已经清场了。')
    const cold = services.Frost.canShelter(s)
    s.streaming = true
    try {
      while (s.t < until && s.mode === 'city' && services.W.power(s).usable) {
        const next = Math.min(
          until,
          s.t + 300,
          ...(s.platform?.orders || []).filter((q) => q.due > s.t).map((q) => q.due),
          s.job && s.job.deadline > s.t ? s.job.deadline : Infinity
        )
        advance(s, (next - s.t) / 60)
        if (!cold && services.Frost.canShelter(s)) break
      }
    } finally {
      delete s.streaming
    }
    const elapsed = s.t - start
    const seconds = v.seconds + elapsed
    s.linqin = { at: s.t, seconds, serial: v.serial, clip: v.clip, echo: seconds >= hour }
    if (s.mode !== 'city') return
    if (v.now < 300 && v.now + elapsed >= 300) s.relax = Math.max(s.relax, 10)
    const reason = !services.W.power(s).usable
      ? '屏幕黑了。'
      : !services.W.level(s, 'fun')
        ? '订阅到期了。'
        : s.t < target
          ? '收起了手机。'
          : mode === 'next'
            ? '抬头看了眼时间。'
            : '停播提醒响了。'
    note(s, '林檎短剧', '《' + v.name + '》 · ' + clock(start) + ' 到 ' + clock(s.t) + '。' + reason)
  }
  function echo(s: State, from: number, cmd: string, note: Note) {
    const f = s.linqin
    if (!f?.echo || s.mode !== 'city' || from >= s.t || cmd === 'stream' || cmd === 'openStream') return
    f.echo = false
    if (s.t - f.at > hour) return
    note(
      s,
      '走神',
      cmd === 'platform' || cmd === 'pickup'
        ? '拇指在塑料盖上往上划了一下。'
        : cmd === 'walk'
          ? '路边广告牌上的字，看完第一行就想往上划。'
          : '“注意看，这个男人叫……”低头看了看，黑屏上映着自己。'
    )
  }
  function valid(s: State) {
    if (s.streaming !== undefined) return false
    const f = s.linqin
    return f === undefined || (isProgress(f) && f.at <= s.t && f.serial <= s.t && f.seconds <= f.at)
  }
  function poster(v: Pick<ReturnType<typeof peek>, 'clip' | 'stage'>) {
    const dark = '#24172b',
      gold = '#ffd664',
      face = '#ffbe7e'
    const rays = Array.from(
      { length: 24 },
      (_, i) => '<path transform="rotate(' + 15 * i + ' 90 62)" d="M90 62L80 -70H99Z"/>'
    ).join('')
    const object = [
      '<path fill="#881f31" d="M65 57h50v10H65z"/><path fill="#fa4c35" d="M68 57h44v7H68z"/><path fill="#ffefaf" d="M63 52h54v6H63z"/><path fill="#ffb546" d="M66 54h48v3H66z"/>',
      '<path fill="#b1ecfa" d="M65 56h8v-8h30v8h12v9H65z"/><path fill="#475479" d="M77 50h23v6H77zM70 63h8v5h-8zM101 63h8v5h-8z"/>',
      '<path fill="#8acba7" d="M68 50h44v16H68z"/><path fill="#387a71" d="M70 52h40v12H70z"/><circle cx="90" cy="58" r="6" fill="#98e5bb"/><path fill="#fff3c8" d="M82 50h6v16h-6z"/>',
      '<path fill="#ffd56c" d="M74 51h9v4h21v8h-5v-4h-4v4h-5v-5h-7v6H67V51z"/><path fill="#935233" d="M70 54h7v6h-7z"/>',
      '<path fill="#ffedce" d="M68 49h44v17H68z"/><path fill="#cf4234" d="M70 51h40v13H70z"/><path fill="#ffd571" d="M81 61v-5h3v5zm6 0v-8h4v8zm7 0v-5h3v5z"/>',
      '<path fill="#633056" d="M71 55h8v-7h9v17H70zm22-7h9v7h8v10H93z"/><path fill="#88ccea" d="M72 56h7v-7h8v13H72zm22-7h7v7h7v6H94z"/><path fill="#fff" d="M73 62h14v4H73zm21 0h14v4H94z"/>',
      '<path fill="#101d35" d="M74 49h32v18H74z"/><path fill="#30637a" d="M76 51h28v13H76z"/><path fill="#ef8181" d="M84 54h11v2h2v3h-2v2H84z"/><path fill="#502347" d="M87 55h7v5h-7z"/>',
      '<path fill="#ffe48f" d="M68 56h8v-5h29v5h6v6H68z"/><path fill="#fffadf" d="M65 56h50v4h-6v4h-8v3H79v-3h-8v-4h-6z"/><path fill="#a43630" d="M70 60h40v3H70zm28-4 13-14 2 2-11 12z"/>',
    ][v.clip]
    const lower =
      v.stage < 2
        ? '<path fill="#007981" d="M0 70h180v18H0z"/><path fill="#29b6ae" d="M0 74h180v8H0z"/>' +
          Array.from(
            { length: 13 },
            (_, i) =>
              '<rect x="' +
              (5 + i * 7) +
              '" y="' +
              (72 + (i % 3)) +
              '" width="6" height="12" fill="' +
              ['#ffb3af', '#ff697d', '#ffc276'][i % 3] +
              '"/>'
          ).join('') +
          '<path fill="#ffeedb" d="M94 72h67v10H94z"/><path fill="#ff7581" d="M94 75h67v10H94z"/><path fill="#15233e" d="M88 71h13l-4 14H86z"/><path fill="#dfecff" d="M89 71h9l-4 12h-8z"/>'
        : '<path fill="#884e32" d="M0 70h180v18H0z"/><path fill="#bf8052" d="M0 75h180v4H0z"/><path fill="#2b749c" d="M0 70h102v18H0z"/><path fill="#3bbecf" d="M0 74h102v9H0z"/>' +
          Array.from({ length: 10 }, (_, i) => '<path fill="#b8f5e5" d="M' + i * 10 + ' 75l4 4-4 4-4-4Z"/>').join(
            ''
          ) +
          '<path fill="#cafffa" d="M97 70h8v18h-8z"/><path fill="#2a2540" d="M93 71h9v15h-9zM96 77h50v4H96z"/>'
    return (
      '<svg aria-hidden="true" viewBox="0 0 180 88" shape-rendering="crispEdges">' +
      '<path fill="' +
      (v.stage === 3 ? '#8e2868' : '#d23237') +
      '" d="M0 0h180v88H0z"/><g fill="#ff8139">' +
      rays +
      '</g>' +
      '<circle cx="90" cy="44" r="38" fill="' +
      gold +
      '"/><circle cx="90" cy="44" r="34" fill="#ffac4a"/>' +
      '<path fill="' +
      dark +
      '" d="M52 69V52h6v-5h16v-6h32v6h16v5h6v17zM69 31V15h5V9h9V5h13v5h10v5h5v19h-5v6H74v-9Z"/>' +
      '<path fill="#514465" d="M76 15h8v-3h15v3H86v3H76zM62 51h12l10 16H58zM118 51h-12L96 67h26z"/>' +
      '<path fill="' +
      face +
      '" d="M73 30h5v-6h7v-4h8v4h10v6h5v6h-6v6h-6v4H84v-4h-6v-6h-5Z"/>' +
      '<path fill="#fff0c1" d="M79 26h22v8H79zM76 46h28L90 62z"/>' +
      '<path fill="' +
      dark +
      '" d="M76 26h10v2h8v-2h10v3h-4v5h-6v-4h-8v4h-6v-5h-4zM85 37h10v2h-2v2h-6v-2h-2Z"/>' +
      '<path fill="#de3235" d="M86 47h8l-4 6zM52 36l-11-8-4 7-9-16 21 2-4 4 12 8z"/>' +
      '<path fill="#fffde1" d="M115 10h3v5h5v3h-5v5h-3v-5h-5v-3h5zM61 24h2v4h4v2h-4v4h-2v-4h-4v-2h4zM36 48h3v5h5v3h-5v5h-3v-5h-5v-3h5z"/>' +
      '<path fill="#422138" d="M0 64h180v6H0z"/>' +
      object +
      '<path fill="' +
      face +
      '" d="M60 55h8v-4h8v7h-6v4H60zM120 55h-8v-4h-8v7h6v4h10z"/>' +
      '<path fill="#181832" d="M0 68h180v3H0z"/>' +
      lower +
      '</svg>'
    )
  }
  return Object.freeze({ play, targets, peek, echo, valid, poster })
}
export type LinqinApi = ReturnType<typeof createLinqin>
