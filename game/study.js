;(() => {
  'use strict'
  const street = [
    [
      '缺角的铜尺',
      '夜校测量班的铜尺缺了一角。铁片左边压在 1 厘米，右边压在 9 厘米。',
      '老师画了条短线，旁边写着“从一开始量，少算开头那格”。',
      '这块铁片有多长？',
      '8 厘米',
      '9 厘米',
      '10 厘米',
    ],
    [
      '两家澡堂',
      '沿河旧地图上，桥头和里巷各有一家澡堂。桥头那家后来借给了街坊放书。',
      '“门上还贴着单间另计。搬书那天，从窗框里翻出半张澡票。”',
      '旧图的桥头，现在是哪儿？',
      '社区书屋',
      '里巷澡堂',
      '布草行',
    ],
    [
      '一块倒着的招牌',
      '艺术中心收了一张底片。旧厂房的字全是反的，连门上的 6 都朝着另一边。',
      '“那天没进厂。我把镜头朝下，等水里那辆货车开过去。”',
      '照片里的厂房在哪儿？',
      '水洼里',
      '车厢里',
      '底片袋上',
    ],
    [
      '送错的一封信',
      '海事大学借来一袋邮戳。有封信寄往北岸，盖着船厂的章，收件人写林老师。',
      '“信里有两道算术题，说缺角的铜尺还在老地方。”',
      '这封信该捎到哪儿？',
      '工会夜校',
      '船厂食堂',
      '海事大学',
    ],
    [
      '不会走的船',
      '航标馆那幅海图有两张。船名和灯塔都没动，沿着岸画的蓝线却退远了。',
      '“早上系缆，傍晚再拍，滩涂就露出来了。”',
      '两张海图差在哪儿？',
      '潮水高低',
      '船换了名字',
      '灯塔搬了家',
    ],
    [
      '还书车少了一层',
      '西山馆旧照里，还书车有三层。今天只看见两层书，底下垫了件起球的毛衣。',
      '“过校车站那道坎，总有两本诗集颠下来。底下留给它们。”',
      '毛衣垫在哪一层？',
      '最下层',
      '最上层',
      '中间一层',
    ],
    [
      '列车不等钟',
      '铁路文化室挂着两只钟。检票窗的走快五分钟，月台的每天对着电台校准。',
      '“两只钟一块儿停的。窗边那只停在七点整。”',
      '月台那只停在几点？',
      '06:55',
      '07:05',
      '07:00',
    ],
    [
      '袋角的蓝线',
      '粮仓的麻袋都扎白绳。最靠近门的一排，袋角另缝了一截蓝棉线。',
      '“那场雪里屋顶漏了。靠门的单独过磅，晾过再入仓。”',
      '蓝线认哪批粮？',
      '淋过雪的',
      '刚入仓的',
      '要退货的',
    ],
    [
      '一页空白',
      '连环画里，女孩穿着红毛衣出门。翻过一张白纸，她的袖口短了两寸。',
      '“这两页隔了三个冬天。空的地方原先夹着张身高表。”',
      '袖子怎么短了？',
      '人长高了',
      '剪短了',
      '换了毛衣',
    ],
    [
      '上岸的手印',
      '旧船的舱门里外各有半只油漆手印。合上门，两个大拇指正好对在一起。',
      '“兄弟俩一个留船，一个上岸。临走前握了一回手。”',
      '两只手印是谁留的？',
      '两兄弟',
      '油漆工一个人',
      '来参观的学生',
    ],
    [
      '错一页的书',
      '校友阅览室有本装反了的课本。名册在最后，毕业照却排在第一面。',
      '“照着订书眼看，只有外面的硬皮颠倒了。”',
      '修书先拆哪儿？',
      '书皮',
      '毕业照',
      '名册',
    ],
    [
      '走两趟的伞',
      '门厅挂着两把蓝伞，一把木柄，一把铁柄。登记簿上木柄借出了两回。',
      '“下午那趟，我把木柄的搁在还书车上。关门前小高又拿走了它。”',
      '小高拿了哪把伞？',
      '木柄蓝伞',
      '铁柄蓝伞',
      '没拿伞',
    ],
  ]
  const featured = {
    t01: [
      '隔夜重了多少',
      '散课时，秤砣停在粉笔印左边。放了一夜，没人添纱，秤砣得往右推一点。',
      '摸着还干爽。棉纤维能从空气里吸进一些水分，空气变干时又会放出去。',
      '那捆棉纱多了什么？',
      '空气里的水分',
      '新添的一束纱',
      '秤上的粉笔灰',
    ],
    k15: [
      '玻璃上的鱼',
      '两次上课，屋里都坐了十七个人，窗角也都挂着水珠。修好排风那次，墙上的表读数低了。',
      '“值日生把窗子擦亮，二氧化碳表的数还在往上走。”',
      '两次上课，变的是哪一项？',
      '排风状况',
      '上课人数',
      '窗角有没有水珠',
    ],
    k13: [
      '给水袋留把椅子',
      '旧楼撤走十六张床，却多出一把矮椅。椅背缝了个棉兜，里面躺着一只热水袋。',
      '“调到下铺后，临睡前把水袋取出来，放进兜里。”',
      '夜里，水袋搁在哪儿？',
      '椅背',
      '上铺',
      '脚边',
    ],
    s01: [
      '一张很长的星期二',
      '老葛星期二晚上进校，送奶车后半夜才到。那天交班时已是星期三。',
      '“女儿约我星期三试鞋。我跟她说，等我睡醒了再去。”',
      '最后约在什么时候？',
      '星期三下午',
      '星期二晚饭前',
      '交班那一刻',
    ],
  }
  const ids = street.map((_, i) => 'j' + String(i + 1).padStart(2, '0'))
  const locations = [0, 2, 3, 4, 6, 8, 12, 13, 14, 18, 20]
  const sign = (z) =>
    z === 0
      ? '旁听 · 测量班'
      : z === 8
        ? '一楼报刊区'
        : z === 2
          ? '街坊旧地图'
          : z === 6
            ? '看旧海图'
            : '借阅街坊剪报'
  const hours = (q) =>
    q.reason ||
    W.hm(q.start * 60) +
      '–' +
      W.hm(q.finish * 60) +
      ' · ' +
      (q.fee ? '¥' + q.fee : '免费') +
      ' · ' +
      q.min +
      ' 分钟'
  const site = (z) => Shangnanze.roles[z]?.indexOf('read') ?? -1
  const plan = (s) => (site(s.loc) < 0 ? null : W.visitPlan(s, s.loc, site(s.loc)))
  const local = (id) => ids.includes(id)
  const title = (id) => (local(id) ? street[ids.indexOf(id)][0] : Library.find(id)?.title)
  const record = (s) => s.studyNotes?.[s.studyShift?.slot]
  const draft = (s, id) => (s.studyNotes || []).findIndex((n) => n.id === id && n.stage !== 'bound')
  const number = (s, key, ...extra) => WorldSeed.stream(s.seed, 'study.' + key, W.day(s), s.loc, ...extra)
  function picks(s) {
    const main = locations.indexOf(s.loc)
    if (main < 0) return []
    const pool = ids.filter((_, i) => i !== main)
    const start = number(s, 'board')(pool.length)
    return [ids[main], pool[start], pool[(start + 3) % pool.length]]
  }
  function issue(s, id) {
    if (!local(id)) {
      if (!Library.find(id)) return '索引上没有这个号码。'
      if (Library.has(s, id)) return '这篇已经抄在随车本上了。'
      return Library.opening(s)
    }
    const q = plan(s)
    if (!q || s.loaded) return '先到街边的阅览台。'
    if (!q.open) return q.reason || '门上写着 ' + hours(q) + '。'
    if (!picks(s).includes(id)) return '今天换过报了。'
    if (s.breakDay === W.day(s)) return '今天的空当已经用掉了。'
    if (s.t + q.min * 60 > W.end) return '冬天就要结束了。'
    return ''
  }
  function racks(id) {
    const books = local(id) ? ids : Library.articles.filter((v) => v.code === id[0]).map((v) => v.id)
    const count = Math.min(4, Math.floor(books.length / 3))
    const i = books.indexOf(id)
    const first = Math.min(Math.floor(i / (count * 3)) * count * 3, books.length - count * 3)
    return [0, 1, 2].map((j) => books.slice(first + j * count, first + (j + 1) * count))
  }
  const range = (row) => row[0].toUpperCase() + '–' + row.at(-1).toUpperCase()
  function passages(id) {
    if (local(id)) return street[ids.indexOf(id)]
    if (Object.hasOwn(featured, id)) return featured[id]
    const a = Library.find(id)
    const parts = a.text.split(/(?<=。|！|？)(?!”|」)/u).filter(Boolean)
    const sentences = parts.filter((t) => t.length > 7 && t.length <= 36)
    const middle = Math.floor((parts.length - 3) / 2)
    const choices = sentences.length >= 3 ? sentences : parts
    const k = Math.min(choices.length - 1, Math.max(1, Math.floor(choices.length * 0.65)))
    const key = choices[k]
    const j = parts.indexOf(key)
    const others = choices.filter((t) => t !== key && t !== parts[j - 1] && t !== parts[j - 2])
    const wrong = [
      ...new Set([...others, ...parts.filter((t) => t !== key && t !== parts[j - 1] && t !== parts[j - 2])]),
    ]
    return [a.title, parts[j - 2] || parts[middle], parts[j - 1], '接着是哪一句？', key, wrong[0], wrong.at(-1)]
  }
  function puzzle(s, n = record(s)) {
    const [name, first, second, question, ...options] = passages(n.id)
    const answer = number({ ...s, t: n.at, loc: n.zone }, 'strip', n.id)(3)
    return { name, first, second, question, answer, options: [0, 1, 2].map((i) => options[(i + 3 - answer) % 3]) }
  }
  function route(n) {
    const z = n.zone === 0 ? 2 : n.zone === 2 ? 8 : n.zone === 8 ? 0 : [0, 2, 8][n.zone % 3]
    const i = site(z)
    const text = {
      0: '精工厂那排房，过了热力站，抬头找挂着铜尺的窗。',
      2: '沿河那头，挨着里巷澡堂。玻璃上还留着旧价目。',
      8: '到大学城，学生餐厅隔壁。门口那辆还书车有件毛衣。',
    }[z]
    return { z, i, text, place: W.zones[z][0] + ' · ' + Shangnanze.streets[z][i] }
  }
  function link(n, row) {
    const q = route(n)
    return row('nav:building:' + q.z + ':' + q.i, q.place, '旧停车票背面 · ' + q.text, '看街区', 'pin')
  }
  function margin(s, id, row) {
    const n = s.studyNotes?.find((n) => n.id === id && n.stage === 'bound')
    return !n || s.mode !== 'city' ? '' : link(n, row)
  }
  function notes(s, { row, note }) {
    const drafts = [],
      finished = []
    for (const [i, n] of (s.studyNotes || []).entries()) {
      if (n.stage !== 'bound') {
        if (s.mode === 'city')
          drafts.unshift(
            row(
              'study:resume:' + i,
              '续抄 · ' + title(n.id),
              W.when(n.at) + ' · 纸条还夹在随车本里',
              '翻开',
              'list'
            )
          )
      } else if (local(n.id)) {
        const [name, a, b, q, answer] = passages(n.id)
        finished.unshift(
          '<details class="su-scrap"><summary>' +
            W.when(n.at) +
            ' · ' +
            name +
            '</summary>' +
            note(a + b) +
            note(q + '　' + answer) +
            (s.mode === 'city' ? link(n, row) : '') +
            '</details>'
        )
      }
    }
    return (
      drafts.join('') +
      finished.slice(0, 3).join('') +
      (finished.length > 3
        ? '<details class="su-scrap"><summary>往日剪报 · ' +
          (finished.length - 3) +
          ' 张</summary>' +
          finished.slice(3).join('') +
          '</details>'
        : '')
    )
  }
  function exit(s, where) {
    const n = record(s)
    if (where === 'leaf' && n?.stage === 'bound' && !local(n.id)) return ['leaf:' + n.id]
    if (where === 'map' && n?.stage === 'bound') {
      const { z, i } = route(n)
      return ['area:' + z, 'building:' + z + ':' + i]
    }
    if (where === 'pages') return ['pages']
    if (where === 'index' && [2, 4].includes(Blocks.here(s, 8))) return ['hub:8:' + s.inside.floor, 'shelf']
    return ['area:' + s.loc]
  }
  const reading = (n) => '读完《' + title(n.id) + '》'
  function act(s, a, b, api) {
    const { assert, index } = api
    const p = s.studyShift
    const n = record(s)
    if (a === 'leave') {
      assert(p, '纸笔已经收好了。')
      delete s.studyShift
      return
    }
    assert(!s.loaded && !s.journey && !s.shift && !s.bench && !s.vendor?.shift, '先把手上的活交清。')
    if (a === 'resume') {
      const slot = index(b)
      const d = s.studyNotes?.[slot]
      assert(!p && d && d.stage !== 'bound', '这张纸条已经收好了。')
      s.studyShift = { zone: s.loc, at: s.t, slot }
      return
    }
    if (a === 'index') {
      assert(!p, '手里的索引还没放回去。')
      const why = issue(s, b)
      assert(!why, why)
      assert(local(b) || draft(s, b) < 0, '这篇有张纸条，夹在随车本里。')
      if (local(b)) s.inside = null
      s.studyShift = { zone: s.loc, at: s.t, id: b, stage: 'stack' }
      return
    }
    assert(p, '先取一张索引。')
    if (a === 'stack') {
      assert(p.stage === 'stack', '架上已经找到书了。')
      const row = racks(p.id)[index(b)]
      assert(row?.includes(p.id), '架头两端的号码没夹住 ' + p.id.toUpperCase() + '。再看看邻架。')
      p.stage = 'pull'
    } else if (a === 'pull') {
      assert(p.stage === 'pull', '还没站到书架前。')
      assert(b === p.id, '书脊上的号和索引不同。推回原位了。')
      p.stage = 'cover'
    } else if (a === 'turn') {
      assert(p.stage === 'cover', '书页已经翻过去了。')
      const why = issue(s, p.id)
      assert(!why, why)
      const floor = local(p.id) ? -1 : Blocks.here(s, 8)
      const q = local(p.id) ? plan(s) : null
      if (q) api.visit(s, q)
      else Library.read(s, p.id, api)
      if (s.mode === 'end' || s.failure) return
      const slip = { id: p.id, zone: s.loc, at: s.t, floor, stage: 'slip' }
      const slot = (s.studyNotes ??= []).push(slip) - 1
      s.studyShift = { zone: s.loc, at: s.t, slot }
      api.note(s, reading(slip), '两行字压在折角下，旁边夹着一张剪过角的旧停车票。')
    } else if (a === 'clip' && n?.stage === 'slip') n.stage = 'face'
    else if (a === 'reverse' && n?.stage === 'face') n.stage = 'compare'
    else if (a === 'choose' && n?.stage === 'compare') {
      assert(index(b) === puzzle(s, n).answer, '两处的字对不上。把纸条抽回来，再读一遍。')
      n.stage = 'pencil'
    } else if (a === 'write' && n?.stage === 'pencil') {
      if (!local(n.id)) {
        assert(!Library.has(s, n.id), '这篇已经抄好了。')
        ;(s.pages ??= {})[n.id] = s.t
      }
      n.stage = 'bound'
      api.note(s, '随车本 · ' + title(n.id), route(n).place + '。' + route(n).text)
    } else assert(false, '这张纸条已经翻过去了。')
  }
  function valid(s) {
    const p = s.studyShift
    if (s.studyNotes !== undefined) {
      if (!Array.isArray(s.studyNotes) || s.studyNotes.length > Library.articles.length + 100) return false
      const seen = new Set()
      let prior = 0
      for (const n of s.studyNotes) {
        if (
          !n ||
          !Number.isSafeInteger(n.at) ||
          n.at > s.t ||
          !Number.isInteger(n.zone) ||
          !title(n.id) ||
          !['slip', 'face', 'compare', 'pencil', 'bound'].includes(n.stage)
        )
          return false
        const t = n.at - (local(n.id) ? 65 : 60) * 60
        if (t < prior) return false
        prior = n.at
        if (local(n.id)) {
          const past = { ...s, loc: n.zone, t }
          const q = plan(past)
          const key = 'day' + W.day(past)
          if (
            !q ||
            !picks(past).includes(n.id) ||
            n.floor !== -1 ||
            seen.has(key) ||
            W.minute(past) < q.start * 60 ||
            W.minute(past) >= q.finish * 60
          )
            return false
          if (
            q.fee &&
            !s.l.entries.some(
              (e) => e.label === q.name && e.at === t && e.amount === -q.fee * 100 && /^pay\d+$/.test(e.id)
            )
          )
            return false
          seen.add(key)
        } else {
          if (
            n.zone !== 8 ||
            ![2, 4].includes(n.floor) ||
            seen.has(n.id) ||
            Library.has(s, n.id) !== (n.stage === 'bound') ||
            s.pages?.[n.id] < n.at
          )
            return false
          const f = Blocks.hubs[8].floors[n.floor]
          if (t % W.D < f.start * W.H || n.at % W.D > f.finish * W.H) return false
          seen.add(n.id)
        }
        if (!s.history.some((e) => e.at === n.at && e.title === reading(n))) return false
      }
    }
    if (p === undefined) return true
    if (
      !p ||
      s.mode !== 'city' ||
      s.loaded ||
      s.journey ||
      s.shift ||
      s.bench ||
      s.vendor?.shift ||
      p.zone !== s.loc ||
      p.at !== s.t
    )
      return false
    if (p.slot !== undefined)
      return Number.isSafeInteger(p.slot) && !!record(s) && p.stage === undefined && p.id === undefined
    return (
      ['stack', 'pull', 'cover'].includes(p.stage) &&
      !issue(s, p.id) &&
      (local(p.id) ? !s.inside : draft(s, p.id) < 0)
    )
  }
  globalThis.Study = Object.freeze({
    sign,
    hours,
    site,
    plan,
    picks,
    local,
    title,
    issue,
    draft,
    record,
    racks,
    range,
    puzzle,
    route,
    notes,
    margin,
    exit,
    act,
    valid,
  })
})()
