# 墨评 · 批改一篇作文

对照原文写评语，确认评分后再把报告交给学生。

1. 首次打开 Mac 版，使用工作区里 teacher-access.txt 的登录信息。请妥善保管这个文件。
2. 选择评分表，粘贴作文或上传原稿图片。对照原稿核对文字，尤其是标记为不确定的行，再提交评分。
3. 点击评语查看对应原句，逐项调整分数和评语。保存教师意见，核对原文版本，再导出报告。

网页版点「导出报告」可保存完整 JSON。未确认的文件名含 draft，请留作草稿。确认后点「下载学生版（纯文本）」，文件只含标题、各项分数、总分和教师评语。再改分或改评语，需要重新确认。桌面工作台的校对和评分均由任课教师或管理员确认。

## 使用本地评分模型

先配置本机评分服务。评分失败时先检查服务是否可用，再检查原文和评分表。内置 13 套评分表供练习，正式评阅前请核对学校标准。

## 保存与备份

Mac 工作区位于 ~/Library/Application Support/InkwiseK12/workspace。备份前请等评分结束，停止后台，再复制整个工作区。

请保护学生原稿、评语和登录信息。将作文用于案例库需要单独授权。


## 手动评阅

[打开网页](https://chumaniac.github.io/Chumaniac/inkwise-app/)或[下载 Windows、Linux 版](../README.md#下载)。点「打分写评语」，按 Alt + 1–5 切换评分项。教师确认前报告标为草稿。

Mac 版使用模型前请先[配置本地服务](local-model-setup.md)。从源码运行的 Linux 工作区在 `~/.local/share/inkwise-k12/workspace`。

## 完全退出 Mac 版

关闭窗口后，后台仍会处理未完成的任务。重新打开应用会连接原来的服务。移动或更新程序前，请等任务完成。应用装在 `~/Applications` 时，可运行以下命令停止后台。

```sh
inkwise_runtime="$HOME/Applications/墨评.app/Contents/Resources/runtime"
"$inkwise_runtime/python/bin/python3" "$inkwise_runtime/app/scripts/start_local.py" --stop
```

如果启动器无法确认服务归属，会保留该进程。停止后台不会删除工作区数据。
