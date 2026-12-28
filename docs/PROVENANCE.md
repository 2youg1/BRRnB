# 许可与资产来源

## 自有部分

原创项目代码以 [MPL-2.0](../LICENSE) 分发。在 [NOTICE](../NOTICE) 明确范围，在原创源码目录旁保留独立 LICENSE 声明，随拆分与打包携带。源文件内不写注释。Mozilla 的 Exhibit A 允许将不适合放在个别源码文件中的通知安置在收件人通常会寻找的位置。单独转发源码时也要带上相应声明。

发布前确认下列事项。

- 可修改的 MPL 源码与修改按协议提供。若发行可执行形式，应向接收人说明如何取得相应版本的源代码，保留可用入口，不能以额外条款限制其源码权利。记录发行版本、构建和源版本的对应关系。
- 不删除第三方必须保留的通知。优先外部依赖与独立声明目录，避免把供应商源码改写进原创文件。规则数据、软件专用文档和第一方代码的范围见 NOTICE。对后续第三方美术、字体、音乐和音效不推定许可。
- 每个新增资产登记：本地路径、作者、原始链接、下载版本或日期、具体许可及证据、修改、允许原文件再分发的范围、署名位置和可替换方案。只有“可商用”不足以判定可以把源资产提交进公开仓库。
- 未获得公开再分发权的内容不得成为干净构建的必需件。样例关卡先提供能完成测试的自制几何与材料。没有复制参考游戏的源代码或资产。

### 来源与原条款

- [Mozilla Public License v2.0](https://www.mozilla.org/en-US/MPL/2.0/)，§§1.4、1.7、1.10、3.1–3.4、Exhibit A；[FAQ](https://www.mozilla.org/en-US/MPL/2.0/FAQ/)，Q18、Q22、Q25。根目录正文取自 [Mozilla 官方纯文本](https://www.mozilla.org/media/MPL/2.0/index.f75d2927d3c1.txt)。
- [SPDX 标识 MPL-2.0](https://spdx.org/licenses/MPL-2.0.html)。本项目未另行附加 Exhibit B 的不兼容声明。

## 引擎候选

此处仅登记候选，交接包不含它们的代码。选型后按实际锁定版本、构建产物和分发形式重新核对。

| 候选 | 核对点 |
| --- | --- |
| Three.js | [MIT 原文](https://github.com/mrdoob/three.js/blob/dev/LICENSE) 与 [WebGPURenderer](https://threejs.org/docs/pages/WebGPURenderer.html)。保留分发所需通知，确认实际使用 WebGPU 还是 WebGL 2 回退。 |
| Godot | [引擎许可](https://godotengine.org/license/) 与 [渲染方式](https://docs.godotengine.org/en/stable/tutorials/rendering/renderers.html)。引擎为 MIT，分发引擎二进制时保留许可与所需第三方通知。 |
| Unreal | [Epic EULA](https://www.unrealengine.com/eula/unrealengine)，核对记录为 2026-12-10 版 §§1–6、8(a)、9。自有游戏代码与 Epic Code、Modified Code 区分。调用或链接本身不当然使自有代码成为 Modified Code。不能把 Epic 的内容改称 MPL；核对具体版本适用协议、修改、插件、组合、署名及发行义务。未完成分离审查前不把引擎源码纳入公共包，也不把其视为与 MPL 自动兼容或绝对排斥。 |

## 美术候选

- [Quaternius · Ultimate Buildings Pack](https://quaternius.com/packs/ultimatetexturedbuildings.html)，页面列 CC0。可先验证比例和模块，记录实际下载内容。
- [Polyfork · Contemporary Tokyo Downtown](https://polyfork.dev/kit/contemporary-tokyo-downtown-da1b75) 与 [Box Delivery Truck](https://polyfork.dev/asset/box-delivery-truck-4b4d0a)。逐项核对网格与生成源码的不同条款，不将下载包整体按网格许可分发。检查净尺寸、门轴和货厢内面。
- [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 与 [CC0](https://creativecommons.org/publicdomain/zero/1.0/)。如使用要求署名的资产，登记作者、来源、许可与修改。替换商标及不适合本作的可识别招牌。

**原始 0.1 交接包登记**　交接包中的界面试样只用系统字体、样式和自绘几何，检查脚本只用 Python 标准库。没有下载或打包以上候选美术、引擎与音频。第三方许可正文是项目要求随附的法律文件。

## 0.2 试玩版实际使用的文件

- 游戏逻辑、SVG 地标、像素街景组件、车厢、界面与调频噪声均在本项目中编写，浏览器原生运行。使用者提供的设计与基线保留在项目内。运行时没有第三方脚本、地图瓦片或在线字体。
- 场景用 OpenAI 图像生成工具按本项目描述新绘。[标题与结尾](../game/art/title.png)、[三号公寓](../game/art/home.png)、[工位](../game/art/office.png)、[城区](../game/art/city.png)、[外港](../game/art/outer.png) 为 PNG。三号公寓借用用户指定的下北泽建筑意象，门牌、地理与环境均为虚构。无需实地定位。地图、角色和楼房不引用电影或其他游戏素材。可用同构图美术替换，按需同步热点和车流坐标。
- [原声与片头](OST.md)由 Sound 按原创器乐要求生成。[创作说明](../fixtures/score.json)与曲目 ID 对应，MP3 版本用于本次交付。原始 WAV 独立保存。替换时同步播放列表、标题和时长。无第三方录音采样或外部音乐链接。
- [字体来源与声明](FONTS.md)包括 Fusion Pixel 和 Noto Sans SC 衍生子集的许可、原作者、版本和修改说明。字体包内部旧代号 Beicang Sans 只作为字体族名。改动字体时保留各自声明。
- 源码声明和字体许可各自适用。生成的场景与音乐另行登记，未给它们附加 MPL 或公共领域声明。本次为项目内测交付。公开发行前另核对生成服务适用条款、素材分发范围、音频相似性及署名。

## 0.3 内测构建

原声继承 0.2 的 50 首游戏曲和独立片头。角色和城市场景使用 OpenAI 图像生成工具为本项目绘制。享平的[六格状态肖像](../game/art/xiangping.png)参考委托人提供的照片。照片原件未附入游戏。其他人物使用[人物图集](../game/art/neighbors.png)或所在地点的街景局部。四幅分区图分别为[中心](../game/art/city.png)、[近郊](../game/art/outer.png)、[北线](../game/art/north.png)与[海湾](../game/art/coast.png)。[街景组件](../game/avenue.js)从六幅街景图集选取当地画面，叠加行人、灯光、天气与点击位置。片头、工厂、公寓仍为项目自绘场景。人物肖像、场景和音乐用于本次内部试玩。公开发行前仍需核实肖像授权、生成素材的使用条件和音频内容。

编译版本见 [package.json](../package.json) 和 [bun.lock](../bun.lock)。Solid、Signals、Web、Seroval 和 Seroval Plugins 的声明由[构建步骤](../tools/build.ts)复制到发行包 licenses 目录。Linux AOT 宿主随附 [Bun 声明](../native/BUN-LICENSE.md)。
