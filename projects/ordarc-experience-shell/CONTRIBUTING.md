# 贡献

## 先找到要改的页面

- **示例工作台**　直接打开 [guide/index.html](guide/index.html)。页面样式在 [workbench.css](guide/workbench.css)，四柱选择和五行切换在 [workbench.js](guide/workbench.js)。对照[设计说明](DESIGN.md)检查宽屏和手机，核对合成示例与正式站入口。图标更新时请同步 `guide/ordarc.svg` 和 `src/ordarc.svg`。
- **日历和日期推算**　改 [guide/calendar.js](guide/calendar.js) 和 [guide/index.html](guide/index.html)。用本机静态服务器打开 `guide/`，跨月选两个日期，交换起止日，再导出一个日程。核对日历里的日期，尤其是跨年和闰日。
- **React 组件**　公共接口在 [src/index.tsx](src/index.tsx)。运行 `npm run dev` 查看 [demo.tsx](demo.tsx) 里的文字记录示例。用键盘在标签之间切换，确认焦点落在选中的标签上。
- **Mac 程序**　先看[构建说明](desktop/README.md)。本仓库提供的组件示例与正式网站的排盘、账号服务分开维护。

## 本机检查

开发建议使用和持续集成一致的 Node 24。以下命令在仓库根目录运行。

```sh
npm ci
npm run typecheck
npm run build
npm run test:summary
npm run test:theme
npm run test:consumer
```

## 提交

- 一个改动只解决一个问题，说明改了什么、怎么验证的。
- 提交信息用 `类型(范围): 说明` 的格式，例如 `fix(tabs): keep focus when a tab is removed`。常用类型：`feat`、`fix`、`docs`、`test`、`refactor`、`chore`。
- 不要改动组件已有参数的默认值；新增参数要给默认值。

## 更新来源清单

CI 会核对 `SHOWCASE-MANIFEST.json` 里记录的文件摘要。改动并提交源码之后，再运行：

```sh
npm run source:write
```

然后把更新后的 `SHOWCASE-MANIFEST.json` 单独提交。可以用 `npm run source:verify` 在本地核对。

在 Windows 上请让 Git 保持 LF 换行（`git config core.autocrlf false`），否则摘要会和 CI 不一致。
