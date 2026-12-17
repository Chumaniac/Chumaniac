# 公开体验

这里集中维护各产品的公开浏览器版。各项目独立部署在同名子目录，旧发行仓库保留历史安装包和发布证明。

| 体验 | 上游公开版本 | 历史发行 |
| --- | --- | --- |
| Chumanic Journal | [7687865](https://github.com/Chumaniac/chumanic-blog-app/commit/7687865603ca4f4ae06b5237d867f6124a644835) | [chumanic-blog-app Releases](https://github.com/Chumaniac/chumanic-blog-app/releases) |
| 墨评 | [c589a79](https://github.com/Chumaniac/inkwise-app/commit/c589a7944cf543cd875512668d0f8c19d30fa86c) | [inkwise-app Releases](https://github.com/Chumaniac/inkwise-app/releases) |
| 澜知海洋 | [dbf99ba](https://github.com/Chumaniac/marine-fisheries-app/commit/dbf99ba0d6a191779d5e1728d8dc27c8a36116e8) | [marine-fisheries-app Releases](https://github.com/Chumaniac/marine-fisheries-app/releases) |
| Haptic Bridge | [92bc8f4](https://github.com/Chumaniac/haptic-bridge-app/commit/92bc8f49ad558c6da7ef1b27c54bbd443bdcf287) | [haptic-bridge-app Releases](https://github.com/Chumaniac/haptic-bridge-app/releases) |
| Ordarc 日历 | [5d5df3a](https://github.com/Chumaniac/ordarc-experience-shell/commit/5d5df3a1a65c2c5705e15445de8e96c26a6c75df) | [ordarc-experience-shell Releases](https://github.com/Chumaniac/ordarc-experience-shell/releases) |

`site/` 保存可部署文件。墨评采用公开仓库的 `demo/dist/`，澜知海洋采用 `showcase/`，Ordarc 采用原日历发布文件。Haptic Bridge 的 `android-waveform.js` 和 `preset.js` 来自原站构建产物，更新时用公开源码的 `npm run build:browser` 重新生成。桌面版打包与发布仍按各产品的发行流程执行。
