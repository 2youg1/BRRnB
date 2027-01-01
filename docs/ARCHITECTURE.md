# 代码结构与机制索引

[运行与检查](../README.md) · [试玩操作](PLAY.md) · [界面标准](INTERFACE.md) · [素材与字体](PROVENANCE.md)

[从点击到结算](#从点击到结算) · [场所接入](#场所接入) · [种子与存档](#一个世界一份进度) · [机制索引](#改动落点) · [验证](#改动怎么验证) · [构建与发布](#构建与发布)

## 从点击到结算

在桌面浏览器里调试时，先找到玩家提交的命令和当时的世界状态 `s`。如果票面金额错了，从报价规则查起。如果账本金额正确，画面仍显示旧价，就查场所视图和重绘。

| 环节 | 入口 | 职责 |
| --- | --- | --- |
| 启动 | [main.ts](../src/main.ts) · [index.html](../game/index.html) | [浏览器实例](../src/browser.ts)装配场景、声音和输入，绑定生命周期后启动界面。[核心入口](../src/core.ts)让 Node 24 单独运行同一套模拟规则。 |
| 输入 | [ui.ts](../src/ui.ts) · [Solid 外壳](../src/shell.tsx) | [游玩会话](../src/play-session.ts)让[场景](../src/stage-views.ts)、[街区](../src/city-views.ts)和[面板](../src/panels.ts)读取当前状态。`Shell.scene` 和 `Shell.panel` 负责绘制。 |
| 规则 | [命令](../src/commands.ts) · [结算](../src/step.ts) · [分派](../src/action.ts) | 新局从 `W.begin` 进入。一般操作经 `W.step(state, ...args)` 在副本上执行，`action` 检查当前模式、在办事务和准入条件，再分派到对应规则。 |
| 结果 | [ui.ts](../src/ui.ts) · [slot.ts](../src/slot.ts) | 成功返回 `{ s, events }`，界面采用新状态，保存进度并呈现反馈。拒绝返回原状态、`error` 和空事件列表，界面保留原进度。 |

[Simulation](../src/rules.ts) 负责创建规则和存档服务。每个工厂只声明自己会用到的接口，构造时不读取尚未初始化的依赖。令两个世界相互独立的状态保存在各自的 `s` 里。每次装配都能创建一个独立实例，离线模拟无需页面、音频或浏览器存储。

[Scenes](../src/scenes.ts) 在规则上接入绘制和场所控制器。[BrowserGame](../src/browser.ts) 再接入只在浏览器中使用的服务。正式构建和原生包都从 `src/main.ts` 启动。只有 `bun run build:test` 通过[测试入口](../tools/browser.ts)给浏览器自动化公开服务，便于布置同一时刻的地图、车辆和旧档。给玩家的包由 `bun run package` 重新构建。

新规则先写可重放的领域命令，参数从 Effect Schema 推导。[车厢操作](../src/fit-command.ts)展示了如何用带标签的联合类型区分装入、挪动、接线和扣箱。固定值和当地时刻由规则读取，禁止从 DOM 或系统时钟拼出结算数据。增加规则时同步核对[命令行入口](CORE.md)、[存档](SAVES.md)和[整季回放](REPLAY.md)。

[世界状态](../src/state.ts)直接引用[取件单](../src/platform-state.ts)、[施工单](../src/power-bay-order.ts)和[车厢读数](../src/cabin-air-state.ts)的类型。存档形状由各自的 Schema 推导，金额、工序、格口占用等跨字段约束由领域规则核对。直接写 `Schema.Struct` 等成员访问，方便打包器裁掉用不到的解码器。

[拒绝](../src/rejection.ts)表示操作在当前状态下无法开始，由 `W.step` 原样交回玩家进度。已经动过手的结果用规则事件记录。例如[试装](../src/fitout.ts)用 `Result` 区分装好与碰壁，两者都经过[世界时钟](../src/clock.ts)。程序异常沿调用链交给[玩家操作入口](../src/player.ts)上报。文件读取和渲染器等外部资源各自有可取消的 Effect 作用域，避免把句柄和异步任务放进世界存档。

### 三种容易混淆的边界

- **演出和计时。** 鼠标悬停、拖动预览和镜头动画可以只存在于视图。需要实时计时的场所由 `mount` 接收回调，界面检查场所仍在活动，再提交 `W.step(s, key, 'clock', String(ms))`。例如[双灶](../src/galley.ts)自行解释传入的毫秒数。改变帧率或开启减动时，要验证相同输入的结算。
- **拒绝和中断。** 世界时刻 `s.t` 以秒计。`advance(s, min, ...)` 接受分钟数，换算为秒后按整点、到账和到期等边界推进。长动作途中可能触发失温或结局。已经过去的时间和已经发生的收支要保留。拒绝的命令则不能消耗时间或物品。
- **报价和入账。** 许多店铺以元报价，[账本](../src/ledger.ts)以整数分记录流水。核对业务入口的换算、支付来源、交易标识和应收款到期时间。电子款和现钞同属现金，押金返还不计工钱。[偿付核对](../src/solvency.ts)还会读取车行合同和[专项扣除](../src/benefits.ts)。

## 场所接入

### 跟一次避寒站入住

以[避寒站](HAVEN.md)为例。玩家已登记且床位资格生效，从街口进站，盖章付款，出门后再回来。沿这条路径可以分别检查现场进度、登记资格和付费入住记录。

1. **进站。** [界面](../src/ui.ts)在符合条件时将 `winter` 入口转为 `haven enter`。[规则表](../src/venues.ts)用键 `haven` 关联规则 `Haven` 和离站提示，[场所视图](../src/venue-views.ts)按同一个键注册 `HavenRoom`。`action` 将命令交给 `venue.rules.act(s, a, b, api)`。
2. **核价。** [haven.ts](../src/haven.ts) 用 `s.havenShift` 记录排队、窗口、盖章等进度。`invoice` 读取 [Winter](../src/winter.ts) 的报价。提交 `pay` 时规则重查资格和票面金额，旧报价失效就拒绝。要调登记费、低温加价或限价，查 `winter.ts` 的 `dorms`、`tariff` 和 `quote`。
3. **入住。** 登记会写入 `s.berth`，其中的 `ready` 决定何时可以租床。付房费后，`Winter.held` 从住宿记录判断有效期，`Winter.current` 还核对街区。离开场所可结束 `havenShift`，已付床位仍由住宿记录确认。`Haven.tidy` 清理已失效的铺位布置。
4. **呈现。** [haven-room.ts](../src/haven-room.ts) 处理现场操作，[haven-art.ts](../src/haven-art.ts) 和 [haven.css](../game/haven.css) 绘制场景。若刷新后还能住却要重新付费，先核对房卡和流水。若能接着住但看不到床，检查视图挂载和画布尺寸。

### 增加或修改一个场所

- **找入口。** [Venues.site](../src/venues.ts) 按街面角色或固定位置匹配一部分门面。另一些场所由地图、手机、工牌或休息页进入。先查 [ui.ts](../src/ui.ts) 的实际命令，再核对营业时间、地点和离场条件。
- **确定进度存在哪里。** `Venues.active` 通常读取 `s[key + 'Shift']`，灶间键 `kitchen` 使用 `s.cooking`。`Venues.valid` 检查在办场所最多一个，并调用每个场所的 `rules.valid`。新增字段时要处理无该字段的旧档、离场清理和结局。旅店的 `innShift` 与 `innRoom` 也分别管理[现场和房间](HOTEL.md)。
- **接好两种运行环境。** 在 [rules.ts](../src/rules.ts) 接入规则，在 [scenes.ts](../src/scenes.ts) 注册场所控制器。对照 [index.html](../game/index.html) 检查样式，并用无界面的命令复现同一笔操作。
- **检查交互。** 对照[界面标准](INTERFACE.md)检查鼠标、键盘、触摸、大字和减动。在拖到一半、已扣款和离场后分别刷新，核对物件、时刻和流水，尤其注意重复提交和取消操作。

## 一个世界，一份进度

[世界种子](../src/seeds.ts)在新局入口解析。空白输入用浏览器随机源取两个 32 位整数。自填文本按 NFKC 规范化、去掉首尾空白，再哈希为 64 位编号。开局只保存编号，示例“上南泽”对应 `BRR-6B5E-631B-B073-51F7`。数字文本 `2030` 也是一句自填文本。固定测试和深冬场景用数字 2030，复制出的编号为 `BRR-0-2030`。

- 用 `WorldSeed.at(seed, index, channel, ...keys)` 取指定位置的值，或用 `WorldSeed.stream(seed, channel, ...keys)` 在一次生成中连续抽取。天气、车况、排班和事件使用不同的 channel。新增随机项应选稳定的对象标识、日期和序号，避免依赖界面重绘次数和全局调用顺序。
- 每个世界只有一个根种子。数字种子的历史映射集中在同一模块，业务代码调用同样的接口。固定向量和跨系统回放见[种子测试](../tools/seeds-test.ts)。分享种子重建初始条件，分享存档才能继续同一份进度。
- [存档](../src/slot.ts)是浏览器 localStorage 里的 JSON，当前 `schema_version` 为 1。只有一个可玩的槽位，长局自动存档把历史记录分开保存。通过 [Slot.open](SAVES.md) 取得完整世界。正常换档会尽力保留上一份有效快照。导入前先检查 3 MB 上限、版本、世界记录和[账目一致性](../src/ledger.ts)，确认后再替换。导出完整备份保留问津对话，分享副本仅略去顶层 `chats`。显示外部文本时用 [htmlText](../src/markup.ts)，保持存档原文不变。

核对旧档时，沿 [`Slot.read`](../src/slot.ts) → [`W.restore` 和 `W.validSave`](../src/world.ts) → [`Ledger.intact`](../src/ledger.ts) 排查。3 MB 限制针对文件导入，本机已有存档走 `resident`。恢复缺省值后仍要核对工单、物品和流水能否互相印证。可用[存档测试](../tools/slot-test.ts)检查替换失败时的恢复行为。

## 改动落点

[正式版车厢](CARGO.md)从 [vehicle.ts](../src/vehicle.ts) 读取实物、涂装、光照和运单。首次进车时，[车辆视图](../src/vehicle-view.ts)按需加载 [Babylon.js 渲染器](../src/babylon.ts)，使用 WebGL 2。各场景共用画布与实例缓冲区。离开时先解除输入和尺寸监听，空闲 45 秒后释放引擎。

[手势](../src/cabin-touch.ts)区分环顾、点选、按住和双指缩放。[工具袋](../src/tool-roll.ts)和[物件动作](../src/cabin-wheel.ts)只负责选择与瞄准，实际提交由[车厢操作界面](../src/cabin-editor.ts)发出。[夜宿时](../src/berth-projection.ts)从同一份车内几何投影铺位、暖器和帘子。落点被遮住或与仪表重叠时，保留床边的操作入口。

[车居篇设计提案](CABIN-DESIGN.md)讨论 2D 城市与 3D 车厢的边界、自由镜头、生活与建造、局部保温和制作排期。[独立 WebGPU 样车](../prototypes/cabin/winter.html)沿用开局空短厢。[空间与货运](../src/cabin/layout.ts)、[固定与下垂](../src/cabin/spans.ts)及[背包用量](../prototypes/cabin/materials.ts)独立于渲染。样车可以从玩家选择的导出文件读取五金和储能箱的数量，不写入正式存档。

| 要改什么 | 玩法说明与主要代码 |
| --- | --- |
| 街区与出行 | [街区图](ATLAS.md) · [街道和业态](../src/city.ts) · [楼内通行](TOWER.md) · [人物位置](../src/people.ts) · [公交与步行](TRANSIT.md) · [步道留影](HIKE.md) |
| 驾驶与货运 | [驾驶室](DRIVING.md) · [车轮与踏板](AXLE.md) · [沿途](JOURNEY.md) · [装卸货](DOCK.md) · [车厢布置与净空](CARGO.md) · [寝具与墙材](BEDDING.md) · [路耗](ENERGY.md) · [补给站](FORECOURT.md) |
| 车宿与换车 | [停车](PARKING.md) · [车宿](CAMP.md) · [车载电台与夜信](AIRWAVE.md) · [暖风工坊](POWER-BAY.md) · [车行合同](GARAGE.md) · [寄售场](MOTORS.md) · [汽修工位](WORKSHOP.md) |
| 招工与交接 | [工种](SHIFTS.md) · [工序](../src/bench.ts) · [劳务邮局](POST.md) · [交班小摊](HAWKER.md) · [双灶饭摊](GALLEY.md) · [洗衣房](LAUNDRY.md) · [酒吧](PIER.md) |
| 城市与寒潮 | [气象](CLIMATE.md) · [供给](GRID.md) · [短事件](../src/incidents.ts) · [持续影响](PRESSURES.md) · [避寒站](HAVEN.md) · [旅店](HOTEL.md) · [住宿计价](../src/winter.ts) |
| 身体与休息 | [体力](PHYSIOLOGY.md) · [受冻](FROST.md) · [保暖](THERMAL.md) · [凝露](MOISTURE.md) · [病伤](COMPLICATIONS.md) · [门诊](OUTPATIENT.md) · [随访](CLINIC.md) · [浴场](BATH.md) |
| 饮食与补水 | [早市](PRODUCE.md) · [卖场](RETAIL.md) · [配送与自提柜](PICKUP.md) · [进货](STOCKTAKING.md) · [保鲜](PANTRY.md) · [灶间](STOVE.md) · [烹饪](../src/kitchen.ts) · [代谢](../src/metabolism.ts) · [公厕与饮水](WATERPOST.md) · [饮水记录](../src/hydration.ts) |
| 钱款与物件 | [银行](TELLER.md) · [旧货摊](SALVAGE.md) · [彩票站](LOTTERY.md) · [充电宝借还和押金](../src/charging.ts) · [电池余量和损耗](../src/power.ts) |
| 街边的苹果箱 | [相遇、养护与离别](../src/street-cat.ts) · [每日故事](../src/cat-stories.ts) · [操作与日记](../src/cat-view.ts) · [规则测试](../tools/street-cat-test.ts) · [页面测试](../tools/cat-test.py) |
| 信息和声音 | [手机与支付](HANDSET.md) · [手机检修与余电街柜](MOBILE.md) · [林檎短剧](SHORTS.md) · [阅览与随车本](STUDY.md) · [馆藏](../src/library.ts) · [证据关联](../src/sources.ts) · [原声](OST.md) |

## 改动怎么验证

从仓库根目录执行。复现时固定游戏版本、种子、开局选项、地点、时刻和命令顺序。规则测试可以用 `W.create` 布置场景。浏览器测试从玩家能操作的入口检查转场、打断、返回和刷新。

| 范围 | 命令 | 核对内容 |
| --- | --- | --- |
| 单个场所 | [`node tools/haven-test.ts`](../tools/haven-test.ts) | 比较操作前后的输入对象、拒绝结果、存读档前后重放的状态。 |
| 场所与世界 | [`node tools/venues-test.ts`](../tools/venues-test.ts) · [`bun run test`](../tools/test.ts) | 检查在办事务，再跑全部 `*-test.ts`。部分套件由统一入口附加 `--integrated`。 |
| 整季回放 | [基线与跨浏览器复查](REPLAY.md) · `bun run replay` | 固定输入与结果，追踪首次偏差，核对存读档前后的完整状态。 |
| 桌面 Web | `bun run build:test` 后运行 [`python -B tools/haven-test.py`](../tools/haven-test.py) | 需要 Python Playwright 和 Chromium。按场所单独运行，补充 [web-test](../tools/web-test.py)、[town-test](../tools/town-test.py) 和[存档测试](../tools/save-test.py)。 |
| 行为改动 | [`bun run verify`](../package.json) | 检查、排版、规则测试、构建和指定的浏览器套件。场所专用的 Python 脚本要核对是否包含在 `browser` 中。 |

用[整季模拟](../tools/season-study.ts)检查跨日变化。下例每个模拟日结束时回读一次，标准输出为 JSON，进度写入标准错误。前两个种子在同一策略下应产生相同记录。模拟策略可以使用固定时刻和测试状态，评估玩家体验仍要实玩。

```sh
node tools/season-study.ts --seeds=上南泽,BRR-6B5E-631B-B073-51F7,BRR-0-2030 --policies=prepared,frugal --restoreEvery=1 --json
```

[馆藏目录](../src/catalogue.ts)按编号关联 `src/books/` 中的章节和 `src/citations/` 中的出处。用 `node tools/research.ts` 验证编号和链接并输出索引。单个来源可对应多篇文章，参考资料不证明游戏中每个数值有效。

## 构建与发布

- [工作区清单](../tools/workspace.py)读取根目录忽略规则。[构建](../tools/build.ts)只把运行文件复制到暂存目录，拟音直接嵌入脚本。校验通过再替换 `dist/`，发现手动改动时将旧目录保留在 `local/`。原生模式把[启动器](../native/launcher.ts)编译成本机可执行程序，仍需旁边的 `web/`。启动器只允许页面向本仓库的 GitHub 最新正式版接口发起查询，点标题页版本号或 Star 时触发。源码包和网页包均在[打包时](../tools/package_build.py)按清单生成。
- [Release 工作流](../.github/workflows/release.yml)在推送新版本标签 `vX.Y.Z` 时运行。标签去掉 `v` 后须与该提交的 `package.json` 版本一致。工作流从标签取代码，按 `packageManager` 安装 Bun，调用 `bun run package`。发布前复核标签指向和校验值，随后上传含 Linux x64 AOT 启动器的离线包、源码包和 SHA-256 清单。补发已有标签时，从 Actions → Release → Run workflow 选择 `main` 并填写目标标签。已公开的同名版本会保留原有附件。
- [npm 启动器](NPM.md)独立发布。根 [package.json](../package.json) 标记为 `private`，[npm 打包脚本](../tools/npm-pack.ts) 在临时目录生成单独的清单和启动包。[启动入口](../native/npm.ts) 按 npm 包版本查找同版本 Release，校验并缓存网页文件。排查启动版本差异时，分别核对 npm 的 `latest` 和 GitHub 的最新正式版。

### GitHub Pages

[网页版](https://2youg1.github.io/BRRnB/)跟随 GitHub 标记为 Latest 的正式版。[Pages 工作流](../.github/workflows/pages.yml)在 Release 成功后或 main 上的网页构建工具更新时运行，也可以从 Actions → Pages → Run workflow 选择 main 重建。首次启用时在仓库 Settings → Pages 将 Source 设为 GitHub Actions。工作流按 GitHub 提供的 SHA-256 核对玩家包，只取网页和许可文件。部署前复查 Latest，补发旧标签不会自动改用该标签。部署后用 [Chromium](../tools/pages-live.py) 访问公开地址，核对标题页版本号并在该次运行中保留截图三天。

[网站构建](../tools/pages.ts)按原顺序合并样式，把 PNG 转为同尺寸 WebP。脚本、样式、字体和图像网址带内容版本，动态拼接文件名的图集共用一版。[启动脚本](../tools/pages-start.ts)在缓存不可用时直接加载。[Service Worker](../tools/pages-worker.ts)只缓存本站清单内实际用过的文件，激活时清理本游戏过期条目。入口页联网检查更新，不在游戏途中刷新。MP3 和分段请求交给浏览器，完整离线游玩请用离线包。存档保留[原有本机键](SAVES.md)，不写进资源缓存。

本地用 `bun run build:pages` 生成当前源码的玩家版。将终端输出的目录作为参数传给 `python -B tools/pages-test.py`，在 Chromium 里核对首次加载、刷新、进车、清除资源缓存后续玩和导出。每次生成独立的 `.cache/pages-*/BRRnB/`，只发布该目录的内容。
