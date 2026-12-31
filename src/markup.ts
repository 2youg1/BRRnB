const entities = new Map([
  ['&', '&amp;'],
  ['<', '&lt;'],
  ['>', '&gt;'],
  ['"', '&quot;'],
  ["'", '&#39;'],
])
export const htmlText = (value: unknown) => String(value ?? '').replace(/[&<>"']/g, (c) => entities.get(c) ?? c)
