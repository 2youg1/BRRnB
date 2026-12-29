# 代码结构与机制索引

[本地运行与检查](../README.md) · [试玩操作](PLAY.md) · [界面标准](INTERFACE.md) · [素材与字体](PROVENANCE.md)

## 从点击到结算

1. [浏览器入口](../src/main.ts)按依赖顺序加载模块。游戏代码使用 JavaScript，页面外壳和图表使用 Solid 与 TypeScript。[HTML](../game/index.html)定义场景层、浮层、反馈和样式表顺序。界面经 [ui.js](../game/ui.js) 分派操作，[Shell](../src/shell.tsx) 渲染。
2. 玩家动作经 [W.step](../game/world.js) 传入世界。它在输入的副本上检查准入、执行命令、结算动作后果，返回新状态及新增记录。拒绝时返回原状态和错误。读图、切换面板、播放音乐不走模拟时钟。开局从 `W.begin` 进入，测试可用 `W.create` 直接布置场景。
3. 世界时刻以秒表示。长动作经 `advance` 分段，按整点、到账、到期、关门等边界推进。身体、天气、供给和支付在途中生效。一个班次、一趟行程或一锅饭可跨多次输入。过场画面只呈现已经发生的结果。
4. [账本](../game/ledger.js)按整数分记账，金额与商店以元计的报价在业务入口换算。交易标识用于去重。电子款和现钞是同一笔现金的不同部分。应收款按到期时刻结算。缺口由[偿付核对](../game/solvency.js)读取账本、车行合同和[专项扣除](../game/benefits.js)计算。
5. 有效操作后保存整个世界。导入和启动都经过 `W.restore` 与 `W.validSave`。导出的 JSON 不包含音乐偏好、DOM、程序或外部文件。复现问题时固定开局、种子和输入顺序，比较同一模拟时刻的完整状态。

## 一个世界，一份进度

[世界种子](../game/seeds.js)在新局入口解析。空白输入用浏览器随机源取两个 32 位整数。自填文本按 NFKC 规范化、去掉首尾空白，再哈希为 64 位编号。开局只保存编号，示例“上南泽”对应 `BRR-6B5E-631B-B073-51F7`。数字文本 `2030` 也是一句自填文本。固定测试和深冬场景用数字 2030，复制出的编号为 `BRR-0-2030`。

- 用 `WorldSeed.at(seed, index, channel, ...keys)` 取指定位置的值，或用 `WorldSeed.stream(seed, channel, ...keys)` 在一次生成中连续抽取。天气、车况、排班和事件使用不同的 channel。新增随机项应选稳定的对象标识、日期和序号，避免依赖界面重绘次数和全局调用顺序。
- 每个世界只有一个根种子。数字种子的历史映射集中在同一模块，业务代码调用同样的接口。固定向量和跨系统回放见[种子测试](../tools/seeds-test.js)。分享种子重建初始条件，分享存档才能继续同一份进度。
- [存档](../game/slot.js)是浏览器 localStorage 里的 JSON，当前 `schema_version` 为 1。只有一个可玩的槽位，正常换档会尽力保留上一份有效快照。导入前先检查 3 MB 上限、版本、世界记录和[账目一致性](../game/ledger.js)，确认后再替换。导出完整备份保留问津对话，分享副本仅略去顶层 `chats`。显示外部文本时用 [htmlText](../game/plain-text.js)，保持存档原文不变。
- [借还单](../game/charging.js)由押金流水记录取件时刻、借出街区和支付来源。随身使用量读取同一段模拟时间，[电池](../game/power.js)统一结算各电源的功率、低温余量和损耗。退款记现金流，不计作工钱。

## 改动落点

| 要改什么 | 约束与主要代码 |
| --- | --- |
| 城区、门面、楼层 | [街区图](ATLAS.md) · [步道留影](HIKE.md) · [街道和业态](../game/city.js) · [楼内通行](TOWER.md) · [人物位置](../game/people.js) |
| 开车、驻车和换车 | [装卸货](DOCK.md) · [沿途](JOURNEY.md) · [驾驶室](DRIVING.md) · [路耗](ENERGY.md) · [补给](FORECOURT.md) · [停车](PARKING.md) · [车宿](CAMP.md) · [车行](GARAGE.md) |
| 工作与突发状况 | [工种](SHIFTS.md) · [准入](../game/admission.js) · [工序](../game/bench.js) · [在场规则](../game/venues.js) · [汽修工位](WORKSHOP.md) · [交班小摊](HAWKER.md) · [双灶饭摊](GALLEY.md) · [洗衣房](LAUNDRY.md) · [酒吧短工](PIER.md) · [短事件](../game/incidents.js) · [持续影响](PRESSURES.md) |
| 温度与身体 | [门诊](CLINIC.md) · [气象](CLIMATE.md) · [受冻](FROST.md) · [旅店](HOTEL.md) · [公共浴场](BATH.md) · [睡眠保暖](THERMAL.md) · [凝露](MOISTURE.md) · [体力](PHYSIOLOGY.md) · [病伤](COMPLICATIONS.md) |
| 市场与营养 | [供给](GRID.md) · [进货](STOCKTAKING.md) · [保鲜](PANTRY.md) · [烹饪](../game/kitchen.js) · [代谢](../game/metabolism.js) · [旧市彩票站](LOTTERY.md) |
| 街边的苹果箱 | [相遇、养护与离别](../game/street-cat.js) · [每日故事](../game/cat-stories.js) · [操作与日记](../game/cat-view.js) · [规则测试](../tools/street-cat-test.js) · [页面测试](../tools/cat-test.py) |
| 信息和声音 | [手机与支付](HANDSET.md) · [馆藏](../game/library.js) · [证据关联](../game/sources.js) · [原声](OST.md) |

[场所注册表](../game/venues.js)连接街区、招工纸和在办的工单。结算在世界层调用场所规则，读档时只接受一张在办单。界面仅保管光标、动作和未提交的工具位置。

## 改动怎么验证

- 规则先跑对应的 `tools/*-test.js`。需要其他系统一起运行时，参数见[统一入口](../tools/test.ts)。整季策略用 `node tools/season-study.js --seeds=上南泽,BRR-6B5E-631B-B073-51F7,BRR-0-2030 --policies=prepared,frugal --restoreEvery=1 --json`。每个模拟日结束回读一次，进度写入标准错误，标准输出只给 JSON。前两个输入在同一策略下应产生相同记录。工具中的策略可使用固定时刻和测试状态，不等同于真实玩家表现。
- 页面先构建，再对照 [web-test](../tools/web-test.py) 与 [town-test](../tools/town-test.py)。观察加载、按下、转场、打断、返回、刷新后继续。按模块选用手机、街区、楼内、工位等浏览器脚本。录像和采样落到 `local/`。
- 馆藏由 `reading-*.js` 与 `evidence-*.js` 关联。用 `node tools/research.js` 验证编号和链接并输出索引。单个来源可对应多篇文章，参考资料不证明游戏中每个数值有效。
- [工作区清单](../tools/workspace.py)读取根目录忽略规则。[构建](../tools/build.ts)只把运行文件复制到暂存目录，拟音直接嵌入脚本。校验通过再替换 `dist/`，发现手动改动时将旧目录保留在 `local/`。原生模式把[启动器](../native/launcher.ts)编译成本机可执行程序，仍需旁边的 `web/`。源码包和网页包均在[打包时](../tools/package_build.py)按清单生成。
- [Release 工作流](../.github/workflows/release.yml)在推送新版本标签 `vX.Y.Z` 时运行。标签去掉 `v` 后须与该提交的 `package.json` 版本一致。工作流从标签取代码，按 `packageManager` 安装 Bun，调用 `bun run package`。发布前复核标签指向和校验值，随后上传含 Linux x64 AOT 启动器的离线包、源码包和 SHA-256 清单。补发已有标签时，从 Actions → Release → Run workflow 选择 `main` 并填写目标标签。已公开的同名版本会保留原有附件。
