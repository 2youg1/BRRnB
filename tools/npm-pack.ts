import { copyFile, mkdir, mkdtemp, rm } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import project from '../package.json'

const exportsDirectory = resolve('exports')
await mkdir(exportsDirectory, { recursive: true })
const stage = await mkdtemp(join(exportsDirectory, 'npm-'))
try {
  await mkdir(join(stage, 'native'))
  const files = ['native/npm.ts', 'native/launcher.ts', 'native/LICENSE', 'LICENSE', 'NOTICE']
  await Promise.all([
    ...files.map((path) => copyFile(path, join(stage, path))),
    copyFile('docs/NPM.md', join(stage, 'README.md')),
  ])
  const manifest = {
    name: project.name,
    version: project.version,
    description: 'BRR&B 中文单人城市生存经营游戏',
    license: project.license,
    repository: { type: 'git', url: 'git+https://github.com/2youg1/BRRnB.git' },
    homepage: 'https://github.com/2youg1/BRRnB',
    bin: { brrnb: './native/npm.ts' },
    engines: { bun: '>=1.5.0' },
    files: [...files, 'README.md'],
  }
  await Bun.write(join(stage, 'package.json'), JSON.stringify(manifest, null, 2) + '\n')
  const pack = Bun.spawnSync([process.execPath, 'pm', 'pack', '--destination', exportsDirectory], {
    cwd: stage,
    stdout: 'inherit',
    stderr: 'inherit',
  })
  if (pack.exitCode !== 0) throw new Error('npm 启动包打包失败。')
} finally {
  await rm(stage, { recursive: true, force: true })
}
