import { officeLeft, officeClosing, officeStart, clock, hm } from './calendar.ts'
import { element } from './room-elements.ts'
import { offices as inventory } from './opening.ts'
import type { World } from './world'
import type { WorldState as State } from './state'
type Peer = ReturnType<World['coworkers']>[number]
type Ui = { act: (go: string, label: string, cls?: string, attrs?: string) => string }
type Rect = [number, number, number?, number?]
type Ink = (color: string, ...rows: Rect[]) => void
type Panel = (x: number, y: number, w: number, h: number, light: string, color: string, shade: string) => void
const offices: Readonly<Record<string, (typeof inventory)[keyof typeof inventory]>> = inventory
const impressions: Readonly<Record<string, string>> = {
  bag: '卷紧点，塞车里。等活儿的时候能眯一觉。',
  jacket: '左胸口，厂名比我的名字大得多。',
  gloves: '掌心磨白的地方，正好是一个螺帽。',
  scarf: '围严实了，能遮住厂名。',
  tool: '扳手真沉。往车上一搁，心里就踏实了。',
  liner: '裁宽了两指，铺车里得折进去。',
  cloth: '以前专门擦车窗上的「招人」两个字。',
  mesh: '剪掉四角，刚好能在车里铺平。',
  cup: '洗了半天，「优秀员工」四个字还在。',
  food: '搁最上头，别压扁了。中午就吃这个。',
  meals: '两份饭，两双筷子。明天的也有了。',
  heat: '留着暖手吧。上头还印着「公司关怀」。',
  pouch: '这里面原来装着我的简历。',
  bank: '还有一格绿灯。得把线往左掰着插。',
  coin: '这把单放。走时拿它退五块钱押金。',
  slip: '转寄事由一栏，我写了「工作调动」。',
  curtain: '上次挂起来，工头以为车里没人。',
  book: '翻到最后一页，早市那张图还在。',
  towel: '有效期到明年。比我干得久。',
  flask: '还是热的。路上渴了能喝两口。',
} satisfies Record<keyof typeof inventory, string>

export function createDesk({ W, Icon }: { W: Pick<World, 'coworkers'>; Icon: (key: string) => string }) {
  const groups: Record<string, [string, number, number, string, string]> = {
    locker: ['更衣柜', 13.1, 25, '挂钩上还剩一只空衣架。', '夜班共用的。谁先下班，谁先挑。'],
    tools: ['工具柜', 13, 48, '最里头那颗螺丝，六年也没配上螺母。', '领用簿撤了。总务说，谁先拿就归谁。'],
    desk: ['工位桌面', 53, 72, '桌上只剩一点面包屑。', '桌上这些，原本是留着加班的。'],
    drawer: ['右手抽屉', 83.5, 84, '终于能一次拉到底了。', '先抬一下，再拉。我平时把钥匙和单子都往这儿塞。'],
    box: ['公用纸箱', 90, 44, '纸箱压扁后，正好能塞进车里。', '箱盖上写着「自取」，底下又补了一句「别抢」。'],
  }
  const ice = '#a3e6e5',
    mint = '#54bcb2',
    teal = '#2f747a',
    deep = '#244158'
  const cream = '#fff5cf',
    paper = '#eac586',
    copper = '#b76b3e',
    orange = '#f69850',
    red = '#b04142',
    rust = '#753848'
  const white = '#ecf7f5',
    grey = '#95b1ca',
    slate = '#4f6a86',
    blue = '#5c92d7',
    ink = '#091525',
    gold = '#ffcc60'
  const pictures: Record<string, (r: Ink, p: Panel) => void> = {
    scarf(r) {
      r(rust, [2, 6, 19, 7], [7, 10, 6, 11], [14, 10, 6, 8])
      r(red, [3, 7, 17, 5], [8, 10, 4, 10], [15, 12, 4, 5])
      r(orange, [3, 6, 17], [3, 8, 17], [8, 11, 1, 9], [15, 12, 1, 5])
      r(paper, [4, 6, 1, 6], [10, 6, 1, 6], [16, 6, 1, 6], [8, 16, 4], [15, 14, 4])
      r(copper, [2, 11, 18], [8, 13, 4], [12, 6, 1, 5])
      for (const x of [7, 9, 11, 14, 16, 18]) r(orange, [x, x < 12 ? 21 : 18, 1, 2])
    },
    liner(r, p) {
      p(2, 8, 20, 10, ice, mint, teal)
      p(5, 5, 16, 9, white, blue, deep)
      r(teal, [7, 7, 1, 5], [10, 7, 1, 6], [13, 7, 1, 6], [16, 7, 1, 6], [19, 7, 1, 5])
      r(ice, [6, 7, 1, 5], [12, 7, 1, 5], [18, 7, 1, 5], [3, 15, 17])
      r(gold, [4, 10, 14, 2], [18, 10, 1, 4], [8, 17, 5, 2])
      r(white, [9, 4, 1, 3], [4, 3], [9, 2], [17, 4])
    },
    cloth(r, p) {
      p(2, 8, 16, 12, cream, gold, copper)
      p(6, 5, 16, 12, white, ice, teal)
      r(mint, [8, 6, 1, 9], [10, 6, 1, 9], [14, 8, 6, 1], [13, 11, 7, 3])
      r(white, [10, 5, 10], [7, 14, 13], [14, 11, 4])
      r(teal, [8, 16, 8], [13, 14, 7])
      r(orange, [3, 11, 1, 7], [4, 15, 2])
    },
    mesh(r, p) {
      p(2, 5, 20, 14, grey, deep, slate)
      for (let x = 4; x < 21; x += 3) r(teal, [x, 6, 1, 11])
      for (let y = 7; y < 17; y += 3) r(mint, [3, y, 17])
      for (let x = 4; x < 21; x += 3) for (let y = 7; y < 17; y += 3) r(ice, [x, y])
      p(1, 4, 5, 16, white, grey, slate)
      r(deep, [2, 17, 3], [3, 19, 2])
      r(gold, [1, 8, 5, 2], [1, 14, 5, 2], [19, 5, 2, 2], [19, 16, 2, 2])
    },
    meals(r, p) {
      p(3, 7, 18, 12, white, grey, slate)
      p(2, 5, 20, 10, white, cream, paper)
      r(orange, [5, 7, 3, 5], [4, 8, 4, 3])
      r(mint, [15, 7, 4, 5], [13, 9, 2, 3])
      r(white, [9, 7, 5, 5], [5, 13, 14])
      r(red, [10, 4, 3, 14], [9, 7, 5, 5])
      r(gold, [11, 5, 1, 2], [10, 9, 3], [11, 8, 1, 3], [11, 14, 1, 3])
      r(deep, [4, 16, 5], [14, 16, 5])
    },
    heat(r, p) {
      p(4, 4, 16, 17, cream, orange, red)
      r(paper, [5, 5, 13], [5, 18, 13])
      r(red, [6, 8, 12, 9], [7, 6, 1, 2], [10, 6, 1, 2], [13, 6, 1, 2], [16, 6, 1, 2])
      r(rust, [6, 15, 12, 2])
      for (const x of [8, 11, 14]) r(cream, [x + 1, 9, 1, 2], [x, 11, 1, 2], [x + 1, 13, 1, 2])
      r(white, [6, 4, 10], [6, 19, 10])
    },
    pouch(r, p) {
      p(5, 4, 14, 18, ice, mint, teal)
      r(white, [8, 2, 8], [7, 3, 1, 2], [16, 3, 1, 2], [6, 6, 12])
      r(deep, [7, 8, 10, 11], [8, 4, 8], [10, 20, 4])
      r(blue, [8, 9, 8, 8])
      r(ice, [9, 9, 4], [9, 10, 2], [13, 14, 2], [12, 15, 3], [11, 18, 2])
      r(gold, [5, 6, 3, 2], [16, 6, 3, 2])
    },
    bank(r, p) {
      p(4, 3, 12, 18, white, grey, slate)
      r(deep, [5, 5, 10, 4], [8, 2, 3], [13, 2, 2], [15, 18, 5], [20, 8, 1, 10], [19, 7, 2, 2], [18, 5, 4, 2])
      r(ice, [6, 6, 1, 2], [8, 6, 1, 2], [10, 6, 1, 2])
      r(gold, [11, 11, 2], [10, 12, 2], [9, 13, 4], [8, 14, 4], [10, 15, 1, 2], [9, 17])
      r(white, [5, 10, 1, 8], [18, 4, 4], [17, 17, 3], [19, 9, 1, 8])
    },
    coin(r) {
      r(teal, [4, 2, 6, 10], [2, 4, 10, 6], [3, 3, 8, 8])
      r(mint, [4, 2, 5, 8], [2, 4, 9, 5], [3, 3, 7, 7])
      r(ice, [4, 2, 5], [3, 3], [2, 4, 1, 4], [3, 8])
      r(deep, [6, 4, 3, 3], [5, 5, 5])
      r(white, [6, 4, 3], [5, 5], [10, 6])
      r(slate, [5, 11, 4, 11], [8, 14, 3, 2], [8, 19, 2, 2])
      r(grey, [5, 11, 3, 10], [8, 14, 2], [8, 19])
      r(white, [5, 11, 1, 9], [8, 14])
      r(copper, [15, 8, 5, 14], [11, 12, 12, 6], [12, 10, 10, 10], [13, 9, 8, 12])
      r(gold, [14, 8, 6, 12], [12, 10, 10, 8], [11, 12, 12, 4], [13, 9, 8, 10])
      r(cream, [14, 8, 6], [13, 9], [12, 10, 1, 2], [11, 12, 1, 4], [14, 18, 5])
      r(copper, [15, 11, 5], [15, 12, 1, 3], [16, 14, 3], [19, 15, 1, 2], [15, 17, 4])
      r(white, [18, 3, 1, 4], [17, 4, 3], [14, 6])
    },
    slip(r, p) {
      p(4, 4, 15, 17, white, paper, copper)
      p(6, 2, 14, 17, white, cream, paper)
      r(copper, [8, 5, 10], [8, 8, 6], [8, 10, 9], [8, 12, 3], [8, 14, 8])
      r(red, [13, 12, 6], [13, 17, 6], [13, 13, 1, 4], [18, 13, 1, 4], [15, 14, 2, 2])
      r(slate, [7, 2, 3, 2], [8, 3, 1, 4])
      r(white, [7, 3])
    },
    curtain(r, p) {
      p(3, 3, 18, 17, blue, slate, deep)
      for (const x of [4, 9, 14, 19]) {
        r(deep, [x, 6, 1, 12])
        r(grey, [x + 1, 5, 1, 12])
        r(ink, [x, 3, 1, 2])
        r(gold, [x + 1, 3])
      }
      r(mint, [4, 18, 16])
      r(copper, [2, 11, 20, 3])
      r(gold, [3, 11, 18], [13, 10, 4, 5])
      r(rust, [14, 11, 2, 3])
    },
    book(r, p) {
      p(3, 3, 18, 19, paper, copper, rust)
      p(3, 3, 17, 16, mint, teal, deep)
      r(cream, [5, 19, 14], [6, 6, 11], [8, 8, 6], [12, 8, 5])
      r(deep, [5, 4, 1, 13], [8, 13, 9, 3])
      r(gold, [7, 14, 10], [7, 11, 2, 3], [10, 13, 2], [13, 10, 2, 4], [16, 11, 1, 3])
      r(red, [14, 19, 2, 4])
    },
    towel(r, p) {
      p(3, 7, 17, 12, white, blue, deep)
      p(2, 5, 20, 12, cream, ice, teal)
      r(white, [3, 6, 15], [3, 14, 15])
      r(mint, [17, 7, 3, 8], [3, 7, 10])
      for (let y = 6; y < 16; y += 2) r(deep, [15, y])
      r(teal, [5, 9, 2], [10, 9, 2], [6, 10, 4, 4], [4, 10, 2, 2], [10, 10, 2, 2])
      r(gold, [7, 10, 2])
      r(red, [18, 9, 1, 4])
    },
    flask(r, p) {
      p(7, 2, 10, 20, cream, orange, rust)
      p(5, 6, 4, 12, grey, slate, deep)
      p(7, 3, 10, 5, white, grey, slate)
      r(copper, [15, 8, 1, 11])
      r(cream, [9, 8, 1, 10], [10, 9], [12, 12, 3], [13, 11, 1, 3])
      r(red, [8, 9, 8], [8, 16, 8])
      r(deep, [8, 7, 8], [8, 20, 8])
      r(white, [8, 18, 8], [8, 4, 7], [8, 5, 1, 2])
    },
  }
  const cache = new Map<string, string>()
  function icon(key: string) {
    if (!Object.hasOwn(pictures, key)) return Icon(key)
    const cached = cache.get(key)
    if (cached) return cached
    const pixels = Array.from({ length: 24 }, () => Array<string | undefined>(24))
    const put = (color: string, ...rows: Rect[]) => {
      for (const [x, y, w = 1, h = 1] of rows) for (let j = y; j < y + h; j++) pixels[j].fill(color, x, x + w)
    }
    const panel = (x: number, y: number, w: number, h: number, light: string, color: string, shade: string) => {
      put(shade, [x + 1, y, w - 2, h], [x, y + 1, w, h - 2])
      put(color, [x + 1, y + 1, w - 2, h - 2])
      put(light, [x + 1, y, w - 2], [x, y + 1, 1, h - 3])
    }
    pictures[key](put, panel)
    const strokes: Record<string, string> = {}
    for (let y = 0; y < 24; y++)
      for (let x = 0; x < 24; x++) {
        const color =
          pixels[y][x] ||
          ((pixels[y][x - 1] || pixels[y][x + 1] || pixels[y - 1]?.[x] || pixels[y + 1]?.[x]) && ink)
        if (!color) continue
        strokes[color] = (strokes[color] || '') + 'M' + x + ' ' + y + 'h1v1h-1z'
      }
    const result =
      '<svg class="icon" width="24" height="24" viewBox="0 0 24 24" shape-rendering="crispEdges" aria-hidden="true">' +
      Object.entries(strokes)
        .map(([c, d]) => '<path fill="' + c + '" d="' + d + '"/>')
        .join('') +
      '</svg>'
    cache.set(key, result)
    return result
  }
  const team = [
    ['#31587a', '#5b87a3', '#83c3d0', '#e8a051', '#242733', '#57433c'],
    ['#32524b', '#4d8078', '#93bb9e', '#b84f36', '#492f2f', '#77513d'],
    ['#453d4a', '#5f5f6d', '#90989b', '#c49148', '#5b5a61', '#bab2a4'],
    ['#743644', '#aa5152', '#db7a66', '#f1cb85', '#362b37', '#64403b'],
    ['#403757', '#5a658c', '#a1b0bd', '#4ca2aa', '#171f2c', '#404556'],
    ['#754332', '#b46d3e', '#e1994c', '#345c70', '#3b3032', '#714736'],
  ]
  const staffArt: { avatar: string; body: string }[] = []
  function colleague(i: number) {
    if (staffArt[i]) return staffArt[i]
    const [shade, cloth, light, trim, hair, sheen] = team[i]
    const skin = i === 5 ? '#d8976d' : '#f0b989',
      peach = '#ffd9a5',
      ear = '#c67754',
      dark = '#141c2b'
    const r = (fill: string, ...boxes: Rect[]) =>
      '<path fill="' +
      fill +
      '" d="' +
      boxes.map(([x, y, w = 1, h = 1]) => 'M' + x + ' ' + y + 'h' + w + 'v' + h + 'h-' + w + 'Z').join('') +
      '"/>'
    const hat = i === 1 || i === 5
    const glasses = i === 2 || i === 4
    const sprite = (cls: string, inside: string) => '<g class="' + cls + '">' + inside + '</g>'
    const head =
      r(dark, [7, 5, 16, 8], [9, 3, 12, 12], [11, 2, 8, 15], [20, 10, 4, 3], [14, 6, 8, 10]) +
      r(ear, [13, 11, 5, 6], [17, 14, 4, 2]) +
      r(skin, [14, 7, 8, 7], [17, 9, 5, 6], [22, 11, 1, 2]) +
      r(peach, [16, 7, 5], [21, 11, 2], [19, 14, 2]) +
      r(hair, [8, 5, 8, 8], [9, 4, 12, 4], [10, 3, 9, 2], [10, 12, 4, 2], [14, 7, 3, 4], [19, 6, 2, 3]) +
      r(sheen, [9, 5, 2, 3], [11, 4, 6], [10, 10, 2], [15, 8], [16, 5, 4]) +
      r(ear, [13, 10, 3, 3], [20, 13, 2]) +
      r(skin, [13, 10, 2, 2]) +
      r(dark, [19, 10, 1, 2]) +
      (glasses
        ? r('#282b37', [16, 9, 7], [18, 12, 4], [17, 10, 1, 3], [22, 10, 1, 2]) + r(ice, [18, 10], [20, 10])
        : '') +
      (hat
        ? r(dark, [7, 4, 16, 4], [10, 1, 10, 3], [9, 2, 12, 3], [18, 6, 8, 2]) +
          r(trim, [8, 5, 14, 2], [10, 3, 10, 3], [11, 2, 8], [20, 6, 5]) +
          r(cream, [11, 3, 4], [16, 5, 3])
        : '') +
      (i === 3
        ? r(dark, [4, 7, 5, 10], [3, 9, 5, 6], [5, 15, 5, 3]) +
          r(hair, [5, 8, 3, 8], [4, 9, 3, 6], [6, 14, 3, 3]) +
          r(sheen, [5, 9, 1, 3]) +
          r(trim, [6, 7, 3, 2], [14, 12])
        : '') +
      (i === 0 ? r(blue, [8, 6, 5], [9, 8, 4], [10, 10, 3]) + r(ice, [10, 6, 3]) : '')
    const jacket =
      r(dark, [8, 16, 12, 18], [6, 18, 16, 14], [5, 21, 16, 11], [9, 31, 9, 5]) +
      r(shade, [7, 19, 13, 13], [9, 17, 11, 17], [6, 22, 3, 8]) +
      r(cloth, [9, 19, 12, 10], [7, 21, 13, 5], [10, 28, 8, 4]) +
      r(light, [8, 19, 6], [7, 20, 2], [16, 18, 4], [19, 19, 2, 14]) +
      r(ink, [9, 26, 4], [8, 28, 5, 4], [7, 32, 6]) +
      r(trim, [7, 15, 10, 3], [10, 14, 6, 4], [13, 17, 6, 2], [17, 17, 3, 6]) +
      r('#ffca7e', [8, 15, 7], [16, 17, 3], [17, 19]) +
      r(ice, [7, 25, 3], [14, 25, 5], [15, 20, 2, 3]) +
      r('#85899a', [8, 33, 6], [9, 32, 5])
    const leg = (x: number, c: string) =>
      r(dark, [x, 33, 7, 12], [x - 1, 44, 9, 4], [x + 5, 45, 5, 3]) +
      r(c, [x + 1, 34, 5, 11], [x, 35, 2, 6]) +
      r('#435467', [x + 1, 37, 2, 6], [x + 3, 39, 3]) +
      r('#724637', [x, 44, 7, 2], [x + 4, 46, 5]) +
      r('#bb7b4d', [x + 1, 44, 4], [x + 6, 45, 2])
    const papers =
      r(dark, [17, 17, 11, 6], [27, 15, 5, 9]) +
      r('#f5ddb0', [18, 18, 9, 4], [28, 16, 3, 5]) +
      r('#c48451', [19, 19, 5], [29, 17], [28, 18]) +
      (i % 2 === 0
        ? r('#734338', [23, 14, 2, 7]) +
          r('#516f45', [20, 13, 4, 4], [24, 11, 3, 5], [21, 12, 2]) +
          r('#96ae64', [20, 13, 2], [25, 12, 2])
        : '')
    const box =
      r('#352632', [15, 20, 20, 14], [13, 19, 10, 4], [30, 18, 6, 5]) +
      r('#8e5431', [16, 22, 6, 11], [14, 20, 8, 2]) +
      r('#ce8646', [22, 23, 12, 10], [15, 20, 7, 2], [31, 19, 4, 3]) +
      r('#e7aa61', [17, 21, 17, 3], [30, 20, 3]) +
      r('#f7ce80', [18, 21, 16], [24, 24, 3, 4], [22, 27, 1, 6]) +
      r('#8c5132', [28, 30, 5], [29, 31, 3], [21, 22, 1, 10], [18, 29, 2, 2]) +
      r('#ffe5a3', [31, 25, 2, 2], [27, 23, 3])
    const sleeve =
      r(dark, [7, 23, 8, 8], [8, 28, 13, 5], [17, 27, 5, 5]) +
      r(shade, [8, 24, 6, 6], [9, 29, 9, 3]) +
      r(cloth, [9, 23, 4, 6], [10, 28, 6, 3]) +
      r(light, [8, 23, 2, 4], [10, 28, 5], [11, 29, 5]) +
      r(ice, [8, 26, 5]) +
      r(ear, [18, 29, 3, 3], [20, 28, 2, 3]) +
      r(skin, [18, 28, 3, 3], [20, 28, 2, 2]) +
      r(peach, [19, 28, 2])
    const behind = sprite('dsk-distant-leg', leg(14, '#283343'))
    const front = sprite('dsk-near-leg', leg(7, '#34445c'))
    const torso = sprite(
      'dsk-torso',
      jacket + sprite('dsk-glance', head) + sprite('dsk-haul', sprite('dsk-tissue', papers) + box + sleeve)
    )
    const avatar =
      '<svg width="26" height="26" viewBox="2 0 24 24" shape-rendering="crispEdges" aria-hidden="true">' +
      jacket +
      head +
      '</svg>'
    return (staffArt[i] = { avatar, body: behind + front + torso })
  }
  function packing(s: State) {
    const list = W.coworkers?.(s) || []
    const gone = new Map(list.filter((p) => p.taken).map((p) => [p.key, p]))
    const next = list.filter((p) => !p.taken && p.left > 0).sort((a, b) => a.left - b.left)[0]
    const left = officeLeft(s)
    const remaining = (key: string) => !s.items[key] && !gone.has(key)
    const fits = (key: string) => offices[key][2] <= left
    const finish = Object.keys(offices).some((k) => remaining(k) && fits(k))
      ? ''
      : '来不及再搬了。封箱，交钥匙吧。'
    return { gone, next, list, left, remaining, fits, finish }
  }
  function colleagues(list: Peer[], next?: Peer) {
    const spots: [number, number, number, number][] = [
      [330, 339, 2.88, -1],
      [437, 274, 2.1, 1],
      [378, 222, 1.7, -1],
      [551, 247, 1.82, 1],
      [871, 238, 1.94, -1],
      [480, 322, 2.6, 1],
    ]
    const waiting = list.filter((p) => !p.taken)
    const leaving = list.filter((p) => p.taken && p.left >= -10).sort((a, b) => b.left - a.left)
    const right = next?.group === 'box'
    const order = right ? [5, 0, 1, 2, 3, 4] : [0, 5, 1, 3, 2, 4]
    const people: [Peer, number, number, number, number][] = waiting
      .sort((a, b) => a.left - b.left)
      .map((p, j) => [p, ...spots[order[j]]])
    for (const [j, p] of leaving.slice(0, 2).entries())
      people.push([p, 348 + j * 114, 299 + j * 23, 2.28 + j * 0.25, -1])
    const cast = people
      .sort((a, b) => a[2] - b[2])
      .map(([p, x, y, size, facing]) => {
        const walk = p === next || p.taken
        const cls = p.taken ? 'dsk-depart' : p === next ? 'dsk-approach' : 'dsk-packing'
        const offset = -Number((p.id * 1.17).toFixed(2))
        const depth = size === 1.7 ? ' clip-path="url(#dsk-backrow)"' : ''
        const pose =
          '<g' +
          depth +
          '><g transform="translate(' +
          x +
          ' ' +
          y +
          ') scale(' +
          size * facing +
          ' ' +
          size +
          ')"><g class="' +
          cls +
          (walk ? ' dsk-stepping' : '') +
          '" style="--lag:' +
          offset +
          's">' +
          '<g transform="translate(-16 -48)"><ellipse cx="16" cy="47" rx="15" ry="2" fill="#141b2a77"/>' +
          colleague(p.id).body +
          '</g></g></g></g>'
        return pose
      })
      .join('')
    const mask =
      'M0 0H992V198H917V222H843V222H824L822 175L625 169L619 254L592 240L548 239L511 263L497 298L504 347H370V331H344V278H277L263 215H0Z'
    return (
      '<svg class="dsk-staff" viewBox="0 0 992 558" preserveAspectRatio="none" shape-rendering="crispEdges" aria-hidden="true">' +
      '<defs><clipPath id="dsk-sightline"><path d="' +
      mask +
      '"/></clipPath><clipPath id="dsk-backrow"><path d="M300 0H460V198H370V180H300Z"/></clipPath></defs><g clip-path="url(#dsk-sightline)">' +
      cast +
      '</g></svg>'
    )
  }
  function vacated(s: State, gone: Map<string, Peer>) {
    const empty = (k: string) => s.items[k] || gone.has(k)
    const shelf = (y: number, h: number) =>
      '<g transform="translate(84 ' +
      y +
      ')"><path fill="#0a1722" d="M0 0H95V' +
      h +
      'H0Z"/>' +
      '<path fill="#172730" d="M5 2H93V' +
      (h - 6) +
      'H5Z"/><path fill="#1e3036" d="M6 5H82V' +
      (h - 9) +
      'H6Z"/>' +
      '<path fill="#344245" d="M5 ' +
      (h - 5) +
      'L77 ' +
      (h - 11) +
      'L93 ' +
      (h - 7) +
      'V' +
      (h - 4) +
      'H5Z"/>' +
      '<path fill="#806044" d="M12 9h3v1h-3zM13 16h1v2h-1zM77 21h3v1h-3zM63 ' +
      (h - 10) +
      'h3v2h-3z"/>' +
      '<path fill="#ab8957" d="M47 ' +
      (h - 8) +
      'h14v2H47Z"/><path fill="#53717a" d="M0 ' +
      (h - 3) +
      'H96v3H0Z"/></g>'
    const hanger =
      '<clipPath id="dsk-recess"><path d="M252 127H261L273 180L276 232L294 336L250 338Z"/></clipPath>' +
      '<image href="art/office.png" width="992" height="558" x="-56" clip-path="url(#dsk-recess)"/>' +
      '<path fill="#0e1822" d="M181 82L252 74V337H229V298L198 294L181 286Z"/>' +
      '<path fill="#25343c" d="M185 87L245 81V332H234V304L213 297H186Z"/>' +
      '<path fill="#263a40" d="M184 86L241 82V297H184Z"/>' +
      '<path fill="#182c35" d="M184 143H244V144H184ZM184 145H242V147H184ZM184 234H242V235H184ZM184 236H242V238H184Z"/>' +
      '<path fill="#48554f" d="M188 88L244 82V84L188 90ZM244 85H246V332H244Z"/>' +
      '<path fill="#151e2a" d="M206 93h11v9h-11zM209 100h5v10h-5z"/>' +
      '<path fill="#b0946f" d="M208 94h7v2h-7zM211 99h2v8h-2zM210 108h4v2h-4z"/>' +
      '<path d="M209 108C204 102 219 101 215 109L211 113V118L187 134H239L211 118" fill="none" stroke="#c99b67" stroke-width="2"/>' +
      '<path fill="#a88756" d="M190 196h3v2h-3zM236 251h5v3h-5zM238 254h3v7h-3zM203 155h2v2h-2zM192 227h1v3h-1zM189 97h4v2h-4z"/>'
    return (
      '<svg class="dsk-vacated" viewBox="0 0 992 558" preserveAspectRatio="none" shape-rendering="crispEdges" aria-hidden="true">' +
      (empty('bag') ? shelf(79, 83) : '') +
      (empty('tool') ? shelf(223, 74) : '') +
      (empty('jacket') ? hanger : '') +
      '</svg>'
    )
  }
  const colleagueBadge = (p: Peer) => '<i class="dsk-peer">' + colleague(p.id).avatar + '</i>'

  const entries = (group: string) => Object.entries(offices).filter(([, v]) => v[3] === group)
  const claimed = (s: State) => Object.keys(s.items).filter((k) => Object.hasOwn(offices, k) && s.items[k])
  const pad = (n: number) => String(n).padStart(2, '0')
  const bars = '<i class="dsk-ticks" aria-hidden="true"><i></i></i>'
  const specks = Array.from(
    { length: 24 },
    (_, n) =>
      '<i style="left:' + ((n * 13) % 96) + '%;top:' + ((n * 19) % 93) + '%;--j:' + ((n * 17) % 13) + '"></i>'
  ).join('')
  const sparkle =
    '<svg aria-hidden="true" viewBox="0 0 12 12" class="dsk-spark"><path d="M5 0h2v4h1v1h4v2H8v1H7v4H5V8H4V7H0V5h4V4h1z" fill="currentColor"/></svg>'
  const carton =
    '<svg viewBox="0 0 44 32" aria-hidden="true" shape-rendering="crispEdges" class="dsk-carton">' +
    '<path fill="#2a2124" d="M0 1h15l4 5h9l5-5h11v8h-4v21H9v-6H6V10H0z"/>' +
    '<path fill="#8c5131" d="M2 3h11l7 5h10l4-5h8v5h-4v20H10v-5H8V8H2z"/>' +
    '<path fill="#602f20" d="M9 8h26v5H9z"/>' +
    '<path fill="#c67d43" d="M12 14h25v14H12z"/>' +
    '<path fill="#fcb861" d="M9 11h25l6 4H16zM2 3h11l5 4H6zM30 7l4-4h7l-3 4z"/>' +
    '<path fill="#f6dc9b" d="M9 11h26v1H9zm11 4h6v6h-1v-1h-3v1h-2zM3 3h10v1H3zM12 16h1v11h-1z"/>' +
    '<path fill="#69422e" d="M29 23h5v1h-5zm0 2h5v1h-5z"/></svg>'
  function view(s: State, ui: Ui, portrait: () => string) {
    const packed = claimed(s)
    const { list, gone, next, left, remaining, fits, finish } = packing(s)
    const urgent = left <= 12
    const max = officeClosing - officeStart
    const style =
      '--remain:' +
      (left / max) * 100 +
      '%;--sun:' +
      (max - left) / max +
      ';--hue:' +
      (urgent ? '#ff9675' : '#ffcc72')
    const badge =
      '<div class="dsk-clock" role="timer"><small>离职交接<span> · </span>剩余</small><b>' +
      pad(left) +
      '<em> 分钟</em></b>' +
      bars +
      '<span>' +
      hm(officeClosing) +
      ' 封门</span></div>'
    const packedItems = packed
      .slice(-3)
      .map((k, i) => '<i style="--n:' + i + '">' + icon(k) + '</i>')
      .join('')
    const parcel = '<div class="dsk-luggage" aria-hidden="true">' + packedItems + '</div>'
    const sign = (key: string, index: number) => {
      const [label, x, y] = groups[key]
      const slots = entries(key)
      const open = slots.filter(([k]) => remaining(k))
      const ready = open.filter(([k]) => fits(k))
      const empty = !open.length,
        late = !empty && !ready.length
      const reach = next?.group === key
      const taken = slots.filter(([k]) => gone.has(k)).length
      const marks = slots
        .map(
          ([k, v]) =>
            '<i class="' +
            (s.items[k] ? 'packed' : gone.has(k) ? 'missing' : v[2] > left ? 'late' : '') +
            '"></i>'
        )
        .join('')
      const suffix =
        (empty ? '取空了' : late ? '时间不够' : ready.length + ' 件能带走') +
        (taken ? '，同事已取走 ' + taken + ' 件' : '') +
        (reach ? '，' + next.name + '在翻找' : '')
      const count = empty && taken ? '—' : empty ? Icon('check') : late ? Icon('clock') : index + 1
      const labelText =
        '<b>' +
        count +
        '</b><span>' +
        label +
        '<em>' +
        marks +
        '</em></span>' +
        (reach ? colleagueBadge(next) : '')
      const cls = 'dsk-pin p-' + key + (late ? ' too-short' : '') + (empty ? ' all-done' : '')
      const attrs =
        'style="--px:' +
        x +
        '%;--py:' +
        y +
        '%;--n:' +
        index +
        '" data-locker="' +
        key +
        '" aria-label="' +
        label +
        '，' +
        suffix +
        '"'
      return ui.act(
        'nav:drawer:' + key,
        labelText + '<i class="dsk-pin-tip">' + (late || empty ? '' : sparkle) + '</i>',
        cls,
        attrs
      )
    }
    const air =
      '<div aria-hidden="true" class="dsk-air"><i class="dsk-rays"></i><div class="dsk-flurry">' +
      specks +
      '</div><div class="dsk-dust">' +
      specks +
      '</div><i class="dsk-beacon"></i></div>'
    const wall =
      '<div class="dsk-wall">' +
      vacated(s, gone) +
      colleagues(list, next) +
      air +
      badge +
      sign('locker', 0) +
      sign('tools', 1) +
      '</div>'
    const bench =
      '<div class="dsk-bench">' + parcel + sign('desk', 2) + sign('drawer', 3) + sign('box', 4) + '</div>'
    const last = packed.at(-1)
    const thought =
      finish ||
      (urgent
        ? '总务开始收钥匙了。再拿一件，还是封箱？'
        : last
          ? impressions[last]
          : '趁着收拾东西，赶快抓点有用的走。')
    return (
      '<section class="officearea dsk-floor' +
      (urgent ? ' dsk-urgent' : '') +
      '" aria-label="离职交接，检查五处物品" style="' +
      style +
      '">' +
      wall +
      bench +
      '</section><div class="officefoot"><div class="speech">' +
      portrait() +
      '<span><small>享平　／　' +
      packed.length +
      ' 件已装箱</small>' +
      thought +
      '</span></div><div class="leave">' +
      ui.act('nav:items', '离职箱 ' + Icon('box'), 'glass') +
      ui.act('leave', '封箱离开 ' + Icon('arrow'), 'gold') +
      '</div></div>'
    )
  }
  function drawer(s: State, ui: Ui, group: string) {
    if (!Object.hasOwn(groups, group)) group = 'locker'
    const [label, , , empty, line] = groups[group]
    const slots = entries(group)
    const peers = packing(s)
    const { left, finish } = peers
    const next = peers.next?.group === group ? peers.next : null
    const remaining = slots.filter(([key]) => peers.remaining(key))
    const useful = remaining.some(([key]) => peers.fits(key))
    const packed = claimed(s)
    const reach = next
      ? next.name +
        (next.left <= 5 ? '的手已经搭上了' : next.left <= 12 ? '正伸手去够' : '在翻找') +
        offices[next.key][0] +
        '。'
      : ''
    const last = packed.at(-1)
    const span = last ? offices[last][2] : 0
    const recent = peers.list.filter((p) => p.taken && p.left > -span)
    const peer = last && offices[last][3] === group && recent.at(-1)
    const missed = peer ? '一转身，' + peer.name + '已经拿走了' + offices[peer.key][0] + '。' : ''
    const message =
      finish || (!remaining.length ? empty : !useful ? '这几件都来不及了。看看别处。' : reach || missed || line)
    const passes = recent
      .map((p, i) => {
        const text = p.name + '从' + groups[p.group][0] + '拿走了' + offices[p.key][0]
        return (
          '<span style="--step:' +
          i +
          '" role="img" aria-label="' +
          text +
          '" title="' +
          text +
          '">' +
          colleague(p.id).avatar +
          icon(p.key) +
          '</span>'
        )
      })
      .join('')
    const items = slots
      .map(([key, [name, detail, minutes]], i) => {
        const owner = peers.gone.get(key)
        const gone = owner || s.items[key]
        const late = minutes > left
        const nearby = key === next?.key
        const time = owner
          ? owner.name + '拿走了'
          : gone
            ? '已装箱'
            : late
              ? '差 ' + (minutes - left) + ' 分钟'
              : minutes === left
                ? '取走后封门'
                : '取后余 ' + (left - minutes) + ' 分钟'
        const short = minutes === left ? '封门' : '余 ' + (left - minutes) + ' 分'
        const status = owner
          ? colleague(owner.id).avatar + time
          : gone
            ? Icon('check') + ' 已装箱'
            : late
              ? Icon('clock') + ' ' + time
              : '装箱<i class="dsk-tail">' + short + '</i>' + Icon('arrow')
        const trail = owner
          ? '<span class="dsk-remnant" aria-hidden="true"></span>'
          : nearby
            ? colleagueBadge(next)
            : ''
        const slot =
          '<span class="dsk-well">' +
          trail +
          '<span class="dsk-object">' +
          icon(key) +
          '</span><b>' +
          minutes +
          '<small> 分</small></b></span>'
        const description = s.items[key] ? '“' + impressions[key] + '”' : detail
        const copy = '<strong>' + name + '</strong><span class="dsk-detail">' + description + '</span>'
        const call =
          '<span class="dsk-call"><small>' + (gone || late ? '' : time) + '</small><b>' + status + '</b></span>'
        const attr =
          'data-object="' +
          key +
          '" style="--n:' +
          i +
          '" ' +
          (gone || late ? 'disabled ' : '') +
          'aria-label="' +
          name +
          '，' +
          description +
          ' 搬运 ' +
          minutes +
          ' 分钟。' +
          time +
          '。"'
        return ui.act(
          'take:' + key,
          slot + copy + call,
          'dsk-choice' +
            (gone ? ' dsk-empty' : late ? ' dsk-late' : '') +
            (owner ? ' dsk-claimed' : nearby ? ' dsk-nearby' : ''),
          attr
        )
      })
      .join('')
    const trail = packed.map((k) => '<i title="' + offices[k][0] + '">' + icon(k) + '</i>').join('')
    const cargo =
      '<div class="dsk-loaded"><span class="dsk-destination">' +
      carton +
      '</span><div><small>离职箱</small><b>' +
      packed.length +
      ' 件</b></div><div class="dsk-queue">' +
      (trail || '<span>先看看。装箱才花时间。</span>') +
      '</div></div>'
    const time =
      '<div class="dsk-strip" aria-live="polite"><span><b>' +
      clock(s.t) +
      '</b>' +
      bars +
      '<small>' +
      hm(officeClosing) +
      '</small></span><strong>余 ' +
      left +
      ' 分钟</strong></div>'
    const echo = passes
      ? '<template class="dsk-passes"><span class="dsk-echo" role="status">' + passes + '</span></template>'
      : ''
    const info = '<div class="dsk-quote" role="status"><i></i>' + message + '</div>' + echo
    const result =
      '<section class="dsk-case dsk-' +
      group +
      (left <= 12 ? ' dsk-urgent' : '') +
      '" style="--remain:' +
      (left / (officeClosing - officeStart)) * 100 +
      '%">' +
      time +
      info +
      '<div class="dsk-grid">' +
      items +
      '</div>' +
      cargo +
      '</section>'
    return [(['locker', 'tools'].includes(group) ? '共用' : '') + label, result]
  }
  function seal(s: State) {
    const keys = claimed(s)
    const list = keys.map((k) => '<li>' + icon(k) + '<span>' + offices[k][0] + '</span></li>').join('')
    const empty = '<p class="dsk-none">箱子还是空的。真要空着手走？</p>'
    const key = keys.includes('coin') ? '<p class="dsk-refund">退柜钥匙交给总务，退押金 ¥5。</p>' : ''
    return (
      '<section class="dsk-seal"><p class="dsk-count">' +
      carton +
      '<b>已装 ' +
      keys.length +
      ' 件</b><time>' +
      clock(s.t) +
      ' · 余 ' +
      officeLeft(s) +
      ' 分钟</time></p>' +
      (list ? '<ul aria-label="即将带走">' + list + '</ul>' : empty) +
      key +
      '<p class="dsk-final"><span>十点交回工位钥匙，</span><span>没装箱的东西就取不回了。</span></p></section>'
    )
  }
  function depart(still: boolean) {
    if (
      typeof document === 'undefined' ||
      still ||
      document.body.classList.contains('still') ||
      matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return
    document.querySelector('.ct-away')?.remove()
    const slip = document.createElement('div')
    slip.setAttribute('aria-hidden', 'true')
    slip.className = 'ct-away'
    slip.innerHTML = '<i></i><i></i><b></b>'
    document.body.append(slip)
    const turn = slip.animate(
      [
        { opacity: 0.8, transform: 'translate(0,0) rotate(0)' },
        { opacity: 0.68, transform: 'translate(0,3vh) rotate(2deg)', offset: 0.2 },
        { opacity: 0, transform: 'translate(4vw,30vh) rotate(-9deg)' },
      ],
      { duration: 290, easing: 'cubic-bezier(.33,.12,.32,.93)', fill: 'forwards' }
    )
    turn.onfinish = turn.oncancel = () => slip.remove()
  }
  function nextChoice(source: HTMLButtonElement) {
    const choices = [
      ...(source.closest('.dsk-grid') ?? source).querySelectorAll<HTMLButtonElement>('.dsk-choice'),
    ]
    const index = choices.indexOf(source)
    const next = choices
      .slice(index + 1)
      .concat(choices.slice(0, index).reverse())
      .filter((button) => !button.disabled)
    const top = element(document, '.dsk-strip').getBoundingClientRect().bottom
    const bottom = element(document, '.dsk-loaded').getBoundingClientRect().top
    const nearby = next.find((button) => {
      const b = button.getBoundingClientRect()
      return b.top >= top - 2 && b.bottom <= bottom + 2
    })
    return nearby || document.querySelector<HTMLElement>('.sheet header [data-go="close"]')
  }
  function taken(key: string, still: boolean) {
    if (typeof document === 'undefined') return
    document.querySelectorAll('.dsk-flight').forEach((n) => n.remove())
    const source = document.querySelector<HTMLButtonElement>('.dsk-choice[data-object="' + key + '"]')
    const target = document.querySelector('.dsk-destination')
    const passes = source?.closest('.dsk-case')?.querySelector<HTMLTemplateElement>('.dsk-passes')
    if (passes) source?.closest('.sheet')?.querySelector('header h2')?.append(passes.content)
    const other = source && nextChoice(source)
    if (source && other && !document.activeElement?.matches('.dsk-choice:not(:disabled)'))
      other.focus({ preventScroll: true })
    if (
      !source ||
      !target ||
      still ||
      document.body.classList.contains('still') ||
      matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return
    const start = element(source, '.dsk-object').getBoundingClientRect()
    const point = target.getBoundingClientRect()
    const token = document.createElement('div')
    token.className = 'dsk-flight'
    token.innerHTML = icon(key)
    const box = element(document, '.dsk-case').getBoundingClientRect()
    const tray = element(document, '.sheet .scroll').getBoundingClientRect()
    const endX = point.left + point.width / 2
    const endY = Math.min(tray.bottom - 22, point.top + point.height / 2)
    const startX = start.left + start.width / 2
    const startY = Math.max(tray.top + 18, start.top + start.height / 2)
    const midX = Math.max(box.left + 24, (endX + startX) / 2 - 30)
    const pos = (x: number, y: number, z: number, angle: number) =>
      'translate(' + x + 'px,' + y + 'px) rotate(' + angle + 'deg) scale(' + z + ')'
    document.body.append(token)
    const flight = token.animate(
      [
        { transform: pos(startX, startY, 0.94, -6) },
        { transform: pos(startX, startY - 22, 1.23, 6), offset: 0.21 },
        { transform: pos(midX, (startY + endY) * 0.5 - 42, 0.97, -12), offset: 0.59 },
        { transform: pos(endX, endY - 10, 0.68, 7), opacity: 1, offset: 0.89 },
        { transform: pos(endX, endY + 3, 0.24, 0), opacity: 0 },
      ],
      { duration: 530, easing: 'cubic-bezier(.2,.55,.45,1)', fill: 'forwards' }
    )
    flight.onfinish = flight.oncancel = () => token.remove()
    target.animate(
      [
        { transform: 'scale(1)' },
        { transform: 'scale(1.22,.83) translateY(5px)' },
        { transform: 'scale(.93,1.16)' },
        { transform: 'scale(1)' },
      ],
      { duration: 310, delay: 337 }
    )
    element(source, '.dsk-call b').animate(
      [
        { opacity: 0, transform: 'scale(1.9) rotate(-13deg)' },
        { opacity: 1, transform: 'scale(1)' },
      ],
      { duration: 220, easing: 'ease-out' }
    )
    document
      .querySelector('.dsk-queue > i:last-child')
      ?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 145, delay: 410, fill: 'backwards' })
  }
  if (typeof document !== 'undefined')
    document.addEventListener('keydown', (e) => {
      if (!(e.target instanceof Element)) return
      if (e.repeat && e.key === 'Enter' && e.target.matches?.('.dsk-choice')) e.preventDefault()
      if (
        e.defaultPrevented ||
        e.repeat ||
        e.altKey ||
        e.metaKey ||
        e.ctrlKey ||
        e.target.matches?.('input,textarea,[contenteditable="true"]')
      )
        return
      const board = document.querySelector('#scene.office:not([inert]) .dsk-floor')
      const card = document.querySelector('.sheet:not([inert]) .dsk-case')
      if ((!board && !card) || document.querySelector('.confirm')) return
      const layout = card || board
      if (!layout) return
      const keys = [...layout.querySelectorAll<HTMLButtonElement>(card ? '.dsk-choice' : '.dsk-pin')]
      if (board && /^[1-5]$/.test(e.key)) {
        e.preventDefault()
        const pick = keys[Number(e.key) - 1]
        pick.focus({ preventScroll: true })
        pick.click()
        return
      }
      const step = { ArrowUp: -1, ArrowDown: 1, ArrowRight: 1, ArrowLeft: -1 }[e.key]
      if (!step) return
      const origin =
        document.activeElement instanceof HTMLButtonElement ? keys.indexOf(document.activeElement) : -1
      const stride = card && e.key.match(/Up|Down/) && keys[0].offsetTop !== keys[2].offsetTop ? 2 : 1
      const offset = origin < 0 ? 0 : (origin + step * stride + keys.length) % keys.length
      for (let n = 0; n < keys.length; n++) {
        const select = keys[(offset + n * step + keys.length) % keys.length]
        if (!select.disabled) {
          e.preventDefault()
          select.focus({ preventScroll: true })
          if (card) {
            const hit = select.getBoundingClientRect()
            const low = element(card, '.dsk-loaded').getBoundingClientRect().top
            const high = element(card, '.dsk-strip').getBoundingClientRect().bottom
            if (hit.top < high || hit.bottom > low)
              select.scrollIntoView({ block: 'center', behavior: 'instant' })
          }
          return
        }
      }
    })
  return Object.freeze({ view, drawer, taken, icon, seal, depart })
}
