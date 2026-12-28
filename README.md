# HOME SOLD SEPARATELY

上南泽，2030 年冬。享平出门时还在担心迟到。等他抱着纸箱回家，公寓已经换了锁。

接下来的 100 天，车后面既要铺床，也要装货。一趟远单赚得多，回来还得有油、有力气卸车，赶得上洗衣店收最后一批湿被子。

## 在本地玩

拿到试玩包，完整解压后双击「开始游戏.html」。存档随浏览器和打开位置保存，移动前从设置导出。键位和开局见[第一夜](docs/PLAY.md)。

从源码运行，在根目录执行以下命令，再打开[开始游戏.html](开始游戏.html)。开发环境使用 Bun 1.5、Node.js 24、Python 3.12。

```sh
bun install --frozen-lockfile
bun run build
```

## 继续开发

[项目约定](AGENTS.md) · [代码结构与机制索引](docs/ARCHITECTURE.md) · [界面验收](docs/INTERFACE.md) · [素材与许可](docs/PROVENANCE.md)

| 要做什么 | 命令 |
| --- | --- |
| 使用 Bun 格式化或仅检查排版 | `bun run fmt` 或 `bun run fmt:check` |
| 类型、目录、忽略规则与代码质量 | `bun run check` 和 `bun run lint` |
| 模拟回归，或只跑一个模块 | `bun run test` 或 `node tools/credit-test.js` |
| 网页操作与自动保存 | 构建后运行 `bun run browser`，需要 Python Playwright 和 Chromium |
| 串行跑完上述检查 | `bun run verify` |
| 在本机试用原生启动器 | `bun run build:native` 后执行 `./dist/HomeSoldSeparately` |
| 打包给本地试玩 | `bun run package` 在 `exports/` 生成离线包、对应源码与校验值 |

试玩期间游戏不需要联网。原生启动器只提供本机网页服务，浏览器执行游戏。原创源码按 [MPL-2.0](LICENSE) 提供。
