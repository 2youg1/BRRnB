'use strict'
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
for (const name of ['cargo', 'power', 'ledger', 'incidents', 'world', 'library', 'people', 'nightmail'])
  require('../game/' + name + '.js')
const { W, Shangnanze, Faces, Library, Provisions, Nightmail, Stories, Echoes, Blocks, Trades } = globalThis

const places = [
  /青岛|厦门|北京|天津|大连|烟台|威海|哈尔滨|长春|沈阳|石家庄|秦皇岛|唐山|济南|潍坊|连云港|上海|南京|宁波|杭州|苏州|合肥|福州|广州|深圳|珠海|武汉|成都|重庆|西安|昆明|郑州|长沙|台北|高雄/,
  /山东|河北|河南|山西|陕西|吉林|辽宁|黑龙江|内蒙古|新疆|青海|广东|广西|湖南|湖北|江西|浙江|江苏|安徽|福建|四川|贵州|云南|海南|台湾|香港|澳门|辽东|渤海|黄海|日本海|松花江|鸭绿江|黄河|长江/,
  /中国|中华人民|我国|国内货代|东北圆粒米|东北冷面|北京时间|东八区|日本|韩国|朝鲜|美国|英国|法国|德国|俄罗斯|北海道|札幌|东京|大阪|首尔|釜山|纽约|伦敦|巴黎|莫斯科|亚洲|欧洲|非洲|北美洲|南美洲|东南亚|东北亚/,
  /\b(?:Qingdao|Xiamen|Beijing|Shanghai|Tianjin|Shandong|Dalian|China|Japan|Korea|Tokyo|Seoul|London|Paris|Moscow|New York)\b/i,
]

function locate(text) {
  const copy = text
    .normalize('NFKC')
    .replace(/商厦门口|船台北门|昨日本人|上海青(?!浦)|刚才输入的是中国文字对吧/gu, '')
  for (const pattern of places) {
    const match = pattern.exec(copy)
    if (match) return copy.slice(Math.max(0, match.index - 8), match.index + match[0].length + 8)
  }
  return ''
}
for (const label of [
  '商厦门口',
  '船台北门',
  '昨日本人',
  '上海青',
  '豆乳瑞士卷',
  '东北风',
  '冰美式',
  '刚才输入的是中国文字对吧？',
])
  assert.equal(locate(label), '')
for (const label of ['青岛市', '厦门港', '上海青浦', '中国北方', '日本来信', '台北车站', 'Qingdao'])
  assert.ok(locate(label), label)
const failures = []
function inspect(origin, content) {
  const issue = locate(content)
  if (issue) failures.push(origin + ' — ' + issue)
}
for (const group of ['game', 'src']) {
  const root = path.resolve(__dirname, '..', group)
  for (const name of fs.readdirSync(root)) {
    if (!/\.(?:js|ts|tsx|css|html)$/.test(name) || name.startsWith('evidence-') || name === 'foley.js') continue
    const lines = fs.readFileSync(path.join(root, name), 'utf8').split('\n')
    for (const [i, line] of lines.entries()) inspect(group + '/' + name + ' ' + (i + 1), line)
  }
}
assert.equal(Shangnanze.streets.length, W.zones.length)
assert.ok(Faces.all.length && Library.articles.length && Provisions.all.length && Nightmail.total)
const collections = {
  districts: W.zones,
  streets: Shangnanze.streets,
  shops: Shangnanze.stalls,
  roads: Shangnanze.network(W.zones, false),
  phone: W.apps,
  buildings: Blocks.hubs,
  jobs: Trades.all,
  people: Faces.all,
  letters: Echoes,
  events: Stories,
  reading: Library.articles,
  goods: Provisions.all,
}
for (const [name, data] of Object.entries(collections)) {
  assert.ok(Object.keys(data).length, name)
  for (const [id, entry] of Object.entries(data)) inspect(name + ' ' + id, JSON.stringify(entry))
}
for (let n = 0; n < Nightmail.total; n++) {
  for (const film of [false, true]) {
    const edition = Nightmail.edition(n, film)
    assert.ok(edition.text)
    inspect((film ? 'film ' : 'mail ') + n, JSON.stringify(edition))
  }
}
assert.deepEqual(failures, [])
console.log(
  'geography',
  W.zones.length,
  'districts',
  Faces.all.length,
  'people',
  Library.articles.length,
  'readings',
  Provisions.all.length,
  'goods',
  2 * Nightmail.total,
  'broadcasts'
)
