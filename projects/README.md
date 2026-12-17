# 公开体验

这里集中维护各产品的公开浏览器版。各项目独立部署在同名子目录，旧发行仓库保留历史安装包和发布证明。

| 体验 | 上游公开版本 | 历史发行 |
| --- | --- | --- |
| Chumanic Journal | [7687865](https://github.com/Chumaniac/chumanic-blog-app/commit/7687865603ca4f4ae06b5237d867f6124a644835) | [chumanic-blog-app Releases](https://github.com/Chumaniac/chumanic-blog-app/releases) |
| 墨评 | [87aea4f](https://github.com/Chumaniac/inkwise-app/commit/87aea4fa64f261746cbcb5a782b1e5b11dfc63b5) | [inkwise-app Releases](https://github.com/Chumaniac/inkwise-app/releases) |
| 澜知海洋 | [dcdc49c](https://github.com/Chumaniac/marine-fisheries-app/commit/dcdc49cddd751f37e34a216e41478ec58efbb5c9) | [marine-fisheries-app Releases](https://github.com/Chumaniac/marine-fisheries-app/releases) |
| Haptic Bridge | [8d3c006](https://github.com/Chumaniac/haptic-bridge-app/commit/8d3c0068ca2dfb4189d285a9c2cb8ddd78006dcc) | [haptic-bridge-app Releases](https://github.com/Chumaniac/haptic-bridge-app/releases) |
| Ordarc 日历 | [eaa8ab4](https://github.com/Chumaniac/ordarc-experience-shell/commit/eaa8ab450237745e2e67d1b3d7c8e8209b2327ee) | [ordarc-experience-shell Releases](https://github.com/Chumaniac/ordarc-experience-shell/releases) |

`site/` 保存可部署文件。墨评采用公开仓库的 `demo/dist/`，澜知海洋采用 `showcase/`，Ordarc 采用原日历发布文件。Haptic Bridge 的 `android-waveform.js` 和 `preset.js` 来自原站构建产物，更新时用公开源码的 `npm run build:browser` 重新生成。桌面版打包与发布仍按各产品的发行流程执行。
