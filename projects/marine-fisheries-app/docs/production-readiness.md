# 部署到自己的服务器

本文说明怎样把澜知海洋部署到自己的主机，并接入机构登录、Kafka、Flink、Fabric 和 IPFS。只在本机使用时不需要这些步骤，见[使用说明](user-guide.md)。

本仓库不包含 `deploy/production/` 下的镜像构建文件、Compose 文件和配置模板，第 2 到第 4 步引用的这些文件需要自己准备。这些步骤没有在真实生产环境执行过。身份提供方与域名证书、机构 MSP、云账号、生产网络与存储、告警接收目标需要由部署方准备。

## 部署顺序

1. 准备目标主机/架构、DNS/TLS、IdP 应用、授权成员、设备站点、Kafka TLS/ACL、Flink 与持久 checkpoint、Fabric MSP/通道，以及至少两个 IPFS 节点。真实机构证书不能由演示 cryptogen 身份替代。
2. 从 `deploy/production/Dockerfile` 构建目标平台镜像并固定审阅后的 digest。生产镜像没有私钥、原图或权重；已签名模型和配置从只读目录挂载。`requirements.lock` 固定 36 个运行依赖，训练依赖不打入镜像。
3. 参考 `deploy/production/settings.example` 在 Git 外建立配置。密钥权限 0600，并保证容器 UID 10001 可读；数据和备份目录须可写。`MARINE_MODEL_PUBLIC_KEY_FILE` 是受信任发布者公钥，不能用待验证 bundle 自带的不可信公钥替代。当前签名模型仅批准用于公开数据试点，并非现场模型获批。
4. 为 Compose 提供 `MARINE_APP_IMAGE`、`MARINE_ENV_FILE`、数据/模型/配置/Fabric/TLS/备份目录与 `MARINE_HOSTNAME`。先运行 `docker compose -f deploy/production/compose.yml run --rm api python -m tools.preflight`。默认入口绑定 127.0.0.1:8443；公网开放需使用目标环境已经批准的入口。
5. 在授权环境启动 API、worker、gateway、backup。Kafka/Flink/Fabric/IPFS 是显式外部有状态依赖，不由应用模板擅自创建通道、改 ACL 或删除卷。所需 topics 见 `tools.commission.REQUIRED_TOPICS`；本地初始化脚本不能当作生产集群改造命令。Flink 仅提交一个作业，升级从已保存且兼容的 savepoint 恢复。
6. 执行 `python -m tools.commission --origin https://目标入口 --flink https://管理入口 --output 接入回执.json`。该工具只读检查，不修饰失败结果。浏览器通过真实机构登录后完成一个经授权的测试租户业务，再确认上线。

外部 OIDC ID Token audience 使用 client ID，设备/API Bearer audience 使用 `MARINE_OIDC_AUDIENCE`；两者不可混用。当前不申请 refresh token，会话最多一小时且不超过 ID Token 到期时间。公钥文件由运维管理轮换。API 禁用访问日志，网关模板不记录回调 query，避免授权码进入日志。协议参考：[OIDC Code Flow](https://openid.net/specs/openid-connect-core-1_0.html#CodeFlowAuth)、[RFC 7636 PKCE](https://www.rfc-editor.org/rfc/rfc7636.html)。

## 恢复与运维操作

- `python -m tools.backup_service --once`：一次应用加密备份并复验。Compose 服务默认每 86400 秒运行，最短 3600 秒；最多 30 个 bundle 后停止并要求归档。它不自动停机备份整个联盟链。
- `python -m tools.stack_recovery snapshot --config 资源清单.json --destination 新目录 --key-file 私有恢复密钥`：整套静止快照。清单必须同时包含 edge SQLite 与对应 `*-evidence` 目录；不得遗漏 MSP、账本、Kafka 日志、Flink savepoint 和 IPFS repo。
- `encrypt/decrypt` 使用上述工具的 `--source/--destination/--key-file`。HMAC 是完整性校验，AES-GCM 封装才提供保密性；离机保管使用 `.enc`，恢复密钥单独保管。
- `restore --volume-prefix marine-dr-唯一编号` 只创建隔离恢复资源，拒绝覆盖。失败留下 `INCOMPLETE` 供检查；修复后使用新目录/新 prefix 重试，旧成功资产不删除。回收失败副本前，核对所属恢复记录及 `marine.recovery=true` 标签，不运行全局卷清理。
- 完成应用、账本、checkpoint、IPFS 验证后，用 `sign-acceptance` 将检查结果绑定恢复目录和快照。`promotion-check` 验签、核对版本和原写入者隔离状态，仅返回能否受控切换；不执行启动或流量变更。
- `python -m tools.edge_manage status|sync|retry --outbox ...` 查看队列、补传和恢复指定待处理 ID。样本最终状态通过 `/v1/edge-samples/{id}` 回读；未知结果保留原请求，不能改 ID 掩盖冲突。
