# Haptic Bridge Mac 程序

普通使用请下载[发行页](https://github.com/Chumaniac/Chumaniac/releases/tag/hapticbridge-desktop-2026.12.21)的安装包，它自带运行环境，不需要源码或另装 Node。

## 程序做什么

双击「Haptic Bridge.app」打开一个独立窗口，侧栏有设备、编辑、资料、偏好和记录入口。Command-S 保存当前模式；有未保存的编辑时关闭窗口会先询问。退出时只停止程序自己启动的后台服务。

- 窗口使用端口 19005。
- 模式库和偏好保存在 `~/Library/Application Support/HapticBridge/studio.json`。
- 只有两台固定的虚拟设备，不连接或扫描硬件。获取控制权、连接和播放都需要手动操作，重新打开后不会自动恢复。
- 设备输出和操作记录不保存。

## 从源码生成开发窗口

需要 macOS 13 或更高版本、Xcode Command Line Tools 和 Node 24。

```sh
npm run build
python3 desktop/build_app.py --output /a/new/output/directory
```

这样生成的窗口依赖源码目录，只用于开发。生成可以复制到别处的完整程序见[构建说明](../docs/build.md)。

程序使用本机临时签名，没有经过 Apple 公证。
