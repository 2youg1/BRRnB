import { H, D, end, day, period } from './calendar.ts'
import { WorldSeed } from './seeds.ts'
import { assertRule as assert } from './rejection.ts'
import { spread } from './handling.ts'
import { CatStories, type Choice, type Episode } from './cat-stories.ts'
import type { WorldState as State } from './state'
import type { createProvisions } from './provisions'
import type { InnApi } from './inn'
import type { GarageApi } from './garage'
import * as Schema from 'effect/Schema'
import type { DeepMutable } from 'effect/Types'
const natural = Schema.Int.check(Schema.isGreaterThanOrEqualTo(0))
const mark = Schema.Int.check(Schema.isGreaterThanOrEqualTo(-1))
const points = Schema.Int.check(Schema.isBetween({ minimum: 0, maximum: 100 }))
const initial = { at: natural, zone: natural }
const met = Schema.Struct({ ...initial, phase: Schema.Literals(['street', 'declined']) })
const relationship = {
  ...initial,
  adopted: natural,
  health: points,
  warmth: points,
  trust: points,
  peak: points,
  treated: Schema.Boolean,
  fed: mark,
  nested: mark,
  heated: mark,
  visited: mark,
  hissed: mark,
  storyAt: mark,
  choices: Schema.Array(Schema.Literals([0, 1])),
  chill: Schema.Int.check(Schema.isBetween({ minimum: 0, maximum: 10 })),
  matchAt: mark,
  goals: natural,
  matches: natural,
}
const cat = Schema.Union([
  met,
  Schema.Struct({ ...relationship, phase: Schema.Literal('home'), ended: Schema.optional(Schema.Never) }),
  Schema.Struct({ ...relationship, phase: Schema.Literals(['dead', 'gone']), ended: natural }),
])
const isCat = Schema.is(cat)
export type StreetCatState = DeepMutable<typeof cat.Type>
export type Companion = Extract<StreetCatState, { adopted: number }>
export type Adopted = State & { cat: Companion }
export type Home = State & { cat: Extract<Companion, { phase: 'home' }> }
type Parted = State & { cat: Extract<Companion, { phase: 'dead' | 'gone' }> }
type Note = { note(s: State, title: string, text: string): void }
type Actions = Note & {
  advance(s: State, min: number): void
  indoors(s: State, min: number): void
  pleasant(s: State): void
  counter(s: State, label: string, price: number): void
}
type Services = {
  W: { zones: readonly unknown[] }
  Venues: { active(s: State): unknown }
  Garage: Pick<GarageApi, 'model'>
  Inn: Pick<InnApi, 'ambient'>
  Provisions: Pick<ReturnType<typeof createProvisions>, 'item' | 'has' | 'take'>
}
type Signal = 'blink' | 'string' | 'hiss' | 'chin'
type Clinic = { name: string; hours: string; base: number }
type Plan = { title: string; min: number; reason?: string } & (
  | { kind: 'adopt' | 'decline' | 'nest' | 'heat' }
  | { kind: 'feed' | 'can'; item: string }
  | { kind: 'vet'; price: number; name: string }
  | { kind: 'gesture'; gesture: Signal; cue?: Signal }
  | ({ kind: 'story'; story: Episode; pick: 0 | 1 } & Choice)
  | { kind: 'goal'; scored: boolean }
)
const clinics: Record<number, Clinic> = {
  2: { name: '沿河宠物医院', hours: '08:00–20:00', base: 96 },
  4: { name: '东站宠物医院', hours: '全天接诊', base: 128 },
}
const clamp = (n: number) => Math.max(0, Math.min(100, n))
const home = (s: State): s is Home => s.cat?.phase === 'home'
const parted = (s: State): s is Parted => s.cat?.phase === 'dead' || s.cat?.phase === 'gone'
const days = (s: Adopted) => day({ t: s.cat.ended ?? s.t }) - day({ t: s.cat.adopted }) + 1
const inWindow = (t: number) => t >= 2 * D && t < 4 * D
export function createStreetCat(deps: Services) {
  const available = (s: State) =>
    s.mode === 'city' &&
    !s.prologue &&
    !s.loaded &&
    !s.journey &&
    !s.bench &&
    !s.shift &&
    !deps.Venues.active(s) &&
    !s.vendor?.shift &&
    !s.cooking
  const street = (s: State) => {
    if (s.mode !== 'city' || !inWindow(s.t)) return -1
    if (s.cat) return s.cat.phase === 'street' ? s.cat.zone : -1
    return available(s) && !s.inside ? s.loc : -1
  }
  function notice(s: State) {
    if (s.cat || street(s) < 0) return
    s.cat = { phase: 'street', zone: s.loc, at: s.t }
  }
  const log = (s: State, api: Note, title: string, text: string) => api.note(s, '小黄毛 · ' + title, text)
  const van = (s: State) => deps.Garage.model(s) !== 'none' && !s.parking?.hold
  const hungry = (s: Adopted) => s.cat.fed < 0 || s.t - s.cat.fed >= D
  const deadline = (s: State) => (!home(s) ? Infinity : (s.cat.fed < 0 ? s.cat.adopted : s.cat.fed + D) + 12 * H)
  const restless = (s: State) => deadline(s) - s.t <= 6 * H
  function part(s: Home, api: Note, phase: 'dead' | 'gone') {
    const cold = phase === 'dead'
    const state: State = s
    state.cat = { ...s.cat, phase, ended: s.t }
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
  function check(s: State, api: Note) {
    if (home(s) && s.t >= deadline(s)) part(s, api, 'gone')
  }
  const ready = (s: Adopted) => s.cat.health > 24 && s.cat.warmth >= 25 && !hungry(s)
  const recently = (s: State, at: number, hours: number) => at >= 0 && s.t - at < hours * H
  const heated = (s: Adopted) => recently(s, s.cat.heated, 8)
  const hissing = (s: Adopted) => recently(s, s.cat.hissed, 3)
  const issue = (s: Adopted) => {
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
  function tick(s: State, api: Note & { temperature(s: State): number }) {
    if (!home(s)) return
    const c = s.cat
    if (s.t - c.adopted < H) return
    const hour = s.t / H
    const before = c.health,
      warm = c.warmth
    const suite = s.innShift?.stage === 'room' && s.innRoom
    const room = s.lodging === 'hotel' || (!van(s) && (s.warming || s.inside))
    const temp = suite
      ? deps.Inn.ambient(s).temp
      : room
        ? 18
        : van(s)
          ? (s.cabin?.temp ?? api.temperature(s))
          : api.temperature(s)
    const loss = temp >= 12 ? -2 : temp >= -3 ? 1 : temp >= -17 ? 2 : temp >= -30 ? 3 : 4
    const pad = c.heated >= 0 && s.t - c.heated <= 8 * H
    const bedding = van(s) && spread(s.bed) && hour % 2 === 0
    c.warmth = clamp(c.warmth - loss + (pad ? 3 : 0) + (bedding ? 1 : 0))
    c.chill = c.warmth <= 8 && temp < 0 && !pad ? c.chill + 1 : 0
    if (c.chill === 1) log(s, api, '冷透了', '小黄毛的耳尖摸上去像冰。刚才还在抖，这会儿连抖都不抖了。')
    if (c.chill >= 4) {
      const risk = 12 + (c.chill - 4) * 16 + (c.health < 35 ? 20 : 0) + (temp < -20 ? 12 : 0)
      if (WorldSeed.at(s.seed, 187000 + hour, 'cat.frost') % 100 < risk) return part(s, api, 'dead')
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
  const milestones: [number, string, string][] = [
    [15, '半步', '你添完水，它头一回没往后退。你也没动。两双脚离得只剩半步。'],
    [35, '试用期满', '手还没碰到它，它先拿下巴蹭了一下。你偷偷笑了。它立刻补了一声哈。'],
    [60, '留座', '它正趴在摊开的旧衣上。看见你来，尾巴一收，腾出刚好够坐的一小块。'],
    [90, '两串脚印', '去倒水没带它。回头一看，小梅花印一路追上来，走到你脚边就停了。'],
  ]
  function bond(s: Home, api: Note, amount: number) {
    const c = s.cat
    c.trust = clamp(c.trust + amount)
    for (const [level, title, text] of milestones)
      if (c.peak < level && c.trust >= level) log(s, api, title, text)
    c.peak = Math.max(c.peak, c.trust)
  }
  function vet(s: State, zone = s.loc) {
    const clinic = clinics[zone]
    if (!clinic) return null
    const c = home(s) ? s.cat : undefined
    const emergency = !!c && (c.health <= 15 || c.chill > 0)
    const review = !!c && c.treated && !emergency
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
  const signals: Record<Signal, string> = {
    blink: '它慢慢眯起眼，尾巴圈住前爪。',
    string: '纸绳拖过地面。它屁股没动，脑袋跟着转了半圈。',
    chin: '它侧过脸来，下巴刚好架在箱沿上。',
    hiss: '它躲在箱后探出个圆头，冲你轻轻哈一下，又躲回去。尾巴尖在打钩。',
  }
  function signal(s: Adopted): { id?: Signal; text: string } {
    const c = s.cat
    if (recently(s, c.visited, 6))
      return { text: hissing(s) ? '耳朵压平了。它还在生气。' : '脑袋埋进尾巴里，谁也不理。' }
    const pool: Signal[] =
      c.trust >= 60
        ? ['blink', 'string', 'chin', 'hiss']
        : c.trust >= 35
          ? ['blink', 'string', 'chin']
          : ['blink', 'string']
    const id = pool[WorldSeed.at(s.seed, 73100 + Math.floor(s.t / (6 * H)), 'cat.signal') % pool.length]
    return { id, text: signals[id] }
  }
  const gesture = (k: string): k is Signal => Object.hasOwn(signals, k)
  const games: Record<Signal, [string, number]> = {
    blink: ['坐远些，慢慢眨眼', 15],
    string: ['晃晃纸绳', 10],
    chin: ['挠挠下巴', 5],
    hiss: ['学它哈一声', 3],
  }
  const replies: Record<Signal, [string, string]> = {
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
  function match(s: State) {
    if (!home(s) || !ready(s)) return null
    const c = s.cat
    if (!c.treated || c.trust < 15 || c.matchAt >= period(s)) return null
    const roll = WorldSeed.at(s.seed, 85900 + day(s), 'cat.keeper')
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
  function episode(s: State) {
    return home(s) && s.cat.health > 24 && s.cat.warmth >= 20 ? CatStories.next(s, days(s)) : null
  }
  function plan(s: State, key: string): Plan | null {
    if (!available(s) || typeof key !== 'string') return null
    if (street(s) === s.loc) {
      if (key === 'adopt') return { kind: key, title: '领养小黄毛', min: 20 }
      if (key === 'decline') return { kind: key, title: '托店主联系救助站', min: 5 }
      return null
    }
    if (!home(s)) return null
    const c = s.cat
    if (key === 'vet') {
      const quote = vet(s)
      return quote && { kind: 'vet', ...quote }
    }
    if (key === 'feed' || key === 'can') {
      const item = key === 'can' ? 'd90' : 'd89'
      const reason = !deps.Provisions.has(s, item)
        ? '手边没这份口粮。'
        : recently(s, c.fed, 16)
          ? '碗里还有，闻一下就走了。'
          : ''
      const food = deps.Provisions.item(item)
      return food ? { kind: key, title: '喂' + food.name, item, min: 8, reason } : null
    }
    if (key === 'nest')
      return {
        kind: key,
        title: '垫厚纸箱，陪它取暖',
        min: 20,
        reason: recently(s, c.nested, 6) ? '衣角刚刚掖好。' : '',
      }
    if (key === 'heat')
      return {
        kind: key,
        title: '把暖贴隔在箱壁外',
        min: 5,
        reason: heated(s) ? '箱壁还暖着。' : !s.heat ? '没有暖贴了。' : '',
      }
    if (gesture(key)) {
      const [title, min] = games[key]
      const cue = signal(s)
      return {
        kind: 'gesture',
        gesture: key,
        title,
        min,
        cue: cue.id,
        reason: !ready(s) ? issue(s) : !cue.id ? cue.text : '',
      }
    }
    if (key === 'reply0' || key === 'reply1') {
      const story = episode(s)
      const pick = key === 'reply0' ? 0 : 1
      if (story) return { kind: 'story', ...story.choices[pick], story, pick }
    }
    if (['left', 'middle', 'right'].includes(key)) {
      const game = match(s)
      const aim = ['left', 'middle', 'right'].indexOf(key)
      if (game) return { kind: 'goal', title: '踢' + lanes[aim] + '路', min: 8, scored: game.target === aim }
    }
    return null
  }
  function meet(s: State, api: Note, key: 'adopt' | 'decline') {
    assert(s.cat?.phase === 'street')
    if (key === 'decline') {
      s.cat.phase = 'declined'
      return api.note(s, '苹果箱', '店主给救助站报了地址。走出半条街，你听见他还在跟猫解释那是一双干净的手套。')
    }
    s.cat = {
      ...s.cat,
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
    }
    log(s, api, '小黄毛', '把苹果箱往身边一放，它就不走了。你叫它小黄毛。它对这个名字哈了两声。')
  }
  function play(s: Home, api: Actions, key: Signal, q: Extract<Plan, { kind: 'gesture' }>) {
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
  function act(s: State, key: string, api: Actions) {
    const q = plan(s, key)
    assert(q, s.loaded ? '先把货送完。' : '这会儿办不了。')
    assert(!q.reason, q.reason)
    assert(s.t + q.min * 60 <= end, '来不及在入春前办完了。')
    if (q.kind === 'adopt' || q.kind === 'decline') {
      api.advance(s, q.min)
      if (!s.failure) meet(s, api, q.kind)
      return
    }
    assert(home(s))
    if ('item' in q) {
      assert(deps.Provisions.take(s, q.item), '手边没这份口粮。')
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
    if (q.kind === 'vet') {
      api.counter(s, q.name + ' · ' + q.title, q.price)
      s.cat.chill = 0
      s.cat.warmth = Math.max(65, s.cat.warmth)
      api.indoors(s, q.min)
    } else api.advance(s, q.min)
    if (s.failure || parted(s)) return
    const c = s.cat
    if (q.kind === 'vet') {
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
    } else if ('item' in q) {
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
    } else if (q.kind === 'story') {
      c.choices.push(q.pick)
      c.storyAt = s.t
      log(s, api, q.story.title, q.reply)
      if (ready(s)) {
        bond(s, api, q.trust)
        if (q.trust > 0) api.pleasant(s)
      }
    } else if (q.kind === 'goal') {
      c.matchAt = s.t
      c.matches++
      if (q.scored) c.goals++
      log(s, api, '纸团杯', CatStories.score(c, q.scored))
      api.pleasant(s)
    } else if (q.kind === 'gesture') play(s, api, q.gesture, q)
  }
  function afterword(s: Adopted) {
    const c = s.cat
    if (c.phase === 'dead') return '那件垫箱子的旧衣服，你一直没舍得扔。'
    if (c.phase === 'gone') return '每次路过那扇卷帘门，你还是会往底下看一眼。'
    if (s.failure) return '那只苹果箱上，还粘着几根橘色的短毛。'
    if (c.health <= 24) return '冰化开了。你抱起纸箱，往宠物医院去。'
    if (c.trust >= 90) return '今天的太阳晒得人犯困。手背上又落下一只爪子。这次谁也没先松开。'
    return c.trust >= 35 ? '窗上的冰花化了。一人一猫，并排看了一阵子水。' : '苹果箱开了条缝。春天的第一声哈。'
  }
  function valid(s: State) {
    const c = s.cat
    if (c === undefined) return true
    if (!isCat(c) || s.mode === 'office' || c.zone >= deps.W.zones.length || c.at > s.t || !inWindow(c.at))
      return false
    if (!('adopted' in c)) return Object.keys(c).length === 3
    if (c.adopted < c.at + 1200 || c.adopted > Math.min(s.t, 4 * D + 1199)) return false
    if (c.phase === 'home' ? s.t >= deadline(s) : c.ended < c.adopted || c.ended > s.t) return false
    if (c.phase === 'dead' && c.chill < 4) return false
    if (c.phase === 'gone' && c.ended !== (c.fed < 0 ? c.adopted : c.fed + D) + 12 * H) return false
    const until = c.ended ?? s.t
    const elapsed = day({ t: until }) - day({ t: c.adopted }) + 1
    return (
      c.peak >= c.trust &&
      (c.treated || c.health <= 40) &&
      [c.fed, c.heated, c.nested, c.visited, c.hissed, c.storyAt, c.matchAt].every(
        (t) => t === -1 || (t >= c.adopted && t <= until)
      ) &&
      c.hissed <= c.visited &&
      c.choices.length <= Math.min(CatStories.count, elapsed) &&
      (c.storyAt === -1) === !c.choices.length &&
      c.matches <= elapsed &&
      c.goals <= c.matches &&
      (c.matchAt === -1) === !c.matches &&
      (!c.matches || (c.treated && c.peak >= 15))
    )
  }
  return Object.freeze({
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
}
export type StreetCatApi = ReturnType<typeof createStreetCat>
