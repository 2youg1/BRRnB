import * as Effect from 'effect/Effect'
import * as Result from 'effect/Result'

export type TransferProblem = {
  readonly _tag: 'TooLarge' | 'Unreadable' | 'InvalidSave' | 'DownloadUnavailable'
  readonly reason: string
}

type Format<State> = {
  readonly limit: number
  read(text: string): { state: State | null; reason: string }
  exportText(state: State, share: boolean): string
}

type SaveFile = Pick<File, 'size' | 'text'>

const unreadable = (): TransferProblem => ({ _tag: 'Unreadable', reason: '读不到这份存档。原进度未变。' })
const unavailable = (): TransferProblem => ({
  _tag: 'DownloadUnavailable',
  reason: '未能导出存档，请检查浏览器的下载设置。',
})

export function readBackup<State>(format: Format<State>, file: SaveFile): Effect.Effect<State, TransferProblem> {
  return Effect.gen(function* () {
    if (file.size > format.limit)
      return yield* Effect.fail({ _tag: 'TooLarge' as const, reason: '文件超过 3 MB，请选择游戏导出的 JSON。' })
    const text = yield* Effect.tryPromise({ try: () => file.text(), catch: unreadable })
    const { state, reason } = yield* Effect.try({ try: () => format.read(text), catch: unreadable })
    if (state === null) return yield* Effect.fail({ _tag: 'InvalidSave' as const, reason })
    return state
  })
}

function download(file: Blob, name: string) {
  return Effect.acquireUseRelease(
    Effect.try({ try: () => URL.createObjectURL(file), catch: unavailable }),
    (url) =>
      Effect.try({
        try: () => {
          const link = document.createElement('a')
          link.href = url
          link.download = name
          link.click()
        },
        catch: unavailable,
      }),
    (url) =>
      Effect.sync(() => {
        setTimeout(() => URL.revokeObjectURL(url), 10000)
      })
  )
}

export function createSaveTransfer<State>(format: Format<State>, deliver = download) {
  let current: AbortController | undefined
  function cancel() {
    current?.abort()
    current = undefined
  }
  function select() {
    cancel()
    const controller = new AbortController()
    const { signal } = controller
    current = controller
    return async (file: SaveFile) => {
      if (signal.aborted) return
      const outcome = await Effect.runPromiseExit(Effect.result(readBackup(format, file)), { signal })
      if (signal.aborted) return
      current = undefined
      return outcome._tag === 'Success' ? outcome.value : Result.fail(unreadable())
    }
  }
  function save(state: State, share: boolean, name: string) {
    const request = Effect.gen(function* () {
      const file = yield* Effect.try({
        try: () => new Blob([format.exportText(state, share)], { type: 'application/json' }),
        catch: unavailable,
      })
      yield* deliver(file, name)
      if (file.size > format.limit)
        return { message: '已请求下载。这份档案超过导入上限，请保留原进度。', warn: true }
      return {
        message: share ? '正在下载分享副本，已略去问津对话。' : '正在下载完整备份，包含问津对话。',
        warn: false,
      }
    })
    return Effect.runSync(Effect.result(request))
  }
  return { cancel, select, save }
}
