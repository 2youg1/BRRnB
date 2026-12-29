;(() => {
  'use strict'
  let source,
    promise,
    ready = false
  function load() {
    if (promise) return promise
    source = new Image()
    promise = new Promise((resolve) => {
      source.onload = () => {
        ready = true
        resolve(true)
      }
      source.onerror = () => resolve(false)
    })
    source.src = 'art/foreman.png'
    return promise
  }
  const frames = {
    welcome: [0, 1, 0, 0, 9],
    inspect: [2, 2, 8, 2, 8],
    pitch: [3, 1, 0, 3, 9],
    shock: [4, 4, 6, 8, 2],
    sweat: [5, 5, 6, 5, 8],
    bid: [6, 7, 6, 2, 8],
    firm: [7, 7, 2, 8, 6],
    calm: [8, 9, 0, 8, 9],
    tea: [4, 5, 5, 8, 6],
    wink: [10, 10, 0, 1, 9],
    sold: [11, 11, 1, 11, 9],
  }
  function pose(name, t = 0) {
    const row = Object.hasOwn(frames, name) ? frames[name] : frames.welcome
    const phase = t % 5.4
    if (t > 5.4 && phase < 0.14) return 9
    if (phase < 1.24) return row[0]
    if (phase < 1.61) return row[1]
    if (phase < 2.18) return row[2]
    if (phase < 4.73) return row[3]
    if (phase < 4.91) return row[4]
    return row[0]
  }
  function paint(ctx, x, y, size, index = 0) {
    if (
      !ready ||
      !source?.complete ||
      !source.naturalWidth ||
      !Number.isInteger(index) ||
      index < 0 ||
      index >= 12
    )
      return false
    const w = source.naturalWidth / 4,
      h = source.naturalHeight / 3
    ctx.save()
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(
      source,
      (index % 4) * w,
      Math.floor(index / 4) * h,
      w,
      h,
      Math.round(x),
      Math.round(y),
      Math.round(size),
      Math.round(size)
    )
    ctx.restore()
    return true
  }
  globalThis.Foreman = Object.freeze({ load, pose, paint })
})()
