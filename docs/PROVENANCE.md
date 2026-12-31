# 许可与资产来源

## 自有部分

原创项目代码以 [MPL-2.0](../LICENSE) 分发。在 [NOTICE](../NOTICE) 明确范围，在原创源码目录旁保留独立 LICENSE 声明，随拆分与打包携带。源文件内不写注释。Mozilla 的 Exhibit A 允许将不适合放在个别源码文件中的通知安置在收件人通常会寻找的位置。单独转发源码时也要带上相应声明。

发布前确认下列事项。

- 可修改的 MPL 源码与修改按协议提供。若发行可执行形式，应向接收人说明如何取得相应版本的源代码，保留可用入口，不能以额外条款限制其源码权利。记录发行版本、构建和源版本的对应关系。
- 不删除第三方必须保留的通知。优先外部依赖与独立声明目录，避免把供应商源码改写进原创文件。规则数据、软件专用文档和第一方代码的范围见 NOTICE。对后续第三方美术、字体、音乐和音效不推定许可。
- 每个新增资产登记：本地路径、作者、原始链接、下载版本或日期、具体许可及证据、修改、允许原文件再分发的范围、署名位置和可替换方案。只有“可商用”不足以判定可以把源资产提交进公开仓库。
- 未获得公开再分发权的内容不得成为干净构建的必需件。

### 来源与原条款

- [Mozilla Public License v2.0](https://www.mozilla.org/en-US/MPL/2.0/)，§§1.4、1.7、1.10、3.1–3.4、Exhibit A；[FAQ](https://www.mozilla.org/en-US/MPL/2.0/FAQ/)，Q18、Q22、Q25。根目录正文取自 [Mozilla 官方纯文本](https://www.mozilla.org/media/MPL/2.0/index.f75d2927d3c1.txt)。
- [SPDX 标识 MPL-2.0](https://spdx.org/licenses/MPL-2.0.html)。本项目未另行附加 Exhibit B 的不兼容声明。

## 问津的两位角色

依随图提供的署名及许可信息，大白龙（CloseSI）与大小姐（Misanthropic）的形象源自 [ZipZipPipe](https://space.bilibili.com/4168597) 分享的角色设计，相关作品见[《大AI和小AI们》](https://www.bilibili.com/video/BV1tE9XBbErS/)。下列改绘美术均沿用 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.zh-hans)（署名—非商业性使用—相同方式共享 4.0 国际版）。独立署名随游戏 [LICENSE](../LICENSE)、[NOTICE](../NOTICE) 和「制作与原声」分发。

- 参考项目方提供的两张角色三视图，使用 OpenAI 图像生成工具绘制[通话立绘](../game/art/assistants.png)、[大白龙表情](../game/art/dragon-looks.png)与[大小姐表情](../game/art/lady-looks.png)。两张表情图按四行四列排布，顺序沿用享平的[十六种表情](../game/expressions.js)。
- 将角色改绘为托腮的迷你头像，编排为[大白龙](../game/art/dragon.gif)和[大小姐](../game/art/lady.gif)的双帧眨眼动画，静态首帧分别见 [dragon.png](../game/art/dragon.png) 和 [lady.png](../game/art/lady.png)。
- 参考项目方提供的大小姐表情图，用同一工具重绘[像素风封号表情](../game/art/assistant-ban.png)。字幕由游戏界面另行排版。剧情、回复和服务规则由本项目编写。

## 游戏素材

- [空货厢 WebGPU 样车](../prototypes/cabin/winter.html)是项目原创界面试作。车体、压筋、车门、驾驶室、铺位、用电和通风设备、货笼与线管由程序几何和 WGSL 绘制。背包复用[游戏货架](../game/aisle.js)按商品编号绘制的图标，其他试装件使用[原创像素图形](../prototypes/cabin/bag.js)。港口远景取自项目已有的[上南泽原画](../game/art/title-empty.png)，保留原图，只在着色器内选择可见区域。使用系统字体，没有外部模型或录音。源码随附 [MPL 声明](../prototypes/cabin/LICENSE)，原画仍按下文的生成素材说明处理。发行包使用其中的几何、尺寸和安装规则，独立的 WebGPU 试验页面留在源码里。
- [三维车厢](../src/babylon.ts)使用项目原创的[车体和装具](../src/coach-parts.ts)、[寝具与设备](../src/furnishings.ts)和从样车移植的 [GLSL 材质](../src/coach-material.ts)。照明、阴影和后处理由[车辆渲染器](../src/coach-pass.ts)生成。
- [车内界面](../src/cabin-instruments.ts)使用 `game/art/cabin-*.webp` 共 22 张原创素材。工具袋、缝边、口袋、行车簿和纸页、钟表底座、夜泊纸条、暖器面板、拨键、旋钮、按下和弹起的圆形按钮、皮边布签、方向键与尺带由 Codex 在 Blender 4.3.2 中程序建模和渲染。物件小样图集同样为项目制作。未引入外部模型、贴图或字体。

- [九种影调](../prototypes/film/index.html)与[昼夜试映室](../prototypes/film/cycle.html)使用游戏已有的港口、车站、城区和办公室原画，以及样车在[空厢](../prototypes/film/stills/empty-bay.png)、[过夜](../prototypes/film/stills/cabin-midnight.png)、[朝外](../prototypes/film/stills/open-door.png)、[枕边](../prototypes/film/stills/from-bed.png)和[车尾](../prototypes/film/stills/ajar-van.png)的实机画面。试验用查找表由[项目代码](../prototypes/film/grades.js)生成。电影名称只标示色彩参考，未引入电影素材或外部查找表。源码随附 [MPL 声明](../prototypes/film/LICENSE)。

- [图书馆、夜校与社区书屋](STUDY.md)的阅览室、师生、书架、旧地图和猫由项目内[像素绘图代码](../game/study-art.js)绘制，书脊、票签与纸笔由[交互代码](../game/study-room.js)和[样式](../game/study.css)绘制。沿用本作[像素画笔](../game/camp-pixel.js)、各区街景、字体及[翻纸、脚步、铅笔拟音](../game/foley.js)。街坊剪报为本作新写，馆藏选句取自[冬日文库](../game/library.js)。

- [街边公厕与公共饮水点](WATERPOST.md)的亭子、闸杆、水台、挎包、双手、老冯和麻雀由项目内[场景画笔](../game/waterpost-art.js)和[交互代码](../game/waterpost-room.js)绘制。沿用本作[像素画笔](../game/camp-pixel.js)、各区街景图、缝合像素字体和[拟音](../game/foley.js)。

- [交班小摊](HAWKER.md)的摊车、摊主、候餐人、灯笼、轮轴、饮水机、锅火与盒饭由项目内[像素绘图代码](../game/hawker-art.js)和[实物交互](../game/hawker-room.js)绘制，沿用本作[像素画笔](../game/camp-pixel.js)、各区街景图和[拟音](../game/foley.js)。

- [站棚、两侧公交、车厢、读卡机、旅客和过街路口](../game/transit-art.js)由项目内[像素画笔](../game/camp-pixel.js)绘制。车窗与街口远景取自本作各街区的街景图。车号和时刻表依照游戏路网生成。脚步、刷卡、车门和停车铃复用项目已有[拟音](../game/foley.js)。
- [街口车辆](../game/road-art.js)使用本项目的原创像素绘图代码。车内的厢灯、水印和笼签由程序绘制。车漆与旧厂徽取自[虚构车源](../game/motorpool.js)，公交保留独立涂装。
- [街口步道](../game/curb.js)的积雪、铺砖、行人、停车表、路障、指路牌、钥匙、货笼和面摊由本项目用 SVG 按像素绘制。远处街景沿用各区原有街道图。

- 游戏逻辑、SVG 地标、街景组件、车厢、界面与调频噪声在本项目中编写。游戏离线运行，地图、音乐与字体均随游戏提供。
- 两间酒吧的室内、客人、手、瓶具、冰、酒流、托架和滑杯台来自本项目的[像素绘图代码](../game/bar-pixels.js)，共用[基础画笔](../game/camp-pixel.js)，窗外远景取自本项目的 streets0.png 对应街区。酒保阿沫、杯具、递单与举杯动作、杯垫上的末班车均用[原创 SVG 绘制代码](../game/bar-art.js)和[动画样式](../game/bar.css)实现。摇壶的分镜、拖影与收势参考本次提供的《The Making of the Perfect Martini》和猫咪版连拍。阿沫的分层动作、酒壶与虚构酒标「绝对精神」均由项目内的 SVG 代码绘制，瓶身配有原创黑格尔肖像。[姿势与拖影](../tools/bar-poses.js)通过 [Playwright 渲染脚本](../tools/bar-atlas.py)预制为两间酒吧各自使用的透明帧图，在仓库运行 `python -B tools/bar-atlas.py` 可重新生成。门响、冰块与器皿使用项目已有[拟音](../game/foley.js)，未加入外部图像或录音。无酒精特饮「零点班车」是本作的虚构菜单项。
- [吧台配方](../game/mixology.js)参考 [IBA 鸡尾酒的 2023 年配方整理](https://github.com/rasmusab/iba-cocktails/blob/main/iba-web/iba-cocktails-web.json)中十四款的用量与手法。金汤力采用店内 1 比 3 配比。莫吉托的苏打水、长岛冰茶的可乐等补足量，少量清水、苦精及装饰按门店做法固定，威士忌酸省去可选蛋白。饮品沿用原酒单标示的度数和营养估算。饮用时按实际份量入账，工时、容差、代谢、驾驶后果与工价均属游戏设定。
- [林檎短剧](../game/linqin.js)的八组故事、像素人物、道具、切皂与洗地毯画面在本项目中原创，随源码按 MPL-2.0 分发。画面由内联 SVG 绘制，替换时修改同文件的绘图函数，无外部视频或录音。
- [主画面](../game/art/title.png)、[货棚结局](../game/art/last-air.png)等场景与人物由 OpenAI 图像生成工具为本项目绘制。[三号公寓](../game/art/home.png)借用下北泽建筑意象，门牌、地理与环境均为虚构。其他人物见[人物图集](../game/art/neighbors.png)。
- [小黄毛](../game/art/cat.png)和[同行日常](../game/art/cat-days.png)由 OpenAI 图像生成工具于 2026 年 12 月 29 日为本项目绘制，参考委托方提供的两张猫照和游戏主画面。昵称、耳朵和博古架的细节参照[圆头猫爹](https://zh.wikipedia.org/zh-cn/圆头猫爹)，相遇、养护与故事均为虚构。原照片、动图和百科原文未打包。两幅静态图集各四格，可按[样式表](../game/cat.css)中的位置替换。街边和车厢的像素猫、爪印、口粮图标由项目代码绘制。生成图沿用下述素材分发说明。
- [中心](../game/art/city.png)、[近郊](../game/art/outer.png)、[北线](../game/art/north.png)与[海湾](../game/art/coast.png)构成分区图。[街景组件](../game/avenue.js)从六幅街景图集选取画面，叠加行人、灯光、天气与点击位置。更换图片时同步热点和车流坐标。
- [折返鸟补给站](FORECOURT.md)的[街景、积雪、灯光和路面反光](../game/forecourt-pixels.js)，以及[站牌下的值班员、猫、车辆、枪架、手套和分拣车](../game/forecourt-art.js)，均由项目内原创像素绘制代码生成。软管的重力、摆动、碰撞与枪头吸附由[站内交互](../game/forecourt-control.js)驱动。小票、旋钮和仪表使用[样式](../game/forecourt.css)绘制。接枪、断电和归位使用已有[拟音](../game/foley.js)。
- [驾驶室](../game/cockpit.js)里的车流、行人、桥梁、积雪、灯光、路面、雨刷和后视镜由项目内原创[像素素材](../game/drive-pixels.js)、[透视绘制代码](../game/drive-art.js)和[样式](../game/cockpit.css)生成。远景与沿街店铺取自已有街景图，方向盘、脚踏和路锥沿用[试车道](../game/motors-road.js)画法。车身配色、厢型和图案取自[车源目录](../game/motorpool.js)。开关、转向和踏板沿用[拟音](../game/foley.js)。
- [旧票夹与夜泊台](AIRWAVE.md)的挡风玻璃、挂件、调谐旋钮、刻度、废票和信封由项目内的[像素绘图代码](../game/airwave-art.js)和[样式](../game/airwave.css)绘制。街景与后视镜中的享平沿用街道和表情图集。调频杂音取自[电台](../game/radio.js)，纸张、收录键和铅笔声沿用[拟音](../game/foley.js)。回信为本项目原创文字。
- [原声与片头](OST.md)由 Sound 按原创器乐要求生成。[曲目清单](../fixtures/score.json)与曲目 ID 对应，工程使用 MP3。替换时同步播放列表、标题和时长。
- [字体来源与声明](FONTS.md)列出缝合像素、八丁饰尾体、站酷庆科黄油体、Noto Sans SC、Noto Serif SC 和 IBM Plex Mono。缝合像素沿用原包字形，其余五款为改名子集。`game/fonts/` 保留六个 WOFF2 和九份上游声明。
- 代码许可与素材许可分别适用。生成的场景、肖像与音乐未附加 MPL 或公共领域声明。发行前仍需核实肖像授权、生成素材的使用条件、分发范围、音频内容及署名。

- 北岸车间、码头修造厂、四种工位、尾门和流动维修由项目内的[像素绘图](../game/workshop-art.js)和[工位场景](../game/workshop-bay.js)绘制。窗外使用原街景图集，柜台人物使用下文登记的[老板表情](../game/foreman.js)，操作声取自已有拟音。

- [灶间的阿玉、窗台猫、蔬果和炉具](../game/stove-art.js)由项目内原创像素代码绘制。[灶台操作](../game/stove-room.js)复用[像素画笔](../game/camp-pixel.js)、本区街景和[拟音](../game/foley.js)。
- 渔港饭摊和街坊堂食的窗景沿用项目 24 区街景图。厨师、食客、白鸥、菜品、双灶、备料工具和堂面由项目内的[像素画](../game/galley-art.js)、[交互](../game/galley-room.js)和[样式](../game/galley.css)绘制，复用[像素画笔](../game/camp-pixel.js)。落刀、热油和盘碗的声音由[已有拟音](../game/foley.js)组合。

- 两家洗衣店和劳务合作点由项目内的[像素绘图](../game/laundry-art.js)和[操作台](../game/laundry-bench.js)绘制。洗护员、顾客、机具、工具、窗外列车、刺绣和布艺均为本项目原创。窗景沿用对应的街区像素画，声音沿用项目拟音。

- [货棚与装卸工](../game/dock-yard.js)、[推车与棘轮](../game/dock-cases.js)等沿用项目内原创像素绘图。[装卸现场](../game/dock-art.js)把三维车辆与场地合成。沿用街区远景、[车行涂装与车标](../game/motorpool.js)、[货厢尺寸与障碍](../src/cargo-space.ts)和已有[拟音](../game/foley.js)。
- [停车场](../game/camp-art.js)、[倒车镜与仪表](../game/camp-steer.js)和[车窗、票据、铺位](../game/camp-cab.js)以项目的街景图集为远景，用[原创像素绘图](../game/camp-pixel.js)绘制厢车、站房、灯具、值守员、班车、寝具和左壁电暖器。[暖器拨片](../game/camp-room.js)和[电量表](../game/camp.css)用 HTML 与 CSS 绘制。[风雪与灯光](../game/camp-life.js)按现场风力、天气和操作逐帧绘制。挪车、拉手刹、拨动暖器开关、挂帘与刮霜使用[既有拟音](../game/foley.js)，没有新增外部图像或录音。

- [街角自提柜](PICKUP.md)的骑手、电动车、柜门、封条、隔板和取件联由项目内[像素绘图](../game/pickup-art.js)和[场景](../game/pickup-room.js)原创。远景沿用所在街区，实物沿用[货架图样](../game/aisle.js)，通知、拉锁与拆包沿用项目[拟音](../game/foley.js)。
- [劳务窗口与邮局](POST.md)的柜员、排队工友、工牌、退件簿、箱签、号纸、日期轮和骑缝章由项目内[像素绘图](../game/post-art.js)原创。窗外沿用本区街景，文字和声音沿用缝合像素与项目拟音。
- [门诊和药房](OUTPATIENT.md)的号纸、叶芽印记、折纸鸥、医护、候诊者、病历夹、领用器具和虚构包装由项目内[像素绘图](../game/outpatient-art.js)与[操作](../game/outpatient-room.js)原创。窗外沿用本区街景，单据沿用[缝合像素](FONTS.md)，取号和交接使用项目[拟音](../game/foley.js)。
- [公共浴场](BATH.md)的三位守柜人、柜牌、喷头、木勺、闸板、工装、橡皮鸭、手部动作和水汽由项目内的[像素绘图](../game/bath-art.js)与[交互](../game/bath-room.js)原创。窗外沿用对应街区的像素画，室内文字沿用[缝合像素](FONTS.md)，锁扣和水管声沿用项目[拟音](../game/foley.js)。

- [旅店绘图](../game/inn-art.js)和[动画](../game/inn.css)为项目内原创。前台、值夜员、走廊、房卡、寝具、浴室、电话、床头钟与手部动作用 Canvas 逐像素绘制。窗外复用项目内街景图集，标牌沿用[缝合像素](FONTS.md)，操作声沿用[拟音](../game/foley.js)。各店的班车、留言和故事为虚构。

- [老板的表情图集](../game/art/foreman.png)由 OpenAI 图像生成工具于 2026 年 12 月 29 日依据项目方提供的参考图绘制。四列三行共十二格，原件未修改，供车行等场景按[人物动作](../game/foreman.js)取帧。可替换为同阵列图集，沿用上文的素材分发说明。
- 北泽寄售棚、收车师傅、手电、铭牌、车体局部、驾驶仪表和路锥由项目内[绘图代码](../game/motors-art.js)、[车场与柜台](../game/motors-yard.js)、[试车道](../game/motors-road.js)与[样式](../game/motors.css)绘制。车身配色取自原有[车源目录](../game/motorpool.js)，冷启动等动作用已有[拟音](../game/foley.js)。

- [补给站](../game/forecourt-art.js)和[泊车现场](../game/camp-steer.js)的车漆、车厢徽记和车型来自本项目的[车源目录](../game/motorpool.js)。按当下车辆在车身、盖板与镜中绘制。

- [泽行](TELLER.md)的柜员、柜台、铜雀印、双联单、纸钞、银行卡、自助机和经办的手由项目内[像素绘图](../game/teller-art.js)绘制。[现场](../game/teller-room.js)复用街景图集、像素画笔、项目字体与[拟音](../game/foley.js)。
- [新湾数码与余电街柜](MOBILE.md)里的小容、接机台、旧手机、表线、备件、共享宝及收款设备由项目内[像素代码](../game/mobile-art.js)绘制。拆壳、试线、手部与卡槽动作采用[分层像素动画](../game/mobile-motion.js)。[操作现场](../game/mobile-room.js)沿用街区图集、[像素画笔](../game/camp-pixel.js)、项目字体与[拟音](../game/foley.js)。
- [暖风工坊和技师阿岚](../game/power-bay-art.js)、[电源接点与试机仪表](../game/power-bay-bench.js)、[卷尺、升降机与手工具](../game/power-bay-tools.js)由项目内原创像素代码绘制。车身、涂装和窗外街景沿用项目的修车铺绘图、车源目录和街景图集，按当前车辆和实际街区取用。操作声音沿用[拟音](../game/foley.js)。
- [门市和卖场](RETAIL.md)的店员、顾客、店内光影、货架、推车、门市样品与收银设备由项目内[像素绘图](../game/retail-art.js)和[样式](../game/retail.css)绘制。窗外沿用本区街景图集，商品采用已有[包装像素画](../game/aisle.js)，取货和结账使用原有[拟音](../game/foley.js)。

- [早市和巷口配菜摊](PRODUCE.md)的摊主、街坊、雨棚、部分鲜蔬、游砣秤和装袋用具由项目内[像素绘图](../game/produce-art.js)和[样式](../game/produce.css)绘制。远景取自当前街区的街景图集，其他商品沿用[包装像素画](../game/aisle.js)，拿放、称量、扎口和付款使用已有[拟音](../game/foley.js)。

- [旧货摊和回收站](SALVAGE.md)里的冯叔、纪姨、发条鸭、旧件、秤盘、印章与交接联由项目内[像素代码](../game/salvage-art.js)和[柜台](../game/salvage-room.js)绘制。窗外沿用本区街景图集，操作使用已有[拟音](../game/foley.js)。
- [东站旧市彩票站](LOTTERY.md)的林姨、小麻雀、双卷出票机、票面套色画、刮层、文具与手部动作用项目内[像素绘图](../game/lottery-art.js)和[现场交互](../game/lottery-room.js)原创。窗外沿用东站街景，声音复用[已有拟音](../game/foley.js)。

- [步道留影](HIKE.md)中的冬季海堤、松林、天桥、渡船、灯塔、路人、相机和照片由项目内[像素绘图](../game/hike-art.js)与[现场操作](../game/hike-room.js)原创。沿用游戏[字体](FONTS.md)和[拟音](../game/foley.js)。
- [避寒站](HAVEN.md)的秦姨、双表、红钉、暖具和窗边铺位由项目内[像素画](../game/haven-art.js)和[场景交互](../game/haven-room.js)绘制。纸图沿用街区坐标和河道，远景取自原有街景图集。复用项目的[像素画笔](../game/camp-pixel.js)、字体和[拟音](../game/foley.js)。

## 运行依赖

编译版本见 [package.json](../package.json) 和 [bun.lock](../bun.lock)。Solid、Signals、Web、Seroval、Seroval Plugins 和 [Effect](https://github.com/Effect-TS/effect) 的声明由[构建步骤](../tools/distribution.py)复制到发行包 licenses 目录。[Babylon.js](https://github.com/BabylonJS/Babylon.js) 使用 Apache-2.0 许可，发行包随附 `licenses/babylonjs.txt` 和 `licenses/babylonjs-notices.txt`。Linux AOT 宿主随附 [Bun 声明](../native/BUN-LICENSE.md)。
