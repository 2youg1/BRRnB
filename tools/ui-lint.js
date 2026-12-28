'use strict'

const ts = require('typescript')

const meter = /(?:\d+|\uFFFC|满分|当前)\s*\/\s*100(?=$|[。，、；|·<）)】"'])/
const delta = /(?<!\d)[+＋−－-]\s*(?:\d+(?:\.\d+)?|\uFFFC)\s*(?:点|分)(?!钟|钱|贝|米)/
const concat = (node) => ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken

function text(node) {
  if (ts.isStringLiteralLike(node) || ts.isJsxText(node)) return node.text
  if (ts.isTemplateExpression(node))
    return node.head.text + node.templateSpans.map((p) => '\uFFFC' + p.literal.text).join('')
  if (concat(node)) return text(node.left) + text(node.right)
  return '\uFFFC'
}

function inspect(file, source) {
  const tree = ts.createSourceFile(
    file,
    source,
    ts.ScriptTarget.Latest,
    true,
    file.endsWith('.html') ? ts.ScriptKind.TSX : undefined
  )
  const lines = new Set()
  function check(node, label) {
    const value = label.trim()
    if (meter.test(value) || delta.test(value))
      lines.add(tree.getLineAndCharacterOfPosition(node.getStart()).line + 1)
  }
  function visit(node) {
    if (ts.isJsxElement(node) || ts.isJsxFragment(node)) check(node, node.children.map(text).join(''))
    if (!concat(node.parent) && (concat(node) || ts.isStringLiteralLike(node) || ts.isTemplateExpression(node)))
      check(node, text(node))
    ts.forEachChild(node, visit)
  }
  ts.forEachChild(tree, visit)
  return Array.from(lines)
}

if (require.main === module) {
  for (const dir of ['src', 'game']) {
    for (const file of ts.sys.readDirectory(dir, ['.ts', '.tsx', '.js', '.jsx', '.html'])) {
      for (const line of inspect(file, ts.sys.readFile(file))) {
        console.error(
          file + ':' + line + ' 界面文案含无单位的百分制读数或点数增减，请改用角色感受或有依据的计量单位。'
        )
        process.exitCode = 1
      }
    }
  }
}
module.exports = { inspect }
