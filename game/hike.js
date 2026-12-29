;(() => {
  'use strict'
  const sites = {
    1: [
      '鱼市雨棚',
      '球门湾',
      '红缆角',
      'sea',
      ['鱼旗', '鱼市的青鲐旗', '码头要做条大鱼，缝完才发现，过年穿的那条裤子也一起上了天。'],
      ['球门', '两件外套的球门', '码头班和夜航班约了场球。风把客队球门吹进了主队球门。'],
      ['拖船', '红烟囱拖船', '锅炉还没热，送冰的小船已经把尾巴接上了。'],
    ],
    7: [
      '避风亭',
      '潮尺滩',
      '白塔岬',
      'sea',
      ['灯塔', '白塔的灯室', '塔下有个旧投币箱。倒出来，八枚纽扣，一枚港币，全是圆的。'],
      ['水尺', '红白潮尺', '“齐腰深”的刻线有两条。交接班的师傅，一个一米六，一个一米九。'],
      ['拖船', '夜航船的红烟囱', '船长早退休了。儿子接的班。进港时照旧把灯朝家里晃两晃。'],
    ],
    9: [
      '棋亭',
      '雪橇弯',
      '松岭顶',
      'hill',
      ['棋桌', '红方的棋桌', '有人给将帅各粘了个毛线帽。开局之前，先得分清哪位是红方。'],
      ['雪橇', '书包雪橇', '作业从拉链口飞出来，比主人提前一站下了坡。'],
      ['索道', '橙色吊厢', '下山最后一趟还空着一个座。专门留给山上卖票的。'],
    ],
    11: [
      '风障廊',
      '零公里',
      '试风台',
      'sea',
      ['翻牌', '翻面的指路牌', '风从海上来，箭头指向园区。陆风一起，园区又被它搬到了海里。'],
      ['零牌', '半个零的界桩', '渔港那头也有块零公里牌。两个零之间，夹了半天脚程。'],
      ['风机', '海面风机', '园里的同事打赌，叶子转过一圈要多久。有人提前掐表，赔了一周的咖啡。'],
    ],
    12: [
      '候车廊',
      '旧站牌',
      '北口桥',
      'rail',
      ['站钟', '铁架站钟', '站钟还照着旧时刻。送站的人到了月台，总觉得多赚了三分钟。'],
      ['手套', '栏杆上的红手套', '一只朝北，一只朝南。乘务员每天换一次方向，怕哪只一直晒不到太阳。'],
      ['列车', '雪线车头', '翻过这座山，司机就把车灯切到近光。山脚的屋顶也会闪两下。'],
    ],
    15: [
      '印房檐',
      '测冰口',
      '江心台',
      'city',
      ['楼钟', '楼顶钟面', '江边四座钟，整点依次敲响。最后一座总算赶上了第一座的报时。'],
      ['水尺', '冰缘水尺', '小时候刻的身高线还埋在白冰底下。今年多了一行小得多的脚印。'],
      ['拱桥', '蓝拱桥灯', '楼上的人管它叫彩虹，桥下修灯的人叫它七个回路。'],
    ],
    16: [
      '售票棚',
      '折返岛',
      '外环台',
      'rail',
      ['站钟', '末班车的钟', '真等到了末班车，才发现站钟上短的那根是晾围巾的。'],
      ['手套', '失物栏的红手套', '两只左手住在这里。它们的右手还在各自摸索着找回家的路。'],
      ['巴士', '行李舱巴士', '客车开出二十米又停了。卖橘子的追上来，冲着行李舱喊了一声“爸”。'],
    ],
    19: [
      '疗养廊',
      '贝壳滩',
      '海浴台',
      'sea',
      ['藤椅', '六楼藤椅', '腿底下写着六〇四。椅子倒比住客先适应了海边的生活。'],
      ['水尺', '退潮水尺', '最底下那格挂着一串贝壳。浪一退，每个壳里还有一小口海。'],
      ['灯塔', '白塔的转灯', '护士打好开水，照旧数了三轮灯，刚好凉到能喝。'],
    ],
    21: [
      '分选棚',
      '果筐坡',
      '北坡顶',
      'hill',
      ['苹果', '枝头最后一个苹果', '卖果子的说这是留给鸟的。鸟拿它当椅子，吃旁边的。'],
      ['雪橇', '果筐雪橇', '送完一筐果子，坐空筐滑下去。山脚的牌子写着“请勿倒放”。'],
      ['索道', '运果索道', '巡园的爷爷画了张乘车须知。第一条，苹果不许挤梨。'],
    ],
    23: [
      '展馆后檐',
      '灯桩埠',
      '河湾台',
      'city',
      ['翻牌', '撤展指路牌', '牌上的字已经揭掉，灯一照还能看见“永不落幕”。'],
      ['零牌', '起点那盏灯', '撤展的卡车开走了。最后一根发光棒被人绑在起跑线上。'],
      ['拱桥', '灯河桥拱', '一条街的灯映在水上，水里的倒影比招牌多亮了一秒。'],
    ],
  }
  const local = (s) => Object.hasOwn(sites, s.loc)
  const title = (z) => Shangnanze.streets[z][Shangnanze.roles[z].indexOf('walk')]
  const place = (z, n) => (n ? sites[z][n - 1] : '街口')
  const kind = (z) => sites[z][3]
  const night = (at) => at % 86400 < 6 * 3600 || at % 86400 >= 18 * 3600
  const subject = (z, n, at) => {
    const item = sites[z][3 + n]
    if (item[0] === '拖船' && !night(at) && z === 7)
      return ['拖船', '领航船的红烟囱', '白天进港的船全跟着它走。塔下的狗也跟着，走到水边才想起没船。']
    return item
  }
  const routes = [
    [0, 1, 720],
    [1, 3, 630],
    [0, 2, 480],
    [2, 3, 510],
    [1, 2, 240],
  ]
  const edge = (a, b) => routes.find(([x, y]) => (a === x && b === y) || (a === y && b === x))
  function air(s, at = s.t, z = s.loc) {
    const w = W.weather(s, at, z)
    const tidal = kind(z) === 'sea'
    const minute = Math.floor(at / 60)
    const phase = (minute + (W.seedAt(s.seed, 0, 'hike.tide', z) % 745)) % 745
    const high = tidal && phase >= 454 && phase < 649
    const rise = phase < 454 ? 454 - phase : 1199 - phase
    const falling = phase >= 550
    const storm = w.gust >= 15 || w.storm
    const block = high ? '涨潮' : storm ? '封道' : ''
    const west = Math.sin((w.degrees * Math.PI) / 180) > 0
    const protectedHigh = kind(z) !== 'sea' || Math.cos((w.degrees * Math.PI) / 180) >= -0.2
    return {
      w,
      tidal,
      rise,
      high,
      falling,
      west,
      protectedHigh,
      block,
      level: (1 + Math.cos(((phase - 550) * Math.PI * 2) / 745)) / 2,
    }
  }
  const ready = (s) =>
    s.hikeShift || { zone: s.loc, started: s.t, node: 0, next: 0, progress: 0, serial: 0, far: false }
  function road(s, to, u = ready(s), a = air(s)) {
    const start = u.node
    if (u.next !== start && to !== start && to !== u.next) return
    const link = edge(start === to ? u.next : start, to)
    if (!link) return
    const low = (link[1] === 2 && link[0] === 0) || link[0] === 2
    const stairs = link[0] === 1 && link[1] === 2
    const cover = !stairs && (low ? !a.protectedHigh : a.protectedHigh)
    const closed = u.progress ? '' : low || (stairs && to === 2) ? a.block : ''
    const portion = to === start ? u.progress : 100 - u.progress
    const sec = link[2] + (low && !cover && a.w.gust >= 9 ? 150 : 0)
    return { to, low, stairs, cover, closed, portion, sec, min: Math.ceil((portion * sec) / 6000) }
  }
  function viewfinder(s, node, at = s.t, z = s.loc) {
    const a = air(s, at, z)
    const day = Math.floor(at / W.D)
    const r = W.seedAt(s.seed, day, 'hike.aim', z, node)
    const x = (r % 2 ? 1 : -1) * (64 + (Math.floor(r / 10) % 43))
    const y = (node === 2 ? 1 : -1) * (21 + (Math.floor(r / 100) % 27))
    const focus = (node === 1 ? 65 : node === 2 ? 15 : 48) + (Math.floor(r / 1000) % 20)
    const light = night(at)
      ? 3
      : a.w.precip > 0.12 || a.w.visibility < 4
        ? -2
        : W.minute({ t: at }) < 470 || W.minute({ t: at }) > 975
          ? 1
          : -1
    return { x, y, focus, light, subject: subject(z, node, at), ...a }
  }
  function inspect(q, [x, y, f, ev]) {
    const dx = q.x - x,
      dy = q.y - y
    const frame = Math.abs(dx) <= 25 && Math.abs(dy) <= 18
    const sharp = Math.abs(f - q.focus) <= 5
    const lit = q.light === ev
    const cue = !frame
      ? Math.abs(dx) > 25
        ? dx > 0
          ? '镜头往右 →'
          : '← 镜头往左'
        : dy > 0
          ? '镜头往下 ↓'
          : '镜头往上 ↑'
      : !sharp
        ? f > q.focus
          ? '焦点落在后面，再近一点'
          : '前面清楚，再往远处调'
        : !lit
          ? ev > q.light
            ? '白花花的，减曝光'
            : '影子太沉，加曝光'
          : '合焦 · 按快门'
    return { frame, sharp, lit, cue, ok: frame && sharp && lit }
  }
  function begin(s, api, from = false) {
    api.assert(local(s) && !s.hikeShift, '先到有观景路的街口。')
    api.assert(!s.loaded, '工单还没签收。')
    s.hikeShift = { ...ready(s), from }
  }
  const urgent = (s) => Frost.canShelter(s) || !!Exposure.warning(s)
  function spend(s, sec, cover, api) {
    const end = Math.min(W.end, s.t + sec)
    const prior = urgent(s)
    s.walking = cover ? 'porch' : 'walk'
    try {
      while (s.t < end && s.mode === 'city') {
        api.advance(s, Math.min(3, (end - s.t) / 60))
        if (!prior && urgent(s) && s.mode === 'city') {
          api.note(
            s,
            '步道救护口',
            '巡护员拉开了路旁的护栏。' + (Exposure.warning(s) || '手冷得发僵，先上街找个避风处。')
          )
          delete s.hikeShift
          return false
        }
      }
    } finally {
      delete s.walking
    }
    return s.mode === 'city'
  }
  const integer = (n, a, b) => Number.isSafeInteger(n) && n >= a && n <= b
  const lensOk = (v) =>
    Array.isArray(v) &&
    v.length === 4 &&
    integer(v[0], -160, 160) &&
    integer(v[1], -80, 80) &&
    integer(v[2], 0, 100) &&
    integer(v[3], -4, 4)
  function move(s, u, fields, api) {
    const [to, progress] = fields
    const q = road(s, to)
    api.assert(fields.length === 2 && q && !u.lens, '先沿眼前这段路走。')
    api.assert(!q.closed, q.closed + '，横杆放下了。走上面的路。')
    api.assert(integer(progress, 1, q.portion), '脚下没路。')
    const going = to !== u.node
    const end = u.progress + (going ? progress : -progress)
    const elapsed = Math.abs(Math.round((end * q.sec) / 100) - Math.round((u.progress * q.sec) / 100))
    if (!spend(s, elapsed, q.cover, api)) return
    u.progress = end % 100
    u.next = u.progress ? (going ? to : u.next) : to
    if (!u.progress) {
      u.node = to
      if (to === 3) u.far = true
    }
    api.note(
      s,
      title(s.loc) + ' · ' + (u.progress ? '去' : '到') + place(s.loc, to),
      q.stairs
        ? '一层台阶，一层脚印。'
        : q.cover
          ? '靠着挡风墙，能听清自己的脚步。'
          : '领口一阵紧，风又灌进来了。'
    )
  }
  const edition = (s, z, t) => {
    const a = air(s, t, z).w
    return Number(night(t)) + 2 * Number(a.precip > 0.12 || a.visibility < 4)
  }
  function shutter(s, u, api) {
    api.assert(u.lens && u.proof === undefined, '先把相机举起来。')
    const at = s.t,
      q = viewfinder(s, u.node)
    const result = inspect(q, u.lens)
    if (!spend(s, 45, (u.node === 1 && q.protectedHigh) || (u.node === 2 && !q.protectedHigh), api)) return
    if (!result.ok) {
      u.miss = at
      api.note(s, '试片 · ' + place(s.loc, u.node), result.cue)
      return
    }
    u.proof = at
    delete u.miss
    s.hikeAlbum ??= []
    const slot = edition(s, s.loc, at)
    const replace = s.hikeAlbum.findIndex(([z, n, t]) => z === s.loc && u.node === n && edition(s, z, t) === slot)
    if (replace !== -1) s.hikeAlbum.splice(replace, 1)
    s.hikeAlbum.push([s.loc, u.node, at, ...u.lens])
    api.note(s, '留影 · ' + q.subject[1], q.subject[2])
  }
  function act(s, a, b, api) {
    if (a === 'move' && !s.hikeShift) begin(s, api)
    const u = s.hikeShift
    api.assert(u, '先沿路走到一台相机旁。')
    const [seq, ...fields] = typeof b === 'string' ? b.split('.').map(Number) : []
    api.assert(
      seq === u.serial && b === [seq, ...fields].join('.') && fields.every(Number.isSafeInteger),
      '路牌换了，抬头再看看。'
    )
    if (a === 'leave') {
      api.assert((!u.node && !u.progress && !u.lens) || urgent(s), '沿路折返，先到街口。')
      delete s.hikeShift
      if (u.far && !u.node && !u.progress && s.walked !== W.day({ t: u.started }))
        Streetside.finish(s, { started: u.started, which: 'open' }, false, api)
      else if (s.t > u.started)
        api.note(
          s,
          title(s.loc) + ' · 离开',
          u.node || u.progress ? '从救护口出了步道。' : '鞋底沾了一点路上的盐粒。'
        )
      return
    }
    if (a === 'move') move(s, u, fields, api)
    else if (a === 'raise') {
      api.assert(u.node && !u.progress && !u.lens, '还没走到脚架旁。')
      u.lens = [0, 0, 35, 0]
    } else if (a === 'lower') {
      api.assert(u.lens, '相机还在脚架上。')
      delete u.lens
      delete u.proof
      delete u.miss
    } else if (a === 'glass') {
      api.assert(
        u.lens && u.proof === undefined && lensOk(fields) && fields.join() !== u.lens.join(),
        '转环已经到头了。'
      )
      u.lens = fields
      delete u.miss
    } else if (a === 'snap') shutter(s, u, api)
    else api.assert(false, '先摸清手里的相机。')
    u.serial++
  }
  function valid(s) {
    const book = s.hikeAlbum
    if (book !== undefined) {
      if (!Array.isArray(book) || book.length > 120) return false
      let last = -1
      const seen = new Set()
      for (const row of book) {
        if (!Array.isArray(row)) return false
        const [z, n, t, ...v] = row
        if (
          !Number.isInteger(z) ||
          !Object.hasOwn(sites, z) ||
          !integer(n, 1, 3) ||
          !integer(t, last + 1, s.t - 45) ||
          !lensOk(v)
        )
          return false
        const id = [z, n, edition(s, z, t)].join()
        if (seen.has(id) || !inspect(viewfinder(s, n, t, z), v).ok) return false
        last = t
        seen.add(id)
      }
    }
    const u = s.hikeShift
    if (u === undefined) return true
    if (
      !u ||
      !local(s) ||
      s.mode !== 'city' ||
      s.inside ||
      s.loaded ||
      s.bench ||
      s.journey ||
      s.shift ||
      s.vendor?.shift ||
      s.loc !== u.zone ||
      !integer(u.started, 0, s.t) ||
      !integer(u.serial, 0, 1e8) ||
      !integer(u.node, 0, 3) ||
      !integer(u.next, 0, 3) ||
      !integer(u.progress, 0, 99) ||
      typeof u.far !== 'boolean' ||
      typeof u.from !== 'boolean' ||
      (u.progress ? !edge(u.node, u.next) : u.node !== u.next) ||
      (u.node === 3 && !u.far) ||
      (u.far && u.started + 990 > s.t) ||
      (!u.serial && (u.node || u.progress || u.far || u.started !== s.t))
    )
      return false
    if (u.lens === undefined) return u.miss === undefined && u.proof === undefined
    if (!u.node || u.progress || !lensOk(u.lens)) return false
    if (u.proof !== undefined)
      return (
        u.miss === undefined &&
        u.proof === s.t - 45 &&
        book?.at(-1)?.join() === [s.loc, u.node, u.proof, ...u.lens].join()
      )
    return u.miss === undefined || (u.miss === s.t - 45 && !inspect(viewfinder(s, u.node, u.miss), u.lens).ok)
  }
  globalThis.Hike = Object.freeze({
    local,
    title,
    place,
    kind,
    night,
    subject,
    routes,
    air,
    ready,
    road,
    viewfinder,
    inspect,
    begin,
    urgent,
    act,
    valid,
  })
})()
