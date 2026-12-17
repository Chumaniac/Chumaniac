# 公开体验

这里集中维护各产品的公开浏览器版。各项目独立部署在同名子目录，旧发行仓库保留历史安装包和发布证明。

| 体验 | 上游公开版本 | 历史发行 |
| --- | --- | --- |
| Chumanic Journal | [7687865](https://github.com/Chumaniac/chumanic-blog-app/commit/7687865603ca4f4ae06b5237d867f6124a644835) | [chumanic-blog-app Releases](https://github.com/Chumaniac/chumanic-blog-app/releases) |
| 墨评 | [3a2ae00](https://github.com/Chumaniac/inkwise-app/commit/3a2ae00e18ceccb8a8096757c5d9d7bda2ef9f88) | [inkwise-app Releases](https://github.com/Chumaniac/inkwise-app/releases) |
| 澜知海洋 | [11b597e](https://github.com/Chumaniac/marine-fisheries-app/commit/11b597e76c3057069aa72452a5fceda49f926abd) | [marine-fisheries-app Releases](https://github.com/Chumaniac/marine-fisheries-app/releases) |
| Haptic Bridge | [2e7c84b](https://github.com/Chumaniac/haptic-bridge-app/commit/2e7c84bbbae2fa0cb0046966fa32d63abcbeb7ce) | [haptic-bridge-app Releases](https://github.com/Chumaniac/haptic-bridge-app/releases) |
| Ordarc 日历 | [aad07f2](https://github.com/Chumaniac/ordarc-experience-shell/commit/aad07f251053640bed1a55c852210cffc9797395) | [ordarc-experience-shell Releases](https://github.com/Chumaniac/ordarc-experience-shell/releases) |

`site/` 保存可部署文件。墨评采用公开仓库的 `demo/dist/`，澜知海洋采用 `showcase/`，Ordarc 采用原日历发布文件。Haptic Bridge 的 `android-waveform.js` 和 `preset.js` 来自原站构建产物，更新时用公开源码的 `npm run build:browser` 重新生成。桌面版打包与发布仍按各产品的发行流程执行。
