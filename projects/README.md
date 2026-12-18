# 公开体验

这里集中维护各产品的公开浏览器版。各项目独立部署在同名子目录，旧发行仓库保留历史安装包和发布证明。

| 体验 | 上游公开版本 | 历史发行 |
| --- | --- | --- |
| Chumanic Journal | [7687865](https://github.com/Chumaniac/chumanic-blog-app/commit/7687865603ca4f4ae06b5237d867f6124a644835) | [chumanic-blog-app Releases](https://github.com/Chumaniac/chumanic-blog-app/releases) |
| 墨评 | [a40632d](https://github.com/Chumaniac/inkwise-app/commit/a40632d9d38d1027b43444c8ad25f581f0733d56) | [inkwise-app Releases](https://github.com/Chumaniac/inkwise-app/releases) |
| 澜知海洋 | [6f93cfb](https://github.com/Chumaniac/marine-fisheries-app/commit/6f93cfb28c9e2e7b8e9c903dce7864165ae6af39) | [marine-fisheries-app Releases](https://github.com/Chumaniac/marine-fisheries-app/releases) |
| Haptic Bridge | [ffa3add](https://github.com/Chumaniac/haptic-bridge-app/commit/ffa3add71027ec328767fa7f2110e1b087722d8e) | [haptic-bridge-app Releases](https://github.com/Chumaniac/haptic-bridge-app/releases) |
| Ordarc 日历 | [16ed058](https://github.com/Chumaniac/ordarc-experience-shell/commit/16ed058eda2d10900bcde7a293fa345bdd7c9dd0) | [ordarc-experience-shell Releases](https://github.com/Chumaniac/ordarc-experience-shell/releases) |

`site/` 保存可部署文件。墨评采用公开仓库的 `demo/dist/`，澜知海洋采用 `showcase/`，Ordarc 采用原日历发布文件。Haptic Bridge 的 `android-waveform.js` 和 `preset.js` 来自原站构建产物，更新时用公开源码的 `npm run build:browser` 重新生成。桌面版打包与发布仍按各产品的发行流程执行。
