# 同步离线体验副本

公开体验源码统一在本仓库的 `projects/` 维护。其他项目可保留可离线构建的副本，避免同时手改两份代码。同步工具只读取本仓库当前提交，写入指定项目已有的 `apps/<应用目录>`。它不联网、不提交，也不会把目标项目的内容写回本仓库。

在本仓库根目录选择已经审阅过的提交，按目标位置修改以下路径。先查看差异清单，再决定是否导入。

```sh
dest=../my-project/apps/inkwise-app
python3 tools/sync-experience.py "$dest" --report
python3 tools/sync-experience.py "$dest"
python3 tools/sync-experience.py "$dest" --apply
```

`--report` 在本机列出两边的提交、可同步差异、增删、权限变化和本地保留项。它只生成清单，不写文件。不带参数的检查发现差异时会返回非零。导入时只更新双方已跟踪、类型和权限一致的普通文件。有本地修改、文件增删或路径异常时应先人工核对。检查目标项目的差异后，在目标项目提交导入的文件。

Ordarc 的独立构建配置和来源清单留在目标项目。导入提交完成后，在应用目录执行 `npm run source:write`，再提交更新的来源清单。

最后在本仓库根目录执行以下命令。工具会再次对照两边已提交的内容，一致后才写入来源链接和目标目录的 Git 树编号。

```sh
python3 tools/sync-experience.py "$dest" --record
```

把生成的 `apps/<应用目录>.source` 一并提交到目标项目。目标项目在持续集成中核对目录编号，离线构建不依赖本仓库的网络可用性。只有目标项目的全部提交和来源记录一起就绪后再推送。

## 共用桌面服务和测试

墨评公开体验版的 desktop/LocalWebServer.swift 与 desktop/tests/ServerTests.swift 是维护源。先在这里修改并测试，再将这两个普通文件同步到澜知和 Haptic Bridge 公开体验版。现有公开体验版测试检查三份内容是否一致。私有体验副本继续按上面的来源记录同步。

独立仓库保留离线构建所需的文件。将需要核对的 desktop 目录传给 `python3 portable/shared_desktop.py`，例如 `python3 portable/shared_desktop.py ../skillsync/desktop ../skilltape/desktop`。命令只列差异，不写入。拾页和 Ordarc 的服务实现不同，不参与此项同步。

SkillSync 和拾页的发布基线分别记录产品提交与主页仓的构建器提交。两者都依赖启动器，另有 SkillSync 使用工作台打包器。相同产品提交可对应不同构建器，已有在途回执先核对，避免再次发起。

需要更新离线副本时，可从同一份维护源生成补丁。在主页仓根目录运行以下命令，先审阅补丁。命令只输出两个指定文件的差异，不会修改目标仓。若补丁为空，说明已经一致。私有仓的 apps 目录统一走体验版来源同步流程。

```sh
python3 portable/shared_desktop.py --patch ../skillsync/desktop
```
