# 2048 手表版 · Lite Wearable（GT / Fit）

这是给 **HUAWEI WATCH GT 系列、Watch D 系列、Fit 系列**等轻量级智能穿戴使用的 2048。它们运行 Lite Wearable，只能使用 **JS + HML + CSS（FA 模型）**，不能安装根目录那套 ArkTS Stage 包，所以单独放在 `lite/`，两套工程互不影响。

## 与根目录版本的关系

| | 根目录 `entry/` | 本目录 `lite/` |
| --- | --- | --- |
| 设备 | Watch 4/5、Ultimate 等智能手表 | GT、Watch D、Fit 等运动手表 |
| 技术栈 | ArkTS + ArkUI（Stage） | JS + HML + CSS（FA） |
| 安装方式 | hdc / DevEco Run | 手机「应用调测助手」 |
| 签名 | 可自动签名 | 必须手动签名 |

两套共用同一套规则：4×4、四方向合并、单次合并计分、一步撤销、达成 2048 提示、无路可走结束。规则代码分别在 `entry/.../Game2048.ets` 和 `lite/.../common/Game2048.js`，行为一致。

## 功能

- 4×4 经典 2048，滑动合并
- 上下左右四个方向滑动
- 本局得分 / 历史最佳，自动保存
- 撤销一步、重新开始（带确认）
- 达成 2048 弹出胜利面板，可继续冲分
- 无路可走弹出结束面板，可重开或撤销
- 退出、切后台自动存档，再次打开继续上一局
- 合并方块短振动、游戏结束长振动
- 屏幕自适应：454/466 圆表、480×408 方表用标准布局；456×280 的 Fit 2 自动切紧凑布局

## 屏幕适配

页面在 `onInit` 里通过 `@system.device` 的 `getInfo` 读取 `windowWidth` / `windowHeight`，按高度选择一套尺寸：

| 屏幕 | 布局 | 棋盘 | 格子 | 顶栏/底栏 |
| --- | --- | --- | --- | --- |
| 454 / 466 圆表 | normal | 286 | 64 | 220 |
| 480×408 方表（Fit 3） | normal | 286 | 64 | 220 |
| 456×280 方表（Fit 2） | compact | 204 | 46 | 300 |
| 360 / 390 矮屏 | compact | 204 | 46 | 300 |

判定阈值是 `windowHeight < 400`。所有宽高、字号、圆角由 `metricsFor(compact)` 算好后，通过内联 `style` 下发；Lite HML 的 `class` 不支持数据绑定，不能靠切换 class 做适配。

紧凑布局下内容总高 272px（30 + 4 + 204 + 4 + 30），在 280px 高的 Fit 2 上上下各留 4px；弹窗按钮也同步缩小到 108×34，不会超出面板。

## 目录结构

```text
lite/
├─ build-profile.json5              应用级构建配置（FA / legacy 任务）
├─ hvigorfile.ts                    legacyAppTasks
├─ oh-package.json5
├─ hvigor/hvigor-config.json5
├─ entry/
│  ├─ build-profile.json5           apiType: faMode
│  ├─ hvigorfile.ts                 legacyHapTasks
│  ├─ oh-package.json5
│  └─ src/main/
│     ├─ config.json                deviceType: liteWearable
│     ├─ js/MainAbility/
│     │  ├─ app.js
│     │  ├─ common/Game2048.js      纯逻辑，ES5
│     │  ├─ common/Layout.js        两套尺寸与方块样式
│     │  └─ pages/index/
│     │     ├─ index.hml            布局
│     │     ├─ index.css            圆表样式
│     │     └─ index.js             手势、计分、存档、弹窗
│     └─ resources/base/
│        ├─ element/string.json
│        └─ media/icon.png
└─ tests/run-tests.mjs              纯逻辑测试
```

## 构建

### 方式一：直接用 DevEco Studio 打开 `lite/`

1. DevEco Studio 打开 `D:\wkb\2048\lite`。
2. 等待 Sync。`compileSdkVersion` 故意不写，默认使用 DevEco 内置 SDK；
   如果提示版本不匹配，只改 `compatibleSdkVersion` / `targetSdkVersion`
   （例如 `5.0.0(12)` 或 `6.0.0(20)`）。
3. 菜单 **Build → Build Hap(s)/APP(s) → Build Hap(s)**。

### 方式二：新建 Lite Wearable 工程后替换源码

如果直接打开本目录 Sync 失败，最稳妥的做法是：

1. DevEco Studio 新建工程，模板选 **\[Lite\] Empty Ability**，设备类型选 **Lite Wearable**。
2. 把本目录的 `entry/src/main/js/MainAbility/`、`entry/src/main/resources/`、
   `entry/src/main/config.json` 覆盖到新工程对应位置。
3. 保留新工程自动生成的 `build-profile.json5`、`hvigorfile.ts`，不要用本目录的覆盖，
   因为 SDK 版本和 hvigor 版本以你本机为准。

## 签名与安装

Lite Wearable **不能用 hdc 直接安装**，也不支持自动签名：

1. DevEco Studio 中手动生成密钥、证书请求、调试证书和 Profile。
2. 在 `build-profile.json5` 的 `signingConfigs` 中填入手动签名信息。
3. 构建出 HAP，复制到手机的 `/sdcard/haps/` 目录。
4. 手机安装「应用调测助手」，用华为运动健康连接手表并授权。
5. 在应用调测助手中选择 HAP 安装，然后在手表应用列表里运行。

具体步骤以华为开发者联盟「轻量级智能穿戴应用开发」文档为准。

## 测试

在项目根目录执行：

```powershell
node lite/tests/run-tests.mjs
```

结果：

```text
57 assertions passed, 0 failed.
Game2048 Lite core: all tests passed.
```

测试直接读取 `common/Game2048.js` 和 `common/Layout.js`，去掉 `export` 后交给 Node 执行，测的就是 App 会编译的同一份代码。覆盖初始化、四方向合并、连续合并不重复、无效移动、撤销、胜负判定、生成规则、存档与边界防御，以及两套布局的尺寸校验（棋盘不换行、Fit 2 内容不超出 280px、按钮不溢出面板）。

## 已在本机验证

```text
hvigor BUILD SUCCESSFUL
26 tasks in total
LegacyCompileLiteJS / LegacyGenerateLiteCode / LegacyPackageHap 全部通过
```

逻辑与布局共 **57 条断言**全部通过，其中 16 条专门校验两套布局：标准布局 390px 总高 ≤ 454px，紧凑布局 272px 总高 ≤ 280px，棋盘每行正好 4 格不换行，紧凑按钮/面板不溢出。

产物：

```text
lite/entry/build/default/outputs/default/entry-default-unsigned.hap  396,815 bytes
lite/entry/build/default/outputs/default/bin/entry-default-unsigned.bin  396,665 bytes
dist/watch2048-lite-1.0.0-unsigned.hap
SHA-256: 444D0169129DD78B152000AEDF5F4BFA3CC8DAFD63FBEC2A9EC255921904AEE6
dist/watch2048-lite-1.0.0-unsigned.bin
SHA-256: B172BBDFDC4448452FC6C1263AE0577B7E83CA96DCAE01D81AE9011D24F7FA34
```

`pack.info` 已确认 `bundleName` 为 `com.linglab.watch2048`、`deviceType` 为 `["liteWearable"]`、入口为 `.MainAbility`。

> 本目录与根目录的 ArkTS 版共用 `com.linglab.watch2048`，靠 `deviceType`（`liteWearable` / `wearable`）区分。如果 AppGallery 要求运动手表使用独立包名，把这里改成 `com.linglab.watch2048.lite` 即可。

## 已知限制

- **已完成编译与打包，但未在 GT/Fit 真机上安装验证**。触控手感、振动强度、真实字体宽度仍需实机确认。
- Lite Wearable 的 JS 引擎能力有限，代码刻意只用 ES5；如果你在 HML/CSS 里加了新组件或新样式，先在真机/模拟器上确认支持。
- 已实现 Fit 2（456×280）紧凑布局，但**未在 Fit 2 真机上验证**，实际字号和触控热区仍需实机确认。
- 屏幕尺寸依赖 `@system.device` 的 `getInfo`；如果某个 Lite 设备不返回 `windowHeight`，会退回标准布局。
- 振动需要 `ohos.permission.VIBRATE`，已在 `config.json` 中声明；部分设备可能不支持短振动。
