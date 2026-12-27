# 代码结构与机制索引

[本地运行与检查](../README.md) · [试玩操作](PLAY.md) · [界面标准](INTERFACE.md) · [素材与字体](PROVENANCE.md)

## 从点击到结算

1. [浏览器入口](../src/main.ts)按依赖顺序加载模块。游戏代码使用 JavaScript，页面外壳和图表使用 Solid 与 TypeScript。[HTML](../game/index.html)定义场景层、浮层、反馈和样式表顺序。界面经 [ui.js](../game/ui.js) 分派操作，[Shell](../src/shell.tsx) 渲染。
2. 玩家动作经 [W.step](../game/world.js) 传入世界。它在输入的副本上检查准入、执行命令、结算动作后果，返回新状态及新增记录。拒绝时返回原状态和错误。读图、切换面板、播放音乐不走模拟时钟。开局从 `W.begin` 进入，测试可用 `W.create` 直接布置场景。
3. 世界时刻以秒表示。长动作经 `advance` 分段，按整点、到账、到期、关门等边界推进。身体、天气、供给和支付在途中生效。一个班次、一趟行程或一锅饭可跨多次输入。过场画面只呈现已经发生的结果。
4. [账本](../game/ledger.js)按整数分记账，金额与商店以元计的报价在业务入口换算。交易标识用于去重。电子款和现钞是同一笔现金的不同部分。应收款按到期时刻结算。缺口由[偿付核对](../game/solvency.js)读取账本、车行合同和[专项扣除](../game/benefits.js)计算。
5. 有效操作后保存整个世界。导入和启动都经过 `W.restore` 与 `W.validSave`。导出的 JSON 不包含音乐偏好、DOM、程序或外部文件。复现问题时固定开局、种子和输入顺序，比较同一模拟时刻的完整状态。

## 改动落点

| 要改什么 | 约束与主要代码 |
| --- | --- |
| 城区、门面、楼层 | [街区图](ATLAS.md) · [街道和业态](../game/city.js) · [楼内通行](TOWER.md) · [人物位置](../game/people.js) |
| 开车、驻车和换车 | [沿途](JOURNEY.md) · [路耗](ENERGY.md) · [停车](PARKING.md) · [车行](GARAGE.md) |
| 工作与突发状况 | [工种](SHIFTS.md) · [准入](../game/admission.js) · [工序](../game/bench.js) · [短事件](../game/incidents.js) · [持续影响](PRESSURES.md) |
| 温度与身体 | [气象](CLIMATE.md) · [受冻](FROST.md) · [睡眠保暖](THERMAL.md) · [凝露](MOISTURE.md) · [体力](PHYSIOLOGY.md) · [病伤](COMPLICATIONS.md) |
| 市场与营养 | [供给](GRID.md) · [进货](STOCKTAKING.md) · [保鲜](PANTRY.md) · [烹饪](../game/kitchen.js) · [代谢](../game/metabolism.js) |
| 信息和声音 | [手机与支付](HANDSET.md) · [馆藏](../game/library.js) · [证据关联](../game/sources.js) · [原声](OST.md) |

## 改动怎么验证

- 规则先跑对应的 `tools/*-test.js`。需要其他系统一起运行时，参数见[统一入口](../tools/test.ts)。整季策略用 `node tools/season-study.js --seeds=2030 --policies=prepared,frugal`。工具中的策略可使用固定时刻和测试状态，不等同于真实玩家表现。
- 页面先构建，再对照 [web-test](../tools/web-test.py) 与 [town-test](../tools/town-test.py)。观察加载、按下、转场、打断、返回、刷新后继续。按模块选用手机、街区、楼内、工位等浏览器脚本。录像和采样落到 `local/`。
- 馆藏由 `reading-*.js` 与 `evidence-*.js` 关联。用 `node tools/research.js` 验证编号和链接并输出索引。单个来源可对应多篇文章，参考资料不证明游戏中每个数值有效。
- [工作区清单](../tools/workspace.py)读取根目录忽略规则。[构建](../tools/build.ts)只把运行文件复制到暂存目录，拟音直接嵌入脚本。校验通过再替换 `dist/`，发现手动改动时将旧目录保留在 `local/`。原生模式把[启动器](../native/launcher.ts)编译成本机可执行程序，仍需旁边的 `web/`。源码包和网页包均在[打包时](../tools/package_build.py)按清单生成。
