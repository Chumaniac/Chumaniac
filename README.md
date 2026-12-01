# Chumaniac

我做可以在本机使用的工具，也把适合直接体验的部分做成浏览器样例。下面提供试用和公开下载入口；源码、安装步骤与支持范围见各项目仓库。

| 项目 | 可以先体验什么 | 入口 |
| --- | --- | --- |
| [SkillTape](https://github.com/Chumaniac/skilltape) | 核对应有与实收数量、筛选差异、导出 CSV/JSON；本机版可记录和重放工作流。 | [在线试用](https://chumaniac.github.io/skilltape/) · [v0.5.1 下载](https://github.com/Chumaniac/skilltape/releases/tag/v0.5.1) |
| [SkillSync](https://github.com/Chumaniac/skillsync) | 检查 SKILL.md 并定位行列错误；本机核验台支持目录核验、修复备份与独立副本恢复。 | [在线试用](https://chumaniac.github.io/skillsync/) · [v0.4.1 下载](https://github.com/Chumaniac/skillsync/releases/tag/v0.4.1) |
| [墨评 Inkwise](https://github.com/Chumaniac/inkwise-app) | 在合成作文中定位原文、核对评分依据、保存教师复核，并体验调用回执核对。 | [在线试用](https://chumaniac.github.io/inkwise-app/) · [浏览器包](https://github.com/Chumaniac/inkwise-app/releases/tag/showcase-2026.11.16) |
| [澜知海洋](https://github.com/Chumaniac/marine-fisheries-app) | 切换合成观测、导出 CSV，核对批次证据与验收规则说明。 | [在线试用](https://chumaniac.github.io/marine-fisheries-app/) · [浏览器包](https://github.com/Chumaniac/marine-fisheries-app/releases/tag/showcase-2026.11.16) |
| [Haptic Bridge](https://github.com/Chumaniac/haptic-bridge-app) | 从固定节奏编排强度与时长、预览波形，并导出 Android 参数。 | [在线试用](https://chumaniac.github.io/haptic-bridge-app/) · [浏览器包](https://github.com/Chumaniac/haptic-bridge-app/releases/tag/showcase-2026.11.16) |
| [Ordarc](https://github.com/Chumaniac/ordarc-experience-shell) | 保存研习笔记、比较正文版本、搜索和导入导出记录。 | [在线试用](https://chumaniac.github.io/ordarc-experience-shell/) · [浏览器包](https://github.com/Chumaniac/ordarc-experience-shell/releases/tag/showcase-2026.11.16-2) |
| [Chumanic Journal](https://github.com/Chumaniac/chumanic-blog-app) | 检索公开短文、调整排版、保存篇目，导入导出阅读设置。 | [在线试用](https://chumaniac.github.io/chumanic-blog-app/) · [浏览器包](https://github.com/Chumaniac/chumanic-blog-app/releases/tag/showcase-2026.11.17) |

## 工程实现

- **SkillTape** 使用 Rust 读取可追溯的运行证据。证据检查有独立的等待容量、超时和重试信号。[并发处理源码](https://github.com/Chumaniac/skilltape/tree/codex/portfolio-load-20261201)
- **SkillSync** 使用 TypeScript 实现本机核验、历史快照和可恢复的批次证据。并发读可以共享同一轮文件扫描，各请求仍独立筛选和分页。[并发处理源码](https://github.com/Chumaniac/skillsync/tree/codex/portfolio-load-20261201)
- **Chumanic Journal** 提供静态阅读页面、阅读设置和可离线验证的发布包。源站发布流程另有当前版本核对、构建验证和回退检查。

浏览器包与本机工具分别交付，功能和系统支持以对应发行说明为准。公开样例使用合成材料或原创公开内容。

[Ordarc 命盘与研习正式站](https://chumanic.com/)
