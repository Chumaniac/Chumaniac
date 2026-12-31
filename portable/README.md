# Windows 与 Linux 便携版

[按用途选择应用和下载版本](https://github.com/Chumaniac)。

便携版包含网页和本机启动程序，只在 127.0.0.1 打开内置文件。无需安装开发工具。请保留终端窗口，保存文件后按 Ctrl+C 退出。

## 拾页笔记与 SkillSync

| 应用 | 便携版下载与校验 | 打包所用主线提交 |
| --- | --- | --- |
| 拾页笔记 | [Windows 和 Linux 离线版](https://github.com/Chumaniac/shiye-notes/releases/tag/desktop-2026.12.31.2) | [b759186e51](https://github.com/Chumaniac/shiye-notes/commit/b759186e514d4c53288b651cc33fe05aad05bb57) |
| SkillSync | [Windows 和 Linux 轻量版与工作台](https://github.com/Chumaniac/skillsync/releases/tag/desktop-2026.12.31.2) | [06b2eb5c2a](https://github.com/Chumaniac/skillsync/commit/06b2eb5c2a4849e382f042fb50cf3dd026da79c2) |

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

## 七款工具自动发布

维护者在 Apple 芯片 Mac 上启用 `install_release_agent.py --enable` 后，登录期间每 10 分钟检查四个仓库的 main。依赖这台 Mac 的网络、Xcode 命令行工具、Python 3.12 和已登录 Chumaniac 的 GitHub CLI。无须在仓库间传递令牌。Mac 离线时保留进度，下次在线继续。普通使用者无须安装发布工具。

- 执行变更前逐一核对本机协调器代码与已拉取的主页主线。工具版本有变化时暂停，需审阅并重新安装。更新外部产品链接时重新核对原构建运行，保留已完成的安装包。只清理工具生成且已合入主线的同一分支提交，分支前进时停止清理。
- 只发布相对上次公开源码有功能变化的产品。仅修改说明、下载链接、来源清单和测试不触发。网页沿用各仓 Pages。没有触发网页构建时，协调器请求同一 main 的 Pages 构建并等待成功。
- 六款工具按产品固定源码版本，调用 desktop.yml。Windows 和 Linux 检查解压后的程序、交互与退出，Mac 检查签名、启动、隔离存储与源码。协调器校验每个工作流、文件及 SHA-256 回执，再创建草稿，上传后比对完整清单才公开。版本为日期加当日序号。
- SkillTape 沿用自己的语义版本和发布工作流。若没有升版，先提交补丁版本 PR，完成检查后合入。等待对应提交的 CI、用户版验证和网页构建，再推送不可变版本标签。发布工作流执行三平台打包和验收。发布后额外检查 Windows 安装器。
- 从公开地址重新下载校验。标题页、项目说明、下载指南、作品集和包校验基线通过 PR 更新。合并前检查 PR 提交、基线及全部状态，发布后比对线上 downloads.json。仓库保护要求人工审核时等待审核。

### 维护与恢复

维护目录为 `~/Library/Application Support/Chumaniac/Releases`。其中 node 为含 LICENSE 的官方 Node.js 24.17.0 发行包，inkwise-app-python 和 marine-fisheries-app-python 为按各自锁文件准备的独立 Python 3.12 运行时。与各目录同级的 `<项目名>.lock.sha256` 保存对应 requirements.desktop.lock 或 requirements.local.lock 的摘要。锁文件更新后按新依赖重新准备并验证运行时，再更新摘要。启动器不会修改开发工作区或自动替换已安装的协调器。

在已审阅的仓库根目录中执行以下命令。首条仅查看计划，第二条部署并启用本机任务，第三条手动推进一轮。

```sh
python3.12 portable/auto_release.py
python3.12 portable/install_release_agent.py --enable
python3.12 "$HOME/Library/Application Support/Chumaniac/Releases/runner/portable/auto_release.py" --apply
```

检查 releases.log、errors.log 和 cache 下各提交的 state.json。遇到未确认的请求，先按仓库、提交和时间核对 GitHub 运行或草稿。已上传文件只补缺，摘要不一致、已有陌生标签、分支变化或检查失败会停止对应发布。仅对 GitHub 明确标注未分配到执行器、没有运行过任何步骤的作业，在原工作流上最多补排两次。测试失败或主动取消不自动重跑。保留已验证资产和旧版链接，禁止移动标签。更新协调器时等在途任务结束，再从已核验的提交运行安装命令。

暂停当前会话的调度可执行 `launchctl bootout gui/$(id -u)/io.github.chumaniac.desktop-releases`。要在以后登录时也保持停用，可将同名 plist 移出 ~/Library/LaunchAgents。重新启用时运行安装命令。
