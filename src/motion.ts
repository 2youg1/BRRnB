type Values = { stage?: string; clock?: string; cash?: string; battery?: string }

function mount() {
  const target = document.getElementById('scene')
  const deck = document.getElementById('panels')
  const notice = document.getElementById('notice')
  if (!target || !deck || !notice || target.hasAttribute('data-motion')) return
  const scene = target,
    panels = deck
  scene.dataset.motion = 'on'
  const quiet = matchMedia('(prefers-reduced-motion: reduce)')
  const body = document.body
  const still = () => quiet.matches || document.hidden || body.classList.contains('still')
  const query = (selector: string) => scene.querySelector<HTMLElement>(selector)
  const pulses = new Map<Element, Animation>()
  let previous: Values = {}
  let covered = false
  const cache = new Map<string, HTMLImageElement | null>()
  let preparing = false

  const online = document.body.hasAttribute('data-game')
  const network: Navigator & { connection?: { saveData?: boolean } } = navigator
  function upcoming() {
    if (online) return !network.connection?.saveData && scene.classList.contains('office') ? ['atlas'] : []
    const maps = ['atlas', 'streets0', 'xiangping']
    return query('[data-go="continue"]') || query('.board') ? maps : ['home', 'office', ...maps]
  }

  function prepare() {
    if (document.hidden || preparing || typeof HTMLImageElement.prototype.decode !== 'function') return
    const list = upcoming()
    const next = list.find((key) => !cache.has(key))
    if (!next) return
    preparing = true
    const img = new Image()
    img.fetchPriority = 'low'
    img.decoding = 'async'
    img.src = 'art/' + next + '.png'
    cache.set(next, next === 'atlas' ? img : null)
    img
      .decode()
      .catch(() => {})
      .finally(() => {
        preparing = false
        warm()
      })
  }

  function warm() {
    if (typeof window.requestIdleCallback === 'function') requestIdleCallback(prepare, { timeout: 550 })
    else setTimeout(prepare, 100)
  }

  function cancel(node: Element) {
    const motion = pulses.get(node)
    if (!motion) return
    motion.onfinish = null
    motion.oncancel = null
    motion.cancel()
    pulses.delete(node)
    if (node.classList.contains('mf-impact')) node.remove()
  }

  function play(node: Element | null, frames: Keyframe[], duration: number) {
    if (!node || still() || !node.animate) return
    cancel(node)
    const effect = node.animate(frames, { duration, easing: 'cubic-bezier(.2,.74,.2,1)' })
    pulses.set(node, effect)
    effect.onfinish = effect.oncancel = () => cancel(node)
  }

  function wipe() {
    for (const node of pulses.keys()) cancel(node)
  }

  function atmosphere() {
    body.toggleAttribute('data-mf-paused', document.hidden)
    if (still()) wipe()
    if (!document.hidden) warm()
  }

  function impact(event: PointerEvent) {
    if (still() || scene.classList.contains('title') || event.button !== 0 || !event.isPrimary) return
    const key = event.target instanceof Element && event.target.closest<HTMLButtonElement>('button[data-go]')
    if (
      !key ||
      key.disabled ||
      key.closest('[inert],.handset,.vitals,.wx,.tuner,.ribbon,.jobsim,.onroad') ||
      !key.matches(
        '.pin,.dockbtn,.menu button,.primary,.row,.glass,.gold,.change-map,.site-grid button,.icon-btn'
      )
    )
      return
    if (!body.animate) return
    const spark = document.createElement('i')
    spark.className = 'mf-impact'
    spark.setAttribute('aria-hidden', 'true')
    spark.style.left = event.clientX + 'px'
    spark.style.top = event.clientY + 'px'
    if (key.matches('.gold,.primary,.here')) spark.style.color = '#ffcd71'
    body.append(spark)
    play(
      spark,
      [
        { opacity: 0.95, scale: '.46' },
        { opacity: 0.95, scale: '.79', offset: 0.38 },
        { opacity: 0, scale: '1.24' },
      ],
      240
    )
  }

  function changed(el: Element | null, value: string | undefined, old: string | undefined) {
    if (!el || value == null || old == null || value === old || still()) return
    const number = (n: string) => Number(n.replace(/[^0-9.-]/g, ''))
    const gain = number(value) > number(old)
    const color = gain ? '#88f8d6' : '#ffd28c'
    play(
      el,
      [
        {
          color,
          boxShadow: 'inset 0 -3px ' + color + ', 0 0 0 2px #07172c',
          translate: gain ? '0 -2px' : '0 2px',
        },
        { color, offset: 0.42, translate: '0 0' },
        { color: getComputedStyle(el).color, translate: '0 0' },
      ],
      530
    )
  }

  function refresh() {
    for (const node of pulses.keys()) if (!node.isConnected) cancel(node)
    const stage = scene.className
    if (online && stage === 'office' && stage !== previous.stage) warm()
    const board = query('.board')
    const clock = query('.hud .watch')
    const wallet = query('.hud .money:is([data-go="nav:receipts"],[data-go="nav:wallet"])')
    const phone = query('.hud .money[data-go="nav:phone"]')
    const current = { stage, clock: clock?.textContent, cash: wallet?.textContent, battery: phone?.textContent }
    if (!still() && stage === 'title' && stage !== previous.stage)
      query('.titlebox')?.setAttribute('data-intro', '')
    if (clock) {
      const [hour, min] = clock.textContent.split(':').map(Number)
      const time = Math.max(0, Math.min(1440, hour * 60 + min))
      if (Number.isFinite(time))
        clock.closest<HTMLElement>('.calendar')?.style.setProperty('--daylight', time / 14.4 + '%')
    }
    if (board && !still() && stage !== previous.stage) {
      query('.dock')?.setAttribute('data-reveal', 'yes')
      query('.hud')?.setAttribute('data-reveal', 'yes')
    }
    if (stage === previous.stage) {
      if (clock && current.clock !== previous.clock)
        play(
          clock,
          [
            { color: '#fff7d4', translate: '0 -3px' },
            { translate: '0 0', color: '#ffbc56' },
          ],
          360
        )
      changed(wallet, current.cash, previous.cash)
      changed(phone, current.battery, previous.battery)
    }
    previous = current
  }

  function panelsChanged() {
    const veil = panels.querySelector(':scope > .veil')
    if (covered && veil) veil.setAttribute('data-kept', '')
    covered = !!veil
    const sheet = panels.querySelector('.sheet:not(.stage,.handset,.mounted,.tuner,.ribbon,.onroad,[inert])')
    if (!still() && sheet && !sheet.querySelector('.vitals,.wx')) sheet.setAttribute('data-arrive', '')
  }

  const sceneObserver = new MutationObserver((records) => {
    if (records.some((r) => r.target === scene || r.target.parentNode === scene)) refresh()
  })
  sceneObserver.observe(scene, { childList: true, subtree: true })
  new MutationObserver(panelsChanged).observe(panels, { childList: true })
  new MutationObserver(atmosphere).observe(body, { attributes: true, attributeFilter: ['class'] })
  new MutationObserver(() => {
    const icon = notice.querySelector('.icon')
    if (notice.classList.contains('visible'))
      play(icon, [{ scale: '.7' }, { scale: '1.16', offset: 0.5 }, { scale: '1' }], 270)
  }).observe(notice, { childList: true })
  quiet.addEventListener('change', atmosphere)
  document.addEventListener('visibilitychange', atmosphere)
  window.addEventListener('pagehide', wipe)
  document.addEventListener('pointerdown', impact, { capture: true, passive: true })
  atmosphere()
  refresh()
}

export function bindMotion() {
  if (!document.getElementById('notice') && document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', mount, { once: true })
  else mount()
}
