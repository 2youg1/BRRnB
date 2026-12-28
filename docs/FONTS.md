# BRR&B · 随附字体

游戏随包提供六个 WOFF2，共 5,858,564 字节。游戏设置里的「制作与原声」按上游字体名署名。网页通过[基础样式](../game/base.css)和[印刷样式](../game/print.css)声明本地字体，离线即可使用。

## 字体与版本

| 上游名称与版本 | 网页字体族及文件 | 字重 | 码位数 | 字节 |
|---|---|---:|---:|---:|
| 缝合像素 12px 比例字宽简中版 2026.11.10 | [Fusion Pixel SC](../game/fonts/fusion-pixel-sc.woff2) | 400 | 38,213 | 958,664 |
| Noto Sans SC 2.004-H2 | [Beicang Sans](../game/fonts/beicang-sans.woff2) | 100–900 | 7,903 | 2,057,900 |
| Noto Serif SC 2.003-H1 | [Zeyin Serif](../game/fonts/zeyin-serif.woff2) | 200–900 | 7,907 | 2,782,068 |
| IBM Plex Mono SemiBold 2.3 | [Zeyin Mono](../game/fonts/zeyin-mono.woff2) | 600 | 194 | 15,156 |
| 站酷庆科黄油体 1.000 | [Beigang Sign](../game/fonts/beigang-sign.woff2) | 400 | 196 | 32,712 |
| 八丁饰尾体 16 1.1.1 | [River Dot](../game/fonts/river-dot.woff2) | 400 | 278 | 12,064 |

缝合像素用于短标题和菜单。Beicang Sans 排正文，Zeyin Serif 排随车本、收据和原声短笺，Zeyin Mono 排时间和数字。Beigang Sign 与 River Dot 是随包的招牌和点阵字子集，收字有限。码位数取自各文件的 Unicode 字符映射，不能直接当作汉字数。缺字由后续字体或系统字体补足。

## 来源与声明

九份随附声明均收在 `game/fonts/`，声明所载许可为 SIL Open Font License 1.1。各文件保留原文，具体版权及保留字体名见对应声明。

- **缝合像素**由 TakWolf 制作。取自[发布版 2026.11.10](https://github.com/TakWolf/fusion-pixel-font/releases/tag/2026.11.10) 的 [12 像素比例字宽 WOFF2 包](https://github.com/TakWolf/fusion-pixel-font/releases/download/2026.11.10/fusion-pixel-font-12px-proportional-ttf.woff2-v2026.11.10.zip)。原包文件 `fusion-pixel-12px-proportional-zh_hans.ttf.woff2` 只改文件名，内部名称和字形沿用原包。四份声明为 [Fusion Pixel](../game/fonts/FusionPixel-OFL.txt)、[Ark Pixel](../game/fonts/ArkPixel-OFL.txt)、[Cubic 11](../game/fonts/Cubic11-OFL.txt) 和 [Galmuri](../game/fonts/Galmuri-LICENSE.txt)。
- **Noto Sans SC** 取自 [Google Fonts 目录](https://github.com/google/fonts/tree/main/ofl/notosanssc)，原包[字体元数据](https://raw.githubusercontent.com/google/fonts/main/ofl/notosanssc/METADATA.pb)对应 [Noto CJK 修订](https://github.com/notofonts/noto-cjk/tree/523d033d6cb47f4a80c58a35753646f5c3608a78)。[随附声明](../game/fonts/NotoSansSC-OFL.txt)列出 Adobe 和保留字体名 Source。
- **Noto Serif SC** 的字体内部保留 Adobe 2017–2024 版权记录。[随原字体取得的许可文本](../game/fonts/NotoSerifSC-OFL.txt)列出 Google Inc. 2012，两条记录分别保留。
- **IBM Plex Mono SemiBold** 的字体内部列出 IBM、Bold Monday 及设计者 Mike Abbink、Paul van der Laan 和 Pieter van Rosmalen。[随附声明](../game/fonts/IBMPlexMono-OFL.txt)列出 IBM 及保留字体名 Plex。
- **站酷庆科黄油体**的字体记录列出 ZCOOL 和设计者 Zheng Qingke。[随附声明](../game/fonts/ZCOOLQingKeHuangYou-OFL.txt)注明 ZCOOL QingKe HuangYou 项目作者及[项目出处](https://github.com/googlefonts/zcool-qingke-huangyou)。
- **八丁饰尾体 16** 的原始字体族名为 `BaDingShiWeiTi 16`。[随附声明](../game/fonts/BaDingShiWeiTi-OFL.txt)分别列出 yzdnn、Keitarou Hiraki（Font Silo）及自家製フォント工房。

## 子集与核查

除缝合像素外，五个字体文件均从原始 TTF 用 FontTools 裁切并改名，压缩成 WOFF2。保留来源字体支持的布局功能、名称语言、版权、设计者和许可记录。改名涉及字体族、完整名称、唯一标识和 PostScript 名称等字段，网页使用表内的项目字体族名。

- 两款中文正文字体的候选字符包括 GB 2312 有效字符、制作时界面源码用字及 U+0020–00FF、U+2000–206F、U+2100–22FF、U+3000–303F、U+FF00–FFEF。更新文字后可用 FontTools 的 `getBestCmap()` 对照新增字符。81 首曲名与短笺均在两款正文字体的映射范围内。
- 等宽字体取拉丁字符、数字及金额和温度符号。两款装饰字体只取短标题、招牌和票据用字及有限拉丁字符。
- 浏览器验收见 [tools/web-test.py](../tools/web-test.py) 的 `test_city`。它逐个加载六个字体族，检查本地文件可读。字体实际显示还取决于样式选择和字符覆盖范围。

以下校验值用于识别这批原件与成品。上游主分支可能更新，替换字体时需一并核对内部名称、版本和随附声明。

| 文件 | SHA-256 |
|---|---|
| Noto Sans SC 原始 TTF | `a3041811a78c361b1de50f953c805e0244951c21c5bd412f7232ef0d899af0da` |
| Noto Serif SC 原始 TTF | `050080d9255a86808f2945bffac582b31ef32bc36411ce29563b4961670c66f9` |
| IBM Plex Mono SemiBold 原始 TTF | `d3c38e55c78f5b0f28009fddba4834ec503278936a5986032424c9bd2d23aa46` |
| ZCOOL QingKe HuangYou 原始 TTF | `54f0c0df4308cd74cd0f2fd3494ae054dbc4a1fd6fa7d71f4807eb4cdd8b4136` |
| BaDingShiWeiTi 16 原始 TTF | `c676befbae2ed743b4b05805896ed8dea80a15031da61efb8a75ee46d8e38088` |
| beicang-sans.woff2 | `12aad787f6e4f24064f7e4107c814c90b6d9ad8550b64d151c501872ce7b3fbb` |
| beigang-sign.woff2 | `37b494328abb9b36a2592368c06522a9b19f64702a1abce397862b7bb20d6747` |
| fusion-pixel-sc.woff2 | `36af87a9bfee40173d7eff551558f02258a98304b1ec74dab4773e9931682fc7` |
| river-dot.woff2 | `c91fa1b74743a8c2b320929bf702ffdcf954144e010874faebc6c956a5f37301` |
| zeyin-mono.woff2 | `8ba2c998f2b80698b974e2b472a3bd64c1ef924d3e4a25518ff30fde97a374d8` |
| zeyin-serif.woff2 | `91e40bd79c0afaeaf2ed5d77220e1889d4d45a6cc27b63959c93c4ba9204f26f` |
