export function canvas(root: ParentNode, selector: string) {
  const node = root.querySelector(selector)
  if (!(node instanceof HTMLCanvasElement)) throw new Error('场景缺少画布 ' + selector)
  return node
}
export function element(root: ParentNode, selector: string) {
  const node = root.querySelector(selector)
  if (!(node instanceof HTMLElement)) throw new Error('场景缺少控件 ' + selector)
  return node
}
export function closest(target: EventTarget | null, selector: string) {
  return target instanceof Element ? target.closest<HTMLElement>(selector) : null
}
export type RoomCommand = readonly [string, ...(string | number)[]]
export type Send = (command: string) => void
export type Box = { x: number; y: number; w: number; h: number }

export const listener =
  (signal: AbortSignal) =>
  <K extends keyof HTMLElementEventMap>(
    el: HTMLElement,
    key: K,
    fn: (event: HTMLElementEventMap[K]) => void,
    capture = false
  ) =>
    el.addEventListener(key, fn, { signal, capture })
