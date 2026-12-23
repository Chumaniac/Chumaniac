# 澜知海洋 · 登记和复核渔获

按采集任务记录鱼种和渔获量，核对异常记录，再交给下一班。

1. 点「连接本地会话」，创建采集任务，填写或导入观测记录。断网时可先保存，联网后查看「待同步操作」。
2. 检查漏填项、数量和单位。比较每小时渔获量时，先确认每条记录都填写了作业时长。
3. 逐条核对鱼种和实际称重，确认后导出清单。按批次查看加工、冷链和交付进度。

多人复核时，清单会暂时跳过其他人正在处理的样本。本人重新载入仍能看到已领取的任务，15 分钟未续期的任务可由同事接手。

浏览器示例页将复核标记、分数门槛和筛选条件保留在当前标签页。刷新可继续，点「重置复核」可清空。关页前请下载需要的清单。

## 用图片辅助识别

图片识别需要配套的 ONNX 模型和校准文件 report.json。也可以手动填写鱼种。重量和数量请按实际测量值登记。

## 保存与备份

Mac 工作区位于 ~/Library/Application Support/MarineFisheries/workspace。迁移前先完成同步，停止后台，再复制整个工作区。

请妥善保管工作区中的原始记录、模型和签名密钥。


## 用示例数据练习

[打开网页](https://chumaniac.github.io/Chumaniac/marine-fisheries-app/)或[下载 Windows、Linux 演示版](../README.md#下载)。选择鱼种查看趋势，进入「样本复核」，调整最低识别分数，再勾选「只看待复核」下载清单。

从源码运行的 Linux 工作区在 `~/.local/share/marine-fisheries/workspace`。[外部服务配置](local-runtime.md)供需要部署采集服务的团队使用。

## 完全退出 Mac 版

关闭窗口后，后台仍会处理未完成的任务。重新打开应用会连接原来的服务。移动或更新程序前，请等任务完成。应用装在 `~/Applications` 时，可运行以下命令停止后台。

```sh
marine_runtime="$HOME/Applications/澜知海洋.app/Contents/Resources/runtime"
"$marine_runtime/python/bin/python3" "$marine_runtime/app/tools/start_app.py" --stop
```

如果启动器无法确认服务归属，会保留该进程。停止后台不会删除工作区数据。
