<img src="web/assets/mark.svg" width="56" height="56" alt="" />

# 墨评 Inkwise

[![Build](https://github.com/Chumaniac/Chumaniac/actions/workflows/experiences.yml/badge.svg?branch=main)](https://github.com/Chumaniac/Chumaniac/actions/workflows/experiences.yml) [![License](https://img.shields.io/badge/license-MIT-555)](LICENSE)

给作文打分时，点一条评语就能回到对应的原句。学生交来第二稿后，把两稿放在一起，逐处核对改了什么，再把评语和分数整理成报告。

**[打开在线批改页](https://chumaniac.github.io/Chumaniac/inkwise-app/)** · [下载桌面版](https://github.com/Chumaniac/Chumaniac/releases/tag/inkwise-desktop-2026.12.30.1) · [准备 Mac 本地评分模型](docs/local-model-setup.md) · [全部项目](https://chumaniac.github.io/Chumaniac/)

## 先用示例对照两稿

打开「对照两稿」，点「看看修改示例」。筛选改写的句子或搜索原句，核对一处后点「标为已看」，再点「下一处未看」。也可选择「只看未看」，每标完一处就自动前进。点「显示全部」可撤销误标。点「下载当前清单」可保存筛选后的改动片段和已看状态，文本中含作文原句，请妥善保管。用键盘时，F7 和 Shift + F7 可以在改动之间来回跳转。

网页对照时，点「加入返修单」可以给这一处写一条老师建议。换到另一句或切换筛选后再回来，建议仍会保留。「下载全部返修项」按原文顺序列出选中的句子和建议。编辑任一稿前请先下载，标记和建议会随对照结果一起清空。

修正原文后，修改稿会留在对照框里。再点「查看改动」即可重新比较，已看进度随之重置。对照时编辑框会收起，点「编辑修改稿」可以接着写。修改稿不随报告保存，切换作文或关闭页面前，点「下载修改稿 .txt」单独保留。

## 下载

[Windows x64](https://github.com/Chumaniac/Chumaniac/releases/download/inkwise-desktop-2026.12.30.1/Inkwise-offline-windows-x64.zip) · [Mac（Apple 芯片）](https://github.com/Chumaniac/Chumaniac/releases/download/inkwise-desktop-2026.12.30.1/Inkwise-macos-arm64.zip) · [Linux x64](https://github.com/Chumaniac/Chumaniac/releases/download/inkwise-desktop-2026.12.30.1/Inkwise-offline-linux-x64.tar.gz)

网页默认在本机手动评分。选用「AI 辅助批改」时，先删去个人信息，再核对[发送范围与授权](docs/privacy.md)。建议不会自动写入成绩。Windows 和 Linux 离线版由老师手动评分，Mac 版还可用本地模型辅助评分。老师确认前，报告标为草稿。

解压后，Windows 双击 `Inkwise.exe`，Linux 运行 `./Inkwise`。使用时保留终端窗口，按 Ctrl+C 退出。

[![墨评的作文原文、评分与教师复核界面](docs/preview/online.png)](https://chumaniac.github.io/Chumaniac/inkwise-app/)

## 批改、保存和接着评阅

原文上方带勾的编号表示已经写过教师旁批。点「待写」或在旁批框按 Ctrl / ⌘ + Enter，跳到下一处空白旁批。删空内容后，该处会重新计入待写。

- 粘贴作文或上传原稿图片。点击待核对的片段，在原文中定位，再对照原稿修改。
- 点评分项直接改分，按回车填写下一项。可从评语跳回原句核对依据。
- 修改分数和评语，保存教师的最终意见。
- 网页版支持分次批改。点「导出报告」保存 JSON 草稿，下次点「打开评阅文件」，核对原文后从第一处空分接着填。

草稿包含作文和评语，请保管好文件。原稿图片需单独保存。已确认的网页报告也可以重新打开，复核后才能再次下载学生版。

## 安装 Mac 版

1. 在[发行页](https://github.com/Chumaniac/Chumaniac/releases/tag/inkwise-desktop-2026.12.30.1)下载 `Inkwise-macos-arm64.zip`，解压后把「墨评」和「墨评 离线版」放进「应用程序」。逐句写建议请打开离线版，本机模型评分请打开「墨评」。
2. 按[准备本机评分服务](docs/local-model-setup.md)安装 Ollama 和评分模型。
3. 打开墨评。首次启动会创建工作区和登录用的 `teacher-access.txt`。评分模型未就绪时，按窗口里的说明准备，再点「重新检查并打开工作区」。

安装包没有经过 Apple 公证，系统可能会拦截。可以用发行页的 `SHA256SUMS` 核对下载的文件，或者改为从源码运行。

## 给开发者

[网页试用版](demo/dist/)可独立运行。完整工作台的[原文与评分界面](web/workspace.js)通过 [FastAPI](src/inkwise/api.py) 调用[评分流程](src/inkwise/grading.py)。涉及报告导出时，还要检查[教师确认和原文版本](src/inkwise/report_readiness.py)。

改网页示例后运行 `node tests/test_demo.mjs`，改教师工作台后运行 `node tests/test_workspace.mjs`。请用虚构作文重现问题，勿在公开反馈里附学生原稿或工作区文件。

### 从源码运行

需要 macOS 或 Linux、Python 3.12 和 [uv](https://docs.astral.sh/uv/)。

```sh
git clone https://github.com/Chumaniac/Chumaniac.git
cd Chumaniac/projects/inkwise-app
uv sync --frozen --no-dev --python 3.12
.venv/bin/python scripts/start_local.py --no-open --start-model
```

终端会给出本机访问地址。`--start-model` 只启动已安装的 Ollama 服务，不会下载模型；模型的准备方法见[准备本机评分服务](docs/local-model-setup.md)。

检查环境是否就绪：

```sh
.venv/bin/inkwise doctor
.venv/bin/inkwise teaching-check --directory teaching --json
```

## 系统要求

| 用法 | 要求 |
|---|---|
| 浏览器试用 | 当前版本的 Chrome、Edge、Safari 或 Firefox |
| Mac 版 | Apple 芯片，离线版需 macOS 13 或更高，工作台需 macOS 15 或更高 |
| 源码运行 | macOS 或 Linux，Python 3.12，uv |
| 本机评分 | Ollama；默认模型 Qwen2.5-7B，下载约 4.7 GB |

## 数据保存在哪里

工作区在 `~/Library/Application Support/InkwiseK12/workspace`（macOS）或 `~/.local/share/inkwise-k12/workspace`（Linux）。程序只监听本机地址。`teacher-access.txt` 是登录凭据，不要上传或分享。

内置 13 套练习用评分表。正式评阅请按学校的评分标准核对。

## 文档

- [使用说明](docs/user-guide.md)
- [准备本机评分服务](docs/local-model-setup.md)
- [改用 DeepSeek API 评分](docs/deepseek-api.md)
- [首稿与修订稿](docs/writing-revisions.md)
- [隐私与数据](docs/privacy.md) · [备份与恢复](docs/workspace-recovery.md)
- [排错](docs/troubleshooting.md)
- [练习环境与可选服务](docs/quickstart.md) · [部署与运行](docs/operations.md) · [进阶功能](docs/complete-workflows.md)
- [教学资料包](teaching/README.md)
- [构建桌面程序](docs/build.md)
- [设计参考](docs/references.md) · [第三方许可](THIRD_PARTY_NOTICES.md)

## 参与

提交问题或改动前请看[贡献说明](CONTRIBUTING.md)；安全问题见[安全反馈](SECURITY.md)。代码以 [MIT](LICENSE) 许可发布。

[参与贡献](CONTRIBUTING.md) · [社区准则](CODE_OF_CONDUCT.md) · [安全说明](SECURITY.md) · [私下报告安全问题](https://github.com/Chumaniac/Chumaniac/security/advisories/new)

[桌面发行记录](https://github.com/Chumaniac/Chumaniac/releases/tag/inkwise-desktop-2026.12.30.1) · [2026.12.18.4 安装包与校验文件](https://github.com/Chumaniac/Chumaniac/releases/tag/inkwise-desktop-2026.12.18.4) · [全部公开项目](../README.md)
