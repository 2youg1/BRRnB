import ts from 'typescript'

const meter = /(?:\d+|\uFFFC|满分|当前)\s*\/\s*100(?=$|[。，、；|·<）)】"'])/
const delta = /(?<!\d)[+＋−－-]\s*(?:\d+(?:\.\d+)?|\uFFFC)\s*(?:点|分)(?!钟|钱|贝|米)/
function concat(node: ts.Node) {
  return ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken ? node : undefined
}

function text(node: ts.Node): string {
  if (ts.isStringLiteralLike(node) || ts.isJsxText(node)) return node.text
  if (ts.isTemplateExpression(node))
    return node.head.text + node.templateSpans.map((p) => '\uFFFC' + p.literal.text).join('')
  const sum = concat(node)
  if (sum) return text(sum.left) + text(sum.right)
  return '\uFFFC'
}

function score(label: string) {
  const value = label.trim()
  return meter.test(value) || delta.test(value)
}

function cssLabels(source: string) {
  const lines = new Set<number>()
  const tokens =
    /\/\*[\s\S]*?\*\/|"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|(?<![\w-])content\s*:|(?:attr|counters?|var)\([^)]*\)|[{};]/gi
  let start = -1
  let label = ''
  for (const match of source.matchAll(tokens)) {
    const token = match[0]
    if (token.startsWith('/*')) continue
    if (token.endsWith(':')) {
      start = match.index
      label = ''
    } else if (start >= 0) {
      if (token === ';' || token === '}' || token === '{') {
        if (score(label)) lines.add(source.slice(0, start).split('\n').length)
        start = -1
      } else label += token.endsWith(')') ? '\uFFFC' : token.slice(1, -1)
    }
  }
  return [...lines]
}

export function inspect(file: string, source: string) {
  if (file.endsWith('.css')) return cssLabels(source)
  const tree = ts.createSourceFile(
    file,
    source,
    ts.ScriptTarget.Latest,
    true,
    file.endsWith('.html') ? ts.ScriptKind.TSX : undefined
  )
  const lines = new Set<number>()
  function check(node: ts.Node, label: string) {
    if (score(label)) lines.add(tree.getLineAndCharacterOfPosition(node.getStart()).line + 1)
  }
  function visit(node: ts.Node) {
    if (ts.isJsxElement(node) || ts.isJsxFragment(node)) check(node, node.children.map(text).join(''))
    if (!concat(node.parent) && (concat(node) || ts.isStringLiteralLike(node) || ts.isTemplateExpression(node)))
      check(node, text(node))
    ts.forEachChild(node, visit)
  }
  ts.forEachChild(tree, visit)
  return Array.from(lines)
}

if (import.meta.main) {
  const files = [
    ...ts.sys.readDirectory('src', ['.ts', '.tsx']),
    ...ts.sys.readDirectory('game', ['.html', '.css']),
  ]
  for (const file of files) {
    const source = ts.sys.readFile(file)
    if (source === undefined) throw Error('无法读取 ' + file)
    for (const line of inspect(file, source)) {
      console.error(
        file + ':' + line + ' 界面文案含无单位的百分制读数或点数增减，请改用角色感受或有依据的计量单位。'
      )
      process.exitCode = 1
    }
  }
}
