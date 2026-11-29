# 2048 手表版

为 HarmonyOS 手表制作的 2048。本目录 `hm-2048/` 是 **Watch 4/5、Ultimate 等智能手表**使用的 ArkTS 版；同级目录 `hm-2048-lite/` 是 **GT、Watch D、Fit 等运动手表**使用的 Lite Wearable 版。两套是不同的应用（包名分别为 `com.linglab.watch2048` 与 `com.linglab.watch2048.lite`），共用同一套游戏规则，但技术栈和安装方式不同。

ArkTS 版界面按手表屏幕重新排布，没有直接照搬手机版：整个界面收敛在一块固定的 233vp 圆形安全画布内，在 466×466（320dpi）手表上为 1:1 显示，在更小或更大的圆屏上整体等比缩放。

![主界面](preview/watch-main.png)

## 功能

- 4×4 经典 2048，滑动合并，单次合并计分
- 支持四个方向滑动，模拟器/预览也支持键盘方向键
- 撤销一步、重新开始（带确认）
- 本局得分 / 历史最佳，自动保存
- 达成 2048 时弹出胜利面板，可继续冲更高分
- 无路可走时弹出结束面板，可直接重开或撤销
- 退出、切后台自动存档，再次打开继续上一局
- OLED 深色配色、合并弹跳、得分脉冲、圆屏安全布局

## 预览

| 进行中 | 达成 2048 |
| --- | --- |
| ![进行中](preview/watch-main.png) | ![胜利](preview/watch-win.png) |

| 本局结束 | 重新开始确认 |
| --- | --- |
| ![结束](preview/watch-gameover.png) | ![重开](preview/watch-restart.png) |

> 以上图片来自 `preview/watch-preview.html` 的高保真设计预览，用 Edge 无头模式渲染，**不是手表实机截图**。预览页与 ArkUI 页面使用同一套尺寸、配色和文案，可直接在浏览器打开交互体验。

## 两个版本

| | 本工程 `hm-2048/entry/` | 独立工程 `hm-2048-lite/entry/` |
| --- | --- | --- |
| 设备 | Watch 4/5、Ultimate 等智能手表 | GT、Watch D、Fit 等运动手表 |
| 技术栈 | ArkTS + ArkUI（Stage） | JS + HML + CSS（FA） |
| 设备类型 | `wearable` | `liteWearable` |
| 包名 | `com.linglab.watch2048` | `com.linglab.watch2048.lite` |
| 安装 | hdc / DevEco Run | 手机「应用调测助手」 |
| 签名 | 可自动签名 | 必须手动签名 |

运动手表的详细构建、签名和安装步骤见 `../hm-2048-lite/README.md`。两个工程各自独立构建与签名，不能打进同一个 APP（一个 HAP 只能声明一种 deviceType，且 FA 与 Stage 模型不能在同一应用内混合）。运动手表版尚未做 GT/Fit 真机安装验证。

## 兼容性（ArkTS 版）

- 设备类型：`wearable`
- `compatibleSdkVersion` / `targetSdkVersion`：`6.0.0(20)`
- 构建环境：DevEco Studio 26.0，HarmonyOS SDK 26.0.0
- 参考屏幕：466×466 px，320dpi（233vp），圆形表盘
- 布局以 233vp 为基准，按屏幕短边等比缩放，缩放范围 0.6–1.25
- 包名：`com.linglab.watch2048`

> 本工程只声明了 `wearable`，不能安装到手机、平板或 Lite Wearable（GT/Fit）上；运动手表请用同级目录 `hm-2048-lite/`。

## 构建

### DevEco Studio

1. 用 DevEco Studio 26.0 打开本目录。
2. 等待 Sync 完成。
3. 菜单 **Build → Build Hap(s)/APP(s) → Build Hap(s)**。

### 命令行

```powershell
powershell -ExecutionPolicy Bypass -File tools\build.ps1
```

默认使用 `D:\DevEco Studio`，其他安装位置：

```powershell
powershell -ExecutionPolicy Bypass -File tools\build.ps1 -DevEcoHome "C:\Program Files\Huawei\DevEco Studio"
```

产物：

```text
entry\build\default\outputs\default\entry-default-unsigned.hap
```

## 签名与安装

仓库里的 `dist\watch2048-1.0.0-unsigned.hap` 和 hvigor 默认产物都是**未签名** HAP，不能直接安装到华为手表。`build-profile.json5` 中的 `signingConfigs` 故意留空，避免把个人证书和私钥写进项目。

在 DevEco Studio 中完成自动签名：

1. 手表开启开发者模式和 USB 调试，用数据线连接电脑，并在手表上确认调试授权。
2. DevEco Studio 右上角登录华为账号。
3. **File → Project Structure → Signing Configs**，勾选 **Automatically generate signature**，按提示生成调试证书和 Profile。
4. 重新构建，得到 `entry-default-signed.hap`。
5. 点击 Run，或执行：

```powershell
hdc install -r entry\build\default\outputs\default\entry-default-signed.hap
```

自动签名依赖华为账号、已登录的 AppGallery Connect 应用和手表调试授权，无法在纯命令行环境里离线生成。若要把应用分发给其他人，需要在 AppGallery Connect 申请发布证书并重新签名。

## 测试

```powershell
powershell -ExecutionPolicy Bypass -File tools\test.ps1
```

结果：

```text
77 assertions passed, 0 failed.
Game2048 core: all tests passed.
```

测试直接读取 `entry/src/main/ets/game/Game2048.ets`，借助 Node 的类型擦除运行，不使用复制出来的另一份逻辑。覆盖初始化、四方向合并、连续合并不重复、无效移动、随机生成、撤销、胜利/失败判定、序列化与新局重置，以及非法方块值、超大分数、异常随机源等边界防御。

## 项目结构

```text
D:/wkb/2048/
├─ hm-2048/                          本工程：智能手表 App（Stage / ArkTS）
│  ├─ AppScope/                      应用级配置与图标
│  ├─ entry/
│  │  ├─ src/main/
│  │  │  ├─ ets/
│  │  │  │  ├─ entryability/EntryAbility.ets
│  │  │  │  ├─ game/Game2048.ets     纯逻辑，可脱离 ArkUI 测试
│  │  │  │  └─ pages/Index.ets       全部界面、手势、动画、存档
│  │  │  ├─ resources/               颜色、字符串、图标
│  │  │  └─ module.json5             wearable 模块声明
│  │  └─ build/                      构建产物
│  ├─ preview/                       设计预览与上架截图素材
│  ├─ tests/run-tests.mjs            逻辑测试
│  ├─ tools/                         构建、测试与截图生成脚本
│  ├─ dist/                          HAP 与 AGC 上架截图
│  └─ README.md
└─ hm-2048-lite/                     独立工程：运动手表 App（FA / JS）
   ├─ entry/src/main/js/MainAbility/
   │  ├─ common/Game2048.js          纯逻辑，ES5
   │  └─ pages/index/                HML + CSS + JS
   ├─ tools/build.ps1 / test.ps1     本工程自己的构建与测试
   ├─ tests/run-tests.mjs            Lite 逻辑测试
   ├─ dist/                          Lite HAP 与 BIN
   └─ README.md                      构建、签名与安装说明
```

> 两个工程各自有独立的 `build-profile.json5` 和 hvigor 配置，用 DevEco Studio 分别打开构建。包名不同、设备类型不同，分别上架。

## 实现说明

### 圆屏安全布局

手表是圆形屏幕，矩形棋盘的四角最容易越界。界面没有使用响应式流式布局，而是固定一块 233×233vp 画布：

- 顶部 14vp 留白，标题栏 18vp
- 棋盘 160×160vp，上下各 3vp 间距
- 底部 18vp 按钮栏，底部 17vp 留白
- 棋盘中心到四角约 113.1vp，小于 233vp 圆屏半径 116.5vp，四角仍在表盘内
- 根节点按实际屏幕短边 `shortest / 233` 缩放，并限制在 0.6–1.25

这样在 204vp、233vp、240vp 等不同圆屏上都不会出现棋盘切角。

### 交互

- 棋盘上的 `PanGesture` 监听滑动，位移超过 `SWIPE_THRESHOLD_VP`（14vp）才判定方向，取主轴
- 模拟器和浏览器预览可用方向键操作；`onKeyEvent` 只消费四个方向键，不抢占系统按键
- 新方块出现和方块合并都有弹跳动画；得分/最佳分有脉冲提示；按钮按下有缩放反馈
- 按钮视觉尺寸 34×18vp，但通过 `responseRegion` 把纵向点击热区扩展到 30vp，便于手指点按
- 撤销在没有历史时置灰；重新开始先弹确认层
- 胜利面板的“继续”会记录 `winAck`，同一局不会反复弹出
- 读档与切前台共用一套结果面板判定，避免胜利/结束弹窗条件不一致

### 存档

使用 `@kit.ArkData` 的 `preferences`：

- `best`：历史最佳
- `saved`：当前棋盘、分数和可撤销状态，格式 `watch2048-v1|score|16 个格子`
- `winAck`：本局胜利提示是否已确认

移动后 400ms 防抖写入；`onPageHide`、`aboutToDisappear` 强制落盘。使用 `flushSync()` 同步写盘，避免手表切后台或进程被快速回收时异步 flush 来不及完成。读取时会拒绝非有限数和超大分数，读档为空棋盘则直接开新局。

## 本轮完善与修复

在不改变项目结构和现有 API 的前提下，补齐并加固了以下内容：

| 类别 | 改动 |
| --- | --- |
| 逻辑正确性 | 重写 `isPowerOfTwo`，不再用 32 位位运算，拒绝 2.5 这类非整数、正确处理超过 2^31 的大方块 |
| 崩溃防御 | 随机源返回 `NaN`/`Infinity` 时安全退出生成，不再越界写入棋盘 |
| 计分一致性 | 无效移动的 `mergedCount` 归零，避免统计接口与实际结果矛盾 |
| 存档可靠性 | 校验超大分数；`flushSync()` 同步落盘；历史最佳对非有限数做收敛 |
| 交互反馈 | 新方块出现动画、按钮按压缩放、方向键支持、弹窗判定统一 |
| 代码可读性 | 手势阈值/防抖/延时提取为命名常量，补充注释，统一日志标签 |

## 已验证 / 未验证

已验证：

- ArkTS 版 hvigor 编译、打包成功，无编译错误（33 个任务全部完成）
- ArkTS 版 HAP 结构、包名、设备类型、版本号正确
- ArkTS 核心逻辑 77 条断言全部通过
- Lite Wearable 版 hvigor 编译、打包成功（26 个任务，`LegacyCompileLiteJS` / `LegacyPackageHap` 通过）
- Lite 版 `pack.info` 确认为 `liteWearable`，入口 `.MainAbility`
- Lite 核心逻辑与布局 57 条断言全部通过（含 Fit 2 紧凑布局尺寸校验）
- 设计预览在 466×466 圆屏比例下构图完整

未验证：

- 两版都没有在真实手表上安装运行。本机没有连接手表，因此触控手感、真实字体宽度、振动强度和动效帧率仍需实机确认。
- ArkTS 版已用发布证书签名（`entry-default-signed.hap`）；Lite 版因包名改为 `com.linglab.watch2048.lite`，现有 Profile 不匹配，需先在 AGC 为该包名申请发布 Profile 后重新签名，再通过手机「应用调测助手」安装。

## 产物校验

```text
hm-2048/dist/watch2048-1.0.0-unsigned.hap
大小：325,226 bytes
SHA-256：DBF2EC474D8E1058B218E341BD74C83DB8F5843B94F0796C94E5743628BA72F7

hm-2048-lite/dist/watch2048-lite-1.0.0-unsigned.hap
大小：396,815 bytes
SHA-256：444D0169129DD78B152000AEDF5F4BFA3CC8DAFD63FBEC2A9EC255921904AEE6

hm-2048-lite/dist/watch2048-lite-1.0.0-unsigned.bin
大小：396,665 bytes
SHA-256：B172BBDFDC4448452FC6C1263AE0577B7E83CA96DCAE01D81AE9011D24F7FA34
```
