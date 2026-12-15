# Windows 与 Linux 便携版

[按用途选择应用和下载版本](https://github.com/Chumaniac)。

便携版包含网页和本机启动程序，只在 127.0.0.1 打开内置文件。无需安装开发工具。请保留终端窗口，保存文件后按 Ctrl+C 退出。

## 从源码构建

在干净环境中准备 Git、Python 3.12 以上、Go 1.27.5 和 Node.js 24.17.0，在仓库根目录运行 `python portable/build.py`。脚本逐一拉取 versions.json 中指定的公开提交，编译、解压并启动测试。输出在 packages 目录，附 SHA-256 校验文件。

发布前核对来源版本和测试记录。工作流仅生成构建产物，无发布权限。

## Haptic Bridge 与 SkillSync 工作台

运行 `python portable/workbench.py` 会把 Node.js 24.17.0 和生产依赖放入独立目录，用压缩包解出的启动文件执行自检。Windows 请运行 Start.cmd，Linux 请运行 ./start.sh。网页会在本机打开，关闭终端前先保存工作。
