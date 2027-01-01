import { createHash } from 'node:crypto'
import { appendFile, lstat, mkdir, mkdtemp, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { version } from '../package.json'

const dist = process.argv[2] ?? 'dist'
const tag = process.argv[3] ?? 'v' + version
if (!/^v\d+\.\d+\.\d+$/.test(tag)) throw new Error('Invalid release')
const release = 'https://github.com/2youg1/BRRnB/releases/tag/' + tag
await mkdir('.cache', { recursive: true })
if (!(await lstat('.cache')).isDirectory()) throw new Error('Invalid cache directory')
const site = join(await mkdtemp('.cache/pages-'), 'BRRnB')
const source = (file: string) => Bun.file(join(dist, 'web', file))
const write = (file: string, data: string | Uint8Array) => Bun.write(join(site, file), data)
const hash = (data: string | Uint8Array) => createHash('sha256').update(data).digest('hex').slice(0, 16)
const assets = new Map<string, string>()
function stamp(path: string, digest: string) {
  const url = path + '?v=' + digest
  assets.set(path, url)
  return url
}
async function script(name: string) {
  const result = await Bun.build({
    entrypoints: [join(import.meta.dir, name + '.ts')],
    format: 'iife',
    minify: true,
    target: 'browser',
    define: { assets: JSON.stringify([...assets.values()].sort()) },
  })
  if (!result.success) throw new AggregateError(result.logs)
  return result.outputs[0].text()
}

const images = new Map<string, string>()
let size = 0
for (const dir of ['art', 'fonts', 'ost']) {
  for (const entry of (await readdir(join(dist, 'web', dir), { withFileTypes: true })).sort((a, b) =>
    a.name.localeCompare(b.name)
  )) {
    const path = dir + '/' + entry.name
    if (!entry.isFile() || !/\.(png|webp|gif|woff2|txt|mp3|m3u8)$/.test(path))
      throw new Error('Unexpected asset ' + path)
    const png = path.endsWith('.png')
    const dest = png ? path.slice(0, -4) + '.webp' : path
    const file = source(path)
    const data = png ? await file.image().webp({ quality: 88 }).bytes() : await file.bytes()
    if (!data.length || (await Bun.file(join(site, dest)).exists())) throw new Error('Invalid asset ' + dest)
    if (png) images.set(dest, hash(data))
    else if (/\.(webp|gif|woff2)$/.test(path)) stamp(dest, hash(data))
    size += await write(dest, data)
  }
}
const art = hash(JSON.stringify([...images]))
for (const path of images.keys()) stamp(path, art)
function artUrls(text: string) {
  return text.replace(/(art\/[\w-]+|["'])\.png\b/g, '$1.webp?v=' + art)
}
const vehicle = artUrls(await source('vehicle.js').text())
const lazy = stamp('vehicle.js', hash(vehicle))
const game = artUrls(await source('game.js').text()).replaceAll('vehicle.js', lazy)
if (!game.includes(lazy) || game.includes('drivingInput:')) throw new Error('Expected a player build')
size += await write('vehicle.js', vehicle)
size += await write('game.js', game)
const html = await source('index.html').text()
const link = /\s*<link rel="stylesheet" href="([\w-]+\.css)" \/>/g
const files = Array.from(html.matchAll(link), (m) => source(m[1]).text())
if (!files.length || !html.includes('<script src="game.js"></script>')) throw new Error('Unknown page layout')
const css = (await Promise.all(files))
  .join('\n')
  .replace(/(?:art|fonts)\/[\w-]+\.(?:png|webp|gif|woff2)/g, (path) => {
    const url = assets.get(path.replace(/\.png$/, '.webp'))
    if (!url) throw new Error('Missing ' + path)
    return url
  })
size += await write('game.css', css)
const style = stamp('game.css', hash(css))
const main = stamp('game.js', hash(game))
size += await write('sw.js', await script('pages-worker'))
const startup = await script('pages-start')
const page = html
  .replace(link, '')
  .replace(
    '</head>',
    '<link rel="license" href="NOTICE.txt" /><link rel="alternate" href="' + release + '" /></head>'
  )
  .replace('<body>', '<body style="background:#081626" data-style="' + style + '" data-game="' + main + '">')
  .replace(
    '<script src="game.js"></script>',
    '<div id="boot" role="status" style="position:fixed;inset:45% 0 auto;text-align:center;color:#fff">正在载入上南泽…</div><script>' +
      startup +
      '</script>'
  )
size += await write('index.html', page)
for (const name of ['LICENSE', 'NOTICE']) {
  const text = await Bun.file(join(dist, name)).text()
  size += await write(
    name + '.txt',
    text + (name === 'NOTICE' ? '\nSource and game release: ' + release + '\n' : '')
  )
}
for (const file of await readdir(join(dist, 'licenses'))) {
  if (!file.endsWith('.txt')) throw new Error('Unexpected notice')
  size += await write('licenses/' + file, await Bun.file(join(dist, 'licenses', file)).bytes())
}
if (size >= 1_000_000_000) throw new Error('Pages site too large')
console.log(tag, size, 'bytes at', site)
if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, 'site=' + site + '\n')
