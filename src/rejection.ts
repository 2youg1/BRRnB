export class RuleRejection extends Error {}

export function reject(reason?: string): never {
  throw new RuleRejection(reason || '这项服务暂不可用。')
}

export function assertRule(condition: unknown, reason?: string): asserts condition {
  if (!condition) reject(reason)
}
