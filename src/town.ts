import type { WorldState as State } from './state'
import { required } from './garage-state.ts'
import type { BlocksApi } from './blocks'
import type { AvenueApi } from './avenue'
import type { LibraryApi } from './library'
import type { CommuteApi } from './commute'
import type { DispatchApi } from './dispatch'
import type { createTrades } from './trades'
import type { createAcademy } from './academy'
import type { createBench } from './bench'
type TradesApi = ReturnType<typeof createTrades>
type AcademyApi = ReturnType<typeof createAcademy>
type BenchApi = ReturnType<typeof createBench>
import type { Face, Errand } from './residents/dialogue'
import type { FacesApi } from './people'
import { Echoes } from './residents/echoes.ts'
import { offices } from './opening.ts'
import { Thermal } from './thermal.ts'
import { day, clock, when, hm, date, D } from './calendar.ts'
import { Shangnanze } from './city.ts'
import type { TowerArtApi } from './tower'
import type { WorkUi } from './work-state'
type Ui = Omit<WorkUi, 'row'> & {
  row(
    this: void,
    action: string,
    title: string,
    text?: string,
    value?: string,
    icon?: string,
    css?: string
  ): string
  tag(this: void, text: string): string
  act(this: void, id: string, text: string, style: string): string
}
type Dependencies = {
  W: {
    zones: readonly (readonly [string, ...unknown[]])[]
    curtainPlan(s: State, cmd: string): ReturnType<typeof Thermal.action>
  }
  TowerArt?: TowerArtApi
  Commute?: CommuteApi
  Blocks: BlocksApi
  Avenue: AvenueApi
  Library: LibraryApi
  Dispatch: DispatchApi
  Trades: TradesApi
  Academy: AcademyApi
  Bench: BenchApi
  Faces: FacesApi
}
export function createTown(deps: Dependencies) {
  function create(at: () => State, { act, row, label, note, tag, primary, line, travel, timeLeft, fee }: Ui) {
    const { zones } = deps.W
    const { streets } = Shangnanze
    const range = (x: { start: number; finish: number }) => hm(x.start * 60) + '–' + hm(x.finish * 60)
    const describe = (p: Face) => {
      const floor = deps.Blocks.floor(p)
      return streets[p.zone][p.site] + (floor ? ' · ' + floor.level : '')
    }
    const item = (v: number, small = false) => {
      const p = deps.Faces.all[v]
      const style =
        v >= deps.Faces.portraitCount
          ? deps.Avenue.snapshot(p.zone, p.site)
          : '--x:' + ((v % 4) * 100) / 3 + '%;--y:' + Math.floor(v / 4) * 50 + '%'
      return '<i class="likeness' + (small ? ' thumb' : '') + '" style="' + style + '" aria-hidden="true"></i>'
    }
    const visit = (z: number, site: number) =>
      row('nav:building:' + z + ':' + site, streets[z][site], zones[z][0], '', 'pin')
    const facesAt = (z: number, i: number | undefined = undefined) =>
      deps.Faces.all.filter((p) => p.zone === z && (i === undefined || p.site === i))
    const trip = (p: Errand) => deps.W.zones[p.to][0] + ' · ' + streets[p.to][p.stop]
    function personRow(s: State, id: number) {
      const p = required(deps.Faces.person(s, id))
      const v = required(deps.Faces.identity(s, id))
      const past = s.faces?.[p.id]?.[0]?.status
      const info = p.relays.length
        ? '捎件东西'
        : p.keepsake
          ? '随身物件'
          : !p.scene
            ? past
              ? { done: '已送到', expired: '已错过', declined: '已婉拒', carrying: '在途中' }[past]
              : '见过'
            : !v.local
              ? '看地址'
              : p.chapter && p.next && p.next > day(s)
                ? '改天再来'
                : v.present
                  ? '在这里'
                  : '去看看'
      const detail = describe(p) + (v.met ? '　' + range(p) : '')
      const header =
        (v.met && p.kind === 'long' ? item(id, true) : '') +
        '<span><b>' +
        (v.name ? v.name + ' · ' : '') +
        v.role +
        '</b><small>' +
        detail +
        '</small></span>'
      return act(
        'nav:person:' + p.id,
        header + '<strong>' + info + '</strong>',
        'row nameplate ' + (v.met ? 'known ' : '') + (v.present && !p.reason ? 'ready' : '')
      )
    }
    function contacts(z: number, filter = 'zone', wrap = (html: string) => html) {
      const s = at()
      const list =
        filter === 'zone'
          ? facesAt(z)
          : deps.Faces.all.filter((p) => {
              const v = required(deps.Faces.identity(s, p.id))
              if (filter === 'met') return v.met
              if (filter === 'sent')
                return v.introduced || s.parcel?.id === p.id || required(deps.Faces.person(s, p.id)).keepsake
              return v.met && p.kind === filter
            })
      const tabs = [
        ['zone', '街区'],
        ['met', '见过'],
        ['sent', '捎带'],
      ]
      const groups = filter === 'zone' ? [z] : zones.map((_, i) => i)
      return (
        '<div class="tabs">' +
        tabs.map(([k, t]) => act('filter:' + z + ':' + k, t, k === filter ? 'chosen' : '')).join('') +
        '</div>' +
        (filter === 'zone'
          ? wrap(
              '<div class="districtIndex">' +
                zones.map(([name], i) => act('filter:' + i + ':zone', name, z === i ? 'chosen' : '')).join('') +
                '</div>'
            )
          : '') +
        parcel(s) +
        (!list.length
          ? note(filter === 'sent' ? '手边没有要捎的东西。' : '从今天起，记下在街上遇见的人。')
          : '') +
        groups
          .map((i) => {
            const subset = list.filter((p) => p.zone === i)
            if (!subset.length) return ''
            return (
              label(zones[i][0] + '　/　' + subset.filter((p) => s.faces?.[p.id]).length + ' 人见过') +
              subset.map((p) => personRow(s, p.id)).join('')
            )
          })
          .join('')
      )
    }
    function parcel(s: State) {
      if (!s.parcel) return ''
      const p = deps.Faces.all[s.parcel.id]
      if (p.kind !== 'errand') return ''
      return row(
        'nav:building:' + p.to + ':' + p.stop,
        '捎带 · ' + p.parcel,
        trip(p) + ' · ' + when(s.parcel.until) + ' 前交接',
        '¥' + p.pay,
        'box'
      )
    }
    function delivery(s: State, z: number, site: number | undefined = undefined) {
      if (!s.parcel) return ''
      const p = deps.Faces.all[s.parcel.id]
      if (p?.kind !== 'errand' || p.to !== z || (site !== undefined && p.stop !== site)) return ''
      return site === undefined
        ? parcel(s)
        : row(
            'drop:' + p.id,
            '门口交接 · ' + p.parcel,
            timeLeft(p.min) + ' · ' + when(s.parcel.until) + ' 前完成',
            '+¥' + p.pay,
            'box'
          )
    }
    function person(id: number) {
      const s = at(),
        p = required(deps.Faces.person(s, id))
      const past = s.faces?.[id] || [],
        f = deps.Blocks.floor(p)
      const face = required(deps.Faces.identity(s, id))
      const header =
        '<div class="portrait">' +
        (p.kind === 'long' && (face.met || face.present) ? item(id) : '') +
        '<div>' +
        (face.met ? tag('见过') : face.introduced ? tag('托人转交') : '') +
        '<h3>' +
        p.role +
        '</h3><small>' +
        zones[p.zone][0] +
        ' · ' +
        describe(p) +
        (face.met ? '<br>' + range(p) : '') +
        '</small></div></div>'
      const onsite = p.zone === s.loc
      const route =
        onsite && f
          ? row('nav:hub:' + p.zone + ':' + f.id, '去' + f.name, describe(p), '', 'pin')
          : visit(p.zone, p.site)
      const relay = p.relays
        .map((i) =>
          row(
            'pass:' + i,
            '递给' + p.name + ' · ' + required(deps.Faces.person(s, i)).keepsake,
            '从' + deps.Faces.all[i].name + '那里带来的 · 10 分钟'
          )
        )
        .join('')
      const token =
        p.kind === 'long' && p.keepsake
          ? row(
              'nav:person:' + p.relay.to,
              '随身 · ' + p.keepsake,
              '带去给' + deps.Faces.all[p.relay.to].name,
              '',
              'box'
            )
          : ''
      const diary = past.length
        ? label('写进日记的事') +
          past
            .slice()
            .reverse()
            .map((e) => '<article><small>' + when(e.at) + '</small>' + note(e.reply) + '</article>')
            .join('')
        : ''
      let body = ''
      if (!p.reason && p.scene) {
        const scene = p.scene
        body =
          '<div class="prose"><h3>' +
          scene.title +
          '</h3>' +
          note(scene.body) +
          '</div>' +
          (p.kind === 'errand'
            ? line('送往', trip(p)) +
              line('三天内交接 · ' + timeLeft(p.min), '¥' + p.pay) +
              (s.parcel ? note('随身已经有一件捎带。') : '')
            : '') +
          scene.choices
            .map((c, i) =>
              row(
                'meet:' + id + ':' + i,
                c.label,
                (c.needs ? '带上' + offices[c.needs][0] + ' · ' : '') + timeLeft(c.min),
                c.cost ? fee(c.cost) : ''
              )
            )
            .join('')
      } else if (p.scene)
        body = note(
          !face.met && onsite && !p.open
            ? '这会儿没见到人。'
            : p.chapter && p.next && p.next > day(s)
              ? date((p.next - 1) * D).md + '再来看看。'
              : p.reason
        )
      const access = face.present && !s.loaded
      return (
        header +
        (access ? relay : '') +
        token +
        body +
        (p.reason || !access ? route : '') +
        (s.parcel?.id === id ? parcel(s) : '') +
        diary
      )
    }
    function reply(id: number, cmd: string) {
      const s = at(),
        p = deps.Faces.all[id],
        last = s.faces?.[id]?.at(-1)
      const pass = cmd === 'pass' && p.kind === 'long'
      const other = pass ? deps.Faces.all[p.relay.to] : p
      const text = cmd === 'drop' && p.kind === 'errand' ? p.reply : pass ? p.relay.reply : last?.reply
      const result = required(deps.Faces.person(s, id))
      return (
        (other.kind === 'long' ? item(other.id) : '') +
        '<div class="prose">' +
        label(other.name + ' · ' + clock(s.t)) +
        note(text ?? '') +
        '</div>' +
        (result.next && result.next > day(s)
          ? line('记在手边', date((result.next - 1) * D).md + ' 再来看看')
          : '') +
        (p.kind === 'long' && result.keepsake
          ? row('nav:person:' + p.relay.to, result.keepsake, '去找' + deps.Faces.all[p.relay.to].name)
          : '') +
        (cmd === 'meet' && s.parcel?.id === id ? parcel(s) : '') +
        primary('local', '回到街上')
      )
    }
    function tower(z: number, pick: number | undefined = undefined) {
      const s = at(),
        h = deps.Blocks.hubs[z],
        here = deps.Blocks.here(s, z)
      const selected = pick !== undefined && Number.isInteger(pick) ? pick : here >= 0 ? here : 1
      const floors = h.floors
        .map(({ id }) => {
          const f = deps.Blocks.plan(s, z, id)
          const who = facesAt(z, h.site).filter(
            (p) => deps.Blocks.floor(p)?.id === id && required(deps.Faces.identity(s, p.id)).present
          )
          const names = who.map((p) => required(deps.Faces.identity(s, p.id)).name || p.role).join('、')
          const detail =
            f.reason && s.loc === z
              ? f.reason
              : (names ? names + ' · ' : '') +
                (id === 0
                  ? deps.Trades.all[z].name
                  : range(f) + (f.kind === 'staff' && !f.access ? ' · 工牌' : ''))
          return {
            ...f,
            focused: selected === id,
            selected: here === id,
            unavailable: !!f.reason,
            detail,
            route: 'chooseFloor:' + z + ':' + id,
          }
        })
        .reverse()
      return {
        name: zones[z][0],
        art: deps.TowerArt?.view(s, z, selected),
        floors,
        at: clock(s.t) + '　' + (here < 0 ? '街面' : h.floors[here].level),
        note: h.body,
      }
    }
    function hub(z: number, pick: number | undefined = undefined) {
      const s = at(),
        h = deps.Blocks.hubs[z],
        now = deps.Blocks.here(s, z)
      const id = pick !== undefined && Number.isInteger(pick) ? pick : now >= 0 ? now : 1
      const f = deps.Blocks.plan(s, z, id),
        stairs = deps.Blocks.plan(s, z, id, true)
      const who = facesAt(z, h.site).filter((p) => deps.Blocks.floor(p)?.id === id)
      const on = now === id
      const route = (method: string) =>
        row(
          'floor:' + id + ':' + method,
          (method === 'stairs' ? '走楼梯' : f.travel === 2 ? '从街面进入' : f.service ? '走后场通道' : '搭客梯') +
            ' · ' +
            f.level,
          (method === 'stairs' ? '不用排队，腿上费劲' : f.travel === 18 ? '现在排着长队' : '通道畅通') +
            ' · ' +
            (method === 'stairs' ? stairs : f).gate.label,
          timeLeft(method === 'stairs' ? stairs.travel : f.travel)
        )
      const action = {
        bench: '在长椅上暖一会儿',
        desk: '借用公用插座 · 10 W',
        meal: '趁热吃',
        staff: '刷回单或工牌吃饭',
        dry: '借架子晾干帘子',
        view: '在这里待一会儿',
      }
      const choices =
        f.kind === 'job'
          ? tradeRow(s, z)
          : row('tenant:' + id, action[f.kind], timeLeft(f.min), f.fee ? fee(f.fee) : '免费')
      const ticket =
        on && s.inside?.direct
          ? note('凭条直达柜台，不可久留。')
          : now >= 0 && s.inside?.until && s.inside.until > s.t
            ? '<div class="ta-passage"><span>本次通行至</span><b>' + when(s.inside.until) + '</b></div>'
            : ''
      const closeup = deps.TowerArt?.windowView(s, z, id) || ''
      return (
        '<div class="ta-actions">' +
        closeup +
        label(f.level + '　' + f.name + '　/　' + range(f)) +
        note(f.text) +
        ticket +
        (s.loc !== z
          ? travel(z)
          : on && !f.reason
            ? f.limit
              ? note(f.limit)
              : choices
            : (f.reason ? note(f.reason) : route('lift')) +
              (stairs.travel > 2 && !stairs.reason ? route('stairs') : '') +
              (id === 0 ? tradeRow(s, z) : '')) +
        (z === 8 && [2, 4].includes(id) && on
          ? row(
              'nav:shelf',
              '上南泽冬日文库',
              deps.Library.opening(s) || '选读一篇 · 一小时',
              deps.Library.articles.length + ' 篇',
              'list'
            )
          : '') +
        who.map((p) => personRow(s, p.id)).join('') +
        (s.docks && s.docks[z] > s.t ? line('卸货回单有效至', when(s.docks[z])) : '') +
        '<p class="ta-footer">' +
        h.body +
        '</p></div>'
      )
    }
    function tradeRow(s: State, z: number) {
      const q = deps.Trades.trip(s, z)
      const { j, post } = q
      const local = 'review' in j
      const ready = local && j.review.open
      const summary = ready
        ? '可以签到'
        : local
          ? j.reason || deps.Dispatch.explain(j.listing)
          : post
            ? q.stamp + ' · ' + post.label
            : '到场核实余岗'
      const price = local
        ? j.listing.open
          ? '应计 ¥' + q.pay
          : '待核'
        : (post?.stale ? '昨价 ¥' : post ? '约计 ¥' : '挂牌 ¥') + q.pay
      return row('nav:trade:' + z, j.name, range(j) + ' 报到 · ' + summary, price, ready ? 'check' : 'clock')
    }
    function academy(s: State) {
      const j = deps.Academy.plan(s)
      return row('nav:academy', j.name, '高中部 · ' + range(j) + ' 接班', '¥' + j.pay, 'night')
    }
    function shift() {
      const s = at()
      if (!s.shift) return note('已经交班。')
      const j = deps.Trades.all[s.shift.zone],
        { supplies } = required(deps.Trades.signed(s))
      return (
        line(j.name, clock(s.t)) +
        note(deps.Bench.notice(s)) +
        (supplies ? note('本次计件款已减去 ¥' + supplies + ' 耗材。') : '') +
        '<div class="prose">' +
        label('班中') +
        note(j.story) +
        '</div>' +
        deps.Trades.options(s)
          .map((o, i) =>
            row(
              'clockout:' + i,
              o.name,
              '还要 ' +
                timeLeft(o.min) +
                ' · ' +
                (i ? '抢工，手上更累' : '留出复核时间') +
                '。返工多 ' +
                o.late +
                ' 分，少 ¥' +
                o.loss,
              '¥' + o.gross
            )
          )
          .join('')
      )
    }
    function frontage(z: number, site: number | undefined = undefined) {
      const s = at(),
        h = deps.Blocks.hubs[z],
        hubHere = h && (site === undefined || site === h.site)
      const school = deps.Academy.plan(s)
      const extra = z === school.zone && (site === undefined || site === school.site) ? academy(s) : ''
      const intro = hubHere
        ? row(
            'nav:hub:' + z,
            h.name + ' · 楼层索引',
            h.floors.map((f) => f.level).join('　'),
            '进楼',
            'pin',
            'towerlink'
          )
        : ''
      const bus = site === undefined && s.loc === z ? deps.Commute?.view(s, { row }) || '' : ''
      if (site === undefined)
        return (
          delivery(s, z) +
          bus +
          intro +
          extra +
          row(
            'nav:contacts:' + z + ':zone',
            '街坊名簿',
            '本区去处 · 见过 ' +
              facesAt(z).filter((p) => required(deps.Faces.identity(s, p.id)).met).length +
              ' 人',
            '',
            'list'
          ) +
          tradeRow(s, z)
        )
      return (
        delivery(s, z, site) +
        intro +
        extra +
        facesAt(z, site)
          .map((p) => personRow(s, p.id))
          .join('') +
        (deps.Trades.all[z].site === site && !hubHere ? tradeRow(s, z) : '')
      )
    }
    function curtain() {
      const s = at(),
        c = Thermal.info(s)
      if (!c.owned || s.loaded) return ''
      return (
        label('车窗保温帘 · ' + c.label) +
        ['toggle', 'dry', 'service']
          .map((cmd) => {
            const v = deps.W.curtainPlan(s, cmd)
            if (v.error) return ''
            return row(
              cmd === 'service' ? 'nav:laundry' : 'curtain:' + cmd,
              cmd === 'toggle'
                ? c.hung
                  ? '收起帘子'
                  : '挂上帘子'
                : cmd === 'dry'
                  ? '在外面晾帘子'
                  : '送洗衣房烘干',
              timeLeft(v.min),
              v.fee ? fee(v.fee) : ''
            )
          })
          .join('') +
        (c.damp ? note('白天八点到十六点可以晾帘子。老城和东站洗衣房能烘干。') : '')
      )
    }
    function memories() {
      const s = at(),
        ids = Object.keys(s.sent || {})
      return (
        line('见过的人', Object.keys(s.faces || {}).length + ' 人') +
        line('做过的岗位', deps.Dispatch.titles(s).length + ' 种') +
        ids.map((id) => note(Echoes[Number(id)])).join('')
      )
    }
    return { contacts, person, parcel, reply, hub, tower, shift, frontage, curtain, memories }
  }
  return { create }
}
export type TownApi = ReturnType<typeof createTown>
