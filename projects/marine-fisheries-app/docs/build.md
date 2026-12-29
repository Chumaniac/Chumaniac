# 构建 澜知海洋 的 Mac 应用

Windows 和 Linux 提供可离线运行的示例。现场采集、离线队列和批次追踪请使用 Mac 工作台。 [查看各平台下载](../README.md#下载)

下面介绍如何从源码组装 Apple 芯片版应用。请在仓库根目录操作，构建 Mac 程序需安装 Xcode Command Line Tools。打包时请使用新的空白工作区，不要带入个人数据。

## 编译源码

前提：Python 3.12、uv。前端修改需要 Node 24；外部 JVM/Go 服务是进阶选项。

```sh
uv venv --python 3.12
uv pip sync --python .venv/bin/python requirements.local.lock
```

## 单独构建离线版

使用模拟数据练习复核与交班。复制交班摘要前可以勾选待复核样本，附上阈值和编号。需要采集和批次管理时，请打开同包的澜知海洋工作台。

```sh
python3 desktop/build_app.py --offline --output /tmp/new-offline
```

离线版使用独立的应用标识和存储，只打包静态页面。发布时在同一份源码上分别构建两个程序，将它们放在同一个 Mac 压缩包中，解压后分别检查签名并用 `--smoke-check` 启动。

## 准备运行时

准备一个可重定位的 Python 3.12 运行时副本，例如 uv 的 python-build-standalone 安装。不要复制开发虚拟环境；以下只安装到你创建的运行时副本。

```sh
uv pip sync --python /path/python-copy/bin/python3 --target /path/python-copy/lib/python3.12/site-packages requirements.local.lock
python3 desktop/prepare_runtime.py --output /tmp/new-runtime --python-runtime /path/python-copy
```

构建器保留 CPython、组件与依赖许可，不打包模型、用户数据库、配置或访问文件。

## 打包与验证

```sh
python3 desktop/build_app.py --runtime /tmp/new-runtime --output /tmp/new-apps
```

请为两个输出目录都指定尚不存在的路径，以免覆盖旧安装或数据。正式构建要求 Git 干净，运行清单绑定当前提交；本地未提交预览需显式 --preview。

把生成的应用复制到新目录，确认离开源码目录也能打开「帮助 → 使用指南」。分别在桌面和 390 像素宽的窗口检查。用模拟观测检查新建工单、离线保存和恢复连接后的同步结果。要验证现场设备或外部服务，请在测试记录中单独标明。

源码检查：

```sh
uv pip sync --python .venv/bin/python requirements.lock
.venv/bin/python -m pytest -q
```

本机生成的应用使用临时签名，未经 Apple 公证。发布时附上运行时版本、源码提交和 SHA-256 校验和，并保留随包组件的许可。

运行包从实际 Mach-O 部署目标计算最低系统版本，当前 Apple Silicon 包最低 macOS 14.0。NumPy 原生运行库最低14.0。具体下载以 source-manifest.json 与应用信息为准。本机验收不等于其他系统版本已实机验收。
