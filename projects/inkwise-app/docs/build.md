# 构建 墨评 的 Mac 应用

Windows 和 Linux 版可离线手动评分。Mac 工作台可接入另行安装的本地评分服务，实际使用需要 Apple 芯片和 macOS 15 或更高版本。 [查看各平台下载](../README.md#下载)

下面介绍如何从源码组装 Apple 芯片版应用。请在仓库根目录操作，构建 Mac 程序需安装 Xcode Command Line Tools。打包时请使用新的空白工作区，不要带入个人数据。

## 编译源码

前提：Python 3.12、uv；本机评分需另装 Ollama 与指定模型。macOS 原生 OCR 构建需要 Xcode Command Line Tools。

```sh
uv sync --frozen --no-dev --python 3.12
```

## 单独构建离线版

在两稿对照中标记需要返修的句子，写下每处建议，导出返修清单。需要本机模型评分时，请打开同包的墨评工作台。

```sh
python3 desktop/build_app.py --offline --output /tmp/new-offline
```

离线版使用独立的应用标识和存储，只打包静态页面。发布时在同一份源码上分别构建两个程序，将它们放在同一个 Mac 压缩包中，解压后分别检查签名并用 `--smoke-check` 启动。

## 准备运行时

准备一个可重定位的 Python 3.12 运行时副本，例如 uv 的 python-build-standalone 安装。不要复制开发虚拟环境；以下只安装到你创建的运行时副本。

```sh
uv pip sync --python /path/python-copy/bin/python3 --target /path/python-copy/lib/python3.12/site-packages requirements.desktop.lock
python3 desktop/prepare_runtime.py --output /tmp/new-runtime --python-runtime /path/python-copy
```

构建器保留 CPython、组件与依赖许可，不打包模型、用户数据库、配置或访问文件。

## 打包与验证

```sh
python3 desktop/build_app.py --runtime /tmp/new-runtime --output /tmp/new-apps
```

请为两个输出目录都指定尚不存在的路径，以免覆盖旧安装或数据。正式构建要求 Git 干净，运行清单绑定当前提交；本地未提交预览需显式 --preview。

把生成的应用复制到新目录，确认离开源码目录也能打开「帮助 → 使用指南」。分别在桌面和 390 像素宽的窗口检查。使用虚构作文检查评分、引用和导出。单独记录本地模型是否就绪以及是否真的调用过评分服务。

源码检查：

```sh
uv run --frozen --extra dev --extra retrieval --extra kafka pytest -q
```

本机生成的应用使用临时签名，未经 Apple 公证。发布时附上运行时版本、源码提交和 SHA-256 校验和，并保留随包组件的许可。

运行包从实际 Mach-O 部署目标计算最低系统版本，当前 Apple Silicon 包最低 macOS 15.0。orjson 原生库最低15.0；OCR 显式以13.0为目标编译。具体下载以 source-manifest.json 与应用信息为准。本机验收不等于其他系统版本已实机验收。


## 完整回归

在空闲的本机回环端口启动一次性 PostgreSQL、Neo4j、Chroma 和 Kafka。使用合成资料，测试结束后移除这组服务和数据卷。GitHub 的 Linux 检查执行全部测试并核对跳过数，macOS 另行检查本机启动和桌面打包。

```sh
set -eu
uv sync --frozen --extra dev --extra retrieval --extra kafka --extra language --extra postgres
export COMPOSE_PROJECT_NAME=inkwise-check-$$
trap 'docker compose -f deploy/compose.integration.yml --profile kafka down -v' EXIT
docker compose -f deploy/compose.integration.yml --profile kafka up -d --wait --wait-timeout 120
.venv/bin/python scripts/wait_test_services.py
INKWISE_RUN_LOCAL=1 INKWISE_RUN_INTEGRATION=1 INKWISE_RUN_KAFKA=1 .venv/bin/python -m pytest -q -rs
```
