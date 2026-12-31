import type { WorldCommand, WorldState } from '../src/core'
import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import type { Actions } from '../src/garage-state'
const { W, Motors, Motorpool, Garage, TestTrack } = runtime
type VehicleAction = (s: WorldState, cmd: 'garage' | 'motors', action: string, id?: string) => WorldState
function run(s: WorldState, ...args: WorldCommand) {
  const r = W.step(s, ...args)
  assert.equal(r.error, undefined, JSON.stringify(args) + ' ' + r.error)
  return r.s
}
export function drive(read: () => WorldState, go: (cmd: string, id?: string) => void) {
  go('gear', 'D')
  for (let i = 0; i < 140; i++) {
    const { motorsShift: u } = read()
    if (!u) return
    const { side } = Motors.route(read(), u.id)
    const t = u.trial
    assert(t?.car)
    const c = t.car
    assert(!c.hit && !c.faults, JSON.stringify(c))
    if (!c.speed && TestTrack.parked(c)) {
      go('gear', 'P')
      assert.equal(read().motorsShift?.trial?.road ?? 4, 4)
      return
    }
    const target = t.road === 0 ? side * TestTrack.lane : t.road === 3 ? 0 : -side * TestTrack.lane
    const wheel = Math.max(-100, Math.min(100, Math.round((target - c.x) / 17 - c.heading * 0.09)))
    const foot =
      c.z < 25500 || (c.z > TestTrack.hump && c.z < 62100)
        ? 'g'
        : c.z > TestTrack.bay - 800
          ? 'b'
          : c.speed > 2680
            ? 'b'
            : c.speed < 1680
              ? 'g'
              : 'c'
    go('clock', '5,' + wheel + ',' + foot)
  }
  assert.fail('试车没有入位')
}
export const probe = {
  plate: '26.47/40.47/54.47/63.47/71.47',
  tyre: '28.55/42.53/55.49/70.48',
  paint: '20.46/51.46',
  seam: '70.28/68.65',
  lining: '49.82/52.26',
}
const isProbe = (k: string): k is keyof typeof probe => Object.hasOwn(probe, k)
export function transact(s: WorldState, a: string, b?: string, next: VehicleAction = run) {
  const go = (cmd: string, id = '') => {
    s = next(s, 'motors', cmd, id)
  }
  const seek = (key: keyof typeof probe) => {
    go('light', Motors.spots[key].join('.'))
    go('probe', probe[key])
  }
  const photo = (key: keyof typeof Motors.frames) =>
    go('photo', Motors.frames[key].join('.') + (key === 'side' ? '.100' : '.160'))
  const exit = () => {
    if (s.motorsShift) go('leave')
    return s
  }
  if (a === 'repay' || a === 'contact' || a === 'review' || a === 'back' || a === 'arrears')
    return next(s, 'garage', a, b)
  if (a === 'cancel') {
    go('cancel')
    go('peel', 'card')
    return s
  }
  if (a === 'list') {
    go('list')
    photo('side')
    photo('dash')
    go('post', 'dash')
    return s
  }
  if (b) {
    if (['check', 'inspect'].includes(a) && Motors.vehicle(s, b).checked === 2) return next(s, 'garage', a, b)
    go('meet', b)
    const { p, key, plate, details } = Motors.detail(s, b)
    seek('plate')
    go('match', String(key))
    if (['check', 'papers', 'inspect'].includes(a)) {
      if (!p.checked && !Motors.depot(s, b)?.paper) go('ticket', plate)
      if (a === 'papers') return exit()
      for (const k of Motors.fields) {
        assert(isProbe(k))
        seek(k)
        go('mark', String(Number(details[k][3])))
      }
      go('borrow')
      go('brake')
      go('turn', '1')
      go('turn', '2')
      go('listen', String(Number(details.motor[3])))
      drive(() => s, go)
      go('return')
      if (s.motorsShift && (('claim' in p && p.claim - p.actual >= 10) || !Motorpool.is(b))) {
        const issue = [...Motors.fields, 'motor'].find((k) => details[k][3])
        if (issue) go('point', issue)
        go('point', 'report')
        go('bid', '990')
        const v = Motors.depot(s, b)
        if (v?.counter) go('bid', String(v.counter / 100))
      }
      return exit()
    }
  } else go(a)
  go('review', a)
  const u = s.motorsShift
  assert(u)
  for (const [i, [, box]] of Motors.parcels(s, u).entries()) go('sort', i + '.' + Motors.bins.indexOf(box))
  go('ink', '11.43/42.56/61.27/85.67')
  go('sign', u.order)
  return s
}
export function hand(s: WorldState, a: string, b?: string) {
  const paper = run(s, 'garage', 'review', a + (b ? '-' + b : ''))
  return transact(paper, a, b)
}
export function unit(s: WorldState, a: string, b: string | undefined, api: Actions) {
  return transact(s, a, b, (current, cmd, op, id) => {
    if (cmd === 'garage') Garage.act(current, cmd, op, id, api)
    else Motors.act(current, op, id ?? '', api)
    return current
  })
}
