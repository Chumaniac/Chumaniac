# Windows 与 Linux 便携版

[按用途选择应用和下载版本](https://github.com/Chumaniac)。

便携版包含网页和本机启动程序，只在 127.0.0.1 打开内置文件。无需安装开发工具。请保留终端窗口，保存文件后按 Ctrl+C 退出。

## 拾页笔记与 SkillSync

| 应用 | 便携版下载与校验 | 打包所用主线提交 |
| --- | --- | --- |
| 拾页笔记 | [Windows 和 Linux 离线版](https://github.com/Chumaniac/shiye-notes/releases/tag/desktop-2026.12.24.1) | [10db061794](https://github.com/Chumaniac/shiye-notes/commit/10db061794804f4c386210811099f0284afd7fa3) |
| SkillSync | [Windows 和 Linux 轻量版与工作台](https://github.com/Chumaniac/skillsync/releases/tag/desktop-2026.12.24.1) | [52f54d9c9a](https://github.com/Chumaniac/skillsync/commit/52f54d9c9a087e7c62bfde509383b8bfedf21115) |

这两个项目从各自仓库的固定提交构建。更新时先核对主线，在[版本清单](versions.json)中保留当前下载的 `published`，将新提交填入 `candidate`，在 [Desktop interaction checks](https://github.com/Chumaniac/Chumaniac/actions/workflows/desktop.yml) 选择对应产品和 `candidate`。核对每个平台的包名、来源提交和校验值，将 Windows、Linux 包与同一提交构建的 Mac 包一起发布到产品仓库的新 `desktop-` 标签。回取公开文件并核对校验值后，把 `candidate` 移到 `published`，同时更新[已发布版本记录](desktop/baseline.json)和作品集链接。此前的发行标签保留。

## 从源码构建

在干净环境中准备 Git、Python 3.12 以上、Go 1.27.5 和 Node.js 24.17.0，在仓库根目录运行 `python portable/build.py`。四个集中维护的应用从当前提交的 projects 子目录提取打包文件。拾页和 SkillSync 仍使用 versions.json 指定的独立公开提交。脚本编译、解压并启动测试。输出在 packages 目录，附 SHA-256 校验文件。

## 在 Chumaniac 发布四款集中维护的桌面应用

1. 选择 [Desktop interaction checks](https://github.com/Chumaniac/Chumaniac/actions/workflows/desktop.yml)，从 main 运行对应产品的 candidate。Windows 和 Linux 会解压启动应用，使用 Chrome 检查功能和退出行为。此步骤只有读取权限。
2. 在 Apple 芯片 Mac 上使用干净的同一提交，准备 GitHub CLI、Xcode 命令行工具、Python 3.12 和 Node.js 24.17.0。墨评和澜知海洋分别按该项目 docs/build.md 准备独立、可重定位的 Python 运行时。
3. 在仓库根运行 `python3 portable/release.py 项目目录名 YYYY.MM.DD 运行编号 --draft`。墨评和澜知海洋还需传入 `--python-runtime 运行时目录`。项目目录名取自 `projects/`，例如 `ordarc-experience-shell`。脚本核对工作流、提交和每个文件的测试记录，打包并在隔离模式启动 Mac 版，生成 SHA256SUMS，最后上传并核对草稿。省略 `--draft` 仅生成本地包。
4. 逐个核对草稿文件及来源提交，人工发布对应标签。发布后从公开地址重新下载并核对 SHA256SUMS，更新 `portable/desktop/baseline.json`、项目说明和主页的固定版本链接。使用 published 重新检查正式下载的 Windows 与 Linux 包。保留现有发行标签，禁止覆盖旧包。

## Haptic Bridge 与 SkillSync 工作台

运行 `python portable/workbench.py` 会把 Node.js 24.17.0 和生产依赖放入独立目录，用压缩包解出的启动文件执行自检。Windows 请运行 Start.cmd，Linux 请运行 ./start.sh。网页会在本机打开，关闭终端前先保存工作。
