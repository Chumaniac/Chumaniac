# 公开体验与下载

[浏览全部七款工具](https://chumaniac.github.io/Chumaniac/) · [按系统下载](https://github.com/Chumaniac/Chumaniac#桌面版下载) · [阅读博客](https://chumaniac.github.io/Chumaniac/chumanic-blog/)

这里维护四款工具的公开体验版和桌面发布流程。点击项目名查看使用说明、源码和许可，点击「桌面版」下载应用和校验文件。

| 项目 | 直接试用 | 网页功能 | 下载 |
| --- | --- | --- | --- |
| [墨评](inkwise-app/) | [批改作文](https://chumaniac.github.io/Chumaniac/inkwise-app/) | 逐句写评语，对照两份稿件 | [桌面版](https://github.com/Chumaniac/Chumaniac/releases/tag/inkwise-desktop-2026.12.21) |
| [澜知海洋](marine-fisheries-app/) | [查交班表](https://chumaniac.github.io/Chumaniac/marine-fisheries-app/#handover) | 用示例渔获记录查重、补漏 | [桌面版](https://github.com/Chumaniac/Chumaniac/releases/tag/marine-desktop-2026.12.21) |
| [Haptic Bridge](haptic-bridge-app/) | [编排振动](https://chumaniac.github.io/Chumaniac/haptic-bridge-app/) | 预览波形，导出 Android 和 Apple 参数 | [桌面版](https://github.com/Chumaniac/Chumaniac/releases/tag/hapticbridge-desktop-2026.12.21) |
| [Ordarc 工作台](ordarc-experience-shell/) | [读命盘示例](https://chumaniac.github.io/Chumaniac/ordarc-experience-shell/) | 查看四柱、查农历、导出日程 | [桌面版](https://github.com/Chumaniac/Chumaniac/releases/tag/ordarc-desktop-2026.12.21) |

个人排盘请使用 [Ordarc 正式站](https://chumanic.com/)。澜知海洋的网页、Windows 和 Linux 版使用示例数据，实际采集需要 Mac 工作台。

## 其他项目

- [拾页笔记](https://github.com/Chumaniac/shiye-notes)　写读书笔记，对照旧稿，备份记录。
- [SkillSync](https://github.com/Chumaniac/skillsync)　检查技能说明和文件夹，查看声明的权限。
- [SkillTape](https://github.com/Chumaniac/skilltape)　对比日志，录制和重放命令。
- [Chumanic Journal](chumanic-blog/)　阅读开发笔记，保存文章和排版偏好。

<details>
<summary>历史源码和旧版本下载</summary>

四个原仓库已归档。下表保留整合时的提交和旧下载地址，后续更新在本仓库维护。

| 项目 | 首次导入的公开版本 | 历史发行 |
| --- | --- | --- |
| [墨评](inkwise-app/) | [47c96a8](https://github.com/Chumaniac/inkwise-app/commit/47c96a85af3c15d7703046d3bb7617cb4e145b0f) | [inkwise-app Releases](https://github.com/Chumaniac/inkwise-app/releases) |
| [澜知海洋](marine-fisheries-app/) | [707565f](https://github.com/Chumaniac/marine-fisheries-app/commit/707565fbc70b1436ec6be49720688fc275c73e4d) | [marine-fisheries-app Releases](https://github.com/Chumaniac/marine-fisheries-app/releases) |
| [Haptic Bridge](haptic-bridge-app/) | [92fad94](https://github.com/Chumaniac/haptic-bridge-app/commit/92fad94259fc79826276df7640f66ee3edf74618) | [haptic-bridge-app Releases](https://github.com/Chumaniac/haptic-bridge-app/releases) |
| [Ordarc 工作台](ordarc-experience-shell/) | [79220a6](https://github.com/Chumaniac/ordarc-experience-shell/commit/79220a6b3a8f94ea6403546e71e719b13be8ce0a) | [ordarc-experience-shell Releases](https://github.com/Chumaniac/ordarc-experience-shell/releases) |

[博客阅读页历史版 2026.11.17](https://github.com/Chumaniac/Chumaniac/releases/tag/legacy-journal-2026.11.17)

</details>

## 发布方式

[试用版导航](https://chumaniac.github.io/Chumaniac/)沿用原有网址。Ordarc 使用 `guide/`，墨评使用 `demo/dist/`，澜知海洋使用 `showcase/`，Haptic Bridge 执行 `npm ci` 和 `npm run build:browser` 后使用 `browser-dist/`。博客单独保留 `chumanic-blog/site/`。发布目录由 [stage.py](stage.py) 从各产品的前端文件生成。

[桌面发布流程](../portable/README.md)使用同一份源码，在 Windows 和 Linux 中检查解压后的应用，在 Apple 芯片 Mac 上构建并启动原生窗口。每个项目使用独立的发行标签和校验文件。
