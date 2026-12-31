const glyphs: Record<string, string> = {
  back: 'M11 5 4 12l7 7M5 12h16',
  full: 'M3 7 12 2l9 5v10l-9 5-9-5ZM3 7l9 5 9-5M12 12v10',
  'face-F': 'M2 14l10-5 10 5-10 5ZM3 10V5m18 5V5',
  'face-L': 'M4 4l7 4v13l-7-4ZM15 8l5-3v12l-5 3',
  'face-R': 'M20 4l-7 4v13l7-4ZM9 8 4 5v12l5 3',
  'face-T': 'M2 9l10-5 10 5-10 5ZM3 13v5m18-5v5',
  undo: 'M8 4 3 9l5 5M4 9h10a6 6 0 0 1 0 12h-3',
  redo: 'M16 4l5 5-5 5M20 9H10a6 6 0 0 0 0 12h3',
  home: 'M9 4h6m5 5v6m-5 5H9m-5-5V9M12 1v5m0 12v5M1 12h5m12 0h5M10 10h4v4h-4z',
  'tab-daily': 'M3 8h13v7a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5ZM16 9h3a3 3 0 0 1 0 6h-3M7 2v3m5-3v3',
  'tab-parts':
    'M4 20v-9a7 7 0 0 1 7-7h2a7 7 0 0 1 7 7v9q0 1-1 1H5q-1 0-1-1ZM9 4V2h6v2M7 20v-6q0-1 1-1h8q1 0 1 1v6M9 9h6M8 16h8',
  'tab-links': 'M4 4v4m4-4v4m-6 0h8v1a4 4 0 0 1-8 0ZM6 13v2a5 5 0 1 0 10 0V9m-3 0h6V3h-6Z',
  'tab-goods': 'M2 8h20v12H2zM8 8V5h8v3M2 13h8m4 0h8M10 12h4v3h-4Z',
  'tab-rest': 'M21 15A9 9 0 0 1 9 3a9.5 9.5 0 1 0 12 12ZM17 3v6m-3-3h6',
  'tab-cargo': 'M3 6h18v15H3ZM3 6l3-4h12l3 4M10 2v9l2-1 2 1V2M6 17h3',
  installed:
    'M2 18V6h13v12h-4m4-8h4l3 4v4h-1M5 18H2m3 0a2.5 2.5 0 1 1 5 0 2.5 2.5 0 0 1-5 0Zm11 0a2.5 2.5 0 1 1 5 0 2.5 2.5 0 0 1-5 0Z',
  reset: 'M4 4v6h6M4 9a8 8 0 1 1 1 9',
  switch: 'M12 2v10m-5-7a9 9 0 1 0 10 0',
  apply: 'M4 12l5 5L20 6',
  turn: 'M19 5v6h-6m6-1A8 8 0 1 0 19 17',
  take: 'M4 8h16v12H4zM8 5h8M12 10v6m-3-3 3 3 3-3',
  build: 'M4 5h16v14H4ZM4 10h16M10 10v9M15 15h1M7 7.5h1',
  pillow: 'M2 19V6m20 13v-7H2m0 4h20M5 9h3m3 3V8h7l3 4',
  orbit: 'M12 7l5 3v6l-5 3-5-3v-6zM7 10l5 3 5-3M12 13v6M3 13Q-1 8 9 5m6 0q10 3 6 8M4 9l-1 4-3-2',
  electricView: 'M13 2 5 14h6v8l8-12h-6z',
}
export function icon(id: string) {
  if (!glyphs[id]) return ''
  return (
    '<svg class="glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
    glyphs[id] +
    '"/></svg>'
  )
}
export function controls() {
  for (const el of document.querySelectorAll<HTMLButtonElement>(
    'header button,#build,#history button,[data-do="back"]'
  )) {
    const id = el.dataset.do || el.id
    const label = el.textContent.trim()
    if (!glyphs[id]) continue
    el.innerHTML = icon(id) + '<span>' + label + '</span>'
    el.title = label
    el.setAttribute('aria-label', label)
  }
}

export function element<T extends HTMLElement = HTMLElement>(id: string) {
  const el = document.querySelector<T>('#' + id)
  if (!el) throw new Error('缺少车厢控件 ' + id)
  return el
}
