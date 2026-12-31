'use strict'
const { runtime } = require('./game.ts')
const { WorldSeed } = runtime
const assert = require('node:assert/strict')
const { simulate, policies } = require('./season-bot.js')
const labels = {
  prepared: '提前改造车厢',
  dorm: '登记宿舍对照',
  plus: '只订 Plus',
  observant: 'Plus 读日记',
  ultra: '按需 Ultra',
  frugal: '盲目节省',
  credit: '临时借款',
  mobile: '全程车宿',
  overtime: '抢工加班',
  rotate: '轮换岗位',
  maxed: '频续 Ultra',
}

function compact(q) {
  return {
    种子: q.seed,
    策略: labels[q.policy],
    结局: q.finished ? '过冬' : '第' + q.days + '天止',
    工日: q.work,
    工种: q.occupations,
    班次: q.shifts,
    连工: q.streak,
    工时: Math.round(q.workMinutes / 6) / 10,
    路时: Math.round(q.travelMinutes / 6) / 10,
    落空: q.missed,
    返工: q.hits,
    实收工钱: q.cashflow.received,
    扣垫应得: q.cashflow.earned,
    支出净额: q.cashflow.outlay,
    工日支出: q.cashflow.byPaymentDay.work.outlay,
    休息日支出: q.cashflow.byPaymentDay.rest.outlay,
    净结余: q.cashflow.net,
    订阅: q.subscriptionFees,
    结余: q.cash,
    待发: q.due,
    借款: q.principal,
    剩债: q.debt,
    预警: q.notice || '—',
    登记: q.registered || '—',
    回执: q.firstCold?.ready ? '有' : '—',
    进厂: q.workshop || '—',
    订电: q.ordered || '—',
    领电: q.collected || '—',
    退押: q.refund || '—',
    驻车: q.camp || '—',
    旅宿: q.lodging.hotel + q.lodging.refuge,
    车宿: q.lodging.park + q.lodging.heat + q.lodging.rough,
    噪音唤醒: q.awakenings.noise || 0,
    挪车唤醒: q.awakenings.relocate || 0,
    失眠: q.awakenings.insomnia || 0,
    备饭: q.firstCold?.meals ?? '—',
    取暖包: q.firstCold?.heat ?? '—',
    避寒: q.severeOff,
    拒绝: Object.values(q.blocks).reduce((n, m) => n + m, 0),
  }
}

function study(seeds = [2030], modes = policies, options = {}) {
  const rows = []
  for (const seed of seeds) {
    assert.ok(WorldSeed.valid(seed))
    for (const policy of modes) {
      const result = simulate(seed, policy, options)
      delete result.s
      assert.ok(result.valid, 'Invalid save ' + seed + ' ' + policy)
      assert.ok(!result.finished || result.days === 100)
      if (['plus', 'observant'].includes(policy))
        assert.ok(Object.keys(result.subscriptions).every((k) => k.endsWith(':1')))
      if (policy === 'mobile')
        assert.ok(
          !result.commands['sleep refuge'] && !result.commands['sleep hotel'] && !result.commands['sleep berth']
        )
      rows.push(result)
      if (options.onResult) options.onResult(result)
    }
  }
  return rows
}

module.exports = { study, compact, labels }
if (require.main === module) {
  const args = process.argv.slice(2)
  const get = (key) => args.find((a) => a.startsWith('--' + key + '='))?.split('=')[1]
  const list = get('policies')?.split(',') ?? policies
  const seeds = (get('seeds') || 'BRR-0-2030').split(',').map((v) => WorldSeed.parse(v))
  const json = args.includes('--json')
  const params = {
    days: args.includes('--days'),
    onResult: (r) =>
      console.error(r.seed, r.policy, r.finished ? '通过' : r.failure, r.work + ' 工日', r.occupations + ' 工种'),
  }
  for (const key of ['room', 'limit', 'restoreEvery', 'reserve', 'buffer', 'coldReserve', 'heat']) {
    if (get(key) === undefined) continue
    params[key] = Number(get(key))
    assert.ok(Number.isSafeInteger(params[key]) && params[key] >= 0, key)
  }
  if (get('pack')) params.pack = get('pack')
  if (get('kit')) params.kit = get('kit').split(',')
  const rows = study(seeds, list, params)
  if (json) console.log(JSON.stringify(rows))
  else console.table(rows.map(compact))
}
