<img src="showcase/marine.svg" width="56" height="56" alt="" />

# 澜知海洋

[![Build](https://github.com/Chumaniac/Chumaniac/actions/workflows/experiences.yml/badge.svg?branch=main)](https://github.com/Chumaniac/Chumaniac/actions/workflows/experiences.yml) [![License](https://img.shields.io/badge/license-MIT-555)](LICENSE)

交班前，找出重复的登记编号、漏填的渔获量和无效的作业时长。对照原单修正后，可以只把待处理的行交给下一班。

**[用 7 条示例记录检查交班表](https://chumaniac.github.io/Chumaniac/marine-fisheries-app/#handover)** · [看三种鱼的渔获趋势](https://chumaniac.github.io/Chumaniac/marine-fisheries-app/) · [下载桌面版](https://github.com/Chumaniac/Chumaniac/releases/tag/marine-desktop-2026.12.30.1) · [全部项目](https://chumaniac.github.io/Chumaniac/)

网页和三平台离线版使用模拟数据。Mac 压缩包中可选「澜知海洋 离线版」练习交班。要登记实际渔获、离线保存、联网同步或追踪加工和冷链交付，请使用 Mac 工作台。

## 下载

[Windows x64](https://github.com/Chumaniac/Chumaniac/releases/download/marine-desktop-2026.12.30.1/Marine-offline-windows-x64.zip) · [Mac（Apple 芯片）](https://github.com/Chumaniac/Chumaniac/releases/download/marine-desktop-2026.12.30.1/Marine-macos-arm64.zip) · [Linux x64](https://github.com/Chumaniac/Chumaniac/releases/download/marine-desktop-2026.12.30.1/Marine-offline-linux-x64.tar.gz)

解压后，Windows 双击 `Marine.exe`，Linux 运行 `./Marine`。使用时保留终端窗口，按 Ctrl+C 退出。

[![澜知海洋的观测趋势、网络状态与批次进度](docs/preview/online.png)](https://chumaniac.github.io/Chumaniac/marine-fisheries-app/)

## 交班前查漏、查重

在「重复编号」中查找鲐鱼，展开第 4 行。即使另一个鱼种被筛掉，仍可对照第 7 行的原单。点「只看改动」聚焦需要修正的字段，修正后可撤销。导出当前清单仍以筛选结果为准。

打开[网页版交班检查](https://chumaniac.github.io/Chumaniac/marine-fisheries-app/#handover)，用 7 行模拟登记练习，不用上传文件。

1. 选「重复编号」，展开第 4 行。两张原单显示第 7 行抄错了编号，点「按原单修正第 7 行」。两行都会保留。
2. 选「漏填或无效」，核对渔获量和作业时长。渔获可以是 0 公斤，时长必须大于 0。
3. 按 F8 跳到下一条待核对记录。下载 CSV 时只会导出当前显示的行。要带走完整登记表，先清空搜索，再选「全部」。

**交给下一班**　展开「换台电脑继续核对」，点「复制交班摘要」。摘要包含整班待核对和已修正的行号、鱼种、编号与核对结果，不受搜索或筛选影响。

**换台电脑继续**　刷新前展开「换台电脑继续核对」，点「保存进度」。在另一台电脑点「打开进度文件」，已修正的行会合并，已有修改会保留。合并后可逐条撤销。进度文件只适用于这张示例表，不会提交交班。

网页交班时，勾选「交班摘要附上待复核样本」，即可在复制的文字中带上当前最低分数和待复核样本编号。复核、撤销或调整分数线后，再次复制即可更新。该选项不会改变登记表 CSV 或进度文件。

## 逐条复核样本

在「样本复核清单」调整最低分数，勾选「只看待复核」。点「上一个」或「下一个」查看高亮的样本，确认后点「标为已复核」。误点可用「撤销上一步」找回。下载的 CSV 只包含当前筛选出的示例样本。

## 看趋势时怎样区分观测和预测

在「观测总览」切换鱼种，点选海区查看轨迹数和占比。六个海区的轨迹数相加，等于该鱼种近 30 分钟的轨迹总数。

拖动时间条或按左右键每次移动 15 分钟。固定预测时间后，模拟离线时会暂时显示最后一次观测，恢复联网后回到原来的预测时间。离线期间另选时间或解除固定，则以新选择为准。切到模拟离线后，曲线、表格和下载内容只保留历史观测。Mac 工作台会在断网、读取缓存或预测过期时隐藏预测值。

## 在 Mac 工作台登记实际渔获

- 创建采集工单，录入或导入观测记录。
- 检查缺失字段、单位和传感器标记，找出需要核对的记录。
- 查看渔情趋势和预测范围，导出当前数据。
- 为批次上传加密证据，记录登陆、加工、冷链和交付状态。
- 断网时可继续录入。在「待同步操作」查看进度。
- 装入自己的识别模型后，对图像做鱼种分类并人工复核。

## 安装 Mac 版

1. 在[发行页](https://github.com/Chumaniac/Chumaniac/releases/tag/marine-desktop-2026.12.30.1)下载 `Marine-macos-arm64.zip`，解压后把「澜知海洋」和「澜知海洋 离线版」放进「应用程序」。
2. 打开澜知海洋，按[使用说明](docs/user-guide.md)建立第一条采集记录。

安装包没有经过 Apple 公证，系统可能会拦截。可以用发行页的 `SHA256SUMS` 核对下载的文件，或者改为从源码运行。

## 给开发者

交班练习是[独立示例](showcase/index.html)，运行 `node tests/test_showcase.mjs` 可检查它。实际采集从[网页表单](web/src/collection-input.js)进入 [Python 接口](marine/api.py)，[工单](marine/collection_orders.py)与[数据质量检查](marine/data_quality.py)分别处理保存和复核。修改工作台后运行 `npm --prefix web test`。

### 从源码运行

需要 macOS 或 Linux、Python 3.12 和 [uv](https://docs.astral.sh/uv/)。

```sh
git clone https://github.com/Chumaniac/Chumaniac.git
cd Chumaniac/projects/marine-fisheries-app
uv venv --python 3.12
uv pip sync --python .venv/bin/python requirements.local.lock
.venv/bin/python tools/start_app.py --no-open
```

交班示例中，可在「换台电脑继续核对」下导出整班待办。即使只搜索了一个鱼种，清单也包含其他鱼种的待核对记录，并单列已修正行。

首次联网打开工作台并完成静态资源缓存后，断网也能查看已保存的观测图表。切换账号会清空当前视图。图表组件加载失败时，仍可展开数据表核对原始记录。

终端会给出本机访问地址。检查环境是否就绪：

```sh
.venv/bin/python tools/start_app.py --check-env
.venv/bin/python tools/check_contracts.py
```

## 系统要求

| 用法 | 要求 |
|---|---|
| 浏览器试用 | 当前版本的 Chrome、Edge、Safari 或 Firefox |
| Mac 版 | Apple 芯片，离线版需 macOS 13 或更高，工作台需 macOS 14 或更高 |
| 源码运行 | macOS 或 Linux，Python 3.12，uv |
| 图像识别（可选） | 自备 ONNX 模型和同次导出的 `report.json` |
| 外部服务（可选） | Kafka、Flink、IPFS、Fabric 需要另行部署 |

## 数据保存在哪里

工作区在 `~/Library/Application Support/MarineFisheries/workspace`（macOS）或 `~/.local/share/marine-fisheries/workspace`（Linux）。程序只监听本机地址。数据库、密钥和模型不要提交或分享。

没有接入 Fabric 时，批次记录只保存在本机，界面会标明未接入，不算链上存证。

## 文档

- [使用说明](docs/user-guide.md)
- [采集工单与交接](docs/collection-workorders.md)
- [批次处置摘要](docs/batch-disposition.md)
- [同步队列诊断](docs/queue-diagnostics.md) · [运行状态与存储预算](docs/operational-workload.md)
- [证据恢复](docs/evidence-recovery.md)
- [隐私与数据](docs/privacy.md) · [排错](docs/troubleshooting.md)
- [可选外部服务](docs/local-runtime.md) · [部署到自己的服务器](docs/production-readiness.md) · [接口定义](docs/openapi.json)
- [构建桌面程序](docs/build.md)
- [设计参考](docs/references.md) · [第三方许可](THIRD_PARTY_NOTICES.md)

## 参与

提交问题或改动前请看[贡献说明](CONTRIBUTING.md)；安全问题见[安全反馈](SECURITY.md)。代码以 [MIT](LICENSE) 许可发布。

[参与贡献](CONTRIBUTING.md) · [社区准则](CODE_OF_CONDUCT.md) · [安全说明](SECURITY.md) · [私下报告安全问题](https://github.com/Chumaniac/Chumaniac/security/advisories/new)

### 断网后继续采集

离线查看观测时，请核对保存时间。工作台只展示当前账户、站点、鱼种匹配且未满 24 小时的快照。快照过期后，工单和待同步记录仍保留。恢复连接后先查看待同步列表，遇到冲突请核对原请求。

支持 Web Locks 的浏览器会让同一来源的窗口依次读取和同步本机队列。其他环境仅在当前页面合并同步请求，建议只开一个工作台。收件确认仍以服务端回执为准。

[桌面发行记录](https://github.com/Chumaniac/Chumaniac/releases/tag/marine-desktop-2026.12.30.1) · [2026.12.18.4 安装包与校验文件](https://github.com/Chumaniac/Chumaniac/releases/tag/marine-desktop-2026.12.18.4) · [全部公开项目](../README.md)
