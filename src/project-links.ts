import manifest from '../package.json' with { type: 'json' }

const repo = 'https://github.com/2youg1/BRRnB'
const current = 'v' + manifest.version

export function releaseStatus(tag: unknown) {
  if (typeof tag !== 'string' || !/^v\d{1,5}\.\d{1,5}\.\d{1,5}$/.test(tag))
    return { label: '检查失败', newer: '' }
  const parts = tag.slice(1).split('.').map(Number)
  const local = manifest.version.split('.').map(Number)
  const i = parts.findIndex((part, index) => part !== local[index])
  if (i < 0) return { label: '已是最新版', newer: '' }
  if (parts[i] > local[i]) return { label: '当前版本', newer: tag }
  return { label: '本版较新', newer: '' }
}

export function createProjectLinks() {
  let status = { label: '当前版本', newer: '' }
  let pending = false
  function links() {
    const target = 'target="_blank" rel="noopener noreferrer"'
    return (
      '<nav class="mh-project" aria-label="GitHub 与版本">' +
      '<a class="mh-star" href="' +
      repo +
      '" ' +
      target +
      ' aria-label="给项目点点 Star，打开 GitHub 并检查更新">' +
      '<span aria-hidden="true">★</span><span><b>给项目</b>点点 Star</span></a>' +
      '<button type="button" class="mh-version" title="点击检查更新" aria-label="当前版本 ' +
      current +
      '，检查更新">' +
      '<span role="status">' +
      status.label +
      '</span><strong>' +
      current +
      '</strong>' +
      '<span aria-hidden="true">↻</span></button>' +
      '<a class="mh-latest" href="' +
      repo +
      '/releases/latest" ' +
      target +
      (status.newer ? '' : ' hidden') +
      '>获取最新版 <strong>' +
      status.newer +
      '</strong> ↗</a></nav>'
    )
  }
  function show(result: typeof status) {
    status = result
    const nav = document.querySelector('.mh-project')
    const label = nav?.querySelector('[role="status"]')
    const link = nav?.querySelector<HTMLAnchorElement>('.mh-latest')
    const tag = link?.querySelector('strong')
    if (label && link && tag) {
      label.textContent = result.label
      link.hidden = !result.newer
      tag.textContent = result.newer
    }
  }
  async function check() {
    if (pending) return
    pending = true
    show({ label: '检查中…', newer: '' })
    try {
      const response = await fetch('https://api.github.com/repos/2youg1/BRRnB/releases/latest', {
        credentials: 'omit',
        redirect: 'error',
        referrerPolicy: 'no-referrer',
        cache: 'no-store',
        signal: AbortSignal.timeout(5000),
      })
      if (!response.ok) throw new Error('无法获取版本')
      const release: unknown = await response.json()
      show(
        releaseStatus(release && typeof release === 'object' && 'tag_name' in release ? release.tag_name : null)
      )
    } catch {
      show(releaseStatus(null))
    } finally {
      pending = false
    }
  }
  function bind() {
    document.addEventListener('click', (event) => {
      if (event.target instanceof Element && event.target.closest('.mh-star, .mh-version')) void check()
    })
  }
  return { links, bind }
}
