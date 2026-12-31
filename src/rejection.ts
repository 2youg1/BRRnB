import * as Data from 'effect/Data'

export class RuleRejection extends Data.TaggedError('RuleRejection')<{ message: string }> {
  static from(this: void, cause: unknown) {
    if (cause instanceof RuleRejection) return cause
    throw cause
  }
}

export function reject(reason?: string): never {
  throw new RuleRejection({ message: reason || '这项服务暂不可用。' })
}

export function assertRule(condition: unknown, reason?: string): asserts condition {
  if (!condition) reject(reason)
}
