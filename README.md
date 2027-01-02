<h1 align="center">BRR&amp;B</h1>

<p align="center"><b>一辆车，过完一百天。</b><br>中文单人城市生存经营游戏　·　免费游玩　·　支持在线和离线</p>

<p align="center">
  <a href="https://github.com/2youg1/BRRnB/releases/latest"><img src="https://img.shields.io/github/v/release/2youg1/BRRnB?label=Release&amp;color=c86d30" alt="最新发行版"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/source-MPL--2.0-306276" alt="原创源码许可 MPL-2.0"></a>
  <a href="https://www.npmjs.com/package/@2youg1/brrnb"><img src="https://img.shields.io/npm/v/@2youg1/brrnb" alt="npm 启动器版本"></a>
  <a href="https://deepwiki.com/2youg1/BRRnB"><img src="https://deepwiki.com/badge.svg" alt="Ask DeepWiki"></a>
</p>

<p align="center">
  <a href="https://2youg1.github.io/BRRnB/"><b>在线玩</b></a>　·
  <a href="#在本地玩">下载离线版</a>　·
  <a href="docs/PLAY.md">第一夜</a>　·
  <a href="docs/ATLAS.md">街区图</a>　·
  <a href="docs/OST.md">上南泽电台</a>　·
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

## 在线玩

[打开上南泽](https://2youg1.github.io/BRRnB/)，用现代浏览器就能玩，车厢优先使用 WebGL 2，不可用时自动切换平面画面。网页版跟随最新正式版，图片、车厢和电台会随游玩加载，途中请保持联网。第一次出门可以跟着[享平的第一夜](docs/PLAY.md)熟悉操作。

进度自动保存在当前浏览器里。清除网站数据、换设备或切换到离线版前，先在「游戏设置」下载[完整备份](#存档与分享)。隐私窗口关闭后可能丢失进度。

## 在本地玩

从 [GitHub Releases](https://github.com/2youg1/BRRnB/releases/latest) 的 **Assets** 下载 `BRRnB-版本号.zip`，完整解压后再启动。带 `-Source` 的压缩包供开发者使用。

| 设备 | 启动方法 |
| --- | --- |
| Windows、macOS、Linux | 双击「开始游戏.html」，使用现代浏览器。 |
| Linux x64 启动器 | 在解压目录运行 `./BRRnB`，保留旁边的 `web/` 目录。 |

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

[货厢和装卸](docs/CARGO.md)优先使用 WebGL 2；不支持时仍可用平面画面完成操作。

构建完成后打开[开始游戏.html](开始游戏.html)。如果浏览器限制本地文件，运行 `python3 -m http.server 8000 --bind 127.0.0.1 --directory dist/web`，再访问 [127.0.0.1:8000](http://127.0.0.1:8000/)。

</details>

### 存档与分享

游戏只有一个当前存档，在线版、离线版和启动器通常各存一份。换版本前请保留备份，旧版可能读不了新进度。遇到保存提示或需要恢复时，见[存档说明](docs/SAVES.md)。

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

接下来会把自由布置扩展到更多车型，调整街区、通勤与生计的关系，也会把更多线索写进票据和街谈。各版下载见 [Releases](https://github.com/2youg1/BRRnB/releases)。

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
| 构建[网页版](docs/ARCHITECTURE.md#github-pages) | `bun run build:pages`，终端会显示网站目录 |
| 运行本机启动器 | `bun run build:native` 后执行 `./dist/BRRnB` |
| 打包给本地试玩 | `bun run package` 在 `exports/` 生成离线包、对应源码和校验值 |
| 打包 Bun 启动器 | `bun run package:npm` 生成启动包，见 [Bun 启动器](docs/NPM.md) |

</details>

网页使用 Solid 与 Bun 构建。原生启动器只提供本机网页服务，游戏在浏览器中运行。原创源码按 [MPL-2.0](LICENSE) 提供，图片、音乐、字体及第三方依赖的使用范围见 [NOTICE](NOTICE) 与[资产登记](docs/PROVENANCE.md)。
