# 《空车》界面字体

两款字体随游戏离线分发，合计 3,016,564 字节。字体和原始许可文件放在 `game/fonts/`。启动时无需访问字体服务。两组字体均按各自随附的 SIL Open Font License 1.1 保留授权和版权声明，项目源码的 MPL 声明不替代这些文件。

## 短标题与菜单

[缝合像素字体](https://github.com/TakWolf/fusion-pixel-font) 由 TakWolf 制作。选用 [2026.11.10 发布版](https://github.com/TakWolf/fusion-pixel-font/releases/tag/2026.11.10) 的 [12 像素比例字宽 WOFF2 包](https://github.com/TakWolf/fusion-pixel-font/releases/download/2026.11.10/fusion-pixel-font-12px-proportional-ttf.woff2-v2026.11.10.zip)。从压缩包取出 `fusion-pixel-12px-proportional-zh_hans.ttf.woff2`，只改文件名为 [fusion-pixel-sc.woff2](../game/fonts/fusion-pixel-sc.woff2)，字形和内部名称保持原样。

网页用 `Fusion Pixel SC` 指代这款字。常规字重为 400。主菜单和较短的弹窗标题建议用 24 像素，让一个设计像素对应两个界面像素。在空间有限的手机屏幕上，应优先保证标题完整和操作按钮可见。标题下方的说明切换为常规黑体。

原包的四份声明分别保留在 [Fusion Pixel](../game/fonts/FusionPixel-OFL.txt)、[Ark Pixel](../game/fonts/ArkPixel-OFL.txt)、[Cubic 11](../game/fonts/Cubic11-OFL.txt) 和 [Galmuri](../game/fonts/Galmuri-LICENSE.txt)。后面三份来自同一发布包的 `LICENSES` 目录。

## 正文、收据与手机

[Beicang Sans](../game/fonts/beicang-sans.woff2) 是本游戏从 Noto Sans SC 制作的简体中文可变字体子集。原字体来自 Google Fonts 的 [Noto Sans SC 目录](https://github.com/google/fonts/tree/main/ofl/notosanssc)，版本 2.004-H2。上游 [字体元数据](https://raw.githubusercontent.com/google/fonts/main/ofl/notosanssc/METADATA.pb) 指向 [Noto CJK 的对应修订](https://github.com/notofonts/noto-cjk/tree/523d033d6cb47f4a80c58a35753646f5c3608a78)。版权归属见 [原包许可](../game/fonts/NotoSansSC-OFL.txt)，其中保留了 Adobe 的声明。

正文建议 15–16 像素，字重 400。小标题和金额可以用 600–700。字重轴保留 100–900。补字顺序可继续使用本机的微软雅黑、苹方、Noto Sans CJK SC 和通用 `sans-serif`，尤其是装饰符号与以后增补的文本。

## 重建与验收

1. 从 [Google Fonts 下载原始可变 TTF](https://raw.githubusercontent.com/google/fonts/main/ofl/notosanssc/NotoSansSC%5Bwght%5D.ttf)，并保留同目录 [OFL.txt](https://raw.githubusercontent.com/google/fonts/main/ofl/notosanssc/OFL.txt)。本次输入的 SHA-256 为 `a3041811a78c361b1de50f953c805e0244951c21c5bd412f7232ef0d899af0da`。上游主分支可能更新，更新来源时重新核对版本和声明。
2. 使用 FontTools 4.61.1 和 Brotli 1.2.0。字符集取 GB 2312 有效字符、`game/` 顶层 HTML、JS、CSS 中出现的字符，以及 U+0020–00FF、U+2000–206F、U+2100–22FF、U+3000–303F、U+FF00–FFEF。仅打包原字体支持的码位。保留布局功能、名称语言、版权、设计者和许可记录。
3. 通过 `fontTools.subset` 裁剪后，在名称记录 1、3、4、6、16、25 中把 `Noto Sans SC` 和 `NotoSansSC` 分别替换为 `Beicang Sans` 和 `BeicangSans`。采用 WOFF2 压缩，保持原有字形轮廓。重新修改文案后可按相同步骤补字。
4. 本次用 FontTools 读回，两款成品的 Unicode 映射分别为 38,213 和 7,903 个码位。抽查当时的游戏源码，简体中文均有对应字形。装饰符号如 ✦ 依赖系统回退。通过本地 HTTP 加载两款 WOFF2，在 Chromium 中确认字体均加载成功，抽看菜单、地名、正文、金额、负温度及粗体对话。

| 成品 | SHA-256 |
| --- | --- |
| fusion-pixel-sc.woff2 | `36af87a9bfee40173d7eff551558f02258a98304b1ec74dab4773e9931682fc7` |
| beicang-sans.woff2 | `12aad787f6e4f24064f7e4107c814c90b6d9ad8550b64d151c501872ce7b3fbb` |
