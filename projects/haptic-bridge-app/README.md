<img src="browser/haptic.svg" width="56" height="56" alt="" />

# Haptic Bridge

[![Build](https://github.com/Chumaniac/Chumaniac/actions/workflows/experiences.yml/badge.svg?branch=main)](https://github.com/Chumaniac/Chumaniac/actions/workflows/experiences.yml) [![License](https://img.shields.io/badge/license-MIT-555)](LICENSE)

为消息提醒或按钮反馈设计一段振动节奏。调好每一步的强度、时长和停顿，就能把同一段节奏交给 Android 和 Apple 开发者。

**[打开节奏编辑器](https://chumaniac.github.io/Chumaniac/haptic-bridge-app/)** · [下载桌面工作台](#下载) · [导出两种平台文件](#把同一段节奏交给两端开发者) · [全部项目](https://chumaniac.github.io/Chumaniac/)

## 做一个双击提醒

点选波形上的一段，时间标记会跟随选区。点「从此步播放」从这一段开始预览后续节奏，拖动分界线后起止时间会一起更新。网页预览不会驱动设备。

1. 选「双击提醒」，点「使用这个节奏」。试着拉长两次振动之间的停顿。选中一步后点「插入停顿」，会在它后面加一步强度为 0 的停顿。时长沿用当前默认值，可以调整或撤销。
2. 按 Ctrl/⌘ + Enter 预览。波形显示一轮，进度条显示全部轮次。拖动进度条可逐步查看，切到后台会自动暂停。
3. 点「保存全部节奏」留一份可继续编辑的文件。需要接入应用时，另行导出 Android JSON 或 Apple AHAP。

网页只预览波形，桌面工作台用虚拟设备演练。实际手感需要在目标设备上确认。

<details><summary>调整起拍、拆分一步或改变整体速度</summary>

- 网页里输入每轮总时长，点「保留停顿调整」，只改变振动段的时长。例如把双击提醒调到 1,500 毫秒，两段振动各为 350 毫秒，停顿仍为 200 和 600 毫秒。若时长不够，原节奏保持不变。
- 选中一步点「从这步开始」，前面的步骤会移到末尾。「倒转顺序」会连同停顿一起反转，时长和强度不变。
- 用方向键调整强度或时长滑块，按 Ctrl/⌘ + Z 撤销，Ctrl/⌘ + Shift + Z 重做。也支持 Ctrl + Y 重做。
- 套用预设节奏后，点「撤销」可找回原来的名称、轮数和全部步骤。切换节奏后会重新记录撤销历史。
- 点「指定毫秒数」，例如把 501 毫秒拆成 137 和 364 毫秒。每段至少 100 毫秒。按 Esc 取消，确认后可以撤销。
- 点「缩短 20%」或「延长 20%」，一起调整振动和停顿。只要有一步超出时长限制，整段就保持原样。

</details>

## 下载

| 版本 | 用途 | 下载 |
| --- | --- | --- |
| 工作台 | 保存多组节奏，用虚拟设备演练播放和暂停 | [Windows x64](https://github.com/Chumaniac/Chumaniac/releases/download/hapticbridge-desktop-2026.12.29.1/HapticBridge-workbench-windows-x64.zip) · [Mac（Apple 芯片）](https://github.com/Chumaniac/Chumaniac/releases/download/hapticbridge-desktop-2026.12.29.1/HapticBridge-macos-arm64.zip) · [Linux x64](https://github.com/Chumaniac/Chumaniac/releases/download/hapticbridge-desktop-2026.12.29.1/HapticBridge-workbench-linux-x64.tar.gz) |
| 轻量版 | 编辑波形、保存节奏文件、导出 Android 参数 | [Windows x64](https://github.com/Chumaniac/Chumaniac/releases/download/hapticbridge-desktop-2026.12.29.1/HapticBridge-offline-windows-x64.zip) · [Linux x64](https://github.com/Chumaniac/Chumaniac/releases/download/hapticbridge-desktop-2026.12.29.1/HapticBridge-offline-linux-x64.tar.gz) |

工作台解压后，Windows 双击 `Start.cmd`，Linux 运行 `./start.sh`。使用时保留终端窗口，按 Ctrl+C 退出。 轻量版解压后运行 `HapticBridge.exe` 或 `./HapticBridge`。

[![Haptic Bridge 的节奏编排与波形预览](docs/preview/online.png)](https://chumaniac.github.io/Chumaniac/haptic-bridge-app/)

## 把同一段节奏交给两端开发者

在[网页编辑器](https://chumaniac.github.io/Chumaniac/haptic-bridge-app/)的「导出当前节奏」中选择平台。

- **Android .json** 保留每步毫秒数和 0–255 的强度，按设定轮数展开。
- **Apple .ahap** 可交给 [Core Haptics](https://developer.apple.com/documentation/corehaptics/representing-haptic-patterns-in-ahap-files) 加载。振动按秒定位，轮与轮之间的停顿保留。文件在最后一次振动结束时截止。网页会显示末尾还剩多少停顿，外部重复播放时请按完整周期安排下一轮。

平台文件只包含当前节奏的参数，无法替代保存的完整节奏库。

<details><summary>文件限制与快捷键</summary>

用 Ctrl/⌘ + O 打开节奏文件（v1 JSON，最多 128 KiB、1–20 个节奏，每个 1–64 步）。按 Ctrl/⌘ + Enter 播放或暂停波形，Ctrl/⌘ + S 保存全部节奏和偏好，Ctrl/⌘ + Shift + S 导出当前节奏的 Android 参数。

</details>

## 工作台与设备控制

- 调整每一步的强度（0–100%）和时长，设置重复的周期数，按比例查看波形。
- 查看单个周期和整段模式的时长，超过 10 分钟时得到提示。
- 导出 Android 波形参数，或导出模式库文件带到 Mac 版继续编辑。
- 在 Mac 版保存最多 20 个模式，用两台虚拟设备演练播放、暂停、取消和急停。
- 从源码运行控制台，通过自己安装的 Intiface Central 连接实体设备。

## 安装 Mac 版

1. 在[发行页](https://github.com/Chumaniac/Chumaniac/releases/tag/hapticbridge-desktop-2026.12.29.1)下载 `HapticBridge-macos-arm64.zip`，解压后把「Haptic Bridge」放进「应用程序」。
2. 打开 Haptic Bridge，按[第一次使用](docs/first-session.md)保存并播放第一个模式。

安装包自带运行环境，不需要另装 Node。它没有经过 Apple 公证，系统可能会拦截。可以用发行页的 `SHA256SUMS` 核对下载的文件，或者改为从源码运行。

## 给开发者

[网页编辑与导出](browser/editor.js)可独立使用。桌面工作台从[编辑页面](src/studio/web/studio.ts)读取模式，通过[模式校验](src/studio/schema.ts)和[虚拟播放控制](src/studio/core.ts)运行。另一个[设备控制台](src/server/)需要单独启动。修改播放逻辑后请用 `npm test` 检查暂停、停止和断开连接。

### 从源码运行

需要 Node 24 和 npm。

```sh
git clone https://github.com/Chumaniac/Chumaniac.git
cd Chumaniac/projects/haptic-bridge-app
npm ci
npm run build
npm run start:studio
```

终端会给出本机地址（默认 `http://127.0.0.1:18766`），用浏览器打开就是模式编辑和虚拟设备。macOS 上也可以双击仓库里的「启动本地工作台.command」。

连接实体设备用另一个入口。先启动 Intiface Central，再运行：

```sh
npm run start
```

默认地址是 `http://127.0.0.1:18765`。

## 导出的 Android 参数

导出的 JSON 有三个字段：`timings`（每一步的毫秒数）、`amplitudes`（0–255 的强度）和 `repeat`。它们对应 Android API 26 及以上的 `VibrationEffect.createWaveform`。周期已经展开写进数组，`repeat` 固定为 −1，表示播放一次后停止。

## 系统要求

| 用法 | 要求 |
|---|---|
| 浏览器试用 | 当前版本的 Chrome、Edge、Safari 或 Firefox |
| Mac 版 | Apple 芯片，macOS 13.5 或更高 |
| 源码运行 | Node 24，npm |
| 实体设备（可选） | 自行安装 [Intiface Central](https://github.com/intiface/intiface-central) |

播放与停止已在虚拟设备上测试，实体设备待验证。

## 数据保存在哪里

Mac 版把模式库和偏好保存在 `~/Library/Application Support/HapticBridge/studio.json`。从源码运行时默认保存在仓库目录下的 `.local/studio.json`，可以用环境变量 `HB_STUDIO_FILE` 指定别的绝对路径。程序只监听本机地址；控制权、连接和播放状态不会保存。

模式库最多 20 个模式，每个模式最多 64 步，总时长不超过 10 分钟；导入文件不超过 128 KiB。

## 常见问题

**网页会让设备振动吗？** 不会。网页只画波形和生成文件。

**导入模式库会保留原来的模式吗？** 不会。导入会替换本机的模式库和偏好，导入前先用「导出模式库与设置」备份。

**Intel Mac** 可用网页版编辑节奏，也可从源码运行本机工作台。

## 文档

- [第一次使用](docs/first-session.md)
- [使用说明](docs/user-guide.md)
- [模式库备份与恢复](docs/studio-recovery.md)
- [隐私与数据](docs/privacy.md) · [排错](docs/troubleshooting.md)
- [构建 Mac 程序](docs/build.md) · [Mac 程序说明](desktop/README.md)
- [设计参考](docs/references.md) · [第三方许可](THIRD_PARTY_NOTICES.md)

## 参与

提交问题或改动前请看[贡献说明](CONTRIBUTING.md)；安全问题见[安全反馈](SECURITY.md)。代码以 [MIT](LICENSE) 许可发布。

[参与贡献](CONTRIBUTING.md) · [社区准则](CODE_OF_CONDUCT.md) · [安全说明](SECURITY.md) · [私下报告安全问题](https://github.com/Chumaniac/Chumaniac/security/advisories/new)

### 让节奏刚好配合一次提示

想保留节奏、让整段振动更明显时，展开「整段调强度」，拖动「目标峰值」并应用。各步强度按比例调整，停顿仍然无振动，每一步的时长都不变。应用后可以撤销，修改草稿不会启动设备。

在「每轮时长」填入毫秒数并按回车。例如每轮 1,500 毫秒、循环 3 次，总时长就是 4.5 秒。停顿也计入时长。每步保留在 100 毫秒至 30 秒范围内，整段最多 10 分钟。调整后可以撤销。

[桌面发行记录](https://github.com/Chumaniac/Chumaniac/releases/tag/hapticbridge-desktop-2026.12.29.1) · [2026.12.18.4 安装包与校验文件](https://github.com/Chumaniac/Chumaniac/releases/tag/hapticbridge-desktop-2026.12.18.4) · [全部公开项目](../README.md)
