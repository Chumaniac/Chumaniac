# Mac 窗口程序（界面组件示例）

要使用命盘、问事与研习报告，直接打开 [Ordarc](https://chumanic.com/)。要写个人笔记，打开 [拾页](https://chumaniac.github.io/shiye-notes/)。下面的构建步骤仅供开发者验证组件。

把记录页面做成一个独立的 Mac 窗口程序，有自己的窗口、菜单和 Dock 图标，不需要一直开着终端或浏览器。它使用系统自带的 WebKit，只打包静态页面。构建器不再接受进程启动配置。后端启动器仅用于独立兼容性测试，不会编入 Ordarc。

## 构建

需要 macOS 命令行工具和 Node。在仓库目录运行：

```sh
npm run build
python3 desktop/build_app.py --output /a/new/output/directory
```

在输出目录里打开 `Ordarc.app`，或者复制到 `~/Applications`。构建器不会覆盖已有的程序，并且要求源码已经提交；想用未提交的改动试构建时加 `--preview`。

## 使用

- 记录保存在这个程序自己的存储里，和浏览器里的记录互不相通。要搬运记录时，在一边导出 JSON，在另一边导入。
- 导入的记录作为草稿打开，不会覆盖已保存的记录。
- Command-S 保存当前记录；有未保存的编辑时，关闭或重新载入窗口会先询问。
- 升级时保持程序标识和端口不变，否则程序会找不到原来的记录。

## 检查

```sh
xcrun swiftc -swift-version 5 desktop/LocalWebServer.swift desktop/tests/ServerTests.swift -o /tmp/ordarc-server-checks
/tmp/ordarc-server-checks
```

程序还带一个自检参数 `--smoke-check /private/result.json --snapshot /private/view.png`：它在一个不保存数据的临时会话里打开窗口，写出窗口和页面的基本信息后退出，不读取你保存的记录。

本地构建的程序使用临时签名，没有经过 Apple 公证。
