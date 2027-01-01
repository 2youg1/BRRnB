import { lstatSync, readdirSync, realpathSync } from 'node:fs'
import { dirname, extname, join } from 'node:path'

const port = 32030
const hostname = '127.0.0.1'
const host = hostname + ':' + port
const origin = 'http://' + host
const types = new Map<string, string>([
  ['.html', 'text/html; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.png', 'image/png'],
  ['.gif', 'image/gif'],
  ['.jpg', 'image/jpeg'],
  ['.webp', 'image/webp'],
  ['.svg', 'image/svg+xml'],
  ['.woff2', 'font/woff2'],
  ['.mp3', 'audio/mpeg'],
  ['.m3u8', 'application/vnd.apple.mpegurl'],
])
type Asset = { path: string; mime: string; size: number }
function collect(root: string, files: Map<string, Asset>, directory: string, extensions: string[]) {
  const folder = join(root, directory)
  if (!lstatSync(folder, { throwIfNoEntry: false })?.isDirectory()) return
  const prefix = directory ? '/' + directory + '/' : '/'
  for (const name of readdirSync(folder)) {
    if (name.startsWith('.') || name.includes('\\')) continue
    const ext = extname(name).toLowerCase()
    if (!(directory === '' && name === 'index.html') && !extensions.includes(ext)) continue
    const path = join(folder, name)
    const mime = types.get(ext)
    const stat = lstatSync(path)
    if (mime && stat.isFile()) files.set(prefix + name, { path, mime, size: stat.size })
  }
}

function range(value: string, size: number) {
  const parts = /^bytes=(\d*)-(\d*)$/i.exec(value)
  if (!parts || (!parts[1] && !parts[2])) return null
  const first = parts[1] ? Number(parts[1]) : Math.max(0, size - Number(parts[2]))
  const last = parts[1] && parts[2] ? Math.min(Number(parts[2]), size - 1) : size - 1
  if (first > last || first >= size) return null
  return { first, last }
}

function serve(request: Request, files: Map<string, Asset>) {
  const input = request.headers
  const from = input.get('origin')
  const site = input.get('sec-fetch-site')
  if (
    input.get('host') !== host ||
    (from !== null && from !== origin) ||
    (site !== null && site !== 'none' && site !== 'same-origin')
  ) {
    return new Response(null, { status: 403 })
  }
  const head = request.method === 'HEAD'
  if (!head && request.method !== 'GET') {
    return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } })
  }
  let asset: Asset | undefined
  try {
    const url = new URL(request.url)
    if (url.origin !== origin) return new Response(null, { status: 403 })
    const key = decodeURIComponent(url.pathname)
    asset = files.get(key === '/' ? '/index.html' : key)
    if (!asset || realpathSync(asset.path) !== asset.path || !lstatSync(asset.path).isFile()) {
      return new Response(null, { status: 404 })
    }
  } catch {
    return new Response(null, { status: 404 })
  }
  const headers = new Headers({
    'Content-Type': asset.mime,
    'Content-Length': String(asset.size),
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'Content-Security-Policy':
      "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'; connect-src https://api.github.com/repos/2youg1/BRRnB/releases/latest",
  })
  const file = Bun.file(asset.path)
  if (asset.mime === 'audio/mpeg') {
    headers.set('Accept-Ranges', 'bytes')
    const value = input.get('range')
    if (!head && value !== null) {
      const span = range(value, asset.size)
      if (!span) {
        headers.set('Content-Range', 'bytes */' + asset.size)
        headers.set('Content-Length', '0')
        return new Response(null, { status: 416, headers })
      }
      const { first, last } = span
      headers.set('Content-Range', 'bytes ' + first + '-' + last + '/' + asset.size)
      headers.set('Content-Length', String(last - first + 1))
      return new Response(file.slice(first, last + 1), {
        status: 206,
        headers,
      })
    }
  }
  return new Response(head ? null : file, { headers })
}

function openBrowser(url: string) {
  const command =
    process.platform === 'win32'
      ? ['rundll32.exe', 'url.dll,FileProtocolHandler', url]
      : process.platform === 'darwin'
        ? ['/usr/bin/open', url]
        : ['xdg-open', url]
  const fallback = () => console.log('请在浏览器中手动打开上方网址。')
  try {
    const child = Bun.spawn(command, {
      stdin: 'ignore',
      stdout: 'ignore',
      stderr: 'ignore',
    })
    child.exited.then((code) => {
      if (code !== 0) fallback()
    }, fallback)
    child.unref()
  } catch {
    fallback()
  }
}

export function launch(web: string) {
  const root = realpathSync(web)
  const files = new Map<string, Asset>()
  collect(root, files, '', ['.css', '.js'])
  collect(root, files, 'art', ['.png', '.gif', '.webp', '.svg', '.jpg', '.mp3'])
  collect(root, files, 'fonts', ['.woff2'])
  collect(root, files, 'ost', ['.mp3', '.m3u8'])
  if (!files.get('/index.html')?.size) throw new Error('index')
  try {
    Bun.serve({
      hostname,
      port,
      reusePort: false,
      development: false,
      maxRequestBodySize: 1024,
      fetch: (request) => serve(request, files),
      error: () => new Response(null, { status: 500 }),
    })
  } catch {
    console.error('本机端口 ' + port + ' 不可用。请先检查启动器是否已运行，关闭旧实例后再启动。')
    process.exit(1)
  }
  const url = origin + '/'
  console.log('BRR&B\n' + url + '\n游戏期间请保留本窗口。退出时按 Ctrl+C。')
  if (!process.argv.includes('--no-open')) openBrowser(url)
}

if (import.meta.main) {
  try {
    launch(join(dirname(realpathSync(process.execPath)), 'web'))
  } catch {
    console.error('未能读取游戏。请将启动器与 web 文件夹一同解压，确认 web/index.html 存在。')
    process.exit(1)
  }
}
