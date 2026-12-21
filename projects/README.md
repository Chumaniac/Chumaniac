# 公开体验

这里集中维护各产品的公开浏览器版。各项目独立部署在同名子目录，旧发行仓库保留历史安装包和发布证明。

| 体验 | 上游公开版本 | 历史发行 |
| --- | --- | --- |
| Chumanic Journal | [阅读页源码](https://github.com/Chumaniac/Chumaniac/tree/main/projects/chumanic-blog) | [2026.11.17 阅读页下载](https://github.com/Chumaniac/Chumaniac/releases/tag/legacy-journal-2026.11.17) |
| 墨评 | [6bb5bd0](https://github.com/Chumaniac/inkwise-app/commit/6bb5bd0b4c5b9683b9775e4c0689e424a2caa749) | [inkwise-app Releases](https://github.com/Chumaniac/inkwise-app/releases) |
| 澜知海洋 | [3c11531](https://github.com/Chumaniac/marine-fisheries-app/commit/3c115312dd54f489027e30a2fd92e1bb232fd36f) | [marine-fisheries-app Releases](https://github.com/Chumaniac/marine-fisheries-app/releases) |
| Haptic Bridge | [81078af](https://github.com/Chumaniac/haptic-bridge-app/commit/81078af1cc07ee02b7166a8bb094f297e817fc8e) | [haptic-bridge-app Releases](https://github.com/Chumaniac/haptic-bridge-app/releases) |
| Ordarc 日历 | [832e65c](https://github.com/Chumaniac/ordarc-experience-shell/commit/832e65c2c70cfd577cd83431072f50e1a4f48326) | [ordarc-experience-shell Releases](https://github.com/Chumaniac/ordarc-experience-shell/releases) |

`site/` 保存可部署文件。墨评采用公开仓库的 `demo/dist/`，澜知海洋采用 `showcase/`，Ordarc 采用原日历发布文件。Haptic Bridge 的 `android-waveform.js` 和 `preset.js` 来自原站构建产物，更新时用公开源码的 `npm run build:browser` 重新生成。桌面版打包与发布仍按各产品的发行流程执行。
