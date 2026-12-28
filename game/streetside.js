;(() => {
  'use strict'

  const routes = [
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

  const allDay = (f) => f.start === 0 && f.finish === 24
  function lobbyPass(s) {
    const f = Blocks.hubs[s.loc]?.floors.find((f) => f.kind === 'bench' && allDay(f))
    if (!f) return null
    const gate = Admission.plan(s, s.loc, f, 0)
    return !gate.reason && !gate.direct && gate.admission >= s.t + 25 * 60 ? { id: f.id, gate } : null
  }

  function closing(s) {
    const f = s.inside && Blocks.hubs[s.loc]?.floors[s.inside.floor]
    const ticket = s.inside?.until ?? Infinity
    if (!f || allDay(f)) return ticket
    const midnight = s.t - (s.t % 86400)
    const hour = (s.t - midnight) / 3600
    return hour < f.start || hour >= f.finish ? s.t : Math.min(midnight + f.finish * 3600, ticket)
  }

  const until = (s, min) => Math.min(s.t + min * 60, closing(s), W.end)

  function leave(s, deadline, note) {
    if (!s.inside || s.t < deadline) return false
    const f = Blocks.hubs[s.loc].floors[s.inside.floor]
    const entry = s.inside.until === deadline && (allDay(f) || W.minute(s) !== f.finish * 60)
    s.inside = null
    if (entry && s.loc === 8 && [2, 4].includes(f.id)) {
      const next = (s.indoor?.[8]?.study || 0) + 45 * 60
      const consult = s.indoor?.[8]?.consult === deadline
      note(
        s,
        (consult ? '咨询结束' : '阅览换座') + ' · ' + f.name,
        next > s.t ? '把条子还给值班员。' + W.clock(next) + ' 起，开放时可再登记。' : '门边的还书车换了一排新书。'
      )
    } else if (entry) note(s, '清场 · ' + f.name, '门卫拿走了座位条。下次拿小票进来，或者过阵子再来。')
    else note(s, '闭馆 · ' + f.name, '值班员收起了门口的牌子。走到街边，风又从袖口钻进来。')
    return true
  }

  function options(s, { row }) {
    if (s.walked === W.day(s) || s.loaded) return ''
    const [open, cover] = routes[s.loc]
    const threat = Frost.risk(s, W, 'walk')
    const tip = threat >= 3 ? '露天 · ' + Frost.notice(s, W, 'walk') : '露天走一圈，松松肩背'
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

  function walk(s, which, api) {
    api.assert(!s.loaded, '工单还没签收。')
    api.assert(s.walked !== W.day(s), '今天已经在附近走过一圈了。')
    api.assert(!which || which === 'porch', '沿街没有这条路。')
    const porch = which === 'porch'
    const [open, cover, day, night, under] = routes[s.loc]
    const lobby = porch && lobbyPass(s)
    const h = W.minute(s) / 60
    const w = W.weather(s)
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
    s.walked = W.day(s)
    s.walking = porch ? 'porch' : 'walk'
    if (lobby) {
      Admission.arrive(s, lobby.id, lobby.gate)
      s.warming = true
    }
    try {
      api.advance(s, porch ? 25 : 45)
    } finally {
      delete s.walking
      if (lobby) {
        delete s.warming
        s.inside = null
      }
    }
    if (s.failure) return
    if (porch) s.blue = Math.max(0, (s.blue || 0) - 1)
    else api.pleasant(s)
    if (s.physio) {
      s.physio.stiff *= porch ? 0.85 : 0.65
      s.physio.eyes *= porch ? 0.88 : 0.72
    }
    s.relax = Math.max(s.relax, porch ? 15 : 30)
    api.note(s, '出门走走 · ' + (porch ? cover : open), weather + scene)
  }

  globalThis.Streetside = { closing, until, leave, options, walk }
})()
