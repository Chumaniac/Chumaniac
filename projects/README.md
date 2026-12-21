# 公开体验

这里集中维护各产品的公开浏览器版。各项目独立部署在同名子目录，旧发行仓库保留历史安装包和发布证明。

| 体验 | 上游公开版本 | 历史发行 |
| --- | --- | --- |
| Chumanic Journal | [阅读页源码](https://github.com/Chumaniac/Chumaniac/tree/main/projects/chumanic-blog) | [2026.11.17 阅读页下载](https://github.com/Chumaniac/Chumaniac/releases/tag/legacy-journal-2026.11.17) |
| 墨评 | [47c96a8](https://github.com/Chumaniac/inkwise-app/commit/47c96a85af3c15d7703046d3bb7617cb4e145b0f) | [inkwise-app Releases](https://github.com/Chumaniac/inkwise-app/releases) |
| 澜知海洋 | [707565f](https://github.com/Chumaniac/marine-fisheries-app/commit/707565fbc70b1436ec6be49720688fc275c73e4d) | [marine-fisheries-app Releases](https://github.com/Chumaniac/marine-fisheries-app/releases) |
| Haptic Bridge | [92fad94](https://github.com/Chumaniac/haptic-bridge-app/commit/92fad94259fc79826276df7640f66ee3edf74618) | [haptic-bridge-app Releases](https://github.com/Chumaniac/haptic-bridge-app/releases) |
| Ordarc 工作台 | [79220a6](https://github.com/Chumaniac/ordarc-experience-shell/commit/79220a6b3a8f94ea6403546e71e719b13be8ce0a) | [ordarc-experience-shell Releases](https://github.com/Chumaniac/ordarc-experience-shell/releases) |

`site/` 保存可部署文件。墨评采用公开仓库的 `demo/dist/`，澜知海洋采用 `showcase/`，Ordarc 直接同步公开仓库的 `guide/`，包括示例、日历和正式站技法配图。Haptic Bridge 的 `android-waveform.js` 和 `preset.js` 来自原站构建产物，更新时用公开源码的 `npm run build:browser` 重新生成。桌面版打包与发布仍按各产品的发行流程执行。
