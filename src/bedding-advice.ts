import { article, namedTextiles, type textiles, type Textiles } from './bedding.ts'

type Sample = Pick<(typeof textiles)[number], 'slot' | 'name' | 'label'>
function listed(q: string): Sample[] {
  return namedTextiles(q).slice(0, 2)
}
const label = (item: Sample) => item.label.split(' · ').slice(0, 3).join('，')
function feel(item: Sample) {
  const s = item.label
  if (item.slot === 'mattress') {
    if (/椰壳/.test(s)) return '椰棕面硬，翻身利索，侧睡时肩胯可能硌得慌'
    if (/波纳尔/.test(s)) return '连簧整体回弹，肩胯一沉，旁边也会跟着动'
    if (/乳胶层/.test(s)) return '乳胶贴着肩胯，下面的袋簧能分开承重'
    if (/乳胶/.test(s)) return '乳胶回弹快，分区能让肩膀沉下去一点'
    if (/袋簧/.test(s)) return '袋簧能分别承重，试躺时留意腰下有没有悬空'
    if (/记忆/.test(s)) return '慢回弹能分散压力，直接铺在铁板上可能嫌薄'
    return '泡棉能缓冲，躺久了要留意胯骨会不会压到底'
  }
  if (item.slot === 'sound') return '压住铁皮振动和吸收厢内回声是两回事，车门的缝隙也会漏声'
  if (item.slot === 'warm') return '门框和压缝也要收好，别让潮气跑到背胶后面'
  if (/羊毛/.test(s)) return '羊毛能缓冲汗汽，摸着干爽时里面仍可能有潮气'
  if (/鸭毛|鸭绒/.test(s)) return '蓬松时能存住空气，受潮结团后保暖会打折，干透也慢'
  if (/蚕丝/.test(s)) return '蚕丝贴身，能减少边缘漏风，收起来前要让里面的潮气散掉'
  if (/莱赛尔/.test(s)) return '莱赛尔吸湿，贴身不容易黏，厚芯仍要摊开透气'
  if (/纯棉填充|棉花填充/.test(s)) return '棉絮吸水后容易压实，表面干了还要摸摸厚处'
  return '化纤通常比较快干，保暖还得看蓬松度和被边漏不漏风'
}
export function beddingAdvice(s: Textiles, q: string, previous = '') {
  if (/多少钱|标价|价格|报价|有货|哪.*买|怎么买|怎么晾|哪.*晾|烘被|洗衣|讲个故事|讲笑话/.test(q)) return null
  const items = listed(q)
  if (
    !items.length &&
    /^(那|它|这款|这条|这床|同款|透气|导热|排湿|会不会闷)/.test(q) &&
    /导热|保暖|排湿|透气|回弹|干得|舒适|支撑|蓬松|吸水/.test(q)
  )
    items.push(...listed(previous))
  const pad = /床垫|床褥|椰棕垫|乳胶垫|袋簧|支撑性/.test(q) || items.some((i) => i.slot === 'mattress')
  const cover =
    /被子|棉被|冬被|薄被|厚被|被芯|羽绒被|蚕丝被|羊毛被|鸭绒被/.test(q) || items.some((i) => i.slot === 'quilt')
  const wall =
    /隔音棉|墙贴|吸音棉|保暖毯|隔音板|厢壁|墙纸/.test(q) ||
    items.some((i) => i.slot === 'warm' || i.slot === 'sound')
  if (!pad && !cover && !wall) return null
  if (!items.length && /我的|我这|手上|现在|这床|这条|这张|车里|车上/.test(q)) {
    const own = article(
      pad ? s.linen?.mattress : cover ? s.linen?.quilt : /保暖|保温/.test(q) ? s.wallPad?.warm : s.wallPad?.sound
    )
    if (own) items.push(own)
  }
  const names = items.map((i) => i.name).join('和')
  const notes = items.map((i) => i.name + '，' + feel(i) + '。').join('')
  const info = items.map((i) => i.name + '，' + label(i) + '。').join('')
  if (cover && /导热|热阻|传热|λ|热导/.test(q)) {
    return (
      (names ? '没见到' + names + '的实测报告。' : '') +
      '国际羊毛纺织组织公布过几种被芯样品的测试结果，导热系数约为 0.037～0.053 W/(m·K)。同样厚、同样干的情况下，数值低的散热慢。要估算热阻，可把蓬松厚度换成米再除以导热系数。压扁或受潮后要另看。'
    )
  }
  if (items.length && /重量|克重|多重|填多少|填充|厚度|多厚|几厘米|材质|成分|规格/.test(q))
    return info + (items.length === 1 ? feel(items[0]) + '。' : '')
  if (wall) {
    if (/积水|结露|湿|滴水|渗水/.test(q))
      return '夜里人呼出的水汽碰到冷铁皮会凝成水珠，墙贴下沿容易兜水。先摸接缝，看是雨后才湿，还是一觉醒来才湿。前者要查门封，后者先排水、晾干，再留意换气。'
    if (/隔音|心情|压抑|安静|吵|分贝/.test(q))
      return '贴满四壁能减轻一部分街声，低频振动仍会沿车架传进来。四周太静又待得久，有人会觉得憋闷。最好去车外走一走。要估算能降多少分贝，得在同一地点和相同车流下做前后对照。'
    return (
      notes ||
      '保暖毯尽量连着铺，前隔板和尾门也要顾到，别挡住锁扣和风口。潮气藏到冷铁皮和毯子之间，难干也难发现。'
    )
  }
  if (pad) {
    if (items.length && !/舒服|舒适|心情|恢复|疲劳|影响|数值|分数|多少|倍率/.test(q)) return notes
    return (
      notes +
      '看肩胯能不能放松、腰下有没有支撑。硌得反复翻身，睡够了也可能乏，醒来心情也差。单凭厚度和价格算不出能恢复多少，试着连续几晚记下醒来的次数和早上的精神。'
    )
  }
  if (items.length)
    return notes + (items.length === 1 ? '把被角掀开，摸摸贴身那面和缝线里面，再决定要不要收。' : '')
  if (/排湿|水汽|透气|导湿|吸湿|干得|干燥|晾干/.test(q))
    return '吸得进汗、放得走水汽和水洗后干得快是三回事。羊毛能缓冲汗汽，化纤一般容易晾干，厚棉絮和受潮结团的羽绒要多留时间。厢里湿度高时，先让潮气有地方出去。'
  if (/保暖|选|厚被|冬被|怎么比|更暖/.test(q))
    return '先看填充和蓬松度，再比同尺码的克重。绒能撑出很多静止空气，棉絮压实后会变薄。常在潮湿的车里过夜，也要考虑第二天有没有地方把被芯彻底晾干。'
  return null
}
