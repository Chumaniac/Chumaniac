# 公开体验

这里集中维护各产品的公开浏览器版。各项目独立部署在同名子目录，旧发行仓库保留历史安装包和发布证明。

| 体验 | 上游公开版本 | 历史发行 |
| --- | --- | --- |
| Chumanic Journal | [7687865](https://github.com/Chumaniac/chumanic-blog-app/commit/7687865603ca4f4ae06b5237d867f6124a644835) | [chumanic-blog-app Releases](https://github.com/Chumaniac/chumanic-blog-app/releases) |
| 墨评 | [6c0e82d](https://github.com/Chumaniac/inkwise-app/commit/6c0e82d4983a57e75ccfe80059915ae8b369ccd3) | [inkwise-app Releases](https://github.com/Chumaniac/inkwise-app/releases) |
| 澜知海洋 | [ac8c30e](https://github.com/Chumaniac/marine-fisheries-app/commit/ac8c30ec7c6a656b475a96da9c87f2a2b580cc7e) | [marine-fisheries-app Releases](https://github.com/Chumaniac/marine-fisheries-app/releases) |
| Haptic Bridge | [d74d8b5](https://github.com/Chumaniac/haptic-bridge-app/commit/d74d8b5d6912e3a8164f6d3ff9fbfd463d35cdfe) | [haptic-bridge-app Releases](https://github.com/Chumaniac/haptic-bridge-app/releases) |
| Ordarc 日历 | [ec1707d](https://github.com/Chumaniac/ordarc-experience-shell/commit/ec1707d13cd6ee8e10e8695f015f0ab67a2595b0) | [ordarc-experience-shell Releases](https://github.com/Chumaniac/ordarc-experience-shell/releases) |

`site/` 保存可部署文件。墨评采用公开仓库的 `demo/dist/`，澜知海洋采用 `showcase/`，Ordarc 采用原日历发布文件。Haptic Bridge 的 `android-waveform.js` 和 `preset.js` 来自原站构建产物，更新时用公开源码的 `npm run build:browser` 重新生成。桌面版打包与发布仍按各产品的发行流程执行。
