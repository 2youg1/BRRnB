;(() => {
  'use strict'
  if (!globalThis.WorldSeed) require('./seeds.js')
  if (!globalThis.Districts) require('./districts.js')
  const outer = [
    [
      '北海造船港',
      'port',
      16,
      29,
      '船坞的大门只开了一条缝。海平线上，一艘还没刷名字的船正在试灯。',
      '船用物资库',
    ],
    ['灯塔半岛', 'beacon', 15, 58, '旺季的班船全停了。游客中心的黑板上还写着八月份的潮汐表。', '海钓行'],
    ['西山大学城', 'campus', 50, 45, '下课铃响过两遍，操场上没有人。图书馆的窗户一格一格亮起来。', '校园超市'],
    ['松岭新城', 'homes', 78, 29, '楼群一直爬到山脊。公交车在坡下拐弯，车窗里的人一齐晃了晃。', '松岭商场'],
    [
      '临空智港',
      'plane',
      82,
      68,
      '落地灯把雪地照成一条白河。接机的人举起一块又一块写着名字的纸板。',
      '机场便利店',
    ],
    ['南湾科创园', 'lab', 43, 79, '无人巴士绕着空园区循环。每次停靠，都会给空气留出八秒的上车时间。', '创客商店'],
  ]
  const streets = [
    ['精工厂', '老周汽修', '五金仓', '工人食堂', '热力站', '工会夜校'],
    ['海鲜批发厅', '渔港饭摊', '劳保商店', '冷链库', '海关栈桥', '滨海公园'],
    ['布草行', '万家洗护', '沿河招待所', '百年床铺', '里巷澡堂', '社区书屋'],
    ['国际商厦', '泽行总行', '新湾数码', '新湾百货', '科技园', '艺术中心'],
    ['东站南广场', '站前百货', '东站洗衣', '旧市·彩票站', '海事大学', '长途客运站'],
    ['城南货场', '司机驿站', '保税仓库', '铁路货站', '机场货站', '环城服务区'],
    ['船坞北门', '码头修造厂', '船用物资库', '港工餐厅', '船员之家', '航标馆'],
    ['海景饭店', '防波堤食堂', '海钓行', '游船码头', '白塔客栈', '观景台'],
    ['西山图书馆', '学生餐厅', '校园超市', '校车车站', '大礼堂', '青年公寓'],
    ['山麓菜场', '便民食堂', '松岭商场', '公交总站', '社区中心', '山顶公园'],
    ['空运货站', '航站餐厅', '机场便利店', '机场快线', '候机楼', '航空旅店'],
    ['中试车间', '园区食堂', '创客商店', '企业孵化器', '展览馆', '海岸步道'],
  ]
  const roles = [
    'jobs fix shop meal warm read',
    'jobs meal shop freight board walk',
    'jobs wash hotel shop bath read',
    'jobs bank battery shop board read',
    'jobs shop wash sell read warm',
    'jobs warm shop freight board charge',
    'jobs repair shop meal warm read',
    'jobs meal shop board hotel walk',
    'read meal shop jobs show hotel',
    'jobs meal shop board warm walk',
    'jobs meal shop board warm hotel',
    'jobs meal shop board show walk',
  ].map((s) => s.split(' '))
  const neighborhood = [
    '制造业与工人宿舍',
    '海产批发与冷链',
    '老城居住与生活服务',
    '金融与商贸',
    '铁路客运与集散',
    '公铁联运',
    '船舶修造与外贸',
    '滨海旅游淡季',
    '高校与学生社区',
    '山地居住与通勤',
    '空运与旅客中转',
    '研发与试制',
  ]
  const stalls = [
    ['白菜炖肉', 15],
    ['鲅鱼水饺', 18],
    ['打卤面', 14],
    ['烧味饭', 26],
    ['站台盒饭', 19],
    ['砂锅豆腐', 15],
    ['牛肉烩饭', 17],
    ['紫菜虾仁馄饨', 17],
    ['鸡蛋盖饭', 11],
    ['土豆排骨饭', 13],
    ['咖喱鸡排饭', 25],
    ['双拼饭', 16],
  ]
  const shifts = [
    [7, 18],
    [5, 17],
    [6, 18],
    [10, 21],
    [6, 20],
    [6, 20],
    [5, 15],
    [9, 16],
    [8, 18],
    [5, 13],
    [0, 24],
    [9, 19],
  ]
  const parking = [18, 26, 36, 48, 22, 12, 17, 28, 22, 15, 42, 29]
  const rooms = { 2: 152, 7: 128, 8: 112, 10: 188 }
  const lodging = (n) => streets[n][roles[n].indexOf('hotel')]
  const paths = [
    [0, 6, 15, 34, '重工路'],
    [1, 6, 19, 51, '北港疏港路'],
    [1, 7, 12, 35, '滨海路'],
    [2, 8, 11, 33, '西山隧道'],
    [3, 9, 13, 35, '松岭盘山路'],
    [4, 9, 16, 41, '东山高架'],
    [4, 10, 22, 42, '机场高速'],
    [5, 10, 24, 52, '货运专道'],
    [5, 11, 14, 34, '南湾大道'],
    [3, 11, 17, 39, '跨湾大桥'],
    [7, 8, 15, 40, '西山南路'],
    [8, 9, 13, 36, '山脊路'],
    [6, 8, 18, 46, '港区环线'],
    [7, 11, 19, 48, '海底隧道'],
    [8, 11, 10, 28, '大学路'],
    [10, 11, 15, 31, '临空快速路'],
  ]
  for (const q of Districts.all) {
    if (q.hotel) rooms[streets.length] = q.hotel
    outer.push(q.info)
    streets.push(q.streets)
    roles.push(q.roles)
    neighborhood.push(q.sector)
    stalls.push(q.stall)
    shifts.push(q.hours)
    parking.push(q.parking)
  }
  paths.push(...Districts.paths)
  const networks = new Map()
  function network(zones, storm) {
    if (networks.has(storm)) return networks.get(storm)
    const grid = zones.map((_, i) =>
      zones.map((_, j) => ({ min: i === j ? 0 : Infinity, km: 0, fee: 0, bridge: false, via: '' }))
    )
    function link(i, j, km, min, name, bridge = false) {
      const edge = { min: min + (bridge ? 45 : 0), km, fee: bridge ? 9 : 0, bridge, via: name }
      grid[i][j] = grid[j][i] = edge
    }
    for (let i = 0; i < 6; i++)
      for (let j = i + 1; j < 6; j++) {
        const km = Math.ceil(Math.hypot(zones[i][2] - zones[j][2], zones[i][3] - zones[j][3]) / 5)
        link(i, j, km, 10 + km * 3, i === 0 ? '北岸桥' : '内环', storm && i === 0)
      }
    for (const [i, j, km, min, name] of paths)
      link(i, j, km, min, name, storm && ['跨湾大桥', '山脊路', '松岭盘山路'].includes(name))
    for (let k = 0; k < zones.length; k++)
      for (let i = 0; i < zones.length; i++)
        for (let j = 0; j < zones.length; j++) {
          const a = grid[i][k],
            b = grid[k][j]
          if (a.min + b.min < grid[i][j].min)
            grid[i][j] = {
              min: a.min + b.min,
              km: a.km + b.km,
              fee: a.fee + b.fee,
              bridge: a.bridge || b.bridge,
              via: a.via + ' › ' + b.via,
            }
        }
    networks.set(storm, grid)
    return grid
  }
  function itinerary(network, from, to) {
    const result = [from]
    let n = from
    while (n !== to) {
      const base = network[n][to]
      const names = base.via.split(' › ')
      if (names.length < 2) break
      const name = names.shift(),
        rest = names.join(' › ')
      const next = network[n].findIndex(
        (leg, i) => leg.via === name && network[i][to].via === rest && leg.min + network[i][to].min === base.min
      )
      if (next < 0 || result.includes(next)) break
      n = next
      result.push(next)
    }
    if (from !== to) result.push(to)
    return result
  }

  const opportunities = [
    ['船厂焊材', 6, 0, 5, 15, 2, 262, 48, 2, 190, '堆在船台北门。要赶在换班前进厂。'],
    ['淡季撤床', 7, 2, 9, 16, 3, 237, 38, 0, 180, '客房封楼，旧床垫送回老城翻新。'],
    ['馆际借阅', 8, 4, 8, 17, 2, 214, 32, 0, 155, '过期杂志装箱，经东站转送山区。'],
    ['社区团购', 9, 1, 6, 12, 2, 189, 29, 0, 143, '空保温箱送回渔港，等早班货主验收。'],
    ['红眼航班', 10, 5, 0, 12, 2, 272, 55, 1, 175, '航班凌晨落地，行李箱送去铁路中转。'],
    ['样机试运', 11, 10, 9, 19, 2, 293, 49, 3, 195, '晚班航空件，交给地面代理。'],
    ['港机轴承', 0, 6, 7, 15, 2, 244, 41, 0, 172, '去外港的加急件，走重工路。'],
    ['冷冻海货', 1, 7, 6, 14, 2, 210, 38, 0, 150, '淡季饭店收货。冰水会打湿车厢。'],
    ['学生行李', 2, 8, 9, 17, 3, 211, 35, 0, 163, '老城搬往山上的校园，行李分三笼。'],
    ['上门送装', 3, 9, 10, 18, 2, 226, 31, 0, 183, '松岭小区不让车进，含搬楼时间。'],
    ['误运行李', 4, 10, 6, 21, 2, 232, 46, 0, 164, '行李签上印着昨天的日期。'],
    ['展会布景', 5, 11, 7, 17, 3, 246, 47, 2, 195, '会展中心北门。装饰板要立放。'],
  ]
  opportunities.push(...Districts.all.map((q) => q.contract))
  function routes(d, wage, storm, seed) {
    return opportunities.flatMap(([name, from, to, open, close, count, gross, ...rest], i) =>
      WorldSeed.at(seed, i + d, 'city.freight', i, d) % 2 || (storm && [1, 7, 9].includes(i))
        ? []
        : [[name, from, to, open, close, count, gross + wage, ...rest, i === 7 ? 'icebox' : 'outer']]
    )
  }
  globalThis.Shangnanze = {
    outer,
    streets,
    roles,
    neighborhood,
    stalls,
    shifts,
    parking,
    rooms,
    lodging,
    network,
    itinerary,
    routes,
  }
})()
