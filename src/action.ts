import type { CommandName, WorldCommand } from './commands'
import { assertRule, reject } from './rejection.ts'
import type { WorldState } from './state'

type First = WorldCommand[1]
type Second = WorldCommand[2]
type Argument<C extends CommandName> = Extract<WorldCommand, [C, ...unknown[]]>[2]
type Dispatch<Api, C extends CommandName> = (s: WorldState, cmd: C, a: string, b: Argument<C>, api: Api) => void
type Interaction<Api> = { act(s: WorldState, a: First, b: Second, api: Api): void }
type ActiveTask<Api> = { act(s: WorldState, cmd: CommandName, a: First, api: Api): void }

type ActionRules<Api> = {
  officeAction(s: WorldState, cmd: CommandName, a: First): void
  cityAction(s: WorldState, args: WorldCommand, api: Api): void
  Venues: {
    active(s: WorldState): string | undefined
    get(name: string): { stop: string; rules: Interaction<Api> } | undefined
  }
  Camp: { guard(s: WorldState, cmd: CommandName, a: First, b: Second, assert: typeof assertRule): void }
  Admission: {
    remote(cmd: CommandName, a: First): boolean
    prepare(s: WorldState, cmd: CommandName, a: First, b: Second): void
  }
  Metabolism: { locked(s: WorldState): boolean; stop(s: WorldState): string }
  Purse: Interaction<Api> & { chargeIssue(s: WorldState, online: boolean): string }
  Driving: { active(s: WorldState): boolean; parked(s: WorldState): void }
  Mobile: Interaction<Api>
  Transit: Interaction<Api>
  Journey: ActiveTask<Api>
  Benefits: {
    act(s: WorldState, action: string, api: Api): void
    eligible(s: WorldState): boolean
    denied: string
  }
  Physiology: { care: Dispatch<Api, 'tend'> }
  Waterpost: {
    handles(s: WorldState, action: string): boolean
    start(s: WorldState, action: string, api: Api): void
  }
  Complications: {
    begin(s: WorldState, action: string): void
    attended(s: WorldState, action: string, api: Api): void
  }
  Exposure: { act: Dispatch<Api, 'care'> }
  Kitchen: { act: Dispatch<Api, 'kitchen'> }
  Platform: { act: Dispatch<Api, 'platform'> }
  Provisions: Interaction<Api>
  Resale: { use(s: WorldState, a: string, api: Api, b: Second): void }
  Bench: ActiveTask<Api> & { protect(s: WorldState, minutes: number): void }
}

export function createAction<Api>(api: Api, rules: ActionRules<NoInfer<Api>>) {
  const { Venues, Admission, Metabolism, Driving, Benefits, Waterpost, Complications, Bench } = rules

  function prepare(s: WorldState, [cmd, a, b]: WorldCommand) {
    assertRule(
      !s.vendor?.shift || cmd === 'vendor' || (cmd === 'hawker' && s.hawkerShift?.kind === 'wok'),
      '还在跑平台单。'
    )
    const room = Venues.active(s)
    if (room && room !== cmd && room !== 'camp') {
      const gate = Venues.get(room)
      if (!gate) throw new Error('Unknown active venue ' + room)
      reject(s.barShift?.customer ? '先把杯子放回吧台。' : gate.stop)
    }
    if (cmd !== 'camp') rules.Camp.guard(s, cmd, a, b, assertRule)
    assertRule(!s.cooking || cmd === 'kitchen', '锅还在灶上。')
    if (
      s.phoneOff &&
      cmd !== 'handset' &&
      (Admission.remote(cmd, a) || cmd === 'record' || (cmd === 'reserve' && b === 'remote'))
    )
      reject('手机已关机，先开机。')
    Admission.prepare(s, cmd, a, b)
    if (Metabolism.locked(s) && ['load', 'reserve', 'clockin', 'academy'].includes(cmd))
      reject(Metabolism.stop(s))
  }

  function care(s: WorldState, a: string, b: Argument<'care'>) {
    if (Waterpost.handles(s, a)) return Waterpost.start(s, a, api)
    if (a === 'shelter' || a === 'aid') assertRule(Benefits.eligible(s), Benefits.denied)
    const before = s.t
    Complications.begin(s, a)
    rules.Exposure.act(s, 'care', a, b, api)
    if (s.bench?.cab) Driving.parked(s)
    Complications.attended(s, a, api)
    if (a === 'shelter' || a === 'aid' || a === 'clinic') Bench.protect(s, (s.t - before) / 60)
  }

  return function action(s: WorldState, args: WorldCommand) {
    const [cmd, a, b] = args
    assertRule(s.mode !== 'end')
    if (s.mode === 'office') return rules.officeAction(s, cmd, a)
    prepare(s, args)

    if (cmd === 'wallet' && a === 'boost') reject(rules.Purse.chargeIssue(s, false) || '先到街边充电柜插卡。')
    if (cmd === 'wallet' && a === 'cell' && !s.journey) return rules.Purse.act(s, a, b, api)
    if (
      cmd === 'mobile' &&
      !s.journey &&
      !Driving.active(s) &&
      (s.mobileShift?.plan === 'boost' || (a === 'door' && b === 'boost'))
    )
      return rules.Mobile.act(s, a, b, api)
    if (cmd === 'transit') return rules.Transit.act(s, a, b, api)
    if (s.journey || cmd === 'travel') return rules.Journey.act(s, cmd, a, api)

    if (cmd === 'civic' && a === 'desk') reject('先到泽行代收窗取号。')
    if (cmd === 'civic') return Benefits.act(s, a, api)
    if (cmd === 'tend') return rules.Physiology.care(s, cmd, a, b, api)
    if (cmd === 'care') return care(s, a, b)
    if (cmd === 'kitchen' && a === 'eat') return rules.Kitchen.act(s, cmd, a, b, api)
    if (cmd === 'platform' && a === 'eat') return rules.Platform.act(s, cmd, a, b, api)
    if (cmd === 'ration') {
      if (a === 'd21' && b === 'care') return Waterpost.start(s, 'paper', api)
      rules.Provisions.act(s, a, b, api)
      rules.Resale.use(s, a, api, b)
      return
    }
    if (cmd === 'task' || cmd === 'retire' || (cmd === 'drive' && s.bench)) return Bench.act(s, cmd, a, api)

    assertRule(
      !s.bench && (!s.shift || cmd === (s.shift.academy ? 'patrol' : 'clockout')),
      '还没交班。打开当班工牌，做完手里的活。'
    )
    const venue = Venues.get(cmd)
    if (venue) return venue.rules.act(s, a, b, api)
    return rules.cityAction(s, args, api)
  }
}
