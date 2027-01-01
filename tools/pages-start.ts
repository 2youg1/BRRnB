async function connect() {
  if (!('serviceWorker' in navigator)) return
  const service = navigator.serviceWorker
  const registration = service.register('./sw.js', { updateViaCache: 'none' })
  if (service.controller) return void registration.catch(() => {})
  await registration
  if (!service.controller)
    await new Promise<void>((resolve) =>
      service.addEventListener('controllerchange', () => resolve(), { once: true })
    )
}

function start() {
  const status = document.querySelector('#boot')
  const style = document.createElement('link')
  const preload = document.createElement('link')
  const script = document.createElement('script')
  const fail = () => {
    if (status) status.textContent = '载入中断，请检查网络后刷新。'
  }
  style.rel = 'stylesheet'
  style.href = document.body.dataset.style ?? ''
  preload.rel = 'preload'
  preload.as = 'script'
  preload.href = script.src = document.body.dataset.game ?? ''
  style.onerror = script.onerror = fail
  style.onload = () => document.head.append(script)
  script.onload = () => {
    if (document.querySelector('.titlebox')) status?.remove()
    else fail()
  }
  document.head.append(preload, style)
}
void Promise.race([connect().catch(() => {}), new Promise((resolve) => setTimeout(resolve, 1200))]).then(start)
export {}
