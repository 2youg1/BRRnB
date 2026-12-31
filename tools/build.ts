import { lstat, mkdir, mkdtemp, readFile, readdir, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { transform } from '@solidjs/compiler'
import { spawnSync } from 'node:child_process'

const native = process.argv.includes('--native')
const test = process.argv.includes('--test')
if (test && native) throw new Error('Test fixtures cannot be packaged')
const python = process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3')
await mkdir('.cache', { recursive: true })
if (!(await lstat('.cache')).isDirectory()) throw new Error('Expected a local cache directory')
const target = await mkdtemp(join('.cache', 'build-'))
const web = join(target, 'web')

function distribute(action: 'prepare' | 'publish') {
  const args = ['-B', 'tools/distribution.py', action, target]
  if (native) args.push('--native')
  const run = spawnSync(python, args, { stdio: 'inherit' })
  if (run.status !== 0) throw run.error ?? new Error('Distribution ' + action + ' failed')
}

try {
  distribute('prepare')
  const result = await Bun.build({
    entrypoints: [test ? 'tools/browser.ts' : 'src/main.ts'],
    target: 'browser',
    format: 'iife',
    minify: true,
    plugins: [
      {
        name: 'solid',
        setup(build) {
          build.onLoad({ filter: /\.tsx$/ }, async ({ path }) => {
            const source = await readFile(path, 'utf8')
            const result = transform(source, { filename: path, generate: 'dom' })
            return { contents: result.code, loader: 'ts' }
          })
        },
      },
    ],
  })
  if (!result.success) throw new AggregateError(result.logs, 'Web build failed')
  if (result.outputs.length !== 1) throw new Error('Unexpected bundle count')
  const vehicle = await Bun.build({
    entrypoints: ['src/babylon.ts'],
    target: 'browser',
    format: 'iife',
    minify: true,
  })
  if (!vehicle.success) throw new AggregateError(vehicle.logs, 'Vehicle build failed')
  if (vehicle.outputs.length !== 1) throw new Error('Unexpected vehicle bundle count')
  await Bun.write(join(web, 'vehicle.js'), vehicle.outputs[0])
  const bundle = join(web, 'game.js')
  await Bun.write(bundle, result.outputs[0])
  if (native) {
    const exe = join(target, 'BRRnB' + (process.platform === 'win32' ? '.exe' : ''))
    const res = spawnSync(
      process.execPath,
      ['compile', 'native/launcher.ts', '--aot-harden=proof-checks,bounds-checks', '--outfile', exe],
      { stdio: 'inherit' }
    )
    if (res.status !== 0) throw new Error('AOT compilation failed')
  }
  if (!native) {
    const assets = join('.cache', 'cabin')
    await mkdir(assets, { recursive: true })
    if (!(await lstat(assets)).isDirectory()) throw new Error('Expected a local cabin directory')
    const geometry = await Bun.build({
      entrypoints: (await readdir('src/cabin'))
        .filter((file) => file.endsWith('.ts'))
        .sort()
        .map((file) => join('src/cabin', file)),
      target: 'browser',
      format: 'esm',
      splitting: true,
      outdir: assets,
      root: 'src/cabin',
    })
    if (!geometry.success) throw new AggregateError(geometry.logs, 'Cabin preview build failed')
  }
  const size = Bun.file(bundle).size
  distribute('publish')
  console.log(
    'Web build ready',
    join('dist', 'web'),
    size,
    'bytes +',
    vehicle.outputs[0].size,
    'on-demand vehicle bytes'
  )
} finally {
  await rm(target, { recursive: true, force: true })
}
