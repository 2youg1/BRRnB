import { isObject } from 'effect/Predicate'
import type { WorldState as State, Seed } from './state'
import { WorldSeed } from './seeds.ts'
import { htmlText } from './markup.ts'
import { Tracks } from './tracks.ts'
import type { Track } from './track'
import type { AirwaveApi } from './airwave'

type TitleTrack = Pick<HTMLMediaElement, 'muted' | 'paused' | 'pause' | 'play' | 'volume'>
type Deck = { id: number; media: HTMLAudioElement; gain: number; fade: number; starting: boolean }
type Timer = ReturnType<typeof setInterval> | 0
type Bookmark = { id: number; seek: number }
type Dependencies = {
  AudioContext?: typeof AudioContext
  Airwave: Pick<AirwaveApi, 'reception' | 'stations'>
  Driving: { active(s: State): unknown }
  W?: { pressures?(s: State): readonly { key: string; at: number }[]; winter?(s: State): { stage: string } }
  Pantry?: { nutrition(s: State): { missing?: readonly string[]; plain?: unknown } }
  Winter?: { phase?(s: State): string }
  Frost?: { level(s: State): number }
  Rhinitis?: { pending(s: State): unknown }
  Dispatch?: { dirty(s: State): unknown; hasAddress(s: State): unknown }
  Coda?: { key?(s: State): string }
  Foley?: { volumeMix?(volume: number): void }
}
function hasClosest(target: EventTarget | null): target is EventTarget & Pick<Element, 'closest'> {
  return !!target && 'closest' in target && typeof target.closest === 'function'
}
export function createRadio(deps: Dependencies) {
  const stations = deps.Airwave.stations
  const modes = ['随行调频', '固定频道', '专辑连播']
  const key = 'empty-van.radio.v1'
  const read = (): Record<string, unknown> => {
    try {
      const data: unknown = JSON.parse(localStorage.getItem(key) ?? 'null')
      return isObject(data) ? data : {}
    } catch {
      return {}
    }
  }
  const settings = read()
  const finite = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n)
  const clamp = (n: number) => Math.min(1, Math.max(0, n))
  const pad = (n: number) => String(n).padStart(2, '0')
  const time = (n: number) => pad(Math.floor(n / 60)) + ':' + pad(Math.floor(n % 60))
  const channel = (id: number) => Tracks[id - 1]?.station ?? 0
  const library = () =>
    Tracks.filter((t) => Number.isInteger(t.id) && t.id >= 1 && t.src).sort((a, b) => a.id - b.id)
  const playlist = (i: number) => library().filter((t) => channel(t.id) === i)
  const current = () => library().find((t) => t.id === id)
  const dial = () => stations[channel(id)]
  const volumeDefault = 0.42
  let volume = finite(settings.volume) ? clamp(settings.volume) : volumeDefault
  let paused = settings.paused === true
  let mode = finite(settings.mode) && [0, 1, 2].includes(settings.mode) ? settings.mode : 0
  let id = finite(settings.id) && Number.isInteger(settings.id) && settings.id >= 1 ? settings.id : 1
  let seek = finite(settings.seek) && settings.seek >= 0 ? settings.seek : 0
  type LiveSignals = Extract<ReturnType<typeof signals>, { zone: number }>
  type Scene = {
    hour: number
    night: boolean
    weather: string
    temp: number
    day: number
    area: string
    seed: Seed
    signals: Partial<LiveSignals> | Extract<ReturnType<typeof signals>, { ended: true }>
  }
  let scene: Scene = {
    seed: 0,
    signals: {},
    hour: 9,
    night: false,
    weather: '多云',
    temp: 0,
    day: 1,
    area: '北岸工业园',
  }
  const codas = Object.freeze({
    lost: 39,
    frost: 79,
    hunger: 73,
    fatigue: 42,
    air: 71,
    health: 75,
    dui: 39,
    crash: 75,
    spring: 81,
  })
  const isCoda = (v: unknown): v is keyof typeof codas => typeof v === 'string' && Object.hasOwn(codas, v)
  const endings = {
    lost: '结算窗　柜台后面的人把日历撕下了一张。',
    frost: '气象台　风向标上的冰，今年一直没有落下来。',
    hunger: '收摊以后　洗过的饭盒倒扣在窗口。',
    fatigue: '末班车　打卡钟走了。门口的队伍还没动。',
    air: '卸货口　下一辆车正在倒进来。',
    health: '走廊尽头　那盏灯留到了换班。',
    dui: '路口　查酒驾的锥桶收起来了。',
    crash: '交通台　刚才封闭的路段已经放行。',
    spring: '今天不报路况了。河面上，有船。',
  }
  let titleTrack: TitleTrack | null = null
  let titleFade: Timer = 0
  let titleVersion = 0
  let interlude = ''
  let stored: Bookmark | null = null
  let preset: { original: Bookmark; retuned: boolean } | null = null
  let signalGain = 1
  let inTunnel = false
  let terminal = false
  let pending = false
  let started = 0
  let program = ''
  const visits = new Map<string, number>()
  const bookmark = new Map<number, number>()
  let enabled = false
  let deck: Deck | null = null
  let outgoing: Deck | null = null
  let fadeTimer: Timer = 0
  let hissContext: AudioContext | null = null
  let noise: AudioBufferSourceNode | null = null
  let error = ''
  let lastWrite = 0
  const playing = () => !!(enabled && !paused && deck && !deck.media.paused && !error)
  const position = () => (deck && deck.id === id && deck.media.readyState ? deck.media.currentTime : seek)
  const duration = () => {
    const actual = deck?.id === id ? deck.media.duration : 0
    return Number.isFinite(actual) && actual > 0 ? actual : Number(current()?.duration) || 0
  }
  function remember() {
    lastWrite = Date.now()
    try {
      localStorage.setItem(
        key,
        JSON.stringify({ volume, mode, paused, ...(stored || preset?.original || { id, seek: position() }) })
      )
    } catch {
      return
    }
  }
  function signals(w: State) {
    if (w.mode === 'end') {
      const cause = deps.Coda?.key?.(w) || w.ending
      return {
        mode: 'end',
        ended: true as const,
        coda: isCoda(cause) ? cause : w.failure ? 'frost' : 'spring',
      }
    }
    const last = w.trail?.at(-1)
    const pressure = deps.W?.pressures?.(w)?.at(-1)
    const diet = Array.isArray(w.eaten) ? deps.Pantry?.nutrition(w) : null
    const stage = deps.Winter?.phase?.(w) || deps.W?.winter?.(w)?.stage || 'normal'
    const cold = deps.Frost?.level(w) || 0
    return {
      mode: w.mode,
      zone: w.loc,
      job: w.bench?.job?.kind || (w.shift?.academy ? 'academy' : w.shift ? 'trade' : ''),
      route: w.journey ? (w.journey.stopped ? 'stop' : w.journey.bus ? 'bus' : 'road') : '',
      stage,
      cold,
      inside: !!w.inside,
      freight: !!w.loaded,
      platform: w.vendor?.shift?.q?.k || '',
      cooking: !!w.cooking,
      clinic: !!deps.Rhinitis?.pending(w),
      meal: w.t - w.lastMeal,
      hungry: w.empty >= 12 || w.t - w.lastMeal >= 18 * 3600,
      missed: !!(diet?.missing?.length || diet?.plain),
      power: w.p?.charge <= 80,
      pressure: pressure?.key,
      breaking: pressure && w.t - pressure.at < 6 * 3600,
      unwashed: !!deps.Dispatch?.dirty(w),
      noMail: deps.Dispatch?.hasAddress(w) === false,
      label: w.history?.at(-1)?.title || last?.label || '',
      recent: last?.kind,
      cabin: (w.packUntil ?? 0) > w.t || w.lodging === 'heat',
    }
  }
  function score(s: Scene) {
    const w = s.signals
    const { hour: h, day: d, temp: t, weather: sky } = s
    const key = w.pressure ?? ''
    const night = h >= 21 || h < 5
    const cues = (name: string, list: number[], priority = 0) => ({ name, list, priority })
    const station = (i: number, name: string) =>
      cues(
        name,
        playlist(i).map((track) => track.id)
      )
    if (w.ended) return cues('尾声', [codas[w.coda] || 79], 3)
    if (w.mode === 'office') return cues('早班打卡', [52, 3, 5], 3)
    if ((w.cold ?? 0) >= 3) return cues('手心的霜', [29, 43, 32], 2)
    if (d >= 99) return cues('返潮的河岸', [80, 45, 44], 2)
    if (w.label === '十点整') return cues('门禁注销', [3, 5, 4], 1)
    if (w.job === 'academy')
      return h >= 4 && h < 10 ? cues('交班前', [56, 54], 2) : cues('夜巡', [53, 54, 55, 56], 2)
    if (w.route === 'stop' || w.label === '集体宿舍') return cues('中途歇脚', [62, 64, 61], 1)
    if (!w.inside && (t <= -37 || (w.stage === 'lock' && t <= -29))) return cues('寒潮中心', [65, 66, 32, 34], 2)
    if (w.clinic) return cues('门诊存根', [61, 59, 26], 1)
    if (w.cooking || w.platform === 'noodles') return cues('灯下的灶台', [47, 21, 73], 1)
    if (w.platform === 'taxi')
      return night ? cues('夜班空车', [38, 40, 13], 1) : cues('巡游代班', [17, 12, 48], 1)
    if (w.platform === 'courier') return cues('街灯下的车铃', [26, 21, 6, 27], 1)
    if (w.platform === 'freight') return cues('小货快运', [11, 15, 16], 1)
    if (w.label === '车窗内' || (w.cabin && !w.job && !w.route && !w.inside))
      return cues('车厢背风面', [58, 57, 59, 60], 1)
    if (w.route === 'bus') return cues('中途上车', [63, 22, 62], 1)
    if (w.route || w.job === 'drive' || w.freight) {
      if (key === 'lanes') return cues('绕行', [68, 49, 14], 1)
      if (w.freight) return cues('重车过桥', [16, 49, 11, 10], 1)
      if (night) return cues('高架末班', [13, 40, 17, 18], 1)
      return station(1, '高架路')
    }
    if (w.job) return key === 'checks' || key === 'docks' ? cues('等回单', [71, 72, 69], 1) : station(8, '这班活')
    if (w.recent === 'meet') return cues('街坊', [73, 75, 50, 27], 1)
    if (w.label === '洗护单' || w.label === '开门通风') return cues('晾衣绳', [74, 19, 60], 1)
    if (w.label === '吃过了') return cues('擦净桌面', [47, 73, 21], 1)
    if (w.label === '林檎来信') return cues('林檎来信', [78, 20, 27], 1)
    if (w.label === '深夜短片') return cues('深夜短片', [77, 38, 20], 1)
    if (w.power) return cues('余电', [31, 76, 79], 1)
    if (w.breaking) {
      const news: Record<string, number> = {
        lanes: 68,
        overnight: 41,
        catering: 73,
        checks: 71,
        reroute: 5,
        rent: 75,
        station: 76,
        coldchain: 66,
        linen: 19,
        docks: 52,
        tariff: 77,
        lease: 61,
      }
      if (news[key]) return cues('换刊', [news[key], 23, 26], 1)
    }
    if (w.hungry || (w.missed && (w.meal ?? 0) >= 6 * 3600) || (key === 'catering' && (w.meal ?? 0) >= 5 * 3600))
      return cues('隔街饭香', [73, 47, 22, 21])
    if (w.noMail && (key === 'lease' || w.zone === 4)) return cues('查无此人', [78, 61, 39])
    if (w.unwashed && (key === 'reroute' || key === 'linen')) return cues('旧袖口', [19, 5, 74])
    if (['tariff', 'station'].includes(key) && night) return cues('信号微弱', [76, 77, 78, 79])
    if (d === 72 || d === 73) return cues('新旧年交界', [36, 25, 73])
    if (w.inside || ([4, 10, 12, 16].includes(w.zone ?? -1) && !night)) return station(7, '站台下')
    if ((w.cold ?? 0) >= 2 || w.stage === 'lock' || sky === '冻雨' || t <= -23) return station(3, '雪线')
    if (w.stage === 'thaw' && h < 13) return cues('解封线', [67, 46, 9], 1)
    if (night && key === 'rent') return cues('借宿', [75, 37, 41])
    if (night && key === 'overnight') return cues('场地改租', [41, 38, 40])
    if (night) return station(4, '寂静车场')
    if ((w.stage === 'watch' && h >= 16) || t <= -16) return cues('北风有信', [28, 35, 33, 43])
    if (h < 11) return station(0, '清晨')
    if (h < 17 && !s.night) return station(1, '沿江')
    return station(2, '起灯')
  }
  function chapterAt(track: Track | undefined, now: number) {
    const parts = track?.parts
    if (!parts) return -1
    for (let i = parts.length - 1; i >= 0; i--) if (parts[i].start <= now) return i
    return -1
  }
  function movement() {
    const track = current()
    const pieces = track?.parts || []
    const i = chapterAt(track, position())
    if (i < 0 || pieces.length < 2) return track?.family || ''
    return ['Ⅰ', 'Ⅱ', 'Ⅲ'][i] + ' / ' + pieces[i].title
  }
  function levels() {
    const bins = current()?.spectrum || ''
    const pos = Math.min(Math.floor(position() * 4) * 7, bins.length - 7)
    return Array.from({ length: 7 }, (_, i) => (pos < 0 ? 1 : Math.max(1, parseInt(bins[pos + i], 16))))
  }
  function chapterSwitch(track: Track | undefined, now: number) {
    if (!track?.parts?.length) return ''
    const active = chapterAt(track, now)
    return (
      '<div class="bc-switch" role="group" aria-label="跳至乐章">' +
      track.parts
        .map(
          (p, i) =>
            '<button data-radio="part-' +
            i +
            '" ' +
            selection(i === active) +
            ' aria-label="第 ' +
            (i + 1) +
            ' 乐章，' +
            htmlText(p.title) +
            '，' +
            time(p.start) +
            '"><span>' +
            ['Ⅰ', 'Ⅱ', 'Ⅲ'][i] +
            '</span> ' +
            time(p.start) +
            '</button>'
        )
        .join('') +
      '</div>'
    )
  }
  function bulletin() {
    const { hour, weather, temp, day, area } = scene
    const w = scene.signals
    if (w.ended) return endings[w.coda]
    if (w.mode === 'office') return '早班快讯　园区东门的打卡钟比广播快了两分钟。'
    if ((w.cold ?? 0) >= 3) return '听众来信　手指冷得没法写字，在这里按了个手印。'
    if (w.job === 'academy')
      return hour < 6 ? '整点报时　篮球架的影子长到门房了。' : '晚班点名　操场上最后一盏灯归谁关？'
    if (w.route === 'stop') return '沿途服务　今天来喝水的第三十位客人换走了最后一个纸杯。'
    if (w.clinic) return '失物招领　白塔医院收发室，今早又捡到一副眼镜。'
    if (w.platform === 'taxi') return '调度室　接班师傅在问，有谁看见后座那把折伞了？'
    if (w.platform === 'courier') return '街角报时　最后一个绿灯，刚够自行车过去。'
    if (w.platform === 'freight') return '卸货口　卷帘门拉上以前，听见一只空笼推过来。'
    if (w.cooking || w.platform === 'noodles') return '城市气味　风从后厨吹过来时，等车的人都往前挪了半步。'
    if (w.route === 'road' && (hour >= 21 || hour < 5)) return '夜行路报　对岸的灯很少，后视镜里还剩下半座城。'
    if (w.breaking) return '街头来信　大门上换了张新通告。揭下旧纸，墙上留了块白。'
    if (w.label === '车窗内') return '车窗内侧　玻璃上那一指宽的海面，慢慢地合拢了。'
    if (w.recent === 'meet') return '听众点歌　替刚才遇见的那个人，听完这一段。'
    if (weather === '冻雨') return '冻雨路报　桥上两行尾灯一前一后，谁也没超过谁。'
    if (day === 72) return '除夕路报　高架路上一盏一盏刹车灯，连到江对岸。'
    if (day === 73) return '新年好　上南泽港的第一艘货船已靠岸。'
    if (day === 100) return '今日雨水　停靠在堤岸边的船开始解缆。'
    if (temp <= -16) return '低温快讯　沿河一带结冰，水汽在站牌上凝成了霜。'
    if (weather === '小雪' && hour < 11) return '早间简讯　积雪盖住了站前广场昨晚的车辙。'
    if (weather === '小雪') return '降雪持续　司机驿站的雨棚下多了几双湿手套。'
    if (hour >= 21 || hour < 5) return '夜间快讯　东站的便利店还开着，隔壁的卷帘门已经落下。'
    const rows: Record<string, string> = {
      北岸工业园: '园区动态　三号楼正在更换门禁，旧工牌停止使用。',
      渔港市场: '港区速报　第一批鱼箱已经上岸，码头饭摊正在添汤。',
      沿河老城: '老城消息　沿河里巷新装的路灯，仍有一盏不亮。',
      新湾中心: '新湾商讯　灯箱广告统一换刊，续订优惠到店可询。',
      东站广场: '站前快讯　失物招领处新增一只手套，左手，灰色。',
      城南货场: '货场动态　空箱堆场旁的折叠桌，正在等人凑一局棋。',
      北海造船港: '外港简讯　船台试灯，航标馆顶层可以看见整座船坞。',
      灯塔半岛: '半岛路况　休航期间，游船码头的值班室照常开门。',
      西山大学城: '校园消息　图书馆一层的报刊区开放至晚七点。',
      松岭新城: '松岭交通　早班公交已经上山。菜场下午一点停止招人。',
      临空智港: '机场服务　航站楼的暖风和行李转运窗口通宵开放。',
      南湾科创园: '南湾快讯　展览馆午后一点放映无声短片。',
      雪线客站: '客站广播　那顶遗失的毛线帽，已经有人来认了。',
      北港粮仓: '港区来信　这一片灰鸽子，比过磅的车队还长。',
      红砖里: '里巷消息　院中晾着一张捶过的棉被。打拍子的声音停了。',
      冰江金融街: '财经短讯　午休的屏幕上，一只鸽子挡住了小数点。',
      环城客运场: '站务广播　失物箱里一个空饭盒，盒盖另放。',
      南货编组站: '编组动态　最后一节旧车厢脱漆，露出原来的绿色。',
      外海修造厂: '外海来信　新漆的船名还没干，海鸥已经认得这条船。',
      白塔疗养区: '白塔消息　门口的长椅晒着太阳。刚刚有人坐过。',
      旧师范街: '旧书摊讯　一页借书卡从书里掉出来，名字那一行剪掉了。',
      松岭果园: '山上来信　地窖里最后两只梨，碰伤的地方都朝下。',
      空港冷链园: '冷链速报　推车过门，两团雾在帘子中间打了个结。',
      会展后街: '后街消息　一捆废弃的展板，露出半个“家”字。',
    }
    return rows[area] || '上南泽调频　港口起重机的红灯，从江对岸仍然看得清。'
  }
  function hiss() {
    const Context = deps.AudioContext
    if (!Context || !enabled || paused || !volume) return
    try {
      hissContext ||= new Context()
      const ctx = hissContext
      if (ctx.state === 'suspended') ctx.resume().catch(() => {})
      noise?.stop()
      const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.21), ctx.sampleRate)
      const data = buffer.getChannelData(0)
      const draw = WorldSeed.stream(scene.seed, 'sound.dial', id)
      for (let n = 0; n < data.length; n++) data[n] = draw(65536) / 32768 - 1
      noise = ctx.createBufferSource()
      noise.buffer = buffer
      const band = ctx.createBiquadFilter()
      band.type = 'bandpass'
      band.frequency.setValueAtTime(1450, ctx.currentTime)
      band.frequency.linearRampToValueAtTime(540, ctx.currentTime + 0.19)
      const gain = ctx.createGain()
      gain.gain.setValueAtTime(0, ctx.currentTime)
      gain.gain.linearRampToValueAtTime(0.085 * volume, ctx.currentTime + 0.023)
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.205)
      noise.connect(band).connect(gain).connect(ctx.destination)
      noise.start()
    } catch {
      return
    }
  }
  function mix() {
    for (const d of [deck, outgoing])
      if (d) {
        const gain = clamp(d.gain * volume * signalGain * (inTunnel ? 0.18 : 1))
        d.media.volume = gain
        d.media.muted = !gain
      }
  }
  function stopFade() {
    clearInterval(fadeTimer)
    if (outgoing) {
      outgoing.media.muted = true
      outgoing.media.pause()
      outgoing = null
    }
  }
  function fadeIn(active: Deck) {
    if (active !== deck || paused || !enabled) return
    const start = performance.now()
    const close = scene.signals?.ended && mode === 0
    const quiet = close && scene.signals.coda !== 'spring'
    const length = quiet ? 6100 : close ? 4100 : outgoing ? active.fade : 550
    const before = outgoing?.gain ?? 0
    const step = () => {
      if (active !== deck || !enabled || paused) return
      const ms = performance.now() - start
      const ratio = clamp(ms / length)
      const up = quiet ? clamp((ms - 2450) / 3650) : ratio
      const down = quiet ? clamp(ms / 1120) : ratio
      active.gain = (quiet ? 0.58 : close ? 0.82 : 1) * Math.sin((up * Math.PI) / 2)
      if (outgoing) outgoing.gain = before * Math.cos((down * Math.PI) / 2)
      mix()
      if (ratio === 1) stopFade()
    }
    clearInterval(fadeTimer)
    fadeTimer = setInterval(step, 35)
    step()
  }
  function silence() {
    stopFade()
    if (deck) {
      deck.media.muted = true
      deck.media.pause()
      deck = null
    }
    try {
      noise?.stop()
    } finally {
      noise = null
    }
  }
  function play(fade = 1150, force = false) {
    const track = current()
    if (!enabled || paused || !track || terminal || error) return
    if (!force && deck?.id === id && (deck.starting || !deck.media.paused) && !error) return
    const media = new Audio()
    const active = { id, media, gain: 0, fade, starting: true }
    if (deck && !deck.media.paused && deck.gain > 0.1) {
      stopFade()
      outgoing = deck
    } else {
      clearInterval(fadeTimer)
      deck?.media.pause()
    }
    deck = active
    error = ''
    media.preload = 'auto'
    media.volume = volume && signalGain ? 0.0001 : 0
    media.muted = !volume || !signalGain
    media.addEventListener('loadedmetadata', () => {
      if (active !== deck || active.id !== id) return
      if (seek > 0 && seek < media.duration) media.currentTime = seek
      seek = 0
      updateMeters()
    })
    media.addEventListener('timeupdate', () => {
      if (active !== deck || active.id !== id || paused || !enabled) return
      updateMeters()
      if (pending && enabled && !paused) conduct()
      if (Date.now() - lastWrite > 8000) remember()
    })
    media.addEventListener('ended', () => {
      if (active === deck && active.id === id && enabled && !paused) finish()
    })
    const failed = (reason: unknown) => {
      if (active !== deck || active.id !== id || !enabled || paused || error) return
      error = isObject(reason) && reason.name === 'NotAllowedError' ? '等待按下播放键' : '未收到音频信号'
      seek = position()
      silence()
      refresh()
    }
    media.addEventListener('error', failed)
    media.src = track.src
    media
      .play()
      .then(() => {
        if (active !== deck || paused || !enabled) {
          if (active !== outgoing) media.pause()
          return
        }
        active.starting = false
        fadeIn(active)
        updateMeters()
      })
      .catch(failed)
  }
  function tune(next: number, restart = false, fade = 1150, resume: number | null = null) {
    const track = library().find((t) => t.id === next)
    if (!track) return
    const changed = channel(id) !== channel(next)
    pending = false
    if (next !== id || restart) {
      if (preset) preset.retuned = true
      if (next !== id || !interlude) error = ''
      id = next
      seek = resume || 0
      started = performance.now()
      if (deck?.id === next && deck.media.readyState && !(interlude && scene.signals?.ended))
        deck.media.currentTime = seek
      if (changed && fade === 1150) hiss()
    }
    if (enabled && !paused) play(fade, !!(restart && interlude && scene.signals?.ended))
    remember()
    refresh()
  }
  function stepTrack(dir: number) {
    const queue = mode === 2 && !preset ? library() : playlist(channel(id))
    if (!queue.length) return
    const idx = queue.findIndex((t) => t.id === id)
    tune(queue[(idx + dir + queue.length) % queue.length].id, true)
  }
  function finish() {
    if (preset) return stepTrack(1)
    if (scene.signals?.ended && mode === 0) {
      terminal = true
      seek = 0
      silence()
      refresh()
      return
    }
    if (mode !== 0 && !interlude) return stepTrack(1)
    const cue = score(scene)
    const queue = cue.list.filter((n) => library().some((t) => t.id === n))
    if (!queue.length) return stepTrack(1)
    const i = queue.indexOf(id)
    const n = queue[(i + 1) % queue.length]
    bookmark.delete(id)
    tune(n, true, 2600)
  }
  function conduct(force = false) {
    if (preset) return
    if (mode !== 0 && !interlude) return
    const cue = score(scene)
    const queue = cue.list.filter((n) => library().some((t) => t.id === n))
    if (!queue.length || terminal) {
      pending = false
      return
    }
    const previous = program
    if (previous === cue.name && queue.includes(id)) {
      pending = false
      return
    }
    const urgent = cue.priority >= 2
    const stories = ['林檎来信', '深夜短片']
    const narrative = stories.includes(cue.name) || stories.includes(previous)
    const stay = narrative ? 24000 : cue.priority === 1 ? 9000 : 22000
    if (!force && !urgent && enabled && playing() && previous && performance.now() - started < stay) {
      pending = true
      return
    }
    pending = false
    program = cue.name
    if (queue.includes(id) && !force && (!urgent || previous === program) && cue.name !== '换刊') return
    const count = visits.get(program) || 0
    const i =
      cue.name === '换刊'
        ? 0
        : cue.priority || queue.length <= 4
          ? count % queue.length
          : (scene.day - 1 + count) % queue.length
    const n = queue[i]
    if (!force && id === n) return
    visits.set(program, count + 1)
    if (!force && !interlude && position() > 2 && duration() - position() > 12) bookmark.set(id, position())
    const start = interlude ? 0 : bookmark.get(n) || 0
    tune(n, true, urgent ? 2350 : narrative ? 1850 : 3850, start)
  }
  function tunnel(inside: boolean) {
    if (inside === inTunnel) return
    inTunnel = inside
    mix()
    if (inside) hiss()
  }
  function sync(next: Partial<Scene> & { world?: State }) {
    const { world, ...info } = next
    if (world) {
      info.signals = signals(world)
      info.seed = world.seed
    }
    scene = { ...scene, ...info }
    if (world && !world.journey?.cab && !deps.Driving.active(world)) tunnel(false)
    if (world?.airwaveShift) {
      preset ??= { original: { id, seek: position() }, retuned: false }
      const station = stations.findIndex((v) => v.fm === world.airwave?.dial)
      signalGain = station < 0 ? 0 : deps.Airwave.reception(world).gain
      mix()
      if (signalGain && station !== channel(id)) tune(playlist(station)[0]?.id, false, 320)
    } else if (world && preset) {
      const old = preset
      preset = null
      signalGain = 1
      mix()
      if (old.retuned) tune(old.original.id, true, 360, old.original.seek)
    }
    const special =
      mode !== 0
        ? ''
        : scene.signals?.ended
          ? scene.signals.coda
          : scene.signals?.mode === 'office'
            ? 'office'
            : ''
    const switched = special !== interlude
    if (switched) {
      if (special === 'office') {
        visits.clear()
        bookmark.clear()
      }
      if (!interlude) stored = { id, seek: position() }
      interlude = special
      terminal = false
      program = ''
      pending = false
      if (!special) stored = null
    }
    if (!current() && library().length) {
      id = library()[0].id
      seek = 0
    }
    conduct(switched)
    if (enabled && !paused && !terminal) play()
    const ticker = document.querySelector('.bc-radio [data-bc="info"]')
    if (ticker) ticker.textContent = bulletin()
    updateMeters()
  }
  function enable(on: boolean) {
    if (on && titleTrack) stopTitle()
    if (enabled === !!on) return
    enabled = !!on
    if (enabled) {
      error = ''
      started = performance.now()
      sync({})
    } else {
      seek = position()
      silence()
      remember()
    }
    refresh()
  }
  function stopTitle() {
    titleVersion++
    clearInterval(titleFade)
    titleFade = 0
    if (titleTrack) {
      titleTrack.muted = true
      titleTrack.pause()
      titleTrack = null
    }
  }
  function title(theme: TitleTrack, on: boolean) {
    enable(false)
    if (!on || paused || !volume) {
      stopTitle()
      theme.muted = true
      if (!theme.paused) theme.pause()
      return
    }
    if (titleTrack === theme && !theme.paused) {
      if (!titleFade) theme.volume = volume * 0.6
      return
    }
    stopTitle()
    const token = titleVersion
    titleTrack = theme
    theme.volume = 0.0001
    theme.muted = false
    theme
      .play()
      .then(() => {
        if (token !== titleVersion || enabled) return
        const start = performance.now()
        titleFade = setInterval(() => {
          if (token !== titleVersion) return
          if (enabled || theme.paused || !volume || paused) {
            stopTitle()
            return
          }
          const t = clamp((performance.now() - start) / 780)
          theme.volume = 0.6 * volume * Math.sin((t * Math.PI) / 2)
          theme.muted = !t
          if (t === 1) {
            clearInterval(titleFade)
            titleFade = 0
          }
        }, 35)
      })
      .catch(() => {
        if (token === titleVersion) stopTitle()
      })
  }
  function setVolume(value: number) {
    if (!Number.isFinite(value)) return
    volume = clamp(value)
    deps.Foley?.volumeMix?.(volume)
    if (!volume && noise) {
      noise.stop()
      noise = null
    }
    if (!volume && titleTrack) stopTitle()
    else if (titleTrack && !titleFade) titleTrack.volume = volume * 0.6
    mix()
    remember()
    updateMeters()
  }
  function status() {
    return {
      id,
      title: current()?.title || '',
      station: dial().name,
      playing: playing(),
      volume,
      paused,
      terminal,
      mode,
      chapter: movement(),
      program: mode === 0 || interlude ? program : '',
    }
  }

  const icon = (name: string, flip = false) => {
    const paths: Record<string, string> = {
      step: 'M2 3h2v10H2zM12 3h2v10h-2v-1h-2v-1H8v-1H6V9H5V7h1V6h2V5h2V4h2Z',
      play: 'M3 2h2v1h2v1h2v1h1v1h2v1h2v2h-2v1h-2v1H9v1H7v1H5v1H3z',
      pause: 'M3 2h4v12H3zM9 2h4v12H9z',
      speaker: 'M0 6h3V5h1V4h1V3h2v10H5v-1H4v-1H3v-1H0zM9 6h2v4H9zM12 4h2v2h1v4h-1v2h-2V9h1V7h-1z',
      tower: 'M7 4h2v5H7zM5 10h6v2H5zM3 13h10v2H3zM4 2h1v2H4v2h1v2H3V6H2V4h1V2zM11 2h2v2h1v2h-1v2h-2V6h1V4h-1z',
    }
    return `<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" transform="${flip ? 'translate(16 0) scale(-1 1)' : ''}" d="${paths[name]}"/></svg>`
  }
  function display() {
    const d = dial().dial
    const segments = [
      'M2 0h8v2H2z',
      'M10 2h2v8h-2z',
      'M10 12h2v8h-2z',
      'M2 20h8v2H2z',
      'M0 12h2v8H0z',
      'M0 2h2v8H0z',
      'M2 10h8v2H2z',
    ]
    const digits = ['012345', '12', '01346', '01236', '1256', '02356', '023456', '012', '0123456', '012356']
    const chars = d.padStart(5).split('')
    const lcd = chars
      .map((n, i) => {
        if (n === '.') return '<path fill="#ffbe61" d="M45 19h3v3h-3z"/>'
        return (
          `<g transform="translate(${i === 4 ? 51 : i * 15} 0)">` +
          segments
            .map(
              (path, s) =>
                `<path d="${path}" fill="${digits[n === ' ' ? -1 : Number(n)]?.includes(String(s)) ? '#ffbe61' : '#483a2b'}"/>`
            )
            .join('') +
          '</g>'
        )
      })
      .join('')
    const ticks = Array.from({ length: 101 }, (_, i) => {
      const h = i % 10 === 0 ? 9 : i % 5 === 0 ? 6 : 3
      return `<path d="M${2 + i * 3} ${10 - h}h1v${h}h-1z" fill="${i % 10 === 0 ? '#ffda87' : '#ac844d'}"/>`
    }).join('')
    const needle = 2 + Math.round((+d - 88) * 15)
    return `<div class="bc-freq">
    <div class="bc-digit" aria-label="FM ${d} MHz"><span>FM</span>
    <svg viewBox="0 0 63 22" aria-hidden="true" shape-rendering="crispEdges">${lcd}</svg><span>MHz</span></div>
    <div class="bc-name"><strong>${dial().name}调频</strong><span>${dial().program}</span></div>
    </div>
    <svg class="bc-scale" viewBox="0 0 305 13" shape-rendering="crispEdges" aria-hidden="true">${ticks}
    <path fill="#83fbde" d="M${needle - 1} 0h3v11h-3zM${needle - 3} 0h7v2h-7z"/></svg>
    <div class="bc-numbers" aria-hidden="true"><span>88</span><span>92</span><span>96</span><span>100</span><span>104</span><span>108</span></div>`
  }
  const selection = (b: boolean) => 'aria-pressed="' + b + '"'
  const statusText = () =>
    !current()
      ? '搜索信号'
      : error ||
        (!enabled
          ? '总声音已关'
          : terminal
            ? '尾声已结束'
            : paused
              ? '暂停'
              : !volume
                ? '静音'
                : playing()
                  ? '立体声'
                  : '正在调谐')
  const playTitle = () => (enabled && !paused && !error && !terminal ? '暂停' : '播放')
  function content() {
    const track = current()
    const off = track ? '' : 'disabled'
    const i = channel(id)
    const buttons = stations
      .map(
        (s, n) =>
          `<button data-radio="dial-${n}" ${selection(i === n)} ${playlist(n).length ? '' : 'disabled'} aria-label="${s.name}调频 FM ${s.dial}"><span>${s.name}</span><small>${s.dial}</small></button>`
      )
      .join('')
    const modesRow = modes
      .map((label, n) => `<button data-radio="mode-${n}" ${selection(mode === n)}>${label}</button>`)
      .join('')
    const rows = (mode === 2 ? library() : playlist(i))
      .map(
        (t) =>
          `<button data-radio="track-${t.id}" ${selection(id === t.id)}>
    <span>${t.id === id ? icon('play') : pad(t.id)}</span><b>${htmlText(t.title)}</b><span>${time(t.duration || 0)}</span></button>`
      )
      .join('')
    const total = duration()
    const now = Math.min(total, position())
    return `<div class="bc-case">
    <div class="bc-tag"><span>${icon('tower')} 上南泽调频</span>
    <span class="bc-state" data-bc="state">${statusText()}</span><span>SNZ-30</span></div>
    <div class="bc-screen">
    ${display()}
    <div class="bc-title"><span>${track ? pad(id) : '--'}</span><b>${htmlText(track?.title || '未收到音频信号')}</b>
    <span class="bc-bars" aria-hidden="true">${levels()
      .map((v) => `<i style="--bc-bar:${v}"></i>`)
      .join('')}</span></div>
    <div class="bc-movement"><span data-bc="program">${htmlText(mode === 0 ? program : modes[mode])}</span><b data-bc="movement">${htmlText(movement())}</b></div>
    <div class="bc-message" data-bc="info">${htmlText(bulletin())}</div></div>
    <div class="bc-progress"><span data-bc="position">${time(now)}</span>
    <input data-radio="seek" aria-label="播放进度" type="range" min="0" max="${total || 1}" value="${now}" step=".1" style="--bc-level:${total ? (now / total) * 100 : 0}%" ${off}>
    <span data-bc="duration">${time(total)}</span></div>
    ${chapterSwitch(track, now)}
    <div class="bc-transport">
    <button data-radio="prev" aria-label="上一曲" ${off}>${icon('step')}</button>
    <button data-radio="toggle" aria-label="${playTitle()}" ${off}>${icon(playTitle() === '播放' ? 'play' : 'pause')}</button>
    <button data-radio="next" aria-label="下一曲" ${off}>${icon('step', true)}</button>
    <div class="bc-volume">${icon('speaker')}<input type="range" data-radio="vol" min="0" max="100" aria-label="电台音量" value="${Math.round(volume * 100)}" style="--bc-level:${volume * 100}%"><span data-bc="volume">${pad(Math.round(volume * 100))}</span></div></div>
    <div class="bc-presets">${buttons}</div>
    </div>
    <div class="bc-mode">${modesRow}</div>
    <div class="bc-heading"><b>${dial().program}</b><span>${mode === 2 ? '全碟 ' + library().length + ' 首' : '本台 ' + playlist(i).length + ' 首'}</span></div>
    <div class="bc-list">${rows}</div>`
  }
  function render() {
    return `<section aria-label="车载收音机" class="bc-radio" data-on="${playing()}">${content()}</section>`
  }
  function refresh() {
    const root = document.querySelector<HTMLElement>('.bc-radio')
    if (!root) return
    const focus =
      document.activeElement instanceof HTMLElement &&
      root.contains(document.activeElement) &&
      document.activeElement.dataset.radio
    root.innerHTML = content()
    root.dataset.on = String(playing())
    if (focus)
      Array.from(root.querySelectorAll<HTMLElement>('[data-radio]'))
        .find((el) => el.dataset.radio === focus)
        ?.focus({ preventScroll: true })
  }
  function updateMeters() {
    const root = document.querySelector<HTMLElement>('.bc-radio')
    if (!root) return
    const write = (name: string, value: string) => {
      const node = root.querySelector('[data-bc="' + name + '"]')
      if (node && node.textContent !== value) node.textContent = value
    }
    const total = duration()
    const now = Math.min(position(), total)
    const pct = Math.round(volume * 100)
    const bar = root.querySelector<HTMLInputElement>('[data-radio="seek"]')
    if (!bar) return
    bar.max = String(total || 1)
    bar.value = String(now)
    bar.style.setProperty('--bc-level', (total ? (now / total) * 100 : 0) + '%')
    bar.setAttribute('aria-valuetext', time(now) + ' / ' + time(total))
    const slider = root.querySelector<HTMLInputElement>('[data-radio="vol"]')
    if (!slider) return
    slider.value = String(pct)
    slider.style.setProperty('--bc-level', pct + '%')
    root.dataset.on = String(playing())
    write('state', statusText())
    write('movement', movement())
    write('program', mode === 0 ? program : modes[mode])
    const signal = levels()
    root
      .querySelectorAll<HTMLElement>('.bc-bars i')
      .forEach((el, i) => el.style.setProperty('--bc-bar', String(signal[i])))
    const part = chapterAt(current(), now)
    root
      .querySelectorAll('.bc-switch button')
      .forEach((el, i) => el.setAttribute('aria-pressed', String(i === part)))
    write('position', time(now))
    write('duration', time(total))
    write('volume', pad(pct))
  }
  function toggle() {
    if (enabled && !paused && !error && !terminal) {
      seek = position()
      paused = true
      silence()
    } else {
      paused = false
      if (terminal) {
        terminal = false
        seek = 0
      }
      error = ''
      if (!enabled) document.dispatchEvent(new Event('radio-request-enable'))
      play()
    }
    remember()
    refresh()
  }
  function skip(seconds: number | undefined) {
    if (!finite(seconds)) return
    seek = Math.max(0, Math.min(duration(), seconds))
    if (deck?.id === id && deck.media.readyState) deck.media.currentTime = seek
    updateMeters()
    remember()
  }
  document.addEventListener('click', (event) => {
    if (!hasClosest(event.target)) return
    const button = event.target.closest<HTMLButtonElement>('.bc-radio button[data-radio]')
    if (!button?.dataset.radio || button.disabled) return
    const [action, param] = button.dataset.radio.split('-')
    const n = Number(param)
    if (action === 'toggle') toggle()
    if (action === 'part') skip(current()?.parts?.[n]?.start)
    if (action === 'prev' || action === 'next') {
      if (mode === 0) {
        mode = 1
        interlude = ''
        stored = null
        terminal = false
      }
      stepTrack(action === 'prev' ? -1 : 1)
    }
    if (action === 'dial' || action === 'track') {
      if (mode === 0) mode = 1
      interlude = ''
      stored = null
      terminal = false
      pending = false
      const next = action === 'track' ? n : playlist(n)[0]?.id
      if (next) tune(next, action === 'track')
    }
    if (action === 'mode' && modes[n] && mode !== n) {
      if (interlude && n !== 0) {
        stored = null
        interlude = ''
        terminal = false
      }
      mode = n
      program = ''
      pending = false
      sync({})
      remember()
      refresh()
    }
  })
  document.addEventListener('input', (event) => {
    if (!hasClosest(event.target)) return
    const slider = event.target.closest<HTMLInputElement>('.bc-radio input[data-radio]')
    if (!slider) return
    if (slider.dataset.radio === 'vol') setVolume(slider.valueAsNumber / 100)
    if (slider.dataset.radio === 'seek') skip(slider.valueAsNumber)
  })
  window.addEventListener('pagehide', remember)
  return Object.freeze({ sync, enable, title, render, status, setVolume, hiss, tunnel })
}
export type RadioApi = ReturnType<typeof createRadio>
