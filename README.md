<h1 align="center">BRR&amp;B</h1>
<p align="center"><b>上南泽市　·　2030 年冬　·　客满</b></p>

![傍晚的上南泽，享平在货厢门口捧着一杯热饮，远处的高架桥已经亮灯](game/art/title.png)

<p align="center">
  <a href="docs/PLAY.md">第一夜</a>　·
  <a href="docs/ATLAS.md">街区图</a>　·
  <a href="docs/OST.md">上南泽电台</a>　·
  <a href="#roadmap">Roadmap</a>　·
  <a href="docs/ARCHITECTURE.md">开发索引</a>
</p>

> 还剩半片吐司，回来再吃。

享平出门时还在担心迟到。等他抱着纸箱回家，公寓已经换了锁。

**一辆车，过完一百天。** 白天拉货，晚上铺床。要接最后一趟远单，得先把被子收起来。送完货才发现，洗衣店早就不收客了。好在车载电台还有信号。

BRR&B 是一款中文单人城市生存经营游戏，可以离线玩。游戏内的订阅、配送和问答都在本机模拟，只花游戏里的钱。

## 在本地玩

拿到试玩包后完整解压，打开「开始游戏.html」。Linux x64 也可以在解压目录运行 `./BRRnB`，把旁边的 `web/` 目录留在原位。键位和第一天的操作见[第一夜](docs/PLAY.md)。

从源码开始，需要 Bun 1.5、Node.js 24 和 Python 3.12。在仓库根目录执行以下命令。

```sh
bun install --frozen-lockfile
bun run build
```

然后打开[开始游戏.html](开始游戏.html)。浏览器限制本地文件时，可运行 `python3 -m http.server 8000 --bind 127.0.0.1 --directory dist/web`，访问 [127.0.0.1:8000](http://127.0.0.1:8000/)。

**把这个冬天交给朋友。** 在设置里选「分享副本」，把下载的 JSON 发给对方，对方用「载入存档」接着玩。副本略去问津对话。给自己留档用「完整备份」。只想从相同的第一天各自出发，就复制世界种子，约好相同的开局存款和补偿。

## 这座城里有什么

| 去处 | 你会碰到什么 |
| --- | --- |
| [街面与楼内](docs/TOWER.md) | 24 个街区、144 处街面地点。其中 8 栋楼可以逐层走访，一共 40 层。有些门只认工牌或回单。 |
| [招工纸](docs/SHIFTS.md) | 25 个岗位，从北岸量规复检到 A·1 学院夜间巡逻。报名、赶路、交接、工序和签退都要花时间。 |
| [菜篮与货厢](docs/PANTRY.md) | 664 种商超商品，分布在不同货架与配送渠道。寄售车场另有 [20 台二手车](docs/GARAGE.md)等人约看。 |
| [街坊与书架](docs/INTERFACE.md) | 144 名街坊里，86 人有一段短遇，43 人带着托付，15 人有多次相遇的故事。西山图书馆有 375 篇馆藏。 |
| [天气与城市](docs/GRID.md) | 同一场寒潮会影响道路、供电、来货和工价。常规事件有 80 个版本，另有 24 种持续变化。每局只会遇到其中一部分。 |
| [上南泽电台](docs/OST.md) | 10 个频道、81 首曲目，合计约 4 小时 16 分钟。按 R 换台，或让电台跟着时间和地点选曲。 |

## Roadmap

| 版本 | 重点 | 目标 |
| --- | --- | --- |
| **V0.1.0 · 当前** | 游戏整体框架 | 从离职当天玩到第 100 天。打工、补给、停车、车宿和手机服务共用一条时间线，支持自动存档、备份分享、世界种子与多种结局。 |
| V0.2.0 | 车辆改装 | 让床铺、储物和载货争用车厢空间。细化内饰、供暖、保温与通风，让改装影响油电开销和睡眠。 |
| V0.3.0 | 数值、机制与城市设计 | 调整街区功能、通勤、岗位和物价的联动。用多组百日模拟检验不同谋生方式与寒潮下的生存难度。 |
| V0.4.0 | 文本与文献 | 精简操作说明，把线索放进票据、街谈和手机消息。补充馆藏与预报的研究依据，标明来源和适用范围。 |

## 继续开发

[项目约定](AGENTS.md) · [代码结构与机制索引](docs/ARCHITECTURE.md) · [界面验收](docs/INTERFACE.md) · [素材与许可](docs/PROVENANCE.md)

| 要做什么 | 命令 |
| --- | --- |
| 格式化或检查排版 | `bun run fmt` 或 `bun run fmt:check` |
| 类型、目录、忽略规则与代码质量 | `bun run check` 和 `bun run lint` |
| 模拟回归，或只跑一个模块 | `bun run test` 或 `node tools/charging-test.js` |
| 无界面模拟两个冬天 | `node tools/season-study.js --seeds=上南泽 --policies=prepared,frugal --restoreEvery=1` |
| 网页操作与自动保存 | 构建后运行 `bun run browser`，需要 Python Playwright 和 Chromium |
| 全套检查与构建 | `bun run verify` |
| 运行本机启动器 | `bun run build:native` 后执行 `./dist/BRRnB` |
| 打包给本地试玩 | `bun run package` 在 `exports/` 生成离线包、对应源码和校验值 |

网页使用 Solid 与 Bun 构建。原生启动器只提供本机网页服务，游戏在浏览器中运行。原创源码按 [MPL-2.0](LICENSE) 提供，图片、音乐、字体及第三方依赖的使用范围见 [NOTICE](NOTICE) 与[资产登记](docs/PROVENANCE.md)。
