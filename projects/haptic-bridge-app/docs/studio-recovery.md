# 模式库备份与恢复

程序只保存模式和偏好。恢复文件不会连接设备，也不会开始播放。

## 文件在哪里

- Mac 版：`~/Library/Application Support/HapticBridge/studio.json`
- 源码运行：仓库目录下的 `.local/studio.json`，或 `HB_STUDIO_FILE` 指定的绝对路径

不要同时启动多个程序写同一个文件。

早期从源码打开的桌面窗口把模式库放在仓库的 `.local` 目录。如果新位置还没有文件、而用 `HB_STUDIO_LEGACY_FILE` 指明的旧位置有文件，程序会拒绝启动，不会把它当成空的模式库。这时退出所有程序，保留原件，用下面的工具把旧文件恢复到新位置。程序不会自动移动或覆盖旧文件。

## 每次保存时发生什么

- 保存前，上一份有效内容会保留为 `studio.json.previous`。只保留一份，不是完整历史；没有保存过的草稿不在其中。
- 保存时会创建 `.write-lock` 标记，保存完成后删除。程序崩溃可能留下这个标记：保留文件和标记，退出所有程序，再从核对过的文件恢复到一个新文件。程序不会自动删除来历不明的标记。
- 提示 `STORAGE_UNCONFIRMED` 表示新文件已经写出，但磁盘没有确认。先重新读取核对，不要重复保存。

## 恢复到新文件

来源可以是 `studio.json.previous`、当前的 `studio.json`，或者导出的模式库文件。

```sh
npm run build
npm run studio:recover --   --source /absolute/private/studio.json.previous   --output /absolute/private/recovered-studio.json
HB_STUDIO_FILE=/absolute/private/recovered-studio.json npm run start:studio
```

输出文件必须不存在。工具只创建新文件，给出修订号、模式数量和校验值，不显示模式内容，也不覆盖原件。用哪一份恢复、什么时候换回去，由你决定。

Mac 版自带同样的工具（把路径换成程序的实际位置）：

```sh
HB_RUNTIME_DIR="/Applications/Haptic Bridge.app/Contents/Resources/runtime"
"$HB_RUNTIME_DIR/bin/node" "$HB_RUNTIME_DIR/app/dist/src/studio/recovery.js"   --source /absolute/private/studio.json.previous   --output /absolute/private/recovered-studio.json
```

较早下载的安装包可能没有这个工具，找不到文件时改为从源码运行。

## 注意

- 备份里有你的模式，不要贴到 Issue 或公开同步。
- 校验值只用来确认文件没有损坏，不代表签名或公证。
- 这套保存方式减少程序中断造成的损失，但不能防止磁盘损坏或突然断电。
