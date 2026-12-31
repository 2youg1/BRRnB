# 在命令行复现一次玩家操作

从仓库根目录用 Node 24 运行 `node tools/core-test.js`。这组测试从 [src/core.ts](../src/core.ts) 启动，读取一份模拟进度后走两条不同路线。测试会记录对浏览器、音频和本机存储接口的访问，确保这条路径可以独立运行。

## 先试一次打包

在 Bash 中运行下面的例子。种子固定为 2030，直接进入离职打包时段。第一次拿面包花四分钟，第二次取同一件东西会被拒绝。最后在离开前存读一次，比较两条路线的结果。

```sh
node - <<'JS'
const assert = require('node:assert/strict')
const { W, Slot, isWorldCommand } = require('./src/core.ts')
const office = W.create(2030)
const command = ['take', 'food']
assert.ok(isWorldCommand(command))

const first = W.step(office, ...command)
assert.equal(first.error, undefined)
assert.equal(first.s.t - office.t, 4 * 60)
const again = W.step(first.s, ...command)
assert.ok(again.error)
assert.equal(again.s, first.s)
assert.deepEqual(again.events, [])

const saved = Slot.read(Slot.exportText(first.s))
assert.ok(saved.state, saved.reason)
const leave = W.step(saved.state, 'leave')
assert.equal(leave.s.mode, 'city')
assert.deepEqual(leave, W.step(first.s, 'leave'))
console.log(W.when(office.t), W.when(first.s.t), again.error, W.when(leave.s.t))
JS
```

要重走完整序章，使用 `W.begin(2030)`。每次把上一步的 `s` 传给下一步，在有 `prologue` 时提交 `['opening', 'skip']`。测试完整演出时，把 `'skip'` 换成当前场次名。传入空白文本作为种子会生成新编号，复现时记下 `WorldSeed.code(s.seed)`。

## 一条命令走过哪些模块

| 要改的行为 | 落点 | 先确认什么 |
| --- | --- | --- |
| 命令名、参数、回放格式 | [commands.ts](../src/commands.ts) · [类型用例](../src/core.test.ts) | `WorldCommand` 和 `isWorldCommand` 共用参数定义。合法形状也可能被当前处境拒绝，例如重复拿面包。 |
| 开局、演出与打包 | [opening.ts](../src/opening.ts) · [calendar.ts](../src/calendar.ts) | 逐帧、跳过、读旧档后到达同一时刻，补偿只入账一次。 |
| 命令优先级与场所 | [action.ts](../src/action.ts) · [准入规则](../game/admission.js) | 行车、手头的活、场所和一般街头操作有先后。改一个例外时，同时测试相邻分支仍会拦住不该放行的操作。 |
| 城市业务与依赖组装 | [world.js](../game/world.js) · [规则入口](../src/rules.ts) | 业务通过显式传入的接口调用时钟、记账和叙事。命令共用冻结的接口，局内数据留在参数 `s`。 |
| 计时、来电与到期 | [clock.ts](../src/clock.ts) · [ledger.js](../game/ledger.js) | `advance` 接受分钟，世界时刻以秒计，流水以整数分计。整点、工资到账、债务到期或冬末可能落在同一秒。 |
| 提交、拒绝和事件 | [step.ts](../src/step.ts) · [rejection.ts](../src/rejection.ts) | 面向玩家的拒绝用 `api.assert` 或 `reject`。程序错误保留原异常，便于测试定位。 |
| 旧档与导入 | [save.ts](../src/save.ts) · [slot.js](../game/slot.js) | `W.restore` 会就地迁移输入。读取外部文件走 `Slot.read`，检查 `state` 与 `reason`，让版本、业务和账本都接受后再替换存档。 |

## 结算的三个结果

- **完成。** 采用返回的新状态，`events` 只包含本步新增的历史。标记地点等操作可以不花时间。
- **拒绝。** 返回原状态对象、空事件列表和拒绝原因。即使草稿已经消耗电量或改过库存，也要全部撤销。
- **中断。** 按实走秒数与实际发生的收支提交。例如冬末前 37 秒开始等一小时，行程只增加 37 秒，截止时到账的一分钱仍要入账。

[状态契约](../src/state.ts) 描述跨模块使用的字段。每次操作都会复制可变状态。旧流水、行程和日志中的行会跨分支共享，按只读记录处理。新增记录可以追加，修订旧行要先替换该行及将要修改的嵌套对象。可参考[口味记录](../game/palate.js)对同一时段第二餐的处理。测试时冻结输入，在同一存档上分别吃饭和等待，检查前一餐、余额和原存档都没改变。

## 验收一次规则修改

1. 先写出同一种子、命令和到达时刻的最小复现。测试数据用人工构造的进度，避免带入玩家的原始存档或聊天。
2. 在 [core-test.js](../tools/core-test.js) 或对应玩法测试中覆盖成功、拒绝、边界前后一秒、读档续做。账单和工资要检查流水编号、余额与次数。
3. 新增规则依赖走模拟入口，浏览器输入绑定和绘制放在 [main.ts](../src/main.ts) 一侧。使用 `bun run check` 检查类型和入口，再按[验证清单](ARCHITECTURE.md#改动怎么验证)跑回归。
4. 在游戏里亲手试一次。开发者可以比较时钟、流水和完整状态，角色只能看到当下可感知或能查证的事实。用[界面约定](INTERFACE.md)检查反馈，保留玩家选择造成的实际后果。
