;(() => {
  'use strict'
  if (!globalThis.CatStories) require('./cat-stories.js')
  const H = 3600,
    D = 24 * H
  const clinics = {
    2: { name: '沿河宠物医院', hours: '08:00–20:00', base: 96 },
    4: { name: '东站宠物医院', hours: '全天接诊', base: 128 },
  }
  const clamp = (n) => Math.max(0, Math.min(100, n))
  const home = (s) => s.cat?.phase === 'home'
  const parted = (s) => s.cat?.phase === 'dead' || s.cat?.phase === 'gone'
  const days = (s) => W.day({ t: s.cat.ended ?? s.t }) - W.day({ t: s.cat.adopted }) + 1
  const inWindow = (t) => t >= 2 * D && t < 4 * D
  const available = (s) =>
    s.mode === 'city' &&
    !s.prologue &&
    !s.loaded &&
    !s.journey &&
    !s.bench &&
    !s.shift &&
    !globalThis.Venues?.active(s) &&
    !s.vendor?.shift &&
    !s.cooking
  const street = (s) => {
    if (s.mode !== 'city' || !inWindow(s.t)) return -1
    if (s.cat) return s.cat.phase === 'street' ? s.cat.zone : -1
    return available(s) && !s.inside ? s.loc : -1
  }
  function notice(s) {
    if (s.cat || street(s) < 0) return
    s.cat = { phase: 'street', zone: s.loc, at: s.t }
  }
  const log = (s, api, title, text) => api.note(s, '小黄毛 · ' + title, text)
  const van = (s) => Garage.model(s) !== 'none' && !s.parking?.hold
  const hungry = (s) => s.cat.fed < 0 || s.t - s.cat.fed >= D
  const deadline = (s) => (!home(s) ? Infinity : (s.cat.fed < 0 ? s.cat.adopted : s.cat.fed + D) + 12 * H)
  const restless = (s) => deadline(s) - s.t <= 6 * H
  function part(s, api, phase) {
    const cold = phase === 'dead'
    s.cat.phase = phase
    s.cat.ended = s.t
    s.blue = Math.min(8, (s.blue || 0) + (cold ? 5 : 3))
    log(
      s,
      api,
      cold ? '最后一夜' : '空饭碗',
      cold
        ? '小黄毛没能熬过这阵冷，冻死了。你把旧衣角重新掖好。这次，没人再把它拆开了。'
        : '饿了太久，小黄毛自己跑出去找吃的了。你沿着街找了两遍，回来时，碗还在原地。'
    )
  }
  function check(s, api) {
    if (s.t >= deadline(s)) part(s, api, 'gone')
  }
  const ready = (s) => s.cat.health > 24 && s.cat.warmth >= 25 && !hungry(s)
  const recently = (s, at, hours) => at >= 0 && s.t - at < hours * H
  const heated = (s) => recently(s, s.cat.heated, 8)
  const hissing = (s) => recently(s, s.cat.hissed, 3)
  const issue = (s) => {
    const c = s.cat
    if (c.chill) return '耳尖冰凉，叫它也不抬头了。'
    if (restless(s)) return '它扒着箱沿往外探，空碗已经翻了。'
    if (!c.health) return '它抬不起头，呼吸很浅。得赶紧找兽医。'
    if (c.health <= 24) return '它蔫得厉害，碰一下都在抖。'
    if (c.warmth < 25) return '缩成一团，连尾巴尖都在打颤。'
    if (hungry(s)) return '空碗让它推得当当响。'
    if (!c.treated) return '左前爪的伤口还没处理。'
    return ''
  }
  function tick(s, api) {
    if (!home(s)) return
    const c = s.cat
    if (s.t - c.adopted < H) return
    const hour = s.t / H
    const before = c.health,
      warm = c.warmth
    const suite = s.innShift?.stage === 'room' && s.innRoom
    const room = s.lodging === 'hotel' || (!van(s) && (s.warming || s.inside))
    const temp = suite
      ? Inn.ambient(s).temp
      : room
        ? 18
        : van(s)
          ? (s.cabin?.temp ?? api.temperature(s))
          : api.temperature(s)
    const loss = temp >= 12 ? -2 : temp >= -3 ? 1 : temp >= -17 ? 2 : temp >= -30 ? 3 : 4
    const pad = c.heated >= 0 && s.t - c.heated <= 8 * H
    const bedding = van(s) && W.spread(s.bed) && hour % 2 === 0
    c.warmth = clamp(c.warmth - loss + (pad ? 3 : 0) + (bedding ? 1 : 0))
    c.chill = c.warmth <= 8 && temp < 0 && !pad ? c.chill + 1 : 0
    if (c.chill === 1) log(s, api, '冷透了', '小黄毛的耳尖摸上去像冰。刚才还在抖，这会儿连抖都不抖了。')
    if (c.chill >= 4) {
      const risk = 12 + (c.chill - 4) * 16 + (c.health < 35 ? 20 : 0) + (temp < -20 ? 12 : 0)
      if (api.seedAt(s.seed, 187000 + hour, 'cat.frost') % 100 < risk) return part(s, api, 'dead')
    }
    const empty = restless(s)
    if (empty && deadline(s) - s.t > 5 * H) log(s, api, '箱沿', '小黄毛闻了好几遍空碗，开始扒着箱边往街上探头。')
    const cold = c.warmth < 20
    if (empty || cold) {
      c.health = clamp(c.health - Number(empty) - Number(cold))
      if (hour % 6 === 0) c.trust = clamp(c.trust - 2)
    } else if (hour % 3 === 0 && c.health > 0) {
      if (!c.treated) c.health--
      else if (!hungry(s) && c.warmth >= 35) c.health = clamp(c.health + 1)
    }
    if (!c.health && before) log(s, api, '急诊', issue(s))
    else if (before > 24 && c.health <= 24) log(s, api, '没精神', issue(s))
    else if (warm >= 25 && c.warmth < 25) log(s, api, '箱子里', '它把爪子藏进肚皮底下，纸板还在轻轻响。')
    if (hour % 24 === 6 && (c.health <= 24 || empty || cold)) s.blue = Math.min(8, (s.blue || 0) + 1)
  }
  const milestones = [
    [15, '半步', '你添完水，它头一回没往后退。你也没动。两双脚离得只剩半步。'],
    [35, '试用期满', '手还没碰到它，它先拿下巴蹭了一下。你偷偷笑了。它立刻补了一声哈。'],
    [60, '留座', '它正趴在摊开的旧衣上。看见你来，尾巴一收，腾出刚好够坐的一小块。'],
    [90, '两串脚印', '去倒水没带它。回头一看，小梅花印一路追上来，走到你脚边就停了。'],
  ]
  function bond(s, api, amount) {
    const c = s.cat
    c.trust = clamp(c.trust + amount)
    for (const [level, title, text] of milestones)
      if (c.peak < level && c.trust >= level) log(s, api, title, text)
    c.peak = Math.max(c.peak, c.trust)
  }
  function vet(s, zone = s.loc) {
    const clinic = clinics[zone]
    if (!clinic) return null
    const c = s.cat
    const emergency = home(s) && (c.health <= 15 || c.chill > 0)
    const review = home(s) && c.treated && !emergency
    const min = emergency ? 60 : review ? 25 : 45
    const price = clinic.base + (emergency ? 80 : review ? -48 : 0)
    const title = emergency ? '急诊与复温' : review ? '复诊开药' : '检查、清创包扎'
    const time = s.t % D
    const closed = zone === 2 && (time < 8 * H || time + min * 60 > 20 * H)
    const reason =
      zone !== s.loc
        ? '还没到这家医院。'
        : closed
          ? '这会儿接不完这趟诊。'
          : !home(s)
            ? '没带猫来。'
            : review && c.health >= 85
              ? '医生看了看，今天不用开药。'
              : ''
    return { ...clinic, min, price, title, reason }
  }
  const signals = {
    blink: '它慢慢眯起眼，尾巴圈住前爪。',
    string: '纸绳拖过地面。它屁股没动，脑袋跟着转了半圈。',
    chin: '它侧过脸来，下巴刚好架在箱沿上。',
    hiss: '它躲在箱后探出个圆头，冲你轻轻哈一下，又躲回去。尾巴尖在打钩。',
  }
  function signal(s) {
    const c = s.cat
    if (recently(s, c.visited, 6))
      return { text: hissing(s) ? '耳朵压平了。它还在生气。' : '脑袋埋进尾巴里，谁也不理。' }
    const pool =
      c.trust >= 60
        ? ['blink', 'string', 'chin', 'hiss']
        : c.trust >= 35
          ? ['blink', 'string', 'chin']
          : ['blink', 'string']
    const id = pool[W.seedAt(s.seed, 73100 + Math.floor(s.t / (6 * H)), 'cat.signal') % pool.length]
    return { id, text: signals[id] }
  }
  const games = {
    blink: ['坐远些，慢慢眨眼', 15],
    string: ['晃晃纸绳', 10],
    chin: ['挠挠下巴', 5],
    hiss: ['学它哈一声', 3],
  }
  const replies = {
    blink: [
      '你眨了一下。它眨了半下。剩下半下，大概还在考虑。',
      '你睁眼时它挪近了一点。再眨一次，它干脆把头抵在你膝盖上。',
    ],
    string: [
      '你假装没看它。纸绳突然被拽走，箱子里传来一阵很忙的声音。',
      '它叼回纸绳，放在你脚背上。原来刚才是它在遛你。',
    ],
    chin: [
      '它把下巴递过来。摸完左边，又很严肃地把右边递过来。',
      '它舒服得忘记哈气。等你停手，才想起来，哈了一小声。',
    ],
    hiss: [
      '它愣住了。隔着纸箱，你俩一人一句，谈成了什么谁也不知道。',
      '它哈，你哈。它打了个哈欠。你没忍住也打了一个。',
    ],
  }
  const lanes = ['左', '中', '右']
  function match(s) {
    const c = s.cat
    if (!home(s) || !ready(s) || !c.treated || c.trust < 15 || c.matchAt >= s.t - (s.t % D)) return null
    const roll = W.seedAt(s.seed, 85900 + W.day(s), 'cat.keeper')
    const lane = roll % 3
    const tease = c.matches >= 3 && roll % 5 < 2
    const tail = (lane + (tease ? 2 : 1)) % 3
    const gap = 3 - lane - tail
    const hint =
      '一只爪子按着' +
      lanes[lane] +
      '路，尾巴横在' +
      lanes[tail] +
      '路。' +
      (tease ? '眼睛偏偏盯住了' + lanes[gap] + '路，尾巴也往那边挪了。' : '你动一下脚尖，它就动两下屁股。')
    return { hint, target: tease ? tail : gap }
  }
  function episode(s) {
    return home(s) && s.cat.health > 24 && s.cat.warmth >= 20 ? CatStories.next(s, days(s)) : null
  }
  function plan(s, key) {
    if (!available(s) || typeof key !== 'string') return null
    if (street(s) === s.loc) {
      if (key === 'adopt') return { title: '领养小黄毛', min: 20 }
      if (key === 'decline') return { title: '托店主联系救助站', min: 5 }
      return null
    }
    if (!home(s)) return null
    const c = s.cat
    if (key === 'vet') return vet(s)
    if (key === 'feed' || key === 'can') {
      const item = key === 'can' ? 'd90' : 'd89'
      const reason = !Provisions.has(s, item)
        ? '手边没这份口粮。'
        : recently(s, c.fed, 16)
          ? '碗里还有，闻一下就走了。'
          : ''
      return { title: '喂' + Provisions.item(item).name, item, min: 8, reason }
    }
    if (key === 'nest')
      return { title: '垫厚纸箱，陪它取暖', min: 20, reason: recently(s, c.nested, 6) ? '衣角刚刚掖好。' : '' }
    if (key === 'heat')
      return {
        title: '把暖贴隔在箱壁外',
        min: 5,
        reason: heated(s) ? '箱壁还暖着。' : !s.heat ? '没有暖贴了。' : '',
      }
    if (Object.hasOwn(games, key)) {
      const [title, min] = games[key]
      const cue = signal(s)
      return { title, min, cue: cue.id, reason: !ready(s) ? issue(s) : !cue.id ? cue.text : '' }
    }
    if (key === 'reply0' || key === 'reply1') {
      const story = episode(s)
      const pick = Number(key.at(-1))
      if (story) return { ...story.choices[pick], story, pick }
    }
    if (['left', 'middle', 'right'].includes(key)) {
      const game = match(s)
      const aim = ['left', 'middle', 'right'].indexOf(key)
      if (game) return { title: '踢' + lanes[aim] + '路', min: 8, scored: game.target === aim }
    }
    return null
  }
  function meet(s, api, key) {
    if (key === 'decline') {
      s.cat.phase = 'declined'
      return api.note(s, '苹果箱', '店主给救助站报了地址。走出半条街，你听见他还在跟猫解释那是一双干净的手套。')
    }
    Object.assign(s.cat, {
      phase: 'home',
      adopted: s.t,
      health: 40,
      warmth: 36,
      trust: 2,
      peak: 2,
      treated: false,
      fed: -1,
      nested: -1,
      heated: -1,
      visited: -1,
      hissed: -1,
      storyAt: -1,
      choices: [],
      chill: 0,
      matchAt: -1,
      goals: 0,
      matches: 0,
    })
    log(s, api, '小黄毛', '把苹果箱往身边一放，它就不走了。你叫它小黄毛。它对这个名字哈了两声。')
  }
  function play(s, api, key, q) {
    const c = s.cat
    c.visited = s.t
    if (key === q.cue) {
      api.pleasant(s)
      log(s, api, q.title, replies[key][Number(c.trust >= 60)])
      bond(s, api, c.trust < 15 ? 3 : c.trust < 35 ? 2 : 1)
    } else if (key === 'blink') {
      log(s, api, '装睡', '它忙它的，你坐你的。过了一阵，它不再拿余光盯着你了。')
      if (c.trust < 15) bond(s, api, 1)
    } else {
      c.hissed = s.t
      log(
        s,
        api,
        '哈！',
        key === 'hiss'
          ? '你才哈了半声。它的耳朵就消失了，剩下一张圆脸，冲你一口气哈了三声。'
          : key === 'chin'
            ? '手刚伸到半路，迎面一声哈。你只好顺势挠了挠自己的下巴。'
            : '它按住纸绳，哈了一声。你把绳子往回一抽，没抽动。'
      )
      bond(s, api, -3)
    }
  }
  function act(s, key, api) {
    const q = plan(s, key)
    api.assert(q, s.loaded ? '先把货送完。' : '这会儿办不了。')
    api.assert(!q.reason, q.reason)
    api.assert(s.t + q.min * 60 <= W.end, '来不及在入春前办完了。')
    if (q.item) {
      api.assert(Provisions.take(s, q.item), '手边没这份口粮。')
      s.cat.fed = s.t
    }
    if (key === 'heat' || key === 'nest') {
      const pad = key === 'heat'
      if (pad) {
        s.heat--
        s.cat.heated = s.t
      } else s.cat.nested = s.t
      s.cat.warmth = clamp(s.cat.warmth + (pad ? 25 : 36))
      s.cat.chill = 0
    }
    if (key === 'vet') {
      api.counter(s, q.name + ' · ' + q.title, q.price)
      s.cat.chill = 0
      s.cat.warmth = Math.max(65, s.cat.warmth)
      api.indoors(s, q.min)
    } else api.advance(s, q.min)
    if (s.failure || parted(s)) return
    if (key === 'adopt' || key === 'decline') return meet(s, api, key)
    const c = s.cat
    if (key === 'vet') {
      const first = !c.treated
      c.treated = true
      c.health = clamp(c.health + (first ? 45 : 35))
      c.warmth = Math.max(65, c.warmth)
      log(
        s,
        api,
        q.name,
        first
          ? '医生刚把绷带打好结，它就用包好的爪子，把病历本推下了桌。'
          : '医生问它这两天胃口怎么样。它把装药的纸袋咬出两个洞。'
      )
    } else if (q.item) {
      c.warmth = clamp(c.warmth + 5)
      if (c.warmth > 8) c.chill = 0
      const can = key === 'can'
      if (c.health && c.treated) c.health = clamp(c.health + (can ? 6 : 2))
      log(s, api, q.title, CatStories.meal(s, can))
      if (c.health && c.trust < 15) bond(s, api, 1)
    } else if (key === 'nest' || key === 'heat') {
      const pad = key === 'heat'
      log(
        s,
        api,
        '苹果箱',
        pad
          ? '隔着纸板摸了摸，暖意透进来了。它很快就挪到了这一侧。'
          : '旧衣角折了三折。它当着你的面拆了一折，这才肯趴下。'
      )
    } else if (q.story) {
      c.choices.push(q.pick)
      c.storyAt = s.t
      log(s, api, q.story.title, q.reply)
      if (ready(s)) {
        bond(s, api, q.trust)
        if (q.trust > 0) api.pleasant(s)
      }
    } else if (q.scored !== undefined) {
      c.matchAt = s.t
      c.matches++
      if (q.scored) c.goals++
      log(s, api, '纸团杯', CatStories.score(c, q.scored))
      api.pleasant(s)
    } else play(s, api, key, q)
  }
  function afterword(s) {
    const c = s.cat
    if (c.phase === 'dead') return '那件垫箱子的旧衣服，你一直没舍得扔。'
    if (c.phase === 'gone') return '每次路过那扇卷帘门，你还是会往底下看一眼。'
    if (s.failure) return '那只苹果箱上，还粘着几根橘色的短毛。'
    if (c.health <= 24) return '冰化开了。你抱起纸箱，往宠物医院去。'
    if (c.trust >= 90) return '今天的太阳晒得人犯困。手背上又落下一只爪子。这次谁也没先松开。'
    return c.trust >= 35 ? '窗上的冰花化了。一人一猫，并排看了一阵子水。' : '苹果箱开了条缝。春天的第一声哈。'
  }
  function valid(s) {
    const c = s.cat
    if (c === undefined) return true
    const integer = (v, lo, hi) => Number.isSafeInteger(v) && v >= lo && v <= hi
    if (
      !c ||
      s.mode === 'office' ||
      !integer(c.zone, 0, W.zones.length - 1) ||
      !integer(c.at, 2 * D, s.t) ||
      !inWindow(c.at)
    )
      return false
    if (!home(s) && !parted(s)) return ['street', 'declined'].includes(c.phase) && Object.keys(c).length === 3
    if (!integer(c.adopted, c.at + 1200, Math.min(s.t, 4 * D + 1199))) return false
    if (parted(s) ? !integer(c.ended, c.adopted, s.t) : c.ended !== undefined || s.t >= deadline(s)) return false
    if (!integer(c.chill, 0, 10) || (c.phase === 'dead' && c.chill < 4)) return false
    if (c.phase === 'gone' && c.ended !== (c.fed < 0 ? c.adopted : c.fed + D) + 12 * H) return false
    const time = (t) => integer(t, c.adopted, c.ended ?? s.t)
    const elapsed = days(s)
    return (
      typeof c.treated === 'boolean' &&
      [c.health, c.warmth, c.trust, c.peak].every((n) => integer(n, 0, 100)) &&
      c.peak >= c.trust &&
      (c.treated || c.health <= 40) &&
      [c.fed, c.heated, c.nested, c.visited, c.hissed, c.storyAt, c.matchAt].every((t) => t === -1 || time(t)) &&
      c.hissed <= c.visited &&
      Array.isArray(c.choices) &&
      c.choices.length <= Math.min(CatStories.count, elapsed) &&
      c.choices.every((n) => n === 0 || n === 1) &&
      (c.storyAt === -1) === !c.choices.length &&
      integer(c.matches, 0, elapsed) &&
      integer(c.goals, 0, c.matches) &&
      (c.matchAt === -1) === !c.matches &&
      (!c.matches || (c.treated && c.peak >= 15))
    )
  }
  globalThis.StreetCat = Object.freeze({
    clinics,
    vet,
    home,
    parted,
    street,
    notice,
    issue,
    hungry,
    restless,
    deadline,
    check,
    ready,
    heated,
    hissing,
    tick,
    days,
    games,
    signal,
    match,
    episode,
    plan,
    act,
    afterword,
    valid,
  })
})()
