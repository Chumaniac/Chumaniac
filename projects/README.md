# 公开体验与下载

[浏览全部项目](https://chumaniac.github.io/Chumaniac/) · [GenkoyAI 创作流程与截图](https://chumaniac.github.io/Chumaniac/fieldnotes/genkoy/) · [按系统下载](downloads.md) · [阅读博客](https://chumaniac.github.io/Chumaniac/chumanic-blog/)

这里维护四款工具的公开体验版和桌面发布流程。点击项目名查看使用说明、源码和许可，点击「桌面版」下载应用和校验文件。

| 项目 | 直接试用 | 网页功能 | 下载 |
| --- | --- | --- | --- |
| [墨评](inkwise-app/) | [对照两稿](https://chumaniac.github.io/Chumaniac/inkwise-app/?case=revision) | 对照两稿，逐句写建议并下载返修单 | [桌面版](https://github.com/Chumaniac/Chumaniac/releases/tag/inkwise-desktop-2026.12.29.1) |
| [澜知海洋](marine-fisheries-app/) | [复核样本](https://chumaniac.github.io/Chumaniac/marine-fisheries-app/#review) | 查重、补漏，交班时附上待复核样本 | [桌面版](https://github.com/Chumaniac/Chumaniac/releases/tag/marine-desktop-2026.12.29.1) |
| [Haptic Bridge](haptic-bridge-app/) | [编排振动](https://chumaniac.github.io/Chumaniac/haptic-bridge-app/?case=double) | 保留停顿调整时长，导出 Android 和 Apple 参数 | [桌面版](https://github.com/Chumaniac/Chumaniac/releases/tag/hapticbridge-desktop-2026.12.29.1) |
| [Ordarc 工作台](ordarc-experience-shell/) | [安排日程](https://chumaniac.github.io/Chumaniac/ordarc-experience-shell/#calendar) | 查看四柱、查农历、导出每周或隔周日程 | [桌面版](https://github.com/Chumaniac/Chumaniac/releases/tag/ordarc-desktop-2026.12.29.1) |

个人排盘请使用 [Ordarc 正式站](https://chumanic.com/)。澜知海洋的网页、Windows 和 Linux 版使用示例数据，实际采集需要 Mac 工作台。

## 其他项目

- [拾页笔记](https://github.com/Chumaniac/shiye-notes)　写读书笔记，单独导出未完成的待办。 [下载桌面版](https://github.com/Chumaniac/shiye-notes/releases/tag/desktop-2026.12.29.1)
- [SkillSync](https://github.com/Chumaniac/skillsync)　复查整批技能说明，用本机版查看文件夹和声明的权限。 [下载桌面版](https://github.com/Chumaniac/skillsync/releases/tag/desktop-2026.12.29.1)
- [SkillTape](https://github.com/Chumaniac/skilltape)　对比日志、核对清单。[Windows、Mac 和 Linux 桌面版](https://github.com/Chumaniac/skilltape/releases/tag/v0.6.3)共用一套工作台，重放需要 Mac 或 Linux。
- [Chumanic Journal](chumanic-blog/)　阅读开发笔记，保存文章和排版偏好。

<details>
<summary>上一版安装包与校验文件</summary>

首次安装请用上方的桌面版。需要回退时，请先备份数据。下表列出各独立仓库最后发布的安装包，下载后可用同一版本的 SHA256SUMS 核对文件。

| 项目 | 原仓库末次提交 | 安装包与校验文件 |
| --- | --- | --- |
| [墨评](inkwise-app/) | `47c96a8` | [2026.12.18.4](https://github.com/Chumaniac/Chumaniac/releases/tag/inkwise-desktop-2026.12.18.4) |
| [澜知海洋](marine-fisheries-app/) | `707565f` | [2026.12.18.4](https://github.com/Chumaniac/Chumaniac/releases/tag/marine-desktop-2026.12.18.4) |
| [Haptic Bridge](haptic-bridge-app/) | `92fad94` | [2026.12.18.4](https://github.com/Chumaniac/Chumaniac/releases/tag/hapticbridge-desktop-2026.12.18.4) |
| [Ordarc 工作台](ordarc-experience-shell/) | `79220a6` | [2026.12.18.4](https://github.com/Chumaniac/Chumaniac/releases/tag/ordarc-desktop-2026.12.18.4) |

[博客阅读页历史版 2026.11.17](https://github.com/Chumaniac/Chumaniac/releases/tag/legacy-journal-2026.11.17)

</details>

## 发布方式

[试用版导航](https://chumaniac.github.io/Chumaniac/)沿用原有网址。Ordarc 使用 `guide/`，墨评使用 `demo/dist/`，澜知海洋使用 `showcase/`，Haptic Bridge 执行 `npm ci` 和 `npm run build:browser` 后使用 `browser-dist/`。博客单独保留 `chumanic-blog/site/`。发布目录由 [stage.py](stage.py) 从各产品的前端文件生成。

[桌面发布流程](../portable/README.md)使用同一份源码，在 Windows 和 Linux 中检查解压后的应用，在 Apple 芯片 Mac 上构建并启动原生窗口。每个项目使用独立的发行标签和校验文件。
