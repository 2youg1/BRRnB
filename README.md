<h1 align="center">BRR&amp;B</h1>

<p align="center"><b>一辆车，过完一百天。</b><br>中文单人城市生存经营游戏　·　免费游玩　·　支持离线</p>

<p align="center">
  <a href="https://github.com/2youg1/BRRnB/releases/latest"><img src="https://img.shields.io/github/v/release/2youg1/BRRnB?label=Release&amp;color=c86d30" alt="最新发行版"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/source-MPL--2.0-306276" alt="原创源码许可 MPL-2.0"></a>
  <a href="https://www.npmjs.com/package/@2youg1/brrnb"><img src="https://img.shields.io/npm/v/@2youg1/brrnb" alt="npm 启动器版本"></a>
  <a href="https://deepwiki.com/2youg1/BRRnB"><img src="https://deepwiki.com/badge.svg" alt="Ask DeepWiki"></a>
</p>

<p align="center">
  <a href="https://github.com/2youg1/BRRnB/releases/latest"><b>下载最新版</b></a>　·
  <a href="#在本地玩">运行方法</a>　·
  <a href="docs/PLAY.md">第一夜</a>　·
  <a href="docs/ATLAS.md">街区图</a>　·
  <a href="docs/OST.md">上南泽电台</a>　·
  <a href="#roadmap">版本计划</a>　·
  <a href="#一起做上南泽">参与开发</a>
</p>

![上南泽入夜，高架上的车灯沿河亮起。享平捧着热饮，坐在货厢门口。](game/art/title.png)

<p align="center"><b>上南泽市　·　2030 年冬　·　客满</b></p>

> 还剩半片吐司，回来再吃。

享平出门时还在担心迟到。等他抱着纸箱回家，公寓已经换了锁。

他掏出手机，把刚入职公司的两位 AI 拉进同一通电话。大小姐挂了。大白龙看了一眼订阅倒计时。「……先回车里吧。零点前我都在。」

白天拉货，晚上铺床。接下最后一趟远单，就得先把被子收起来。等货送完，洗衣店早就不收客了。好在车载电台还有信号。遮阳板下的[旧票夹](docs/AIRWAVE.md)里，刚好有张票背面还空着。

## 今晚睡货厢里

| 10:01　东站广场 · 站前百货 | 13:11　车里 · 检修灯下 |
| :---: | :---: |
| [![站前百货柜台上的藕紫绣球双层冬被，价签 399 元](docs/screenshots/duvet.png)](docs/screenshots/duvet.png) | [![同一床被子铺在双层袋簧床垫上，米白菱格保暖毯贴满厢壁](docs/screenshots/berth.png)](docs/screenshots/berth.png) |

柜台上叠着两床被芯，一床薄，一床厚，扣在一起就能过冬。床垫折上三层，还得给明早那车货留出地方。

在**东站广场的站前百货**提个篮子，翻看 25 款被子和 14 款床垫、床褥的价签。量好车厢，隔音棉和保暖毯按平方米裁。夜里，外头的车声远了。早晨起来，记得摸摸墙脚的接缝。

[看材料与价格](docs/BEDDING.md)　·　[布置货厢](docs/CARGO.md)　·　[找地方过夜](docs/CAMP.md)

## 在本地玩

从 [GitHub Releases](https://github.com/2youg1/BRRnB/releases/latest) 的 **Assets** 下载 `BRRnB-版本号.zip`，完整解压后再启动。带 `-Source` 的压缩包供开发者使用。

| 设备 | 启动方法 |
| --- | --- |
| Windows、macOS、Linux | 双击「开始游戏.html」，使用支持 WebGL 2 的浏览器。 |
| Linux x64 启动器 | 在解压目录运行 `./BRRnB`，保留旁边的 `web/` 目录。 |

第一次出门可以跟着[享平的第一夜](docs/PLAY.md)熟悉操作。更新前请在「游戏设置」里导出完整备份。

手机订阅、配送和问答都在本机模拟，只花游戏里的钱。下单后记好[街角自提柜](docs/PICKUP.md)的门牌，挪了车也得回原街区取货。

<details>
<summary><b>用 Bun 启动</b></summary>

安装 [Bun](https://bun.com/) 1.5 或更新版本，在终端运行以下命令。

```sh
bunx @2youg1/brrnb
```

[启动器](docs/NPM.md)首次运行会下载与 npm 包同版本的试玩包并打开浏览器。npm 和 GitHub Release 分别发布，版本可能不同。游戏期间请保持终端运行。

</details>

<details>
<summary><b>从源码构建</b></summary>

克隆本仓库，或从 [Releases](https://github.com/2youg1/BRRnB/releases) 下载以 `-Source.zip` 结尾的源码包并解压。准备 Bun 1.5、Node.js 24 和 Python 3.12，在项目根目录运行以下命令。

```sh
bun install --frozen-lockfile
bun run build
```

源码版的[三维车厢和装卸](docs/CARGO.md)需要浏览器支持 WebGL 2。薄壁短厢可打开工具袋布置车内，长轴车和保温厢保留原有的铺盖与工具箱位置。

构建完成后打开[开始游戏.html](开始游戏.html)。如果浏览器限制本地文件，运行 `python3 -m http.server 8000 --bind 127.0.0.1 --directory dist/web`，再访问 [127.0.0.1:8000](http://127.0.0.1:8000/)。

</details>

### 存档与分享

游戏只有一个当前存档。浏览器按站点分别保存进度，切换启动方式或浏览器前，先在设置里导出「完整备份」。v0.2.2 可读取 v0.2.1 存档，原有铺盖可以继续使用。长局写入后会使用[分段自动存档](docs/SAVES.md)，旧版无法直接读取。若打算回到旧版，请保留升级前的完整备份。

| 想怎么玩 | 在哪儿操作 |
| --- | --- |
| 从同一个早晨出发 | 在工资单填同一个世界种子，比如 `鱼在车窗上游泳`。约好游戏版本、存款和离职补偿，再看各自把车停在了哪儿。 |
| 把第十七天交给另一个人 | 在设置里选「分享副本」。朋友用「载入存档」打开 JSON，就能接着玩。副本会去掉问津对话，保留账本和随车本。 |
| 带着进度换设备 | 在新设备上选「载入存档」，打开完整备份。确认前先检查是否需要保留新设备上的进度。 |

## 这座城里有什么

天没亮，去渔港[早市](docs/PRODUCE.md)挑菜。中午到渔港[照看两口灶](docs/GALLEY.md)，趁鱼还没煎焦把另一份端出去。下班时起了风，去[避寒站](docs/HAVEN.md)查供暖、灌个热水袋，到共享灶[做顿晚饭](docs/STOVE.md)。

| 去处 | 你会碰到什么 |
| --- | --- |
| [街面与楼内](docs/TOWER.md) | 24 个街区、144 处街面地点。其中 8 栋楼可以逐层走访，一共 40 层。有些门只认工牌或回单。 |
| [招工纸](docs/SHIFTS.md) | 25 个岗位，从北岸量规复检到 A·1 学院夜间巡逻。报名、赶路、交接、工序和签退都要花时间。 |
| [酒吧短工](docs/SHIFTS.md#酒吧短工) | 沿河老城和新湾中心的两间酒吧每晚各收三张单。坐下点一杯，或系上围裙，按客人口味调制 15 款鸡尾酒。 |
| [菜篮与货厢](docs/PANTRY.md) | 677 种商超商品，分布在不同货架与配送渠道。寄售车场另有 [20 台二手车](docs/GARAGE.md)等人约看。 |
| [街坊与书架](docs/STUDY.md) | 144 名街坊里，86 人有一段短遇，43 人带着托付，15 人有多次相遇的故事。西山图书馆有 375 篇馆藏。翻翻书里夹的旧停车票，看看背面写着哪条路。 |
| [天气与城市](docs/GRID.md) | 同一场寒潮会影响道路、供电、来货和工价。常规事件有 80 个版本，另有 24 种持续变化。每局只会遇到其中一部分。 |
| [上南泽电台](docs/OST.md) | 10 个频道、81 首曲目，合计约 4 小时 16 分钟。按 R 打开电台，可自己选台，也可以让音乐跟着行程变。 |

## Roadmap

### 接下来的计划

| 版本 | 重点 | 目标 |
| --- | --- | --- |
| 后续版本 | 车辆改装 | 把薄壁短厢的自由布置扩展到更多车型，细化供暖、保温和通风对油电开销与睡眠的影响。 |
| V0.3.0 | 数值、机制与城市设计 | 调整街区功能、通勤、岗位和物价的联动。用多组百日模拟检验不同谋生方式与寒潮下的生存难度。 |
| V0.4.0 | 文本与文献 | 精简操作说明，把线索放进票据、街谈和手机消息。补充馆藏与预报的研究依据，标明来源和适用范围。 |

### 已发布版本

| 版本 | 重点 | 变化 |
| --- | --- | --- |
| [**V0.2.2**](https://github.com/2youg1/BRRnB/releases/tag/v0.2.2) | 今晚睡货厢里 | [站前百货](docs/BEDDING.md)新增 51 款寝具与墙材。床垫影响睡醒后的感受，被芯有了厚薄和干湿之分。两类墙材都要铺满四壁，潮湿时可以揭开下沿排水。 |
| [**V0.2.1**](https://github.com/2youg1/BRRnB/releases/tag/v0.2.1) | 给尾门留条路 | 在[薄壁短厢](docs/CARGO.md)里打开工具袋，挪床铺、安层板、接线管。白天推货笼，夜里铺床，车里的东西都留在你放下的地方。修复卖出初始车后交割联打不开的问题。 |
| [**V0.2.0**](https://github.com/2youg1/BRRnB/releases/tag/v0.2.0) | 零点前我都在 | 公寓门口的双人通话、[问津](docs/HANDSET.md)表情和申诉邮件。让大白龙陪你试走[第一夜](docs/PLAY.md)，也能随时跳过。街角多了[自提柜](docs/PICKUP.md)，车载电台里有了[夜泊](docs/AIRWAVE.md)。 |
| [**V0.1.4**](https://github.com/2youg1/BRRnB/releases/tag/v0.1.4) | 从早市到避寒站 | 卖车后可以搭[公交](docs/TRANSIT.md)出行。早市买菜，共享灶开饭。白天在银行、诊所和劳务邮局办事，逛旧货摊或到东站刮票。傍晚沿[海堤拍照](docs/HIKE.md)，降温前去[避寒站](docs/HAVEN.md)查供暖、领床位。修复了旅店空屏和地图重影，货运停车后能直接看见交接物件。 |
| V0.1.3 | 驾驶、装卸与街区生活 | 看镜开车，在街口下车进店。亲手装卸签收、倒车入位、加油充电和试驾换车，也能住店、接修车和洗护短工、到渔港掌勺，或在夜班吧台调酒。 |
| V0.1.2 | 体感、问路与手机布局 | 在地图上点开体感就能吃喝或休息。问津可以查店名、标路线，小屏上把图层和缩放等工具收进「更多」。 |
| V0.1.1 | 停车、睡眠与日常开销 | 付不起泊位费时可以应急留宿，欠费留车后能步行接活。睡眠按周期恢复，新增烟摊、两家酒吧和设置里的「放弃本局」。 |
| V0.1.0 | 游戏整体框架 | 从离职当天玩到第 100 天。打工、补给、停车、车宿和手机服务共用一条时间线，支持自动存档、备份分享、世界种子与多种结局。 |

## 一起做上南泽

[讨论灵感](https://github.com/2youg1/BRRnB/discussions) · [反馈问题](https://github.com/2youg1/BRRnB/issues/new/choose) · [贡献指南](.github/CONTRIBUTING.md)

一个人做不完这座城，我想请大家一起把它补全。你上过的夜班、一张看不懂的工资单，或是一场让你改变计划的降温，都可以写进讨论区。哪怕只有一个细节也欢迎。

[代码结构与机制索引](docs/ARCHITECTURE.md) · [界面与文案](docs/INTERFACE.md) · [项目约定](AGENTS.md) · [素材与许可](docs/PROVENANCE.md)

<details>
<summary><b>开发、模拟与打包命令</b></summary>

| 要做什么 | 命令 |
| --- | --- |
| 格式化或检查排版 | `bun run fmt` 或 `bun run fmt:check` |
| 类型、目录、忽略规则与代码质量 | `bun run check` 和 `bun run lint` |
| 模拟回归，或只跑一个模块 | `bun run test` 或 `node tools/charging-test.ts` |
| 无界面模拟两个冬天 | `node tools/season-study.ts --seeds=上南泽 --policies=prepared,frugal --restoreEvery=1` |
| [跨版本回放](docs/REPLAY.md) | `bun run replay`，`bun run build:test` 后用 `bun run replay:browser` 和 Chromium 对照 |
| 网页操作与自动保存 | `bun run build:test` 后运行 `bun run browser`，需要 Python Playwright 和 Chromium |
| 全套检查与构建 | `bun run verify` |
| 运行本机启动器 | `bun run build:native` 后执行 `./dist/BRRnB` |
| 打包给本地试玩 | `bun run package` 在 `exports/` 生成离线包、对应源码和校验值 |
| 打包 Bun 启动器 | `bun run package:npm` 生成启动包，见 [Bun 启动器](docs/NPM.md) |

</details>

网页使用 Solid 与 Bun 构建。原生启动器只提供本机网页服务，游戏在浏览器中运行。原创源码按 [MPL-2.0](LICENSE) 提供，图片、音乐、字体及第三方依赖的使用范围见 [NOTICE](NOTICE) 与[资产登记](docs/PROVENANCE.md)。
