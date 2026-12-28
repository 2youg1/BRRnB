'use strict'

require('../game/library.js')
const assert = require('node:assert/strict')
const { catalog } = Sources
const { articles } = Library
const index = new Set(articles.map((a) => a.id))
const unique = new Set(catalog.map((x) => x.url))
assert.equal(catalog.length, unique.size)
assert.equal(articles.length, index.size)
assert.ok(catalog.every((r) => r.ids.every((id) => index.has(id)) && r.url.startsWith('https://')))
const sections = [...new Set(articles.map((a) => a.section))]
const paragraphs = sections.map((section) => {
  const rows = articles.filter((x) => x.section === section)
  const heading = '## ' + section + ' · ' + rows.length + ' 篇'
  return [
    heading,
    ...rows.map((x) => {
      const sources = Sources.related(x.id)
      const refs = sources.map((r) => '[' + r.title + '](' + r.url + ')')
      return (
        '**' + x.id.toUpperCase() + '　' + x.title + '**　' + (refs.join(' · ') || '馆内随笔，未单独附研究索引')
      )
    }),
  ].join('\n\n')
})
const words = articles.reduce((n, a) => n + Array.from(a.text).length, 0)
const linked = articles.filter((a) => Sources.related(a.id).length).length
const intro = [
  '# 西山馆 · 研究索引',
  '共 ' +
    articles.length +
    ' 篇，正文含标点 ' +
    words.toLocaleString('en-US') +
    ' 字。' +
    linked +
    ' 篇有参考链接，共 ' +
    unique.size +
    ' 个不同网址。每条题名都是馆员写的中文导读，原作者和篇名请见链接。引用包含论文、综述、标准和机构材料，部分全文需要机构访问。游戏离线可以读导言与摘记。',
  '多篇馆藏会引向同一研究。每个网址只计一次，未逐篇复核全文。各地区的物价、绝对风险、病程速度、人体量表和电池响应均按游戏节奏设定。方向性依据无法给出享平个人的医学结论。没有实现每个常数十篇独立研究的覆盖。',
  '运行 `node tools/research.js` 从游戏数据重建本页。新增条目须有可回查的地址，引用的条目编号必须存在。',
]
console.log([...intro, ...paragraphs].join('\n\n'))
