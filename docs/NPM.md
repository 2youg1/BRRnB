# BRR&B · Bun 启动器

安装 [Bun 1.5 或更新版本](https://bun.com/)后运行以下命令。

```sh
bunx @2youg1/brrnb
```

首次运行会从 [GitHub Releases](https://github.com/2youg1/BRRnB/releases)下载与 npm 包同版本的试玩包，校验后将网页文件存入系统缓存，再打开浏览器。之后直接读取该版本缓存。端口为 `127.0.0.1:32030`，与原生启动器共用同一浏览器存档。游戏期间保持终端运行，按 Ctrl+C 退出。

- `bunx @2youg1/brrnb@0.1.0` 启动指定版本。
- `bunx @2youg1/brrnb --no-open` 启动后手动打开终端给出的网址。
- `bunx @2youg1/brrnb --version` 查看启动器版本。

维护者可以在源码根目录运行 `bun run package:npm`，在 `exports/` 生成 `2youg1-brrnb-版本号.tgz`。确认同版本 GitHub Release 的试玩 ZIP、源码 ZIP 和 SHA-256 清单已公开，再运行 `bun publish ./exports/2youg1-brrnb-版本号.tgz --access public`。

[试玩操作与存档](https://github.com/2youg1/BRRnB/blob/main/docs/PLAY.md) · [源码](https://github.com/2youg1/BRRnB) · [素材与许可](https://github.com/2youg1/BRRnB/blob/main/docs/PROVENANCE.md)
