# 公开体验

这里维护四个产品的公开源码、浏览器试用版、桌面打包与验证。每个目录独立保留许可和使用说明。以前发出的安装包和校验文件仍可按原地址下载。

| 体验 | 当前下载 | 首次导入的公开版本 | 历史发行 |
| --- | --- | --- | --- |
| Chumanic Journal | [阅读博客](https://chumaniac.github.io/Chumaniac/chumanic-blog/) | [阅读页源码](https://github.com/Chumaniac/Chumaniac/tree/main/projects/chumanic-blog) | [2026.11.17 阅读页下载](https://github.com/Chumaniac/Chumaniac/releases/tag/legacy-journal-2026.11.17) |
| [墨评](inkwise-app/) | [桌面版](https://github.com/Chumaniac/Chumaniac/releases/tag/inkwise-desktop-2026.12.21) | [47c96a8](https://github.com/Chumaniac/inkwise-app/commit/47c96a85af3c15d7703046d3bb7617cb4e145b0f) | [inkwise-app Releases](https://github.com/Chumaniac/inkwise-app/releases) |
| [澜知海洋](marine-fisheries-app/) | [桌面版](https://github.com/Chumaniac/Chumaniac/releases/tag/marine-desktop-2026.12.21) | [707565f](https://github.com/Chumaniac/marine-fisheries-app/commit/707565fbc70b1436ec6be49720688fc275c73e4d) | [marine-fisheries-app Releases](https://github.com/Chumaniac/marine-fisheries-app/releases) |
| [Haptic Bridge](haptic-bridge-app/) | [桌面版](https://github.com/Chumaniac/Chumaniac/releases/tag/hapticbridge-desktop-2026.12.21) | [92fad94](https://github.com/Chumaniac/haptic-bridge-app/commit/92fad94259fc79826276df7640f66ee3edf74618) | [haptic-bridge-app Releases](https://github.com/Chumaniac/haptic-bridge-app/releases) |
| [Ordarc 工作台](ordarc-experience-shell/) | [桌面版](https://github.com/Chumaniac/Chumaniac/releases/tag/ordarc-desktop-2026.12.21) | [79220a6](https://github.com/Chumaniac/ordarc-experience-shell/commit/79220a6b3a8f94ea6403546e71e719b13be8ce0a) | [ordarc-experience-shell Releases](https://github.com/Chumaniac/ordarc-experience-shell/releases) |

## 发布方式

[试用版导航](https://chumaniac.github.io/Chumaniac/)沿用原有网址。Ordarc 使用 `guide/`，墨评使用 `demo/dist/`，澜知海洋使用 `showcase/`，Haptic Bridge 执行 `npm ci` 和 `npm run build:browser` 后使用 `browser-dist/`。博客单独保留 `chumanic-blog/site/`。发布目录由 [stage.py](stage.py) 从各产品的前端文件生成。

[桌面发布流程](../portable/README.md)使用同一份源码，在 Windows 和 Linux 中检查解压后的应用，在 Apple 芯片 Mac 上构建并启动原生窗口。每个项目使用独立的发行标签和校验文件。
