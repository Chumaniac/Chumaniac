# 构建 Mac 程序

需要 macOS 13 或更高版本、Xcode Command Line Tools、Node 24 和 npm。目前只构建 Apple 芯片版本。

## 编译源码

```sh
npm ci
npm run build
```

## 准备运行环境

```sh
python3 desktop/prepare_runtime.py --output /tmp/new-runtime
```

这一步复制当前的 Node 24 可执行文件和它的许可，并按 `package-lock.json` 安装运行需要的依赖，不带开发依赖。

如果 Node 的安装方式没有把完整许可放在标准位置，用 `--node-license /path/to/NODE-LICENSE.txt` 指定，文件要和实际的 Node 版本对应。

## 打包

```sh
python3 desktop/build_app.py --runtime /tmp/new-runtime --output /tmp/new-apps
```

两个输出目录都必须不存在，构建不会覆盖已有的程序或数据。正式构建要求 Git 工作区干净；想用未提交的改动试打包时加 `--preview`。

生成的程序最低支持 macOS 13.5，带「帮助 → 使用指南」，可以离线查看。程序使用本机临时签名，没有经过 Apple 公证。

## 检查

```sh
npm run check
npm test
npm run test:studio:browser
npm run test:studio:resources
```

## 发布

发布时附上 Node 版本、源码提交和 SHA-256 校验值，并保留运行包里的第三方许可。
