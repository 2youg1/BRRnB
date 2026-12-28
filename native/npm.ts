#!/usr/bin/env bun
import { mkdir, mkdtemp, rename, rm } from 'node:fs/promises'
import { homedir } from 'node:os'
import { isAbsolute, join } from 'node:path'
import { launch } from './launcher'
import manifest from '../package.json'

const releases = 'https://github.com/2youg1/BRRnB/releases/download/'

function cacheDirectory() {
  if (process.platform === 'win32') {
    const local = process.env.LOCALAPPDATA ?? ''
    return join(isAbsolute(local) ? local : join(homedir(), 'AppData', 'Local'), 'BRRnB', 'releases')
  }
  if (process.platform === 'darwin') return join(homedir(), 'Library', 'Caches', 'BRRnB')
  const xdg = process.env.XDG_CACHE_HOME ?? ''
  return join(isAbsolute(xdg) ? xdg : join(homedir(), '.cache'), 'brrnb')
}

function hasGame(web: string) {
  return Boolean(Bun.file(join(web, 'index.html')).size && Bun.file(join(web, 'game.js')).size)
}

export async function prepareGame(version: string, cache: string, request = fetch) {
  if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error('游戏版本号无效。')
  const title = 'BRRnB-' + version
  const archiveName = title + '.zip'
  const release = releases + 'v' + version + '/'
  const target = join(cache, title)
  const web = join(target, 'web')
  if (hasGame(web)) return web

  await mkdir(cache, { recursive: true })
  const stage = await mkdtemp(join(cache, 'download-'))
  try {
    const checksum = await request(release + title + '.sha256')
    if (!checksum.ok) throw new Error('无法读取发行校验清单（HTTP ' + checksum.status + '）。')
    const sums = (await checksum.text()).trim().split(/\r?\n/)
    const expected = sums
      .map((line) => /^([a-f\d]{64}) {2}(.+)$/i.exec(line))
      .find((entry) => entry?.[2] === archiveName)?.[1]
    if (!expected) throw new Error('发行校验清单中缺少 ' + archiveName + '。')

    console.log('正在下载 ' + archiveName + '。首次启动需要联网，请稍候。')
    const download = await request(release + archiveName)
    if (!download.ok || !download.body) throw new Error('无法下载游戏（HTTP ' + download.status + '）。')

    const archivePath = join(stage, archiveName)
    await Bun.write(archivePath, download)
    const zip = Bun.file(archivePath)
    const hasher = new Bun.CryptoHasher('sha256')
    for await (const chunk of zip.stream()) hasher.update(chunk)
    if (hasher.digest('hex') !== expected.toLowerCase()) throw new Error('游戏压缩包校验失败，请重试。')

    const releaseFiles = ['web', 'licenses'].map((dir) => [title, dir, '**'].join('/'))
    await new Bun.Archive(zip).extract(stage, {
      glob: [...releaseFiles, title + '/LICENSE', title + '/NOTICE'],
    })
    const extracted = join(stage, title)
    if (!hasGame(join(extracted, 'web'))) throw new Error('发行包内缺少游戏文件。')
    try {
      await rename(extracted, target)
    } catch (error) {
      if (!hasGame(web)) throw error
    }
    return web
  } finally {
    await rm(stage, { recursive: true, force: true })
  }
}

if (import.meta.main) {
  if (process.argv.includes('--version')) {
    console.log(manifest.version)
  } else {
    try {
      if (!Bun.semver.satisfies(Bun.version, '>=1.5.0')) {
        throw new Error('请使用 Bun 1.5 或更新版本运行 BRR&B。')
      }
      launch(await prepareGame(manifest.version, cacheDirectory()))
    } catch (error) {
      console.error('无法启动 BRR&B。' + (error instanceof Error ? error.message : String(error)))
      process.exitCode = 1
    }
  }
}
