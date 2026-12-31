import { day, when } from './calendar.ts'
import type { WorldState } from './state'

type Job = NonNullable<WorldState['job']>
type Reservation = Pick<WorldState, 'job' | 'loaded' | 't'>
type Notice = (s: WorldState, title: string, body: string) => void
type Dial = (s: WorldState, cost: number) => boolean
type Call = Job & { callAt: number; replyBy: number }

const ringDelay = 15 * 60
const replyWindow = 30 * 60
const closingMargin = 2 * 60
export const callCost = 5

function pending(job: Job | null): job is Call {
  return job?.callAt !== undefined && job.replyBy !== undefined
}

export function scheduleCall(job: Job, now: number) {
  const ring = now + ringDelay
  const expires = Math.min(job.deadline - closingMargin, ring + replyWindow)
  if (ring >= expires) return
  job.callAt = ring
  job.replyBy = expires
}

export function confirmJob(j: Job) {
  delete j.callAt
  delete j.replyBy
}

export function contactStage({ job, loaded, t }: Reservation) {
  if (loaded || !pending(job)) return 'clear'
  if (t < job.callAt) return 'scheduled'
  return t < job.replyBy ? 'missed' : 'released'
}

export function missedCall(s: Reservation, usable: number) {
  if (!usable || contactStage(s) !== 'missed' || !pending(s.job)) return null
  return { time: s.job.callAt, name: s.job.name }
}

export function registrationHold(s: Reservation) {
  const stage = contactStage(s)
  if (stage === 'released') return '登记簿里这个名字已经被划掉了。'
  if (stage === 'missed') return '货主那头没确认，柜台不放单。'
  return ''
}

export function tickContact(s: WorldState, dial: Dial, note: Notice) {
  const j = s.job
  if (s.loaded || !pending(j)) return
  if (s.t === j.callAt && !s.asleep && dial(s, callCost)) {
    confirmJob(j)
    note(s, '货主来电', j.name + ' · 接了电话，说好按时到场。')
  } else if (s.t >= j.replyBy && s.missedCall !== j.callAt) {
    s.missedCall = j.callAt
    s.missedJobs = [...(s.missedJobs || []).filter((id) => id.startsWith(day(s) + ':')), j.id]
  }
}

export function notifyRelease(s: WorldState, note: Notice) {
  if (s.missedCall === undefined) return
  if (s.job?.callAt === s.missedCall && contactStage(s) === 'released') s.job = null
  note(s, '跑一趟 · 未接来电', when(s.missedCall) + ' 货主没等到回电，已另找司机。')
  delete s.missedCall
}

export function validContact(s: Reservation & Pick<WorldState, 'missedCall' | 'missedJobs'>) {
  const j = s.job
  if (j?.callAt === undefined && j?.replyBy === undefined) return true
  if (
    s.loaded ||
    !pending(j) ||
    !Number.isSafeInteger(j.callAt) ||
    !Number.isSafeInteger(j.replyBy) ||
    !Number.isSafeInteger(j.deadline)
  )
    return false
  const span = j.replyBy - j.callAt
  if (j.callAt < 0 || span < 1 || span > replyWindow || j.replyBy > j.deadline) return false
  if (j.replyBy > s.t) return s.missedCall !== j.callAt && !s.missedJobs?.includes(j.id)
  return s.missedCall === j.callAt && !!s.missedJobs?.includes(j.id)
}
