import type { offices } from '../opening'

type Favor = 'meal' | 'heat' | 'warm' | 'rest' | 'work'
export type Choice = {
  label: string
  min: number
  reply: string
  cost: number
  effect?: Favor
  needs?: keyof typeof offices
  keepsake?: string
}
type Speaker = { site: number; name: string; role: string; start: number; finish: number }
type Relay = { to: number; reply: string }
type Scene = { title: string; body: string; choices: Choice[] }
type Chapter = Omit<Scene, 'body'> & { days: number; body: string | string[] }
export type Serial = Speaker & { chapters: Chapter[]; relay: Relay }
export type Errand = Speaker & {
  zone: number
  title: string
  body: string
  accept: string
  decline: string
  bye: string
  parcel: string
  to: number
  stop: number
  min: number
  pay: number
  reply: string
}
export type Encounter = Speaker & Scene & { zone: number }
export type Resident =
  (Encounter & { kind?: 'short' }) | (Errand & { kind: 'errand' }) | (Serial & { zone: number; kind: 'long' })
export type Face = Resident & { id: number; kind: 'short' | 'long' | 'errand'; place?: string }
export const turn = (title: string, days: number, body: Chapter['body'], choices: Choice[]): Chapter => ({
  title,
  days,
  body,
  choices,
})
export const person = (
  zone: number,
  site: number,
  name: string,
  role: string,
  start: number,
  finish: number,
  title: string,
  body: string,
  ...choices: Choice[]
): Encounter => ({ zone, site, name, role, start, finish, title, body, choices })
export const say = (label: string, min: number, reply: string, effect?: Favor | null, cost = 0): Choice => ({
  label,
  min,
  reply,
  cost,
  ...(effect ? { effect } : {}),
})
export const story = (
  { title, body, choices, ...speaker }: Encounter,
  relay: Relay,
  ...later: Chapter[]
): Resident => ({ ...speaker, kind: 'long', relay, chapters: [turn(title, 0, body, choices), ...later] })
