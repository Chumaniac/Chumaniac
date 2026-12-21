# 隐私与数据

## 保存了什么

Mac 版把模式库和偏好保存在 `~/Library/Application Support/HapticBridge/studio.json`。从源码运行时默认是仓库目录下的 `.local/studio.json`，可以用 `HB_STUDIO_FILE` 指定别的绝对路径。控制权、启用状态、播放状态和操作记录不会保存。

## 网络

程序只监听 `127.0.0.1`，不向外部服务发送数据。浏览器试用页的计算都在当前页面完成。只有在你启动 Intiface Central 并在控制台里点击连接时，程序才会访问本机的 Intiface。

## 备份

退出程序后复制 `studio.json`。恢复时先复制到新的位置核对，不要直接覆盖唯一的原件。

## 提交问题时

不要上传自己的模式库、`.env`、访问令牌或完整日志。只写版本、错误提示和最少的复现步骤。
