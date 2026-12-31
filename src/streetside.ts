import { H, day as dayOf, clock, end, minute, period } from './calendar.ts'
import { pleasant } from './mood.ts'
import { WorldSeed } from './seeds.ts'
import type { WorldState as State } from './state'
import type { BlocksApi } from './blocks'
import type { AdmissionApi, AdmissionFloor } from './admission'
import type { FrostApi } from './frost'
import type { TransitApi } from './transit'
import type { HikeApi } from './hike'
import type { Weather } from './climate'
import { assertRule as assert } from './rejection.ts'
type Services = {
  W: { weather(s: State): Weather }
  Blocks: Pick<BlocksApi, 'hubs'>
  Admission: Pick<AdmissionApi, 'plan' | 'arrive'>
  Frost: Pick<FrostApi, 'risk' | 'notice'>
  Hike: Pick<HikeApi, 'begin' | 'local'>
  Transit: Pick<TransitApi, 'stroll'>
}
type Note = (s: State, title: string, text: string) => void
type Walk = { started: number; which: string; hall?: number }
type Ui = { row(this: void, go: string, label: string, tip: string, price: string, icon: string): string }
const routes: [open: string, cover: string, day: string, night: string, under: string][] = [
  ['旧铁轨', '交班廊', '道岔里有几棵不肯黄的草。', '钢包映得半边厂墙发红。', '考勤钟慢三分钟，工人们都知道。'],
  [
    '堤顶',
    '鱼市雨棚',
    '送冰的板车上坐着一只白猫。',
    '堤根的浮球磕在一起，像有人在敲门。',
    '一架闲下来的秤，指针在风里轻轻颤。',
  ],
  [
    '河汊',
    '骑楼底下',
    '桥墩旁边拴着洗拖把的绳。',
    '两岸的窗户里，各有一台电视亮着同一片蓝。',
    '棋盘上压着张五年前的送水单。',
  ],
  [
    '喷水池边',
    '商场连廊',
    '保洁员把一把硬币从池底扫出来。',
    '整排写字楼只剩三格窗户还亮着。',
    '广告屏黑了一瞬，能看见自己走路的样子。',
  ],
  [
    '高架桥下',
    '换乘厅',
    '出站的人群里，有人举着比自己还高的花。',
    '最后几班车到站，桥上又响了一轮行李箱。',
    '一张车票贴在玻璃上，终点站离这里很远。',
  ],
  [
    '货场小路',
    '过磅棚',
    '地上的黄线到半截换了笔迹。',
    '货场里有人支着折叠桌吃夜宵。',
    '一条围巾挂在磅房的失物钩上，已经织好了一半。',
  ],
  [
    '船台外沿',
    '船坞岗亭旁',
    '船底的螺旋桨比站岗的人高出一截。',
    '焊花落进水里，海面亮一阵，暗一阵。',
    '一排工靴冲着墙，鞋底的花纹像十二枚大印。',
  ],
  [
    '灯塔下',
    '临海门廊',
    '退潮留下的水洼里各有一座小灯塔。',
    '白光扫过来时，影子跑得比人快。',
    '冬季班船的时刻表用白纸遮住了，背面透出两个岛名。',
  ],
  [
    '校外球场',
    '还书门厅',
    '看台底下滚出来一个瘪了的排球。',
    '晚自习的铃声一停，路上突然多出一百辆自行车。',
    '还书口吐出一张小票。有人在背面写了首四行诗。',
  ],
  [
    '松林坡道',
    '车站檐下',
    '下坡的孩子拿书包当雪橇。',
    '末班车掉头，车灯把树影推到山上。',
    '等车的人把手揣在袖筒里，用鞋尖排队。',
  ],
  [
    '跑道围栏外',
    '到达层',
    '飞机转过来时，草沟里的小鸟先飞起来。',
    '跑道尽头的一对红灯，隔几分钟就消失在云里。',
    '接机牌上写着“爸，我换眼镜了”。',
  ],
  [
    '海岸步道',
    '展厅外廊',
    '风车在海面投下一道细长的影子。',
    '水边的路灯从近到远依次熄灭。',
    '一堆展会用剩的纸板箱，展开来正好拼成展厅的形状。',
  ],
  [
    '铁路坡脚',
    '月台雨棚',
    '检票员正给没戴手套的孩子系围巾。',
    '车头灯转过山弯，站台上立着的人一起抬头。',
    '候车长椅的第三块木板是新补的，木头还有点香。',
  ],
  [
    '粮仓背街',
    '散货檐廊',
    '几只麻雀追着扫帚，一路跳到仓库尽头。',
    '筒仓顶上亮着一盏红灯，像一根很粗的蜡烛。',
    '旧磅单反面印着一张被油渍晕开的面饼方子。',
  ],
  [
    '红砖弄堂',
    '晾衣廊',
    '一件小毛衣滑到了晾衣绳最低处。',
    '收音机隔着两层窗户，隐约能听见报时。',
    '有人在立柱上记下孩子每年的身高，最上面一行已经够不到。',
  ],
  [
    '冰江堤岸',
    '地下连廊',
    '江面有一道白线，随着潮水慢慢变长。',
    '一整栋楼的钟表到了整点，一只接一只地亮起来。',
    '打印店的卷帘门下，露着一截没裁完的年历。',
  ],
  [
    '客车环道',
    '售票檐下',
    '长途车开出站，一个孩子趴在后窗往回看。',
    '行李舱一格格关上，最末那格装着一棵橘子树。',
    '墙上画着去乡镇的线路，最远一站被手指磨白了。',
  ],
  [
    '编组站围墙',
    '道岔棚',
    '调机拖着一长串空车厢，走得和人一样慢。',
    '两节车厢接上，声音在轨道上跑出老远。',
    '扳道员的小板凳只有三条腿，坐在碎石地上倒很稳。',
  ],
  [
    '外海防浪墙',
    '铆接棚',
    '船台上躺着一截还没安窗的船舷。',
    '一盏探照灯从海面扫回岸上，照出两只打盹的海鸥。',
    '有人在旧钢板上试冲号码，从前往后全是八。',
  ],
  [
    '退潮栈道',
    '疗养楼雨廊',
    '一群老人在栏杆边练抬腿，海鸟站在旁边看。',
    '海水退远了，栈道下面传来风吹贝壳的声音。',
    '藤椅底下贴着褪色的房号，有一张从六楼搬来的。',
  ],
  [
    '师范街后巷',
    '印刷铺檐下',
    '一张印歪的地图让风卷成了小喇叭。',
    '旧教室的一盏台灯正对着黑板，照亮一行没擦完的分数。',
    '装订台上码着几摞书脊，书名连起来是一句话。',
  ],
  [
    '果园盘道',
    '分选棚',
    '最后一只苹果高高挂在光秃秃的枝头。',
    '谷底的车灯往上绕了一圈，又出现在脚下。',
    '分级用的木板排着五个圆洞，最小的刚好能穿过手腕。',
  ],
  [
    '机场北线',
    '温控站檐下',
    '两辆冷藏车并排停着，朝外的后门各画着半条鱼。',
    '一架货机掠过，停车场里的防盗铃响成一片。',
    '换班表贴了四层，纸边卷起来，露出上个月的名字。',
  ],
  [
    '灯河步道',
    '会展后廊',
    '临时围墙拆了一段，可以望见河对面的菜摊。',
    '散场的人已经走光，路边还有一排立着的荧光棒。',
    '纸箱上印着“请勿倒置”，几个字正好倒了过来。',
  ],
]

const scraps: [string, string][] = [
  [
    '饭堂门口有人往外掏暖贴。“这边兜里的钥匙都捂热了。腿上那一块，回家才看见。”',
    '“交班表上那几分钟你也签了？”对面捻着一截灰线，没答。',
  ],
  [
    '卖鱼的把三双一模一样的袜子夹在摊布边。“收摊一双，回家一双。剩一双干的，心里踏实。”',
    '“你也走小路吧？大门口那架秤的表盘都冻白了。”',
  ],
  [
    '洗衣店里的人拆开一床棉被。“摸这里。外面干了吧？再往里摸一层。”',
    '“烘干机停了半小时。我在门口排着，袖口都干了。”',
  ],
  [
    '“没电了？”排在后面的人从怀里摸出一只旧手机。“我这只一进商场就又活了。”',
    '两张小票被灯箱吸住。保洁员揭下晚的那张，留了早的。',
  ],
  [
    '“我这边就写了四块。”骑手把手机转给同伴看。纸袋上的小票被雪水洇了半边。',
    '“同一锅出餐。他那袋走专送，我这袋先去桥那边转一圈。”',
  ],
  [
    '“仓里那台烧气的归谁管？”没人接话。值守员把两扇卷门都摇了上去。',
    '“车号我写手套上了。接完这班，连人带车我都要挪到外场。”',
  ],
  [
    '“风从哪儿来？”老师傅把细细一缕棉纱夹进车门，松开手。',
    '“我这班都在背风面。他就在拐角，多穿了一件还一直跺脚。”',
  ],
  ['“儿子说再厚一层就行。”穿雨衣的女人把湿衬里翻给同伴看。', '“海面这么亮，手电可以关了。”一束光灭在脚边。'],
  [
    '还书车上叠着四本《值班室失物簿》。管理员抽出一本，“找热水袋的那篇？椅子上那本。”',
    '“书上那条鱼，跟咱们玻璃上的一样。”有人用袖口擦掉半扇白雾。',
  ],
  [
    '“她发痒那天倒是暖和。我还特意翻了早几天的工时卡。”',
    '“干完才看见指头白了。”门边那人盯着自己的手，另一位把号挂了。',
  ],
  [
    '“这单上楼不收钱。”他把第二提水搁在第一个台阶上，歇了一会儿。',
    '推车上的单子写着轻件。轮子轧过碎冰，留下一道很深的印子。',
  ],
  ['“他说带风机。你问问装的是风机，还是就给打了个孔。”', '隔壁桌上一排手机，充电线从同一只包里伸出来。'],
  [
    '“白天真安静，睡得挺沉。”他把空的暖水袋卷起来，套了两根橡皮筋。',
    '“山下没这么冷。上来时油表还那样，暖风已经不一样了。”',
  ],
  [
    '“通风那张检修单呢？”送货人抬头看了很久，“头顶那几片叶子没在转。”',
    '“给你个空面袋，垫把手。别拿光手去抓那根铁的。”',
  ],
  ['“这道缝是贴过的。”买家把手机灯开了，移到门的另一边。', '“隔壁说还新着呢。线头藏得好，我用了两回才看见。”'],
  [
    '“明明收到了工钱。”他把一长条流水折到同一天，露出紧挨着的两行。',
    '“车我只付了一期。”那人说到这里，把下个月的台历翻了过来。',
  ],
  ['“站里今天换了个赶人的，还是在同一个点来。”', '“等到车再拆吧。”对面那片暖贴连着包装袋，塞回了背包。'],
  ['“长车停最后。前头那扇门今晚不开，牌子刚挂出来。”', '“人出来了。还差辆车。”值班员在纸上画了两个不同的圈。'],
  [
    '“发工资那天我换了副手套。打结倒是慢了点，总算知道绳头在哪儿了。”',
    '有人拿拇指和食指捏着扣子，最后还是让旁边的人帮了忙。',
  ],
  [
    '“这两张上头是同一个名字。”他把上个月的化验单摊到新单子旁边。',
    '候诊的人低头看着药袋。“这个我家里还剩一整板。”',
  ],
  [
    '“夜班往后挪了。”保安把饭盒放进包里，又把闹钟往后拨了一格。',
    '“第一宿我还听广播。第二宿下班，连站牌都看重了影。”',
  ],
  [
    '“坡上倒清静。”他给每个电池盒都打了个结，“可早上这几个灯，一个也没亮。”',
    '“在坡下装的水。上来走一圈，瓶口就拧不开了。”',
  ],
  [
    '“看着都像刚出厂的。”验货员抽出温度记录纸，指了指路上那一截。',
    '“这一箱先放旁边。封口上有道水印，像是化了又冻过。”',
  ],
  [
    '“送到这儿的最后一程没电梯。”她把一提东西拆成三袋。',
    '“招牌上写着日结。”两人站在散了场的展位前，等着谁来收表。',
  ],
]
function overheard(s: State, porch: boolean) {
  const day = dayOf(s)
  const chance = WorldSeed.at(s.seed, day, 'street.overheard', s.loc, Number(porch))
  const quiet = minute(s) < 360 || minute(s) >= 1320
  if (chance % 100 >= (quiet ? 8 : porch ? 43 : 24)) return ''
  return scraps[s.loc][(day + WorldSeed.at(s.seed, s.loc, 'street.shift')) % 2]
}
const allDay = (f: AdmissionFloor) => f.start === 0 && f.finish === 24
export function createStreetside(deps: Services) {
  function lobbyPass(s: State) {
    const f = deps.Blocks.hubs[s.loc]?.floors.find((f) => f.kind === 'bench' && allDay(f))
    if (!f) return null
    const gate = deps.Admission.plan(s, s.loc, f, 0)
    return !gate.reason && !gate.direct && gate.admission >= s.t + 25 * 60 ? { id: f.id, gate } : null
  }

  function closing(s: State) {
    const f = s.inside && deps.Blocks.hubs[s.loc]?.floors[s.inside.floor]
    const ticket = s.inside?.until ?? Infinity
    if (!f || allDay(f)) return ticket
    const midnight = period(s)
    const hour = (s.t - midnight) / H
    return hour < f.start || hour >= f.finish ? s.t : Math.min(midnight + f.finish * H, ticket)
  }

  const until = (s: State, min: number) => Math.min(s.t + min * 60, closing(s), end)

  function leave(s: State, deadline: number, note: Note) {
    if (!s.inside || s.t < deadline) return false
    const f = deps.Blocks.hubs[s.loc].floors[s.inside.floor]
    const entry = s.inside.until === deadline && (allDay(f) || minute(s) !== f.finish * 60)
    s.inside = null
    if (entry && s.loc === 8 && [2, 4].includes(f.id)) {
      const next = (s.indoor?.[8]?.study || 0) + 45 * 60
      const consult = s.indoor?.[8]?.consult === deadline
      note(
        s,
        (consult ? '咨询结束' : '阅览换座') + ' · ' + f.name,
        next > s.t ? '把条子还给值班员。' + clock(next) + ' 起，开放时可再登记。' : '门边的还书车换了一排新书。'
      )
    } else if (entry) note(s, '清场 · ' + f.name, '门卫拿走了座位条。下次拿小票进来，或者过阵子再来。')
    else note(s, '闭馆 · ' + f.name, '值班员收起了门口的牌子。走到街边，风又从袖口钻进来。')
    return true
  }

  const loops: Record<string, [minutes: number, label: string, text: string]> = {
    turn: [15, '走到路口再折返', '风从领口钻进去。两只手换着揣进口袋。'],
    block: [30, '沿街绕到背面', '绕过两排房子，脚下又是出发时那块翘起来的砖。'],
    far: [60, '走到街尾再绕回来', '去时看见的那一排车已经换了。两条腿有点沉。'],
  }
  function wander(s: State, { row }: Ui) {
    if (s.loaded) return ''
    return Object.entries(loops)
      .map(([key, [min, label]]) =>
        row(
          'walk:' + key,
          label,
          routes[s.loc][0] + ' · 露天，约 ' + clock(s.t + min * 60) + ' 回来',
          min + ' 分钟',
          'street'
        )
      )
      .join('')
  }
  function options(s: State, { row }: Ui) {
    if (s.walked === dayOf(s) || s.loaded) return ''
    const [open, cover] = routes[s.loc]
    const threat = deps.Frost.risk(s, deps.W, 'walk')
    const tip = threat >= 3 ? '露天 · ' + deps.Frost.notice(s, deps.W, 'walk') : '露天走一圈，松松肩背'
    return (
      row('walk', '沿' + open + '走走', tip, '45 分钟', 'street') +
      row(
        'walk:porch',
        '去' + cover + '转转',
        lobbyPass(s) ? '有暖气，使用本楼的通行时间' : '檐下少淋雨，仍会受寒',
        '25 分钟',
        'jacket'
      )
    )
  }

  function plan(s: State, which?: string) {
    const porch = which === 'porch'
    const loop = !!which && Object.hasOwn(loops, which) && loops[which]
    return {
      label: routes[s.loc][Number(porch)],
      min: loop ? loop[0] : porch ? 25 : 45,
      loop,
      porch,
    }
  }
  function walk(s: State, which: string | undefined, api: unknown) {
    assert(!s.loaded, '工单还没签收。')
    const q = plan(s, which)
    assert(q.loop || !which || q.porch, '沿街没有这条路。')
    assert(q.loop || s.walked !== dayOf(s), '今天已经在附近走过一圈了。')
    if (!which && deps.Hike.local(s)) return deps.Hike.begin(s, api, true)
    deps.Transit.stroll(s, which || 'open', q.min)
  }
  function begin(s: State, u: Walk) {
    if (u.which !== 'porch') return
    const pass = lobbyPass(s)
    if (!pass) return
    deps.Admission.arrive(s, pass.id, pass.gate)
    u.hall = pass.gate.admission
    s.inside = null
  }
  function finish(s: State, u: Walk, cold: boolean, api: { note: Note }) {
    const { loop, porch } = plan(s, u.which)
    if (loop) {
      api.note(
        s,
        '出门走走 · ' + routes[s.loc][0],
        cold ? '风太冷，才走一截就停了。' : loop[1] + '。' + loop[2] + overheard(s, false)
      )
      return
    }
    const outset = { ...s, t: u.started }
    const [open, cover, day, night, under] = routes[s.loc]
    const lobby = u.hall
    const h = minute(outset) / 60
    const w = deps.W.weather(outset)
    const weather = lobby
      ? '门合上，风声远了。'
      : w.feel <= -35
        ? '呼出的白气在围巾上结了一层硬壳。'
        : w.precip > 0.2
          ? porch
            ? '檐口的水连成一线。'
            : w.storm
              ? '冰粒敲在袖子上。'
              : '碎雪顺着领口往里钻。'
          : w.visibility < 2
            ? '街尾藏进一团白雾里。'
            : w.gust >= 9
              ? '风里卷过一只纸袋。'
              : ''
    const scene = porch ? under : h < 6 || h >= 18 ? night : day
    const aside = overheard(outset, porch)
    s.walked = dayOf(outset)
    if (porch) s.blue = Math.max(0, (s.blue || 0) - 1)
    else pleasant(s)
    if (s.physio) {
      s.physio.stiff *= porch ? 0.85 : 0.65
      s.physio.eyes *= porch ? 0.88 : 0.72
    }
    s.relax = Math.max(s.relax, porch ? 15 : 30)
    api.note(s, '出门走走 · ' + (porch ? cover : open), weather + scene + aside)
  }

  return { closing, until, leave, options, walk, wander, plan, begin, finish }
}
export type StreetsideApi = ReturnType<typeof createStreetside>
