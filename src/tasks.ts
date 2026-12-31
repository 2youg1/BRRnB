import type { SeedApi, WorldState } from './state'
import { D } from './calendar.ts'
type Freight = { name: string; id?: string; count?: number; gross?: number; delay?: number; type?: string }
type State = Pick<WorldState, 'seed' | 't' | 'garage'> & {
  job?: Freight | null
  bench?: { segments: number } | null
}
export type TaskJob = Freight & {
  kind: 'local' | 'drive' | 'trade' | 'academy'
  zone: number
  to?: number
  edition?: 2
}
type Ladder = { start: number; ties: number[] }
type Value = string | number | number[] | Ladder
type Card = { pic: string; label: string; n: Value; hint: string; aria: string }
type Reference =
  | Card
  | { top: boolean }
  | { label: string; hint: string }
  | { row: number[]; labels: string[] }
  | { row: string[] }
  | { row: number[]; closed: number }
  | { aim: number; step: number }
  | { crate: number }
export type Task = Pick<TaskJob, 'kind' | 'zone' | 'name'> & {
  stage: number
  mode: string
  title: string
  prompt: string
  items: Card[]
  answer: number
  yes: string
  no: string
  ref: Reference | null
  cols: number
  station?: string
}
type Tools = {
  rnd(this: void, size: number): number
  pick<T>(this: void, a: T[]): T
  mix<T>(this: void, a: T[]): T[]
  batch(
    this: void,
    mode: string,
    title: string,
    prompt: string,
    items: Card[],
    answer: number,
    yes: string,
    no: string,
    ref?: Reference | null,
    cols?: number
  ): Task
}
type Services = { WorldSeed: SeedApi; htmlText(this: void, value: string): string }
function seq(n: number): number[]
function seq<T>(n: number, f: (i: number) => T): T[]
function seq<T>(n: number, f?: (i: number) => T) {
  return Array.from({ length: n }, (_, i) => (f ? f(i) : i))
}
export function createTasks(services: Services) {
  const { WorldSeed, htmlText } = services
  const areas = [
    '北岸',
    '渔港',
    '沿河',
    '新湾',
    '东站',
    '城南',
    '造船港',
    '半岛',
    '西山',
    '松岭',
    '临空',
    '南湾',
    '雪线',
    '粮仓',
    '红砖',
    '冰江',
    '环城',
    '南货',
    '外海',
    '白塔',
    '师范',
    '果园',
    '冷链',
    '会展',
  ]
  const cargo = [
    '螺母箱',
    '鲅鱼',
    '床单',
    '手提袋',
    '旅行箱',
    '纸箱',
    '焊条',
    '枕套',
    '座牌',
    '白菜',
    '行李牌',
    '样瓶',
    '车票夹',
    '粮袋',
    '花砖',
    '票据盒',
    '坐垫',
    '车号牌',
    '舷窗框',
    '杂志',
    '幻灯片',
    '苹果',
    '保冷箱',
    '展旗',
  ]
  const rowNames = '甲乙丙丁'

  const two = (n: number) => String(n).padStart(2, '0')
  const time = (m: number) => two(Math.floor(m / 60)) + ':' + two(m % 60)
  const mm = (n: number) => (n / 10).toFixed(1)
  const bit = (n: number, i: number) => Math.floor(n / 2 ** i) % 2
  const flip = (v: string, h: boolean) =>
    seq(9, (i) => v[h ? i + 2 - 2 * (i % 3) : i + 6 - 6 * Math.floor(i / 3)]).join('')
  const item = (pic: string, label: string, n: Value = 0, hint = '', aria = '') => ({ pic, label, n, hint, aria })
  function assignment(s: State, job: TaskJob, stage: number, tools: Tools): Task | null | undefined {
    const { rnd, pick, mix, batch } = tools
    const { zone, kind } = job
    const j = s.job || job
    const freight = kind === 'drive'
    const count = j.count || 2
    const dest = areas[job.to ?? -1] || areas[zone]
    const alt = pick(areas.filter((v) => v !== dest))
    const goods = cargo[zone]
    const segment = s.bench?.segments || 3
    const last = stage === segment - 1
    const index = WorldSeed.at(s.seed, zone, 'tasks.route', j.id || j.name)
    const take = ['manifest', 'clasp', 'bands']
    const route = ['switchyard', 'clearance', 'checkpoint']
    const drop = ['unload', 'collection', 'padding', 'emptycage']
    if (['lock', 'clean', 'icebox'].includes(j.type || '')) take.push('bands')
    if (j.type === 'supply' || j.type === 'fish') drop.push('emptycage')
    if (j.type === 'move') drop.push('padding')
    const local = ['topup', 'defect', 'shelffit', 'batching', 'barcode', 'rotatebox', 'shortlist']
    if (freight && ((!stage && !last) || (stage === 1 && last) || (stage % 3 === 2 && last)) && rnd(6) === 0)
      return null
    const mode = freight
      ? last
        ? pick(drop)
        : !stage
          ? pick(take)
          : route[(index + stage) % route.length]
      : local[(index + stage * 3) % 10]
    if (!mode) return null
    const station = (
      title: string,
      prompt: string,
      items: Card[],
      answer: number,
      ok: string,
      bad: string,
      label: string,
      hint: string,
      pic: string,
      n: Value = 0,
      aria = ''
    ) => {
      const t = batch(
        mode,
        title,
        prompt,
        items,
        answer,
        ok,
        bad,
        item(pic, label, n, hint, aria),
        items.length === 4 ? 2 : items.length
      )
      t.station = freight ? (last ? '签收' : stage ? '途中' : '发车') : '理货'
      return t
    }
    const trays = (n: number, f: (name: string, i: number) => Card) => seq(n, (i) => f(rowNames[i], i))
    const breakSeal = (title: string, prompt: string, caption: string) => {
      const stub = mix([1, 1, 1, 0, 0, 0]).join('')
      const code = freight ? stub : [...stub].reverse().join('')
      const wrong = (i: number) => code.slice(0, i) + (code[i] === '0' ? 1 : 0) + code.slice(i + 1)
      const [a, b] = mix(seq(6))
      const seals = mix([code, wrong(a), wrong(b)])
      const say = (k: string) => [...k].map((bit) => (bit === '1' ? '长' : '短')).join('')
      return station(
        title,
        prompt,
        trays(3, (id, i) => item('strip', id, seals[i], '', id + '，' + say(seals[i]))),
        seals.indexOf(code),
        '最后一格也对上了。纸边一道一模一样的缺口。',
        freight ? '从缺角这头读起，每一竖都要一样长。' : '把存根从右往左读，再对下方的标签。',
        caption,
        '六格存根',
        'strip',
        stub,
        say(stub)
      )
    }
    switch (mode) {
      case 'manifest': {
        const mismatch = count === 2 ? 3 : 2
        const choices = mix<[string, number]>([
          [dest, count],
          [alt, count],
          [dest, mismatch],
          [alt, mismatch],
        ])
        return station(
          '夹上随车联',
          '挑出送达地和笼数都相符的联单。',
          choices.map(([city, n]) => item('chit', city, n, n + ' 笼')),
          choices.findIndex(([a, b]) => a === dest && b === count),
          '小票夹进遮阳板，只露出目的地那一角。',
          '同名站点也要清点笼数。',
          dest + ' · ' + count + ' 笼',
          j.name,
          'truck'
        )
      }
      case 'bands':
        return breakSeal('封签交接', '点出与存根完全相同的封签。', j.name)
      case 'clasp': {
        const i = rnd(3)
        return station(
          '锁紧卡扣',
          '点一下还没合拢的搭扣。',
          trays(3, (id, k) => item('latch', id, Number(k === i), '', id + (i === k ? '，打开' : '，扣紧'))),
          i,
          '卡舌弹进孔里，你又拽了一下才上车。',
          '开着的卡扣斜向一边，扣眼是空的。',
          count + ' 笼 · ' + dest,
          '防滑绑带',
          'ratchet'
        )
      }
      case 'switchyard': {
        const start = rnd(3),
          ties = seq(3, () => rnd(2))
        const end = ties.reduce((p, left) => (p === left ? left + 1 : p === left + 1 ? left : p), start)
        return station(
          '换道引桥',
          '从亮点往下走，遇横杠就换道。点出口。',
          trays(3, (id) => item('exitlane', id + ' 口')),
          end,
          '车轮离开接缝，厢顶的回声也停了。',
          '每次只横穿一条相连的杠，然后继续向下。',
          dest,
          '引桥导向',
          'rungs',
          { start, ties },
          '入口' + rowNames[start] + '，从上到下依次连通' + ties.map((i) => rowNames.slice(i, i + 2)).join('、')
        )
      }
      case 'clearance': {
        const height = s.garage?.type === 'long' ? 265 : s.garage?.type === 'insulated' ? 245 : 220
        const limits = mix([height - 5, height + 5, height + 15])
        return station(
          '限高分流',
          '选过得去的最低门架，把高道让给后车。',
          limits.map((n) => item('clear', n + ' cm', n)),
          limits.indexOf(height + 5),
          '限高杆的影子从挡风玻璃上扫过去。',
          '先排除比车低的，再在剩下的门架里找最低的。',
          height + ' cm',
          '实测总高',
          'truck'
        )
      }
      case 'checkpoint': {
        const t = (Math.floor((s.t || 0) / 300) % 288) * 5 + 15
        const stamp = (n: number) => (n >= 1440 ? '次日' : '') + time(n % 1440)
        const turns = mix<[string, number]>([
          [dest, t - 5],
          [alt, t + 5],
          [dest, t + 10],
          [dest, t + 20],
        ])
        return station(
          '分批放行',
          '放行后，选最早一班同方向的领行车。',
          turns.map(([a, b]) => item('truck', a, b, stamp(b))),
          turns.findIndex(([a, b]) => a === dest && b === t + 10),
          '前车双闪亮了两下，整队穿过慢行区。',
          '方向要相同。放行时间之前开的车已经走了。',
          dest + ' · ' + stamp(t),
          '开始放行',
          'barrier'
        )
      }
      case 'unload': {
        const way = pick(['0'.repeat(count) + '11', '1' + '0'.repeat(count) + '1', '11' + '0'.repeat(count)])
        const short = '1' + '0'.repeat(count - 1) + '11'
        const split = '0' + '11' + '0'.repeat(count - 1)
        const slots = mix([short, split, way])
        return station(
          '连号卸货',
          '找一排相邻的空位，整车一起卸。',
          trays(3, (id, i) =>
            item(
              'rowbay',
              id + ' 排',
              slots[i],
              '',
              id + '排，' + slots[i].replaceAll('0', '空').replaceAll('1', '占')
            )
          ),
          slots.indexOf(way),
          '同一批的货挨着停好，收货员只走了一趟。',
          '有斜线的格子已经占用，空格必须连着。',
          count + ' 笼',
          '整批卸货',
          'tray',
          count
        )
      }
      case 'collection': {
        const amount = j.gross || 100
        const wait = j.delay || 0
        const mistime = wait ? 0 : 3
        const wrong = amount + pick([-10, 10])
        const slips = mix([
          [amount, wait],
          [wrong, wait],
          [amount, mistime],
          [wrong, mistime],
        ])
        const date = (n: number) => (n ? n + ' 天后' : '现结')
        return station(
          '收款存根',
          '按运单的总额和结算期，盖一枚收货章。',
          slips.map(([n, d]) => item('receipt', '¥' + n, n, date(d))),
          slips.findIndex(([n, d]) => n === amount && d === wait),
          '红油还没干，你把存根夹进了随车本。',
          '总额还没减去垫款，结算期照原单抄。',
          '¥' + amount + ' · ' + date(wait),
          j.name,
          'stamp'
        )
      }
      case 'padding': {
        const dims = [2 + rnd(3), 2 + rnd(2)]
        const [x, y] = dims
        const pads = mix([dims, [x - 1, y], [x, y + 1]])
        return station(
          '落地垫板',
          '场地按格划线。挑正好盖满、不压线的垫板。',
          trays(3, (id, i) =>
            item('board', id, pads[i], '', id + '，横' + pads[i][0] + '格，纵' + pads[i][1] + '格')
          ),
          pads.indexOf(dims),
          '四个角都落在黄线里，底板不会沾地。',
          '先数横向，再数纵向。不用转动垫板。',
          '横 ' + x + ' · 纵 ' + y,
          '卸货区尺寸',
          'lines',
          dims
        )
      }
      case 'emptycage': {
        const target = rnd(3)
        return station(
          '回空笼',
          '找出角落里还落着东西的那只笼。',
          trays(3, (id, i) =>
            item('empty', id, i === target ? 1 + rnd(3) : 0, '', id + (i === target ? '，有遗留' : '，空'))
          ),
          target,
          '是张被小轮子压过的标签，背面还写着去向。',
          '只看笼底，有纸片的要拣出来。',
          dest,
          '回收点验',
          'cage'
        )
      }
      case 'topup': {
        const left = 1 + rnd(3),
          need = 2 + rnd(3)
        const sizes = mix([need, need + 1, need - 1])
        return station(
          '凑齐一托',
          '还差几件？挑一整盘补上。',
          trays(3, (id, i) => item('pile', id, sizes[i], '', id + '盘，' + sizes[i] + '件')),
          sizes.indexOf(need),
          '一整托齐了，打包机吐出一截白带。',
          '目标件数减掉已经码好的件数。',
          goods + ' · ' + (left + need) + ' 件',
          '已码 ' + left + ' 件',
          'pack'
        )
      }
      case 'defect': {
        const target = rnd(4)
        return station(
          '挑出破箱',
          '找出开裂的箱子，先贴补强纸。',
          trays(4, (id, i) =>
            item('crack', id, Number(i === target), '', id + (i === target ? '，破损' : '，完好'))
          ),
          target,
          '纸胶带压住了裂口，手指上粘了一层细毛。',
          '裂纹会折回来，直线是箱上的胶带。',
          goods,
          '外包装抽检',
          'tape'
        )
      }
      case 'shelffit': {
        const heights = mix([1, 2, 3])
        const cap = heights.map((n) => 4 - n)
        const choices = mix([cap, [cap[1], cap[0], cap[2]], [...cap].reverse()])
        const counts = (a: number[]) => a.join('、')
        return station(
          '补平货架',
          '把三摞各补到四层。挑一组原样放上去。',
          trays(3, (id, i) => item('stacks', id, choices[i], '', id + '，' + counts(choices[i]))),
          choices.indexOf(cap),
          '三摞一样高，卷帘门的倒影也平了。',
          '从左到右，每一摞都还差四减去现有的层数。',
          goods,
          '现有层数',
          'stacks',
          heights,
          '从左到右' + counts(heights)
        )
      }
      case 'batching': {
        const lot = 12 + rnd(52)
        const day = pick([2, 4, 6])
        const picks = mix([
          [lot, day],
          [lot + 1, day - 1],
          [lot, day + 1],
          [lot + 1, day + 1],
        ])
        return station(
          '按批周转',
          '先认批次，再从同批里挑剩余天数最少的。',
          picks.map(([n, d]) => item('chit', n + ' 批', n, '余 ' + d + ' 天')),
          picks.findIndex(([n, d]) => n === lot && d === day),
          '出库票上只空着签名那一格。',
          '另一批也有快到期的，今天先交这一批。',
          lot + ' 批',
          goods + ' · 交付期限',
          'pack'
        )
      }
      case 'barcode':
        return breakSeal('识别货标', '背面透印。找出长短顺序左右颠倒的标签。', goods)
      case 'rotatebox': {
        const arrow = rnd(4)
        const face = mix(seq(4))
        const turn = pick([1, 3])
        const direction = ['上', '右', '下', '左']
        return station(
          '转向入库',
          '将箱子' + (turn === 1 ? '顺' : '逆') + '时针转四分之一圈，点转完的样子。',
          trays(4, (id, i) => item('carton', id, face[i], '', id + '，箭头向' + direction[face[i]])),
          face.indexOf((arrow + turn) % 4),
          '标记朝外，下一班不用再搬一次。',
          '顺时针从上到右，逆时针从上到左。',
          goods,
          '入库前',
          'carton',
          arrow,
          '箭头向' + direction[arrow]
        )
      }
      case 'shortlist': {
        const target = rnd(3),
          base = 21 + rnd(35)
        const hold = seq(3, (i) => base + i)
        const slip = hold.filter((_, i) => i !== target)
        const picks = mix(hold)
        return station(
          '漏扫一件',
          '把还没扫到的编号补进清单。',
          picks.map((n) => item('tag', String(n), n)),
          picks.indexOf(hold[target]),
          '最后一声短响，清单从灰色变成绿色。',
          '屏幕显示已扫过的两个编号，剩下的要补扫。',
          slip.join(' · '),
          goods + ' · 已扫',
          'reader'
        )
      }
    }
  }
  function make(s: State, job: TaskJob, stage = 0): Task {
    const { kind, zone, name } = job
    const phase = stage % 2
    const rnd = WorldSeed.stream(s.seed, 'tasks.stage', Math.floor((s.t || 0) / D), name, zone, stage, kind)
    const pick = <T>(a: T[]) => a[rnd(a.length)]
    const mix = <T>(a: T[]) => {
      const v = a.slice()
      for (let i = v.length - 1; i > 0; i--) {
        const j = rnd(i + 1)
        ;[v[i], v[j]] = [v[j], v[i]]
      }
      return v
    }
    const batch: Tools['batch'] = (
      mode: string,
      title: string,
      prompt: string,
      items: Card[],
      answer: number,
      yes: string,
      no: string,
      ref: Reference | null = null,
      cols = items.length
    ) => ({
      kind,
      zone,
      stage,
      name,
      mode,
      title,
      prompt,
      items,
      answer,
      yes,
      no,
      ref,
      cols,
    })
    if (job.edition === 2 && (kind === 'local' || kind === 'drive')) {
      const task = assignment(s, job, stage, { rnd, pick, mix, batch })
      if (task) return task
    }
    const network = zone < 12 && !((job.to ?? -1) >= 12) ? areas.slice(0, 12) : areas
    const routes = () => mix(network.filter((_, i) => i !== zone))
    const signs = ['礼盒', '提包', '围巾']
    const pins = ['无补丁', '圆补丁', '方补丁']
    if (kind === 'trade') {
      switch (zone) {
        case 0: {
          const mid = 100 + rnd(7) * 10,
            lo = mid - 1,
            hi = mid + 1
          const valid = pick([lo, mid, hi]),
            bad = pick([-4, -3, 3, 4]) + mid
          const widths = mix(phase ? [lo, mid, hi, bad] : [mid - 4, mid + 3, mid - 2, valid])
          const items = widths.map((n) => item('nut', mm(n), n - mid, 'mm'))
          return batch(
            'gauge',
            '通止规',
            phase ? '挑出唯一超出公差的螺母。' : '挑出唯一能入库的螺母。',
            items,
            widths.indexOf(phase ? bad : valid),
            phase ? '隔开这一枚，整批重新封筐。' : '量规贴上了，油纸往下一折。',
            '再看一眼刻度。两端的刻线都算合格。',
            { label: mm(lo) + ' ~ ' + mm(hi) + ' mm', hint: '合格内径 · 含两端' }
          )
        }
        case 1: {
          const tare = pick([2, 3, 4, 5]),
            net = 13 + rnd(16),
            gross = tare + net
          const choices = mix(phase ? [tare, tare + 2, tare - 1] : [net, net - 2, gross])
          const items = choices.map((n) => item(phase ? 'basket' : 'fish', n + ' kg', n))
          return batch(
            'scale',
            '去皮称重',
            phase ? '净重已写好。点出这次用的空筐。' : '扣掉筐重，把净重印到鱼票上。',
            items,
            choices.indexOf(phase ? tare : net),
            '磅单吐出来，筐沿的水也滴完了。',
            '连筐重减去空筐重，才是本单鱼重。',
            { label: gross + ' kg', hint: phase ? '净重 ' + net + ' kg' : '空筐 ' + tare + ' kg' }
          )
        }
        case 2: {
          const target = rnd(5)
          const items = seq(5, (i) =>
            item(
              'cloth',
              String(i + 1),
              i === target ? 1 : 0,
              '',
              '第 ' + (i + 1) + ' 幅，' + (i === target ? '卷边' : '平整')
            )
          )
          return batch(
            'linen',
            '压平卷边',
            '在滚筒咬住床单前，按住翘起的那一幅。',
            items,
            target,
            '卷角展平，一整道白边落进了接衣架。',
            '卷起的地方露出了深蓝色里衬。',
            { top: !!phase }
          )
        }
        case 3: {
          const order = mix([0, 1, 2]),
            hole = pick([0, 1, 3, 4])
          const row = [...order, order[1], order[0]],
            missing = row[hole]
          row[hole] = -1
          const choices = mix(order)
          return batch(
            'window',
            '橱窗留白',
            '围着正中那件货左右对称摆放。补上空位。',
            choices.map((n) => item('display', signs[n], n)),
            choices.indexOf(missing),
            '两侧陈列对齐了。隔街看过去，像一对书挡。',
            '看空位在中线另一侧对应哪件货。',
            { row, labels: row.map((n) => signs[n] || '空位') }
          )
        }
        case 4: {
          const left = !!rnd(2),
            patch = rnd(3),
            other = (patch + 1 + rnd(2)) % 3
          const glove = (l: boolean | number, p: number) =>
            item('glove', l ? '左手' : '右手', p, pins[p], (l ? '左手' : '右手') + pins[p])
          const ref = glove(left, patch)
          const items = mix([glove(!left, patch), glove(left, patch), glove(!left, other)])
          return batch(
            'pair',
            '失物袋',
            '袋里有一只手套。找另一只，补丁要一样，左右手要配对。',
            items,
            items.findIndex((v) => v.n === patch && v.label !== ref.label),
            '两只手的缝补针脚一模一样，合上袋口。',
            '要一左一右，两只的补丁也得一样。',
            ref
          )
        }
        case 5: {
          const [a, b] = routes(),
            base = (6 + rnd(10)) * 60
          const mins = mix([5, 15, 30, 45]),
            prefix = 130 + rnd(600)
          const items = mins.map((m, i) => item('truck', i < 2 ? a : b, prefix + i, time(base + m)))
          const target = phase ? Math.max(mins[0], mins[1]) : Math.min(mins[0], mins[1])
          return batch(
            'dispatch',
            '回单调度',
            '调一辆去' + a + '的车。' + (phase ? '压后发车，点最晚那班。' : '货要赶早，点最早那班。'),
            items,
            mins.indexOf(target),
            '一张回单从打印机里卷出来，车号亮了。',
            '先看去向，再比较这两辆车的发车时间。',
            null,
            2
          )
        }
        case 6: {
          let marks
          do {
            marks = mix('111100000'.split('')).join('')
          } while (new Set([marks, flip(marks, true), flip(marks, false)]).size < 3)
          const plates = mix([marks, flip(marks, true), flip(marks, false)])
          const label = (v: string) => [0, 3, 6].map((i) => v.slice(i, i + 3)).join('，')
          return batch(
            'rubbing',
            '翻拓钢印',
            '上面是拓纸背面。' + (phase ? '上下翻过来，' : '左右翻过来，') + '点出正面的孔位。',
            plates.map((v, i) => item('plate', rowNames[i], v, '', label(v))),
            plates.indexOf(flip(marks, !phase)),
            '四个铆钉印都套上了。验船员收走了这一张。',
            phase ? '上下翻，中间那一行不变。' : '左右翻，中间那一列不变。',
            item('plate', '背面', marks, '', label(marks))
          )
        }
        case 7: {
          const anchor = rnd(6),
            base = 10 + rnd(7) * 10
          const dirs = (
            [
              [-1, '左边'],
              [1, '右边'],
              [-3, '上边'],
              [3, '下边'],
            ] satisfies [number, string][]
          ).filter(([d]) =>
            d === -1 ? anchor % 3 > 0 : d === 1 ? anchor % 3 < 2 : anchor + d >= 0 && anchor + d < 6
          )
          const [step, side] = pick(dirs)
          const items = seq(6, (i) =>
            item('table', i === anchor ? '主桌' : base + i + ' 桌', i === anchor ? 1 : 0)
          )
          return batch(
            'banquet',
            '走菜',
            '把' + pick(['海鲜汤', '蒸鲈鱼', '热馒头', '喜面']) + '放在主桌' + side + '紧挨着的桌上。',
            items,
            anchor + step,
            '转盘慢慢转过来，有人替你挪开了茶壶。',
            '站在图外看，认准扎红花的主桌。',
            null,
            3
          )
        }
        case 8: {
          const torn = seq(5, () => rnd(3))
          const change = (k: number) => torn.map((n, i) => (i === k ? (n + 1 + rnd(2)) % 3 : n))
          const [i, j] = mix(seq(5))
          const pieces = mix([torn, change(i), change(j)])
          const labels = ['低', '平', '高']
          const aria = (ns: number[]) => ns.map((n) => labels[n]).join('、')
          return batch(
            'paper',
            '补齐断页',
            '对齐书页的下沿，找出上沿刚好能拼合的纸片。',
            pieces.map((ns, i) => item('piece', rowNames[i], ns, '', aria(ns))),
            pieces.indexOf(torn),
            '插图接上了，港口的引桥又多出一截。',
            '从左向右，对一遍五处缺口的高低。',
            item('page', '断面', torn, '', aria(torn))
          )
        }
        case 9: {
          const track = rnd(3),
            obstacles = seq(3, () => rnd(3))
          const items = seq(9, (i) => {
            const row = Math.floor(i / 3),
              blocked = obstacles[row] === i % 3
            const label = ['校车', '班车', '货车'][(row + 3 - track) % 3]
            return item(
              'bank',
              i % 3 === 0 ? label : '',
              blocked ? 1 : 0,
              '',
              label + '道第 ' + ((i % 3) + 1) + ' 段，' + (blocked ? '雪堆' : '路面')
            )
          })
          return batch(
            'snow',
            '先通一条路',
            '每辆车沿本行向右开。点掉校车前面的雪堆。',
            items,
            track * 3 + obstacles[track],
            '砂子撒下去，校车慢慢爬过坡顶。',
            '先看哪一行写着校车，再点白色雪堆。',
            null,
            3
          )
        }
        case 10: {
          const flight = 'Z' + (20 + rnd(69)),
            other = 'Z' + (+flight.slice(1) + 1)
          const ticket = 120 + rnd(760),
            old = ticket + pick([1, 10, 100])
          const items = mix<[string, number]>([
            [flight, ticket],
            [flight, old],
            [other, ticket],
            [other, old],
          ]).map(([f, n]) => item('tag', f, n, '№ ' + n))
          return batch(
            'tags',
            '行李复核',
            '扫对这一件行李。航班与尾号都要相符。',
            items,
            items.findIndex((v) => v.label === flight && v.n === ticket),
            '转盘分流，箱子滑进了对应的行李车。',
            '旧航签和新航签很像，两个号码都得核准。',
            { label: flight + ' · ' + ticket, hint: '航班 / 行李尾号' },
            2
          )
        }
        case 11: {
          const step = pick([-1, 1]) * (phase ? 2 : 1),
            aim = rnd(5 - Math.abs(step)) + Math.max(0, step)
          return batch(
            'lights',
            '灯轨调焦',
            '光束向' + (step < 0 ? '左' : '右') + '偏 ' + Math.abs(step) + ' 格。点亮能照到金色展品的灯。',
            seq(5, (i) => item('lamp', String(i + 1), step)),
            aim - step,
            '光落到展台正中，四周一齐暗了下来。',
            '从展品往反方向数，找到光束的起点。',
            { aim, step }
          )
        }
        case 12: {
          const base = (6 + rnd(9)) * 60 + pick([20, 35, 50]),
            walk = phase ? 15 : 10
          const ready = base + walk,
            first = ready + pick([0, 3, 6])
          const times = mix([ready - 5, ready - 1, first, first + 12])
          return batch(
            'transfer',
            '雪线换乘',
            '从下车到闸口要走 ' + walk + ' 分钟。挑最早能赶上的一班，正点到也能上。',
            times.map((n) => item('coach', time(n), n)),
            times.indexOf(first),
            '接驳票上印好了新时刻。旅客转身去找扶梯。',
            '把步行时间加到到站时刻上，再从晚于或等于它的班次里挑最早一班。',
            { label: time(base), hint: '列车实际到站' },
            2
          )
        }
        case 13: {
          const stacked = 3 + rnd(5),
            add = 2 + rnd(4),
            choices = mix([add - 1, add, add + 1])
          return batch(
            'bundle',
            '补齐粮袋',
            '车上已有 ' + stacked + ' 袋。再搬哪一盘，才正好够一单？',
            choices.map((n, i) => item('pile', rowNames[i] + ' 盘', n, '', rowNames[i] + '盘，' + n + '袋')),
            choices.indexOf(add),
            '袋口朝里，一整单装好。仓管把红绳还给了你。',
            '用交袋单的总数减掉车上已有的袋数，再数盘里的袋子。',
            { label: stacked + add + ' 袋', hint: '交袋单' }
          )
        }
        case 14: {
          const angles = ['上', '右', '下', '左'],
            dir = rnd(4),
            turn = phase ? -1 : 1
          const choices = mix(seq(4))
          const tile = (n: number, label: string) => item('tile', label, n, '', label + '，花尖朝' + angles[n])
          return batch(
            'rosette',
            '砖角拼花',
            '把样砖' + (phase ? '逆' : '顺') + '时针转四分之一圈。哪块砖的花尖朝向正好？',
            choices.map((n, i) => tile(n, rowNames[i])),
            choices.indexOf((dir + turn + 4) % 4),
            '花尖指向门洞中央，四块砖围成一朵莲花。',
            '看最尖的花瓣。顺时针依次朝上、右、下、左。',
            tile(dir, '样砖'),
            2
          )
        }
        case 15: {
          const a = 11 + rnd(16),
            b = 9 + rnd(17),
            left = 6 + rnd(12)
          const sums = mix([left, left + 2, left + Math.min(a, b), left - 3])
          return batch(
            'voucher',
            '通勤票据',
            '前两张票分别是 ¥' + a + ' 和 ¥' + b + '。找第三张，凑齐信封上记的总额。',
            sums.map((n) => item('receipt', '¥' + n, n)),
            sums.indexOf(left),
            '三张票叠在一起，骑缝线正好压住三个章。',
            '总额依次扣去已收两张票的钱。',
            { label: '¥' + (a + b + left), hint: '信封合计' },
            2
          )
        }
        case 16: {
          const side = phase ? '右' : '左',
            pair = phase ? '1100' : '0011'
          const rows = mix([pair, phase ? '0011' : '1100', '1001', pick(['0101', '1010', '0110'])])
          const seats = (v: string) => [...v].map((x) => (x === '0' ? '空' : '占')).join('')
          return batch(
            'seats',
            '候补邻座',
            '中间一道过道。找' + side + '侧两座都空的那排。带叉的座位已售。',
            rows.map((v, i) =>
              item(
                'seats',
                i + 1 + ' 排',
                v,
                '',
                i + 1 + '排，左侧' + seats(v.slice(0, 2)) + '，右侧' + seats(v.slice(2))
              )
            ),
            rows.indexOf(pair),
            '一张靠窗，一张靠过道。两张票沿齿线撕开。',
            '只看指定的一侧，过道两边的空位不能拼在一起。',
            null,
            2
          )
        }
        case 17: {
          const [x, y, z] = mix(seq(8, (i) => i + 1))
          const order = [x, y, z].join(' · '),
            goal = phase ? [z, y, x] : [z, x, y]
          const lists = mix([
            [z, y, x],
            [z, x, y],
            [y, z, x],
            [x, y, z],
          ]).map((v) => v.join(' · '))
          return batch(
            'formation',
            '誊写车号',
            phase ? '从另一头看这三节车。哪张纸条的顺序正确？' : '把末节挪到最前，其他两节顺序不动。挑出新车序。',
            lists.map((v, i) => item('carriage', v, i)),
            lists.indexOf(goal.join(' · ')),
            '三个车号压在蓝色复写纸上，两联一模一样。',
            phase ? '倒过来读一遍，中间的车号不变。' : '原来的第一节现在排第二。',
            { label: order, hint: '车号存根 · 从左往右' },
            2
          )
        }
        case 18: {
          const required = 3 + rnd(3),
            want = required + (phase ? 1 : -1)
          const counts = mix([required - 1, required, required + 1])
          const plates = counts.map((n) => mix(seq(9, (i) => (i < n ? '1' : '0'))).join(''))
          return batch(
            'porthole',
            '舷窗孔样',
            '留底有 ' + required + ' 个圆孔。找一张恰好' + (phase ? '多' : '少') + '一个孔的样板。深色格是孔。',
            plates.map((v, i) =>
              item(
                'plate',
                rowNames[i],
                v,
                '',
                rowNames[i] + '板，深色格分行记为' + v.match(/.../g)?.join('，') + '，一为孔'
              )
            ),
            counts.indexOf(want),
            '这一块贴上单独的标签，没和成套的混在一起。',
            '逐行数深色孔位，和留底的总孔数比较。'
          )
        }
        case 19: {
          const open = (8 + rnd(7)) * 60 + pick([0, 15, 30, 45]),
            span = phase ? 20 : 15
          const starts = mix([open - 5, open + rnd(3) * 5, open + 35 - span, open + 30])
          return batch(
            'bookcart',
            '书车停靠',
            '阅览车要停足 ' + span + ' 分钟。挑一个能在花厅开放时段内完成借还的起点，关门时正好结束也行。',
            starts.map((n) => item('bookcart', time(n), n)),
            starts.findIndex((n) => n >= open && n + span <= open + 30),
            '印章在车把上晃了晃，花厅的书又回到架上。',
            '不能提前进门。停靠起点加上所需时间，不能超过关门时刻。',
            { label: time(open) + ' – ' + time(open + 30), hint: '花厅开放' },
            2
          )
        }
        case 20: {
          const box = 3 + rnd(9),
            frame = 8 + rnd(20),
            next = frame + (phase ? -1 : 1)
          const cards = mix([
            [box, next],
            [box, 2 * frame - next],
            [box + 1, next],
            [box - 1, frame],
          ])
          return batch(
            'slides',
            '教学幻灯',
            '片号逐张加一。找同一盒中紧挨着样片的' + (phase ? '前' : '后') + '一张。',
            cards.map(([id, n]) => item('slide', two(id) + ' 盒', n, two(n) + ' 号')),
            cards.findIndex(([id, n]) => id === box && n === next),
            '河岸上的那座小桥接上了。老师在玻璃边写下一个勾。',
            '先核对盒号，再把样片的片号加一或减一。',
            { label: two(box) + ' 盒 · ' + two(frame) + ' 号', hint: '灯箱上的样片' },
            2
          )
        }
        case 21: {
          const nums = mix([1, 2, 3]),
            target = phase ? 3 : 1
          const baskets = nums.map((n) => mix(seq(5, (i) => (i < n ? '1' : '0'))).join(''))
          return batch(
            'orchard',
            '冬果分筐',
            phase
              ? '果酱坊先收碰伤果最多的一筐。带斜痕的是碰伤果。'
              : '留下整果最多的一筐送展。带斜痕的是碰伤果。',
            baskets.map((v, i) =>
              item(
                'apples',
                rowNames[i] + ' 筐',
                v,
                '',
                rowNames[i] + '筐，' + [...v].map((c) => (c === '1' ? '碰伤' : '整果')).join('、')
              )
            ),
            nums.indexOf(target),
            '装好的一筐滑上木板，标签压在了纸垫下面。',
            '每筐五只。带斜痕的越少，留下的整果越多。'
          )
        }
        case 22: {
          const lo = -18 + rnd(10),
            hi = lo + 4,
            odd = phase ? pick([lo - 1, hi + 1]) : pick([lo, hi, lo + 2])
          const values = mix(phase ? [lo, lo + 2, hi, odd] : [lo - 2, hi + 1, lo - 1, odd])
          return batch(
            'coldbox',
            '花箱温签',
            phase ? '找出唯一超出回单区间的箱子。两端都能收。' : '只有一箱在回单区间内，点它盖章。两端都能收。',
            values.map((n) => item('coldbox', n + ' ℃', n)),
            values.indexOf(odd),
            '把对应的温签揭下来，粘到花店的那一联。',
            '负数越靠近零，读数越高。先找两条边界。',
            { label: lo + ' 至 ' + hi + ' ℃', hint: '本批回单区间' },
            2
          )
        }
        case 23: {
          const title = pick(['冰海书展', '冬季灯会', '沿江影节', '海港年集', '工艺新展', '白塔画廊'])
          const [a, b, c, d] = title,
            goal = phase ? d + c + b + a : title
          const labels = mix([title, d + c + b + a, a + c + b + d, d + b + c + a])
          return batch(
            'letters',
            '玻璃门排字',
            phase
              ? '背贴的字模要按原稿从右往左取字。挑出正确的一包。'
              : '正贴字模从左往右，找出与原稿顺序一致的一包。',
            labels.map((v, i) => item('banner', v, i)),
            labels.indexOf(goal),
            '推门出去，四个字连成一行。',
            '先看头尾，再对中间两字的顺序。',
            { label: title, hint: '门外看到的原稿' },
            2
          )
        }
      }
    }
    if (kind === 'academy') {
      switch (stage % 3) {
        case 0: {
          const gate = pick(['南', '北', '西']),
            v = 227 + rnd(580)
          const guest = pick(['保温桶', '送花车', '工具车', '借书箱'])
          const items = mix([
            [gate, v],
            [gate, v + 10],
            [gate === '南' ? '北' : '南', v],
          ]).map(([g, n]) => item('badge', g + '门', n, 'A' + n))
          return batch(
            'entry',
            '夜班门房',
            guest + '到了。取一枚登记处预留的访客牌，门和号码都要对。',
            items,
            items.findIndex((v1) => v1.label === gate + '门' && v1.n === v),
            '登记簿又添一行。门轴响了两声。',
            '出入的门和牌号要同时对上。',
            { label: gate + '门 · A ' + v, hint: 'A·1 学院 / 门房留言' }
          )
        }
        case 1: {
          const [study, other] = mix(seq(8))
          const items = seq(8, (i) =>
            item(
              'room',
              String((i < 4 ? 2 : 1) * 100 + 1 + (i % 4)),
              i === study || i === other ? 1 : 0,
              i === study || i === other ? '亮灯' : '熄灯'
            )
          )
          return batch(
            'patrol',
            '沿楼巡更',
            '只有 ' + items[study].label + ' 室登记了夜间自习。点另一间亮灯的教室，敲门问问。',
            items,
            other,
            '里面是等拖把晾干的值班员。她关了灯，也跟你说了晚安。',
            '先看灯，再把有自习登记的那间排除。',
            null,
            4
          )
        }
        case 2: {
          const first = pick([11, 21, 31, 41]),
            keys = mix(seq(4, (i) => first + i)),
            missing = keys[0]
          return batch(
            'keys',
            '早班交接',
            '按钥匙柜从左到右的顺序，把缺的钥匙挂上。',
            keys.map((n) => item('key', n + ' 号', n)).sort((a, b) => Number(a.n) - Number(b.n)),
            missing - first,
            '锁舌轻响。白班的人已经把水壶坐上了。',
            '挂钩号码连续，空位前后各差一号。',
            { row: seq(4, (i) => (first + i === missing ? '空' : String(first + i))) }
          )
        }
      }
    }
    if (kind === 'drive') {
      const dest = areas[job.to ?? -1] || routes()[0]
      const others = mix(network.filter((a) => a !== dest && a !== areas[zone]))
      if (stage % 3 === 0) {
        const directions = mix([dest, others[0], others[1]])
        return batch(
          'sign',
          '分岔路口',
          '跟着路牌去' + dest + '。点要走的车道。',
          directions.map((n, i) => item('arrow', n, i)),
          directions.indexOf(dest),
          '尾灯一闪，车厢顺着引道转了过去。',
          '上方的绿牌写着每条车道的去向。',
          { label: dest, hint: '下一站' }
        )
      }
      if (stage % 3 === 1) {
        const bay = rnd(3),
          nums = mix(seq(3, (i) => 14 + i)),
          closed = (bay + 1 + rnd(2)) % 3
        return batch(
          'park',
          '月台倒车',
          '倒进 ' + nums[bay] + ' 号库。调度屏的左右翻转了，点还原后的方向。',
          seq(3, (i) => item('arrow', ['左后', '正后', '右后'][i], i)),
          2 - bay,
          '后轮停在白线里，月台上的人伸出拇指。',
          '屏幕左右互换，中间那一格原地不动。',
          { row: nums, closed }
        )
      }
      const target = mix([0, 1, 2]),
        aisle = rnd(3),
        crate = target[aisle]
      const items = target.map((n, i) =>
        item('bay', i + 1 + ' 道', n, '', i + 1 + '道，空位在' + ['左边', '中间', '右边'][n])
      )
      return batch(
        'dock',
        '月台对位',
        '尾门的货笼靠' + ['左', '中', '右'][crate] + '。正对哪条道才能直推到空位？',
        items,
        aisle,
        '小轮子咔哒一下过了缝，正好推到空处。',
        '灰蓝色格子是空位，橙色格子已经有货。',
        { crate }
      )
    }
    if (kind === 'local') {
      const label = cargo[zone],
        bin = rnd(3)
      switch ((stage + zone) % 3) {
        case 0: {
          const nums = mix([2 + bin, 3 + bin, 4 + bin]),
            goal = pick(nums)
          return batch(
            'count',
            '按数取货',
            '点出正好装着 ' + goal + ' 件' + label + '的那一盘。',
            nums.map((n, i) => item('pile', rowNames[i] + ' 盘', n, '', rowNames[i] + '盘，' + n + '件' + label)),
            nums.indexOf(goal),
            label + '一件不多，一件不少。下一盘。',
            '按实物点数，托盘本身不算一件。'
          )
        }
        case 1: {
          const nums = mix(seq(4, (i) => 16 + bin + i)),
            reverse = !!phase,
            order = reverse ? '大' : '小'
          const goal = reverse ? Math.max(...nums) : Math.min(...nums)
          return batch(
            'lots',
            '顺序出库',
            '按批号从' + order + '到' + (reverse ? '小' : '大') + '，先送出第一批' + label + '。',
            nums.map((n) => item('pack', '№ ' + n, n)),
            nums.indexOf(goal),
            '铅笔划过这一批。下一车有了腾出来的位置。',
            '看标签的批号，找出数值最' + order + '的那批。',
            null,
            2
          )
        }
        case 2: {
          const target = rnd(6)
          const slots = seq(6, (i) => item('pack', rowNames[i % 3] + '排', i, (i < 3 ? '上' : '下') + '层'))
          const slot = slots[target]
          return batch(
            'rack',
            '按位取件',
            '从' + slot.label + slot.hint + '取一件' + label + '，放到出库车上。',
            slots,
            target,
            '格口抄对了，出库章啪地盖下来。',
            '先认甲乙丙三排，再看上层还是下层。',
            null,
            3
          )
        }
      }
    }
    throw new RangeError('未知工作岗位')
  }

  function grade(task: Task, choiceIndex: number | string) {
    const i = typeof choiceIndex === 'string' && /^\d+$/.test(choiceIndex) ? Number(choiceIndex) : choiceIndex
    if (typeof i !== 'number' || !Number.isInteger(i) || i < 0 || !task?.items?.[i]) return null
    const ok = task.answer === i
    return { ok, reply: ok ? task.yes : task.no }
  }
  const html = (tag: string, cl: string, inner: string) =>
    '<' + tag + ' class="' + cl + '">' + inner + '</' + tag + '>'
  const span = (cl: string, inner: string) => html('span', cl, inner)
  const box = (cl: string, inner: string) => html('div', cl, inner)
  const many = (n: number, f: (i: number) => string) => seq(n, f).join('')
  const dark = '#0a1928',
    deep = '#2b4760',
    blue = '#5981a5',
    steel = '#99b8d0',
    snow = '#e5f6fc'
  const ink = '#182d41',
    paper = '#ffeaca',
    amber = '#ffc264',
    orange = '#d9763b',
    red = '#c0524c',
    mint = '#83e7cd',
    sea = '#268c8e'
  const r = (x: number, y: number, w: number, h: number, c: string) =>
    '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + c + '"/>'
  const path = (c: string, d: string) => '<path fill="' + c + '" d="' + d + '"/>'
  const svg = (body: string, w = 32, h = 24) =>
    '<svg viewBox="0 0 ' + w + ' ' + h + '" shape-rendering="crispEdges" aria-hidden="true">' + body + '</svg>'
  const shift = (x: number, y: number, draw: string) =>
    '<g transform="translate(' + x + ' ' + y + ')">' + draw + '</g>'
  const shape = (x: number, y: number, w: number, h: number, c: string, top: string, bottom: string) =>
    r(x + 1, y, w - 2, h, c) +
    r(x, y + 1, w, h - 2, c) +
    r(x + 1, y, w - 2, 1, top) +
    r(x + 1, y + h - 2, w - 2, 2, bottom)
  const bars = (n: number, x = 5, y = 5) => many(11, (i) => r(x + 2 * i, y, bit(n, i % 9) + 1, 7, ink))
  const dial = (label: string, hint: string, icon = '') =>
    box('jt-read', icon + span('jt-info', span('jt-caption', htmlText(hint)) + span('jt-digit', htmlText(label))))
  function picture(p: Card, task: Task) {
    const { pic } = p
    const n = typeof p.n === 'number' ? p.n : 0
    const pattern = typeof p.n === 'string' ? p.n : ''
    const marks = Array.isArray(p.n) ? p.n : []
    const face = (draw: string) => svg(draw)
    const group = (name: string, body: string) => '<g class="jt-' + name + '">' + body + '</g>'
    const wood = (x: number, y: number, w: number, h: number) =>
      shape(x, y, w, h, orange, amber, red) + r(x + Math.floor(w / 2) - 1, y, 3, h - 2, paper)
    if (pic === 'chit')
      return face(
        shape(5, 2, 22, 19, paper, snow, steel) + r(7, 5, 8, 2, sea) + bars(n, 6, 9) + r(18, 17, 7, 2, red)
      )
    if (pic === 'strip')
      return face(
        r(2, 3, 28, 18, paper) +
          path(ink, 'M2 3H7L2 8Z') +
          many(6, (i) => r(4 + i * 4, 9, 3, pattern[i] === '1' ? 10 : 4, ink)) +
          group('laser', r(2, 12, 28, 1, '#eb4736'))
      )
    if (pic === 'latch' || pic === 'ratchet') {
      const open = pic === 'latch' && n
      const arm = shape(12, 3, 8, 14, steel, snow, blue) + r(14, 8, 4, 5, dark) + r(13, 14, 6, 3, orange)
      return face(
        shape(0, 4, 32, 17, deep, blue, ink) +
          r(14, 4, 4, 17, dark) +
          r(12, 13, 8, 7, open ? red : sea) +
          (open ? '<g transform="rotate(53 16 6)">' + arm + '</g>' : arm) +
          r(14, 5, 4, 2, ink) +
          r(14, 17, 4, 2, open ? ink : mint)
      )
    }
    if (pic === 'exitlane')
      return face(
        shape(1, 1, 30, 22, sea, mint, ink) + group('direction', path(snow, 'M14 5H18V14H23L16 20L9 14H14Z'))
      )
    if (pic === 'clear')
      return face(
        r(3, 1, 3, 22, steel) +
          r(26, 1, 3, 22, steel) +
          r(2, 2, 28, 5, red) +
          many(4, (i) => r(4 + 7 * i, 2, 3, 5, paper)) +
          r(10, 9, 12, 2, steel) +
          r(10, 21, 12, 2, steel) +
          path(mint, 'M15 14H12L16 10L20 14H17V18H20L16 22L12 18H15Z')
      )
    if (pic === 'barrier')
      return face(
        shape(2, 9, 7, 13, orange, amber, red) +
          r(4, 11, 4, 7, ink) +
          r(5, 12, 2, 5, mint) +
          '<g transform="rotate(-12 7 11)">' +
          r(4, 7, 26, 4, snow) +
          many(4, (i) => r(4 + 7 * i, 7, 3, 4, red)) +
          '</g>' +
          r(0, 22, 32, 1, steel)
      )
    if (pic === 'rowbay')
      return svg(
        pattern
          .split('')
          .map((k, i) =>
            shift(
              i * 8,
              0,
              r(0, 2, 7, 14, steel) +
                r(1, 3, 5, 12, ink) +
                (k === '1' ? r(1, 3, 5, 12, orange) + path(paper, 'M1 14L5 4H6L2 14Z') : r(2, 12, 3, 1, blue))
            )
          )
          .join(''),
        8 * pattern.length,
        18
      )
    if (pic === 'tray') return face(r(1, 18, 30, 3, steel) + many(n, (i) => wood(16 - n * 5 + i * 10, 6, 9, 12)))
    if (pic === 'stamp')
      return face(
        r(5, 16, 22, 4, red) +
          r(4, 14, 24, 3, amber) +
          r(12, 7, 8, 8, orange) +
          shape(9, 1, 14, 8, red, amber, orange) +
          r(8, 21, 16, 1, red)
      )
    if (pic === 'lines' || pic === 'board') {
      const [x, y] = marks
      return face(
        shift(
          16 - 3 * x,
          12 - 3 * y,
          many(
            x * y,
            (i) =>
              r((i % x) * 6, Math.floor(i / x) * 6, 5, 5, pic === 'board' ? amber : sea) +
              r((i % x) * 6, Math.floor(i / x) * 6, 5, 1, pic === 'board' ? paper : mint)
          )
        )
      )
    }
    if (pic === 'empty' || pic === 'cage')
      return face(
        r(3, 1, 26, 21, steel) +
          r(5, 3, 22, 15, deep) +
          many(5, (i) => r(6 + 4 * i, 3, 1, 15, blue)) +
          r(4, 12, 24, 1, blue) +
          r(6, 21, 4, 3, ink) +
          r(22, 21, 4, 3, ink) +
          (n ? r(6 + (n - 1) * 6, 13, 8, 5, paper) + r(7 + (n - 1) * 6, 15, 4, 1, red) : '')
      )
    if (pic === 'crack')
      return face(
        wood(3, 3, 26, 19) +
          r(6, 13, 6, 5, paper) +
          r(7, 14, 4, 1, ink) +
          (n ? path(dark, 'M20 3H24L21 9L26 12L21 19H18L22 13L17 10Z') : '')
      )
    if (pic === 'tape')
      return face(
        shape(5, 4, 17, 16, orange, amber, red) + shape(9, 7, 9, 9, ink, paper, paper) + r(16, 17, 15, 3, amber)
      )
    if (pic === 'stacks')
      return face(
        r(1, 21, 30, 2, steel) + many(3, (i) => many(marks[i], (k) => wood(2 + i * 10, 15 - k * 6, 9, 6)))
      )
    if (pic === 'carton')
      return face(
        wood(5, 1, 22, 22) +
          r(8, 4, 16, 16, paper) +
          '<g transform="rotate(' +
          n * 90 +
          ' 16 12)">' +
          path(ink, 'M10 11L16 5L22 11H18V18H14V11Z') +
          '</g>'
      )
    if (pic === 'reader')
      return face(
        r(8, 12, 6, 11, blue) +
          shape(5, 3, 21, 11, steel, snow, blue) +
          r(9, 7, 13, 4, deep) +
          group('laser', r(10, 9, 10, 1, red))
      )

    if (pic === 'coach')
      return face(
        shape(2, 2, 28, 18, sea, mint, deep) +
          r(4, 5, 24, 7, ink) +
          many(4, (i) => r(5 + 6 * i, 5, 4, 6, steel)) +
          r(3, 13, 26, 2, paper) +
          r(2, 16, 3, 2, amber) +
          many(2, (i) => r(5 + 16 * i, 16, 6, 6, dark) + r(7 + 16 * i, 18, 2, 2, steel))
      )
    if (pic === 'tile')
      return face(
        shape(5, 1, 22, 22, paper, snow, orange) +
          r(7, 3, 18, 18, red) +
          r(8, 4, 16, 16, sea) +
          '<g transform="rotate(' +
          n * 90 +
          ' 16 12)">' +
          path(paper, 'M16 4L21 11H18V14H14V11H11ZM10 12L15 16V18H12ZM22 12L20 18H17V16Z') +
          r(15, 14, 2, 5, amber) +
          '</g>'
      )
    if (pic === 'receipt')
      return face(
        r(7, 1, 18, 20, paper) +
          r(7, 1, 18, 3, steel) +
          many(5, (i) => r(8 + i * 3, 20, 2, 2, paper)) +
          many(4, (i) => r(9, 6 + i * 3, i === 3 ? 6 : 12, 1, blue)) +
          r(17, 13, 6, 6, red) +
          r(18, 14, 4, 4, paper) +
          r(19, 15, 2, 2, red)
      )
    if (pic === 'seats')
      return face(
        r(0, 4, 32, 16, deep) +
          many(4, (i) => {
            const x = 1 + i * 7 + (i > 1 ? 3 : 0),
              sold = pattern[i] === '1'
            return (
              shape(x, 5, 6, 14, sold ? ink : sea, sold ? steel : mint, sold ? blue : mint) +
              (sold
                ? many(5, (j) => r(x + j, 9 + j, 2, 1, paper) + r(x + j, 13 - j, 2, 1, paper))
                : r(x + 1, 14, 4, 1, mint))
            )
          })
      )
    if (pic === 'carriage')
      return face(
        r(0, 20, 32, 2, steel) +
          r(0, 16, 32, 2, ink) +
          shape(2, 5, 28, 13, orange, amber, red) +
          many(6, (i) => r(4 + i * 4, 8, 2, 7, red)) +
          r(10, 7, 12, 5, paper) +
          r(12, 9, 8, 1, ink) +
          many(4, (i) => r(3 + i * 7, 17, 5, 4, ink) + r(4 + i * 7, 18, 3, 2, steel))
      )
    if (pic === 'bookcart')
      return face(
        r(3, 16, 26, 3, steel) +
          r(3, 4, 2, 14, blue) +
          r(1, 3, 5, 2, steel) +
          r(6, 19, 4, 4, ink) +
          r(22, 19, 4, 4, ink) +
          many(
            5,
            (i) =>
              r(6 + i * 4, 4 + (i % 3), 4, 12 - (i % 3), [orange, blue, red, sea, steel][i]) +
              r(7 + i * 4, 8, 2, 1, paper) +
              r(7 + i * 4, 13, 2, 1, paper)
          )
      )
    if (pic === 'slide')
      return face(
        shape(2, 2, 28, 20, paper, snow, steel) +
          r(6, 5, 20, 14, blue) +
          r(7, 6, 18, 12, steel) +
          path(sea, 'M7 16L12 9L16 14L20 10L25 16V18H7Z') +
          path(snow, 'M7 17L14 14L20 17H16L14 16L11 18H7Z') +
          r(18, 7, 3, 2, amber)
      )
    if (pic === 'apples')
      return face(
        many(5, (i) => {
          const x = i < 3 ? 1 + 10 * i : 6 + 10 * (i - 3),
            y = i < 3 ? 3 : 13
          return (
            r(x + 4, y - 2, 2, 2, mint) +
            r(x + 1, y, 7, 8, red) +
            r(x, y + 1, 9, 5, orange) +
            r(x + 1, y + 1, 2, 2, amber) +
            (pattern[i] === '1'
              ? many(6, (j) => r(x + 1 + j, y + 6 - j, 3, 1, ink))
              : r(x + 2, y + 1, 2, 1, paper))
          )
        }) + r(0, 21, 32, 2, steel)
      )
    if (pic === 'coldbox')
      return face(
        shape(3, 6, 26, 16, blue, steel, deep) +
          r(2, 3, 28, 5, snow) +
          r(6, 8, 20, 1, mint) +
          r(8, 10, 4, 9, ink) +
          r(9, 11, 2, 6, mint) +
          r(17, 14, 9, 1, paper) +
          r(21, 10, 1, 9, paper) +
          many(5, (i) => r(19 + i, 12 + i, 1, 1, paper) + r(19 + i, 16 - i, 1, 1, paper))
      )
    if (pic === 'banner')
      return face(
        r(1, 2, 30, 2, steel) +
          r(4, 4, 24, 16, sea) +
          r(4, 4, 24, 2, mint) +
          r(4, 19, 24, 2, deep) +
          many(
            4,
            (i) => r(6 + 5 * i, 8, 4, 8, paper) + r(7 + i * 5, 9, 2, 3, orange) + r(7 + i * 5, 13, 2, 1, red)
          )
      )
    if (pic === 'nut') {
      const hole = 5 + Math.floor(n / 2),
        x = 16 - hole
      return face(
        path(steel, 'M9 1h14v2h3v3h2v3h2v7h-2v3h-2v2h-3v2H9v-2H6v-2H4v-3H2V9h2V6h2V3h3Z') +
          r(9, 1, 14, 2, snow) +
          r(9, 20, 14, 3, blue) +
          r(4, 8, 2, 8, snow) +
          r(26, 8, 2, 8, blue) +
          r(x, 10, hole * 2, 5, deep) +
          r(x + 2, 8, hole * 2 - 4, 9, deep) +
          r(x + 1, 11, hole * 2 - 2, 4, dark) +
          r(x + 2, 10, hole * 2 - 4, 6, dark) +
          r(x + 2, 17, hole * 2 - 4, 1, snow)
      )
    }
    if (pic === 'jaw')
      return face(
        r(2, 7, 28, 5, steel) +
          r(2, 3, 4, 18, snow) +
          r(6, 18, 3, 3, snow) +
          r(21, 4, 4, 17, blue) +
          r(18, 18, 4, 3, blue) +
          r(18, 5, 9, 9, amber) +
          r(20, 7, 5, 4, dark) +
          many(6, (i) => r(7 + i * 2, 8, 1, i % 2 ? 2 : 3, deep))
      )
    if (pic === 'scale')
      return face(
        shape(5, 12, 22, 10, sea, mint, deep) +
          r(14, 8, 4, 5, blue) +
          r(3, 5, 26, 4, steel) +
          r(3, 5, 26, 1, snow) +
          r(8, 9, 16, 2, blue) +
          r(8, 14, 13, 5, dark) +
          r(9, 15, 11, 2, mint) +
          r(23, 15, 2, 2, amber)
      )
    if (pic === 'basket')
      return face(
        r(5, 10, 22, 11, orange) +
          r(3, 6, 26, 4, amber) +
          r(3, 6, 26, 1, paper) +
          r(7, 20, 18, 2, red) +
          many(5, (i) => r(7 + i * 4, 12, 2, 6, ink))
      )
    if (pic === 'fish')
      return face(
        path(steel, 'M2 6h3v2h3v2h2V8h3V6h11v2h3v2h3v5h-3v2h-3v1H12v-2H9v-1H7v2H4v2H2Z') +
          r(13, 5, 10, 3, blue) +
          r(15, 3, 5, 2, mint) +
          r(11, 13, 16, 2, snow) +
          r(15, 16, 9, 2, paper) +
          r(23, 9, 2, 2, ink) +
          r(25, 15, 3, 1, red) +
          many(3, (i) => r(12 + i * 3, 9, 2, 3, blue))
      )
    if (pic === 'cloth') {
      const cloth =
        r(0, 0, 22, 38, snow) +
        r(2, 0, 2, 38, steel) +
        r(4, 0, 1, 38, paper) +
        r(18, 0, 1, 38, steel) +
        r(0, 32, 22, 1, blue) +
        r(0, 35, 22, 1, blue) +
        (n
          ? path(deep, 'M2 38V36h2v-2h2v-2h2v-2h2v-2h2v-2h2v-2h2v-2h2v-2h2v-2h2v20Z') +
            path(blue, 'M2 38V36h2v-2h2v-2h2v-2h2v-2h2v-2h2v-2h2v-2h2v-2h2v18Z') +
            r(18, 23, 2, 12, mint) +
            r(10, 32, 7, 2, mint)
          : '')
      return svg(
        task.ref && 'top' in task.ref && task.ref.top
          ? '<g transform="translate(0 38) scale(1 -1)">' + cloth + '</g>'
          : cloth,
        22,
        38
      )
    }
    if (pic === 'display') {
      if (n === 0)
        return face(
          shape(6, 8, 20, 14, orange, amber, red) +
            r(4, 6, 24, 4, amber) +
            r(14, 6, 4, 16, paper) +
            r(9, 3, 5, 3, red) +
            r(18, 3, 5, 3, red) +
            r(14, 4, 4, 3, paper)
        )
      if (n === 1)
        return face(
          r(10, 2, 12, 2, snow) +
            r(10, 4, 2, 7, steel) +
            r(20, 4, 2, 7, steel) +
            shape(5, 8, 22, 14, sea, mint, deep) +
            r(7, 11, 18, 3, mint) +
            r(14, 13, 4, 4, amber)
        )
      return face(
        shape(6, 3, 20, 8, red, orange, deep) +
          r(8, 10, 6, 8, red) +
          r(18, 9, 6, 12, red) +
          r(8, 13, 6, 2, paper) +
          r(18, 16, 6, 2, paper) +
          many(3, (i) => r(8 + i * 2, 18, 1, 2, amber) + r(18 + i * 2, 21, 1, 2, amber))
      )
    }
    if (pic === 'glove') {
      const glove =
        r(9, 7, 14, 13, blue) +
        r(9, 3, 3, 7, steel) +
        r(13, 1, 3, 8, steel) +
        r(17, 2, 3, 7, steel) +
        r(21, 4, 3, 8, steel) +
        r(5, 10, 3, 5, blue) +
        r(7, 13, 3, 4, blue) +
        r(10, 19, 12, 4, sea) +
        r(10, 19, 12, 1, mint) +
        (n === 1 ? r(13, 11, 6, 4, amber) + r(14, 10, 4, 6, amber) : n === 2 ? r(13, 10, 6, 6, amber) : '')
      return face(p.label === '左手' ? '<g transform="translate(32 0) scale(-1 1)">' + glove + '</g>' : glove)
    }
    if (pic === 'truck')
      return face(
        shape(1, 4, 19, 14, steel, snow, blue) +
          shape(20, 9, 10, 10, orange, amber, red) +
          r(22, 10, 6, 4, mint) +
          r(1, 17, 30, 3, deep) +
          r(28, 15, 2, 2, paper) +
          r(4, 16, 6, 6, dark) +
          r(22, 16, 6, 6, dark) +
          r(6, 18, 2, 2, steel) +
          r(24, 18, 2, 2, steel) +
          r(3, 8, 14, 2, deep)
      )
    if (pic === 'plate')
      return face(
        shape(4, 0, 24, 24, blue, steel, deep) +
          many(9, (i) => {
            const x = 6 + (i % 3) * 7,
              y = 2 + Math.floor(i / 3) * 7
            return (
              r(x, y, 5, 5, pattern[i] === '1' ? dark : steel) +
              r(x, y + 4, 5, 1, pattern[i] === '1' ? amber : snow)
            )
          })
      )
    if (pic === 'table')
      return face(
        r(13, 0, 6, 24, red) +
          r(2, 9, 28, 6, red) +
          shape(8, 2, 16, 20, paper, snow, amber) +
          r(5, 5, 22, 14, paper) +
          r(4, 8, 24, 8, paper) +
          r(10, 6, 12, 12, steel) +
          r(8, 8, 16, 8, steel) +
          r(11, 7, 10, 10, snow) +
          r(10, 8, 12, 8, snow) +
          (n ? r(10, 10, 12, 4, red) + r(13, 7, 6, 10, red) + r(14, 11, 4, 2, amber) : r(14, 10, 4, 4, mint))
      )
    if (pic === 'piece' || pic === 'page') {
      const top = pic === 'page'
      const edges = marks
        .map((v, i) => r(1 + i * 6, top ? 1 : 10 - v * 4, 6, top ? 20 - v * 4 : 13 + v * 4, paper))
        .join('')
      const line = top ? 3 : 15
      return face(edges + many(5, (i) => r(3, line + 2 * i, 3 + 4 * ((i + 1) % 6), 1, i === 0 ? orange : blue)))
    }
    if (pic === 'bank')
      return face(
        r(0, 4, 32, 17, deep) +
          r(0, 4, 32, 1, steel) +
          r(0, 20, 32, 1, steel) +
          r(0, 12, 32, 1, amber) +
          (n
            ? r(2, 14, 28, 4, steel) +
              r(4, 10, 24, 6, snow) +
              r(8, 7, 16, 6, snow) +
              r(13, 4, 7, 6, snow) +
              r(19, 11, 4, 2, steel) +
              r(7, 15, 7, 2, steel)
            : path(paper, 'M6 10h11V7l8 5-8 6v-4H6Z'))
      )
    if (pic === 'tag' || pic === 'case')
      return face(
        shape(2, 4, 28, 17, paper, snow, orange) +
          r(10, 1, 12, 3, steel) +
          r(12, 3, 8, 2, ink) +
          bars(n) +
          r(5, 15, 13, 2, deep) +
          r(21, 15, 6, 2, red)
      )
    if (pic === 'lamp')
      return face(
        r(0, 2, 32, 2, blue) +
          r(14, 4, 4, 5, steel) +
          r(9, 8, 14, 9, blue) +
          r(7, 15, 18, 4, deep) +
          r(9, 18, 14, 2, amber) +
          r(n < 0 ? 5 : 24, 18, 3, 3, paper) +
          r(n < 0 ? 2 : 27, 21, 3, 2, amber)
      )
    if (pic === 'badge' || pic === 'log')
      return face(
        shape(7, 3, 18, 20, paper, snow, orange) +
          r(11, 1, 10, 4, steel) +
          r(13, 2, 6, 2, deep) +
          r(10, 8, 6, 6, sea) +
          r(18, 8, 4, 2, red) +
          r(18, 12, 4, 2, blue) +
          r(10, 16, 12, 2, blue)
      )
    if (pic === 'room')
      return face(
        shape(3, 1, 26, 22, blue, steel, deep) +
          r(5, 3, 22, 17, n ? amber : ink) +
          r(15, 3, 2, 17, blue) +
          r(5, 8, 22, 2, blue) +
          r(0, 20, 32, 2, steel) +
          (n ? r(8, 13, 4, 5, paper) + r(18, 5, 8, 1, paper) : r(7, 12, 3, 6, deep))
      )
    if (pic === 'key')
      return face(
        shape(2, 4, 14, 14, amber, paper, orange) +
          r(5, 7, 7, 8, ink) +
          r(15, 9, 15, 5, amber) +
          r(27, 13, 3, 5, amber) +
          r(21, 13, 3, 4, amber) +
          r(15, 11, 15, 1, orange)
      )
    if (pic === 'arrow') {
      const d = task.mode === 'park' ? 1 : -1
      return face(
        '<g transform="translate(16 12) rotate(' +
          ((n - 1) * 45 + (d === 1 ? (n - 1) * -90 + 180 : 0)) +
          ')">' +
          path(snow, 'M-3 10V0H-9L0-10L9 0H3V10Z') +
          '</g>'
      )
    }
    if (pic === 'bay' || pic === 'tail') {
      const front = pic === 'tail'
      return svg(
        r(0, 1, 42, 15, deep) +
          many(
            3,
            (i) =>
              r(i * 14 + 1, 2, 12, 13, steel) +
              r(i * 14 + 2, 3, 10, 11, ink) +
              ((n === i) === front
                ? r(i * 14 + 2, 4, 10, 9, orange) + r(i * 14 + 2, 4, 10, 2, amber) + r(i * 14 + 6, 4, 2, 9, paper)
                : '')
          ),
        42,
        17
      )
    }
    if (pic === 'pile' || pic === 'pack') {
      const objects = [
        r(0, 1, 10, 8, blue) + r(1, 0, 8, 8, steel) + r(3, 2, 4, 4, ink) + r(2, 7, 6, 1, snow),
        r(2, 2, 7, 5, steel) +
          r(0, 1, 2, 7, blue) +
          r(3, 6, 6, 1, paper) +
          r(8, 3, 2, 3, steel) +
          r(7, 3, 1, 1, dark),
        r(0, 2, 10, 6, snow) + r(0, 6, 10, 2, steel) + r(2, 2, 1, 6, blue) + r(7, 2, 1, 6, blue),
        r(1, 2, 8, 7, orange) + r(3, 0, 4, 2, amber) + r(1, 3, 8, 1, paper) + r(4, 5, 2, 2, paper),
        r(0, 2, 10, 6, orange) +
          r(3, 0, 4, 2, paper) +
          r(1, 2, 2, 6, red) +
          r(7, 2, 2, 6, red) +
          r(1, 8, 2, 1, dark) +
          r(7, 8, 2, 1, dark),
        r(0, 1, 10, 8, orange) + r(0, 1, 10, 2, amber) + r(4, 1, 2, 8, paper) + r(1, 5, 2, 2, snow),
        many(4, (k) => r(0, 2 * k, 10, 1, steel) + r(8, 2 * k, 2, 1, amber)) + r(2, 0, 2, 8, red),
        r(0, 2, 10, 6, steel) + r(1, 1, 8, 6, snow) + r(2, 4, 1, 2, steel) + r(7, 4, 1, 2, steel),
        r(1, 1, 8, 7, sea) +
          r(1, 1, 8, 1, mint) +
          r(3, 3, 4, 3, paper) +
          r(3, 7, 1, 2, steel) +
          r(6, 7, 1, 2, steel),
        r(1, 2, 8, 4, sea) + r(2, 0, 6, 7, mint) + r(4, 1, 2, 8, paper) + r(3, 7, 4, 2, snow),
        r(1, 1, 8, 8, paper) +
          r(1, 1, 8, 2, orange) +
          r(2, 4, 1, 3, dark) +
          r(4, 4, 2, 3, dark) +
          r(7, 4, 1, 3, dark),
        r(3, 0, 4, 3, orange) + r(2, 2, 6, 7, snow) + r(3, 5, 4, 3, sea) + r(3, 4, 4, 1, mint),
        r(0, 1, 10, 7, blue) + r(1, 2, 8, 4, paper) + r(3, 0, 4, 3, steel) + r(2, 4, 6, 1, red),
        r(3, 0, 4, 2, amber) +
          r(2, 2, 6, 7, orange) +
          r(1, 4, 8, 4, paper) +
          r(3, 1, 4, 1, red) +
          r(4, 4, 2, 3, sea),
        r(1, 0, 8, 9, red) + r(2, 1, 6, 6, paper) + r(3, 3, 4, 2, sea) + r(4, 2, 2, 4, sea),
        r(0, 1, 10, 8, steel) + r(0, 1, 10, 2, snow) + r(3, 4, 4, 3, paper) + r(4, 5, 2, 1, red),
        r(2, 0, 6, 8, sea) + r(1, 4, 8, 5, blue) + r(2, 5, 6, 2, mint) + r(2, 1, 6, 1, steel),
        r(0, 1, 10, 7, ink) + r(1, 2, 8, 4, paper) + many(3, (k) => r(2 + k * 2, 3, 1, 2, red)),
        r(1, 1, 8, 7, blue) + r(2, 0, 6, 9, steel) + r(2, 3, 6, 3, ink) + r(3, 2, 4, 5, deep),
        r(1, 0, 8, 9, snow) + r(2, 0, 7, 7, sea) + r(3, 1, 5, 1, mint) + r(4, 3, 3, 3, amber),
        r(0, 1, 10, 7, paper) + r(2, 2, 6, 5, blue) + r(3, 4, 4, 3, sea) + r(3, 2, 1, 1, amber),
        r(4, 0, 2, 2, mint) + r(2, 2, 6, 7, red) + r(1, 3, 8, 5, orange) + r(2, 3, 2, 2, paper),
        r(0, 1, 10, 8, blue) + r(0, 1, 10, 2, snow) + r(4, 4, 2, 4, mint) + r(3, 5, 4, 1, mint),
        r(1, 0, 1, 9, steel) + r(2, 1, 7, 5, red) + r(3, 2, 5, 1, paper) + r(3, 4, 4, 1, amber),
      ]
      const o = objects[task.zone]
      if (pic === 'pack') return svg(shift(3, 1, o) + r(1, 10, 14, 1, steel) + r(2, 11, 12, 1, blue), 16, 12)
      return svg(
        r(0, 36, 31, 3, steel) +
          r(2, 39, 27, 2, blue) +
          r(0, 32, 2, 4, steel) +
          r(29, 32, 2, 4, steel) +
          many(n, (i) => shift(n % 2 && i === n - 1 ? 10 : 4 + (i % 2) * 13, 26 - Math.floor(i / 2) * 11, o)),
        31,
        42
      )
    }
    throw new RangeError('未知工作图块')
  }
  function rungs(t: Task) {
    if (!t.ref || !('n' in t.ref) || typeof t.ref.n !== 'object' || Array.isArray(t.ref.n)) return ''
    const { start, ties } = t.ref.n
    const names = ['甲', '乙', '丙']
    const rails = many(3, (i) => r(43 + i * 86, 12, 2, 46, steel) + r(41 + i * 86, 53, 6, 3, amber))
    const route = ties
      .map((n, i) => {
        const neck = 44 + n * 86
        const y = 20 + i * 13
        return r(neck, y, 86, 3, paper) + many(2, (j) => r(neck + 86 * j - 2, y - 1, 6, 5, amber))
      })
      .join('')
    const head = shift(start * 86, 0, r(35, 2, 18, 10, mint) + r(39, 5, 10, 5, ink) + r(42, 6, 4, 3, snow))
    return (
      '<div class="jt-control jt-track" aria-label="' +
      htmlText(t.ref.aria) +
      '" role="img">' +
      svg(rails + route + head, 260, 58) +
      span('jt-alt', htmlText(t.ref.aria) + '，从左起' + names.join('、')) +
      '</div>'
    )
  }
  function tool(t: Task) {
    const v = t.ref
    if (!v || !('pic' in v)) return ''
    if (v.pic === 'rungs') return rungs(t)
    const icon = picture(v, t)
    return (
      '<div class="jt-control"><div class="jt-handle" aria-hidden="true">' +
      icon +
      '</div>' +
      span(
        'jt-info',
        span('jt-caption', htmlText(v.hint)) +
          span('jt-digit', htmlText(v.label)) +
          (v.aria ? span('jt-alt', htmlText(v.aria)) : '')
      ) +
      span('jt-grip', '拖放<br>或点选') +
      '</div>'
    )
  }
  function before(t: Task) {
    if (t.station) return tool(t)
    const v = t.ref
    if (!v) return ''
    if ('pic' in v && ['pair', 'rubbing', 'paper', 'rosette'].includes(t.mode))
      return box(
        'jt-read jt-ref',
        picture(v, t) +
          (v.aria ? span('jt-alt', htmlText(v.aria)) : '') +
          span('jt-info', span('jt-caption', htmlText(v.hint || '对照件')) + span('jt-digit', htmlText(v.label)))
      )
    if (t.mode === 'window' && 'labels' in v)
      return box(
        'jt-display',
        v.row
          .map((n, i) =>
            span(
              'jt-prop' + (n < 0 ? ' jt-missing' : ''),
              n < 0 ? '？' : picture(item('display', '', n), t) + span('jt-name', v.labels[i])
            )
          )
          .join('')
      )
    if (t.mode === 'keys' && 'row' in v && !('labels' in v) && !('closed' in v))
      return box('jt-hooks', v.row.map((n) => span(n === '空' ? 'jt-missing' : 'jt-hang', n)).join(''))
    if (t.mode === 'park' && 'closed' in v)
      return box(
        'jt-mirror',
        span('jt-caption', '调度屏 · 左右翻转') +
          box('jt-bays', v.row.map((n, i) => span('jt-bay', i === v.closed ? '封闭' : n + ' 号')).join(''))
      )
    if (t.mode === 'dock' && 'crate' in v)
      return box('jt-example', picture(item('tail', '', v.crate), t) + span('jt-caption', '尾门货位'))
    if (!('label' in v)) return ''
    return dial(
      v.label,
      v.hint,
      ['scale', 'gauge', 'tags', 'entry', 'sign'].includes(t.mode)
        ? picture(
            item({ scale: 'scale', gauge: 'jaw', tags: 'case', entry: 'log', sign: 'truck' }[t.mode] || '', ''),
            t
          )
        : ''
    )
  }
  function view(t: Task) {
    const buttons = t.items
      .map((p, i) => {
        const caption = [p.label, p.hint].filter(Boolean).map(htmlText).join(' ')
        return (
          '<button type="button" class="jt-pick" data-go="task:' +
          i +
          '" aria-label="' +
          htmlText(p.aria || caption) +
          '">' +
          picture(p, t) +
          (caption ? span('jt-label', caption) : '') +
          '</button>'
        )
      })
      .join('')
    const desk = box('jt-picks jt-cols-' + t.cols, buttons)
    const after =
      t.mode === 'lights'
        ? box(
            'jt-stage',
            seq(5, (i) =>
              span(
                'jt-stand',
                t.ref && 'aim' in t.ref && i === t.ref.aim
                  ? picture(item('display', '', 0), t) + span('jt-alt', '展品位于第 ' + (i + 1) + ' 格')
                  : String(i + 1)
              )
            ).join('')
          )
        : ''
    const badge = t.station ? span('jt-point', htmlText(t.station)) : ''
    return html(
      'section',
      'jobsim jt-' + t.mode + (t.station ? ' jt-mobile' : ''),
      box('jt-tab', badge + htmlText(t.title)) + box('jt-brief', htmlText(t.prompt)) + before(t) + desk + after
    )
  }
  return { make, view, grade }
}
