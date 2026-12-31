;(() => {
  'use strict'
  Resale.bind()
  AskDesk.bind()

  const closest = (node, q) => node?.closest?.(q)
  document.addEventListener('keydown', (e) => {
    const cell = closest(e.target, '.jobsim .jt-pick')
    if (!cell || e.ctrlKey || e.metaKey || e.altKey) return
    const pad = cell.parentElement
    const ix = Array.from(pad.children).indexOf(cell)
    const cols = Number(pad.className.match(/jt-cols-(\d+)/)?.[1] || 1)
    const jump = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -cols,
      ArrowDown: cols,
      Home: -ix,
      End: pad.children.length - 1 - ix,
    }
    if (!Object.hasOwn(jump, e.key)) return
    e.preventDefault()
    e.stopPropagation()
    pad.children[ix + jump[e.key]]?.focus()
  })
  document.addEventListener('pointerdown', (e) => {
    const handle = closest(e.target, '.jt-handle')
    if (!handle || !e.isPrimary || e.button !== 0 || closest(handle, '[inert]')) return
    const board = handle.closest('.jobsim')
    const rect = handle.getBoundingClientRect()
    const id = e.pointerId
    const icon = handle.firstElementChild
    let pending
    const update = (ev) => {
      if (ev.pointerId !== id) return
      const x = ev.clientX,
        y = ev.clientY
      const cell = closest(document.elementFromPoint(x, y), '.jt-pick')
      if (pending !== cell) {
        pending?.classList.remove('jt-aim')
        pending = board.contains(cell) ? cell : null
        pending?.classList.add('jt-aim')
      }
      icon.style.transform =
        'translate(' + (x - rect.left - rect.width / 2) + 'px,' + (y - rect.top - rect.height / 2) + 'px)'
    }
    const end = (ev) => {
      if (ev.pointerId !== id) return
      if (ev.type === 'pointerup') update(ev)
      handle.removeEventListener('pointermove', update)
      for (const type of ['pointerup', 'lostpointercapture', 'pointercancel'])
        handle.removeEventListener(type, end)
      handle.classList.remove('jt-dragging')
      pending?.classList.remove('jt-aim')
      icon.style.removeProperty('transform')
      if (ev.type === 'pointerup' && pending?.isConnected && !closest(pending, '[inert]')) pending.click()
    }
    handle.setPointerCapture(id)
    handle.classList.add('jt-dragging')
    handle.addEventListener('pointermove', update)
    for (const type of ['pointerup', 'lostpointercapture', 'pointercancel']) handle.addEventListener(type, end)
    update(e)
  })
})()
