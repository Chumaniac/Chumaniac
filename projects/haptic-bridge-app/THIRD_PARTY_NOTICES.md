# 第三方组件

依赖版本及完整性由package-lock.json锁定。分发时保留依赖自带LICENSE。

- @zendrex/buttplug.js 0.5.0 — MIT — https://github.com/Zendrex/buttplug.js 。实际运行的TypeScript v4客户端。
- Zod 4.6.7 — MIT — https://github.com/colinhacks/zod 。
- Emittery — MIT — https://github.com/sindresorhus/emittery 。客户端的传递依赖。
- TypeScript、Node类型、ws及其类型、Playwright为开发/验证依赖，各自许可保留于node_modules。
- Buttplug — BSD-3-Clause — https://github.com/buttplugio/buttplug 。公开协议与设备资料来源。
- Intiface Central — GPLv3/Commercial — https://github.com/intiface/intiface-central 。用户独立安装的连接程序，本项目未复制、修改或打包其完整应用。
- Intiface Engine 5.0.4 — BSD-3-Clause — https://github.com/buttplugio/buttplug/releases/tag/intiface-engine-5.0.4 。只在 scripts/real-components.ts 的互通检查中使用，原生程序不随源码分发。
- buttplug Python 1.0.0 — BSD-3-Clause — https://github.com/buttplugio/buttplug-py 。只在同一互通检查中使用，不随源码分发。

## 独立用户版的运行包

源代码仓库本身不包含依赖可执行文件或用户数据。构建器在组装实际运行包时附带相关许可：

- Node.js 可执行文件的完整许可从实际所用的官方安装中提取为 bin/NODE-LICENSE.txt；生产 node_modules 内保留每个依赖的许可文件和 package.json。

模型、数据集、Intiface 应用不在运行包中。借鉴来源和未复制的实现见 docs/references.md。
